/**
 * Onboarding (P4 short flow): four steps (consent, about you, the exam, an
 * optional quick check) with a "Step n of 4" progress indicator, large
 * selectable rows with aria state, and resume-safe: every answer is saved when
 * the student continues, a relaunch picks up at the first unanswered required
 * question, and markers from the older 11-step flow map onto the new steps.
 */
import React from 'react'
import { BackHandler } from 'react-native'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react-native'
import OnboardingScreen from '../onboarding'
import { userSettings } from '../../db/schema'
import { aria } from '../../test-utils/aria'

jest.mock('../../components/SchoolPicker', () => ({
  SchoolPicker: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => {
    const { TextInput } = require('react-native')
    return <TextInput testID="school-picker-mock" value={value} onChangeText={onChange} />
  },
}))

const mockApplyAnalytics = jest.fn().mockResolvedValue(true)
jest.mock('../../services/analyticsConsent', () => ({ applyAnalyticsConsent: (...a: unknown[]) => mockApplyAnalytics(...a) }))

jest.mock('../../components/practice/QuestionFigure', () => ({ QuestionFigure: () => null }))

// The story stands still here; its own tests cover it moving.
jest.mock('../../hooks/usePlatformCapabilities', () => {
  const actual = jest.requireActual('../../hooks/usePlatformCapabilities')
  return { ...actual, usePlatformCapabilities: () => ({ ...actual.usePlatformCapabilities(), reduceMotion: true }) }
})

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn() },
}))

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

function makeBuilder(data: Record<string, unknown>[] = []) {
  const builder: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'in', 'gt', 'neq', 'order', 'limit', 'update', 'upsert']) {
    builder[m] = jest.fn(() => builder)
  }
  builder.single = jest.fn().mockResolvedValue({ data: null, error: null })
  ;(builder as { then: unknown }).then = (resolve: (v: unknown) => unknown) => resolve({ data, error: null })
  return builder
}

jest.mock('../../services/supabase', () => ({
  supabase: {
    from: jest.fn(() => {
      const b: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'in', 'gt', 'neq', 'order', 'limit', 'update', 'upsert']) b[m] = jest.fn(() => b)
      ;(b as { then: unknown }).then = (resolve: (v: unknown) => unknown) => resolve({ data: [], error: null })
      return b
    }),
    auth: { getUser: jest.fn().mockResolvedValue({ data: { user: null } }) },
  },
}))

let mockSyncImpl: () => Promise<void> = () => Promise.resolve()
jest.mock('../../services/sync', () => ({
  syncOnLaunch: jest.fn(() => mockSyncImpl()),
  pushUserData: jest.fn().mockResolvedValue(undefined),
}))

const mockFlushWeb = jest.fn()
jest.mock('../../db/webPersist', () => ({
  flushWebPersist: () => mockFlushWeb(),
  scheduleWebPersist: jest.fn(),
}))

let mockBackHandler: (() => boolean) | null = null

// DB: `select` resolves the saved settings row (resume source); inserts are recorded.
let mockSavedSettings: Record<string, unknown>[] = []
// Existing flow tests run as an already-consented student; consent tests turn this off.
let mockConsented = true
const CONSENT_ROW = { ageBand: 'adult', consentVersion: '2026-10-01', consentedAt: 1_700_000_000_000, guardianConsentAt: 0 }
let mockFocusRows: Record<string, unknown>[] = []
const mockInserts: { table: unknown; values: Record<string, unknown> }[] = []
jest.mock('../../hooks/useDb', () => {
  const { userSettings, focusListings } = jest.requireActual('../../db/schema')
  const db = {
    select: jest.fn(() => ({
      from: jest.fn((table: unknown) => {
        const rows = () => {
          if (table === focusListings) return mockFocusRows
          if (table !== userSettings) return []
          if (!mockConsented) return mockSavedSettings
          return (mockSavedSettings.length ? mockSavedSettings : [{ id: 1 }]).map(r => ({ ...CONSENT_ROW, ...r }))
        }
        const chain: Record<string, unknown> = {}
        chain.where = jest.fn(() => chain)
        chain.orderBy = jest.fn(() => chain)
        chain.limit = jest.fn(() => Promise.resolve(rows()))
        // Awaited without .limit(): settings / focus rows as saved; anything else
        // (the question-bank read) → nothing synced yet.
        ;(chain as { then: unknown }).then = (resolve: (v: unknown) => unknown) => resolve(rows())
        return chain
      }),
    })),
    insert: jest.fn((table: unknown) => ({
      values: jest.fn((values: Record<string, unknown>) => {
        mockInserts.push({ table, values })
        const done = Promise.resolve()
        return {
          onConflictDoUpdate: jest.fn(() => done),
          onConflictDoNothing: jest.fn(() => done),
          run: jest.fn(),
        }
      }),
    })),
    delete: jest.fn(() => ({ where: jest.fn(() => Promise.resolve()) })),
    transaction: jest.fn((cb: (tx: unknown) => void) => cb({
      insert: jest.fn(() => ({ values: jest.fn(() => ({ run: jest.fn() })) })),
    })),
  }
  return { useDb: () => db }
})

