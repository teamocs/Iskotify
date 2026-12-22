/**
 * The last step of the web build, after `npx expo export -p web`:
 *
 *   node scripts/finish-web-export.js [dist]
 *
 *  1. Gives every script, and the database engine, a name that changes whenever
 *     its content does. Expo names a script before it writes in the names of the
 *     scripts it loads, so entry-X.js can keep its name and point somewhere new;
 *     browsers keep these files for a year, and an old copy would then ask for a
 *     script that no longer exists.
 *  2. Writes dist/sw.js: scripts/service-worker.js with the files this build
 *     needs to open without internet.
 */
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const hash = parts => parts.reduce((h, part) => h.update(part), crypto.createHash('sha256')).digest('hex').slice(0, 12)

function listFiles(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? listFiles(full) : [full]
  }).sort()
}

const urlOf = (dist, file) => '/' + path.relative(dist, file).split(path.sep).join('/')

function fingerprint(dist) {
  const all = listFiles(dist)
  const scripts = all.filter(file => /^\/_expo\/static\/.*\.js$/.test(urlOf(dist, file)))
  const wasm = fs.readFileSync(path.join(dist, 'sql-wasm.wasm'))
  const wasmUrl = `/assets/sql-wasm.${hash([wasm])}.wasm`
  // One id for the whole set: the scripts name each other, so they change together.
  const id = hash([wasmUrl, ...scripts.map(file => fs.readFileSync(file))])
  const renames = [
    ['/sql-wasm.wasm', wasmUrl],
    ...scripts.map(file => [urlOf(dist, file), urlOf(dist, file).replace(/\.js$/, `-${id}.js`)]),
  ]

  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true })
  fs.writeFileSync(path.join(dist, wasmUrl), wasm)
  for (const file of [...scripts, ...all.filter(f => f.endsWith('.html'))]) {
    const text = renames.reduce((s, [from, to]) => s.split(from).join(to), fs.readFileSync(file, 'utf8'))
    fs.writeFileSync(file, text)
  }
  for (const file of scripts) fs.renameSync(file, file.replace(/\.js$/, `-${id}.js`))
}

/**
 * Not needed to open the app: expo-sqlite's own web engine (this app uses
 * sql.js) and the analytics SDK. They are still saved if a page asks for them.
 */
function isOptional(url, file) {
  if (/\/worker-|\/wa-sqlite/.test(url)) return true
  return /\/module-[^/]+\.js$/.test(url) && fs.readFileSync(file, 'utf8').includes('posthog')
}

function writeServiceWorker(dist) {
  const files = [...listFiles(path.join(dist, '_expo', 'static')), ...listFiles(path.join(dist, 'assets'))]
    .filter(file => !isOptional(urlOf(dist, file), file)).map(file => urlOf(dist, file))
  const page = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
  const entry = page.match(/\/_expo\/static\/js\/web\/entry-[^"/]+\.js/)?.[0]
  if (!entry || !files.includes(entry)) throw new Error('No entry script in dist/index.html: run "npx expo export -p web" first')

  // The same build always gets the same version, so an unchanged deploy updates nobody.
  const version = hash([page, files.join()])
  const template = fs.readFileSync(path.join(__dirname, 'service-worker.js'), 'utf8')
  const build = JSON.stringify({ version, entry, files })
  fs.writeFileSync(path.join(dist, 'sw.js'), template.replace(/\/\* BUILD \*\/.*\/\* BUILD \*\//, () => build))
  return { version, entry, files }
}

function finishWebExport(dist) {
  fingerprint(dist)
  return writeServiceWorker(dist)
}

module.exports = { finishWebExport }

if (require.main === module) {
  const { version, files } = finishWebExport(path.resolve(process.argv[2] || 'dist'))
  console.log(`sw.js: build ${version}, ${files.length} files kept for offline use`)
}
