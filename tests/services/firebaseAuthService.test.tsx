import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Auth, User, UserCredential } from 'firebase/auth'
import { AuthProvider } from '../../src/context/AuthContext'
import { LoginPage } from '../../src/pages/LoginPage'
import {
  createFirebaseAuthService,
  mapFirebaseAuthError,
  mapFirebaseUser,
} from '../../src/services/firebase/firebaseAuthService'
import {
  hasFirebaseClientConfig,
  readFirebaseClientConfig,
} from '../../src/services/firebase/firebaseConfig'

const firebaseAuthMocks = vi.hoisted(() => {
  const setCustomParameters = vi.fn()
  class MockGoogleAuthProvider {
    setCustomParameters = setCustomParameters
  }
  return {
    createUserWithEmailAndPassword: vi.fn(),
    signInWithEmailAndPassword: vi.fn(),
    signInWithPopup: vi.fn(),
    signOut: vi.fn(),
    onAuthStateChanged: vi.fn(),
    sendEmailVerification: vi.fn(),
    getAuth: vi.fn(),
    GoogleAuthProvider: MockGoogleAuthProvider,
    setCustomParameters,
  }
})

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: firebaseAuthMocks.createUserWithEmailAndPassword,
  signInWithEmailAndPassword: firebaseAuthMocks.signInWithEmailAndPassword,
  signInWithPopup: firebaseAuthMocks.signInWithPopup,
  signOut: firebaseAuthMocks.signOut,
  onAuthStateChanged: firebaseAuthMocks.onAuthStateChanged,
  sendEmailVerification: firebaseAuthMocks.sendEmailVerification,
  getAuth: firebaseAuthMocks.getAuth,
  GoogleAuthProvider: firebaseAuthMocks.GoogleAuthProvider,
}))

const FAKE_AUTH = {} as Auth

function makeFakeFirebaseUser(uid: string, email: string): User {
  return {
    uid,
    email,
    accessToken: 'secret-token-must-not-leak',
    refreshToken: 'secret-refresh-token',
    stsTokenManager: { accessToken: 'nested-secret' },
  } as unknown as User
}

describe('firebaseConfig — lectura segura de variables públicas VITE_FIREBASE_*', () => {
  it('retorna null cuando falta alguna variable requerida y valida cuando están todas completas', () => {
    expect(hasFirebaseClientConfig({})).toBe(false)
    expect(
      readFirebaseClientConfig({
        VITE_FIREBASE_API_KEY: 'key',
        VITE_FIREBASE_AUTH_DOMAIN: 'app.firebaseapp.com',
        VITE_FIREBASE_PROJECT_ID: '',
      }),
    ).toBeNull()

    const validEnv = {
      VITE_FIREBASE_API_KEY: ' key-1 ',
      VITE_FIREBASE_AUTH_DOMAIN: 'project.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'project-id',
      VITE_FIREBASE_STORAGE_BUCKET: 'project.appspot.com',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '123456',
      VITE_FIREBASE_APP_ID: '1:123:web:abc',
    }

    expect(hasFirebaseClientConfig(validEnv)).toBe(true)
    expect(readFirebaseClientConfig(validEnv)).toEqual({
      apiKey: 'key-1',
      authDomain: 'project.firebaseapp.com',
      projectId: 'project-id',
      storageBucket: 'project.appspot.com',
      messagingSenderId: '123456',
      appId: '1:123:web:abc',
    })
  })
})