beforeEach(() => {
  jest.clearAllMocks()
  mockSavedSettings = []
  mockConsented = true
  mockFocusRows = []
  mockInserts.length = 0
  mockSyncImpl = () => Promise.resolve()
  mockBackHandler = null
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, h) => {
    mockBackHandler = h as () => boolean
    return { remove: jest.fn() }
  })
  const { supabase } = require('../../services/supabase')
  supabase.from.mockImplementation(() => makeBuilder([]))
})

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve() })
}

/** Opens onboarding; a brand-new student passes the opening story first. */
async function renderFresh() {
  const view = render(<OnboardingScreen />)
  await flush()
  await skipStory()
  return view
}

/** The ticket's buttons answer only once they can be seen. */
async function pressOnTicket(name: string) {
  await act(async () => { await new Promise(r => setTimeout(r, 420)) })
  await act(async () => { fireEvent.press(screen.getByRole('button', { name })) })
}

async function skipStory() {
  const skip = screen.queryByRole('button', { name: 'Skip the intro' })
  if (skip) await act(async () => { fireEvent.press(skip) })
}

function pressContinue() {
  fireEvent.press(screen.getByRole('button', { name: /^Continue/ }))
}

async function answerAboutYou(name = 'Juan dela Cruz', grade = 'Grade 11') {
  fireEvent.changeText(screen.getByLabelText('Full name'), name)
  fireEvent.press(screen.getByRole('radio', { name: grade }))
  pressContinue()
  await flush()
}

const ABOUT = 'Tell us about you'
const GOAL = 'What are you preparing for?'
const CHECK = 'A quick warm-up'

function mockUpCatalog() {
  const { supabase } = require('../../services/supabase')
  supabase.from.mockImplementation((table: string) => {
    if (table === 'university_profiles') {
      return makeBuilder([{
        school_id: 'upd', data_tier: 'tier1', entrance_exam_acronym: 'UPCAT',
        entrance_exam_name: 'UP College Admission Test', exam_month: 'August',
        known_for_courses: [], prc_top_courses: [],
      }])
    }
    if (table === 'tertiary_schools') {
      return makeBuilder([{
        id: 'upd', name: 'University of the Philippines Diliman', acronym: 'UP Diliman',
        region: 'NCR', province: 'Metro Manila', rank_in_province: 1,
      }])
    }
    return makeBuilder([])
  })
}

describe('Onboarding: four short steps', () => {
  it('opens on about-you: the name and the grade together, with the step indicator', async () => {
    await renderFresh()
    expect(screen.getByRole('header', { name: ABOUT })).toBeTruthy()
    expect(screen.getByText('Step 2 of 4')).toBeTruthy()
    expect(screen.getByRole('progressbar')).toBeTruthy()
    expect(screen.getByLabelText('Full name')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Grade 11' })).toBeTruthy()
    // The school moved out of onboarding (it lives on the scholarship profile now).
    expect(screen.queryByTestId('school-picker-mock')).toBeNull()
  })

  it('keeps Continue disabled (aria-disabled) until both a name and a grade are given', async () => {
    await renderFresh()
    const cont = () => screen.getByRole('button', { name: /^Continue/ })
    expect(aria(cont(), 'aria-disabled')).toBe(true)
    fireEvent.changeText(screen.getByLabelText('Full name'), 'Juan')
    expect(aria(cont(), 'aria-disabled')).toBe(true)
    fireEvent.press(screen.getByRole('radio', { name: 'Grade 11' }))
    expect(aria(cont(), 'aria-disabled')).toBe(false)
    fireEvent.changeText(screen.getByLabelText('Full name'), '   ')
    expect(aria(cont(), 'aria-disabled')).toBe(true)
  })

  it('the name field autocompletes as a name', async () => {
    await renderFresh()
    const field = screen.getByLabelText('Full name')
    expect(field.props.autoComplete).toBe('name')
    expect(field.props.textContentType).toBe('name')
  })

  it('the grade is a radio group whose rows expose aria-checked', async () => {
    await renderFresh()
    const g11 = screen.getByRole('radio', { name: 'Grade 11' })
    expect(aria(g11, 'aria-checked')).toBe(false)
    fireEvent.press(g11)
    expect(aria(screen.getByRole('radio', { name: 'Grade 11' }), 'aria-checked')).toBe(true)
    expect(aria(screen.getByRole('radio', { name: 'Grade 12' }), 'aria-checked')).toBe(false)
  })

  it('saves the name and the grade together, with the progress marker', async () => {
    await renderFresh()
    await answerAboutYou('Maria Santos', 'Grade 12')
    const saved = mockInserts.filter(i => i.table === userSettings).map(i => i.values)
    expect(saved).toEqual([expect.objectContaining({ fullName: 'Maria Santos', gradeLevel: 12, onboardingStep: 'about' })])
  })

  it('then asks for the exam, Step 3 of 4 (no school question in between)', async () => {
    await renderFresh()
    await answerAboutYou()
    expect(screen.getByRole('header', { name: GOAL })).toBeTruthy()
    expect(screen.getByText('Step 3 of 4')).toBeTruthy()
  })

  it('Back returns to about-you with both answers kept', async () => {
    await renderFresh()
    await answerAboutYou('Juan', 'Grade 10')
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('header', { name: ABOUT })).toBeTruthy()
    expect(screen.getByLabelText('Full name').props.value).toBe('Juan')
    expect(aria(screen.getByRole('radio', { name: 'Grade 10' }), 'aria-checked')).toBe(true)
  })

  it('has no Back button on the very first screen (consent)', async () => {
    mockConsented = false
    await renderFresh()
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
  })
})

