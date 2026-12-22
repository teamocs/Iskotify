import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fakeSupabase } from '@/lib/payments/__tests__/fakeSupabase'

const createServerClient = vi.fn()
vi.mock('@iskotify/utils', () => ({
  createServerClient: (...a: unknown[]) => createServerClient(...a),
}))

import { POST } from '../route'

const UID = '11111111-1111-4111-8111-111111111111'
const AUTH = 'Bearer rc-webhook-secret'
let db: ReturnType<typeof fakeSupabase>

const DAY = 86_400_000
const BOUGHT = Date.now() - 10 * DAY
const ENDS = BOUGHT + 120 * DAY
const iso = (ms: number) => new Date(ms).toISOString()

function rcEvent(over: Record<string, unknown> = {}) {
  return {
    api_version: '1.0',
    event: {
      id: 'rc-evt-1',
      type: 'INITIAL_PURCHASE',
      app_user_id: UID,
      original_app_user_id: UID,
      entitlement_ids: ['premium'],
      store: 'PLAY_STORE',
      environment: 'PRODUCTION',
      product_id: 'iskotify_full_access:prepaid-4m',
      purchased_at_ms: BOUGHT,
      expiration_at_ms: ENDS,
      event_timestamp_ms: BOUGHT + 1_000,
      price: 7.7,
      price_in_purchased_currency: 450,
      currency: 'PHP',
      transaction_id: 'GPA.1234',
      aliases: [UID, '$RCAnonymousID:a'],
      subscriber_attributes: { $email: { value: 'juan@example.com' }, $displayName: { value: 'Juan' } },
      ...over,
    },
  }
}

function req(body: unknown, auth: string | null = AUTH) {
  const headers = new Headers()
  if (auth !== null) headers.set('authorization', auth)
  const raw = typeof body === 'string' ? body : JSON.stringify(body)
  return {
    headers,
    text: async () => raw,
    json: async () => JSON.parse(raw),
  } as unknown as import('next/server').NextRequest
}

const buy = () => POST(req(rcEvent()))
const openEnded = (source: string) => ({ user_id: UID, premium: true, source, revoked_at: null, expires_at: null })

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'info').mockImplementation(() => {})
  db = fakeSupabase()
  db.users.add(UID)
  createServerClient.mockReturnValue(db.client)
  vi.stubEnv('REVENUECAT_WEBHOOK_AUTH', AUTH)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /api/payments/revenuecat/webhook: authorization', () => {
  it('401 without or with a wrong Authorization header, touching nothing', async () => {
    for (const auth of [null, '', 'Bearer wrong', `${AUTH}x`, AUTH.slice(0, -1)]) {
      const res = await POST(req(rcEvent(), auth))
      expect(res.status, String(auth)).toBe(401)
    }
    expect(createServerClient).not.toHaveBeenCalled()
  })

  it('500 when REVENUECAT_WEBHOOK_AUTH is not configured (never open)', async () => {
    vi.stubEnv('REVENUECAT_WEBHOOK_AUTH', '')
    expect((await POST(req(rcEvent(), ''))).status).toBe(500)
    expect(createServerClient).not.toHaveBeenCalled()
  })

  it('400 for a body that is not JSON or has no event id', async () => {
    expect((await POST(req('not json'))).status).toBe(400)
    expect((await POST(req({ event: { type: 'TEST' } }))).status).toBe(400)
  })
})

