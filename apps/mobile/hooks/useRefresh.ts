import { useCallback, useRef, useState } from 'react'
import { useDb } from './useDb'
import { syncOnLaunch } from '../services/sync'
import { getSyncStatus, subscribeSyncStatus } from '../services/syncStatus'

/** A weak connection can hold a sync for half a minute: the spinner lets go sooner. */
export const MAX_SPIN_MS = 10_000

/** Resolves when the sync already running (launch, a retry) has ended. */
function syncEnded(): Promise<void> {
  return new Promise(resolve => {
    const off = subscribeSyncStatus(() => {
      if (getSyncStatus().isSyncing) return
      off()
      resolve()
    })
  })
}

/**
 * Pull to refresh and the web Refresh button, the same everywhere: re-read this
 * screen from the device (`reload`), update from the server, then re-read it.
 * Past MAX_SPIN_MS the spinner stops, and the screen still updates when the
 * sync lands.
 */
export function useRefresh(reload: () => unknown): { refreshing: boolean; refresh: () => Promise<void> } {
  const db = useDb()
  const [refreshing, setRefreshing] = useState(false)
  const busy = useRef(false)
  const refresh = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    setRefreshing(true)
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await reload()
      const updated = (getSyncStatus().isSyncing ? syncEnded() : syncOnLaunch(db))
        .then(() => reload())
        .catch(e => console.warn('[useRefresh] update failed:', e))
      await Promise.race([updated, new Promise(resolve => { timer = setTimeout(resolve, MAX_SPIN_MS) })])
    } catch (e) {
      console.warn('[useRefresh] failed:', e)
    } finally {
      clearTimeout(timer)
      busy.current = false
      setRefreshing(false)
    }
  }, [db, reload])
  return { refreshing, refresh }
}
