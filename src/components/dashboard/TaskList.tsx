import { useCallback, useState } from 'react'
import type { Task } from '../../types/task'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { TaskCard } from './TaskCard'
import './TaskList.css'

export interface TaskListProps {
  tasks: readonly Task[]
  loading: boolean
  error: string | null
  pendingTaskIds: ReadonlySet<string>
  onRetry: () => void
  onNewTask: () => void
  onToggleComplete: (task: Task) => void
  onEditTask: (task: Task) => void
  onDeleteTask: (task: Task) => void
}

export function TaskList({
  tasks,
  loading,
  error,
  pendingTaskIds,
  onRetry,
  onNewTask,
  onToggleComplete,
  onEditTask,
  onDeleteTask,
}: TaskListProps) {
  const [openMenuTaskId, setOpenMenuTaskId] = useState<string | null>(null)

  const handleToggleMenu = useCallback((taskId: string) => {
    setOpenMenuTaskId((prev) => (prev === taskId ? null : taskId))
  }, [])

  const handleCloseMenu = useCallback(() => {
    setOpenMenuTaskId(null)
  }, [])

  if (loading) {
    return (
      <Card
        padding="none"
        className="task-list__state"
        role="status"
        aria-live="polite"
      >
        <p className="task-list__state-title">Cargando tareas...</p>
        <p className="task-list__state-text">
          Estamos sincronizando tu espacio de trabajo.
        </p>
      </Card>
    )
  }

  if (error) {
    return (
      <Card
        padding="none"
        className="task-list__state task-list__state--error"
        role="alert"
      >
        <p className="task-list__state-title">No pudimos cargar tus tareas</p>
        <p className="task-list__state-text">{error}</p>
        <Button variant="secondary" onClick={onRetry}>
          Reintentar
        </Button>
      </Card>
    )
  }

  if (tasks.length === 0) {
    return (
      <Card padding="none" className="task-list__state">
        <p className="task-list__state-title">Todavía no tenés tareas</p>
        <p className="task-list__state-text">
          Creá tu primera tarea para comenzar a organizar tu trabajo.
        </p>
        <Button variant="primary" onClick={onNewTask}>
          + Nueva tarea
        </Button>
      </Card>
    )
  }

  return (
    <div className="task-list">
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          isPending={pendingTaskIds.has(task.id)}
          isMenuOpen={openMenuTaskId === task.id}
          onToggleComplete={onToggleComplete}
          onToggleMenu={handleToggleMenu}
          onCloseMenu={handleCloseMenu}
          onEdit={onEditTask}
          onDelete={onDeleteTask}
        />
      ))}
    </div>
  )
}
