import {
  extractBearerToken,
  parsePlainJsonObject,
  type ApiRequestLike,
  type ApiResponseLike,
} from './httpUtils.js'
import {
  createInMemoryRateLimiter,
  VERIFY_CHECK_RATE_POLICY,
  VERIFY_SEND_RATE_POLICY,
  type RateLimiter,
  type RateLimitResult,
} from './rateLimiter.js'
import {
  ServerConfigError,
  SesResendNotPermittedError,
  type SesIdentityStatusResult,
  type VerifiedIdentity,
} from './serverClients.js'

export interface VerifyEmailDependencies {
  readonly verifyIdToken: (idToken: string) => Promise<VerifiedIdentity>
  readonly getSesIdentityStatus: (email: string) => Promise<SesIdentityStatusResult>
  readonly createSesIdentity: (email: string) => Promise<'created' | 'already_exists'>
  readonly resendSesVerification: (email: string) => Promise<void>
  readonly checkRateLimiter?: RateLimiter
  readonly sendRateLimiter?: RateLimiter
  readonly now?: () => number
}

function parseVerifyPostPayload(
  body: unknown,
): { readonly ok: true; readonly resend: boolean } | { readonly ok: false } {
  const parsed = parsePlainJsonObject(body)
  if (!parsed.ok) {
    return { ok: false }
  }

  const keys = Object.keys(parsed.value)
  if (keys.length === 0) {
    return { ok: true, resend: false }
  }

  if (keys.length === 1 && keys[0] === 'resend' && typeof parsed.value.resend === 'boolean') {
    return { ok: true, resend: parsed.value.resend }
  }

  return { ok: false }
}

function sendRateLimitResponse(
  res: ApiResponseLike,
  result: RateLimitResult,
  kind: 'check' | 'send',
): void {
  if (result.retryAfterSeconds !== undefined) {
    res.setHeader('Retry-After', String(result.retryAfterSeconds))
  }

  const isGlobal = result.scope === 'global'
  const message =
    kind === 'check'
      ? isGlobal
        ? 'El servicio de comprobación de correo alcanzó su límite temporal. Intentá nuevamente en unos segundos.'
        : 'Realizaste demasiadas comprobaciones seguidas. Esperá unos segundos antes de volver a consultar.'
      : isGlobal
        ? 'El servicio alcanzó el límite temporal de solicitudes de verificación de correo. Intentá nuevamente más tarde.'
        : 'Ya solicitaste una verificación recientemente. Esperá unos minutos antes de solicitar un nuevo enlace.'

  res.status(429).json({
    error: message,
    code: isGlobal ? 'rate_limit_global' : 'rate_limit_user',
    ...(result.retryAfterSeconds !== undefined
      ? { retryAfterSeconds: result.retryAfterSeconds }
      : {}),
  })
}

