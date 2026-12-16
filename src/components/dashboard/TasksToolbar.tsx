import { Button } from '../ui/Button'
import './TasksToolbar.css'

const FILTER_LABELS = ['Todas', 'Pendientes', 'Completadas'] as const

export function TasksToolbar() {
  return (
    <div className="tasks-toolbar">
      <div className="tasks-toolbar__row">
        <h2>Mis tareas</h2>
        <Button
          variant="primary"
          size="sm"
          disabled
          className="tasks-toolbar__new-btn"
          title="Creación de tareas disponible en etapa 1.3"
        >
          + Nueva tarea
        </Button>
      </div>

      <div
        className="tasks-toolbar__filters"
        role="group"
        aria-label="Filtros de tareas (disponibles en etapa 1.4)"
      >
        {FILTER_LABELS.map((label, index) => {
          const isActive = index === 0
          return (
            <button
              key={label}
              type="button"
              disabled
              aria-current={isActive ? 'true' : undefined}
              title="Filtros disponibles en etapa 1.4"
              className={
                isActive
                  ? 'tasks-toolbar__filter tasks-toolbar__filter--active'
                  : 'tasks-toolbar__filter'
              }
            >
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
