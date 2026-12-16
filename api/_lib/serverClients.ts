import { SendEmailCommand, SESClient } from '@aws-sdk/client-ses'
import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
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

export class ServerConfigError extends Error {
  readonly code: string

  constructor(code: string, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'ServerConfigError'
    this.code = code
  }
}

let cachedSesClient: SESClient | null = null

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

function logSanitizedServerError(phase: string, error: unknown): void {
  // Solo se registra fase y código/tipo de error; jamás secretos, claves ni tokens.
  console.error(`[send-summary] ${phase} failed (${getSafeErrorCode(error)})`)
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

function getSesClient(): SESClient {
  if (cachedSesClient) {
    return cachedSesClient
  }

  const region = requireServerEnv('AWS_REGION')
  const accessKeyId = requireServerEnv('AWS_ACCESS_KEY_ID')
  const secretAccessKey = requireServerEnv('AWS_SECRET_ACCESS_KEY')

  cachedSesClient = new SESClient({
    region,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  })

  return cachedSesClient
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
    logSanitizedServerError('firebase_admin_init', error)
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
    logSanitizedServerError('verify_id_token', error)
    throw error
  }
}

export async function fetchTasksForUser(uid: string): Promise<SummaryTaskItem[]> {
  try {
    const db = getFirestore(getFirebaseAdminApp())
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
    logSanitizedServerError('fetch_tasks', error)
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
    logSanitizedServerError('ses_send_email', error)
    throw error
  }
}
