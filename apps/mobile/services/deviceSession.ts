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

/** The signed-in student, or null. Throws only if the auth client does. */
export async function getDeviceUser(): Promise<DeviceUser | null> {
  // Skips the retries.
  if (isOffline()) return readSavedUser()
  const { data, error } = await supabase.auth.getSession()
  const user = data.session?.user
  if (user) return { id: user.id, email: user.email, live: true }
  return isAuthRetryableFetchError(error) ? readSavedUser() : null
}

/**
 * The app opened without reaching the server: run `task` once it can. supabase-js
 * holds a failed renewal for a minute, so this asks a few times, then waits for
 * the browser's next "online" event. Web only. Returns a cancel.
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
  const ask = async (left: number) => {
    const user = await getDeviceUser().catch(() => null)
    if (stopped) return
    if (!user) return stop() // signed out meanwhile
    if (user.live) {
      stop()
      return task()
    }
    if (left > 0) timer = setTimeout(() => void ask(left - 1), everyMs)
  }
  function start() {
    clearTimeout(timer)
    void ask(5)
  }
  window.addEventListener('online', start)
  if (!isOffline()) start()
  return stop
}
