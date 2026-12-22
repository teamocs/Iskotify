// Drawing primitives shared by the science families. 368 = frame minus padding, so 1 unit = 1 CSS px.
import { page, c, esc } from '../../base.mjs'
export { c, esc }
export const W = 368
export const n = v => +v.toFixed(2)
export const range = (a, b, step = 1) => Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => +(a + i * step).toFixed(6))
export const scale = (d0, d1, r0, r1) => v => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0)

export const T = (x, y, s, { size = 14, a = 'middle', w = 400, fill, halo, rot, i } = {}) =>
  `<text x="${n(x)}" y="${n(y)}" font-size="${size}" text-anchor="${a}" font-weight="${w}"${i ? ' font-style="italic"' : ''} style="${fill ? `fill:${fill};` : ''}${halo ? `paint-order:stroke;stroke:${halo === true ? '#fff' : halo};stroke-width:4px;stroke-linejoin:round` : ''}"${rot ? ` transform="rotate(${rot} ${n(x)} ${n(y)})"` : ''}>${esc(s)}</text>`
export const L = (x1, y1, x2, y2, { s = c.ink, w = 1.5, d, cap = 'butt' } = {}) =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${s}" stroke-width="${w}" stroke-linecap="${cap}"${d ? ` stroke-dasharray="${d}"` : ''}/>`
export const P = (d, { f = 'none', s = c.ink, w = 1.5, dash, cap = 'round' } = {}) =>
  `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="${cap}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
export const R = (x, y, w, h, { f = 'none', s = c.ink, sw = 1.5, r = 0 } = {}) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`
export const C = (x, y, r, { f = 'none', s = c.ink, sw = 1.5, d } = {}) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${f}" stroke="${s}" stroke-width="${sw}"${d ? ` stroke-dasharray="${d}"` : ''}/>`
export const E = (x, y, rx, ry, { f = 'none', s = c.ink, sw = 1.5, rot = 0, d } = {}) =>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${rx}" ry="${ry}" fill="${f}" stroke="${s}" stroke-width="${sw}"${d ? ` stroke-dasharray="${d}"` : ''} transform="rotate(${rot} ${n(x)} ${n(y)})"/>`
/** Arrow head with its tip at (x,y), pointing along `deg`. */
export const head = (x, y, deg, { s = c.ink, size = 10 } = {}) =>
  `<polygon points="0,0 ${-size},${n(size * 0.45)} ${-size},${n(-size * 0.45)}" fill="${s}" transform="translate(${n(x)} ${n(y)}) rotate(${n(deg)})"/>`
export const deg = (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI
/** Straight arrow whose total length, tip included, is exactly the distance given. */
export function arrow(x1, y1, x2, y2, { s = c.ink, w = 2.5, size = 11, both, d } = {}) {
  const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len, k = size - 1, a = deg(x1, y1, x2, y2)
  return L(x1 + (both ? ux * k : 0), y1 + (both ? uy * k : 0), x2 - ux * k, y2 - uy * k, { s, w, d }) + head(x2, y2, a, { s, size }) + (both ? head(x1, y1, a + 180, { s, size }) : '')
}
export const badge = (x, y, t, { r = 13, f = '#fff' } = {}) => C(x, y, r, { f, sw: 1.8 }) + T(x, y + r * 0.42, t, { size: r < 13 ? 15 : 16, w: 700 })
export const dot = (x, y, r = 5, f = c.maroon) => C(x, y, r, { f, s: '#fff', sw: 1.5 })
export const poly = pts => 'M' + pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')
export const plot = (fn, t0, t1, X, Y, steps = 80) => poly(range(0, steps).map(i => { const t = t0 + (t1 - t0) * i / steps; return [X(t), Y(fn(t))] }))

export const fig = (h, body, mustContain = []) => ({ html: page(`<svg viewBox="0 0 ${W} ${h}" height="${h}">${body}</svg>`), mustContain })
export const table = (title, head, rows, mustContain) => ({
  html: page(`<h1>${esc(title)}</h1><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`, {
    css: `h1{font-size:16px;font-weight:600;margin-bottom:10px;text-align:center}table{width:100%;border-collapse:collapse;font-size:15px}th,td{border:1px solid ${c.line};padding:9px 8px;text-align:center}th{background:${c.wash};font-weight:600;font-size:14px;line-height:1.3;vertical-align:middle}td:first-child{font-weight:600}thead tr{border-bottom:2px solid ${c.maroon}}`,
  }),
  mustContain: [title, ...head, ...rows.flat().map(String), ...(mustContain ?? [])],
})
