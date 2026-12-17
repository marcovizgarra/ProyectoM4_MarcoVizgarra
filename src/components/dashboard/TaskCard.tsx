import { useEffect, useRef } from 'react'
import type { DateOnly, Priority, Task } from '../../types/task'
import { formatDueDate, getTodayLocalDateOnly, isTaskOverdue } from '../../utils/date'
import { Card } from '../ui/Card'
import {
  CalendarIcon,
  CheckCircleIcon,
  CircleIcon,
  EditIcon,
  FlagIcon,
  MoreHorizontalIcon,
  TrashIcon,
} from '../ui/Icons'
import './TaskCard.css'

export interface TaskCardProps {
  task: Task
  todayLocal?: DateOnly
  isPending?: boolean
  isMenuOpen: boolean
  onToggleComplete: (task: Task) => void
  onToggleMenu: (taskId: string) => void
  onCloseMenu: () => void
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
}

const PRIORITY_LABEL: Record<Priority, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
}

export function TaskCard({
  task,
  todayLocal = getTodayLocalDateOnly(),
  isPending = false,
  isMenuOpen,
  onToggleComplete,
  onToggleMenu,
  onCloseMenu,
  onEdit,
  onDelete,
}: TaskCardProps) {
  const menuWrapRef = useRef<HTMLDivElement>(null)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const priorityLabel = PRIORITY_LABEL[task.priority]
  const dueDateLabel = task.dueDate ? formatDueDate(task.dueDate) : null
  const overdue = isTaskOverdue(task, todayLocal)
  const cardClassName = task.completed ? 'task-card task-card--done' : 'task-card'

  useEffect(() => {
    if (!isMenuOpen) {
      return
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuWrapRef.current &&
        event.target instanceof Node &&
        !menuWrapRef.current.contains(event.target)
      ) {
        onCloseMenu()
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseMenu()
        menuTriggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isMenuOpen, onCloseMenu])

  return (
    <Card as="article" className={cardClassName}>
      <div className="task-card__top">
        <div className="task-card__heading">
          <button
            type="button"
            role="checkbox"
            aria-checked={task.completed}
            aria-label={
              task.completed
                ? `Marcar "${task.title}" como pendiente`
                : `Marcar "${task.title}" como completada`
            }
            className="task-card__toggle"
            disabled={isPending}
            onClick={() => onToggleComplete(task)}
          >
            {task.completed ? (
              <CheckCircleIcon size={20} />
            ) : (
              <CircleIcon size={20} />
            )}
          </button>
          <h3 className="task-card__title">{task.title}</h3>
        </div>

        <div className="task-card__actions">
          <button
            type="button"
            className="task-card__action-btn task-card__action-btn--edit"
            disabled={isPending}
            title="Editar tarea"
            aria-label={`Editar "${task.title}"`}
            onClick={() => onEdit(task)}
          >
            <EditIcon size={16} />
          </button>
          <button
            type="button"
            className="task-card__action-btn task-card__action-btn--delete"
            disabled={isPending}
            title="Eliminar tarea"
            aria-label={`Eliminar "${task.title}"`}
            onClick={() => onDelete(task)}
          >
            <TrashIcon size={16} />
          </button>
        </div>

        <div className="task-card__menu-wrap" ref={menuWrapRef}>
          <button
            ref={menuTriggerRef}
            type="button"
            className="task-card__menu"
            disabled={isPending}
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            aria-label={`Opciones para ${task.title}`}
            onClick={() => onToggleMenu(task.id)}
          >
            <MoreHorizontalIcon size={18} />
          </button>

          {isMenuOpen ? (
            <div className="task-card__dropdown" role="menu">
              <button
                type="button"
                role="menuitem"
                className="task-card__dropdown-item"
                onClick={() => {
                  onCloseMenu()
                  onEdit(task)
                }}
              >
                Editar
              </button>
              <button
                type="button"
                role="menuitem"
                className="task-card__dropdown-item task-card__dropdown-item--danger"
                onClick={() => {
                  onCloseMenu()
                  onDelete(task)
                }}
              >
                Eliminar
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {task.description ? (
        <p className="task-card__description">{task.description}</p>
      ) : null}

      <div className="task-card__meta">
        {task.completed ? (
          <>
            <small className="task-card__done-label">Completada</small>
            <div className="task-card__completed-details">
              <small className="task-card__badge">
                <FlagIcon size={13} />
                <span>Prioridad {priorityLabel}</span>
              </small>
              {dueDateLabel ? (
                <small className="task-card__badge task-card__date">
                  <CalendarIcon size={13} />
                  <span>{dueDateLabel}</span>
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
            {dueDateLabel ? (
              <small
                className={
                  overdue
                    ? 'task-card__badge task-card__date task-card__date--overdue'
                    : 'task-card__badge task-card__date'
                }
              >
                <CalendarIcon size={13} />
                <span>{overdue ? `Vencida · ${dueDateLabel}` : dueDateLabel}</span>
              </small>
            ) : null}
          </>
        )}
      </div>
    </Card>
  )
}
