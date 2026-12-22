import {parts} from './geo.mjs'; import {word} from './word.mjs'; import {writeFileSync} from 'node:fs'
const P={g:24,dr:47,w:100,c:150,y0:56,base:462,drop:52,rise:46,r:10,rc:13}
const R={g:32,dr:51,w:106,c:166,y0:46,base:468,r:6,rc:8,rise:38,drop:46}
const M='#800000',W='#ffffff',A='#E8A33D',K='#1d1d1f'
const T='Iskotify: a tall i in a graduation cap sheltering a small i'
const body=(o,ink,acc,ind='  ')=>{const m=parts(o);return [['Cap: the tall i’s dot',m.cap,ink],['Kuya: left page, the tall i’s stem',m.left,ink],['Student: right page, the small i’s stem',m.right,ink],['Reminder: the small i’s dot',m.dotD,acc]]
  .map(([c,d,f])=>`${ind}<!-- ${c} -->\n${ind}<path fill="${f}" d="${d}"/>`).join('\n')}
const svg=(vb,t,b)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img">\n  <title>${t}</title>\n${b}\n</svg>\n`
const at=(s,b)=>`  <g transform="translate(${+(256-256*s).toFixed(2)} ${+(256-259*s).toFixed(2)}) scale(${s})">\n${b}\n  </g>`
const out=(n,s)=>writeFileSync('../'+n,s)
const sq='0 0 512 512', bg=`  <path fill="${M}" d="M0 0H512V512H0Z"/>\n`
out('primary.svg',svg(sq,T,body(P,M,A)))
out('mono.svg',svg(sq,T+', one colour',body(P,'currentColor','currentColor')))
out('reduced.svg',svg(sq,T+', small sizes',body(R,M,A)))
out('icon.svg',svg(sq,T+', app icon',bg+at(.94,body(P,W,A,'    '))))
out('adaptive-foreground.svg',svg(sq,T+', Android adaptive foreground, 108dp canvas',at(.64,body(P,W,A,'    '))))
const w=word(K,A); const pretty=s=>'  '+s.replaceAll('</g><g','</g>\n  <g')
out('wordmark.svg',svg(`-16 48 ${w.w+32} 460`,'Iskotify',pretty(w.s)))
const lock=(ink)=>{const v=word(ink,A,'Jskotify');return svg(`90 40 ${Math.round(464+v.w*.77-90+16)} 440`,'Iskotify',body(P,ink,A)+`\n  <g transform="translate(464 102) scale(.77)">\n${pretty(v.s)}\n  </g>`)}
out('lockup.svg',lock(M)); out('lockup-reversed.svg',lock(W))
// ---------- board ----------
const m=parts(P),d=m.dims,in_=(o,i,a)=>body(o,i,a)
const S=(z,b,x='')=>`<svg width="${z}" height="${z}" viewBox="0 0 512 512" ${x}>${b}</svg>`
const tile=(z,o=z<=32?R:P,s=z<=32?.98:.94)=>S(z,`<rect width="512" height="512" fill="${M}"/>${at(s,in_(o,W,A))}`,`style="border-radius:${z*.225}px;display:block"`)
const L=(x1,y1,x2,y2,c='#c44',e='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="1.3" ${e}/>`
const tx=(x,y,t,a='start')=>`<text x="${x}" y="${y}" font-size="13" fill="#6b1a1a" text-anchor="${a}">${t}</text>`
let g='';for(let i=0;i<=512;i+=32)g+=L(i,0,i,512,'#e9dcd8')+L(0,i,512,i,'#e9dcd8')
const sl=(x,y,x1,x2,k)=>L(x1,y+(x1-x)*k,x2,y+(x2-x)*k)
const cons=g+`<g opacity=".22">${in_(P,M,A)}</g>`+`<g fill="none" stroke="${M}" stroke-width="2"><path d="${m.cap}"/><path d="${m.left}"/><path d="${m.right}"/><path d="${m.dotD}"/></g>`
 +L(256,0,256,512,'#c44','stroke-dasharray="6 5"')+[d.lo,d.li,d.ri,d.ro].map(x=>L(x,160,x,500)).join('')
 +sl(256,d.top0,60,452,.5)+sl(256,d.top0,60,452,-.5)+sl(256,d.by,60,452,.5)+sl(256,d.by,60,452,-.5)
 +`<circle cx="${m.dot.cx}" cy="${m.dot.cy}" r="${m.dot.r+d.g}" fill="none" stroke="#c44" stroke-width="1.3" stroke-dasharray="4 4"/>`
 +`<circle cx="256" cy="259" r="235" fill="none" stroke="#b9a" stroke-width="1.5"/>`
 +tx(300,20,'cap edges 1:2 slope')+tx(400,250,'one gap, 24,')+tx(400,266,'around the dot')+tx(d.lo-6,440,'page 100','end')+tx(d.ro+8,440,'page 100')+tx(18,500,'circle: 66/72 dp safe zone')
const hi=(sel)=>S(150,[['c',m.cap],['l',m.left],['r',m.right],['d',m.dotD]].map(([k,p])=>`<path d="${p}" fill="${sel.includes(k)?(k==='d'?A:M):'#e6d9d5'}"/>`).join(''))
const hid=[['cl','The tall i: kuya'],['rd','The small i: the student'],['c','The cap, sheltering both'],['lr','An open book, seen from its spine'],['d','The reminder, lit']]
const ic={mail:'<rect x="10" y="16" width="44" height="32" rx="5"/><path d="M12 20l20 16 20-16" fill="none" stroke="BG" stroke-width="4"/>',cam:'<rect x="9" y="18" width="46" height="32" rx="8"/><circle cx="32" cy="34" r="9" fill="BG"/>',music:'<circle cx="24" cy="44" r="8"/><path d="M28 44V16l18-4v8l-13 3v21z"/>',map:'<path d="M32 8c-11 0-18 8-18 17 0 13 18 31 18 31s18-18 18-31c0-9-7-17-18-17z"/><circle cx="32" cy="26" r="7" fill="BG"/>',chat:'<path d="M10 14h44v28H30L18 52V42h-8z"/>',cal:'<rect x="12" y="12" width="40" height="40" rx="6"/><rect x="18" y="25" width="28" height="4" fill="BG"/><rect x="18" y="35" width="18" height="4" fill="BG"/>',cloud:'<path d="M18 46a11 11 0 0 1 1-22 14 14 0 0 1 27 4 9 9 0 0 1 0 18z"/>',play:'<path d="M20 12l30 20-30 20z"/>',bag:'<path d="M14 22h36l-3 32H17z"/><path d="M24 26v-6a8 8 0 0 1 16 0v6" fill="none" stroke="currentColor" stroke-width="4"/>',calc:'<path d="M28 12h8v16h16v8H36v16h-8V36H12v-8h16z"/>',clock:'<circle cx="32" cy="32" r="21"/><path d="M32 19v14l9 6" fill="none" stroke="BG" stroke-width="4"/>',phone:'<path d="M18 10l9 2 3 12-6 5c3 6 6 9 12 12l5-6 12 3 1 9c-2 5-6 7-11 6C26 49 14 37 11 21c0-5 2-9 7-11z"/>',photo:'<rect x="10" y="12" width="44" height="40" rx="6"/><path d="M14 46l12-16 9 10 6-6 9 12z" fill="BG"/>',file:'<path d="M8 18h18l5 6h25v26H8z"/>',game:'<rect x="6" y="20" width="52" height="26" rx="13"/><circle cx="43" cy="33" r="4" fill="BG"/><rect x="16" y="31" width="12" height="4" fill="BG"/>'}
const app=(k,bg,fg,n)=>`<div class="a"><svg width="68" height="68" viewBox="-8 -8 80 80" style="background:${bg};border-radius:15px;color:${fg}" fill="${fg}">${ic[k].replaceAll('BG',bg)}</svg><span>${n}</span></div>`
const apps=[['mail','#fff','#d04a3c','Mail'],['cam','#3b3f46','#fff','Camera'],['music','#e2415f','#fff','Tunes'],['map','#fff','#2f8f5b','Maps'],['chat','#2979e8','#fff','Chats'],['cal','#fff','#3567c9','Calendar'],0,['play','#c4302b','#fff','Videos'],['bag','#ee6a2c','#fff','Shop'],['cloud','#5bb0ea','#fff','Weather'],['calc','#30343a','#ffb03a','Calculator'],['clock','#191b20','#fff','Clock'],['photo','#fff','#8a56c8','Gallery'],['file','#f0b429','#fff','Files'],['game','#5b3fd0','#fff','Games'],['phone','#2fa866','#fff','Phone']]
const LK=(ink,h)=>lock(ink).replace('<svg ',`<svg height="${h}" `)
writeFileSync('board.html',`<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1600px;height:1200px;background:#f6f2ee;font:15px/1.35 "Segoe UI",sans-serif;color:${K};position:relative}
.p{position:absolute;border-radius:18px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#fff}
.a{width:92px;text-align:center;font-size:13px;color:#fff}.a svg,.a>div{margin:0 auto 6px;display:block}
</style>
<div class="p" style="left:40px;top:40px;width:490px;height:480px;background:#fff">${S(450,in_(P,M,A))}</div>
<div class="p" style="left:550px;top:40px;width:490px;height:480px">${S(470,cons)}</div>
<div class="p" style="left:40px;top:540px;width:1000px;height:236px;justify-content:space-around;padding:0 12px">${hid.map(([s,t])=>`<div style="width:184px;text-align:center">${hi(s)}<div style="height:42px;margin-top:4px">${t}</div></div>`).join('')}</div>
<div class="p" style="left:40px;top:796px;width:490px;height:364px;gap:26px;align-items:flex-end;padding-bottom:86px">${[192,96,48,24].map(z=>`<div style="text-align:center">${tile(z)}<div style="margin-top:10px">${z}</div></div>`).join('')}</div>
<div class="p" style="left:550px;top:796px;width:490px;height:112px">${LK(M,92)}</div>
<div class="p" style="left:550px;top:922px;width:490px;height:112px;background:${M}">${LK(W,92)}</div>
<div class="p" style="left:550px;top:1048px;width:490px;height:112px">${svg(`-16 48 ${w.w+32} 460`,'w',w.s).replace('<svg ','<svg height="82" ')}</div>
<div class="p" style="left:1060px;top:40px;width:500px;height:736px;background:#e9e1db"><div style="width:424px;height:736px;margin-top:80px;border-radius:44px;border:9px solid #17181b;background:linear-gradient(170deg,#4d6f86,#263c50);padding:16px 18px">
<div style="display:flex;justify-content:space-between;color:#fff;font-size:15px;margin:0 8px 42px"><span style="display:flex;gap:8px;align-items:center">9:41 ${S(24,in_(R,'#fff','#fff'))}</span><span>LTE 82%</span></div>
<div style="display:grid;grid-template-columns:repeat(4,92px);row-gap:26px">${apps.map(a=>a?app(...a):`<div class="a"><div style="width:68px">${tile(68)}</div><span>Iskotify</span></div>`).join('')}</div></div></div>
<div class="p" style="left:1060px;top:796px;width:240px;height:364px;background:${K}">${S(230,in_(P,'#fff','#fff'))}</div>
<div class="p" style="left:1320px;top:796px;width:240px;height:364px">${S(230,in_(P,K,K))}</div>`)
writeFileSync('zoom.html',`<body style="margin:20px;background:#fff">${tile(640)}<div style="display:flex;gap:20px;margin-top:20px;align-items:end">${[48,32,24,16].map(z=>tile(z)).join('')}${[32,24,16].map(z=>S(z,in_(R,M,A))).join('')}${[24,16].map(z=>S(z,in_(R,K,K))).join('')}</div>`)
writeFileSync('lk.html',`<body style="margin:0;background:${M}">${LK(W,330)}<div style="background:#fff">${LK(M,60)}${svg(`-16 48 ${w.w+32} 460`,'w',w.s).replace('<svg ','<svg height="300" ')}`)
console.log(JSON.stringify(parts(R).dims),parts(R).dot, JSON.stringify(d),m.dot)
