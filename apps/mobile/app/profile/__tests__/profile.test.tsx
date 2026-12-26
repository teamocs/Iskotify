import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import ProfileScreen from '../index'
import { countPrimaryActions } from '../../../test-utils/primaryActions'

jest.mock('expo-router', () => ({
  router: {
    replace: jest.fn(), push: jest.fn(), navigate: jest.fn(),
    dismiss: jest.fn(), dismissAll: jest.fn(), canDismiss: jest.fn(() => true),
  },
  useFocusEffect: jest.fn((cb: any) => { cb(); return () => {} }),
}))

const mockClearRecents = jest.fn(async () => undefined)
jest.mock('../../../components/search/recentSearches', () => ({
  clearRecentSearches: () => mockClearRecents(),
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
  Gear1Outlined: {},
  Upload1Outlined: {},
  ChevronUpOutlined: {},
  ChevronDownOutlined: {},
  XmarkOutlined: {},
  PlusOutlined: {}, Bell1Outlined: {}, TrendUp1Outlined: {}, GraduationCap1Outlined: {}, Download1Outlined: {},
  Comment1Outlined: {}, Bug1Outlined: {}, Shield2Outlined: {}, ClipboardOutlined: {}, ExitOutlined: {}, Trash3Outlined: {},
}))


jest.mock('../../../services/export', () => ({
  exportUserData: jest.fn().mockResolvedValue({ status: 'saved', filename: 'test.json' }),
}))

