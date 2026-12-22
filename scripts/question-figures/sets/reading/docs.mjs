// Printed matter: timetables, outlines, memos, terms, labels, receipts.
import { page, esc, c } from '../../base.mjs'

/** head: column titles; rows: cell arrays (first cell is the row header). */
export function timetable({ title, sub, head, rows, widths, note, accent = c.maroon, size = 14 }) {
  const css = `.t{font-size:18px;font-weight:700;line-height:1.25;text-wrap:balance}.s{font-size:14px;color:${c.muted};margin:3px 0 12px}
table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:${size}px;line-height:1.28}
th{background:${accent};color:#fff;font-size:13px;font-weight:600;padding:8px 5px;text-align:center;border:1px solid ${accent}}
td{border:1px solid ${c.line};padding:9px 5px;text-align:center;vertical-align:middle;height:46px}td:first-child{background:${c.wash};font-weight:700}
.n{font-size:13.5px;margin-top:12px;padding:9px 11px;background:${c.wash};border-left:3px solid ${accent}}`
  return page(`<div class="t">${esc(title)}</div><div class="s">${esc(sub)}</div>
<table><colgroup>${widths.map(w => `<col style="width:${w}%">`).join('')}</colgroup><tr>${head.map(h => `<th>${esc(h).replace('|', '<br>')}</th>`).join('')}</tr>
${rows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</table><div class="n">${note.map(esc).join('<br>')}</div>`, { css })
}

export function outline({ title, tag, parts }) {
  const roman = ['I', 'II', 'III', 'IV', 'V']
  const css = `.sheet{border:1px solid ${c.line};border-top:4px solid ${c.maroon};padding:18px 20px 20px}
.tag{font-size:13.5px;color:${c.muted}}.t{font-size:20px;font-weight:700;line-height:1.25;margin:2px 0 6px}
.h{display:flex;font-weight:700;font-size:16px;margin-top:14px}.h b{width:32px;flex:none}
.i{display:flex;font-size:15px;margin:5px 0 0 32px}.i b{width:24px;flex:none;font-weight:400}`
  return page(`<div class="sheet"><div class="tag">${esc(tag)}</div><div class="t">${esc(title)}</div>${parts.map(([h, ...subs], n) =>
    `<div class="h"><b>${roman[n]}.</b><span>${esc(h)}</span></div>${subs.map((x, k) => `<div class="i"><b>${'ABCDEF'[k]}.</b><span>${esc(x)}</span></div>`).join('')}`).join('')}</div>`, { css })
}

export function memo({ office, lines, paras, sign }) {
  const css = `.sheet{border:1px solid ${c.line};padding:20px 20px 22px;font-family:Georgia,"Times New Roman",serif}
.o{text-align:center;font-size:14px;color:${c.muted}}.m{text-align:center;font-size:20px;font-weight:700;letter-spacing:1.5px;margin:4px 0 14px}
.r{display:flex;font-size:14.5px;margin:4px 0}.r b{width:82px;flex:none}hr{border:0;border-top:2px solid ${c.ink};margin:12px 0 4px}
p{font-size:15px;line-height:1.5;margin-top:11px}.g{margin-top:20px;font-size:15px;font-weight:700}`
  return page(`<div class="sheet"><div class="o">${esc(office)}</div><div class="m">MEMORANDUM</div>${lines.map(([k, v]) => `<div class="r"><b>${esc(k)}:</b><span>${esc(v)}</span></div>`).join('')}<hr>${paras.map(p => `<p>${esc(p)}</p>`).join('')}<div class="g">${esc(sign)}</div></div>`, { css })
}