describe('Onboarding: Android Back', () => {
  it('steps back one question instead of leaving onboarding', async () => {
    await renderFresh()
    await answerAboutYou('Juan')
    expect(screen.getByRole('header', { name: GOAL })).toBeTruthy()
    let handled = false
    act(() => { handled = mockBackHandler!() })
    expect(handled).toBe(true)
    expect(screen.getByRole('header', { name: ABOUT })).toBeTruthy()
    // The typed name is kept.
    expect(screen.getByLabelText('Full name').props.value).toBe('Juan')
  })

  it('on the first screen it lets the system handle Back', async () => {
    mockConsented = false
    await renderFresh()
    expect(mockBackHandler!()).toBe(false)
  })
})

describe('Onboarding: web persistence', () => {
  // The web build keeps SQLite in memory (sql.js) and only writes IndexedDB on
  // a 2s debounce or an async pagehide save, which a reload beats. Each answer
  // is flushed right away so a reload resumes where the student stopped.
  it('flushes every saved answer to durable storage straight away', async () => {
    await renderFresh()
    await answerAboutYou()
    expect(mockFlushWeb).toHaveBeenCalled()
  })
})

describe('Onboarding: resume-safe', () => {
  it('resumes at the exam when name and grade were saved before', async () => {
    mockSavedSettings = [{ id: 1, fullName: 'Juan', gradeLevel: 11, school: '', schoolRegion: '' }]
    await renderFresh()
    await waitFor(() => expect(screen.getByRole('header', { name: GOAL })).toBeTruthy())
    expect(screen.getByText('Step 3 of 4')).toBeTruthy()
  })

  it('resumes at about-you with the name filled in when only the name is saved (e.g. from Google sign-in)', async () => {
    mockSavedSettings = [{ id: 1, fullName: 'Juan', gradeLevel: null }]
    await renderFresh()
    await waitFor(() => expect(screen.getByRole('header', { name: ABOUT })).toBeTruthy())
    expect(screen.getByLabelText('Full name').props.value).toBe('Juan')
  })

  it('going Back never moves the saved progress marker backwards', async () => {
    mockSavedSettings = [{ id: 1, fullName: 'Juan', gradeLevel: 11, onboardingStep: 'goals' }]
    mockFocusRows = [{ listingSlug: 'upcat', priority: 1, addedAt: 1 }]
    await renderFresh()
    await waitFor(() => screen.getByRole('header', { name: CHECK }))
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    await flush()
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    pressContinue()
    await flush()
    const last = mockInserts.filter(i => i.table === userSettings).at(-1)!.values
    expect(last.onboardingStep).toBe('goals')
  })

  it('a student who stopped after the old grade or school step resumes at the exam', async () => {
    for (const old of ['grade', 'school']) {
      mockSavedSettings = [{ id: 1, fullName: 'Juan', gradeLevel: 11, onboardingStep: old }]
      const view = render(<OnboardingScreen />)
      await flush()
      await waitFor(() => expect(screen.getByRole('header', { name: GOAL })).toBeTruthy())
      view.unmount()
    }
  })

  it('a student who stopped anywhere after the old goal step resumes at the quick check, with nothing re-saved', async () => {
    for (const old of ['courses', 'sensitive', 'income', 'gwa', 'province']) {
      mockInserts.length = 0
      mockSavedSettings = [{
        id: 1, fullName: 'Juan', gradeLevel: 11, school: 'Pasig High', province: 'Albay', gwa: 90.5,
        incomeBracket: '100k-300k', sensitiveConsentAt: 1_700_000_000_001,
        targetExams: '[{"schoolId":"upd","schoolName":"UP","examAcronym":"UPCAT"}]', onboardingStep: old,
      }]
      mockFocusRows = [{ listingSlug: 'upcat', priority: 1, addedAt: 1 }]
      const view = render(<OnboardingScreen />)
      await flush()
      await waitFor(() => expect(screen.getByRole('header', { name: CHECK })).toBeTruthy())
      expect(screen.getByText('Step 4 of 4')).toBeTruthy()
      // Resuming writes nothing: the saved school, province and sensitive details stay as they were.
      expect(mockInserts).toEqual([])
      view.unmount()
    }
  })

  it('resumes at the quick check after the goal, and Back shows the exam and scholarship still picked', async () => {
    mockUpCatalog()
    mockSavedSettings = [{
      id: 1, fullName: 'Juan', gradeLevel: 11, school: 'Pasig High', schoolRegion: 'NCR',
      selectedListingSlug: 'upcat',
      targetExams: JSON.stringify([{ schoolId: 'upd', schoolName: 'University of the Philippines Diliman', examAcronym: 'UPCAT' }]),
      onboardingStep: 'goals',
    }]
    mockFocusRows = [
      { listingSlug: 'upcat', priority: 1, addedAt: 1 },
      { listingSlug: 'dost-sei', priority: 2, addedAt: 1 },
    ]
    await renderFresh()
    await waitFor(() => screen.getByRole('header', { name: CHECK }))

    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    await flush()
    const exam = await screen.findByRole('checkbox', { name: /University of the Philippines Diliman/ })
    expect(aria(exam, 'aria-checked')).toBe(true)
    expect(screen.getByRole('button', { name: 'Continue (2)' })).toBeTruthy()
  })

  it('confirming the exam never overwrites the saved school', async () => {
    mockUpCatalog()
    mockSavedSettings = [{ id: 1, fullName: 'Juan', gradeLevel: 11, school: 'Pasig High', schoolRegion: 'NCR' }]
    await renderFresh()
    fireEvent.press(await screen.findByRole('checkbox', { name: /University of the Philippines Diliman/ }))
    await act(async () => { pressContinue(); await Promise.resolve() })
    await flush()
    const writes = mockInserts.filter(i => i.table === userSettings).map(i => i.values)
    expect(writes.length).toBeGreaterThan(0)
    for (const w of writes) {
      expect(w).not.toHaveProperty('school')
      expect(w).not.toHaveProperty('schoolRegion')
    }
    expect(writes.at(-1)).toMatchObject({ onboardingStep: 'goals', targetExams: expect.stringContaining('UPCAT') })
  })

  it('a finished onboarding is not re-entered: it goes straight to the app', async () => {
    const { router } = require('expo-router')
    mockSavedSettings = [{
      id: 1, fullName: 'Juan', gradeLevel: 11, selectedListingSlug: 'upcat', onboardingStep: 'done',
    }]
    mockFocusRows = [{ listingSlug: 'upcat', priority: 1, addedAt: 1 }]
    await renderFresh()
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/(tabs)'))
    expect(screen.queryByRole('header')).toBeNull()
  })
})

