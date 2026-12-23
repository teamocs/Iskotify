/**
 * Render + interaction tests for app/auth/sign-in.tsx
 * Runs under the 'mobile' jest project (jest-expo preset).
 */
import React from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native'

// ── Mocks ────────────────────────────────────────────────────────────────────

let mockParams: Record<string, string> = {}
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn() },
  useLocalSearchParams: () => mockParams,
}))

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}))

const mockSignInWithEmail = jest.fn()
const mockSignUpWithEmail = jest.fn()
const mockSendPasswordReset = jest.fn()
const mockSignInWithGoogleWeb = jest.fn()

jest.mock('../../../services/webAuth', () => ({
  signInWithEmail: (...args: any[]) => mockSignInWithEmail(...args),
  signUpWithEmail: (...args: any[]) => mockSignUpWithEmail(...args),
  sendPasswordReset: (...args: any[]) => mockSendPasswordReset(...args),
  signInWithGoogleWeb: (...args: any[]) => mockSignInWithGoogleWeb(...args),
  isValidEmail: (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  isValidPassword: (v: string) => v.length >= 8,
}))

const mockCheckPwnedPassword = jest.fn()
jest.mock('../../../services/pwnedPasswords', () => ({
  ...jest.requireActual('../../../services/pwnedPasswords'),
  checkPwnedPassword: (...args: any[]) => mockCheckPwnedPassword(...args),
}))

// One Tap no-op in tests
jest.mock('../../../hooks/useGoogleOneTap', () => ({
  useGoogleOneTap: () => undefined,
}))

beforeEach(() => {
  jest.clearAllMocks()
  mockCheckPwnedPassword.mockResolvedValue({ checked: true, breached: false, count: 0 })
})

import SignInScreen from '../sign-in'

/** Google sign-in is offered on the web only; the default jest platform is iOS. */
function onWeb(): { restore(): void } {
  return jest.replaceProperty(require('react-native').Platform, 'OS', 'web')
}
import { setAccountNotice, takeAccountNotice, ACCOUNT_DELETED_NOTICE } from '../../../services/accountNotice'
import { aria } from '../../../test-utils/aria'

// ── Render ────────────────────────────────────────────────────────────────────

describe('SignInScreen — initial render (sign-in mode)', () => {
  it('renders the app name', () => {
    render(<SignInScreen />)
    expect(screen.getByText('Iskotify')).toBeTruthy()
  })

  it('renders the Sign in / Create account switch', () => {
    render(<SignInScreen />)
    // Both tabs exist — use getAllByText since "Sign in" also appears on submit button
    expect(screen.getAllByText('Sign in').length).toBeGreaterThan(0)
    expect(screen.getByText('Create account')).toBeTruthy()
  })

  it('renders email and password labels', () => {
    render(<SignInScreen />)
    expect(screen.getByText('Email address')).toBeTruthy()
    expect(screen.getByText('Password')).toBeTruthy()
  })

  it('renders Submit button in sign-in mode', () => {
    render(<SignInScreen />)
    // The main submit button shows "Sign in" as its last occurrence in the tree
    expect(screen.getAllByText('Sign in').length).toBeGreaterThan(0)
  })

  it('renders Continue with Google button (web)', () => {
    const os = onWeb()
    render(<SignInScreen />)
    os.restore()
    expect(screen.getByText('Continue with Google')).toBeTruthy()
  })

  it('renders Forgot password link', () => {
    render(<SignInScreen />)
    expect(screen.getByRole('button', { name: 'Forgot password' })).toBeTruthy()
  })
})

// ── Mode toggle ───────────────────────────────────────────────────────────────

describe('SignInScreen — mode toggle', () => {
  it('switching to Create account shows create account submit button text', () => {
    render(<SignInScreen />)
    fireEvent.press(screen.getByRole('radio', { name: 'Create account' }))
    // "Create account" now appears both in the tab and the submit button
    expect(screen.getAllByText('Create account').length).toBeGreaterThan(0)
  })

  it('Create account mode hides Forgot password', () => {
    render(<SignInScreen />)
    fireEvent.press(screen.getByRole('radio', { name: 'Create account' }))
    expect(screen.queryByRole('button', { name: 'Forgot password' })).toBeNull()
  })
})

// ── Validation errors ─────────────────────────────────────────────────────────

describe('SignInScreen — validation errors', () => {
  it('shows email error when email is empty and submit pressed', async () => {
    render(<SignInScreen />)
    // Press the sign-in submit button (last "Sign in" text in the tree)
    const signInButtons = screen.getAllByText('Sign in')
    fireEvent.press(signInButtons[signInButtons.length - 1])
    await waitFor(() => {
      expect(screen.getByText('Please enter a valid email address.')).toBeTruthy()
    })
  })

  it('shows password error when password is too short', async () => {
    render(<SignInScreen />)
    const emailInput = screen.getByPlaceholderText('you@example.com')
    const passwordInput = screen.getByPlaceholderText('Your password')
    fireEvent.changeText(emailInput, 'user@example.com')
    fireEvent.changeText(passwordInput, 'short')
    const signInButtons = screen.getAllByText('Sign in')
    fireEvent.press(signInButtons[signInButtons.length - 1])
    await waitFor(() => {
      expect(screen.getByText('Password must be at least 8 characters.')).toBeTruthy()
    })
  })

  it('does not call signInWithEmail when validation fails', async () => {
    render(<SignInScreen />)
    const signInButtons = screen.getAllByText('Sign in')
    fireEvent.press(signInButtons[signInButtons.length - 1])
    await waitFor(() => {
      expect(mockSignInWithEmail).not.toHaveBeenCalled()
    })
  })
})

// ── Sign-in success ───────────────────────────────────────────────────────────

describe('SignInScreen — sign-in success', () => {
  it('calls signInWithEmail with trimmed email and password', async () => {
    mockSignInWithEmail.mockResolvedValue({ ok: true, data: undefined })
    render(<SignInScreen />)
    const emailInput = screen.getByPlaceholderText('you@example.com')
    const passwordInput = screen.getByPlaceholderText('Your password')
    fireEvent.changeText(emailInput, '  user@example.com  ')
    fireEvent.changeText(passwordInput, 'password123')
    const signInButtons = screen.getAllByText('Sign in')
    fireEvent.press(signInButtons[signInButtons.length - 1])
    await waitFor(() => {
      expect(mockSignInWithEmail).toHaveBeenCalledWith('user@example.com', 'password123')
    })
  })
})

// ── Sign-in succeeds but routing never happens ───────────────────────────────

/**
 * Review finding (HIGH): after a successful sign-in the button stays busy
 * until the web entry gate routes on the auth event. If that routing failed
 * or hung, the student sat on a busy button forever. The screen now gives it
 * a bounded wait, then re-enables the button with a clear retry message.
 */
describe('SignInScreen — sign-in succeeds but the app never opens', () => {
  // Only the clock is faked (the 8s routing wait). Microtasks, nextTick and
  // setImmediate stay real, so promise resolution and React's act() flushing
  // never wait on a faked queue.
  beforeEach(() => { jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] }) })
  afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers() })

  /** Advance the fake clock and let every resulting state update settle. */
  async function advance(ms: number) {
    await act(async () => { await jest.advanceTimersByTimeAsync(ms) })
  }

  async function signIn() {
    mockSignInWithEmail.mockResolvedValue({ ok: true, data: undefined })
    render(<SignInScreen />)
    fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'user@example.com')
    fireEvent.changeText(screen.getByPlaceholderText('Your password'), 'password123')
    fireEvent.press(screen.getByRole('button', { name: 'Sign in' }))
    // Signed in and now waiting for the gate: the button is busy.
    await waitFor(() => expect(mockSignInWithEmail).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByText('Signing in…')).toBeTruthy())
  }

  it('stays busy while routing is in flight', async () => {
    await signIn()
    expect(screen.getByText('Signing in…')).toBeTruthy()
    await advance(3000)
    expect(screen.getByText('Signing in…')).toBeTruthy()
  })

  it('after the wait, re-enables the button and says what to do', async () => {
    await signIn()
    await advance(8000)
    expect(screen.queryByText('Signing in…')).toBeNull()
    const btn = screen.getByRole('button', { name: 'Sign in' })
    expect(aria(btn, 'aria-busy')).not.toBe(true)
    expect(aria(btn, 'aria-disabled')).not.toBe(true)
    expect(screen.getByText("Couldn't open the app")).toBeTruthy()
    expect(screen.getByRole('alert')).toHaveTextContent(/signed in, but we couldn't open the app.*try again/i)
  })

  it('the student can retry: pressing Sign in again signs in again', async () => {
    await signIn()
    await advance(8000)
    // The wait is over: the button is idle again before the second press.
    const btn = screen.getByRole('button', { name: 'Sign in' })
    expect(aria(btn, 'aria-busy')).not.toBe(true)
    expect(aria(btn, 'aria-disabled')).not.toBe(true)
    fireEvent.press(btn)
    await waitFor(() => expect(mockSignInWithEmail).toHaveBeenCalledTimes(2))
    // And it is busy again, waiting for the gate a second time.
    await waitFor(() => expect(screen.getByText('Signing in…')).toBeTruthy())
  })

  it('leaving the screen (the gate routed) cancels the timer', async () => {
    const set = jest.spyOn(global, 'setTimeout')
    const clear = jest.spyOn(global, 'clearTimeout')
    await signIn()
    const armed = set.mock.calls.findIndex(c => c[1] === 8000)
    expect(armed).toBeGreaterThanOrEqual(0)
    const id = set.mock.results[armed]!.value
    screen.unmount()
    expect(clear).toHaveBeenCalledWith(id)
  })
})

