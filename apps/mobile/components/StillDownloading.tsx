import { View } from 'react-native'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import { CloudRefreshClockwiseOutlined } from '@lineiconshq/free-icons'
import { useDb } from '../hooks/useDb'
import { useSyncStatus } from '../hooks/useSyncStatus'
import { syncOnLaunch } from '../services/sync'
import { BACKUP_FAILED_MESSAGE } from '../services/syncStatus'
import { useTheme } from '../theme/ThemeContext'
import { EmptyState } from './ui/EmptyState'
import { ErrorState } from './ui/ErrorState'

interface Props {
  title: string
  actionLabel?: string
  onAction?: () => void
  /** A signed-out visitor's download never touches the backup (services/sync.ts). */
  guest?: boolean
}

/**
 * Nothing here yet because the first download has not finished
 * (hooks/useFirstDownload.ts). If it failed, offer to run it again.
 */
export function StillDownloading({ title, actionLabel, onAction, guest = false }: Props) {
  const db = useDb()
  const { theme: t } = useTheme()
  const { isSyncing, lastError } = useSyncStatus()
  if (!isSyncing && lastError != null && lastError !== BACKUP_FAILED_MESSAGE) {
    return (
      <ErrorState
        title="The download didn't finish"
        body="Check your connection, then try again. This page opens by itself when it is done."
        onRetry={() => { void syncOnLaunch(db, { guest }) }}
      />
    )
  }
  return (
    <View accessibilityLiveRegion="polite">
      <EmptyState
        icon={<Lineicons icon={CloudRefreshClockwiseOutlined} size={24} color={t.textSecondary} />}
        title={title}
        body="It is still downloading to this device. This page opens by itself when it arrives."
        actionLabel={actionLabel}
        onAction={onAction}
      />
    </View>
  )
}
