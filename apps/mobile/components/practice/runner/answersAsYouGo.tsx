import type { ReactNode } from 'react'
import { AnswerFeedback } from '../AnswerFeedback'
import type { ReviewCardProps } from '../ReviewCard'

interface Input {
  /** Off = answers at the end: every part below stays undefined. */
  instant: boolean
  /** The question on screen has been checked. */
  revealed: boolean
  selectedIndex: number | undefined
  correctIndex: number
  why: Pick<ReviewCardProps, 'explanation' | 'optionExplanations' | 'strategyTip' | 'aiAssisted'>
  onCheck: () => void
}

interface Parts {
  /** OptionList */
  reveal?: { correctIndex: number }
  /** RunnerFrame */
  feedback?: ReactNode
  moreLabel?: string
  /** RunnerActions */
  onCheck?: () => void
  lastLabel?: string
}

/** What answers-as-you-go adds to a runner (quiz and drill): Check, the reveal, and why. */
export function answersAsYouGo({ instant, revealed, selectedIndex, correctIndex, why, onCheck }: Input): Parts {
  if (!instant) return {}
  const feedback = (
    <AnswerFeedback
      checked={revealed}
      correctIndex={correctIndex}
      selectedIndex={selectedIndex}
      explanation={why.explanation}
      optionExplanations={why.optionExplanations}
      strategyTip={why.strategyTip}
      aiAssisted={why.aiAssisted}
    />
  )
  if (revealed) return { feedback, reveal: { correctIndex }, moreLabel: 'See why', lastLabel: 'Finish' }
  return { feedback, onCheck: selectedIndex === undefined ? undefined : onCheck, lastLabel: 'Finish' }
}
