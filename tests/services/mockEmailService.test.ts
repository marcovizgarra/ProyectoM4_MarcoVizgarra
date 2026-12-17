import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMockEmailService } from '../../src/services/mocks/mockEmailService'

describe('MockEmailService — simulación determinística sin correo real', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('resuelve en modo éxito sin realizar peticiones de red reales', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const service = createMockEmailService({ delayMs: 0, shouldFail: false })

    await expect(service.sendSummary()).resolves.toBeUndefined()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('rechaza de forma determinística cuando shouldFail es true o falta sesión', async () => {
    const failingService = createMockEmailService({
      delayMs: 0,
      shouldFail: true,
      errorMessage: 'Fallo simulado de AWS SES',
    })

    await expect(failingService.sendSummary()).rejects.toThrow(
      'Fallo simulado de AWS SES',
    )

    const noSessionService = createMockEmailService({
      delayMs: 0,
      getHasSession: () => false,
    })

    await expect(noSessionService.sendSummary()).rejects.toThrow(
      /iniciar sesión/i,
    )
  })
})
