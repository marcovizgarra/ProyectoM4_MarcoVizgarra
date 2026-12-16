import type {
  CreateTaskInput,
  Priority,
  TaskFormValues,
  UpdateTaskInput,
} from '../types/task'
import { isValidDateOnly } from './date'

export const TITLE_MAX_LENGTH = 120
export const DESCRIPTION_MAX_LENGTH = 2000

const VALID_PRIORITIES: readonly Priority[] = ['low', 'medium', 'high']

export interface TaskFormErrors {
  title?: string
  description?: string
  priority?: string
  dueDate?: string
}

export function isValidPriority(value: unknown): value is Priority {
  return typeof value === 'string' && VALID_PRIORITIES.includes(value as Priority)
}

export function validateTaskFormValues(values: TaskFormValues): TaskFormErrors {
  const errors: TaskFormErrors = {}
  const trimmedTitle = values.title.trim()

  if (trimmedTitle.length === 0) {
    errors.title = 'El título es obligatorio.'
  } else if (trimmedTitle.length > TITLE_MAX_LENGTH) {
    errors.title = `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres.`
  }

  if (values.description.length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `La descripción no puede superar los ${DESCRIPTION_MAX_LENGTH} caracteres.`
  }

  if (!isValidPriority(values.priority)) {
    errors.priority = 'Seleccioná una prioridad válida.'
  }

  if (values.dueDate !== null && values.dueDate !== '') {
    if (!isValidDateOnly(values.dueDate)) {
      errors.dueDate = 'Ingresá una fecha de vencimiento válida (AAAA-MM-DD).'
    }
  }

  return errors
}

export function hasTaskFormErrors(errors: TaskFormErrors): boolean {
  return Object.values(errors).some(Boolean)
}

export function normalizeCreateTaskInput(values: CreateTaskInput): CreateTaskInput {
  const normalizedDueDate =
    values.dueDate === null || values.dueDate.trim() === '' ? null : values.dueDate.trim()

  const candidate: CreateTaskInput = {
    title: values.title.trim(),
    description: values.description.trim(),
    priority: values.priority,
    dueDate: normalizedDueDate,
  }

  const errors = validateTaskFormValues(candidate)
  if (hasTaskFormErrors(errors)) {
    const firstMessage =
      errors.title ?? errors.description ?? errors.priority ?? errors.dueDate ?? 'Datos de tarea inválidos.'
    throw new Error(firstMessage)
  }

  return candidate
}

export function normalizeUpdateTaskInput(values: UpdateTaskInput): UpdateTaskInput {
  const rawRecord = values as Record<string, unknown>
  if ('id' in rawRecord || 'userId' in rawRecord || 'createdAt' in rawRecord) {
    throw new Error('No se permite modificar id, userId ni createdAt de una tarea.')
  }

  const normalized: UpdateTaskInput = {}

  if (values.title !== undefined) {
    const trimmedTitle = values.title.trim()
    if (trimmedTitle.length === 0) {
      throw new Error('El título es obligatorio.')
    }
    if (trimmedTitle.length > TITLE_MAX_LENGTH) {
      throw new Error(`El título no puede superar los ${TITLE_MAX_LENGTH} caracteres.`)
    }
    normalized.title = trimmedTitle
  }

  if (values.description !== undefined) {
    if (values.description.length > DESCRIPTION_MAX_LENGTH) {
      throw new Error(`La descripción no puede superar los ${DESCRIPTION_MAX_LENGTH} caracteres.`)
    }
    normalized.description = values.description.trim()
  }

  if (values.priority !== undefined) {
    if (!isValidPriority(values.priority)) {
      throw new Error('Seleccioná una prioridad válida.')
    }
    normalized.priority = values.priority
  }

  if (values.dueDate !== undefined) {
    if (values.dueDate === null || values.dueDate.trim() === '') {
      normalized.dueDate = null
    } else {
      const trimmedDate = values.dueDate.trim()
      if (!isValidDateOnly(trimmedDate)) {
        throw new Error('Ingresá una fecha de vencimiento válida (AAAA-MM-DD).')
      }
      normalized.dueDate = trimmedDate
    }
  }

  if (values.completed !== undefined) {
    if (typeof values.completed !== 'boolean') {
      throw new Error('El estado de completado debe ser booleano.')
    }
    normalized.completed = values.completed
  }

  return normalized
}
