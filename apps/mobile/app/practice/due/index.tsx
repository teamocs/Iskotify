import { useState, useEffect } from 'react'
import { router } from 'expo-router'
import { inArray } from 'drizzle-orm'
import { useDb } from '../../../hooks/useDb'
import { useFirstDownload } from '../../../hooks/useFirstDownload'
import { flashcards as flashcardsTable } from '../../../db/schema'
import { buildQuizQuestions, safeParseOptions, type RawCard } from '../../../utils/mcDistractors'
import { prefetchSessionImages } from '../../../utils/prefetchQuestionImages'
import { parseAiOptions } from '../../../utils/parseAiOptions'
import { useTheme } from '../../../theme/ThemeContext'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { CheckCircle1Outlined } from '@lineiconshq/free-icons'
import { pickQuestions } from '../../../utils/flashcardExam'
import { getDueFlashcards } from '../../../services/srsAggregates'
import { FlashcardStack, toStackCards, type StackCard } from '../../../components/practice/FlashcardStack'
import { SessionEmpty, SessionError, SessionLoading } from '../../../components/practice/SessionStates'
import { StillDownloading } from '../../../components/StillDownloading'
import { Screen } from '../../../components/ui/Screen'
import { DetailTopBar } from '../../../components/explore/DetailTopBar'

// ── Types ─────────────────────────────────────────────────────────────────────

type Phase = 'loading' | 'review' | 'empty' | 'error'

// ── Screen ────────────────────────────────────────────────────────────────────

/**
 * DueReviewScreen (Task H) — the destination for the practice tab's "Review
 * due cards" row. Unlike the topic/deck/listing choosers (which offer
 * Quick/Full/Due as sibling options on an already-scoped card pool), this
 * screen IS the due queue: it draws from every published flashcard, so it
 * skips straight to the review instead of showing a redundant chooser step —
 * the tab row already told the student how many cards ("N cards ready").
 *
 * iOS redesign P4: the review is the self-graded card stack
 * (components/practice/FlashcardStack), not a multiple-choice quiz. The
 * served set is still built through the quiz pipeline (dedupe by stem,
 * most-overdue first, capped) so it matches the count the tab promised.
 *
 * deckId is the '__due__' sentinel (see hooks/useAnalytics.ts's
 * computeTopicMastery / recentSessions title mapping) so these sessions don't
 * get attributed to a real deck/topic in analytics, mirroring the existing
 * '__full__'/'__weak__' sentinels.
 */
export default function DueReviewScreen() {
  const db = useDb()
  const { theme: t } = useTheme()

  const [phase, setPhase] = useState<Phase>('loading')
  const [stackCards, setStackCards] = useState<StackCard[]>([])
  const [attempt, setAttempt] = useState(0)
  const download = useFirstDownload(phase === 'empty', () => setAttempt(n => n + 1))

  useEffect(() => {
    async function load() {
      const dueRows = await getDueFlashcards(db, Date.now())
      if (dueRows.length === 0) { setPhase('empty'); return }
      const dueAtById = Object.fromEntries(dueRows.map(r => [r.flashcardId, r.dueAt]))
      const ids = dueRows.map(r => r.flashcardId)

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
        }).from(flashcardsTable).where(inArray(flashcardsTable.id, ids))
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
      const parsed = buildQuizQuestions(rawCards)
      const ordered = pickQuestions(parsed, 'due', dueAtById)
      prefetchSessionImages(ordered) // fire-and-forget; never blocks session start
      const served = toStackCards(ordered, cardRows)
      setStackCards(served)
      setPhase(served.length === 0 ? 'empty' : 'review')
    }
    load().catch(e => {
      console.warn('[practice/due] load failed:', e)
      setPhase('error')
    })
  }, [db, attempt])

  if (phase === 'loading' || (phase === 'empty' && download === 'checking')) return <SessionLoading label="Loading due cards" />

  if (phase === 'error') {
    return <SessionError title="Couldn't load your due cards" onRetry={() => { setPhase('loading'); setAttempt(n => n + 1) }} />
  }

  if (phase === 'empty' && download === 'downloading') {
    return <Screen header={<DetailTopBar bare fallbackHref="/practice" />} width="reading"><StillDownloading title="Getting your due cards" /></Screen>
  }

  if (phase === 'empty') {
    return (
      <SessionEmpty
        title="All caught up"
        body="No cards are due for review right now. Come back tomorrow, or practise a topic."
        icon={<Lineicons icon={CheckCircle1Outlined} size={24} color={t.textSecondary} />}
      />
    )
  }

  return (
    <FlashcardStack
      title="Due today"
      cards={stackCards}
      deckId="__due__"
      onExit={() => router.back()}
    />
  )
}
