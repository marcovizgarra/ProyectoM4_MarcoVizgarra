import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'

export interface FirebaseClientConfig {
  readonly apiKey: string
  readonly authDomain: string
  readonly projectId: string
  readonly storageBucket: string
  readonly messagingSenderId: string
  readonly appId: string
}

export const REQUIRED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const

export type FirebaseEnvKey = (typeof REQUIRED_FIREBASE_ENV_KEYS)[number]

export interface FirebaseEnvSource {
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  readonly VITE_USE_MOCKS?: string
  readonly PROD?: boolean
  readonly MODE?: string
}

export interface RuntimeConfigError {
  readonly status: 'error'
  readonly reason: 'missing_production_config' | 'partial_config' | 'invalid_auth_domain'
  readonly missingKeys: readonly FirebaseEnvKey[]
  readonly invalidKeys: readonly FirebaseEnvKey[]
  readonly message: string
}

export type RuntimeConfigResult =
  | { readonly status: 'firebase'; readonly config: FirebaseClientConfig }
  | { readonly status: 'mock' }
  | RuntimeConfigError

function readEnvValue(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isValidAuthDomainHost(authDomain: string): boolean {
  if (!authDomain || /\s/.test(authDomain)) {
    return false
  }
  if (/^https?:\/\//i.test(authDomain) || authDomain.includes('/')) {
    return false
  }
  return authDomain.includes('.')
}

export function readFirebaseClientConfig(
  env: FirebaseEnvSource = import.meta.env,
): FirebaseClientConfig | null {
  const apiKey = readEnvValue(env.VITE_FIREBASE_API_KEY)
  const authDomain = readEnvValue(env.VITE_FIREBASE_AUTH_DOMAIN)
  const projectId = readEnvValue(env.VITE_FIREBASE_PROJECT_ID)
  const storageBucket = readEnvValue(env.VITE_FIREBASE_STORAGE_BUCKET)
  const messagingSenderId = readEnvValue(env.VITE_FIREBASE_MESSAGING_SENDER_ID)
  const appId = readEnvValue(env.VITE_FIREBASE_APP_ID)

  if (
    !apiKey ||
    !authDomain ||
    !projectId ||
    !storageBucket ||
    !messagingSenderId ||
    !appId
  ) {
    return null
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
  }
}

export function resolveRuntimeConfig(
  env: FirebaseEnvSource = import.meta.env,
): RuntimeConfigResult {
  const isProductionBuild = env.PROD === true || env.MODE === 'production'
  const explicitDemoMode =
    !isProductionBuild && readEnvValue(env.VITE_USE_MOCKS).toLowerCase() === 'true'

  if (explicitDemoMode) {
    return { status: 'mock' }
  }

  const missingKeys = REQUIRED_FIREBASE_ENV_KEYS.filter(
    (key) => readEnvValue(env[key]).length === 0,
  )

  if (missingKeys.length === 0) {
    const config = readFirebaseClientConfig(env)!
    if (!isValidAuthDomainHost(config.authDomain)) {
      return {
        status: 'error',
        reason: 'invalid_auth_domain',
        missingKeys: [],
        invalidKeys: ['VITE_FIREBASE_AUTH_DOMAIN'],
        message:
          'La variable VITE_FIREBASE_AUTH_DOMAIN debe contener únicamente el host de Firebase (sin https:// ni rutas).',
      }
    }

    return {
      status: 'firebase',
      config,
    }
  }

  if (missingKeys.length < REQUIRED_FIREBASE_ENV_KEYS.length) {
    return {
      status: 'error',
      reason: 'partial_config',
      missingKeys,
      invalidKeys: [],
      message:
        'La configuración de Firebase está incompleta. Completá todas las variables públicas requeridas para iniciar la aplicación.',
    }
  }

  if (isProductionBuild) {
    return {
      status: 'error',
      reason: 'missing_production_config',
      missingKeys,
      invalidKeys: [],
      message:
        'No se encontró la configuración de Firebase para este despliegue. Configurá las variables de entorno públicas antes de usar la aplicación.',
    }
  }

  return { status: 'mock' }
}

export function hasFirebaseClientConfig(
  env: FirebaseEnvSource = import.meta.env,
): boolean {
  return resolveRuntimeConfig(env).status === 'firebase'
}

export function getFirebaseApp(
  env: FirebaseEnvSource = import.meta.env,
): FirebaseApp {
  if (getApps().length > 0) {
    return getApp()
  }

  const resolved = resolveRuntimeConfig(env)
  if (resolved.status !== 'firebase') {
    throw new Error(
      resolved.status === 'error'
        ? resolved.message
        : 'Falta configurar las variables públicas VITE_FIREBASE_* en el archivo .env.',
    )
  }

  return initializeApp(resolved.config)
}
