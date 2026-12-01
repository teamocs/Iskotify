import { NextRequest, NextResponse } from 'next/server'
import { getRedis } from '@/lib/redis/client'
import { RedisKey } from '@/lib/redis/keys'
import { checkAndIncrementRate } from '@/lib/redis/rateLimiter'
import { searchSchools } from '@/lib/places/searchSchools'

export const runtime = 'nodejs'

const CACHE_TTL_SEC = 60 * 60 * 24 * 30   // 30 days
const COUNTER_TTL_SEC = 60 * 60 * 24 * 30 // 30 days
const MIN_QUERY_LEN = 2
const MAX_QUERY_LEN = 80

// Live Places calls are billed per request — throttle cache misses per client
// IP so a miss loop can't run up the Google bill. Cache hits are NOT throttled.
const RATE_MAX = 30
const RATE_WINDOW_SEC = 60

// Only values the app uses; anything else falls back to the first entry so a
// caller can't mint unbounded cache keys (each miss is a billed Places call).
const LANGS = ['en', 'fil'] as const
const REGIONS = ['ph'] as const
function pick<T extends string>(v: string | null, allowed: readonly T[]): T {
  return allowed.find(a => a === v) ?? allowed[0]!
}

function normalize(q: string): string {
  return q.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, MAX_QUERY_LEN)
}

// First hop of x-forwarded-for is the original client (Vercel/most proxies
// append, so hop 0 is the caller). Fall back to a shared 'unknown' bucket.
function clientIp(req: NextRequest): string {
  const first = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return first || 'unknown'
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const rawQ = url.searchParams.get('q')
  const lang = pick(url.searchParams.get('lang'), LANGS)
  const region = pick(url.searchParams.get('region'), REGIONS)

  if (rawQ === null) {
    return NextResponse.json({ error: 'q parameter required' }, { status: 400 })
  }
  const normalized = normalize(rawQ)
  if (normalized.length < MIN_QUERY_LEN) {
    return NextResponse.json({ suggestions: [] })
  }

  const apiKey = process.env.GOOGLE_PLACES_SERVER_KEY
  const key = RedisKey.places(lang, region, normalized)
  const redis = getRedis()

  // 1. Try cache. Any Redis error falls through to the live call.
  if (redis) {
    try {
      const cached = await redis.get<{ suggestions: unknown[] }>(key)
      if (cached) {
        void Promise.resolve(redis.incr(RedisKey.cacheHit('places'))).catch(() => {})
        void Promise.resolve(redis.expire(RedisKey.cacheHit('places'), COUNTER_TTL_SEC)).catch(() => {})
        return NextResponse.json(cached)
      }
    } catch (err) {
      console.warn('[places] redis get failed, falling through:', err)
    }
  }

  // 2. Cache miss (or no Redis) — this request would bill a live Places call,
  // so rate-limit it per client IP. Cache hits above are never throttled.
  // Fail closed in production when Redis is unavailable so an outage cannot
  // expose the billed Google Places key to unbounded traffic.
  const rate = await checkAndIncrementRate(`school-search:${clientIp(req)}`, {
    max: RATE_MAX,
    windowSec: RATE_WINDOW_SEC,
    failClosed: process.env.NODE_ENV === 'production',
  })
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests — try again later' },
      {
        status: 429,
        headers: rate.retryAfterMs
          ? { 'Retry-After': String(Math.max(1, Math.ceil(rate.retryAfterMs / 1000))) }
          : undefined,
      },
    )
  }

  // 3. Need a server key for the live call.
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GOOGLE_PLACES_SERVER_KEY not configured' },
      { status: 500 },
    )
  }

  let suggestions: Awaited<ReturnType<typeof searchSchools>>
  try {
    suggestions = await searchSchools(normalized, { apiKey, region })
  } catch (err) {
    console.error('[places] google places call failed:', err)
    return NextResponse.json({ error: 'upstream Places API failed' }, { status: 502 })
  }

  const body = { suggestions }

  // 4. Best-effort cache write + miss counter.
  if (redis) {
    void Promise.resolve(redis.set(key, body, { ex: CACHE_TTL_SEC })).catch(err => {
      console.warn('[places] redis set failed:', err)
    })
    void Promise.resolve(redis.incr(RedisKey.cacheMiss('places'))).catch(() => {})
    void Promise.resolve(redis.expire(RedisKey.cacheMiss('places'), COUNTER_TTL_SEC)).catch(() => {})
  }

  return NextResponse.json(body)
}
