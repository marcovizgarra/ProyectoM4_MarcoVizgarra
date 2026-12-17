import type { AuthUser, Credentials } from '../types/auth'
import type { ErrorHandler, Unsubscribe } from '../types/task'

export const DEMO_USER_EMAIL = 'demo@todoapp.local'
export const DEMO_GOOGLE_EMAIL = 'google.demo@todoapp.local'

export interface AuthService {
  readonly isDemo?: boolean
  register(credentials: Credentials): Promise<AuthUser>
  login(credentials: Credentials): Promise<AuthUser>
  loginWithGoogle(): Promise<AuthUser>
  logout(): Promise<void>
  sendAccountVerificationEmail?(): Promise<void>
  refreshSessionVerification?(): Promise<boolean>
  subscribe(onChange: (user: AuthUser | null) => void, onError: ErrorHandler): Unsubscribe
}
