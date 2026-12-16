import type {
  EmailService,
  EmailVerificationResult,
  EmailVerificationStatus,
  RequestEmailVerificationOptions,
} from '../emailService'

export interface MockEmailServiceOptions {
  delayMs?: number
  shouldFail?: boolean | (() => boolean)
  errorMessage?: string
  getHasSession?: () => boolean
  initialVerificationStatus?: EmailVerificationStatus
  verifyShouldFail?: boolean | (() => boolean)
  verifyErrorMessage?: string
}

const DEFAULT_ERROR_MESSAGE =
  'No pudimos enviar el resumen simulado. Intentá nuevamente.'

const DEFAULT_VERIFY_ERROR_MESSAGE =
  'No pudimos comprobar el estado simulado del correo. Intentá nuevamente.'

function wait(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function buildResult(
  status: EmailVerificationStatus,
  extra?: Partial<EmailVerificationResult>,
): EmailVerificationResult {
  const verifiedForSending = status === 'verified'
  return {
    status,
    firebaseEmailVerified: status !== 'firebase_unverified',
    verifiedForSending,
    canSendSummary: verifiedForSending,
    ...extra,
  }
}

export function createMockEmailService(
  options: MockEmailServiceOptions = {},
): EmailService {
  const {
    delayMs = 350,
    shouldFail = false,
    errorMessage = DEFAULT_ERROR_MESSAGE,
    getHasSession,
    initialVerificationStatus = 'verified',
    verifyShouldFail = false,
    verifyErrorMessage = DEFAULT_VERIFY_ERROR_MESSAGE,
  } = options

  let currentStatus: EmailVerificationStatus = initialVerificationStatus

  return {
    isDemo: true,

    async getVerificationStatus(): Promise<EmailVerificationResult> {
      await wait(Math.min(delayMs, 50))

      if (getHasSession && !getHasSession()) {
        throw new Error('Necesitás iniciar sesión para comprobar tu correo.')
      }

      const fail =
        typeof verifyShouldFail === 'function' ? verifyShouldFail() : verifyShouldFail
      if (fail) {
        throw new Error(verifyErrorMessage)
      }

      return buildResult(currentStatus)
    },

    async requestEmailVerification(
      requestOptions?: RequestEmailVerificationOptions,
    ): Promise<EmailVerificationResult> {
      await wait(delayMs)

      if (getHasSession && !getHasSession()) {
        throw new Error('Necesitás iniciar sesión para solicitar la verificación.')
      }

      const fail =
        typeof verifyShouldFail === 'function' ? verifyShouldFail() : verifyShouldFail
      if (fail) {
        throw new Error(verifyErrorMessage)
      }

      if (currentStatus === 'firebase_unverified') {
        throw new Error(
          'Primero debés verificar tu dirección de correo en tu cuenta antes de solicitar la verificación.',
        )
      }

      if (currentStatus === 'verified') {
        return buildResult('verified', { alreadyVerified: true })
      }

      if (currentStatus === 'pending' && !requestOptions?.resend) {
        return buildResult('pending', { alreadyPending: true })
      }

      const resent = currentStatus === 'pending' || currentStatus === 'expired'
      currentStatus = 'pending'
      return buildResult('pending', {
        verificationSent: true,
        resent: resent ? true : undefined,
      })
    },

    async sendSummary(): Promise<void> {
      await wait(delayMs)

      if (getHasSession && !getHasSession()) {
        throw new Error('Necesitás iniciar sesión para enviar el resumen por email.')
      }

      const fail = typeof shouldFail === 'function' ? shouldFail() : shouldFail
      if (fail) {
        throw new Error(errorMessage)
      }

      if (currentStatus !== 'verified') {
        throw new Error(
          'Tu correo todavía no está habilitado para recibir resúmenes en AWS SES.',
        )
      }
    },
  }
}
