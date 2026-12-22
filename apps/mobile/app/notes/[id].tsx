import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { AppState, View, TextInput, ScrollView, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { eq } from 'drizzle-orm'
import { Lineicons } from '@lineiconshq/react-native-lineicons'
import {
  BoxArchive1Outlined,
  Trash3Outlined,
  Bookmark1Outlined,
  Bell1Outlined,
  Bell1Solid,
  CheckOutlined,
  XmarkOutlined,
  Alarm1Outlined,
  PlusOutlined,
  FileQuestionOutlined,
} from '@lineiconshq/free-icons'
import { useTheme } from '../../theme/ThemeContext'
import { iosTextStyle, radius, spacing, weight } from '../../theme/tokens'
import { useDb } from '../../hooks/useDb'
import { schedulePushUserData } from '../../services/pushScheduler'
import { invalidate } from '../../services/queryCache'
import { useNoteLabels } from '../../hooks/useNoteLabels'
import { useSafeInsets } from '../../hooks/useSafeInsets'
import { insertNote, parseChecklistItems, type NoteColor, type NoteType, type ChecklistItem } from '../../hooks/useNotes'
import { notes as notesTable } from '../../db/schema'
import { remindersSupported } from '../../utils/remindersSupported'
import { syncNoteReminders } from '../../services/noteReminders'
import { requestNotificationPermissions, scheduleNoteReminder, cancelNoteReminder } from '../../services/notifications'
import { confirmAction } from '../../utils/confirmAction'
import { Screen } from '../../components/ui/Screen'
import { Sheet } from '../../components/ui/Sheet'
import { Button } from '../../components/ui/Button'
import { Skeleton } from '../../components/ui/Skeleton'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { decorative, focusRing } from '../../components/ui/a11y'
import { PressableScale } from '../../components/ui/Pressable'
import { Text } from '../../components/ui/Text'
import { InsetGroup, InsetRow } from '../../components/ui/InsetGroup'
import { DetailTopBar, goBackOr } from '../../components/explore/DetailTopBar'
import { NOTE_SWATCHES, noteSurface, noteSwatchBorder, noteTone } from '../../components/notes/noteTone'

// ── Reminder quick-pick options ──────────────────────────────────────────────

function getReminderOptions(): { label: string; sub: string; ms: number }[] {
  const now = new Date()
  const inOneHour = new Date(now.getTime() + 60 * 60 * 1000)
  const tonight = new Date(now); tonight.setHours(21, 0, 0, 0)
  const tomorrow9 = new Date(now); tomorrow9.setDate(now.getDate() + 1); tomorrow9.setHours(9, 0, 0, 0)
  const nextMonday = new Date(now)
  const daysUntilMon = (8 - now.getDay()) % 7 || 7
  nextMonday.setDate(now.getDate() + daysUntilMon); nextMonday.setHours(9, 0, 0, 0)

  const opts: { label: string; sub: string; ms: number }[] = []
  opts.push({ label: 'In 1 hour', sub: inOneHour.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), ms: inOneHour.getTime() })
  if (tonight > now) opts.push({ label: 'Tonight', sub: '9:00 PM', ms: tonight.getTime() })
  opts.push({ label: 'Tomorrow morning', sub: tomorrow9.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + ', 9:00 AM', ms: tomorrow9.getTime() })
  opts.push({ label: 'Next week', sub: nextMonday.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) + ', 9:00 AM', ms: nextMonday.getTime() })
  return opts
}

function formatReminderFull(ms: number): string {
  const d = new Date(ms)
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) +
    ' at ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

// ── Small controls ───────────────────────────────────────────────────────────

/** 44pt icon button with a spoken name and a keyboard focus ring. */
function ToolButton({ label, onPress, active, children }: {
  label: string
  onPress: () => void
  active?: boolean
  children: React.ReactNode
}) {
  const { theme: t } = useTheme()
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed, hovered, focused }) => {
        return [
          {
            width: 44, height: 44, borderRadius: radius.button, borderCurve: 'continuous',
            alignItems: 'center', justifyContent: 'center',
            backgroundColor: active ? t.accentSurface : pressed || hovered ? t.surface2 : 'transparent',
          },
          focusRing(t.focusRing, focused),
        ]
      }}
    >
      <View {...decorative}>{children}</View>
    </PressableScale>
  )
}