export function createVerifyEmailHandler(deps: VerifyEmailDependencies) {
  const checkRateLimiter =
    deps.checkRateLimiter ?? createInMemoryRateLimiter(VERIFY_CHECK_RATE_POLICY)
  const sendRateLimiter =
    deps.sendRateLimiter ?? createInMemoryRateLimiter(VERIFY_SEND_RATE_POLICY)
  const now = deps.now ?? (() => Date.now())

  return async function handleVerifyEmail(
    req: ApiRequestLike,
    res: ApiResponseLike,
  ): Promise<void> {
    const method = req.method
    if (method !== 'GET' && method !== 'POST') {
      res.setHeader('Allow', 'GET, POST')
      res.status(405).json({ error: 'Método no permitido. Usá GET o POST.' })
      return
    }

    const idToken = extractBearerToken(req.headers.authorization)
    if (!idToken) {
      res.status(401).json({
        error: 'Se requiere autenticación con un token Bearer válido.',
      })
      return
    }

    let resendRequested = false
    if (method === 'POST') {
      const payload = parseVerifyPostPayload(req.body)
      if (!payload.ok) {
        res.status(400).json({
          error:
            'Payload inválido. No se permiten destinatarios ni identificadores enviados desde el cliente.',
        })
        return
      }
      resendRequested = payload.resend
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

    let checkLimit: RateLimitResult
    try {
      checkLimit = await checkRateLimiter.consume(identity.uid, now())
    } catch {
      res.status(500).json({
        error: 'No pudimos validar los límites de solicitud en este momento.',
      })
      return
    }

    if (!checkLimit.allowed) {
      sendRateLimitResponse(res, checkLimit, 'check')
      return
    }

    if (method === 'GET') {
      if (!identity.emailVerified) {
        res.status(200).json({
          status: 'firebase_unverified',
          firebaseEmailVerified: false,
          verifiedForSending: false,
          canSendSummary: false,
        })
        return
      }

      try {
        const sesStatus = await deps.getSesIdentityStatus(identity.email)
        res.status(200).json({
          status: sesStatus.status,
          firebaseEmailVerified: true,
          verifiedForSending: sesStatus.verifiedForSending,
          canSendSummary: sesStatus.verifiedForSending,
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
            'No pudimos consultar el estado de verificación de tu correo en este momento. Intentá nuevamente.',
        })
      }
      return
    }

    // POST /api/verify-email: exige correo verificado en Firebase antes de invocar SES
    if (!identity.emailVerified) {
      res.status(403).json({
        error:
          'Primero debés verificar tu dirección de correo en tu cuenta antes de solicitar la verificación en AWS SES.',
        code: 'firebase_email_unverified',
        status: 'firebase_unverified',
        firebaseEmailVerified: false,
        verifiedForSending: false,
        canSendSummary: false,
      })
      return
    }

    let currentStatus: SesIdentityStatusResult
    try {
      currentStatus = await deps.getSesIdentityStatus(identity.email)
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
          'No pudimos consultar el estado actual de tu correo en AWS SES. Intentá nuevamente.',
      })
      return
    }

    if (currentStatus.verifiedForSending) {
      res.status(200).json({
        status: 'verified',
        firebaseEmailVerified: true,
        verifiedForSending: true,
        canSendSummary: true,
        alreadyVerified: true,
      })
      return
    }

    if (currentStatus.status === 'temporary_failure') {
      res.status(503).json({
        error:
          'AWS SES informó un fallo temporal al verificar esta dirección. Esperá unos minutos y volvé a comprobar el estado.',
        code: 'ses_temporary_failure',
        status: 'temporary_failure',
        firebaseEmailVerified: true,
        verifiedForSending: false,
        canSendSummary: false,
      })
      return
    }

    if (currentStatus.status === 'pending' && !resendRequested) {
      res.status(200).json({
        status: 'pending',
        firebaseEmailVerified: true,
        verifiedForSending: false,
        canSendSummary: false,
        alreadyPending: true,
      })
      return
    }

    // A partir de aquí se enviará un correo de verificación vía AWS SES -> aplicar cuota persistente.
    let sendLimit: RateLimitResult
    try {
      sendLimit = await sendRateLimiter.consume(identity.uid, now())
    } catch {
      res.status(500).json({
        error: 'No pudimos validar los límites de envío en este momento.',
      })
      return
    }

    if (!sendLimit.allowed) {
      sendRateLimitResponse(res, sendLimit, 'send')
      return
    }

    if (currentStatus.status === 'not_verified') {
      try {
        const outcome = await deps.createSesIdentity(identity.email)
        if (outcome === 'already_exists') {
          // Condición de carrera: otra solicitud creó la identidad entre GET y CREATE.
          const refreshed = await deps.getSesIdentityStatus(identity.email)
          res.status(200).json({
            status: refreshed.status,
            firebaseEmailVerified: true,
            verifiedForSending: refreshed.verifiedForSending,
            canSendSummary: refreshed.verifiedForSending,
            ...(refreshed.verifiedForSending
              ? { alreadyVerified: true }
              : { alreadyPending: refreshed.status === 'pending' }),
          })
          return
        }

        res.status(200).json({
          status: 'pending',
          firebaseEmailVerified: true,
          verifiedForSending: false,
          canSendSummary: false,
          verificationSent: true,
        })
        return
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
            'No pudimos iniciar la verificación de tu correo en AWS SES. Intentá nuevamente más tarde.',
        })
        return
      }
    }

    // Identidad existente en estado `pending` (con resend=true) o `expired` (FAILED):
    // Reenvío no destructivo mediante VerifyEmailIdentityCommand (no borra identidades).
    try {
      await deps.resendSesVerification(identity.email)
      res.status(200).json({
        status: 'pending',
        firebaseEmailVerified: true,
        verifiedForSending: false,
        canSendSummary: false,
        verificationSent: true,
        resent: true,
      })
    } catch (error) {
      if (error instanceof SesResendNotPermittedError) {
        res.status(503).json({
          error:
            'El reenvío automático de enlaces de verificación no está habilitado en IAM. Revisá el correo anterior de AWS o contactá al administrador.',
          code: 'ses_resend_not_permitted',
          status: currentStatus.status,
          firebaseEmailVerified: true,
          verifiedForSending: false,
          canSendSummary: false,
        })
        return
      }
      if (error instanceof ServerConfigError) {
        res.status(500).json({
          error:
            'Error de configuración del servicio de correo. Revisá las variables de entorno de AWS SES.',
        })
        return
      }
      res.status(502).json({
        error:
          'No pudimos reenviar el correo de verificación en este momento. Intentá nuevamente más tarde.',
      })
    }
  }
}
