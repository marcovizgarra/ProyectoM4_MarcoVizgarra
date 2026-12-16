import {
  extractBearerToken,
  parsePlainJsonObject,
  type ApiRequestLike,
  type ApiResponseLike,
} from './httpUtils.js'
import {
  createInMemoryRateLimiter,
  SEND_SUMMARY_RATE_POLICY,
  type RateLimiter,
  type RateLimitResult,
} from './rateLimiter.js'
import {
  ServerConfigError,
  type SendEmailPayload,
  type SesIdentityStatusResult,
  type VerifiedIdentity,
} from './serverClients.js'
import { buildSummaryEmail, type SummaryTaskItem } from './summaryTemplate.js'

export { createInMemoryRateLimiter, type ApiRequestLike, type ApiResponseLike, type RateLimiter }

export interface SendSummaryDependencies {
  readonly verifyIdToken: (idToken: string) => Promise<VerifiedIdentity>
  readonly checkSesVerification: (email: string) => Promise<SesIdentityStatusResult>
  readonly listUserTasks: (uid: string) => Promise<SummaryTaskItem[]>
  readonly sendEmail: (payload: SendEmailPayload) => Promise<void>
  readonly rateLimiter?: RateLimiter
  readonly preCheckRateLimiter?: RateLimiter
  readonly requireVerifiedEmail?: boolean
  readonly now?: () => number
}

function validateAllowedPayload(body: unknown): boolean {
  const parsed = parsePlainJsonObject(body)
  if (!parsed.ok) {
    return false
  }
  return Object.keys(parsed.value).length === 0
}

function sendRateLimitResponse(res: ApiResponseLike, result: RateLimitResult): void {
  if (result.retryAfterSeconds !== undefined) {
    res.setHeader('Retry-After', String(result.retryAfterSeconds))
  }

  const isGlobal = result.scope === 'global'
  res.status(429).json({
    error: isGlobal
      ? 'El servicio alcanzó el límite temporal de envíos de correo. Intentá nuevamente en unos minutos.'
      : 'Realizaste demasiados envíos recientes. Esperá unos segundos antes de volver a intentarlo.',
    code: isGlobal ? 'rate_limit_global' : 'rate_limit_user',
    ...(result.retryAfterSeconds !== undefined
      ? { retryAfterSeconds: result.retryAfterSeconds }
      : {}),
  })
}

export function createSendSummaryHandler(deps: SendSummaryDependencies) {
  const rateLimiter = deps.rateLimiter ?? createInMemoryRateLimiter(SEND_SUMMARY_RATE_POLICY)
  const now = deps.now ?? (() => Date.now())
  const requireVerifiedEmail = deps.requireVerifiedEmail ?? true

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
        code: 'firebase_email_unverified',
      })
      return
    }

    if (deps.preCheckRateLimiter) {
      let preCheckLimit: RateLimitResult
      try {
        preCheckLimit = await deps.preCheckRateLimiter.consume(identity.uid, now())
      } catch {
        res.status(500).json({
          error: 'No pudimos validar los límites de solicitud en este momento.',
        })
        return
      }
      if (!preCheckLimit.allowed) {
        sendRateLimitResponse(res, preCheckLimit)
        return
      }
    }

    // Comprobación obligatoria en backend de la identidad en AWS SES (VerifiedForSendingStatus)
    let sesStatus: SesIdentityStatusResult
    try {
      sesStatus = await deps.checkSesVerification(identity.email)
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
          'No pudimos comprobar el estado de verificación de tu correo en AWS SES. Intentá nuevamente.',
      })
      return
    }

    if (!sesStatus.verifiedForSending) {
      if (sesStatus.status === 'temporary_failure') {
        res.status(503).json({
          error:
            'AWS SES informó un fallo temporal al comprobar tu correo. Intentá nuevamente en unos minutos.',
          code: 'ses_temporary_failure',
          verificationStatus: sesStatus.status,
        })
        return
      }

      const errorByStatus =
        sesStatus.status === 'pending'
          ? 'Tu correo todavía está pendiente de verificación en AWS SES. Confirmá el enlace que recibiste y volvé a intentarlo.'
          : 'Tu correo todavía no está habilitado para recibir resúmenes en AWS SES. Verificalo primero desde el panel inferior.'

      res.status(403).json({
        error: errorByStatus,
        code: sesStatus.status === 'pending' ? 'ses_email_pending' : 'ses_email_unverified',
        verificationStatus: sesStatus.status,
      })
      return
    }

    let rateLimitResult: RateLimitResult
    try {
      rateLimitResult = await rateLimiter.consume(identity.uid, now())
    } catch {
      res.status(500).json({
        error: 'No pudimos validar los límites de envío en este momento.',
      })
      return
    }

    if (!rateLimitResult.allowed) {
      sendRateLimitResponse(res, rateLimitResult)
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
