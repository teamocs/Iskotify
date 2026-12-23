import { useState, useEffect, useCallback, useRef } from 'react'
import { AppState, Platform } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { eq } from 'drizzle-orm'
import { useDb } from './useDb'
import { userSettings } from '../db/schema'
import type { DrizzleClient } from '../db/client'
import { schedulePushUserData } from '../services/pushScheduler'
import {
  readNotificationPermission,
  requestNotificationPermissions,
  scheduleIskotifyNotifications,
  cancelAllIskotifyNotifications,
  type NotificationListing,
  type ReminderPermission,
} from '../services/notifications'

interface ReminderPrefs { enabled: boolean; dailyReminderHour: number; weeklySummaryEnabled: boolean }

async function readPrefs(db: DrizzleClient): Promise<ReminderPrefs> {
  const rows = await db.select({
    notificationsEnabled: userSettings.notificationsEnabled,
    dailyReminderHour: userSettings.dailyReminderHour,
    weeklySummaryEnabled: userSettings.weeklySummaryEnabled,
  }).from(userSettings).where(eq(userSettings.id, 1)).limit(1)
  return {
    enabled: rows[0]?.notificationsEnabled ?? true,
    dailyReminderHour: rows[0]?.dailyReminderHour ?? 9,
    weeklySummaryEnabled: rows[0]?.weeklySummaryEnabled ?? true,
  }
}

/** Reschedules from the saved settings (and `patch`, just saved). False when the phone does not allow reminders. */
async function scheduleFor(db: DrizzleClient, listings: NotificationListing[], patch: Partial<ReminderPrefs> = {}): Promise<boolean> {
  // An ungranted (or revoked) OS permission is never silently scheduled against.
  if (!await requestNotificationPermissions()) return false
  const { dailyReminderHour, weeklySummaryEnabled } = { ...await readPrefs(db), ...patch }
  await scheduleIskotifyNotifications(listings, { dailyReminderHour, weeklySummaryEnabled })
  return true
}

/**
 * The study reminder settings, as saved and as the phone allows them.
 *
 * `enabled` is what will really happen: the switch is on AND the phone allows
 * them (one that has not been asked yet sends nothing either). `blocked` says
 * the phone refused, so the screen can point at its settings. The student's
 * choice stays saved, so allowing it there, now or later, turns the reminders
 * on, for `current`. Several screens show these, so they are read on focus.
 */
export function useNotifications(current: NotificationListing[]) {
  const db = useDb()
  const [prefs, setPrefs] = useState<ReminderPrefs>({ enabled: true, dailyReminderHour: 9, weeklySummaryEnabled: true })
  const [ready, setReady] = useState(false)
  const [permission, setPermission] = useState<ReminderPermission | null>(null)
  // The student asked for reminders and the phone said no.
  const [refused, setRefused] = useState(false)
  const currentRef = useRef(current)
  useEffect(() => { currentRef.current = current })
  const seenRef = useRef<ReminderPermission | null>(null)

  const reload = useCallback(async () => {
    try { setPrefs(await readPrefs(db)) } catch (e) { console.warn('[useNotifications] read failed:', e) }
    setReady(true)
  }, [db])
  const readPermission = useCallback(async () => {
    if (Platform.OS === 'web') return
    try {
      const next = await readNotificationPermission()
      setPermission(next)
      const before = seenRef.current
      seenRef.current = next
      if (next !== 'granted') return
      setRefused(false)
      // Just allowed: nothing was scheduled while it was not.
      if (before !== null && before !== 'granted' && (await readPrefs(db)).enabled) {
        await scheduleFor(db, currentRef.current)
      }
    } catch (e) { console.warn('[useNotifications] permission read failed:', e) }
  }, [db])

  useFocusEffect(useCallback(() => { void reload(); void readPermission() }, [reload, readPermission]))
  // Back from the phone's settings.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s === 'active') void readPermission() })
    return () => sub.remove()
  }, [readPermission])

  const blocked = refused || (prefs.enabled && permission === 'blocked')
  const enabled = prefs.enabled && !blocked && permission !== 'ask'

  const save = useCallback(async (patch: Partial<ReminderPrefs>) => {
    const { enabled: notificationsEnabled, ...rest } = patch
    await db.update(userSettings)
      .set({ ...rest, ...(notificationsEnabled === undefined ? {} : { notificationsEnabled }) })
      .where(eq(userSettings.id, 1))
    schedulePushUserData(db)
  }, [db])

  const schedule = useCallback(async (listings: NotificationListing[]) => {
    try {
      if (!(await readPrefs(db)).enabled) return
      await scheduleFor(db, listings)
    } catch (e) { console.warn('[useNotifications] schedule error:', e) }
    await readPermission()
  }, [db, readPermission])

  /** Changes one setting, then reschedules when reminders are on. */
  const change = useCallback(async (patch: Partial<ReminderPrefs>, listings: NotificationListing[]) => {
    setPrefs(p => ({ ...p, ...patch })) // optimistic
    try {
      await save(patch)
      if (enabled) await scheduleFor(db, listings, patch)
    } catch (e) {
      console.error('[useNotifications] change error:', e)
      await reload()
    }
  }, [db, enabled, save, reload])

  /** The daily reminder's hour (0-23). */
  const setReminderHour = useCallback(
    (hour: number, listings: NotificationListing[]) => change({ dailyReminderHour: hour }, listings),
    [change],
  )

  /** The Sunday weak-areas reminder, on or off. */
  const toggleWeeklySummary = useCallback(
    (listings: NotificationListing[]) => change({ weeklySummaryEnabled: !prefs.weeklySummaryEnabled }, listings),
    [change, prefs.weeklySummaryEnabled],
  )

  const toggle = useCallback(async (listings: NotificationListing[]) => {
    const next = !enabled
    setRefused(false)
    setPrefs(p => ({ ...p, enabled: next })) // optimistic
    try {
      await save({ enabled: next })
      if (!next) { await cancelAllIskotifyNotifications(); return }
      if (await scheduleFor(db, listings)) { seenRef.current = 'granted'; setPermission('granted'); return }
      // The phone said no: it shows as off, and the screen says why.
      setRefused(true)
    } catch (e) {
      console.error('[useNotifications] toggle error:', e)
      await reload()
    }
  }, [enabled, db, save, reload])

  return {
    enabled, blocked, ready, schedule, toggle,
    dailyReminderHour: prefs.dailyReminderHour, weeklySummaryEnabled: prefs.weeklySummaryEnabled,
    setReminderHour, toggleWeeklySummary,
  }
}