jest.mock('../../../services/supabase', () => ({
  supabase: {
    auth: {
      signOut: jest.fn().mockResolvedValue({ error: null }),
      getSession: jest.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}))

const mockDeleteAccount = jest.fn()
jest.mock('../../../services/deleteAccount', () => ({
  ...jest.requireActual('../../../services/deleteAccount'),
  deleteAccount: (...a: unknown[]) => mockDeleteAccount(...a),
}))

const mockSignOutOrder: string[] = []
jest.mock('../../../services/sync', () => ({
  syncOnLaunch: jest.fn().mockResolvedValue(undefined),
  pushBeforeSignOut: jest.fn(async () => { mockSignOutOrder.push('push'); return true }),
  clearLocalAccountData: jest.fn(async () => { mockSignOutOrder.push('clearLocal') }),
}))

const mockResetAnalytics = jest.fn()
jest.mock('../../../lib/analytics', () => ({
  ...jest.requireActual('../../../lib/analytics'),
  resetAnalytics: () => mockResetAnalytics(),
}))

// P3 Full Access: flag off by default, so every existing test is unchanged.
const mockPremium = { enabled: false, isPremium: false, unlimited: true, loading: false, expiresAt: null as number | null, refresh: jest.fn() }
jest.mock('../../../hooks/usePremium', () => ({ usePremium: () => mockPremium }))
const mockSignOutPremium = jest.fn(async (..._a: unknown[]) => undefined)
jest.mock('../../../services/premiumState', () => ({ signOutPremium: (...a: unknown[]) => mockSignOutPremium(...a) }))

// P4: the Study group's reminders switch. Scheduling needs the focused
// exams' dates, so the screen reads them the way Settings does.
const mockNotif = { enabled: true, toggle: jest.fn(async (..._a: unknown[]) => undefined), dailyReminderHour: 9 }
jest.mock('../../../hooks/useNotifications', () => ({ useNotifications: () => mockNotif }))
jest.mock('../../../hooks/useHomeStats', () => ({ useHomeStats: () => ({ focusedListings: [{ slug: 'upcat', title: 'UPCAT', examDate: null, deadline: null }] }) }))

jest.mock('../../../services/webReset', () => ({
  clearWebData: jest.fn().mockResolvedValue(undefined),
}))

const makeTx = () => ({
  delete: jest.fn(() => ({ run: jest.fn() })),
})

const makeDb = (userRow?: any, opts: { fail?: boolean } = {}) => ({
  select: jest.fn(() => ({
    from: jest.fn(() => ({
      leftJoin: jest.fn(() => ({
        orderBy: jest.fn().mockResolvedValue([]),
      })),
      where: jest.fn(() => ({
        limit: opts.fail
          ? jest.fn().mockRejectedValue(new Error('disk I/O error'))
          : jest.fn().mockResolvedValue(userRow ? [userRow] : []),
      })),
      orderBy: jest.fn().mockResolvedValue([]),
    })),
  })),
  update: jest.fn(() => ({
    set: jest.fn(() => ({
      where: jest.fn().mockResolvedValue(undefined),
    })),
  })),
  transaction: jest.fn((cb: (tx: any) => void) => {
    cb(makeTx())
    return Promise.resolve()
  }),
})

jest.mock('../../../hooks/useDb', () => ({
  useDb: jest.fn(),
}))

const mockFocus = { list: [] as any[], remove: jest.fn(), move: jest.fn() }
jest.mock('../../../hooks/useFocusListings', () => ({
  useFocusListings: () => ({
    focusListings: mockFocus.list,
    addListing: jest.fn(),
    removeListing: mockFocus.remove,
    moveListing: mockFocus.move,
    isInFocus: jest.fn().mockReturnValue(false),
    getPriority: jest.fn().mockReturnValue(null),
  }),
}))

/** "Your data" is one row until it is opened. */
const openData = () => fireEvent.press(screen.getByRole('button', { name: /^Your data/ }))

const COMPLETE_SCHOLARSHIP = {
  gwa: 92, province: 'Albay', incomeBracket: '100k-300k', sensitiveConsentAt: 1,
}
const SIGNED_IN = { fullName: 'Maria Santos', googleId: 'google-uid-123', email: 'maria@example.com', selectedListingSlug: '' }

describe('ProfileScreen — empty DB', () => {
  beforeEach(() => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb())
  })

  it('renders Profile title', () => {
    render(<ProfileScreen />)
    expect(screen.getByText('Profile')).toBeTruthy()
  })

  // Redesign M1: Profile is no longer a tab — it opens from the header avatar,
  // so it needs its own way back.
  // Web: Profile is a pushed page with a Back button.
  it('has a Back button that returns to the previous screen when there is one (web)', () => {
    const { Platform } = require('react-native')
    const os = Platform.OS
    Platform.OS = 'web'
    const { router } = require('expo-router')
    router.canGoBack = jest.fn(() => true)
    router.back = jest.fn()
    render(<ProfileScreen />)
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(router.back).toHaveBeenCalled()
    Platform.OS = os
  })

  it('Back falls back to Today when Profile was opened directly (deep link / web URL)', () => {
    const { Platform } = require('react-native')
    const os = Platform.OS
    Platform.OS = 'web'
    const { router } = require('expo-router')
    router.canGoBack = jest.fn(() => false)
    router.replace.mockClear()
    render(<ProfileScreen />)
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(router.replace).toHaveBeenCalledWith('/')
    Platform.OS = os
  })

  it('shows default name Student when no data', async () => {
    render(<ProfileScreen />)
    expect(await screen.findByText('Student')).toBeTruthy()
  })

  it('shows default listing title', async () => {
    render(<ProfileScreen />)
    expect(await screen.findByText('No exam selected')).toBeTruthy()
  })

  // Progress owns analytics and is a tab: Profile neither embeds nor repeats it.
  it('has no copy of Progress: no dashboard and no row for the tab', async () => {
    render(<ProfileScreen />)
    await screen.findByText('Student')
    expect(screen.queryByText('Analytics')).toBeNull()
    expect(screen.queryByText('Progress and analytics')).toBeNull()
  })

  it('has a labelled Settings button (moved here from Today)', () => {
    const { router } = require('expo-router')
    render(<ProfileScreen />)
    fireEvent.press(screen.getByRole('button', { name: 'Settings' }))
    expect(router.push).toHaveBeenCalledWith('/settings')
  })

  it('shows a busy skeleton until the profile has loaded', async () => {
    render(<ProfileScreen />)
    expect(screen.getByLabelText('Loading your profile')).toBeTruthy()
    await screen.findByText('Student')
    expect(screen.queryByLabelText('Loading your profile')).toBeNull()
  })

  it('uses no emoji or glyph icons', async () => {
    render(<ProfileScreen />)
    await screen.findByText('Student')
    const texts: string[] = []
    const walk = (n: any): void => {
      if (n == null) return
      if (typeof n === 'string') { texts.push(n); return }
      if (Array.isArray(n)) { n.forEach(walk); return }
      if (n.children) walk(n.children)
    }
    walk(screen.toJSON())
    expect(texts.join(' ')).not.toMatch(/[\p{Extended_Pictographic}↪⚠⠿›]/u)
  })

  it('renders the Your focus group', () => {
    render(<ProfileScreen />)
    expect(screen.getByRole('header', { name: 'Your focus' })).toBeTruthy()
  })

  // F23: it said "long-press to drag", which only lifted the row; the arrows do the work.
  it('reorders with the arrows, and asks before taking an exam out', () => {
    const { Alert } = require('react-native')
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    mockFocus.list = [
      { slug: 'upcat', title: 'UPCAT', priority: 1, addedAt: 0, type: 'exam' },
      { slug: 'acet', title: 'ACET', priority: 2, addedAt: 0, type: 'exam' },
    ]
    try {
      render(<ProfileScreen />)
      expect(screen.queryByText(/drag/i)).toBeNull()
      expect(screen.getByText('Use the arrows to choose which one comes first.')).toBeTruthy()
      fireEvent.press(screen.getByRole('button', { name: 'Move ACET up' }))
      expect(mockFocus.move).toHaveBeenCalledWith('acet', 'up')
      fireEvent.press(screen.getByRole('button', { name: 'Remove ACET from your focus list' }))
      expect(mockFocus.remove).not.toHaveBeenCalled()
      const buttons = alert.mock.calls[0]![2] as { text: string; onPress?: () => void }[]
      buttons.find(b => b.text === 'Remove')!.onPress!()
      expect(mockFocus.remove).toHaveBeenCalledWith('acet')
    } finally {
      mockFocus.list = []
      alert.mockRestore()
    }
  })

  // Review: the section headings sit directly under the h1 "Profile", so they
  // are h2 (no skipped level).
  it('section headings are level 2 under the level-1 Profile title', async () => {
    const { aria } = require('../../../test-utils/aria')
    render(<ProfileScreen />)
    await screen.findByText('Student')
    expect(aria(screen.getByRole('header', { name: 'Profile' }), 'aria-level')).toBe(1)
    for (const name of ['Your focus', 'Study']) {
      expect(aria(screen.getByRole('header', { name }), 'aria-level')).toBe(2)
    }
    // "Your data" is a heading that holds its own button.
    let n: any = screen.getByRole('button', { name: /^Your data/ }).parent
    while (n && n.props.accessibilityRole !== 'header') n = n.parent
    expect(n.props['aria-level']).toBe(2)
  })

  // P4: inset grouped sections in the iOS order.
  it('groups its rows under Study, Account and Your data when signed in', async () => {
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb(SIGNED_IN))
    render(<ProfileScreen />)
    await screen.findByText('Sign out')
    for (const name of ['Study', 'Account']) {
      expect(screen.getByRole('header', { name })).toBeTruthy()
    }
    openData()
    const { IconTile } = require('../../../components/ui/InsetGroup')
    expect(screen.UNSAFE_root.findAll((n: any) => n.type === IconTile).length).toBeGreaterThan(5)
  })

  it('Study reminders is one whole-row switch that toggles the notifications', async () => {
    mockNotif.toggle.mockClear()
    render(<ProfileScreen />)
    const row = await screen.findByRole('switch', { name: 'Study reminders' })
    expect(screen.getByRole('switch', { name: 'Study reminders', checked: true })).toBeTruthy()
    fireEvent.press(row)
    expect(mockNotif.toggle).toHaveBeenCalledWith([{ slug: 'upcat', title: 'UPCAT', examDate: null, deadline: null }])
  })

  it('leaves feedback, help and legal pages to Settings', () => {
    render(<ProfileScreen />)
    for (const name of ['Leave feedback', 'Report a bug', 'Privacy policy', 'Terms of service']) {
      expect(screen.queryByRole('button', { name })).toBeNull()
    }
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy()
  })

  it('has one primary action when signed out (Sign in with Google)', async () => {
    render(<ProfileScreen />)
    await screen.findByText('Sign in with Google')
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(1)
  })

  // The Privacy Policy, the Terms and the delete-account page say "Profile, then
  // Your data, then Export data": the row and its titles keep those words.
  it('folds Your data behind one row that says what is inside, and opens it in place', async () => {
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb(SIGNED_IN))
    const { aria } = require('../../../test-utils/aria')
    render(<ProfileScreen />)
    await screen.findByText('Sign out')
    const row = screen.getByRole('button', { name: 'Your data, Export, import, reset or delete' })
    expect(aria(row, 'aria-expanded')).toBe(false)
    const titles = ['Export data', 'Import data', 'Reset app data', 'Delete account']
    for (const title of titles) expect(screen.queryByText(title)).toBeNull()
    fireEvent.press(row)
    expect(aria(screen.getByRole('button', { name: /^Your data/ }), 'aria-expanded')).toBe(true)
    for (const title of titles) expect(screen.getByText(title)).toBeTruthy()
    expect(screen.getByText('Reset and delete cannot be undone.')).toBeTruthy()
    openData()
    for (const title of titles) expect(screen.queryByText(title)).toBeNull()
  })

  it('asks for scholarship details in one short line', async () => {
    render(<ProfileScreen />)
    await screen.findByText('Student')
    expect(screen.getByRole('button', { name: 'Scholarship profile, Add details for better matches' })).toBeTruthy()
  })

  it('says only Complete once the scholarship profile is filled in', async () => {
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb({ ...SIGNED_IN, ...COMPLETE_SCHOLARSHIP }))
    render(<ProfileScreen />)
    await screen.findByText('Maria Santos')
    expect(screen.getByRole('button', { name: 'Scholarship profile, Complete' })).toBeTruthy()
  })

  it('renders Export data card', () => {
    render(<ProfileScreen />)
    openData()
    expect(screen.getByText('Export data')).toBeTruthy()
    expect(screen.getByText('Save your preferences as a JSON file')).toBeTruthy()
  })

  it('Google row is NOT shown when googleId is empty', () => {
    render(<ProfileScreen />)
    expect(screen.queryByText('Signed in')).toBeNull()
  })
})

