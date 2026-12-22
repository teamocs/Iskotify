// Advertisements, posters and infographics, full-bleed.
import { page, esc, c } from '../../base.mjs'
import { person } from './people.mjs'
const K = c.ink
const bleed = '#fig{padding:0}'
const svg = (h, g) => page(`<svg viewBox="0 0 400 ${h}">${g}</svg>`, { css: bleed })
/** t(x, y, size, text, {fill, w, a}) */
const t = (x, y, size, s, { fill = K, w = 400, a = 'middle', f = '' } = {}) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${w}" text-anchor="${a}" style="fill:${fill};${f}">${esc(s)}</text>`
const serif = 'font-family:Georgia,serif'

// vb01 -------------------------------------------------------------------
const tumbler = `<g transform="translate(290 330)"><path d="M-22 -178V-196Q-22 -214 0 -214Q22 -214 22 -196V-178" fill="none" stroke="${K}" stroke-width="13"/><path d="M-22 -178V-196Q-22 -214 0 -214Q22 -214 22 -196V-178" fill="none" stroke="#e9e3d2" stroke-width="9"/><rect x="-47" y="-180" width="94" height="26" rx="7" fill="#e9e3d2" stroke="${K}" stroke-width="2"/><path d="M-43 -154H43V52Q43 68 27 68H-27Q-43 68 -43 52Z" fill="#f2b84b" stroke="${K}" stroke-width="2"/><path d="M-43 40H43V52Q43 68 27 68H-27Q-43 68 -43 52Z" fill="#c9cdd2" stroke="${K}" stroke-width="2"/><path d="M-43 -146H43" stroke="#c9cdd2" stroke-width="5"/><path d="M-22 -30C-26 -66 6 -78 26 -76C28 -44 10 -20 -22 -30ZM-28 -14C-18 -40 -2 -54 14 -64" fill="#2e8b6f" stroke="#0d4f4a" stroke-width="2"/><path d="M-32 -128V26" stroke="#fff" stroke-width="5" opacity=".55" stroke-linecap="round"/></g>`
export const vb01 = svg(560, `<rect width="400" height="560" fill="#0d4f4a"/><circle cx="248" cy="290" r="150" fill="#176b62"/>
<g fill="#0a403c"><path d="M0 404V330h44v-26l34-20 34 20v26h44v74Z"/><path d="M156 404v-46h60v46Z"/></g><g fill="#5fa79b">${[14, 50, 86, 122].map(x => `<rect x="${x}" y="346" width="16" height="22"/>`).join('')}</g><rect y="398" width="400" height="6" fill="#0a403c"/>
${tumbler}${t(24, 42, 22, 'SALOK', { fill: '#f2b84b', w: 800, a: 'start', f: 'letter-spacing:4px' })}${t(24, 63, 14, 'Reusable tumbler', { fill: '#e6f2ef', a: 'start' })}
<g transform="translate(346 56)"><circle r="33" fill="#c9302c"/><circle r="28" fill="none" stroke="#fff" stroke-width="1.5"/>${t(0, 7, 19, 'NEW', { fill: '#fff', w: 800 })}</g>
${['Carry', 'Less.', 'Waste', 'Less.'].map((l, i) => t(22, 124 + i * 46, 47, l, { fill: '#fff', w: 800, a: 'start' })).join('')}
<rect y="404" width="400" height="156" fill="#f7f3e8"/>${t(200, 436, 18, 'One tumbler. 400 refills a year.', { w: 700 })}${t(200, 461, 18, 'Zero single-use plastic.', { w: 700 })}
<rect x="22" y="482" width="356" height="54" rx="8" fill="#0d4f4a"/><path d="M50 495C58 506 60 510 60 515a10 10 0 0 1-20 0C40 510 42 506 50 495Z" fill="#9fd8ee"/>${t(216, 515, 15, 'Refill stations in 84 campuses nationwide', { fill: '#fff', w: 600 })}`)