/** A checklist tick box: 44pt target, 22pt drawn box. */
function CheckBox({ checked, label, onPress }: { checked: boolean; label: string; onPress: () => void }) {
  const { theme: t } = useTheme()
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      aria-checked={checked}
      style={({ focused }) => {
        return [
          { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.field },
          focusRing(t.focusRing, focused),
        ]
      }}
    >
      <View
        {...decorative}
        style={{
          width: 22, height: 22, borderRadius: 6, borderWidth: 1.5,
          borderColor: checked ? t.textSecondary : t.inputBorder,
          backgroundColor: checked ? t.textSecondary : 'transparent',
          alignItems: 'center', justifyContent: 'center',
        }}
      >
        {checked ? <Lineicons icon={CheckOutlined} size={14} color={t.surface} /> : null}
      </View>
    </PressableScale>
  )
}

/** One label in the picker sheet: the whole row is a checkbox (aria-checked). */
function LabelCheckRow({ name, checked, last, onPress }: {
  name: string
  checked: boolean
  last: boolean
  onPress: () => void
}) {
  const { theme: t } = useTheme()
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={name}
      aria-checked={checked}
      style={({ pressed, hovered, focused }) => [
        {
          flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52,
          paddingHorizontal: spacing.lg,
          backgroundColor: pressed ? t.surface2 : hovered ? t.surfaceSubtle : 'transparent',
        },
        focusRing(t.focusRing, focused),
      ]}
    >
      <Text role="body" style={{ flex: 1, paddingVertical: spacing.sm }}>{name}</Text>
      <View
        {...decorative}
        style={{
          width: 24, height: 24, borderRadius: 6, borderWidth: 1.5,
          borderColor: checked ? t.accent : t.inputBorder,
          backgroundColor: checked ? t.accent : 'transparent',
          alignItems: 'center', justifyContent: 'center',
        }}
      >
        {checked ? <Lineicons icon={CheckOutlined} size={14} color={t.textInverse} /> : null}
      </View>
      {last ? null : (
        <View
          {...decorative}
          style={{
            position: 'absolute', left: spacing.lg, right: 0, bottom: 0,
            height: StyleSheet.hairlineWidth, backgroundColor: t.divider,
          }}
        />
      )}
    </PressableScale>
  )
}

// ── Main component ───────────────────────────────────────────────────────────

