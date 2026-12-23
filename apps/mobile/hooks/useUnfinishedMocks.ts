import { useCallback, useRef, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { useDb } from './useDb'
import { cachedQuery } from '../services/queryCache'
import { listRunnableBlueprints } from '../services/examBlueprints'
import { listUnfinishedExams, type UnfinishedExam } from '../services/examRuns'
import { pickResumeMock, type ResumeMock } from '../utils/todayNextStep'

interface UnfinishedMocks {
  /** Saved runs of mocks that can still be opened, by exam slug. */
  runs: ReadonlyMap<string, UnfinishedExam>
  /** The one to go back to first; undefined until the first read. */
  resume: ResumeMock | null | undefined
}

const NONE: ReadonlyMap<string, UnfinishedExam> = new Map()

/** Mock exams left unfinished, read again each time the screen is opened. */
export function useUnfinishedMocks(): UnfinishedMocks & { refresh: () => Promise<void> } {
  const db = useDb()
  const [state, setState] = useState<UnfinishedMocks>({ runs: NONE, resume: undefined })
  const readRef = useRef(0)

  const refresh = useCallback(async () => {
    const read = ++readRef.current
    let next: UnfinishedMocks = { runs: NONE, resume: null }
    try {
      const saved = await listUnfinishedExams(db, Date.now())
      if (saved.size > 0) {
        const mocks = await cachedQuery('practice:blueprints:list', 30_000, () => listRunnableBlueprints(db))
        const names = new Map(mocks.map(b => [b.slug, b.acronym]))
        const runs = new Map([...saved].filter(([slug]) => names.has(slug)))
        next = { runs, resume: pickResumeMock(runs, names) }
      }
    } catch (e) {
      console.warn('[useUnfinishedMocks] read failed:', e)
    }
    if (read === readRef.current) setState(next)
  }, [db])

  useFocusEffect(useCallback(() => {
    void refresh()
    return () => { readRef.current += 1 }
  }, [refresh]))

  return { ...state, refresh }
}
