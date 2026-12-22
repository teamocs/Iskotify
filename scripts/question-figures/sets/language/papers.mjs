// Group chats, printed forms, menu boards and school notices.
import { page, esc, c } from '../../base.mjs'
import { INK, SKIN, P, avatar, boy, girl, g, path, circ, rect, ell } from './kit.mjs'

/** Hyphenated words and clock times never split across lines. */
export const words = t => esc(t).split(' ').map(w => (/[-:/]|₱/.test(w) ? `<span style="white-space:nowrap">${w}</span>` : w)).join(' ')
const SCHOOL = 'San Felipe High School'

// ---------- group chats ----------
const chatCss = `
#fig{background:#fff}
.ph{border:1.5px solid ${c.line};border-radius:18px;overflow:hidden;background:#fff}
.hd{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1.5px solid ${c.grid};background:#fafafc}
.hd svg.bk{width:12px!important;flex:none}
.pair{position:relative;width:50px;height:38px;flex:none}
.pair div{position:absolute;width:30px;height:30px;border-radius:50%;overflow:hidden;border:2px solid #fff}
.pair div:first-child{left:0;top:0}.pair div:last-child{left:18px;top:8px}
.nm{font-size:16px;font-weight:700;line-height:1.25}.sb{font-size:13px;color:${c.muted}}
.bd{padding:12px 12px 16px}
.dt{text-align:center;font-size:13px;color:${c.muted};margin-bottom:8px}
.m{display:flex;gap:8px;align-items:flex-end;margin-top:12px}
.m .av{width:34px;height:34px;flex:none;border-radius:50%;overflow:hidden}
.m .wh{font-size:13px;font-weight:600;color:${c.muted};margin:0 12px 3px}
.m .bb{padding:9px 13px;border-radius:18px;font-size:16px;line-height:1.35;background:#ececf1;border-bottom-left-radius:5px;max-width:262px;text-wrap:pretty}
.m.r{flex-direction:row-reverse}.m.r .wh{text-align:right}
.m.r .bb{color:#fff;border-radius:18px;border-bottom-right-radius:5px}
.in{display:flex;align-items:center;gap:10px;padding:10px 14px;border-top:1.5px solid ${c.grid}}
.in div{flex:1;border-radius:18px;background:#f0f0f4;color:${c.muted};font-size:14px;padding:7px 14px}
#fig .in svg{width:24px;flex:none}`
const chat = (title, tone, day, cast, msgs, clock) => {
  const [L] = Object.keys(cast), bg = n => (n === L ? '#ffe3b8' : '#cfe3f7')
  const [h, m0] = clock
  const time = i => `${h}:${String(m0 + i).padStart(2, '0')}`
  return {
    html: page(`<div class="ph"><div class="hd"><svg class="bk" viewBox="0 0 12 20"><path d="M10,2L2,10L10,18" fill="none" stroke="${tone}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <div class="pair">${Object.entries(cast).map(([n, o]) => `<div>${avatar(o, bg(n))}</div>`).join('')}</div><div><div class="nm">${esc(title)}</div><div class="sb">Group chat</div></div></div>
      <div class="bd"><div class="dt">${day}, ${time(0)} PM</div>${msgs.map(([n, t]) => `<div class="m${n === L ? '' : ' r'}"><div class="av">${avatar(cast[n], bg(n))}</div><div><div class="wh">${n}</div><div class="bb"${n === L ? '' : ` style="background:${tone}"`}>${words(t)}</div></div></div>`).join('')}</div>
      <div class="in"><div>Type a message</div><svg viewBox="0 0 24 24"><path d="M3,20L22,12L3,4V10L15,12L3,14Z" fill="${tone}"/></svg></div></div>`, { css: chatCss }),
    mustContain: [title, ...msgs.flatMap(([n, t]) => [n, t])],
  }
}
const F = { ...girl }, M = { ...boy }
export const chats = {
  chat_0a5c316d4b: chat('Clean-up drive', '#15703a', 'Thursday', { Bianca: { ...F, hair: 'pony' }, Rafa: { ...M, hair: 'spiky', skin: SKIN.brown } }, [
    ['Bianca', 'Less volunteers signed up this year.'], ['Rafa', 'We can still cover the north bank.'], ['Bianca', 'I will post a reminder tonight.'], ['Rafa', 'Tag the section pages too.']], [5, 12]),
  chat_207f1589f3: chat('Barangay youth council', '#1e40af', 'Tuesday', { Mavi: { ...M, hair: 'curly', skin: SKIN.brown }, Chloe: { ...F, hair: 'bob', skin: SKIN.fair } }, [
    ['Mavi', 'The committee have approved the budget.'], ['Chloe', 'Then we can order the materials.'], ['Mavi', 'I will draft the request letter.'], ['Chloe', 'Send it to me for review.']], [4, 30]),
  chat_404bda8224: chat('Org officers', '#800000', 'Wednesday', { Rain: { ...F, hair: 'long' }, Enzo: { ...M, hair: 'part', glasses: true } }, [
    ['Rain', 'The venue confirmed for Saturday.'], ['Enzo', 'Great, whose bringing the extension cords?'], ['Rain', 'I can bring two.'], ['Enzo', 'Then we are set.']], [6, 5]),
  chat_9b5c2815c9: chat('Fun run committee', '#9a3412', 'Monday', { Dex: { ...M, hair: 'short', cap: '#2f6690' }, Trisha: { ...F, hair: 'pigtails', skin: SKIN.brown } }, [
    ['Dex', 'The route is longer then last year.'], ['Trisha', 'By how much?'], ['Dex', 'About two kilometres.'], ['Trisha', 'Then we should move the water station.']], [7, 21]),
  chat_a715b87f07: chat('Scholarship applicants', '#5b3a8c', 'Friday', { Dana: { ...F, hair: 'bun', hairCol: '#4a2f2a', glasses: true, top: '#2f86a6' }, Skye: { ...F, hair: 'bob' } }, [
    ['Dana', 'Congratulations to everyone whom passed the screening!'], ['Skye', 'Thank you! When is the interview?'], ['Dana', 'Next Monday at nine.'], ['Skye', 'Noted, thank you.']], [3, 40]),
  chat_bcec873e5b: chat('Thesis group', '#0f6674', 'Sunday', { Kyla: { ...F, hijab: '#7f5aa2' }, Migs: { ...M, hair: 'spiky', glasses: true } }, [
    ['Kyla', 'Each of the surveys are encoded already.'], ['Migs', 'Nice, I will run the totals tonight.'], ['Kyla', 'Send me the sheet when you are done.'], ['Migs', 'Will do, before midnight.']], [8, 14]),
  chat_c33dae341d: chat('Debate team', '#1e40af', 'Saturday', { Shane: { ...F, hair: 'long', skin: SKIN.brown }, Jio: { ...M, hair: 'part', skin: SKIN.fair } }, [
    ['Shane', 'Their arguments was weaker in the second half.'], ['Jio', 'Agreed, especially on the third point.'], ['Shane', 'We can exploit that next round.'], ['Jio', 'I will prepare the counterpoints.']], [2, 8]),
  chat_d935dc95ac: chat('STEM 12-A study group', '#800000', 'Tuesday', { Bea: { ...F, hair: 'pony', skin: SKIN.fair }, Kian: { ...M, hair: 'curly' } }, [
    ['Bea', 'Did anyone save the reviewer link?'], ['Kian', 'Me and Nica printed it na kanina.'], ['Bea', 'Perfect, I will bring the folder tomorrow.'], ['Kian', 'See you at the library at eight.']], [9, 2]),
  chat_dfba32f76e: chat('Film club', '#3b3b46', 'Wednesday', { Nico: { ...M, hair: 'short', skin: SKIN.brown, glasses: true }, Elle: { ...F, hair: 'bob', hairCol: '#4a2f2a' } }, [
    ['Nico', 'We should of booked the studio earlier.'], ['Elle', 'It is fully reserved until March.'], ['Nico', 'Let us shoot outdoors instead.'], ['Elle', 'The rooftop is free on Saturday.']], [5, 47]),
  chat_f74b48faca: chat('Merch drop', '#9d174d', 'Monday', { Kaye: { ...F, hair: 'pigtails' }, Lance: { ...M, hair: 'spiky', skin: SKIN.fair } }, [
    ['Kaye', 'The stickers is arriving on Thursday.'], ['Lance', 'I will pick them up after class.'], ['Kaye', 'Thanks, bring the receipt too.'], ['Lance', 'Already in my bag.']], [4, 16]),
}

