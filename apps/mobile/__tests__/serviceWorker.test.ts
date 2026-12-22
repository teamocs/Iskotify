import fs from 'fs'
import os from 'os'
import path from 'path'
import vm from 'vm'
const { buildServiceWorker } = require('../scripts/build-service-worker.js') as {
  buildServiceWorker: (dist: string) => { version: string; entry: string; files: string[] }
}

const ORIGIN = 'https://app.test'
const ENTRY = '/_expo/static/js/web/entry-abc.js'

function makeDist(over: Record<string, string> = {}): string {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'isk-sw-'))
  const files: Record<string, string> = {
    'index.html': `<body><script src="${ENTRY}"></script></body>`,
    'sql-wasm.wasm': 'wasm',
    '_expo/static/js/web/entry-abc.js': 'app, and it mentions posthog',
    '_expo/static/js/web/openWebDatabase-1.js': 'db',
    '_expo/static/js/web/module-2.js': 'the posthog sdk',
    '_expo/static/js/web/worker-3.js': 'sqlite worker',
    'assets/icon.1.png': 'icon',
    'assets/wa-sqlite/wa-sqlite.4.wasm': 'big',
    ...over,
  }
  for (const [name, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dist, name)), { recursive: true })
    fs.writeFileSync(path.join(dist, name), body)
  }
  return dist
}

describe('build-service-worker', () => {
  it('keeps what the app needs to open, and leaves out analytics and the unused engine', () => {
    expect(buildServiceWorker(makeDist()).files).toEqual([
      ENTRY, '/_expo/static/js/web/openWebDatabase-1.js', '/assets/icon.1.png', '/sql-wasm.wasm',
    ])
  })

  it('has the same version for the same build, and a new one when any kept file changes', () => {
    const version = buildServiceWorker(makeDist()).version
    expect(buildServiceWorker(makeDist()).version).toBe(version)
    expect(buildServiceWorker(makeDist({ 'sql-wasm.wasm': 'new engine' })).version).not.toBe(version)
  })

  it('stops the deploy when the page has no entry script', () => {
    expect(() => buildServiceWorker(makeDist({ 'index.html': '<body></body>' }))).toThrow(/entry script/)
  })

  it('runs in the Vercel build', () => {
    const { buildCommand } = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8')) as { buildCommand: string }
    expect(buildCommand).toContain('expo export -p web && node scripts/build-service-worker.js')
  })
})

// ── The worker itself, run against a small stand-in for the browser ──────────
type Net = (url: string) => Promise<Response>
const pathOf = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, ORIGIN).pathname

function browser() {
  const stores = new Map<string, Map<string, Response>>()
  let net: Net = async url => new Response(url === '/' ? `online ${ENTRY}` : `online ${url}`)
  const fetchFn = jest.fn((r: string | { url: string }) => net(pathOf(r)))
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map())
    const store = stores.get(name)!
    return {
      match: async (key: string) => store.get(pathOf(key))?.clone(),
      put: async (key: string, res: Response) => { store.set(pathOf(key), res) },
      addAll: async (urls: string[]) => {
        const all = await Promise.all(urls.map(url => fetchFn(url)))
        if (all.some(res => !res.ok)) throw new TypeError('addAll failed')
        urls.forEach((url, i) => store.set(url, all[i]!))
      },
    }
  }
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (key: string) => {
      for (const store of stores.values()) if (store.has(pathOf(key))) return store.get(pathOf(key))!.clone()
      return undefined
    },
  }

  function start(source: string) {
    const on: Record<string, (event: unknown) => void> = {}
    const self = {
      addEventListener: (name: string, fn: (event: unknown) => void) => { on[name] = fn },
      location: { origin: ORIGIN },
      skipWaiting: jest.fn(async () => undefined),
      clients: { claim: jest.fn(async () => undefined) },
      registration: { unregister: jest.fn(async () => true) },
    }
    vm.runInNewContext(source, { self, caches, fetch: fetchFn, URL, setTimeout, Promise, Error })
    const lifecycle = async (name: string) => {
      let done: Promise<unknown> = Promise.resolve()
      on[name]!({ waitUntil: (p: Promise<unknown>) => { done = p } })
      await done
    }
    /** undefined = the worker left the request to the browser. */
    const request = (url: string, init: { mode?: string; method?: string } = {}) => {
      let answer: Promise<Response> | undefined
      on.fetch!({
        request: { url: new URL(url, ORIGIN).href, method: 'GET', mode: 'no-cors', ...init },
        respondWith: (p: Promise<Response>) => { answer = p },
        waitUntil: () => undefined,
      })
      return answer?.then(res => res.text())
    }
    return { self, install: () => lifecycle('install'), activate: () => lifecycle('activate'), request, open: (url: string) => request(url, { mode: 'navigate' }) }
  }
  return { start, stores, fetchFn, setNet: (next: Net) => { net = next } }
}