// ── Sign-in error ─────────────────────────────────────────────────────────────

describe('SignInScreen — sign-in error', () => {
  it('shows form error from signInWithEmail', async () => {
    mockSignInWithEmail.mockResolvedValue({ ok: false, error: "Email or password doesn't match." })
    render(<SignInScreen />)
    const emailInput = screen.getByPlaceholderText('you@example.com')
    const passwordInput = screen.getByPlaceholderText('Your password')
    fireEvent.changeText(emailInput, 'user@example.com')
    fireEvent.changeText(passwordInput, 'password123')
    const signInButtons = screen.getAllByText('Sign in')
    fireEvent.press(signInButtons[signInButtons.length - 1])
    await waitFor(() => {
      expect(screen.getByText("Email or password doesn't match.")).toBeTruthy()
    })
  })
})

// ── Sign-up success (email confirm) ──────────────────────────────────────────

describe('SignInScreen — sign-up success with email confirmation', () => {
  it('shows the check-your-email panel when needsEmailConfirm is true', async () => {
    mockSignUpWithEmail.mockResolvedValue({ ok: true, data: { needsEmailConfirm: true } })
    render(<SignInScreen />)
    // Switch to create account mode
    fireEvent.press(screen.getByRole('radio', { name: 'Create account' }))
    const emailInput = screen.getByPlaceholderText('you@example.com')
    const passwordInput = screen.getByPlaceholderText('At least 8 characters')
    fireEvent.changeText(emailInput, 'user@example.com')
    fireEvent.changeText(passwordInput, 'password123')
    // Press "Create account" submit button — it appears in both tab + button now
    const createBtns = screen.getAllByText('Create account')
    fireEvent.press(createBtns[createBtns.length - 1])
    await waitFor(() => {
      expect(screen.getByText('Check your email')).toBeTruthy()
    })
  })

  it('shows the confirmed sign-in button in the success panel', async () => {
    mockSignUpWithEmail.mockResolvedValue({ ok: true, data: { needsEmailConfirm: true } })
    render(<SignInScreen />)
    fireEvent.press(screen.getByRole('radio', { name: 'Create account' }))
    const emailInput = screen.getByPlaceholderText('you@example.com')
    const passwordInput = screen.getByPlaceholderText('At least 8 characters')
    fireEvent.changeText(emailInput, 'user@example.com')
    fireEvent.changeText(passwordInput, 'password123')
    const createBtns = screen.getAllByText('Create account')
    fireEvent.press(createBtns[createBtns.length - 1])
    await waitFor(() => {
      expect(screen.getByText("I've confirmed — sign in")).toBeTruthy()
    })
  })
})

