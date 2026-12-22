// PayMongo Checkout: request body, webhook event parsing and the checks a paid
// session must pass before it unlocks anything. Pure: no env, no I/O.
// Prices come only from the plan catalogue (@iskotify/utils/plans).
// https://docs.paymongo.com/reference/create-a-checkout
// https://docs.paymongo.com/reference/checkout-session-resource

import { getPlan, type Plan } from '@iskotify/utils/plans'

export const CURRENCY = 'PHP'
export const PRODUCT_NAME = 'Iskotify Full Access'
export const PAYMENT_METHOD_TYPES = ['gcash', 'paymaya', 'card', 'qrph'] as const
export const CHECKOUT_PAID_EVENT = 'checkout_session.payment.paid'
/** Every session /api/payments/checkout creates has a reference number with this prefix. */
export const REFERENCE_PREFIX = 'ISK-'

/**
 * `until`: the end date (ms) this purchase adds to, when access is still running. The
 * return page uses it to tell the new end date from the old one; it grants nothing.
 */
export function buildCheckoutSessionBody(args: {
  userId: string; plan: Plan; webAppUrl: string; referenceNumber: string; until?: number | null
}) {
  const base = args.webAppUrl.replace(/\/+$/, '')
  return {
    data: {
      attributes: {
        line_items: [{ name: `${PRODUCT_NAME}, ${args.plan.label}`, amount: args.plan.priceCentavos, currency: CURRENCY, quantity: 1 }],
        payment_method_types: [...PAYMENT_METHOD_TYPES],
        success_url: `${base}/upgrade?status=success${args.until ? `&until=${args.until}` : ''}`,
        cancel_url: `${base}/upgrade?status=cancelled`,
        metadata: { user_id: args.userId, plan_id: args.plan.id },
        reference_number: args.referenceNumber,
      },
    },
  }
}

export type PaymongoEvent = {
  eventId: string
  type: string
  livemode: boolean
  /** metadata.user_id of the checkout session, unvalidated. */
  userId: string | null
  /** metadata.plan_id of the checkout session, unvalidated. */
  planId: string | null
  sessionId: string | null
  referenceNumber: string | null
  /** Ids of the session's paid payments. */
  paymentIds: string[]
  /** Sum of the session's paid payments, in centavos. */
  amountCentavos: number | null
  /** The paid payments' currency, or null when absent or mixed. */
  currency: string | null
  /** When it was paid (the event's own time if the payment does not say), or null. */
  paidAtMs: number | null
}

/** PayMongo times are unix seconds. */
const toMs = (v: unknown): number | null => (typeof v === 'number' && v > 0 && v < 1e11 ? v * 1000 : null)

const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null

/** Reads a webhook event `{ data: { id, attributes: { type, livemode, data } } }`, or null if it is not one. */
export function parsePaymongoEvent(body: unknown): PaymongoEvent | null {
  const data = obj(obj(body)?.data)
  const attrs = obj(data?.attributes)
  if (!data || !attrs || typeof data.id !== 'string' || !data.id || typeof attrs.type !== 'string') return null

  const resource = obj(attrs.data)
  const resAttrs = obj(resource?.attributes)
  const metadata = obj(resAttrs?.metadata)
  const userId = metadata?.user_id
  const planId = metadata?.plan_id

  let amount: number | null = null
  let paidAtMs: number | null = null
  const paymentIds: string[] = []
  const currencies = new Set<unknown>()
  if (Array.isArray(resAttrs?.payments)) {
    for (const p of resAttrs.payments) {
      const pa = obj(obj(p)?.attributes)
      if (pa?.status !== 'paid' || typeof pa.amount !== 'number') continue
      amount = (amount ?? 0) + pa.amount
      currencies.add(pa.currency)
      paidAtMs ??= toMs(pa.paid_at)
      const id = obj(p)?.id
      if (typeof id === 'string') paymentIds.push(id)
    }
  }
  const [only] = currencies

  return {
    eventId: data.id,
    type: attrs.type,
    livemode: attrs.livemode === true,
    userId: typeof userId === 'string' ? userId : null,
    planId: typeof planId === 'string' ? planId : null,
    sessionId: typeof resource?.id === 'string' ? resource.id : null,
    referenceNumber: typeof resAttrs?.reference_number === 'string' ? resAttrs.reference_number : null,
    paymentIds,
    amountCentavos: amount,
    currency: currencies.size === 1 && typeof only === 'string' ? only : null,
    paidAtMs: paidAtMs ?? toMs(attrs.created_at),
  }
}

/** The mode a secret key works in: sk_live_ => true, sk_test_ => false, anything else => null. */
export function expectedLivemode(secretKey: string | undefined): boolean | null {
  if (secretKey?.startsWith('sk_live_')) return true
  if (secretKey?.startsWith('sk_test_')) return false
  return null
}

/**
 * A paid session unlocks Full Access only if it is exactly what our checkout
 * sells: one of our plans at that plan's price in PHP, our reference prefix, and
 * the same mode as our secret key.
 */
export function checkPaidCheckout(ev: PaymongoEvent, livemode: boolean): { ok: true; plan: Plan } | { ok: false; reason: string } {
  if (ev.livemode !== livemode) return { ok: false, reason: `livemode ${ev.livemode} does not match the key` }
  const plan = getPlan(ev.planId)
  if (!plan) return { ok: false, reason: 'no plan of ours' }
  if (ev.amountCentavos !== plan.priceCentavos) return { ok: false, reason: `amount ${ev.amountCentavos} is not ${plan.priceCentavos} (${plan.id})` }
  if (ev.currency !== CURRENCY) return { ok: false, reason: `currency ${ev.currency} is not ${CURRENCY}` }
  if (!ev.referenceNumber?.startsWith(REFERENCE_PREFIX)) return { ok: false, reason: 'reference number is not ours' }
  return { ok: true, plan }
}

/** The purchase facts kept in payment_events.payload: never metadata, billing or the user id. */
export function minimalPaymongoPayload(ev: PaymongoEvent) {
  return {
    event_id: ev.eventId,
    type: ev.type,
    livemode: ev.livemode,
    session_id: ev.sessionId,
    reference_number: ev.referenceNumber,
    payment_ids: ev.paymentIds,
    amount_centavos: ev.amountCentavos,
    currency: ev.currency,
    plan_id: getPlan(ev.planId)?.id ?? null,
  }
}
