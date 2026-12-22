import { W, c, n, range, scale, T, L, P, R, C, head, deg, arrow, badge, dot, poly, plot, fig } from './kit.mjs'

/** Velocity-time curve. Rise and fall are smoothsteps, so the steepest rise is exactly at B and the peak at C. */
export function car() {
  const X = scale(0, 11, 40, 356), Y = scale(0, 10, 230, 24), s = u => u * u * (3 - 2 * u)
  const v = t => t <= 6 ? 9 * s(t / 6) : 9 - 6 * s((t - 6) / 4.6)
  const pts = { A: [0.9, -10, -8], B: [3, 16, 10], C: [6, 0, -14], D: [8.3, 17, -4] }
  return fig(262, arrow(40, 230, 364, 230, { w: 1.8 }) + arrow(40, 230, 40, 8, { w: 1.8 }) + T(200, 254, 'Time') + T(20, 120, 'Velocity', { rot: -90 }) +
    P(plot(v, 0, 10.6, X, Y), { s: c.blue, w: 3 }) + Object.entries(pts).map(([k, [t, dx, dy]]) => dot(X(t), Y(v(t))) + T(X(t) + dx, Y(v(t)) + dy, k, { size: 17, w: 700 })).join(''), ['A', 'B', 'C', 'D', 'Time', 'Velocity'])
}

const shapes = {
  flat: () => 0.6, rising_line: u => 0.9 * u, falling_line: u => 0.9 * (1 - u),
  rising_convex: u => 0.9 * u * u, rising_concave: u => 0.9 * (1 - (1 - u) ** 2), falling_curve: u => 0.9 * (1 - u) ** 2,
}
export function fourGraphs(axis, order) {
  const cw = 176, ch = 150
  return fig(ch * 2 + 12, order.map((k, i) => {
    const x = (i % 2) * (cw + 16), y = Math.floor(i / 2) * (ch + 12), X = scale(0, 1, x + 34, x + 158), Y = scale(0, 1, y + 126, y + 34)
    return R(x + 0.5, y + 0.5, cw - 1, ch - 1, { s: c.line, sw: 1, r: 8 }) + T(x + 88, y + 20, `Graph ${'ABCD'[i]}`, { size: 14, w: 700 }) +
      arrow(X(0), Y(0), x + 168, Y(0), { w: 1.6, size: 8 }) + arrow(X(0), Y(0), X(0), y + 28, { w: 1.6, size: 8 }) +
      T(x + 20, y + 42, axis, { i: 1, size: 16 }) + T(x + 160, y + 143, 't', { i: 1, size: 16 }) + P(plot(shapes[k], 0, 1, X, Y, 40), { s: c.blue, w: 3 })
  }).join(''), ['Graph A', 'Graph B', 'Graph C', 'Graph D', axis, 't'])
}

/** Heating curve: melts minute 4-8, boils minute 12-16, trace ends at minute 22. */
export function heat(melt, boil, rate) {
  const end = boil + 20, X = scale(0, 22, 48, 356), Y = scale(0, end + 10, 262, 44)
  const pts = [[0, 0], [4, melt], [8, melt], [12, boil], [16, boil], [22, end]]
  return fig(306, T(W / 2, 20, `Heat supplied at ${rate} calories per minute`, { size: 15, w: 600 }) +
    range(0, 22, 2).map(t => L(X(t), Y(0), X(t), 44, { s: c.grid, w: 1 }) + T(X(t), 280, t, { size: 13 })).join('') +
    range(0, end + 10, 10).map(v => L(48, Y(v), 356, Y(v), { s: c.grid, w: 1 }) + T(42, Y(v) + 4.5, v, { size: 13, a: 'end' })).join('') +
    L(48, 262, 356, 262, { w: 1.8 }) + L(48, 262, 48, 44, { w: 1.8 }) + P(poly(pts.map(([t, v]) => [X(t), Y(v)])), { s: c.maroon, w: 3 }) +
    T(202, 302, 'Time (minutes)') + T(12, 153, 'Temperature (°C)', { rot: -90 }), [`${rate} calories per minute`, String(melt), String(boil), 'Time (minutes)', 'Temperature (°C)', '4', '8', '12', '16', '22'])
}

