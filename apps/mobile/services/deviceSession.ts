// Who is signed in on this device, internet or not. supabase.auth.getSession()
// answers "nobody" when an access token (one hour) has run out and the server
// cannot be reached to renew it, after about 30 s of retries. The student did
// not sign out: the session is still saved here, so their own local screens
// stay open. A session the server REJECTS is removed by supabase-js and reads
// as signed out. This grants nothing on the server; every request there still
// needs a valid token.
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { isOffline } from '../utils/isOffline'
import { AUTH_STORAGE_KEY, authStorage, supabase } from './supabase'

export interface DeviceUser {
  id: string
  email?: string
  /** False when the server could not be asked: local data only for now. */
  live: boolean
}

async function readSavedUser(): Promise<DeviceUser | null> {
  try {
    const raw = await authStorage.getItem(AUTH_STORAGE_KEY)
    const saved = raw ? (JSON.parse(raw) as { refresh_token?: unknown; user?: { id?: unknown; email?: string } }) : null
    const id = saved?.user?.id
    return saved?.refresh_token && typeof id === 'string' ? { id, email: saved.user?.email, live: false } : null
  } catch {
    return null
  }
}

/** Longer than a normal renewal takes, far shorter than the retries. */
const WAIT_MS = 5000
/** The last answer never came: until one does, do not make every screen wait again. */
let unreachable = false

/** The signed-in student, or null. Throws only if the auth client does. */
export async function getDeviceUser(): Promise<DeviceUser | null> {
  // Skips the retries.
  if (isOffline()) return readSavedUser()
  const asking = supabase.auth.getSession()
  const saved = await readSavedUser()
  if (saved) {
    // Connected but without internet (no load left, a login page on the Wi-Fi) the browser still says "online".
    let timer: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<'late'>(resolve => { timer = setTimeout(() => resolve('late'), unreachable ? 300 : WAIT_MS) })
    const first = await Promise.race([asking, late]).finally(() => clearTimeout(timer))
    if (first === 'late') {
      unreachable = true
      asking.catch(() => undefined) // nobody is left to catch it
      return saved
    }
  }
  const { data, error } = await asking
  unreachable = false
  const user = data.session?.user
  if (user) return { id: user.id, email: user.email, live: true }
  return isAuthRetryableFetchError(error) ? readSavedUser() : null
}

/**
 * Signs this device out, internet or not. A normal sign-out keeps the session
 * here when the server cannot be told, which on a shared phone leaves the
 * account open for the next person.
 */
export async function signOutDevice(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), WAIT_MS) })
  const done = await Promise.race([supabase.auth.signOut(), late]).finally(() => clearTimeout(timer))
  if (!done || done.error) await supabase.auth.signOut({ scope: 'local' })
}

/**
 * The app opened without reaching the server: run `task` once it can. It keeps
 * asking, because supabase-js holds a failed renewal for a minute and the browser
 * may never say it was offline. Web only. Returns a cancel.
 */
export function whenBackOnline(task: () => void, everyMs = 20_000): () => void {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {}
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  const stop = () => {
    stopped = true
    clearTimeout(timer)
    window.removeEventListener('online', start)
  }
  let asking = false
  const ask = async () => {
    if (asking) return
    asking = true
    const user = await getDeviceUser().catch(() => null)
    asking = false
    if (stopped) return
    if (!user) return stop() // signed out meanwhile
    if (user.live) {
      stop()
      return task()
    }
    // Offline again: the next "online" event starts over.
    if (!isOffline()) timer = setTimeout(() => void ask(), everyMs)
  }
  function start() {
    clearTimeout(timer)
    void ask()
  }
  window.addEventListener('online', start)
  if (!isOffline()) start()
  return stop
}
