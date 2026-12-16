import { describe, expect, it, vi } from 'vitest'
import { createApiEmailService } from '../../src/services/api/apiEmailService'

describe('ApiEmailService — cliente POST /api/send-summary con Bearer token', () => {
  it('envía POST /api/send-summary con Authorization Bearer y cuerpo vacío {}', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, sentTasksCount: 3 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const service = createApiEmailService({
      getIdToken: vi.fn().mockResolvedValue('firebase-id-token-abc'),
      fetchImpl: fetchMock,
    })

    expect(service.isDemo).toBe(false)
    await expect(service.sendSummary()).resolves.toBeUndefined()

    expect(fetchMock).toHaveBeenCalledWith('/api/send-summary', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer firebase-id-token-abc',
        'Content-Type': 'application/json',
      },
      body: '{}',
    })
  })

  it('propaga errores claros ante respuestas HTTP de error y fallos de red', async () => {
    const unauthorizedService = createApiEmailService({
      getIdToken: vi.fn().mockResolvedValue('expired-token'),
      fetchImpl: vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'Token de autenticación inválido o expirado.' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    })

    await expect(unauthorizedService.sendSummary()).rejects.toThrow(
      'Token de autenticación inválido o expirado.',
    )

    const offlineService = createApiEmailService({
      getIdToken: vi.fn().mockResolvedValue('valid-token'),
      fetchImpl: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    })

    await expect(offlineService.sendSummary()).rejects.toThrow(
      /no pudimos conectarnos con el servidor/i,
    )
  })
})
