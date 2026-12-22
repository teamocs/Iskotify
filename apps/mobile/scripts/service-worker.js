/* global self, caches, fetch, Response, URL */
/**
 * The web app's service worker: after one visit the app opens without internet.
 *
 * It keeps this build's own files only: the page (every route is exported with
 * the same body, so one copy serves them all), the scripts and the database
 * engine. The student's data stays in the local database, and requests to
 * Supabase or any other host never pass through here.
 *
 * scripts/finish-web-export.js fills BUILD in and writes dist/sw.js.
 *
 * To switch it off for everyone, set RETIRED to true and deploy. Do not just
 * delete the file: browsers keep a worker whose script is missing.
 */
const RETIRED = false
const BUILD = /* BUILD */ { version: 'none', entry: '', files: [] } /* BUILD */
const PREFIX = 'iskotify-app-'
const CACHE = PREFIX + BUILD.version
/** Kept in each cache: when its build was last the one in use. */
const USED_AT = '/used-at'
/** How long to wait for the network before opening the saved copy. */
const WAIT_MS = 3000

self.addEventListener('install', event => event.waitUntil(install()))
self.addEventListener('activate', event => event.waitUntil(activate()))

async function install() {
  if (!RETIRED) {
    const cache = await caches.open(CACHE)
    try {
      await cache.addAll(BUILD.files)
      // Last, so a saved page always has its files. A newer deploy may already be
      // answering "/": its page would ask for files this cache does not hold.
      const page = await fetch('/', { cache: 'no-cache' })
      if (!page.ok || !(await page.clone().text()).includes(BUILD.entry)) {
        throw new Error('the page and this service worker come from different builds')
      }
      await cache.put('/', page)
    } catch (e) {
      if (!(await cache.match('/'))) await caches.delete(CACHE)
      throw e
    }
  }
  await self.skipWaiting()
}

async function activate() {
  const names = (await caches.keys()).filter(name => name.startsWith(PREFIX))
  if (RETIRED) {
    await Promise.all(names.map(name => caches.delete(name)))
    await self.registration.unregister()
    return
  }
  await (await caches.open(CACHE)).put(USED_AT, new Response(String(Date.now())))
  // The build in use before this one stays: a tab opened before the deploy may still ask for its files.
  const others = await Promise.all(names.filter(name => name !== CACHE).map(async name => {
    const used = await (await caches.open(name)).match(USED_AT)
    return { name, at: used ? Number(await used.text()) : 0 }
  }))
  others.sort((a, b) => b.at - a.at)
  await Promise.all(others.slice(1).map(({ name }) => caches.delete(name)))
  await self.clients.claim()
}

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (RETIRED || request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    // A path with a file extension is a file opened on its own, not a screen.
    if (!/\.[a-z0-9]+$/i.test(url.pathname)) event.respondWith(newestPage(request))
  } else if (/^\/(_expo\/static|assets)\//.test(url.pathname)) {
    event.respondWith(unchanging(event))
  }
})

/** The network's page, or the saved one when the network is unreachable, failing or slow. */
async function newestPage(request) {
  const saved = await (await caches.open(CACHE)).match('/', { ignoreVary: true })
  if (!saved) return fetch(request)
  const live = fetch(request).then(res => (res.status >= 500 ? saved : res), () => saved)
  const slow = new Promise(resolve => setTimeout(() => resolve(saved), WAIT_MS))
  return Promise.race([live, slow])
}

/** Files with their content's hash in the name never change: the saved copy is the file. */
async function unchanging(event) {
  const { url } = event.request
  const saved = await caches.match(url, { ignoreVary: true })
  if (saved) return saved
  const res = await fetch(event.request)
  if (res.status === 200) {
    const copy = res.clone()
    event.waitUntil(caches.open(CACHE).then(cache => cache.put(url, copy)).catch(() => undefined))
  }
  return res
}
