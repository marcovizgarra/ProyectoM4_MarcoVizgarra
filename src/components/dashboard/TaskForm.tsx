import { useId, useState, type FormEvent } from 'react'
import type { DateOnly, Priority, TaskFormValues } from '../../types/task'
import { getDueDateBounds } from '../../utils/date'
import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  hasTaskFormErrors,
  validateTaskFormValues,
  type TaskFormErrors,
} from '../../utils/taskValidation'
import { Button } from '../ui/Button'
import './TaskForm.css'

export interface TaskFormProps {
  initialValues?: TaskFormValues
  todayLocal?: DateOnly
  submitLabel: string
  isSubmitting: boolean
  submitError?: string | null
  onSubmit: (values: TaskFormValues) => Promise<void>
  onCancel: () => void
}

const DEFAULT_VALUES: TaskFormValues = {
  title: '',
  description: '',
  priority: 'medium',
  dueDate: null,
}

export function TaskForm({
  initialValues,
  todayLocal,
  submitLabel,
  isSubmitting,
  submitError = null,
  onSubmit,
  onCancel,
}: TaskFormProps) {
  const resolvedInitial = initialValues ?? DEFAULT_VALUES
  const isEditing = initialValues !== undefined
  const idPrefix = useId()
  const [title, setTitle] = useState(resolvedInitial.title)
  const [description, setDescription] = useState(resolvedInitial.description)
  const [priority, setPriority] = useState<Priority>(resolvedInitial.priority)
  const [dueDate, setDueDate] = useState(resolvedInitial.dueDate ?? '')
  const [errors, setErrors] = useState<TaskFormErrors>({})
  const dueDateBounds = getDueDateBounds(todayLocal)

  const titleInputId = `${idPrefix}-title`
  const titleErrorId = `${idPrefix}-title-error`
  const descriptionInputId = `${idPrefix}-description`
  const descriptionErrorId = `${idPrefix}-description-error`
  const priorityInputId = `${idPrefix}-priority`
  const dueDateInputId = `${idPrefix}-due-date`
  const dueDateErrorId = `${idPrefix}-due-date-error`

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const candidate: TaskFormValues = {
      title,
      description,
      priority,
      dueDate: dueDate.trim() === '' ? null : dueDate.trim(),
    }

    const validationErrors = validateTaskFormValues(candidate, {
      todayLocal,
      originalDueDate: isEditing ? resolvedInitial.dueDate : undefined,
    })
    if (hasTaskFormErrors(validationErrors)) {
      setErrors(validationErrors)
      return
    }

    setErrors({})
    await onSubmit(candidate)
  }

  return (
    <form className="task-form" onSubmit={handleSubmit} noValidate>
      <div className="task-form__field">
        <label className="task-form__label" htmlFor={titleInputId}>
          Título
        </label>
        <input
          id={titleInputId}
          type="text"
          className="task-form__input"
          value={title}
          maxLength={TITLE_MAX_LENGTH}
          placeholder="Ej. Configurar Firestore"
          disabled={isSubmitting}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? titleErrorId : undefined}
          onChange={(event) => {
            setTitle(event.target.value)
            if (errors.title) {
              setErrors((prev) => ({ ...prev, title: undefined }))
            }
          }}
        />
        {errors.title ? (
          <p id={titleErrorId} className="task-form__error" role="alert">
            {errors.title}
          </p>
        ) : null}
      </div>

      <div className="task-form__field">
        <label className="task-form__label" htmlFor={descriptionInputId}>
          Descripción
        </label>
        <textarea
          id={descriptionInputId}
          className="task-form__textarea"
          value={description}
          maxLength={DESCRIPTION_MAX_LENGTH}
          placeholder="Detalles opcionales de la tarea"
          disabled={isSubmitting}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? descriptionErrorId : undefined}
          onChange={(event) => {
            setDescription(event.target.value)
            if (errors.description) {
              setErrors((prev) => ({ ...prev, description: undefined }))
            }
          }}
        />
        {errors.description ? (
          <p id={descriptionErrorId} className="task-form__error" role="alert">
            {errors.description}
          </p>
        ) : null}
      </div>

      <div className="task-form__row">
        <div className="task-form__field">
          <label className="task-form__label" htmlFor={priorityInputId}>
            Prioridad
          </label>
          <select
            id={priorityInputId}
            className="task-form__select"
            value={priority}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.priority)}
            onChange={(event) => setPriority(event.target.value as Priority)}
          >
            <option value="low">Baja</option>
            <option value="medium">Media</option>
            <option value="high">Alta</option>
          </select>
        </div>

        <div className="task-form__field">
          <label className="task-form__label" htmlFor={dueDateInputId}>
            Vencimiento (opcional)
          </label>
          <input
            id={dueDateInputId}
            type="date"
            className="task-form__input"
            value={dueDate}
            min={dueDateBounds.min}
            max={dueDateBounds.max}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.dueDate)}
            aria-describedby={errors.dueDate ? dueDateErrorId : undefined}
            onChange={(event) => {
              setDueDate(event.target.value)
              if (errors.dueDate) {
                setErrors((prev) => ({ ...prev, dueDate: undefined }))
              }
            }}
          />
          {errors.dueDate ? (
            <p id={dueDateErrorId} className="task-form__error" role="alert">
              {errors.dueDate}
            </p>
          ) : null}
        </div>
      </div>

      {submitError ? (
        <p className="task-form__submit-error" role="alert">
          {submitError}
        </p>
      ) : null}

      <div className="task-form__actions">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando...' : submitLabel}
        </Button>
      </div>
    </form>
  )
}
