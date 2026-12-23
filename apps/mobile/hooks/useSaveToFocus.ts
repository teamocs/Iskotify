import { useCallback, useMemo, useRef, useState } from 'react'
import { confirmRemoveFocus } from '../utils/confirmRemoveFocus'
import type { SnackbarMessage } from '../components/ui/Snackbar'
import type { useFocusListings } from './useFocusListings'

export const SAVE_FAILED = "Couldn't save. Try again."

type Focus = Pick<ReturnType<typeof useFocusListings>, 'focusListings' | 'addListing' | 'removeListing'>

/**
 * Saving an exam or scholarship to Focus from its row in a list: which are
 * saved, the toggle, and the line that confirms it with an Undo. Taking one
 * out asks first, as everywhere else.
 */
export function useSaveToFocus({ focusListings, addListing, removeListing }: Focus) {
  const [message, setMessage] = useState<SnackbarMessage | null>(null)
  const keyRef = useRef(0)
  const busyRef = useRef(new Set<string>())
  const saved = useMemo(() => new Set(focusListings.map(f => f.slug)), [focusListings])

  const say = useCallback((text: string, onUndo?: () => void) => {
    keyRef.current += 1
    setMessage({ key: keyRef.current, text, ...(onUndo ? { actionLabel: 'Undo', onAction: onUndo } : {}) })
  }, [])

  /** One write per listing at a time: a double tap is one save. */
  const run = useCallback(async (slug: string, write: () => Promise<void>, done: () => void) => {
    if (busyRef.current.has(slug)) return
    busyRef.current.add(slug)
    try {
      await write()
      done()
    } catch (e) {
      console.warn('[useSaveToFocus] save failed:', e)
      say(SAVE_FAILED)
    } finally {
      busyRef.current.delete(slug)
    }
  }, [say])

  const remove = useCallback((slug: string) => {
    void run(slug, () => removeListing(slug), () => say('Removed from Focus.'))
  }, [run, removeListing, say])

  const toggle = useCallback((slug: string) => {
    if (saved.has(slug)) { confirmRemoveFocus(() => remove(slug)); return }
    void run(slug, () => addListing(slug), () => say('Added to Focus. See it all in your profile.', () => remove(slug)))
  }, [saved, run, addListing, remove, say])

  const dismiss = useCallback(() => setMessage(null), [])
  return { saved, toggle, say, message, dismiss }
}
