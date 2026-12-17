import type { Firestore } from 'firebase-admin/firestore'

export interface RateLimitPolicy {
  readonly namespace: string
  readonly userMaxRequests: number
  readonly userWindowMs: number
  readonly userCooldownMs: number
  readonly globalMaxRequests?: number
  readonly globalWindowMs?: number
  readonly globalCooldownMs?: number
}

export interface RateLimitResult {
  readonly allowed: boolean
  readonly retryAfterSeconds?: number
  readonly scope?: 'user' | 'global'
}

export interface RateLimiter {
  consume(uid: string, nowMs: number): Promise<RateLimitResult> | RateLimitResult
}

interface BucketEvaluation {
  readonly allowed: boolean
  readonly nextTimestamps: number[]
  readonly retryAfterSeconds?: number
}

const RATE_LIMITS_COLLECTION = 'rateLimits'

// Cuotas pensadas para AWS SES Sandbox (200 correos/24h, 1 correo/seg):
// 60 verificaciones + 120 resúmenes = 180 correos/24h máximo global.
export const VERIFY_CHECK_RATE_POLICY: RateLimitPolicy = {
  namespace: 'ses_verify_check',
  userMaxRequests: 30,
  userWindowMs: 10 * 60_000,
  userCooldownMs: 3_000,
  globalMaxRequests: 300,
  globalWindowMs: 10 * 60_000,
  globalCooldownMs: 0,
}

export const VERIFY_SEND_RATE_POLICY: RateLimitPolicy = {
  namespace: 'ses_verify_send',
  userMaxRequests: 3,
  userWindowMs: 24 * 60 * 60_000,
  userCooldownMs: 120_000,
  globalMaxRequests: 60,
  globalWindowMs: 24 * 60 * 60_000,
  globalCooldownMs: 2_000,
}

export const SEND_SUMMARY_RATE_POLICY: RateLimitPolicy = {
  namespace: 'ses_summary_send',
  userMaxRequests: 5,
  userWindowMs: 10 * 60_000,
  userCooldownMs: 15_000,
  globalMaxRequests: 120,
  globalWindowMs: 24 * 60 * 60_000,
  globalCooldownMs: 2_000,
}

function sanitizeDocSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_')
}

function normalizeStoredTimestamps(raw: unknown): number[] {
  if (!Array.isArray(raw)) {
    return []
  }
  return raw
    .filter((entry): entry is number => typeof entry === 'number' && Number.isFinite(entry))
    .sort((a, b) => a - b)
}

export function evaluateBucket(
  existingTimestamps: readonly number[],
  nowMs: number,
  maxRequests: number,
  windowMs: number,
  cooldownMs: number,
): BucketEvaluation {
  const recent = existingTimestamps.filter((timestamp) => nowMs - timestamp < windowMs)
  const lastTimestamp = recent[recent.length - 1]

  if (
    cooldownMs > 0 &&
    lastTimestamp !== undefined &&
    nowMs - lastTimestamp < cooldownMs
  ) {
    const remainingMs = cooldownMs - (nowMs - lastTimestamp)
    return {
      allowed: false,
      nextTimestamps: recent,
      retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
    }
  }

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? nowMs
    const remainingMs = windowMs - (nowMs - oldest)
    return {
      allowed: false,
      nextTimestamps: recent,
      retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
    }
  }

  return {
    allowed: true,
    nextTimestamps: [...recent, nowMs],
  }
}