// ---------- shared school letterhead ----------
const seal = (tone, icon) => `<svg class="seal" viewBox="-24 -24 48 48">${circ(0, 0, 22, tone, 0)}<circle r="18.5" fill="none" stroke="#fff" stroke-width="1.4"/>${icon}</svg>`
const book = g(0, 9, path('M0,-1C-4,-4 -9,-4 -12,-3V-14C-9,-15 -4,-15 0,-12C4,-15 9,-15 12,-14V-3C9,-4 4,-4 0,-1ZM0,-12V-1', 'none', 0).replace('fill="none"', 'fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"'))

// ---------- forms ----------
const formCss = `
.sh{border:1.5px solid ${c.line};border-radius:4px;box-shadow:0 3px 0 #e2e2e8;padding:18px 18px 20px;background:#fffefb;margin-bottom:3px}
.lh{display:flex;gap:12px;align-items:center;border-bottom:2.5px solid var(--t);padding-bottom:12px}
#fig .seal{width:46px;flex:none}.lh b{display:block;font-size:15px}.lh span{font-size:13px;color:${c.muted}}
h1{font-size:20px;line-height:1.2;margin:14px 0 12px;text-align:center;color:var(--t)}
.f{display:flex;align-items:flex-end;gap:8px;margin-top:13px;font-size:14px}.f i{flex:1;border-bottom:1.4px solid #6b6b72;height:17px}
.f label{white-space:nowrap}
table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}th,td{border:1.4px solid #8a8a92;height:26px;padding:0 8px;text-align:left}th{background:#f1f1f5;font-weight:600}
.ck{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:10px;font-size:14px}.ck span{display:flex;align-items:center;gap:7px;width:140px}.ck i{width:14px;height:14px;border:1.5px solid ${c.ink};border-radius:2px}
.nt{margin-top:20px;border:1.6px solid var(--t);border-radius:6px;background:#faf6f2;padding:11px 13px;font-size:17px;line-height:1.4;font-weight:600;text-wrap:pretty}
.sg{display:flex;gap:22px;margin-top:30px}.sg div{flex:1;border-top:1.4px solid #6b6b72;padding-top:4px;text-align:center;font-size:13px;line-height:1.25}`
const f = (...ls) => `<div class="f">${ls.map(l => `<label>${l}</label><i></i>`).join('')}</div>`
const form = (title, office, tone, body, sigs, note) => ({
  html: page(`<div class="sh" style="--t:${tone}"><div class="lh">${seal(tone, book)}<div><b>${SCHOOL}</b><span>${office}</span></div></div><h1>${esc(title)}</h1>${body}
    <div class="sg">${sigs.map(s => `<div>${s}</div>`).join('')}</div><div class="nt">${words(note)}</div></div>`, { css: formCss }),
  mustContain: [title, note],
})
export const forms = {
  form_4b7ac1ab9e: form('Field Trip Consent', 'Office of Student Activities', '#800000',
    f('Name of student:') + f('Grade:', 'Section:') + f('Destination:') + f('Date of trip:') + f('Emergency contact number:') + '<div class="ck" style="margin-top:16px"><span style="width:auto"><i></i>I allow my child to join the trip.</span><span style="width:auto"><i></i>I do not allow my child to join the trip.</span></div>',
    ['Parent or guardian', 'Class adviser'], 'Note: Every student are required to bring a valid school ID.'),
  form_5e5974c734: form("Equipment Borrower's Slip", 'Science Laboratory', '#1e40af',
    f('Name:') + f('Section:', 'Date:') + `<table><tr><th style="width:60%">Item</th><th>Quantity</th></tr>${'<tr><td></td><td></td></tr>'.repeat(3)}</table>` + f('Date of return:'),
    ['Borrower', 'Laboratory custodian'], 'Note: All items must be returned in the same condition in which it was borrowed.'),
  form_609437930e: form('Club Registration Form', 'Office of Student Activities', '#15703a',
    f('Name:') + f('Grade:', 'Section:') + f('Contact number:') + '<div style="margin-top:16px;font-size:14px;font-weight:600">Choose one club:</div><div class="ck">' + ['Art Club', 'Chess Club', 'Debate Club', 'Drama Club', 'Music Club', 'Science Club'].map(x => `<span><i></i>${x}</span>`).join('') + '</div>',
    ['Student', 'Club adviser'], 'Note: Incomplete forms will not be process.'),
}

