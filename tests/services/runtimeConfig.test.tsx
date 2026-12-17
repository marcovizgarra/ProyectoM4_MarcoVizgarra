import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../../src/App'
import {
  REQUIRED_FIREBASE_ENV_KEYS,
  resolveRuntimeConfig,
  type RuntimeConfigError,
} from '../../src/services/firebase/firebaseConfig'

const COMPLETE_ENV = {
  VITE_FIREBASE_API_KEY: 'public-api-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'proyecto-m4.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'proyecto-m4',
  VITE_FIREBASE_STORAGE_BUCKET: 'proyecto-m4.firebasestorage.app',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '123456789',
  VITE_FIREBASE_APP_ID: '1:123456789:web:abcdef',
}

describe('resolveRuntimeConfig — prevención de fallback silencioso a mocks', () => {
  it('falla explícitamente en producción/Preview si faltan variables de Firebase y no honra VITE_USE_MOCKS', () => {
    const prodMissing = resolveRuntimeConfig({ PROD: true, MODE: 'production' })
    expect(prodMissing.status).toBe('error')
    if (prodMissing.status === 'error') {
      expect(prodMissing.reason).toBe('missing_production_config')
      expect(prodMissing.missingKeys).toEqual(REQUIRED_FIREBASE_ENV_KEYS)
    }

    const prodForcedMock = resolveRuntimeConfig({
      PROD: true,
      MODE: 'production',
      VITE_USE_MOCKS: 'true',
    })
    expect(prodForcedMock.status).toBe('error')
  })

  it('falla explícitamente ante configuración parcial en cualquier entorno sin exponer valores', () => {
    const partialDev = resolveRuntimeConfig({
      PROD: false,
      MODE: 'development',
      VITE_FIREBASE_API_KEY: 'secret-like-value-xyz',
      VITE_FIREBASE_PROJECT_ID: 'proyecto-m4',
    })

    expect(partialDev.status).toBe('error')
    if (partialDev.status === 'error') {
      expect(partialDev.reason).toBe('partial_config')
      expect(partialDev.missingKeys).toContain('VITE_FIREBASE_AUTH_DOMAIN')
      expect(partialDev.missingKeys).not.toContain('VITE_FIREBASE_API_KEY')
      expect(partialDev.message).not.toContain('secret-like-value-xyz')
    }
  })

  it('rechaza VITE_FIREBASE_AUTH_DOMAIN con protocolo https:// o rutas inválidas', () => {
    const invalidAuthDomain = resolveRuntimeConfig({
      ...COMPLETE_ENV,
      PROD: true,
      VITE_FIREBASE_AUTH_DOMAIN: 'https://proyecto-m4.firebaseapp.com/',
    })

    expect(invalidAuthDomain.status).toBe('error')
    if (invalidAuthDomain.status === 'error') {
      expect(invalidAuthDomain.reason).toBe('invalid_auth_domain')
      expect(invalidAuthDomain.invalidKeys).toEqual(['VITE_FIREBASE_AUTH_DOMAIN'])
    }
  })

  it('permite modo mock intencional en desarrollo/test y Firebase real cuando la config está completa', () => {
    expect(resolveRuntimeConfig({ PROD: false, MODE: 'development' })).toEqual({
      status: 'mock',
    })
    expect(
      resolveRuntimeConfig({
        ...COMPLETE_ENV,
        PROD: false,
        MODE: 'development',
        VITE_USE_MOCKS: 'true',
      }),
    ).toEqual({ status: 'mock' })

    const prodValid = resolveRuntimeConfig({ ...COMPLETE_ENV, PROD: true })
    expect(prodValid.status).toBe('firebase')
  })

  it('App renderiza una pantalla controlada de error cuando falta configuración en lugar de modo demo silencioso', () => {
    const configError: RuntimeConfigError = {
      status: 'error',
      reason: 'missing_production_config',
      missingKeys: ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN'],
      invalidKeys: [],
      message: 'No se encontró la configuración de Firebase para este despliegue.',
    }

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App runtimeConfig={configError} />
      </MemoryRouter>,
    )

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(/configuración de entorno requerida/i)
    expect(alert).toHaveTextContent('VITE_FIREBASE_API_KEY')
    expect(alert).toHaveTextContent('VITE_FIREBASE_AUTH_DOMAIN')
    expect(screen.queryByRole('heading', { name: /iniciar sesión/i })).not.toBeInTheDocument()
  })
})
