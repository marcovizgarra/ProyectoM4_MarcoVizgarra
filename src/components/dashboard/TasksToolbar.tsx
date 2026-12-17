import { useId } from 'react'
import type { TaskFilter, TaskSort } from '../../utils/taskFilters'
import { Button } from '../ui/Button'
import { ChevronDownIcon } from '../ui/Icons'
import './TasksToolbar.css'

const FILTER_OPTIONS: readonly { readonly value: TaskFilter; readonly label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'pending', label: 'Pendientes' },
  { value: 'completed', label: 'Completadas' },
]

export interface TasksToolbarProps {
  activeFilter: TaskFilter
  onFilterChange: (filter: TaskFilter) => void
  sortBy: TaskSort
  onSortChange: (sortBy: TaskSort) => void
  onNewTask: () => void
  disableNewTask?: boolean
}

export function TasksToolbar({
  activeFilter,
  onFilterChange,
  sortBy,
  onSortChange,
  onNewTask,
  disableNewTask = false,
}: TasksToolbarProps) {
  const sortSelectId = useId()

  return (
    <div className="tasks-toolbar">
      <div className="tasks-toolbar__row">
        <h2>Mis tareas</h2>
        <Button
          variant="primary"
          size="sm"
          disabled={disableNewTask}
          onClick={onNewTask}
        >
          + Nueva tarea
        </Button>
      </div>

      <div className="tasks-toolbar__controls">
        <div
          className="tasks-toolbar__filters"
          role="group"
          aria-label="Filtrar tareas por estado"
        >
          {FILTER_OPTIONS.map((option) => {
            const isActive = activeFilter === option.value
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => onFilterChange(option.value)}
                className={
                  isActive
                    ? 'tasks-toolbar__filter tasks-toolbar__filter--active'
                    : 'tasks-toolbar__filter'
                }
              >
                {option.label}
              </button>
            )
          })}
        </div>

        <div className="tasks-toolbar__sort">
          <label className="tasks-toolbar__sort-label" htmlFor={sortSelectId}>
            Ordenar por
          </label>
          <div className="tasks-toolbar__sort-wrap">
            <select
              id={sortSelectId}
              className="tasks-toolbar__sort-select"
              value={sortBy}
              onChange={(event) => onSortChange(event.target.value as TaskSort)}
            >
              <option value="created-desc">Recientes</option>
              <option value="priority-desc">Prioridad</option>
              <option value="due-asc">Vencimiento</option>
            </select>
            <ChevronDownIcon className="tasks-toolbar__sort-chevron" size={14} />
          </div>
        </div>
      </div>
    </div>
  )
}