// ─── Goals → readiness gate ────────────────────────────────────────────────────

async function advanceToCheck({ syncImpl }: { syncImpl: () => Promise<void> }) {
  mockSyncImpl = syncImpl
  mockUpCatalog()
  mockSavedSettings = [{ id: 1, fullName: 'Test', gradeLevel: 11, school: '', schoolRegion: '' }]
  render(<OnboardingScreen />)
  await flush()
  const exam = await screen.findByRole('checkbox', { name: /University of the Philippines Diliman/ })
  expect(aria(exam, 'aria-checked')).toBe(false)
  fireEvent.press(exam)
  expect(aria(screen.getByRole('checkbox', { name: /University of the Philippines Diliman/ }), 'aria-checked')).toBe(true)
  await act(async () => { pressContinue(); await Promise.resolve() })
  await flush()
  // The pick comes back as a ticket, then the quick check: no courses, opt-in,
  // income, GWA or province steps.
  expect(screen.getByTestId('exam-ticket')).toBeTruthy()
  await pressOnTicket('Start the warm-up')
  expect(screen.queryByTestId('exam-ticket')).toBeNull()
  expect(screen.getByRole('header', { name: CHECK })).toBeTruthy()
  expect(screen.getByText('Step 4 of 4')).toBeTruthy()
}

