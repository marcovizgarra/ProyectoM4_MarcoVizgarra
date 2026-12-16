import { getAuth, type Auth } from 'firebase/auth'
import type { EmailService } from '../emailService'
import { getFirebaseApp } from '../firebase/firebaseConfig'

export interface ApiEmailServiceOptions {
  endpoint?: string
  getIdToken?: () => Promise<string>
  fetchImpl?: typeof fetch
}

async function resolveDefaultIdToken(authInstance?: Auth): Promise<string> {
  const auth = authInstance ?? getAuth(getFirebaseApp())
  const currentUser = auth.currentUser

  if (!currentUser) {
    throw new Error('Necesitás iniciar sesión para enviar el resumen por email.')
  }

  return currentUser.getIdToken()
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json()
    if (
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof (data as { error?: unknown }).error === 'string' &&
      (data as { error: string }).error.trim().length > 0
    ) {
      return (data as { error: string }).error
    }
  } catch {
    // Si el cuerpo no es JSON válido, devolvemos un mensaje sanitizado según el código HTTP.
  }

  if (response.status === 401) {
    return 'Tu sesión venció. Volvé a iniciar sesión para enviar el resumen.'
  }
  if (response.status === 429) {
    return 'Realizaste demasiados envíos recientes. Esperá unos segundos antes de volver a intentarlo.'
  }
  return 'No pudimos enviar el resumen por email. Intentá nuevamente más tarde.'
}

export function createApiEmailService(
  options: ApiEmailServiceOptions = {},
): EmailService {
  const endpoint = options.endpoint ?? '/api/send-summary'
  const getIdToken = options.getIdToken ?? (() => resolveDefaultIdToken())
  const fetchImpl = options.fetchImpl ?? globalThis.fetch

  return {
    isDemo: false,
    async sendSummary(): Promise<void> {
      const idToken = await getIdToken()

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
        const message = await extractErrorMessage(response)
        throw new Error(message)
      }
    },
  }
}
