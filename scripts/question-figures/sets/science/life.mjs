// Charts, chemistry, biology and earth science.
import { W, c, n, range, scale, T, L, P, R, C, E, head, arrow, badge, dot, poly, plot, fig, table } from './kit.mjs'

export function bars(vals) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], Y = scale(0, 10, 246, 44), step = 47
  return fig(280, T(W / 2, 20, 'Screen time per day (hours)', { size: 16, w: 600 }) + range(0, 10, 2).map(v => L(30, Y(v), 364, Y(v), { s: v ? c.grid : c.ink, w: v ? 1 : 1.6 }) + T(24, Y(v) + 4.5, v, { size: 13, a: 'end' })).join('') +
    vals.map((v, i) => { const x = 38 + i * step; return `<rect x="${x}" y="${n(Y(v))}" width="34" height="${n(Y(0) - Y(v))}" fill="${c.blue}"/>` + T(x + 17, Y(v) - 6, v.toFixed(1), { size: 14, w: 600, halo: true }) + T(x + 17, 266, days[i]) }).join(''), ['Screen time per day (hours)', ...days, ...vals.map(v => v.toFixed(1))])
}

export function mungbean() {
  const A = [2, 4, 6.9, 10, 13.1], B = [3, 4, 5, 6, 7], X = scale(1, 5, 58, 300), Y = scale(0, 14, 250, 40), pt = v => v.map((y, i) => [X(i + 1), Y(y)])
  return fig(294, T(W / 2, 20, 'Seedling height per week', { size: 16, w: 600 }) + range(0, 14, 2).map(v => L(40, Y(v), 318, Y(v), { s: v ? c.grid : c.ink, w: v ? 1 : 1.6 }) + T(34, Y(v) + 4.5, v, { size: 13, a: 'end' })).join('') + range(1, 5).map(w => L(X(w), 250, X(w), 255) + T(X(w), 270, w)).join('') +
    P(poly(pt(B)), { s: c.blue, w: 3, dash: '7 5', cap: 'butt' }) + pt(B).map(([x, y]) => R(x - 5, y - 5, 10, 10, { f: c.blue, s: '#fff' })).join('') + P(poly(pt(A)), { s: c.maroon, w: 3 }) + pt(A).map(([x, y]) => dot(x, y, 6)).join('') +
    T(310, Y(13.1) + 5, 'Setup A', { a: 'start', size: 15, w: 600 }) + T(310, Y(7) + 5, 'Setup B', { a: 'start', size: 15, w: 600 }) + T(179, 290, 'Week') + T(10, 145, 'Height (cm)', { rot: -90 }), ['Setup A', 'Setup B', 'Week', 'Height (cm)', '1', '2', '3', '4', '5'])
}

/** Solubility curve through (temp, mass); the grid is chosen so that point is a labelled crossing. */
export function solubility(temp, mass) {
  const [ys, ym] = { 48: [12, 0], 18: [6, 0], 60: [20, 0], 45: [15, 0], 24: [6, 0], 30: [10, 0] }[mass], xs = temp % 10 ? 25 : 10
  const g = t => 0.22 + 0.78 * (t / 100) ** 1.6, m = t => mass * g(t) / g(temp), top = Math.ceil((m(100) + 0.01) / ys) * ys, X = scale(0, 100, 54, 350), Y = scale(0, top, 262, 34)
  return fig(306, T(W / 2, 18, 'Solubility in 300 cm³ of water', { size: 16, w: 600 }) + range(0, 100, xs).map(t => L(X(t), 262, X(t), 34, { s: c.line, w: 1 }) + T(X(t), 280, t, { size: 13 })).join('') +
    range(0, top, ys).map(v => L(54, Y(v), 350, Y(v), { s: c.line, w: 1 }) + T(48, Y(v) + 4.5, v, { size: 13, a: 'end' })).join('') + L(54, 262, 350, 262, { w: 1.8 }) + L(54, 262, 54, 34, { w: 1.8 }) +
    P(plot(m, 0, 100, X, Y), { s: c.maroon, w: 2.5 }) + T(202, 302, 'Temperature (°C)') + T(12, 148, 'Mass dissolved (g)', { rot: -90 }), ['300 cm³ of water', String(temp), String(mass), 'Temperature (°C)', 'Mass dissolved (g)'])
}

