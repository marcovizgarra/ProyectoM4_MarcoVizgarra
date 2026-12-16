import { createDemoSeedTasks } from '../data/dashboardFixtures'
import { createMockTaskService } from './mocks/mockTaskService'
import { DEMO_USER_ID, type TaskService } from './taskService'

export const taskService: TaskService = createMockTaskService({
  seedByUserId: {
    [DEMO_USER_ID]: () => createDemoSeedTasks(DEMO_USER_ID),
  },
})

export { DEMO_USER_ID, type TaskService }
