import type {
  DashboardTaskFixture,
  TaskFixturePriority,
} from '../../data/dashboardFixtures'
import { Card } from '../ui/Card'
import {
  CalendarIcon,
  CheckCircleIcon,
  CircleIcon,
  FlagIcon,
  MoreHorizontalIcon,
} from '../ui/Icons'
import './TaskCard.css'

export interface TaskCardProps {
  task: DashboardTaskFixture
}

const PRIORITY_LABEL: Record<TaskFixturePriority, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
}

export function TaskCard({ task }: TaskCardProps) {
  const priorityLabel = PRIORITY_LABEL[task.priority]
  const cardClassName = task.completed ? 'task-card task-card--done' : 'task-card'

  return (
    <Card as="article" className={cardClassName}>
      <div className="task-card__top">
        <div className="task-card__heading">
          {task.completed ? (
            <CheckCircleIcon className="task-card__status-icon" size={20} />
          ) : (
            <CircleIcon className="task-card__status-icon" size={20} />
          )}
          <h3 className="task-card__title">{task.title}</h3>
        </div>
        <button
          type="button"
          className="task-card__menu"
          disabled
          aria-label={`Opciones para ${task.title} (disponible en etapa 1.3)`}
          title="Acciones disponibles en etapa 1.3"
        >
          <MoreHorizontalIcon size={18} />
        </button>
      </div>

      <p className="task-card__description">{task.description}</p>

      <div className="task-card__meta">
        {task.completed ? (
          <>
            <small className="task-card__done-label">Completada</small>
            <div className="task-card__completed-details">
              <small className="task-card__badge">
                <FlagIcon size={13} />
                <span>Prioridad {priorityLabel}</span>
              </small>
              {task.dueDateLabel ? (
                <small className="task-card__badge task-card__date">
                  <CalendarIcon size={13} />
                  <span>{task.dueDateLabel}</span>
                </small>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <small
              className={`task-card__badge task-card__priority--${task.priority}`}
            >
              <FlagIcon size={13} />
              <span>{priorityLabel}</span>
            </small>
            {task.dueDateLabel ? (
              <small className="task-card__badge task-card__date">
                <CalendarIcon size={13} />
                <span>{task.dueDateLabel}</span>
              </small>
            ) : null}
          </>
        )}
      </div>
    </Card>
  )
}