// ── Sign-up error ─────────────────────────────────────────────────────────────

describe('SignInScreen — sign-up error', () => {
  it('shows error from signUpWithEmail', async () => {
    mockSignUpWithEmail.mockResolvedValue({ ok: false, error: 'That email already has an account — try signing in.' })
    render(<SignInScreen />)
    fireEvent.press(screen.getByRole('radio', { name: 'Create account' }))
    const emailInput = screen.getByPlaceholderText('you@example.com')
    const passwordInput = screen.getByPlaceholderText('At least 8 characters')
    fireEvent.changeText(emailInput, 'user@example.com')
    fireEvent.changeText(passwordInput, 'password123')
    const createBtns = screen.getAllByText('Create account')
    fireEvent.press(createBtns[createBtns.length - 1])
    await waitFor(() => {
      expect(screen.getByText('That email already has an account — try signing in.')).toBeTruthy()
    })
  })
})

// ── Google button ─────────────────────────────────────────────────────────────

describe('SignInScreen — Google sign-in', () => {
  it('calls signInWithGoogleWeb when Continue with Google is pressed (web)', async () => {
    mockSignInWithGoogleWeb.mockResolvedValue({ ok: true, data: undefined })
    const os = onWeb()
    render(<SignInScreen />)
    os.restore()
    fireEvent.press(screen.getByText('Continue with Google'))
    await waitFor(() => {
      expect(mockSignInWithGoogleWeb).toHaveBeenCalled()
    })
  })
})