// vb02 -------------------------------------------------------------------
export const vb02 = svg(560, `<rect width="400" height="560" fill="#fff7e6"/><path d="M0 0H400V322L0 372Z" fill="#2c2a72"/>
${t(24, 44, 21, 'Ensayo', { fill: '#ffd25e', w: 800, a: 'start' })}${t(24, 65, 14, 'Entrance exam review app', { fill: '#e8e8fb', a: 'start' })}
${['Pass on', 'the First', 'Try'].map((l, i) => t(24, 128 + i * 45, 43, l, { fill: '#fff', w: 800, a: 'start' })).join('')}
<g transform="translate(300 40)"><rect width="0" height="0"/></g>
<g transform="translate(306 214) rotate(7)"><rect x="-66" y="-122" width="132" height="258" rx="19" fill="#15161c"/><rect x="-58" y="-112" width="116" height="238" rx="11" fill="#fff"/><rect x="-58" y="-112" width="116" height="34" rx="11" fill="#e6e4fb"/><rect x="-46" y="-100" width="66" height="9" rx="4.5" fill="#6a66c9"/>
<rect x="-46" y="-64" width="92" height="8" rx="4" fill="#9b9bab"/><rect x="-46" y="-50" width="70" height="8" rx="4" fill="#9b9bab"/>${[0, 1, 2, 3].map(i => `<rect x="-46" y="${-26 + i * 31}" width="92" height="23" rx="7" fill="#fff" stroke="#8a87d6" stroke-width="1.6"/><circle cx="-35" cy="${-14.5 + i * 31}" r="4.5" fill="none" stroke="#8a87d6" stroke-width="1.6"/><rect x="-23" y="${-17.5 + i * 31}" width="${[50, 38, 56, 44][i]}" height="6" rx="3" fill="#c3c3d2"/>`).join('')}<rect x="-46" y="102" width="92" height="9" rx="4.5" fill="#e6e4fb"/><rect x="-46" y="102" width="38" height="9" rx="4.5" fill="#e09b18"/></g>
<g transform="translate(86 296)"><rect x="-62" y="-26" width="146" height="52" rx="26" fill="#ffd25e" stroke="${K}" stroke-width="1.6"/><path transform="translate(-36 0)" d="M0 -13L4 -4.5L13 -4L6 2L8.5 11L0 6L-8.5 11L-6 2L-13 -4L-4 -4.5Z" fill="#a14b00"/>${t(26, 6, 15.5, 'TOP RATED', { w: 800 })}</g>
${t(24, 406, 19, '12,000 items. Adaptive drills.', { w: 700, a: 'start' })}${t(24, 431, 16, 'Used by 40,000 students.', { a: 'start' })}
<rect x="22" y="450" width="356" height="52" rx="10" fill="#2c2a72"/>${t(200, 482, 18, 'Seven days free. No card required.', { fill: '#fff', w: 700 })}
${t(200, 532, 13.5, 'A subscription is needed after the free trial.', { fill: '#4a4a55' })}`)

