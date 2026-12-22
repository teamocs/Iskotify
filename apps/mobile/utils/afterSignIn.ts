/**
 * The page a signed-out visitor asked for (web). The entry gate sends them to
 * sign-in; this remembers where they were going, so the form can say why they
 * are there and the student lands on that page afterwards. Kept for the tab
 * only, because Google sign-in leaves the site and comes back. Nothing is
 * remembered on native, where this storage does not exist.
 */
import type { Href } from 'expo-router'
import { webTitle } from './webTitle'

const KEY = 'iskotify:after-sign-in'
const NOT_DESTINATIONS = /^\/(auth|onboarding|landing|try|consent|mock-checkout)?(\/|$)/
// One student's own note: the next person to sign in on this browser must not be sent to it.
const PERSONAL = /^\/notes\/(?!(archive|trash|labels)$)/

const LABELS: [RegExp, (part: string) => string][] = [
  // An exam's address is its short name ("upcat"); a scholarship's is several words.
  [/^\/listings\/([^/]+)$/, slug => (/^[a-z]{3,8}$/.test(slug) ? slug.toUpperCase() : 'this exam or scholarship')],
  [/^\/schools\/course\/[^/]+$/, () => 'this list of universities'],
  [/^\/schools\/(?!course$)[^/]+$/, () => 'this school'],
  [/^\/career\/.+$/, () => 'this career page'],
  [/^\/subjects\/[^/]+$/, () => 'this subject'],
  [/^\/practice\/(?!exam$|mistakes$|due$).+$/, () => 'this practice'],
  // Old addresses that still redirect.
  [/^\/(listings|updates)$/, () => 'Explore'],
  [/^\/analytics$/, () => 'Progress'],
]

/** What to call a page in "Sign in to open …"; null for an address the app does not have. */
export function destinationLabel(path: string): string | null {
  const pathname = path.split(/[?#]/)[0]!.replace(/(.)\/+$/, '$1')
  if (!pathname.startsWith('/') || pathname.startsWith('//')) return null
  if (NOT_DESTINATIONS.test(pathname) || PERSONAL.test(pathname)) return null
  for (const [pattern, label] of LABELS) {
    const found = pattern.exec(pathname)
    if (found) return label(found[1] ?? '')
  }
  const title = webTitle(pathname)
  return title === 'Iskotify' ? null : title.replace(/ · Iskotify$/, '')
}

function stored(): Storage | null {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null }
}

export function rememberDestination(path: string): void {
  try {
    // Any other address clears an earlier one, so the form never names an old link.
    if (destinationLabel(path)) stored()?.setItem(KEY, path)
    else stored()?.removeItem(KEY)
  } catch { /* full or blocked: they land on Today */ }
}

export function peekDestination(): string | null {
  try {
    const path = stored()?.getItem(KEY) ?? null
    return path && destinationLabel(path) ? path : null
  } catch {
    return null
  }
}

/** Reads and forgets it: a destination is used once. */
export function takeDestination(): string | null {
  const path = peekDestination()
  try { stored()?.removeItem(KEY) } catch { /* nothing to forget */ }
  return path
}

/** Where to go once a student is in: the page they came for, or Today. */
export function openingPage(): Href {
  return (takeDestination() ?? '/(tabs)') as Href
}
