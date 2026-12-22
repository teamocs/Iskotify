import { RunnerTopBar } from './RunnerTopBar'

interface Props {
  title: string
  position: number
  total: number
  answered: number
  onLeave: () => void
  /** Spoken name of the leave control. */
  leaveLabel?: string
  /** Mark the current question to come back to, or clear its mark. */
  onMark?: () => void
  marked?: boolean
}

/**
 * ExamFocusHeader's untimed twin, for the flashcard quiz: the same glass top
 * bar without a timer, so every runner reads as one frame.
 */
export function PracticeFocusHeader({ title, position, total, answered, onLeave, leaveLabel = 'Leave', onMark, marked }: Props) {
  return (
    <RunnerTopBar
      title={title}
      position={position}
      total={total}
      answered={answered}
      onLeave={onLeave}
      leaveLabel={leaveLabel}
      onMark={onMark}
      marked={marked}
    />
  )
}
