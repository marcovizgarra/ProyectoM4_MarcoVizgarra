import { describe, expect, it } from 'vitest'
import type { Priority, Task } from '../../src/types/task'
import { getTodayLocalDateOnly, isTaskOverdue } from '../../src/utils/date'
import {
  filterAndSortTasks,
  filterTasks,
  sortTasks,
} from '../../src/utils/taskFilters'
import {
  calculateTaskStats,
  calculateTaskStatsFromCounts,
} from '../../src/utils/taskStats'

function buildTask(overrides: Partial<Task> & { id: string; title: string }): Task {
  return {
    userId: 'demo-user',
    description: '',
    completed: false,
    createdAt: '2026-12-15T12:00:00.000Z',
    updatedAt: '2026-12-15T12:00:00.000Z',
    dueDate: null,
    priority: 'medium' as Priority,
    ...overrides,
  }
}

describe('taskStats — cálculo derivado de totales y progreso', () => {
  it('maneja 0 tareas, 7/12 (58%), 999/1000 (99% máx.) y 12/12 (100% sólido)', () => {
    expect(calculateTaskStats([])).toEqual({
      total: 0,
      completed: 0,
      pending: 0,
      percentage: 0,
      fillWidth: 0,
      fillState: 'empty',
    })

    const sevenOfTwelve = calculateTaskStatsFromCounts(7, 12)
    expect(sevenOfTwelve.total).toBe(12)
    expect(sevenOfTwelve.completed).toBe(7)
    expect(sevenOfTwelve.pending).toBe(5)
    expect(sevenOfTwelve.percentage).toBe(58)
    expect(sevenOfTwelve.fillState).toBe('partial')

    const almostDone = calculateTaskStatsFromCounts(999, 1000)
    expect(almostDone.percentage).toBe(99)
    expect(almostDone.fillState).toBe('partial')

    const allDone = calculateTaskStatsFromCounts(12, 12)
    expect(allDone.percentage).toBe(100)
    expect(allDone.fillWidth).toBe(100)
    expect(allDone.fillState).toBe('complete')
  })
})

describe('taskFilters — filtrado y orden estable sin mutación', () => {
  const sampleTasks: readonly Task[] = [
    buildTask({
      id: '1',
      title: 'Baja sin fecha',
      priority: 'low',
      dueDate: null,
      createdAt: '2026-12-15T10:00:00.000Z',
    }),
    buildTask({
      id: '2',
      title: 'Alta primera',
      priority: 'high',
      dueDate: '2026-12-20',
      createdAt: '2026-12-15T11:00:00.000Z',
    }),
    buildTask({
      id: '3',
      title: 'Media completada',
      priority: 'medium',
      completed: true,
      dueDate: '2026-12-10',
      createdAt: '2026-12-15T12:00:00.000Z',
    }),
    buildTask({
      id: '4',
      title: 'Alta segunda',
      priority: 'high',
      dueDate: '2026-12-18',
      createdAt: '2026-12-15T09:00:00.000Z',
    }),
  ]

  it('filtra por estado sin mutar el arreglo original', () => {
    const pending = filterTasks(sampleTasks, 'pending')
    const completed = filterTasks(sampleTasks, 'completed')

    expect(pending.map((t) => t.id)).toEqual(['1', '2', '4'])
    expect(completed.map((t) => t.id)).toEqual(['3'])
    expect(sampleTasks.map((t) => t.id)).toEqual(['1', '2', '3', '4'])
  })

  it('ordena de forma estable por prioridad (Alta > Media > Baja)', () => {
    const byPriority = sortTasks(sampleTasks, 'priority-desc')
    // Entre '2' y '4' (ambas Alta), preserva su orden relativo original
    expect(byPriority.map((t) => t.id)).toEqual(['2', '4', '3', '1'])
  })

  it('ordena por vencimiento más próximo dejando sin fecha al final', () => {
    const byDue = filterAndSortTasks(sampleTasks, 'all', 'due-asc')
    expect(byDue.map((t) => t.id)).toEqual(['3', '4', '2', '1'])
  })
})

describe('date — vencimientos por día local', () => {
  it('detecta vencida solo si está pendiente y la fecha es anterior al día local', () => {
    const today = getTodayLocalDateOnly(new Date(2026, 11, 15, 23, 45))
    expect(today).toBe('2026-12-15')

    expect(isTaskOverdue({ completed: false, dueDate: '2026-12-14' }, today)).toBe(true)
    expect(isTaskOverdue({ completed: false, dueDate: '2026-12-15' }, today)).toBe(false)
    expect(isTaskOverdue({ completed: false, dueDate: '2026-12-16' }, today)).toBe(false)
    expect(isTaskOverdue({ completed: true, dueDate: '2026-12-10' }, today)).toBe(false)
    expect(isTaskOverdue({ completed: false, dueDate: null }, today)).toBe(false)
  })
})
