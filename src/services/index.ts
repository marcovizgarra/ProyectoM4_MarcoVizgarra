import { createDemoSeedTasks } from '../data/dashboardFixtures'
import { DEMO_USER_EMAIL, type AuthService } from './authService'
import { createMockAuthService } from './mocks/mockAuthService'
import { createMockTaskService } from './mocks/mockTaskService'
import { DEMO_USER_ID, type TaskService } from './taskService'

export const authService: AuthService = createMockAuthService({
  seedDemoAccount: true,
})

export const taskService: TaskService = createMockTaskService({
  seedByUserId: {
    [DEMO_USER_ID]: () => createDemoSeedTasks(DEMO_USER_ID),
  },
})

export { DEMO_USER_EMAIL, DEMO_USER_ID, type AuthService, type TaskService }
