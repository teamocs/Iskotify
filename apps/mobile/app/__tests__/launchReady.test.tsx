// The launch "ready" signal must reach the pages on native. expo-sqlite's
// SQLiteProvider is memoized and ignores new children, so a prop passed through
// it never arrives: Profile, Settings, the grades and scholarship forms opened
// blank, and the consent check and reminder taps never started.
import React from 'react'
import { render, screen } from '@testing-library/react-native'

jest.mock('expo-sqlite', () => {
  const { memo } = jest.requireActual('react')
  // As in the library: only databaseName and options decide a re-render.
  function SQLiteProvider({ children }: { children: React.ReactNode }) { return children }
  return { SQLiteProvider: memo(SQLiteProvider, () => true) }
})
jest.mock('expo-router', () => {
  const { AfterStart } = require('../../components/AfterStart')
  const { Text } = require('react-native')
  function Stack() { return <AfterStart><Text>Profile page</Text></AfterStart> }
  Stack.Screen = function Screen() { return null }
  return { Stack, router: { replace: jest.fn(), push: jest.fn() }, usePathname: () => '/' }
})
jest.mock('expo-updates', () => ({ isEnabled: false }))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('react-native-gesture-handler', () => ({ GestureHandlerRootView: ({ children }: { children: React.ReactNode }) => children }))
jest.mock('react-native-keyboard-controller', () => ({ KeyboardProvider: ({ children }: { children: React.ReactNode }) => children }))

const mockSettings = { id: 1, fullName: 'Test Student', selectedListingSlug: 'upcat', targetExams: null }
const mockDb = {
  select: () => ({
    from: () => {
      const rows = Promise.resolve([mockSettings])
      return Object.assign(rows, { limit: () => rows, where: () => ({ limit: () => rows }) })
    },
  }),
}
jest.mock('../../db', () => ({ DrizzleProvider: ({ children }: { children: React.ReactNode }) => children }))
jest.mock('../../hooks/useDb', () => ({ useDb: () => mockDb }))
jest.mock('../../hooks/useNotes', () => ({ pruneOldTrashedNotesDb: () => Promise.resolve() }))
jest.mock('../../services/sync', () => ({ syncOnLaunch: () => Promise.resolve(), pullUserData: jest.fn(), reconcileAccountOwner: jest.fn() }))
jest.mock('../../services/supabase', () => ({ supabase: { auth: { getSession: () => Promise.resolve({ data: { session: null } }) } } }))
jest.mock('../../services/deviceSession', () => ({ getDeviceUser: jest.fn(), whenBackOnline: jest.fn() }))
jest.mock('../../services/pushFlushListeners', () => ({ installPushFlushListeners: () => () => {} }))
jest.mock('../../services/syncStatus', () => ({ markFirstSyncDone: jest.fn() }))
jest.mock('../../services/noteReminders', () => ({ syncNoteReminders: () => Promise.resolve() }))
jest.mock('../../services/analyticsConsent', () => ({ applyAnalyticsConsent: () => Promise.resolve(), identifyAfterConsent: jest.fn() }))
jest.mock('../../services/premiumState', () => ({ initPremium: () => Promise.resolve(() => {}) }))
jest.mock('../../lib/analytics', () => ({ identifyUser: jest.fn(), resetAnalytics: jest.fn() }))
jest.mock('../../lib/haptics', () => ({ loadVibration: () => Promise.resolve() }))
jest.mock('../../lib/serviceWorker', () => ({ registerServiceWorker: jest.fn() }))
jest.mock('../../components/AnalyticsScreenTracker', () => ({ AnalyticsScreenTracker: () => null }))
jest.mock('../../components/WebHead', () => ({ WebHead: () => null }))
jest.mock('../../components/WebSetupOverlay', () => ({ WebSetupOverlay: () => null }))
jest.mock('../../components/ui/WebDialogHost', () => ({ WebDialogHost: () => null }))
jest.mock('../../components/web/RouteFade', () => ({ RouteFade: ({ children }: { children: React.ReactNode }) => children }))
jest.mock('../../components/web/BootScreen', () => ({ BootScreen: () => null }))
jest.mock('../../components/auth/webEntryGate', () => ({ runWebEntryGate: jest.fn() }))
jest.mock('../../components/auth/WebGuestRouteGuard', () => ({ WebGuestRouteGuard: () => null }))

const mockEnabled: Record<string, boolean> = {}
jest.mock('../../components/NotificationTaps', () => ({
  NotificationTaps: ({ enabled }: { enabled: boolean }) => { mockEnabled.taps = enabled; return null },
}))
jest.mock('../../components/consent/ConsentGate', () => ({
  ConsentGate: ({ enabled, children }: { enabled: boolean; children: React.ReactNode }) => { mockEnabled.consent = enabled; return children },
}))

import RootLayout from '../_layout'

it('native: once launched, gated pages draw, consent is checked and reminder taps open', async () => {
  render(<RootLayout />)
  expect(await screen.findByText('Profile page')).toBeTruthy()
  expect(mockEnabled).toEqual({ taps: true, consent: true })
})