describe('POST /api/payments/revenuecat/webhook: purchases', () => {
  for (const type of ['INITIAL_PURCHASE', 'NON_RENEWING_PURCHASE', 'RENEWAL']) {
    it(`${type} grants play premium until the store's end date and records the purchase`, async () => {
      const res = await POST(req(rcEvent({ type })))
      expect(res.status).toBe(200)
      expect(db.entitlements.get(UID)).toMatchObject({ user_id: UID, premium: true, source: 'play', revoked_at: null, expires_at: iso(ENDS) })
      expect(db.events.get('rc-evt-1')).toMatchObject({
        id: 'rc-evt-1', provider: 'revenuecat', user_id: UID, type, amount_centavos: 45000,
      })
      expect(db.client.rpc).toHaveBeenCalledWith('apply_purchase', {
        p_uid: UID, p_provider: 'play', p_ref: 'GPA.1234', p_plan: '4m', p_months: 4,
        p_starts_at: iso(BOUGHT), p_expires_at: iso(ENDS),
      })
    })
  }

  it('a purchase with no end date and an unknown product is recorded for review, not granted', async () => {
    const res = await POST(req(rcEvent({ product_id: 'mystery', expiration_at_ms: null })))
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ granted: false })
    expect(db.events.get('rc-evt-1')!.payload).toMatchObject({ review_reason: expect.any(String) })
    expect(db.events.get('rc-evt-1')).toMatchObject({ user_id: UID, processed_at: expect.any(String) })
    expect(db.client.rpc).not.toHaveBeenCalled()
    expect(console.error).toHaveBeenCalled()
  })

  it('stores a minimal payload: no user id, alias or subscriber attribute', async () => {
    await POST(req(rcEvent()))
    const payload = db.events.get('rc-evt-1')!.payload as Record<string, unknown>
    expect(payload).toMatchObject({ event_id: 'rc-evt-1', type: 'INITIAL_PURCHASE', transaction_id: 'GPA.1234', amount: 450, currency: 'PHP' })
    const text = JSON.stringify(payload)
    for (const leak of [UID, 'RCAnonymousID', 'juan', 'Juan', 'aliases', 'subscriber_attributes']) expect(text, leak).not.toContain(leak)
  })

  it('is idempotent: a replayed event is a 200 no-op', async () => {
    await POST(req(rcEvent()))
    const first = db.entitlements.get(UID)
    const res = await POST(req(rcEvent()))
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ duplicate: true })
    expect(db.entitlements.get(UID)).toBe(first)
  })

  it('a Play purchase never shortens access that has no end date', async () => {
    for (const source of ['web', 'grandfather', 'admin']) {
      db.entitlements.set(UID, openEnded(source))
      await POST(req(rcEvent({ id: `rc-${source}` })))
      expect(db.entitlements.get(UID), source).toMatchObject(openEnded(source))
    }
  })

  it('records no amount for a non-PHP purchase', async () => {
    await POST(req(rcEvent({ currency: 'USD', price_in_purchased_currency: 9 })))
    expect(db.events.get('rc-evt-1')).toMatchObject({ amount_centavos: null })
  })

  it('a failed grant leaves the event unprocessed so RevenueCat\'s retry can grant', async () => {
    db.fail.rpc = true
    expect((await POST(req(rcEvent()))).status).toBe(500)
    expect(db.events.get('rc-evt-1')!.processed_at).toBeNull()
    db.fail.rpc = false
    expect((await POST(req(rcEvent()))).status).toBe(200)
    expect(db.entitlements.get(UID)).toMatchObject({ premium: true })
  })

  it('500 when the event cannot be recorded, granting nothing', async () => {
    db.fail.insertEvent = true
    expect((await POST(req(rcEvent()))).status).toBe(500)
    expect(db.client.rpc).not.toHaveBeenCalled()
  })
})