export const reaction = (w, z) => table('W + Z → WZ', ['Substance', 'Mass before reaction (g)', 'Mass after reaction (g)'], [['W', w, 0], ['Z', z, 0], ['WZ', 0, w + z]])

export function electrolysis() {
  const ion = (x, y, t, dir, f) => C(x, y, 17, { f, sw: 1.6 }) + T(x, y + 5, t, { size: 14, w: 700 }) + arrow(x + dir * 19, y, x + dir * 44, y, { w: 2, size: 9 }), na = '#fbe3c0', cl = '#d3ecd8'
  return fig(318, `<rect x="44" y="136" width="280" height="150" fill="${c.water}"/>` + L(44, 136, 324, 136, { s: c.blue }) + P('M38 96L44 104V278Q44 286 52 286H316Q324 286 324 278V104L330 96', { w: 2.4 }) +
    P('M156 34H76V92M212 34H292V92', { w: 2.4 }) + R(150, 18, 62, 32, { f: '#f6e3b4', r: 4 }) + R(212, 27, 6, 14, { f: c.muted }) + T(163, 40, '−', { size: 18, w: 700 }) + T(200, 40, '+', { size: 18, w: 700 }) + T(184, 68, 'battery', { size: 14 }) +
    R(68, 90, 16, 166, { f: '#d6d6db' }) + R(284, 90, 16, 166, { f: '#d6d6db' }) + T(76, 124, '−', { size: 18, w: 700 }) + T(292, 124, '+', { size: 18, w: 700 }) + T(92, 98, 'negative', { a: 'start' }) + T(92, 115, 'electrode', { a: 'start' }) + T(276, 98, 'positive', { a: 'end' }) + T(276, 115, 'electrode', { a: 'end' }) +
    ion(154, 166, 'Na⁺', -1, na) + ion(214, 166, 'Cl⁻', 1, cl) + ion(168, 212, 'Na⁺', -1, na) + ion(228, 212, 'Cl⁻', 1, cl) + ion(142, 256, 'Na⁺', -1, na) + ion(204, 256, 'Cl⁻', 1, cl) + T(184, 308, 'sodium chloride (NaCl) in water', { size: 14 }), ['Na⁺', 'Cl⁻', 'negative', 'positive', 'electrode', 'battery'])
}

