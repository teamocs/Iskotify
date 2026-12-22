// Vector cast and speech bubbles shared by the comics and posters.
import { esc, c } from '../../base.mjs'
const K = c.ink

const HAIR = {
  short: h => ['', `<path d="M-19 -3C-23 -28 -8 -30 2 -28C18 -29 23 -16 19 -3C16 -10 12 -14 7 -15C-2 -11 -12 -12 -15 -13C-17 -10 -18 -7 -19 -3Z" fill="${h}" stroke="${K}" stroke-width="1.6"/>`],
  long: h => [`<path d="M-21 0C-27 -32 27 -32 21 0L25 31Q0 42 -25 31Z" fill="${h}" stroke="${K}" stroke-width="1.6"/>`, `<path d="M-19 -1C-22 -27 22 -27 19 -1C15 -12 6 -15 -3 -16C-9 -14 -16 -9 -19 -1Z" fill="${h}" stroke="${K}" stroke-width="1.6"/>`],
  bun: h => [`<circle cx="0" cy="-28" r="9" fill="${h}" stroke="${K}" stroke-width="1.6"/>`, `<path d="M-19 0C-22 -27 22 -27 19 0C16 -9 9 -14 0 -14C-9 -14 -16 -9 -19 0Z" fill="${h}" stroke="${K}" stroke-width="1.6"/>`],
  bob: h => [`<path d="M-22 13C-29 -32 29 -32 22 13Q18 20 12 17H-12Q-18 20 -22 13Z" fill="${h}" stroke="${K}" stroke-width="1.6"/>`, `<path d="M-18 -4C-21 -26 21 -26 18 -4Q0 -12 -18 -4Z" fill="${h}" stroke="${K}" stroke-width="1.6"/>`],
  curly: h => ['', `<g fill="${h}" stroke="${K}" stroke-width="1.6"><circle cx="-16" cy="-10" r="7.5"/><circle cx="16" cy="-10" r="7.5"/><circle cx="-9" cy="-18" r="8.5"/><circle cx="9" cy="-18" r="8.5"/><circle cx="0" cy="-20" r="9"/></g><path d="M-15 -9Q0 -20 15 -9L10 -18H-10Z" fill="${h}"/>`],
  hat: h => ['', `<path d="M-18 -3C-19 -12 -17 -14 -15 -14H15C17 -14 19 -12 18 -3L14 -9H-14Z" fill="${h}"/><path d="M-15 -14C-16 -34 16 -34 15 -14Z" fill="#f3e3b5" stroke="${K}" stroke-width="1.6"/><path d="M-15 -19H15V-14H-15Z" fill="${c.maroon}"/><ellipse cx="0" cy="-13.5" rx="28" ry="4.6" fill="#f3e3b5" stroke="${K}" stroke-width="1.6"/>`],
}
const MOUTH = {
  smile: `<path d="M-6 9Q0 14 6 9" fill="none" stroke="${K}" stroke-width="1.8" stroke-linecap="round"/>`,
  open: `<path d="M-6 8H6Q5 16 0 16Q-5 16 -6 8Z" fill="#8a2a2a" stroke="${K}" stroke-width="1.5"/>`,
  flat: `<path d="M-5 11H5" stroke="${K}" stroke-width="1.8" stroke-linecap="round"/>`,
  wry: `<path d="M-5 12Q2 12 7 7.5" fill="none" stroke="${K}" stroke-width="1.8" stroke-linecap="round"/>`,
  oh: `<ellipse cx="0" cy="11.5" rx="3.6" ry="4.6" fill="#8a2a2a" stroke="${K}" stroke-width="1.5"/>`,
}
const BROW = { flat: [0, 0], up: [-1.5, -1.5], one: [1, -2], sad: [0, 0] }

