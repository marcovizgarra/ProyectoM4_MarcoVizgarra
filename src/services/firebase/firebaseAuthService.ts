import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth'
import type { AuthUser, Credentials } from '../../types/auth'
import type { ErrorHandler, Unsubscribe } from '../../types/task'
import {
  hasAuthFormErrors,
  normalizeEmail,
  validateLoginFields,
} from '../../utils/authValidation'
import type { AuthService } from '../authService'
import { getFirebaseApp } from './firebaseConfig'

const AUTH_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  'auth/invalid-credential': 'Email o contraseña incorrectos.',
  'auth/user-not-found': 'Email o contraseña incorrectos.',
  'auth/wrong-password': 'Email o contraseña incorrectos.',
  'auth/email-already-in-use':
    'Ya existe una cuenta registrada con ese email. Iniciá sesión con tu contraseña o con Google.',
  'auth/invalid-email': 'Ingresá un email válido.',
  'auth/weak-password': 'La contraseña es demasiado débil. Usá al menos 6 caracteres.',
  'auth/too-many-requests':
    'Demasiados intentos fallidos. Esperá unos minutos e intentá nuevamente.',
  'auth/network-request-failed':
    'No pudimos conectarnos con el servidor de autenticación. Verificá tu conexión.',
  'auth/user-disabled': 'Esta cuenta se encuentra deshabilitada.',
  'auth/operation-not-allowed':
    'Este método de acceso no está habilitado en Firebase Authentication.',
  'auth/popup-closed-by-user': 'Cancelaste el inicio de sesión con Google.',
  'auth/cancelled-popup-request':
    'Se canceló la ventana anterior de inicio de sesión con Google.',
  'auth/popup-blocked':
    'El navegador bloqueó la ventana emergente de Google. Permití los pop-ups e intentá nuevamente.',
  'auth/unauthorized-domain':
    'Este dominio no está autorizado en Firebase Authentication. Agregalo en Authorized domains de Firebase Console.',
  'auth/account-exists-with-different-credential':
    'Ya existe una cuenta registrada con ese email mediante otro método de acceso. Iniciá sesión con tu email y contraseña.',
}

export function mapFirebaseUser(user: User | null): AuthUser | null {
  if (!user) {
    return null
  }
  return {
    uid: user.uid,
    email: user.email,
  }
}

function getErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return null
  }
  const code = (error as { code?: unknown }).code
  return typeof code === 'string' ? code : null
}

export function mapFirebaseAuthError(error: unknown, fallback: string): Error {
  const code = getErrorCode(error)
  if (code && code in AUTH_ERROR_MESSAGES) {
    return new Error(AUTH_ERROR_MESSAGES[code], { cause: error })
  }
  return new Error(fallback, { cause: error })
}

function validateCredentialsOrThrow(credentials: Credentials): string {
  const errors = validateLoginFields(credentials.email, credentials.password)
  if (hasAuthFormErrors(errors)) {
    throw new Error(errors.email ?? errors.password ?? 'Credenciales inválidas.')
  }
  return normalizeEmail(credentials.email)
}

export function createFirebaseAuthService(authInstance?: Auth): AuthService {
  const resolveAuth = () => authInstance ?? getAuth(getFirebaseApp())

  return {
    isDemo: false,
    subscribe(
      onChange: (user: AuthUser | null) => void,
      onError: ErrorHandler,
    ): Unsubscribe {
      const auth = resolveAuth()
      return onAuthStateChanged(
        auth,
        (firebaseUser) => {
          onChange(mapFirebaseUser(firebaseUser))
        },
        (error) => {
          onError(mapFirebaseAuthError(error, 'No pudimos verificar tu sesión.'))
        },
      )
    },

    async register(credentials: Credentials): Promise<AuthUser> {
      const email = validateCredentialsOrThrow(credentials)
      const auth = resolveAuth()

      try {
        const result = await createUserWithEmailAndPassword(
          auth,
          email,
          credentials.password,
        )
        const mapped = mapFirebaseUser(result.user)
        if (!mapped) {
          throw new Error('No pudimos completar el registro de la cuenta.')
        }
        return mapped
      } catch (error) {
        throw mapFirebaseAuthError(error, 'No pudimos crear tu cuenta.')
      }
    },

    async login(credentials: Credentials): Promise<AuthUser> {
      const email = validateCredentialsOrThrow(credentials)
      const auth = resolveAuth()

      try {
        const result = await signInWithEmailAndPassword(
          auth,
          email,
          credentials.password,
        )
        const mapped = mapFirebaseUser(result.user)
        if (!mapped) {
          throw new Error('No pudimos completar el inicio de sesión.')
        }
        return mapped
      } catch (error) {
        throw mapFirebaseAuthError(error, 'No pudimos iniciar sesión.')
      }
    },

    async loginWithGoogle(): Promise<AuthUser> {
      const auth = resolveAuth()
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })

      try {
        const result = await signInWithPopup(auth, provider)
        const mapped = mapFirebaseUser(result.user)
        if (!mapped) {
          throw new Error('No pudimos completar el inicio de sesión con Google.')
        }
        return mapped
      } catch (error) {
        throw mapFirebaseAuthError(
          error,
          'No pudimos iniciar sesión con Google. Intentá nuevamente.',
        )
      }
    },

    async logout(): Promise<void> {
      const auth = resolveAuth()
      try {
        await signOut(auth)
      } catch (error) {
        throw mapFirebaseAuthError(error, 'No pudimos cerrar sesión.')
      }
    },

    async sendAccountVerificationEmail(): Promise<void> {
      const auth = resolveAuth()
      const currentUser = auth.currentUser
      if (!currentUser) {
        throw new Error('Necesitás iniciar sesión para verificar el correo de tu cuenta.')
      }

      try {
        await sendEmailVerification(currentUser)
      } catch (error) {
        throw mapFirebaseAuthError(
          error,
          'No pudimos enviar el correo de verificación de tu cuenta. Intentá nuevamente.',
        )
      }
    },

    async refreshSessionVerification(): Promise<boolean> {
      const auth = resolveAuth()
      const currentUser = auth.currentUser
      if (!currentUser) {
        throw new Error('Necesitás iniciar sesión para comprobar tu cuenta.')
      }

      try {
        await currentUser.reload()
        await currentUser.getIdToken(true)
        return Boolean(currentUser.emailVerified)
      } catch (error) {
        throw mapFirebaseAuthError(
          error,
          'No pudimos actualizar el estado de verificación de tu sesión.',
        )
      }
    },
  }
}