// ---------- menu boards ----------
const menuCss = `
.bd{border:9px solid #8a5a34;border-radius:8px;padding:20px 18px 18px;color:#fff;background:var(--b);outline:1.5px solid #5c3a1e;outline-offset:-10px}
#fig .bd .ic{width:124px;margin:0 auto 8px}
.bd h1{font:700 27px/1.15 Georgia,serif;text-align:center;color:var(--a)}
.bd .tg{text-align:center;font-size:14px;margin:4px 0 14px;color:#f3efe6}
.it{display:flex;align-items:baseline;gap:8px;font-size:17px;padding:6px 0}.it i{flex:1;border-bottom:2px dotted rgba(255,255,255,.5)}.it b{font-weight:700;color:var(--a)}
.nt{margin-top:16px;border:1.8px dashed var(--a);border-radius:8px;padding:11px 12px;font-size:17px;line-height:1.4;text-align:center;font-weight:600;text-wrap:balance}`
const cup = (body, extra = '') => `<svg class="ic" viewBox="-60 -62 120 74">${rect(-56, -61, 112, 72, '#fff6e6', { rx: 36, sw: 0 })}${extra}${body}</svg>`
const iced = (tea, pearls) => path('M-14,-40H14L10,0H-10Z', '#f7f3ea') + path('M-13,-32H13L10,-1H-10Z', tea, 0) + (pearls ? [[-6, -4], [0, -5], [6, -4], [-3, -9], [4, -9]].map(([x, y]) => circ(x, y, 2.4, '#2b1a14', 0)).join('') : '') + path('M-14,-40H14L10,0H-10Z') + path('M-16,-40Q-16,-48 0,-48T16,-40Z', '#dfe9ee') + path('M3,-46L8,-56', 'none', 4)
const hot = col => g(-2, 0, path('M14,-22q12,-2 9,8q-3,7 -11,4', 'none', 4) + path('M-16,-26H16V-8Q15,0 7,0H-7Q-15,0 -16,-8Z', col) + path('M-6,-32q-5,-6 0,-11t0,-11M6,-32q-5,-6 0,-11t0,-11', 'none', 0).replace('fill="none"', 'fill="none" stroke="#7a6f66" stroke-width="2.4" stroke-linecap="round"'))
const menu = (title, tag, bg, accent, icon, items, note) => ({
  html: page(`<div class="bd" style="--b:${bg};--a:${accent}">${icon}<h1>${esc(title)}</h1><div class="tg">${tag}</div>${items.map(([n, p]) => `<div class="it"><span>${n}</span><i></i><b>₱${p}</b></div>`).join('')}<div class="nt">${words(note)}</div></div>`, { css: menuCss }),
  mustContain: [title, note, ...items.map(i => i[0])],
})
export const menus = {
  menu_2f695ee941: menu('Boba Bar 63', 'Milk tea made fresh', '#3b2a4a', '#ffd9a0', cup(iced('#d9a066', true)), [['Classic Milk Tea', 85], ['Wintermelon Milk Tea', 95], ['Taro Milk Tea', 95], ['Mango Fruit Tea', 90], ['Matcha Latte', 110]], 'Add-ons are charged seperately at the counter. Open daily until 9:00 PM.'),
  menu_8b8ef16a3d: menu('Lantern Coffee Co.', 'Slow coffee, warm lights', '#23333b', '#ffd479', cup(hot('#d1495b'), g(-31, -34, P.parol(9)) + g(31, -34, P.parol(9))), [['Brewed Coffee', 80], ['Caramel Latte', 130], ['Spanish Latte', 135], ['Hot Chocolate', 110], ['Cheese Ensaymada', 75]], 'Reservations are recieved daily until 5:00 PM.'),
  menu_dbe12a14b5: menu('Sisig & Sip', 'Hot plates and cold drinks', '#2b2b2e', '#ffc36b', cup(path('M-34,-8H34L28,0H-28Z', '#7a4a2a') + ell(0, -11, 30, 7, '#4a4a52') + path('M-22,-13C-18,-24 18,-24 22,-13Z', '#c9743b') + circ(1, -20, 6, '#fff', 1.4) + circ(1, -20, 2.8, '#f2b632', 0) + path('M-14,-30q-4,-5 0,-9t0,-9M14,-30q-4,-5 0,-9t0,-9', 'none', 0).replace('fill="none"', 'fill="none" stroke="#7a6f66" stroke-width="2.4" stroke-linecap="round"')), [['Sizzling Pork Sisig', 160], ['Chicken Sisig', 150], ['Tofu Sisig', 130], ['Garlic Rice', 30], ['Calamansi Juice', 45]], 'Deliveries are free within a radius of one kilometer.'),
  menu_f1b70dd822: menu('Kape sa Kanto', 'Your corner coffee stop', '#4a2c20', '#ffd9a0', cup(hot('#f2e6d0'), g(-32, 0, path('M-7,-6C-7,-13 7,-13 7,-6S-7,1 -7,-6ZM-4,-9q4,3 8,6', '#8a5a34', 1.4))), [['Kapeng Barako', 60], ['Iced Coffee', 85], ['Hot Chocolate', 75], ['Cheese Pandesal', 40], ['Turon', 25]], 'One free refill for customers studyng here until 10:00 PM.'),
  menu_f750660d98: menu('Brew & Bloom Cafe', 'Coffee among the flowers', '#23463a', '#ffc9d6', cup(hot('#f7f3ea'), [[-32, -10, '#e89aa8'], [33, -12, '#f2b632']].map(([x, y, k]) => g(x, y, path('M0,0V12', 'none', 2) + [0, 72, 144, 216, 288].map(a => `<g transform="rotate(${a})">${ell(0, -6, 3.6, 5, k, 1.2)}</g>`).join('') + circ(0, 0, 3, '#fff', 1.2))).join('')), [['Rose Latte', 140], ['Flat White', 125], ['Lavender Tea', 110], ['Carrot Cake', 120], ['Blueberry Muffin', 90]], 'Accomodates group orders for up to 20 customers.'),
}

