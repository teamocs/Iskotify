/**
 * The web entry gate (app/_layout.tsx, web branch). Regression cover for the
 * September 2026 flow trace in the exported web build:
 *  - a visitor who opened the app signed OUT, then signed in or created an
 *    account, was never routed: the gate returned before it subscribed to
 *    auth changes, so the form just sat there until a manual reload;
 *  - a direct load of /auth/sign-in?error=link was replaced with a bare
 *    /auth/sign-in, dropping the reason the student was sent back;
 *  - a signed-in student who opened /auth/sign-in saw the sign-in form.
 */
import { runWebEntryGate, type WebGateDeps } from '../webEntryGate'

type Listener = (event: string, hasSession: boolean) => void

function makeDeps(over: Partial<WebGateDeps> & { path?: string } = {}) {
  let listener: Listener | null = null
  const replace = jest.fn()
  const deps: WebGateDeps = {
    hasSession: jest.fn().mockResolvedValue(false),
    resolveTarget: jest.fn().mockResolvedValue('/onboarding'),
    subscribe: jest.fn((l: Listener) => { listener = l; return jest.fn() }),
    currentPath: () => over.path ?? '/',
    replace,
    rememberPage: jest.fn(),
    takePage: jest.fn(() => null),
    onReady: jest.fn(),
    onSignedOut: jest.fn(),
    ...over,
  }
  return { deps, replace, fire: (e: string, s = true) => listener?.(e, s) }
}

const flush = () => new Promise(r => setTimeout(r, 0))

describe('runWebEntryGate', () => {
  it('signed out on an app route: goes to sign-in and hides the splash', async () => {
    const { deps, replace } = makeDeps({ path: '/practice' })
    await runWebEntryGate(deps)
    expect(replace).toHaveBeenCalledWith('/auth/sign-in')
    expect(deps.onReady).toHaveBeenCalled()
  })

  it('signed out on /auth/sign-in: stays, so ?error=link is kept', async () => {
    const { deps, replace } = makeDeps({ path: '/auth/sign-in' })
    await runWebEntryGate(deps)
    expect(replace).not.toHaveBeenCalled()
  })

  it('signed out: still listens, so signing in on the form routes the student', async () => {
    const { deps, replace, fire } = makeDeps({ path: '/auth/sign-in' })
    await runWebEntryGate(deps)
    expect(deps.subscribe).toHaveBeenCalledTimes(1)
    fire('SIGNED_IN')
    await flush()
    expect(deps.resolveTarget).toHaveBeenCalledWith('signed-in')
    expect(replace).toHaveBeenCalledWith('/onboarding')
  })

  it('a returning account that signs in on the form goes to Today, not the tour', async () => {
    const { deps, replace, fire } = makeDeps({
      path: '/auth/sign-in',
      resolveTarget: jest.fn().mockResolvedValue('/(tabs)'),
    })
    await runWebEntryGate(deps)
    fire('SIGNED_IN')
    await flush()
    expect(replace).toHaveBeenCalledWith('/(tabs)')
    expect(replace).not.toHaveBeenCalledWith(expect.stringMatching(/tour/))
  })

  it('signed in on /auth/sign-in at launch: leaves the form for the right screen', async () => {
    const { deps, replace } = makeDeps({
      path: '/auth/sign-in',
      hasSession: jest.fn().mockResolvedValue(true),
      resolveTarget: jest.fn().mockResolvedValue('/(tabs)'),
    })
    await runWebEntryGate(deps)
    expect(deps.resolveTarget).toHaveBeenCalledWith('launch')
    expect(replace).toHaveBeenCalledWith('/(tabs)')
  })

  it('a SIGNED_IN event never yanks a student who is already inside the app', async () => {
    const { deps, replace, fire } = makeDeps({
      path: '/practice/exam/upcat',
      hasSession: jest.fn().mockResolvedValue(true),
      resolveTarget: jest.fn().mockResolvedValue('/(tabs)'),
    })
    await runWebEntryGate(deps)
    fire('SIGNED_IN')
    await flush()
    expect(replace).not.toHaveBeenCalled()
  })

  it('SIGNED_OUT returns to sign-in', async () => {
    const { deps, replace, fire } = makeDeps({ path: '/', hasSession: jest.fn().mockResolvedValue(true), resolveTarget: jest.fn().mockResolvedValue('/(tabs)') })
    await runWebEntryGate(deps)
    fire('SIGNED_OUT', false)
    await flush()
    expect(deps.onSignedOut).toHaveBeenCalled()
    expect(replace).toHaveBeenLastCalledWith('/auth/sign-in')
  })

  it('a failed launch check falls back to sign-in (keeping an auth route) and still hides the splash', async () => {
    const { deps, replace } = makeDeps({ path: '/help', hasSession: jest.fn().mockRejectedValue(new Error('offline')) })
    await runWebEntryGate(deps)
    expect(replace).toHaveBeenCalledWith('/auth/sign-in')
    expect(deps.onReady).toHaveBeenCalled()
  })

  // Review finding (HIGH): a sign-in whose routing threw (a failed local DB
  // read) only logged, leaving the student on a permanently busy button.
  // Onboarding is the safe target when the student's state is unknown: it
  // resumes from what was saved and sends a finished student on to Today.
  it('SIGNED_IN: routing that throws still moves the student on, to onboarding', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const { deps, replace, fire } = makeDeps({
      path: '/auth/sign-in',
      resolveTarget: jest.fn().mockRejectedValue(new Error('db read failed')),
    })
    await runWebEntryGate(deps)
    fire('SIGNED_IN')
    await flush()
    expect(replace).toHaveBeenCalledWith('/onboarding')
    warn.mockRestore()
  })

  it('launch with a session: routing that throws goes to onboarding, not back to the sign-in form', async () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {})
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const { deps, replace } = makeDeps({
      path: '/auth/sign-in',
      hasSession: jest.fn().mockResolvedValue(true),
      resolveTarget: jest.fn().mockRejectedValue(new Error('db read failed')),
    })
    await runWebEntryGate(deps)
    expect(replace).toHaveBeenCalledWith('/onboarding')
    expect(deps.onReady).toHaveBeenCalled()
    err.mockRestore(); warn.mockRestore()
  })

  it('returns an unsubscribe for the auth listener', async () => {
    const unsub = jest.fn()
    const { deps } = makeDeps({ subscribe: jest.fn(() => unsub) })
    const stop = await runWebEntryGate(deps)
    stop()
    expect(unsub).toHaveBeenCalled()
  })
})

