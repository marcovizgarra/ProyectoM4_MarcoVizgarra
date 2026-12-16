import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../../src/App'
import { createDemoSeedTasks } from '../../src/data/dashboardFixtures'
import { DEMO_USER_EMAIL, DEMO_USER_ID } from '../../src/services'
import {
  createMockAuthService,
  MOCK_AUTH_ACCOUNTS_KEY,
  MOCK_AUTH_SESSION_KEY,
} from '../../src/services/mocks/mockAuthService'
import { createMockEmailService } from '../../src/services/mocks/mockEmailService'
import { createMockTaskService } from '../../src/services/mocks/mockTaskService'

describe('Etapa 1.7 — Flujo completo demo y regresión del Bloque A', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('recorre el flujo completo: ruta privada, registro, CRUD, filtros, orden, vencidas, email, logout, aislamiento y recarga', async () => {
    const user = userEvent.setup({ delay: null })
    const authService = createMockAuthService({ seedDemoAccount: true })
    const taskService = createMockTaskService({
      seedByUserId: {
        [DEMO_USER_ID]: () => createDemoSeedTasks(DEMO_USER_ID),
      },
    })
    const emailService = createMockEmailService({ delayMs: 0, shouldFail: false })

    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <App
          authService={authService}
          taskService={taskService}
          emailService={emailService}
        />
      </MemoryRouter>,
    )

    // 1. Acceso directo a "/" sin sesión redirige a "/login"
    await screen.findByRole('heading', { level: 1, name: /iniciar sesión/i })

    // 2. Ir a "/register" y crear una cuenta nueva
    await user.click(screen.getByRole('link', { name: /registrate/i }))
    await screen.findByRole('heading', { level: 1, name: /crear cuenta/i })

    const password = 'MiPasswordSeguro99'
    await user.type(screen.getByLabelText(/email/i), 'auditoria@todoapp.local')
    await user.type(screen.getByLabelText(/^contraseña$/i), password)
    await user.type(screen.getByLabelText(/confirmar contraseña/i), password)
    await user.click(screen.getByRole('button', { name: /crear cuenta/i }))

    // Sin contraseñas en localStorage
    expect(window.localStorage.getItem(MOCK_AUTH_ACCOUNTS_KEY)).not.toContain(password)
    expect(window.localStorage.getItem(MOCK_AUTH_SESSION_KEY)).not.toContain(password)

    // 3. Estado vacío inicial (0/0/0, 0%)
    await screen.findByText(/todavía no tenés tareas/i)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')

    // 4. Crear primera tarea (prioridad alta y vencimiento válido dentro del rango dinámico)
    await user.click(screen.getAllByRole('button', { name: /\+ nueva tarea/i })[0])
    const dialog1 = screen.getByRole('dialog', { name: /nueva tarea/i })
    await user.type(within(dialog1).getByLabelText(/título/i), 'Corregir vencimiento urgente')
    await user.selectOptions(within(dialog1).getByLabelText(/prioridad/i), 'high')
    await user.type(within(dialog1).getByLabelText(/vencimiento/i), '2027-01-10')
    await user.click(within(dialog1).getByRole('button', { name: /crear tarea/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    // Crear segunda tarea (prioridad baja y título largo)
    const longTitle = 'Documentar criterios finales de accesibilidad y responsive para entrega del proyecto M4'
    await user.click(screen.getByRole('button', { name: /\+ nueva tarea/i }))
    const dialog2 = screen.getByRole('dialog', { name: /nueva tarea/i })
    await user.type(within(dialog2).getByLabelText(/título/i), longTitle)
    await user.selectOptions(within(dialog2).getByLabelText(/prioridad/i), 'low')
    await user.click(within(dialog2).getByRole('button', { name: /crear tarea/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    const listRegion = screen.getByRole('region', { name: /lista de tareas/i })
    expect(within(listRegion).getAllByRole('article')).toHaveLength(2)
    expect(listRegion).toHaveTextContent(/10 ene\. 2027/i)

    // 5. Ordenar por prioridad (Alta antes que Baja) y filtrar sin alterar totales (2/0/2, 0%)
    await user.selectOptions(screen.getByLabelText(/ordenar por/i), 'priority-desc')
    expect(
      within(listRegion)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Corregir vencimiento urgente', longTitle])

    await user.click(screen.getByRole('button', { name: /^completadas$/i }))
    expect(screen.getByText(/no hay tareas completadas/i)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /resumen de tareas/i })).toHaveTextContent('2')

    await user.click(screen.getByRole('button', { name: /ver todas/i }))
    expect(within(listRegion).getAllByRole('article')).toHaveLength(2)

    // 6. Completar ambas tareas -> progreso 100% y desaparece etiqueta "Vencida"
    await user.click(
      screen.getByRole('checkbox', {
        name: /marcar "corregir vencimiento urgente" como completada/i,
      }),
    )
    await waitFor(() => {
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
    })

    await user.click(
      screen.getByRole('checkbox', {
        name: new RegExp(`marcar "${longTitle}" como completada`, 'i'),
      }),
    )
    await waitFor(() => {
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
    })
    expect(listRegion).not.toHaveTextContent('Vencida')

    // 7. Editar primera tarea y eliminar la segunda
    await user.click(
      screen.getByRole('button', { name: /opciones para corregir vencimiento urgente/i }),
    )
    await user.click(screen.getByRole('menuitem', { name: /editar/i }))
    const editDialog = screen.getByRole('dialog', { name: /editar tarea/i })
    const editTitle = within(editDialog).getByLabelText(/título/i)
    await user.clear(editTitle)
    await user.type(editTitle, 'Vencimiento resuelto')
    await user.click(within(editDialog).getByRole('button', { name: /guardar cambios/i }))

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 3, name: 'Vencimiento resuelto' }),
      ).toBeInTheDocument()
    })

    await user.click(
      screen.getByRole('button', { name: new RegExp(`opciones para ${longTitle}`, 'i') }),
    )
    await user.click(screen.getByRole('menuitem', { name: /eliminar/i }))
    const deleteDialog = screen.getByRole('dialog', { name: /eliminar tarea/i })
    await user.click(within(deleteDialog).getByRole('button', { name: /^eliminar$/i }))

    await waitFor(() => {
      expect(within(listRegion).getAllByRole('article')).toHaveLength(1)
    })

    // 8. Enviar resumen simulado por email y cerrar toast
    await user.click(screen.getByRole('button', { name: /enviar resumen por email/i }))
    const toast = await screen.findByRole('status')
    expect(toast).toHaveTextContent(/resumen simulado enviado en modo demo/i)
    await user.click(screen.getByRole('button', { name: /cerrar notificación/i }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    // 9. Logout y cambio a cuenta demo (aislamiento total de datos)
    await user.click(screen.getByRole('button', { name: /menú de usuario/i }))
    await user.click(screen.getByRole('menuitem', { name: /cerrar sesión/i }))
    await screen.findByRole('heading', { level: 1, name: /iniciar sesión/i })

    await user.type(screen.getByLabelText(/email/i), DEMO_USER_EMAIL)
    await user.type(screen.getByLabelText(/^contraseña$/i), '123456')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    const demoList = await screen.findByRole('region', { name: /lista de tareas/i })
    await waitFor(() => {
      expect(within(demoList).getAllByRole('article')).toHaveLength(12)
    })
    expect(
      screen.queryByRole('heading', { level: 3, name: 'Vencimiento resuelto' }),
    ).not.toBeInTheDocument()

    // 10. Simular recarga con nuevas instancias de servicio -> sesión demo y sus 12 tareas persisten
    unmount()
    const reloadedAuth = createMockAuthService({ seedDemoAccount: true })
    const reloadedTasks = createMockTaskService({
      seedByUserId: {
        [DEMO_USER_ID]: () => createDemoSeedTasks(DEMO_USER_ID),
      },
    })

    render(
      <MemoryRouter initialEntries={['/']}>
        <App
          authService={reloadedAuth}
          taskService={reloadedTasks}
          emailService={emailService}
        />
      </MemoryRouter>,
    )

    const reloadedList = await screen.findByRole('region', { name: /lista de tareas/i })
    await waitFor(() => {
      expect(within(reloadedList).getAllByRole('article')).toHaveLength(12)
    })
  }, 15_000)
})
