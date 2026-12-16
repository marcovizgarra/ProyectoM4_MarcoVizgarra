import { createDemoSeedTasks } from '../data/dashboardFixtures'
import { createApiEmailService } from './api/apiEmailService'
import { DEMO_USER_EMAIL, type AuthService } from './authService'
import type {
  EmailService,
  EmailVerificationResult,
  EmailVerificationStatus,
} from './emailService'
import { createFirebaseAuthService } from './firebase/firebaseAuthService'
import { hasFirebaseClientConfig } from './firebase/firebaseConfig'
import { createFirestoreTaskService } from './firebase/firestoreTaskService'
import { createMockAuthService } from './mocks/mockAuthService'
import { createMockEmailService } from './mocks/mockEmailService'
import { createMockTaskService } from './mocks/mockTaskService'
import { DEMO_USER_ID, type TaskService } from './taskService'

export type AuthMode = 'firebase' | 'mock'
export type TaskMode = 'firestore' | 'mock'
export type EmailMode = 'api' | 'mock'

const firebaseConfigured = hasFirebaseClientConfig()

export const authMode: AuthMode = firebaseConfigured ? 'firebase' : 'mock'
export const taskMode: TaskMode = firebaseConfigured ? 'firestore' : 'mock'
export const emailMode: EmailMode = firebaseConfigured ? 'api' : 'mock'

export const authService: AuthService =
  authMode === 'firebase'
    ? createFirebaseAuthService()
    : createMockAuthService({ seedDemoAccount: true })

export const taskService: TaskService =
  taskMode === 'firestore'
    ? createFirestoreTaskService()
    : createMockTaskService({
        seedByUserId: {
          [DEMO_USER_ID]: () => createDemoSeedTasks(DEMO_USER_ID),
        },
      })

export const emailService: EmailService =
  emailMode === 'api'
    ? createApiEmailService()
    : createMockEmailService({ delayMs: 350 })

export {
  DEMO_USER_EMAIL,
  DEMO_USER_ID,
  type AuthService,
  type EmailService,
  type EmailVerificationResult,
  type EmailVerificationStatus,
  type TaskService,
}