// ── Password show/hide ────────────────────────────────────────────────────────

describe('SignInScreen — password visibility toggle', () => {
  it('Show password button is present', () => {
    render(<SignInScreen />)
    expect(screen.getByText('Show')).toBeTruthy()
  })

  it('pressing Show toggles to Hide', () => {
    render(<SignInScreen />)
    fireEvent.press(screen.getByText('Show'))
    expect(screen.getByText('Hide')).toBeTruthy()
  })
})

// ── Redesign M2 ───────────────────────────────────────────────────────────────

describe('SignInScreen — redesign M2', () => {
  it('carries the approved tagline and no retired AI claim', () => {
    render(<SignInScreen />)
    expect(screen.getByText('Para sa mga Iskolar ng Bayan')).toBeTruthy()
    expect(screen.queryByText(/AI-powered/i)).toBeNull()
  })

  it('the mode switch is a segmented control whose segments expose aria-checked', () => {
    render(<SignInScreen />)
    expect(aria(screen.getByRole('radio', { name: 'Sign in' }), 'aria-checked')).toBe(true)
    expect(aria(screen.getByRole('radio', { name: 'Create account' }), 'aria-checked')).toBe(false)
    fireEvent.press(screen.getByRole('radio', { name: 'Create account' }))
    expect(aria(screen.getByRole('radio', { name: 'Create account' }), 'aria-checked')).toBe(true)
  })

  it('labels fields visibly and sets the right autocomplete for password managers', () => {
    render(<SignInScreen />)
    const email = screen.getByLabelText('Email address')
    expect(email.props.autoComplete).toBe('email')
    expect(email.props.textContentType).toBe('emailAddress')
    expect(email.props.inputMode).toBe('email')
    const pw = screen.getByLabelText('Password')
    expect(pw.props.autoComplete).toBe('current-password')
    expect(pw.props.textContentType).toBe('password')
    fireEvent.press(screen.getByRole('radio', { name: 'Create account' }))
    const newPw = screen.getByLabelText('Password')
    expect(newPw.props.autoComplete).toBe('new-password')
    expect(newPw.props.textContentType).toBe('newPassword')
  })

  it('marks an invalid field and says how to fix it', async () => {
    render(<SignInScreen />)
    const signInButtons = screen.getAllByText('Sign in')
    fireEvent.press(signInButtons[signInButtons.length - 1])
    await waitFor(() => {
      expect(aria(screen.getByLabelText('Email address'), 'aria-invalid')).toBe(true)
    })
  })

  it('the password toggle is a named 44pt button', () => {
    render(<SignInScreen />)
    expect(screen.getByRole('button', { name: 'Show password' })).toBeTruthy()
  })

  it('shows why the student is back here after a failed sign-in link', () => {
    const router = require('expo-router')
    router.useLocalSearchParams = () => ({ error: 'link' })
    render(<SignInScreen />)
    expect(screen.getByText(/That sign-in link didn't work/)).toBeTruthy()
    router.useLocalSearchParams = () => ({})
  })

  it('the submit button reports busy through aria-busy while signing in', async () => {
    let resolve!: (v: unknown) => void
    mockSignInWithEmail.mockReturnValue(new Promise(r => { resolve = r }))
    render(<SignInScreen />)
    fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'user@example.com')
    fireEvent.changeText(screen.getByPlaceholderText('Your password'), 'password123')
    const signInButtons = screen.getAllByText('Sign in')
    fireEvent.press(signInButtons[signInButtons.length - 1])
    await waitFor(() => expect(aria(screen.getByRole('button', { name: 'Sign in' }), 'aria-busy')).toBe(true))
    resolve({ ok: true, data: undefined })
  })
})

describe('SignInScreen — no idle flash after success', () => {
  // The gate in _layout routes on the auth event after pulling the student's
  // data. Until then the form must stay busy, not snap back to an idle "Sign in"
  // button the student can press again.
  it('keeps the submit button busy after a successful sign-in', async () => {
    mockSignInWithEmail.mockResolvedValue({ ok: true, data: undefined })
    render(<SignInScreen />)
    fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'user@example.com')
    fireEvent.changeText(screen.getByPlaceholderText('Your password'), 'password123')
    const signInButtons = screen.getAllByText('Sign in')
    fireEvent.press(signInButtons[signInButtons.length - 1])
    await waitFor(() => expect(mockSignInWithEmail).toHaveBeenCalled())
    await new Promise(r => setTimeout(r, 0))
    expect(aria(screen.getByRole('button', { name: 'Sign in' }), 'aria-busy')).toBe(true)
  })

  it('still returns to idle when sign-in fails', async () => {
    mockSignInWithEmail.mockResolvedValue({ ok: false, error: 'Nope.' })
    render(<SignInScreen />)
    fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'user@example.com')
    fireEvent.changeText(screen.getByPlaceholderText('Your password'), 'password123')
    const signInButtons = screen.getAllByText('Sign in')
    fireEvent.press(signInButtons[signInButtons.length - 1])
    await waitFor(() => expect(screen.getByText('Nope.')).toBeTruthy())
    expect(aria(screen.getByRole('button', { name: 'Sign in' }), 'aria-busy')).toBe(false)
  })
})

