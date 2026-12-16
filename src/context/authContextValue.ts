import { createContext } from 'react'
import type { AuthUser, Credentials } from '../types/auth'

export interface AuthContextValue {
  readonly user: AuthUser | null
  readonly loading: boolean
  readonly error: string | null
  readonly isSubmitting: boolean
  readonly isDemoMode: boolean
  readonly login: (credentials: Credentials) => Promise<AuthUser>
  readonly loginWithGoogle: () => Promise<AuthUser>
  readonly register: (credentials: Credentials) => Promise<AuthUser>
  readonly logout: () => Promise<void>
  readonly sendAccountVerificationEmail: () => Promise<void>
  readonly refreshSessionVerification: () => Promise<boolean>
  readonly clearError: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
