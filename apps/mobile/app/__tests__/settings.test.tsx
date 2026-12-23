import React from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react-native'
import SettingsScreen from '../settings'
import { aria } from '../../test-utils/aria'

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  // settings.tsx now pulls in useHomeStats (Task I: Notifications section
  // needs focusedListings) — same useFocusEffect stand-in used across the
  // suite (e.g. hooks/__tests__/useAnalytics.test.ts): just run the effect.
  useFocusEffect: (cb: () => void) => {
    const React = require('react')
    React.useEffect(cb, [cb])
  },
}))

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

jest.mock('@lineiconshq/react-native-lineicons', () => ({
  Lineicons: () => null,
}))

jest.mock('@lineiconshq/free-icons', () => ({
  User4Outlined: {},
  SparkOutlined: {},
  QuestionMarkCircleOutlined: {},
  Shield2Outlined: {},
  ExitOutlined: {},
  Brush2Outlined: {},
  Bug1Outlined: {},
  Comment1Outlined: {},
  Download1Outlined: {},
  Bell1Outlined: {},
  ChevronLeftOutlined: {},
  ChevronDownOutlined: {},
  ChevronUpOutlined: {},
  Gear1Outlined: {},
}))

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.2.3' } },
}))

jest.mock('../../hooks/useDb', () => {
  // One database for the screen's life, like the real one.
  const db = { select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }) }
  return { useDb: () => db }
})
jest.mock('../../services/notifications', () => ({
  readNotificationPermission: jest.fn().mockResolvedValue('granted'),
  requestNotificationPermissions: jest.fn().mockResolvedValue(true),
  scheduleIskotifyNotifications: jest.fn().mockResolvedValue(undefined),
  cancelAllIskotifyNotifications: jest.fn().mockResolvedValue(undefined),
}))


const { Platform } = require('react-native')
const originalOS = Platform.OS
afterEach(() => { Platform.OS = originalOS })

