import { useEffect, useRef } from 'react'
import { Platform } from 'react-native'
import { usePreventRemove } from '@react-navigation/native'
import { dismissDialog } from '../utils/confirmAction'

/**
 * Exam safety Fix 1 — guards leaving the current screen (swipe-back gesture,
 * the Android hardware back button, and programmatic `router.back()`, which
 * are all the same "remove this screen" navigation action under the hood)
 * behind a confirmation callback while `shouldPrevent` is true.
 *
 * `onAttemptLeave` should show the confirmation (see utils/confirmAction.ts)
 * and, once the student confirms, flip whatever state made `shouldPrevent`
 * true to false and re-issue the navigation (e.g. `router.back()` again) —
 * this hook does not re-dispatch the blocked action itself, so the retried
 * navigation only needs `shouldPrevent` to already be false to go through.
 *
 * When the run ends by itself (the clock submits it), a question still open
 * about leaving or submitting it closes too.
 *
 * Web: the browser's Back has already moved the address by the time the
 * removal is blocked. Step forward again, or the address stays on the previous
 * page and the next Back leaves the site instead of asking.
 */
export function usePreventLeave(shouldPrevent: boolean, onAttemptLeave: () => void): void {
  const href = useRef('')
  usePreventRemove(shouldPrevent, () => {
    if (Platform.OS === 'web' && window.location.href !== href.current) window.history.forward()
    onAttemptLeave()
  })
  useEffect(() => {
    if (Platform.OS === 'web' && shouldPrevent) href.current = window.location.href
  }, [shouldPrevent])
  useEffect(() => (shouldPrevent ? dismissDialog : undefined), [shouldPrevent])
}
