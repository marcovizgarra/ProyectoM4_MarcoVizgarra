export interface ApiRequestLike {
  readonly method?: string
  readonly headers: Readonly<Record<string, string | string[] | undefined>>
  readonly body?: unknown
}

export interface ApiResponseLike {
  setHeader(name: string, value: string): unknown
  status(statusCode: number): {
    json(body: Record<string, unknown>): unknown
  }
}

export function extractBearerToken(
  authorizationHeader: string | string[] | undefined,
): string | null {
  const rawHeader = Array.isArray(authorizationHeader)
    ? authorizationHeader[0]
    : authorizationHeader

  if (typeof rawHeader !== 'string') {
    return null
  }

  const match = /^Bearer\s+(\S+)$/i.exec(rawHeader.trim())
  return match ? match[1] : null
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parsePlainJsonObject(
  body: unknown,
): { readonly ok: true; readonly value: Record<string, unknown> } | { readonly ok: false } {
  if (body === undefined || body === null) {
    return { ok: true, value: {} }
  }

  if (typeof body === 'string') {
    const trimmed = body.trim()
    if (trimmed === '') {
      return { ok: true, value: {} }
    }
    try {
      const parsed: unknown = JSON.parse(trimmed)
      if (!isPlainObject(parsed)) {
        return { ok: false }
      }
      return { ok: true, value: parsed }
    } catch {
      return { ok: false }
    }
  }

  if (!isPlainObject(body)) {
    return { ok: false }
  }

  return { ok: true, value: body }
}
