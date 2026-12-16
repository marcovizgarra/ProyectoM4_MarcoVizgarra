import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useTasks } from '../../src/hooks/useTasks'
import type { TaskService } from '../../src/services'
import type { ErrorHandler, Task } from '../../src/types/task'

function makeTask(id: string, userId: string, title: string): Task {
  const iso = '2026-12-15T12:00:00.000Z'
  return {
    id,
    userId,
    title,
    description: '',
    completed: false,
    createdAt: iso,
    updatedAt: iso,
    dueDate: null,
    priority: 'medium',
  }
}

describe('useTasks — ciclo de vida, cleanup y cambio de usuario', () => {
  it('ejecuta unsubscribe al desmontar e ignora callbacks obsoletos tras cambiar userId', async () => {
    const callbacksByUser = new Map<
      string,
      { onChange: (tasks: Task[]) => void; onError: ErrorHandler; unsub: ReturnType<typeof vi.fn> }
    >()

    const fakeService: TaskService = {
      subscribe: vi.fn((userId, onChange, onError) => {
        const unsub = vi.fn()
        callbacksByUser.set(userId, { onChange, onError, unsub })
        return unsub
      }),
      create: vi.fn(async () => {}),
      update: vi.fn(async () => {}),
      remove: vi.fn(async () => {}),
    }

    const { result, rerender, unmount } = renderHook(
      ({ uid }: { uid: string | null }) => useTasks(uid, fakeService),
      { initialProps: { uid: 'user-a' as string | null } },
    )

    expect(result.current.loading).toBe(true)
    expect(result.current.tasks).toEqual([])

    act(() => {
      callbacksByUser.get('user-a')?.onChange([makeTask('1', 'user-a', 'Tarea A')])
    })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
      expect(result.current.tasks).toHaveLength(1)
    })

    // Cambiar de usuario limpia inmediatamente los datos anteriores antes de recibir nuevo snapshot
    rerender({ uid: 'user-b' })
    expect(result.current.loading).toBe(true)
    expect(result.current.tasks).toEqual([])
    expect(callbacksByUser.get('user-a')?.unsub).toHaveBeenCalledTimes(1)

    // Un callback tardío de user-a debe ignorarse
    act(() => {
      callbacksByUser.get('user-a')?.onChange([makeTask('99', 'user-a', 'Dato obsoleto')])
    })
    expect(result.current.tasks).toEqual([])
    expect(result.current.loading).toBe(true)

    // Snapshot válido de user-b
    act(() => {
      callbacksByUser.get('user-b')?.onChange([makeTask('2', 'user-b', 'Tarea B')])
    })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
      expect(result.current.tasks[0]?.title).toBe('Tarea B')
    })

    unmount()
    expect(callbacksByUser.get('user-b')?.unsub).toHaveBeenCalledTimes(1)
  })

  it('expone error de suscripción y permite reintentar', async () => {
    let attempt = 0
    const fakeService: TaskService = {
      subscribe: vi.fn((userId, onChange, onError) => {
        attempt += 1
        queueMicrotask(() => {
          if (attempt === 1) {
            onError(new Error('Fallo temporal'))
          } else {
            onChange([makeTask('1', userId, 'Recuperada')])
          }
        })
        return vi.fn()
      }),
      create: vi.fn(async () => {}),
      update: vi.fn(async () => {}),
      remove: vi.fn(async () => {}),
    }

    const { result } = renderHook(() => useTasks('user-1', fakeService))

    await waitFor(() => {
      expect(result.current.error).toBe('Fallo temporal')
    })

    act(() => {
      result.current.retry()
    })

    await waitFor(() => {
      expect(result.current.error).toBeNull()
      expect(result.current.tasks[0]?.title).toBe('Recuperada')
    })
  })
})
