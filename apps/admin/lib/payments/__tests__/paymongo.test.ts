import { describe, it, expect } from 'vitest'
import {
  buildCheckoutSessionBody, parsePaymongoEvent, checkPaidCheckout, minimalPaymongoPayload, expectedLivemode,
  type PaymongoEvent,
} from '../paymongo'
import { PLANS, getPlan } from '@iskotify/utils/plans'

const YEAR = getPlan('12m')!

const UID = '11111111-1111-4111-8111-111111111111'

describe('buildCheckoutSessionBody', () => {
  const body = buildCheckoutSessionBody({ userId: UID, plan: YEAR, webAppUrl: 'https://app.iskotify.ph', referenceNumber: 'ISK-abc' })

  it('charges the price of the chosen plan and names its length', () => {
    const items = PLANS.map(plan =>
      buildCheckoutSessionBody({ userId: UID, plan, webAppUrl: 'https://x.example', referenceNumber: 'r' }).data.attributes.line_items)
    expect(items).toEqual([
      [{ name: 'Iskotify Full Access, 4 months', amount: 45000, currency: 'PHP', quantity: 1 }],
      [{ name: 'Iskotify Full Access, 8 months', amount: 69900, currency: 'PHP', quantity: 1 }],
      [{ name: 'Iskotify Full Access, 12 months', amount: 99800, currency: 'PHP', quantity: 1 }],
    ])
  })

  it('offers GCash, Maya, cards and QR Ph', () => {
    expect(body.data.attributes.payment_method_types).toEqual(['gcash', 'paymaya', 'card', 'qrph'])
  })

  it('returns to the web app upgrade page', () => {
    expect(body.data.attributes.success_url).toBe('https://app.iskotify.ph/upgrade?status=success')
    expect(body.data.attributes.cancel_url).toBe('https://app.iskotify.ph/upgrade?status=cancelled')
  })

  it('drops a trailing slash on the web app URL', () => {
    const b = buildCheckoutSessionBody({ userId: UID, plan: YEAR, webAppUrl: 'https://x.example/', referenceNumber: 'r' })
    expect(b.data.attributes.success_url).toBe('https://x.example/upgrade?status=success')
  })

  it('tells the return page the end date it is adding to, when there is one', () => {
    const b = buildCheckoutSessionBody({ userId: UID, plan: YEAR, webAppUrl: 'https://x.example', referenceNumber: 'r', until: 1800000000000 })
    expect(b.data.attributes.success_url).toBe('https://x.example/upgrade?status=success&until=1800000000000')
  })

  it('carries the user id and the plan in metadata, and the reference number', () => {
    expect(body.data.attributes.metadata).toEqual({ user_id: UID, plan_id: '12m' })
    expect(body.data.attributes.reference_number).toBe('ISK-abc')
  })
})

const paid = () => ({
  data: {
    id: 'evt_123',
    type: 'event',
    attributes: {
      type: 'checkout_session.payment.paid',
      livemode: true,
      created_at: 1800000005,
      data: {
        id: 'cs_abc',
        type: 'checkout_session',
        attributes: {
          metadata: { user_id: UID, plan_id: '12m' },
          reference_number: 'ISK-abc',
          billing: { name: 'Juan Dela Cruz', email: 'juan@example.com', phone: '09170000000' },
          customer_email: 'juan@example.com',
          line_items: [{ name: 'Iskotify Full Access, 12 months', amount: 99800, currency: 'PHP', quantity: 1 }],
          payments: [
            { id: 'pay_1', attributes: { status: 'paid', amount: 99800, currency: 'PHP', paid_at: 1800000000, billing: { email: 'juan@example.com' } } },
          ],
        },
      },
    },
  },
})

describe('parsePaymongoEvent', () => {
  it('reads the event id, type, livemode, user id, plan, session, reference, payments, amount, currency and time', () => {
    expect(parsePaymongoEvent(paid())).toEqual({
      eventId: 'evt_123',
      type: 'checkout_session.payment.paid',
      livemode: true,
      userId: UID,
      planId: '12m',
      sessionId: 'cs_abc',
      referenceNumber: 'ISK-abc',
      paymentIds: ['pay_1'],
      amountCentavos: 99800,
      currency: 'PHP',
      paidAtMs: 1800000000000,
    })
  })

  it('returns null for something that is not an event', () => {
    expect(parsePaymongoEvent(null)).toBeNull()
    expect(parsePaymongoEvent({})).toBeNull()
    expect(parsePaymongoEvent({ data: { attributes: { type: 'x' } } })).toBeNull()
  })

  it('without a payment time, uses the time of the event', () => {
    const e = paid()
    delete (e.data.attributes.data.attributes.payments[0]!.attributes as { paid_at?: number }).paid_at
    expect(parsePaymongoEvent(e)?.paidAtMs).toBe(1800000005000)
    delete (e.data.attributes as { created_at?: number }).created_at
    expect(parsePaymongoEvent(e)?.paidAtMs).toBeNull()
  })

  it('treats livemode as true only when it is exactly true', () => {
    const e = paid()
    ;(e.data.attributes as { livemode: unknown }).livemode = 'true'
    expect(parsePaymongoEvent(e)?.livemode).toBe(false)
  })

  it('gives nulls when the session attributes are absent', () => {
    const e = paid()
    e.data.attributes.data.attributes = {} as never
    expect(parsePaymongoEvent(e)).toMatchObject({ userId: null, amountCentavos: null, currency: null, referenceNumber: null, paymentIds: [] })
  })

  it('sums only paid payments', () => {
    const e = paid()
    e.data.attributes.data.attributes.payments.push({ id: 'pay_2', attributes: { status: 'failed', amount: 99800, currency: 'PHP', paid_at: 0, billing: { email: '' } } })
    expect(parsePaymongoEvent(e)).toMatchObject({ amountCentavos: 99800, paymentIds: ['pay_1'] })
  })

  it('a mix of currencies yields no single currency', () => {
    const e = paid()
    e.data.attributes.data.attributes.payments.push({ id: 'pay_2', attributes: { status: 'paid', amount: 1, currency: 'USD', paid_at: 0, billing: { email: '' } } })
    expect(parsePaymongoEvent(e)?.currency).toBeNull()
  })
})

