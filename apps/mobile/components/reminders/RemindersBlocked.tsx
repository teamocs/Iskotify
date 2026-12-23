import { Linking } from 'react-native'
import { InfoBanner } from '../ui/InfoBanner'

/** Why the reminder switch will not stay on, and the way to fix it. */
export function RemindersBlocked() {
  return (
    <InfoBanner
      message="Your phone is not allowing notifications from Iskotify. Allow them in Settings and your reminders turn on."
      actionLabel="Open Settings"
      onAction={() => void Linking.openSettings()}
    />
  )
}
