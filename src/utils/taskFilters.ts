import type { Priority, Task } from '../types/task'

export type TaskFilter = 'all' | 'pending' | 'completed'
export type TaskSort = 'created-desc' | 'priority-desc' | 'due-asc'

const PRIORITY_WEIGHT: Record<Priority, number> = {
  high: 3,
  medium: 2,
  low: 1,
}

export function filterTasks(tasks: readonly Task[], filter: TaskFilter): Task[] {
  if (filter === 'pending') {
    return tasks.filter((task) => !task.completed)
  }
  if (filter === 'completed') {
    return tasks.filter((task) => task.completed)
  }
  return [...tasks]
}

function compareCreatedDesc(a: Task, b: Task): number {
  const diff = Date.parse(b.createdAt) - Date.parse(a.createdAt)
  if (Number.isNaN(diff)) {
    return 0
  }
  return diff
}

export function sortTasks(tasks: readonly Task[], sortBy: TaskSort): Task[] {
  const indexed = tasks.map((task, index) => ({ task, index }))

  indexed.sort((entryA, entryB) => {
    const a = entryA.task
    const b = entryB.task

    if (sortBy === 'priority-desc') {
      const priorityDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]
      if (priorityDiff !== 0) {
        return priorityDiff
      }
      return entryA.index - entryB.index
    }

    if (sortBy === 'due-asc') {
      if (a.dueDate === null && b.dueDate === null) {
        return entryA.index - entryB.index
      }
      if (a.dueDate === null) {
        return 1
      }
      if (b.dueDate === null) {
        return -1
      }
      if (a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate)
      }
      const priorityDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]
      if (priorityDiff !== 0) {
        return priorityDiff
      }
      return entryA.index - entryB.index
    }

    const createdDiff = compareCreatedDesc(a, b)
    if (createdDiff !== 0) {
      return createdDiff
    }
    return entryA.index - entryB.index
  })

  return indexed.map((entry) => entry.task)
}

export function filterAndSortTasks(
  tasks: readonly Task[],
  filter: TaskFilter,
  sortBy: TaskSort,
): Task[] {
  return sortTasks(filterTasks(tasks, filter), sortBy)
}
