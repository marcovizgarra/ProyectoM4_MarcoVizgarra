import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildConfirmDeleteStorageKey } from '../../src/hooks/useUserPreferences'
import { DashboardPage } from '../../src/pages/DashboardPage'
import type { TaskService } from '../../src/services'
import { createMockTaskService } from '../../src/services/mocks/mockTaskService'
import type { Task } from '../../src/types/task'

function buildSeededTasks(uid: string): Task[] {
  return [
    {
      id: 't-1',
      userId: uid,
      title: 'Revisar arquitectura',
      description: 'Validar layout compacto',
      completed: false,
      priority: 'high',
      dueDate: '2026-12-28',
      createdAt: '2026-12-16T10:00:00.000Z',
      updatedAt: '2026-12-16T10:00:00.000Z',
    },
    {
      id: 't-2',
      userId: uid,
      title: 'Probar preferencias',
      description: 'Sincronizar modal y switch',
      completed: false,
      priority: 'medium',
      dueDate: null,
      createdAt: '2026-12-16T11:00:00.000Z',
      updatedAt: '2026-12-16T11:00:00.000Z',
    },
    {
      id: 't-3',
      userId: uid,
      title: 'Verificar acciones mobile',
      description: 'Menú desplegable intacto',
      completed: true,
      priority: 'low',
      dueDate: null,
      createdAt: '2026-12-16T12:00:00.000Z',
      updatedAt: '2026-12-16T12:00:00.000Z',
    },
  ]
}