// ── Leaked-password check (HIBP) on sign-up ──────────────────────────────────

const BREACHED = 'This password has appeared in a known data breach. Please choose a different one.'

function fillSignUp(password = 'password123') {
  fireEvent.press(screen.getByRole('radio', { name: 'Create account' }))
  fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'user@example.com')
  fireEvent.changeText(screen.getByPlaceholderText('At least 8 characters'), password)
}
function pressCreate() {
  fireEvent.press(screen.getByRole('button', { name: 'Create account' }))
}

describe('SignInScreen — leaked-password check on sign-up', () => {
  it('a breached password blocks sign-up with an inline error on the password field', async () => {
    mockCheckPwnedPassword.mockResolvedValue({ checked: true, breached: true, count: 9659365 })
    render(<SignInScreen />)
    fillSignUp()
    pressCreate()
    expect(await screen.findByText(BREACHED)).toBeTruthy()
    expect(mockCheckPwnedPassword).toHaveBeenCalledWith('password123')
    expect(mockSignUpWithEmail).not.toHaveBeenCalled()
    expect(aria(screen.getByLabelText('Password'), 'aria-invalid')).toBe(true)
    // The form stays usable: the button is idle again.
    expect(aria(screen.getByRole('button', { name: 'Create account' }), 'aria-busy')).toBe(false)
  })

  it('choosing a different password clears the error and lets sign-up proceed', async () => {
    mockCheckPwnedPassword.mockResolvedValueOnce({ checked: true, breached: true, count: 3 })
    mockSignUpWithEmail.mockResolvedValue({ ok: true, data: { needsEmailConfirm: true } })
    render(<SignInScreen />)
    fillSignUp()
    pressCreate()
    expect(await screen.findByText(BREACHED)).toBeTruthy()
    fireEvent.changeText(screen.getByLabelText('Password'), 'a-much-better-passphrase')
    expect(screen.queryByText(BREACHED)).toBeNull()
    pressCreate()
    await waitFor(() =>
      expect(mockSignUpWithEmail).toHaveBeenCalledWith('user@example.com', 'a-much-better-passphrase'),
    )
  })

  it('an HIBP outage (unchecked) still lets sign-up proceed', async () => {
    mockCheckPwnedPassword.mockResolvedValue({ checked: false, breached: false, count: 0 })
    mockSignUpWithEmail.mockResolvedValue({ ok: true, data: { needsEmailConfirm: true } })
    render(<SignInScreen />)
    fillSignUp()
    pressCreate()
    await waitFor(() => expect(mockSignUpWithEmail).toHaveBeenCalledWith('user@example.com', 'password123'))
    expect(screen.queryByText(BREACHED)).toBeNull()
  })

  it('an unexpected rejection from the check still lets sign-up proceed', async () => {
    mockCheckPwnedPassword.mockRejectedValue(new Error('boom'))
    mockSignUpWithEmail.mockResolvedValue({ ok: true, data: { needsEmailConfirm: true } })
    render(<SignInScreen />)
    fillSignUp()
    pressCreate()
    await waitFor(() => expect(mockSignUpWithEmail).toHaveBeenCalled())
  })

  it('does not check on sign-in (existing passwords are not re-screened)', async () => {
    mockSignInWithEmail.mockResolvedValue({ ok: false, error: 'Nope.' })
    render(<SignInScreen />)
    fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'user@example.com')
    fireEvent.changeText(screen.getByPlaceholderText('Your password'), 'password123')
    fireEvent.press(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(mockSignInWithEmail).toHaveBeenCalled())
    expect(mockCheckPwnedPassword).not.toHaveBeenCalled()
  })

  it('does not check a password that fails the length rule', async () => {
    render(<SignInScreen />)
    fillSignUp('short')
    pressCreate()
    expect(await screen.findByText('Password must be at least 8 characters.')).toBeTruthy()
    expect(mockCheckPwnedPassword).not.toHaveBeenCalled()
  })
})

