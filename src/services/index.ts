import { createDemoSeedTasks } from '../data/dashboardFixtures'
import { DEMO_USER_EMAIL, type AuthService } from './authService'
import type { EmailService } from './emailService'
import { createFirebaseAuthService } from './firebase/firebaseAuthService'
import { hasFirebaseClientConfig } from './firebase/firebaseConfig'
import { createMockAuthService } from './mocks/mockAuthService'
import { createMockEmailService } from './mocks/mockEmailService'
import { createMockTaskService } from './mocks/mockTaskService'
import { DEMO_USER_ID, type TaskService } from './taskService'

export type AuthMode = 'firebase' | 'mock'

export const authMode: AuthMode = hasFirebaseClientConfig() ? 'firebase' : 'mock'

export const authService: AuthService =
  authMode === 'firebase'
    ? createFirebaseAuthService()
    : createMockAuthService({ seedDemoAccount: true })

export const taskService: TaskService = createMockTaskService({
  seedByUserId: {
    [DEMO_USER_ID]: () => createDemoSeedTasks(DEMO_USER_ID),
  },
})

export const emailService: EmailService = createMockEmailService({
  delayMs: 350,
})

export {
  DEMO_USER_EMAIL,
  DEMO_USER_ID,
  type AuthService,
  type EmailService,
  type TaskService,
}
