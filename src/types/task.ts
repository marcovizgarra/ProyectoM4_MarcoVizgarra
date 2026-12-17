export type Priority = 'low' | 'medium' | 'high'
export type DateOnly = string
export type IsoDateTime = string

export interface Task {
  readonly id: string
  readonly userId: string
  title: string
  description: string
  completed: boolean
  readonly createdAt: IsoDateTime
  updatedAt: IsoDateTime
  dueDate: DateOnly | null
  priority: Priority
}

export type TaskFormValues = Pick<Task, 'title' | 'description' | 'dueDate' | 'priority'>
export type CreateTaskInput = TaskFormValues
export type UpdateTaskInput = Partial<TaskFormValues & Pick<Task, 'completed'>>

export type Unsubscribe = () => void
export type ErrorHandler = (error: Error) => void
