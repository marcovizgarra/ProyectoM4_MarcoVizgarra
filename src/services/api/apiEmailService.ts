import { getAuth, type Auth } from 'firebase/auth'
import type {
  EmailService,
  EmailVerificationCheckOptions,
  EmailVerificationResult,
  EmailVerificationStatus,
  RequestEmailVerificationOptions,
} from '../emailService'
import { getFirebaseApp } from '../firebase/firebaseConfig'

export interface ApiEmailServiceOptions {
  endpoint?: string
  verifyEndpoint?: string
  getIdToken?: (forceRefresh?: boolean) => Promise<string>
  fetchImpl?: typeof fetch
}

export class ApiEmailError extends Error {
  readonly statusCode: number
  readonly code?: string
  readonly verificationStatus?: EmailVerificationStatus

  constructor(
    message: string,
    statusCode: number,
    options?: {
      code?: string
      verificationStatus?: EmailVerificationStatus
      cause?: unknown
    },
  ) {
    super(message, { cause: options?.cause })
    this.name = 'ApiEmailError'
    this.statusCode = statusCode
    this.code = options?.code
    this.verificationStatus = options?.verificationStatus
  }
}

const VALID_VERIFICATION_STATUSES: ReadonlySet<EmailVerificationStatus> = new Set([
  'verified',
  'pending',
  'not_verified',
  'expired',
  'temporary_failure',
  'firebase_unverified',
])

function isValidVerificationStatus(value: unknown): value is EmailVerificationStatus {
  return (
    typeof value === 'string' &&
    VALID_VERIFICATION_STATUSES.has(value as EmailVerificationStatus)
  )
}

async function resolveDefaultIdToken(
  authInstance?: Auth,
  forceRefresh = false,
): Promise<string> {
  const auth = authInstance ?? getAuth(getFirebaseApp())
  const currentUser = auth.currentUser

  if (!currentUser) {
    throw new Error('Necesitás iniciar sesión para gestionar los resúmenes por email.')
  }

  if (forceRefresh && typeof currentUser.reload === 'function') {
    await currentUser.reload()
  }

  return currentUser.getIdToken(forceRefresh)
}

interface ParsedErrorPayload {
  readonly message: string
  readonly code?: string
  readonly verificationStatus?: EmailVerificationStatus
}

async function parseErrorResponse(
  response: Response,
  fallbackMessage: string,
): Promise<ParsedErrorPayload> {
  try {
    const data: unknown = await response.json()
    if (typeof data === 'object' && data !== null) {
      const record = data as Record<string, unknown>
      const message =
        typeof record.error === 'string' && record.error.trim().length > 0
          ? record.error
          : null
      const code = typeof record.code === 'string' ? record.code : undefined
      const rawStatus = record.verificationStatus ?? record.status
      const verificationStatus = isValidVerificationStatus(rawStatus)
        ? rawStatus
        : undefined

      if (message) {
        return { message, code, verificationStatus }
      }
    }
  } catch {
    // Si el cuerpo no es JSON válido, devolvemos un mensaje sanitizado según el código HTTP.
  }

  if (response.status === 401) {
    return {
      message: 'Tu sesión venció. Volvé a iniciar sesión para continuar.',
    }
  }
  if (response.status === 429) {
    return {
      message:
        'Realizaste demasiadas solicitudes recientes. Esperá unos segundos antes de volver a intentarlo.',
    }
  }
  return { message: fallbackMessage }
}

