import { useState, useEffect, useMemo, useCallback } from 'react'
import { View, type ScrollViewProps } from 'react-native'
import { router } from 'expo-router'
import { eq } from 'drizzle-orm'
import { useTheme } from '../../theme/ThemeContext'
import { useDb } from '../../hooks/useDb'
import { useBreakpoint, columnCount } from '../../hooks/useBreakpoint'
import { admissionsUpdates, notes as notesTable } from '../../db/schema'
import {
  upcomingEvents,
  daysUntil,
  type FeedItem,
} from '../../utils/admissionsFeed'
import { NewsDetailModal } from '../updates/NewsDetailModal'
import { ScreenScroll } from '../ui/ScreenScroll'
import { Card } from '../ui/Card'
import { InsetGroup, InsetRow } from '../ui/InsetGroup'
import { SectionHeader } from '../ui/SectionHeader'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { Skeleton } from '../ui/Skeleton'
import { Text } from '../ui/Text'
import { EmptyState } from '../ui/EmptyState'
import { ErrorState } from '../ui/ErrorState'
import { CalendarStrip } from '../calendar/CalendarStrip'
import { StillDownloading } from '../StillDownloading'
import { DateActionSheet } from '../calendar/DateActionSheet'
import { MonthSheet } from '../calendar/MonthSheet'
import { spacing } from '../../theme/tokens'
import { invalidate } from '../../services/queryCache'
import { useFirstDownload } from '../../hooks/useFirstDownload'
import { useHomeStats } from '../../hooks/useHomeStats'
import { requestNotificationPermissions, scheduleNoteReminder, cancelNoteReminder } from '../../services/notifications'
import type { QuickReminderPayload } from '../calendar/QuickReminderForm'
import { fmtShortDate, sourceHost, type BadgeSpec } from './exploreModel'
import { DateTile } from './DateTile'
import { isCurrentNews, isPastNews, orderNews } from './newsModel'
import { AppIcon } from '../icons/AppIcon'
import { newsSources } from '../../utils/newsSources'
import { useLatestRequest } from './useLatestRequest'
import { reminderDayIndices } from '../../utils/localDay'
import { schedulePushUserData } from '../../services/pushScheduler'

// ── Severity ───────────────────────────────────────────────────────────────────

type SeverityKey = 'urgent' | 'important' | 'info' | 'no_change'

const SEVERITY: Record<SeverityKey, BadgeSpec> = {
  urgent:    { label: 'Urgent', tone: 'danger' },
  important: { label: 'Important', tone: 'warning' },
  info:      { label: 'Info', tone: 'neutral' },
  no_change: { label: 'No change', tone: 'success' },
}

function severityBadge(severity: string): BadgeSpec {
  return SEVERITY[severity as SeverityKey] ?? SEVERITY.info
}

/** How soon an ISO event date is. Red only for today/tomorrow; amber within a week. */
function eventWhen(days: number): BadgeSpec {
  if (days === 0) return { label: 'Today', tone: 'danger' }
  if (days === 1) return { label: 'Tomorrow', tone: 'danger' }
  return { label: `In ${days} days`, tone: days <= 7 ? 'warning' : 'neutral' }
}

/** Local midnight of an ISO yyyy-mm-dd date. */
function isoToMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).getTime()
}

// ── Sections ───────────────────────────────────────────────────────────────────

const UPCOMING_SHOWN = 8
const NEWS_SHOWN = 5
/** How many more each tap adds. */
const NEWS_PAGE = 20

