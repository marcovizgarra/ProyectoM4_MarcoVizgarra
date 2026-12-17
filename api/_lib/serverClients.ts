import {
  SendEmailCommand,
  SESClient,
  VerifyEmailIdentityCommand,
} from '@aws-sdk/client-ses'
import {
  CreateEmailIdentityCommand,
  GetEmailIdentityCommand,
  SESv2Client,
} from '@aws-sdk/client-sesv2'
import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import type { SummaryPriority, SummaryTaskItem } from './summaryTemplate.js'

export interface VerifiedIdentity {
  readonly uid: string
  readonly email: string | null
  readonly emailVerified: boolean
}

export interface SendEmailPayload {
  readonly to: string
  readonly subject: string
  readonly text: string
  readonly html: string
}

export type SesVerificationStatus =
  | 'verified'
  | 'pending'
  | 'expired'
  | 'temporary_failure'
  | 'not_verified'

export interface SesIdentityStatusResult {
  readonly status: SesVerificationStatus
  readonly verifiedForSending: boolean
  readonly rawVerificationStatus: string
}

export class ServerConfigError extends Error {
  readonly code: string

  constructor(code: string, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'ServerConfigError'
    this.code = code
  }
}

export class SesResendNotPermittedError extends Error {
  readonly code = 'ses_resend_not_permitted'

  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'SesResendNotPermittedError'
  }
}

let cachedSesClient: SESClient | null = null
let cachedSesV2Client: SESv2Client | null = null

function getSafeErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    if ('code' in error && typeof (error as { code?: unknown }).code === 'string') {
      return (error as { code: string }).code
    }
    if ('name' in error && typeof (error as { name?: unknown }).name === 'string') {
      return (error as { name: string }).name
    }
  }
  return 'unknown_error'
}

function getHttpStatusCode(error: unknown): number | null {
  if (typeof error === 'object' && error !== null && '$metadata' in error) {
    const metadata = (error as { $metadata?: { httpStatusCode?: unknown } }).$metadata
    if (typeof metadata?.httpStatusCode === 'number') {
      return metadata.httpStatusCode
    }
  }
  return null
}

function isNotFoundError(error: unknown): boolean {
  const code = getSafeErrorCode(error)
  return code === 'NotFoundException' || getHttpStatusCode(error) === 404
}

function isAlreadyExistsError(error: unknown): boolean {
  return getSafeErrorCode(error) === 'AlreadyExistsException'
}

function isAccessDeniedError(error: unknown): boolean {
  const code = getSafeErrorCode(error)
  return (
    code === 'AccessDenied' ||
    code === 'AccessDeniedException' ||
    getHttpStatusCode(error) === 403
  )
}

function logSanitizedServerError(scope: string, phase: string, error: unknown): void {
  // Solo se registra alcance, fase y código/tipo de error; jamás secretos, claves ni tokens.
  console.error(`[${scope}] ${phase} failed (${getSafeErrorCode(error)})`)
}

function requireServerEnv(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new ServerConfigError(
      `missing_env:${name}`,
      `Falta configurar la variable de servidor ${name}.`,
    )
  }
  return value
}

function normalizePrivateKey(rawKey: string): string {
  const trimmed = rawKey.trim()
  const unquoted =
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
      ? trimmed.slice(1, -1)
      : trimmed
  return unquoted.replace(/\r\n/g, '\n').replace(/\\n/g, '\n')
}

function getFirebaseAdminApp(): App {
  if (getApps().length > 0) {
    return getApp()
  }

  const projectId = requireServerEnv('FIREBASE_PROJECT_ID')
  const clientEmail = requireServerEnv('FIREBASE_CLIENT_EMAIL')
  const privateKey = normalizePrivateKey(requireServerEnv('FIREBASE_PRIVATE_KEY'))

  try {
    return initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    })
  } catch (error) {
    const code = getSafeErrorCode(error)
    throw new ServerConfigError(
      `firebase_admin_init:${code}`,
      'No se pudo inicializar Firebase Admin con las credenciales de servidor.',
      { cause: error },
    )
  }
}

export function getFirestoreClient(): Firestore {
  return getFirestore(getFirebaseAdminApp())
}

function resolveAwsConfig() {
  return {
    region: requireServerEnv('AWS_REGION'),
    credentials: {
      accessKeyId: requireServerEnv('AWS_ACCESS_KEY_ID'),
      secretAccessKey: requireServerEnv('AWS_SECRET_ACCESS_KEY'),
    },
  }
}

function getSesClient(): SESClient {
  if (cachedSesClient) {
    return cachedSesClient
  }

  cachedSesClient = new SESClient(resolveAwsConfig())
  return cachedSesClient
}

function getSesV2Client(): SESv2Client {
  if (cachedSesV2Client) {
    return cachedSesV2Client
  }

  cachedSesV2Client = new SESv2Client(resolveAwsConfig())
  return cachedSesV2Client
}