describe('SettingsScreen', () => {
  it('names the page with a level-1 heading', () => {
    render(<SettingsScreen />)
    const h = screen.getByRole('header', { name: 'Settings' })
    expect(aria(h, 'aria-level')).toBe(1)
  })

  it('shows the app version', () => {
    render(<SettingsScreen />)
    expect(screen.getByText('Iskotify v1.2.3')).toBeTruthy()
  })

  it('has a named back button with a drawn icon (no glyph)', () => {
    render(<SettingsScreen />)
    expect(screen.getByRole('button', { name: 'Go back' })).toBeTruthy()
    expect(screen.queryByText('‹')).toBeNull()
    expect(screen.queryByText('›')).toBeNull()
  })

  it('renders the About section rows in sentence case', () => {
    render(<SettingsScreen />)
    expect(screen.getByRole('button', { name: 'About Iskotify' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Help and support' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Privacy and terms' })).toBeNull()
  })

  it('opens the privacy policy and the terms of service from their own rows', () => {
    const { router } = require('expo-router')
    render(<SettingsScreen />)
    fireEvent.press(screen.getByRole('button', { name: 'Privacy policy' }))
    expect(router.push).toHaveBeenCalledWith('/privacy')
    fireEvent.press(screen.getByRole('button', { name: 'Terms of service' }))
    expect(router.push).toHaveBeenCalledWith('/terms')
  })

  it('only offers Exit app on Android, where it works', () => {
    Platform.OS = 'ios'
    const r = render(<SettingsScreen />)
    expect(screen.queryByText('Exit app')).toBeNull()
    r.unmount()
    Platform.OS = 'android'
    render(<SettingsScreen />)
    expect(screen.getByRole('button', { name: 'Exit app' })).toBeTruthy()
  })

  it('renders the Notifications section with master toggle, reminder time, and weekly summary', async () => {
    render(<SettingsScreen />)
    expect(screen.getByRole('header', { name: 'Notifications' })).toBeTruthy()
    expect(await screen.findByText('Push notifications')).toBeTruthy()
    expect(screen.getByRole('switch', { name: 'Push notifications' })).toBeTruthy()
    expect(screen.getByText('Daily reminder time')).toBeTruthy()
    expect(screen.getByText('9:00 AM')).toBeTruthy()
    expect(screen.getByRole('switch', { name: 'Weekly summary' })).toBeTruthy()
  })

  it('the reminder time is one adjustable control named by the setting, with increment and decrement', async () => {
    render(<SettingsScreen />)
    await screen.findByText('9:00 AM')
    const adj = screen.getByRole('adjustable', { name: 'Daily reminder time' })
    expect(adj.props.accessibilityValue).toEqual({ text: '9:00 AM' })
    expect(adj.props.accessibilityActions.map((a: { name: string }) => a.name)).toEqual(['increment', 'decrement'])
    fireEvent(adj, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    expect(await screen.findByText('10:00 AM')).toBeTruthy()
    fireEvent(screen.getByRole('adjustable', { name: 'Daily reminder time' }), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
    expect(await screen.findByText('9:00 AM')).toBeTruthy()
  })

  // Web: a slider's children are presentational in ARIA, so on web the stepper
  // is a labelled group whose two buttons are their own keyboard tab stops.
  it('web: the reminder time is a labelled group (not a slider) with two focusable named buttons', async () => {
    Platform.OS = 'web'
    render(<SettingsScreen />)
    await screen.findByText('9:00 AM')
    expect(screen.queryByRole('adjustable')).toBeNull()
    const group = screen.getByRole('group', { name: 'Daily reminder time' })
    expect(group.props.role).toBe('group')
    const earlier = within(group).getByRole('button', { name: 'Earlier daily reminder time' })
    const later = within(group).getByRole('button', { name: 'Later daily reminder time' })
    for (const b of [earlier, later]) {
      expect(b.props.focusable).not.toBe(false)
      expect(b.props.tabIndex).not.toBe(-1)
    }
    expect(within(group).getByText('9:00 AM')).toBeTruthy()
    fireEvent.press(later)
    expect(await screen.findByText('10:00 AM')).toBeTruthy()
    fireEvent.press(within(screen.getByRole('group', { name: 'Daily reminder time' })).getByRole('button', { name: 'Earlier daily reminder time' }))
    expect(await screen.findByText('9:00 AM')).toBeTruthy()
  })

  it('the stepper buttons name the setting they change', async () => {
    render(<SettingsScreen />)
    await screen.findByText('9:00 AM')
    expect(screen.getByRole('button', { name: 'Earlier daily reminder time' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Later daily reminder time' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Later' })).toBeNull()
  })

  it('stepping the reminder time forward shows the next hour; steppers are 44pt', async () => {
    const { StyleSheet } = require('react-native')
    render(<SettingsScreen />)
    await screen.findByText('9:00 AM')
    const later = screen.getByRole('button', { name: 'Later daily reminder time' })
    const st = StyleSheet.flatten(typeof later.props.style === 'function' ? later.props.style({ pressed: false }) : later.props.style)
    expect(st.width).toBeGreaterThanOrEqual(44)
    expect(st.height).toBeGreaterThanOrEqual(44)
    fireEvent.press(later)
    expect(await screen.findByText('10:00 AM')).toBeTruthy()
  })

  it('renders Feedback rows and navigates to them', () => {
    const { router } = require('expo-router')
    render(<SettingsScreen />)
    fireEvent.press(screen.getByRole('button', { name: 'Report a bug' }))
    expect(router.push).toHaveBeenCalledWith('/settings/report-bug')
    fireEvent.press(screen.getByRole('button', { name: 'Leave feedback' }))
    expect(router.push).toHaveBeenCalledWith('/settings/leave-feedback')
  })

  it('has no theme setting: the app has one (light) palette', () => {
    render(<SettingsScreen />)
    expect(screen.queryByRole('header', { name: 'Appearance' })).toBeNull()
    expect(screen.queryByRole('radiogroup', { name: 'Theme' })).toBeNull()
    expect(screen.queryByRole('radio', { name: 'Dark' })).toBeNull()
  })

  it('shows Student as the default name', async () => {
    render(<SettingsScreen />)
    expect(await screen.findByText('Student')).toBeTruthy()
  })

  // P4: the move to inset groups keeps every setting.
  it('keeps every option, in inset groups with footnote headers', async () => {
    Platform.OS = 'android'
    render(<SettingsScreen />)
    await screen.findByText('Student')
    for (const name of ['Profile', 'Practice', 'Notifications', 'Privacy', 'Feedback', 'About', 'Session']) {
      expect(screen.getByRole('header', { name })).toBeTruthy()
    }
    for (const name of ['Show answers as you go', 'Push notifications', 'Weekly summary', 'Share anonymous usage analytics']) {
      expect(screen.getByRole('switch', { name })).toBeTruthy()
    }
    for (const name of ['Earlier daily reminder time', 'Later daily reminder time', 'Grades and family details', 'Report a bug', 'Leave feedback',
      'About Iskotify', 'Help and support', 'Privacy policy', 'Terms of service', 'Exit app']) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
    expect(screen.getByText('Daily reminder time')).toBeTruthy()
    expect(screen.getAllByTestId('inset-group').length).toBe(7)
  })

  it('turns vibration off on a phone; a browser has nothing to turn off', async () => {
    const { vibrationOn, setVibrationOn } = require('../../lib/haptics')
    Platform.OS = 'android'
    const { unmount } = render(<SettingsScreen />)
    fireEvent.press(await screen.findByRole('switch', { name: 'Vibration' }))
    expect(vibrationOn()).toBe(false)
    expect(screen.getByRole('switch', { name: 'Vibration', checked: false })).toBeTruthy()
    setVibrationOn(true)
    unmount()
    Platform.OS = 'web'
    render(<SettingsScreen />)
    await screen.findByText('Student')
    expect(screen.queryByRole('switch', { name: 'Vibration' })).toBeNull()
  })

  it('has no on-device AI model controls: the student app ships no AI', () => {
    render(<SettingsScreen />)
    expect(screen.queryByRole('header', { name: 'Offline tools' })).toBeNull()
    expect(screen.queryByRole('button', { name: /On-device AI model/ })).toBeNull()
    expect(screen.queryByText(/answer choices/)).toBeNull()
  })
})