/** Free-body diagram: arrow lengths share one scale. */
export function fbd(vert, horiz) {
  const k = 150 / Math.max(vert, horiz), b = 36, x = 120, y = 196, f = (dx, dy) => [x + dx * b, y + dy * b, x + dx * b + dx * k * (dx ? horiz : vert), y + dy * b + dy * k * (dy ? vert : horiz)]
  const up = f(0, -1), dn = f(0, 1), rt = f(1, 0), o = v => ({ s: c.maroon, w: 4, size: Math.min(12, 0.62 * v * k) })
  return fig(392, R(x - b, y - b, 2 * b, 2 * b, { f: '#ecd9bd', r: 3 }) + T(x, y + 5, 'box', { size: 15 }) + arrow(...up, o(vert)) + arrow(...dn, o(vert)) + arrow(...rt, o(horiz)) +
    T(x + 12, up[3] + 30, `${vert} N`, { a: 'start', size: 17, w: 600 }) + T(x + 12, dn[3] - 20, `${vert} N`, { a: 'start', size: 17, w: 600 }) + T(rt[2] + 8, y + 6, `${horiz} N`, { a: 'start', size: 17, w: 600 }), [`${vert} N`, `${horiz} N`, 'box'])
}

/** Dimension line with end ticks. */
const dim = (x1, y1, x2, y2) => { const l = Math.hypot(x2 - x1, y2 - y1), ux = (y1 - y2) / l * 6, uy = (x2 - x1) / l * 6
  return arrow(x1, y1, x2, y2, { s: c.muted, w: 1.3, size: 8, both: 1 }) + L(x1 - ux, y1 - uy, x1 + ux, y1 + uy, { s: c.muted, w: 1.3 }) + L(x2 - ux, y2 - uy, x2 + ux, y2 + uy, { s: c.muted, w: 1.3 }) }

/** Incline drawn at its true angle: `len` is the slope length, `h` the rise. */
export function incline(h, len) {
  const base = Math.sqrt(len * len - h * h), px = 290 / base, H = h * px, th = Math.atan2(h, base), x0 = 16, y0 = H + 92, x1 = x0 + 290, y1 = y0 - H
  const at = (d, off) => [x0 + d * Math.cos(th) - off * Math.sin(th), y0 - d * Math.sin(th) - off * Math.cos(th)]
  const a = -th * 180 / Math.PI, S = len * px, m = at(S / 2, 72), [bx, by] = at(96, 0), p1 = at(24, 20), p2 = at(77, 20), pt = at(44, 28)
  return fig(y0 + 34, P(`M${x0} ${y0}L${x1} ${y0}L${x1} ${n(y1)}Z`, { f: '#e7e2d8' }) +
    `<g transform="translate(${n(bx)} ${n(by)}) rotate(${n(a)})">${R(-18, -37, 36, 36, { f: '#ecd9bd', r: 2 })}</g>` + arrow(...p1, ...p2, { s: c.maroon, w: 3.5 }) + T(...pt, 'push', { size: 14, w: 600, rot: a }) +
    dim(...at(0, 62), ...at(S, 62)) + T(...m, `${len} m`, { size: 16, w: 600, rot: a }) + L(...at(0, 6), ...at(0, 52), { s: c.line, w: 1, d: '3 3' }) + L(...at(S, 6), ...at(S, 52), { s: c.line, w: 1, d: '3 3' }) +
    dim(x1 + 14, y0, x1 + 14, y1) + T(x1 + 24, (y0 + y1) / 2 + 5, `${h} m`, { a: 'start', size: 16, w: 600 }) + T(x0 + 145, y0 + 22, 'frictionless incline'), [`${len} m`, `${h} m`, 'frictionless incline', 'push'])
}

/** Lever drawn to scale: load arm on the left, effort arm on the right. */
export function lever(eff, load) {
  const px = 306 / (eff + load), x0 = 32, xf = x0 + load * px, x1 = xf + eff * px, y = 104
  return fig(204, R(x0 - 6, y, x1 - x0 + 12, 9, { f: '#d9b382', r: 2 }) + P(`M${n(xf)} ${y + 9}l-17 32h34Z`, { f: c.line }) + L(8, y + 41, 360, y + 41, { w: 1.5, s: c.muted }) +
    R(x0 - 22, y - 44, 44, 44, { f: '#d6d6db', r: 2 }) + T(x0, y - 17, 'Load', { size: 15, w: 600 }) + arrow(x1, y - 58, x1, y, { s: c.maroon, w: 4 }) + T(x1 + 8, y - 66, 'Effort', { a: 'end', size: 15, w: 600 }) +
    T(xf + 22, y + 32, 'fulcrum', { a: 'start' }) + L(x0, y + 12, x0, y + 74, { s: c.line, w: 1, d: '3 3' }) + L(xf, y + 42, xf, y + 74, { s: c.line, w: 1, d: '3 3' }) + L(x1, y + 12, x1, y + 74, { s: c.line, w: 1, d: '3 3' }) +
    dim(x0, y + 66, xf, y + 66) + dim(xf, y + 66, x1, y + 66) + T((x0 + xf) / 2, y + 90, `${load} m`, { size: 15, w: 600 }) + T((xf + x1) / 2, y + 90, `${eff} m`, { size: 15, w: 600 }), [`${load} m`, `${eff} m`, 'Load', 'Effort', 'fulcrum'])
}

