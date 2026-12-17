import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { createDemoSeedTasks } from '../../src/data/dashboardFixtures'
import {
  DEMO_USER_EMAIL,
  DEMO_USER_ID,
  type AuthService,
} from '../../src/services'
import { createMockAuthService } from '../../src/services/mocks/mockAuthService'
import { createMockTaskService } from '../../src/services/mocks/mockTaskService'
import type { AuthUser } from '../../src/types/auth'

function createTestServices() {
  const authService = createMockAuthService({ seedDemoAccount: true })
  const taskService = createMockTaskService({
    seedByUserId: {
      [DEMO_USER_ID]: () => createDemoSeedTasks(DEMO_USER_ID),
    },
  })
  return { authService, taskService }
}

describe('Etapa 1.5 — Flujo de autenticación mock, rutas protegidas y aislamiento', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('redirige acceso directo a ruta privada "/" hacia "/login" cuando no hay sesión', async () => {
    const { authService, taskService } = createTestServices()

    render(
      <MemoryRouter initialEntries={['/']}>
        <App authService={authService} taskService={taskService} />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: /iniciar sesión/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/modo demo/i)).toBeInTheDocument()
  })

  it('espera la resolución de sesión durante loading sin redirigir falsamente al recargar', async () => {
    let emitSession: ((user: AuthUser | null) => void) | null = null
    const delayedAuthService: AuthService = {
      subscribe: vi.fn((onChange) => {
        emitSession = onChange
        return vi.fn()
      }),
      login: vi.fn(),
      loginWithGoogle: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    }
    const taskService = createMockTaskService()

    render(
      <MemoryRouter initialEntries={['/']}>
        <App authService={delayedAuthService} taskService={taskService} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('status')).toHaveTextContent(/verificando sesión/i)
    expect(
      screen.queryByRole('heading', { level: 1, name: /iniciar sesión/i }),
    ).not.toBeInTheDocument()

    act(() => {
      emitSession?.({ uid: 'persisted-user', email: 'persisted@ejemplo.com' })
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: /mi espacio de trabajo/i }),
    ).toBeInTheDocument()
  })

  it('valida login inválido, permite mostrar contraseña e ingresar con cuenta demo', async () => {
    const user = userEvent.setup()
    const { authService, taskService } = createTestServices()

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App authService={authService} taskService={taskService} />
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { level: 1, name: /iniciar sesión/i })

    // Submit vacío muestra errores claros
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))
    expect(screen.getByText(/ingresá tu email/i)).toBeInTheDocument()
    expect(screen.getByText(/ingresá tu contraseña/i)).toBeInTheDocument()

    // Toggle mostrar/ocultar contraseña
    const passwordInput = screen.getByLabelText(/^contraseña$/i)
    expect(passwordInput).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: /mostrar contraseña/i }))
    expect(passwordInput).toHaveAttribute('type', 'text')

    // Cuenta inexistente muestra error del servicio
    await user.type(screen.getByLabelText(/email/i), 'desconocido@ejemplo.com')
    await user.type(passwordInput, '123456')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))
    expect(
      await screen.findByText(/no encontramos una cuenta demo con ese email/i),
    ).toBeInTheDocument()

    // Login válido con cuenta demo
    const emailInput = screen.getByLabelText(/email/i)
    await user.clear(emailInput)
    await user.type(emailInput, DEMO_USER_EMAIL)
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    expect(
      await screen.findByRole('heading', { level: 1, name: /mi espacio de trabajo/i }),
    ).toBeInTheDocument()
    const listRegion = screen.getByRole('region', { name: /lista de tareas/i })
    await waitFor(() => {
      expect(within(listRegion).getAllByRole('article')).toHaveLength(12)
    })
  })

  it('valida registro inválido, registra nueva cuenta, cierra sesión y aísla tareas entre cuentas sin flash', async () => {
    const user = userEvent.setup()
    const { authService, taskService } = createTestServices()

    // Pre-iniciar sesión con cuenta demo (tiene 12 tareas)
    await authService.login({ email: DEMO_USER_EMAIL, password: 'password123' })

    render(
      <MemoryRouter initialEntries={['/']}>
        <App authService={authService} taskService={taskService} />
      </MemoryRouter>,
    )

    // Verifica que la cuenta demo carga sus 12 tareas
    const listRegion = await screen.findByRole('region', { name: /lista de tareas/i })
    await waitFor(() => {
      expect(within(listRegion).getAllByRole('article')).toHaveLength(12)
    })
    expect(
      screen.getByRole('heading', { level: 3, name: 'Implementar Firebase Auth' }),
    ).toBeInTheDocument()

    // Abrir menú de usuario y cerrar sesión
    await user.click(screen.getByRole('button', { name: /menú de usuario/i }))
    expect(screen.getByText(DEMO_USER_EMAIL)).toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: /cerrar sesión/i }))

    // Redirige a login
    await screen.findByRole('heading', { level: 1, name: /iniciar sesión/i })

    // Ir a registro mediante enlace cruzado
    await user.click(screen.getByRole('link', { name: /registrate/i }))
    await screen.findByRole('heading', { level: 1, name: /crear cuenta/i })

    // Contraseñas que no coinciden
    await user.type(screen.getByLabelText(/email/i), 'usuario2@ejemplo.com')
    await user.type(screen.getByLabelText(/^contraseña$/i), 'abcdef')
    await user.type(screen.getByLabelText(/confirmar contraseña/i), 'xyz123')
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))
    expect(screen.getByText(/las contraseñas no coinciden/i)).toBeInTheDocument()

    // Corregir confirmación y registrar cuenta 2
    const confirmInput = screen.getByLabelText(/confirmar contraseña/i)
    await user.clear(confirmInput)
    await user.type(confirmInput, 'abcdef')
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))

    // Cuenta 2 entra al dashboard sin tareas de cuenta demo (aislamiento lógico total)
    await screen.findByRole('heading', { level: 1, name: /mi espacio de trabajo/i })
    await screen.findByText(/todavía no tenés tareas/i)
    expect(
      screen.queryByRole('heading', { level: 3, name: 'Implementar Firebase Auth' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')

    // Verificar que el menú de usuario muestra el email de cuenta 2
    await user.click(screen.getByRole('button', { name: /menú de usuario/i }))
    expect(screen.getByText('usuario2@ejemplo.com')).toBeInTheDocument()
  })

  it('permite iniciar sesión con Google desde Login y Register, maneja loading/cancelación y preserva tareas del mismo correo', async () => {
    const user = userEvent.setup()
    let rejectPopup: ((error: Error) => void) | null = null
    let attempt = 0

    const baseAuth = createMockAuthService({
      seedDemoAccount: true,
      googleDemoEmail: DEMO_USER_EMAIL,
    })
    const googleControlledAuth: AuthService = {
      ...baseAuth,
      loginWithGoogle: vi.fn(() => {
        attempt += 1
        if (attempt === 1) {
          return new Promise<AuthUser>((_resolve, reject) => {
            rejectPopup = reject
          })
        }
        return baseAuth.loginWithGoogle()
      }),
    }
    const taskService = createMockTaskService({
      seedByUserId: {
        [DEMO_USER_ID]: () => createDemoSeedTasks(DEMO_USER_ID),
      },
    })

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App authService={googleControlledAuth} taskService={taskService} />
      </MemoryRouter>,
    )

    const googleButton = await screen.findByRole('button', {
      name: /continuar con google/i,
    })
    await user.click(googleButton)

    // Estado de carga mientras la ventana emergente está abierta
    const pendingGoogleBtn = screen.getByRole('button', {
      name: /conectando con google/i,
    })
    expect(pendingGoogleBtn).toBeDisabled()
    expect(pendingGoogleBtn).toHaveAttribute('aria-busy', 'true')

    // Simular cierre/cancelación de ventana emergente por el usuario
    act(() => {
      rejectPopup?.(new Error('Cancelaste el inicio de sesión con Google.'))
    })

    expect(
      await screen.findByText(/cancelaste el inicio de sesión con google/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /continuar con google/i }),
    ).toBeEnabled()

    // Navegar a /register y acceder con Google reutilizando la cuenta demo sin perder sus 12 tareas
    await user.click(screen.getByRole('link', { name: /registrate/i }))
    await screen.findByRole('heading', { level: 1, name: /crear cuenta/i })

    await user.click(screen.getByRole('button', { name: /continuar con google/i }))

    const listRegion = await screen.findByRole('region', { name: /lista de tareas/i })
    await waitFor(() => {
      expect(within(listRegion).getAllByRole('article')).toHaveLength(12)
    })

    await user.click(screen.getByRole('button', { name: /menú de usuario/i }))
    expect(screen.getByText(DEMO_USER_EMAIL)).toBeInTheDocument()
  })
})
