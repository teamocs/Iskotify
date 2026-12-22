// What a RevenueCat webhook event means for Full Access, as pure decisions. The
// rules for the end date (stacking, refunds, late events, access with no end date)
// are enforced atomically in SQL by migration 081. No I/O here.

import { planForPlayProduct } from '@iskotify/utils/plans'

/** The RevenueCat entitlement id that means Full Access. */
export const PREMIUM_ENTITLEMENT = 'premium'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(v: unknown): v is string {
  return typeof v === 'string' && UUID_RE.test(v)
}

export type RevenueCatDecision =
  | { kind: 'purchase'; userId: string; ref: string; plan: string | null; months: number | null; startsAt: string | null; expiresAt: string | null }
  /** refund: that purchase counts for nothing. Otherwise it stopped at `at`. */
  | { kind: 'end'; userId: string; ref: string; refund: boolean; at: string | null; startsAt: string | null }
  | { kind: 'transfer'; from: string[]; to: string[]; at: string | null }
  /** Real, but not something we can apply: recorded for a person to look at. */
  | { kind: 'review'; userId: string; reason: string }
  | { kind: 'ignore'; reason: string }

/** Supabase user ids in a RevenueCat id list (anonymous and other ids dropped), lower-cased, unique. */
function userIds(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  return [...new Set(v.filter(isUuid).map(id => id.toLowerCase()))]
}

/** RevenueCat times are unix ms. Null for anything a date cannot hold. */
function toIso(v: unknown): string | null {
  return typeof v === 'number' && v > 0 && v < 4e12 ? new Date(v).toISOString() : null
}

/** When the event happened, or null when unusable: a time beyond clock skew would block later events. */
function eventTime(e: Record<string, unknown>): string | null {
  const at = toIso(e.event_timestamp_ms)
  return at && Date.parse(at) < Date.now() + 10 * 60_000 ? at : null
}

/**
 * Maps a RevenueCat webhook `event` object to what it means for Full Access.
 * Only PRODUCTION events count unless `allowSandbox` (internal testing).
 * https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields
 */
export function classifyRevenueCatEvent(event: unknown, opts: { allowSandbox: boolean }): RevenueCatDecision {
  if (!event || typeof event !== 'object') return { kind: 'ignore', reason: 'malformed event' }
  const e = event as Record<string, unknown>
  const type = typeof e.type === 'string' ? e.type : ''

  // A prepaid top-up arrives as a new INITIAL_PURCHASE (or RENEWAL) with its own order id.
  const isPurchase = ['INITIAL_PURCHASE', 'NON_RENEWING_PURCHASE', 'RENEWAL', 'SUBSCRIPTION_EXTENDED'].includes(type)
  // A refund arrives as CANCELLATION with cancel_reason CUSTOMER_SUPPORT.
  const isRefund = (type === 'CANCELLATION' && e.cancel_reason === 'CUSTOMER_SUPPORT')
    || (type === 'EXPIRATION' && e.expiration_reason === 'CUSTOMER_SUPPORT')
  const isEnd = isRefund || type === 'EXPIRATION'
  const isTransfer = type === 'TRANSFER'
  if (!isPurchase && !isEnd && !isTransfer) return { kind: 'ignore', reason: `event type ${type || '(none)'} is log-only` }

  if (e.environment !== 'PRODUCTION' && !opts.allowSandbox) {
    return { kind: 'ignore', reason: `environment ${String(e.environment)} (sandbox not allowed)` }
  }

  // Our own promotional grant (after a web purchase) can echo back as an event.
  if (e.store === 'PROMOTIONAL') return { kind: 'ignore', reason: 'promotional entitlement (granted by this server)' }

  if (isTransfer) {
    // The only product is Full Access, so a transfer moves premium. If RevenueCat
    // names the entitlements, premium must be among them.
    if (Array.isArray(e.entitlement_ids) && !e.entitlement_ids.includes(PREMIUM_ENTITLEMENT)) {
      return { kind: 'ignore', reason: 'transfer does not involve premium' }
    }
    const from = userIds(e.transferred_from)
    const to = userIds(e.transferred_to)
    if (from.length === 0 && to.length === 0) return { kind: 'ignore', reason: 'transfer between non-Supabase ids' }
    return { kind: 'transfer', from, to, at: eventTime(e) }
  }

  const ids = Array.isArray(e.entitlement_ids) ? e.entitlement_ids : []
  if (!ids.includes(PREMIUM_ENTITLEMENT)) return { kind: 'ignore', reason: 'not the premium entitlement' }

  const appUserId = typeof e.app_user_id === 'string' ? e.app_user_id : ''
  if (appUserId.startsWith('$RCAnonymousID:')) return { kind: 'ignore', reason: 'anonymous RevenueCat user' }
  if (!isUuid(appUserId)) return { kind: 'ignore', reason: 'app_user_id is not a Supabase user id' }

  const userId = appUserId.toLowerCase()
  const at = eventTime(e)
  const startsAt = toIso(e.purchased_at_ms) ?? at
  const expiresAt = toIso(e.expiration_at_ms)
  const ref = typeof e.transaction_id === 'string' && e.transaction_id ? e.transaction_id : null

  if (isPurchase) {
    const plan = planForPlayProduct(e.product_id)
    if (!plan && !expiresAt) return { kind: 'review', userId, reason: 'purchase of unknown length (no plan, no end date)' }
    return { kind: 'purchase', userId, ref: ref ?? `event-${String(e.id)}`, plan: plan?.id ?? null, months: plan?.months ?? null, startsAt, expiresAt }
  }
  if (!ref) return { kind: 'review', userId, reason: `${isRefund ? 'refund' : 'expiry'} without a transaction id` }
  // An order replaced by a top-up, or taken back early, expires before its own end date.
  const endedAt = isRefund ? at : [at, expiresAt].filter(t => t !== null).sort()[0] ?? null
  return { kind: 'end', userId, ref, refund: isRefund, at: endedAt, startsAt }
}

const scalar = (v: unknown): string | number | null =>
  typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v)) ? v : null

/**
 * The purchase facts kept in payment_events.payload: never a user id, alias,
 * transfer id or subscriber attribute (names, emails, phones).
 */
export function minimalRevenueCatPayload(e: Record<string, unknown>) {
  return {
    event_id: scalar(e.id),
    type: scalar(e.type),
    environment: scalar(e.environment),
    store: scalar(e.store),
    product_id: scalar(e.product_id),
    transaction_id: scalar(e.transaction_id),
    original_transaction_id: scalar(e.original_transaction_id),
    purchased_at_ms: scalar(e.purchased_at_ms),
    expiration_at_ms: scalar(e.expiration_at_ms),
    amount: scalar(e.price_in_purchased_currency),
    currency: scalar(e.currency),
    cancel_reason: scalar(e.cancel_reason),
    expiration_reason: scalar(e.expiration_reason),
  }
}
