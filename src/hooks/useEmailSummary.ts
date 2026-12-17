import { useCallback, useEffect, useRef, useState } from 'react'
import { emailService as defaultEmailService, type EmailService } from '../services'
import { ApiEmailError } from '../services/api/apiEmailService'
import type { EmailVerificationStatus } from '../services/emailService'

export type EmailSummaryStatus = 'idle' | 'loading' | 'success' | 'error'

export type EmailVerificationUiStatus =
  | 'checking'
  | EmailVerificationStatus
  | 'requesting'
  | 'error'

export interface EmailToastFeedback {
  readonly id: number
  readonly variant: 'success' | 'error'
  readonly message: string
}

export interface UseEmailSummaryOptions {
  readonly userId?: string | null
  readonly autoCheckVerification?: boolean
  readonly sendAccountVerificationEmail?: () => Promise<void>
  readonly refreshSessionVerification?: () => Promise<boolean>
}

export interface UseEmailSummaryResult {
  readonly status: EmailSummaryStatus
  readonly isSending: boolean
  readonly verificationStatus: EmailVerificationUiStatus
  readonly verificationError: string | null
  readonly isCheckingVerification: boolean
  readonly isRequestingVerification: boolean
  readonly isSendingAccountVerification: boolean
  readonly accountVerificationSent: boolean
  readonly feedback: EmailToastFeedback | null
  readonly checkVerificationStatus: (options?: {
    forceRefresh?: boolean
    notifyResult?: boolean
  }) => Promise<void>
  readonly requestVerification: (options?: { resend?: boolean }) => Promise<void>
  readonly sendFirebaseAccountVerification: () => Promise<void>
  readonly sendSummary: () => Promise<void>
  readonly dismissFeedback: () => void
}

interface ScopedVerificationState {
  readonly scopeKey: string
  readonly status: EmailVerificationUiStatus
  readonly error: string | null
  readonly isChecking: boolean
  readonly accountVerificationSent: boolean
}

const DEMO_SUCCESS_MESSAGE =
  'Resumen simulado enviado en modo demo (no se envió un correo real).'
const REAL_SUCCESS_MESSAGE =
  'Resumen de tareas enviado correctamente a tu correo.'

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }
  return fallback
}

