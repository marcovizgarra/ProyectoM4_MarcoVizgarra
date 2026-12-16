import { Button } from '../ui/Button'
import { MailIcon } from '../ui/Icons'
import type { EmailVerificationUiStatus } from '../../hooks/useEmailSummary'
import './EmailSummaryPanel.css'

export interface EmailSummaryPanelProps {
  verificationStatus: EmailVerificationUiStatus
  verificationError: string | null
  isTasksLoading: boolean
  isSendingSummary: boolean
  isCheckingVerification: boolean
  isRequestingVerification: boolean
  isSendingAccountVerification: boolean
  accountVerificationSent: boolean
  onSendSummary: () => void
  onRequestVerification: (resend?: boolean) => void
  onCheckVerification: (forceRefresh?: boolean) => void
  onSendAccountVerification?: () => void
}

export function EmailSummaryPanel({
  verificationStatus,
  verificationError,
  isTasksLoading,
  isSendingSummary,
  isCheckingVerification,
  isRequestingVerification,
  isSendingAccountVerification,
  accountVerificationSent,
  onSendSummary,
  onRequestVerification,
  onCheckVerification,
  onSendAccountVerification,
}: EmailSummaryPanelProps) {
  if (verificationStatus === 'verified') {
    return (
      <Button
        variant="secondary"
        fullWidth
        disabled={isTasksLoading || isSendingSummary}
        aria-busy={isSendingSummary}
        onClick={onSendSummary}
      >
        <MailIcon size={18} />
        <span>
          {isSendingSummary ? 'Enviando resumen...' : 'Enviar resumen por email'}
        </span>
      </Button>
    )
  }

  if (verificationStatus === 'checking') {
    return (
      <div
        className="email-summary-panel email-summary-panel--checking"
        role="status"
        aria-live="polite"
      >
        <span className="email-summary-panel__info">
          <MailIcon size={16} />
          <span>Comprobando estado de verificación de tu correo...</span>
        </span>
      </div>
    )
  }

  if (verificationStatus === 'requesting') {
    return (
      <div
        className="email-summary-panel"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <span className="email-summary-panel__info">
          <MailIcon size={16} />
          <span>Solicitando verificación en AWS SES...</span>
        </span>
        <div className="email-summary-panel__actions">
          <Button variant="secondary" size="sm" disabled aria-busy="true">
            Solicitando...
          </Button>
        </div>
      </div>
    )
  }

  if (verificationStatus === 'firebase_unverified') {
    return (
      <div className="email-summary-panel email-summary-panel--notice">
        <span className="email-summary-panel__info">
          <MailIcon size={16} />
          <span>
            {accountVerificationSent
              ? 'Confirmá el enlace de Firebase en tu correo y comprobá sin cerrar sesión.'
              : 'Verificá primero el correo de tu cuenta en Firebase para habilitar los resúmenes.'}
          </span>
        </span>
        <div className="email-summary-panel__actions">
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
      </div>
    )
  }

  if (verificationStatus === 'not_verified') {
    return (
      <div className="email-summary-panel">
        <span className="email-summary-panel__info">
          <MailIcon size={16} />
          <span>
            Para recibir el resumen de tus tareas por email, necesitás verificar tu dirección de correo.
          </span>
        </span>
        <div className="email-summary-panel__actions">
          <Button
            variant="secondary"
            size="sm"
            disabled={isRequestingVerification || isCheckingVerification}
            onClick={() => onRequestVerification(false)}
          >
            Verificar mi correo
          </Button>
        </div>
      </div>
    )
  }

  if (verificationStatus === 'pending') {
    return (
      <div className="email-summary-panel email-summary-panel--pending">
        <span className="email-summary-panel__info">
          <MailIcon size={16} />
          <span>
            Revisá tu bandeja de entrada y confirmá el enlace de verificación. Si no encontrás el correo, revisá la carpeta de spam.
          </span>
        </span>
        <div className="email-summary-panel__actions">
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
      </div>
    )
  }

  if (verificationStatus === 'expired') {
    return (
      <div className="email-summary-panel email-summary-panel--notice">
        <span className="email-summary-panel__info">
          <MailIcon size={16} />
          <span>
            El enlace de verificación venció. Solicitá uno nuevo para habilitar los resúmenes.
          </span>
        </span>
        <div className="email-summary-panel__actions">
          <Button
            variant="secondary"
            size="sm"
            disabled={isRequestingVerification || isCheckingVerification}
            onClick={() => onRequestVerification(true)}
          >
            Reenviar correo
          </Button>
        </div>
      </div>
    )
  }

  if (verificationStatus === 'temporary_failure') {
    return (
      <div className="email-summary-panel email-summary-panel--notice" role="status">
        <span className="email-summary-panel__info">
          <MailIcon size={16} />
          <span>AWS SES reportó un fallo temporal. Volvé a comprobar en unos minutos.</span>
        </span>
        <div className="email-summary-panel__actions">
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
      </div>
    )
  }

  return (
    <div className="email-summary-panel email-summary-panel--error" role="alert">
      <span className="email-summary-panel__info">
        <MailIcon size={16} />
        <span>
          {verificationError ??
            'No pudimos comprobar el estado de verificación de tu correo.'}
        </span>
      </span>
      <div className="email-summary-panel__actions">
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
    </div>
  )
}
