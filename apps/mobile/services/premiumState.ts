// Iskotify Full Access (P3): the one app-wide premium state.
//
// The ONLY source of truth is the server entitlement row for the signed-in
// student (services/entitlements.ts), which the Play (RevenueCat) and PayMongo
// webhooks write. RevenueCat is used to make and restore a purchase, never to
// decide access: its app_user_id is client-asserted. The last known row value
// is cached on this device (services/premiumCache.ts) so an offline student
// keeps access until its end date (utils/premiumLimits.ts resolvePremium).
// Refreshed on launch, when the app comes back to the foreground, after a
// purchase or restore, and (web) while /upgrade?status=success waits for the
// payment webhook. Behind EXPO_PUBLIC_PAYWALL_ENABLED: with the flag off this
// module does nothing and everyone has unlimited access.
import { AppState } from 'react-native'
import type { DrizzleClient } from '../db/client'
import { isPaywallEnabled, resolvePremium } from '../utils/premiumLimits'
import type { PlanId } from '@iskotify/utils/plans'
import { supabase } from './supabase'
import { getDeviceUser, type DeviceUser } from './deviceSession'
import { fetchEntitlement } from './entitlements'
import { readPremiumCache, writePremiumCache, clearPremiumCache } from './premiumCache'
import { configureStore, storeLogIn, storeLogOut, purchaseFullAccess, restoreFullAccess, type PurchaseOutcome } from './premium'

export interface PremiumSnapshot {
  /** The paywall flag. Off: no limits and no upgrade UI anywhere. */
  enabled: boolean
  /** The signed-in student has Iskotify Full Access. */
  isPremium: boolean
  /** No limit applies: the flag is off or the student has Full Access. */
  unlimited: boolean
  /** The first answer (cache or server) is not in yet. */
  loading: boolean
  /** Epoch ms access ends, or ended when isPremium is false; null = no end date. */
  expiresAt: number | null
}

function initialSnapshot(): PremiumSnapshot {
  const enabled = isPaywallEnabled()
  return { enabled, isPremium: false, unlimited: !enabled, loading: enabled, expiresAt: null }
}

let snapshot: PremiumSnapshot = initialSnapshot()
const listeners = new Set<() => void>()
let boundDb: DrizzleClient | null = null
let inFlight: Promise<boolean> | null = null
/** Bumped on sign-out / account switch; a refresh started under an older value is dropped. */
let generation = 0

function set(next: Partial<PremiumSnapshot>): void {
  const merged = { ...snapshot, ...next }
  merged.unlimited = !merged.enabled || merged.isPremium
  if (merged.enabled === snapshot.enabled && merged.isPremium === snapshot.isPremium && merged.loading === snapshot.loading
    && merged.expiresAt === snapshot.expiresAt) return
  snapshot = merged
  for (const l of listeners) l()
}

let expiryTimer: ReturnType<typeof setTimeout> | null = null

/** Check again at the end date, so access also stops while the app stays open. `now` is the trusted time. */
function watchExpiry(now: number): void {
  if (expiryTimer) clearTimeout(expiryTimer)
  expiryTimer = null
  if (!snapshot.isPremium || snapshot.expiresAt === null) return
  // A timer holds at most 2^31-1 ms (24.8 days); an early check just sets the next one.
  const delay = Math.min(Math.max(snapshot.expiresAt - now, 1000), 2 ** 31 - 1)
  expiryTimer = setTimeout(() => void refreshPremium(), delay)
  ;(expiryTimer as { unref?: () => void }).unref?.()
}

export function getPremiumSnapshot(): PremiumSnapshot {
  return snapshot
}

