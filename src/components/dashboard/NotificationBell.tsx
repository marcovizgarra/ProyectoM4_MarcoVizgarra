import { useEffect, useId, useRef, useState } from 'react'
import type { EmailVerificationUiStatus } from '../../hooks/useEmailSummary'
import { Button } from '../ui/Button'
import { BellIcon, CloseIcon } from '../ui/Icons'
import './NotificationBell.css'

const TEMPORARY_NOTICE_STORAGE_PREFIX = 'todoapp:v1:email-notice-seen:'
const TEMPORARY_NOTICE_DURATION_MS = 5000

export interface NotificationBellProps {
  userId: string
  verificationStatus: EmailVerificationUiStatus
  verificationError: string | null
  isCheckingVerification: boolean
  isRequestingVerification: boolean
  isSendingAccountVerification: boolean
  accountVerificationSent: boolean
  noticeDurationMs?: number
  onRequestVerification: (resend?: boolean) => void
  onCheckVerification: (forceRefresh?: boolean) => void
  onSendAccountVerification?: () => void
}

function isActionableUnverifiedStatus(status: EmailVerificationUiStatus): boolean {
  return (
    status === 'not_verified' ||
    status === 'pending' ||
    status === 'expired' ||
    status === 'firebase_unverified'
  )
}

function hasPendingIndicator(status: EmailVerificationUiStatus): boolean {
  return (
    isActionableUnverifiedStatus(status) ||
    status === 'temporary_failure' ||
    status === 'error'
  )
}

function hasSeenNoticeForUser(userId: string): boolean {
  if (typeof window === 'undefined') {
    return false
  }
  try {
    return window.sessionStorage.getItem(`${TEMPORARY_NOTICE_STORAGE_PREFIX}${userId}`) === '1'
  } catch {
    return false
  }
}

function markNoticeSeenForUser(userId: string): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.sessionStorage.setItem(`${TEMPORARY_NOTICE_STORAGE_PREFIX}${userId}`, '1')
  } catch {
    // Si sessionStorage no está disponible, fallbackSeenRef evita repeticiones en el montaje actual.
  }
}

