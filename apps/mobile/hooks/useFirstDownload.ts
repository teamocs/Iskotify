import { useEffect, useRef, useState } from 'react'
import { useDb } from './useDb'
import { cachedQuery, subscribe } from '../services/queryCache'
import { readQuestionBank, type QuestionBank } from '../services/questionBank'

const KEY = 'practice:question-bank'

/**
 * For a screen that found nothing to show (`empty`). A link can open it before
 * the content has downloaded, so nothing may only mean "not yet".
 *  - 'checking':    not known yet, show the loading page;
 *  - 'downloading': no sync has finished on this device, say so;
 *  - 'settled':     the content is here, and there really is none for this.
 * `reload` is called when more has arrived, and once at the start in case it
 * arrived while the screen was reading. Never twice for the same download. `waiting` is
 * false once the page has settled: refresh what it shows without a loading page.
 */
export function useFirstDownload(empty: boolean, reload: (waiting: boolean) => void): 'checking' | 'downloading' | 'settled' {
  const db = useDb()
  const [state, setState] = useState<'checking' | 'downloading' | 'settled'>('checking')
  const triedRef = useRef('')
  const settledRef = useRef(false)
  const reloadRef = useRef(reload)
  useEffect(() => { reloadRef.current = reload })

  useEffect(() => {
    if (!empty) return
    let alive = true
    const onBank = (bank: QuestionBank) => {
      if (!alive) return
      setState(bank.syncedAt > 0 ? 'settled' : 'downloading')
      const version = `${bank.size}:${bank.syncedAt}`
      if (bank.size === 0 || version === triedRef.current) return
      triedRef.current = version
      reloadRef.current(!settledRef.current)
      settledRef.current = bank.syncedAt > 0
    }
    const unsubscribe = subscribe(KEY, bank => onBank(bank as QuestionBank))
    // Only a cached key hears about a finished sync. Its own answer may be old,
    // so read again after it: a sync that ends in between is then never missed.
    cachedQuery(KEY, Infinity, () => readQuestionBank(db))
      .then(() => readQuestionBank(db))
      .then(onBank, e => {
        console.warn('[questionBank] could not be read:', e)
        if (alive) setState('settled')
      })
    return () => { alive = false; unsubscribe() }
  }, [db, empty])

  return state
}
