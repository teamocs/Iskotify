import { confirmAction } from './confirmAction'

/** Leaving Focus loses the place in the order, so it asks first. */
export function confirmRemoveFocus(remove: () => void): void {
  confirmAction(
    'Remove from your focus?',
    'It leaves Today and its countdown. Your practice history stays.',
    'Remove',
    remove,
    { cancelLabel: 'Keep it' },
  )
}