describe('SignInScreen — after account deletion (web)', () => {
  beforeEach(() => { takeAccountNotice() })

  it('tells the student their account was deleted, once', () => {
    setAccountNotice(ACCOUNT_DELETED_NOTICE)
    const { unmount } = render(<SignInScreen />)
    expect(screen.getByText('Your account was deleted.')).toBeTruthy()
    unmount()
    render(<SignInScreen />)
    expect(screen.queryByText('Your account was deleted.')).toBeNull()
  })
})

describe('SignInScreen — Terms and Privacy Policy', () => {
  it('says what continuing means, with both documents one tap away (not the old study-purposes line)', () => {
    const { router } = require('expo-router')
    render(<SignInScreen />)
    expect(screen.getByText(/By continuing you agree to the/)).toBeTruthy()
    expect(screen.queryByText(/personal study purposes/)).toBeNull()
    fireEvent.press(screen.getByRole('link', { name: 'Terms' }))
    expect(router.push).toHaveBeenCalledWith('/terms')
    fireEvent.press(screen.getByRole('link', { name: 'Privacy Policy' }))
    expect(router.push).toHaveBeenCalledWith('/privacy')
  })
})

describe('SignInScreen — a shared link brought them here', () => {
  const real = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  const openedFrom = (path: string | null) => Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true, value: { getItem: (key: string) => (key === 'iskotify:after-sign-in' ? path : null), setItem: jest.fn(), removeItem: jest.fn() },
  })
  beforeEach(() => {
    // An earlier test swaps the params hook on the module; read mockParams again.
    require('expo-router').useLocalSearchParams = () => mockParams
  })
  afterEach(() => {
    if (real) Object.defineProperty(globalThis, 'sessionStorage', real)
    else delete (globalThis as { sessionStorage?: unknown }).sessionStorage
  })

  it('says which page signing in will open', () => {
    openedFrom('/listings/upcat')
    render(<SignInScreen />)
    expect(screen.getByText('Sign in or create a free account to open UPCAT.')).toBeTruthy()
  })

  it('says nothing when they came straight here', () => {
    openedFrom(null)
    render(<SignInScreen />)
    expect(screen.queryByText(/to open/)).toBeNull()
  })
})

