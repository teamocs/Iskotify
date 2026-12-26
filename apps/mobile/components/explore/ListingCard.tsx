import { memo, type ReactNode } from 'react'
import { View } from 'react-native'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { ChevronLeftOutlined } from '@lineiconshq/free-icons'
import { Glyph, type IconSource } from '../icons/Glyph'
import { useTheme } from '../../theme/ThemeContext'
import { layout, radius, spacing } from '../../theme/tokens'
import { Badge } from '../ui/Badge'
import { PressableScale } from '../ui/Pressable'
import { Text } from '../ui/Text'
import { decorative, focusRing } from '../ui/a11y'
import { titleParts } from '../../utils/listingTitle'
import { SaveButton } from './SaveButton'
import type { BadgeSpec } from './exploreModel'


interface Props {
  /** Lineicons icon naming the kind of thing (exam, scholarship, course…). Decorative. */
  icon?: IconSource
  /** A leading node in place of the icon tile (a school's LogoTile, a DateTile). Decorative. */
  leading?: ReactNode
  title: string
  /** One line of plain facts: city · exam · courses, or the provider. */
  meta?: string
  /** Facts said but not drawn: the exact date in words, when a DateTile already shows it. */
  spoken?: string | null
  /** "Official site: {host}", only when the listing has an official link. Drawn as the bare host, said in full. */
  source?: string | null
  /** Status badges, most time-critical first. Text carries the meaning. */
  badges?: readonly BadgeSpec[]
  onPress: () => void
  /** Whether it is in Focus. Given with onToggleSave, the row ends in a save button. */
  saved?: boolean
  onToggleSave?: () => void
  accessibilityHint?: string
  testID?: string
}

/**
 * Explore's one listing unit, an iOS grouped-list row: a leading tile (icon,
 * logo initials or a date leaf), a semibold title, one supporting line (facts,
 * then the official source when there is one), badges, and a chevron. It draws no
 * panel of its own: ExploreGrid groups the rows on one surface (phones) or
 * gives each its own rounded tile (tablet and desktop columns). The row is one
 * button whose name includes every fact and badge; it settles to 0.97
 * on press (PressableScale). A listing that can be saved carries its save
 * button beside it, in the chevron's place. No maroon fill: maroon is saved for the detail
 * page's single primary action.
 */
export const ListingCard = memo(function ListingCard({
  icon, leading, title, meta, spoken, source, badges, onPress, saved = false, onToggleSave, accessibilityHint, testID,
}: Props) {
  const { theme: t } = useTheme()
  const { lead: name, rest: fullName } = titleParts(title)
  // The official host speaks for itself on screen; the words "Official site" are said.
  const host = source?.replace(/^Official site: /, '')
  const label = [title, spoken, meta, source, ...(badges ?? []).map(b => b.label)].filter(Boolean).join(', ')

  const lead = leading ?? (icon ? (
    <View
      style={{
        width: 44, height: 44, borderRadius: radius.field, borderCurve: 'continuous',
        backgroundColor: t.accentSurface, alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Glyph icon={icon} size={24} color={t.accentText} />
    </View>
  ) : null)

  const row = (
    <PressableScale
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={({ pressed, hovered, focused }) => [
        {
          flex: 1,
          minHeight: Math.max(layout.rowMinHeight, 64),
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingLeft: spacing.lg,
          paddingRight: onToggleSave ? spacing.xs : spacing.lg,
          paddingVertical: spacing.md,
          backgroundColor: pressed ? t.surface2 : hovered ? t.surfaceSubtle : 'transparent',
        },
        focusRing(t.focusRing, focused),
      ]}
    >
      {lead ? <View {...decorative} style={{ flexShrink: 0 }}>{lead}</View> : null}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text role="headline" numberOfLines={2}>{name}</Text>
        {fullName ? <Text role="subheadline" color={t.textSecondary} numberOfLines={2}>{fullName}</Text> : null}
        {meta || source ? (
          <Text role="footnote" color={t.textSecondary} numberOfLines={2}>
            {meta}
            {meta && source ? ' · ' : null}
            {host ? <Text role="footnote" color={t.textSecondary}>{host}</Text> : null}
          </Text>
        ) : null}
        {badges && badges.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
            {badges.map(b => <Badge key={b.label} label={b.label} tone={b.tone} />)}
          </View>
        ) : null}
      </View>
      {onToggleSave ? null : (
        <View {...decorative} style={{ flexShrink: 0, transform: [{ scaleX: -1 }] }}>
          <Lineicons icon={ChevronLeftOutlined} size={14} color={t.textTertiary} />
        </View>
      )}
    </PressableScale>
  )
  if (!onToggleSave) return row
  // Siblings, not nested: two buttons, each with its own name.
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {row}
      <SaveButton title={title} saved={saved} onPress={onToggleSave} />
    </View>
  )
})
