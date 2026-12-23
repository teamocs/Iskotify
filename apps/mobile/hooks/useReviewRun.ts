import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { NavigationContext } from '@react-navigation/native'
import { scheduleReview, type Grade, type SrsCardState } from '../utils/srs'
import { reviewQueue } from '../utils/reviewQueue'
import { useRecordSrs, useSrsStates, type SrsPrior } from './useRecordSrs'
import { useRecordProgress } from './useRecordProgress'
import { useRecordSession } from './useRecordSession'
import { selection, success } from '../lib/haptics'

export interface GradedCard {
  id: string
  grade: Grade
  at: number
  /** The card had been graded earlier in this run (it came back after Again). */
  repeat: boolean
  /** The schedule this grade gave the card. */
  after: SrsCardState
}

/**
 * Owner decision 2026-10-13: only Good and Easy count as a correct answer
 * (progress, the session score, the SRS correct flag). Hard is still a pass
 * for scheduling: it is just not counted as knowing the card.
 */
export function gradeIsCorrect(g: Grade): boolean {
  return g === 'good' || g === 'easy'
}

function warn(label: string) {
  return (err: unknown) => console.warn(`[useReviewRun] ${label} failed:`, err)
}

/**
 * One self-graded review: which card is up, what was graded, and saving it.
 *
 * A card graded Again comes back later in the same run. Its first grade is
 * the one that counts for progress and the score; every grade moves its
 * schedule. The last grade can be undone until the run is saved.
 *
 * Saving is best-effort and never blocks: each grade schedules its card at
 * once; progress and one session row are written on finishing, or on leaving
 * with at least one card graded.
 */
export function useReviewRun(ids: string[], deckId: string) {
  const { recordSrs, restoreSrs } = useRecordSrs()
  const { recordProgress } = useRecordProgress()
  const { recordSession } = useRecordSession()
  const { states, loaded } = useSrsStates(ids)

  const [graded, setGraded] = useState<GradedCard[]>([])
  // Grades already written to progress (the app went to the background): these stay.
  const [kept, setKept] = useState(0)

  const queue = useMemo(() => reviewQueue(ids, graded.map(g => g.grade)), [ids, graded])
  const index = graded.length
  const currentId = queue[index]

  // Read by the leave handlers, which outlive a render.
  const gradedRef = useRef<GradedCard[]>([])
  const [startedAt] = useState(() => Date.now())
  const shownAtRef = useRef(startedAt)
  const flushedRef = useRef(0)
  const sessionRef = useRef(false)
  // Schedule writes run one after another, so an undo always follows its grade.
  const writesRef = useRef<Promise<unknown> | null>(null)
  // What each grade replaced, newest last.
  const priorsRef = useRef<Promise<SrsPrior[]>[]>([])

  function stateOf(id: string): SrsCardState | null {
    return [...graded].reverse().find(g => g.id === id)?.after ?? states.get(id) ?? null
  }

  /**
   * Writes the first grades not yet in user_progress and, when `final`, the
   * run's one session row. Each card is written once and the session once,
   * whichever of finish / Exit / unmount / beforeRemove / background is first.
   */
  function save(list: GradedCard[], final: boolean) {
    const counted = list.filter(g => !g.repeat)
    const fresh = counted.slice(flushedRef.current)
    flushedRef.current = counted.length
    const writeSession = final && !sessionRef.current && counted.length > 0
    if (writeSession) sessionRef.current = true
    if (fresh.length === 0 && !writeSession) return
    void (async () => {
      // Progress first, then the session (its backup push should carry both).
      if (fresh.length > 0) {
        try {
          await recordProgress(fresh.map(g => ({ flashcardId: g.id, correct: gradeIsCorrect(g.grade), answeredAt: g.at })))
        } catch (err) { warn('recordProgress')(err) }
      }
      if (writeSession) {
        try {
          await recordSession({
            listingSlug: '',
            topicId: '',
            deckId,
            score: counted.filter(g => gradeIsCorrect(g.grade)).length,
            total: counted.length,
            startTime: startedAt,
            kind: 'flashcard',
          })
        } catch (err) { warn('recordSession')(err) }
      }
    })()
  }
  const saveRef = useRef(save)
  useEffect(() => { saveRef.current = save })

  // Leaving by any route saves: unmount (iOS swipe-back, Android back, a
  // router.back()), the navigator's beforeRemove (fires before the exit
  // animation), and the app going to the background (it may be killed there:
  // progress is flushed, the session waits for the run to end).
  const navigation = useContext(NavigationContext)
  // False alarm: addListener returns its own unsubscribe, and the effect returns it.
  // react-doctor-disable-next-line react-doctor/effect-needs-cleanup
  useEffect(() => {
    const unsubscribe = navigation?.addListener('beforeRemove', () => saveRef.current(gradedRef.current, true))
    return unsubscribe
  }, [navigation])
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next !== 'background') return
      saveRef.current(gradedRef.current, false)
      setKept(gradedRef.current.length)
    })
    return () => {
      sub?.remove?.()
      saveRef.current(gradedRef.current, true)
    }
  }, [])

  function change(next: GradedCard[]) {
    gradedRef.current = next
    setGraded(next)
    shownAtRef.current = Date.now()
  }

  function grade(g: Grade) {
    if (currentId === undefined) return
    const id = currentId
    const now = Date.now()
    const elapsedMs = now - shownAtRef.current
    const repeat = graded.some(x => x.id === id)
    const priors = (writesRef.current ?? Promise.resolve())
      .then(() => recordSrs([{ flashcardId: id, correct: gradeIsCorrect(g), elapsedMs, grade: g, relearn: repeat }]))
      .catch((err): SrsPrior[] => { warn('recordSrs')(err); return [] })
    priorsRef.current.push(priors)
    writesRef.current = priors

    const next = [...graded, { id, grade: g, at: now, repeat, after: scheduleReview(stateOf(id), g, now) }]
    change(next)
    if (next.length >= reviewQueue(ids, next.map(x => x.grade)).length) {
      success()
      save(next, true)
    } else {
      selection()
    }
  }

  /** Takes the last grade back: the card's schedule returns to what it was. */
  function undo() {
    if (graded.length <= kept) return
    const priors = priorsRef.current.pop()
    writesRef.current = (writesRef.current ?? Promise.resolve())
      .then(async () => restoreSrs((await priors) ?? []))
      .catch(warn('undo'))
    change(graded.slice(0, -1))
  }

  return {
    currentId, index, total: queue.length, graded, grade, undo,
    done: ids.length > 0 && index >= queue.length,
    canUndo: graded.length > kept,
    /** This card's stored schedule, or undefined until it has been read. */
    currentState: loaded && currentId !== undefined ? stateOf(currentId) : undefined,
    saveAndLeave: () => save(graded, true),
  }
}