describe('POST /api/payments/revenuecat/webhook: refunds and expiry', () => {
  const refund = (over = {}) => rcEvent({ id: 'rc-refund', type: 'CANCELLATION', cancel_reason: 'CUSTOMER_SUPPORT', event_timestamp_ms: BOUGHT + DAY, ...over })

  it('a refund (CANCELLATION, CUSTOMER_SUPPORT) takes back that purchase', async () => {
    await buy()
    expect((await POST(req(refund()))).status).toBe(200)
    expect(db.entitlements.get(UID)).toMatchObject({ premium: false, source: 'play', revoked_at: expect.any(String) })
    expect(db.client.rpc).toHaveBeenLastCalledWith('end_purchase', {
      p_provider: 'play', p_ref: 'GPA.1234', p_refund: true, p_at: iso(BOUGHT + DAY), p_uid: UID, p_starts_at: iso(BOUGHT),
    })
  })

  it('EXPIRATION ends that purchase', async () => {
    await buy()
    await POST(req(rcEvent({ id: 'rc-evt-2', type: 'EXPIRATION', event_timestamp_ms: BOUGHT + DAY })))
    expect(db.entitlements.get(UID)).toMatchObject({ premium: false, expires_at: iso(BOUGHT + DAY) })
  })

  it('leaves access from elsewhere alone', async () => {
    for (const source of ['web', 'grandfather', 'admin']) {
      db.entitlements.set(UID, openEnded(source))
      await POST(req(refund({ id: `rc-${source}` })))
      expect(db.entitlements.get(UID), source).toMatchObject(openEnded(source))
    }
  })

  it('an ordinary cancellation does not end access', async () => {
    await buy()
    await POST(req(refund({ cancel_reason: 'UNSUBSCRIBE' })))
    expect(db.entitlements.get(UID)).toMatchObject({ premium: true })
  })

  it('a refund that arrives before its purchase still wins', async () => {
    expect((await POST(req(refund()))).status).toBe(200)
    await buy()
    expect(db.entitlements.get(UID)).toMatchObject({ premium: false })
  })

  it('a refund of one purchase leaves a newer one alone', async () => {
    await buy()
    await POST(req(rcEvent({ id: 'rc-2', transaction_id: 'GPA.5678' })))
    await POST(req(refund()))
    expect(db.entitlements.get(UID)).toMatchObject({ premium: true, expires_at: iso(ENDS) })
  })
})

describe('POST /api/payments/revenuecat/webhook: ignored events', () => {
  it('anonymous RevenueCat ids are acknowledged, logged and ignored', async () => {
    const res = await POST(req(rcEvent({ app_user_id: '$RCAnonymousID:abc' })))
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ignored: true })
    expect(db.entitlements.size).toBe(0)
    expect(db.events.get('rc-evt-1')).toMatchObject({ user_id: null })
    expect(console.warn).toHaveBeenCalled()
  })

  it('a uuid that is not a real user is ignored', async () => {
    const res = await POST(req(rcEvent({ app_user_id: '22222222-2222-4222-8222-222222222222' })))
    expect(res.status).toBe(200)
    expect(db.entitlements.size).toBe(0)
  })

  it('500 (RevenueCat retries) when the user lookup itself fails', async () => {
    db.fail.getUserById = true
    expect((await POST(req(rcEvent()))).status).toBe(500)
    expect(db.events.size).toBe(0)
  })

  it('sandbox events are ignored by default', async () => {
    const res = await POST(req(rcEvent({ environment: 'SANDBOX' })))
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ignored: true })
    expect(db.entitlements.size).toBe(0)
  })

  it('sandbox events count when REVENUECAT_ALLOW_SANDBOX is "true" (internal testing)', async () => {
    vi.stubEnv('REVENUECAT_ALLOW_SANDBOX', 'true')
    await POST(req(rcEvent({ environment: 'SANDBOX' })))
    expect(db.entitlements.get(UID)).toMatchObject({ premium: true, source: 'play' })
  })

  it('our own promotional grant echoing back does not change the web grant', async () => {
    const web = openEnded('web')
    db.entitlements.set(UID, web)
    await POST(req(rcEvent({ store: 'PROMOTIONAL', type: 'NON_RENEWING_PURCHASE' })))
    expect(db.entitlements.get(UID)).toBe(web)
  })

  it('is never cached', async () => {
    const res = await POST(req(rcEvent()))
    expect(res.headers.get('Cache-Control')).toBe('no-store')
  })
})

