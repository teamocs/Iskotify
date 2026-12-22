/**
 * P1b analytics consent. Analytics never runs until consent allows it, stops
 * (and is opted out of the SDK) when switched off, and resumes when switched on.
 * Identity is held in memory only and sent after consent, never before.
 */
const OLD_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY
beforeEach(() => { process.env.EXPO_PUBLIC_POSTHOG_KEY = 'phc_test' })
afterAll(() => { process.env.EXPO_PUBLIC_POSTHOG_KEY = OLD_KEY })

describe('web (posthog-js)', () => {
  function load() {
    const ph = {
      init: jest.fn(), capture: jest.fn(), identify: jest.fn(), reset: jest.fn(),
      opt_in_capturing: jest.fn(), opt_out_capturing: jest.fn(), set_config: jest.fn(),
    }
    // Not isolateModules: the SDK is imported later, on consent.
    jest.resetModules()
    jest.doMock('../loadPosthog', () => ({ loadPosthog: async () => ph }))
    // Explicit extension: jest-expo would otherwise resolve the .native file.
    const a: typeof import('../analytics') = require('../analytics.ts')
    return { ph, a }
  }
  /** Lets the on-demand SDK download finish. */
  const arrive = () => new Promise(resolve => setTimeout(resolve, 0))

  it('does not initialise or send anything before consent', async () => {
    const { ph, a } = load()
    a.initAnalytics()
    a.capture('x')
    a.screenView('/home')
    a.identifyUser('user-1')
    expect(ph.init).not.toHaveBeenCalled()
    expect(ph.capture).not.toHaveBeenCalled()
    expect(ph.identify).not.toHaveBeenCalled()
  })

  it('initialises with autocapture OFF once consent allows it (RA 10173: no $el_text PII/SPI capture)', async () => {
    const { ph, a } = load()
    a.setAnalyticsConsent(true)
    await arrive()
    expect(ph.init).toHaveBeenCalledTimes(1)
    expect(ph.init.mock.calls[0]![1]).toMatchObject({ autocapture: false })
    expect(ph.opt_in_capturing).toHaveBeenCalled()
    a.capture('x')
    expect(ph.capture).toHaveBeenCalledWith('x', undefined)
  })

  it('switching off opts the SDK out, keeps autocapture disabled, forgets the identity and stops events', async () => {
    const { ph, a } = load()
    a.setAnalyticsConsent(true)
    await arrive()
    a.setAnalyticsConsent(false)
    expect(ph.opt_out_capturing).toHaveBeenCalled()
    expect(ph.set_config).toHaveBeenCalledWith({ autocapture: false })
    expect(ph.reset).toHaveBeenCalled()
    ph.capture.mockClear()
    a.capture('after')
    a.screenView('/x')
    expect(ph.capture).not.toHaveBeenCalled()
  })

  it('switching back on opts in again and keeps autocapture OFF without a second init', async () => {
    const { ph, a } = load()
    a.setAnalyticsConsent(true)
    await arrive()
    a.setAnalyticsConsent(false)
    ph.opt_in_capturing.mockClear()
    a.setAnalyticsConsent(true)
    await arrive()
    expect(ph.init).toHaveBeenCalledTimes(1)
    expect(ph.opt_in_capturing).toHaveBeenCalled()
    expect(ph.set_config).toHaveBeenLastCalledWith({ autocapture: false })
    a.capture('again')
    expect(ph.capture).toHaveBeenCalledWith('again', undefined)
  })

  it('an account id seen before consent is sent only after consent, and never if consent never comes', async () => {
    const { ph, a } = load()
    a.identifyUser('user-1')
    expect(ph.identify).not.toHaveBeenCalled()
    a.setAnalyticsConsent(true)
    await arrive()
    expect(ph.identify).toHaveBeenCalledWith('user-1')
  })

  it('turning consent off removes the held identity so a later opt-in does not resurrect it', async () => {
    const { ph, a } = load()
    a.setAnalyticsConsent(true)
    await arrive()
    a.identifyUser('user-1')
    a.setAnalyticsConsent(false)
    ph.identify.mockClear()
    a.setAnalyticsConsent(true)
    await arrive()
    expect(ph.identify).not.toHaveBeenCalled()
  })

  it('resetAnalytics (sign-out, account switch, reset) also switches analytics off until consent is applied again', async () => {
    const { ph, a } = load()
    a.setAnalyticsConsent(true)
    await arrive()
    a.identifyUser('user-1')
    a.resetAnalytics()
    expect(ph.opt_out_capturing).toHaveBeenCalled()
    expect(ph.reset).toHaveBeenCalled()
    ph.capture.mockClear(); ph.identify.mockClear()
    a.capture('after')
    a.identifyUser('user-2')
    expect(ph.capture).not.toHaveBeenCalled()
    expect(ph.identify).not.toHaveBeenCalled()
  })

  it('applying the same "on" again (the root gate does on every route change) sends nothing new', async () => {
    const { ph, a } = load()
    a.identifyUser('user-1')
    a.setAnalyticsConsent(true)
    await arrive()
    ph.opt_in_capturing.mockClear(); ph.identify.mockClear(); ph.set_config.mockClear()
    a.setAnalyticsConsent(true)
    await arrive()
    expect(ph.opt_in_capturing).not.toHaveBeenCalled()
    expect(ph.identify).not.toHaveBeenCalled()
    expect(ph.set_config).not.toHaveBeenCalled()
  })

  it('does nothing without a key', async () => {
    process.env.EXPO_PUBLIC_POSTHOG_KEY = ''
    const { ph, a } = load()
    a.setAnalyticsConsent(true)
    await arrive()
    expect(ph.init).not.toHaveBeenCalled()
  })

  it('events made while the SDK downloads are sent once it arrives, in order', async () => {
    const { ph, a } = load()
    a.setAnalyticsConsent(true)
    a.identifyUser('user-1')
    a.screenView('/home')
    a.capture('x')
    expect(ph.capture).not.toHaveBeenCalled()
    await arrive()
    expect(ph.identify).toHaveBeenCalledWith('user-1')
    expect(ph.capture.mock.calls.map(c => c[0])).toEqual(['$pageview', 'x'])
  })

  it('signing out before the SDK arrives still forgets the last student, even after a reload', async () => {
    const store = new Map<string, string>()
    const w = globalThis.window as unknown as { localStorage?: unknown }
    const before = w.localStorage
    w.localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v) },
      removeItem: (k: string) => { store.delete(k) },
    }
    try {
      const first = load()
      first.a.setAnalyticsConsent(true)
      first.a.resetAnalytics() // signed out while it was still downloading
      await arrive()
      expect(first.ph.init).not.toHaveBeenCalled()

      const next = load() // a new page load, the next student agrees
      next.a.identifyUser('user-2')
      next.a.setAnalyticsConsent(true)
      await arrive()
      expect(next.ph.reset).toHaveBeenCalledTimes(1)
      expect(next.ph.reset.mock.invocationCallOrder[0]).toBeLessThan(next.ph.identify.mock.invocationCallOrder[0]!)

      const later = load() // owed once, not on every start
      later.a.setAnalyticsConsent(true)
      await arrive()
      expect(later.ph.reset).not.toHaveBeenCalled()
    } finally {
      w.localStorage = before
    }
  })

  it('consent withdrawn while the SDK downloads: never initialised, nothing sent, and a later yes starts clean', async () => {
    const { ph, a } = load()
    a.setAnalyticsConsent(true)
    a.identifyUser('user-1')
    a.capture('x')
    a.setAnalyticsConsent(false)
    await arrive()
    expect(ph.init).not.toHaveBeenCalled()
    a.setAnalyticsConsent(true)
    await arrive()
    expect(ph.init).toHaveBeenCalledTimes(1)
    expect(ph.identify).not.toHaveBeenCalled()
    expect(ph.capture).not.toHaveBeenCalled()
  })
})

