import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { goBackOr } from '../../components/explore/DetailTopBar'
import { and, eq } from 'drizzle-orm'
import { useDb } from '../../hooks/useDb'
import { useFirstDownload } from '../../hooks/useFirstDownload'
import { flashcards as flashcardsTable, topics } from '../../db/schema'
import { buildQuizQuestions, safeParseOptions, type RawCard } from '../../utils/mcDistractors'
import { prefetchSessionImages } from '../../utils/prefetchQuestionImages'
import { parseAiOptions } from '../../utils/parseAiOptions'
import { pickQuestions, dedupeByStem } from '../../utils/flashcardExam'
import { getDueFlashcards } from '../../services/srsAggregates'
import { lastSeenOrEmpty } from '../../services/questionHistory'
import { FlashcardExam } from '../../components/practice/FlashcardExam'
import { FlashcardModeChooser } from '../../components/practice/SessionChooser'
import { SessionDownloading, SessionEmpty, SessionError, SessionLoading } from '../../components/practice/SessionStates'

// ── Types ─────────────────────────────────────────────────────────────────────

type Phase = 'loading' | 'chooser' | 'exam' | 'empty' | 'error'

// ── Helpers ───────────────────────────────────────────────────────────────────

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = a[i] as T; a[i] = a[j] as T; a[j] = tmp
  }
  return a
}

// ── Screen ────────────────────────────────────────────────────────────────────

export default function QuizScreen() {
  const { topicId, listingSlug } = useLocalSearchParams<{ topicId: string; listingSlug?: string }>()
  const db = useDb()

  const [topicName, setTopicName] = useState('')
  const [allQuestions, setAllQuestions] = useState<ReturnType<typeof buildQuizQuestions>>([])
  const [phase, setPhase] = useState<Phase>('loading')
  const [instant, setInstant] = useState(true)
  const [examQuestions, setExamQuestions] = useState<ReturnType<typeof buildQuizQuestions>>([])
  // Task H: due-today option — flashcardId → dueAt for cards in this topic that are due now.
  const [dueAtById, setDueAtById] = useState<Record<string, number>>({})
  // P4: when each card was last served, read once per load; the quick quiz deals
  // never-seen cards first (history only improves the mix, never blocks it).
  const seenRef = useRef<Map<string, number>>(new Map())

  // Task H bugfix: dedupedQuestions/dueQuestions are the SAME deduped-by-stem
  // pool pickQuestions itself would produce — every count shown below is that
  // pool's .length (not the pre-dedup allQuestions.length), and the "Due
  // today" button hands the exam this exact dueQuestions array rather than
  // recomputing it, so the badge can never promise more than what gets served.
  // (Hooks must run unconditionally, so these live up here — before the
  // phase-gated early returns below — not down in the chooser JSX.)
  const dedupedQuestions = useMemo(() => dedupeByStem(allQuestions), [allQuestions])
  const dueQuestions = useMemo(() => pickQuestions(allQuestions, 'due', dueAtById), [allQuestions, dueAtById])


  // ── Data loading ────────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    const topicRows = await db.select({ name: topics.name }).from(topics).where(eq(topics.id, topicId)).limit(1)
    setTopicName(topicRows[0]?.name ?? 'Quiz')

    async function fetchCards() {
      return db.select({
        id: flashcardsTable.id,
        question: flashcardsTable.question,
        answer: flashcardsTable.answer,
        explanation: flashcardsTable.explanation,
        options: flashcardsTable.options,
        correctAnswerIndex: flashcardsTable.correctAnswerIndex,
        aiOptions: flashcardsTable.aiOptions,
        aiCorrectIndex: flashcardsTable.aiCorrectIndex,
        aiExplanation: flashcardsTable.aiExplanation,
        aiEnhancedAt: flashcardsTable.aiEnhancedAt,
        optionExplanations: flashcardsTable.optionExplanations,
        strategyTip: flashcardsTable.strategyTip,
        imageUrl: flashcardsTable.imageUrl,
        imageAlt: flashcardsTable.imageAlt,
        imageWidth: flashcardsTable.imageWidth,
        imageHeight: flashcardsTable.imageHeight,
      }).from(flashcardsTable)
        // Published only — a draft/archived card must never be served in a quiz.
        .where(and(eq(flashcardsTable.topicId, topicId), eq(flashcardsTable.status, 'published')))
    }

    const cardRows = await fetchCards()


    const rawCards: RawCard[] = cardRows.map(row => ({
      ...row,
      options: safeParseOptions(row.options),
      correctAnswerIndex: row.correctAnswerIndex ?? undefined,
      aiOptions: parseAiOptions(row.aiOptions),
      aiCorrectIndex: row.aiCorrectIndex ?? null,
      aiExplanation: row.aiExplanation ?? null,
      optionExplanations: safeParseOptions(row.optionExplanations) as (string | null)[],
      strategyTip: row.strategyTip ?? null,
    }))
    const parsed = buildQuizQuestions(shuffle(rawCards))
    prefetchSessionImages(parsed) // fire-and-forget; never blocks session start
    setAllQuestions(parsed)
    setPhase(parsed.length === 0 ? 'empty' : 'chooser')
    void lastSeenOrEmpty(db, 'flashcards', parsed.map(q => q.id).filter((id): id is string => id != null)).then(m => { seenRef.current = m })

    // Task H: which of this topic's cards are due right now.
    try {
      const ids = parsed.map(q => q.id).filter((id): id is string => id != null)
      const due = await getDueFlashcards(db, Date.now(), ids)
      setDueAtById(Object.fromEntries(due.map(r => [r.flashcardId, r.dueAt])))
    } catch (e) {
      console.warn('[practice/topic] due lookup failed:', e)
    }
  }, [db, topicId])

  const open = useCallback(() => {
    setPhase('loading')
    load().catch(e => {
      console.warn('[practice/topic] load failed:', e)
      setPhase('error')
    })
  }, [load])
  useEffect(() => { open() }, [open])
  // Opened before the cards had downloaded: loads again when they arrive.
  const download = useFirstDownload(phase === 'empty', open)

  // ── Phase: loading / preparing / empty ─────────────────────────────────────

  if (phase === 'loading' || (phase === 'empty' && download === 'checking')) return <SessionLoading label="Loading quiz" />


  if (phase === 'error') return <SessionError onRetry={open} />
  if (phase === 'empty' && download === 'downloading') return <SessionDownloading />

  if (phase === 'empty') {
    return (
      <SessionEmpty
        title="No questions in this topic yet"
        body="New questions arrive with each sync. Try another topic in the meantime."
      />
    )
  }

  // ── Phase: exam ─────────────────────────────────────────────────────────────

  if (phase === 'exam') {
    return (
      <FlashcardExam
        title={topicName}
        questions={examQuestions}
        listingSlug={listingSlug}
        topicId={topicId}
        instant={instant}
        onExit={() => goBackOr('/practice')}
      />
    )
  }

  // ── Phase: chooser ──────────────────────────────────────────────────────────

  function choose(mode: 'quick' | 'full' | 'due', showAnswers: boolean) {
    setInstant(showAnswers)
    const q = mode === 'due' ? dueQuestions : pickQuestions(allQuestions, mode, undefined, { seen: seenRef.current })
    setExamQuestions(q)
    setPhase('exam')
  }

  return (
    <FlashcardModeChooser
      title={topicName}
      noun="topic"
      total={dedupedQuestions.length}
      dueCount={dueQuestions.length}
      fallbackHref="/practice"
      onChoose={choose}
    />
  )
}
