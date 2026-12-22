import { Alert, Platform } from 'react-native'

export interface ConfirmOptions {
  cancelLabel?: string
  /** Style the confirm button as destructive, e.g. leaving or submitting mid-exam. */
  destructive?: boolean
}

/** What the web dialog shows. No `cancelLabel` = a message with one button. */
export interface WebDialog {
  title: string
  message: string
  confirmLabel: string
  cancelLabel?: string
  destructive?: boolean
  onConfirm?: () => void
}

let show: ((dialog: WebDialog | null) => void) | null = null

/** components/ui/WebDialogHost registers here; `null` closes. Returns how to unregister. */
export function setWebDialogHost(next: (dialog: WebDialog | null) => void): () => void {
  show = next
  return () => { if (show === next) show = null }
}

/**
 * Asks before doing something. Native uses the system alert. On the web
 * `Alert.alert` does nothing (react-native-web), so the app's own dialog asks;
 * the browser's box is only the fallback for a page without the host.
 */
export function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
  options: ConfirmOptions = {},
): void {
  const { cancelLabel = 'Cancel', destructive } = options
  if (Platform.OS === 'web') {
    if (show) show({ title, message, confirmLabel, cancelLabel, destructive, onConfirm })
    else if (typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`)) onConfirm()
    return
  }
  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ])
}

/** Tells the student something that needs no choice: one OK button, on every platform. */
export function notify(title: string, message: string): void {
  if (Platform.OS !== 'web') Alert.alert(title, message)
  else if (show) show({ title, message, confirmLabel: 'OK' })
  else if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`)
}

/**
 * Closes an open question whose subject is over, e.g. the exam clock ran out
 * under "Leave the exam?". Web only: a system alert stays until it is answered,
 * so what `onConfirm` does must still be safe late.
 */
export function dismissDialog(): void {
  show?.(null)
}