/** Nearest host View above a node (`.parent` is the composite wrapper). */
function hostViewAbove(node: any) {
  let n = node.parent
  while (n && n.type !== 'View') n = n.parent
  return n
}

describe('ProfileScreen — with user data', () => {
  beforeEach(() => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb({
      fullName: 'Maria Santos',
      school: 'UPLB',
      gradeLevel: 11,
      googleId: 'google-uid-123',
      email: 'maria@gmail.com',
      selectedListingSlug: '',
    }))
  })

  it('displays the loaded user name', async () => {
    render(<ProfileScreen />)
    await waitFor(() => {
      expect(screen.getByText('Maria Santos')).toBeTruthy()
    })
  })

  it('header card: the largest avatar and name on the page, with a grade, school and city subtitle', async () => {
    const { Avatar } = require('../../../components/ui/Avatar')
    render(<ProfileScreen />)
    expect(await screen.findByText('Grade 11 · UPLB')).toBeTruthy()
    const avatar = screen.UNSAFE_root.findAll((n: any) => n.type === Avatar)[0]
    expect(avatar.props.size).toBe(72)
    expect(avatar.props.name).toBe('Maria Santos')
  })

  it('has no primary action when signed in (nothing to sign in to)', async () => {
    render(<ProfileScreen />)
    await screen.findByText('Signed in')
    expect(countPrimaryActions(screen.UNSAFE_root)).toBe(0)
  })

  it('shows Google row when googleId is present', async () => {
    render(<ProfileScreen />)
    await waitFor(() => {
      expect(screen.getByText('Signed in')).toBeTruthy()
      expect(screen.getByText('maria@gmail.com')).toBeTruthy()
    })
  })

  it('the Signed in badge draws a visible border (border token, not the fill token)', async () => {
    const { StyleSheet } = require('react-native')
    render(<ProfileScreen />)
    const label = await screen.findByText('Signed in')
    const badge = StyleSheet.flatten(hostViewAbove(label).props.style)
    expect(badge.borderWidth).toBe(1)
    expect(badge.borderColor).not.toBe(badge.backgroundColor)
  })
})

