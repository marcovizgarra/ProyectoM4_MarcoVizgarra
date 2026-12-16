import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationBell } from '../../src/components/dashboard/NotificationBell'
import { DashboardPage } from '../../src/pages/DashboardPage'
import type { EmailService, EmailVerificationResult } from '../../src/services'
import { createMockTaskService } from '../../src/services/mocks/mockTaskService'

const notificationBellCss = readFileSync(
  resolve(process.cwd(), 'src/components/dashboard/NotificationBell.css'),
  'utf8',
)

function makeResult(status: EmailVerificationResult['status']): EmailVerificationResult {
  const verifiedForSending = status === 'verified'
  return {
    status,
    firebaseEmailVerified: status !== 'firebase_unverified',
    verifiedForSending,
    canSendSummary: verifiedForSending,
  }
}

describe('NotificationBell — campana, aviso temporal y fuente única de estado', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    window.localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('muestra indicador ámbar, aviso temporal de 5s una sola vez por sesión, cierre manual y respeto a prefers-reduced-motion', () => {
    vi.useFakeTimers()

    const { rerender } = render(
      <NotificationBell
        userId="user-notif-1"
        verificationStatus="not_verified"
        verificationError={null}
        isCheckingVerification={false}
        isRequestingVerification={false}
        isSendingAccountVerification={false}
        accountVerificationSent={false}
        noticeDurationMs={5000}
        onRequestVerification={vi.fn()}
        onCheckVerification={vi.fn()}
      />,
    )

    const bellButton = screen.getByRole('button', {
      name: /notificaciones: verificación de correo pendiente/i,
    })
    expect(bellButton).toHaveClass('notification-bell__trigger--pending')

    // El aviso temporal aparece automáticamente una vez al ingresar
    act(() => {
      vi.advanceTimersByTime(10)
    })
    expect(screen.getByText('Activá los resúmenes por email')).toBeInTheDocument()
    expect(
      screen.getByText(
        /verificá tu correo electrónico para poder recibir el resumen de tus tareas/i,
      ),
    ).toBeInTheDocument()

    // Desaparece automáticamente después de ~5 segundos conservando el indicador en la campana
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.queryByText('Activá los resúmenes por email')).not.toBeInTheDocument()
    expect(bellButton).toHaveClass('notification-bell__trigger--pending')

    // Un re-renderizado no vuelve a mostrar el aviso repetidamente
    rerender(
      <NotificationBell
        userId="user-notif-1"
        verificationStatus="pending"
        verificationError={null}
        isCheckingVerification={false}
        isRequestingVerification={false}
        isSendingAccountVerification={false}
        accountVerificationSent={false}
        noticeDurationMs={5000}
        onRequestVerification={vi.fn()}
        onCheckVerification={vi.fn()}
      />,
    )
    act(() => {
      vi.advanceTimersByTime(100)
    })
    expect(screen.queryByText('Activá los resúmenes por email')).not.toBeInTheDocument()

    // Al verificarse desaparece el indicador ámbar automáticamente
    rerender(
      <NotificationBell
        userId="user-notif-1"
        verificationStatus="verified"
        verificationError={null}
        isCheckingVerification={false}
        isRequestingVerification={false}
        isSendingAccountVerification={false}
        accountVerificationSent={false}
        onRequestVerification={vi.fn()}
        onCheckVerification={vi.fn()}
      />,
    )
    expect(
      screen.getByRole('button', { name: /^notificaciones$/i }),
    ).not.toHaveClass('notification-bell__trigger--pending')

    // Reglas CSS de glow, animación finita y prefers-reduced-motion
    expect(notificationBellCss).toContain('animation: notification-bell-glow 1.5s ease-in-out 3;')
    expect(notificationBellCss).toContain('@media (prefers-reduced-motion: reduce)')
    expect(notificationBellCss).toContain('animation: none;')
  })

  it('permite cerrar el aviso manualmente, abrir el panel desde la campana, ejecutar acción y cerrar con Escape devolviendo foco', async () => {
    const user = userEvent.setup()
    const onRequestVerification = vi.fn()

    render(
      <NotificationBell
        userId="user-notif-2"
        verificationStatus="not_verified"
        verificationError={null}
        isCheckingVerification={false}
        isRequestingVerification={false}
        isSendingAccountVerification={false}
        accountVerificationSent={false}
        noticeDurationMs={60_000}
        onRequestVerification={onRequestVerification}
        onCheckVerification={vi.fn()}
      />,
    )

    // Cierre manual del aviso temporal
    expect(await screen.findByText('Activá los resúmenes por email')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /cerrar aviso/i }))
    expect(screen.queryByText('Activá los resúmenes por email')).not.toBeInTheDocument()

    // Abrir panel desde la campana
    const trigger = screen.getByRole('button', {
      name: /notificaciones: verificación de correo pendiente/i,
    })
    await user.click(trigger)
    expect(
      screen.getByRole('dialog', { name: /estado de verificación de correo/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /verificar mi correo/i }))
    expect(onRequestVerification).toHaveBeenCalledWith(false)

    // Escape cierra el panel y devuelve foco al botón de la campana
    await user.keyboard('{Escape}')
    expect(
      screen.queryByRole('dialog', { name: /estado de verificación de correo/i }),
    ).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('comparte una única consulta de estado entre campana y footer en DashboardPage sin bloquear tareas', async () => {
    const user = userEvent.setup()
    const getVerificationStatus = vi.fn().mockResolvedValue(makeResult('not_verified'))
    const requestEmailVerification = vi.fn().mockResolvedValue(makeResult('pending'))

    const emailService: EmailService = {
      isDemo: false,
      getVerificationStatus,
      requestEmailVerification,
      sendSummary: vi.fn(),
    }

    render(
      <DashboardPage
        userId="user-shared-state"
        service={createMockTaskService()}
        emailService={emailService}
      />,
    )

    // Tanto footer como campana reflejan el mismo estado tras UNA sola consulta GET
    expect(
      await screen.findByRole('button', { name: /verificar mi correo/i }),
    ).toBeInTheDocument()
    expect(getVerificationStatus).toHaveBeenCalledTimes(1)
    expect(
      screen.getByRole('button', {
        name: /notificaciones: verificación de correo pendiente/i,
      }),
    ).toBeInTheDocument()

    // El aviso temporal no bloquea crear tareas en el dashboard
    await user.click(screen.getAllByRole('button', { name: /\+ nueva tarea/i })[0])
    expect(screen.getByRole('dialog', { name: /nueva tarea/i })).toBeInTheDocument()
  })
})
