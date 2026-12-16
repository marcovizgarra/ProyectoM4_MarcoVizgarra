import {
  ServerConfigError,
  type SendEmailPayload,
  type VerifiedIdentity,
} from './serverClients.js'
import { buildSummaryEmail, type SummaryTaskItem } from './summaryTemplate.js'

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

export interface RateLimiter {
  consume(uid: string, nowMs: number): boolean
}

export interface SendSummaryDependencies {
  readonly verifyIdToken: (idToken: string) => Promise<VerifiedIdentity>
  readonly listUserTasks: (uid: string) => Promise<SummaryTaskItem[]>
  readonly sendEmail: (payload: SendEmailPayload) => Promise<void>
  readonly rateLimiter?: RateLimiter
  readonly requireVerifiedEmail?: boolean
  readonly now?: () => number
}

export function createInMemoryRateLimiter(
  maxRequests = 5,
  windowMs = 10 * 60_000,
  cooldownMs = 15_000,
): RateLimiter {
  const timestampsByUser = new Map<string, number[]>()

  return {
    consume(uid: string, nowMs: number): boolean {
      const existing = timestampsByUser.get(uid) ?? []
      const recent = existing.filter((timestamp) => nowMs - timestamp < windowMs)

      const lastTimestamp = recent[recent.length - 1]
      if (lastTimestamp !== undefined && nowMs - lastTimestamp < cooldownMs) {
        timestampsByUser.set(uid, recent)
        return false
      }

      if (recent.length >= maxRequests) {
        timestampsByUser.set(uid, recent)
        return false
      }

      recent.push(nowMs)
      timestampsByUser.set(uid, recent)
      return true
    },
  }
}

function extractBearerToken(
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

function isPlainEmptyObject(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  return Object.keys(value as Record<string, unknown>).length === 0
}

function validateAllowedPayload(body: unknown): boolean {
  if (body === undefined || body === null) {
    return true
  }

  if (typeof body === 'string') {
    const trimmed = body.trim()
    if (trimmed === '') {
      return true
    }
    try {
      const parsed: unknown = JSON.parse(trimmed)
      return isPlainEmptyObject(parsed)
    } catch {
      return false
    }
  }

  return isPlainEmptyObject(body)
}

export function createSendSummaryHandler(deps: SendSummaryDependencies) {
  const rateLimiter = deps.rateLimiter ?? createInMemoryRateLimiter()
  const now = deps.now ?? (() => Date.now())
  const requireVerifiedEmail = deps.requireVerifiedEmail ?? false

  return async function handleSendSummary(
    req: ApiRequestLike,
    res: ApiResponseLike,
  ): Promise<void> {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      res.status(405).json({ error: 'Método no permitido. Usá POST.' })
      return
    }

    const idToken = extractBearerToken(req.headers.authorization)
    if (!idToken) {
      res.status(401).json({
        error: 'Se requiere autenticación con un token Bearer válido.',
      })
      return
    }

    if (!validateAllowedPayload(req.body)) {
      res.status(400).json({
        error:
          'Payload inválido. No se permiten destinatarios, identificadores ni tareas enviadas desde el cliente.',
      })
      return
    }

    let identity: VerifiedIdentity
    try {
      identity = await deps.verifyIdToken(idToken)
    } catch (error) {
      if (error instanceof ServerConfigError) {
        res.status(500).json({
          error:
            'Error de configuración del servidor de autenticación. Revisá las variables de entorno de Firebase Admin.',
        })
        return
      }
      res.status(401).json({
        error: 'Token de autenticación inválido o expirado.',
      })
      return
    }

    if (!identity.email) {
      res.status(400).json({
        error: 'La cuenta autenticada no tiene un email asociado.',
      })
      return
    }

    if (requireVerifiedEmail && !identity.emailVerified) {
      res.status(403).json({
        error: 'Debés verificar tu dirección de email antes de enviar resúmenes.',
      })
      return
    }

    if (!rateLimiter.consume(identity.uid, now())) {
      res.status(429).json({
        error:
          'Realizaste demasiados envíos recientes. Esperá unos segundos antes de volver a intentarlo.',
      })
      return
    }

    let tasks: SummaryTaskItem[]
    try {
      tasks = await deps.listUserTasks(identity.uid)
    } catch {
      res.status(500).json({
        error: 'No pudimos obtener tus tareas en este momento.',
      })
      return
    }

    const emailContent = buildSummaryEmail(identity.email, tasks)

    try {
      await deps.sendEmail({
        to: identity.email,
        subject: emailContent.subject,
        text: emailContent.text,
        html: emailContent.html,
      })
    } catch (error) {
      if (error instanceof ServerConfigError) {
        res.status(500).json({
          error:
            'Error de configuración del servicio de correo. Revisá las variables de entorno de AWS SES.',
        })
        return
      }
      res.status(502).json({
        error:
          'No pudimos enviar el correo en este momento. Verificá la configuración del servicio de email e intentá nuevamente.',
      })
      return
    }

    res.status(200).json({
      ok: true,
      sentTasksCount: tasks.length,
    })
  }
}
