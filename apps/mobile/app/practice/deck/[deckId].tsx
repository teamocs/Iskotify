import { useState, useEffect, useMemo, useRef } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { goBackOr } from '../../../components/explore/DetailTopBar'
import { and, inArray, eq } from 'drizzle-orm'
import { useDb } from '../../../hooks/useDb'
import { useFirstDownload } from '../../../hooks/useFirstDownload'
import { savedDecks as savedDecksTable, flashcards as flashcardsTable } from '../../../db/schema'
import { parseTopicIds } from '../../../hooks/useSavedDecks'
import { buildQuizQuestions, safeParseOptions, type RawCard } from '../../../utils/mcDistractors'
import { prefetchSessionImages } from '../../../utils/prefetchQuestionImages'
import { parseAiOptions } from '../../../utils/parseAiOptions'
import { pickQuestions, dedupeByStem } from '../../../utils/flashcardExam'
import { getDueFlashcards } from '../../../services/srsAggregates'
import { lastSeenOrEmpty } from '../../../services/questionHistory'
import { FlashcardExam } from '../../../components/practice/FlashcardExam'
import { FlashcardStack, toStackCards, type StackCard } from '../../../components/practice/FlashcardStack'
import { FlashcardModeChooser } from '../../../components/practice/SessionChooser'
import { SessionDownloading, SessionEmpty, SessionError, SessionLoading } from '../../../components/practice/SessionStates'

// ── Types ─────────────────────────────────────────────────────────────────────

type Phase = 'loading' | 'chooser' | 'exam' | 'review' | 'empty' | 'error'

type CardRow = Parameters<typeof toStackCards>[1][number]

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

export default function DeckQuizScreen() {
  const { deckId, listingSlug } = useLocalSearchParams<{ deckId: string; listingSlug?: string }>()
  const db = useDb()

  const [deckName, setDeckName] = useState('')
  const [allQuestions, setAllQuestions] = useState<ReturnType<typeof buildQuizQuestions>>([])
  // P4: when each card was last served, read once per load; the quick quiz deals
  // never-seen cards first (history only improves the mix, never blocks it).
  const seenRef = useRef<Map<string, number>>(new Map())
  const [phase, setPhase] = useState<Phase>('loading')
  const [attempt, setAttempt] = useState(0)
  const reload = () => { setPhase('loading'); setAttempt(n => n + 1) }
  // Opened before the cards had downloaded: loads again when they arrive.
  const download = useFirstDownload(phase === 'empty', reload)
  const [instant, setInstant] = useState(true)
  const [examQuestions, setExamQuestions] = useState<ReturnType<typeof buildQuizQuestions>>([])
  // Task H: due-today option — flashcardId → dueAt for cards in this deck that are due now.
  const [dueAtById, setDueAtById] = useState<Record<string, number>>({})
  // iOS redesign P4: "Due today" is the self-graded card stack, which needs
  // each card's own answer/explanation (the quiz questions carry options).
  const cardRowsRef = useRef<CardRow[]>([])
  const [stackCards, setStackCards] = useState<StackCard[]>([])

  // Task H bugfix: see the identical comment in app/practice/[topicId].tsx —
  // count and served set both come from the SAME deduped-by-stem pool so the
  // "Due today" badge can never promise more cards than the exam delivers.
  // (Hooks must run unconditionally, so these live up here, not in the
  // phase-gated chooser JSX below.)
  const dedupedQuestions = useMemo(() => dedupeByStem(allQuestions), [allQuestions])
  const dueQuestions = useMemo(() => pickQuestions(allQuestions, 'due', dueAtById), [allQuestions, dueAtById])


  // ── Data loading ─────────────────────────────────────────────────────────────

  useEffect(() => {
    async function load() {
      const deckRows = await db.select().from(savedDecksTable).where(eq(savedDecksTable.id, deckId)).limit(1)
      const deck = deckRows[0]
      if (!deck) { setPhase('empty'); return }

      setDeckName(deck.name)
      const topicIds = parseTopicIds(deck.topicIds)
      if (topicIds.length === 0) { setPhase('empty'); return }

      async function fetchCards() {
        return db
          .select({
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
          })
          .from(flashcardsTable)
          // Published only — a draft/archived card must never be served in a quiz.
          .where(and(inArray(flashcardsTable.topicId, topicIds), eq(flashcardsTable.status, 'published')))
      }

      const cardRows = await fetchCards()
      cardRowsRef.current = cardRows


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

      // Task H: which of this deck's cards are due right now.
      try {
        const ids = parsed.map(q => q.id).filter((id): id is string => id != null)
        const due = await getDueFlashcards(db, Date.now(), ids)
        setDueAtById(Object.fromEntries(due.map(r => [r.flashcardId, r.dueAt])))
      } catch (e) {
        console.warn('[practice/deck] due lookup failed:', e)
      }
    }
    load().catch(e => {
      console.warn('[practice/deck] load failed:', e)
      setPhase('error')
    })
  }, [db, deckId, attempt])

  // ── Phase: loading / preparing / empty ─────────────────────────────────────

  if (phase === 'loading' || (phase === 'empty' && download === 'checking')) return <SessionLoading label="Loading deck" />


  if (phase === 'error') return <SessionError onRetry={reload} />
  if (phase === 'empty' && download === 'downloading') return <SessionDownloading />

  if (phase === 'empty') {
    return (
      <SessionEmpty
        title="This deck has no questions yet"
        body="Add topics with multiple-choice cards to this deck, or practise a topic directly."
      />
    )
  }

  // ── Phase: exam ───────────────────────────────────────────────────────────────

  if (phase === 'exam') {
    return (
      <FlashcardExam
        title={deckName}
        questions={examQuestions}
        listingSlug={listingSlug}
        deckId={deckId}
        instant={instant}
        onExit={() => goBackOr('/practice')}
      />
    )
  }

  if (phase === 'review') {
    return (
      <FlashcardStack
        title={deckName}
        cards={stackCards}
        deckId={deckId}
        onExit={() => goBackOr('/practice')}
      />
    )
  }

  // ── Phase: chooser ────────────────────────────────────────────────────────────

  function choose(mode: 'quick' | 'full' | 'due', showAnswers: boolean) {
    setInstant(showAnswers)
    if (mode === 'due') {
      // Same deduped due set the chooser's count was taken from.
      setStackCards(toStackCards(dueQuestions, cardRowsRef.current))
      setPhase('review')
      return
    }
    setExamQuestions(pickQuestions(allQuestions, mode, undefined, { seen: seenRef.current }))
    setPhase('exam')
  }

  return (
    <FlashcardModeChooser
      title={deckName}
      noun="deck"
      total={dedupedQuestions.length}
      dueCount={dueQuestions.length}
      fallbackHref="/practice"
      onChoose={choose}
    />
  )
}
