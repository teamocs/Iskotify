import { entitlementActive, type EntitlementRow, type PlanId } from '@iskotify/utils/plans'
import { fetchServerNowMs } from './serverClock'
import { supabase } from './supabase'

// Server side of Iskotify Full Access (P3). The agreed contract:
//  - public.entitlements(user_id PK, premium, source, granted_at, revoked_at,
//    updated_at, expires_at); a signed-in student can SELECT only their own row.
//    Access is on until expires_at (null = no end date).
//  - POST {admin}/api/payments/checkout {plan} with the student's access token →
//    200 {checkoutUrl} | 409 {error:'already_premium'} | 503 {error:'payments_disabled'}.

const ADMIN_BASE_URL = process.env.EXPO_PUBLIC_ADMIN_BASE_URL ?? 'https://iskotify.ph'
export const CHECKOUT_URL = `${ADMIN_BASE_URL}/api/payments/checkout`
export const MOCK_PAYMENT_URL = `${ADMIN_BASE_URL}/api/payments/mock`
const REQUEST_TIMEOUT_MS = 20000

export type Entitlement = {
  premium: boolean
  /** Epoch ms access ends, or ended; null = no end date (or no access to speak of). */
  expiresAt: number | null
  /** The time this was judged at: the server's when an end date was involved. */
  now: number
}

/**
 * Full Access per the server entitlement row (no row = none), judged by the server's
 * clock. Null when it could not be read (offline, server error), so the caller keeps
 * the last known state instead of locking a paying student out.
 */
export async function fetchEntitlement(userId: string): Promise<Entitlement | null> {
  try {
    const { data, error } = await supabase
      .from('entitlements')
      .select('premium, revoked_at, expires_at')
      .eq('user_id', userId)
      .maybeSingle()
    if (error) {
      console.warn('[entitlements] read failed:', error)
      return null
    }
    const row = data as EntitlementRow | null
    const end = row?.expires_at ? Date.parse(row.expires_at) : null
    const now = end === null ? Date.now() : await fetchServerNowMs()
    const premium = entitlementActive(row, now)
    // Taken back early (a refund): the date it would have ended says nothing any more.
    return { premium, expiresAt: premium || (end !== null && end <= now) ? end : null, now }
  } catch (e) {
    console.warn('[entitlements] read failed:', e)
    return null
  }
}

export type CheckoutResult =
  | { ok: true; checkoutUrl: string }
  | { ok: false; reason: 'signed_out' | 'already_premium' | 'payments_disabled' | 'network' | 'error' }

/** Ask the admin host for a PayMongo checkout session for one plan. The server sets the price. */
export async function requestCheckout(plan: PlanId): Promise<CheckoutResult> {
  let token: string | undefined
  try {
    const { data } = await supabase.auth.getSession()
    token = data.session?.access_token
  } catch (e) {
    console.warn('[entitlements] getSession failed:', e)
  }
  if (!token) return { ok: false, reason: 'signed_out' }

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch(CHECKOUT_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan }),
      signal: ctrl.signal,
    })
    let body: { checkoutUrl?: unknown; error?: unknown } = {}
    try { body = (await res.json()) as typeof body } catch { /* not JSON */ }
    if (res.ok) {
      const url = typeof body.checkoutUrl === 'string' ? body.checkoutUrl : ''
      // Only ever send the student to an https page, or to this app's own test checkout
      // (which is http only in local development).
      const own = typeof window !== 'undefined' ? window.location?.origin : undefined
      if (/^https:\/\//i.test(url) || (own && url.startsWith(`${own}/`))) return { ok: true, checkoutUrl: url }
      console.warn('[entitlements] checkout answered without a usable link')
      return { ok: false, reason: 'error' }
    }
    if (res.status === 401) return { ok: false, reason: 'signed_out' }
    if (res.status === 409 || body.error === 'already_premium') return { ok: false, reason: 'already_premium' }
    if (res.status === 503 || body.error === 'payments_disabled') return { ok: false, reason: 'payments_disabled' }
    console.warn('[entitlements] checkout failed:', res.status)
    return { ok: false, reason: 'error' }
  } catch (e) {
    console.warn('[entitlements] checkout request failed:', e)
    return { ok: false, reason: 'network' }
  } finally {
    clearTimeout(timer)
  }
}

/** The test checkout (admin accounts only; the server decides). True when it went through. */
export async function callMockPayment(body: { action: 'pay'; reference: string; plan: PlanId } | { action: 'reset' }): Promise<boolean> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS)
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) return false
    const res = await fetch(MOCK_PAYMENT_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
    if (!res.ok) console.warn('[entitlements] mock payment failed:', res.status)
    return res.ok
  } catch (e) {
    console.warn('[entitlements] mock payment request failed:', e)
    return false
  } finally {
    clearTimeout(timer)
  }
}