async function parseVerificationResponse(
  response: Response,
): Promise<EmailVerificationResult> {
  let data: unknown
  try {
    data = await response.json()
  } catch (error) {
    throw new Error('Recibimos una respuesta inválida al comprobar tu correo.', {
      cause: error,
    })
  }

  if (typeof data !== 'object' || data === null) {
    throw new Error('Recibimos una respuesta inválida al comprobar tu correo.')
  }

  const record = data as Record<string, unknown>
  if (!isValidVerificationStatus(record.status)) {
    throw new Error('El servidor devolvió un estado de verificación desconocido.')
  }

  const verifiedForSending = Boolean(record.verifiedForSending)
  return {
    status: record.status,
    firebaseEmailVerified:
      typeof record.firebaseEmailVerified === 'boolean'
        ? record.firebaseEmailVerified
        : record.status !== 'firebase_unverified',
    verifiedForSending,
    canSendSummary:
      typeof record.canSendSummary === 'boolean'
        ? record.canSendSummary
        : verifiedForSending,
    verificationSent: record.verificationSent === true ? true : undefined,
    resent: record.resent === true ? true : undefined,
    alreadyVerified: record.alreadyVerified === true ? true : undefined,
    alreadyPending: record.alreadyPending === true ? true : undefined,
  }
}

export function createApiEmailService(
  options: ApiEmailServiceOptions = {},
): EmailService {
  const endpoint = options.endpoint ?? '/api/send-summary'
  const verifyEndpoint = options.verifyEndpoint ?? '/api/verify-email'
  const getIdToken =
    options.getIdToken ??
    ((forceRefresh?: boolean) => resolveDefaultIdToken(undefined, forceRefresh))
  const fetchImpl = options.fetchImpl ?? globalThis.fetch

  return {
    isDemo: false,

    async getVerificationStatus(
      checkOptions?: EmailVerificationCheckOptions,
    ): Promise<EmailVerificationResult> {
      const idToken = await getIdToken(Boolean(checkOptions?.forceRefreshToken))

      let response: Response
      try {
        response = await fetchImpl(verifyEndpoint, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        })
      } catch (error) {
        throw new Error(
          'No pudimos conectarnos con el servidor para comprobar tu correo. Verificá tu conexión.',
          { cause: error },
        )
      }

      if (!response.ok) {
        const parsed = await parseErrorResponse(
          response,
          'No pudimos comprobar el estado de verificación de tu correo.',
        )
        throw new ApiEmailError(parsed.message, response.status, {
          code: parsed.code,
          verificationStatus: parsed.verificationStatus,
        })
      }

      return parseVerificationResponse(response)
    },

    async requestEmailVerification(
      requestOptions?: RequestEmailVerificationOptions,
    ): Promise<EmailVerificationResult> {
      const idToken = await getIdToken(false)
      const body = requestOptions?.resend ? JSON.stringify({ resend: true }) : '{}'

      let response: Response
      try {
        response = await fetchImpl(verifyEndpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${idToken}`,
            'Content-Type': 'application/json',
          },
          body,
        })
      } catch (error) {
        throw new Error(
          'No pudimos conectarnos con el servidor para solicitar la verificación. Verificá tu conexión.',
          { cause: error },
        )
      }

      if (!response.ok) {
        const parsed = await parseErrorResponse(
          response,
          'No pudimos solicitar la verificación de tu correo en este momento.',
        )
        throw new ApiEmailError(parsed.message, response.status, {
          code: parsed.code,
          verificationStatus: parsed.verificationStatus,
        })
      }

      return parseVerificationResponse(response)
    },

    async sendSummary(): Promise<void> {
      const idToken = await getIdToken(false)

      let response: Response
      try {
        response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${idToken}`,
            'Content-Type': 'application/json',
          },
          body: '{}',
        })
      } catch (error) {
        throw new Error(
          'No pudimos conectarnos con el servidor para enviar el correo. Verificá tu conexión.',
          { cause: error },
        )
      }

      if (!response.ok) {
        const parsed = await parseErrorResponse(
          response,
          'No pudimos enviar el resumen por email. Intentá nuevamente más tarde.',
        )
        throw new ApiEmailError(parsed.message, response.status, {
          code: parsed.code,
          verificationStatus: parsed.verificationStatus,
        })
      }
    },
  }
}
