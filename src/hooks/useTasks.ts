import { useCallback, useEffect, useState } from 'react'
import { taskService as defaultTaskService, type TaskService } from '../services'
import type { CreateTaskInput, Task, UpdateTaskInput } from '../types/task'

interface TasksSnapshot {
  readonly ownerId: string | null
  readonly revision: number
  readonly items: Task[]
  readonly error: string | null
}

const EMPTY_TASKS: readonly Task[] = []

export interface UseTasksResult {
  readonly tasks: readonly Task[]
  readonly loading: boolean
  readonly error: string | null
  readonly actionError: string | null
  readonly isSubmitting: boolean
  readonly pendingTaskIds: ReadonlySet<string>
  readonly retry: () => void
  readonly clearActionError: () => void
  readonly createTask: (values: CreateTaskInput) => Promise<void>
  readonly updateTask: (id: string, values: UpdateTaskInput) => Promise<void>
  readonly toggleTask: (id: string, completed: boolean) => Promise<void>
  readonly deleteTask: (id: string) => Promise<void>
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim().length > 0 ? error.message : fallback
}

export function useTasks(
  userId: string | null,
  service: TaskService = defaultTaskService,
): UseTasksResult {
  const [retryCount, setRetryCount] = useState(0)
  const [snapshot, setSnapshot] = useState<TasksSnapshot>({
    ownerId: null,
    revision: -1,
    items: [],
    error: null,
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [pendingTaskIds, setPendingTaskIds] = useState<ReadonlySet<string>>(() => new Set())
  const [actionErrorState, setActionErrorState] = useState<{
    ownerId: string | null
    message: string | null
  }>({ ownerId: null, message: null })

  useEffect(() => {
    if (!userId) {
      return
    }

    let isActive = true
    const unsubscribe = service.subscribe(
      userId,
      (nextTasks) => {
        if (!isActive) {
          return
        }
        setSnapshot({
          ownerId: userId,
          revision: retryCount,
          items: nextTasks,
          error: null,
        })
      },
      (err) => {
        if (!isActive) {
          return
        }
        setSnapshot({
          ownerId: userId,
          revision: retryCount,
          items: [],
          error: getErrorMessage(err, 'No pudimos cargar tus tareas.'),
        })
      },
    )

    return () => {
      isActive = false
      unsubscribe()
    }
  }, [userId, service, retryCount])

  const isCurrentSnapshot =
    userId !== null && snapshot.ownerId === userId && snapshot.revision === retryCount
  const tasks = isCurrentSnapshot ? snapshot.items : EMPTY_TASKS
  const loading = userId !== null && !isCurrentSnapshot
  const error = isCurrentSnapshot ? snapshot.error : null
  const actionError =
    userId !== null && actionErrorState.ownerId === userId ? actionErrorState.message : null

  const retry = useCallback(() => {
    setActionErrorState({ ownerId: userId, message: null })
    setRetryCount((prev) => prev + 1)
  }, [userId])

  const clearActionError = useCallback(() => {
    setActionErrorState({ ownerId: userId, message: null })
  }, [userId])

  const createTask = useCallback(
    async (values: CreateTaskInput) => {
      if (!userId) {
        throw new Error('No hay una sesión activa para crear tareas.')
      }

      setIsSubmitting(true)
      setActionErrorState({ ownerId: userId, message: null })
      try {
        await service.create(userId, values)
      } catch (err) {
        const message = getErrorMessage(err, 'No pudimos crear la tarea.')
        setActionErrorState({ ownerId: userId, message })
        throw new Error(message, { cause: err })
      } finally {
        setIsSubmitting(false)
      }
    },
    [userId, service],
  )

  const updateTask = useCallback(
    async (id: string, values: UpdateTaskInput) => {
      if (!userId) {
        throw new Error('No hay una sesión activa para actualizar tareas.')
      }

      setIsSubmitting(true)
      setActionErrorState({ ownerId: userId, message: null })
      try {
        await service.update(userId, id, values)
      } catch (err) {
        const message = getErrorMessage(err, 'No pudimos guardar los cambios de la tarea.')
        setActionErrorState({ ownerId: userId, message })
        throw new Error(message, { cause: err })
      } finally {
        setIsSubmitting(false)
      }
    },
    [userId, service],
  )

  const toggleTask = useCallback(
    async (id: string, completed: boolean) => {
      if (!userId || pendingTaskIds.has(id)) {
        return
      }

      setPendingTaskIds((prev) => {
        const next = new Set(prev)
        next.add(id)
        return next
      })
      setActionErrorState({ ownerId: userId, message: null })

      try {
        await service.update(userId, id, { completed })
      } catch (err) {
        const message = getErrorMessage(err, 'No pudimos actualizar el estado de la tarea.')
        setActionErrorState({ ownerId: userId, message })
      } finally {
        setPendingTaskIds((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
      }
    },
    [userId, service, pendingTaskIds],
  )

  const deleteTask = useCallback(
    async (id: string) => {
      if (!userId) {
        throw new Error('No hay una sesión activa para eliminar tareas.')
      }

      setIsSubmitting(true)
      setPendingTaskIds((prev) => {
        const next = new Set(prev)
        next.add(id)
        return next
      })
      setActionErrorState({ ownerId: userId, message: null })

      try {
        await service.remove(userId, id)
      } catch (err) {
        const message = getErrorMessage(err, 'No pudimos eliminar la tarea.')
        setActionErrorState({ ownerId: userId, message })
        throw new Error(message, { cause: err })
      } finally {
        setIsSubmitting(false)
        setPendingTaskIds((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
      }
    },
    [userId, service],
  )

  return {
    tasks,
    loading,
    error,
    actionError,
    isSubmitting,
    pendingTaskIds,
    retry,
    clearActionError,
    createTask,
    updateTask,
    toggleTask,
    deleteTask,
  }
}
