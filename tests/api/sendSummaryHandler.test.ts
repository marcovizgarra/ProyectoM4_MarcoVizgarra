import { describe, expect, it, vi } from 'vitest'
import {
  createInMemoryRateLimiter,
  createSendSummaryHandler,
  type ApiRequestLike,
  type ApiResponseLike,
} from '../../api/_lib/sendSummaryHandler'
import {
  ServerConfigError,
  type SesIdentityStatusResult,
} from '../../api/_lib/serverClients'
import { buildSummaryEmail, escapeHtml } from '../../api/_lib/summaryTemplate'

const VERIFIED_SES_STATUS: SesIdentityStatusResult = {
  status: 'verified',
  verifiedForSending: true,
  rawVerificationStatus: 'SUCCESS',
}

function createMockResponse() {
  const headers: Record<string, string> = {}
  let statusCode = 200
  let jsonBody: Record<string, unknown> | null = null

  const res: ApiResponseLike = {
    setHeader(name: string, value: string) {
      headers[name] = value
      return res
    },
    status(code: number) {
      statusCode = code
      return {
        json(body: Record<string, unknown>) {
          jsonBody = body
          return res
        },
      }
    },
  }

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => jsonBody,
    getHeaders: () => headers,
  }
}

describe('POST /api/send-summary — validación de identidad, verificación SES en backend y envío', () => {
  it('rechaza métodos distintos de POST con 405 y cabecera Allow', async () => {
    const handler = createSendSummaryHandler({
      verifyIdToken: vi.fn(),
      checkSesVerification: vi.fn(),
      listUserTasks: vi.fn(),
      sendEmail: vi.fn(),
    })
    const mockRes = createMockResponse()

    await handler({ method: 'GET', headers: {} }, mockRes.res)

    expect(mockRes.getStatus()).toBe(405)
    expect(mockRes.getHeaders().Allow).toBe('POST')
  })

  it('rechaza token ausente o inválido con 401 sin consultar SES ni Firestore', async () => {
    const verifyIdToken = vi.fn().mockRejectedValue(new Error('auth/id-token-expired'))
    const checkSesVerification = vi.fn()
    const listUserTasks = vi.fn()
    const sendEmail = vi.fn()

    const handler = createSendSummaryHandler({
      verifyIdToken,
      checkSesVerification,
      listUserTasks,
      sendEmail,
    })

    const resMissing = createMockResponse()
    await handler({ method: 'POST', headers: {}, body: {} }, resMissing.res)
    expect(resMissing.getStatus()).toBe(401)

    const resInvalid = createMockResponse()
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer token-invalido' },
        body: {},
      },
      resInvalid.res,
    )
    expect(resInvalid.getStatus()).toBe(401)
    expect(checkSesVerification).not.toHaveBeenCalled()
    expect(listUserTasks).not.toHaveBeenCalled()
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('devuelve 500 (no 401) cuando falla la configuración de Firebase Admin en el servidor', async () => {
    const handler = createSendSummaryHandler({
      verifyIdToken: vi
        .fn()
        .mockRejectedValue(
          new ServerConfigError('missing_env:FIREBASE_PRIVATE_KEY', 'Falta clave'),
        ),
      checkSesVerification: vi.fn(),
      listUserTasks: vi.fn(),
      sendEmail: vi.fn(),
    })

    const mockRes = createMockResponse()
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer token-valido' },
        body: {},
      },
      mockRes.res,
    )

    expect(mockRes.getStatus()).toBe(500)
    expect(String(mockRes.getBody()?.error ?? '')).toMatch(/configuración del servidor/i)
  })

  it('rechaza payloads inválidos e impide enviar a un destinatario o uid arbitrario', async () => {
    const verifyIdToken = vi.fn()
    const checkSesVerification = vi.fn()
    const listUserTasks = vi.fn()
    const sendEmail = vi.fn()

    const handler = createSendSummaryHandler({
      verifyIdToken,
      checkSesVerification,
      listUserTasks,
      sendEmail,
    })

    const badPayloads: ApiRequestLike['body'][] = [
      { to: 'atacante@externo.com' },
      { userId: 'otro-uid' },
      { tasks: [{ title: 'Fake' }] },
      ['array-no-valido'],
      '{json-roto',
    ]

    for (const body of badPayloads) {
      const mockRes = createMockResponse()
      await handler(
        {
          method: 'POST',
          headers: { authorization: 'Bearer token-valido' },
          body,
        },
        mockRes.res,
      )
      expect(mockRes.getStatus()).toBe(400)
    }

    expect(verifyIdToken).not.toHaveBeenCalled()
    expect(checkSesVerification).not.toHaveBeenCalled()
    expect(listUserTasks).not.toHaveBeenCalled()
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('bloquea en backend con 403/503 si el correo no está verificado en Firebase o en AWS SES', async () => {
    const listUserTasks = vi.fn()
    const sendEmail = vi.fn()

    // 1. Email no verificado en Firebase
    const firebaseUnverifiedHandler = createSendSummaryHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'u-unv',
        email: 'unverified@ejemplo.com',
        emailVerified: false,
      }),
      checkSesVerification: vi.fn(),
      listUserTasks,
      sendEmail,
    })

    const fbRes = createMockResponse()
    await firebaseUnverifiedHandler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      fbRes.res,
    )
    expect(fbRes.getStatus()).toBe(403)
    expect(fbRes.getBody()?.code).toBe('firebase_email_unverified')

    // 2. Email pendiente en AWS SES (VerifiedForSendingStatus = false)
    const sesPendingHandler = createSendSummaryHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'u-pend',
        email: 'pending@ejemplo.com',
        emailVerified: true,
      }),
      checkSesVerification: vi.fn().mockResolvedValue({
        status: 'pending',
        verifiedForSending: false,
        rawVerificationStatus: 'PENDING',
      }),
      listUserTasks,
      sendEmail,
    })

    const pendRes = createMockResponse()
    await sesPendingHandler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      pendRes.res,
    )
    expect(pendRes.getStatus()).toBe(403)
    expect(pendRes.getBody()?.code).toBe('ses_email_pending')

    // 3. Fallo temporal de AWS SES -> 503 recuperable
    const tempHandler = createSendSummaryHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'u-temp',
        email: 'temp@ejemplo.com',
        emailVerified: true,
      }),
      checkSesVerification: vi.fn().mockResolvedValue({
        status: 'temporary_failure',
        verifiedForSending: false,
        rawVerificationStatus: 'TEMPORARY_FAILURE',
      }),
      listUserTasks,
      sendEmail,
    })

    const tempRes = createMockResponse()
    await tempHandler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      tempRes.res,
    )
    expect(tempRes.getStatus()).toBe(503)
    expect(tempRes.getBody()?.code).toBe('ses_temporary_failure')

    expect(listUserTasks).not.toHaveBeenCalled()
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('deriva uid y email del token verificado, valida SES en backend, arma resumen escapado y envía', async () => {
    const verifyIdToken = vi.fn().mockResolvedValue({
      uid: 'uid-real-123',
      email: 'marco@ejemplo.com',
      emailVerified: true,
    })
    const checkSesVerification = vi.fn().mockResolvedValue(VERIFIED_SES_STATUS)
    const listUserTasks = vi.fn().mockResolvedValue([
      {
        id: 't1',
        title: '<script>alert(1)</script> Desplegar app',
        description: 'Verificar variables & permisos',
        completed: false,
        priority: 'high',
        dueDate: '2026-12-20',
      },
      {
        id: 't2',
        title: 'Reglas Firestore',
        description: '',
        completed: true,
        priority: 'medium',
        dueDate: null,
      },
    ])
    const sendEmail = vi.fn().mockResolvedValue(undefined)

    const handler = createSendSummaryHandler({
      verifyIdToken,
      checkSesVerification,
      listUserTasks,
      sendEmail,
    })

    const mockRes = createMockResponse()
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer valid-firebase-token' },
        body: {},
      },
      mockRes.res,
    )

    expect(mockRes.getStatus()).toBe(200)
    expect(mockRes.getBody()).toEqual({ ok: true, sentTasksCount: 2 })
    expect(verifyIdToken).toHaveBeenCalledWith('valid-firebase-token')
    expect(checkSesVerification).toHaveBeenCalledWith('marco@ejemplo.com')
    expect(listUserTasks).toHaveBeenCalledWith('uid-real-123')
    expect(sendEmail).toHaveBeenCalledTimes(1)

    const sentPayload = sendEmail.mock.calls[0][0]
    expect(sentPayload.to).toBe('marco@ejemplo.com')
    expect(sentPayload.subject).toContain('1/2')
    expect(sentPayload.html).not.toContain('<script>')
    expect(sentPayload.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(sentPayload.text).toContain('Progreso general: 50%')
  })

  it('devuelve error sanitizado 502 cuando falla AWS SES sin exponer secretos internos', async () => {
    const handler = createSendSummaryHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'uid-1',
        email: 'marco@ejemplo.com',
        emailVerified: true,
      }),
      checkSesVerification: vi.fn().mockResolvedValue(VERIFIED_SES_STATUS),
      listUserTasks: vi.fn().mockResolvedValue([]),
      sendEmail: vi
        .fn()
        .mockRejectedValue(new Error('InvalidClientTokenId AKIASECRETKEY123')),
    })

    const mockRes = createMockResponse()
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token' },
        body: {},
      },
      mockRes.res,
    )

    expect(mockRes.getStatus()).toBe(502)
    const errorMessage = String(mockRes.getBody()?.error ?? '')
    expect(errorMessage).toMatch(/no pudimos enviar el correo/i)
    expect(errorMessage).not.toContain('AKIASECRETKEY123')
  })

  it('aplica rate limiting por uid y global devolviendo 429 y Retry-After', async () => {
    let fakeNow = 1_000_000
    const handler = createSendSummaryHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'uid-rate',
        email: 'marco@ejemplo.com',
        emailVerified: true,
      }),
      checkSesVerification: vi.fn().mockResolvedValue(VERIFIED_SES_STATUS),
      listUserTasks: vi.fn().mockResolvedValue([]),
      sendEmail: vi.fn().mockResolvedValue(undefined),
      rateLimiter: createInMemoryRateLimiter(5, 600_000, 15_000),
      now: () => fakeNow,
    })

    const first = createMockResponse()
    await handler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      first.res,
    )
    expect(first.getStatus()).toBe(200)

    // 2 segundos después -> bloqueado por cooldown (429)
    fakeNow += 2_000
    const second = createMockResponse()
    await handler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      second.res,
    )
    expect(second.getStatus()).toBe(429)
    expect(second.getHeaders()['Retry-After']).toBe('13')

    // Después del cooldown -> permitido nuevamente
    fakeNow += 20_000
    const third = createMockResponse()
    await handler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      third.res,
    )
    expect(third.getStatus()).toBe(200)
  })

  it('escapa caracteres HTML y formatea resumen vacío correctamente', () => {
    expect(escapeHtml(`<b>"A" & 'B'</b>`)).toBe('&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;/b&gt;')
    const emptyEmail = buildSummaryEmail('user@test.com', [])
    expect(emptyEmail.subject).toContain('0/0')
    expect(emptyEmail.text).toContain('Todavía no tenés tareas')
  })
})
