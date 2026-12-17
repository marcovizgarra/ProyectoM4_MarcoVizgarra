import type {
  CreateTaskInput,
  ErrorHandler,
  Task,
  Unsubscribe,
  UpdateTaskInput,
} from '../../types/task'
import { isValidDateOnly } from '../../utils/date'
import {
  isValidPriority,
  normalizeCreateTaskInput,
  normalizeUpdateTaskInput,
} from '../../utils/taskValidation'
import type { TaskService } from '../taskService'

export const MOCK_TASKS_STORAGE_PREFIX = 'todoapp:v1:tasks:'

export interface MockTaskServiceOptions {
  storage?: Storage
  seedByUserId?: Record<string, () => Task[]>
}

type TasksListener = (tasks: Task[]) => void

function buildStorageKey(userId: string): string {
  return `${MOCK_TASKS_STORAGE_PREFIX}${userId}`
}

function cloneTasks(tasks: readonly Task[]): Task[] {
  return tasks.map((task) => ({ ...task }))
}

function generateTaskId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function isStoredTaskValid(candidate: unknown, expectedUserId: string): candidate is Task {
  if (typeof candidate !== 'object' || candidate === null) {
    return false
  }

  const record = candidate as Record<string, unknown>

  const validDueDate =
    record.dueDate === null ||
    (typeof record.dueDate === 'string' && isValidDateOnly(record.dueDate))

  return (
    typeof record.id === 'string' &&
    record.id.length > 0 &&
    record.userId === expectedUserId &&
    typeof record.title === 'string' &&
    typeof record.description === 'string' &&
    typeof record.completed === 'boolean' &&
    typeof record.createdAt === 'string' &&
    typeof record.updatedAt === 'string' &&
    isValidPriority(record.priority) &&
    validDueDate
  )
}

function toError(error: unknown, fallbackMessage: string): Error {
  return error instanceof Error ? error : new Error(fallbackMessage)
}

export function createMockTaskService(options: MockTaskServiceOptions = {}): TaskService {
  const listenersByUser = new Map<string, Set<TasksListener>>()
  const seedByUserId = options.seedByUserId ?? {}

  function getStorage(): Storage {
    if (options.storage) {
      return options.storage
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
    throw new Error('El almacenamiento local no está disponible en este entorno.')
  }

  function readTasks(userId: string): Task[] {
    const storage = getStorage()
    const key = buildStorageKey(userId)

    let raw: string | null
    try {
      raw = storage.getItem(key)
    } catch (error) {
      throw toError(error, 'No pudimos acceder al almacenamiento local de tareas.')
    }

    if (raw === null) {
      const seedFactory = seedByUserId[userId]
      if (!seedFactory) {
        return []
      }
      const seeded = cloneTasks(seedFactory())
      writeTasks(userId, seeded)
      return seeded
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      throw new Error(
        'No pudimos leer tus tareas porque los datos locales están dañados.',
      )
    }

    if (!Array.isArray(parsed) || !parsed.every((item) => isStoredTaskValid(item, userId))) {
      throw new Error(
        'No pudimos leer tus tareas porque el formato almacenado es inválido.',
      )
    }

    return cloneTasks(parsed)
  }

  function writeTasks(userId: string, tasks: readonly Task[]): void {
    const storage = getStorage()
    const key = buildStorageKey(userId)

    try {
      storage.setItem(key, JSON.stringify(tasks))
    } catch (error) {
      throw toError(error, 'No pudimos guardar los cambios en el almacenamiento local.')
    }
  }

  function notify(userId: string, tasks: readonly Task[]): void {
    const listeners = listenersByUser.get(userId)
    if (!listeners || listeners.size === 0) {
      return
    }
    for (const listener of listeners) {
      listener(cloneTasks(tasks))
    }
  }

  return {
    subscribe(
      userId: string,
      onChange: (tasks: Task[]) => void,
      onError: ErrorHandler,
    ): Unsubscribe {
      if (!userId.trim()) {
        let active = true
        queueMicrotask(() => {
          if (active) {
            onError(new Error('Se requiere un usuario válido para cargar tareas.'))
          }
        })
        return () => {
          active = false
        }
      }

      let active = true
      const wrappedListener: TasksListener = (tasks) => {
        if (active) {
          onChange(tasks)
        }
      }

      const listeners = listenersByUser.get(userId) ?? new Set<TasksListener>()
      listeners.add(wrappedListener)
      listenersByUser.set(userId, listeners)

      queueMicrotask(() => {
        if (!active) {
          return
        }
        try {
          const snapshot = readTasks(userId)
          if (active) {
            onChange(snapshot)
          }
        } catch (error) {
          if (active) {
            onError(toError(error, 'Ocurrió un error al cargar las tareas.'))
          }
        }
      })

      return () => {
        active = false
        const currentListeners = listenersByUser.get(userId)
        if (currentListeners) {
          currentListeners.delete(wrappedListener)
          if (currentListeners.size === 0) {
            listenersByUser.delete(userId)
          }
        }
      }
    },

    async create(userId: string, values: CreateTaskInput): Promise<void> {
      if (!userId.trim()) {
        throw new Error('Se requiere un usuario válido para crear una tarea.')
      }

      const normalized = normalizeCreateTaskInput(values)
      const currentTasks = readTasks(userId)
      const now = new Date().toISOString()

      const newTask: Task = {
        id: generateTaskId(),
        userId,
        title: normalized.title,
        description: normalized.description,
        completed: false,
        createdAt: now,
        updatedAt: now,
        dueDate: normalized.dueDate,
        priority: normalized.priority,
      }

      const nextTasks = [newTask, ...currentTasks]
      writeTasks(userId, nextTasks)
      notify(userId, nextTasks)
    },

    async update(userId: string, id: string, values: UpdateTaskInput): Promise<void> {
      if (!userId.trim()) {
        throw new Error('Se requiere un usuario válido para actualizar una tarea.')
      }

      const currentTasks = readTasks(userId)
      const existingIndex = currentTasks.findIndex(
        (task) => task.id === id && task.userId === userId,
      )

      if (existingIndex === -1) {
        throw new Error('No se encontró la tarea que intentás actualizar.')
      }

      const existing = currentTasks[existingIndex]
      const normalized = normalizeUpdateTaskInput(values, {
        originalDueDate: existing.dueDate,
      })
      const updatedTask: Task = {
        ...existing,
        ...normalized,
        id: existing.id,
        userId: existing.userId,
        createdAt: existing.createdAt,
        updatedAt: new Date().toISOString(),
      }

      const nextTasks = currentTasks.map((task, index) =>
        index === existingIndex ? updatedTask : task,
      )

      writeTasks(userId, nextTasks)
      notify(userId, nextTasks)
    },

    async remove(userId: string, id: string): Promise<void> {
      if (!userId.trim()) {
        throw new Error('Se requiere un usuario válido para eliminar una tarea.')
      }

      const currentTasks = readTasks(userId)
      const exists = currentTasks.some((task) => task.id === id && task.userId === userId)

      if (!exists) {
        throw new Error('No se encontró la tarea que intentás eliminar.')
      }

      const nextTasks = currentTasks.filter((task) => task.id !== id)
      writeTasks(userId, nextTasks)
      notify(userId, nextTasks)
    },
  }
}
