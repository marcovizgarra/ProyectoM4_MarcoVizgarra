import type { DateOnly, Task } from '../types/task'

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const SHORT_MONTHS_ES = [
  'ene.',
  'feb.',
  'mar.',
  'abr.',
  'may.',
  'jun.',
  'jul.',
  'ago.',
  'sep.',
  'oct.',
  'nov.',
  'dic.',
] as const

export function isValidDateOnly(value: string): value is DateOnly {
  const match = DATE_ONLY_PATTERN.exec(value)
  if (!match) {
    return false
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false
  }

  const candidate = new Date(Date.UTC(year, month - 1, day))
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  )
}

export function getTodayLocalDateOnly(now: Date = new Date()): DateOnly {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isTaskOverdue(
  task: Pick<Task, 'completed' | 'dueDate'>,
  todayLocal: DateOnly = getTodayLocalDateOnly(),
): boolean {
  if (task.completed || task.dueDate === null || !isValidDateOnly(task.dueDate)) {
    return false
  }
  return task.dueDate < todayLocal
}

export function formatDueDate(
  dateOnly: DateOnly,
  referenceYear = new Date().getFullYear(),
): string {
  const match = DATE_ONLY_PATTERN.exec(dateOnly)
  if (!match || !isValidDateOnly(dateOnly)) {
    return dateOnly
  }

  const year = Number(match[1])
  const monthIndex = Number(match[2]) - 1
  const day = Number(match[3])
  const monthLabel = SHORT_MONTHS_ES[monthIndex]

  return year === referenceYear ? `${day} ${monthLabel}` : `${day} ${monthLabel} ${year}`
}
