// Vector character + prop kit for the language set. Everything is drawn from a
// feet-centred (people) or bottom-centred (props) origin, y pointing down.
export const INK = '#2b2430'
export const SKIN = { fair: '#f3cfa8', tan: '#e3ad7c', brown: '#c98d5c', deep: '#a96f43' }
const n1 = v => Math.round(v * 10) / 10
const S = (w = 1.6) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`

export const g = (x, y, inner, { s = 1, r = 0, flip = false } = {}) =>
  `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ''} scale(${flip ? -s : s} ${s})">${inner}</g>`
export const path = (d, fill = 'none', w = 1.6, extra = '') => `<path d="${d}" fill="${fill}" ${w ? S(w) : ''} ${extra}/>`
export const rect = (x, y, w, h, fill, { rx = 2, sw = 1.6, extra = '' } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${sw ? S(sw) : ''} ${extra}/>`
export const circ = (x, y, r, fill, sw = 1.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${sw ? S(sw) : ''}/>`
export const ell = (x, y, rx, ry, fill, sw = 1.6) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${sw ? S(sw) : ''}/>`
export const line = (x1, y1, x2, y2, col = INK, w = 1.6) => `<path d="M${x1},${y1}L${x2},${y2}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`
export const txt = (x, y, t, { size = 13, fill = INK, w = 700, a = 'middle' } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${w}" text-anchor="${a}" style="fill:${fill}">${t}</text>`
/** Greeked text: rows of soft bars standing in for writing too small to read. */
export const scribble = (x, y, w, rows, gap = 5, col = '#a9a3b0') =>
  Array.from({ length: rows }, (_, i) => line(x, y + i * gap, x + w * [1, 0.86, 0.95, 0.7][i % 4], y + i * gap, col, 1.5)).join('')

/** Two-bone arm or leg: joint position solved so the end lands exactly on target. */
function joint([ax, ay], [bx, by], len, pick, side) {
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1
  const h = Math.sqrt(Math.max(0, len * len - (d * d) / 4))
  const [p, q] = [1, -1].map(k => [n1((ax + bx) / 2 + (dy / d) * h * k), n1((ay + by) / 2 - (dx / d) * h * k)])
  const m = pick ?? (Math.abs(dx) > Math.abs(dy) ? 'down' : side ? 'right' : 'left') // default: elbows and knees out, or hanging down
  return { down: p[1] > q[1], up: p[1] < q[1], right: p[0] > q[0], left: p[0] < q[0] }[m] ? p : q
}
const poly = (...p) => 'M' + p.map(q => q.map(n1).join(',')).join('L')
const stroke = (d, col, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="round"/>`
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

const HAIR = {
  short: { front: 'M-20,2C-25,-25 -9,-31 3,-29C18,-30 24,-16 20,2C18,-3 17,-8 15,-12C7,-9 -3,-11 -8,-16C-10,-11 -14,-8 -16,-6C-17,-4 -18,-1 -20,2Z' },
  spiky: { front: 'M-20,2C-23,-8 -23,-16 -19,-21L-20,-28L-11,-27L-8,-34L0,-29L7,-35L11,-28L20,-28L19,-20C23,-14 22,-6 20,2C18,-3 17,-8 15,-12L9,-9L5,-13L-1,-9L-5,-13L-11,-9L-15,-11C-17,-7 -18,-2 -20,2Z' },
  part: { front: 'M-20,3C-25,-24 -10,-31 2,-29C18,-30 24,-16 20,3C18,-3 17,-7 16,-10C9,-12 1,-15 -5,-20C-8,-13 -14,-9 -17,-7C-18,-4 -19,0 -20,3Z' },
  bob: { back: 'M-23,-4C-26,-34 26,-34 23,-4L24,14C23,21 15,21 12,16L-12,16C-15,21 -23,21 -24,14Z', front: 'M-20,3C-24,-30 24,-30 20,3C18,-4 16,-9 13,-13C4,-9 -8,-9 -13,-13C-16,-9 -18,-4 -20,3Z' },
  long: { back: 'M-23,-4C-26,-34 26,-34 23,-4L26,36C20,42 10,41 8,34L-8,34C-10,41 -20,42 -26,36Z', front: 'M-20,5C-24,-30 24,-30 20,5C19,-3 16,-9 9,-16C3,-10 -9,-7 -16,-7C-18,-3 -19,1 -20,5Z' },
  pony: { back: 'M12,-20C28,-30 40,-14 34,4C33,14 27,20 25,22C26,10 22,0 14,-6Z', front: 'M-20,3C-24,-30 24,-30 20,3C19,-3 17,-8 13,-13C4,-12 -4,-14 -8,-18C-10,-12 -15,-8 -17,-6C-18,-3 -19,0 -20,3Z' },
  pigtails: { back: 'M-14,-14C-34,-22 -40,-2 -34,14C-30,20 -26,18 -25,14C-25,4 -22,-2 -14,-6ZM14,-14C34,-22 40,-2 34,14C30,20 26,18 25,14C25,4 22,-2 14,-6Z', front: 'M-20,3C-24,-30 24,-30 20,3C18,-4 16,-9 12,-14C6,-10 2,-12 0,-16C-2,-12 -6,-10 -12,-14C-16,-9 -18,-4 -20,3Z' },
  bun: { back: 'M-10,-24C-14,-40 14,-40 10,-24Z', front: 'M-20,3C-24,-31 24,-31 20,3C19,-4 16,-9 10,-14C3,-19 -3,-19 -10,-14C-16,-9 -19,-4 -20,3Z' },
  curly: { front: 'M-20,2C-27,-2 -26,-10 -22,-12C-26,-20 -18,-26 -14,-24C-12,-32 -2,-32 1,-28C6,-34 16,-30 16,-24C24,-24 26,-15 22,-11C27,-7 24,0 20,2C18,-2 18,-6 16,-9C12,-6 8,-8 7,-11C3,-7 -3,-8 -4,-11C-8,-7 -13,-8 -15,-10C-17,-6 -18,-2 -20,2Z' },
  thin: { front: 'M-20,5C-25,-6 -22,-16 -17,-18C-16,-12 -16,-6 -18,0ZM20,5C25,-6 22,-16 17,-18C16,-12 16,-6 18,0ZM-18.5,-15C-12,-27 12,-27 18.5,-15C10,-23 -10,-23 -18.5,-15Z' },
}

const FACES = {
  happy: ['open', 'soft', 'smile'], laugh: ['arc', 'up', 'grin'], cheer: ['open', 'up', 'grin'], talk: ['open', 'soft', 'talk'],
  sad: ['open', 'sad', 'frown'], worried: ['open', 'sad', 'wave'], shock: ['wide', 'up', 'o'], stern: ['open', 'angry', 'flat'],
  sleep: ['shut', 'soft', 'small'], focus: ['down', 'soft', 'flat'], determined: ['open', 'angry', 'smile'], tired: ['half', 'sad', 'flat'],
  dizzy: ['swirl', 'sad', 'wave'], shout: ['open', 'angry', 'grin'], calm: ['down', 'soft', 'smile'],
}
function face(name, lk, skin) {
  const [eye, brow, mouth] = FACES[name], o = []
  for (const sd of [-1, 1]) {
    const x = sd * 7.4 + lk * 4.5, y = 1
    if (eye === 'open') o.push(ell(x, y, 2.4, 3.3, INK, 0), circ(x + 0.9, y - 1.2, 0.9, '#fff', 0))
    if (eye === 'wide') o.push(ell(x, y, 4.2, 4.8, '#fff', 1.3), circ(x, y, 1.9, INK, 0))
    if (eye === 'half') o.push(ell(x, y + 0.6, 2.4, 2.2, INK, 0), path(`M${x - 3.8},${y - 1.2}h7.6`, 'none', 1.6), path(`M${x - 3},${y + 5}q3,1.8 6,0`, 'none', 0.9))
    if (eye === 'arc') o.push(path(`M${x - 3.4},${y + 1.4}q3.4,-5 6.8,0`, 'none', 1.8))
    if (eye === 'shut' || eye === 'down') o.push(path(`M${x - 3.4},${y}q3.4,3.6 6.8,0`, 'none', 1.8))
    if (eye === 'swirl') o.push(path(`M${x - 3},${y - 3}l6,6M${x + 3},${y - 3}l-6,6`, 'none', 1.8))
    const by = y - 8, up = { soft: 0, up: -2.5, sad: 0, angry: 0.5 }[brow], tilt = { soft: -0.9, up: -0.6, sad: -2.2, angry: 2.4 }[brow]
    o.push(path(`M${x - 3.6},${n1(by + up + (sd < 0 ? -tilt : tilt))}Q${x},${n1(by + up - 1.4)} ${x + 3.6},${n1(by + up + (sd < 0 ? tilt : -tilt))}`, 'none', 1.5))
    o.push(ell(x + sd * 3.6, 8, 3, 1.8, '#e8806f', 0).replace('/>', ' opacity=".45"/>'))
  }
  const m = lk * 5.5
  o.push(path(`M${m - 1.2},6q1.6,1.4 2.6,-.2`, 'none', 1.1))
  o.push({
    smile: path(`M${m - 5},11q5,4.6 10,0`), frown: path(`M${m - 4.5},14q4.5,-4.6 9,0`), flat: path(`M${m - 3.6},12.4h7.2`), small: path(`M${m - 2},12.4q2,1.6 4,0`),
    wave: path(`M${m - 5},13q2.5,-3 5,-.6t5,-.6`), o: ell(m, 13, 3, 3.8, '#7a2a2a', 1.4),
    talk: path(`M${m - 4.4},10.6q4.4,1.4 8.8,0q-.6,6 -4.4,6t-4.4,-6Z`, '#7a2a2a', 1.4), grin: path(`M${m - 6.4},9.8q6.4,2 12.8,0q-1,8 -6.4,8t-6.4,-8Z`, '#7a2a2a', 1.4) + path(`M${m - 5.2},11q5.2,1.4 10.4,0l-.6,1.8q-4.6,1.2 -9.2,0Z`, '#fff', 0),
  }[mouth])
  return o.join('')
}

/** Head centred on (0,0), about 40 wide. Returns [behind the body, in front]. */
export function headParts({ skin = SKIN.tan, hair = 'short', hairCol = '#2a2226', mood = 'happy', look = 0, glasses, cap, hardhat, hijab, stache, band } = {}) {
  const h = HAIR[hair] ?? {}
  const back = hijab ? '' : h.back ? path(h.back, hairCol) : ''
  const f = []
  if (!hijab) f.push(circ(-19, 2, 4.4, skin), circ(19, 2, 4.4, skin))
  f.push(path('M-18.5,-3C-18.5,-23 18.5,-23 18.5,-3C18.5,11 10,21 0,21C-10,21 -18.5,11 -18.5,-3Z', skin))
  f.push(face(mood, look, skin))
  if (stache) f.push(path(`M${look * 5.5 - 6},10.4q3,-3.4 6,-.6q3,-2.8 6,.6q-3,1.6 -6,.2q-3,1.4 -6,-.2Z`, hairCol, 0.8))
  if (hijab) f.push(path('M-16,-4C-16,-20 16,-20 16,-4C16,9 9,18 0,18C-9,18 -16,9 -16,-4ZM-23,-2C-25,-33 25,-33 23,-2C24,12 26,22 21,28C10,35 -10,35 -21,28C-26,22 -24,12 -23,-2Z', hijab, 1.6, 'fill-rule="evenodd"'), path('M-19,14C-10,26 6,27 17,20', 'none', 1.1))
  else if (h.front) f.push(path(h.front, hairCol))
  if (hair === 'pony' && !hijab) f.push(circ(17, -16, 3.4, band ?? '#c0392b', 1.2))
  if (hair === 'pigtails') f.push(circ(-17, -10, 3.2, band ?? '#c0392b', 1.2), circ(17, -10, 3.2, band ?? '#c0392b', 1.2))
  if (glasses) { const k = look * 4.5; f.push(circ(-7.6 + k, 1.4, 5.8, 'rgba(255,255,255,.28)', 1.5), circ(7.6 + k, 1.4, 5.8, 'rgba(255,255,255,.28)', 1.5), path(`M${-1.8 + k},1q1.8,-1.4 3.6,0`, 'none', 1.5)) }
  if (cap) f.push(path('M-20,-9C-22,-32 22,-32 20,-9C10,-14 -10,-14 -20,-9Z', cap), path(`M${look < 0 ? 6 : -6},-12C${look < 0 ? '-8,-17 -26,-14 -31,-8C-22,-8 -10,-8' : '8,-17 26,-14 31,-8C22,-8 10,-8'} ${look < 0 ? 6 : -6},-12Z`, cap))
  if (hardhat) f.push(path('M-21,-9C-21,-34 21,-34 21,-9Z', hardhat), path('M-26,-9H26', 'none', 4.4), stroke('M-25.4,-9H25.4', hardhat, 2.2), path('M-5,-27V-12M5,-27V-12', 'none', 1.2))
  return [back, f.join('')]
}

/**
 * Whole figure, 128 tall at s=1, feet on (x,y).
 * hands / feet: targets relative to the feet origin, [[left],[right]] as seen on screen.
 * hold: [left, right] prop markup drawn at the hand, under the fingers.
 * crop: draw from the hips up (for people behind desks and tables).
 */
export function person(x, y, o = {}) {
  const { s = 1, flip = false, lean = 0, skin = SKIN.tan, top = '#ffffff', trim, bottom = '#34406b', wear = 'pants', sleeve = 'short', lace, tie, bib, apron,
    hands = [[-22, -42], [22, -42]], feet = [[-8, 0], [8, 0]], elbows = [], knees = [], hold = ['', ''], armsBack = [false, false], shoe = '#2f2a33',
    crop = false, headTilt = 0, headAt = [0, -103], shadow = !crop, sockOnly } = o
  const [hb, hf] = headParts(o)
  const arm = i => {
    const sh = [i ? 14.5 : -14.5, -75], h = hands[i], e = joint(sh, h, 18.5, elbows[i], i)
    const cuff = mix(sh, e, 0.85)
    const all = poly(sh, e, h)
    const inner = sleeve === 'long' ? stroke(poly(sh, e, mix(e, h, 0.86)), top, 8.6)
      : stroke(all, skin, 7.2) + stroke(poly(sh, cuff), INK, 11.4, 'butt') + stroke(poly(sh, cuff), INK, 11.4) .replace('round"', 'butt"') + stroke(poly(sh, mix(sh, cuff, 0.9)), top, 8.8)
    const hs = o.handScale ?? 1
    return stroke(all, INK, sleeve === 'long' ? 11.6 : 10.2) + (sleeve === 'long' ? stroke(all, skin, 7) : '') + inner + g(h[0], h[1], hold[i] || '') + circ(h[0], h[1], 4.8 * hs, skin, 1.5)
  }
  const leg = i => {
    const hip = [i ? 7 : -7, -43], f = [feet[i][0], feet[i][1] - 5], k = joint(hip, f, 19.2, knees[i] ?? (i ? 'right' : 'left'), i), all = poly(hip, k, f)
    const dir = o.toes?.[i] ?? (i ? 1 : -1)
    const pants = wear === 'pants'
    const shorts = wear === 'shorts'
    const sx = feet[i][0], sy = feet[i][1]
    const shoeArt = sockOnly === i ? path(`M${sx - 5 * dir},${sy - 7}L${sx - 5 * dir},${sy - 1}Q${sx - 5 * dir},${sy} ${sx},${sy}H${sx + 6 * dir}Q${sx + 9 * dir},${sy - 5} ${sx + 4 * dir},${sy - 8}Z`, '#ffffff')
      : path(`M${sx - 5.5 * dir},${sy - 7}L${sx - 6 * dir},${sy}H${sx + 10 * dir}Q${sx + 11 * dir},${sy - 5} ${sx + 4.5 * dir},${sy - 8}Z`, shoe)
    return stroke(all, INK, pants ? 14.4 : 11) + stroke(all, pants ? bottom : skin, pants ? 11.4 : 8) + (pants ? '' : stroke(poly(mix(k, f, 0.55), f), '#ffffff', 8, 'butt'))
      + (shorts ? stroke(poly(hip, mix(hip, k, 0.95)), INK, 16.4, 'butt') + stroke(poly(hip, mix(hip, k, 0.86)), bottom, 13.4, 'butt') : '') + shoeArt
  }
  const torso = path('M-13,-83C-18,-82 -20,-78 -19.5,-73L-16.5,-41H16.5L19.5,-73C20,-78 18,-82 13,-83Z', top)
  const skirt = wear === 'skirt' ? path('M-16.5,-44L-22,-20Q0,-15 22,-20L16.5,-44Z', bottom) + path('M-8,-41L-10.5,-18.5M0,-41V-17.5M8,-41L10.5,-18.5', 'none', 1) : ''
  const dress = wear === 'long' ? path('M-16.5,-44L-20,-6Q0,-2 20,-6L16.5,-44Z', bottom) : ''
  const neck = path('M-5.5,-88V-81Q0,-75 5.5,-81V-88Z', skin)
  const collar = trim ? path('M-6,-84L-12,-81L-7,-73L0,-79L7,-73L12,-81L6,-84L0,-78Z', trim, 1.3) : ''
  const lac = lace ? path('M-8,-82L0,-58L8,-82', 'none', 0).replace('fill="none"', `fill="none" stroke="${lace}" stroke-width="2.2"`) + rect(-4.5, -59, 9, 11, '#fff', { rx: 1, sw: 1.1 }) + circ(0, -55.5, 1.9, skin, 0) + line(-2.6, -51, 2.6, -51, '#8a8492', 1) : ''
  const ti = tie ? path('M0,-79L-4,-75L0,-71L4,-75ZM0,-71L-4,-54L0,-49L4,-54Z', tie, 1.2) : ''
  const bi = bib ? rect(-11, -72, 22, 20, '#fff', { rx: 1.5, sw: 1.2 }) + `<text x="0" y="-57" font-size="14" font-weight="800" text-anchor="middle">${bib}</text>` : ''
  const ap = apron ? path('M-9,-76H9L11,-60H15.5L17,-30Q0,-26 -17,-30L-15.5,-60H-11Z', apron) : ''
  const body = `${shadow ? ell(0, 0, 25, 4, 'rgba(43,36,48,.16)', 0) : ''}
    <g transform="rotate(${lean} 0 ${crop ? -42 : -20})">${g(headAt[0], headAt[1], hb, { r: headTilt })}${armsBack[0] ? arm(0) : ''}${armsBack[1] ? arm(1) : ''}
    ${crop ? '' : (wear === 'long' ? leg(0) + leg(1) + dress : leg(0) + leg(1))}${neck}${skirt && !crop ? skirt : ''}${torso}${neck.replace('M-5.5,-88V-81', 'M-5.5,-87V-81')}${collar}${ti}${lac}${bi}${ap}
    ${o.over ?? ''}${g(headAt[0], headAt[1], hf, { r: headTilt })}${armsBack[0] ? '' : arm(0)}${armsBack[1] ? '' : arm(1)}</g>`
  return g(x, y, body, { s, flip })
}
/** Uniform presets: Philippine high school white tops, dark bottoms, ID lace. */
export const boy = { top: '#ffffff', trim: '#ffffff', bottom: '#33406e', wear: 'pants', lace: '#800000' }
export const girl = { top: '#ffffff', trim: '#33406e', bottom: '#33406e', wear: 'skirt', tie: '#800000' }
export const avatar = (o, bg) => `<svg viewBox="-30 -36 60 60"><defs><clipPath id="av"><circle cx="0" cy="-6" r="29.5"/></clipPath></defs><g clip-path="url(#av)"><rect x="-30" y="-36" width="60" height="60" fill="${bg}"/>${(() => { const [b, f] = headParts(o); return g(0, 0, `${b}${path('M-26,30C-24,20 -12,18 0,18S24,20 26,30Z', o.top ?? '#fff')}${path('M-5.5,14V20Q0,26 5.5,20V14Z', o.skin ?? SKIN.tan)}${f}`, { s: 0.84 }) })()}</g></svg>`

// ---------- props (bottom-centred at 0,0 unless noted) ----------
export const P = {
  desk: (w = 90, h = 34, col = '#c98f55') => rect(-w / 2 + 5, -h + 6, 6, h - 6, '#9c6a3a') + rect(w / 2 - 11, -h + 6, 6, h - 6, '#9c6a3a') + rect(-w / 2, -h, w, 8, col),
  counter: (w = 100, h = 40, col = '#c98f55', front = '#e2b57f') => rect(-w / 2 + 3, -h + 6, w - 6, h - 6, front) + rect(-w / 2, -h, w, 8, col),
  books: (cols = ['#b23a48', '#2f6690', '#e0a030']) => cols.map((c, i) => g((i % 2) * 2 - 1, -i * 7, rect(-15, -7, 30, 7, c, { rx: 1.5 }) + rect(-13, -5.4, 24, 3.4, '#fff', { rx: 0, sw: 0 }))).join(''),
  openBook: () => path('M0,-2C-8,-8 -18,-8 -24,-5V-17C-18,-20 -8,-20 0,-14C8,-20 18,-20 24,-17V-5C18,-8 8,-8 0,-2Z', '#fff') + path('M0,-14V-2', 'none', 1.2) + scribble(-20, -14, 14, 2, 4) + scribble(6, -14, 14, 2, 4),
  paper: (w = 22, h = 28) => rect(-w / 2, -h, w, h, '#fff', { rx: 1 }) + scribble(-w / 2 + 4, -h + 7, w - 8, Math.floor((h - 9) / 5)),
  notebook: (col = '#2f6690') => rect(-12, -30, 24, 30, col) + rect(-8, -25, 16, 9, '#fff', { rx: 1, sw: 1 }) + line(-12, -30, -12, 0),
  mug: (col = '#d1495b') => path('M8,-11q8,0 6,6q-2,3 -7,2', 'none', 2.2) + path('M-8,-14H8V-3Q8,0 5,0H-5Q-8,0 -8,-3Z', col) + path('M-3,-18q-3,-4 0,-7t0,-7M4,-18q-3,-4 0,-7t0,-7', 'none', 1.2, 'opacity=".55"'),
  lamp: () => path('M-10,0H10', 'none', 4) + path('M0,-1L-6,-20L6,-36', 'none', 2.6) + path('M-3,-42L14,-32L6,-20C-2,-22 -10,-32 -3,-42Z', '#e0a030') ,
  clock: (h, m, r = 15) => { const a = (t, l) => [n1(Math.sin(t * 2 * Math.PI) * l), n1(-Math.cos(t * 2 * Math.PI) * l)]; const [hx, hy] = a((h % 12 + m / 60) / 12, r * 0.5), [mx, my] = a(m / 60, r * 0.76)
    return circ(0, 0, r, '#fff', 2) + Array.from({ length: 12 }, (_, i) => { const [x, y] = a(i / 12, r * 0.84); return circ(x, y, i % 3 ? 0.6 : 1.1, INK, 0) }).join('') + path(`M0,0L${hx},${hy}`, 'none', 2.4) + path(`M0,0L${mx},${my}`, 'none', 1.6) + circ(0, 0, 1.5, INK, 0) },
  alarm: (h, m) => path('M-9,-3L-12,2M9,-3L12,2', 'none', 2.4) + circ(-9, -28, 5, '#d1495b') + circ(9, -28, 5, '#d1495b') + circ(0, -14, 15, '#d1495b') + g(0, -14, P.clock(h, m, 11.5)),
  board: (w, h, inner = '') => rect(-w / 2, -h, w, h, '#2f6b52', { rx: 2, sw: 1.6 }) + `<rect x="${-w / 2 + 1}" y="${-h + 1}" width="${w - 2}" height="${h - 2}" rx="2" fill="none" stroke="#b57b43" stroke-width="4"/>` + inner,
  sheet: (w, h, inner = '', fill = '#fff') => rect(-w / 2, -h, w, h, fill, { rx: 1.5 }) + inner,
  tack: () => circ(0, 0, 2.6, '#d1495b', 1),
  window: (w = 44, h = 50, sky = '#bfe3f5', extra = '') => rect(-w / 2, -h, w, h, sky, { sw: 0 }) + extra + `<rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" fill="none" stroke="#8d6748" stroke-width="4"/>` + line(0, -h, 0, 0, '#8d6748', 2.6) + line(-w / 2, -h / 2, w / 2, -h / 2, '#8d6748', 2.6),
  moon: () => path('M4,-9A9,9 0 1 0 9,4A7.5,7.5 0 0 1 4,-9Z', '#f8e7a0', 0),
  plant: () => path('M0,-18C-10,-22 -16,-34 -12,-42C-4,-38 0,-30 0,-18C2,-32 8,-42 16,-42C16,-32 8,-22 0,-18Z', '#4c9a5b') + path('M-10,-18H10L7,0H-7Z', '#c8693f'),
  phone: (glow = '#9fd3f2') => rect(-6, -20, 12, 21, '#2b2430', { rx: 2.4, sw: 1 }) + rect(-4.4, -17.6, 8.8, 15.4, glow, { rx: 1, sw: 0 }),
  laptop: (screen = '') => rect(-22, -30, 44, 28, '#2b2430', { rx: 3 }) + rect(-19, -27, 38, 22, '#eaf4fb', { rx: 1, sw: 0 }) + screen + path('M-28,0H28L23,-4H-23Z', '#b9bcc8'),
  box: (w = 46, h = 32, label = '', col = '#d9a566') => path(`M${-w / 2},${-h}L${-w / 2 + 6},${-h - 8}H${w / 2 - 6}L${w / 2},${-h}Z`, '#a87541') + rect(-w / 2, -h, w, h, col, { rx: 1 }) + (label ? txt(0, -h / 2 + 5, label) : ''),
  shutBox: (w = 46, h = 26, label = '', col = '#7fa7c9') => rect(-w / 2, -h, w, h, col, { rx: 2 }) + rect(-w / 2 - 2, -h - 6, w + 4, 8, col) + (label ? txt(0, -h / 2 + 6, label) : ''),
  can: (col = '#d1495b') => rect(-6, -15, 12, 15, '#c9ccd6', { rx: 2, sw: 1.3 }) + rect(-6, -12, 12, 9, col, { rx: 0, sw: 1.1 }),
  trophy: () => path('M-11,-36C-24,-36 -22,-18 -8,-20M11,-36C24,-36 22,-18 8,-20', 'none', 2.6) + path('M-12,-40H12C12,-26 9,-17 0,-16C-9,-17 -12,-26 -12,-40Z', '#f2b632') + rect(-2.5, -17, 5, 8, '#d99a1c', { sw: 1.3 }) + rect(-10, -9, 20, 9, '#7a4a2a') + path('M-6,-36Q-6,-27 -3,-23', 'none', 0).replace('fill="none"', 'fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"'),
  ball: (r = 9) => circ(0, -r, r, '#e07b2f') + path(`M${-r},${-r}H${r}M0,${-2 * r}V0M${-r * 0.7},${-r * 1.7}Q0,${-r} ${-r * 0.7},${-r * 0.3}M${r * 0.7},${-r * 1.7}Q0,${-r} ${r * 0.7},${-r * 0.3}`, 'none', 1.1),
  hoop: () => rect(-22, -34, 44, 30, '#fff') + rect(-9, -20, 18, 13, 'none', { sw: 1.6, extra: 'style="stroke:#d1495b"' }) + path('M-12,-4H12', 'none', 4.4) + stroke('M-12,-4H12', '#e2572f', 2.6) + path('M-11,-2L-7,16H7L11,-2M-5,-2L-2,16M5,-2L2,16M-9,6H9', 'none', 1),
  cat: (mood = 'happy') => path('M16,-4C28,-4 30,-18 24,-24', 'none', 6.4) + stroke('M16,-4C28,-4 30,-18 24,-24', '#f0a04b', 3.6) + path('M-12,0C-16,-18 -8,-26 2,-26C14,-26 20,-14 17,0Z', '#f0a04b') + ell(1, -6, 8, 6, '#fbe3c3', 0) + path('M-16,-44L-14,-56L-5,-50H7L16,-56L18,-44C20,-30 10,-24 1,-24C-8,-24 -18,-30 -16,-44Z', '#f0a04b') + path('M-3,-50V-45M1,-50V-44M5,-50V-45', 'none', 1.2)
    + (mood === 'happy' ? path('M-9,-38q3,-4 6,0M5,-38q3,-4 6,0', 'none', 1.6) : ell(-6, -38, 1.9, 2.6, INK, 0) + ell(8, -38, 1.9, 2.6, INK, 0)) + path('M-1,-34H3L1,-32Z', '#d1495b', 0.8) + path('M-3,-29.6q2,1.8 4,-1.6q2,3.4 4,1.6M-10,-33l-9,-2M-10,-31l-9,1M12,-33l9,-2M12,-31l9,1', 'none', 1),
  bowl: () => path('M-13,-9H13L9,0H-9Z', '#2f86a6'),
  robot: (mood = 'ok') => circ(-10, -5, 5.5, '#3c3844') + circ(10, -5, 5.5, '#3c3844') + rect(-16, -26, 32, 18, '#5aa9c9', { rx: 4 }) + rect(-11, -46, 22, 18, '#a9d6e5', { rx: 4 }) + line(0, -46, 0, -53) + circ(0, -55, 2.6, '#d1495b', 1.2) + rect(-3, -29, 6, 4, '#c9ccd6', { sw: 1 })
    + (mood === 'ok' ? circ(-4.5, -39, 2, INK, 0) + circ(4.5, -39, 2, INK, 0) + path('M-4,-33.6q4,3 8,0', 'none', 1.3) : path('M-7,-41l4,4M-3,-41l-4,4M3,-41l4,4M7,-41l-4,4M-4,-32.4q4,-3 8,0', 'none', 1.3)),
  wrench: () => path('M-2,0V-16C-7,-18 -7,-25 -3,-27V-21H3V-27C7,-25 7,-18 2,-16V0Z', '#b9bcc8', 1.3),
  wateringCan: () => path('M12,-16L25,-24M23,-28L28,-20', 'none', 3) + path('M-12,-16C-24,-18 -22,-2 -12,-4', 'none', 2.4) + path('M-12,-20H12V0H-12Z', '#5aa9c9') + path('M-7,-20Q0,-30 8,-20', 'none', 2.2),
  drops: (k = 5) => Array.from({ length: k }, (_, i) => path(`M${i * 5 - k * 2},${(i % 2) * 7}q-2.4,4.4 0,5.4q2.4,-1 0,-5.4Z`, '#3d8fc4', 0)).join(''),
  bed: (w = 130, blanket = '#7fa7c9') => rect(-w / 2, -44, 7, 44, '#9c6a3a') + rect(w / 2 - 7, -30, 7, 30, '#9c6a3a') + rect(-w / 2 + 5, -22, w - 10, 14, '#fff') + path(`M${-w / 2 + 44},-24H${w / 2 - 7}V-7H${-w / 2 + 44}Z`, blanket) + rect(-w / 2 + 9, -31, 32, 11, '#fdf6e9', { rx: 5 }),
  smoke: () => path('M-8,0C-20,-4 -14,-18 -6,-16C-10,-28 6,-32 8,-22C20,-24 20,-8 10,-8C12,2 -4,4 -8,0Z', '#8d8794', 1.3, 'opacity=".9"'),
  bibingka: (burnt = false) => ell(0, -4, 20, 6, '#4c9a5b') + ell(0, -7, 16, 5.4, burnt ? '#3a2c26' : '#f2c14e') + (burnt ? ell(-4, -8, 4, 1.6, '#1f1714', 0) + ell(6, -6, 4, 1.4, '#1f1714', 0) : ell(-5, -8, 3.4, 1.5, '#fff', 0) + ell(4, -6, 3.4, 1.5, '#fff', 0) + ell(6, -9, 2.6, 1.2, '#d98e2b', 0)),
  parol: (r = 18, col = '#d1495b') => { const p = (k, q) => [n1(Math.sin(k * Math.PI / 5) * q), n1(-Math.cos(k * Math.PI / 5) * q)]; const star = Array.from({ length: 10 }, (_, i) => p(i, i % 2 ? r * 0.45 : r)); return circ(0, 0, r * 1.02, 'none', 2) + path(poly(...star) + 'Z', col) + star.filter((_, i) => i % 2 === 0).map((q, i) => path(`M0,0L${q}`, 'none', 1)).join('') + circ(0, 0, r * 0.26, '#f2c14e') + path(`M${n1(p(4, r)[0])},${n1(p(4, r)[1])}l-2,${r * 0.7}m5,-1l-3,1M${n1(p(6, r)[0])},${n1(p(6, r)[1])}l2,${r * 0.7}m-5,-1l3,1`, 'none', 1.4) },
  cup: (label, h, wilt = false) => { const top = -26; const stem = wilt ? `M0,${top}C0,${top - h} 10,${top - h} 13,${top - h * 0.4}` : `M0,${top}C-2,${top - h * 0.5} 2,${top - h * 0.7} 0,${top - h}`
    const col = wilt ? '#a8862f' : '#3f8f4e'
    return (h ? path(stem, 'none', 4.4) + stroke(stem, col, 2.4) + (wilt ? path(`M13,${top - h * 0.4}q-7,2 -7,8q7,0 7,-8ZM3,${top - h * 0.8}q-9,-2 -11,5q8,3 11,-5Z`, col, 1.2)
      : [0.45, 0.75, 1].map((t, i) => path(`M0,${n1(top - h * t)}q${i % 2 ? 6 : -6},-9 ${i % 2 ? 14 : -14},-5q${i % 2 ? -3 : 3},8 ${i % 2 ? -14 : 14},5Z`, col, 1.2)).join('') + path(`M0,${n1(top - h)}q3,-10 11,-9q-1,9 -11,9Z`, col, 1.2)) : '')
      + path('M-13,-26H13L10,0H-10Z', '#fff') + path('M-13,-26H13L12.4,-20H-12.4Z', '#7a4a2a', 1.2) + txt(0, -5, label, { size: 14 }) },
  mega: () => path('M-6,-4L16,-14V8L-6,2Z', '#d1495b') + rect(-13, -5, 8, 8, '#fff') + path('M-8,3L-6,11', 'none', 3) + path('M21,-10l6,-4M22,-3h7M21,4l6,4', 'none', 1.6),
  guitar: () => path('M-4,-34H4V-66H-4Z', '#7a4a2a') + rect(-6, -76, 12, 11, '#5a3520') + path('M0,-38C10,-38 11,-28 8,-22C16,-16 14,0 0,0C-14,0 -16,-16 -8,-22C-11,-28 -10,-38 0,-38Z', '#e07b2f') + circ(0, -20, 4, '#5a3520', 1.2) + path('M-1.4,-66V-8M1.4,-66V-8', 'none', 0.7) + line(-6, -8, 6, -8, INK, 2.4),
  mic: (h = 70) => path(`M0,0V${-h}M-9,0H9`, 'none', 2.6) + ell(0, -h - 4, 4.6, 6, '#6a6572'),
  tree: (s = 1) => g(0, 0, path('M-5,0C-3,-14 -4,-24 -3,-32H4C4,-22 5,-12 7,0Z', '#8d6748') + path('M-24,-34C-34,-44 -24,-60 -14,-58C-10,-74 14,-74 16,-58C30,-58 34,-42 22,-34C14,-26 -14,-26 -24,-34Z', '#4c9a5b') + path('M-12,-44q4,5 9,2M6,-52q5,4 9,0', 'none', 1.1), { s }),
  pine: (s = 1, col = '#2f6b52') => g(0, 0, rect(-3, -12, 6, 12, '#7a5a3a', { sw: 1.3 }) + path('M0,-74L13,-50H7L18,-30H10L22,-10H-22L-10,-30H-18L-7,-50H-13Z', col), { s }),
  bush: (w = 40, col = '#4c9a5b') => path(`M${-w / 2},0C${-w / 2 - 6},-12 ${-w / 4},-20 ${-w / 6},-14C0,-24 ${w / 4},-20 ${w / 4},-12C${w / 2 + 6},-14 ${w / 2 + 4},0 ${w / 2},0Z`, col),
  chair: () => path('M-11,0L-9,-20M11,0L9,-20', 'none', 3) + rect(-12, -24, 24, 6, '#c98f55') + rect(8, -52, 5, 30, '#c98f55'),
  score: (a, b, t, { home = 'HOME', guest = 'GUEST' } = {}) => rect(-58, -54, 116, 54, '#26262c', { rx: 5 }) + txt(-34, -38, home, { size: 13, fill: '#fff' }) + txt(32, -38, guest, { size: 13, fill: '#fff' }) + txt(-34, -18, a, { size: 20, fill: '#ffc94d', w: 800 }) + txt(32, -18, b, { size: 20, fill: '#ffc94d', w: 800 }) + (t ? txt(0, -5, t, { size: 14, fill: '#ff8a7a', w: 800 }) : ''),
  bulb: () => path('M-4,-6H4V0H-4Z', '#b9bcc8', 1.3) + path('M-5,-6C-5,-12 -11,-14 -11,-21A11,11 0 0 1 11,-21C11,-14 5,-12 5,-6Z', '#ffe08a') + path('M0,-37V-42M14,-31L18,-35M-14,-31L-18,-35M16,-20H21M-16,-20H-21', 'none', 1.8),
  bench: (w = 90) => rect(-w / 2 + 8, -20, 6, 20, '#9c6a3a') + rect(w / 2 - 14, -20, 6, 20, '#9c6a3a') + rect(-w / 2, -26, w, 7, '#c98f55'),
  cloud: (s = 1, col = '#fff') => g(0, 0, path('M-22,0C-34,-2 -30,-16 -20,-14C-18,-26 0,-28 4,-18C14,-24 26,-14 20,-8C32,-8 30,0 22,0Z', col, 0), { s }),
  mountain: (w, h, col) => path(`M${-w / 2},0L${-w * 0.12},${-h * 0.86}Q0,${-h * 1.06} ${w * 0.1},${-h * 0.84}L${w / 2},0Z`, col, 0),
}
