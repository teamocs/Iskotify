import { useEffect } from 'react'
import { router, type Href } from 'expo-router'
import { useDb } from '../hooks/useDb'
import { onNotificationTap } from '../services/notifications'
import { getDueCounts } from '../services/srsAggregates'
import { notificationRoute } from '../utils/notificationRoute'

/**
 * Opens what a tapped reminder is about: the due cards, the exam or
 * scholarship, or the note. Waits for `enabled` (the launch routing), so a
 * tap that starts the app lands on top of the right first screen.
 */
export function NotificationTaps({ enabled }: { enabled: boolean }) {
  const db = useDb()
  useEffect(() => {
    if (!enabled) return
    return onNotificationTap(id => {
      void (async () => {
        const due = id === 'daily-practice' ? await getDueCounts(db).then(c => c.total, () => 0) : 0
        const route = notificationRoute(id, due)
        if (!route) return
        // The tabs are already at the bottom of the stack: go back to them, never a second set.
        if (route.startsWith('/(tabs)')) router.dismissTo(route as Href)
        else router.push(route as Href)
      })()
    })
  }, [db, enabled])
  return null
}
