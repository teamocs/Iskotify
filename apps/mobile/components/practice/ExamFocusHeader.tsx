import { RunnerTopBar, type RunnerTimer } from './runner/RunnerTopBar'

export { fmtClock, LOW_TIME_SECS } from './runner/RunnerTopBar'

interface Props {
  title: string
  position: number
  total: number
  answered: number
  /** When the run's time is up (epoch ms); null = no clock (a drill that shows answers as you go). */
  endTime: number | null
  /** When the section's time is up, for a section-timed exam; the total becomes secondary. */
  sectionEndTime?: number | null
  /** False while the run is paused or being submitted: the clocks stand still. */
  ticking: boolean
  onLeave: () => void
  /** Spoken name of the close control. */
  leaveLabel?: string
  /** Mark the current question to come back to, or clear its mark. */
  onMark?: () => void
  marked?: boolean
}

/**
 * The timed runners' glass top bar (mock exam, UPCAT subtest, diagnostic):
 * leave · subtest and "Question N of M" · review flag, then the timer capsule(s).
 * A section-timed exam leads with the section clock; the total follows.
 */
export function ExamFocusHeader({
  title, position, total, answered, endTime, sectionEndTime, ticking, onLeave, leaveLabel = 'Leave exam', onMark, marked,
}: Props) {
  const timers: RunnerTimer[] = endTime == null ? [] : sectionEndTime != null
    ? [
        { label: 'Section time left', endTime: sectionEndTime, emphasis: true },
        { label: 'Total time left', endTime, emphasis: false },
      ]
    : [{ label: 'Time left', endTime, emphasis: true }]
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
      timers={timers}
      ticking={ticking}
    />
  )
}
