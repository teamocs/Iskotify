import type * as NotificationsType from 'expo-notifications'
import { Platform } from 'react-native'
import Constants from 'expo-constants'

type N = typeof NotificationsType
let _N: N | null = null
let _init = false

function getN(): N | null {
  if (_init) return _N
  _init = true
  // Metro's guardedLoadModule swallows the throw from DevicePushTokenAutoRegistration.fx.js
  // and calls ErrorUtils.reportFatalError before our try-catch can see it. The only safe fix
  // is to never require expo-notifications in Expo Go at all.
  if (Constants.executionEnvironment === 'storeClient') return null
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    _N = require('expo-notifications') as N
    _N.setNotificationHandler({
      handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false } as any),
    })
  } catch {
    _N = null
  }
  return _N
}

export interface NotificationListing {
  slug: string
  title: string
  examDate: number | null
  deadline: number | null
}

// Note reminders are not in this list: they follow the notes (noteReminders.ts),
// so a study reschedule must never cancel them. The deadline ids carry their kind,
// or a listing's deadline countdown would replace its exam countdown.
const COUNTDOWN_PREFIXES = ['exam-7d-', 'exam-3d-', 'exam-1d-', 'deadline-7d-', 'deadline-3d-', 'deadline-1d-']
const OUR_IDS     = ['daily-practice', 'weekly-weak-areas']

// ── Note reminder helpers ─────────────────────────────────────────────────────

/**
 * Schedule a push notification for a note reminder.
 * Safe to call multiple times — cancels any existing reminder for the same
 * note first, so rescheduling is idempotent.
 */
export async function scheduleNoteReminder(
  noteId: string,
  noteTitle: string,
  at: Date,
): Promise<void> {
  const N = getN()
  if (!N) return
  // Cancel any existing reminder for this note first
  await N.cancelScheduledNotificationAsync(`note-reminder-${noteId}`).catch(() => {})
  // Only schedule if the date is in the future
  if (at.getTime() <= Date.now()) return
  await N.scheduleNotificationAsync({
    identifier: `note-reminder-${noteId}`,
    content: {
      title: 'Note reminder',
      body: noteTitle.trim() || 'You have a note reminder.',
      sound: true,
      data: { noteId },
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DATE,
      date: at,
    },
  })
}

/**
 * Cancel a previously scheduled note reminder.
 */
export async function cancelNoteReminder(noteId: string): Promise<void> {
  const N = getN()
  if (!N) return
  await N.cancelScheduledNotificationAsync(`note-reminder-${noteId}`).catch(() => {})
}


export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false
  const N = getN()
  if (!N) return false
  const { status: existing } = await N.getPermissionsAsync()
  if (existing === 'granted') return true
  const { status } = await N.requestPermissionsAsync()
  return status === 'granted'
}

/** 'blocked': refused, and only the phone's settings can change it. 'ask': not asked yet, or may be asked again. */
export type ReminderPermission = 'granted' | 'ask' | 'blocked'

/** Reads the permission without asking. null where reminders cannot run. */
export async function readNotificationPermission(): Promise<ReminderPermission | null> {
  if (Platform.OS === 'web') return null
  const N = getN()
  if (!N) return null
  const { status, canAskAgain } = await N.getPermissionsAsync()
  if (status === 'granted') return 'granted'
  return canAskAgain ? 'ask' : 'blocked'
}

/**
 * Calls back with the id of each reminder the student taps, the one that
 * opened the app included. Returns the unsubscribe.
 */
export function onNotificationTap(open: (identifier: string) => void): () => void {
  if (Platform.OS === 'web') return () => {}
  const N = getN()
  if (!N) return () => {}
  const handle = (r: NotificationsType.NotificationResponse) => {
    // Cleared at once: it must not open again on the next launch or remount.
    N.clearLastNotificationResponse()
    if (r.actionIdentifier === N.DEFAULT_ACTION_IDENTIFIER) open(r.notification.request.identifier)
  }
  const first = N.getLastNotificationResponse()
  if (first) handle(first)
  const sub = N.addNotificationResponseReceivedListener(handle)
  return () => sub.remove()
}

async function cancelWhere(match: (identifier: string) => boolean): Promise<void> {
  const N = getN()
  if (!N) return
  const scheduled = await N.getAllScheduledNotificationsAsync()
  await Promise.all(
    scheduled.filter(n => match(n.identifier)).map(n => N.cancelScheduledNotificationAsync(n.identifier))
  )
}

const isCountdown = (id: string) => COUNTDOWN_PREFIXES.some(p => id.startsWith(p))

/** The study reminders (daily, weekly, countdowns). Note reminders are kept. */
export async function cancelAllIskotifyNotifications(): Promise<void> {
  await cancelWhere(id => OUR_IDS.includes(id) || isCountdown(id))
}

/** Drop every note reminder, then schedule one per given note. */
export async function replaceNoteReminders(
  notes: { id: string; title: string; reminderAt: number | null }[],
): Promise<void> {
  await cancelWhere(id => id.startsWith('note-reminder-'))
  for (const n of notes) {
    if (n.reminderAt) await scheduleNoteReminder(n.id, n.title, new Date(n.reminderAt))
  }
}

