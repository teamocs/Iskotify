import { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { motion, radius, spacing } from '../../theme/tokens'
import { useTheme } from '../../theme/ThemeContext'
import { usePlatformCapabilities } from '../../hooks/usePlatformCapabilities'
import { selection } from '../../lib/haptics'
import { Text } from '../ui/Text'
import { heading } from '../ui/a11y'
import { KuyaBaw, RingWaves } from './KuyaBaw'
import { Reveal } from './Reveal'
import { Stage } from './Stage'
import { StoryButton } from './StoryButton'
import type { Ticket } from './examTickets'
import { stageFocusProps, useStageFocus } from './useStageFocus'
import { useKuya } from './useKuya'

/** The days, counting up to the real number once. */
function Days({ value }: { value: number }) {
  const { theme: t } = useTheme()
  const { reduceMotion } = usePlatformCapabilities()
  const [shown, setShown] = useState(reduceMotion ? value : 0)
  useEffect(() => {
    if (reduceMotion) { setShown(value); return }
    let frame = 0
    const start = Date.now() + motion.story.travel
    const step = () => {
      const p = Math.min(1, Math.max(0, (Date.now() - start) / motion.story.count))
      setShown(Math.round(value * (1 - (1 - p) ** 3)))
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value, reduceMotion])
  return (
    <View style={{ alignItems: 'center', minWidth: 72 }}>
      <Text role="numericLg" color={t.accentText} maxFontSizeMultiplier={1.2}>{String(shown)}</Text>
      <Text role="caption" color={t.textSecondary} maxFontSizeMultiplier={1.2}>{value === 1 ? 'day' : 'days'}</Text>
    </View>
  )
}

function TicketCard({ ticket, index }: { ticket: Ticket; index: number }) {
  const { theme: t } = useTheme()
  const words = ticket.days === null
    ? `${ticket.title}. Date to follow.`
    : `${ticket.title}. ${ticket.date}, ${ticket.days === 0 ? 'today' : `${ticket.days} ${ticket.days === 1 ? 'day' : 'days'} to go`}.`
  return (
    <Reveal from={-72} tilt={index % 2 ? 4 : -4} delay={motion.story.beat * (1 + index * 0.6)}>
      <View
        accessible
        accessibilityLabel={words}
        style={{ flexDirection: 'row', backgroundColor: t.surface, borderRadius: radius.group, borderCurve: 'continuous', overflow: 'hidden' }}
      >
        <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.lg, justifyContent: 'center', backgroundColor: t.surfaceSubtle }}>
          {ticket.days === null ? (
            <Text role="footnote" color={t.textSecondary} style={{ width: 72, textAlign: 'center' }} maxFontSizeMultiplier={1.2}>Date to follow</Text>
          ) : <Days value={ticket.days} />}
        </View>
        {/* The tear line, with a bite out of each end. */}
        <View style={{ width: 0, borderLeftWidth: 1.5, borderStyle: 'dashed', borderColor: t.accentBorder }} />
        <View style={[styles.bite, { top: -8, backgroundColor: t.accent }]} />
        <View style={[styles.bite, { bottom: -8, backgroundColor: t.accent }]} />
        <View style={{ flex: 1, minWidth: 0, padding: spacing.lg, justifyContent: 'center', gap: 2 }}>
          <Text role="headline" numberOfLines={2} maxFontSizeMultiplier={1.4}>{ticket.title}</Text>
          <Text role="footnote" color={t.textSecondary} numberOfLines={2} maxFontSizeMultiplier={1.4}>
            {[ticket.date, ticket.detail].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
    </Reveal>
  )
}

const MAX_TICKETS = 3

/**
 * Right after the student picks their exam: the pick comes back as a ticket
 * with its days counted, on the same maroon stage as the opening. This is what
 * they came for, before anything else is asked.
 */
export function ExamTicketReveal({ tickets, onCheck, onToday, leaving, onLeft }: {
  tickets: Ticket[]
  onCheck: () => void
  onToday: () => void
  leaving: boolean
  onLeft: () => void
}) {
  const { theme: t } = useTheme()
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const { reduceMotion } = usePlatformCapabilities()
  const kuya = useKuya()
  const { ring } = kuya
  const titleRef = useStageFocus(0)
  // A second tap meant for the form's Continue lands here before the buttons
  // can be seen: it must not choose for the student.
  const armed = useRef(false)
  useEffect(() => {
    const id = setTimeout(() => { armed.current = true }, reduceMotion ? 400 : motion.story.beat * 3)
    return () => clearTimeout(id)
  }, [reduceMotion])
  const whenSeen = (act: () => void) => () => { if (armed.current) act() }
  const dated = tickets.some(x => x.days !== null)
  const more = tickets.length - MAX_TICKETS
  const size = Math.min(168, height * 0.2)
  const inner = Math.min(width - spacing.xl * 2, 440)
  const wide = width >= 768

  useEffect(() => {
    const id = setTimeout(() => { ring(); selection() }, motion.story.travel)
    return () => clearTimeout(id)
  }, [ring])

  return (
    <View testID="exam-ticket" style={{ flex: 1 }}>
      <Stage open leaving={leaving} onLeft={onLeft}>
        <ScrollView contentContainerStyle={{
          flexGrow: 1, paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.lg,
          paddingHorizontal: spacing.xl, alignItems: 'center', justifyContent: 'center',
        }}>
          <View style={{ width: inner, flexGrow: wide ? 0 : 1, gap: spacing.xl }}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ width: size, height: size }}>
                <RingWaves rig={kuya.rig} size={size} />
                <KuyaBaw rig={kuya.rig} size={size} />
              </View>
            </View>
            <View style={{ gap: spacing.md }}>
              {tickets.slice(0, MAX_TICKETS).map((x, i) => <TicketCard key={x.slug} ticket={x} index={i} />)}
              {more > 0 ? (
                <Text role="footnote" color={t.textInverse} style={{ textAlign: 'center' }}>{`and ${more} more in your focus list`}</Text>
              ) : null}
            </View>
            {/* Phones: the buttons sit by the thumb. Wide windows: one centred group. */}
            {wide ? null : <View style={{ flex: 1, minHeight: spacing.sm }} />}
            <Reveal delay={motion.story.beat * 2} style={{ gap: spacing.sm }}>
              <Text ref={titleRef} {...heading(1)} {...stageFocusProps} role="title1" color={t.textInverse} maxFontSizeMultiplier={1.3}>
                {dated ? 'Kuya Baw has your date' : 'Saved to your focus list'}
              </Text>
              <Text role="body" color={t.textInverse} maxFontSizeMultiplier={1.4}>
                {dated
                  ? 'Your countdown is on Today. Want a quick warm-up to find your starting point?'
                  : 'The countdown starts on Today as soon as we have the date. Want a quick warm-up while you wait?'}
              </Text>
            </Reveal>
            <Reveal delay={motion.story.beat * 3} style={{ gap: spacing.xs }}>
              <StoryButton label="Start the warm-up" onPress={whenSeen(onCheck)} />
              <StoryButton quiet label="Go to Today" onPress={whenSeen(onToday)} />
            </Reveal>
          </View>
        </ScrollView>
      </Stage>
    </View>
  )
}

const styles = StyleSheet.create({
  bite: { position: 'absolute', left: 72 + spacing.md * 2 - 8, width: 16, height: 16, borderRadius: 8 },
})