export function createInMemoryRateLimiter(
  policyOrMaxRequests: RateLimitPolicy | number = 5,
  windowMs = 10 * 60_000,
  cooldownMs = 15_000,
): RateLimiter {
  const policy: RateLimitPolicy =
    typeof policyOrMaxRequests === 'number'
      ? {
          namespace: 'memory',
          userMaxRequests: policyOrMaxRequests,
          userWindowMs: windowMs,
          userCooldownMs: cooldownMs,
        }
      : policyOrMaxRequests

  const timestampsByUser = new Map<string, number[]>()
  let globalTimestamps: number[] = []

  return {
    consume(uid: string, nowMs: number): RateLimitResult {
      const hasGlobalLimit =
        policy.globalMaxRequests !== undefined && policy.globalWindowMs !== undefined

      const globalEval = hasGlobalLimit
        ? evaluateBucket(
            globalTimestamps,
            nowMs,
            policy.globalMaxRequests!,
            policy.globalWindowMs!,
            policy.globalCooldownMs ?? 0,
          )
        : null

      const existingUser = timestampsByUser.get(uid) ?? []
      const userEval = evaluateBucket(
        existingUser,
        nowMs,
        policy.userMaxRequests,
        policy.userWindowMs,
        policy.userCooldownMs,
      )

      if (globalEval && !globalEval.allowed) {
        globalTimestamps = globalEval.nextTimestamps
        return {
          allowed: false,
          retryAfterSeconds: globalEval.retryAfterSeconds,
          scope: 'global',
        }
      }

      if (!userEval.allowed) {
        timestampsByUser.set(uid, userEval.nextTimestamps)
        return {
          allowed: false,
          retryAfterSeconds: userEval.retryAfterSeconds,
          scope: 'user',
        }
      }

      if (globalEval) {
        globalTimestamps = globalEval.nextTimestamps
      }
      timestampsByUser.set(uid, userEval.nextTimestamps)

      return { allowed: true }
    },
  }
}

export function createFirestoreRateLimiter(
  policy: RateLimitPolicy,
  getDb: () => Firestore,
): RateLimiter {
  const safeNamespace = sanitizeDocSegment(policy.namespace)
  const hasGlobalLimit =
    policy.globalMaxRequests !== undefined && policy.globalWindowMs !== undefined

  return {
    async consume(uid: string, nowMs: number): Promise<RateLimitResult> {
      const db = getDb()
      const collection = db.collection(RATE_LIMITS_COLLECTION)
      const userDocRef = collection.doc(`${safeNamespace}_user_${sanitizeDocSegment(uid)}`)
      const globalDocRef = hasGlobalLimit
        ? collection.doc(`${safeNamespace}_global`)
        : null

      // Una sola transacción lee y actualiza ambos buckets de forma atómica entre instancias serverless.
      return db.runTransaction(async (tx) => {
        const userSnap = await tx.get(userDocRef)
        const globalSnap = globalDocRef ? await tx.get(globalDocRef) : null

        const existingUser = normalizeStoredTimestamps(userSnap.data()?.timestamps)
        const existingGlobal = globalSnap
          ? normalizeStoredTimestamps(globalSnap.data()?.timestamps)
          : []

        const globalEval =
          hasGlobalLimit && globalDocRef
            ? evaluateBucket(
                existingGlobal,
                nowMs,
                policy.globalMaxRequests!,
                policy.globalWindowMs!,
                policy.globalCooldownMs ?? 0,
              )
            : null

        const userEval = evaluateBucket(
          existingUser,
          nowMs,
          policy.userMaxRequests,
          policy.userWindowMs,
          policy.userCooldownMs,
        )

        if (globalEval && !globalEval.allowed) {
          return {
            allowed: false,
            retryAfterSeconds: globalEval.retryAfterSeconds,
            scope: 'global',
          }
        }

        if (!userEval.allowed) {
          return {
            allowed: false,
            retryAfterSeconds: userEval.retryAfterSeconds,
            scope: 'user',
          }
        }

        tx.set(userDocRef, {
          namespace: policy.namespace,
          scope: 'user',
          timestamps: userEval.nextTimestamps,
          updatedAtMs: nowMs,
        })

        if (globalDocRef && globalEval) {
          tx.set(globalDocRef, {
            namespace: policy.namespace,
            scope: 'global',
            timestamps: globalEval.nextTimestamps,
            updatedAtMs: nowMs,
          })
        }

        return { allowed: true }
      })
    },
  }
}
