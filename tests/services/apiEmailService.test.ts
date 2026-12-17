import { describe, expect, it, vi } from 'vitest'
import { ApiEmailError, createApiEmailService } from '../../src/services/api/apiEmailService'

describe('ApiEmailService — cliente /api/send-summary y /api/verify-email con Bearer token', () => {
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

  it('consulta GET /api/verify-email y solicita verificación/reenvío por POST /api/verify-email', async () => {
    const getIdToken = vi.fn().mockResolvedValue('tok-123')
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'not_verified',
            firebaseEmailVerified: true,
            verifiedForSending: false,
            canSendSummary: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'pending',
            firebaseEmailVerified: true,
            verifiedForSending: false,
            canSendSummary: false,
            verificationSent: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'pending',
            firebaseEmailVerified: true,
            verifiedForSending: false,
            canSendSummary: false,
            verificationSent: true,
            resent: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )

    const service = createApiEmailService({
      getIdToken,
      fetchImpl: fetchMock,
    })

    const initial = await service.getVerificationStatus?.({ forceRefreshToken: true })
    expect(initial?.status).toBe('not_verified')
    expect(getIdToken).toHaveBeenCalledWith(true)
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/verify-email', {
      method: 'GET',
      headers: { Authorization: 'Bearer tok-123' },
    })

    const requested = await service.requestEmailVerification?.()
    expect(requested?.status).toBe('pending')
    expect(requested?.verificationSent).toBe(true)
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/verify-email', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok-123',
        'Content-Type': 'application/json',
      },
      body: '{}',
    })

    const resent = await service.requestEmailVerification?.({ resend: true })
    expect(resent?.resent).toBe(true)
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/verify-email', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok-123',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ resend: true }),
    })
  })

  it('propaga ApiEmailError con código/estado y maneja fallos de red', async () => {
    const unverifiedService = createApiEmailService({
      getIdToken: vi.fn().mockResolvedValue('valid-token'),
      fetchImpl: vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: 'Tu correo todavía está pendiente de verificación en AWS SES.',
            code: 'ses_email_pending',
            verificationStatus: 'pending',
          }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      ),
    })

    let caught: unknown
    try {
      await unverifiedService.sendSummary()
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(ApiEmailError)
    expect((caught as ApiEmailError).code).toBe('ses_email_pending')
    expect((caught as ApiEmailError).verificationStatus).toBe('pending')

    const offlineService = createApiEmailService({
      getIdToken: vi.fn().mockResolvedValue('valid-token'),
      fetchImpl: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    })

    await expect(offlineService.sendSummary()).rejects.toThrow(
      /no pudimos conectarnos con el servidor/i,
    )
  })
})
