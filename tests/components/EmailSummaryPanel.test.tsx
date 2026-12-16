import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { DashboardPage } from '../../src/pages/DashboardPage'
import type { EmailService, EmailVerificationResult } from '../../src/services'
import { ApiEmailError } from '../../src/services/api/apiEmailService'
import { createMockAuthService } from '../../src/services/mocks/mockAuthService'
import { createMockTaskService } from '../../src/services/mocks/mockTaskService'

const emailPanelCss = readFileSync(
  resolve(process.cwd(), 'src/components/dashboard/EmailSummaryPanel.css'),
  'utf8',
)

function makeResult(
  status: EmailVerificationResult['status'],
  extra?: Partial<EmailVerificationResult>,
): EmailVerificationResult {
  const verifiedForSending = status === 'verified'
  return {
    status,
    firebaseEmailVerified: status !== 'firebase_unverified',
    verifiedForSending,
    canSendSummary: verifiedForSending,
    ...extra,
  }
}

describe('EmailSummaryPanel y flujo de verificación SES en DashboardPage', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('recorre todos los estados de verificación SES: consultando, no verificado, solicitando, pendiente, comprobar y envío de resumen', async () => {
    const user = userEvent.setup()
    let resolveInitialCheck: ((value: EmailVerificationResult) => void) | null = null
    let resolveRequest: ((value: EmailVerificationResult) => void) | null = null
    let checkCalls = 0

    const emailService: EmailService = {
      isDemo: false,
      getVerificationStatus: vi.fn(() => {
        checkCalls += 1
        if (checkCalls === 1) {
          return new Promise<EmailVerificationResult>((resolve) => {
            resolveInitialCheck = resolve
          })
        }
        return Promise.resolve(makeResult('verified'))
      }),
      requestEmailVerification: vi.fn(
        () =>
          new Promise<EmailVerificationResult>((resolve) => {
            resolveRequest = resolve
          }),
      ),
      sendSummary: vi.fn().mockResolvedValue(undefined),
    }

    const taskService = createMockTaskService()
    render(<DashboardPage service={taskService} emailService={emailService} />)

    // 1. Consultando estado (sin bloquear el dashboard ni la lista de tareas)
    expect(
      screen.getByText(/comprobando estado de verificación de tu correo/i),
    ).toBeInTheDocument()
    await screen.findByText(/todavía no tenés tareas/i)

    // 2. Correo no verificado -> ofrece verificar mi correo
    act(() => {
      resolveInitialCheck?.(makeResult('not_verified'))
    })
    const enableButton = await screen.findByRole('button', {
      name: /verificar mi correo/i,
    })

    // 3. Solicitando verificación
    await user.click(enableButton)
    expect(screen.getByText(/solicitando verificación en aws ses/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /solicitando/i })).toBeDisabled()

    // 4. Verificación pendiente -> muestra instrucciones + comprobar verificación + reenviar correo
    act(() => {
      resolveRequest?.(makeResult('pending', { verificationSent: true }))
    })
    expect(
      await screen.findByText(/revisá tu bandeja de entrada y confirmá el enlace de verificación/i),
    ).toBeInTheDocument()
    expect(await screen.findByRole('status')).toHaveTextContent(
      /te enviamos un correo de verificación de aws ses/i,
    )

    // 5. Usuario confirma enlace en AWS y comprueba estado sin cerrar sesión -> verificado
    await user.click(screen.getByRole('button', { name: /comprobar verificación/i }))
    const sendButton = await screen.findByRole('button', {
      name: /enviar resumen por email/i,
    })
    expect(sendButton).toBeEnabled()

    // 6. Envío de resumen habilitado y funcional
    await user.click(sendButton)
    expect(emailService.sendSummary).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('status')).toHaveTextContent(
      /resumen de tareas enviado correctamente/i,
    )
  })

  it('muestra error recuperable en fallo de consulta y permite reintentar; sincroniza estado si backend rechaza send-summary con 403', async () => {
    const user = userEvent.setup()
    const getVerificationStatus = vi
      .fn()
      .mockRejectedValueOnce(new Error('Error temporal de red'))
      .mockResolvedValueOnce(makeResult('verified'))

    const sendSummary = vi.fn().mockRejectedValueOnce(
      new ApiEmailError(
        'Tu correo todavía está pendiente de verificación en AWS SES.',
        403,
        { code: 'ses_email_pending', verificationStatus: 'pending' },
      ),
    )

    const emailService: EmailService = {
      isDemo: false,
      getVerificationStatus,
      requestEmailVerification: vi.fn(),
      sendSummary,
    }

    render(
      <DashboardPage service={createMockTaskService()} emailService={emailService} />,
    )

    // Estado de error recuperable
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/error temporal de red/i)
    await user.click(screen.getByRole('button', { name: /reintentar/i }))

    const sendBtn = await screen.findByRole('button', {
      name: /enviar resumen por email/i,
    })
    await user.click(sendBtn)

    // Si backend responde 403 ses_email_pending, el panel vuelve a estado pendiente
    expect(
      await screen.findByText(/revisá tu bandeja de entrada y confirmá el enlace de verificación/i),
    ).toBeInTheDocument()
  })

  it('soporta cuentas con email/contraseña aún no verificadas en Firebase y refresca token sin cerrar sesión', async () => {
    const user = userEvent.setup()
    const baseAuth = createMockAuthService({ seedDemoAccount: true })
    const sendAccountVerificationEmail = vi.fn().mockResolvedValue(undefined)
    const refreshSessionVerification = vi.fn().mockResolvedValue(true)

    const authService = {
      ...baseAuth,
      sendAccountVerificationEmail,
      refreshSessionVerification,
    }
    await authService.login({ email: 'demo@todoapp.local', password: 'password123' })

    const getVerificationStatus = vi
      .fn()
      .mockResolvedValueOnce(makeResult('firebase_unverified'))
      .mockResolvedValueOnce(makeResult('not_verified'))

    const emailService: EmailService = {
      isDemo: false,
      getVerificationStatus,
      requestEmailVerification: vi
        .fn()
        .mockResolvedValue(makeResult('pending', { verificationSent: true })),
      sendSummary: vi.fn(),
    }

    render(
      <MemoryRouter initialEntries={['/']}>
        <App
          authService={authService}
          taskService={createMockTaskService()}
          emailService={emailService}
        />
      </MemoryRouter>,
    )

    // Aparece aviso de verificación de cuenta Firebase sin bloquear el dashboard
    expect(
      await screen.findByText(/verificá primero el correo de tu cuenta/i),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /verificar cuenta/i }))
    expect(sendAccountVerificationEmail).toHaveBeenCalledTimes(1)

    // Comprobar tras verificar cuenta refresca token sin cerrar sesión y habilita paso de AWS SES
    await user.click(screen.getByRole('button', { name: /ya verifiqué/i }))
    await waitFor(() => {
      expect(refreshSessionVerification).toHaveBeenCalledTimes(1)
    })
    expect(getVerificationStatus).toHaveBeenLastCalledWith({ forceRefreshToken: true })
    expect(
      await screen.findByRole('button', { name: /verificar mi correo/i }),
    ).toBeInTheDocument()
  })

  it('diferencia TEMPORARY_FAILURE de enlace expirado y mantiene estilos compactos responsive', async () => {
    const tempEmailService: EmailService = {
      isDemo: false,
      getVerificationStatus: vi.fn().mockResolvedValue(makeResult('temporary_failure')),
      requestEmailVerification: vi.fn(),
      sendSummary: vi.fn(),
    }

    render(
      <DashboardPage
        service={createMockTaskService()}
        emailService={tempEmailService}
      />,
    )

    expect(
      await screen.findByText(/aws ses reportó un fallo temporal/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /comprobar verificación/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /reenviar correo/i }),
    ).not.toBeInTheDocument()

    // Verifica reglas CSS compactas y responsive para proteger la lista de tareas
    expect(emailPanelCss).toContain('min-height: 40px;')
    expect(emailPanelCss).toContain('@media (max-width: 767px)')
    expect(emailPanelCss).toContain('flex-direction: column;')
  })
})
