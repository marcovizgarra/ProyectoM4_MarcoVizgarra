import { useCallback, useEffect, useRef, useState } from 'react'
import { emailService as defaultEmailService, type EmailService } from '../services'

export type EmailSummaryStatus = 'idle' | 'loading' | 'success' | 'error'

export interface EmailToastFeedback {
  readonly id: number
  readonly variant: 'success' | 'error'
  readonly message: string
}

export interface UseEmailSummaryResult {
  readonly status: EmailSummaryStatus
  readonly isSending: boolean
  readonly feedback: EmailToastFeedback | null
  readonly sendSummary: () => Promise<void>
  readonly dismissFeedback: () => void
}

const DEMO_SUCCESS_MESSAGE =
  'Resumen simulado enviado en modo demo (no se envió un correo real).'
const REAL_SUCCESS_MESSAGE =
  'Resumen de tareas enviado correctamente a tu correo.'

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }
  return 'No pudimos enviar el resumen por email.'
}

export function useEmailSummary(
  service: EmailService = defaultEmailService,
): UseEmailSummaryResult {
  const [status, setStatus] = useState<EmailSummaryStatus>('idle')
  const [feedback, setFeedback] = useState<EmailToastFeedback | null>(null)
  const inFlightRef = useRef(false)
  const isMountedRef = useRef(true)
  const feedbackIdRef = useRef(0)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const dismissFeedback = useCallback(() => {
    setFeedback(null)
    setStatus((current) => (current === 'loading' ? 'loading' : 'idle'))
  }, [])

  const sendSummary = useCallback(async () => {
    if (inFlightRef.current) {
      return
    }

    inFlightRef.current = true
    setStatus('loading')
    setFeedback(null)

    try {
      await service.sendSummary()
      if (!isMountedRef.current) {
        return
      }
      feedbackIdRef.current += 1
      const isDemo = service.isDemo ?? true
      setStatus('success')
      setFeedback({
        id: feedbackIdRef.current,
        variant: 'success',
        message: isDemo ? DEMO_SUCCESS_MESSAGE : REAL_SUCCESS_MESSAGE,
      })
    } catch (error) {
      if (!isMountedRef.current) {
        return
      }
      feedbackIdRef.current += 1
      setStatus('error')
      setFeedback({
        id: feedbackIdRef.current,
        variant: 'error',
        message: getErrorMessage(error),
      })
    } finally {
      inFlightRef.current = false
    }
  }, [service])

  return {
    status,
    isSending: status === 'loading',
    feedback,
    sendSummary,
    dismissFeedback,
  }
}
