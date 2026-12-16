import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'

export interface FirebaseClientConfig {
  readonly apiKey: string
  readonly authDomain: string
  readonly projectId: string
  readonly storageBucket: string
  readonly messagingSenderId: string
  readonly appId: string
}

export interface FirebaseEnvSource {
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
}

function readEnvValue(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : ''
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

export function hasFirebaseClientConfig(
  env: FirebaseEnvSource = import.meta.env,
): boolean {
  return readFirebaseClientConfig(env) !== null
}

export function getFirebaseApp(
  env: FirebaseEnvSource = import.meta.env,
): FirebaseApp {
  if (getApps().length > 0) {
    return getApp()
  }

  const config = readFirebaseClientConfig(env)
  if (!config) {
    throw new Error(
      'Falta configurar las variables públicas VITE_FIREBASE_* en el archivo .env.',
    )
  }

  return initializeApp(config)
}
