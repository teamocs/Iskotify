import { describe, it, expect } from 'vitest'
import { isUuid, classifyRevenueCatEvent, minimalRevenueCatPayload } from '../entitlementRules'

// The rules for the end date live in SQL (migration 081, supabase/tests/081_plan_access.test.sql).

const UID = '11111111-1111-4111-8111-111111111111'
const UID2 = '22222222-2222-4222-8222-222222222222'

describe('isUuid', () => {
  it('accepts a uuid in any case', () => {
    expect(isUuid(UID)).toBe(true)
    expect(isUuid(UID.toUpperCase())).toBe(true)
  })
  it('rejects anything else', () => {
    for (const v of ['', 'abc', `${UID}x`, `$RCAnonymousID:abc`, null, undefined, 42, {}]) {
      expect(isUuid(v), String(v)).toBe(false)
    }
  })
})

const BOUGHT = Date.parse('2026-12-01T00:00:00Z')
const ENDS = Date.parse('2027-04-01T00:00:00Z')
const iso = (ms: number) => new Date(ms).toISOString()

describe('classifyRevenueCatEvent', () => {
  const ev = (over: Record<string, unknown>) => ({
    id: 'rc_evt_1', type: 'NON_RENEWING_PURCHASE', app_user_id: UID,
    entitlement_ids: ['premium'], store: 'PLAY_STORE', environment: 'PRODUCTION',
    product_id: 'iskotify_full_access:prepaid-4m', transaction_id: 'GPA.1',
    purchased_at_ms: BOUGHT, expiration_at_ms: ENDS, event_timestamp_ms: BOUGHT + 5_000, ...over,
  })
  const purchase = {
    kind: 'purchase', userId: UID, ref: 'GPA.1', plan: '4m', months: 4, startsAt: iso(BOUGHT), expiresAt: iso(ENDS),
  }
  const classify = (e: unknown, allowSandbox = false) => classifyRevenueCatEvent(e, { allowSandbox })

  it('a purchase, renewal or extension with premium grants until the store\'s end date', () => {
    for (const type of ['INITIAL_PURCHASE', 'NON_RENEWING_PURCHASE', 'RENEWAL', 'SUBSCRIPTION_EXTENDED']) {
      expect(classify(ev({ type })), type).toEqual(purchase)
    }
  })

  it('without a store end date, the plan\'s months decide', () => {
    expect(classify(ev({ expiration_at_ms: null }))).toEqual({ ...purchase, expiresAt: null })
  })

  it('an unknown product still grants when the store gives an end date', () => {
    expect(classify(ev({ product_id: 'other' }))).toEqual({ ...purchase, plan: null, months: null })
  })

  it('with neither, it is kept for manual review: never an endless grant', () => {
    for (const expiration_at_ms of [null, undefined, 'x', 0, -1, Number.MAX_VALUE, Infinity]) {
      expect(classify(ev({ product_id: 'other', expiration_at_ms })), String(expiration_at_ms))
        .toEqual({ kind: 'review', userId: UID, reason: expect.stringMatching(/length/) })
    }
  })

  it('a missing purchase time falls back to the event time, then to now', () => {
    expect(classify(ev({ purchased_at_ms: undefined }))).toMatchObject({ startsAt: iso(BOUGHT + 5_000) })
    expect(classify(ev({ purchased_at_ms: undefined, event_timestamp_ms: 'x' }))).toMatchObject({ startsAt: null })
  })

  it('a purchase without a transaction id is keyed by its event', () => {
    expect(classify(ev({ transaction_id: null }))).toMatchObject({ kind: 'purchase', ref: 'event-rc_evt_1' })
  })

  it('lower-cases the user id', () => {
    expect(classify(ev({ app_user_id: UID.toUpperCase() }))).toEqual(purchase)
  })

  it('a purchase without the premium entitlement is ignored', () => {
    expect(classify(ev({ entitlement_ids: ['other'] }))).toMatchObject({ kind: 'ignore' })
    expect(classify(ev({ entitlement_ids: null }))).toMatchObject({ kind: 'ignore' })
  })

  it('our own promotional grant echoing back is ignored (store PROMOTIONAL)', () => {
    expect(classify(ev({ store: 'PROMOTIONAL' }))).toMatchObject({ kind: 'ignore' })
    expect(classify(ev({ type: 'EXPIRATION', store: 'PROMOTIONAL' }))).toMatchObject({ kind: 'ignore' })
  })

  it('a refund (CUSTOMER_SUPPORT) takes back that purchase', () => {
    const refund = { kind: 'end', userId: UID, ref: 'GPA.1', refund: true, at: iso(BOUGHT + 5_000), startsAt: iso(BOUGHT) }
    expect(classify(ev({ type: 'CANCELLATION', cancel_reason: 'CUSTOMER_SUPPORT' }))).toEqual(refund)
    expect(classify(ev({ type: 'EXPIRATION', expiration_reason: 'CUSTOMER_SUPPORT' }))).toEqual(refund)
  })

  it('other cancellations (e.g. UNSUBSCRIBE, BILLING_ERROR) do not revoke', () => {
    for (const reason of ['UNSUBSCRIBE', 'BILLING_ERROR', 'UNKNOWN', undefined]) {
      expect(classify(ev({ type: 'CANCELLATION', cancel_reason: reason })), String(reason))
        .toMatchObject({ kind: 'ignore' })
    }
  })

  it('EXPIRATION stops that purchase at its end date, or when the event happened if that is earlier', () => {
    expect(classify(ev({ type: 'EXPIRATION', event_timestamp_ms: ENDS + 60_000 })))
      .toEqual({ kind: 'end', userId: UID, ref: 'GPA.1', refund: false, at: iso(ENDS), startsAt: iso(BOUGHT) })
    expect(classify(ev({ type: 'EXPIRATION' }))).toMatchObject({ refund: false, at: iso(BOUGHT + 5_000) })
  })

  it('a refund or expiry that names no purchase is kept for manual review', () => {
    expect(classify(ev({ type: 'EXPIRATION', transaction_id: null }))).toMatchObject({ kind: 'review', reason: expect.stringMatching(/transaction/) })
  })

  it('anonymous RevenueCat ids are ignored', () => {
    expect(classify(ev({ app_user_id: '$RCAnonymousID:abc123' })))
      .toMatchObject({ kind: 'ignore', reason: expect.stringMatching(/anonymous/i) })
  })

  it('a non-uuid id is ignored', () => {
    expect(classify(ev({ app_user_id: 'someone@example.com' }))).toMatchObject({ kind: 'ignore' })
  })

  it('TEST and unknown types are log-only', () => {
    for (const type of ['TEST', 'BILLING_ISSUE', 'SOMETHING_NEW']) {
      expect(classify(ev({ type })), type).toMatchObject({ kind: 'ignore' })
    }
  })

  it('a malformed event is ignored, never thrown on', () => {
    expect(classify(null)).toMatchObject({ kind: 'ignore' })
    expect(classify('x')).toMatchObject({ kind: 'ignore' })
    expect(classify({})).toMatchObject({ kind: 'ignore' })
  })

  describe('sandbox', () => {
    it('ignores non-PRODUCTION events by default', () => {
      for (const environment of ['SANDBOX', undefined, 'production']) {
        expect(classify(ev({ environment })), String(environment)).toMatchObject({ kind: 'ignore', reason: expect.stringMatching(/sandbox|environment/i) })
      }
    })
    it('honours SANDBOX events when allowed (internal testing)', () => {
      expect(classify(ev({ environment: 'SANDBOX' }), true)).toEqual(purchase)
    })
  })

  describe('TRANSFER', () => {
    const transfer = (over: Record<string, unknown> = {}) =>
      ev({ type: 'TRANSFER', app_user_id: undefined, entitlement_ids: undefined, transferred_from: [UID], transferred_to: [UID2], ...over })

    it('moves purchases from the uuid senders to the uuid receivers', () => {
      expect(classify(transfer())).toEqual({ kind: 'transfer', from: [UID], to: [UID2], at: iso(BOUGHT + 5_000) })
    })

    it('drops anonymous and non-uuid ids on either side, and lower-cases', () => {
      expect(classify(transfer({
        transferred_from: ['$RCAnonymousID:a', UID.toUpperCase(), 'x'],
        transferred_to: ['$RCAnonymousID:b', UID2],
      }))).toEqual({ kind: 'transfer', from: [UID], to: [UID2], at: iso(BOUGHT + 5_000) })
    })

    it('a transfer with no usable ids is ignored', () => {
      expect(classify(transfer({ transferred_from: ['$RCAnonymousID:a'], transferred_to: ['$RCAnonymousID:b'] })))
        .toMatchObject({ kind: 'ignore' })
      expect(classify(transfer({ transferred_from: 'x', transferred_to: null }))).toMatchObject({ kind: 'ignore' })
    })

    it('a transfer that names entitlements without premium is ignored', () => {
      expect(classify(transfer({ entitlement_ids: ['other'] }))).toMatchObject({ kind: 'ignore' })
      expect(classify(transfer({ entitlement_ids: ['premium'] }))).toMatchObject({ kind: 'transfer' })
    })

    it('a sandbox transfer is ignored unless sandbox is allowed', () => {
      expect(classify(transfer({ environment: 'SANDBOX' }))).toMatchObject({ kind: 'ignore' })
      expect(classify(transfer({ environment: 'SANDBOX' }), true)).toMatchObject({ kind: 'transfer' })
    })
  })
})