export function mapGetEmailIdentityResponse(response: {
  readonly VerifiedForSendingStatus?: boolean
  readonly VerificationStatus?: string
}): SesIdentityStatusResult {
  // VerifiedForSendingStatus es la comprobación efectiva de disponibilidad de envío en SES v2.
  if (response.VerifiedForSendingStatus === true) {
    return {
      status: 'verified',
      verifiedForSending: true,
      rawVerificationStatus: response.VerificationStatus ?? 'SUCCESS',
    }
  }

  switch (response.VerificationStatus) {
    case 'PENDING':
      return {
        status: 'pending',
        verifiedForSending: false,
        rawVerificationStatus: 'PENDING',
      }
    case 'FAILED':
      return {
        status: 'expired',
        verifiedForSending: false,
        rawVerificationStatus: 'FAILED',
      }
    case 'TEMPORARY_FAILURE':
      // No interpretar TEMPORARY_FAILURE como enlace expirado: es un fallo temporal de AWS.
      return {
        status: 'temporary_failure',
        verifiedForSending: false,
        rawVerificationStatus: 'TEMPORARY_FAILURE',
      }
    case 'NOT_STARTED':
    default:
      return {
        status: 'not_verified',
        verifiedForSending: false,
        rawVerificationStatus: response.VerificationStatus ?? 'NOT_STARTED',
      }
  }
}

function isValidPriority(value: unknown): value is SummaryPriority {
  return value === 'low' || value === 'medium' || value === 'high'
}

function toTimestampMillis(value: unknown): number {
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis()
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    return Number.isNaN(parsed) ? 0 : parsed
  }
  return 0
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedIdentity> {
  let app: App
  try {
    app = getFirebaseAdminApp()
  } catch (error) {
    logSanitizedServerError('auth', 'firebase_admin_init', error)
    throw error
  }

  try {
    const auth = getAuth(app)
    const decoded = await auth.verifyIdToken(idToken)
    return {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : null,
      emailVerified: Boolean(decoded.email_verified),
    }
  } catch (error) {
    logSanitizedServerError('auth', 'verify_id_token', error)
    throw error
  }
}

export async function fetchTasksForUser(uid: string): Promise<SummaryTaskItem[]> {
  try {
    const db = getFirestoreClient()
    const snapshot = await db.collection('tasks').where('userId', '==', uid).get()

    const entries = snapshot.docs
      .map((docSnap) => {
        const data = docSnap.data()
        if (
          typeof data.title !== 'string' ||
          typeof data.completed !== 'boolean' ||
          !isValidPriority(data.priority)
        ) {
          return null
        }

        const item: SummaryTaskItem = {
          id: docSnap.id,
          title: data.title,
          description: typeof data.description === 'string' ? data.description : '',
          completed: data.completed,
          priority: data.priority,
          dueDate: typeof data.dueDate === 'string' ? data.dueDate : null,
        }

        return {
          item,
          createdAtMs: toTimestampMillis(data.createdAt),
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)

    entries.sort((a, b) => b.createdAtMs - a.createdAtMs)
    return entries.map((entry) => entry.item)
  } catch (error) {
    logSanitizedServerError('send-summary', 'fetch_tasks', error)
    throw error
  }
}

export async function getSesEmailIdentityStatus(
  email: string,
): Promise<SesIdentityStatusResult> {
  try {
    const client = getSesV2Client()
    const response = await client.send(
      new GetEmailIdentityCommand({
        EmailIdentity: email,
      }),
    )

    return mapGetEmailIdentityResponse(response)
  } catch (error) {
    if (isNotFoundError(error)) {
      return {
        status: 'not_verified',
        verifiedForSending: false,
        rawVerificationStatus: 'NOT_FOUND',
      }
    }
    logSanitizedServerError('verify-email', 'ses_get_email_identity', error)
    throw error
  }
}

export async function createSesEmailIdentity(
  email: string,
): Promise<'created' | 'already_exists'> {
  try {
    const client = getSesV2Client()
    await client.send(
      new CreateEmailIdentityCommand({
        EmailIdentity: email,
      }),
    )
    return 'created'
  } catch (error) {
    if (isAlreadyExistsError(error)) {
      return 'already_exists'
    }
    logSanitizedServerError('verify-email', 'ses_create_email_identity', error)
    throw error
  }
}

export async function resendSesVerificationEmail(email: string): Promise<void> {
  try {
    // Alternativa no destructiva de AWS SES v1 (reutiliza @aws-sdk/client-ses):
    // reenvía el enlace para identidades pendientes o expiradas sin eliminar la identidad.
    const client = getSesClient()
    await client.send(
      new VerifyEmailIdentityCommand({
        EmailAddress: email,
      }),
    )
  } catch (error) {
    logSanitizedServerError('verify-email', 'ses_verify_email_identity_resend', error)
    if (isAccessDeniedError(error)) {
      throw new SesResendNotPermittedError(
        'El permiso ses:VerifyEmailIdentity no está habilitado para reenvío en IAM.',
        { cause: error },
      )
    }
    throw error
  }
}

export async function sendSummaryWithSes(payload: SendEmailPayload): Promise<void> {
  try {
    const fromEmail = requireServerEnv('SES_FROM_EMAIL')
    const client = getSesClient()

    const command = new SendEmailCommand({
      Source: fromEmail,
      Destination: {
        ToAddresses: [payload.to],
      },
      Message: {
        Subject: {
          Data: payload.subject,
          Charset: 'UTF-8',
        },
        Body: {
          Text: {
            Data: payload.text,
            Charset: 'UTF-8',
          },
          Html: {
            Data: payload.html,
            Charset: 'UTF-8',
          },
        },
      },
    })

    await client.send(command)
  } catch (error) {
    logSanitizedServerError('send-summary', 'ses_send_email', error)
    throw error
  }
}