describe('firebaseAuthService — adaptador de AuthService sin exponer tokens', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('proyecta User de Firebase únicamente a { uid, email } sin tokens ni campos internos', () => {
    const rawUser = makeFakeFirebaseUser('fb-uid-1', 'user@ejemplo.com')
    const mapped = mapFirebaseUser(rawUser)

    expect(mapped).toEqual({ uid: 'fb-uid-1', email: 'user@ejemplo.com' })
    expect(Object.keys(mapped ?? {})).toEqual(['uid', 'email'])
    expect(mapFirebaseUser(null)).toBeNull()
  })

  it('ejecuta register, login, loginWithGoogle, logout y subscribe con cleanup sobre firebase/auth', async () => {
    const fakeUser = makeFakeFirebaseUser('fb-uid-2', 'marco@ejemplo.com')
    firebaseAuthMocks.createUserWithEmailAndPassword.mockResolvedValue({
      user: fakeUser,
    } as UserCredential)
    firebaseAuthMocks.signInWithEmailAndPassword.mockResolvedValue({
      user: fakeUser,
    } as UserCredential)
    firebaseAuthMocks.signInWithPopup.mockResolvedValue({
      user: fakeUser,
    } as UserCredential)
    firebaseAuthMocks.signOut.mockResolvedValue(undefined)

    const unsubscribeSpy = vi.fn()
    firebaseAuthMocks.onAuthStateChanged.mockImplementation(
      (_auth: Auth, onNext: (u: User | null) => void) => {
        onNext(fakeUser)
        return unsubscribeSpy
      },
    )

    const service = createFirebaseAuthService(FAKE_AUTH)

    const registered = await service.register({
      email: '  Marco@Ejemplo.com ',
      password: 'password123',
    })
    expect(firebaseAuthMocks.createUserWithEmailAndPassword).toHaveBeenCalledWith(
      FAKE_AUTH,
      'marco@ejemplo.com',
      'password123',
    )
    expect(registered).toEqual({ uid: 'fb-uid-2', email: 'marco@ejemplo.com' })
    expect(Object.keys(registered)).toEqual(['uid', 'email'])

    const loggedIn = await service.login({
      email: 'marco@ejemplo.com',
      password: 'password123',
    })
    expect(loggedIn).toEqual({ uid: 'fb-uid-2', email: 'marco@ejemplo.com' })

    const googleUser = await service.loginWithGoogle()
    expect(firebaseAuthMocks.setCustomParameters).toHaveBeenCalledWith({
      prompt: 'select_account',
    })
    expect(firebaseAuthMocks.signInWithPopup).toHaveBeenCalledWith(
      FAKE_AUTH,
      expect.any(firebaseAuthMocks.GoogleAuthProvider),
    )
    expect(googleUser).toEqual({ uid: 'fb-uid-2', email: 'marco@ejemplo.com' })
    expect(Object.keys(googleUser)).toEqual(['uid', 'email'])

    const onChange = vi.fn()
    const onError = vi.fn()
    const unsubscribe = service.subscribe(onChange, onError)
    expect(onChange).toHaveBeenCalledWith({
      uid: 'fb-uid-2',
      email: 'marco@ejemplo.com',
    })

    unsubscribe()
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1)

    await service.logout()
    expect(firebaseAuthMocks.signOut).toHaveBeenCalledWith(FAKE_AUTH)
  })

  it('envía verificación de cuenta Firebase y refresca el ID token sin cerrar sesión', async () => {
    const reload = vi.fn().mockResolvedValue(undefined)
    const getIdToken = vi.fn().mockResolvedValue('refreshed-token')
    const currentUser = {
      uid: 'fb-uid-3',
      email: 'existing@ejemplo.com',
      emailVerified: true,
      reload,
      getIdToken,
    } as unknown as User

    firebaseAuthMocks.sendEmailVerification.mockResolvedValue(undefined)
    const authWithUser = { currentUser } as unknown as Auth
    const service = createFirebaseAuthService(authWithUser)

    await service.sendAccountVerificationEmail?.()
    expect(firebaseAuthMocks.sendEmailVerification).toHaveBeenCalledWith(currentUser)

    const verified = await service.refreshSessionVerification?.()
    expect(reload).toHaveBeenCalledTimes(1)
    expect(getIdToken).toHaveBeenCalledWith(true)
    expect(verified).toBe(true)
  })

  it('traduce códigos de error de email/contraseña y Google popup a mensajes claros', async () => {
    expect(
      mapFirebaseAuthError({ code: 'auth/invalid-credential' }, 'fallback').message,
    ).toBe('Email o contraseña incorrectos.')
    expect(
      mapFirebaseAuthError({ code: 'auth/email-already-in-use' }, 'fallback').message,
    ).toMatch(/ya existe una cuenta registrada/i)
    expect(
      mapFirebaseAuthError({ code: 'auth/weak-password' }, 'fallback').message,
    ).toMatch(/demasiado débil/i)
    expect(
      mapFirebaseAuthError({ code: 'auth/too-many-requests' }, 'fallback').message,
    ).toMatch(/demasiados intentos/i)
    expect(
      mapFirebaseAuthError({ code: 'auth/network-request-failed' }, 'fallback').message,
    ).toMatch(/verificá tu conexión/i)
    expect(
      mapFirebaseAuthError({ code: 'auth/popup-closed-by-user' }, 'fallback').message,
    ).toBe('Cancelaste el inicio de sesión con Google.')
    expect(
      mapFirebaseAuthError({ code: 'auth/popup-blocked' }, 'fallback').message,
    ).toMatch(/bloqueó la ventana emergente/i)
    expect(
      mapFirebaseAuthError({ code: 'auth/unauthorized-domain' }, 'fallback').message,
    ).toMatch(/dominio no está autorizado/i)
    expect(
      mapFirebaseAuthError(
        { code: 'auth/account-exists-with-different-credential' },
        'fallback',
      ).message,
    ).toMatch(/otro método de acceso/i)
    expect(mapFirebaseAuthError(new Error('unknown'), 'Error genérico').message).toBe(
      'Error genérico',
    )

    firebaseAuthMocks.signInWithPopup.mockRejectedValue({
      code: 'auth/popup-closed-by-user',
    })
    const service = createFirebaseAuthService(FAKE_AUTH)
    await expect(service.loginWithGoogle()).rejects.toThrow(
      'Cancelaste el inicio de sesión con Google.',
    )
  })

  it('oculta el aviso de Modo demo en LoginPage cuando AuthProvider corre en modo Firebase real', () => {
    const fakeService = {
      isDemo: false,
      subscribe: vi.fn((onChange: (user: null) => void) => {
        onChange(null)
        return vi.fn()
      }),
      login: vi.fn(),
      loginWithGoogle: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    }

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider service={fakeService} isDemoMode={false}>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(screen.queryByText(/modo demo/i)).not.toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toHaveAttribute('placeholder', 'tu@email.com')
    expect(screen.getByRole('button', { name: /continuar con google/i })).toBeEnabled()
  })
})