// The web glimpse (P4): iOS has no app yet, so the web sign-in offers a free
// diagnostic without an account. Native never shows it (native never routes
// here, and has its own "start without an account" path on the landing screen).
describe('SignInScreen — guest diagnostic (web only)', () => {
  const GUEST_LABEL = 'Try a free diagnostic'
  let restoreOS: { restore(): void } | null = null
  beforeEach(() => {
    // An earlier test swaps the params hook on the module; read mockParams again.
    require('expo-router').useLocalSearchParams = () => mockParams
  })
  afterEach(() => {
    restoreOS?.restore()
    restoreOS = null
    mockParams = {}
  })

  it('on web, offers the free diagnostic as a secondary action that opens /try', () => {
    const RN = require('react-native')
    restoreOS = jest.replaceProperty(RN.Platform, 'OS', 'web')
    render(<SignInScreen />)
    const btn = screen.getByRole('button', { name: GUEST_LABEL })
    fireEvent.press(btn)
    const { router } = require('expo-router')
    expect(router.push).toHaveBeenCalledWith('/try')
  })

  it('is not shown on native', () => {
    render(<SignInScreen />)
    expect(screen.queryByText(GUEST_LABEL)).toBeNull()
  })

  it('opens on the create-account form when sent with ?mode=signup (from guest results)', () => {
    mockParams = { mode: 'signup' }
    render(<SignInScreen />)
    expect(screen.getByText('Create your account')).toBeTruthy()
    expect(screen.queryByText('Welcome back')).toBeNull()
  })

  it('opens on sign-in otherwise', () => {
    render(<SignInScreen />)
    expect(screen.getByText('Welcome back')).toBeTruthy()
  })
})

// ── iOS redesign P4 (canvas "Sign in") ───────────────────────────────────────

