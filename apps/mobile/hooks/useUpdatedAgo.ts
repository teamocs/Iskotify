import { useSyncExternalStore } from 'react'
import { getSyncStatus, subscribeSyncStatus } from '../services/syncStatus'
import { updatedAgo } from '../utils/updatedAgo'

const RECHECK_MS = 30_000

function subscribe(changed: () => void): () => void {
  const off = subscribeSyncStatus(changed)
  const id = setInterval(changed, RECHECK_MS)
  return () => { off(); clearInterval(id) }
}

function read(): string | null {
  const { updatedAt } = getSyncStatus()
  return updatedAt === null ? null : updatedAgo(updatedAt, Date.now())
}

/** "Updated 2 min ago", or null when unknown. Re-renders only when the words change. */
export function useUpdatedAgo(): string | null {
  return useSyncExternalStore(subscribe, read, () => null)
}
