import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, View } from 'react-native'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { XmarkOutlined, StopwatchOutlined, Flag1Outlined, Flag1Solid } from '@lineiconshq/free-icons'
import { useTheme } from '../../../theme/ThemeContext'
import { layout, radius, spacing, weight } from '../../../theme/tokens'
import { selection } from '../../../lib/haptics'
import { secondsUntil } from '../../../utils/sectionClock'
import { decorative } from '../../ui/a11y'
import { Glass } from '../../ui/Glass'
import { Text } from '../../ui/Text'
import { ProgressBar } from '../../ui/ProgressBar'
import { GlassIconButton } from '../../navigation/GlassIconButton'

export function fmtClock(totalSecs: number): string {
  const s = Math.max(0, Math.floor(totalSecs))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(sec).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** Seconds at or under which a timer switches to its "almost out" state. */
export const LOW_TIME_SECS = 60

/** The moments a timer warns, once each: 5 minutes, then 1 minute. Latest last. */
export const TIME_ANNOUNCEMENTS = [
  { secs: 300, words: '5 minutes' },
  { secs: 60, words: '1 minute' },
] as const

/** How long "5 minutes left" stays beside the clock. */
export const TIME_NOTE_MS = 6000

/**
 * Speaks low time once as the clock crosses each mark (never per second, never
 * on mount: a timer resumed under 5 minutes only speaks at the 1-minute mark)
 * and returns the same words to show beside the clock for a few seconds. A
 * clock that jumps past both marks (device asleep) gives only the true one; the
 * next section's fresh clock warns again.
 */
function useLowTimeNote(label: string, secs: number): string | null {
  const prev = useRef<number | null>(null)
  const spoken = useRef(new Set<number>())
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    const before = prev.current
    prev.current = secs
    if (before == null) return
    if (secs > before + 5) { spoken.current.clear(); setNote(null) } // a new clock
    const crossed = TIME_ANNOUNCEMENTS.filter(m => before > m.secs && secs <= m.secs && secs > 0 && !spoken.current.has(m.secs))
    const mark = crossed[crossed.length - 1]
    if (!mark) return
    crossed.forEach(m => spoken.current.add(m.secs))
    AccessibilityInfo.announceForAccessibility(`${label}: ${mark.words}`)
    setNote(`${mark.words} left`)
  }, [label, secs])
  useEffect(() => {
    if (!note) return
    const id = setTimeout(() => setNote(null), TIME_NOTE_MS)
    return () => clearTimeout(id)
  }, [note])
  return note
}

interface TimerCapsuleProps {
  /** Spoken name ("Time left", "Section time left"). */
  label: string
  secs: number
  /** The clock that matters most right now (the section clock when there is one). */
  emphasis: boolean
}

export type RunnerTimer = Omit<TimerCapsuleProps, 'secs'> & {
  /** When this clock runs out (epoch ms). */
  endTime: number
}

/**
 * A timer capsule: `role="timer"`, tabular numerals, and a spoken
 * "Time left: 04:59". Low time adds a warning tint AND an outline, so the
 * change is never hue-only, and crossing 5 minutes or 1 minute says so in words
 * beside the clock for a few seconds.
 */
export function TimerCapsule({ label, secs, emphasis }: TimerCapsuleProps) {
  const { theme: t } = useTheme()
  const note = useLowTimeNote(label, secs)
  const low = secs <= LOW_TIME_SECS || note != null
  const fg = low ? t.warningStrong : emphasis ? t.textPrimary : t.textSecondary
  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={`${label}: ${fmtClock(secs)}`}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
        minHeight: 30, paddingHorizontal: spacing.md, borderRadius: radius.capsule,
        backgroundColor: low ? t.warningSurface : t.surface,
        borderWidth: 1, borderColor: low ? t.warningBorder : t.border,
      }}
    >
      <View {...decorative}>
        <Lineicons icon={StopwatchOutlined} size={14} color={fg} />
      </View>
      <Text
        role={emphasis ? 'headline' : 'subheadline'}
        color={fg}
        chrome
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {fmtClock(secs)}
      </Text>
      {note ? <Text role="footnote" color={fg} chrome style={weight('600')}>{note}</Text> : null}
    </View>
  )
}

/**
 * The seconds live here, not in the runner screens: a tick redraws one capsule
 * instead of the question, its choices and the question list (UX audit F41).
 * The screens keep their own watch on the end time to submit or move on.
 */
function LiveTimer({ label, endTime, emphasis, ticking }: RunnerTimer & { ticking: boolean }) {
  const [secs, setSecs] = useState(() => secondsUntil(endTime))
  useEffect(() => {
    if (!ticking) return
    const tick = () => setSecs(secondsUntil(endTime))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [endTime, ticking])
  return <TimerCapsule label={label} secs={secs} emphasis={emphasis} />
}

export interface RunnerTopBarProps {
  /** The subtest / section / set name, centred. */
  title: string
  position: number
  total: number
  answered: number
  onLeave: () => void
  /** Spoken name of the close control. */
  leaveLabel?: string
  /** Mark the current question to come back to, or clear its mark. */
  onMark?: () => void
  marked?: boolean
  /** Countdown capsules, most important first. */
  timers?: RunnerTimer[]
  /** False while the run is paused or being submitted: the clocks stand still. */
  ticking?: boolean
}

/**
 * The runner's translucent glass top bar (iOS redesign P4): a close glass
 * circle, the centred name over "Question N of M" (tabular figures), a
 * mark-for-review flag, then the timer capsule(s) and a thin 4pt answered-progress bar.
 * Text sits on glass in textPrimary/textSecondary (never accentText).
 */
export function RunnerTopBar({
  title, position, total, answered, onLeave, leaveLabel = 'Leave', onMark, marked = false, timers = [], ticking = true,
}: RunnerTopBarProps) {
  const { theme: t } = useTheme()
  const spacer = <View style={{ width: layout.headerButton.hit }} />

  return (
    <Glass variant="header" testID="runner-top-bar" style={{ borderBottomWidth: 1, borderBottomColor: t.divider }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, paddingTop: spacing.xs }}>
        <GlassIconButton icon={XmarkOutlined} accessibilityLabel={leaveLabel} onPress={onLeave} />
        <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
          <Text role="headline" chrome numberOfLines={1} style={{ textAlign: 'center' }}>{title}</Text>
          <Text role="footnote" color={t.textSecondary} chrome style={{ fontVariant: ['tabular-nums'], textAlign: 'center' }}>
            Question {position} of {total}
          </Text>
        </View>
        {onMark ? (
          <GlassIconButton
            icon={marked ? Flag1Solid : Flag1Outlined}
            iconColor={marked ? t.warningStrong : undefined}
            accessibilityLabel={marked ? 'Remove review mark' : 'Mark for review'}
            accessibilityHint={marked ? undefined : 'Shows a flag on it in the question list'}
            onPress={() => { selection(); onMark() }}
          />
        ) : spacer}
      </View>
      <View style={{ gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm }}>
        {timers.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm }}>
            {timers.map(tm => <LiveTimer key={tm.label} {...tm} ticking={ticking} />)}
          </View>
        ) : null}
        <ProgressBar value={total ? answered / total : 0} label={`Answered ${answered} of ${total}`} height={4} />
      </View>
    </Glass>
  )
}