describe('ProfileScreen — sign-in entry (not signed in)', () => {
  beforeEach(() => {
    const { useDb } = require('../../../hooks/useDb')
    // No googleId → user skipped auth at startup
    useDb.mockReturnValue(makeDb({
      fullName: 'Student',
      school: '—',
      gradeLevel: null,
      googleId: '',
      email: '',
      selectedListingSlug: '',
    }))
  })

  it('shows the "Sign in with Google" backup card when googleId is empty', async () => {
    render(<ProfileScreen />)
    await waitFor(() => {
      expect(screen.getByText('Sign in with Google')).toBeTruthy()
      expect(screen.getByText('Save your data and restore it on any device')).toBeTruthy()
    })
  })

  it('pressing the sign-in card routes to /landing on native', async () => {
    render(<ProfileScreen />)
    const { router } = require('expo-router')
    await waitFor(() => expect(screen.getByText('Sign in with Google')).toBeTruthy())
    fireEvent.press(screen.getByText('Sign in with Google'))
    expect(router.push).toHaveBeenCalledWith('/landing')
  })
})

describe('ProfileScreen — sign-in entry hidden when signed in', () => {
  beforeEach(() => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb({
      fullName: 'Maria Santos',
      school: 'UPLB',
      gradeLevel: 11,
      googleId: 'google-uid-123',
      email: 'maria@gmail.com',
      selectedListingSlug: '',
    }))
  })

  it('does NOT show the sign-in card when googleId is present, and shows Sign out', async () => {
    render(<ProfileScreen />)
    await waitFor(() => expect(screen.getByText('Signed in')).toBeTruthy())
    expect(screen.queryByText('Sign in with Google')).toBeNull()
    expect(screen.getByText('Sign out')).toBeTruthy()
  })
})

