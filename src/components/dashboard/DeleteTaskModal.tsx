import { useId, useState } from 'react'
import type { Task } from '../../types/task'
import { Button } from '../ui/Button'
import { InfoIcon, TrashIcon } from '../ui/Icons'
import { Modal } from '../ui/Modal'
import './DeleteTaskModal.css'

export interface DeleteTaskModalProps {
  task: Task | null
  isDeleting: boolean
  error?: string | null
  onConfirm: (task: Task, dontAskAgain: boolean) => Promise<void>
  onCancel: () => void
}

interface DeleteTaskModalBodyProps {
  task: Task
  isDeleting: boolean
  error: string | null
  onConfirm: (task: Task, dontAskAgain: boolean) => Promise<void>
  onCancel: () => void
}

function DeleteTaskModalBody({
  task,
  isDeleting,
  error,
  onConfirm,
  onCancel,
}: DeleteTaskModalBodyProps) {
  const [dontAskAgain, setDontAskAgain] = useState(false)
  const checkboxId = useId()

  return (
    <>
      <p className="delete-modal__message">
        Estás por eliminar la tarea{' '}
        <strong className="delete-modal__task-name">«{task.title}»</strong>. Esta
        acción no se puede deshacer.
      </p>

      <div className="delete-modal__preference">
        <label className="delete-modal__checkbox-label" htmlFor={checkboxId}>
          <input
            id={checkboxId}
            type="checkbox"
            className="delete-modal__checkbox"
            checked={dontAskAgain}
            disabled={isDeleting}
            onChange={(event) => setDontAskAgain(event.target.checked)}
          />
          <span>No volver a pedir confirmación</span>
        </label>

        {dontAskAgain ? (
          <p className="delete-modal__info" role="note">
            <InfoIcon className="delete-modal__info-icon" size={16} />
            <span>
              Podés volver a activar la confirmación de eliminación en cualquier momento
              desde el menú de tu perfil.
            </span>
          </p>
        ) : null}
      </div>

      {error ? (
        <p className="delete-modal__error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="delete-modal__actions">
        <Button
          variant="secondary"
          data-modal-initial-focus="true"
          onClick={onCancel}
          disabled={isDeleting}
        >
          Cancelar
        </Button>
        <Button
          variant="danger"
          disabled={isDeleting}
          aria-busy={isDeleting}
          onClick={() => {
            void onConfirm(task, dontAskAgain)
          }}
        >
          {isDeleting ? 'Eliminando...' : 'Eliminar'}
        </Button>
      </div>
    </>
  )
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
      title="¿Eliminar tarea?"
      titleIcon={<TrashIcon className="delete-modal__title-icon" size={20} />}
      initialFocusSelector="[data-modal-initial-focus]"
      onClose={onCancel}
      canClose={!isDeleting}
    >
      {task ? (
        <DeleteTaskModalBody
          key={task.id}
          task={task}
          isDeleting={isDeleting}
          error={error}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      ) : null}
    </Modal>
  )
}
