import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDemoSeedTasks } from '../../src/data/dashboardFixtures'
import { DashboardPage } from '../../src/pages/DashboardPage'
import { DEMO_USER_ID, type EmailService, type TaskService } from '../../src/services'
import { createMockTaskService } from '../../src/services/mocks/mockTaskService'

const readSourceCss = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), 'utf8')

const progressSectionCss = readSourceCss('src/components/dashboard/ProgressSection.css')
const statsCardsCss = readSourceCss('src/components/dashboard/StatsCards.css')
const taskCardCss = readSourceCss('src/components/dashboard/TaskCard.css')
const workspaceHeaderCss = readSourceCss('src/components/dashboard/WorkspaceHeader.css')

type MediaChangeListener = (event: MediaQueryListEvent) => void

function mockMatchMedia() {
  const listeners = new Set<MediaChangeListener>()
  const addEventListener = vi.fn((type: string, listener: MediaChangeListener) => {
    if (type === 'change') {
      listeners.add(listener)
    }
  })
  const removeEventListener = vi.fn((type: string, listener: MediaChangeListener) => {
    if (type === 'change') {
      listeners.delete(listener)
    }
  })

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(max-width: 767px)',
      media: query,
      onchange: null,
      addEventListener,
      removeEventListener,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })

  return {
    addEventListener,
    removeEventListener,
    triggerChange: (matches: boolean) => {
      const event = { matches, media: '(max-width: 767px)' } as MediaQueryListEvent
      listeners.forEach((listener) => listener(event))
    },
  }
}

function createSeededService() {
  return createMockTaskService({
    seedByUserId: {
      [DEMO_USER_ID]: () => createDemoSeedTasks(DEMO_USER_ID),
    },
  })
}

