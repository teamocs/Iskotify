import { useState, useCallback } from 'react'
import { useFocusEffect } from 'expo-router'
import { eq, asc, inArray } from 'drizzle-orm'
import { useDb } from './useDb'
import { focusListings, listings, tertiarySchools } from '../db/schema'
import { isSchoolFocusSlug, schoolIdFromFocusSlug } from '../utils/focusSlug'

// Re-export the school-focus slug helpers so existing importers keep working.
export { SCHOOL_FOCUS_PREFIX, schoolFocusSlug, isSchoolFocusSlug, schoolIdFromFocusSlug } from '../utils/focusSlug'
import { syncOnLaunch, schedulePushUserData } from '../services/sync'
import { invalidate } from '../services/queryCache'
import { scheduleWebPersist } from '../db/webPersist'
import { capture } from '../lib/analytics'

export interface FocusListing {
  slug: string
  priority: number
  addedAt: number
  title: string
  type: string
}

export function normalizePriorities(rows: FocusListing[]): FocusListing[] {
  return [...rows]
    .sort((a, b) => a.priority - b.priority)
    .map((r, i) => ({ ...r, priority: i + 1 }))
}

export function swapPriority(rows: FocusListing[], slug: string, direction: 'up' | 'down'): FocusListing[] {
  const idx = rows.findIndex(r => r.slug === slug)
  if (idx === -1) return rows
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1
  if (swapIdx < 0 || swapIdx >= rows.length) return rows
  const next = rows.map(r => ({ ...r }))
  const tmp = next[idx]!.priority
  next[idx]!.priority = next[swapIdx]!.priority
  next[swapIdx]!.priority = tmp
  return normalizePriorities(next)
}

export function useFocusListings() {
  const db = useDb()
  const [focusListingsList, setFocusListingsList] = useState<FocusListing[]>([])
  // True once the first read finished: an empty list before that means
  // "not read yet", not "no focus" (avoids focus-gated UI flicker).
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    try {
      const rows = await db
        .select({
          slug: focusListings.listingSlug,
          priority: focusListings.priority,
          addedAt: focusListings.addedAt,
          title: listings.title,
          type: listings.type,
        })
        .from(focusListings)
        .leftJoin(listings, eq(listings.slug, focusListings.listingSlug))
        .orderBy(asc(focusListings.priority))
      // Shown as #1, #2…: a restored backup numbers them from 0 (services/sync.ts).
      const mapped = rows.map((r, i) => ({
        slug: r.slug,
        priority: i + 1,
        addedAt: r.addedAt,
        title: r.title ?? r.slug,
        type: r.type ?? 'exam',
      }))
      // School-level focus entries ("school:<id>") have no listings row, so the
      // leftJoin left them bare — resolve the school name + tag type='school'.
      const schoolIds = mapped.filter(m => isSchoolFocusSlug(m.slug)).map(m => schoolIdFromFocusSlug(m.slug))
      if (schoolIds.length > 0) {
        const schoolRows = await db
          .select({ id: tertiarySchools.id, name: tertiarySchools.name, acronym: tertiarySchools.acronym })
          .from(tertiarySchools)
          .where(inArray(tertiarySchools.id, schoolIds))
        const byId = new Map(schoolRows.map(sr => [sr.id, sr]))
        for (const m of mapped) {
          if (isSchoolFocusSlug(m.slug)) {
            const sr = byId.get(schoolIdFromFocusSlug(m.slug))
            m.title = sr?.name ?? sr?.acronym ?? m.title
            m.type = 'school'
          }
        }
      }
      setFocusListingsList(mapped)
    } catch (err) {
      // A failed read must not leave focus-gated UI hidden forever: finish
      // loading with whatever we have (empty on a first read).
      console.warn('[useFocusListings] focus read failed:', err)
    }
    setLoaded(true)
  }, [db])

  const refresh = useCallback(async () => {
    // Pull fresh listings from Supabase; syncOnLaunch handles offline via try/catch internally
    await syncOnLaunch(db)
    // Then re-read local DB to surface the new rows
    await load()
  }, [db, load])

  useFocusEffect(useCallback(() => { void load() }, [load]))

  const addListing = useCallback(async (slug: string) => {
    // From the table, not this screen's list: two quick saves must not share a place.
    const rows = await db.select({ priority: focusListings.priority }).from(focusListings)
    const maxPriority = rows.reduce((m, r) => Math.max(m, r.priority), 0)
    await db.insert(focusListings)
      .values({ listingSlug: slug, priority: maxPriority + 1, addedAt: Date.now() })
      .onConflictDoNothing()
    capture('focus_added', { slug, priority: maxPriority + 1 })
    scheduleWebPersist()
    invalidate('home:')
    invalidate('practice:')
    invalidate('chat:')
    await load()
    schedulePushUserData(db)
  }, [db, load])

  const removeListing = useCallback(async (slug: string) => {
    await db.delete(focusListings).where(eq(focusListings.listingSlug, slug))
    capture('focus_removed', { slug })
    const remaining = focusListingsList.filter(r => r.slug !== slug)
    const normalized = normalizePriorities(remaining)
    await db.transaction(tx => {
      for (const r of normalized) {
        tx.update(focusListings).set({ priority: r.priority }).where(eq(focusListings.listingSlug, r.slug)).run()
      }
    })
    scheduleWebPersist()
    invalidate('home:')
    invalidate('practice:')
    invalidate('chat:')
    await load()
    schedulePushUserData(db)
  }, [db, load, focusListingsList])

  async function moveListing(slug: string, direction: 'up' | 'down') {
    const updated = swapPriority(focusListingsList, slug, direction)
    await db.transaction(tx => {
      for (const r of updated) {
        tx.update(focusListings).set({ priority: r.priority }).where(eq(focusListings.listingSlug, r.slug)).run()
      }
    })
    setFocusListingsList(updated)
    schedulePushUserData(db)
  }

  function isInFocus(slug: string): boolean {
    return focusListingsList.some(r => r.slug === slug)
  }

  function getPriority(slug: string): number | null {
    return focusListingsList.find(r => r.slug === slug)?.priority ?? null
  }

  return { focusListings: focusListingsList, loaded, addListing, removeListing, moveListing, isInFocus, getPriority, refresh }
}