export function subscribePremium(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

async function currentUser(): Promise<DeviceUser | null | undefined> {
  try {
    return await getDeviceUser()
  } catch (e) {
    console.warn('[premium] getSession failed:', e)
    return undefined // unknown: keep what we have
  }
}

async function doRefresh(db: DrizzleClient, gen: number): Promise<boolean> {
  // An account switch or sign-out (generation bump) while this check runs makes
  // its answer stale: it is dropped, never shown or cached for the next person.
  const stale = () => gen !== generation
  const cache = await readPremiumCache(db).catch(() => ({ premium: false, expiresAt: null, checkedAt: 0, userId: '' }))
  const user = await currentUser()
  const userId = user && user.id
  if (stale()) return snapshot.isPremium
  if (userId === undefined) {
    // Session unknown: the cache can't be matched to an account, so it grants nothing, but a
    // transient failure must not show a payer as free either. Stay as is (a first load stays
    // `loading`, which the gates fail open on); the next foreground/auth refresh settles it.
    // Only an end date that has passed still counts.
    if (snapshot.expiresAt !== null && snapshot.expiresAt <= Date.now()) set({ isPremium: false })
    return snapshot.isPremium
  }
  if (userId === null) {
    if (cache.premium) await clearPremiumCache(db).catch(e => console.warn('[premium] cache clear failed:', e))
    set({ isPremium: false, loading: false, expiresAt: null })
    watchExpiry(0)
    return false
  }
  // The cache counts only for the account it was written for, and only until its end date.
  // A clock behind the last known time was set back: that known time counts instead.
  const own = cache.userId === userId
  // Never checked for this account, and no answer to be had: still unknown, not "free".
  if (!user?.live && !own) return snapshot.isPremium
  const deviceNow = Math.max(Date.now(), own ? cache.checkedAt : 0)
  const cached = own && cache.premium && (cache.expiresAt === null || cache.expiresAt > deviceNow)
  // Show cached access straight away; the network answer follows. No cached access is
  // not an answer yet (a payer on a new browser has none): stay loading for the row.
  if (snapshot.loading && cached) set({ isPremium: true, loading: false, expiresAt: cache.expiresAt })
  // RevenueCat follows the signed-in Supabase account (purchases are attributed to it).
  // Not awaited before the row: a slow store must not delay the answer.
  const login = storeLogIn(userId).catch(e => console.warn('[premium] store login failed:', e))
  // Without a live session the server would answer as if to a stranger ("no access"): the cache decides.
  const row = user?.live ? await fetchEntitlement(userId) : null
  if (stale()) return snapshot.isPremium
  const premium = resolvePremium({ signedIn: true, row: row && row.premium, cached })
  const expiresAt = row ? row.expiresAt : own ? cache.expiresAt : null
  if (row !== null) {
    // Stamped with its account: even if a switch lands mid-write, no one else trusts it.
    await writePremiumCache(db, premium, userId, row.now, expiresAt).catch(e => console.warn('[premium] cache write failed:', e))
  } else if (own && cache.expiresAt !== null && deviceNow > cache.checkedAt) {
    await writePremiumCache(db, cache.premium, userId, deviceNow, cache.expiresAt).catch(e => console.warn('[premium] cache write failed:', e))
  }
  if (stale()) return snapshot.isPremium
  set({ isPremium: premium, loading: false, expiresAt })
  watchExpiry(row ? row.now : deviceNow)
  await login
  return premium
}

/**
 * Wait (briefly) for the first answer. A direct page load on web reaches the practice
 * gates before it is in; deciding then would hand every free student unlimited access.
 */
export function whenPremiumReady(timeoutMs = 5000): Promise<void> {
  if (!snapshot.loading) return Promise.resolve()
  return new Promise(resolve => {
    const done = () => { clearTimeout(timer); unsubscribe(); resolve() }
    const unsubscribe = subscribePremium(() => { if (!snapshot.loading) done() })
    const timer = setTimeout(done, timeoutMs)
  })
}

/** Re-check Full Access now. Concurrent calls share one check. */
export function refreshPremium(): Promise<boolean> {
  const db = boundDb
  if (!snapshot.enabled || !db) return Promise.resolve(snapshot.isPremium)
  if (!inFlight) {
    const p: Promise<boolean> = doRefresh(db, generation)
      .catch(e => { console.warn('[premium] refresh failed:', e); set({ loading: false }); return snapshot.isPremium })
      .finally(() => { if (inFlight === p) inFlight = null })
    inFlight = p
  }
  return inFlight
}

/** Drop the current account's state: any check in flight is now stale. */
function bumpGeneration(): void {
  generation++
  inFlight = null
}

/**
 * After a web payment PayMongo's webhook may land a few seconds after the
 * student is back: re-read until Full Access shows up or the attempts run out.
 */
export interface PollOptions {
  attempts?: number
  intervalMs?: number
  /** Aborted when the waiting screen closes: the polling stops at the next step. */
  signal?: AbortSignal
  /** Adding time to running access: only an end date later than this one (or none) counts. */
  beyond?: number | null
}

export async function pollPremium(opts: PollOptions = {}): Promise<boolean> {
  const attempts = opts.attempts ?? 6
  const intervalMs = opts.intervalMs ?? 2500
  const stopped = () => !!opts.signal?.aborted
  for (let i = 0; i < attempts; i++) {
    if (stopped()) return false
    if (i > 0 && intervalMs > 0) await new Promise(r => setTimeout(r, intervalMs))
    if (stopped()) return false
    const end = (await refreshPremium()) ? snapshot.expiresAt : undefined
    if (end === null || (end !== undefined && end > (opts.beyond ?? 0))) return true
  }
  return false
}

/**
 * A Play purchase or restore went through: wait for the webhook to write the
 * entitlement row (it can lag a few seconds). 'confirmed' once the row says
 * Full Access; 'pending' if it has not arrived after ~30 s (the screen then
 * says it may take a minute and offers a refresh). Never grants access itself.
 */
export async function confirmPurchase(opts: PollOptions = {}): Promise<'confirmed' | 'pending'> {
  const ok = await pollPremium({ ...opts, attempts: opts.attempts ?? 12 })
  return ok ? 'confirmed' : 'pending'
}

/**
 * Sign-out, account delete or reset: RevenueCat forgets the account and this
 * device starts free (the next person's own check decides). Never throws.
 */
export async function signOutPremium(db?: DrizzleClient | null): Promise<void> {
  bumpGeneration()
  try { await storeLogOut() } catch (e) { console.warn('[premium] store logout failed:', e) }
  const target = db ?? boundDb
  if (target) await clearPremiumCache(target).catch(e => console.warn('[premium] cache clear failed:', e))
  if (snapshot.enabled) set({ isPremium: false, loading: false, expiresAt: null })
  watchExpiry(0)
}

/**
 * Account switch (services/sync.ts reconcileAccountOwner): the cache row was
 * already reset there; drop the previous person's state in memory and check
 * the new account. No RevenueCat logOut here: the refresh logs the new account
 * in, which switches the store identity directly (a logOut racing it could
 * leave the store anonymous).
 */
export function forgetPremiumState(): void {
  if (!snapshot.enabled) return
  bumpGeneration()
  set({ isPremium: false, expiresAt: null })
  watchExpiry(0)
  void refreshPremium()
}

/** Buy one plan of Full Access as the signed-in student (the id comes from the Supabase session only). */
export async function buyFullAccess(plan: PlanId): Promise<PurchaseOutcome> {
  const userId = (await currentUser())?.id
  if (!userId) return { status: 'signed_out' }
  return purchaseFullAccess(userId, plan)
}

/** Restore a store purchase for the signed-in student (Supabase session id only). */
export async function restoreFullAccessForUser(): Promise<PurchaseOutcome> {
  const userId = (await currentUser())?.id
  if (!userId) return { status: 'signed_out' }
  return restoreFullAccess(userId)
}

/**
 * Start Full Access for this app run: configure the store, show the cached
 * state, check online, and keep it fresh on foreground and on auth changes.
 * Returns a cleanup. No-op with the flag off.
 */
export async function initPremium(db: DrizzleClient): Promise<() => void> {
  if (!isPaywallEnabled()) {
    set({ enabled: false, loading: false })
    return () => {}
  }
  set({ enabled: true })
  boundDb = db
  configureStore()

  const appState = AppState.addEventListener('change', (s) => { if (s === 'active') void refreshPremium() })
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    // Deferred: supabase-js must not be called back into from inside this callback.
    setTimeout(() => {
      if (event === 'SIGNED_OUT') void signOutPremium(db)
      else if (session && (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED')) void refreshPremium()
    }, 0)
  })

  await refreshPremium()
  return () => {
    appState.remove()
    subscription.unsubscribe()
  }
}

export function _resetPremiumForTests(): void {
  if (expiryTimer) clearTimeout(expiryTimer)
  expiryTimer = null
  snapshot = initialSnapshot()
  listeners.clear()
  boundDb = null
  inFlight = null
  generation = 0
}
