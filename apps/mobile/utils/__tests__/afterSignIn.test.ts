import { destinationLabel, openingPage, peekDestination, rememberDestination, takeDestination } from '../afterSignIn'

const real = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
let store: Map<string, string>
beforeEach(() => {
  store = new Map()
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v) },
      removeItem: (k: string) => { store.delete(k) },
    },
  })
})
afterAll(() => {
  if (real) Object.defineProperty(globalThis, 'sessionStorage', real)
  else delete (globalThis as { sessionStorage?: unknown }).sessionStorage
})

describe('destinationLabel', () => {
  it.each([
    ['/listings/upcat', 'UPCAT'],
    ['/listings/dost-sei-undergraduate', 'this exam or scholarship'],
    ['/listings/upcat/?from=fb#top', 'UPCAT'],
    ['/schools/up-diliman', 'this school'],
    ['/schools/course', 'Top universities by course'],
    ['/explore', 'Explore'],
    ['/listings?tab=scholarships', 'Explore'],
    ['/analytics', 'Progress'],
    ['/help', 'Help and support'],
    ['/notes/trash', 'Trash'],
    ['/practice/exam', 'Mock exams'],
    ['/practice/exam/upcat', 'this practice'],
  ])('%s: %s', (path, label) => expect(destinationLabel(path)).toBe(label))

  it.each(['/', '', '/auth/sign-in', '/auth/callback?code=x', '/onboarding', '/try', '/landing', '/no-such-page', '/notes/abc123', '//evil.example', 'https://evil.example/help'])(
    '%s is not a destination', path => expect(destinationLabel(path)).toBeNull())
})

describe('the remembered page', () => {
  it('keeps the whole address and is used once', () => {
    rememberDestination('/listings/upcat?tab=dates')
    expect(peekDestination()).toBe('/listings/upcat?tab=dates')
    expect(takeDestination()).toBe('/listings/upcat?tab=dates')
    expect(takeDestination()).toBeNull()
  })

  it('never keeps, or follows, an address the app does not have', () => {
    rememberDestination('/no-such-page')
    expect(store.size).toBe(0)
    store.set('iskotify:after-sign-in', 'https://evil.example')
    expect(takeDestination()).toBeNull()
    expect(store.size).toBe(0)
  })

  it('an address that is not one clears the earlier link', () => {
    rememberDestination('/listings/upcat')
    rememberDestination('/')
    expect(peekDestination()).toBeNull()
  })

  it('opens the page they came for, then Today', () => {
    rememberDestination('/listings/upcat')
    expect(openingPage()).toBe('/listings/upcat')
    expect(openingPage()).toBe('/(tabs)')
  })

  it('works without storage (native, or a browser that blocks it)', () => {
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get() { throw new Error('blocked') } })
    expect(() => rememberDestination('/help')).not.toThrow()
    expect(takeDestination()).toBeNull()
  })
})
