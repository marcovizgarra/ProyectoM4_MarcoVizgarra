import type { Task } from '../types/task'

export type ProgressFillState = 'empty' | 'partial' | 'complete'

export interface TaskStats {
  readonly total: number
  readonly completed: number
  readonly pending: number
  readonly percentage: number
  readonly fillWidth: number
  readonly fillState: ProgressFillState
}

export function calculateTaskStatsFromCounts(completedCount: number, totalCount: number): TaskStats {
  const total = Math.max(0, totalCount)
  const completed = Math.min(total, Math.max(0, completedCount))
  const pending = total - completed

  if (total === 0 || completed === 0) {
    return {
      total,
      completed,
      pending,
      percentage: 0,
      fillWidth: 0,
      fillState: 'empty',
    }
  }

  if (completed === total) {
    return {
      total,
      completed,
      pending,
      percentage: 100,
      fillWidth: 100,
      fillState: 'complete',
    }
  }

  const rawRatio = (completed / total) * 100
  const percentage = Math.max(1, Math.min(99, Math.round(rawRatio)))

  return {
    total,
    completed,
    pending,
    percentage,
    fillWidth: rawRatio,
    fillState: 'partial',
  }
}

export function calculateTaskStats(tasks: readonly Task[]): TaskStats {
  const completed = tasks.reduce((count, task) => (task.completed ? count + 1 : count), 0)
  return calculateTaskStatsFromCounts(completed, tasks.length)
}
