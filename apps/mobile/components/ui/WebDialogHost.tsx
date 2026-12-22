import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { usePathname } from 'expo-router'
import { spacing } from '../../theme/tokens'
import { setWebDialogHost, type WebDialog } from '../../utils/confirmAction'
import { Button } from './Button'
import { Sheet } from './Sheet'
import { Text } from './Text'

const MESSAGE_ID = 'web-dialog-message'

/**
 * The web's confirm and message dialog, mounted once at the root
 * (utils/confirmAction.ts). Closing it any way but the confirm button is a "no",
 * and so is moving to another page.
 */
export function WebDialogHost() {
  // The last dialog stays set while the sheet slides away, so its words do not blink out.
  const [dialog, setDialog] = useState<(WebDialog & { id: number }) | null>(null)
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    let id = 0
    return setWebDialogHost(next => {
      if (next) setDialog({ ...next, id: ++id })
      setOpen(!!next)
    })
  }, [])
  useEffect(() => setOpen(false), [pathname])

  if (!dialog) return null
  const close = () => setOpen(false)
  const confirm = () => {
    if (!open) return // Enter pressed again while the sheet slides away
    close()
    dialog.onConfirm?.()
  }
  return (
    // A new key each time: react-native-web stacks modals in the order they
    // mounted, so a reused sheet would open under any sheet mounted since.
    <Sheet
      key={dialog.id}
      visible={open}
      title={dialog.title}
      onClose={close}
      describedBy={MESSAGE_ID}
      footer={(
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {dialog.cancelLabel ? <Button label={dialog.cancelLabel} variant="secondary" onPress={close} style={{ flexGrow: 1 }} /> : null}
          <Button
            label={dialog.confirmLabel}
            variant={dialog.destructive ? 'danger' : 'primary'}
            onPress={confirm}
            style={{ flexGrow: 1 }}
          />
        </View>
      )}
    >
      <Text role="body" nativeID={MESSAGE_ID} maxFontSizeMultiplier={1.6}>{dialog.message}</Text>
    </Sheet>
  )
}