describe('expectedLivemode', () => {
  it('reads the mode from the secret key prefix', () => {
    expect(expectedLivemode('sk_live_abc')).toBe(true)
    expect(expectedLivemode('sk_test_abc')).toBe(false)
    expect(expectedLivemode('')).toBeNull()
    expect(expectedLivemode(undefined)).toBeNull()
    expect(expectedLivemode('pk_live_abc')).toBeNull()
  })
})

describe('checkPaidCheckout', () => {
  const ev = (over: Partial<PaymongoEvent> = {}): PaymongoEvent => ({ ...parsePaymongoEvent(paid())!, ...over })

  it('passes a live payment of ours under a live key, and says which plan it bought', () => {
    for (const plan of PLANS) {
      expect(checkPaidCheckout(ev({ planId: plan.id, amountCentavos: plan.priceCentavos }), true)).toEqual({ ok: true, plan })
    }
  })

  it('passes a test payment under a test key', () => {
    expect(checkPaidCheckout(ev({ livemode: false }), false)).toEqual({ ok: true, plan: YEAR })
  })

  it('rejects a mode that does not match the key', () => {
    expect(checkPaidCheckout(ev({ livemode: false }), true)).toMatchObject({ ok: false, reason: expect.stringMatching(/livemode/) })
    expect(checkPaidCheckout(ev({ livemode: true }), false)).toMatchObject({ ok: false })
  })

  it('rejects a plan we do not sell, or none', () => {
    for (const planId of [null, '', '1m', '24m', '__proto__']) {
      expect(checkPaidCheckout(ev({ planId }), true), String(planId)).toMatchObject({ ok: false, reason: expect.stringMatching(/plan/) })
    }
  })

  it('rejects any amount but exactly the price of that plan (another plan\'s price included)', () => {
    for (const amountCentavos of [null, 0, 100, 45000, 69900, 50000, 99799, 99801]) {
      expect(checkPaidCheckout(ev({ amountCentavos }), true), String(amountCentavos)).toMatchObject({ ok: false, reason: expect.stringMatching(/amount/) })
    }
  })

  it('rejects a currency other than PHP', () => {
    for (const currency of [null, 'USD', 'php']) {
      expect(checkPaidCheckout(ev({ currency }), true), String(currency)).toMatchObject({ ok: false, reason: expect.stringMatching(/currency/) })
    }
  })

  it('rejects a session not created by our checkout (reference number)', () => {
    for (const referenceNumber of [null, '', 'abc', 'isk-abc', 'XISK-abc']) {
      expect(checkPaidCheckout(ev({ referenceNumber }), true), String(referenceNumber)).toMatchObject({ ok: false, reason: expect.stringMatching(/reference/) })
    }
  })
})

describe('minimalPaymongoPayload', () => {
  const out = minimalPaymongoPayload(parsePaymongoEvent(paid())!)

  it('keeps only purchase facts', () => {
    expect(out).toEqual({
      event_id: 'evt_123', type: 'checkout_session.payment.paid', livemode: true,
      session_id: 'cs_abc', reference_number: 'ISK-abc', payment_ids: ['pay_1'],
      amount_centavos: 99800, currency: 'PHP', plan_id: '12m',
    })
  })

  it('drops a plan id that is not ours', () => {
    expect(minimalPaymongoPayload({ ...parsePaymongoEvent(paid())!, planId: 'juan@example.com' }).plan_id).toBeNull()
  })

  it('never carries the user id, metadata or billing details', () => {
    const text = JSON.stringify(out)
    for (const leak of [UID, 'metadata', 'billing', 'juan', 'Juan', '0917', 'user_id']) {
      expect(text, leak).not.toContain(leak)
    }
  })
})
