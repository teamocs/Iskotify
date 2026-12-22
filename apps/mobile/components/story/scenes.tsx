import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { CalendarDaysOutlined, CheckOutlined, ClipboardOutlined, Trophy1Outlined, XmarkOutlined } from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing } from '../../theme/tokens'
import { selection } from '../../lib/haptics'
import { AnimatedCheck } from '../practice/AnimatedCheck'
import { PressableScale } from '../ui/Pressable'
import { Text } from '../ui/Text'
import { decorative, focusRing, spaceToPress } from '../ui/a11y'
import { BanigMat } from './Banig'
import { Reveal } from './Reveal'
import type { Kuya } from './useKuya'

const DATES = [
  { icon: ClipboardOutlined, title: 'Applications open', body: 'For a school you follow' },
  { icon: CalendarDaysOutlined, title: 'Requirements due', body: 'For a scholarship you saved' },
  { icon: Trophy1Outlined, title: 'Exam day', body: 'Counted down on Today' },
] as const
export const RINGS = DATES.length

/** Scene 1: every ring of the bell brings a date down. Labels only, no made-up dates. */
export function DatesScene({ rings }: { rings: number }) {
  const { theme: t } = useTheme()
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: spacing.sm }}>
      {DATES.slice(0, rings).map((d, i) => (
        <Reveal key={d.title} from={-56} tilt={i % 2 ? 5 : -5}>
          <View accessible style={[styles.card, { backgroundColor: t.surface, flexDirection: 'row', alignItems: 'center', gap: spacing.md }]}>
            <View {...decorative} style={[styles.tile, { backgroundColor: t.accentSurface }]}>
              <Lineicons icon={d.icon} size={20} color={t.accentText} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text role="headline" maxFontSizeMultiplier={1.4}>{d.title}</Text>
              <Text role="footnote" color={t.textSecondary} maxFontSizeMultiplier={1.4}>{d.body}</Text>
            </View>
          </View>
        </Reveal>
      ))}
    </View>
  )
}

const SAMPLE = {
  stem: 'Which of these is a prime number?',
  options: ['21', '23', '27'],
  answer: 1,
  why: '23 divides only by 1 and itself. 21 is 3\u00a0×\u00a07 and 27 is 3\u00a0×\u00a09.',
}

/** Scene 2: one real question. Any answer opens the reason. */
export function AnswerScene({ kuya }: { kuya: Kuya }) {
  const { theme: t } = useTheme()
  const [picked, setPicked] = useState<number | null>(null)
  const choose = (i: number) => {
    if (picked !== null) return
    selection()
    setPicked(i)
    if (i === SAMPLE.answer) kuya.cheer()
    else kuya.nod()
  }
  return (
    <Reveal from={48} style={[styles.card, { backgroundColor: t.surface, padding: spacing.lg, gap: spacing.md }]}>
      <Text role="headline" maxFontSizeMultiplier={1.4}>{SAMPLE.stem}</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {SAMPLE.options.map((o, i) => {
          const right = picked !== null && i === SAMPLE.answer
          const missed = picked === i && i !== SAMPLE.answer
          return (
            <PressableScale
              key={o}
              onPress={() => choose(i)}
              disabled={picked !== null}
              accessibilityRole="button"
              accessibilityLabel={`Answer ${o}${right ? ', correct answer' : missed ? ', your answer, not correct' : ''}`}
              style={({ focused }) => [{
                flex: 1, minHeight: 52, borderRadius: radius.button, borderCurve: 'continuous', borderWidth: 1.5,
                flexDirection: 'row', gap: spacing.xs, alignItems: 'center', justifyContent: 'center',
                borderColor: right ? t.successBorder : t.inputBorder,
                backgroundColor: right ? t.successSurface : missed ? t.surface2 : t.surface,
              }, focusRing(t.focusRing, focused)]}
            >
              {right ? <AnimatedCheck color={t.successStrong} size={18} /> : null}
              {missed ? <Lineicons icon={XmarkOutlined} size={14} color={t.textSecondary} /> : null}
              <Text role="headline" color={right ? t.successStrong : t.textPrimary} maxFontSizeMultiplier={1.4}>{o}</Text>
            </PressableScale>
          )
        })}
      </View>
      <View accessibilityLiveRegion="polite">
        {picked === null ? (
          <Text role="footnote" color={t.textSecondary} maxFontSizeMultiplier={1.4}>Pick one. There is no wrong way to try.</Text>
        ) : (
          <Reveal from={-12}>
            <Text role="footnote" color={t.textPrimary} maxFontSizeMultiplier={1.4}>{SAMPLE.why}</Text>
          </Reveal>
        )}
      </View>
    </Reveal>
  )
}

const NEEDS = ['Report card', 'Certificate of enrollment', 'ID photo'] as const

/** Scene 3: tick what a scholarship asks for; each tick weaves a row of the mat. */
export function MatScene({ width, onTick, onComplete }: { width: number; onTick: () => void; onComplete: () => void }) {
  const { theme: t } = useTheme()
  const [done, setDone] = useState<readonly number[]>([])
  const toggle = (i: number) => {
    selection()
    const next = done.includes(i) ? done.filter(d => d !== i) : [...done, i]
    setDone(next)
    if (next.length === NEEDS.length) onComplete()
    else if (next.length > done.length) onTick()
  }
  return (
    <View style={{ gap: spacing.lg }}>
      <Reveal from={48} style={[styles.card, { backgroundColor: t.surface, paddingVertical: spacing.xs }]}>
        {NEEDS.map((n, i) => {
          const on = done.includes(i)
          return (
            <PressableScale
              key={n}
              onPress={() => toggle(i)}
              {...spaceToPress(() => toggle(i))}
              accessibilityRole="checkbox"
              aria-checked={on}
              accessibilityLabel={n}
              style={({ focused }) => [{
                minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
                borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: t.divider,
              }, focusRing(t.focusRing, focused)]}
            >
              <View
                {...decorative}
                style={{
                  width: 24, height: 24, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center',
                  borderWidth: on ? 0 : 1.5, borderColor: t.inputBorder, backgroundColor: on ? t.accent : 'transparent',
                }}
              >
                {on ? <Lineicons icon={CheckOutlined} size={14} color={t.textInverse} /> : null}
              </View>
              <Text role="body" style={{ flex: 1 }} maxFontSizeMultiplier={1.4}>{n}</Text>
            </PressableScale>
          )
        })}
      </Reveal>
      <BanigMat rows={NEEDS.length} done={done.length} width={width} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.group, borderCurve: 'continuous', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  tile: { width: 40, height: 40, borderRadius: radius.button, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
})
