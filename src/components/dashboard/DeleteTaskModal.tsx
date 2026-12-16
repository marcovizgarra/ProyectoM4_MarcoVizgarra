import type { Task } from '../../types/task'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import './DeleteTaskModal.css'

export interface DeleteTaskModalProps {
  task: Task | null
  isDeleting: boolean
  error?: string | null
  onConfirm: (task: Task) => Promise<void>
  onCancel: () => void
}

export function DeleteTaskModal({
  task,
  isDeleting,
  error = null,
  onConfirm,
  onCancel,
}: DeleteTaskModalProps) {
  return (
    <Modal
      isOpen={task !== null}
      title="Eliminar tarea"
      onClose={onCancel}
      canClose={!isDeleting}
    >
      {task ? (
        <>
          <p className="delete-modal__message">
            ¿Querés eliminar la tarea{' '}
            <strong className="delete-modal__task-name">«{task.title}»</strong>? Esta
            acción no se puede deshacer.
          </p>

          {error ? (
            <p className="delete-modal__error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="delete-modal__actions">
            <Button variant="secondary" onClick={onCancel} disabled={isDeleting}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={isDeleting}
              onClick={() => {
                void onConfirm(task)
              }}
            >
              {isDeleting ? 'Eliminando...' : 'Eliminar'}
            </Button>
          </div>
        </>
      ) : null}
    </Modal>
  )
}