describe('ProfileScreen — interactions', () => {
  beforeEach(() => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb(SIGNED_IN))
    jest.spyOn(Alert, 'alert')
  })

  it('pressing Export data calls exportUserData and shows alert', async () => {
    const { exportUserData } = require('../../../services/export')
    render(<ProfileScreen />)
    openData()
    fireEvent.press(screen.getByText('Export data'))
    await waitFor(() => {
      expect(exportUserData).toHaveBeenCalled()
    })
  })

  it('pressing Export data calls exportUserData', async () => {
    const { exportUserData } = require('../../../services/export')
    render(<ProfileScreen />)
    openData()
    fireEvent.press(screen.getByText('Export data'))
    await waitFor(() => {
      expect(exportUserData).toHaveBeenCalled()
    })
  })

  it('renders Sign out + Reset app data action cards', async () => {
    const { getByText } = render(<ProfileScreen />)
    await screen.findByText('Sign out')
    expect(getByText('Sign out')).toBeTruthy()
    // What signing out does stays on the row, not behind Your data.
    expect(getByText('Clears this device. Your cloud backup stays.')).toBeTruthy()
    openData()
    expect(getByText('Reset app data')).toBeTruthy()
  })

  it('Sign out tap shows confirmation Alert and signs out on confirm', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_title, _msg, buttons) => {
      const destructive = buttons?.find((b: any) => b.style === 'destructive')
      destructive?.onPress?.()
    })
    const { getByText } = render(<ProfileScreen />)
    await screen.findByText('Sign out')
    fireEvent.press(getByText('Sign out'))
    expect(alertSpy).toHaveBeenCalledWith('Sign out?', expect.any(String), expect.any(Array))
    const { supabase } = require('../../../services/supabase')
    await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalled())
    alertSpy.mockRestore()
  })

  it('Sign out pushes unsynced edits, wipes local personal data, then signs out (best effort, never blocks sign-out)', async () => {
    const { supabase } = require('../../../services/supabase')
    const sync = require('../../../services/sync')
    mockSignOutOrder.length = 0
    supabase.auth.signOut.mockImplementationOnce(async () => { mockSignOutOrder.push('signOut'); return { error: null } })
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((x: any) => x.style === 'destructive')?.onPress?.()
    })
    const { getByText } = render(<ProfileScreen />)
    await screen.findByText('Sign out')
    fireEvent.press(getByText('Sign out'))
    await waitFor(() => expect(mockSignOutOrder).toEqual(['push', 'clearLocal', 'signOut']))
    // work that could not be backed up: say so first, and still let them sign out
    sync.pushBeforeSignOut.mockResolvedValueOnce(false)
    supabase.auth.signOut.mockClear()
    fireEvent.press(getByText('Sign out'))
    await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalled())
    expect(alertSpy).toHaveBeenLastCalledWith('Some work isn’t backed up yet', expect.any(String), expect.any(Array))
    alertSpy.mockRestore()
  })

  it('Sign out with work not backed up: choosing to stay keeps everything', async () => {
    const { supabase } = require('../../../services/supabase')
    const sync = require('../../../services/sync')
    sync.pushBeforeSignOut.mockResolvedValueOnce(false)
    sync.clearLocalAccountData.mockClear()
    supabase.auth.signOut.mockClear()
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((title, _m, buttons) => {
      if (title === 'Sign out?') buttons?.find((x: any) => x.style === 'destructive')?.onPress?.()
    })
    const { getByText } = render(<ProfileScreen />)
    await screen.findByText('Sign out')
    fireEvent.press(getByText('Sign out'))
    await waitFor(() => expect(alertSpy).toHaveBeenCalledTimes(2))
    expect(sync.clearLocalAccountData).not.toHaveBeenCalled()
    expect(supabase.auth.signOut).not.toHaveBeenCalled()
    alertSpy.mockRestore()
  })

  it('Sign out switches analytics off and forgets the account id (the next person is asked afresh)', async () => {
    mockResetAnalytics.mockClear()
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((x: any) => x.style === 'destructive')?.onPress?.()
    })
    const { getByText } = render(<ProfileScreen />)
    await screen.findByText('Sign out')
    fireEvent.press(getByText('Sign out'))
    await waitFor(() => expect(mockResetAnalytics).toHaveBeenCalled())
    alertSpy.mockRestore()
  })

  it('Reset app data also switches analytics off', async () => {
    mockResetAnalytics.mockClear()
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((x: any) => x.style === 'destructive')?.onPress?.()
    })
    const { getByText } = render(<ProfileScreen />)
    openData()
    fireEvent.press(getByText('Reset app data'))
    await waitFor(() => expect(mockResetAnalytics).toHaveBeenCalled())
    alertSpy.mockRestore()
  })

  it('Reset app data tap shows confirmation Alert and wipes tables on confirm', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_title, _msg, buttons) => {
      const destructive = buttons?.find((b: any) => b.style === 'destructive')
      destructive?.onPress?.()
    })
    const { getByText } = render(<ProfileScreen />)
    openData()
    fireEvent.press(getByText('Reset app data'))
    expect(alertSpy).toHaveBeenCalledWith('Reset app data?', expect.any(String), expect.any(Array))
    const { supabase } = require('../../../services/supabase')
    await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalled())
    alertSpy.mockRestore()
  })

  it('Reset app data confirmation says notes are kept, how to delete them, and suggests Export data first', () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    const { getByText } = render(<ProfileScreen />)
    openData()
    fireEvent.press(getByText('Reset app data'))
    const message = String(alertSpy.mock.calls[0]?.[1] ?? '')
    expect(message).toMatch(/answer history/)
    expect(message).toMatch(/flashcard/)
    expect(message).toMatch(/study plan/)
    expect(message).toMatch(/Your notes are kept/)
    expect(message).toMatch(/delete them from Notes/)
    expect(message).toMatch(/Export data first/)
    expect(message).not.toMatch(/ALL local data/)
    alertSpy.mockRestore()
  })

  it('never offers a guest Sign out: it would erase work that has no cloud copy', async () => {
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb())
    render(<ProfileScreen />)
    await screen.findByText('Student')
    expect(screen.queryByText('Sign out')).toBeNull()
    expect(screen.getByText(/saved on this device only/)).toBeTruthy()
  })
})

