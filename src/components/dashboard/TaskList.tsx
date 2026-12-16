import type { DashboardTaskFixture } from '../../data/dashboardFixtures'
import { TaskCard } from './TaskCard'
import './TaskList.css'

export interface TaskListProps {
  tasks: readonly DashboardTaskFixture[]
}

export function TaskList({ tasks }: TaskListProps) {
  return (
    <div className="task-list">
      {tasks.map((task) => (
        <TaskCard key={task.id} task={task} />
      ))}
    </div>
  )
}