export default function NoteEditorScreen() {
  // `type` comes with a new note: it is not in the database until its first edit.
  const { id, type: newType } = useLocalSearchParams<{ id: string; type?: string }>()
  const { theme: t } = useTheme()
  const insets = useSafeInsets()
  const db = useDb()
  const { labels, assignedLabelIds, assignLabel, unassignLabel } = useNoteLabels()

  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [type, setType] = useState<NoteType>('text')
  const [color, setColor] = useState<NoteColor>(null)
  const [checkItems, setCheckItems] = useState<ChecklistItem[]>([])
  const [showLabelPicker, setShowLabelPicker] = useState(false)
  const [showReminderPicker, setShowReminderPicker] = useState(false)
  const [assignedIds, setAssignedIds] = useState<string[]>([])
  const [reminderAt, setReminderAt] = useState<number | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [missing, setMissing] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // The edit still waiting for the debounce; written at once when the screen closes.
  const editingRef = useRef(false)
  const unsavedRef = useRef<(() => Promise<void>) | null>(null)
  // Set while a new note is still unwritten; `written` is the insert once it starts.
  const unwrittenRef = useRef<NoteType | null>(null)
  const writtenRef = useRef<Promise<void> | null>(null)
  const reminderOpts = useMemo(() => getReminderOptions(), [])

  // Load note on mount
  useEffect(() => {
    if (!id) return
    let cancelled = false
    void db.select().from(notesTable).where(eq(notesTable.id, id)).limit(1).then(rows => {
      if (cancelled) return
      const row = rows[0]
      if (!row) {
        if (newType !== 'text' && newType !== 'checklist') { setMissing(true); return }
        unwrittenRef.current = newType
        setType(newType)
        setLoaded(true)
        return
      }
      setTitle(row.title)
      setContent(row.content)
      setType(row.type as NoteType)
      setColor((row.color as NoteColor) ?? null)
      setReminderAt(row.reminderAt ?? null)
      if (row.type === 'checklist') {
        setCheckItems(parseChecklistItems(row.content))
      }
      setLoaded(true)
    }).catch(e => {
      console.warn('[notes] load failed:', e)
      if (!cancelled) setFailed(true)
    })
    assignedLabelIds(id)
      .then(ids => { if (!cancelled) setAssignedIds(ids) })
      .catch(e => console.warn('[notes] labels failed:', e))
    return () => { cancelled = true }
  }, [id, db, assignedLabelIds, attempt, newType])

  /** Resolves once the note is in the database, writing it first if it is new. */
  const ensureWritten = useCallback(async () => {
    const fresh = unwrittenRef.current
    if (fresh && id) {
      unwrittenRef.current = null
      writtenRef.current = insertNote(db, id, fresh).catch(e => {
        unwrittenRef.current = fresh // the next edit tries again
        throw e
      })
    }
    await writtenRef.current
  }, [db, id])

  // Auto-save debounced 500ms
  const save = useCallback(async (t2: string, c2: string, ci: ChecklistItem[], clr: NoteColor) => {
    if (!id || !loaded) return
    const blank = !t2.trim() && !c2.trim() && !clr && !ci.some(item => item.text.trim())
    if (blank && unwrittenRef.current) return
    // No wait for a note that is already stored: the write on closing must start at once.
    if (unwrittenRef.current || writtenRef.current) await ensureWritten()
    const finalContent = type === 'checklist' ? JSON.stringify(ci) : c2
    await db.update(notesTable)
      .set({ title: t2, content: finalContent, color: clr, updatedAt: Date.now() })
      .where(eq(notesTable.id, id))
    schedulePushUserData(db)
  }, [id, loaded, type, db, ensureWritten])

  useEffect(() => {
    if (!loaded) return
    // The first run is the note as it was read, not an edit.
    if (!editingRef.current) { editingRef.current = true; return }
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    unsavedRef.current = () => save(title, content, checkItems, color)
    saveTimerRef.current = setTimeout(() => {
      const write = () => save(title, content, checkItems, color)
      unsavedRef.current = null
      write().catch(e => {
        console.warn('[notes] save failed:', e)
        unsavedRef.current ??= write // closing the note tries once more
      })
    }, unwrittenRef.current ? 0 : 500) // a new note joins the list with its first letter
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [title, content, checkItems, color, loaded, save])

  const flush = useCallback(() => {
    const write = unsavedRef.current
    unsavedRef.current = null
    void write?.().catch(e => console.warn('[notes] save failed:', e))
  }, [])
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { if (state !== 'active') flush() })
    return () => { sub.remove(); flush() }
  }, [flush])

  const handleArchive = useCallback(async () => {
    if (!id) return
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    unsavedRef.current = null
    await save(title, content, checkItems, color)
    await db.update(notesTable).set({ isArchived: true, updatedAt: Date.now() }).where(eq(notesTable.id, id))
    schedulePushUserData(db)
    void syncNoteReminders(db)
    goBackOr('/notes')
  }, [id, db, save, title, content, checkItems, color])

  const handleDelete = useCallback(() => {
    confirmAction(
      'Move to trash',
      'Move this note to trash? Trash is emptied after 7 days.',
      'Move to trash',
      async () => {
        if (!id) return
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
        unsavedRef.current = null
        await save(title, content, checkItems, color)
        await db.update(notesTable).set({ isTrashed: true, trashedAt: Date.now(), updatedAt: Date.now() }).where(eq(notesTable.id, id))
        schedulePushUserData(db)
        void syncNoteReminders(db)
        goBackOr('/notes')
      },
      { destructive: true },
    )
  }, [id, db, save, title, content, checkItems, color])

  const addCheckItem = useCallback(() => {
    const newItem: ChecklistItem = {
      id: `ci_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: '',
      isChecked: false,
    }
    setCheckItems(prev => [...prev, newItem])
  }, [])

  const toggleCheck = useCallback((itemId: string) => {
    setCheckItems(prev => prev.map(ci => ci.id === itemId ? { ...ci, isChecked: !ci.isChecked } : ci))
  }, [])

  const updateCheckText = useCallback((itemId: string, text: string) => {
    setCheckItems(prev => prev.map(ci => ci.id === itemId ? { ...ci, text } : ci))
  }, [])

  const removeCheckItem = useCallback((itemId: string) => {
    setCheckItems(prev => prev.filter(ci => ci.id !== itemId))
  }, [])

  const toggleLabelAssign = useCallback(async (labelId: string) => {
    if (!id) return
    await ensureWritten()
    if (assignedIds.includes(labelId)) {
      await unassignLabel(id, labelId)
      setAssignedIds(prev => prev.filter(l => l !== labelId))
    } else {
      await assignLabel(id, labelId)
      setAssignedIds(prev => [...prev, labelId])
    }
  }, [assignedIds, id, assignLabel, unassignLabel, ensureWritten])

  const handleSetReminder = useCallback(async (ms: number | null) => {
    if (!id) return
    setReminderAt(ms)
    setShowReminderPicker(false)
    await ensureWritten()
    await db.update(notesTable)
      .set({ reminderAt: ms, updatedAt: Date.now() })
      .where(eq(notesTable.id, id))
    schedulePushUserData(db)
    if (ms != null) {
      await requestNotificationPermissions()
      await scheduleNoteReminder(id, title, new Date(ms))
    } else {
      await cancelNoteReminder(id)
    }
    invalidate('home:') // Today and the calendar list reminders
  }, [id, db, title, ensureWritten])

  const hasActiveReminder = reminderAt != null && reminderAt > Date.now()
  const unchecked = checkItems.filter(ci => !ci.isChecked)
  const checked = checkItems.filter(ci => ci.isChecked)
  const tone = noteTone(color)
  const webInput = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null

  const header = <DetailTopBar bare fallbackHref="/notes" />

  if (missing) {
    return (
      <Screen header={header}>
        <Stack.Screen options={{ headerShown: false }} />
        <EmptyState
          icon={<Lineicons icon={FileQuestionOutlined} size={26} color={t.textSecondary} />}
          title="This note is gone"
          body="It may have been deleted forever from the trash."
          actionLabel="Back to notes"
          onAction={() => router.replace('/notes' as never)}
        />
      </Screen>
    )
  }

  if (failed) {
    return (
      <Screen header={header}>
        <Stack.Screen options={{ headerShown: false }} />
        <ErrorState
          title="Couldn't open this note"
          body="Something went wrong reading it on this device. Your note is still saved."
          onRetry={() => { setFailed(false); setAttempt(n => n + 1) }}
        />
      </Screen>
    )
  }

  if (!loaded) {
    return (
      <Screen header={header}>
        <Stack.Screen options={{ headerShown: false }} />
        <View accessible accessibilityLabel="Loading note" aria-busy style={{ gap: spacing.md, paddingTop: spacing.sm }}>
          <Skeleton width="60%" height={32} />
          <Skeleton height={240} radius={radius.card} />
        </View>
      </Screen>
    )
  }

  const checklistRow = (item: ChecklistItem) => (
    <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginLeft: -spacing.md }}>
      <CheckBox checked={item.isChecked} label={item.text || 'List item'} onPress={() => toggleCheck(item.id)} />
      {item.isChecked ? (
        <Text role="body" color={t.textSecondary} style={{ flex: 1, textDecorationLine: 'line-through' }}>
          {item.text}
        </Text>
      ) : (
        <TextInput
          style={[iosTextStyle('body', t.textPrimary), { flex: 1, minHeight: 44 }, webInput]}
          value={item.text}
          onChangeText={t2 => updateCheckText(item.id, t2)}
          accessibilityLabel={item.text ? `Edit ${item.text}` : 'New list item'}
          placeholder="List item"
          placeholderTextColor={t.textTertiary}
          onSubmitEditing={addCheckItem}
          submitBehavior="submit"
          maxFontSizeMultiplier={2}
        />
      )}
      <ToolButton label={`Remove ${item.text || 'list item'}`} onPress={() => removeCheckItem(item.id)}>
        <Lineicons icon={XmarkOutlined} size={16} color={t.textSecondary} />
      </ToolButton>
    </View>
  )

  return (
    <Screen
      header={header}
      scroll={false}
      contentContainerStyle={{ paddingBottom: insets.bottom + spacing.lg }}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View
          style={{
            flex: 1,
            backgroundColor: noteSurface(t, color),
            borderRadius: radius.card,
            borderCurve: 'continuous',
            borderWidth: 1,
            borderColor: t.border,
            overflow: 'hidden',
          }}
        >
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: spacing.xl, gap: spacing.md }}
            keyboardShouldPersistTaps="handled"
          >
            <TextInput
              style={[iosTextStyle('title1', t.textPrimary), webInput]}
              accessibilityLabel="Note title"
              placeholder="Title"
              placeholderTextColor={t.textTertiary}
              value={title}
              onChangeText={setTitle}
              returnKeyType="next"
              maxFontSizeMultiplier={1.6}
            />

            {hasActiveReminder ? (
              <PressableScale
                onPress={() => setShowReminderPicker(true)}
                accessibilityRole="button"
                accessibilityLabel={`Reminder set for ${formatReminderFull(reminderAt!)}. Change it.`}
                style={({ focused }) => {
                  return [
                    {
                      alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
                      minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.capsule,
                      backgroundColor: t.accentSurface, borderWidth: 1, borderColor: t.accentBorder,
                    },
                    focusRing(t.focusRing, focused),
                  ]
                }}
              >
                <View {...decorative}><Lineicons icon={Bell1Solid} size={14} color={t.accentText} /></View>
                <Text role="footnote" color={t.accentText} style={weight('600')}>{formatReminderFull(reminderAt!)}</Text>
              </PressableScale>
            ) : null}

            {type === 'text' ? (
              <TextInput
                style={[iosTextStyle('body', t.textPrimary), { minHeight: 240 }, webInput]}
                accessibilityLabel="Note text"
                placeholder="Start writing"
                placeholderTextColor={t.textTertiary}
                value={content}
                onChangeText={setContent}
                multiline
                textAlignVertical="top"
                maxFontSizeMultiplier={2}
              />
            ) : (
              <View>
                {unchecked.map(checklistRow)}
                <View style={{ alignSelf: 'flex-start', marginLeft: -spacing.md }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    label="Add item"
                    onPress={addCheckItem}
                    icon={<Lineicons icon={PlusOutlined} size={16} color={t.accentText} />}
                  />
                </View>
                {checked.length > 0 ? (
                  <>
                    <Text role="footnote" color={t.textSecondary} style={[weight('600'), { marginTop: spacing.md }]}>
                      {`${checked.length} checked`}
                    </Text>
                    {checked.map(checklistRow)}
                  </>
                ) : null}
              </View>
            )}
          </ScrollView>

          {/* Toolbar: colour radios, then the note's actions — inside the column. */}
          <View
            style={{
              flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
              columnGap: spacing.md, rowGap: spacing.xs,
              borderTopWidth: 1, borderTopColor: t.border,
              paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
            }}
          >
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Note colour"
              style={{ flexDirection: 'row', flexWrap: 'wrap' }}
            >
              {NOTE_SWATCHES.map(sw => {
                const on = sw.tone === tone
                return (
                  <PressableScale
                    key={sw.tone}
                    onPress={() => setColor(sw.key)}
                    accessibilityRole="radio"
                    accessibilityLabel={sw.name}
                    aria-checked={on}
                    style={({ focused }) => {
                      return [
                        { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.capsule },
                        focusRing(t.focusRing, focused),
                      ]
                    }}
                  >
                    <View
                      {...decorative}
                      style={{
                        width: 30, height: 30, borderRadius: radius.capsule,
                        borderWidth: on ? 2 : 1,
                        borderColor: on ? t.accent : noteSwatchBorder(t, sw.key),
                        backgroundColor: t.bg,
                        overflow: 'hidden',
                      }}
                    >
                      <View style={{ flex: 1, backgroundColor: noteSurface(t, sw.key), alignItems: 'center', justifyContent: 'center' }}>
                        {on ? <Lineicons icon={CheckOutlined} size={14} color={t.textPrimary} /> : null}
                      </View>
                    </View>
                  </PressableScale>
                )
              })}
            </View>
            <View style={{ flexDirection: 'row' }}>
              {remindersSupported ? (
                <ToolButton
                  label={hasActiveReminder ? 'Reminder, set' : 'Reminder'}
                  active={hasActiveReminder}
                  onPress={() => setShowReminderPicker(true)}
                >
                  <Lineicons icon={hasActiveReminder ? Bell1Solid : Bell1Outlined} size={20} color={hasActiveReminder ? t.accentText : t.textPrimary} />
                </ToolButton>
              ) : null}
              <ToolButton
                label={assignedIds.length > 0 ? `Labels, ${assignedIds.length} assigned` : 'Labels'}
                active={assignedIds.length > 0}
                onPress={() => setShowLabelPicker(true)}
              >
                <Lineicons icon={Bookmark1Outlined} size={20} color={assignedIds.length > 0 ? t.accentText : t.textPrimary} />
              </ToolButton>
              <ToolButton label="Archive note" onPress={() => void handleArchive()}>
                <Lineicons icon={BoxArchive1Outlined} size={20} color={t.textPrimary} />
              </ToolButton>
              <ToolButton label="Move note to trash" onPress={handleDelete}>
                <Lineicons icon={Trash3Outlined} size={20} color={t.dangerStrong} />
              </ToolButton>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      <Sheet visible={showLabelPicker} title="Labels" onClose={() => setShowLabelPicker(false)}>
        {labels.length === 0 ? (
          <View style={{ gap: spacing.md, paddingVertical: spacing.sm }}>
            <Text role="body" color={t.textSecondary}>
              No labels yet. Create them on the Labels page.
            </Text>
            <Button
              variant="secondary"
              label="Manage labels"
              onPress={() => { setShowLabelPicker(false); router.push('/notes/labels' as never) }}
            />
          </View>
        ) : (
          <InsetGroup inset={false} testID="note-label-picker">
            {labels.map((label, index) => (
              <LabelCheckRow
                key={label.id}
                name={label.name}
                checked={assignedIds.includes(label.id)}
                last={index === labels.length - 1}
                onPress={() => void toggleLabelAssign(label.id)}
              />
            ))}
          </InsetGroup>
        )}
      </Sheet>

      <Sheet visible={showReminderPicker} title="Set a reminder" onClose={() => setShowReminderPicker(false)}>
        <InsetGroup inset={false} testID="note-reminder-options">
          {reminderOpts.map(opt => {
            const current = reminderAt != null && opt.ms === reminderAt
            return (
              <InsetRow
                key={opt.label}
                icon={Alarm1Outlined}
                title={opt.label}
                subtitle={opt.sub}
                onPress={() => void handleSetReminder(opt.ms)}
                chevron={false}
                trailing={current ? <Lineicons icon={CheckOutlined} size={16} color={t.accentText} /> : undefined}
              />
            )
          })}
        </InsetGroup>
        {hasActiveReminder ? (
          <View style={{ marginTop: spacing.md }}>
            <Button variant="danger" label="Remove reminder" fullWidth onPress={() => void handleSetReminder(null)} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  )
}