describe('Onboarding: the goal step always has a way on', () => {
  const { router } = require('expo-router')
  const { supabase } = require('../../services/supabase')
  const { focusListings } = require('../../db/schema')
  beforeEach(() => { mockSavedSettings = [{ id: 1, fullName: 'Juan', gradeLevel: 11 }] })

  it('with no connection it lists the bundled exams, and Retry brings the full list', async () => {
    await renderFresh()
    expect(await screen.findByText(/Connect to see every school/)).toBeTruthy()
    fireEvent.press(screen.getByRole('checkbox', { name: /University of the Philippines Diliman/ }))
    expect(screen.getByRole('button', { name: 'Continue (1)' })).toBeTruthy()
    mockUpCatalog()
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: /Retry/ })) })
    await flush()
    expect(screen.queryByText(/Connect to see every school/)).toBeNull()
  })

  it('Decide later follows the general practice and goes to the quick check, with no ticket', async () => {
    mockUpCatalog()
    await renderFresh()
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Decide later' })) })
    await flush()
    expect(screen.queryByTestId('exam-ticket')).toBeNull()
    expect(screen.getByRole('header', { name: CHECK })).toBeTruthy()
    expect(mockInserts.filter(i => i.table === focusListings).map(i => i.values.listingSlug)).toEqual(['general-cet'])
  })

  it('the ticket counts an announced date, and Go to Today finishes', async () => {
    const day = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10)
    mockUpCatalog()
    const catalog = supabase.from.getMockImplementation()
    supabase.from.mockImplementation((table: string) => table === 'listings'
      ? makeBuilder([{ id: '1', slug: 'upcat', title: 'UPCAT', type: 'exam', exam_date: day }])
      : catalog(table))
    await renderFresh()
    fireEvent.press(await screen.findByRole('checkbox', { name: /University of the Philippines Diliman/ }))
    await act(async () => { pressContinue(); await Promise.resolve() })
    await flush()
    expect(screen.getByLabelText(/^UPCAT\. .+ days to go\.$/)).toBeTruthy()
    // The second half of a double tap on Continue lands here: it chooses nothing.
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Go to Today' })) })
    expect(screen.getByTestId('exam-ticket')).toBeTruthy()
    expect(router.replace).not.toHaveBeenCalled()
    await pressOnTicket('Go to Today')
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/(tabs)'))
  })
})

describe('Onboarding: goals and the readiness gate', () => {
  const { router } = require('expo-router')

  it('Continue on the goal stays disabled until an exam or scholarship is picked', async () => {
    mockSavedSettings = [{ id: 1, fullName: 'Juan', gradeLevel: 11 }]
    await renderFresh()
    await waitFor(() => screen.getByRole('header', { name: GOAL }))
    expect(aria(screen.getByRole('button', { name: /^Continue/ }), 'aria-disabled')).toBe(true)
  })

  it('finishing while sync runs shows the gate (no emoji) and does not navigate', async () => {
    let resolveSync!: () => void
    const pending = new Promise<void>(res => { resolveSync = res })
    await advanceToCheck({ syncImpl: () => pending })
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Skip the check' })) })
    expect(screen.getByText('Hang tight, almost there')).toBeTruthy()
    expect(screen.getByText(/We're preparing your reviewers/)).toBeTruthy()
    expect(router.replace).not.toHaveBeenCalled()
    await act(async () => { resolveSync() })
  })

  it('sync resolving while the gate is visible continues to Today', async () => {
    let resolveSync!: () => void
    const pending = new Promise<void>(res => { resolveSync = res })
    await advanceToCheck({ syncImpl: () => pending })
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Skip the check' })) })
    await act(async () => { resolveSync(); await Promise.resolve() })
    expect(router.replace).toHaveBeenCalledWith('/(tabs)')
  })

  it('sync error explains itself, and Try again / Continue anyway both work', async () => {
    let rejectSync!: (e: Error) => void
    const failing = new Promise<void>((_, rej) => { rejectSync = rej })
    await advanceToCheck({ syncImpl: () => failing })
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Skip the check' })) })
    await act(async () => { rejectSync(new Error('network')); await Promise.resolve() })
    expect(screen.getByText("That didn't load")).toBeTruthy()
    expect(screen.getByText(/check your internet connection/i)).toBeTruthy()

    const { syncOnLaunch } = require('../../services/sync')
    const before = syncOnLaunch.mock.calls.length
    mockSyncImpl = () => new Promise<void>(() => {})
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Try again' })) })
    expect(syncOnLaunch.mock.calls.length).toBeGreaterThan(before)
  })

  it('Continue anyway from the error state goes to Today', async () => {
    let rejectSync!: (e: Error) => void
    const failing = new Promise<void>((_, rej) => { rejectSync = rej })
    await advanceToCheck({ syncImpl: () => failing })
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Skip the check' })) })
    await act(async () => { rejectSync(new Error('network')); await Promise.resolve() })
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: /Continue anyway/ })) })
    expect(router.replace).toHaveBeenCalledWith('/(tabs)')
  })

  it('a new account that came from a shared link opens that page when it finishes', async () => {
    const real = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true, value: { getItem: (k: string) => (k === 'iskotify:after-sign-in' ? '/listings/upcat' : null), setItem: jest.fn(), removeItem: jest.fn() },
    })
    try {
      await advanceToCheck({ syncImpl: () => Promise.resolve() })
      await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Skip the check' })) })
      await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/listings/upcat'))
    } finally {
      if (real) Object.defineProperty(globalThis, 'sessionStorage', real)
      else delete (globalThis as { sessionStorage?: unknown }).sessionStorage
    }
  })

  it('a slow download offers a way in after a few seconds', async () => {
    await advanceToCheck({ syncImpl: () => new Promise<void>(() => {}) })
    jest.useFakeTimers()
    try {
      act(() => { fireEvent.press(screen.getByRole('button', { name: 'Skip the check' })) })
      expect(screen.queryByRole('button', { name: 'Continue while it loads' })).toBeNull()
      act(() => { jest.advanceTimersByTime(5000) })
      fireEvent.press(screen.getByRole('button', { name: 'Continue while it loads' }))
      expect(router.replace).toHaveBeenCalledWith('/(tabs)')
    } finally {
      jest.useRealTimers()
    }
  })

  it('finishing after sync already resolved goes straight to Today', async () => {
    await advanceToCheck({ syncImpl: () => Promise.resolve() })
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Skip the check' })) })
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/(tabs)'))
    expect(screen.queryByText('Hang tight, almost there')).toBeNull()
    // Marked finished, so a relaunch never re-enters the flow.
    const steps = mockInserts.filter(i => i.table === userSettings).map(i => i.values.onboardingStep)
    expect(steps.at(-1)).toBe('done')
  })

  it('the whole flow never asks for or writes sensitive or scholarship details', async () => {
    await advanceToCheck({ syncImpl: () => Promise.resolve() })
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Skip the check' })) })
    const writes = mockInserts.filter(i => i.table === userSettings).map(i => i.values)
    for (const key of ['sensitiveConsentAt', 'sensitiveWithdrawnAt', 'incomeBracket', 'gwa', 'province', 'school', 'targetCourses']) {
      for (const w of writes) expect(w).not.toHaveProperty(key)
    }
  })
})