/** arms: [side(-1|1), elbowX, elbowY, handX, handY]; extra: svg drawn over the torso, in head-centred units */
export function person({ x, y, s = 1, skin = '#e3b189', hair = '#2b211d', style = 'short', shirt = '#4b7bb5', mouth = 'smile', brow = 'flat', look = 0, arms = [], extra = '', lid = false, floor = 218 }) {
  const [back, front] = HAIR[style](hair), [bl, br] = BROW[brow]
  const limb = ([side, ex, ey, hx, hy]) => {
    const sx = side * 22, sy = 47, mx = sx + (ex - sx) * 0.75, my = sy + (ey - sy) * 0.75
    const all = `M${sx} ${sy}L${ex} ${ey}L${hx} ${hy}`, sleeve = `M${sx} ${sy}L${mx} ${my}`
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${all}" stroke="${K}" stroke-width="14"/><path d="${all}" stroke="${skin}" stroke-width="10.8"/><path d="${sleeve}" stroke="${K}" stroke-width="16"/><path d="${sleeve}" stroke="${shirt}" stroke-width="12.8"/></g><circle cx="${hx}" cy="${hy}" r="7.5" fill="${skin}" stroke="${K}" stroke-width="1.6"/>`
  }
  const low = (floor - y) / s // torso ends at the panel floor, not below it
  const eye = ex => lid ? `<path d="M${ex - 3.5} -1Q${ex} 2 ${ex + 3.5} -1" fill="none" stroke="${K}" stroke-width="1.8" stroke-linecap="round"/>` : `<circle cx="${ex}" cy="-0.5" r="2.3" fill="${K}"/>`
  return `<g transform="translate(${x} ${y}) scale(${s})">${back}
<path d="M-31 ${low}V54Q-31 33 -12 30H12Q31 33 31 54V${low}Z" fill="${shirt}" stroke="${K}" stroke-width="1.6"/>
<path d="M-7 14V31Q0 38 7 31V14Z" fill="${skin}" stroke="${K}" stroke-width="1.6"/>
<ellipse cx="0" cy="0" rx="18" ry="20" fill="${skin}" stroke="${K}" stroke-width="1.6"/>${front}
<path d="M${-11 + look} ${-8 + bl}h8M${3 + look} ${-8 + br}h8" stroke="${K}" stroke-width="1.7" stroke-linecap="round"/>${eye(-7 + look)}${eye(7 + look)}
<g transform="translate(${look / 2} 0)">${MOUTH[mouth]}</g>${extra}${arms.map(limb).join('')}</g>`
}

/** Speech bubble with hand-broken lines. tail: ['b'|'t'|'l'|'r', position along side, tipX, tipY] */
export function bubble({ x, y, w, lines, name, tail, size = 15, fill = '#fff' }) {
  const lh = size * 1.32, h = lines.length * lh + (name ? 18 : 0) + 15, r = 12, n = 7
  const [sd, at, tx, ty] = tail ?? ['none']
  const t = (side, d) => sd === side ? d : ''
  const p = `M${x + r} ${y}${t('t', `H${x + at - n}L${tx} ${ty}L${x + at + n} ${y}`)}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}${t('r', `V${y + at - n}L${tx} ${ty}L${x + w} ${y + at + n}`)}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}${t('b', `H${x + at + n}L${tx} ${ty}L${x + at - n} ${y + h}`)}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}${t('l', `V${y + at + n}L${tx} ${ty}L${x} ${y + at - n}`)}V${y + r}Q${x} ${y} ${x + r} ${y}Z`
  let g = `<path d="${p}" fill="${fill}" stroke="${K}" stroke-width="1.7" stroke-linejoin="round"/>`
  let ty0 = y + 7
  if (name) { g += `<text x="${x + w / 2}" y="${ty0 + 13}" text-anchor="middle" font-size="13" font-weight="700" style="fill:${c.maroon}">${esc(name)}</text>`; ty0 += 18 }
  lines.forEach((l, i) => { g += `<text x="${x + w / 2}" y="${ty0 + lh * i + size}" text-anchor="middle" font-size="${size}">${esc(l)}</text>` })
  return g
}

/** Stack of full-width panels: { bg, art, cap }. The caption sits in a strip at the top-left, or on a line under the panel. */
export function strip(panels, { under = false } = {}) {
  const H = 212, W = 368, step = H + (under ? 38 : 9), total = panels.length * step - (under ? 10 : 9)
  return `<svg viewBox="0 0 ${W} ${total}"><defs>${panels.map((_, i) => `<clipPath id="p${i}"><rect x="0" y="0" width="${W}" height="${H}" rx="4"/></clipPath>`).join('')}</defs>${panels.map((p, i) => {
    const cw = under ? 28 : 34 + p.cap.length * 7.5
    return `<g transform="translate(0 ${i * step})"><g clip-path="url(#p${i})"><rect width="${W}" height="${H}" fill="${p.bg}"/>${p.art}
<rect x="-2" y="-2" width="${cw}" height="28" fill="#fff6d6" stroke="${K}" stroke-width="1.6"/><text x="9" y="18" font-size="14"><tspan font-weight="700">${i + 1}</tspan></text>${under ? '' : `<text x="25" y="18" font-size="13.5">${esc(p.cap)}</text>`}</g>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="4" fill="none" stroke="${K}" stroke-width="2.2"/>${under ? `<text x="${W / 2}" y="${H + 20}" font-size="15" font-weight="600" text-anchor="middle">${esc(p.cap)}</text>` : ''}</g>`
  }).join('')}</svg>`
}
