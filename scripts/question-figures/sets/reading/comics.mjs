import { page, c } from '../../base.mjs'
import { person, bubble, strip } from './people.mjs'
const K = c.ink, st = `stroke="${K}" stroke-width="1.6"`
const phone = (x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-8" y="-14" width="16" height="28" rx="3" fill="#2b2f3a" ${st}/><rect x="-5.5" y="-10" width="11" height="19" fill="#bfe0f7"/></g>`
const books = (x, y, w, seed = 0) => {
  const col = ['#b5523b', '#3f7a62', '#d9a441', '#42618f', '#8a5a83']; let g = '', at = x, i = seed
  while (at < x + w - 9) { const bw = 7 + (i * 5) % 6, h = 25 + (i * 7) % 11; g += `<rect x="${at}" y="${y - h}" width="${bw}" height="${h}" fill="${col[i % 5]}" stroke="${K}" stroke-width="1"/>`; at += bw + 0.5; i++ }
  return g
}
const shelf = () => `<rect x="-5" y="0" width="380" height="172" fill="#c99b6a"/>${[44, 86, 128, 170].map((y, k) => books(4, y, 360, k * 3) + `<rect x="-5" y="${y}" width="380" height="5" fill="#8d6238" stroke="${K}" stroke-width="1"/>`).join('')}`
const table = (y, col = '#d8a869') => `<rect x="-5" y="${y}" width="380" height="${218 - y}" fill="${col}" ${st}/><rect x="-5" y="${y}" width="380" height="7" fill="#fff" opacity=".28"/>`
const bg = f => `<rect width="368" height="214" fill="${f}"/>`

// vb07: enthusiasm in the chat, two people at the library
const nica = o => person({ style: 'long', shirt: '#d1495b', skin: '#e6b58d', ...o })
const texting = { x: 72, y: 100, s: 1.15, arms: [[-1, -35, 74, -8, 82], [1, 36, 76, 14, 68]] }
const held = phone(8, 60, -6)
const thumb = (x, y) => `<g transform="translate(${x} ${y})"><circle r="19" fill="#fff" stroke="#b9bdc9" stroke-width="1.5"/><text x="0" y="8" text-anchor="middle" font-size="21" style="font-family:'Segoe UI Emoji'">👍</text></g>`
const pane = (sky, orb) => `<rect x="282" y="126" width="66" height="62" fill="${sky}" ${st}/>${orb}<path d="M315 126V188M282 157H348" stroke="${K}" stroke-width="1.4"/>`
export const vb07 = page(strip([
  { cap: 'Friday, 2 PM', bg: '#fdeee0', art: `${pane('#cfe6f7', '<circle cx="332" cy="142" r="8" fill="#f9d65c"/>')}${nica({ ...texting, mouth: 'open', brow: 'up', look: 2, extra: held })}
    ${bubble({ x: 132, y: 38, w: 224, name: 'Nica (in the group chat)', lines: ['Group project at the library!', 'Saturday, 9 AM. Who’s in?'], tail: ['l', 48, 108, 100] })}` },
  { cap: 'Four hours later, three people reacted.', bg: '#e9eef8', art: `<rect x="42" y="42" width="284" height="172" rx="16" fill="#fff" ${st}/><circle cx="66" cy="63" r="9" fill="#d1495b"/><text x="83" y="68" font-size="14" font-weight="700">Project Group</text><path d="M42 82H326" stroke="${c.line}"/>
    <rect x="58" y="94" width="232" height="50" rx="12" fill="#e3e6ee"/><text x="70" y="115" font-size="14.5">Group project at the library!</text><text x="70" y="135" font-size="14.5">Saturday, 9 AM. Who’s in?</text>${thumb(84, 176)}${thumb(129, 176)}${thumb(174, 176)}` },
  { cap: 'Friday night', bg: '#d9dcf0', art: `${pane('#2c3a63', '<circle cx="332" cy="142" r="8" fill="#fff3bf"/>')}${nica({ ...texting, mouth: 'flat', brow: 'one', look: 1, extra: held })}
    ${bubble({ x: 132, y: 48, w: 212, name: 'Nica', size: 16, lines: ['So... who is actually', 'coming?'], tail: ['l', 42, 108, 100] })}` },
  { cap: 'Saturday, 9 AM, at the library', bg: '#c99b6a', art: `${shelf()}
    ${person({ x: 62, y: 136, style: 'short', shirt: '#4b7bb5', skin: '#c98f63', look: 3 })}${nica({ x: 306, y: 136, mouth: 'wry', lid: true, look: -2 })}
    <g ${st} fill="#b98552"><rect x="128" y="142" width="42" height="50" rx="5"/><rect x="198" y="142" width="42" height="50" rx="5"/></g>${table(184)}
    ${bubble({ x: 24, y: 36, w: 86, name: 'Paolo', lines: ['Just us?'], tail: ['b', 38, 62, 108] })}${bubble({ x: 160, y: 36, w: 196, name: 'Nica', size: 14.5, lines: ['Yup. The same two', 'people who always come.'], tail: ['b', 144, 305, 111] })}` },
]))

// vb08: eight syllables, all of them "ba"
const bisita = o => person({ style: 'hat', shirt: '#e08e45', skin: '#f0c8a0', hair: '#7a4b2a', ...o, extra: `<path d="M-14 33L10 66M14 33L10 66" stroke="${K}" stroke-width="2" fill="none"/><rect x="-6" y="58" width="30" height="20" rx="3" fill="#444b58" ${st}/><circle cx="9" cy="68" r="6" fill="#bfe0f7" ${st}/>` })
const lace = `<path d="M-11 31L0 58L11 31" fill="none" stroke="${c.maroon}" stroke-width="3"/><rect x="-8" y="56" width="16" height="19" rx="2" fill="#fff" ${st}/>`
const stud = o => person({ style: 'bob', shirt: '#f7f7fa', skin: '#dba678', ...o, extra: lace })
const rider = o => person({ style: 'curly', shirt: '#f7f7fa', skin: '#c48a5e', ...o, extra: lace })
const cab = `${bg('#cfd5df')}${[0, 92, 184, 276].map(x => `<rect x="${x + 5}" y="-4" width="82" height="170" fill="#dfe4ec" stroke="#a9b1bf" stroke-width="1.4"/>`).join('')}<rect y="166" width="368" height="6" fill="#8b93a3"/><rect y="172" width="368" height="42" fill="#b6bdca"/>`
const lift = `${bg('#f1e6d2')}<rect y="176" width="368" height="38" fill="#d9c7a5"/><rect width="70" height="214" fill="#aab2c0" ${st}/><rect x="290" width="80" height="214" fill="#aab2c0" ${st}/><g transform="translate(329 80)"><rect x="-19" y="-19" width="38" height="38" rx="4" fill="#23272f" ${st}/><text y="10" text-anchor="middle" font-size="27" font-weight="700" style="fill:#ffb454">6</text></g>`
export const vb08 = page(strip([
  { cap: 'Sa loob ng elevator', bg: '#cfd5df', art: `${cab}${bisita({ x: 58, y: 116, s: 1.1, mouth: 'open', brow: 'up', look: 2 })}${stud({ x: 310, y: 118, s: 1.1, look: -2 })}
    ${bubble({ x: 98, y: 38, w: 166, name: 'Bisita', lines: ['Ano ang ibig sabihin', 'ng narinig kong', '“bababa ba”?'], tail: ['l', 68, 80, 118] })}<text x="310" y="78" text-anchor="middle" font-size="13" font-weight="700" style="fill:${c.maroon}">Estudyante</text>` },
  { cap: 'Ikaanim na palapag', bg: '#f1e6d2', art: `${lift}${rider({ x: 126, y: 134, s: 1.1, mouth: 'open', brow: 'up', arms: [[1, 40, 66, 56, 42]] })}${bubble({ x: 100, y: 36, w: 176, name: 'Isa pang estudyante', size: 16, lines: ['Ba, bababa ba?'], tail: ['b', 40, 132, 106] })}` },
  { cap: 'Sa loob ng elevator', bg: '#cfd5df', art: `${cab}${stud({ x: 104, y: 108, s: 1.25, mouth: 'open' })}${bubble({ x: 166, y: 70, w: 160, name: 'Estudyante sa loob', size: 18, lines: ['Bababa.'], tail: ['l', 38, 134, 116] })}` },
  { cap: 'Pagsara ng pinto', bg: '#cfd5df', art: `${cab}${bisita({ x: 62, y: 126, s: 1.1, mouth: 'open', brow: 'up', look: 1, arms: [[1, 42, 66, 44, 36]] })}${stud({ x: 246, y: 142, look: -2 })}${rider({ x: 320, y: 142, look: -2 })}
    ${bubble({ x: 112, y: 36, w: 242, name: 'Bisita', size: 15, lines: ['Walong pantig, puro “ba,”', 'pero nagkaintindihan sila!'], tail: ['l', 52, 86, 122] })}` },
]))

// vc09: the logo is excellent
const marga = o => person({ style: 'bun', shirt: '#3f7a62', skin: '#e3b189', ...o })
const jolo = o => person({ style: 'short', shirt: '#e0a13a', skin: '#c98f63', ...o })
const bea = o => person({ style: 'long', shirt: '#8a6bb1', skin: '#efc39a', hair: '#4a2f22', ...o })
const logo = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-27" y="-25" width="54" height="50" fill="#fff" ${st}/><path d="M0 -18L17 -10V4Q15 15 0 20Q-15 15 -17 4V-10Z" fill="#f2c14e" ${st}/><path d="M-9 -4Q-4 -7 0 -3Q4 -7 9 -4V8Q4 5 0 9Q-4 5 -9 8Z" fill="#fff" ${st}/></g>`
const rev = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-41" y="-15" width="82" height="30" rx="3" fill="${c.maroon}" ${st}/><path d="M-39 18H40" stroke="#fff" stroke-width="3"/><path d="M-41 15V20H41V15" fill="none" ${st}/><text y="5" text-anchor="middle" font-size="13" font-weight="700" style="fill:#fff">REVIEWER</text></g>`
const room = bg('#e6f0ea')
export const vc09 = page(strip([
  { cap: 'The plan', bg: '#e6f0ea', art: `${room}${jolo({ x: 230, y: 136, look: -3 })}${bea({ x: 316, y: 136, look: -3 })}${marga({ x: 58, y: 126, s: 1.08, mouth: 'open', brow: 'up', look: 2 })}${table(180)}${rev(60, 188)}
    ${bubble({ x: 122, y: 30, w: 232, name: 'Marga', size: 15, lines: ['Saturday, four hours, no phones.', 'We finish this reviewer!'], tail: ['l', 52, 84, 124] })}` },
  { cap: 'Hour one', bg: '#e6f0ea', art: `${room}${marga({ x: 58, y: 136, mouth: 'flat', look: 3 })}${jolo({ x: 176, y: 138, mouth: 'open', brow: 'up' })}${bea({ x: 304, y: 138, mouth: 'open', brow: 'up', look: -2 })}${table(184)}${rev(58, 192)}
    ${bubble({ x: 106, y: 30, w: 128, name: 'Jolo', size: 14.5, lines: ['First, we need', 'a group name.'], tail: ['b', 70, 176, 109] })}${bubble({ x: 250, y: 44, w: 106, name: 'Bea', size: 14.5, lines: ['And a logo!'], tail: ['b', 54, 304, 109] })}` },
  { cap: 'Hour three', bg: '#e6f0ea', art: `${room}${marga({ x: 58, y: 136, mouth: 'flat', brow: 'one', look: 3 })}${jolo({ x: 166, y: 138, mouth: 'open' })}${bea({ x: 312, y: 138, mouth: 'open', brow: 'up' })}${table(184)}${logo(252, 172)}<circle cx="280" cy="180" r="7.5" fill="#efc39a" ${st}/>${rev(58, 192)}
    ${bubble({ x: 102, y: 30, w: 126, name: 'Jolo', size: 14.5, lines: ['Now, matching', 'shirts!'], tail: ['b', 64, 166, 109] })}${bubble({ x: 252, y: 30, w: 104, name: 'Bea', size: 14.5, lines: ['I finished', 'our logo!'], tail: ['b', 60, 312, 109] })}` },
  { cap: 'Hour four', bg: '#e6f0ea', art: `${room}${marga({ x: 60, y: 130, s: 1.08, mouth: 'wry', lid: true, brow: 'one' })}${jolo({ x: 246, y: 138, look: -2 })}${bea({ x: 322, y: 138, look: -2 })}${table(184)}${rev(62, 192)}${logo(162, 184, .85)}<circle cx="104" cy="190" r="7.5" fill="#e3b189" ${st}/>
    ${bubble({ x: 112, y: 30, w: 244, name: 'Marga', size: 15, lines: ['We have covered one page.', 'It is a very good logo, though.'], tail: ['l', 56, 86, 126] })}` },
], { under: true }))
