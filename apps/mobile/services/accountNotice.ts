/**
 * A one-shot message handed to the next signed-out screen (landing on native,
 * sign-in on web). Deleting an account sends the student there, so the screen
 * says why they are back at the start. Module state, not a route param: it is
 * read once and cleared, and survives the replace() on every platform.
 */
export const ACCOUNT_DELETED_NOTICE = 'Your account was deleted.'

const STORAGE_KEY = 'iskotify_account_notice'
let pending: string | null = null

export function setAccountNotice(message: string): void {
  pending = message
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(STORAGE_KEY, message)
  } catch { /* private mode / non-browser */ }
}

/** Returns the pending message once, then clears it. */
export function takeAccountNotice(): string | null {
  let message = pending
  pending = null
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (!message) message = sessionStorage.getItem(STORAGE_KEY)
      sessionStorage.removeItem(STORAGE_KEY)
    }
  } catch { /* ignore */ }
  return message
}