function UpcomingDates({ items, onOpen }: { items: FeedItem[]; onOpen: (item: FeedItem) => void }) {
  const events = upcomingEvents(items).slice(0, UPCOMING_SHOWN)
  if (events.length === 0) return null
  return (
    <View>
      <SectionHeader title="Upcoming dates" />
      <InsetGroup inset={false} testID="upcoming-dates">
        {events.map(item => {
          const when = eventWhen(daysUntil(item.eventDate!))
          // The trust rule: where the date comes from, when the feed names a source.
          const host = sourceHost(newsSources(item.sources)[0]?.url)
          const sub = [item.schoolName, item.eventType, host ? `Source: ${host}` : null].filter(Boolean).join(' · ')
          const exact = fmtShortDate(isoToMs(item.eventDate!))
          return (
            <InsetRow
              key={item.id}
              leading={<DateTile date={item.eventDate!} />}
              title={item.title}
              subtitle={sub || undefined}
              trailing={<Badge label={when.label} tone={when.tone} />}
              chevron={false}
              onPress={() => onOpen(item)}
              accessibilityLabel={[item.title, exact, when.label, sub].filter(Boolean).join(', ')}
              accessibilityHint="Opens the full announcement"
            />
          )
        })}
      </InsetGroup>
    </View>
  )
}

/** One announcement: who it is from and when it was posted; its text is a tap away. */
function NewsRow({ item, onOpen }: { item: FeedItem; onOpen: (item: FeedItem) => void }) {
  const past = isPastNews(item)
  const current = isCurrentNews(item)
  const sev = severityBadge(item.severity)
  // How urgent it was only matters while it still is.
  const badge: BadgeSpec | null = past ? { label: 'Passed', tone: 'neutral' }
    : current && (item.severity === 'urgent' || item.severity === 'important') ? sev : null
  const posted = item.reportDate ? `Posted ${fmtShortDate(isoToMs(item.reportDate.slice(0, 10)))}` : null
  const sub = [item.schoolName, posted].filter(Boolean).join(' · ')
  const title = current ? `${sev.label}: ${item.title}` : item.title
  return (
    <InsetRow
      title={item.title}
      subtitle={sub || undefined}
      trailing={badge ? <Badge label={badge.label} tone={badge.tone} /> : null}
      onPress={() => onOpen(item)}
      accessibilityLabel={[title, sub, past ? 'Passed' : null].filter(Boolean).join(', ')}
      accessibilityHint="Opens the full announcement"
    />
  )
}

/** A few current items; the full list, ending with news about days gone by, is one tap away. */
function AdmissionsNews({ items, onOpen }: { items: FeedItem[]; onOpen: (item: FeedItem) => void }) {
  const { theme: t } = useTheme()
  const [more, setMore] = useState(0)
  const { current, older } = useMemo(() => orderNews(items), [items])
  const first = Math.min(current.length, NEWS_SHOWN)
  const shown = [...current, ...older].slice(0, first + more)
  return (
    <View>
      <SectionHeader title="Admissions news" />
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<AppIcon name="news" size={26} color={t.textSecondary} />}
            title="No admissions news yet"
            body="School announcements, exam dates and result releases show up here as they are published."
          />
        </Card>
      ) : (
        <View style={{ gap: spacing.xs }}>
          {shown.length > 0 ? (
            <InsetGroup inset={false}>
              {shown.map(item => <NewsRow key={item.id} item={item} onOpen={onOpen} />)}
            </InsetGroup>
          ) : (
            <Text role="footnote" color={t.textSecondary}>Nothing new right now.</Text>
          )}
          {items.length > shown.length ? (
            <Button
              label={`Show more news (${items.length - shown.length})`}
              variant="ghost"
              size="sm"
              onPress={() => setMore(n => n + NEWS_PAGE)}
            />
          ) : null}
        </View>
      )}
    </View>
  )
}

function NewsSkeleton() {
  return (
    <View testID="news-skeleton" accessible accessibilityLabel="Loading admissions news" aria-busy style={{ gap: spacing.md }}>
      <Skeleton width="40%" height={18} />
      {[0, 1, 2].map(i => (
        <View key={i} style={{ gap: spacing.sm }}>
          <Skeleton width="85%" height={16} />
          <Skeleton width="60%" height={12} />
        </View>
      ))}
    </View>
  )
}