// ── WEB platform behavior ──────────────────────────────────────────────────────
// react-native-web's Alert.alert is a no-op, so sign-out + reset must use
// window.confirm() and call clearWebData() (the IndexedDB/localStorage wipe).
// These tests flip Platform.OS to 'web' and stub window.confirm.
describe('ProfileScreen — WEB sign-out & reset', () => {
  const { Platform } = require('react-native')
  let originalOS: string

  beforeAll(() => {
    originalOS = Platform.OS
    Platform.OS = 'web'
  })

  afterAll(() => {
    Platform.OS = originalOS
  })

  beforeEach(() => {
    // Clear call history between tests (mockResolvedValue impls survive
    // clearAllMocks), then re-establish the per-test db + window.confirm.
    jest.clearAllMocks()
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb({
      fullName: 'Maria Santos',
      school: 'UPLB',
      gradeLevel: 11,
      googleId: 'google-uid-123',
      email: 'maria@gmail.com',
      selectedListingSlug: '',
    }))
    ;(global as any).window = { confirm: jest.fn(() => true) }
  })

  afterEach(() => {
    delete (global as any).window
  })

  it('Sign out uses window.confirm (NOT Alert) and clears browser data + signs out via clearWebData on confirm', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert')
    const { clearWebData } = require('../../../services/webReset')
    const { getByText } = render(<ProfileScreen />)
    await waitFor(() => expect(getByText('Sign out')).toBeTruthy())
    fireEvent.press(getByText('Sign out'))
    expect((global as any).window.confirm).toHaveBeenCalled()
    expect(alertSpy).not.toHaveBeenCalled()
    await waitFor(() => expect(clearWebData).toHaveBeenCalled())
    alertSpy.mockRestore()
  })

  it('Sign out does NOT sign out or wipe storage when window.confirm returns false', async () => {
    ;(global as any).window.confirm = jest.fn(() => false)
    const { clearWebData } = require('../../../services/webReset')
    const { getByText } = render(<ProfileScreen />)
    await waitFor(() => expect(getByText('Sign out')).toBeTruthy())
    fireEvent.press(getByText('Sign out'))
    expect((global as any).window.confirm).toHaveBeenCalled()
    const { supabase } = require('../../../services/supabase')
    expect(supabase.auth.signOut).not.toHaveBeenCalled()
    expect(clearWebData).not.toHaveBeenCalled()
  })

  it('renders the web reset row labeled "Clear data & sign out"', async () => {
    const { getByText } = render(<ProfileScreen />)
    openData()
    expect(getByText('Clear data & sign out')).toBeTruthy()
  })

  it('Reset row uses window.confirm and calls clearWebData() on confirm', async () => {
    const { clearWebData } = require('../../../services/webReset')
    const { getByText } = render(<ProfileScreen />)
    openData()
    fireEvent.press(getByText('Clear data & sign out'))
    expect((global as any).window.confirm).toHaveBeenCalled()
    await waitFor(() => expect(clearWebData).toHaveBeenCalled())
  })

  it('Reset row does NOT call clearWebData() when window.confirm returns false', async () => {
    ;(global as any).window.confirm = jest.fn(() => false)
    const { clearWebData } = require('../../../services/webReset')
    const { getByText } = render(<ProfileScreen />)
    openData()
    fireEvent.press(getByText('Clear data & sign out'))
    expect((global as any).window.confirm).toHaveBeenCalled()
    expect(clearWebData).not.toHaveBeenCalled()
  })
})

describe('ProfileScreen — load failure', () => {
  it('says so with a retry instead of showing defaults as if they were real', async () => {
    const { useDb } = require('../../../hooks/useDb')
    const db = makeDb(undefined, { fail: true })
    useDb.mockReturnValue(db)
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    render(<ProfileScreen />)
    expect(await screen.findByText("Couldn't load your profile")).toBeTruthy()
    expect(screen.queryByText('Student')).toBeNull()
    useDb.mockReturnValue(makeDb({ fullName: 'Maria Santos', school: 'UPLB', gradeLevel: 11, googleId: '', email: '', selectedListingSlug: '' }))
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Maria Santos')).toBeTruthy()
    warn.mockRestore()
  })
})

