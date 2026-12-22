/**
 * Writes dist/sw.js for a finished web export: scripts/service-worker.js with
 * the list of files this build needs to open without internet.
 *
 *   npx expo export -p web && node scripts/build-service-worker.js [dist]
 */
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

function listFiles(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? listFiles(full) : [full]
  })
}

/**
 * Not needed to open the app: expo-sqlite's own web engine (this app uses
 * sql.js) and the analytics SDK. They are still saved if a page asks for them.
 */
function isOptional(url, file) {
  if (/\/worker-|\/wa-sqlite/.test(url)) return true
  return /\.js$/.test(url) && !/\/entry-/.test(url) && fs.readFileSync(file, 'utf8').includes('posthog')
}

function buildServiceWorker(dist) {
  const urlOf = file => '/' + path.relative(dist, file).split(path.sep).join('/')
  const files = [
    ...listFiles(path.join(dist, '_expo', 'static')),
    ...listFiles(path.join(dist, 'assets')),
  ].filter(file => !isOptional(urlOf(file), file)).map(urlOf).sort()

  const page = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
  const entry = page.match(/\/_expo\/static\/js\/web\/entry-[^"/]+\.js/)?.[0]
  if (!entry || !files.includes(entry)) throw new Error('No entry script in dist/index.html: run "npx expo export -p web" first')

  const wasm = fs.readFileSync(path.join(dist, 'sql-wasm.wasm'))
  files.push('/sql-wasm.wasm')

  // The same build always gets the same version, so an unchanged deploy updates nobody.
  const version = crypto.createHash('sha256').update(page).update(files.join()).update(wasm).digest('hex').slice(0, 12)
  const template = fs.readFileSync(path.join(__dirname, 'service-worker.js'), 'utf8')
  const build = JSON.stringify({ version, entry, files })
  fs.writeFileSync(path.join(dist, 'sw.js'), template.replace(/\/\* BUILD \*\/.*\/\* BUILD \*\//, () => build))
  return { version, entry, files }
}

module.exports = { buildServiceWorker }

if (require.main === module) {
  const { version, files } = buildServiceWorker(path.resolve(process.argv[2] || 'dist'))
  console.log(`sw.js: build ${version}, ${files.length} files kept for offline use`)
}
