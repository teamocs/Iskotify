import { useState } from 'react'
import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { spacing } from '../../theme/tokens'
import { localDayIndex } from '../../utils/localDay'
import { reminderTimes, type ReminderSlot } from '../../utils/reminderTimes'
import { remindersSupported } from '../../utils/remindersSupported'
import { Button } from '../ui/Button'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Text } from '../ui/Text'
import { TextField } from '../ui/TextField'

export interface QuickReminderPayload {
  title: string
  type: 'text' | 'checklist'
  content: string           // raw text OR JSON-encoded checklist items
  reminderAt: number        // ms epoch, always still ahead when saved
}

interface ChecklistItem {
  id: string
  text: string
  isChecked: boolean
}

interface Props {
  dayStartMs: number                                  // midnight of the selected day
  onSave: (payload: QuickReminderPayload) => void
  onOpenEditor: (payload: QuickReminderPayload) => void
  onCancel?: () => void
}

const TIME = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

function makeChecklistId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function QuickReminderForm({ dayStartMs, onSave, onOpenEditor, onCancel }: Props) {
  const { theme: t } = useTheme()
  const [title, setTitle] = useState('')
  const [mode, setMode] = useState<'text' | 'checklist'>('text')
  const [textContent, setTextContent] = useState('')
  const [items, setItems] = useState<ChecklistItem[]>(() => [{ id: makeChecklistId(), text: '', isChecked: false }])
  const [now, setNow] = useState(() => Date.now())
  const [slot, setSlot] = useState<ReminderSlot>('noon')

  const times = reminderTimes(dayStartMs, now)
  const chosen = times.find(s => s.value === slot) ?? times[0]
  const canSave = title.trim().length > 0

  function submit(send: (payload: QuickReminderPayload) => void) {
    // The form may have been open a while: count again from this moment.
    const current = Date.now()
    const time = reminderTimes(dayStartMs, current).find(s => s.value === chosen?.value)
    if (!time) { setNow(current); return } // it has just gone; show what is left
    const base = { title: title.trim(), reminderAt: time.at }
    send(mode === 'checklist'
      ? { ...base, type: 'checklist', content: JSON.stringify(items.filter(i => i.text.trim() !== '')) }
      : { ...base, type: 'text', content: textContent })
  }

  function updateItem(id: string, text: string) {
    setItems(prev => {
      const next = prev.map(i => (i.id === id ? { ...i, text } : i))
      if (next.length === 0 || next[next.length - 1]!.text.trim() !== '') {
        next.push({ id: makeChecklistId(), text: '', isChecked: false })
      }
      return next
    })
  }

  if (!chosen) {
    const today = localDayIndex(now) === localDayIndex(dayStartMs)
    return (
      <View style={{ paddingVertical: spacing.sm, gap: spacing.md }}>
        <Text role="body" color={t.textSecondary}>
          {today
            ? 'Too late to set a reminder for today. Pick tomorrow or a later day.'
            : 'This day has passed. Pick today or a later day to set a reminder.'}
        </Text>
        {onCancel ? <Button size="sm" variant="ghost" label="Cancel" onPress={onCancel} /> : null}
      </View>
    )
  }

  // Counted from Save, so no clock time that would drift while typing.
  const when = chosen.value === 'hour' ? 'an hour after you save' : `${remindersSupported ? 'at ' : ''}${TIME.format(chosen.at)}`

  return (
    <View style={{ paddingVertical: spacing.sm, gap: spacing.lg }}>
      {/* No autoFocus: it would race the Sheet moving screen-reader focus to its title. */}
      <TextField label="Title" placeholder="What's the reminder?" value={title} onChangeText={setTitle} />

      <View style={{ gap: spacing.sm }}>
        <SegmentedControl
          accessibilityLabel="Reminder time"
          segments={times}
          value={chosen.value}
          onChange={setSlot}
        />
        <Text role="footnote" color={t.textSecondary} accessibilityLiveRegion="polite">
          {remindersSupported ? `Reminds you ${when}.` : `Saved on your calendar for ${when}. A browser can't send the alert.`}
        </Text>
      </View>

      {mode === 'text' ? (
        <View style={{ gap: spacing.xs }}>
          <TextField
            label="Content (optional)"
            placeholder="Anything to remember with it"
            value={textContent}
            onChangeText={setTextContent}
            multiline
          />
          <Button size="sm" variant="ghost" label="Make it a checklist" onPress={() => setMode('checklist')} style={{ marginLeft: -spacing.lg }} />
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {items.map((item, i) => (
            <TextField
              key={item.id}
              label={`Item ${i + 1}`}
              placeholder={i === 0 ? 'First item' : 'Add another'}
              value={item.text}
              onChangeText={txt => updateItem(item.id, txt)}
            />
          ))}
        </View>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }}>
        {onCancel ? <Button size="sm" variant="ghost" label="Cancel" onPress={onCancel} /> : null}
        <Button size="sm" variant="ghost" label="Open in editor" onPress={() => submit(onOpenEditor)} />
        <Button size="sm" label="Save" disabled={!canSave} onPress={() => submit(onSave)} />
      </View>
    </View>
  )
}
