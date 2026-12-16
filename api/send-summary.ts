import {
  createInMemoryRateLimiter,
  createSendSummaryHandler,
  type ApiRequestLike,
  type ApiResponseLike,
} from './_lib/sendSummaryHandler.js'
import {
  fetchTasksForUser,
  sendSummaryWithSes,
  verifyFirebaseIdToken,
} from './_lib/serverClients.js'

const defaultRateLimiter = createInMemoryRateLimiter()

const handler = createSendSummaryHandler({
  verifyIdToken: verifyFirebaseIdToken,
  listUserTasks: fetchTasksForUser,
  sendEmail: sendSummaryWithSes,
  rateLimiter: defaultRateLimiter,
  requireVerifiedEmail: process.env.SES_REQUIRE_VERIFIED_EMAIL === 'true',
})

export default async function sendSummaryRoute(
  req: ApiRequestLike,
  res: ApiResponseLike,
): Promise<void> {
  await handler(req, res)
}
