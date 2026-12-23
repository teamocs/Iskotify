import { useState, useCallback, useEffect, useRef } from 'react'
import { useFocusEffect } from 'expo-router'
import { useDb } from './useDb'
import { listings as listingsTable } from '../db/schema'
import { listRunnableBlueprints } from '../services/examBlueprints'
import { getListingMockBest } from '../services/homeAggregates'
import { cachedQuery, subscribe } from '../services/queryCache'

// ── Types ────────────────────────────────────────────────────────────────────

/** Exam-listing summary — enough for the FocusExamsFold's suggestion titles + picker. */
export interface ExamListingSummary {
  slug: string
  title: string
  examDate: number | null
}

export interface BlueprintInfo {
  acronym: string
  name: string
}

export interface HomeCatalog {
  examListings: ExamListingSummary[]
  /** Published blueprint slugs, in display order — used to sort the exam picker. */
  blueprintSlugs: string[]
  /** slug → { acronym, name } for blueprint-backed exams (authoritative acronym source). */
  blueprintInfo: Map<string, BlueprintInfo>
  /** listingSlug → best overall mock-exam % (services/homeAggregates.ts:getListingMockBest). */
  listingMockBest: Map<string, number>
  loaded: boolean
  /** The last load failed. */
  error: boolean
  refresh: () => Promise<void>
}

// ── Hook ─────────────────────────────────────────────────────────────────────

/**
 * useHomeCatalog — the "everything else" catalog Home's new sections need beyond
 * useHomeStats/usePracticeData: the exam listings, published blueprint metadata
 * and per-listing mock-exam bests.
 *
 * Cache keys are 'home:'-prefixed so useFocusListings.addListing's invalidate('home:')
 * and Home's pull-to-refresh both refresh this data too.
 */
export function useHomeCatalog(): HomeCatalog {
  const db = useDb()
  const [examListings, setExamListings] = useState<ExamListingSummary[]>([])
  const [blueprintSlugs, setBlueprintSlugs] = useState<string[]>([])
  const [blueprintInfo, setBlueprintInfo] = useState<Map<string, BlueprintInfo>>(new Map())
  const [listingMockBest, setListingMockBest] = useState<Map<string, number>>(new Map())
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)
  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true
    return () => { isMountedRef.current = false }
  }, [])

  const load = useCallback(async () => {
    try {
      const data = await cachedQuery('home:catalog', 30_000, async () => {
        const [rows, blueprints, mockBestRows] = await Promise.all([
          db.select({
            slug: listingsTable.slug, title: listingsTable.title, type: listingsTable.type, examDate: listingsTable.examDate,
          }).from(listingsTable),
          // Only exams that can actually run: an exam with no questions yet routes to its listing instead.
          listRunnableBlueprints(db),
          getListingMockBest(db),
        ])
        return { rows, blueprints, mockBestRows }
      })

      const exams = data.rows
        .filter(r => r.type === 'exam' && r.slug !== 'general-cet')
        .map(r => ({ slug: r.slug, title: r.title, examDate: r.examDate ?? null }))

      const bpSlugs = data.blueprints.map(b => b.slug)
      const bpInfo = new Map(data.blueprints.map(b => [b.slug, { acronym: b.acronym, name: b.name }]))

      const mockBest = new Map(data.mockBestRows.map(r => [r.listingSlug, r.bestPct]))
      if (!isMountedRef.current) return

      setExamListings(exams)
      setBlueprintSlugs(bpSlugs)
      setBlueprintInfo(bpInfo)
      setListingMockBest(mockBest)
      setError(false)
    } catch (e) {
      console.warn('[useHomeCatalog] load failed:', e)
      if (isMountedRef.current) setError(true)
    } finally {
      if (isMountedRef.current) setLoaded(true)
    }
  }, [db])

  useFocusEffect(useCallback(() => { void load() }, [load]))

  // Background cache refresh (e.g. after addListing invalidates 'home:') → reload.
  useEffect(() => {
    const unsub = subscribe('home:', () => { void load() })
    return unsub
  }, [load])

  return {
    examListings, blueprintSlugs, blueprintInfo, listingMockBest,
    loaded, error, refresh: load,
  }
}
