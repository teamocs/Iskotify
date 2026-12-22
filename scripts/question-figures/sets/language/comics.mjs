// Sixteen four-panel strips. Each strip is written in story order; `order` is the
// keyed answer (order[k] = the display position of story step k), so the printed
// numbering is derived from the key and cannot drift from it.
import { page, esc } from '../../base.mjs'
import { INK, SKIN, P, g, path, rect, circ, ell, line, txt, scribble, person, boy, girl } from './kit.mjs'

const W = 180, H = 214, F = 204 // panel art box and the floor line people stand on
const css = `
.strip{display:grid;grid-template-columns:1fr 1fr;gap:10px 8px}
.pn{position:relative;width:180px;border:2px solid ${INK};border-radius:6px;overflow:hidden;background:#fff}
.cap{display:flex;align-items:center;gap:6px;height:30px;padding:0 6px 0 5px;background:#fff6dc;border-bottom:2px solid ${INK};font-size:13px;font-weight:600;line-height:1;white-space:nowrap}
.num{flex:none;width:21px;height:21px;border-radius:50%;background:${INK};color:#fff;font-size:14px;font-weight:700;text-align:center;line-height:20px}
.art{position:relative;width:176px;height:${H}px;overflow:hidden}
#fig .art>svg{position:absolute;left:0;top:0;width:176px;height:${H}px;overflow:hidden}
.say{position:absolute;background:#fff;border:1.8px solid ${INK};border-radius:11px;padding:4px 7px 5px;font-size:13px;line-height:1.2;font-weight:600;text-align:center;text-wrap:balance}
#fig .say svg{position:absolute;bottom:-11px;width:15px;height:13px}`

/** Speech bubble: x/y/w place it, tail is the px from the panel's left edge. */
const say = (t, { x = 5, y = 5, w, tail = 60, lean = 0 } = {}) => {
  const tx = tail - x - 9
  return `<div class="say" style="left:${x}px;top:${y}px;${w ? `width:${w}px` : `max-width:${W - 4 - 2 * x}px`}">${esc(t)}${tail === null ? '' : `<svg style="left:${tx}px" viewBox="0 0 15 13"><path d="M1,1.5L${7 + lean},12L14,1.5" fill="#fff" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M1.6,.8H13.4" stroke="#fff" stroke-width="2.4"/></svg>`}</div>`
}
const strip = (order, steps) => {
  const cells = []
  steps.forEach(([cap, art, ...bubbles], k) => {
    const n = order[k]
    cells[n - 1] = `<div class="pn"><div class="cap"><span class="num">${n}</span>${esc(cap)}</div><div class="art"><svg viewBox="2 0 176 ${H}">${art}</svg>${bubbles.map(b => say(...b)).join('')}</div></div>`
  })
  return {
    html: page(`<div class="strip">${cells.join('')}</div>`, { css }),
    mustContain: steps.flatMap(([cap, , ...b]) => [cap, ...b.map(x => x[0])]),
  }
}

// ---------- settings ----------
const room = (wall = '#f7e7cf', floor = '#d9b48a', y = 178) => rect(0, 0, W, H, wall, { rx: 0, sw: 0 }) + rect(0, y, W, H - y, floor, { rx: 0, sw: 0 }) + line(0, y, W, y, INK, 1.4)
const out = (sky = '#cdeaf6', ground = '#a9cf8a', y = 172) => rect(0, 0, W, H, sky, { rx: 0, sw: 0 }) + rect(0, y, W, H - y, ground, { rx: 0, sw: 0 }) + line(0, y, W, y, INK, 1.4)
const night = () => room('#5b6391', '#7a6a86')
const classroom = (inner = '') => room('#fbeed6', '#d9b48a') + g(90, 138, P.board(150, 70, inner))
const rain = () => Array.from({ length: 34 }, (_, i) => line((i * 37) % 178, 62 + (i * 53) % 118, (i * 37) % 178 - 3, 72 + (i * 53) % 118, '#5b8db0', 1.4)).join('')
const poster = (x, y, w, h, lines, fill = '#fff', size = 13) => g(x, y, P.sheet(w, h, lines.map((t, i) => txt(0, -h + 17 + i * 15, t, { size, fill: i ? INK : '#800000', w: 700 })).join(''), fill) + g(0, -h + 1, P.tack()))
const desk = (x, w = 100, h = 42) => g(x, F + 4, P.counter(w, h))
const scoreStrip = (a, b, t) => rect(4, 60, 170, 23, '#26262c', { rx: 5 }) + txt(35, 76, `HOME ${a}`, { fill: '#ffc94d' }) + txt(103, 76, `GUEST ${b}`, { fill: '#ffc94d' }) + txt(156, 76, t, { fill: '#ff9d90' })
const seat = 222 // feet line for a cropped person sitting behind a desk

// ---------- casts ----------
const migo = { ...boy, hair: 'spiky', glasses: true, skin: SKIN.tan }
const lia = { ...girl, hair: 'pony', skin: SKIN.tan }
const teo = { ...boy, hair: 'curly', skin: SKIN.brown }
const ben = { ...boy, hair: 'part', skin: SKIN.tan }
const jun = { ...boy, hair: 'short', skin: SKIN.fair }
const amina = { ...girl, hijab: '#7f5aa2', wear: 'long', skin: SKIN.tan }
const carlo = { ...boy, hair: 'short', skin: SKIN.brown }
const ana = { ...girl, hair: 'bob', skin: SKIN.fair }
const tess = { ...girl, hair: 'pigtails', skin: SKIN.brown }
const joy = { ...girl, hair: 'long', skin: SKIN.tan }
const maam = { hair: 'bob', hairCol: '#4a2f2a', glasses: true, top: '#2f86a6', bottom: '#3c3844', wear: 'skirt', skin: SKIN.tan }
const sir = { hair: 'part', stache: true, top: '#f0e3c0', trim: '#f0e3c0', bottom: '#5b5563', skin: SKIN.brown }
const nanay = { hair: 'pony', hairCol: '#3a2a28', top: '#e89aa8', bottom: '#8e5ea2', wear: 'skirt', skin: SKIN.tan }
const lola = { hair: 'bun', hairCol: '#c9c5cc', glasses: true, top: '#8e5ea2', bottom: '#5b5563', wear: 'skirt', skin: SKIN.tan }
const kap = { hair: 'thin', stache: true, top: '#f7f0dc', sleeve: 'long', bottom: '#5b5563', skin: SKIN.brown }
const home = o => ({ ...o, trim: undefined, lace: undefined, tie: undefined, top: '#f2b632', bottom: '#5aa9c9', wear: 'shorts', shoe: '#c98f55' })