export function NotificationBell({
  userId,
  verificationStatus,
  verificationError,
  isCheckingVerification,
  isRequestingVerification,
  isSendingAccountVerification,
  accountVerificationSent,
  noticeDurationMs = TEMPORARY_NOTICE_DURATION_MS,
  onRequestVerification,
  onCheckVerification,
  onSendAccountVerification,
}: NotificationBellProps) {
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [visibleNotice, setVisibleNotice] = useState<{
    readonly userId: string
    readonly status: EmailVerificationUiStatus
  } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const fallbackSeenRef = useRef<Set<string>>(new Set())
  const panelId = useId()
  const noticeTitleId = useId()

  const showPendingBadge = hasPendingIndicator(verificationStatus)
  const shouldTriggerTemporaryNotice = isActionableUnverifiedStatus(verificationStatus)
  const isNoticeVisible =
    visibleNotice !== null &&
    visibleNotice.userId === userId &&
    visibleNotice.status === verificationStatus &&
    shouldTriggerTemporaryNotice &&
    !isPanelOpen

  // Mostrar aviso temporal una sola vez por sesión/usuario cuando se detecta correo sin verificar.
  useEffect(() => {
    if (
      !shouldTriggerTemporaryNotice ||
      fallbackSeenRef.current.has(userId) ||
      hasSeenNoticeForUser(userId)
    ) {
      return
    }

    fallbackSeenRef.current.add(userId)
    markNoticeSeenForUser(userId)

    const triggeredStatus = verificationStatus
    const showTimer = window.setTimeout(() => {
      setVisibleNotice({ userId, status: triggeredStatus })
    }, 0)

    const hideTimer =
      noticeDurationMs > 0
        ? window.setTimeout(() => {
            setVisibleNotice((current) =>
              current && current.userId === userId ? null : current,
            )
          }, noticeDurationMs)
        : null

    return () => {
      window.clearTimeout(showTimer)
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer)
      }
    }
  }, [noticeDurationMs, shouldTriggerTemporaryNotice, userId, verificationStatus])

  useEffect(() => {
    if (!isPanelOpen) {
      return
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setIsPanelOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setIsPanelOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isPanelOpen])

  const handleTogglePanel = () => {
    setVisibleNotice(null)
    setIsPanelOpen((prev) => !prev)
  }

  const handleDismissNotice = () => {
    setVisibleNotice(null)
  }

  const triggerLabel = showPendingBadge
    ? 'Notificaciones: verificación de correo pendiente'
    : 'Notificaciones'

  return (
    <div className="notification-bell" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`notification-bell__trigger${
          showPendingBadge ? ' notification-bell__trigger--pending' : ''
        }`}
        aria-label={triggerLabel}
        aria-haspopup="dialog"
        aria-expanded={isPanelOpen}
        aria-controls={isPanelOpen ? panelId : undefined}
        onClick={handleTogglePanel}
      >
        <span className="notification-bell__icon" aria-hidden="true">
          <BellIcon size={20} />
        </span>
        {showPendingBadge ? (
          <span className="notification-bell__dot" aria-hidden="true" />
        ) : null}
      </button>

      {isNoticeVisible ? (
        <div
          className="notification-bell__notice"
          role="status"
          aria-live="polite"
          aria-labelledby={noticeTitleId}
        >
          <div className="notification-bell__notice-header">
            <strong id={noticeTitleId} className="notification-bell__notice-title">
              Activá los resúmenes por email
            </strong>
            <button
              type="button"
              className="notification-bell__close"
              aria-label="Cerrar aviso"
              onClick={handleDismissNotice}
            >
              <CloseIcon size={14} />
            </button>
          </div>
          <p className="notification-bell__notice-text">
            Verificá tu correo electrónico para poder recibir el resumen de tus tareas.
          </p>
        </div>
      ) : null}

      {isPanelOpen ? (
        <div
          id={panelId}
          className="notification-bell__panel"
          role="dialog"
          aria-label="Estado de verificación de correo"
        >
          <div className="notification-bell__panel-header">
            <span className="notification-bell__panel-title">Resúmenes por email</span>
            <button
              type="button"
              className="notification-bell__close"
              aria-label="Cerrar notificaciones"
              onClick={() => {
                setIsPanelOpen(false)
                triggerRef.current?.focus()
              }}
            >
              <CloseIcon size={14} />
            </button>
          </div>

          {verificationStatus === 'verified' ? (
            <p className="notification-bell__panel-text">
              Tu correo está verificado. No tenés notificaciones pendientes.
            </p>
          ) : null}

          {verificationStatus === 'checking' ? (
            <p className="notification-bell__panel-text">
              Comprobando el estado de verificación de tu correo...
            </p>
          ) : null}

          {verificationStatus === 'requesting' ? (
            <p className="notification-bell__panel-text">
              Solicitando verificación de correo en AWS SES...
            </p>
          ) : null}

          {verificationStatus === 'firebase_unverified' ? (
            <>
              <p className="notification-bell__panel-text">
                {accountVerificationSent
                  ? 'Confirmá el correo de Firebase Authentication y luego comprobá tu cuenta sin cerrar sesión.'
                  : 'Primero debés verificar tu correo en Firebase Authentication para habilitar los resúmenes en AWS SES.'}
              </p>
              <div className="notification-bell__panel-actions">
                {onSendAccountVerification ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isSendingAccountVerification || isCheckingVerification}
                    aria-busy={isSendingAccountVerification}
                    onClick={onSendAccountVerification}
                  >
                    {isSendingAccountVerification
                      ? 'Enviando...'
                      : accountVerificationSent
                        ? 'Reenviar correo'
                        : 'Verificar cuenta'}
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isCheckingVerification || isSendingAccountVerification}
                  aria-busy={isCheckingVerification}
                  onClick={() => onCheckVerification(true)}
                >
                  {isCheckingVerification ? 'Comprobando...' : 'Ya verifiqué'}
                </Button>
              </div>
            </>
          ) : null}

          {verificationStatus === 'not_verified' ? (
            <>
              <p className="notification-bell__panel-text">
                Para recibir el resumen de tus tareas por email, necesitás verificar tu dirección de correo en AWS SES.
              </p>
              <div className="notification-bell__panel-actions">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isRequestingVerification || isCheckingVerification}
                  onClick={() => onRequestVerification(false)}
                >
                  Verificar mi correo
                </Button>
              </div>
            </>
          ) : null}

          {verificationStatus === 'pending' ? (
            <>
              <p className="notification-bell__panel-text">
                Revisá tu bandeja de entrada y confirmá el enlace de AWS SES. Si no encontrás el correo, revisá la carpeta de spam.
              </p>
              <div className="notification-bell__panel-actions">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isCheckingVerification || isRequestingVerification}
                  aria-busy={isCheckingVerification}
                  onClick={() => onCheckVerification(false)}
                >
                  {isCheckingVerification ? 'Comprobando...' : 'Comprobar verificación'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isRequestingVerification || isCheckingVerification}
                  onClick={() => onRequestVerification(true)}
                >
                  Reenviar correo
                </Button>
              </div>
            </>
          ) : null}

          {verificationStatus === 'expired' ? (
            <>
              <p className="notification-bell__panel-text">
                El enlace de verificación de AWS SES venció. Solicitá uno nuevo para habilitar los resúmenes.
              </p>
              <div className="notification-bell__panel-actions">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isRequestingVerification || isCheckingVerification}
                  onClick={() => onRequestVerification(true)}
                >
                  Reenviar correo
                </Button>
              </div>
            </>
          ) : null}

          {verificationStatus === 'temporary_failure' ? (
            <>
              <p className="notification-bell__panel-text">
                AWS SES reportó un fallo temporal al verificar tu correo. Volvé a comprobar en unos minutos.
              </p>
              <div className="notification-bell__panel-actions">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isCheckingVerification}
                  aria-busy={isCheckingVerification}
                  onClick={() => onCheckVerification(false)}
                >
                  {isCheckingVerification ? 'Comprobando...' : 'Comprobar verificación'}
                </Button>
              </div>
            </>
          ) : null}

          {verificationStatus === 'error' ? (
            <>
              <p className="notification-bell__panel-text notification-bell__panel-text--error">
                {verificationError ??
                  'No pudimos comprobar el estado de verificación de tu correo.'}
              </p>
              <div className="notification-bell__panel-actions">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isCheckingVerification}
                  aria-busy={isCheckingVerification}
                  onClick={() => onCheckVerification(false)}
                >
                  {isCheckingVerification ? 'Reintentando...' : 'Reintentar'}
                </Button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
