import { useMemo } from 'react'
import { router } from 'expo-router'
import { useTheme } from '../../theme/ThemeContext'
import { spacing } from '../../theme/tokens'
import { Button } from '../ui/Button'
import { ListRow } from '../ui/ListRow'
import { Sheet } from '../ui/Sheet'
import { Text } from '../ui/Text'
import { buildExamPickerOptions, practiceAvailabilityLabel } from '../../utils/focusExamSlots'
import type { ExamListingSummary, BlueprintInfo } from '../../hooks/useHomeCatalog'

interface Props {
  visible: boolean
  focusedSlugs: string[]
  examListings: ExamListingSummary[]
  blueprintSlugs: string[]
  blueprintInfo: Map<string, BlueprintInfo>
  reviewSlugs: ReadonlySet<string>
  availabilityKnown: boolean
  onAdd: (slug: string) => void | Promise<void>
  onClose: () => void
}

/** Today's exam picker: the exams not in Focus yet, those with a mock first. */
export function AddExamSheet({
  visible, focusedSlugs, examListings, blueprintSlugs, blueprintInfo, reviewSlugs, availabilityKnown, onAdd, onClose,
}: Props) {
  const { theme: t } = useTheme()
  const options = useMemo(
    () => buildExamPickerOptions(examListings, blueprintSlugs, blueprintInfo, new Set(focusedSlugs), undefined, reviewSlugs),
    [examListings, blueprintSlugs, blueprintInfo, focusedSlugs, reviewSlugs],
  )
  return (
    <Sheet
      visible={visible}
      title="Add an exam"
      onClose={onClose}
      footer={
        <Button
          label="See all exams"
          variant="secondary"
          fullWidth
          onPress={() => { onClose(); router.push('/(tabs)/explore') }}
        />
      }
    >
      {options.length === 0 ? (
        <Text role="body" color={t.textSecondary} style={{ paddingVertical: spacing.lg }}>
          {examListings.length === 0 ? 'No exams to show yet.' : "You've added every exam we track."}
        </Text>
      ) : (
        options.map(opt => {
          const missing = availabilityKnown ? practiceAvailabilityLabel(opt.practice) : null
          return (
            <ListRow
              key={opt.slug}
              title={opt.title}
              subtitle={missing ?? undefined}
              showChevron={false}
              onPress={() => { void onAdd(opt.slug); onClose() }}
              accessibilityLabel={`Add ${opt.title} to Focus${missing ? `, ${missing.toLowerCase()}` : ''}`}
            />
          )
        })
      )}
    </Sheet>
  )
}
