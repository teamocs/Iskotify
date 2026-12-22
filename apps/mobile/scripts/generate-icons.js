// Draws every logo file from the masters in assets/brand (Sagisag: Kuya Baw,
// the bell under the cap). Run after changing a master:
//   node apps/mobile/scripts/generate-icons.js
const { Resvg } = require('@resvg/resvg-js')
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..', '..', '..')
const MAROON = '#800000'
const master = name => fs.readFileSync(path.join(ROOT, 'assets', 'brand', `${name}.svg`), 'utf8')
/** The drawing alone, without its <svg> wrapper and title. */
const inner = svg => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>[\s\S]*?<\/title>/, '')
const doc = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${body}</svg>\n`

function write(file, data) {
  fs.writeFileSync(path.join(ROOT, file), data)
  console.log('wrote', file)
}
const png = (svg, size) => new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng()

const reduced = inner(master('reduced')).replaceAll(MAROON, '#FFFFFF')
// Small sizes (favicon, nav, footers): the reduced drawing on a maroon tile.
const small = doc(`<path fill="${MAROON}" d="M0 0H512V512H0Z"/><g transform="translate(56 56) scale(.78125)">${reduced}</g>`)
const icon = master('icon')
const emblem = master('primary')
const white = inner(master('mono')).replaceAll('currentColor', '#FFFFFF')
const mono = scale => {
  const m = (512 - 512 * scale) / 2
  return doc(`<g transform="translate(${m} ${m}) scale(${scale})">${white}</g>`)
}

for (const f of ['assets/logo.svg', 'apps/admin/public/logo.svg', 'apps/mobile/assets/images/logo.svg']) write(f, small)

const full = png(icon, 1024)
for (const f of [
  'apps/mobile/assets/images/icon.png', 'apps/mobile/public/icon.png',
  'apps/admin/public/icon.png', 'apps/admin/app/apple-icon.png',
]) write(f, full)
write('apps/admin/app/icon.png', png(small, 192))
write('apps/mobile/public/favicon.png', png(small, 192))

const img = 'apps/mobile/assets/images'
write(`${img}/adaptive-icon.png`, png(master('adaptive-foreground'), 1024))
// Android themed icon (one colour, same safe circle) and the status bar
// silhouette: Android paints any opaque pixel, so a full icon shows as a square.
write(`${img}/monochrome-icon.png`, png(mono(0.6), 1024))
write(`${img}/notification-icon.png`, png(doc(`<g transform="translate(26 26) scale(.9)">${reduced.replaceAll('#E8A33D', '#FFFFFF')}</g>`), 96))
// On the light ground from app.json. Android 12+ crops the splash to a circle
// two thirds of the canvas wide, so the emblem keeps inside it.
write(`${img}/splash.png`, png(doc(`<g transform="translate(112.64 112.64) scale(.56)">${inner(emblem)}</g>`), 1024))
write(`${img}/kuya-baw-logo.png`, png(emblem, 512))
