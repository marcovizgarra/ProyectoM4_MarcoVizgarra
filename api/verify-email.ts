import type { ApiRequestLike, ApiResponseLike } from './_lib/httpUtils.js'
import {
  createFirestoreRateLimiter,
  VERIFY_CHECK_RATE_POLICY,
  VERIFY_SEND_RATE_POLICY,
} from './_lib/rateLimiter.js'
import {
  createSesEmailIdentity,
  getFirestoreClient,
  getSesEmailIdentityStatus,
  resendSesVerificationEmail,
  verifyFirebaseIdToken,
} from './_lib/serverClients.js'
import { createVerifyEmailHandler } from './_lib/verifyEmailHandler.js'

const persistentCheckRateLimiter = createFirestoreRateLimiter(
  VERIFY_CHECK_RATE_POLICY,
  getFirestoreClient,
)

const persistentSendRateLimiter = createFirestoreRateLimiter(
  VERIFY_SEND_RATE_POLICY,
  getFirestoreClient,
)

const handler = createVerifyEmailHandler({
  verifyIdToken: verifyFirebaseIdToken,
  getSesIdentityStatus: getSesEmailIdentityStatus,
  createSesIdentity: createSesEmailIdentity,
  resendSesVerification: resendSesVerificationEmail,
  checkRateLimiter: persistentCheckRateLimiter,
  sendRateLimiter: persistentSendRateLimiter,
})

export default async function verifyEmailRoute(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  await handler(req, res)
}
