import { describe, expect, it, vi } from 'vitest'
import type { Firestore } from 'firebase-admin/firestore'
import type { ApiResponseLike } from '../../api/_lib/httpUtils'
import {
  createFirestoreRateLimiter,
  createInMemoryRateLimiter,
} from '../../api/_lib/rateLimiter'
import {
  mapGetEmailIdentityResponse,
  ServerConfigError,
  SesResendNotPermittedError,
  type SesIdentityStatusResult,
} from '../../api/_lib/serverClients'
import { createVerifyEmailHandler } from '../../api/_lib/verifyEmailHandler'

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

function makeStatus(
  status: SesIdentityStatusResult['status'],
  verifiedForSending = status === 'verified',
): SesIdentityStatusResult {
  return {
    status,
    verifiedForSending,
    rawVerificationStatus: status.toUpperCase(),
  }
}

describe('/api/verify-email — verificación automática AWS SES y seguridad', () => {
  it('rechaza métodos distintos de GET/POST con 405 y cabecera Allow', async () => {
    const handler = createVerifyEmailHandler({
      verifyIdToken: vi.fn(),
      getSesIdentityStatus: vi.fn(),
      createSesIdentity: vi.fn(),
      resendSesVerification: vi.fn(),
    })

    const res = createMockResponse()
    await handler({ method: 'DELETE', headers: {} }, res.res)
    expect(res.getStatus()).toBe(405)
    expect(res.getHeaders().Allow).toBe('GET, POST')
  })

  it('rechaza usuarios no autenticados o tokens inválidos con 401 sin invocar SES', async () => {
    const getSesIdentityStatus = vi.fn()
    const createSesIdentity = vi.fn()
    const handler = createVerifyEmailHandler({
      verifyIdToken: vi.fn().mockRejectedValue(new Error('auth/id-token-expired')),
      getSesIdentityStatus,
      createSesIdentity,
      resendSesVerification: vi.fn(),
    })

    const missingRes = createMockResponse()
    await handler({ method: 'GET', headers: {} }, missingRes.res)
    expect(missingRes.getStatus()).toBe(401)

    const invalidRes = createMockResponse()
    await handler(
      { method: 'POST', headers: { authorization: 'Bearer invalid-tok' }, body: {} },
      invalidRes.res,
    )
    expect(invalidRes.getStatus()).toBe(401)
    expect(getSesIdentityStatus).not.toHaveBeenCalled()
    expect(createSesIdentity).not.toHaveBeenCalled()
  })

  it('rechaza intento de enviar destinatario ajeno o payload arbitrario con 400', async () => {
    const verifyIdToken = vi.fn()
    const handler = createVerifyEmailHandler({
      verifyIdToken,
      getSesIdentityStatus: vi.fn(),
      createSesIdentity: vi.fn(),
      resendSesVerification: vi.fn(),
    })

    const invalidBodies = [
      { email: 'ajeno@externo.com' },
      { to: 'ajeno@externo.com' },
      { uid: 'otro-uid' },
      { resend: 'true' },
      { resend: true, email: 'ajeno@externo.com' },
      ['lista'],
      '{json-invalido',
    ]

    for (const body of invalidBodies) {
      const res = createMockResponse()
      await handler(
        { method: 'POST', headers: { authorization: 'Bearer tok' }, body },
        res.res,
      )
      expect(res.getStatus()).toBe(400)
    }

    expect(verifyIdToken).not.toHaveBeenCalled()
  })

  it('exige correo verificado en Firebase en GET (sin llamar SES) y en POST (403)', async () => {
    const getSesIdentityStatus = vi.fn()
    const createSesIdentity = vi.fn()
    const handler = createVerifyEmailHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'u-unverified',
        email: 'emailpass@ejemplo.com',
        emailVerified: false,
      }),
      getSesIdentityStatus,
      createSesIdentity,
      resendSesVerification: vi.fn(),
      checkRateLimiter: createInMemoryRateLimiter(10, 60_000, 0),
    })

    const getRes = createMockResponse()
    await handler(
      { method: 'GET', headers: { authorization: 'Bearer tok' } },
      getRes.res,
    )
    expect(getRes.getStatus()).toBe(200)
    expect(getRes.getBody()).toEqual({
      status: 'firebase_unverified',
      firebaseEmailVerified: false,
      verifiedForSending: false,
      canSendSummary: false,
    })

    const postRes = createMockResponse()
    await handler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      postRes.res,
    )
    expect(postRes.getStatus()).toBe(403)
    expect(postRes.getBody()?.code).toBe('firebase_email_unverified')
    expect(getSesIdentityStatus).not.toHaveBeenCalled()
    expect(createSesIdentity).not.toHaveBeenCalled()
  })

  it('usa VerifiedForSendingStatus como comprobación efectiva y no clasifica TEMPORARY_FAILURE como expirado', () => {
    expect(
      mapGetEmailIdentityResponse({
        VerifiedForSendingStatus: true,
        VerificationStatus: 'SUCCESS',
      }),
    ).toEqual({
      status: 'verified',
      verifiedForSending: true,
      rawVerificationStatus: 'SUCCESS',
    })

    // Aunque VerificationStatus sea SUCCESS, si VerifiedForSendingStatus es false no habilita envío
    expect(
      mapGetEmailIdentityResponse({
        VerifiedForSendingStatus: false,
        VerificationStatus: 'SUCCESS',
      }).verifiedForSending,
    ).toBe(false)

    expect(
      mapGetEmailIdentityResponse({
        VerifiedForSendingStatus: false,
        VerificationStatus: 'TEMPORARY_FAILURE',
      }),
    ).toEqual({
      status: 'temporary_failure',
      verifiedForSending: false,
      rawVerificationStatus: 'TEMPORARY_FAILURE',
    })

    expect(
      mapGetEmailIdentityResponse({
        VerifiedForSendingStatus: false,
        VerificationStatus: 'FAILED',
      }),
    ).toEqual({
      status: 'expired',
      verifiedForSending: false,
      rawVerificationStatus: 'FAILED',
    })
  })

  it('devuelve verified cuando la identidad ya está verificada sin llamar CreateEmailIdentity ni consumir cuota de envío', async () => {
    const createSesIdentity = vi.fn()
    const resendSesVerification = vi.fn()
    const sendRateLimiter = { consume: vi.fn() }

    const handler = createVerifyEmailHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'u-verified',
        email: 'verificado@ejemplo.com',
        emailVerified: true,
      }),
      getSesIdentityStatus: vi.fn().mockResolvedValue(makeStatus('verified', true)),
      createSesIdentity,
      resendSesVerification,
      checkRateLimiter: createInMemoryRateLimiter(10, 60_000, 0),
      sendRateLimiter,
    })

    const getRes = createMockResponse()
    await handler(
      { method: 'GET', headers: { authorization: 'Bearer tok' } },
      getRes.res,
    )
    expect(getRes.getStatus()).toBe(200)
    expect(getRes.getBody()).toMatchObject({
      status: 'verified',
      verifiedForSending: true,
      canSendSummary: true,
    })

    const postRes = createMockResponse()
    await handler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      postRes.res,
    )
    expect(postRes.getStatus()).toBe(200)
    expect(postRes.getBody()).toMatchObject({
      status: 'verified',
      alreadyVerified: true,
    })
    expect(createSesIdentity).not.toHaveBeenCalled()
    expect(resendSesVerification).not.toHaveBeenCalled()
    expect(sendRateLimiter.consume).not.toHaveBeenCalled()
  })

  it('ejecuta primera solicitud con CreateEmailIdentityCommand y evita duplicados cuando ya está pending', async () => {
    let currentState: SesIdentityStatusResult = makeStatus('not_verified', false)
    const createSesIdentity = vi.fn().mockImplementation(async () => {
      currentState = makeStatus('pending', false)
      return 'created' as const
    })
    const resendSesVerification = vi.fn()

    const handler = createVerifyEmailHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'u-new',
        email: 'nuevo@ejemplo.com',
        emailVerified: true,
      }),
      getSesIdentityStatus: vi.fn().mockImplementation(async () => currentState),
      createSesIdentity,
      resendSesVerification,
      checkRateLimiter: createInMemoryRateLimiter(10, 60_000, 0),
      sendRateLimiter: createInMemoryRateLimiter(3, 86_400_000, 120_000),
    })

    // Primera solicitud -> crea identidad en SES v2
    const firstRes = createMockResponse()
    await handler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      firstRes.res,
    )
    expect(firstRes.getStatus()).toBe(200)
    expect(firstRes.getBody()).toMatchObject({
      status: 'pending',
      verificationSent: true,
    })
    expect(createSesIdentity).toHaveBeenCalledWith('nuevo@ejemplo.com')

    // Segunda solicitud sin resend=true -> idempotente (alreadyPending), no vuelve a llamar SES
    const dupRes = createMockResponse()
    await handler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      dupRes.res,
    )
    expect(dupRes.getStatus()).toBe(200)
    expect(dupRes.getBody()).toMatchObject({
      status: 'pending',
      alreadyPending: true,
    })
    expect(createSesIdentity).toHaveBeenCalledTimes(1)
    expect(resendSesVerification).not.toHaveBeenCalled()
  })

  it('gestiona AlreadyExistsException concurrente re-consultando el estado real en SES', async () => {
    const getSesIdentityStatus = vi
      .fn()
      .mockResolvedValueOnce(makeStatus('not_verified', false))
      .mockResolvedValueOnce(makeStatus('verified', true))
    const createSesIdentity = vi.fn().mockResolvedValue('already_exists')

    const handler = createVerifyEmailHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'u-race',
        email: 'carrera@ejemplo.com',
        emailVerified: true,
      }),
      getSesIdentityStatus,
      createSesIdentity,
      resendSesVerification: vi.fn(),
      checkRateLimiter: createInMemoryRateLimiter(10, 60_000, 0),
      sendRateLimiter: createInMemoryRateLimiter(3, 86_400_000, 0),
    })

    const res = createMockResponse()
    await handler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      res.res,
    )
    expect(res.getStatus()).toBe(200)
    expect(res.getBody()).toMatchObject({
      status: 'verified',
      verifiedForSending: true,
      alreadyVerified: true,
    })
    expect(getSesIdentityStatus).toHaveBeenCalledTimes(2)
  })

  it('reenvía verificación de forma no destructiva (VerifyEmailIdentity) para pending con resend=true y expired', async () => {
    let fakeNow = 10_000
    const resendSesVerification = vi.fn().mockResolvedValue(undefined)
    const getSesIdentityStatus = vi
      .fn()
      .mockResolvedValueOnce(makeStatus('pending', false))
      .mockResolvedValueOnce(makeStatus('expired', false))

    const handler = createVerifyEmailHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'u-resend',
        email: 'reenvio@ejemplo.com',
        emailVerified: true,
      }),
      getSesIdentityStatus,
      createSesIdentity: vi.fn(),
      resendSesVerification,
      checkRateLimiter: createInMemoryRateLimiter(10, 60_000, 0),
      sendRateLimiter: createInMemoryRateLimiter(3, 86_400_000, 120_000),
      now: () => fakeNow,
    })

    const pendingResend = createMockResponse()
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer tok' },
        body: { resend: true },
      },
      pendingResend.res,
    )
    expect(pendingResend.getStatus()).toBe(200)
    expect(pendingResend.getBody()).toMatchObject({
      status: 'pending',
      verificationSent: true,
      resent: true,
    })

    // Avanza reloj más allá del cooldown de 120s para reenvío tras enlace expirado
    fakeNow += 130_000
    const expiredResend = createMockResponse()
    await handler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      expiredResend.res,
    )
    expect(expiredResend.getStatus()).toBe(200)
    expect(expiredResend.getBody()).toMatchObject({
      status: 'pending',
      verificationSent: true,
      resent: true,
    })
    expect(resendSesVerification).toHaveBeenCalledTimes(2)
    expect(resendSesVerification).toHaveBeenCalledWith('reenvio@ejemplo.com')
  })

  it('responde 503 sanitizado si TEMPORARY_FAILURE o si falta permiso IAM ses:VerifyEmailIdentity en reenvío', async () => {
    const tempHandler = createVerifyEmailHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'u-temp',
        email: 'temp@ejemplo.com',
        emailVerified: true,
      }),
      getSesIdentityStatus: vi.fn().mockResolvedValue(makeStatus('temporary_failure', false)),
      createSesIdentity: vi.fn(),
      resendSesVerification: vi.fn(),
      checkRateLimiter: createInMemoryRateLimiter(10, 60_000, 0),
    })

    const tempRes = createMockResponse()
    await tempHandler(
      { method: 'POST', headers: { authorization: 'Bearer tok' }, body: {} },
      tempRes.res,
    )
    expect(tempRes.getStatus()).toBe(503)
    expect(tempRes.getBody()?.code).toBe('ses_temporary_failure')

    const deniedHandler = createVerifyEmailHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'u-denied',
        email: 'denied@ejemplo.com',
        emailVerified: true,
      }),
      getSesIdentityStatus: vi.fn().mockResolvedValue(makeStatus('pending', false)),
      createSesIdentity: vi.fn(),
      resendSesVerification: vi
        .fn()
        .mockRejectedValue(new SesResendNotPermittedError('AccessDenied')),
      checkRateLimiter: createInMemoryRateLimiter(10, 60_000, 0),
      sendRateLimiter: createInMemoryRateLimiter(3, 86_400_000, 0),
    })

    const deniedRes = createMockResponse()
    await deniedHandler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer tok' },
        body: { resend: true },
      },
      deniedRes.res,
    )
    expect(deniedRes.getStatus()).toBe(503)
    expect(deniedRes.getBody()?.code).toBe('ses_resend_not_permitted')
  })

  it('aplica límites por usuario, globales y contra GET abusivos devolviendo 429 y Retry-After', async () => {
    let fakeNow = 1_000_000
    const checkLimiter = createInMemoryRateLimiter({
      namespace: 'check',
      userMaxRequests: 2,
      userWindowMs: 60_000,
      userCooldownMs: 3_000,
      globalMaxRequests: 3,
      globalWindowMs: 60_000,
      globalCooldownMs: 0,
    })

    let activeUid = 'u1'
    const handler = createVerifyEmailHandler({
      verifyIdToken: vi.fn().mockImplementation(async () => ({
        uid: activeUid,
        email: `${activeUid}@ejemplo.com`,
        emailVerified: true,
      })),
      getSesIdentityStatus: vi.fn().mockResolvedValue(makeStatus('not_verified', false)),
      createSesIdentity: vi.fn(),
      resendSesVerification: vi.fn(),
      checkRateLimiter: checkLimiter,
      now: () => fakeNow,
    })

    // GET 1 permitido
    const g1 = createMockResponse()
    await handler({ method: 'GET', headers: { authorization: 'Bearer t' } }, g1.res)
    expect(g1.getStatus()).toBe(200)

    // GET inmediato (1s después) -> 429 cooldown por usuario
    fakeNow += 1_000
    const g2 = createMockResponse()
    await handler({ method: 'GET', headers: { authorization: 'Bearer t' } }, g2.res)
    expect(g2.getStatus()).toBe(429)
    expect(g2.getBody()?.code).toBe('rate_limit_user')
    expect(g2.getHeaders()['Retry-After']).toBe('2')

    // Avanza 5s, u1 hace su 2da consulta y u2 hace la 3ra (agota cuota global=3)
    fakeNow += 5_000
    const g3 = createMockResponse()
    await handler({ method: 'GET', headers: { authorization: 'Bearer t' } }, g3.res)
    expect(g3.getStatus()).toBe(200)

    activeUid = 'u2'
    const g4 = createMockResponse()
    await handler({ method: 'GET', headers: { authorization: 'Bearer t' } }, g4.res)
    expect(g4.getStatus()).toBe(200)

    // u3 supera límite global -> 429 rate_limit_global
    activeUid = 'u3'
    const g5 = createMockResponse()
    await handler({ method: 'GET', headers: { authorization: 'Bearer t' } }, g5.res)
    expect(g5.getStatus()).toBe(429)
    expect(g5.getBody()?.code).toBe('rate_limit_global')
  })

  it('devuelve errores sanitizados 500/502 sin filtrar secretos cuando fallan Firebase Admin o AWS SES', async () => {
    const configHandler = createVerifyEmailHandler({
      verifyIdToken: vi
        .fn()
        .mockRejectedValue(new ServerConfigError('missing_env:FIREBASE_PRIVATE_KEY', 'secret')),
      getSesIdentityStatus: vi.fn(),
      createSesIdentity: vi.fn(),
      resendSesVerification: vi.fn(),
    })

    const cfgRes = createMockResponse()
    await configHandler(
      { method: 'GET', headers: { authorization: 'Bearer t' } },
      cfgRes.res,
    )
    expect(cfgRes.getStatus()).toBe(500)

    const sesErrorHandler = createVerifyEmailHandler({
      verifyIdToken: vi.fn().mockResolvedValue({
        uid: 'u1',
        email: 'u1@ejemplo.com',
        emailVerified: true,
      }),
      getSesIdentityStatus: vi.fn().mockResolvedValue(makeStatus('not_verified', false)),
      createSesIdentity: vi
        .fn()
        .mockRejectedValue(new Error('InvalidSignature AKIASECRETTOKEN999')),
      resendSesVerification: vi.fn(),
      checkRateLimiter: createInMemoryRateLimiter(10, 60_000, 0),
      sendRateLimiter: createInMemoryRateLimiter(5, 60_000, 0),
    })

    const sesRes = createMockResponse()
    await sesErrorHandler(
      { method: 'POST', headers: { authorization: 'Bearer t' }, body: {} },
      sesRes.res,
    )
    expect(sesRes.getStatus()).toBe(502)
    expect(String(sesRes.getBody()?.error ?? '')).not.toContain('AKIASECRETTOKEN999')
  })

  it('createFirestoreRateLimiter ejecuta transacción atómica sin descontar cuota de usuario si falla el límite global', async () => {
    const store = new Map<string, Record<string, unknown>>()

    const fakeDb = {
      collection: (collectionName: string) => ({
        doc: (docId: string) => ({
          path: `${collectionName}/${docId}`,
        }),
      }),
      runTransaction: async <T>(
        fn: (tx: {
          get: (ref: { path: string }) => Promise<{ data: () => Record<string, unknown> | undefined }>
          set: (ref: { path: string }, data: Record<string, unknown>) => void
        }) => Promise<T>,
      ): Promise<T> => {
        const pendingWrites: Array<{ path: string; data: Record<string, unknown> }> = []
        const result = await fn({
          get: async (ref) => ({ data: () => store.get(ref.path) }),
          set: (ref, data) => {
            pendingWrites.push({ path: ref.path, data })
          },
        })
        for (const write of pendingWrites) {
          store.set(write.path, write.data)
        }
        return result
      },
    } as unknown as Firestore

    const limiter = createFirestoreRateLimiter(
      {
        namespace: 'ses_verify_send',
        userMaxRequests: 3,
        userWindowMs: 86_400_000,
        userCooldownMs: 0,
        globalMaxRequests: 1,
        globalWindowMs: 86_400_000,
        globalCooldownMs: 0,
      },
      () => fakeDb,
    )

    expect(await limiter.consume('uid-a', 1000)).toEqual({ allowed: true })

    // uid-b choca con límite global=1 -> no escribe registro para uid-b
    const denied = await limiter.consume('uid-b', 2000)
    expect(denied.allowed).toBe(false)
    expect(denied.scope).toBe('global')
    expect(store.has('rateLimits/ses_verify_send_user_uid-b')).toBe(false)
  })
})
