import { supabase } from './supabase'

/**
 * Ask Postgres for its UTC clock (migration 080 `server_now()`), so a wrong device
 * clock cannot decide what is current: the sync cursor (services/sync.ts) and the end
 * of Full Access (services/entitlements.ts). Falls back to `Date.now()` if offline or
 * before migration 080 is applied.
 */
export async function fetchServerNowMs(): Promise<number> {
  try {
    const rpc = (supabase as unknown as { rpc?: (fn: string) => PromiseLike<{ data?: unknown; error?: unknown }> }).rpc
    if (typeof rpc === 'function') {
      const { data, error } = await rpc.call(supabase, 'server_now')
      if (!error && typeof data === 'number' && Number.isFinite(data) && data > 0) {
        return data
      }
    }
  } catch { /* fall back to device clock */ }
  return Date.now()
}
