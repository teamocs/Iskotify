import { Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Haptics from 'expo-haptics'

const KEY = 'settings:vibration'

/** On until the student turns it off, on this device. */
let on = true

/** Reads the saved choice once, at launch. Never throws. */
export async function loadVibration(): Promise<void> {
  try {
    on = (await AsyncStorage.getItem(KEY)) !== 'off'
  } catch {
    // unreadable: keep the default
  }
}

export function vibrationOn(): boolean {
  return on
}

/** A choice that cannot be saved still applies until the app closes. */
export function setVibrationOn(next: boolean): void {
  on = next
  AsyncStorage.setItem(KEY, next ? 'on' : 'off').catch(e => console.warn('[haptics] save failed:', e))
}

/**
 * The light tick for a changed choice or a graded card. A no-op on web and
 * when vibration is off, and it never throws: a missing haptics engine
 * (simulator, older Android, battery saver) must never break the tap that
 * triggered it.
 */
export function selection(): void {
  if (Platform.OS === 'web' || !on) return
  try {
    void Haptics.selectionAsync().catch(() => {})
  } catch {
    // no haptics on this device
  }
}

/** A correct answer, a finished session, a finished day. The same rules as selection(). */
export function success(): void {
  if (Platform.OS === 'web' || !on) return
  try {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
  } catch {
    // no haptics on this device
  }
}