const built = (over?: Record<string, string>) => {
  const dist = makeDist(over)
  buildServiceWorker(dist)
  return fs.readFileSync(path.join(dist, 'sw.js'), 'utf8')
}
const offline: Net = async () => { throw new TypeError('Failed to fetch') }

async function installed() {
  const b = browser()
  const sw = b.start(built())
  await sw.install()
  await sw.activate()
  return { b, sw }
}

describe('service worker', () => {
  it('without internet, any screen opens from the saved copy', async () => {
    const { b, sw } = await installed()
    b.setNet(offline)
    expect(await sw.open('/practice/exam/upcat')).toBe(`online ${ENTRY}`)
    expect(await sw.open('/')).toBe(`online ${ENTRY}`)
    expect(await sw.request(ENTRY)).toBe(`online ${ENTRY}`)
    expect(await sw.request('/sql-wasm.wasm')).toBe('online /sql-wasm.wasm')
  })

  it('online, a screen always comes from the newest deploy', async () => {
    const { b, sw } = await installed()
    b.setNet(async () => new Response('newer deploy'))
    expect(await sw.open('/practice')).toBe('newer deploy')
  })

  it('a server error or a very slow connection opens the saved copy', async () => {
    const { b, sw } = await installed()
    b.setNet(async () => new Response('down', { status: 503 }))
    expect(await sw.open('/practice')).toBe(`online ${ENTRY}`)
    jest.useFakeTimers()
    try {
      b.setNet(() => new Promise(() => undefined))
      const page = sw.open('/practice')
      await jest.advanceTimersByTimeAsync(3000)
      expect(await page).toBe(`online ${ENTRY}`)
    } finally {
      jest.useRealTimers()
    }
  })

  it('a hashed file comes from the saved copy, with no request', async () => {
    const { b, sw } = await installed()
    b.fetchFn.mockClear()
    await sw.request(ENTRY)
    expect(b.fetchFn).not.toHaveBeenCalled()
  })

  it('never touches other hosts, writes, or files opened on their own', async () => {
    const { sw } = await installed()
    expect(sw.request('https://project.supabase.co/rest/v1/user_settings')).toBeUndefined()
    expect(sw.request('/practice', { method: 'POST', mode: 'navigate' })).toBeUndefined()
    expect(sw.open('/icon.png')).toBeUndefined()
    expect(sw.request('/some-api')).toBeUndefined()
  })

  it('a missing file is not saved as if it were the file', async () => {
    const { b, sw } = await installed()
    b.setNet(async () => new Response('404 page', { status: 404 }))
    await sw.request('/_expo/static/js/web/gone-9.js')
    b.setNet(offline)
    await expect(sw.request('/_expo/static/js/web/gone-9.js')).rejects.toThrow('Failed to fetch')
  })

  it('does not install a page from another build', async () => {
    const b = browser()
    b.setNet(async url => new Response(url === '/' ? 'a newer page' : 'file'))
    const sw = b.start(built())
    await expect(sw.install()).rejects.toThrow('different builds')
    expect(sw.self.skipWaiting).not.toHaveBeenCalled()
  })

  it('an update replaces the page and keeps only the build before it', async () => {
    const { b } = await installed()
    const first = [...b.stores.keys()][0]!
    b.stores.set('someone-elses-cache', new Map())
    for (const wasm of ['second', 'third']) {
      const next = b.start(built({ 'sql-wasm.wasm': wasm }))
      await next.install()
      await next.activate()
    }
    expect(b.stores.size).toBe(3)
    expect(b.stores.has(first)).toBe(false)
    expect(b.stores.has('someone-elses-cache')).toBe(true)
  })

  it('RETIRED: removes its copies and itself, and answers nothing', async () => {
    const { b } = await installed()
    const off = b.start(built().replace('const RETIRED = false', 'const RETIRED = true'))
    await off.install()
    await off.activate()
    expect(b.stores.size).toBe(0)
    expect(off.self.registration.unregister).toHaveBeenCalled()
    expect(off.open('/')).toBeUndefined()
  })
})