const G = '#6aa84f', DG = '#2f6b2a'
export const icons = {
  rice: P('M0 26C-2 6 -4 -8 -12 -24M0 26C0 6 2 -10 4 -28M0 26C3 8 8 -2 20 -16M0 26C-6 10 -14 4 -24 0M0 26C6 14 14 10 24 8', { s: DG, w: 2.4 }) + [[-12, -24, -60], [-16, -18, -70], [-9, -17, -30], [4, -28, 80], [0, -22, 60], [7, -21, 110], [20, -16, 40], [15, -14, 10], [20, -9, 70]].map(([x, y, r]) => E(x, y, 4.5, 2.3, { f: '#e3b341', s: '#8a6412', sw: 0.8, rot: r })).join(''),
  grasshopper: P('M-24 6Q-8 -6 20 -6Q28 -6 28 2Q27 8 18 8H-14Q-22 9 -24 6Z', { f: G, s: DG }) + P('M-22 4Q-6 -8 12 -5L-6 4Z', { f: '#8fc774', s: DG, w: 1.2 }) + P('M6 6L-8 -14L-18 20H-24', { s: DG, w: 3 }) + P('M12 8L8 20H4M20 8L22 20H27', { s: DG, w: 2 }) + P('M25 -4Q30 -16 40 -18M22 -5Q24 -18 32 -24', { s: DG, w: 1.4 }) + C(23, -1, 1.8, { f: c.ink, s: 'none' }),
  mouse: P('M-22 14Q-38 12 -36 -2Q-34 -12 -42 -14', { s: '#a77', w: 2.4 }) + P('M-24 16Q-28 -8 -4 -10Q10 -10 16 -4Q28 0 32 10Q32 15 24 16Z', { f: '#b9a894', s: '#5f5145' }) + C(10, -10, 7.5, { f: '#e6c9bd', s: '#5f5145' }) + C(21, 3, 1.9, { f: c.ink, s: 'none' }) + C(32, 10, 2.2, { f: '#a33', s: 'none' }) + P('M-10 16V20M14 16V20', { s: '#5f5145', w: 3 }),
  frog: P('M-14 12Q-34 6 -28 20H-8M14 12Q34 6 28 20H8', { f: G, s: DG }) + E(0, 6, 19, 15, { f: G, s: DG }) + E(0, 12, 11, 8, { f: '#d9ecc6', s: 'none' }) + C(-10, -10, 7, { f: G, s: DG }) + C(10, -10, 7, { f: G, s: DG }) + C(-10, -11, 3.4, { f: '#fff', s: 'none' }) + C(10, -11, 3.4, { f: '#fff', s: 'none' }) + C(-10, -11, 1.8, { f: c.ink, s: 'none' }) + C(10, -11, 1.8, { f: c.ink, s: 'none' }) + P('M-10 0Q0 6 10 0', { s: DG }),
  hawk: P('M-10 20L-34 28L-28 14Z', { f: '#6b4a2f', s: '#3f2a19' }) + P('M-22 18Q-26 -10 4 -16Q18 -14 14 6Q8 22 -22 18Z', { f: '#8a6240', s: '#3f2a19' }) + P('M-24 16Q-20 -4 0 -6Q2 10 -24 16Z', { f: '#6b4a2f', s: '#3f2a19' }) + C(8, -17, 9, { f: '#a77b52', s: '#3f2a19' }) + P('M15 -21Q25 -20 22 -10Q19 -14 15 -14Z', { f: '#e3b341', s: '#3f2a19', w: 1.2 }) + C(10, -19, 1.9, { f: c.ink, s: 'none' }) + P('M-4 20V27M4 17V27M-8 27H8', { s: '#b8860b', w: 2.2 }),
}
export function foodWeb() {
  const at = { rice: [184, 344, 'rice plant'], grasshopper: [70, 244, 'grasshopper'], frog: [70, 136, 'frog'], mouse: [298, 190, 'field mouse'], hawk: [184, 34, 'hawk'] }, o = { s: c.maroon, w: 2.5 }
  const box = (k, [x, y, t]) => R(x - 58, y - 32, 116, 80, { s: c.line, f: '#fff', r: 10 }) + `<g transform="translate(${x} ${k === 'rice' ? y : y - 3}) scale(${k === 'rice' ? 0.8 : 0.9})">${icons[k]}</g>` + T(x, y + 39, t, { size: 14, w: 600 })
  return fig(424, Object.entries(at).map(([k, v]) => box(k, v)).join('') + arrow(124, 332, 84, 294, o) + arrow(244, 332, 288, 240, o) + arrow(70, 211, 70, 186, o) + arrow(84, 102, 124, 62, o) + arrow(288, 156, 244, 68, o) +
    arrow(84, 412, 120, 412, o) + T(128, 417, 'points from food to eater', { a: 'start', size: 14 }), Object.values(at).map(a => a[2]))
}
export function pyramid(base) {
  const names = ['snakes', 'frogs', 'grasshoppers', 'rice plants'], v = [base / 1000, base / 100, base / 10, base], fmt = x => x.toLocaleString('en-US') + ' kcal', cols = ['#f3d1cf', '#f6e3b4', '#dcebc9', '#bfdcae'], h = 64, hw = y => 46 + y * 0.52
  return fig(4 * h + 40, names.map((t, i) => { const y0 = 8 + i * h, y1 = y0 + h, a = hw(i * h), b = hw((i + 1) * h); return P(`M${n(184 - a)} ${y0}H${n(184 + a)}L${n(184 + b)} ${y1}H${n(184 - b)}Z`, { f: cols[i] }) + T(184, y0 + 28, t, { size: 15, w: 600 }) + T(184, y0 + 49, fmt(v[i]), { size: 16 }) }).join('') + T(184, 4 * h + 32, 'Energy at each level (not drawn to scale)', { size: 13, fill: c.muted }), [...names, ...v.map(fmt)])
}
export function punnett(U, legend) {
  const l = U.toLowerCase(), s = 82, x0 = 112, y0 = 82, g = [U, l], cell = (a, b) => [a, b].sort((p, q) => (p === U ? 0 : 1) - (q === U ? 0 : 1)).join('')
  let b = T(x0 + s, 22, `Parent 1: ${U}${l}`, { size: 16, w: 600 }) + T(20, y0 + s, `Parent 2: ${U}${l}`, { size: 16, w: 600, rot: -90 })
  b += R(x0, y0 - 46, 2 * s, 46, { f: c.wash }) + R(x0 - 46, y0, 46, 2 * s, { f: c.wash }) + L(x0 + s, y0 - 46, x0 + s, y0) + L(x0 - 46, y0 + s, x0, y0 + s)
  g.forEach((a, i) => { b += T(x0 + s * (i + 0.5), y0 - 15, a, { size: 23, w: 700, fill: c.maroon }) + T(x0 - 23, y0 + s * (i + 0.5) + 8, a, { size: 23, w: 700, fill: c.maroon })
    g.forEach((d, j) => { b += R(x0 + s * i, y0 + s * j, s, s) + T(x0 + s * (i + 0.5), y0 + s * (j + 0.5) + 9, cell(a, d), { size: 25 }) }) })
  if (legend) b += legend.map((t, i) => T(x0 + s - 23, y0 + 2 * s + 32 + i * 22, `${[U, l][i]} = ${t}`, { size: 15 })).join('')
  return fig(y0 + 2 * s + (legend ? 64 : 10), b, [`Parent 1: ${U}${l}`, `Parent 2: ${U}${l}`, U + U, U + l, l + l, ...(legend ? legend.map((t, i) => `${[U, l][i]} = ${t}`) : [])])
}

