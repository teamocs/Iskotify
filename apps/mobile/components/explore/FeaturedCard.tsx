import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius, spacing, weight } from '../../theme/tokens'
import { PressableScale } from '../ui/Pressable'
import { Text } from '../ui/Text'
import { decorative, focusRing } from '../ui/a11y'
import { titleParts } from '../../utils/listingTitle'
import { fmtLongDate, fmtMonthDay, officialSourceLine, relativeDay, tileYear } from './exploreModel'

interface Props {
  /** What kind of date leads, e.g. "Next scholarship deadline". */
  eyebrow: string
  title: string
  /** The open deadline the card is about (always a real catalog date). */
  deadline: number
  /** Who gives it (scholarship provider, exam body), when the catalog names one. */
  provider?: string | null
  /** The listing's official link; the card names its host only when it exists. */
  externalUrl?: string | null
  onPress: () => void
  accessibilityHint?: string
  now?: number
}

/**
 * The page's one strong element: an ink ground with a maroon shape, how soon
 * the deadline is in large figures, a date capsule ("Closes Oct 20") and one
 * line naming who gives it and the official source. The exact date in full is
 * part of its spoken name. The caller shows it only when the
 * catalog holds an open deadline (exploreModel.pickFeatured), never invented.
 */
export function FeaturedCard({ eyebrow, title, deadline, provider, externalUrl, onPress, accessibilityHint, now }: Props) {
  const { theme: t } = useTheme()
  const year = tileYear(deadline, now)
  const capsule = `Closes ${fmtMonthDay(deadline)}${year ? `, ${year}` : ''}`
  const when = relativeDay(deadline, now)
  const source = officialSourceLine(externalUrl)
  const { lead, rest } = titleParts(title)
  const label = [eyebrow, title, when, capsule, `Apply by ${fmtLongDate(deadline)}`, provider, source].filter(Boolean).join(', ')

  return (
    <PressableScale
      testID="featured-card"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={({ focused }) => [
        {
          borderRadius: radius.card,
          borderCurve: 'continuous',
          backgroundColor: t.textPrimary, // the ink ground (#2d0a0a)
          overflow: 'hidden',
          padding: spacing.xl,
          gap: spacing.md,
          minHeight: 176,
        },
        focusRing(t.focusRing, focused),
      ]}
    >
      {/* Drawn first so the text sits over it. */}
      <View {...decorative} pointerEvents="none" style={{ position: 'absolute', top: -48, right: -40, width: 168, height: 168, borderRadius: 84, backgroundColor: t.accent, opacity: 0.9 }} />

      <View style={{ gap: spacing.xs }}>
        <Text role="footnote" color={t.textInverse} style={[weight('600'), { opacity: 0.85 }]}>{eyebrow}</Text>
        <Text role="title3" color={t.textInverse} numberOfLines={3}>{lead}</Text>
        {rest ? <Text role="subheadline" color={t.textInverse} numberOfLines={2} style={{ opacity: 0.85 }}>{rest}</Text> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md }}>
        {when ? <Text role="numericLg" color={t.textInverse}>{when}</Text> : null}
        <View
          testID="featured-date"
          style={{
            paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
            borderRadius: radius.capsule, backgroundColor: t.textInverse,
          }}
        >
          <Text role="footnote" chrome style={weight('600')}>{capsule}</Text>
        </View>
      </View>
      {provider || source ? (
        <Text role="footnote" color={t.textInverse} style={{ opacity: 0.85 }}>
          {provider}
          {provider && source ? ' · ' : null}
          {source ? <Text role="footnote" color={t.textInverse}>{source}</Text> : null}
        </Text>
      ) : null}
    </PressableScale>
  )
}