export function terms({ brand, title, intro, sections }) {
  const css = `.sheet{border:1px solid ${c.line};padding:18px 18px 20px}.b{font-size:14px;color:${c.muted}}.t{font-size:20px;font-weight:700;margin-bottom:4px}
.x{font-size:14px;color:${c.muted};padding-bottom:10px;border-bottom:1px solid ${c.line}}
.h{font-weight:700;font-size:15px;margin-top:13px}.p{font-size:14.5px;line-height:1.45;margin-top:3px}`
  return page(`<div class="sheet"><div class="b">${esc(brand)}</div><div class="t">${esc(title)}</div><div class="x">${esc(intro)}</div>${sections.map(([h, p], i) => `<div class="h">${i + 1}. ${esc(h)}</div><div class="p">${esc(p)}</div>`).join('')}</div>`, { css })
}

/** items: [name, detail, amount]; totals: [label, amount, strong?] */
export function receipt({ shop, place, meta, cols, items, totals, foot }) {
  const css = `#fig{background:${c.wash};padding:20px 34px}
.r{background:#fff;padding:22px 20px 26px;font-family:Consolas,"Courier New",monospace;font-size:14px;line-height:1.45;box-shadow:0 1px 4px #0003}.c{text-align:center}.shop{font-size:18px;font-weight:700}.cut{border-top:1.5px dashed ${c.muted};margin:11px 0}
.l{display:flex;justify-content:space-between;gap:12px;margin:4px 0}.l span:last-child{white-space:nowrap}.d{color:${c.muted};font-size:13px;margin:-3px 0 5px}.big{font-size:16px;font-weight:700}`
  const l = (a, b, k = '') => `<div class="l ${k}"><span>${esc(a)}</span><span>${esc(b)}</span></div>`
  return page(`<div class="r"><div class="c shop">${esc(shop)}</div><div class="c">${esc(place)}</div><div class="cut"></div>${meta.map(([a, b]) => l(a, b)).join('')}<div class="cut"></div>${l(...cols)}${items.map(([n, d, a]) => l(n, a) + (d ? `<div class="d">${esc(d)}</div>` : '')).join('')}<div class="cut"></div>${totals.map(([a, b, s]) => l(a, b, s ? 'big' : '')).join('')}<div class="cut"></div>${foot.map(f => `<div class="c">${esc(f)}</div>`).join('')}</div>`, { css })
}

/** Back-of-pack label under a drawn front panel. rows: [name, amount, indent?] */
export function label({ front, facts, rows, ingredients, dirTitle, directions, extra, accent }) {
  const css = `.pack{border:2px solid ${accent};border-radius:12px;overflow:hidden}.in{padding:14px 14px 16px}
#fig .front svg{width:100%}.nf{border:2px solid ${c.ink};padding:8px 10px}.nf h3{font-size:21px;line-height:1.1;font-weight:800;border-bottom:1px solid ${c.ink};padding-bottom:5px;margin-bottom:5px}
.w{display:flex;justify-content:space-between;font-size:14.5px;padding:4px 0;border-top:1px solid ${c.line}}.w.first{border-top:7px solid ${c.ink};margin-top:5px;font-size:17px;font-weight:800}
.w b{font-weight:700}.w.i{padding-left:16px}.f{display:flex;justify-content:space-between;font-size:14.5px;padding:2px 0}
h4{font-size:14px;margin:13px 0 3px;color:${accent}}p{font-size:14px;line-height:1.42}ol{margin:0;padding-left:20px;font-size:14px;line-height:1.42}li{margin-top:3px}`
  return page(`<div class="pack"><div class="front">${front}</div><div class="in"><div class="nf"><h3>Nutrition Facts</h3>${facts.map(([a, b]) => `<div class="f"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}
${rows.map(([a, b, i], k) => `<div class="w ${k ? '' : 'first'} ${i ? 'i' : ''}"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}</div>
<h4>Ingredients</h4><p>${esc(ingredients)}</p><h4>${esc(dirTitle)}</h4><ol>${directions.map(d => `<li>${esc(d)}</li>`).join('')}</ol>${extra ? `<p style="margin-top:11px;color:${c.muted}">${esc(extra)}</p>` : ''}</div></div>`, { css })
}
