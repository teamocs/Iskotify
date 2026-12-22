import {round} from './geo.mjs'
const f=n=>+n.toFixed(2)
// expand a chain of cubics [p0,h1,h2,p1] with width per node (butt caps) by Tiller-Hanson offsets
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],len=v=>Math.hypot(...v),un=v=>{const l=len(v);return [v[0]/l,v[1]/l]}
export function expand(segs,ws){
  const off=(s,sd,w0,w1)=>{const t0=un(sub(s[1],s[0])),t1=un(sub(s[3],s[2]));const n=t=>[-t[1]*sd,t[0]*sd]
    const a=[s[0][0]+n(t0)[0]*w0,s[0][1]+n(t0)[1]*w0],b=[s[3][0]+n(t1)[0]*w1,s[3][1]+n(t1)[1]*w1]
    const l0=len(sub(s[1],s[0])),l1=len(sub(s[3],s[2]))
    // least-squares handle scale against true offsets at t=.5
    const k=len(sub(b,a))/len(sub(s[3],s[0])); return [a,[a[0]+t0[0]*l0*k,a[1]+t0[1]*l0*k],[b[0]-t1[0]*l1*k,b[1]-t1[1]*l1*k],b]}
  const L=segs.map((s,i)=>off(s,1,ws[i]/2,ws[i+1]/2)),R=segs.map((s,i)=>off(s,-1,ws[i]/2,ws[i+1]/2)).reverse().map(s=>[...s].reverse())
  const n=L.length, e=(p,q)=>[p[p.length-1],q[0]]
  const all=[...L,e(L[n-1],R[0]),...R,e(R[n-1],L[0])], rr=all.map((_,i)=>[n-1,n,2*n,2*n+1].includes(i)?4:0)
  return round(all,rr) }
const poly=(pts,r=5)=>round(pts.map((p,i)=>[p,pts[(i+1)%pts.length]]),r)
const line=(a,b)=>[a,[a[0]+(b[0]-a[0])/3,a[1]+(b[1]-a[1])/3],[a[0]+(b[0]-a[0])*2/3,a[1]+(b[1]-a[1])*2/3],b]
const ell=(cx,cy,rx,ry,k=.565,rev)=>{const a=`M${cx} ${f(cy-ry)}`,X=f(rx*k),Y=f(ry*k)
  const q=rev?-1:1; return `${a}C${f(cx+q*X)} ${f(cy-ry)} ${f(cx+q*rx)} ${f(cy-Y)} ${f(cx+q*rx)} ${cy}C${f(cx+q*rx)} ${f(cy+Y)} ${f(cx+q*X)} ${f(cy+ry)} ${cx} ${f(cy+ry)}C${f(cx-q*X)} ${f(cy+ry)} ${f(cx-q*rx)} ${f(cy+Y)} ${f(cx-q*rx)} ${cy}C${f(cx-q*rx)} ${f(cy-Y)} ${f(cx-q*X)} ${f(cy-ry)} ${cx} ${f(cy-ry)}Z`}
const W=48, B=400, X=200
export const G={ // each: [advance width, ink paths, accent paths]
 I:[112,[poly([[56,70],[112,98],[56,126],[0,98]],7), poly([[31,B],[31,129.5],[56,142],[81,129.5],[81,B]],4)],[]],
 J:[50,[poly([[0,B],[0,88],[50,113],[50,B]],4)],[]],
 s:[146,[expand([
   [[127,243],[116,227],[97,217.5],[75,217.5]],
   [[75,217.5],[45,217.5],[25,233],[25,256]],
   [[25,256],[25,281],[46,291],[75,298]],
   [[75,298],[104,305],[125,316],[125,342]],
   [[125,342],[125,366],[104,382.5],[73,382.5]],
   [[73,382.5],[48,382.5],[28,373],[16,354]]],[44,43,46,49,46,43,44])],[]],
 k:[172,[poly([[0,B],[0,88],[W,112],[W,B]],4), poly([[W-2,274],[108,X],[168,X],[82,302],[W-2,340]],4), poly([[70,284],[106,262],[174,B],[116,B]],4)],[]],
 o:[208,[ell(104,300,104,104)+ell(104,300,56,59,.565,true)],[]],
 t:[126,[expand([[[78,322],[78,322],[78,322],[78,322]]].slice(1).concat([line([54,190],[54,326]),[[54,326],[54,362],[70,379],[96,379]],[[96,379],[107,379],[115,377],[124,373]]]),[W,W,42,42]), poly([[30,230],[30,124],[78,148],[78,230]],4), poly([[0,X],[122,X],[122,242],[0,242]],4)],[]],
 i:[W,[poly([[0,B],[0,X-4],[W,X+20],[W,B]],4)],[ell(24,146,30,30,.5523)]],
 f:[136,[expand([line([54,B],[54,170]),[[54,170],[54,130],[74,111],[106,111]],[[106,111],[118,111],[128,113],[137,116]]],[W,W,42,42]), poly([[0,X],[126,X],[126,242],[0,242]],4)],[]],
 y:[196,[poly([[0,X],[54,X],[122,352],[98,B],[88,B]],4), poly([[144,X],[196,X],[74,484],[22,484]],4)],[]],
}
const kern={Is:2,Js:28,sk:28,ko:6,ot:10,ti:22,if:20,fy:4}
export function word(ink,acc,letters='Iskotify'){let x=0,o='';[...letters].forEach((c,i)=>{const[w,p,a]=G[c]
  o+=`<g transform="translate(${x} 0)">${p.map(d=>`<path fill="${ink}" d="${d}"/>`).join('')}${a.map(d=>`<path fill="${acc}" d="${d}"/>`).join('')}</g>`
  x+=w+(kern[c+letters[i+1]]??0)});return {s:o,w:x}}