export const comics = {
  // Cramming for a test
  strip_40bd1b36e4: strip([2, 1, 3, 4], [
    ['Sunday, 9:00 PM', night() + g(26, 140, P.window(44, 56, '#27305c', g(-8, -40, P.moon()))) + poster(134, 134, 70, 42, ['MONDAY:', 'EXAM'])
      + person(58, F, { ...home(migo), mood: 'shock', hands: [[-20, -90], [20, -90]] }), ['The exam is tomorrow, and I have not studied!', { tail: 58 }]],
    ['Monday, 3:00 AM', night() + g(150, 146, P.window(40, 50, '#27305c', g(6, -30, P.moon()))) + g(150, 96, '') + person(78, seat, { ...home(migo), crop: true, mood: 'tired', hands: [[-24, -58], [24, -58]] })
      + desk(90, 164, 40) + g(74, 172, P.openBook(), { s: 1.1 }) + g(28, 170, P.books(['#b23a48', '#2f6690', '#e0a030', '#4c9a5b'])) + g(122, 170, P.mug()) + g(152, 170, P.lamp()), ['Coffee will keep me up. Five more chapters!', { tail: 78 }]],
    ['Monday, 8:00 AM', classroom() + person(134, F - 8, { ...maam, s: 0.94, mood: 'stern', look: -0.8, hands: [[-24, -70], [20, -42]] })
      + person(56, seat, { ...migo, crop: true, mood: 'sleep', headAt: [-4, -77], headTilt: -12, hands: [[-34, -56], [30, -56]] }) + desk(56, 100, 42) + g(84, 168, P.paper(24, 6)) + txt(30, 108, 'z', { size: 15, fill: '#fff' }) + txt(42, 95, 'Z', { size: 19, fill: '#fff' }), ['Wake up! You have not answered a single item.', { tail: 132 }]],
    ['The next Sunday', room('#dcefe3') + poster(134, 140, 72, 70, ['STUDY', 'PLAN'], '#fff') + g(134, 136, ['M', 'T', 'W'].map((d, i) => txt(-22 + i * 22, -20, d, { size: 13 }) + path(`M${-27 + i * 22},-10l4,4l7,-9`, 'none', 2)).join(''))
      + person(62, seat, { ...home(migo), crop: true, mood: 'happy', look: 0.4, hands: [[-24, -58], [22, -58]] }) + desk(80, 140, 40) + g(62, 172, P.openBook(), { s: 1.1 }) + g(124, 170, P.plant(), { s: 0.8 }), ['Never again! I will study a little every day.', { tail: 62 }]],
  ]),
  // The school shoe
  strip_47935b6c1d: strip([3, 2, 1, 4], [
    ['Monday, 7:00 AM', room('#e4eef4', '#c9ccd6') + rect(112, 84, 46, 94, '#c98f55') + circ(120, 134, 2.6, '#f2c14e', 1.2) + person(70, F, { ...lia, mood: 'worried', look: 0.6, feet: [[-8, 0], [20, -12]], knees: [undefined, 'right'], hands: [[-22, -44], [24, -52]] })
      + path('M80,197L106,205L104,211L79,203Z', '#6a4b3a') + path('M108,186l7,-4M110,194l8,1', 'none', 1.8), ['Oh no! The sole of my shoe is coming off!', { tail: 70 }]],
    ['Monday, 7:05 AM', room('#e4eef4', '#c9ccd6') + g(90, F, P.bench(130)) + person(66, F + 16, { ...lia, mood: 'focus', look: 0.7, crop: true, hands: [[-6, -48], [38, -52]] })
      + path('M52,176H84L88,190H50Z', '#33406e') + path('M80,184L112,178', 'none', 11).replace(`stroke="${INK}"`, `stroke="${INK}"`) + path('M80,184L112,178', 'none', 0).replace('fill="none"', `fill="none" stroke="${lia.skin}" stroke-width="8" stroke-linecap="round"`)
      + g(118, 186, path('M-10,-12L-10,0H16Q18,-7 6,-9L0,-13Z', '#2f2a33') + rect(-4, -12, 5, 13, '#d9dbe2', { sw: 1.1 }) + rect(4, -10, 5, 11, '#d9dbe2', { sw: 1.1 })) + circ(146, 168, 9, '#d9dbe2') + circ(146, 168, 4, '#fff') + path('M137,168L112,172', 'none', 2.4), ['Some tape will hold it together for now.', { tail: 66 }]],
    ['Monday, 4:30 PM', out('#9fb4c4', '#8d96a3', 168) + rain() + ell(112, 200, 56, 8, '#6fa9cf') + person(62, F - 2, { ...lia, mood: 'sad', look: 0.6, feet: [[-8, 0], [12, 0]], sockOnly: 1, hands: [[-24, -46], [24, -56]] })
      + g(122, 200, path('M-14,-12L-14,-3H18Q19,-9 6,-10L-2,-14Z', '#2f2a33') + path('M-16,2H18', 'none', 4) + path('M-6,-6q-10,-10 -18,-6M8,-4q8,-12 16,-8', 'none', 2.6).replace(`stroke="${INK}"`, 'stroke="#f0f1f5"')), ['The rain soaked the tape, and my shoe fell apart!', { tail: 60 }]],
    ['Saturday, 9:00 AM', out('#cdeaf6', '#d8c7a5', 178) + rect(82, 70, 90, 108, '#f2d9a8') + path('M76,68H178L170,82H84Z', '#d1495b') + rect(88, 85, 78, 34, '#fff') + txt(127, 99, 'SHOE') + txt(127, 113, 'REPAIR')
      + person(130, seat + 6, { ...kap, s: 0.78, crop: true, mood: 'happy', look: -0.6, headAt: [0, -103], top: '#5aa9c9', sleeve: 'short', hands: [[-28, -56], [20, -66]] }) + g(128, F + 4, P.counter(94, 36)) + person(42, F, { ...home(lia), mood: 'happy', look: 0.7, hands: [[-22, -44], [28, -58]], hold: ['', g(4, 2, path('M-10,-12L-10,0H16Q18,-7 6,-9L0,-13Z', '#2f2a33'))] }), ['Next time, I will fix it properly right away.', { tail: 42 }]],
  ]),
  // Skipping breakfast
  strip_c159253bae: strip([3, 1, 2, 4], [
    ['Tuesday, 6:50 AM', room('#dfe6f5') + g(140, 128, P.window(44, 48, '#ffe9b8')) + person(62, F + 24, { ...home(teo), crop: true, mood: 'shock', look: 0.6, hands: [[-24, -78], [30, -76]] }) + g(82, F + 2, P.bed(146)) + rect(150, 178, 26, 28, '#c98f55') + g(162, 178, P.alarm(6, 50), { s: 0.95 }), ['I overslept! Class starts at 7:15!', { tail: 62 }]],
    ['Tuesday, 7:00 AM', room('#f9e2d0') + person(140, F - 6, { ...nanay, s: 0.94, mood: 'worried', look: -0.8, hands: [[-30, -62], [20, -44]], hold: [ell(-8, -5, 17, 4, '#fff') + ell(-12, -9, 6, 4, '#fff', 1.2) + circ(-12, -10, 2, '#f2b632', 0) + ell(0, -9, 7, 4, '#fdf6e9', 1.2), ''] })
      + person(50, F, { ...teo, mood: 'shout', look: -0.8, lean: -9, hands: [[-30, -66], [24, -62]], elbows: ['down', 'down'], feet: [[-22, 0], [26, -14]], knees: ['left', 'left'], toes: [-1, -1] }) + path('M88,170h12M90,180h14M86,190h12', 'none', 2), ['No time for breakfast, Nanay! I am late!', { tail: 50 }]],
    ['Tuesday, 9:30 AM', room('#e2f1ee', '#cfd8dc') + rect(18, 78, 34, 34, '#fff') + path('M35,84V106M24,95H46', 'none', 0).replace('fill="none"', 'fill="none" stroke="#d1495b" stroke-width="7"') + person(134, F, { ...nanay, hair: 'bun', hairCol: '#3a2a28', top: '#fff', bottom: '#fff', mood: 'talk', look: -0.8, hands: [[-26, -58], [20, -44]] })
      + person(60, F + 24, { ...teo, crop: true, mood: 'dizzy', headTilt: -10, hands: [[-24, -56], [16, -60]] }) + g(68, F + 2, P.bed(120, '#bfe0d8')), ['You fainted because you have not eaten.', { tail: 130 }]],
    ['Wednesday, 6:00 AM', room('#f9e2d0') + g(136, 132, P.window(48, 52, '#ffe9b8', circ(0, -14, 9, '#f6b53c', 0))) + person(72, seat, { ...teo, crop: true, mood: 'happy', hands: [[-28, -54], [18, -84]], hold: ['', path('M0,0L-8,-6', 'none', 2.4)] }) + desk(90, 164, 40)
      + g(70, 170, ell(0, -3, 24, 5, '#fff') + ell(-8, -8, 9, 5, '#fff', 1.2) + circ(-8, -9, 2.8, '#f2b632', 0) + ell(9, -7, 9, 5, '#fdf6e9', 1.2)) + g(124, 170, P.mug('#5aa9c9')) + g(154, 170, P.alarm(6, 0), { s: 0.9 }), ['From now on, I will wake up early and eat first.', { tail: 72 }]],
  ]),
  // Copied homework
  strip_e599778661: strip([4, 3, 2, 1], [
    ['Monday, 7:05 AM', classroom() + person(80, seat, { ...ben, crop: true, mood: 'shock', look: 0.3, hands: [[-26, -80], [28, -80]] }) + desk(84, 140, 40) + g(120, 170, path('M-18,0V-22Q-18,-30 -8,-30H8Q18,-30 18,-22V0Z', '#d1495b') + rect(-11, -14, 22, 12, '#b23a48')) + g(66, 170, P.openBook()), ['I forgot to do my math homework!', { tail: 80 }]],
    ['Monday, 7:10 AM', classroom() + person(46, seat, { ...ben, crop: true, mood: 'talk', look: 0.8, hands: [[-18, -56], [18, -58]] }) + person(134, seat, { ...jun, crop: true, mood: 'worried', look: -0.6, hands: [[-22, -58], [24, -58]] }) + desk(90, 170, 40) + g(56, 171, P.openBook(), { s: 0.95 }) + g(116, 171, P.openBook(), { s: 0.95 }) + g(66, 166, path('M0,0L8,-14', 'none', 3)), ['Quick! Let me copy your answers!', { tail: 46 }]],
    ['Monday, 2:00 PM', classroom() + person(118, F, { ...maam, mood: 'stern', look: -0.7, hands: [[-24, -70], [28, -70]], hold: [g(-2, 6, P.sheet(26, 34, scribble(-9, -14, 18, 2, 6) + txt(0, -18, '0', { size: 16, fill: '#c0232c', w: 700 }))), g(4, 6, P.sheet(26, 34, scribble(-9, -14, 18, 2, 6) + txt(0, -18, '0', { size: 16, fill: '#c0232c', w: 700 })))] })
      + person(40, F, { ...ben, s: 0.94, mood: 'sad', look: 0.6 }), ['Same mistakes on both papers! Zero for you two.', { tail: 116 }]],
    ['Monday, 7:00 PM', night() + g(140, 138, P.window(46, 54, '#27305c', g(8, -32, P.moon()))) + person(70, seat, { ...home(ben), top: '#4c9a5b', crop: true, mood: 'calm', hands: [[-24, -56], [20, -58]], hold: ['', path('M0,2L8,-13', 'none', 3)] }) + desk(86, 160, 40) + g(66, 172, P.openBook(), { s: 1.1 }) + g(142, 170, P.lamp()), ['I have learned my lesson. I will do my own work.', { tail: 70 }]],
  ]),
  // The school garden
  strip_3c0a3d2c20: strip([4, 2, 3, 1], [
    ['June', out('#f7ead0', '#d3b07c') + g(150, 100, circ(0, 0, 13, '#f6b53c', 0)) + person(50, F - 12, { ...amina, s: 0.95, mood: 'worried', look: 0.6 }) + person(104, F - 14, { ...carlo, s: 0.95, mood: 'sad', look: 0.4 }) + path('M118,212L126,192H176V212Z', '#a87848') + [134, 150, 166].map(x => path(`M${x},196q-1,-14 6,-15q5,1 4,7M${x},190q-7,-3 -8,3`, 'none', 2.4).replace(`stroke="${INK}"`, 'stroke="#8a6a2f"')).join('') + path('M130,204h14M150,206h16', 'none', 1.1), ['Our school garden is dying!', { tail: 52 }]],
    ['July', out() + person(48, F - 10, { ...amina, s: 0.95, mood: 'happy', look: 0.7, hands: [[-22, -44], [30, -60]], hold: ['', g(8, 12, P.wateringCan())] }) + g(118, 162, P.drops(5)) + person(148, F - 18, { ...carlo, s: 0.9, mood: 'talk', look: -0.4 })
      + path('M84,212L92,190H176V212Z', '#7a4a2a') + [104, 124].map(x => path(`M${x},196v-9q-6,-5 -8,1q5,3 8,2q6,-6 9,0q-4,4 -9,1`, '#6fb35e', 1.3)).join('') + g(156, 208, path('M-15,0Q-19,-16 -10,-22H10Q19,-16 15,0Z', '#d9c39a') + path('M-10,-22q10,5 20,0', 'none', 1.4)), ['We will water it and add compost every day.', { tail: 50 }]],
    ['September', out() + person(48, F - 14, { ...amina, s: 0.95, mood: 'cheer', look: 0.6, hands: [[-24, -92], [28, -60]] }) + person(140, F - 26, { ...carlo, s: 0.9, mood: 'laugh', look: -0.5, hands: [[-24, -74], [22, -44]], hold: [path('M0,-2q-8,4 -6,16q6,6 11,0q3,-12 -5,-16Z', '#6b3f86') + path('M-4,-2q4,-6 9,0', '#4c9a5b', 1.2), ''] })
      + path('M70,212L78,194H176V212Z', '#7a4a2a') + [88, 122, 158].map(x => g(x, 200, P.bush(34, '#4c9a5b') + path('M-6,-10q-5,3 -3,10q4,3 7,0q1,-8 -4,-10ZM8,-9q-5,3 -3,9q4,3 7,0q1,-7 -4,-9Z', '#6b3f86', 1.2))).join(''), ['Look! The eggplants are ready to pick!', { tail: 50 }]],
    ['October', room('#fdf0cf', '#d9b48a') + rect(84, 66, 88, 23, '#800000') + txt(128, 83, 'CANTEEN', { fill: '#fff', size: 14 }) + person(134, seat + 4, { ...nanay, apron: '#fff', crop: true, mood: 'happy', look: -0.6, hands: [[-30, -60], [20, -56]] }) + g(132, F + 4, P.counter(88, 46)) + person(46, F, { ...amina, mood: 'laugh', look: 0.5, hands: [[-22, -46], [30, -62]], hold: ['', ell(6, -3, 15, 4, '#fff') + path('M-4,-5q10,-10 20,0Z', '#6b3f86', 1.2)] }) + g(150, 162, ell(0, -4, 16, 5, '#fff') + path('M-10,-6q10,-9 20,0Z', '#4c9a5b', 1.2)), ['Eggplants from our garden!', { tail: 46 }]],
  ]),
  // The footbridge
  strip_b637ec6528: strip([4, 3, 2, 1], [
    ['3 August', out('#c5d6e0', '#a9cf8a', 160) + path('M96,160C84,180 92,200 86,214H180V160Z', '#6fa9cf') + path('M108,176q8,-5 16,0t16,0M116,194q8,-5 16,0t16,0t14,0', 'none', 1.6).replace(`stroke="${INK}"`, 'stroke="#fff"') + person(36, F - 6, { ...tess, s: 0.95, mood: 'worried', look: 0.7, hands: [[-22, -44], [28, -72]] }) + person(80, F - 26, { ...jun, s: 0.9, mood: 'sad', look: 0.7 }), ['The creek is too deep. We cannot get to school!', { tail: 40 }]],
    ['5 August', room('#e9e2d2') + rect(86, 68, 86, 23, '#fff') + txt(129, 84, 'BARANGAY', { fill: '#800000' }) + person(128, seat, { ...kap, crop: true, mood: 'happy', look: -0.6, hands: [[-26, -58], [24, -56]] }) + g(130, F + 4, P.counter(92, 42)) + person(44, F, { ...tess, mood: 'talk', look: 0.7, hands: [[-22, -44], [30, -66]], hold: ['', g(6, 4, P.paper(24, 30))] }), ['Captain, please read our letter. We need a footbridge.', { tail: 44 }]],
    ['20 August', out('#cdeaf6', '#a9cf8a', 160) + rect(0, 182, W, 32, '#6fa9cf', { rx: 0, sw: 0 }) + path('M10,206q8,-5 16,0t16,0M112,206q8,-5 16,0t16,0', 'none', 1.6).replace(`stroke="${INK}"`, 'stroke="#fff"') + rect(30, 178, 9, 34, '#8d6748') + rect(100, 178, 9, 34, '#8d6748') + rect(0, 170, 124, 10, '#c98f55') + path('M20,170v10M44,170v10M68,170v10M92,170v10', 'none', 1.2)
      + person(38, 170, { ...kap, s: 0.82, stache: false, hair: 'short', hardhat: '#f2b632', top: '#e2772f', mood: 'happy', look: 0.6, hands: [[-22, -44], [28, -60]], hold: ['', path('M0,4L6,-20', 'none', 3) + rect(-3, -28, 18, 9, '#8a8794')] }) + person(94, 170, { ...sir, s: 0.82, stache: false, hardhat: '#f2b632', top: '#e2772f', trim: undefined, mood: 'talk', look: 0.5, hands: [[-22, -44], [30, -54]], hold: ['', rect(-4, -4, 44, 7, '#c98f55')] }), ['A few more planks, and the bridge is done!', { tail: 94 }]],
    ['21 August', out('#cdeaf6', '#a9cf8a', 160) + rect(0, 184, W, 30, '#6fa9cf', { rx: 0, sw: 0 }) + path('M10,206q8,-5 16,0t16,0M112,206q8,-5 16,0t16,0', 'none', 1.6).replace(`stroke="${INK}"`, 'stroke="#fff"') + [22, 90, 158].map(x => rect(x - 4, 180, 9, 32, '#8d6748')).join('') + path('M22,132V172M90,132V172M158,132V172M0,136H180', 'none', 4).replace(`stroke="${INK}"`, 'stroke="#8d6748"')
      + rect(0, 172, W, 10, '#c98f55', { rx: 0 }) + Array.from({ length: 8 }, (_, i) => line(i * 24 + 6, 172, i * 24 + 6, 182, INK, 1.2)).join('') + person(56, 172, { ...tess, s: 0.86, mood: 'cheer', look: 0.6, hands: [[-24, -90], [24, -46]], feet: [[-12, 0], [12, 0]], toes: [1, 1] }) + person(124, 172, { ...jun, s: 0.86, mood: 'laugh', look: 0.4, feet: [[-12, 0], [12, 0]], toes: [1, 1] }), ['Now we can cross with dry shoes!', { tail: 56 }]],
  ]),
  // The missing cat
  strip_decbc4d8dc: strip([4, 2, 1, 3], [
    ['Friday, 6:00 PM', room('#f3d9b8') + g(38, 142, P.window(44, 50, '#f3a46b')) + person(92, F - 4, { ...home(ana), top: '#e89aa8', mood: 'worried', look: -0.6, hands: [[-24, -86], [24, -86]] }) + g(148, F + 2, P.bowl()) + path('M120,122q4,-6 9,0t9,0M130,136q4,-6 9,0t9,0', 'none', 0) + g(146, 162, txt(0, 0, '?', { size: 26, fill: '#800000', w: 700 })), ['Muning! Dinner time! Where are you?', { tail: 92 }]],
    ['Saturday, 8:00 AM', out('#cdeaf6', '#c9ccd6', 178) + rect(94, 66, 86, 112, '#e8d3b2', { rx: 0 }) + g(136, 160, P.sheet(68, 84, txt(0, -68, 'MISSING', { fill: '#b3202c', w: 700, size: 14 }) + g(-2, -8, P.cat(), { s: 0.82 }))) + person(48, F, { ...home(ana), top: '#e89aa8', mood: 'sad', look: 0.7, hands: [[-22, -44], [44, -78]] }) + g(26, F - 40, ''), ['Please help me look for my cat.', { tail: 48 }]],
    ['Saturday, 3:00 PM', out('#cdeaf6', '#a9cf8a') + g(146, 182, P.tree(1.25)) + g(134, F, P.cat('lost'), { s: 0.84 }) + person(56, F, { ...home(teo), mood: 'talk', look: 0.6, hands: [[-24, -94], [28, -58]], hold: [g(0, 8, P.phone()), ''] }), ['Hello? I found the cat from your poster!', { tail: 56 }]],
    ['Saturday, 4:00 PM', room('#f3d9b8') + person(56, F, { ...home(ana), top: '#e89aa8', mood: 'laugh', look: 0.4, hands: [[-8, -50], [22, -50]], over: g(8, -44, P.cat(), { s: 0.68 }) }) + person(136, F - 4, { ...home(teo), mood: 'happy', look: -0.7, hands: [[-28, -80], [22, -44]] }), ['Welcome home, Muning! Thank you, Teo!', { tail: 56 }]],
  ]),
  // The robot
  strip_42287a5f70: strip([2, 1, 3, 4], [
    ['Day 1', room('#e4eaf6') + rect(56, 66, 119, 24, '#800000') + txt(115.5, 83, 'ROBOT CONTEST', { fill: '#fff' }) + person(48, seat, { ...joy, crop: true, mood: 'cheer', look: 0.6, hands: [[-24, -58], [26, -78]], hold: ['', P.wrench()] }) + person(130, seat + 10, { ...migo, crop: true, mood: 'happy', look: -0.6, hands: [[-26, -80], [20, -78]] }) + desk(90, 170, 40) + rect(74, 154, 28, 16, '#5aa9c9', { rx: 4 }) + circ(118, 165, 5.5, '#3c3844') + circ(150, 165, 5.5, '#3c3844') + rect(26, 160, 14, 10, '#a9d6e5'), ['Let us build a robot for the contest!', { tail: 48 }]],
    ['Day 6', room('#e4eaf6') + rect(0, 70, 26, 144, '#c97f63', { rx: 0 }) + path('M0,92H26M0,114H26M0,136H26M0,158H26M0,180H26M12,70V92M18,92V114M10,114V136M18,136V158M10,158V180M17,180V214', 'none', 1.1) + g(46, F, P.robot('x'), { r: -10 }) + g(56, 144, P.smoke()) + path('M30,176l-8,-5M30,186h-9M30,196l-8,5', 'none', 2) + person(94, F - 10, { ...joy, s: 0.92, mood: 'worried', look: -0.7, hands: [[-22, -84], [22, -84]] }) + person(146, F - 8, { ...migo, s: 0.92, mood: 'sad', look: -0.7 }), ['It turns the wrong way and hits the wall!', { tail: 96 }]],
    ['Day 9', room('#e4eaf6') + g(148, 116, P.bulb()) + person(48, seat, { ...joy, crop: true, mood: 'laugh', look: 0.6, hands: [[-24, -58], [24, -56]] }) + person(112, seat, { ...migo, crop: true, mood: 'cheer', look: -0.2, hands: [[-18, -58], [28, -92]], hold: ['', path('M0,0C-4,-10 6,-12 2,-20', 'none', 2.4).replace(`stroke="${INK}"`, 'stroke="#d1495b"') + rect(-4, -28, 12, 9, '#f2b632', { sw: 1.3 })] }) + desk(90, 170, 40) + g(82, 170, P.robot(), { s: 0.8 }), ['I found it! Two wires were switched!', { tail: 112 }]],
    ['Day 12', room('#fbeed6', '#e9e4ee') + rect(56, 66, 119, 24, '#800000') + txt(115.5, 83, 'ROBOT CONTEST', { fill: '#fff' }) + path('M0,206C40,192 60,212 180,200', 'none', 4) + g(94, 206, P.robot(), { s: 1.05 }) + g(146, 206, path('M0,0V-60', 'none', 3) + path('M1,-60H31V-40H1Z', '#fff') + path('M1,-60h10v7h-10ZM21,-60h10v7h-10ZM11,-53h10v7h-10ZM1,-46h10v6h-10ZM21,-46h10v6h-10Z', INK, 0)) + person(34, F - 14, { ...joy, s: 0.88, mood: 'laugh', look: 0.5, hands: [[-24, -92], [22, -44]] }), ['Our robot finished the course!', { tail: 40 }]],
  ]),
  // Too many games
  strip_73c8d9f08e: strip([1, 2, 4, 3], [
    ['Every night in May', night() + g(140, 138, P.window(46, 54, '#27305c', g(8, -32, P.moon()))) + g(28, 104, P.clock(12, 30, 16)) + person(74, F + 24, { ...home(carlo), crop: true, mood: 'focus', hands: [[-10, -66], [12, -66]], over: g(1, -58, P.phone(), { s: 1.2 }) }) + g(88, F + 2, P.bed(150)), ['Just one more game...', { tail: 74 }]],
    ['Friday, 1 June'.replace('Friday, ', ''), classroom() + person(128, F, { ...maam, mood: 'stern', look: -0.7, hands: [[-28, -72], [22, -44]], hold: [g(-4, 8, P.sheet(36, 44, txt(0, -24, '4/20', { size: 14, fill: '#c0232c', w: 700 }) + scribble(-12, -16, 24, 3, 5))), ''] }) + person(42, F, { ...carlo, mood: 'sad', look: 0.6 }), ['Your scores are falling. You might fail this subject.', { tail: 126 }]],
    ['That evening', night() + person(58, F, { ...home(carlo), mood: 'determined', look: 0.6, hands: [[-22, -44], [44, -66]], hold: ['', g(0, 6, P.phone('#6a6572'))] }) + rect(88, 178, 78, 30, '#c98f55') + g(126, 178, P.box(56, 30, 'PHONE', '#7fa7c9')), ['I must stop. No more games on school nights.', { tail: 58 }]],
    ['The week after', night() + g(28, 100, P.clock(8, 0, 16)) + person(72, seat, { ...home(carlo), crop: true, mood: 'calm', hands: [[-24, -56], [20, -58]], hold: ['', path('M0,2L8,-13', 'none', 3)] }) + desk(90, 170, 40) + g(66, 172, P.openBook(), { s: 1.05 }) + g(142, 170, P.shutBox(56, 24, 'PHONE')), ['Homework first. This is my fifth night in a row!', { tail: 72 }]],
  ]),
  // Fun run for the library
  strip_82263ba525: strip([2, 4, 3, 1], [
    ['1 October', out('#cdeaf6', '#c9ccd6', 178) + g(137, 168, P.sheet(76, 88, txt(0, -70, 'FUN RUN', { fill: '#800000', w: 700, size: 15 }) + txt(0, -51, '17 October', {}) + txt(0, -33, 'For our', {}) + txt(0, -17, 'library', {}), '#fff6dc')) + person(38, F, { ...tess, mood: 'shout', look: 0.4, hands: [[-24, -46], [24, -84]], hold: ['', g(6, 0, P.mega(), { s: 0.95 })] }), ['Join our fun run! Sign up next week!', { tail: 46 }]],
    ['8 October', room('#e4eef4', '#c9ccd6') + rect(82, 64, 88, 22, '#800000') + txt(126, 80, 'FUN RUN', { fill: '#fff' }) + person(124, seat, { ...tess, crop: true, mood: 'happy', look: -0.6, hands: [[-24, -58], [24, -56]] }) + g(128, F + 4, P.counter(98, 42)) + g(112, 166, P.shutBox(44, 22, 'FEES', '#e0a030')) + person(42, F, { ...jun, mood: 'talk', look: 0.6, hands: [[-22, -44], [32, -70]], hold: ['', rect(-4, -12, 24, 12, '#e9a9b8', { sw: 1.3 }) + circ(8, -6, 3, '#fff', 0.8)] }), ['Here is my registration fee.', { tail: 42 }]],
    ['17 October', out('#cdeaf6', '#b9bcc8', 176) + path('M10,176V88H170V176', 'none', 6).replace(`stroke="${INK}"`, 'stroke="#800000"') + rect(10, 74, 160, 26, '#800000') + txt(90, 92, 'START', { fill: '#fff', size: 16, w: 700 })
      + [[40, jun, 3, '#e2572f'], [92, tess, 7, '#2f86a6'], [146, teo, 5, '#4c9a5b']].map(([x, o, b, col], i) => person(x, F - (i % 2 ? 0 : 6), { ...o, s: 0.78, trim: undefined, tie: undefined, lace: undefined, top: col, bottom: '#2b2f45', wear: 'shorts', bib: b, mood: i === 1 ? 'laugh' : 'determined', look: 0.7, lean: 6, hands: [[-27, -60], [27, -66]], elbows: ['down', 'down'], feet: [[-24, -16], [18, 0]], knees: ['right', 'right'], toes: [1, 1], shoe: '#f7f7fa' })).join(''), ['Ready, set, go!', { tail: 92 }]],
    ['20 October', room('#efe6d6') + rect(4, 70, 172, 62, '#a87541') + rect(8, 74, 164, 54, '#7a5230') + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => i > 9 ? '' : rect(12 + i * 16, 84 + (i % 3) * 5, 11, 44 - (i % 3) * 5, ['#b23a48', '#2f6690', '#e0a030', '#4c9a5b'][i % 4], { rx: 1, sw: 1.2 })).join('') + person(40, F, { ...tess, mood: 'cheer', look: 0.6, hands: [[-22, -44], [18, -46]] }) + person(140, F, { ...maam, mood: 'laugh', look: -0.6, hands: [[-18, -46], [22, -44]] }) + g(90, 180, P.sheet(112, 38, txt(0, -21, 'FUN RUN FUND', { size: 13, fill: '#800000', w: 700 }) + txt(0, -6, '₱25,000', { size: 14, w: 700 }), '#e6f4e6')), ['This money is for new library books, Ma\'am.', { tail: 40 }]],
  ]),
  // Concert for canned goods
  strip_f9b954c4af: strip([1, 3, 2, 4], [
    ['1 December', classroom(txt(22, -49, 'BENEFIT', { fill: '#fff' }) + txt(22, -33, 'CONCERT', { fill: '#fff' }) + txt(22, -14, '12 December', { fill: '#ffe08a' })) + person(38, F, { ...joy, mood: 'talk', look: 0.5, hands: [[-22, -44], [30, -72]] }), ['Your ticket to our concert is two cans of food!', { tail: 38 }]],
    ['9 December', room('#e4eef4', '#c9ccd6') + poster(136, 126, 76, 44, ['CONCERT', 'TICKETS'], '#fff6dc') + person(54, F, { ...ana, mood: 'happy', look: 0.6, hands: [[-22, -44], [44, -70]], hold: ['', g(0, 0, P.can())] }) + g(114, 176, P.can('#4c9a5b')) + g(128, 178, P.can('#e0a030')) + g(142, 176, P.can('#2f6690')) + g(154, 178, P.can()) + g(132, F + 4, P.box(76, 34, 'CANS').replace(/^<path[^>]*>/, '')), ['Two cans, please! See you on Saturday.', { tail: 54 }]],
    ['12 December', rect(0, 0, W, H, '#3a2f5c', { rx: 0, sw: 0 }) + path('M30,60L0,190H70ZM150,60L110,190H180Z', '#f2d06b', 0, 'opacity=".28"') + rect(0, 184, W, 30, '#7a4a2a', { rx: 0 }) + person(56, F - 8, { ...joy, top: '#d1495b', bottom: '#2b2f45', tie: undefined, trim: undefined, mood: 'cheer', hands: [[-24, -48], [14, -76]] }) + g(74, F - 6, P.mic(72)) + person(132, F - 8, { ...teo, top: '#2f86a6', trim: undefined, lace: undefined, mood: 'laugh', look: -0.4, hands: [[-10, -46], [34, -74]], over: g(-4, -34, P.guitar(), { r: 52, s: 0.85 }) }) + txt(102, 98, '♪', { size: 22, fill: '#ffe08a' }) + txt(160, 84, '♫', { size: 22, fill: '#ffe08a' }), ['Thank you all for coming tonight!', { tail: 56 }]],
    ['14 December', out('#cdeaf6', '#c9ccd6', 178) + rect(78, 66, 98, 112, '#f2d9a8', { rx: 0 }) + rect(62, 60, 114, 22, '#fff') + txt(119, 76, 'RELIEF CENTER', { fill: '#800000' }) + person(40, F, { ...joy, s: 0.88, mood: 'happy', look: 0.6, hands: [[-6, -42], [26, -44]] }) + person(144, F, { ...kap, s: 0.88, cap: '#2f6690', mood: 'laugh', look: -0.6, hands: [[-28, -44], [12, -44]] }) + g(90, 186, P.box(60, 32, 'CANS').replace(/^<path[^>]*>/, '')) + g(90, F + 4, P.box(60, 30, 'CANS').replace(/^<path[^>]*>/, '')), ['We collected 300 cans for the flood victims.', { tail: 42 }]],
  ]),
  // The quiz bee
  strip_924990304a: strip([3, 4, 1, 2], [
    ['January', room('#f2e6d8') + poster(132, 146, 78, 74, ['QUIZ BEE', '20 March']) + g(132, 142, P.trophy(), { s: 0.85 }) + person(50, F, { ...ana, glasses: true, mood: 'worried', look: 0.7, hands: [[-22, -44], [14, -80]], elbows: [undefined, 'down'] }), ['Our school has never won the quiz bee!', { tail: 50 }]],
    ['February', room('#dcefe3') + g(28, 128, P.window(38, 46)) + person(52, seat, { ...ana, glasses: true, crop: true, mood: 'talk', look: 0.6, hands: [[-24, -58], [22, -58]] }) + person(132, seat, { ...sir, crop: true, mood: 'happy', look: -0.6, hands: [[-24, -82], [20, -58]], hold: [g(-2, 4, P.sheet(26, 22, txt(0, -5, '?', { size: 16, fill: '#800000' }), '#fff6dc')), ''] }) + desk(90, 170, 40) + g(56, 171, P.openBook()) + g(152, 170, P.books(['#2f6690', '#e0a030'])), ['Next card, Sir! We practice until six.', { tail: 52 }]],
    ['20 March, 3:00 PM', room('#cfd9ee', '#8f7aa8') + rect(68, 64, 46, 28, '#26262c', { rx: 5 }) + txt(91, 84, '9 : 9', { size: 17, fill: '#ffc94d' }) + person(48, seat, { ...ana, glasses: true, crop: true, mood: 'determined', look: 0.2, hands: [[-22, -92], [22, -56]] }) + person(134, seat, { ...jun, crop: true, top: '#cfe3c2', trim: '#4c9a5b', lace: undefined, mood: 'worried', hands: [[-24, -56], [24, -56]] }) + g(46, F + 4, P.counter(78, 42)) + g(134, F + 4, P.counter(78, 42)) + g(68, 166, path('M-8,0H8V-3H-8Z', '#6a6572', 1.2) + path('M-6,-3Q0,-12 6,-3Z', '#d1495b', 1.2)), ['A tie! I know the last answer!', { tail: 48 }]],
    ['20 March, 3:05 PM', room('#cfd9ee', '#8f7aa8') + [[20, 90], [44, 76], [150, 84], [166, 110], [130, 72], [26, 126], [160, 140], [72, 72]].map(([x, y], i) => rect(x, y, 5, 8, ['#d1495b', '#f2b632', '#4c9a5b', '#fff'][i % 4], { sw: 0, extra: `transform="rotate(${i * 40} ${x} ${y})"` })).join('') + person(66, F, { ...ana, glasses: true, mood: 'laugh', hands: [[-24, -92], [24, -92]], elbows: ['left', 'right'] }) + g(66, F - 82, '') + person(132, F, { ...sir, mood: 'cheer', look: -0.5, hands: [[-24, -74], [24, -74]] }) + g(98, F + 2, P.trophy(), { s: 1.05 }), ['We won, 10 to 9! Our first trophy!', { tail: 66 }]],
  ]),
  // The basketball game
  strip_c77428782b: strip([4, 2, 1, 3], [
    ['Monday', room('#f4dcc0', '#d99a5e') + person(126, F, { ...sir, cap: '#800000', top: '#800000', trim: undefined, mood: 'stern', look: -0.6, hands: [[-18, -56], [20, -44]], hold: [rect(-14, -14, 20, 26, '#c98f55') + rect(-12, -11, 16, 21, '#fff', { sw: 0.8 }), ''] }) + person(38, F, { ...teo, trim: undefined, lace: undefined, top: '#2f6690', bottom: '#2f6690', wear: 'shorts', bib: 8, mood: 'worried', look: 0.6 }), ['On Friday, we face last year\'s champions.', { tail: 122 }]],
    ['Tuesday to Thursday', out('#f8c79a', '#d99a5e', 178) + g(142, 126, P.hoop()) + line(142, 92, 142, 92) + path('M166,178V92H160', 'none', 4) + person(56, F, { ...teo, trim: undefined, lace: undefined, top: '#f0f1f5', bottom: '#2f6690', wear: 'shorts', mood: 'determined', look: 0.7, hands: [[-24, -58], [28, -100]], elbows: ['left', 'right'], hold: ['', ''] }) + g(86, 102, P.ball(10)) + g(120, F + 2, P.ball(9)) + g(144, F + 4, P.ball(9)), ['Fifty more shots before dark!', { tail: 50 }]],
    ['Friday, last seconds', room('#f4dcc0', '#d99a5e') + scoreStrip('60', '61', '0:03') + g(152, 134, P.hoop(), { s: 0.95 }) + person(66, F - 14, { ...teo, s: 0.8, shadow: false, trim: undefined, lace: undefined, top: '#2f6690', bottom: '#2f6690', wear: 'shorts', bib: 8, mood: 'shout', look: 0.7, hands: [[-24, -58], [24, -110]], feet: [[-14, -4], [8, -2]], elbows: ['down', 'down'], knees: ['right', 'right'], toes: [1, 1] }) + ell(66, F + 2, 24, 4, 'rgba(43,36,48,.18)', 0) + path('M98,96Q118,84 134,98', 'none', 1.8, 'stroke-dasharray="4 4"') + g(86, 103, P.ball(8)), ['Three seconds left! Shoot!', { tail: null }]],
    ['Friday, final score', room('#f4dcc0', '#d99a5e') + scoreStrip('62', '61', '0:00') + person(48, F, { ...teo, s: 0.86, trim: undefined, lace: undefined, top: '#2f6690', bottom: '#2f6690', wear: 'shorts', bib: 8, mood: 'laugh', look: 0.4, hands: [[-24, -92], [30, -80]] }) + person(122, F, { ...sir, s: 0.86, cap: '#800000', top: '#800000', trim: undefined, mood: 'cheer', look: -0.5, hands: [[-32, -80], [24, -92]] }), ['We beat the champions!', { tail: 46 }]],
  ]),
  // Lola's bibingka
  strip_a3b2561db3: strip([3, 4, 2, 1], [
    ['1 December', room('#f3e2ee') + rect(108, 72, 62, 106, '#a87541') + rect(113, 78, 52, 44, '#c98f55') + rect(113, 128, 52, 44, '#c98f55') + g(128, 122, P.books(['#b23a48', '#2f6690'])) + person(62, F, { ...home(ben), top: '#4c9a5b', mood: 'cheer', look: 0.3, hands: [[-20, -62], [26, -66]], hold: ['', g(2, 8, P.notebook('#d98e2b'))] }), ['Wow! I found Lola\'s old bibingka recipe!', { tail: 60 }]],
    ['5 December', room('#fdf0cf') + person(50, seat - 4, { ...lola, crop: true, mood: 'talk', look: 0.6, hands: [[-24, -58], [28, -76]] }) + person(122, seat - 4, { ...home(ben), top: '#4c9a5b', crop: true, mood: 'happy', look: -0.5, hands: [[-24, -80], [20, -56]], hold: [path('M0,4L-8,16', 'none', 4), ''] }) + desk(90, 170, 44) + g(88, 168, path('M-22,-18H22Q20,0 10,0H-10Q-20,0 -22,-18Z', '#fff') + ell(0, -18, 22, 4.5, '#f7e3ae')) + g(150, 166, P.notebook('#d98e2b'), { s: 0.8 }), ['I will show you how, apo. Mix it slowly.', { tail: 50 }]],
    ['12 December', room('#fdf0cf') + g(120, 118, P.smoke(), { s: 1.2 }) + g(144, 138, P.smoke(), { s: 0.9 }) + person(54, F, { ...home(ben), top: '#4c9a5b', apron: '#fff', mood: 'shock', look: 0.6, hands: [[-24, -84], [24, -62]] }) + g(126, F + 4, P.counter(90, 46)) + g(126, 162, P.bibingka(true), { s: 1.2 }), ['Oh no! I burned my very first one!', { tail: 54 }]],
    ['24 December', room('#fdf0cf') + path('M93,60V74', 'none', 1.4) + g(93, 88, P.parol(15)) + person(56, seat - 4, { ...lola, crop: true, mood: 'laugh', look: 0.5, hands: [[-24, -58], [14, -84]] }) + person(128, seat + 4, { ...home(ben), top: '#4c9a5b', apron: '#fff', crop: true, mood: 'happy', look: -0.5, hands: [[-24, -76], [22, -76]] }) + desk(90, 170, 44) + g(90, 168, P.bibingka(), { s: 1.3 }), ['Golden and soft! It tastes just like mine!', { tail: 56 }]],
  ]),
  // Salt water and mung beans
  strip_d443bf3739: strip([4, 1, 2, 3], [
    ['Day 1', room('#dcefe3') + g(146, 128, P.window(42, 50)) + person(62, seat, { ...lia, crop: true, mood: 'talk', hands: [[-30, -78], [28, -78]] }) + desk(90, 170, 40) + g(36, 170, P.cup('A', 0)) + g(92, 170, P.cup('B', 0)) + g(144, 170, rect(-20, -26, 40, 26, '#bfe3f5') + rect(-9, -32, 18, 6, '#2f6690') + txt(0, -8, 'SALT', { size: 13 })), ['A gets tap water. B gets salt water.', { tail: 62 }]],
    ['Day 7', room('#dcefe3') + g(28, 128, P.window(38, 50)) + person(82, seat, { ...lia, crop: true, mood: 'talk', look: 0.6, hands: [[-24, -56], [30, -62]] }) + desk(90, 170, 40) + g(36, 170, P.paper(26, 32)) + g(128, 170, P.cup('A', 30)) + g(160, 170, P.cup('B', 8)) + g(111, 170, rect(-4, -66, 8, 66, '#f2c14e', { sw: 1.2 }) + Array.from({ length: 10 }, (_, i) => line(-4, -6 - i * 6, i % 2 ? 0 : 2, -6 - i * 6, INK, 1)).join('')), ['Plant A is 6 cm tall. Plant B is only 2 cm.', { tail: 82 }]],
    ['Day 14', room('#dcefe3') + person(64, seat, { ...lia, crop: true, mood: 'cheer', look: 0.5, hands: [[-24, -58], [24, -96]] }) + desk(90, 170, 40) + g(112, 170, P.cup('A', 56)) + g(150, 170, P.cup('B', 16, true)), ['So salt water stops the plant from growing!', { tail: 62 }]],
    ['Day 15', room('#fbeed6') + g(124, 152, P.sheet(96, 82, txt(0, -64, 'FINDINGS', { fill: '#800000', w: 700 }) + g(-26, -4, P.cup('A', 26), { s: 0.8 }) + g(24, -4, P.cup('B', 10, true), { s: 0.8 }))) + person(40, F, { ...lia, mood: 'talk', look: 0.3, hands: [[-22, -44], [32, -74]] }) + g(100, F + 8, '') + [96, 140].map((x, i) => g(x, F + 12, circ(0, -22, 15, INK) + path('M-22,4Q-20,-8 0,-8T22,4Z', '#fff'))).join(''), ['Good morning, class. This is our report.', { tail: 40 }]],
  ]),
  // The commuting survey
  strip_de56c5a39b: strip([1, 4, 2, 3], [
    ['Monday', classroom(txt(0, -51, 'SURVEY', { fill: '#ffe08a' })) + person(44, seat, { ...amina, crop: true, mood: 'happy', look: 0.5, hands: [[-24, -58], [22, -58]] }) + person(136, seat, { ...migo, crop: true, mood: 'talk', look: -0.5, hands: [[-24, -58], [24, -58]] }) + desk(90, 170, 40) + g(90, 172, P.paper(34, 12)), ['Our question will be, "How do you go home?"', { tail: 136 }]],
    ['Tuesday', out('#cdeaf6', '#c9ccd6', 178) + rect(108, 72, 14, 106, '#c97f63') + rect(104, 66, 22, 9, '#e2b57f') + g(158, 178, P.tree(1.05)) + person(46, F, { ...amina, mood: 'talk', look: 0.6, hands: [[-10, -56], [20, -60]], hold: [rect(-3, -20, 22, 28, '#c98f55') + rect(0, -17, 16, 23, '#fff', { sw: 0.8 }) + scribble(3, -11, 10, 3, 5), ''] }) + person(132, F, { ...jun, mood: 'happy', look: -0.6, hands: [[-24, -78], [22, -44]] }), ['How do you go home?', { x: 5, w: 92, tail: 46 }], ['By jeepney.', { x: 101, w: 71, tail: 136 }]],
    ['Thursday', room('#e4eaf6') + person(46, seat, { ...amina, crop: true, mood: 'cheer', look: 0.6, hands: [[-24, -58], [26, -80]] }) + desk(90, 170, 40) + g(120, 170, rect(-48, -82, 96, 76, '#2b2430', { rx: 4 }) + rect(-44, -78, 88, 68, '#fff', { rx: 1, sw: 0 }) + path('M-56,0H56L50,-6H-50Z', '#b9bcc8') + [[-30, 18, '#5aa9c9'], [0, 50, '#800000'], [30, 12, '#e0a030']].map(([x, h, c]) => rect(x - 9, -16 - h, 18, h, c, { rx: 0, sw: 1.2 })).join('') + line(-42, -16, 42, -16)), ['Look at the count! Most students ride a jeepney.', { tail: 46 }]],
    ['Friday', room('#efe6d6') + g(102, 142, P.sheet(80, 74, txt(0, -57, 'RESULTS', { fill: '#800000' }) + [[-24, 14, '#5aa9c9'], [0, 40, '#800000'], [24, 10, '#e0a030']].map(([x, h, c]) => rect(x - 9, -6 - h, 18, h, c, { rx: 0, sw: 1.2 })).join('') + line(-35, -6, 35, -6))) + person(32, F, { ...amina, mood: 'talk', look: 0.5, hands: [[-22, -46], [28, -76]] }) + person(152, F + 2, { ...maam, s: 0.76, mood: 'happy', look: -0.7, hands: [[-10, -56], [14, -56]] }), ['Ma\'am, our data show we need a jeepney stop.', { tail: 38 }]],
  ]),
}
