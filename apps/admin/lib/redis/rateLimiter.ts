import { getRedis } from './client'
import { RedisKey } from './keys'

export interface RateCheckResult {
  allowed: boolean
  remaining: number
  retryAfterMs?: number
}

interface RateOpts {
  max: number          // max requests per window
  windowSec: number    // window length in seconds
  /**
   * When true, fail closed (deny request) if Redis is unavailable or errors in
   * production — required for public billed proxies like Google Places.
   */
  failClosed?: boolean
}

// Per-instance in-memory sliding-window fallback when Redis is absent/errored
// and failClosed is false (best-effort throttle under single-instance bursts).
const localBuckets = new Map<string, number[]>()

function checkLocalRate(key: string, opts: RateOpts, now: number): RateCheckResult {
  const cutoff = now - opts.windowSec * 1000
  const recent = (localBuckets.get(key) ?? []).filter(ts => ts > cutoff)
  if (recent.length >= opts.max) {
    localBuckets.set(key, recent)
    const oldest = recent[0] ?? now
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.max(1000, oldest + opts.windowSec * 1000 - now),
    }
  }
  recent.push(now)
  localBuckets.set(key, recent)
  if (localBuckets.size > 5000) {
    // Bound memory under cardinality attacks.
    const firstKey = localBuckets.keys().next().value
    if (firstKey !== undefined) localBuckets.delete(firstKey)
  }
  return { allowed: true, remaining: Math.max(0, opts.max - recent.length) }
}

export function _resetLocalRateBucketsForTests(): void {
  localBuckets.clear()
}

/**
 * Sliding-window rate limiter using a Redis sorted set. Each call trims entries
 * older than `now - windowSec`, adds a unique member, checks the count, and
 * removes the member on rejection so retries never extend the lockout window.
 *
 * Bucket maps to a Redis key via RedisKey.{rateGemini,...}. New buckets need a
 * new RedisKey entry — never spell keys inline at call sites.
 */
export async function checkAndIncrementRate(
  bucket: 'gemini:global' | string,
  opts: RateOpts,
): Promise<RateCheckResult> {
  const key = bucket === 'gemini:global' ? RedisKey.rateGemini() : `rate:${bucket}:v1`
  const now = Date.now()
  const redis = getRedis()
  if (!redis) {
    if (opts.failClosed) {
      return { allowed: false, remaining: 0, retryAfterMs: 10_000 }
    }
    return checkLocalRate(key, opts, now)
  }

  const cutoff = now - opts.windowSec * 1000
  const member = `${now}:${Math.random()}`

  try {
    const pipeline = redis.pipeline()
    pipeline.zremrangebyscore(key, 0, cutoff)
    pipeline.zadd(key, { score: now, member })
    pipeline.zcard(key)
    pipeline.expire(key, opts.windowSec + 5)
    const results = await pipeline.exec()
    const count = (results[2] as number) ?? 0

    if (count > opts.max) {
      // Remove the rejected entry so retries do not extend the lockout window.
      if (typeof redis.zrem === 'function') {
        void Promise.resolve(redis.zrem(key, member)).catch(() => {})
      }
      // Find the oldest entry in the current window — that determines when we'd be allowed again
      const oldest = await redis.zrange(key, 0, 0, { withScores: true })
      const oldestScore = typeof oldest[1] === 'number' ? oldest[1] : now
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.max(0, oldestScore + opts.windowSec * 1000 - now),
      }
    }

    return { allowed: true, remaining: Math.max(0, opts.max - count) }
  } catch (err) {
    console.warn('[rateLimiter] redis error:', err)
    if (opts.failClosed) {
      return { allowed: false, remaining: 0, retryAfterMs: 10_000 }
    }
    return checkLocalRate(key, opts, now)
  }
}

/**
 * Block until the rate limiter allows another request. Sleeps in 100ms steps
 * with a hard cap at `maxWaitMs` so a runaway never blocks forever.
 */
export async function waitForRateAllow(
  bucket: string,
  opts: RateOpts,
  maxWaitMs = 30_000,
): Promise<void> {
  const deadline = Date.now() + maxWaitMs
  while (Date.now() < deadline) {
    const r = await checkAndIncrementRate(bucket, opts)
    if (r.allowed) return
    const wait = Math.min(r.retryAfterMs ?? 1000, deadline - Date.now())
    if (wait <= 0) return
    await new Promise(res => setTimeout(res, wait))
  }
  // Hit the cap — return anyway so caller proceeds. Worst case: Gemini 429s.
  console.warn('[rateLimiter] hit maxWaitMs cap, proceeding')
}
