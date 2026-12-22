import type { createServerClient } from '@iskotify/utils'
import { isUuid } from './entitlementRules'

// Database side of the payment webhooks (migrations 067 and 081), over the service-role
// client. Every function throws on a database error so the route can answer 500
// and let the provider retry.

type Db = ReturnType<typeof createServerClient>

export type PaymentEvent = {
  id: string
  provider: 'paymongo' | 'revenuecat' | 'mock'
  user_id: string | null
  type: string
  amount_centavos: number | null
  /** A minimal record (see minimalPaymongoPayload / minimalRevenueCatPayload), never the raw body. */
  payload: Record<string, unknown>
}

/**
 * Inserts the event. 'duplicate' only when its id was already recorded AND fully
 * processed (migration 071): a retry of an event whose processing failed or died
 * half-way must run again. Every purchase counts once (081), so that is safe.
 */
export async function recordEvent(db: Db, event: PaymentEvent): Promise<'recorded' | 'duplicate'> {
  const { error } = await db.from('payment_events').insert(event)
  if (!error) return 'recorded'
  if (error.code !== '23505') throw new Error(`payment_events insert failed: ${error.message}`)
  const { data, error: readError } = await db.from('payment_events').select('processed_at').eq('id', event.id).maybeSingle()
  if (readError) throw new Error(`payment_events lookup failed: ${readError.message}`)
  return data?.processed_at ? 'duplicate' : 'recorded'
}

/** Marks an event fully processed, after its entitlement writes: later replays are no-ops. */
export async function markProcessed(db: Db, id: string): Promise<void> {
  const { error } = await db.from('payment_events').update({ processed_at: new Date().toISOString() }).eq('id', id)
  if (error) throw new Error(`payment_events update failed: ${error.message}`)
}

/** True when `id` is a uuid of an existing auth user. */
export async function userExists(db: Db, id: unknown): Promise<boolean> {
  if (!isUuid(id)) return false
  const { data, error } = await db.auth.admin.getUserById(id)
  if (data?.user) return true
  if (error && (error as { status?: number }).status !== 404) throw new Error(`user lookup failed: ${error.message}`)
  return false
}

export type Purchase = {
  userId: string
  provider: 'paymongo' | 'play' | 'mock'
  /** The provider's own id of this purchase: it counts once, however often it is reported. */
  ref: string
  plan: string | null
  months: number | null
  /** When it was paid; null = now. */
  startsAt: string | null
  /** The store's end date, when it gives one; otherwise the months decide. */
  expiresAt: string | null
}

/**
 * Records a purchase and recomputes the account's end date in one step (081's
 * apply_purchase). Returns the new end date, or null when access has no end date.
 */
export async function applyPurchase(db: Db, p: Purchase): Promise<string | null> {
  const { data, error } = await db.rpc('apply_purchase', {
    p_uid: p.userId, p_provider: p.provider, p_ref: p.ref, p_plan: p.plan, p_months: p.months,
    p_starts_at: p.startsAt, p_expires_at: p.expiresAt,
  })
  if (error) throw new Error(`apply_purchase failed: ${error.message}`)
  return (data as string | null) ?? null
}

/** Takes back (refund) or stops (expiry) one Play purchase; everything else the account holds stays. */
export async function endPlayPurchase(
  db: Db, p: { userId: string; ref: string; refund: boolean; at: string | null; startsAt: string | null },
): Promise<void> {
  const { error } = await db.rpc('end_purchase', {
    p_provider: 'play', p_ref: p.ref, p_refund: p.refund, p_at: p.at, p_uid: p.userId, p_starts_at: p.startsAt,
  })
  if (error) throw new Error(`end_purchase failed: ${error.message}`)
}

/** Moves the senders' Play purchases to `to` (null: to nobody of ours). Returns how many moved. */
export async function transferPlayPurchases(db: Db, from: string[], to: string | null, at: string | null): Promise<number> {
  const { data, error } = await db.rpc('transfer_play_purchases', { p_from: from, p_to: to, p_at: at })
  if (error) throw new Error(`transfer_play_purchases failed: ${error.message}`)
  return Number(data ?? 0)
}
