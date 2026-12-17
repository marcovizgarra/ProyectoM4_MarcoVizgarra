import {
  createFirestoreRateLimiter,
  SEND_SUMMARY_RATE_POLICY,
  VERIFY_CHECK_RATE_POLICY,
} from './_lib/rateLimiter.js'
import {
  createSendSummaryHandler,
  type ApiRequestLike,
  type ApiResponseLike,
} from './_lib/sendSummaryHandler.js'
import {
  fetchTasksForUser,
  getFirestoreClient,
  getSesEmailIdentityStatus,
  sendSummaryWithSes,
  verifyFirebaseIdToken,
} from './_lib/serverClients.js'

const persistentSummaryRateLimiter = createFirestoreRateLimiter(
  SEND_SUMMARY_RATE_POLICY,
  getFirestoreClient,
)

const persistentPreCheckRateLimiter = createFirestoreRateLimiter(
  VERIFY_CHECK_RATE_POLICY,
  getFirestoreClient,
)

const handler = createSendSummaryHandler({
  verifyIdToken: verifyFirebaseIdToken,
  checkSesVerification: getSesEmailIdentityStatus,
  listUserTasks: fetchTasksForUser,
  sendEmail: sendSummaryWithSes,
  rateLimiter: persistentSummaryRateLimiter,
  preCheckRateLimiter: persistentPreCheckRateLimiter,
  requireVerifiedEmail: true,
})

export default async function sendSummaryRoute(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  await handler(req, res)
}