describe('POST /api/payments/revenuecat/webhook: TRANSFER moves premium', () => {
  const UID2 = '22222222-2222-4222-8222-222222222222'
  const transfer = (over: Record<string, unknown> = {}) =>
    rcEvent({ id: 'rc-tr-1', type: 'TRANSFER', app_user_id: undefined, entitlement_ids: undefined, transferred_from: [UID], transferred_to: [UID2], ...over })

  beforeEach(() => { db.users.add(UID2) })

  it('moves the purchase, with its end date', async () => {
    await buy()
    expect((await POST(req(transfer()))).status).toBe(200)
    expect(db.entitlements.get(UID)).toMatchObject({ premium: false })
    expect(db.entitlements.get(UID2)).toMatchObject({ premium: true, source: 'play', expires_at: iso(ENDS) })
    expect(db.events.get('rc-tr-1')).toMatchObject({ type: 'TRANSFER', user_id: UID2 })
    expect(db.client.rpc).toHaveBeenLastCalledWith('transfer_play_purchases', { p_from: [UID], p_to: UID2, p_at: iso(BOUGHT + 1_000) })
  })

  it('closes the loophole: after a transfer and a refund, neither account keeps premium', async () => {
    await buy()
    await POST(req(transfer()))
    await POST(req(rcEvent({ id: 'rc-refund', app_user_id: UID2, type: 'CANCELLATION', cancel_reason: 'CUSTOMER_SUPPORT' })))
    expect(db.entitlements.get(UID)).toMatchObject({ premium: false })
    expect(db.entitlements.get(UID2)).toMatchObject({ premium: false })
  })

  it("a sender's other access stays, and a purchase we never saw grants nothing and is flagged", async () => {
    db.entitlements.set(UID, openEnded('web'))
    expect((await POST(req(transfer()))).status).toBe(200)
    expect(db.entitlements.get(UID)).toMatchObject(openEnded('web'))
    expect(db.entitlements.get(UID2)).toMatchObject({ premium: false })
    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/manual review/), 'rc-tr-1')
  })

  it('to an account that is not ours (deleted or anonymous): the sender still loses it', async () => {
    for (const to of ['33333333-3333-4333-8333-333333333333', '$RCAnonymousID:x']) {
      db.purchases.clear(); db.events.clear(); db.entitlements.clear()
      await buy()
      await POST(req(transfer({ transferred_to: [to] })))
      expect(db.entitlements.get(UID), to).toMatchObject({ premium: false })
      expect(db.events.get('rc-tr-1')).toMatchObject({ user_id: null })
      expect(db.client.rpc).toHaveBeenLastCalledWith('transfer_play_purchases', expect.objectContaining({ p_to: null }))
    }
  })

  it('a sender whose account is gone is left out', async () => {
    const gone = '33333333-3333-4333-8333-333333333333'
    await buy()
    await POST(req(transfer({ transferred_from: [gone, UID] })))
    expect(db.client.rpc).toHaveBeenLastCalledWith('transfer_play_purchases', expect.objectContaining({ p_from: [UID] }))
  })

  it('grants on retry when the first attempt died between recording and granting', async () => {
    db.events.set('rc-evt-1', { id: 'rc-evt-1', processed_at: null })
    expect((await buy()).status).toBe(200)
    expect(db.entitlements.get(UID)).toMatchObject({ premium: true })
  })

  it('passes no time when the event has none that is usable (a time in the future would block later events)', async () => {
    for (const [i, bad] of [undefined, 'x', Number.MAX_VALUE, Date.now() + DAY, -1].entries()) {
      await POST(req(transfer({ id: `rc-bad-${i}`, event_timestamp_ms: bad })))
      expect(db.client.rpc).toHaveBeenLastCalledWith('transfer_play_purchases', expect.objectContaining({ p_at: null }))
    }
  })

  it('a failed write leaves the event unprocessed so the retry can finish the transfer', async () => {
    await buy()
    db.fail.rpc = true
    expect((await POST(req(transfer()))).status).toBe(500)
    expect(db.events.get('rc-tr-1')!.processed_at).toBeNull()
    db.fail.rpc = false
    expect((await POST(req(transfer()))).status).toBe(200)
    expect(db.entitlements.get(UID2)).toMatchObject({ premium: true })
  })

  it('stores no transfer ids in the payload', async () => {
    await POST(req(transfer()))
    const text = JSON.stringify(db.events.get('rc-tr-1')!.payload)
    expect(text).not.toContain(UID)
    expect(text).not.toContain(UID2)
  })
})