/** This device's data was wiped: nothing about the previous student may still ring. */
export async function cancelEveryReminder(): Promise<void> {
  await cancelWhere(() => true)
}

/** The student has no focus exam left: its countdowns must not fire. */
export async function cancelCountdownNotifications(): Promise<void> {
  await cancelWhere(isCountdown)
}

export interface ScheduleOptions {
  /** 0-23 local hour for the daily practice nudge. Defaults to 9 (the original hardcoded time). */
  dailyReminderHour?: number
  /** Settings → Notifications "weekly summary" toggle. Defaults to true. */
  weeklySummaryEnabled?: boolean
}

// Repeating notifications are scheduled once and fire for weeks, so their copy
// is fixed text that stays true on any day: no streak count, no plan item, no
// numbers the app cannot know at fire time. Every scheduling path (home
// screen, settings) goes through scheduleIskotifyNotifications, so they all
// produce exactly this content.
export const DAILY_REMINDER_BODY = 'A few minutes of practice today keeps you on track for exam day.'
type CountdownKind = 'exam' | 'deadline'

/**
 * Countdown bodies in the brand voice (docs/brand/90_SYNTHESIS.md §5–6):
 * calm and factual, encourage then point at one action. No emoji, no
 * exclamation marks, no "days left" scarcity. The title states the fact.
 */
export const COUNTDOWN_BODY: Record<CountdownKind, Record<7 | 3 | 1, string>> = {
  exam: {
    7: "You've got this. One drill today keeps you ready.",
    3: 'Keep it steady. A short review today is enough.',
    1: "Rest well tonight. You've prepared for this.",
  },
  deadline: {
    7: 'Check your requirements today so the last day stays calm.',
    3: 'Make sure your requirements are ready to submit.',
    1: "Submit by tomorrow if you haven't yet.",
  },
}

export const WEEKLY_SUMMARY_BODY = 'Take a few minutes to review the topics you find hardest and check your progress.'

export async function scheduleIskotifyNotifications(
  listings: NotificationListing[],
  options: ScheduleOptions = {},
): Promise<void> {
  const N = getN()
  if (!N) return

  await cancelAllIskotifyNotifications()

  // 1. Daily practice reminder — every day at the user's chosen hour (default 9 AM).
  //    Fixed, always-true copy (see DAILY_REMINDER_BODY): a repeating trigger
  //    must not bake in a streak or plan item that goes stale the next day.
  const hour = options.dailyReminderHour ?? 9

  await N.scheduleNotificationAsync({
    identifier: 'daily-practice',
    content: {
      title: 'Iskotify — Time to study',
      body: DAILY_REMINDER_BODY,
      sound: true,
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute: 0,
    },
  })

  // 2. Weekly weak-areas nudge — every Sunday at 10 AM. Gated independently
  //    by the Settings → Notifications "weekly summary" toggle.
  //    weekday: 1 = Sunday in expo-notifications (1-7 Sun-Sat)
  if (options.weeklySummaryEnabled !== false) {
    await N.scheduleNotificationAsync({
      identifier: 'weekly-weak-areas',
      content: {
        title: 'Iskotify — Review your weak areas',
        body: WEEKLY_SUMMARY_BODY,
        sound: true,
      },
      trigger: {
        type: N.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 1,
        hour: 10,
        minute: 0,
      },
    })
  }

  // 3. Exam/deadline countdowns
  const now = Date.now()
  for (const listing of listings) {
    const targets: { ms: number; label: string; kind: CountdownKind }[] = []
    if (listing.examDate != null) targets.push({ ms: listing.examDate, label: listing.title, kind: 'exam' })
    if (listing.deadline != null) targets.push({ ms: listing.deadline, label: `${listing.title} deadline`, kind: 'deadline' })

    for (const { ms, label, kind } of targets) {
      const at7d = ms - 7 * 86_400_000
      const at3d = ms - 3 * 86_400_000
      const at1d = ms - 1 * 86_400_000

      if (at7d > now) {
        await N.scheduleNotificationAsync({
          identifier: `${kind}-7d-${listing.slug}`,
          content: {
            title: `${label} is in 7 days`,
            body: COUNTDOWN_BODY[kind][7],
            sound: true,
          },
          trigger: {
            type: N.SchedulableTriggerInputTypes.DATE,
            date: new Date(at7d),
          },
        })
      }
      if (at3d > now) {
        await N.scheduleNotificationAsync({
          identifier: `${kind}-3d-${listing.slug}`,
          content: {
            title: `${label} is in 3 days`,
            body: COUNTDOWN_BODY[kind][3],
            sound: true,
          },
          trigger: {
            type: N.SchedulableTriggerInputTypes.DATE,
            date: new Date(at3d),
          },
        })
      }
      if (at1d > now) {
        await N.scheduleNotificationAsync({
          identifier: `${kind}-1d-${listing.slug}`,
          content: {
            title: `${label} is tomorrow`,
            body: COUNTDOWN_BODY[kind][1],
            sound: true,
          },
          trigger: {
            type: N.SchedulableTriggerInputTypes.DATE,
            date: new Date(at1d),
          },
        })
      }
    }
  }
}
