import { View } from 'react-native'
import { Book1Outlined, TargetUserOutlined, CalendarDaysOutlined } from '@lineiconshq/free-icons'
import { spacing } from '../../theme/tokens'
import { Sheet } from '../ui/Sheet'
import { InsetGroup, InsetRow } from '../ui/InsetGroup'
import { HourStepper } from '../reminders/HourStepper'
import { RemindersBlocked } from '../reminders/RemindersBlocked'

interface Props {
  visible: boolean
  enabled: boolean
  /** The phone refused notifications: the switch cannot stay on. */
  blocked: boolean
  onToggle: () => void
  hour: number
  onHourChange: (hour: number) => void
  weekly: boolean
  onToggleWeekly: () => void
  onClose: () => void
}

/**
 * Local study reminders (no push server), on the P3 Sheet: one switch row
 * (the whole row toggles), then an inset group of what it sends, with the
 * same hour and weekly settings as Settings > Notifications.
 */
export function RemindersSheet({ visible, enabled, blocked, onToggle, hour, onHourChange, weekly, onToggleWeekly, onClose }: Props) {
  const iconTone = enabled ? 'accent' : 'neutral'
  return (
    <Sheet visible={visible} title="Study reminders" onClose={onClose}>
      <View style={{ gap: spacing.xl, paddingTop: spacing.sm }}>
        <InsetGroup inset={false}>
          <InsetRow
            title="Send study reminders"
            subtitle={enabled ? 'On. They stay on this device.' : 'Off. Turn on to get the reminders below.'}
            switchValue={enabled}
            onSwitchChange={() => onToggle()}
          />
        </InsetGroup>
        {blocked ? <RemindersBlocked /> : null}

        <InsetGroup inset={false} header="What you'll get">
          <InsetRow
            title="Daily practice reminder"
            subtitle="Every day at this time"
            icon={Book1Outlined}
            iconTone={iconTone}
            disabled={!enabled}
            trailing={<HourStepper label="Daily reminder time" hour={hour} disabled={!enabled} onChange={onHourChange} />}
          />
          <InsetRow
            title="Weekly weak-areas reminder"
            subtitle="Sundays at 10:00 AM"
            icon={TargetUserOutlined}
            iconTone={iconTone}
            disabled={!enabled}
            switchValue={weekly}
            onSwitchChange={() => onToggleWeekly()}
          />
          <InsetRow
            title="Exam and deadline countdowns"
            subtitle="7 days, 3 days and 1 day before each date in your Focus"
            icon={CalendarDaysOutlined}
            iconTone={iconTone}
            numberOfLines={3}
          />
        </InsetGroup>
      </View>
    </Sheet>
  )
}