/** Block and tackle, sheaves side by side: rope runs s1..sN then the effort strand, one sheave diameter apart. */
export function pulley(N) {
  const r = 22, sx = i => 184 - ((N - 1) / 2) * 2 * r + (i - 1) * 2 * r - (N === 5 ? 16 : 10), top = 78, low = 218, bar = 262, odd = N % 2 === 1
  const rope = { s: c.maroon, w: 3 }, hang = { s: c.muted, w: 5 }
  let ropeD = odd ? `M${sx(1)} ${bar}V${top}` : `M${sx(1)} 26V${low}`, hw = '', wheels = ''
  for (let i = 1; i <= N; i++) { // strand i to strand i+1 goes over the top or under the bottom
    const overTop = odd ? i % 2 === 1 : i % 2 === 0, cy = overTop ? top : low, cx = sx(i) + r
    ropeD += `A${r} ${r} 0 0 ${overTop ? 1 : 0} ${sx(i + 1)} ${cy}V${i === N ? 226 : overTop ? low : top}`
    hw += overTop ? L(cx, 26, cx, cy, hang) : L(cx, cy, cx, bar, hang)
    wheels += C(cx, cy, r - 1.5, { f: '#e5e5ea' }) + C(cx, cy, 4, { f: c.ink })
  }
  const mid = (sx(1) + sx(N)) / 2, e = sx(N + 1)
  return fig(364, R(40, 8, 288, 18, { f: '#c9c2b6' }) + wheels + P(ropeD, rope) + hw + wheels.replace(/<circle[^>]*fill="#e5e5ea"[^>]*>/g, '') +
    R(sx(1) - 8, bar - 4, sx(N) - sx(1) + 16, 9, { f: c.muted }) + (odd ? C(sx(1), bar, 4, { f: c.maroon, s: '#fff' }) : C(sx(1), 26, 4, { f: c.maroon, s: '#fff' })) +
    L(mid, bar + 4, mid, 292, { w: 4, s: c.muted }) + R(mid - 38, 292, 76, 48, { f: '#d6d6db', r: 3 }) + T(mid, 321, 'Load', { size: 16, w: 600 }) +
    head(e, 244, 90, { s: c.maroon, size: 18 }) + T(e + 4, 266, 'Effort', { size: 16, w: 600, a: N === 5 ? 'middle' : 'start' }), ['Load', 'Effort'])
}

/** Vertical spring with its block; the double arrow is the oscillation. */
export function spring(m, k) {
  const x = 150, y0 = 24, y1 = 170, coils = 9, d = [[x, y0], [x, y0 + 12]]
  for (let i = 0; i < coils * 2; i++) d.push([x + (i % 2 ? -18 : 18), y0 + 12 + (i + 0.5) * (y1 - y0 - 24) / (coils * 2)])
  d.push([x, y1 - 12], [x, y1])
  return fig(270, R(60, 8, 180, 16, { f: '#c9c2b6' }) + P(poly(d), { w: 2.5, s: c.blue }) + R(x - 37, y1, 74, 62, { f: '#ecd9bd', r: 3 }) + T(x, y1 + 37, `${m} kg`, { size: 17, w: 600 }) +
    T(x + 32, 102, `k = ${k} N/m`, { a: 'start', size: 17, w: 600 }) + arrow(x + 62, y1 + 2, x + 62, y1 + 60, { both: 1, s: c.maroon, w: 2.5 }) + T(x + 74, y1 + 37, 'oscillates', { a: 'start', size: 14 }), [`${m} kg`, `k = ${k} N/m`])
}