describe('app/_layout.tsx wiring', () => {
  const fs = require('fs') as typeof import('fs')
  const path = require('path') as typeof import('path')
  const src = fs.readFileSync(path.join(__dirname, '../../../app/_layout.tsx'), 'utf8')

  it('the web branch runs through runWebEntryGate', () => {
    expect(src).toMatch(/runWebEntryGate\(/)
  })

  it('has no early return that skips the auth subscription when signed out', () => {
    expect(src).not.toMatch(/router\.replace\('\/auth\/sign-in'\)\s*\n\s*onReady\(\)\s*\n\s*return/)
  })

  describe('a shared link opened signed out', () => {
    it('remembers the page before sending the visitor to sign in', async () => {
      const { deps, replace } = makeDeps({ path: '/listings/upcat' })
      await runWebEntryGate(deps)
      expect(deps.rememberPage).toHaveBeenCalledTimes(1)
      expect(replace).toHaveBeenCalledWith('/auth/sign-in')
      expect(deps.takePage).not.toHaveBeenCalled()
    })

    it('opens that page after sign-in, instead of Today', async () => {
      const { deps, replace, fire } = makeDeps({
        path: '/auth/sign-in',
        resolveTarget: jest.fn().mockResolvedValue('/(tabs)'),
        takePage: jest.fn(() => '/listings/upcat'),
      })
      await runWebEntryGate(deps)
      fire('SIGNED_IN')
      await flush()
      expect(replace).toHaveBeenCalledTimes(1)
      expect(replace).toHaveBeenCalledWith('/listings/upcat')
    })

    it('a new account starts with onboarding, which opens the page when it finishes', async () => {
      const { deps, replace, fire } = makeDeps({ path: '/auth/sign-in', takePage: jest.fn(() => '/listings/upcat') })
      await runWebEntryGate(deps)
      fire('SIGNED_IN')
      await flush()
      expect(replace).toHaveBeenCalledWith('/onboarding')
      expect(deps.takePage).not.toHaveBeenCalled()
    })

    it('a page a visitor may stay on is not remembered', async () => {
      const { deps } = makeDeps({ path: '/try' })
      await runWebEntryGate(deps)
      expect(deps.rememberPage).not.toHaveBeenCalled()
    })
  })
})