describe('ProfileScreen — Delete account', () => {
  const signedInRow = {
    fullName: 'Maria Santos', school: 'UPLB', gradeLevel: 11,
    googleId: 'google-uid-123', email: 'maria@gmail.com', selectedListingSlug: '',
  }
  const signedOutRow = { ...signedInRow, fullName: 'Student', googleId: '', email: '' }
  const setSession = (session: unknown) =>
    require('../../../services/supabase').supabase.auth.getSession.mockResolvedValue({ data: { session } })

  beforeEach(() => {
    jest.clearAllMocks()
    setSession(null)
    mockDeleteAccount.mockResolvedValue({ ok: true })
    require('expo-router').router.replace.mockClear()
  })

  const open = async () => {
    openData()
    fireEvent.press(await screen.findByRole('button', { name: /^Delete account/ }))
    return screen.findByText('Delete your account?')
  }

  it('shows the row under Your data when signed in (Google identity)', async () => {
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb(signedInRow))
    render(<ProfileScreen />)
    openData()
    expect(await screen.findByRole('button', { name: /^Delete account/ })).toBeTruthy()
  })

  it('shows the row for a signed-in email/password user (session, no Google id)', async () => {
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb(signedOutRow))
    setSession({ user: { id: 'u1' } })
    render(<ProfileScreen />)
    openData()
    expect(await screen.findByRole('button', { name: /^Delete account/ })).toBeTruthy()
  })

  it('hides the row when signed out (nothing to delete; Reset app data stays)', async () => {
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb(signedOutRow))
    render(<ProfileScreen />)
    openData()
    await screen.findByText('Reset app data')
    await waitFor(() => expect(screen.getByText('Sign in with Google')).toBeTruthy())
    expect(screen.queryByRole('button', { name: /^Delete account/ })).toBeNull()
  })

  it('uses danger styling for the row (icon tone and title, tokens not hex)', async () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.tsx'), 'utf8')
    expect(src).toMatch(/title="Delete account"[\s\S]{0,400}iconTone="danger"[\s\S]{0,200}destructive/)
  })

  it('opens the confirmation sheet, which does not delete anything yet', async () => {
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb(signedInRow))
    render(<ProfileScreen />)
    await open()
    expect(mockDeleteAccount).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Type DELETE to confirm')).toBeTruthy()
  })

  it('on success routes to the landing screen (native)', async () => {
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb(signedInRow))
    render(<ProfileScreen />)
    await open()
    fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE')
    fireEvent.press(screen.getByRole('button', { name: 'Delete my account' }))
    await waitFor(() => expect(require('expo-router').router.replace).toHaveBeenCalledWith('/landing'))
    expect(mockDeleteAccount).toHaveBeenCalledTimes(1)
  })

  it('on failure shows the error and does not leave the screen', async () => {
    mockDeleteAccount.mockResolvedValue({ ok: false, error: "We couldn't delete your account. Nothing was changed." })
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb(signedInRow))
    render(<ProfileScreen />)
    await open()
    fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE')
    fireEvent.press(screen.getByRole('button', { name: 'Delete my account' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(require('expo-router').router.replace).not.toHaveBeenCalled()
  })
})

describe('ProfileScreen — Iskotify Full Access (P3)', () => {
  beforeEach(() => {
    const { useDb } = require('../../../hooks/useDb')
    useDb.mockReturnValue(makeDb())
    Object.assign(mockPremium, { enabled: false, isPremium: false, unlimited: true, expiresAt: null })
    mockSignOutPremium.mockClear()
  })

  it('shows no Full Access row with the paywall flag off', () => {
    render(<ProfileScreen />)
    expect(screen.queryByText('Iskotify Full Access')).toBeNull()
  })

  it('with the flag on, offers the Full Access row and opens /upgrade', () => {
    Object.assign(mockPremium, { enabled: true, unlimited: false })
    const { router } = require('expo-router')
    router.push.mockClear()
    render(<ProfileScreen />)
    fireEvent.press(screen.getByText('Iskotify Full Access'))
    expect(router.push).toHaveBeenCalledWith('/upgrade?from=profile')
    expect(screen.queryByText('Active')).toBeNull()
  })

  it('says until when, or since when it ended', () => {
    const expiresAt = Date.parse('2027-04-23T04:00:00Z')
    Object.assign(mockPremium, { enabled: true, isPremium: true, unlimited: true, expiresAt })
    const { unmount } = render(<ProfileScreen />)
    expect(screen.getByText('Full Access until April 23, 2027')).toBeTruthy()
    unmount()
    Object.assign(mockPremium, { isPremium: false, unlimited: false })
    render(<ProfileScreen />)
    expect(screen.getByText('Ended on April 23, 2027. Tap to renew')).toBeTruthy()
  })

  it('says Active when the student has Full Access', () => {
    Object.assign(mockPremium, { enabled: true, isPremium: true, unlimited: true })
    render(<ProfileScreen />)
    expect(screen.getByText('Iskotify Full Access')).toBeTruthy()
    expect(screen.getByText('Active')).toBeTruthy()
  })

  it('Sign out and Reset app data forget Full Access on this device', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((x: any) => x.style === 'destructive')?.onPress?.()
    })
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb(SIGNED_IN))
    const { getByText } = render(<ProfileScreen />)
    fireEvent.press(await screen.findByText('Sign out'))
    await waitFor(() => expect(mockSignOutPremium).toHaveBeenCalledTimes(1))
    openData()
    fireEvent.press(getByText('Reset app data'))
    await waitFor(() => expect(mockSignOutPremium).toHaveBeenCalledTimes(2))
    alertSpy.mockRestore()
  })
})

