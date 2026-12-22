import React, { createContext, useMemo, useState, useEffect } from 'react'
import { Platform } from 'react-native'
import { useSQLiteContext } from 'expo-sqlite'
import { createDrizzleClient, type DrizzleClient } from './client'
import { registerWebPersist } from './webPersist'

// Re-export so callers can import from the canonical db entry point on native.
export { scheduleWebPersist, flushWebPersist, suspendWebPersist } from './webPersist'

export const DrizzleContext = createContext<DrizzleClient | null>(null)

// ── Native DrizzleProvider (unchanged behaviour) ─────────────────────────────

function NativeDrizzleProvider({ children }: { children: React.ReactNode }) {
  const rawDb = useSQLiteContext()
  const db = useMemo(() => createDrizzleClient(rawDb), [rawDb])
  return <DrizzleContext.Provider value={db}>{children}</DrizzleContext.Provider>
}

// ── Web DrizzleProvider ───────────────────────────────────────────────────────
// On web, SQLiteProvider / expo-sqlite are unavailable. We async-init the
// sql.js-based web database and expose the same DrizzleContext contract.
// The loading splash is shown until the db is ready (mirrors native behaviour
// where SQLiteProvider shows nothing until the DB file is open).

/** True the first time in this tab; `null` forgets it. False when the browser cannot remember. */
function reloadedFor(reason: string | null): boolean {
  try {
    const key = 'iskotify:reloaded-for'
    if (reason === null) { sessionStorage.removeItem(key); return false }
    if (sessionStorage.getItem(key)) return false
    sessionStorage.setItem(key, reason)
    return true
  } catch {
    return false
  }
}

function WebDrizzleProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DrizzleClient | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const { openWebDatabase, makeIndexedDbStore } = await import('./web/openWebDatabase')
        const handle = await openWebDatabase(makeIndexedDbStore())
        if (cancelled) return
        // Register the scheduler (+ finding #3's immediate flush + suspend for full wipes)
        // so services/hooks can call scheduleWebPersist()/flushWebPersist()/suspendWebPersist().
        registerWebPersist(handle.schedulePersist, handle.flush, handle.suspendPersist)
        setDb(handle.db as unknown as DrizzleClient)
        reloadedFor(null)
      } catch (err) {
        console.error('[DrizzleProvider] web db init failed:', err)
        // Most likely a deploy landed between this page and its scripts: the new page
        // has the new ones. Once per tab, so a lasting fault cannot loop.
        if (!cancelled && navigator.onLine !== false && reloadedFor('db')) window.location.reload()
      }
    })()
    return () => { cancelled = true }
  }, [])

  if (!db) {
    // Loading state — render nothing (the root layout's loading overlay is
    // already visible at this point, shown until appReady + fontsReady).
    return null
  }

  return <DrizzleContext.Provider value={db}>{children}</DrizzleContext.Provider>
}

// ── Public DrizzleProvider (auto-selects by Platform) ────────────────────────

export function DrizzleProvider({ children }: { children: React.ReactNode }) {
  if (Platform.OS === 'web') {
    return <WebDrizzleProvider>{children}</WebDrizzleProvider>
  }
  return <NativeDrizzleProvider>{children}</NativeDrizzleProvider>
}