describe('Confirmación de eliminación, acciones independientes y switch de perfil', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('cubre modal por defecto, aviso condicional del checkbox, cancelación/Escape sin cambiar preferencia, eliminación directa y reactivación en perfil', async () => {
    const user = userEvent.setup()
    const uid = 'uid-delete-flow'
    const service = createMockTaskService({
      seedByUserId: { [uid]: () => buildSeededTasks(uid) },
    })

    render(<DashboardPage userId={uid} userEmail="marco@test.com" service={service} />)

    await screen.findByRole('heading', { level: 3, name: 'Revisar arquitectura' })

    // 1. Editar mediante botón independiente (lápiz) usa el mismo modal de edición
    await user.click(screen.getByRole('button', { name: /editar "revisar arquitectura"/i }))
    const editDialog = screen.getByRole('dialog', { name: /editar tarea/i })
    await user.click(within(editDialog).getByRole('button', { name: /cancelar/i }))

    // 2. Eliminar mediante botón independiente (papelera) abre el modal sin eliminar aún
    await user.click(screen.getByRole('button', { name: /eliminar "revisar arquitectura"/i }))
    const dialog1 = screen.getByRole('dialog', { name: /¿eliminar tarea\?/i })
    expect(dialog1).toHaveTextContent(
      'Estás por eliminar la tarea «Revisar arquitectura». Esta acción no se puede deshacer.',
    )
    expect(
      screen.getByRole('heading', { level: 3, name: 'Revisar arquitectura' }),
    ).toBeInTheDocument()

    // Checkbox inicialmente desmarcado y sin aviso informativo
    const checkbox1 = within(dialog1).getByRole('checkbox', {
      name: /no volver a pedir confirmación/i,
    })
    expect(checkbox1).not.toBeChecked()
    expect(
      within(dialog1).queryByText(
        /podés volver a activar la confirmación de eliminación/i,
      ),
    ).not.toBeInTheDocument()

    // Marcar checkbox muestra el aviso; desmarcarlo lo oculta
    await user.click(checkbox1)
    expect(checkbox1).toBeChecked()
    expect(
      within(dialog1).getByText(
        /podés volver a activar la confirmación de eliminación en cualquier momento desde el menú de tu perfil/i,
      ),
    ).toBeInTheDocument()

    await user.click(checkbox1)
    expect(checkbox1).not.toBeChecked()
    expect(
      within(dialog1).queryByText(
        /podés volver a activar la confirmación de eliminación/i,
      ),
    ).not.toBeInTheDocument()

    // Cancelar con checkbox marcado NO elimina ni modifica preferencia
    await user.click(checkbox1)
    await user.click(within(dialog1).getByRole('button', { name: /cancelar/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Revisar arquitectura' }),
    ).toBeInTheDocument()
    expect(window.localStorage.getItem(buildConfirmDeleteStorageKey(uid))).toBeNull()

    // Al reabrir, el checkbox se reinicia desmarcado; Escape tampoco cambia preferencia
    await user.click(screen.getByRole('button', { name: /eliminar "revisar arquitectura"/i }))
    const dialog2 = screen.getByRole('dialog', { name: /¿eliminar tarea\?/i })
    const checkbox2 = within(dialog2).getByRole('checkbox', {
      name: /no volver a pedir confirmación/i,
    })
    expect(checkbox2).not.toBeChecked()
    await user.click(checkbox2)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(window.localStorage.getItem(buildConfirmDeleteStorageKey(uid))).toBeNull()

    // 3. Confirmar con checkbox marcado elimina la tarea y desactiva futuras confirmaciones
    await user.click(screen.getByRole('button', { name: /eliminar "revisar arquitectura"/i }))
    const dialog3 = screen.getByRole('dialog', { name: /¿eliminar tarea\?/i })
    await user.click(
      within(dialog3).getByRole('checkbox', { name: /no volver a pedir confirmación/i }),
    )
    await user.click(within(dialog3).getByRole('button', { name: /^eliminar$/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(
        screen.queryByRole('heading', { level: 3, name: 'Revisar arquitectura' }),
      ).not.toBeInTheDocument()
    })
    expect(window.localStorage.getItem(buildConfirmDeleteStorageKey(uid))).toBe('false')

    // El switch del perfil refleja inmediatamente el estado desactivado
    await user.click(screen.getByRole('button', { name: /menú de usuario/i }))
    const switchBtn = screen.getByRole('switch', {
      name: /confirmar antes de eliminar/i,
    })
    expect(switchBtn).toHaveAttribute('aria-checked', 'false')
    await user.keyboard('{Escape}')

    // 4. Con confirmación desactivada, eliminar la segunda tarea la borra directamente sin modal
    await user.click(screen.getByRole('button', { name: /eliminar "probar preferencias"/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { level: 3, name: 'Probar preferencias' }),
      ).not.toBeInTheDocument()
    })

    // 5. Reactivar confirmación desde el menú del perfil vuelve a abrir modal al usar menú mobile
    await user.click(screen.getByRole('button', { name: /menú de usuario/i }))
    const switchReactivate = screen.getByRole('switch', {
      name: /confirmar antes de eliminar/i,
    })
    await user.click(switchReactivate)
    expect(switchReactivate).toHaveAttribute('aria-checked', 'true')
    expect(window.localStorage.getItem(buildConfirmDeleteStorageKey(uid))).toBe('true')
    await user.keyboard('{Escape}')

    // Usar menú mobile ("Opciones para ...") dispara exactamente el mismo flujo con modal
    await user.click(
      screen.getByRole('button', { name: /opciones para verificar acciones mobile/i }),
    )
    await user.click(screen.getByRole('menuitem', { name: /^eliminar$/i }))
    expect(screen.getByRole('dialog', { name: /¿eliminar tarea\?/i })).toBeInTheDocument()
  })

  it('conserva la preferencia si la eliminación falla y evita solicitudes duplicadas en curso', async () => {
    const user = userEvent.setup()
    const uid = 'uid-error-guard'
    const seeded = buildSeededTasks(uid)
    let rejectFirstRemove: ((err: Error) => void) | null = null
    let resolveSecondRemove: (() => void) | null = null
    let removeCalls = 0
    let onChangeRef: ((tasks: Task[]) => void) | null = null

    const controlledService: TaskService = {
      subscribe: (_userId, onChange) => {
        onChangeRef = onChange
        queueMicrotask(() => onChange(seeded))
        return () => {}
      },
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(
        () =>
          new Promise<void>((resolve, reject) => {
            removeCalls += 1
            if (removeCalls === 1) {
              rejectFirstRemove = reject
            } else {
              resolveSecondRemove = () => {
                onChangeRef?.(seeded.slice(1))
                resolve()
              }
            }
          }),
      ),
    }

    render(<DashboardPage userId={uid} service={controlledService} />)
    await screen.findByRole('heading', { level: 3, name: 'Revisar arquitectura' })

    // 1. Marcar "No volver a pedir confirmación" y fallar -> preferencia NO debe cambiar
    await user.click(screen.getByRole('button', { name: /eliminar "revisar arquitectura"/i }))
    const dialog = screen.getByRole('dialog', { name: /¿eliminar tarea\?/i })
    await user.click(
      within(dialog).getByRole('checkbox', { name: /no volver a pedir confirmación/i }),
    )

    const confirmBtn = within(dialog).getByRole('button', { name: /^eliminar$/i })
    await user.click(confirmBtn)
    // Click adicional mientras está en curso no dispara segunda llamada
    expect(within(dialog).getByRole('button', { name: /eliminando/i })).toBeDisabled()
    expect(controlledService.remove).toHaveBeenCalledTimes(1)

    act(() => {
      rejectFirstRemove?.(new Error('Error de red al eliminar'))
    })

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Error de red al eliminar',
    )
    expect(window.localStorage.getItem(buildConfirmDeleteStorageKey(uid))).toBeNull()

    // 2. Cerrar modal, desactivar confirmación y verificar bloqueo de clicks duplicados en borrado directo
    await user.click(within(dialog).getByRole('button', { name: /cancelar/i }))
    window.localStorage.setItem(buildConfirmDeleteStorageKey(uid), 'false')

    await user.click(screen.getByRole('button', { name: /menú de usuario/i }))
    await user.click(
      screen.getByRole('switch', { name: /confirmar antes de eliminar/i }),
    )
    await user.keyboard('{Escape}')

    const directDeleteBtn = screen.getByRole('button', {
      name: /eliminar "revisar arquitectura"/i,
    })
    await user.click(directDeleteBtn)
    await user.click(directDeleteBtn)
    expect(controlledService.remove).toHaveBeenCalledTimes(2)

    act(() => {
      resolveSecondRemove?.()
    })

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { level: 3, name: 'Revisar arquitectura' }),
      ).not.toBeInTheDocument()
    })
  })
})
