// Bar, line and donut charts. Every mark is computed from the numbers passed in.
import { page, esc, c } from '../../base.mjs'

const head = (title, sub) => `<div class="t">${esc(title)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ''}`
const foot = lines => lines?.length ? `<div class="f">${lines.map(esc).join('<br>')}</div>` : ''
const css = `.t{font-size:18px;font-weight:700;line-height:1.25;text-wrap:balance}.s{font-size:13.5px;color:${c.muted};margin-top:3px}
.f{font-size:13px;color:${c.muted};border-top:1px solid ${c.line};margin-top:12px;padding-top:8px}
.key{display:flex;flex-wrap:wrap;gap:4px 16px;margin:10px 0 2px;font-size:14px;font-weight:600}.key span{display:flex;align-items:center;gap:7px}
#fig .key svg{width:34px;height:14px;flex:none}`
const wrap = (o, body) => page(head(o.title, o.sub) + body + foot(o.foot), { css })

export function bars(o) {
  const W = 368, H = 270, L = 34, T = 26, B = 224
  const y = v => B - (v / o.max) * (B - T), slot = (W - L) / o.data.length, bw = slot * 0.6
  let g = ''
  for (let v = 0; v <= o.max; v += o.step)
    g += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? c.grid : c.ink}" stroke-width="1"/><text x="${L - 7}" y="${y(v) + 4.5}" font-size="13" text-anchor="end">${v}</text>`
  o.data.forEach(([name, v], i) => {
    const cx = L + slot * (i + 0.5)
    g += `<rect x="${cx - bw / 2}" y="${y(v)}" width="${bw}" height="${B - y(v)}" fill="${o.color}"/>
      <text x="${cx}" y="${y(v) - 7}" font-size="16" font-weight="700" text-anchor="middle" style="paint-order:stroke;stroke:#fff;stroke-width:5px">${v}${o.unit ?? ''}</text>`
    name.split('|').forEach((t, k) => { g += `<text x="${cx}" y="${B + 19 + k * 17}" font-size="13.5" text-anchor="middle">${esc(t)}</text>` })
  })
  return wrap(o, `<div class="s" style="margin:12px 0 2px;color:${c.ink}">${esc(o.axis)}</div><svg viewBox="0 0 ${W} ${H}">${g}</svg>`)
}

const mark = (kind, x, y, col) => ({
  dot: `<circle cx="${x}" cy="${y}" r="4.5" fill="${col}"/>`,
  square: `<rect x="${x - 4.5}" y="${y - 4.5}" width="9" height="9" fill="#fff" stroke="${col}" stroke-width="2.4"/>`,
  tri: `<path d="M${x} ${y - 6}L${x + 6} ${y + 5}H${x - 6}Z" fill="${col}"/>`,
})[kind]

/** series: { name, vals, color, mark, dash, side: 'aabb..' (label above/below each point), dx?: number[] } */
export function lines(o) {
  const W = 368, H = o.h ?? 300, L = 34, R = 18, T = 12, B = H - 30
  const x = i => L + 14 + (i / (o.years.length - 1)) * (W - L - R - 14), y = v => B - ((v - o.min) / (o.max - o.min)) * (B - T)
  let g = ''
  for (let v = o.min; v <= o.max; v += o.step)
    g += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="${v === o.min ? c.ink : c.grid}"/><text x="${L - 7}" y="${y(v) + 4.5}" font-size="13" text-anchor="end">${v}</text>`
  o.years.forEach((t, i) => { g += `<text x="${x(i)}" y="${B + 20}" font-size="13" text-anchor="middle">${t}</text>` })
  for (const s of o.series)
    g += `<polyline points="${s.vals.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.6" stroke-dasharray="${s.dash ?? ''}" stroke-linejoin="round"/>`
  for (const s of o.series) s.vals.forEach((v, i) => {
    g += mark(s.mark, x(i), y(v), s.color)
    g += `<text x="${x(i) + (s.dx?.[i] ?? 0)}" y="${y(v) + (s.side[i] === 'a' ? -11 : 21)}" font-size="13.5" font-weight="700" text-anchor="middle" style="fill:${s.color};paint-order:stroke;stroke:#fff;stroke-width:3px">${v}</text>`
  })
  const key = o.series.map(s => `<span><svg viewBox="0 0 34 14"><line x1="0" x2="34" y1="7" y2="7" stroke="${s.color}" stroke-width="2.6" stroke-dasharray="${s.dash ?? ''}"/>${mark(s.mark, 17, 7, s.color)}</svg>${esc(s.name)}</span>`).join('')
  return wrap(o, `<div class="key">${key}</div><div class="s" style="margin:8px 0 2px">${esc(o.axis)}</div><svg viewBox="0 0 ${W} ${H}">${g}</svg>`)
}

/** slices: [name ('|' = line break), percent, colour, light text?] clockwise from 12 o'clock */
export function donut(o) {
  const W = 368, H = 292, cx = W / 2, cy = 146, R = 96, r = 52
  const pt = (rad, f) => [cx + rad * Math.sin(f * 2 * Math.PI), cy - rad * Math.cos(f * 2 * Math.PI)]
  let at = 0, g = ''
  for (const [name, v, col, label] of o.slices) {
    const a = at / 100, b = (at + v) / 100, m = (a + b) / 2, big = v > 50 ? 1 : 0
    const [x1, y1] = pt(R, a), [x2, y2] = pt(R, b), [x3, y3] = pt(r, b), [x4, y4] = pt(r, a)
    g += `<path d="M${x1} ${y1}A${R} ${R} 0 ${big} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${big} 0 ${x4} ${y4}Z" fill="${col}" stroke="#fff" stroke-width="2.5"/>`
    const [tx, ty] = pt((R + r) / 2, m)
    g += `<text x="${tx}" y="${ty + 5.5}" font-size="${v < 10 ? 14 : 17}" font-weight="700" text-anchor="middle" style="fill:#fff">${v}%</text>`
    const [e1, f1] = pt(R + 3, m), [e2, f2] = pt(R + 13, m), side = Math.sin(m * 2 * Math.PI) >= 0 ? 1 : -1, ls = name.split('|')
    g += `<path d="M${e1} ${f1}L${e2} ${f2}h${side * 6}" fill="none" stroke="${c.muted}" stroke-width="1.3"/>`
    ls.forEach((t, k) => { g += `<text x="${e2 + side * 10}" y="${f2 + 5 + (k - (ls.length - 1) / 2) * 17 + (label ?? 0)}" font-size="13.5" font-weight="600" text-anchor="${side > 0 ? 'start' : 'end'}">${esc(t)}</text>` })
    at += v
  }
  if (at !== 100) throw new Error(`donut "${o.title}" sums to ${at}`)
  o.center.forEach((t, k) => { g += `<text x="${cx}" y="${cy + 5 + (k - (o.center.length - 1) / 2) * 19}" font-size="${k ? 13.5 : o.big ?? 14}" font-weight="${k ? 400 : 700}" text-anchor="middle">${esc(t)}</text>` })
  return wrap(o, `<svg viewBox="0 0 ${W} ${H}" style="margin-top:6px">${g}</svg>`)
}