export function cell() {
  const mito = (x, y, r) => E(x, y, 23, 12, { f: '#f2c9a8', s: '#9a4b14', rot: r }) + `<g transform="translate(${x} ${y}) rotate(${r})">${P('M-17 0L-12 -7L-7 6L-1 -8L4 7L10 -7L16 1', { s: '#9a4b14', w: 1.6 })}</g>`
  return fig(292, P('M60 146C52 74 116 30 186 34C262 32 318 74 312 148C314 218 254 264 182 260C108 264 58 220 60 146Z', { f: '#fbf3e6', s: '#9a5a2c', w: 4 }) +
    C(184, 146, 50, { f: '#d9cdea', s: '#5b3d8f', sw: 3 }) + C(196, 138, 15, { f: '#8f72bd', s: 'none' }) + P('M154 150q8 -10 14 0t14 6M160 170q10 -8 18 0t20 -6M160 124q8 -8 14 -2', { s: '#7f62ad', w: 2 }) +
    mito(118, 96, -35) + mito(262, 196, 30) + mito(122, 206, 25) + E(248, 92, 21, 16, { f: '#cfe3f7', s: c.blue }) + E(196, 228, 10, 8, { f: '#cfe3f7', s: c.blue }) +
    [[90, 140], [100, 160], [84, 168], [150, 62], [176, 60], [214, 64], [280, 130], [288, 156], [268, 150], [230, 232], [150, 232], [286, 110], [98, 124]].map(([x, y]) => C(x, y, 2.4, { f: c.muted, s: 'none' })).join('') +
    [['W', 214, 160, 344, 160], ['X', 104, 92, 24, 60], ['Y', 74, 204, 24, 240], ['Z', 256, 88, 344, 60]].map(([k, x1, y1, x2, y2]) => L(x1, y1, x2, y2, { w: 1.6 }) + C(x1, y1, 3, { f: c.ink }) + badge(x2, y2, k)).join('') + T(184, 286, 'animal cell', { size: 15 }), ['W', 'X', 'Y', 'Z', 'animal cell'])
}
/** 2n = 4: two long (maroon) and two short (blue) chromosomes, tracked through every stage. */
export function mitosis() {
  const M = c.maroon, B = c.blue, X = (x, y, k, r, s) => `<g transform="translate(${x} ${y}) rotate(${r})">${P(`M-5 ${-k}Q1 0 -5 ${k}M5 ${-k}Q-1 0 5 ${k}`, { s, w: 4.5 })}${C(0, 0, 2.6, { f: '#fff', s, sw: 1.5 })}</g>`
  const V = (x, y, k, dir, s) => P(`M${x + dir * k} ${y - 6}L${x} ${y}L${x + dir * k} ${y + 6}`, { s, w: 4.5 })
  const spindle = ys => ys.map(y => P(`M-62 0Q0 ${y} 62 0`, { s: '#8e8e93', w: 1 })).join('') + C(-62, 0, 3, { f: c.muted, s: 'none' }) + C(62, 0, 3, { f: c.muted, s: 'none' }), mem = { f: '#fbf3e6', s: '#9a5a2c', sw: 2.5 }
  const stage = {
    W: E(0, 0, 76, 60, mem) + C(0, 0, 42, { f: '#efe8f7', s: '#5b3d8f', sw: 1.8, d: '6 5' }) + X(-16, -14, 13, 35, M) + X(18, 12, 13, -50, M) + X(14, -18, 8, 80, B) + X(-14, 18, 8, 10, B),
    X: E(0, 0, 76, 60, mem) + spindle([-88, -32, 32, 88]) + X(0, -39, 12, 0, M) + X(0, -14, 8, 0, B) + X(0, 9, 8, 0, B) + X(0, 35, 12, 0, M),
    Y: E(0, 0, 80, 56, mem) + spindle([-66, -24, 24, 66]) + [-1, 1].map(d => V(d * 40, -21, 20, -d, M) + V(d * 46, -7, 13, -d, B) + V(d * 46, 7, 13, -d, B) + V(d * 40, 21, 20, -d, M)).join(''),
    Z: P('M0 -26C14 -52 80 -54 82 0C80 54 14 52 0 26C-14 52 -80 54 -82 0C-80 -54 -14 -52 0 -26Z', { f: mem.f, s: mem.s, w: 2.5 }) + [-1, 1].map(d => C(d * 44, 0, 25, { f: '#efe8f7', s: '#5b3d8f', sw: 1.8 }) + P(`M${d * 44 - 14} -8q7 -8 14 0M${d * 44 - 2} 12q7 7 14 -1`, { s: M, w: 3 }) + P(`M${d * 44 + 6} -8q5 4 8 0M${d * 44 - 14} 6q4 4 7 -1`, { s: B, w: 3 })).join(''),
  }
  return fig(330, Object.entries(stage).map(([k, s], i) => { const x = 92 + (i % 2) * 184, y = 68 + Math.floor(i / 2) * 166; return `<g transform="translate(${x} ${y})">${s}</g>` + T(x, y + 86, k, { size: 19, w: 700 }) }).join(''), ['W', 'X', 'Y', 'Z'])
}