/** Picks the first option of every question and confirms it; returns how many there were. */
async function answerAll() {
  for (let n = 0; n < 10; n++) {
    const option = screen.queryByRole('radio', { name: /^Option A/ })
    if (!option) return n
    fireEvent.press(option)
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: /^(Next|See my starting point)$/ })) })
  }
  return 10
}

describe('Onboarding: the quick check', () => {
  it('is never longer than five questions', async () => {
    await advanceToCheck({ syncImpl: () => Promise.resolve() })
    expect(await answerAll()).toBe(5)
  })

  it('a pick waits for Next, can be changed, and Back shows it again', async () => {
    await advanceToCheck({ syncImpl: () => Promise.resolve() })
    const next = () => screen.getByRole('button', { name: 'Next' })
    expect(aria(next(), 'aria-disabled')).toBe(true)
    fireEvent.press(screen.getByRole('radio', { name: /^Option A/ }))
    fireEvent.press(screen.getByRole('radio', { name: /^Option B/ }))
    expect(screen.getByText(/Question 1 of 5/)).toBeTruthy()
    expect(aria(screen.getByRole('radio', { name: /^Option A/ }), 'aria-checked')).toBe(false)
    await act(async () => { fireEvent.press(next()) })
    expect(screen.getByText(/Question 2 of 5/)).toBeTruthy()
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByText(/Question 1 of 5/)).toBeTruthy()
    expect(aria(screen.getByRole('radio', { name: /^Option B/ }), 'aria-checked')).toBe(true)
  })
})

describe('Onboarding: quick check results', () => {
  it('shows a neutral starting point, never a pass/fail verdict', async () => {
    await advanceToCheck({ syncImpl: () => Promise.resolve() })
    await answerAll()
    expect(screen.getByRole('header', { name: 'Your starting point' })).toBeTruthy()
    expect(screen.queryByText(/fail|pass|Assessment Complete/i)).toBeNull()
    expect(screen.getByRole('button', { name: /Start studying/ })).toBeTruthy()
  })
})

// ─── P1b: consent first, then the sensitive-data opt-in ────────────────────────

const READ_BOX = "I've read the Terms and the Privacy Policy"
const GUARDIAN_BOX = 'My parent or guardian has read the Privacy Policy and agrees to me using Iskotify'

function savedConsentWrites() {
  return mockInserts.filter(i => i.table === userSettings).map(i => i.values).filter(v => 'consentVersion' in v)
}