describe('minimalRevenueCatPayload', () => {
  const full = {
    id: 'rc_evt_1', type: 'NON_RENEWING_PURCHASE', environment: 'PRODUCTION', store: 'PLAY_STORE',
    product_id: 'iskotify_full_access:prepaid-4m', transaction_id: 'GPA.1234', original_transaction_id: 'GPA.1234',
    purchased_at_ms: 1, expiration_at_ms: 2, price_in_purchased_currency: 450, currency: 'PHP', cancel_reason: 'CUSTOMER_SUPPORT',
    app_user_id: UID, original_app_user_id: UID, aliases: [UID, '$RCAnonymousID:a'],
    transferred_from: [UID], transferred_to: [UID2],
    subscriber_attributes: { $email: { value: 'juan@example.com' }, $displayName: { value: 'Juan' }, $phoneNumber: { value: '0917' } },
    country_code: 'PH',
  }
  const out = minimalRevenueCatPayload(full)

  it('keeps only purchase facts', () => {
    expect(out).toEqual({
      event_id: 'rc_evt_1', type: 'NON_RENEWING_PURCHASE', environment: 'PRODUCTION', store: 'PLAY_STORE',
      product_id: 'iskotify_full_access:prepaid-4m', transaction_id: 'GPA.1234', original_transaction_id: 'GPA.1234',
      purchased_at_ms: 1, expiration_at_ms: 2, amount: 450, currency: 'PHP', cancel_reason: 'CUSTOMER_SUPPORT', expiration_reason: null,
    })
  })

  it('never carries a user id, alias, transfer id or subscriber attribute', () => {
    const text = JSON.stringify(out)
    for (const leak of [UID, UID2, 'RCAnonymousID', 'juan', 'Juan', '0917', 'aliases', 'subscriber_attributes', 'app_user_id', 'transferred']) {
      expect(text, leak).not.toContain(leak)
    }
  })

  it('drops non-scalar values even under an allowed key', () => {
    expect(minimalRevenueCatPayload({ id: 'x', product_id: { email: 'a@b.c' } }).product_id).toBeNull()
  })
})