function NewsColumn({ status, download, items, onOpen, onRetry }: {
  status: 'loading' | 'ready' | 'error'
  /** 'settled' once there is news to show, or there really is none. */
  download: ReturnType<typeof useFirstDownload>
  items: FeedItem[]
  onOpen: (item: FeedItem) => void
  onRetry: () => void
}) {
  if (status === 'error') return <ErrorState title="Couldn't load admissions news" onRetry={onRetry} />
  if (status === 'loading' || download === 'checking') return <NewsSkeleton />
  if (download === 'downloading') return <StillDownloading title="Getting admissions news ready" />
  return <AdmissionsNews items={items} onOpen={onOpen} />
}

// ── Explore › News & dates ─────────────────────────────────────────────────────

/**
 * The former Updates tab, now Explore's "News & dates" section: calendar
 * strip, results tracker, upcoming dates and admissions news. Explore owns the
 * screen header and safe area; this renders the body only. On desktop the
 * dates column sits beside the news column.
 */
export function NewsFeed({ refreshKey = 0, refreshControl }: { refreshKey?: number; refreshControl?: ScrollViewProps['refreshControl'] } = {}) {
  const db = useDb()
  const twoUp = columnCount(useBreakpoint()) === 2
  const [items, setItems] = useState<FeedItem[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [selected, setSelected] = useState<FeedItem | null>(null)

  // Calendar state
  // The day stays put while its sheet slides away.
  const [dayMs, setDayMs] = useState(0)
  const [dayOpen, setDayOpen] = useState(false)
  const openDay = useCallback((ms: number) => { setDayMs(ms); setDayOpen(true) }, [])
  const [showMonth, setShowMonth] = useState(false)
  const { importantDayIndices, practiceDayIndices, noteReminders, refresh } = useHomeStats()
  const importantDays = useMemo(() => new Set(importantDayIndices), [importantDayIndices])
  const practiceDays = useMemo(() => new Set(practiceDayIndices), [practiceDayIndices])
  const reminderDays = useMemo(() => reminderDayIndices(noteReminders), [noteReminders])

  // ── Reminders ────────────────────────────────────────────────────────────────

  async function insertReminder(payload: QuickReminderPayload): Promise<string> {
    const id = `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    const now = Date.now()
    await db.insert(notesTable).values({
      id,
      title: payload.title,
      content: payload.content,
      type: payload.type,
      isPinned: false,
      isArchived: false,
      isTrashed: false,
      reminderAt: payload.reminderAt,
      createdAt: now,
      updatedAt: now,
    })
    schedulePushUserData(db)
    try {
      await requestNotificationPermissions()
      await scheduleNoteReminder(id, payload.title, new Date(payload.reminderAt))
    } catch (err) {
      console.warn('[news/reminder] schedule failed:', err)
    }
    setDayOpen(false)
    invalidate('home:') // the calendar's marks come from this cache
    return id
  }

  async function handleSaveReminder(payload: QuickReminderPayload) {
    await insertReminder(payload)
  }

  async function handleSaveAndOpenEditor(payload: QuickReminderPayload) {
    const id = await insertReminder(payload)
    router.push(`/notes/${id}`)
  }

  async function handleDeleteReminder(noteId: string) {
    await db.update(notesTable)
      .set({ reminderAt: null, updatedAt: Date.now() })
      .where(eq(notesTable.id, noteId))
    schedulePushUserData(db)
    try { await cancelNoteReminder(noteId) } catch { /* already cancelled */ }
    invalidate('home:') // the calendar's marks come from this cache
  }

  function handleOpenNoteEditor(noteId: string) {
    setDayOpen(false)
    router.push(`/notes/${noteId}`)
  }

  function handleOpenListing(slug: string) {
    setDayOpen(false)
    router.push(`/listings/${slug}`)
  }

  // ── Admissions feed ───────────────────────────────────────────────────────────

  // Mount, header refresh and retry can overlap: apply only the newest read,
  // and nothing after unmount.
  const beginLoad = useLatestRequest()
  const loadFeed = useCallback(async () => {
    const isCurrent = beginLoad()
    try {
      const rows = await db.select().from(admissionsUpdates)
      if (!isCurrent()) return
      setItems(rows.map((r): FeedItem => {
        let sources: { label?: string; url: string }[] = []
        try {
          const parsed = JSON.parse(r.sources ?? '[]')
          sources = Array.isArray(parsed) ? parsed : []
        } catch {
          sources = []
        }
        return {
          id: r.id,
          reportDate: r.reportDate ?? '',
          severity: r.severity,
          title: r.title,
          body: r.body,
          eventDate: r.eventDate ?? null,
          eventType: r.eventType ?? null,
          schoolName: r.schoolName ?? null,
          actionRequired: r.actionRequired ?? null,
          sources,
        }
      }))
      setStatus('ready')
    } catch (e) {
      if (!isCurrent()) return
      console.warn('[news] feed load failed:', e)
      setStatus('error')
    }
  }, [db, beginLoad])

  useEffect(() => { void loadFeed() }, [loadFeed])

  // Explore's header refresh runs the sync and bumps refreshKey; reload the
  // feed and the cached calendar stats when it changes.
  useEffect(() => {
    if (refreshKey === 0) return
    void Promise.all([loadFeed(), refresh()])
  }, [refreshKey, loadFeed, refresh])

  // Opened before the first download finished: no news may only mean "not yet".
  const empty = status === 'ready' && items.length === 0
  const download = useFirstDownload(empty, () => { void loadFeed() })

  const retry = useCallback(() => {
    setStatus('loading')
    void loadFeed()
  }, [loadFeed])

  const datesColumn = (
    <View style={{ gap: spacing.xl }}>
      <View testID="updates-calendar-strip">
        <CalendarStrip
          importantDays={importantDays}
          practiceDays={practiceDays}
          reminderDays={reminderDays}
          onDayPress={openDay}
          onHeaderPress={() => setShowMonth(true)}
        />
      </View>
      {status === 'ready' && (!empty || download === 'settled') ? <UpcomingDates items={items} onOpen={setSelected} /> : null}
      <InsetGroup inset={false}>
        <InsetRow
          icon="requirements"
          title="Results Tracker"
          subtitle="Track school results you're waiting on"
          onPress={() => router.push('/results-tracker')}
        />
      </InsetGroup>
    </View>
  )

  const newsColumn = (
    <NewsColumn status={status} download={empty ? download : 'settled'} items={items} onOpen={setSelected} onRetry={retry} />
  )

  return (
    <View style={{ flex: 1 }}>
      <ScreenScroll testID="news-scroll" tabBarInset padded={false} refreshControl={refreshControl} contentContainerStyle={{ paddingTop: spacing.xs }}>
        <View
          testID="news-columns"
          style={twoUp
            ? { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxl }
            : { flexDirection: 'column', gap: spacing.xl }}
        >
          <View style={twoUp ? { flex: 2, minWidth: 0 } : undefined}>{datesColumn}</View>
          <View style={twoUp ? { flex: 3, minWidth: 0 } : undefined}>{newsColumn}</View>
        </View>
      </ScreenScroll>

      {selected !== null ? <NewsDetailModal item={selected} onClose={() => setSelected(null)} /> : null}
      <DateActionSheet
        visible={dayOpen}
        dayStartMs={dayMs}
        onClose={() => setDayOpen(false)}
        onSaveReminder={handleSaveReminder}
        onSaveAndOpenEditor={handleSaveAndOpenEditor}
        onOpenNoteEditor={handleOpenNoteEditor}
        onOpenListing={handleOpenListing}
        onDeleteReminder={handleDeleteReminder}
      />
      <MonthSheet
        visible={showMonth}
        onClose={() => setShowMonth(false)}
        onDayPress={(ms) => {
          setShowMonth(false)
          openDay(ms)
        }}
        importantDays={importantDays}
        reminderDays={reminderDays}
        practiceDays={practiceDays}
      />
    </View>
  )
}
