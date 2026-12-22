// parametric mark. Every value derives from: gap g, leaf width w, cap half-width c (2:1 rhombus), top y0.
const f=n=>+n.toFixed(2)
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const split=(p,t)=>{ // cubic
  const [a,b,c,d]=p,ab=lerp(a,b,t),bc=lerp(b,c,t),cd=lerp(c,d,t),x=lerp(ab,bc,t),y=lerp(bc,cd,t),m=lerp(x,y,t)
  return [[a,ab,x,m],[m,y,cd,d]] }
const tAt=(p,len)=>{let s=0,q=p[0];for(let i=1;i<=400;i++){const m=split(p,i/400)[0][3];s+=dist(q,m);q=m;if(s>=len)return i/400}return 1}
// segs: closed list of {p:[start,...]} line [a,b] or cubic [a,b,c,d]; r = trim at the END corner of each seg
export function round(segs,r){
  const n=segs.length,R=i=>Array.isArray(r)?r[i]:r
  const cut=segs.map((s,i)=>{const a=R((i+n-1)%n),b=R(i)
    if(s.length===2){const L=dist(...s);return [lerp(s[0],s[1],a/L),lerp(s[0],s[1],1-b/L)]}
    let z=s; if(a>0) z=split(z,tAt(z,a))[1]; if(b>0) z=split([...z].reverse(),tAt([...z].reverse(),b))[1].reverse(); return z})
  let d=`M${cut[0][0].map(f).join(' ')}`
  cut.forEach((s,i)=>{ d+= s.length===2?`L${s[1].map(f).join(' ')}`:`C${s.slice(1).map(p=>p.map(f).join(' ')).join(' ')}`
    const c=segs[i][segs[i].length-1], nx=cut[(i+1)%n][0]
    // smooth corner: cubic with handles 0.6 toward the corner
    const e=s[s.length-1],h1=lerp(e,c,.6),h2=lerp(nx,c,.6)
    if(R(i)>0) d+=`C${[h1,h2,nx].map(p=>p.map(f).join(' ')).join(' ')}` })
  return d+'Z' }
export function mark({g=22,w=100,c=150,y0=64,x=256,base=458,drop=50,r=9,kid=null,rc=11,curve=1,dr=w/2,rise=42}={}){
  const h=c/2, by=y0+c, cos=Math.cos(Math.atan(.5)), v=g/cos
  const li=x-g/2, lo=li-w, ri=x+g/2, ro=ri+w
  const capD=round([[[x,y0],[x+c,y0+h]],[[x+c,y0+h],[x,by]],[[x,by],[x-c,y0+h]],[[x-c,y0+h],[x,y0]]],rc)
  const top=X=>by+v-(x-X)/2, bo=base-drop
  // page arc: leaves the outer corner nearly level, falls into the spine
  const arcL=(ya,yb,o,i)=>[[o,ya],[o+(i-o)*.42,ya+(yb-ya)*.12*curve],[o+(i-o)*.76,ya+(yb-ya)*.42],[i,yb]]
  const left=round([[[lo,top(lo)],[li,top(li)]],[[li,top(li)],[li,base]],arcL(bo,base,lo,li).reverse(),[[lo,bo],[lo,top(lo)]]],r)
  const rad=dr, cx=ri+rad, cy=by-(cx-x)/2+(g+rad)/cos
  if(!kid){ let a=300; for(;a<420;a+=.25){const q=arcL(a,a+rise,ro,ri);let m=1e9;for(let t=0;t<=1;t+=.01)m=Math.min(m,dist(split(q,t||1e-6)[0][3],[cx,cy]));if(m>=rad+g)break} kid=[a,a+rise] }
  const right=round([[[ro,kid[0]],[ro,bo]],arcL(bo,base,ro,ri),[[ri,base],[ri,kid[1]]],arcL(kid[0],kid[1],ro,ri).reverse()],r)
  return {cap:capD,left,right,dot:{cx:f(cx),cy:f(cy),r:rad},dims:{li,lo,ri,ro,by,bo,base,top0:y0,capL:x-c,capR:x+c,capY:y0+h,kid,g}} }
const dotPath=({cx,cy,r})=>{const k=f(r*.5523);return `M${cx} ${f(cy-r)}C${f(cx+k)} ${f(cy-r)} ${f(cx+r)} ${f(cy-k)} ${f(cx+r)} ${cy}C${f(cx+r)} ${f(cy+k)} ${f(cx+k)} ${f(cy+r)} ${cx} ${f(cy+r)}C${f(cx-k)} ${f(cy+r)} ${f(cx-r)} ${f(cy+k)} ${f(cx-r)} ${cy}C${f(cx-r)} ${f(cy-k)} ${f(cx-k)} ${f(cy-r)} ${cx} ${f(cy-r)}Z`}
export const parts=o=>{const m=mark(o);return {...m,dotD:dotPath(m.dot)}}
export const svgIn=(o,fill='#fff',acc='#E8A33D')=>{const m=parts(o);return `<path fill="${fill}" d="${m.cap}"/><path fill="${fill}" d="${m.left}"/><path fill="${fill}" d="${m.right}"/><path fill="${acc}" d="${m.dotD}"/>`}