describe('native (posthog-react-native)', () => {
  function load() {
    const client = { capture: jest.fn(), identify: jest.fn(), screen: jest.fn(), reset: jest.fn(), optIn: jest.fn(), optOut: jest.fn() }
    const Ctor = jest.fn().mockImplementation(() => client)
    let a: typeof import('../analytics')
    // The SDK is required lazily (after this callback returns), so drop the module cache first.
    jest.resetModules()
    jest.isolateModules(() => {
      jest.doMock('posthog-react-native', () => ({ __esModule: true, default: Ctor }))
      a = require('../analytics.native')
    })
    return { client, Ctor, a: a! }
  }

  it('never constructs the SDK or sends anything before consent', () => {
    const { client, Ctor, a } = load()
    a.initAnalytics()
    a.capture('x')
    a.screenView('/home')
    a.identifyUser('user-1')
    expect(Ctor).not.toHaveBeenCalled()
    expect(client.capture).not.toHaveBeenCalled()
    expect(client.identify).not.toHaveBeenCalled()
  })

  it('starts once consent allows it, then opts out and in as the switch moves', () => {
    const { client, Ctor, a } = load()
    a.setAnalyticsConsent(true)
    expect(Ctor).toHaveBeenCalledTimes(1)
    a.capture('x')
    expect(client.capture).toHaveBeenCalledTimes(1)

    a.setAnalyticsConsent(false)
    expect(client.optOut).toHaveBeenCalled()
    expect(client.reset).toHaveBeenCalled()
    client.capture.mockClear()
    a.capture('y')
    a.screenView('/z')
    expect(client.capture).not.toHaveBeenCalled()
    expect(client.screen).not.toHaveBeenCalled()

    a.setAnalyticsConsent(true)
    expect(Ctor).toHaveBeenCalledTimes(1)
    expect(client.optIn).toHaveBeenCalled()
    a.capture('again')
    expect(client.capture).toHaveBeenCalledTimes(1)
  })

  it('resetAnalytics also switches analytics off: the next account id is only held', () => {
    const { client, a } = load()
    a.setAnalyticsConsent(true)
    a.resetAnalytics()
    expect(client.optOut).toHaveBeenCalled()
    expect(client.reset).toHaveBeenCalled()
    client.capture.mockClear()
    a.capture('after')
    a.identifyUser('user-2')
    expect(client.capture).not.toHaveBeenCalled()
    expect(client.identify).not.toHaveBeenCalled()
  })

  it('applying the same "on" again sends nothing new', () => {
    const { client, a } = load()
    a.identifyUser('user-1')
    a.setAnalyticsConsent(true)
    client.optIn.mockClear(); client.identify.mockClear()
    a.setAnalyticsConsent(true)
    expect(client.optIn).not.toHaveBeenCalled()
    expect(client.identify).not.toHaveBeenCalled()
  })

  it('holds an account id until consent, then identifies by id only', () => {
    const { client, a } = load()
    a.identifyUser('user-1')
    expect(client.identify).not.toHaveBeenCalled()
    a.setAnalyticsConsent(true)
    expect(client.identify.mock.calls).toEqual([['user-1']])
  })
})