/** Series circuit: every cell points the same way round the loop. */
export function circuit(N) {
  const cw = 62, gap = N === 4 ? 14 : 24, tot = N * cw + (N - 1) * gap, x0 = 184 - tot / 2, y = 60, yb = 190
  let s = P(`M20 ${y}H348V${yb}H20Z`, { w: 2.5 })
  for (let i = 0; i < N; i++) {
    const x = x0 + i * (cw + gap)
    s += R(x, y - 17, cw - 6, 34, { f: '#f6e3b4', r: 4 }) + R(x + cw - 6, y - 7, 6, 14, { f: c.muted }) + T(x + (cw - 6) / 2, y + 5, '1.5 V', { size: 14, w: 600 }) +
      T(x + cw / 2, y - 27, `(${'abcd'[i]})`, { size: 15 }) + T(x + 4, y + 33, '−', { size: 16, w: 700 }) + T(x + cw - 4, y + 33, '+', { size: 16, w: 700 })
  }
  s += C(184, yb, 24, { f: '#fff8dc', sw: 2.5 }) + L(184 - 17, yb - 17, 184 + 17, yb + 17, { w: 2.5 }) + L(184 - 17, yb + 17, 184 + 17, yb - 17, { w: 2.5 }) + T(184, yb + 44, 'bulb', { size: 15 })
  return fig(242, s, ['1.5 V', 'bulb', ...range(0, N - 1).map(i => `(${'abcd'[i]})`)])
}

const beaker = (x, y, w, h, s = c.ink) => P(`M${x - 5} ${y - 4}Q${x} ${y - 2} ${x} ${y + 6}V${y + h - 8}Q${x} ${y + h} ${x + 8} ${y + h}H${x + w - 8}Q${x + w} ${y + h} ${x + w} ${y + h - 8}V${y + 6}Q${x + w} ${y - 2} ${x + w + 5} ${y - 4}`, { s, w: 2.2 })
const fillB = (x, y, w, y0, h, f) => `<path d="M${x} ${y0}H${x + w}V${y + h - 8}Q${x + w} ${y + h} ${x + w - 8} ${y + h}H${x + 8}Q${x} ${y + h} ${x} ${y + h - 8}Z" fill="${f}"/>`

