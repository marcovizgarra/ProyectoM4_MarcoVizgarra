import type {
  CreateTaskInput,
  DateOnly,
  Priority,
  TaskFormValues,
  UpdateTaskInput,
} from '../types/task'
import {
  checkDueDateRange,
  getTodayLocalDateOnly,
  isValidDateOnly,
  MAX_DUE_DATE_YEARS,
} from './date'

export const TITLE_MAX_LENGTH = 120
export const DESCRIPTION_MAX_LENGTH = 2000

const VALID_PRIORITIES: readonly Priority[] = ['low', 'medium', 'high']

export interface TaskFormErrors {
  title?: string
  description?: string
  priority?: string
  dueDate?: string
}

export interface DueDateValidationOptions {
  readonly todayLocal?: DateOnly
  readonly originalDueDate?: DateOnly | null
}

export function isValidPriority(value: unknown): value is Priority {
  return typeof value === 'string' && VALID_PRIORITIES.includes(value as Priority)
}

export function validateDueDate(
  dueDate: string | null,
  options: DueDateValidationOptions = {},
): string | undefined {
  if (dueDate === null || dueDate.trim() === '') {
    return undefined
  }

  const trimmed = dueDate.trim()
  if (!isValidDateOnly(trimmed)) {
    return 'Ingresá una fecha de vencimiento válida en el calendario (AAAA-MM-DD).'
  }

  // Permite editar o completar tareas vencidas conservando su fecha original sin forzar cambios.
  if (options.originalDueDate !== undefined && trimmed === options.originalDueDate) {
    return undefined
  }

  const today = options.todayLocal ?? getTodayLocalDateOnly()
  const rangeResult = checkDueDateRange(trimmed, today)
  if (rangeResult === 'too_early') {
    return 'La fecha de vencimiento no puede ser anterior a hoy.'
  }
  if (rangeResult === 'too_late') {
    return `La fecha de vencimiento no puede superar los ${MAX_DUE_DATE_YEARS} años desde hoy.`
  }

  return undefined
}

export function validateTaskFormValues(
  values: TaskFormValues,
  options: DueDateValidationOptions = {},
): TaskFormErrors {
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

  const dueDateError = validateDueDate(values.dueDate, options)
  if (dueDateError) {
    errors.dueDate = dueDateError
  }

  return errors
}

export function hasTaskFormErrors(errors: TaskFormErrors): boolean {
  return Object.values(errors).some(Boolean)
}

export function normalizeCreateTaskInput(
  values: CreateTaskInput,
  options: Pick<DueDateValidationOptions, 'todayLocal'> = {},
): CreateTaskInput {
  const normalizedDueDate =
    values.dueDate === null || values.dueDate.trim() === '' ? null : values.dueDate.trim()

  const candidate: CreateTaskInput = {
    title: values.title.trim(),
    description: values.description.trim(),
    priority: values.priority,
    dueDate: normalizedDueDate,
  }

  const errors = validateTaskFormValues(candidate, { todayLocal: options.todayLocal })
  if (hasTaskFormErrors(errors)) {
    const firstMessage =
      errors.title ?? errors.description ?? errors.priority ?? errors.dueDate ?? 'Datos de tarea inválidos.'
    throw new Error(firstMessage)
  }

  return candidate
}

export function normalizeUpdateTaskInput(
  values: UpdateTaskInput,
  options: DueDateValidationOptions = {},
): UpdateTaskInput {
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
      const dueDateError = validateDueDate(trimmedDate, options)
      if (dueDateError) {
        throw new Error(dueDateError)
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
