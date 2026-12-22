import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@iskotify/utils'
import { classifyRevenueCatEvent, minimalRevenueCatPayload, type RevenueCatDecision } from '@/lib/payments/entitlementRules'
import { safeEqual } from '@/lib/payments/signature'
import { applyPurchase, endPlayPurchase, markProcessed, recordEvent, transferPlayPurchases, userExists } from '@/lib/payments/store'

export const runtime = 'nodejs'

// POST /api/payments/revenuecat/webhook: RevenueCat reports Google Play purchases.
//
// No session (middleware WEBHOOK_ENDPOINTS). Authenticated by the Authorization
// header, compared in constant time with REVENUECAT_WEBHOOK_AUTH (the value set
// in RevenueCat's webhook settings). Body: { api_version, event: {...} }.
// https://www.revenuecat.com/docs/integrations/webhooks
//
//   INITIAL_PURCHASE / NON_RENEWING_PURCHASE / RENEWAL / SUBSCRIPTION_EXTENDED with
//               'premium' -> access until the store's end date (or the plan's months)
//   refund (CUSTOMER_SUPPORT) / EXPIRATION -> takes back / stops THAT purchase only
//   TRANSFER -> moves the senders' Play purchases, with their end dates, to the first
//               (existing) receiver; otherwise a restore onto a second account followed
//               by a refund would leave the first account premium for free
//   a purchase of unknown length, or a refund that names no purchase -> 200, kept with a
//               review_reason, never granted
//   anonymous ids ($RCAnonymousID:...), unknown users, other types -> 200, logged
//   non-PRODUCTION events -> ignored unless REVENUECAT_ALLOW_SANDBOX === 'true'
// Every verified event is recorded in payment_events as a MINIMAL record (no user
// ids, aliases or subscriber attributes); event.id is the idempotency key. A
// failed write leaves the event unprocessed and answers 500 so RevenueCat retries;
// each purchase is one row recomputed into one end date (081), so repeated, late and
// out-of-order events end up the same.
//
// Not gated by PAYMENTS_ENABLED: a purchase that did happen is always honoured;
// without REVENUECAT_WEBHOOK_AUTH nothing is accepted.

const NO_STORE = { 'Cache-Control': 'no-store' }
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE })

function amountCentavos(e: Record<string, unknown>): number | null {
  const v = e.price_in_purchased_currency
  return e.currency === 'PHP' && typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 100) : null
}

export async function POST(req: NextRequest) {
  const expected = process.env.REVENUECAT_WEBHOOK_AUTH
  if (!expected) {
    console.error('[payments/revenuecat] REVENUECAT_WEBHOOK_AUTH is not set')
    return json({ error: 'not_configured' }, 500)
  }
  if (!safeEqual(req.headers.get('authorization') ?? '', expected)) return json({ error: 'unauthorized' }, 401)

  let body: { event?: Record<string, unknown> }
  try {
    body = JSON.parse(await req.text())
  } catch {
    return json({ error: 'bad_request' }, 400)
  }
  const event = body && typeof body.event === 'object' && body.event ? body.event : null
  const eventId = event && typeof event.id === 'string' && event.id ? event.id : null
  if (!event || !eventId) return json({ error: 'bad_request' }, 400)
  const type = typeof event.type === 'string' ? event.type : 'UNKNOWN'

  let db: ReturnType<typeof createServerClient>
  try {
    db = createServerClient()
  } catch (err) {
    console.error('[payments/revenuecat] client init failed:', err)
    return json({ error: 'not_configured' }, 500)
  }

  let decision: RevenueCatDecision = classifyRevenueCatEvent(event, {
    allowSandbox: process.env.REVENUECAT_ALLOW_SANDBOX === 'true',
  })
  try {
    if (decision.kind === 'transfer') {
      // Deleted accounts have no purchases left to move, and cannot receive any.
      const known = async (ids: string[]) => {
        const out: string[] = []
        for (const id of ids) if (await userExists(db, id)) out.push(id)
        return out
      }
      decision = { ...decision, from: await known(decision.from), to: await known(decision.to) }
    } else if (decision.kind !== 'ignore' && !(await userExists(db, decision.userId))) {
      decision = { kind: 'ignore', reason: 'no such user' }
    }
  } catch (err) {
    console.error('[payments/revenuecat] user lookup failed:', err)
    return json({ error: 'server_error' }, 500)
  }

  const linkedUser =
    decision.kind === 'ignore' ? null
    : decision.kind === 'transfer' ? decision.to[0] ?? null
    : decision.userId

  try {
    const recorded = await recordEvent(db, {
      id: eventId,
      provider: 'revenuecat',
      user_id: linkedUser,
      type,
      amount_centavos: amountCentavos(event),
      payload: { ...minimalRevenueCatPayload(event), ...(decision.kind === 'review' ? { review_reason: decision.reason } : {}) },
    })
    if (recorded === 'duplicate') return json({ received: true, duplicate: true })
  } catch (err) {
    console.error('[payments/revenuecat] could not record event:', err)
    return json({ error: 'server_error' }, 500)
  }

  if (decision.kind === 'ignore' || decision.kind === 'review') {
    if (decision.kind === 'review') console.error('[payments/revenuecat] not applied; needs manual review:', decision.reason, type, eventId)
    else console.warn('[payments/revenuecat] ignored', type, eventId, decision.reason)
    try {
      await markProcessed(db, eventId)
    } catch (err) {
      console.error('[payments/revenuecat] could not mark event processed:', err)
      return json({ error: 'server_error' }, 500)
    }
    return json(decision.kind === 'review' ? { received: true, granted: false } : { received: true, ignored: true })
  }

  try {
    if (decision.kind === 'purchase') {
      const { kind: _, ...purchase } = decision
      await applyPurchase(db, { ...purchase, provider: 'play' })
    } else if (decision.kind === 'end') {
      await endPlayPurchase(db, decision)
    } else {
      const moved = await transferPlayPurchases(db, decision.from, decision.to[0] ?? null, decision.at)
      // The event does not name the purchase, so one we never recorded cannot be granted.
      if (moved === 0) console.error('[payments/revenuecat] TRANSFER moved nothing; needs manual review', eventId)
    }
    console.info('[payments/revenuecat] applied', type, eventId)
    await markProcessed(db, eventId)
  } catch (err) {
    console.error('[payments/revenuecat] entitlement write failed:', err)
    return json({ error: 'server_error' }, 500)
  }

  return json({ received: true })
}