export function atmosphere() {
  const alt = [0, 12, 50, 85, 120], Y = scale(0, 120, 320, 34), cols = ['#d8eafa', '#bcd8f2', '#a3c6ea', '#8bb4e0']
  return fig(352, T(292, 22, 'Height above ground', { size: 14, a: 'middle' }) + cols.map((f, i) => `<rect x="4" y="${n(Y(alt[i + 1]))}" width="260" height="${n(Y(alt[i]) - Y(alt[i + 1]))}" fill="${f}"/>` + badge(134, (Y(alt[i]) + Y(alt[i + 1])) / 2, i + 1, { r: 11.5 })).join('') +
    [12, 50, 85].map(a => L(4, Y(a), 278, Y(a), { d: '6 4', w: 1.4 }) + T(284, Y(a) + 5, `about ${a} km`, { a: 'start', size: 15 })).join('') + R(4, 320, 260, 26, { f: '#cdb892', s: 'none' }) + L(4, 320, 278, 320, { w: 2 }) + T(284, 325, '0 km', { a: 'start', size: 15 }) + T(134, 338, "Earth's surface", { size: 14, w: 600 }), ['1', '2', '3', '4', "Earth's surface", '12 km', '50 km', '85 km'])
}
/** Radii in km to scale; only the crust is thickened so it can be seen. */
export function earth() {
  const k = 150 / 6371, x = 156, y = 160, r = { X: 6371 * k, Y: 3480 * k, Z: 1220 * k }
  const lab = [['W', x + 150 * Math.cos(0.95) , y - 150 * Math.sin(0.95), 36], ['X', x + 88, y - 60, 100], ['Y', x + 52, y + 12, 172], ['Z', x + 8, y + 10, 244]]
  return fig(336, C(x, y, r.X, { f: '#e8a87c', s: '#4a3020', sw: 5 }) + C(x, y, r.Y, { f: '#f3c14b', sw: 1.5 }) + C(x, y, r.Z, { f: '#fff1b8', sw: 1.5 }) + lab.map(([t, a, b, ly]) => L(a, b, 326, ly, { w: 1.5 }) + C(a, b, 3.2, { f: c.ink }) + badge(340, ly, t)).join('') + T(x, 332, 'Not drawn to exact scale', { size: 13, fill: c.muted }), ['W', 'X', 'Y', 'Z'])
}
export function moon() {
  const r = 44, lit = { 1: '', 2: `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}Z`, 3: `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${r} ${r} 0 0 1 0 ${-r}Z`, 4: `M0 ${-r}A${r} ${r} 0 0 0 0 ${r}Z` }
  return fig(290, Object.entries(lit).map(([k, d], i) => { const x = 90 + (i % 2) * 188, y = 60 + Math.floor(i / 2) * 144; return R(x - 84, y - 56, 168, 112, { f: '#14161f', s: 'none', r: 10 }) + C(x, y, r, { f: '#2c2f3b', s: '#8e93a5', sw: 1.2 }) + (d ? `<path d="${d}" fill="#f6eed3" transform="translate(${x} ${y})"/>` : '') + T(x, y + 78, k, { size: 19, w: 700 }) }).join(''), ['1', '2', '3', '4'])
}
/** Two plates as an oblique block; only the plate motion differs between the three figures. */
export function plates(kind) {
  const x0 = 6, x1 = 276, xm = 141, y = 108, dx = 84, dy = -72, slab = 48, base = 58, mid = (a, b) => [(a + b) / 2 + dx / 2, y + dy / 2], big = { s: c.maroon, w: 8, size: 24 }
  const top = (a, b, f) => P(`M${a} ${y}H${b}L${b + dx} ${y + dy}H${a + dx}Z`, { f }), ends = [mid(x0, xm), mid(xm, x1)], ux = dx / 111, uy = dy / 111, ln = kind === 'transform' ? 34 : 40
  const dir = { convergent: [[1, 0], [-1, 0]], divergent: [[-1, 0], [1, 0]], transform: [[ux, uy], [-ux, -uy]] }[kind]
  return fig(262, top(x0, xm, '#dcc9a3') + top(xm, x1, '#c9d3b0') + R(x0, y, xm - x0, slab, { f: '#c4ab7d' }) + R(xm, y, x1 - xm, slab, { f: '#aebb8e' }) + R(x0, y + slab, x1 - x0, base, { f: '#f2b48a' }) +
    P(`M${x1} ${y}L${x1 + dx} ${y + dy}V${y + dy + slab}L${x1} ${y + slab}Z`, { f: '#98a67a' }) + P(`M${x1} ${y + slab}L${x1 + dx} ${y + dy + slab}V${y + dy + slab + base}L${x1} ${y + slab + base}Z`, { f: '#dd9a6e' }) + P(`M${xm + dx} ${y + dy}L${xm} ${y}V${y + slab}`, { w: 3.5 }) +
    ends.map(([ex, ey], i) => arrow(ex - dir[i][0] * ln, ey - dir[i][1] * ln, ex + dir[i][0] * ln, ey + dir[i][1] * ln, big)).join('') + T((x0 + xm) / 2, y + 30, 'Plate 1', { size: 16, w: 600 }) + T((xm + x1) / 2, y + 30, 'Plate 2', { size: 16, w: 600 }) + T(xm, y + slab + 35, 'mantle', { size: 15 }) +
    arrow(66, 244, 110, 244, { s: c.maroon, w: 5, size: 15 }) + T(120, 249, 'direction the plate moves', { a: 'start', size: 14 }), ['Plate 1', 'Plate 2', 'mantle', 'direction the plate moves'])
}
export function river() {
  const d = 'M4 66H196A84 84 0 0 1 196 234H4', a = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})">${arrow(-19, 0, 19, 0, { s: c.blue, w: 3, size: 12 })}</g>`, R0 = 84, bend = t => [196 + R0 * Math.cos(t), 150 + R0 * Math.sin(t)]
  const pts = { A: [64, 88, 0, 35], B: [196 + R0 - 24, 150, -24, 6], C: [84, 212, 0, -21], D: [196 + R0 + 24, 150, 26, 6] }
  return fig(300, R(4, 4, 360, 292, { f: '#dcebc9', s: 'none', r: 6 }) + P(d, { s: '#7d8f63', w: 70, cap: 'butt' }) + P(d, { s: '#bcd8f2', w: 64, cap: 'butt' }) + a(36, 66, 0) + a(130, 66, 0) + a(...bend(-Math.PI / 4), 45) + a(...bend(Math.PI / 4), 135) + a(150, 234, 180) + a(40, 234, 180) +
    Object.entries(pts).map(([k, [x, y, tx, ty]]) => dot(x, y, 5.5) + T(x + tx, y + ty, k, { size: 19, w: 700 })).join('') + T(200, 24, 'river channel seen from above', { size: 14 }), ['A', 'B', 'C', 'D'])
}
export function waterCycle() {
  const o = { s: c.maroon, w: 4, size: 15 }, cloud = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${P('M-50 20Q-68 18 -64 2Q-60 -12 -44 -10Q-38 -32 -14 -28Q2 -44 22 -28Q46 -30 48 -8Q66 -6 64 8Q62 20 50 20Z', { f: '#e9eef5', s: c.muted, w: 1.8 })}</g>`
  return fig(330, R(4, 4, 360, 320, { f: '#f4f9fe', s: 'none' }) + C(40, 38, 20, { f: '#f7c948', s: '#b7791f' }) + P('M364 146L330 126L296 154L262 182L206 236L166 262L160 324H364Z', { f: '#b9cf9a', s: '#5f7a3c' }) + `<path d="M4 250H172L160 324H4Z" fill="#9cc6ec"/>` + P('M4 250q14 -7 28 0t28 0t28 0t28 0t28 0t28 0', { s: c.blue, w: 2 }) +
    cloud(268, 58, 1.12) + cloud(150, 62, 0.62) + arrow(76, 240, 76, 168, o) + badge(48, 204, 'P') + arrow(76, 134, 112, 84, o) + badge(68, 98, 'Q') + [236, 262, 288].map(x => arrow(x, 88, x - 10, 134, { s: c.blue, w: 3, size: 12 })).join('') + badge(322, 102, 'R') +
    P('M278 158L256 176L204 226Q188 241 170 246', { s: c.maroon, w: 4 }) + head(156, 250, 164, { s: c.maroon, size: 16 }) + badge(210, 186, 'S') + T(76, 296, 'Ocean', { size: 16, w: 600 }) + T(290, 290, 'Land', { size: 16, w: 600 }), ['P', 'Q', 'R', 'S', 'Ocean', 'Land'])
}
