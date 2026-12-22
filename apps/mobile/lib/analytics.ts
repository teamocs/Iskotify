// Analytics — WEB + default implementation (posthog-js).
//
// Platform resolution: native builds use `analytics.native.ts` (posthog-react-
// native); web + the TypeScript type source use THIS file. The two files expose
// an identical API. Everything is:
//   • consent-gated — nothing is initialised or sent until setAnalyticsConsent(true)
//     (RA 10173: minors opt in, adults may opt out; services/analyticsConsent.ts
//     derives the value from the stored choice and age band). Switching it off
//     opts the SDK out, turns autocapture off and forgets the identity;
//   • env-gated — a no-op unless EXPO_PUBLIC_POSTHOG_KEY is set, so the app runs
//     exactly as before until you wire a key (mirrors the Resend pattern);
//   • crash-safe — every call is wrapped so analytics can never break the app.
//   • loaded on demand — posthog-js is a tenth of the web bundle, so it is only
//     downloaded once analytics is allowed. Calls made meanwhile wait in memory.
import type { PostHog } from 'posthog-js'
import { loadPosthog } from './loadPosthog'

type Props = Record<string, unknown>

const KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY
const HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com'

let posthog: PostHog | null = null // set once started
let loading = false
let allowed = false
// Calls made between consent and the SDK arriving. Dropped if consent is withdrawn.
let waiting: ((ph: PostHog) => void)[] = []
// An account id seen while analytics is not allowed. Held in memory only and
// sent after consent; never persisted and never sent without it.
let heldId: string | null = null

// The SDK keeps its identity in this browser. Switching analytics off before the
// SDK has arrived cannot clear that, so the clear is owed to the next start, even
// after a reload; otherwise the next student would be counted as the last one.
const FORGET_KEY = 'iskotify:analytics-forget'
function oweForget(owed: boolean): void {
  try {
    if (owed) window.localStorage.setItem(FORGET_KEY, '1')
    else window.localStorage.removeItem(FORGET_KEY)
  } catch { /* no storage: the SDK kept nothing either */ }
}
function owesForget(): boolean {
  try { return window.localStorage.getItem(FORGET_KEY) === '1' } catch { return false }
}

export function initAnalytics(): void {
  if (posthog || loading || !KEY || !allowed) return
  if (typeof window === 'undefined') return // SSR / non-browser — never init
  loading = true
  loadPosthog()
    .then((ph) => {
      if (!allowed) return // withdrawn while it was downloading: never init
      ph.init(KEY, {
        api_host: HOST,
        capture_pageview: false,  // sent manually via screenView() on route change
        autocapture: false,       // off: DOM click capture leaks $el_text (names, emails, income/IP labels)
        persistence: 'localStorage+cookie',
        person_profiles: 'identified_only',
      })
      posthog = ph
      if (owesForget()) { ph.reset(); oweForget(false) }
      // A previous session may have persisted an opt-out; consent is on now.
      ph.opt_in_capturing()
      if (heldId) ph.identify(heldId)
      const queued = waiting
      waiting = []
      for (const call of queued) call(ph)
    })
    .catch(() => { /* analytics must never crash the app; the next consent check retries */ })
    .finally(() => { loading = false })
}

/** Runs now, or once the SDK has arrived. Nothing waits without consent. */
function send(call: (ph: PostHog) => void): void {
  try {
    if (!allowed || !KEY) return
    if (posthog) call(posthog)
    else if (waiting.length < 50) waiting.push(call)
  } catch { /* noop */ }
}

/**
 * Apply the student's analytics consent. true starts (or resumes) analytics;
 * false stops it immediately: SDK opt-out, autocapture off, identity dropped.
 */
export function setAnalyticsConsent(next: boolean): void {
  try {
    if (next) {
      if (allowed && posthog) return // already on: re-applying sends nothing new
      allowed = true
      if (!posthog) { initAnalytics(); return }
      posthog.opt_in_capturing()
      posthog.set_config({ autocapture: false })
      if (heldId) posthog.identify(heldId)
    } else {
      allowed = false
      heldId = null
      waiting = []
      if (posthog) {
        posthog.opt_out_capturing()
        posthog.set_config({ autocapture: false })
        posthog.reset()
      } else if (KEY) {
        oweForget(true)
      }
    }
  } catch { /* noop */ }
}

export function capture(event: string, props?: Props): void {
  send(ph => ph.capture(event, props))
}

/**
 * Ties later events to a signed-in account by its ID ONLY. Deliberately takes no
 * properties: no email, name or other personal data may reach PostHog (the
 * privacy policy promises this; lib/__tests__/analyticsIdentity.test.ts guards it).
 * Until analytics is allowed the id is only held in memory.
 */
export function identifyUser(distinctId: string): void {
  heldId = distinctId
  try { if (allowed) posthog?.identify(distinctId) } catch { /* noop */ }
}

export function screenView(name: string, props?: Props): void {
  send(ph => ph.capture('$pageview', { $screen_name: name, ...props }))
}

/**
 * Sign-out, account switch or a data reset: forget the identity AND switch
 * analytics off. The next person on this device is asked afresh, so nothing is
 * sent (and an id is only held) until their own stored consent is applied.
 */
export function resetAnalytics(): void {
  setAnalyticsConsent(false)
}

/** True once a key is configured (whether or not consent has been given). */
export const ANALYTICS_ENABLED = !!KEY