export function cubes() {
  const w = 104, h = 160, y = 20, wl = 62, s = 38, cy = { A: wl - s * 0.6, B: 100, C: y + h - s - 1.5 }
  return fig(214, ['A', 'B', 'C'].map((k, i) => { const x = 8 + i * 124, cx = x + w / 2
    return fillB(x, y, w, wl, h, c.water) + L(x, wl, x + w, wl, { s: c.blue }) + beaker(x, y, w, h) + R(cx - s / 2, cy[k], s, s, { f: '#ecd9bd', r: 2 }) + T(cx, cy[k] + 25, k, { size: 18, w: 700 }) + T(cx, 204, `cube ${k}`, { size: 15 })
  }).join('') + T(8 + w / 2, 172, 'water') , ['cube A', 'cube B', 'cube C', 'water'])
}
export function layers() {
  const x = 104, w = 160, y = 16, h = 220, b = 132, s = 44
  return fig(248, fillB(x, y, w, 46, h, '#fdf0c4') + fillB(x, y, w, b, h, '#a9cdee') + L(x, 46, x + w, 46, { s: c.muted }) + L(x, b, x + w, b, { s: c.muted }) + beaker(x, y, w, h) +
    R(184 - s / 2, b - s / 2, s, s, { f: '#c9a37a', r: 2 }) + T(184, b + 6.5, 'C', { size: 18, w: 700 }) + L(230, 86, 292, 86, { w: 1.2 }) + L(230, 186, 292, 186, { w: 1.2 }) + T(298, 92, 'A (liquid)', { a: 'start', size: 15, w: 600 }) + T(298, 192, 'B (liquid)', { a: 'start', size: 15, w: 600 }) +
    L(162, b - 8, 82, b - 8, { w: 1.2 }) + T(76, b - 3, 'C (solid)', { a: 'end', size: 15, w: 600 }), ['A (liquid)', 'B (liquid)', 'C (solid)'])
}
export function press() {
  const y = 60, b = 190, t = 24, o = { w: 2.4 }
  const jars = { // [left at top, left at water, left at base] mirrored about cx
    A: [58, () => 34], B: [184, y => 24 + (b - y) * 0.22], C: [310, y => 50 - (b - y) * 0.22],
  }
  return fig(232, Object.entries(jars).map(([k, [cx, hw]]) => `<path d="M${n(cx - hw(y))} ${y}H${n(cx + hw(y))}L${n(cx + hw(b))} ${b}H${n(cx - hw(b))}Z" fill="${c.water}"/>` + L(cx - hw(y), y, cx + hw(y), y, { s: c.blue }) +
    P(`M${n(cx - hw(t))} ${t}L${n(cx - hw(b))} ${b}H${n(cx + hw(b))}L${n(cx + hw(t))} ${t}`, o) + T(cx, 214, `Container ${k}`, { size: 15, w: 600 })).join('') +
    L(4, y, 364, y, { s: c.muted, d: '5 4', w: 1.2 }) + [58, 184, 310].map(cx => arrow(cx, y + 2, cx, b - 1, { both: 1, s: c.muted, w: 1.3, size: 8 }) + T(cx + 6, 130, 'h', { a: 'start', i: 1, size: 16 })).join(''), ['Container A', 'Container B', 'Container C', 'h'])
}
/** Drawn part-way open, so "push to close" makes sense; the dashed line is the closed position. */
export function door() {
  const x0 = 44, y = 176, len = 280, open = 24, rad = open * Math.PI / 180, at = { A: 0.1, B: 0.38, C: 0.67, D: 0.96 }
  const on = (f, off = 0) => [x0 + f * len * Math.cos(rad) - off * Math.sin(rad), y - f * len * Math.sin(rad) - off * Math.cos(rad)]
  return fig(236, R(4, y - 11, 34, 22, { f: '#c9c2b6' }) + R(x0 + len + 6, y - 11, 34, 22, { f: '#c9c2b6' }) + L(x0 + 8, y, x0 + len, y, { s: c.muted, d: '6 5', w: 1.3 }) +
    `<g transform="rotate(${-open} ${x0} ${y})">${R(x0, y - 7, len, 14, { f: '#ecd9bd', r: 2 })}</g>` + C(x0 - 2, y, 7, { f: c.muted }) +
    Object.entries(at).map(([k, f]) => { const [px, py] = on(f), [tx, ty] = on(f, 24); return dot(px, py, 5.5) + T(tx, ty + 6, k, { size: 18, w: 700 }) }).join('') +
    T(x0 - 2, y + 32, 'hinge', { size: 15 }) + T(184, y + 26, 'closed position', { size: 14 }) + T(x0 + len * Math.cos(rad) + 14, y - len * Math.sin(rad) + 32, 'outer edge', { size: 15 }) + T(150, 22, 'Door seen from above', { size: 15, w: 600 }), ['A', 'B', 'C', 'D', 'hinge', 'outer edge', 'closed position'])
}
export function pendulum() {
  const px = 184, py = 24, len = 190, ang = { A: -55, B: -28, C: 0, D: 28, E: 55 }, at = (a, l) => [px + l * Math.sin(a * Math.PI / 180), py + l * Math.cos(a * Math.PI / 180)]
  return fig(266, R(124, 8, 120, 16, { f: '#c9c2b6' }) + P(plot(a => a, 0, 1, u => at(-55 + 110 * u, len)[0], u => at(-55 + 110 * u, len)[1]), { s: c.line, dash: '5 5' }) +
    Object.values(ang).map(a => L(px, py, ...at(a, len), { w: 1.4, s: c.muted, ...(a ? { d: '4 3' } : {}) })).join('') + C(px, py, 4, { f: c.ink }) +
    Object.entries(ang).map(([k, a]) => { const [tx, ty] = at(a, len + 31); return C(...at(a, len), 14, { f: c.maroon, s: '#fff', sw: 2 }) + T(tx, ty + 6, k, { size: 18, w: 700 }) }).join(''), ['A', 'B', 'C', 'D', 'E'])
}
/** Water n = 1.33 to air n = 1.00, exit angle from Snell's law. */
export function refract() {
  const i = 34, r = Math.asin(1.33 * Math.sin(i * Math.PI / 180)) * 180 / Math.PI, x = 184, y = 140, len = 128, at = (a, l, dir) => [x + dir * l * Math.sin(a * Math.PI / 180), y - dir * l * Math.cos(a * Math.PI / 180)]
  const s = at(i, len, -1), e = at(r, len + 10, 1), o = { s: c.maroon, w: 3 }, mi = at(i, len * 0.5, -1), me = at(r, len * 0.6, 1)
  return fig(276, R(4, y, 360, 130, { f: c.water, s: 'none' }) + R(4, 6, 360, y - 6, { f: '#fbfcfe', s: 'none' }) + L(4, y, 364, y, { w: 2, s: c.blue }) + L(x, 10, x, 268, { s: c.muted, d: '6 5' }) + L(...s, x, y, o) + arrow(x, y, ...e, o) + head(...mi, deg(...s, x, y), { s: c.maroon, size: 13 }) +
    T(18, 34, 'Air', { a: 'start', size: 17, w: 600 }) + T(18, 254, 'Water', { a: 'start', size: 17, w: 600 }) + T(x - 8, 30, 'normal', { a: 'end' }) + T(300, 66, 'light ray', { a: 'start', size: 14, halo: true }), ['Air', 'Water', 'normal'])
}
export function wave(amp, mode) {
  const y = 108, A = 46 * amp, lam = 164, x0 = 14, X = t => x0 + t * lam, red = '#c4161c', Y = v => y - A * v, cr = X(0.25), cr2 = X(1.25)
  const top = y - A, H = y + A + 34
  return fig(H, L(8, y, 360, y, { s: c.muted, d: '6 5', w: 1.3 }) + T(362, y - 8, 'rest line', { a: 'end', size: 13, halo: true }) + P(plot(t => Math.sin(2 * Math.PI * t), 0, 2, X, Y, 160), { s: c.ink, w: 3 }) +
    L(cr, top - 4, cr, top - 26, { s: c.line }) + L(cr2, top - 4, cr2, top - 26, { s: c.line }) + arrow(cr, top - 18, cr2, top - 18, { both: 1, s: c.blue, w: 2 }) + T((cr + cr2) / 2, top - 24, 'λ', { size: 20, w: 600 }) +
    arrow(cr, y, cr, top + 2, { both: 1, s: red, w: 3 }) + (mode === 'red' ? T(cr, y + 18, 'red', { size: 14, fill: red, w: 700 }) : T(cr + 9, y - A / 2 + 6, 'A', { a: 'start', size: 17, w: 700, halo: true })), ['λ', 'rest line', mode === 'red' ? 'red' : 'A'])
}
export function thermo() {
  const wav = (x, y, len) => P(plot(t => Math.sin(2 * Math.PI * t / 22) * 6, 0, len - 10, t => x + t, v => y + v, 120), { s: c.maroon, w: 2.5 }) + head(x + len, y, 0, { s: c.maroon, size: 12 })
  const rise = (x, w) => P(`M${x} 150C${x - 10} 120 ${x + 12} 104 ${x} 70`, { s: c.amber, w: 2.5 }) + head(x - 3, 62, -112, { s: c.amber, size: 12 })
  return fig(300, R(4, 8, 360, 266, { f: '#fdfcfa', s: c.line, r: 4 }) + R(4, 262, 360, 14, { f: '#c9c2b6', s: 'none' }) +
    R(40, 160, 92, 88, { f: '#e9e9ee', r: 6 }) + range(0, 5).map(i => R(49 + i * 13, 170, 8, 66, { f: '#d9730d', s: 'none', r: 4 })).join('') + R(48, 248, 10, 14, { f: c.muted }) + R(114, 248, 10, 14, { f: c.muted }) + T(86, 294, 'heater', { size: 15 }) +
    rise(56) + rise(86) + rise(116) + P('M130 52C190 34 272 40 314 92', { s: c.amber, w: 2.5 }) + head(319, 101, 62, { s: c.amber, size: 12 }) +
    wav(142, 178, 84) + wav(142, 204, 84) + wav(142, 230, 84) + badge(248, 204, 'E') + badge(150, 108, 'F') +
    // person sitting in the room
    '<g transform="translate(14 0)">' + C(304, 142, 15, { f: '#e8b98f' }) + P('M289 139Q290 125 304 126Q319 126 319 141Q312 132 303 133Q295 134 289 139Z', { f: c.ink }) + P('M290 162Q304 154 318 162L322 212H288Z', { f: c.green }) + P('M289 212H268V254', { w: 11, s: c.blue }) + P('M294 172L272 192', { w: 7, s: '#e8b98f' }) + R(284, 214, 44, 8, { f: '#a77b4f' }) + L(290, 222, 290, 262, { w: 4, s: '#a77b4f' }) + L(324, 160, 324, 262, { w: 4, s: '#a77b4f' }) + '</g>', ['E', 'F', 'heater'])
}