// vb03 / vb04 fronts -----------------------------------------------------
export const noodleFront = `<svg viewBox="0 0 364 170"><rect width="364" height="170" fill="#b3261e"/><path d="M0 0H364V22L0 60Z" fill="#d9483b"/>
<g transform="translate(264 104)"><path d="M-74 0H74Q66 58 0 58Q-66 58 -74 0Z" fill="#fff6e0" stroke="${K}" stroke-width="2"/><ellipse rx="74" ry="17" fill="#f5c04e" stroke="${K}" stroke-width="2"/><path d="M-58 0Q-44 -12 -30 0T-2 0T26 0T54 0M-46 8Q-32 -3 -18 7T10 7T40 7" fill="none" stroke="#c07f14" stroke-width="3"/><path d="M22 -10L78 -62M34 -6L88 -54" stroke="#6b3e1c" stroke-width="5" stroke-linecap="round"/><circle cx="-26" cy="-3" r="7" fill="#4c9a53" stroke="${K}" stroke-width="1.2"/><circle cx="8" cy="3" r="6" fill="#4c9a53" stroke="${K}" stroke-width="1.2"/></g>
${t(20, 74, 38, 'Kidlat', { fill: '#fff', w: 800, a: 'start' })}${t(20, 100, 18, 'Instant Noodles', { fill: '#fff', w: 600, a: 'start' })}${t(20, 146, 15, 'Net weight 224 g', { fill: '#fff', a: 'start' })}</svg>`
export const drinkFront = `<svg viewBox="0 0 364 190"><rect width="364" height="190" fill="#155e4b"/><circle cx="276" cy="98" r="86" fill="#1d7a60"/>
<g transform="translate(276 97)"><path d="M-36 -68L-30 -80H30L36 -68V66L30 78H-30L-36 66Z" fill="#f6c945" stroke="${K}" stroke-width="2"/><path d="M-30 -80H30L33 -74H-33ZM-33 72H33L30 78H-30Z" fill="#dfe3e8" stroke="${K}" stroke-width="1.5"/><circle cy="-6" r="29" fill="#fff" stroke="#e08a1e" stroke-width="6"/>${[0, 60, 120, 180, 240, 300].map(a => `<path transform="rotate(${a} 0 -6)" d="M0 -9L-8 -26Q0 -31 8 -26Z" fill="#f29a2e"/>`).join('')}</g>
${t(20, 78, 40, 'Silab', { fill: '#ffe07a', w: 800, a: 'start' })}${t(20, 106, 18, 'Citrus Energy Drink', { fill: '#fff', w: 600, a: 'start' })}${t(20, 160, 15, '240 mL', { fill: '#fff', a: 'start' })}</svg>`

