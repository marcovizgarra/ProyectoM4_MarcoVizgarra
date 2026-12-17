import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  authMode,
  authService as defaultAuthService,
  type AuthService,
} from '../services'
import type { AuthUser, Credentials } from '../types/auth'
import { AuthContext, type AuthContextValue } from './authContextValue'

interface AuthSnapshot {
  readonly resolved: boolean
  readonly user: AuthUser | null
  readonly error: string | null
}

export interface AuthProviderProps {
  service?: AuthService
  isDemoMode?: boolean
  children: ReactNode
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim().length > 0 ? error.message : fallback
}

export function AuthProvider({
  service = defaultAuthService,
  isDemoMode,
  children,
}: AuthProviderProps) {
  const resolvedDemoMode = isDemoMode ?? service.isDemo ?? authMode === 'mock'
  const [snapshot, setSnapshot] = useState<AuthSnapshot>({
    resolved: false,
    user: null,
    error: null,
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let isActive = true

    const unsubscribe = service.subscribe(
      (nextUser) => {
        if (!isActive) {
          return
        }
        setSnapshot({
          resolved: true,
          user: nextUser,
          error: null,
        })
      },
      (err) => {
        if (!isActive) {
          return
        }
        setSnapshot({
          resolved: true,
          user: null,
          error: getErrorMessage(err, 'No pudimos verificar tu sesión.'),
        })
      },
    )

    return () => {
      isActive = false
      unsubscribe()
    }
  }, [service])

  const clearError = useCallback(() => {
    setSnapshot((prev) => ({ ...prev, error: null }))
  }, [])

  const login = useCallback(
    async (credentials: Credentials) => {
      setIsSubmitting(true)
      setSnapshot((prev) => ({ ...prev, error: null }))
      try {
        return await service.login(credentials)
      } catch (err) {
        const message = getErrorMessage(err, 'No pudimos iniciar sesión.')
        setSnapshot((prev) => ({ ...prev, error: message }))
        throw new Error(message, { cause: err })
      } finally {
        setIsSubmitting(false)
      }
    },
    [service],
  )

  const loginWithGoogle = useCallback(async () => {
    setIsSubmitting(true)
    setSnapshot((prev) => ({ ...prev, error: null }))
    try {
      return await service.loginWithGoogle()
    } catch (err) {
      const message = getErrorMessage(err, 'No pudimos iniciar sesión con Google.')
      setSnapshot((prev) => ({ ...prev, error: message }))
      throw new Error(message, { cause: err })
    } finally {
      setIsSubmitting(false)
    }
  }, [service])

  const register = useCallback(
    async (credentials: Credentials) => {
      setIsSubmitting(true)
      setSnapshot((prev) => ({ ...prev, error: null }))
      try {
        return await service.register(credentials)
      } catch (err) {
        const message = getErrorMessage(err, 'No pudimos crear tu cuenta.')
        setSnapshot((prev) => ({ ...prev, error: message }))
        throw new Error(message, { cause: err })
      } finally {
        setIsSubmitting(false)
      }
    },
    [service],
  )

  const logout = useCallback(async () => {
    setIsSubmitting(true)
    setSnapshot((prev) => ({ ...prev, error: null }))
    try {
      await service.logout()
    } catch (err) {
      const message = getErrorMessage(err, 'No pudimos cerrar sesión.')
      setSnapshot((prev) => ({ ...prev, error: message }))
      throw new Error(message, { cause: err })
    } finally {
      setIsSubmitting(false)
    }
  }, [service])

  const sendAccountVerificationEmail = useCallback(async () => {
    if (!service.sendAccountVerificationEmail) {
      return
    }
    try {
      await service.sendAccountVerificationEmail()
    } catch (err) {
      const message = getErrorMessage(
        err,
        'No pudimos enviar el correo de verificación de tu cuenta.',
      )
      throw new Error(message, { cause: err })
    }
  }, [service])

  const refreshSessionVerification = useCallback(async () => {
    if (!service.refreshSessionVerification) {
      return true
    }
    try {
      return await service.refreshSessionVerification()
    } catch (err) {
      const message = getErrorMessage(
        err,
        'No pudimos actualizar el estado de verificación de tu sesión.',
      )
      throw new Error(message, { cause: err })
    }
  }, [service])

  const value: AuthContextValue = {
    user: snapshot.user,
    loading: !snapshot.resolved,
    error: snapshot.error,
    isSubmitting,
    isDemoMode: resolvedDemoMode,
    login,
    loginWithGoogle,
    register,
    logout,
    sendAccountVerificationEmail,
    refreshSessionVerification,
    clearError,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