describe('SignInScreen — iOS language', () => {
  const { countPrimaryActions } = require('../../../test-utils/primaryActions')

  it('has one primary action: the maroon Sign in capsule', () => {
    const { UNSAFE_root } = render(<SignInScreen />)
    expect(countPrimaryActions(UNSAFE_root)).toBe(1)
  })

  it('in create-account mode the one primary is Create account', () => {
    const { UNSAFE_root } = render(<SignInScreen />)
    fireEvent.press(screen.getByRole('radio', { name: 'Create account' }))
    expect(countPrimaryActions(UNSAFE_root)).toBe(1)
    expect(screen.getByRole('button', { name: 'Create account' })).toBeTruthy()
  })

  it('Continue with Google is a dark capsule, not a second maroon primary', () => {
    const { lightTheme } = require('../../../theme/tokens')
    const os = onWeb()
    render(<SignInScreen />)
    os.restore()
    const g = screen.getByRole('button', { name: 'Continue with Google' })
    const flat = Object.assign({}, ...[g.props.style].flat(Infinity).filter(Boolean))
    expect(flat.backgroundColor).toBe(lightTheme.textPrimary)
    expect(flat.backgroundColor).not.toBe(lightTheme.accent)
  })

  it('orders the sheet as the canvas does: Google, "or with email", fields, Sign in, legal', () => {
    const os = onWeb()
    render(<SignInScreen />)
    os.restore()
    const json = JSON.stringify(screen.toJSON())
    const at = (s: string) => json.indexOf(s)
    expect(at('Continue with Google')).toBeLessThan(at('or with email'))
    expect(at('or with email')).toBeLessThan(at('Email address'))
    expect(at('Email address')).toBeLessThan(at('Password'))
    expect(at('Password')).toBeLessThan(at('By continuing you agree to the'))
  })

  it('keeps the current app logo and the approved tagline on the maroon hero', () => {
    const { UNSAFE_root } = render(<SignInScreen />)
    const RN = require('react-native')
    const imgs = UNSAFE_root.findAll((n: { type: unknown }) => n.type === RN.Image)
    expect(imgs.length).toBeGreaterThan(0)
    expect(imgs[0]!.props.source).toEqual(require('../../../assets/images/icon.png'))
    expect(screen.getByText('Para sa mga Iskolar ng Bayan')).toBeTruthy()
    expect(screen.getByTestId('auth-sheet')).toBeTruthy()
  })

  it('Forgot password? sends the reset link to the typed email', async () => {
    mockSendPasswordReset.mockResolvedValue({ ok: true, data: undefined })
    render(<SignInScreen />)
    fireEvent.changeText(screen.getByPlaceholderText('you@example.com'), 'user@example.com')
    expect(screen.getByText('Forgot password?')).toBeTruthy()
    fireEvent.press(screen.getByRole('button', { name: 'Forgot password' }))
    await waitFor(() => expect(mockSendPasswordReset).toHaveBeenCalledWith('user@example.com'))
    expect(await screen.findByText('Check your email for a reset link.')).toBeTruthy()
  })

  it('Forgot password? without an email says what to do first', async () => {
    render(<SignInScreen />)
    fireEvent.press(screen.getByRole('button', { name: 'Forgot password' }))
    expect(await screen.findByText(/Enter your email above first/)).toBeTruthy()
    expect(mockSendPasswordReset).not.toHaveBeenCalled()
  })

  it('a failed Google sign-in shows its error', async () => {
    mockSignInWithGoogleWeb.mockResolvedValue({ ok: false, error: 'Google sign-in was cancelled.' })
    const os = onWeb()
    render(<SignInScreen />)
    os.restore()
    fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }))
    expect(await screen.findByText('Google sign-in was cancelled.')).toBeTruthy()
  })
})

// ECC review M2 (owner decision 2026-10-13): Google sign-in here is the
// browser OAuth redirect, a silent no-op in the native app, so native shows
// the email/password form only. Auth logic is unchanged.
describe('SignInScreen — native vs web Google', () => {
  const { countPrimaryActions } = require('../../../test-utils/primaryActions')

  it('native: no Google button and no "or with email" divider; the sheet starts with the form', () => {
    const { UNSAFE_root } = render(<SignInScreen />)
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull()
    expect(screen.queryByText('or with email')).toBeNull()
    expect(screen.getByLabelText('Email address')).toBeTruthy()
    expect(countPrimaryActions(UNSAFE_root)).toBe(1)
  })

  it('web: the Google button and the divider are there, still one primary', () => {
    const os = onWeb()
    const { UNSAFE_root } = render(<SignInScreen />)
    os.restore()
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy()
    expect(screen.getByText('or with email')).toBeTruthy()
    expect(countPrimaryActions(UNSAFE_root)).toBe(1)
  })
})

// ECC review M1: every layout keeps exactly one level-1 heading (wide windows
// show the wordmark in the brand panel, so the h1 is screen-reader only there).
describe('SignInScreen — one h1 at every width', () => {
  const bp = require('../../../hooks/useBreakpoint')
  let spy: jest.SpyInstance | null = null
  afterEach(() => { spy?.mockRestore(); spy = null })
  it.each(['compact', 'medium', 'expanded'] as const)('%s: exactly one level-1 heading', (size) => {
    spy = jest.spyOn(bp, 'useBreakpoint').mockReturnValue(size)
    render(<SignInScreen />)
    const h1 = screen.getAllByRole('header').filter(h => aria(h, 'aria-level') === 1)
    expect(h1).toHaveLength(1)
    expect(h1[0]).toHaveTextContent('Iskotify')
  })
})
