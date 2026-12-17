import type {
  CreateTaskInput,
  ErrorHandler,
  Task,
  Unsubscribe,
  UpdateTaskInput,
} from '../types/task'

export const DEMO_USER_ID = 'demo-user'

export interface TaskService {
  subscribe(
    userId: string,
    onChange: (tasks: Task[]) => void,
    onError: ErrorHandler,
  ): Unsubscribe
  create(userId: string, values: CreateTaskInput): Promise<void>
  update(userId: string, id: string, values: UpdateTaskInput): Promise<void>
  remove(userId: string, id: string): Promise<void>
}
