import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_USER_EMAIL } from '../../src/services'
import {
  createMockAuthService,
  MOCK_AUTH_ACCOUNTS_KEY,
  MOCK_AUTH_SESSION_KEY,
} from '../../src/services/mocks/mockAuthService'

function flushMicrotasks() {
  return new Promise<void>((resolve) => {
    queueMicrotask(resolve)
  })
}

describe('MockAuthService — sesiones, cuentas demo y ausencia de contraseñas', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('permite registrar, persiste sesión al recargar y nunca almacena contraseñas en localStorage', async () => {
    const serviceA = createMockAuthService()
    const secretPassword = 'SuperSecretPassword123!'

    const registered = await serviceA.register({
      email: '  NuevaCuenta@Ejemplo.com  ',
      password: secretPassword,
    })

    expect(registered.email).toBe('nuevacuenta@ejemplo.com')
    expect(registered.uid).toBeTruthy()

    // Verificar que ningún valor en localStorage contiene la contraseña ni el campo password
    const rawAccounts = window.localStorage.getItem(MOCK_AUTH_ACCOUNTS_KEY) ?? ''
    const rawSession = window.localStorage.getItem(MOCK_AUTH_SESSION_KEY) ?? ''
    expect(rawAccounts).not.toContain(secretPassword)
    expect(rawSession).not.toContain(secretPassword)
    expect(rawAccounts).not.toContain('password')
    expect(rawSession).not.toContain('password')

    // Simular recarga con nueva instancia
    const serviceB = createMockAuthService()
    const onChange = vi.fn()
    const unsubscribe = serviceB.subscribe(onChange, vi.fn())
    await flushMicrotasks()

    expect(onChange).toHaveBeenCalledWith({
      uid: registered.uid,
      email: 'nuevacuenta@ejemplo.com',
    })
    unsubscribe()
  })

  it('rechaza email duplicado, cuenta inexistente y credenciales inválidas', async () => {
    const service = createMockAuthService()

    await expect(
      service.register({ email: DEMO_USER_EMAIL, password: 'password123' }),
    ).rejects.toThrow(/ya existe una cuenta/i)

    await expect(
      service.login({ email: 'noexiste@ejemplo.com', password: 'password123' }),
    ).rejects.toThrow(/no encontramos una cuenta demo/i)

    await expect(
      service.login({ email: 'invalido', password: '123' }),
    ).rejects.toThrow(/email válido/i)
  })

  it('notifica login/logout, limpia sesión y respeta unsubscribe', async () => {
    const service = createMockAuthService()
    const onChange = vi.fn()
    const unsubscribe = service.subscribe(onChange, vi.fn())
    await flushMicrotasks()
    expect(onChange).toHaveBeenLastCalledWith(null)

    await service.login({ email: DEMO_USER_EMAIL, password: 'password123' })
    expect(onChange).toHaveBeenLastCalledWith({
      uid: 'demo-user',
      email: DEMO_USER_EMAIL,
    })

    await service.logout()
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(window.localStorage.getItem(MOCK_AUTH_SESSION_KEY)).toBeNull()

    unsubscribe()
    const callsBefore = onChange.mock.calls.length
    await service.login({ email: DEMO_USER_EMAIL, password: 'password123' })
    expect(onChange).toHaveBeenCalledTimes(callsBefore)
  })

  it('reporta error limpio cuando la sesión almacenada está corrupta', async () => {
    window.localStorage.setItem(MOCK_AUTH_SESSION_KEY, '{corrupt-json')
    const service = createMockAuthService()
    const onError = vi.fn()

    const unsubscribe = service.subscribe(vi.fn(), onError)
    await flushMicrotasks()

    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0][0].message).toMatch(/dañados/i)
    unsubscribe()
  })

  it('loginWithGoogle reutiliza el mismo uid si el correo ya estaba registrado y no guarda contraseñas', async () => {
    const service = createMockAuthService({
      googleDemoEmail: 'mismo.correo@ejemplo.com',
    })

    const registered = await service.register({
      email: 'mismo.correo@ejemplo.com',
      password: 'password123',
    })
    await service.logout()

    const googleUser = await service.loginWithGoogle()
    expect(googleUser.uid).toBe(registered.uid)
    expect(googleUser.email).toBe('mismo.correo@ejemplo.com')

    const accounts = JSON.parse(
      window.localStorage.getItem(MOCK_AUTH_ACCOUNTS_KEY) ?? '[]',
    ) as { uid: string; email: string }[]
    const matching = accounts.filter((a) => a.email === 'mismo.correo@ejemplo.com')
    expect(matching).toHaveLength(1)
    expect(window.localStorage.getItem(MOCK_AUTH_SESSION_KEY)).not.toContain('password')
  })
})