describe('Onboarding: "Before we start" consent step', () => {
  beforeEach(() => { mockConsented = false })

  it('a brand-new student meets the story first; anyone resuming does not', async () => {
    const view = render(<OnboardingScreen />)
    await flush()
    expect(screen.getByTestId('story-intro')).toBeTruthy()
    // One screen at a time: the form is not behind it for a screen reader to find.
    expect(screen.queryByText('Before we start')).toBeNull()
    await skipStory()
    expect(screen.queryByTestId('story-intro')).toBeNull()
    expect(screen.getByRole('header', { name: 'Before we start' })).toBeTruthy()
    view.unmount()

    mockSavedSettings = [{ id: 1, fullName: 'Juan', gradeLevel: 11, onboardingStep: 'grade' }]
    render(<OnboardingScreen />)
    await flush()
    expect(screen.queryByTestId('story-intro')).toBeNull()
  })

  it('is the first step for a new student, with the three controls unticked', async () => {
    await renderFresh()
    expect(screen.getByRole('header', { name: 'Before we start' })).toBeTruthy()
    expect(screen.getByText('Step 1 of 4')).toBeTruthy()
    expect(aria(screen.getByRole('radio', { name: "I'm 18 or older" }), 'aria-checked')).toBe(false)
    expect(aria(screen.getByRole('radio', { name: "I'm under 18" }), 'aria-checked')).toBe(false)
    expect(aria(screen.getByRole('checkbox', { name: READ_BOX }), 'aria-checked')).toBe(false)
    expect(screen.queryByRole('checkbox', { name: GUARDIAN_BOX })).toBeNull()
    expect(screen.queryByLabelText('Full name')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
  })

  it('keeps Continue disabled and says why, until the age and the Terms box are done', async () => {
    await renderFresh()
    expect(aria(screen.getByRole('button', { name: 'Continue' }), 'aria-disabled')).toBe(true)
    expect(screen.getByText('Choose your age to continue.')).toBeTruthy()
    fireEvent.press(screen.getByRole('radio', { name: "I'm 18 or older" }))
    expect(screen.getByText('Tick that you have read the Terms and the Privacy Policy.')).toBeTruthy()
    expect(aria(screen.getByRole('button', { name: 'Continue' }), 'aria-disabled')).toBe(true)
    fireEvent.press(screen.getByRole('checkbox', { name: READ_BOX }))
    expect(aria(screen.getByRole('button', { name: 'Continue' }), 'aria-disabled')).toBe(false)
    expect(screen.queryByText(/Tick that you have read/)).toBeNull()
  })

  it('an under-18 also needs the parent or guardian box', async () => {
    await renderFresh()
    fireEvent.press(screen.getByRole('radio', { name: "I'm under 18" }))
    fireEvent.press(screen.getByRole('checkbox', { name: READ_BOX }))
    expect(aria(screen.getByRole('button', { name: 'Continue' }), 'aria-disabled')).toBe(true)
    expect(screen.getByText(/parent or guardian needs to agree/i)).toBeTruthy()
    fireEvent.press(screen.getByRole('checkbox', { name: GUARDIAN_BOX }))
    expect(aria(screen.getByRole('button', { name: 'Continue' }), 'aria-disabled')).toBe(false)
  })

  it('opens the in-app Terms and Privacy Policy from links', async () => {
    const { router } = require('expo-router')
    await renderFresh()
    fireEvent.press(screen.getByRole('button', { name: 'Read the Privacy Policy' }))
    expect(router.push).toHaveBeenCalledWith('/privacy')
    fireEvent.press(screen.getByRole('button', { name: 'Read the Terms' }))
    expect(router.push).toHaveBeenCalledWith('/terms')
  })

  it('an adult who agrees is saved with the version and time, no guardian, then asked about themselves', async () => {
    await renderFresh()
    fireEvent.press(screen.getByRole('radio', { name: "I'm 18 or older" }))
    fireEvent.press(screen.getByRole('checkbox', { name: READ_BOX }))
    pressContinue()
    await flush()
    expect(savedConsentWrites()).toEqual([expect.objectContaining({
      ageBand: 'adult', consentVersion: '2026-10-01', guardianConsentAt: 0, onboardingStep: 'consent',
      consentedAt: expect.any(Number),
    })])
    expect(savedConsentWrites()[0]!.consentedAt as number).toBeGreaterThan(0)
    expect(screen.getByRole('header', { name: ABOUT })).toBeTruthy()
    expect(screen.getByText('Step 2 of 4')).toBeTruthy()
  })

  it('a minor is saved with a guardian attestation time', async () => {
    await renderFresh()
    fireEvent.press(screen.getByRole('radio', { name: "I'm under 18" }))
    fireEvent.press(screen.getByRole('checkbox', { name: READ_BOX }))
    fireEvent.press(screen.getByRole('checkbox', { name: GUARDIAN_BOX }))
    pressContinue()
    await flush()
    const w = savedConsentWrites()[0]!
    expect(w.ageBand).toBe('minor')
    expect(w.guardianConsentAt as number).toBeGreaterThan(0)
  })

  it('applies the analytics rule once consent is saved (never before)', async () => {
    await renderFresh()
    expect(mockApplyAnalytics).not.toHaveBeenCalled()
    fireEvent.press(screen.getByRole('radio', { name: "I'm 18 or older" }))
    fireEvent.press(screen.getByRole('checkbox', { name: READ_BOX }))
    expect(mockApplyAnalytics).not.toHaveBeenCalled()
    pressContinue()
    await flush()
    expect(mockApplyAnalytics).toHaveBeenCalledTimes(1)
  })

  it('Back from about-you returns to consent, with what was agreed still ticked', async () => {
    await renderFresh()
    fireEvent.press(screen.getByRole('radio', { name: "I'm 18 or older" }))
    fireEvent.press(screen.getByRole('checkbox', { name: READ_BOX }))
    pressContinue()
    await flush()
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('header', { name: 'Before we start' })).toBeTruthy()
    expect(aria(screen.getByRole('checkbox', { name: READ_BOX }), 'aria-checked')).toBe(true)
  })

  it('a student mid-way through an older onboarding is asked for consent first, then resumes where they were', async () => {
    mockSavedSettings = [{ id: 1, fullName: 'Juan', gradeLevel: 11, onboardingStep: 'grade' }]
    await renderFresh()
    expect(screen.getByRole('header', { name: 'Before we start' })).toBeTruthy()
    fireEvent.press(screen.getByRole('radio', { name: "I'm 18 or older" }))
    fireEvent.press(screen.getByRole('checkbox', { name: READ_BOX }))
    pressContinue()
    await flush()
    expect(screen.getByRole('header', { name: GOAL })).toBeTruthy()
    // The progress marker never moves backwards: the old 'grade' marker is now 'about'.
    expect(savedConsentWrites()[0]!.onboardingStep).toBe('about')
  })

  it('an outdated consent version is asked again', async () => {
    mockSavedSettings = [{ id: 1, fullName: 'Juan', gradeLevel: 11, ageBand: 'adult', consentVersion: '2025-01-01', consentedAt: 5, onboardingStep: 'grade' }]
    await renderFresh()
    expect(screen.getByRole('header', { name: 'Before we start' })).toBeTruthy()
  })
})

