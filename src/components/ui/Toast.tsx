import { useEffect } from 'react'
import { CheckCircleIcon, CloseIcon, MailIcon } from './Icons'
import './Toast.css'

export type ToastVariant = 'success' | 'error'

export interface ToastProps {
  variant: ToastVariant
  message: string
  onClose: () => void
  durationMs?: number
}

export function Toast({
  variant,
  message,
  onClose,
  durationMs = 5000,
}: ToastProps) {
  useEffect(() => {
    if (durationMs <= 0) {
      return
    }

    const timerId = window.setTimeout(() => {
      onClose()
    }, durationMs)

    return () => {
      window.clearTimeout(timerId)
    }
  }, [durationMs, onClose])

  const isError = variant === 'error'

  return (
    <div className="ui-toast-region">
      <div
        className={`ui-toast ui-toast--${variant}`}
        role={isError ? 'alert' : 'status'}
        aria-live={isError ? 'assertive' : 'polite'}
        aria-atomic="true"
      >
        <span className="ui-toast__icon" aria-hidden="true">
          {isError ? <MailIcon size={18} /> : <CheckCircleIcon size={18} />}
        </span>
        <p className="ui-toast__message">{message}</p>
        <button
          type="button"
          className="ui-toast__close"
          aria-label="Cerrar notificación"
          onClick={onClose}
        >
          <CloseIcon size={16} />
        </button>
      </div>
    </div>
  )
}
