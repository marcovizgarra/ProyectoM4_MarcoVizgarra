import type { AuthUser, Credentials } from '../../types/auth'
import type { ErrorHandler, Unsubscribe } from '../../types/task'
import {
  hasAuthFormErrors,
  normalizeEmail,
  validateLoginFields,
} from '../../utils/authValidation'
import { DEMO_GOOGLE_EMAIL, DEMO_USER_EMAIL, type AuthService } from '../authService'
import { DEMO_USER_ID } from '../taskService'

export const MOCK_AUTH_ACCOUNTS_KEY = 'todoapp:v1:auth:accounts'
export const MOCK_AUTH_SESSION_KEY = 'todoapp:v1:auth:session'

interface StoredDemoAccount {
  readonly uid: string
  readonly email: string
}

export interface MockAuthServiceOptions {
  storage?: Storage
  seedDemoAccount?: boolean
  googleDemoEmail?: string
}

type AuthListener = (user: AuthUser | null) => void

function generateUserId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `mock-${crypto.randomUUID()}`
  }
  return `mock-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function isStoredAccountValid(candidate: unknown): candidate is StoredDemoAccount {
  if (typeof candidate !== 'object' || candidate === null) {
    return false
  }
  const record = candidate as Record<string, unknown>
  return (
    typeof record.uid === 'string' &&
    record.uid.length > 0 &&
    typeof record.email === 'string' &&
    record.email.length > 0
  )
}

function toError(error: unknown, fallback: string): Error {
  return error instanceof Error ? error : new Error(fallback)
}

export function createMockAuthService(options: MockAuthServiceOptions = {}): AuthService {
  const listeners = new Set<AuthListener>()
  const seedDemoAccount = options.seedDemoAccount ?? true
  const googleDemoEmail = normalizeEmail(options.googleDemoEmail ?? DEMO_GOOGLE_EMAIL)

  function getStorage(): Storage {
    if (options.storage) {
      return options.storage
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
    throw new Error('El almacenamiento local no está disponible en este entorno.')
  }

  function readAccounts(): StoredDemoAccount[] {
    const storage = getStorage()
    let raw: string | null
    try {
      raw = storage.getItem(MOCK_AUTH_ACCOUNTS_KEY)
    } catch (error) {
      throw toError(error, 'No pudimos acceder a las cuentas demo locales.')
    }

    if (raw === null) {
      const initial: StoredDemoAccount[] = seedDemoAccount
        ? [{ uid: DEMO_USER_ID, email: DEMO_USER_EMAIL }]
        : []
      writeAccounts(initial)
      return initial
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      throw new Error('Los datos locales de cuentas demo están dañados.')
    }

    if (!Array.isArray(parsed) || !parsed.every(isStoredAccountValid)) {
      throw new Error('El formato de las cuentas demo almacenadas es inválido.')
    }

    return parsed.map((account) => ({ uid: account.uid, email: account.email }))
  }

  function writeAccounts(accounts: readonly StoredDemoAccount[]): void {
    const storage = getStorage()
    try {
      // Solo persistimos uid y email; jamás contraseñas ni tokens.
      const sanitized = accounts.map(({ uid, email }) => ({ uid, email }))
      storage.setItem(MOCK_AUTH_ACCOUNTS_KEY, JSON.stringify(sanitized))
    } catch (error) {
      throw toError(error, 'No pudimos guardar la cuenta demo en almacenamiento local.')
    }
  }

  function readSession(): AuthUser | null {
    const storage = getStorage()
    let raw: string | null
    try {
      raw = storage.getItem(MOCK_AUTH_SESSION_KEY)
    } catch (error) {
      throw toError(error, 'No pudimos leer la sesión local.')
    }

    if (raw === null) {
      return null
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      throw new Error('No pudimos restaurar tu sesión porque los datos locales están dañados.')
    }

    if (!isStoredAccountValid(parsed)) {
      throw new Error('La sesión almacenada tiene un formato inválido.')
    }

    return { uid: parsed.uid, email: parsed.email }
  }

  function writeSession(user: AuthUser | null): void {
    const storage = getStorage()
    try {
      if (user === null) {
        storage.removeItem(MOCK_AUTH_SESSION_KEY)
      } else {
        storage.setItem(
          MOCK_AUTH_SESSION_KEY,
          JSON.stringify({ uid: user.uid, email: user.email }),
        )
      }
    } catch (error) {
      throw toError(error, 'No pudimos actualizar la sesión en almacenamiento local.')
    }
  }

  function notify(user: AuthUser | null): void {
    const snapshot = user ? { uid: user.uid, email: user.email } : null
    for (const listener of listeners) {
      listener(snapshot)
    }
  }

  function validateCredentialsOrThrow(credentials: Credentials): string {
    const errors = validateLoginFields(credentials.email, credentials.password)
    if (hasAuthFormErrors(errors)) {
      throw new Error(errors.email ?? errors.password ?? 'Credenciales inválidas.')
    }
    return normalizeEmail(credentials.email)
  }

  return {
    isDemo: true,
    subscribe(onChange: (user: AuthUser | null) => void, onError: ErrorHandler): Unsubscribe {
      let active = true
      const wrappedListener: AuthListener = (user) => {
        if (active) {
          onChange(user)
        }
      }

      listeners.add(wrappedListener)

      queueMicrotask(() => {
        if (!active) {
          return
        }
        try {
          const session = readSession()
          if (active) {
            onChange(session)
          }
        } catch (error) {
          if (active) {
            onError(toError(error, 'No pudimos verificar tu sesión.'))
          }
        }
      })

      return () => {
        active = false
        listeners.delete(wrappedListener)
      }
    },

    async register(credentials: Credentials): Promise<AuthUser> {
      const email = validateCredentialsOrThrow(credentials)
      const accounts = readAccounts()

      if (accounts.some((account) => account.email === email)) {
        throw new Error('Ya existe una cuenta registrada con ese email.')
      }

      const created: StoredDemoAccount = {
        uid: generateUserId(),
        email,
      }

      writeAccounts([...accounts, created])
      writeSession(created)
      notify(created)

      return { uid: created.uid, email: created.email }
    },

    async login(credentials: Credentials): Promise<AuthUser> {
      const email = validateCredentialsOrThrow(credentials)
      const accounts = readAccounts()
      const found = accounts.find((account) => account.email === email)

      if (!found) {
        throw new Error(
          `No encontramos una cuenta demo con ese email. Podés registrarte o usar ${DEMO_USER_EMAIL}.`,
        )
      }

      const user: AuthUser = { uid: found.uid, email: found.email }
      writeSession(user)
      notify(user)

      return user
    },

    async loginWithGoogle(): Promise<AuthUser> {
      const accounts = readAccounts()
      const existing = accounts.find((account) => account.email === googleDemoEmail)

      if (existing) {
        const user: AuthUser = { uid: existing.uid, email: existing.email }
        writeSession(user)
        notify(user)
        return user
      }

      const created: StoredDemoAccount = {
        uid: generateUserId(),
        email: googleDemoEmail,
      }

      writeAccounts([...accounts, created])
      writeSession(created)
      notify(created)

      return { uid: created.uid, email: created.email }
    },

    async logout(): Promise<void> {
      writeSession(null)
      notify(null)
    },

    async sendAccountVerificationEmail(): Promise<void> {
      const session = readSession()
      if (!session) {
        throw new Error('Necesitás iniciar sesión para verificar el correo de tu cuenta.')
      }
    },

    async refreshSessionVerification(): Promise<boolean> {
      const session = readSession()
      if (!session) {
        throw new Error('Necesitás iniciar sesión para comprobar tu cuenta.')
      }
      return true
    },
  }
}
