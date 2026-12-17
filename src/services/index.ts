import { createDemoSeedTasks } from '../data/dashboardFixtures'
import { createApiEmailService } from './api/apiEmailService'
import { DEMO_USER_EMAIL, type AuthService } from './authService'
import type {
  EmailService,
  EmailVerificationResult,
  EmailVerificationStatus,
} from './emailService'
import { createFirebaseAuthService } from './firebase/firebaseAuthService'
import {
  resolveRuntimeConfig,
  type RuntimeConfigError,
  type RuntimeConfigResult,
} from './firebase/firebaseConfig'
import { createFirestoreTaskService } from './firebase/firestoreTaskService'
import { createMockAuthService } from './mocks/mockAuthService'
import { createMockEmailService } from './mocks/mockEmailService'
import { createMockTaskService } from './mocks/mockTaskService'
import { DEMO_USER_ID, type TaskService } from './taskService'

export type AuthMode = 'firebase' | 'mock' | 'unconfigured'
export type TaskMode = 'firestore' | 'mock' | 'unconfigured'
export type EmailMode = 'api' | 'mock' | 'unconfigured'

export const runtimeConfig: RuntimeConfigResult = resolveRuntimeConfig()

export const authMode: AuthMode =
  runtimeConfig.status === 'firebase'
    ? 'firebase'
    : runtimeConfig.status === 'mock'
      ? 'mock'
      : 'unconfigured'

export const taskMode: TaskMode =
  runtimeConfig.status === 'firebase'
    ? 'firestore'
    : runtimeConfig.status === 'mock'
      ? 'mock'
      : 'unconfigured'

export const emailMode: EmailMode =
  runtimeConfig.status === 'firebase'
    ? 'api'
    : runtimeConfig.status === 'mock'
      ? 'mock'
      : 'unconfigured'

function createUnconfiguredAuthService(error: RuntimeConfigError): AuthService {
  const reject = () => Promise.reject(new Error(error.message))
  return {
    isDemo: false,
    register: reject,
    login: reject,
    loginWithGoogle: reject,
    logout: reject,
    subscribe(_onChange, onError) {
      queueMicrotask(() => {
        onError(new Error(error.message))
      })
      return () => {}
    },
  }
}

function createUnconfiguredTaskService(error: RuntimeConfigError): TaskService {
  const reject = () => Promise.reject(new Error(error.message))
  return {
    subscribe(_userId, _onChange, onError) {
      queueMicrotask(() => {
        onError(new Error(error.message))
      })
      return () => {}
    },
    create: reject,
    update: reject,
    remove: reject,
  }
}

function createUnconfiguredEmailService(error: RuntimeConfigError): EmailService {
  const reject = () => Promise.reject(new Error(error.message))
  return {
    isDemo: false,
    getVerificationStatus: reject,
    requestEmailVerification: reject,
    sendSummary: reject,
  }
}

export const authService: AuthService =
  runtimeConfig.status === 'firebase'
    ? createFirebaseAuthService()
    : runtimeConfig.status === 'mock'
      ? createMockAuthService({ seedDemoAccount: true })
      : createUnconfiguredAuthService(runtimeConfig)

export const taskService: TaskService =
  runtimeConfig.status === 'firebase'
    ? createFirestoreTaskService()
    : runtimeConfig.status === 'mock'
      ? createMockTaskService({
          seedByUserId: {
            [DEMO_USER_ID]: () => createDemoSeedTasks(DEMO_USER_ID),
          },
        })
      : createUnconfiguredTaskService(runtimeConfig)

export const emailService: EmailService =
  runtimeConfig.status === 'firebase'
    ? createApiEmailService()
    : runtimeConfig.status === 'mock'
      ? createMockEmailService({ delayMs: 350 })
      : createUnconfiguredEmailService(runtimeConfig)

export {
  DEMO_USER_EMAIL,
  DEMO_USER_ID,
  type AuthService,
  type EmailService,
  type EmailVerificationResult,
  type EmailVerificationStatus,
  type RuntimeConfigError,
  type RuntimeConfigResult,
  type TaskService,
}
