// @vitest-environment node
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import type { ApiResponseLike } from '../../api/_lib/httpUtils'
import verifyEmailRoute from '../../api/verify-email'

function createResponseRecorder() {
  let statusCode = 200
  let jsonBody: Record<string, unknown> | null = null
  const headers: Record<string, string> = {}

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

describe('Entrypoint real /api/verify-email — carga real de SES v2, SES v1 y Firebase Admin sin mocks', () => {
  it('carga @aws-sdk/client-sesv2, @aws-sdk/client-ses y firebase-admin sin ERR_REQUIRE_ESM', async () => {
    const sesV2 = await import('@aws-sdk/client-sesv2')
    const sesV1 = await import('@aws-sdk/client-ses')

    expect(typeof sesV2.SESv2Client).toBe('function')
    expect(typeof sesV2.CreateEmailIdentityCommand).toBe('function')
    expect(typeof sesV2.GetEmailIdentityCommand).toBe('function')
    expect(typeof sesV1.VerifyEmailIdentityCommand).toBe('function')

    const requireFromRoot = createRequire(import.meta.url)
    const firebaseAuth = requireFromRoot('firebase-admin/auth') as { getAuth?: unknown }
    const firebaseFirestore = requireFromRoot('firebase-admin/firestore') as {
      getFirestore?: unknown
    }
    expect(typeof firebaseAuth.getAuth).toBe('function')
    expect(typeof firebaseFirestore.getFirestore).toBe('function')
  })

  it('carga api/verify-email.ts real y valida método HTTP y ausencia de Bearer token', async () => {
    const putRes = createResponseRecorder()
    await verifyEmailRoute({ method: 'PUT', headers: {} }, putRes.res)
    expect(putRes.getStatus()).toBe(405)
    expect(putRes.getHeaders().Allow).toBe('GET, POST')

    const unauthGetRes = createResponseRecorder()
    await verifyEmailRoute({ method: 'GET', headers: {} }, unauthGetRes.res)
    expect(unauthGetRes.getStatus()).toBe(401)

    const unauthPostRes = createResponseRecorder()
    await verifyEmailRoute({ method: 'POST', headers: {}, body: {} }, unauthPostRes.res)
    expect(unauthPostRes.getStatus()).toBe(401)
  })
})