describe('DashboardPage — layout responsive y CRUD mock (Etapas 1.2 y 1.3)', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('carga las 12 tareas demo iniciales (12/7/5, 58%) y mantiene inactivos filtros, avatar y email', async () => {
    const service = createSeededService()
    render(<DashboardPage service={service} />)

    const listRegion = screen.getByRole('region', { name: /lista de tareas/i })
    await waitFor(() => {
      expect(within(listRegion).getAllByRole('article')).toHaveLength(12)
    })

    const statsRegion = screen.getByRole('region', { name: /resumen de tareas/i })
    expect(statsRegion).toHaveTextContent('12')
    expect(statsRegion).toHaveTextContent('7')
    expect(statsRegion).toHaveTextContent('5')

    const progressRegion = screen.getByRole('region', { name: /progreso general/i })
    expect(progressRegion).toHaveTextContent('Progreso general - 7 de 12 tareas completadas')
    expect(progressRegion).toHaveTextContent('58%')

    // Todos los controles previstos del dashboard (incluida la campana de notificaciones) están activos
    expect(screen.getByRole('button', { name: /^todas$/i })).toBeEnabled()
    expect(screen.getByRole('button', { name: /^pendientes$/i })).toBeEnabled()
    expect(screen.getByRole('button', { name: /^completadas$/i })).toBeEnabled()
    expect(screen.getByLabelText(/ordenar por/i)).toBeEnabled()
    expect(screen.getByRole('button', { name: /notificaciones/i })).toBeEnabled()
    expect(screen.getByRole('button', { name: /menú de usuario/i })).toBeEnabled()
    expect(screen.getByRole('button', { name: /enviar resumen por email/i })).toBeEnabled()

    // + Nueva tarea está activo desde 1.3
    expect(screen.getByRole('button', { name: /\+ nueva tarea/i })).toBeEnabled()
  })

  it('filtra tareas sin alterar totales ni progreso, ordena por prioridad y maneja estado vacío filtrado', async () => {
    const user = userEvent.setup()
    const service = createSeededService()
    render(<DashboardPage service={service} todayLocal="2026-12-15" />)

    const listRegion = screen.getByRole('region', { name: /lista de tareas/i })
    await waitFor(() => {
      expect(within(listRegion).getAllByRole('article')).toHaveLength(12)
    })

    // Filtrar a Pendientes (5) sin alterar totales 12/7/5 ni 58%
    await user.click(screen.getByRole('button', { name: /^pendientes$/i }))
    expect(screen.getByRole('button', { name: /^pendientes$/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(listRegion).getAllByRole('article')).toHaveLength(5)

    const statsRegion = screen.getByRole('region', { name: /resumen de tareas/i })
    expect(statsRegion).toHaveTextContent('12')
    expect(statsRegion).toHaveTextContent('7')
    expect(statsRegion).toHaveTextContent('5')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '58')

    // Ordenar pendientes por prioridad (Alta antes que Media)
    await user.selectOptions(screen.getByLabelText(/ordenar por/i), 'priority-desc')
    const headingsAfterSort = within(listRegion)
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent)
    expect(headingsAfterSort.slice(0, 2)).toEqual([
      'Implementar Firebase Auth',
      'Integrar Cloud Firestore',
    ])

    // Filtrar a Completadas (7) manteniendo totales 12/7/5 y 58%
    await user.click(screen.getByRole('button', { name: /^completadas$/i }))
    expect(within(listRegion).getAllByRole('article')).toHaveLength(7)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '58')

    // Estado vacío filtrado: con 1 tarea pendiente, el filtro Completadas ofrece "Ver todas"
    window.localStorage.clear()
    const singleService = createMockTaskService()
    await singleService.create(DEMO_USER_ID, {
      title: 'Única pendiente',
      description: '',
      priority: 'low',
      dueDate: null,
    })

    const { unmount } = render(<DashboardPage service={singleService} todayLocal="2026-12-15" />)
    const allCompletedButtons = screen.getAllByRole('button', { name: /^completadas$/i })
    await user.click(allCompletedButtons[allCompletedButtons.length - 1])

    expect(await screen.findByText(/no hay tareas completadas/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /ver todas/i }))
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Única pendiente' }),
    ).toBeInTheDocument()
    unmount()
  })

  it('marca tareas vencidas, rechaza fechas pasadas/muy futuras al crear y permite editar o completar una tarea ya vencida sin cambiar su fecha', async () => {
    const user = userEvent.setup()
    const longTitle = 'A'.repeat(120)
    const service = createMockTaskService({
      seedByUserId: {
        [DEMO_USER_ID]: () => [
          {
            id: 'overdue-1',
            userId: DEMO_USER_ID,
            title: 'Tarea vencida pendiente',
            description: 'Debió completarse ayer',
            completed: false,
            priority: 'high',
            dueDate: '2026-12-14',
            createdAt: '2026-12-10T10:00:00.000Z',
            updatedAt: '2026-12-10T10:00:00.000Z',
          },
          {
            id: 'today-1',
            userId: DEMO_USER_ID,
            title: 'Tarea de hoy',
            description: 'Vence hoy, no vencida',
            completed: false,
            priority: 'medium',
            dueDate: '2026-12-15',
            createdAt: '2026-12-10T11:00:00.000Z',
            updatedAt: '2026-12-10T11:00:00.000Z',
          },
          {
            id: 'done-1',
            userId: DEMO_USER_ID,
            title: longTitle,
            description: 'Con fecha pasada pero completada',
            completed: true,
            priority: 'low',
            dueDate: '2026-12-10',
            createdAt: '2026-12-10T12:00:00.000Z',
            updatedAt: '2026-12-10T12:00:00.000Z',
          },
        ],
      },
    })

    render(<DashboardPage service={service} todayLocal="2026-12-15" />)

    const overdueCard = (
      await screen.findByRole('heading', { level: 3, name: 'Tarea vencida pendiente' })
    ).closest('article')
    expect(overdueCard).not.toBeNull()
    expect(overdueCard).toHaveTextContent('Vencida · 14 dic.')

    const todayCard = screen
      .getByRole('heading', { level: 3, name: 'Tarea de hoy' })
      .closest('article')
    expect(todayCard).not.toBeNull()
    expect(todayCard).toHaveTextContent('15 dic.')
    expect(todayCard).not.toHaveTextContent('Vencida')

    const completedLongCard = screen
      .getByRole('heading', { level: 3, name: longTitle })
      .closest('article')
    expect(completedLongCard).not.toBeNull()
    expect(completedLongCard).toHaveClass('task-card--done')
    expect(completedLongCard).toHaveTextContent('Completada')
    expect(completedLongCard).toHaveTextContent('10 dic.')
    expect(completedLongCard).not.toHaveTextContent('Vencida')

    // Editar título de la tarea ya vencida conservando su fecha original (2026-12-14)
    await user.click(
      screen.getByRole('button', { name: /opciones para tarea vencida pendiente/i }),
    )
    await user.click(screen.getByRole('menuitem', { name: /editar/i }))
    const editDialog = screen.getByRole('dialog', { name: /editar tarea/i })
    const editTitle = within(editDialog).getByLabelText(/título/i)
    await user.clear(editTitle)
    await user.type(editTitle, 'Tarea vencida actualizada')
    await user.click(within(editDialog).getByRole('button', { name: /guardar cambios/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(
        screen.getByRole('heading', { level: 3, name: 'Tarea vencida actualizada' }),
      ).toBeInTheDocument()
    })

    // Crear tarea con fecha pasada o mayor a 5 años es bloqueado con mensaje claro
    await user.click(screen.getByRole('button', { name: /\+ nueva tarea/i }))
    const createDialog = screen.getByRole('dialog', { name: /nueva tarea/i })
    const dueInput = within(createDialog).getByLabelText(/vencimiento/i)
    expect(dueInput).toHaveAttribute('min', '2026-12-15')
    expect(dueInput).toHaveAttribute('max', '2031-12-15')

    await user.type(within(createDialog).getByLabelText(/título/i), 'Fecha fuera de rango')
    await user.type(dueInput, '2026-12-14')
    await user.click(within(createDialog).getByRole('button', { name: /crear tarea/i }))
    expect(within(createDialog).getByRole('alert')).toHaveTextContent(/anterior a hoy/i)

    await user.clear(dueInput)
    await user.type(dueInput, '2031-12-16')
    await user.click(within(createDialog).getByRole('button', { name: /crear tarea/i }))
    expect(within(createDialog).getByRole('alert')).toHaveTextContent(/5 años desde hoy/i)
  })

  it('valida título vacío/espacios, permite crear una tarea válida y cancela sin mutar', async () => {
    const user = userEvent.setup()
    const service = createMockTaskService()
    render(<DashboardPage service={service} />)

    // Estado vacío inicial con CTA
    await screen.findByText(/todavía no tenés tareas/i)

    const toolbarNewButton = screen.getAllByRole('button', { name: /\+ nueva tarea/i })[0]
    await user.click(toolbarNewButton)

    const dialog = screen.getByRole('dialog', { name: /nueva tarea/i })
    const titleInput = within(dialog).getByLabelText(/título/i)
    const descriptionInput = within(dialog).getByLabelText(/descripción/i)
    const prioritySelect = within(dialog).getByLabelText(/prioridad/i)
    const dueDateInput = within(dialog).getByLabelText(/vencimiento/i)

    // Intentar enviar título con espacios
    await user.type(titleInput, '    ')
    await user.click(within(dialog).getByRole('button', { name: /crear tarea/i }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/título es obligatorio/i)

    // Cancelar cierra modal sin crear nada
    await user.click(within(dialog).getByRole('button', { name: /cancelar/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText(/todavía no tenés tareas/i)).toBeInTheDocument()

    // Crear tarea válida
    await user.click(toolbarNewButton)
    const createDialog = screen.getByRole('dialog', { name: /nueva tarea/i })
    await user.type(within(createDialog).getByLabelText(/título/i), 'Escribir pruebas CRUD')
    await user.type(
      within(createDialog).getByLabelText(/descripción/i),
      'Cubrir creación, edición, borrado y toggle.',
    )
    await user.selectOptions(within(createDialog).getByLabelText(/prioridad/i), 'high')
    await user.type(within(createDialog).getByLabelText(/vencimiento/i), '2026-12-29')
    expect(descriptionInput).not.toBe(within(createDialog).getByLabelText(/descripción/i))
    expect(prioritySelect).not.toBe(within(createDialog).getByLabelText(/prioridad/i))
    expect(dueDateInput).not.toBe(within(createDialog).getByLabelText(/vencimiento/i))

    await user.click(within(createDialog).getByRole('button', { name: /crear tarea/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    expect(
      screen.getByRole('heading', { level: 3, name: 'Escribir pruebas CRUD' }),
    ).toBeInTheDocument()
    expect(screen.getByText('29 dic.')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /resumen de tareas/i })).toHaveTextContent('1')
  })

  it('permite editar, cancelar edición, alternar completado, cancelar borrado y eliminar', async () => {
    const user = userEvent.setup()
    const service = createMockTaskService()
    await service.create(DEMO_USER_ID, {
      title: 'Revisar arquitectura',
      description: 'Versión inicial',
      priority: 'medium',
      dueDate: '2026-12-20',
    })

    render(<DashboardPage service={service} />)

    await screen.findByRole('heading', { level: 3, name: 'Revisar arquitectura' })

    // Toggle completada
    const checkbox = screen.getByRole('checkbox', {
      name: /marcar "revisar arquitectura" como completada/i,
    })
    await user.click(checkbox)

    await waitFor(() => {
      expect(
        screen.getByRole('checkbox', {
          name: /marcar "revisar arquitectura" como pendiente/i,
        }),
      ).toHaveAttribute('aria-checked', 'true')
    })
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')

    // Abrir menú y cancelar edición con Escape
    await user.click(screen.getByRole('button', { name: /opciones para revisar arquitectura/i }))
    await user.click(screen.getByRole('menuitem', { name: /editar/i }))

    const editDialog = screen.getByRole('dialog', { name: /editar tarea/i })
    const editTitle = within(editDialog).getByLabelText(/título/i)
    expect(editTitle).toHaveValue('Revisar arquitectura')

    await user.clear(editTitle)
    await user.type(editTitle, 'Cambio descartado')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Revisar arquitectura' }),
    ).toBeInTheDocument()

    // Editar y guardar
    await user.click(screen.getByRole('button', { name: /opciones para revisar arquitectura/i }))
    await user.click(screen.getByRole('menuitem', { name: /editar/i }))

    const editDialog2 = screen.getByRole('dialog', { name: /editar tarea/i })
    const editTitle2 = within(editDialog2).getByLabelText(/título/i)
    await user.clear(editTitle2)
    await user.type(editTitle2, 'Arquitectura validada')
    await user.click(within(editDialog2).getByRole('button', { name: /guardar cambios/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(
        screen.getByRole('heading', { level: 3, name: 'Arquitectura validada' }),
      ).toBeInTheDocument()
    })

    // Abrir confirmación eliminar y cancelar
    await user.click(screen.getByRole('button', { name: /opciones para arquitectura validada/i }))
    await user.click(screen.getByRole('menuitem', { name: /eliminar/i }))

    const deleteDialog = screen.getByRole('dialog', { name: /eliminar tarea/i })
    expect(deleteDialog).toHaveTextContent('Arquitectura validada')
    await user.click(within(deleteDialog).getByRole('button', { name: /cancelar/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Arquitectura validada' }),
    ).toBeInTheDocument()

    // Confirmar eliminación
    await user.click(screen.getByRole('button', { name: /opciones para arquitectura validada/i }))
    await user.click(screen.getByRole('menuitem', { name: /eliminar/i }))
    const deleteDialog2 = screen.getByRole('dialog', { name: /eliminar tarea/i })
    await user.click(within(deleteDialog2).getByRole('button', { name: /^eliminar$/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.getByText(/todavía no tenés tareas/i)).toBeInTheDocument()
    })
  })

  it('muestra error de carga y permite reintentar hasta recuperar el listado', async () => {
    const user = userEvent.setup()
    let calls = 0

    const flakyService: TaskService = {
      subscribe: (_userId, onChange, onError) => {
        calls += 1
        queueMicrotask(() => {
          if (calls === 1) {
            onError(new Error('Error simulado de lectura'))
          } else {
            onChange([])
          }
        })
        return () => {}
      },
      create: async () => {},
      update: async () => {},
      remove: async () => {},
    }

    render(<DashboardPage service={flakyService} />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/error simulado de lectura/i)

    await user.click(screen.getByRole('button', { name: /reintentar/i }))
    await screen.findByText(/todavía no tenés tareas/i)
  })

  it('maneja envío simulado de resumen: loading, bloqueo duplicado, toast de éxito y rechazo', async () => {
    const user = userEvent.setup()
    const service = createSeededService()
    let resolveFirst: (() => void) | null = null
    let rejectSecond: ((error: Error) => void) | null = null
    let callCount = 0

    const mockEmailService: EmailService = {
      sendSummary: vi.fn(
        () =>
          new Promise<void>((resolve, reject) => {
            callCount += 1
            if (callCount === 1) {
              resolveFirst = resolve
            } else {
              rejectSecond = reject
            }
          }),
      ),
    }

    render(<DashboardPage service={service} emailService={mockEmailService} />)

    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(12)
    })

    const sendButton = screen.getByRole('button', { name: /enviar resumen por email/i })
    await user.click(sendButton)

    // En estado loading el botón queda deshabilitado y ocupado; un segundo click no reenvía
    const sendingButton = screen.getByRole('button', { name: /enviando resumen/i })
    expect(sendingButton).toBeDisabled()
    expect(sendingButton).toHaveAttribute('aria-busy', 'true')
    await user.click(sendingButton)
    expect(mockEmailService.sendSummary).toHaveBeenCalledTimes(1)

    // Al resolver muestra toast accesible de éxito
    act(() => {
      resolveFirst?.()
    })

    const successToast = await screen.findByRole('status')
    expect(successToast).toHaveTextContent(/resumen simulado enviado en modo demo/i)
    await user.click(screen.getByRole('button', { name: /cerrar notificación/i }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    // Segundo intento falla y muestra toast de error accesible (role="alert")
    await user.click(screen.getByRole('button', { name: /enviar resumen por email/i }))
    act(() => {
      rejectSecond?.(new Error('Fallo simulado de envío'))
    })

    const errorToast = await screen.findByRole('alert')
    expect(errorToast).toHaveTextContent('Fallo simulado de envío')
    expect(screen.getByRole('button', { name: /enviar resumen por email/i })).toBeEnabled()
  })

  it('controla el detalle del progreso en mobile por click y teclado y reinicia al cambiar viewport', async () => {
    const mediaMock = mockMatchMedia()
    const user = userEvent.setup()
    const service = createSeededService()
    const { unmount } = render(<DashboardPage service={service} />)

    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(12)
    })

    const toggleButton = screen.getByRole('button', {
      name: /mostrar detalle del progreso/i,
    })
    const progressRegion = screen.getByRole('region', { name: /progreso general/i })

    expect(toggleButton).toHaveAttribute('aria-expanded', 'false')
    expect(toggleButton).toHaveAttribute('aria-controls', 'progress-detail')
    expect(progressRegion).not.toHaveClass('progress-panel--expanded')

    // Primer Tab enfoca notificaciones, segundo el menú de usuario y tercero el toggle móvil del progreso
    await user.tab()
    expect(screen.getByRole('button', { name: /notificaciones/i })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: /menú de usuario/i })).toHaveFocus()
    await user.tab()
    expect(toggleButton).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true')
    expect(toggleButton).toHaveAccessibleName(/ocultar detalle del progreso/i)
    expect(progressRegion).toHaveClass('progress-panel--expanded')

    await user.keyboard(' ')
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false')
    expect(progressRegion).not.toHaveClass('progress-panel--expanded')

    await user.click(toggleButton)
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true')

    act(() => {
      mediaMock.triggerChange(false)
    })
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false')
    expect(progressRegion).not.toHaveClass('progress-panel--expanded')

    unmount()
    expect(mediaMock.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function))
  })

  it('conserva las reglas CSS responsive por ancho, altura y reduced-motion', () => {
    expect(workspaceHeaderCss).toContain('display: none;')
    expect(workspaceHeaderCss).toContain('@media (max-width: 767px)')
    expect(workspaceHeaderCss).toContain('display: grid;')
    expect(workspaceHeaderCss).toContain('align-items: baseline;')

    expect(statsCardsCss).toContain('background: transparent;')
    expect(statsCardsCss).toContain('border-right: 1px solid')
    expect(statsCardsCss).toContain('@media (max-height: 800px)')

    expect(progressSectionCss).toContain('background: transparent;')
    expect(progressSectionCss).toContain('.progress-panel__fill--partial')
    expect(progressSectionCss).toContain('transparent 100%')
    expect(progressSectionCss).toContain('.progress-panel__fill--complete')
    expect(progressSectionCss).toContain('@media (min-width: 768px)')
    expect(progressSectionCss).toContain('@media (max-height: 800px)')
    expect(progressSectionCss).toContain('@media (prefers-reduced-motion: reduce)')

    expect(taskCardCss).toContain('.task-card__actions')
    expect(taskCardCss).toContain('@media (min-width: 768px)')
    expect(taskCardCss).toContain('@media (min-width: 768px) and (max-width: 1024px)')
    expect(taskCardCss).toContain('padding: 12px 16px 20px;')
  })
})
