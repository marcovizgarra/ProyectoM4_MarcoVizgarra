import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createMockTaskService,
  MOCK_TASKS_STORAGE_PREFIX,
} from '../../src/services/mocks/mockTaskService'
import type { Task } from '../../src/types/task'
import { isValidDateOnly } from '../../src/utils/date'

function flushMicrotasks() {
  return new Promise<void>((resolve) => {
    queueMicrotask(resolve)
  })
}

describe('MockTaskService — persistencia, validación y suscripciones', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('persiste tareas por uid con clave versionada y sobrevive a una nueva instancia', async () => {
    const serviceA = createMockTaskService()
    const snapshots: Task[][] = []

    const unsubscribe = serviceA.subscribe(
      'user-a',
      (tasks) => snapshots.push(tasks),
      vi.fn(),
    )
    await flushMicrotasks()
    expect(snapshots[0]).toEqual([])

    await serviceA.create('user-a', {
      title: '  Configurar Firestore  ',
      description: 'Agregar reglas de seguridad',
      priority: 'high',
      dueDate: '2026-12-28',
    })

    expect(snapshots[1]).toHaveLength(1)
    expect(snapshots[1][0].title).toBe('Configurar Firestore')
    expect(snapshots[1][0].userId).toBe('user-a')
    expect(snapshots[1][0].completed).toBe(false)

    const rawStored = window.localStorage.getItem(`${MOCK_TASKS_STORAGE_PREFIX}user-a`)
    expect(rawStored).not.toBeNull()
    expect(window.localStorage.getItem(`${MOCK_TASKS_STORAGE_PREFIX}user-b`)).toBeNull()

    unsubscribe()

    // Nueva instancia (simula recarga)
    const serviceB = createMockTaskService()
    const reloaded = vi.fn()
    const unsubB = serviceB.subscribe('user-a', reloaded, vi.fn())
    await flushMicrotasks()

    expect(reloaded).toHaveBeenCalledTimes(1)
    expect(reloaded.mock.calls[0][0]).toHaveLength(1)
    expect(reloaded.mock.calls[0][0][0].title).toBe('Configurar Firestore')
    unsubB()
  })

  it('deja de notificar tras ejecutar unsubscribe y soporta update/toggle/remove', async () => {
    const service = createMockTaskService()
    const onChange = vi.fn()
    const onError = vi.fn()

    const unsubscribe = service.subscribe('user-1', onChange, onError)
    await flushMicrotasks()
    expect(onChange).toHaveBeenCalledTimes(1)

    await service.create('user-1', {
      title: 'Tarea inicial',
      description: '',
      priority: 'low',
      dueDate: null,
    })

    const created = onChange.mock.calls[1][0][0] as Task
    await service.update('user-1', created.id, {
      title: 'Tarea editada',
      completed: true,
    })

    const updated = onChange.mock.calls[2][0][0] as Task
    expect(updated.title).toBe('Tarea editada')
    expect(updated.completed).toBe(true)
    expect(updated.createdAt).toBe(created.createdAt)

    unsubscribe()

    await service.remove('user-1', created.id)
    // No se debe emitir después de cancelar la suscripción
    expect(onChange).toHaveBeenCalledTimes(3)
    expect(onError).not.toHaveBeenCalled()

    // Verifica que quedó persistida vacía []
    const stored = JSON.parse(
      window.localStorage.getItem(`${MOCK_TASKS_STORAGE_PREFIX}user-1`) ?? 'null',
    ) as Task[]
    expect(stored).toEqual([])
  })

  it('rechaza título vacío, fechas de calendario imposibles y mutación de campos inmutables', async () => {
    const service = createMockTaskService()

    await expect(
      service.create('user-1', {
        title: '   ',
        description: '',
        priority: 'medium',
        dueDate: null,
      }),
    ).rejects.toThrow(/título es obligatorio/i)

    expect(isValidDateOnly('2026-02-30')).toBe(false)
    expect(isValidDateOnly('2026-12-25')).toBe(true)

    await expect(
      service.create('user-1', {
        title: 'Fecha inválida',
        description: '',
        priority: 'medium',
        dueDate: '2026-02-30',
      }),
    ).rejects.toThrow(/fecha de vencimiento válida/i)

    await service.create('user-1', {
      title: 'Válida',
      description: '',
      priority: 'medium',
      dueDate: null,
    })

    const stored = JSON.parse(
      window.localStorage.getItem(`${MOCK_TASKS_STORAGE_PREFIX}user-1`) ?? '[]',
    ) as Task[]

    await expect(
      service.update('user-1', stored[0].id, {
        title: 'Hack',
        userId: 'other-user',
      } as never),
    ).rejects.toThrow(/no se permite modificar id, userId ni createdAt/i)
  })

  it('informa error limpio cuando el JSON almacenado está corrupto o falla storage', async () => {
    window.localStorage.setItem(`${MOCK_TASKS_STORAGE_PREFIX}corrupt-user`, '{json-roto')
    const service = createMockTaskService()
    const onChange = vi.fn()
    const onError = vi.fn()

    const unsubscribe = service.subscribe('corrupt-user', onChange, onError)
    await flushMicrotasks()

    expect(onChange).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0][0].message).toMatch(/dañados/i)
    unsubscribe()

    const brokenStorage = {
      length: 0,
      clear: vi.fn(),
      key: vi.fn(),
      removeItem: vi.fn(),
      getItem: vi.fn(() => {
        throw new Error('Storage bloqueado')
      }),
      setItem: vi.fn(() => {
        throw new Error('QuotaExceededError')
      }),
    } satisfies Storage

    const failingService = createMockTaskService({ storage: brokenStorage })
    const onStorageError = vi.fn()
    const unsub2 = failingService.subscribe('user-x', vi.fn(), onStorageError)
    await flushMicrotasks()

    expect(onStorageError).toHaveBeenCalledTimes(1)
    expect(onStorageError.mock.calls[0][0].message).toMatch(/storage bloqueado/i)
    unsub2()
  })
})