// ─── iOS redesign P4: one primary per step, every field still saved ─────────

describe('Onboarding: iOS language (P4)', () => {
  const { countPrimaryActions } = require('../../test-utils/primaryActions')
  beforeEach(() => { mockConsented = false })

  it('every step has exactly one primary action, and the whole flow still saves every field', async () => {
    mockUpCatalog()
    const { UNSAFE_root } = await renderFresh()

    // 1. Consent
    expect(screen.getByRole('header', { name: 'Before we start' })).toBeTruthy()
    expect(countPrimaryActions(UNSAFE_root)).toBe(1)
    fireEvent.press(screen.getByRole('radio', { name: "I'm under 18" }))
    fireEvent.press(screen.getByRole('checkbox', { name: READ_BOX }))
    fireEvent.press(screen.getByRole('checkbox', { name: GUARDIAN_BOX }))
    pressContinue()
    await flush()

    // 2. About you
    expect(screen.getByRole('header', { name: ABOUT })).toBeTruthy()
    expect(countPrimaryActions(UNSAFE_root)).toBe(1)
    await answerAboutYou('Maria Santos', 'Grade 12')

    // 3. Your exam
    expect(screen.getByRole('header', { name: GOAL })).toBeTruthy()
    expect(countPrimaryActions(UNSAFE_root)).toBe(1)
    fireEvent.press(await screen.findByRole('checkbox', { name: /University of the Philippines Diliman/ }))
    await act(async () => { pressContinue(); await Promise.resolve() })
    await flush()

    // The ticket, then 4. Quick check: optional, Skip finishes
    await pressOnTicket('Start the warm-up')
    expect(screen.getByRole('header', { name: CHECK })).toBeTruthy()
    expect(countPrimaryActions(UNSAFE_root)).toBe(1)

    const writes = mockInserts.filter(i => i.table === userSettings).map(i => i.values)
    const merged = Object.assign({}, ...writes)
    expect(merged).toMatchObject({
      ageBand: 'minor',
      consentVersion: expect.any(String),
      consentedAt: expect.any(Number),
      guardianConsentAt: expect.any(Number),
      fullName: 'Maria Santos',
      gradeLevel: 12,
      targetExams: expect.stringContaining('UPCAT'),
    })
    expect(writes.map(w => w.onboardingStep)).toEqual(expect.arrayContaining(['consent', 'about', 'goals']))
  })

  it('answers sit on one inset-group panel, with hairline separators between rows', async () => {
    await renderFresh()
    fireEvent.press(screen.getByRole('radio', { name: "I'm 18 or older" }))
    expect(screen.getAllByTestId('choice-separator', { includeHiddenElements: true }).length).toBeGreaterThan(0)
  })

  it('titles each step with a large title (the iOS largeTitle role)', async () => {
    mockConsented = true
    await renderFresh()
    const { iosTextStyles } = require('../../theme/tokens')
    const h = screen.getByRole('header', { name: ABOUT })
    const flat = Object.assign({}, ...[h.props.style].flat(Infinity).filter(Boolean))
    expect(flat.fontSize).toBe(iosTextStyles.largeTitle.fontSize)
  })
})
