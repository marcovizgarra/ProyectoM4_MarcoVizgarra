// @vitest-environment node
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import type { ApiResponseLike } from '../../api/_lib/sendSummaryHandler'
import sendSummaryRoute from '../../api/send-summary'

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

describe('Entrypoint real /api/send-summary — carga de Firebase Admin sin mocks', () => {
  it('resuelve jwks-rsa -> jose por CommonJS (dist/node/cjs/index.js) sin ERR_REQUIRE_ESM', () => {
    const requireFromRoot = createRequire(import.meta.url)
    const jwksEntry = requireFromRoot.resolve('jwks-rsa')
    const requireFromJwks = createRequire(jwksEntry)

    const resolvedJosePath = requireFromJwks.resolve('jose')
    expect(resolvedJosePath.replaceAll('\\', '/')).toContain('/dist/node/cjs/index.js')

    const jwksUtils = requireFromJwks('./utils') as { retrieveSigningKeys?: unknown }
    expect(typeof jwksUtils.retrieveSigningKeys).toBe('function')

    const firebaseAuth = requireFromRoot('firebase-admin/auth') as { getAuth?: unknown }
    expect(typeof firebaseAuth.getAuth).toBe('function')
  })

  it('carga api/send-summary.ts real y valida método HTTP y ausencia de Bearer token', async () => {
    const getRes = createResponseRecorder()
    await sendSummaryRoute({ method: 'GET', headers: {} }, getRes.res)
    expect(getRes.getStatus()).toBe(405)
    expect(getRes.getHeaders().Allow).toBe('POST')

    const unauthRes = createResponseRecorder()
    await sendSummaryRoute({ method: 'POST', headers: {}, body: {} }, unauthRes.res)
    expect(unauthRes.getStatus()).toBe(401)
    expect(String(unauthRes.getBody()?.error ?? '')).toMatch(/bearer/i)
  })
})
