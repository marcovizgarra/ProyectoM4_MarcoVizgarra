import type { EmailService } from '../emailService'

export interface MockEmailServiceOptions {
  delayMs?: number
  shouldFail?: boolean | (() => boolean)
  errorMessage?: string
  getHasSession?: () => boolean
}

const DEFAULT_ERROR_MESSAGE =
  'No pudimos enviar el resumen simulado. Intentá nuevamente.'

function wait(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

export function createMockEmailService(
  options: MockEmailServiceOptions = {},
): EmailService {
  const {
    delayMs = 350,
    shouldFail = false,
    errorMessage = DEFAULT_ERROR_MESSAGE,
    getHasSession,
  } = options

  return {
    isDemo: true,
    async sendSummary(): Promise<void> {
      await wait(delayMs)

      if (getHasSession && !getHasSession()) {
        throw new Error('Necesitás iniciar sesión para enviar el resumen por email.')
      }

      const fail = typeof shouldFail === 'function' ? shouldFail() : shouldFail
      if (fail) {
        throw new Error(errorMessage)
      }
    },
  }
}