// ---------- school notices ----------
const noticeCss = `
.ck{background:#d9ad77;border:8px solid #8a5a34;border-radius:6px;padding:22px 16px 20px}
.pp{position:relative;background:#fff;padding:26px 18px 20px;box-shadow:0 3px 0 rgba(80,50,20,.35)}
.pin{position:absolute;top:-8px;left:50%;margin-left:-9px;width:18px;height:18px;border-radius:50%;background:#c0232c;border:2px solid #7d141a}
.lh{display:flex;gap:11px;align-items:center;justify-content:center}#fig .seal{width:42px;flex:none}.lh b{font-size:16px;line-height:1.2}.lh span{display:block;font-size:13px;color:${c.muted}}
.tt{margin:14px -18px;padding:9px 12px;background:var(--t);color:#fff;text-align:center;font-size:21px;font-weight:700;line-height:1.2}
.to{font-size:14px;margin-bottom:9px}.to b{font-weight:600}
.pp p{font-size:18px;line-height:1.5;text-wrap:pretty}
.sg{margin-top:22px;font-size:14px;line-height:1.35}.sg b{display:block;font-size:15px}`
const notice = (title, office, tone, icon, body, name, role) => ({
  html: page(`<div class="ck"><div class="pp" style="--t:${tone}"><div class="pin"></div><div class="lh">${seal(tone, icon)}<div><b>${SCHOOL}</b><span>${office}</span></div></div><div class="tt">${esc(title)}</div><div class="to"><b>To:</b> All students</div><p>${words(body)}</p><div class="sg"><b>${name}</b>${role}</div></div></div>`, { css: noticeCss }),
  mustContain: [title, body],
})
const wh = (d, w = 2.4) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
export const notices = {
  notice_1e7f69cec1: notice('Clearance Signing', 'Grade 12 Advisers', '#1e40af', wh('M-8,-10H4L8,-6V11H-8ZM-4,2l3,3l6,-7'), 'Clearance forms will be signed on Monday morning in Room 204. Any problem with your clearance will stay between you and I.', 'Lorna Ramos', 'Class Adviser'),
  notice_65eeaea172: notice('Canteen Advisory', 'School Canteen', '#9a3412', wh('M-6,-11V-4M-9,-11V-6Q-9,-3 -6,-3T-3,-6V-11M-6,-3V11M6,11V-11Q1,-8 2,1H6'), 'The canteen will operate on a shorter schedule during exam week. Its expected to return to regular hours next Monday.', 'Rogelio Santos', 'Canteen Manager'),
  notice_78b3cb78db: notice('Wi-Fi Maintenance', 'Information Technology Office', '#0f6674', wh('M-12,-3Q0,-14 12,-3M-7,3Q0,-4 7,3') + circ(0, 8, 2.4, '#fff', 0), 'The campus Wi-Fi will be offline from 6:00 PM to 12:00 midnight this Friday. Less disruptions are expected during school hours after the upgrade.', 'Paolo Garcia', 'Network Administrator'),
  notice_bec2eca08e: notice('Suspension of Classes', "Office of the Principal", '#800000', wh('M0,-12V3M0,10v.2', 4), 'Classes in the main building are suspended on Thursday because of the ongoing repair of the water line. Students are advise to wait for official announcements.', 'Teresita Cruz', 'Principal'),
  notice_e7249c34ba: notice('Library Hours', 'School Library', '#5b3a8c', book, 'Beginning Monday, the library will be open from 8:00 AM to 7:00 PM. Group study rooms may be reserve at the front desk.', 'Imelda Reyes', 'Librarian'),
}