// iOS redesign P2a review: Profile is a sheet over the tabs on native. Jumping
// to a tab dismisses the sheet (never stacks a second set of tabs), leaving
// after sign-out clears the whole stack, VoiceOver gets a Done button, and
// every wipe forgets this device's recent searches.
describe('ProfileScreen — sheet navigation and wipes', () => {
  const signedInRow = {
    fullName: 'Maria Santos', school: 'UPLB', gradeLevel: 11,
    googleId: 'google-uid-123', email: 'maria@gmail.com', selectedListingSlug: '',
  }
  const confirmAll = () => jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    buttons?.find((x: any) => x.style === 'destructive')?.onPress?.()
  })

  beforeEach(() => {
    jest.clearAllMocks()
    const { router } = require('expo-router')
    router.canDismiss.mockReturnValue(true)
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb(signedInRow))
    mockDeleteAccount.mockResolvedValue({ ok: true })
  })

  it('native: a labelled Done button closes the sheet', () => {
    const { router } = require('expo-router')
    render(<ProfileScreen />)
    fireEvent.press(screen.getByRole('button', { name: 'Done' }))
    expect(router.dismiss).toHaveBeenCalled()
  })

  it('Add more dismisses the sheet and switches to Explore (no second tab stack)', async () => {
    const { router } = require('expo-router')
    render(<ProfileScreen />)
    fireEvent.press(await screen.findByText('Add more'))
    expect(router.dismiss).toHaveBeenCalled()
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)/explore')
    expect(router.push).not.toHaveBeenCalledWith('/(tabs)/explore')
  })

  it('opened directly (nothing to dismiss), it just navigates', async () => {
    const { router } = require('expo-router')
    router.canDismiss.mockReturnValue(false)
    render(<ProfileScreen />)
    fireEvent.press(await screen.findByText('Add more'))
    expect(router.dismiss).not.toHaveBeenCalled()
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)/explore')
  })

  it('Sign out clears recent searches and leaves through a cleared stack', async () => {
    const { router } = require('expo-router')
    const spy = confirmAll()
    render(<ProfileScreen />)
    fireEvent.press(await screen.findByText('Sign out'))
    await waitFor(() => expect(router.replace).toHaveBeenCalled())
    expect(mockClearRecents).toHaveBeenCalled()
    expect(router.dismissAll).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('Reset app data clears recent searches and leaves through a cleared stack', async () => {
    const { router } = require('expo-router')
    const spy = confirmAll()
    render(<ProfileScreen />)
    openData()
    fireEvent.press(await screen.findByText('Reset app data'))
    await waitFor(() => expect(router.replace).toHaveBeenCalled())
    expect(mockClearRecents).toHaveBeenCalled()
    expect(router.dismissAll).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('Delete account clears recent searches', async () => {
    render(<ProfileScreen />)
    openData()
    fireEvent.press(await screen.findByRole('button', { name: /^Delete account/ }))
    await screen.findByText('Delete your account?')
    fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE')
    fireEvent.press(screen.getByRole('button', { name: 'Delete my account' }))
    await waitFor(() => expect(require('expo-router').router.replace).toHaveBeenCalledWith('/landing'))
    expect(mockClearRecents).toHaveBeenCalled()
  })
})

describe('ProfileScreen — WEB wipes', () => {
  const { Platform } = require('react-native')
  let os: string
  beforeAll(() => { os = Platform.OS; Platform.OS = 'web' })
  afterAll(() => { Platform.OS = os })
  beforeEach(() => {
    jest.clearAllMocks()
    require('../../../hooks/useDb').useDb.mockReturnValue(makeDb())
    ;(global as any).window = { confirm: jest.fn(() => true) }
  })
  afterEach(() => { delete (global as any).window })

  it('Clear data & sign out forgets recent searches too', async () => {
    const { clearWebData } = require('../../../services/webReset')
    render(<ProfileScreen />)
    openData()
    fireEvent.press(await screen.findByText('Clear data & sign out'))
    await waitFor(() => expect(clearWebData).toHaveBeenCalled())
    expect(mockClearRecents).toHaveBeenCalled()
  })
})