export function useEmailSummary(
  service: EmailService = defaultEmailService,
  options: UseEmailSummaryOptions = {},
): UseEmailSummaryResult {
  const {
    userId,
    autoCheckVerification = Boolean(service.getVerificationStatus),
    sendAccountVerificationEmail,
    refreshSessionVerification,
  } = options

  const supportsVerification = Boolean(service.getVerificationStatus)
  const shouldAutoCheck = supportsVerification && autoCheckVerification
  const scopeKey = `${userId ?? '__anon__'}::${shouldAutoCheck ? 'check' : 'skip'}`

  const [status, setStatus] = useState<EmailSummaryStatus>('idle')
  const [scopedState, setScopedState] = useState<ScopedVerificationState>(() => ({
    scopeKey,
    status: shouldAutoCheck ? 'checking' : 'verified',
    error: null,
    isChecking: shouldAutoCheck,
    accountVerificationSent: false,
  }))
  const [isRequestingVerification, setIsRequestingVerification] = useState(false)
  const [isSendingAccountVerification, setIsSendingAccountVerification] = useState(false)
  const [feedback, setFeedback] = useState<EmailToastFeedback | null>(null)

  // Derivación limpia por sesión/alcance: evita flashes entre cuentas y setState síncrono en useEffect
  const activeVerification: ScopedVerificationState =
    scopedState.scopeKey === scopeKey
      ? scopedState
      : {
          scopeKey,
          status: shouldAutoCheck ? 'checking' : 'verified',
          error: null,
          isChecking: shouldAutoCheck,
          accountVerificationSent: false,
        }

  const inFlightSendRef = useRef(false)
  const inFlightVerifyRef = useRef(false)
  const isMountedRef = useRef(true)
  const feedbackIdRef = useRef(0)
  const verificationSeqRef = useRef(0)

  const pushFeedback = useCallback((variant: 'success' | 'error', message: string) => {
    feedbackIdRef.current += 1
    setFeedback({
      id: feedbackIdRef.current,
      variant,
      message,
    })
  }, [])

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!shouldAutoCheck || !service.getVerificationStatus) {
      return
    }

    const seq = ++verificationSeqRef.current
    let active = true

    service
      .getVerificationStatus({ forceRefreshToken: false })
      .then((result) => {
        if (!active || !isMountedRef.current || verificationSeqRef.current !== seq) {
          return
        }
        setScopedState({
          scopeKey,
          status: result.status,
          error: null,
          isChecking: false,
          accountVerificationSent: false,
        })
      })
      .catch((error: unknown) => {
        if (!active || !isMountedRef.current || verificationSeqRef.current !== seq) {
          return
        }
        setScopedState({
          scopeKey,
          status: 'error',
          error: getErrorMessage(
            error,
            'No pudimos comprobar el estado de verificación de tu correo.',
          ),
          isChecking: false,
          accountVerificationSent: false,
        })
      })

    return () => {
      active = false
    }
  }, [scopeKey, service, shouldAutoCheck])

  const checkVerificationStatus = useCallback(
    async (checkOpts?: { forceRefresh?: boolean; notifyResult?: boolean }) => {
      if (!service.getVerificationStatus) {
        setScopedState({
          scopeKey,
          status: 'verified',
          error: null,
          isChecking: false,
          accountVerificationSent: false,
        })
        return
      }

      const seq = ++verificationSeqRef.current
      setScopedState((prev) => ({
        scopeKey,
        status:
          prev.scopeKey === scopeKey && prev.status !== 'error'
            ? prev.status
            : 'checking',
        error: null,
        isChecking: true,
        accountVerificationSent:
          prev.scopeKey === scopeKey ? prev.accountVerificationSent : false,
      }))

      try {
        if (checkOpts?.forceRefresh && refreshSessionVerification) {
          await refreshSessionVerification()
        }

        const result = await service.getVerificationStatus({
          forceRefreshToken: Boolean(checkOpts?.forceRefresh),
        })

        if (!isMountedRef.current || verificationSeqRef.current !== seq) {
          return
        }

        setScopedState((prev) => ({
          scopeKey,
          status: result.status,
          error: null,
          isChecking: false,
          accountVerificationSent:
            result.status === 'firebase_unverified' && prev.scopeKey === scopeKey
              ? prev.accountVerificationSent
              : false,
        }))

        if (checkOpts?.notifyResult) {
          if (result.status === 'verified') {
            pushFeedback(
              'success',
              '¡Correo verificado! Ya podés enviar el resumen de tus tareas.',
            )
          } else if (result.status === 'pending') {
            pushFeedback(
              'error',
              'Tu correo todavía figura pendiente en AWS SES. Confirmá el enlace en tu bandeja o spam y volvé a comprobar.',
            )
          } else if (result.status === 'firebase_unverified') {
            pushFeedback(
              'error',
              'Todavía falta confirmar el correo de verificación de tu cuenta.',
            )
          } else if (result.status === 'temporary_failure') {
            pushFeedback(
              'error',
              'AWS SES informó un fallo temporal. Volvé a comprobar en unos minutos.',
            )
          }
        }
      } catch (error) {
        if (!isMountedRef.current || verificationSeqRef.current !== seq) {
          return
        }
        const message = getErrorMessage(
          error,
          'No pudimos comprobar el estado de verificación de tu correo.',
        )
        setScopedState({
          scopeKey,
          status: 'error',
          error: message,
          isChecking: false,
          accountVerificationSent: false,
        })
        if (checkOpts?.notifyResult) {
          pushFeedback('error', message)
        }
      }
    },
    [pushFeedback, refreshSessionVerification, scopeKey, service],
  )

  const requestVerification = useCallback(
    async (requestOpts?: { resend?: boolean }) => {
      if (!service.requestEmailVerification || inFlightVerifyRef.current) {
        return
      }

      inFlightVerifyRef.current = true
      const seq = ++verificationSeqRef.current
      const previousStatus = activeVerification.status
      setIsRequestingVerification(true)
      setScopedState({
        scopeKey,
        status: 'requesting',
        error: null,
        isChecking: false,
        accountVerificationSent: false,
      })

      try {
        const result = await service.requestEmailVerification({
          resend: Boolean(requestOpts?.resend),
        })

        if (!isMountedRef.current || verificationSeqRef.current !== seq) {
          return
        }

        setScopedState({
          scopeKey,
          status: result.status,
          error: null,
          isChecking: false,
          accountVerificationSent: false,
        })

        if (result.status === 'verified') {
          pushFeedback(
            'success',
            'Tu correo ya estaba verificado. Podés enviar el resumen de tus tareas.',
          )
        } else if (result.resent) {
          pushFeedback(
            'success',
            'Reenviamos el correo de verificación de AWS SES. Revisá tu bandeja de entrada o spam.',
          )
        } else if (result.alreadyPending) {
          pushFeedback(
            'success',
            'Ya enviamos un enlace de verificación a tu correo. Revisá tu bandeja o spam.',
          )
        } else {
          pushFeedback(
            'success',
            'Te enviamos un correo de verificación de AWS SES. Confirmá el enlace y luego comprobá el estado.',
          )
        }
      } catch (error) {
        if (!isMountedRef.current || verificationSeqRef.current !== seq) {
          return
        }
        const message = getErrorMessage(
          error,
          'No pudimos solicitar la verificación de tu correo en este momento.',
        )

        if (error instanceof ApiEmailError && error.verificationStatus) {
          setScopedState({
            scopeKey,
            status: error.verificationStatus,
            error: null,
            isChecking: false,
            accountVerificationSent: false,
          })
        } else if (
          previousStatus === 'pending' ||
          previousStatus === 'expired' ||
          previousStatus === 'not_verified'
        ) {
          setScopedState({
            scopeKey,
            status: previousStatus,
            error: null,
            isChecking: false,
            accountVerificationSent: false,
          })
        } else {
          setScopedState({
            scopeKey,
            status: 'error',
            error: message,
            isChecking: false,
            accountVerificationSent: false,
          })
        }

        pushFeedback('error', message)
      } finally {
        inFlightVerifyRef.current = false
        if (isMountedRef.current && verificationSeqRef.current === seq) {
          setIsRequestingVerification(false)
        }
      }
    },
    [activeVerification.status, pushFeedback, scopeKey, service],
  )

  const sendFirebaseAccountVerification = useCallback(async () => {
    if (!sendAccountVerificationEmail || isSendingAccountVerification) {
      return
    }

    setIsSendingAccountVerification(true)
    try {
      await sendAccountVerificationEmail()
      if (!isMountedRef.current) {
        return
      }
      setScopedState((prev) => ({
        scopeKey,
        status: prev.scopeKey === scopeKey ? prev.status : 'firebase_unverified',
        error: null,
        isChecking: false,
        accountVerificationSent: true,
      }))
      pushFeedback(
        'success',
        'Te enviamos un correo para verificar tu cuenta. Confirmalo y luego tocá «Ya verifiqué».',
      )
    } catch (error) {
      if (!isMountedRef.current) {
        return
      }
      pushFeedback(
        'error',
        getErrorMessage(
          error,
          'No pudimos enviar el correo de verificación de tu cuenta.',
        ),
      )
    } finally {
      if (isMountedRef.current) {
        setIsSendingAccountVerification(false)
      }
    }
  }, [isSendingAccountVerification, pushFeedback, scopeKey, sendAccountVerificationEmail])

  const dismissFeedback = useCallback(() => {
    setFeedback(null)
    setStatus((current) => (current === 'loading' ? 'loading' : 'idle'))
  }, [])

  const sendSummary = useCallback(async () => {
    if (inFlightSendRef.current) {
      return
    }

    inFlightSendRef.current = true
    setStatus('loading')
    setFeedback(null)

    try {
      await service.sendSummary()
      if (!isMountedRef.current) {
        return
      }
      const isDemo = service.isDemo ?? true
      setStatus('success')
      pushFeedback('success', isDemo ? DEMO_SUCCESS_MESSAGE : REAL_SUCCESS_MESSAGE)
    } catch (error) {
      if (!isMountedRef.current) {
        return
      }

      if (error instanceof ApiEmailError) {
        if (error.code === 'firebase_email_unverified') {
          setScopedState({
            scopeKey,
            status: 'firebase_unverified',
            error: null,
            isChecking: false,
            accountVerificationSent: false,
          })
        } else if (error.verificationStatus) {
          setScopedState({
            scopeKey,
            status: error.verificationStatus,
            error: null,
            isChecking: false,
            accountVerificationSent: false,
          })
        }
      }

      setStatus('error')
      pushFeedback('error', getErrorMessage(error, 'No pudimos enviar el resumen por email.'))
    } finally {
      inFlightSendRef.current = false
    }
  }, [pushFeedback, scopeKey, service])

  return {
    status,
    isSending: status === 'loading',
    verificationStatus: activeVerification.status,
    verificationError: activeVerification.error,
    isCheckingVerification: activeVerification.isChecking,
    isRequestingVerification,
    isSendingAccountVerification,
    accountVerificationSent: activeVerification.accountVerificationSent,
    feedback,
    checkVerificationStatus,
    requestVerification,
    sendFirebaseAccountVerification,
    sendSummary,
    dismissFeedback,
  }
}