// vb09 -------------------------------------------------------------------
const row = (y, icon, a, b) => `<g transform="translate(44 ${y})"><circle r="19" fill="#e1f0ea"/>${icon}</g>${t(76, y - 2, 16, a, { w: 700, a: 'start' })}${t(76, y + 17, 14.5, b, { fill: '#3b4540', a: 'start' })}`
const ln = d => `<path d="${d}" fill="none" stroke="#14532d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
const pin = ln('M0 11C-8 1 -8 -2 -8 -4A8 8 0 0 1 8 -4C8 -2 8 1 0 11Z M0 -2v.1'), cal = ln('M-9 -7H9V10H-9Z M-9 -2H9 M-5 -10V-5 M5 -10V-5'), glove = ln('M-7 10V-2L-10 -6 M-7 -2V-9 M-2 -2V-11 M3 -2V-10 M8 0V-6 M8 0Q8 6 5 10H-7'), cap = ln('M-12 -3L0 -9L12 -3L0 3Z M-7 0V7Q0 11 7 7V0'), ppl = ln('M-5 -8a4 4 0 1 0 .1 0 M7 -6a3 3 0 1 0 .1 0 M-12 9Q-11 2 -5 2T2 9 M5 3Q11 3 12 9')
const vol = (x, y, o) => person({ x, y, s: .78, shirt: '#e0a13a', floor: 257, ...o })
export const vb09 = svg(640, `<rect width="400" height="640" fill="#fff"/><rect width="400" height="262" fill="#cdeaf5"/><path d="M0 150Q70 96 150 140T300 122T400 140V262H0Z" fill="#7bb58a"/><path d="M0 196Q100 172 200 192T400 184V262H0Z" fill="#4f98bd"/><path d="M20 214q18 -7 36 0t36 0M290 208q18 -7 36 0t36 0" fill="none" stroke="#cfe9f5" stroke-width="3" stroke-linecap="round"/>
${vol(78, 176, { style: 'bob', skin: '#dba678', mouth: 'smile', arms: [[1, 36, 66, 50, 48]] })}${vol(326, 174, { style: 'short', skin: '#c48a5e', arms: [[-1, -36, 66, -52, 50]] })}
<g transform="translate(200 226)"><path d="M-30 30Q-38 -6 -14 -20H14Q38 -6 30 30Z" fill="#d6c39a" stroke="${K}" stroke-width="2"/><path d="M-14 -20L-20 -32Q0 -26 20 -32L14 -20Z" fill="#d6c39a" stroke="${K}" stroke-width="2"/><path d="M-4 -34L4 -52L11 -49L4 -31" fill="#bfe0f7" stroke="${K}" stroke-width="1.6"/></g>
<path d="M0 250Q200 232 400 250V262H0Z" fill="#c9a96b"/>${t(200, 40, 15, 'Guagua Youth River Network', { fill: '#0f3d2e', w: 600 })}${t(200, 84, 40, 'River Clean-Up', { fill: '#0f3d2e', w: 800 })}${t(200, 110, 17, 'Come and lend a hand!', { fill: '#0f3d2e', w: 600 })}
${row(294, cal, 'Saturday, 18 October', '6:00 to 10:00 AM')}${row(346, pin, 'Guagua river landing', 'Assembly point')}${row(398, glove, 'Gloves, sacks and drinking water', 'Provided for all volunteers')}${row(450, cap, 'Community service hours', 'Credited to student volunteers')}${row(502, ppl, '200 slots only', 'Open to youth and residents')}
<rect y="540" width="400" height="100" fill="#14532d"/>${t(200, 581, 18, 'Register at the barangay hall', { fill: '#fff', w: 700 })}${t(200, 608, 18, 'on or before 15 October.', { fill: '#fff', w: 700 })}`)

// vc07 -------------------------------------------------------------------
export const vc07 = svg(560, `<rect width="400" height="560" fill="#fbf3e4"/><rect width="400" height="236" fill="${c.maroon}"/>
<g transform="translate(300 142) rotate(8)"><rect x="-66" y="-66" width="132" height="152" rx="5" fill="#fff" stroke="${K}" stroke-width="2"/>${[-36, -16, 4, 24, 44, 64].map(y => `<path d="M-40 ${y}H54" stroke="#b9cbe0" stroke-width="2"/>`).join('')}<path d="M-46 -66V86" stroke="#e08a8a" stroke-width="2"/>${[-50, -26, -2, 22, 46, 70].map(y => `<circle cx="-57" cy="${y}" r="4" fill="${c.maroon}"/>`).join('')}<path d="M-34 -21q6 -9 12 0t12 0t12 0t12 0M-34 -1q6 -9 12 0t12 0" fill="none" stroke="#2c3e68" stroke-width="2.4" stroke-linecap="round"/><g transform="translate(-6 -4) rotate(-50)"><path d="M0 0L16 -8H84V8H16Z" fill="#f2b84b" stroke="${K}" stroke-width="2"/><path d="M0 0L16 -8V8Z" fill="#f4dfc0" stroke="${K}" stroke-width="2"/><rect x="76" y="-8" width="14" height="16" fill="#e58b8b" stroke="${K}" stroke-width="2"/></g></g>
${t(24, 40, 14.5, 'Samahang Pampanitikan', { fill: '#ffe2b0', w: 600, a: 'start' })}${['Libreng', 'Palihan sa', 'Pagsulat'].map((l, i) => t(24, 94 + i * 42, 36, l, { fill: '#fff', w: 700, a: 'start', f: serif })).join('')}${t(24, 214, 15, 'Halina at sumulat!', { fill: '#fff', a: 'start' })}
${[['Setyembre 26, Sabado', '8:00 n.u. hanggang 12:00 n.t.'], ['Silid-aklatan ng paaralan', ''], ['Para sa mga mag-aaral', 'ng Grade 11 at Grade 12'], ['Tatlumpung upuan lamang:', 'unang dating, unang silbi']].reduce(([g, y], [a, b]) => [g + `<rect x="24" y="${y - 13}" width="5" height="${b ? 38 : 18}" fill="${c.maroon}"/>` + t(42, y + 2, 16, a, { w: 700, a: 'start' }) + (b ? t(42, y + 23, 15.5, b, { a: 'start' }) : ''), y + (b ? 50 : 32)], ['', 266])[0]}
<rect x="22" y="462" width="356" height="76" rx="8" fill="#fff" stroke="${c.maroon}" stroke-width="2"/>${t(200, 494, 16, 'Magpalista hanggang Setyembre 22.', { w: 700 })}${t(200, 518, 15.5, 'Magdala ng sariling kuwaderno.')}`)

// vc11 -------------------------------------------------------------------
export const vc11 = svg(560, `<rect width="400" height="560" fill="#16213a"/><path d="M76 190L8 322H262L132 182Z" fill="#665a32"/>
<rect y="322" width="400" height="16" fill="#8a5a34"/><g stroke="${K}" stroke-width="2"><path d="M70 318H128V322H70Z" fill="#c8553d"/><path d="M99 318L64 236L98 178" fill="none" stroke="#c8553d" stroke-width="7"/><path d="M72 190L98 152L134 182Z" fill="#c8553d"/><path d="M118 316Q150 300 182 314Q214 300 246 316V322H118Z" fill="#fff"/></g>
<g transform="translate(316 238)"><rect x="-52" y="-68" width="104" height="152" rx="6" fill="#43557a" stroke="#0b1222" stroke-width="2.5"/><rect x="-42" y="-58" width="84" height="62" rx="3" fill="#0f182c"/><g transform="rotate(-8)"><rect x="-13" y="-53" width="27" height="50" rx="5" fill="#d8dfeb"/><rect x="-10" y="-47" width="21" height="36" fill="#2d3a55"/></g><rect x="-42" y="12" width="84" height="62" rx="3" fill="#5a6f99" stroke="#0b1222" stroke-width="2"/><path d="M-9 38V31a9 9 0 0 1 18 0V38" fill="none" stroke="#f2b84b" stroke-width="4"/><rect x="-14" y="37" width="28" height="22" rx="4" fill="#f2b84b"/></g>
${t(24, 40, 16, 'Tahimik Study Lounge', { fill: '#f7d98a', w: 700, a: 'start' })}${t(24, 88, 39, 'No Notifications.', { fill: '#fff', w: 800, a: 'start' })}${t(24, 118, 17, 'A quiet place to study.', { fill: '#e8ecf5', a: 'start' })}
<rect y="338" width="400" height="222" fill="#fbf6ea"/>${[['Phone lockers at the door', 372], ['Open daily, 6:00 AM to 11:00 PM', 406], ['Free brewed coffee after the second hour', 440]].map(([s, y]) => `<path d="M26 ${y - 5}l5 5 9 -11" fill="none" stroke="#1f7a4d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` + t(52, y, 16.5, s, { w: 600, a: 'start' })).join('')}
<rect x="22" y="468" width="356" height="66" rx="10" fill="#f2b84b"/>${t(200, 509, 22, 'Student rate: PHP 60 per hour', { w: 800 })}`)

// Infographics -----------------------------------------------------------
const icon = (d, col) => `<svg viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const I = {
  phone: 'M7 2.5h10v19H7zM10.5 18.5h3', book: 'M12 6C9 4 5 4 3 5v13c2-1 6-1 9 1 3-2 7-2 9-1V5c-2-1-6-1-9 1zM12 6v13', home: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-5.5h4V20', moon: 'M19.5 14.5A8.5 8.5 0 1 1 9.5 4.500a7 7 0 0 0 10 10z',
  bin: 'M4 6.500h16M9 6V3.500h6V6M6 6.500 7 21h10l1-14.500M10 10.500v6.500M14 10.500v6.500', bottle: 'M10 2.500h4V6l2 3v12.500H8V9l2-3zM8 12.500h8M8 17h8', paper: 'M6 2.500h8.500L19 7v14.500H6zM14 2.500V7.500h5M9 12h7M9 16h7', bowl: 'M3 11.500h18a9 9 0 0 1-6 8.500H9a9 9 0 0 1-6-8.500zM8.500 8c-1-1.500 1-2.500 0-4.500M13 8c-1-1.500 1-2.500 0-4.500',
  chats: 'M3 4h12v8.500H8L4.500 15.500v-3H3zM17.500 9H21v8.500h-1.500v3L16 17.500h-6v-2', mute: 'M6 17h12.500M7.500 17V11a4.500 4.500 0 0 1 9 0v6M10.500 20a1.700 1.700 0 0 0 3 0M4 4l16 17', clock: 'M12 3a9 9 0 1 0 .1 0M12 7.500V12l3.500 2', cal: 'M4 5.500h16v15H4zM4 10h16M8 3v4.500M16 3v4.500M10 13.500l4 4M14 13.500l-4 4',
}
const info = ({ title, sub, stats, foot, bg, ink, css = '' }) => page(`<div class="hd"><div class="t">${esc(title)}</div><div class="u">${esc(sub)}</div></div><div class="st">${stats.map(([ic, n, unit, label, pct]) => `<div class="k"><div class="ic">${icon(I[ic], ink)}</div><div><div class="n">${esc(n)}${unit ? `<span> ${esc(unit)}</span>` : ''}</div>${pct ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}<div class="l">${esc(label)}</div></div></div>`).join('')}</div><div class="ft">${foot.map(esc).join('<br>')}</div>`, { css: `${bleed}
.hd{background:${ink};color:#fff;padding:22px 24px 20px}.t{font-size:24px;font-weight:800;line-height:1.2}.u{font-size:14.5px;margin-top:5px}
.st{background:${bg};padding:14px 20px}.k{display:flex;gap:16px;align-items:center;background:#fff;border-radius:12px;padding:13px 16px;margin:9px 0}.k>div:last-child{flex:1}
.ic{width:52px;height:52px;border-radius:50%;background:${bg};flex:none;padding:11px}#fig .ic svg{width:30px;height:30px}
.n{font-size:33px;font-weight:800;line-height:1.1;color:${ink}}.n span{font-size:20px}.l{font-size:15px;line-height:1.35;margin-top:2px}
.bar{height:9px;border:1px solid ${ink};border-radius:5px;margin:6px 0 5px;overflow:hidden}.bar i{display:block;height:100%;background:${ink}}
.ft{font-size:13px;color:${c.muted};padding:13px 24px 18px}${css}` })

export const va01 = info({ title: 'How Grade 12 Students Spend Their Day', sub: 'What 1,240 students in Central Luzon told us', bg: '#e6ecf8', ink: '#23407c',
  stats: [['phone', '6.4', 'hrs', 'average daily screen time on a phone'], ['book', '2.1', 'hrs', 'average daily time on schoolwork outside class'], ['home', '47', 'mins', 'average daily time on household chores'], ['moon', '11%', '', 'reported eight hours of sleep on a school night', 11]],
  foot: ['Source: Senior High Time-Use Survey, 1,240 Grade 12 students, Central Luzon.', 'Note: All figures are self-reported.'] })
export const va02 = info({ title: 'Basura ng Paaralan sa Loob ng Isang Linggo', sub: 'Talaan ng nakolektang basura sa paaralan', bg: '#e4f1e6', ink: '#1c5c3a',
  stats: [['bin', '214', 'kg', 'kabuuang basurang nakolekta sa isang linggo'], ['bottle', '58%', '', 'plastik mula sa sachet at bote', 58], ['paper', '21%', '', 'papel at karton', 21], ['bowl', '9', 'kg', 'natirang pagkain na naitatapon kada araw']],
  foot: ['Pinagmulan: Panloob na pagtatala ng paaralan.'] })
export const vc04 = info({ title: 'Inside the Class Group Chat', sub: 'How students use their class chats', bg: '#efe9f7', ink: '#54307f',
  stats: [['chats', '9', '', 'group chats the average student belongs to'], ['mute', '62%', '', 'mute at least one class group chat', 62], ['clock', '3 mins', '', 'median time to first reply to a question'], ['cal', '18%', '', 'have missed a deadline that was posted only in a group chat', 18]],
  foot: ['Survey of 1,050 students. All figures are self-reported.'], css: '.k{border-radius:18px 18px 18px 4px}' })
