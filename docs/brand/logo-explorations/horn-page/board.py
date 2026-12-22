"""Builds board.html (argv[1]) from build.py; render with shot.mjs."""
import sys, build as b
F, R, M, A, I = b.FULL, b.REDUCED, b.MAROON, b.AMBER, b.INK
cy, r = b.enclosing(F); rcy, rr = b.enclosing(R)
def S(w, h, vb, body, st=''): return f'<svg width="{w}" height="{h}" viewBox="{vb}" style="display:block;{st}">{body}</svg>'
def mk(m, px, fg, ac, pad=1.0):
    c, q = (cy, r) if m is F else (rcy, rr); q *= pad
    return S(px, px, f'{-q} {c-q} {2*q} {2*q}', b.body(m, 1, 0, 0, fg, ac))
def icon(px, bg=M, fg='#fff', ac=A, rad=.24):   # launcher view: centre 72 of 108
    s = 146/rr
    return S(px, px, '85.33 85.33 341.34 341.34', f'<path fill="{bg}" d="M0 0H512V512H0Z"/>'+b.body(R, s, 256, 246-rcy*s, fg, ac), f'border-radius:{px*rad}px')
def lock(w, fg, ac, ink):
    lb, vb = b.lockup(fg, ac, ink); _, _, W, H = map(float, vb.split()); return S(w, w*H/W, vb, lb)
# construction
g = ''.join(f'<path d="M{x} -310V245M-280 {x-32}H280"/>' for x in range(-280, 281, 14) if -310 < x-32 < 245)
c = lambda x, y, q: f'<circle cx="{x}" cy="{y}" r="{q}"/>'
con = S(352, 352, '-285 -315 570 565', f'<g stroke="#e9dfdc" stroke-width=".7">{g}</g><g opacity=".16">{b.body(F,1,0,0,M,M)}</g>'
  f'<g fill="none" stroke="{M}" stroke-width="1.5">' + ''.join(f'<path d="{b.emit(x)}"/>' for x in (b.parse(F['page']), b.mirror(F['page']), b.close_mirror(F['head']))) + '</g>'
  f'<g fill="none" stroke="#C77A12" stroke-width="1.4">{c(0,cy,r)}{c(*F["dot"])}<path d="M0 -310V245" stroke-dasharray="6 4"/>'
  + ''.join(c(sx*78, -10, 97)+c(sx*151, -154, 61) for sx in (1, -1)) + '</g>')
tiles = [('#1b6ef3','<circle cx="24" cy="24" r="11" fill="none" stroke="#fff" stroke-width="5"/>'),('#fff','<path d="M10 16h28v18H10z" fill="#e2574c"/><path d="M10 16l14 11 14-11" stroke="#fff" stroke-width="3" fill="none"/>'),
 ('#12a150','<path d="M14 14h20v14H22l-8 7z" fill="#fff"/>'),('#ffcf33','<path d="M24 11l13 25H11z" fill="#333"/>'),('#222','<path d="M19 14l16 10-16 10z" fill="#fff"/>'),
 None,('#7a4bd6','<path d="M13 13h9v9h-9zM26 13h9v9h-9zM13 26h9v9h-9zM26 26h9v9h-9z" fill="#fff"/>'),('#fff','<circle cx="24" cy="24" r="12" fill="#0aa"/><circle cx="24" cy="24" r="5" fill="#fff"/>'),
 ('#e8447a','<path d="M12 18h6l3-4h6l3 4h6v17H12z" fill="#fff"/>'),('#0d8bd1','<path d="M10 25L38 12 30 37l-7-9z" fill="#fff"/>'),('#fff','<path d="M13 12h22v24H13z" fill="#4a7"/><path d="M17 19h14M17 25h14M17 31h8" stroke="#fff" stroke-width="2.5"/>'),('#f26b21','<path d="M14 34V22M24 34V13M34 34V26" stroke="#fff" stroke-width="5"/>')]
names = ['Search','Mail','Chat','Maps','Video','Iskotify','Files','Clock','Camera','Send','Notes','Stats']
t = ''.join(f'<div class=app>{icon(48) if x is None else S(48,48,"0 0 48 48",x[1],f"background:{x[0]};border-radius:11.5px")}<span>{n}</span></div>' for x, n in zip(tiles, names))
th = lambda s: S(48, 48, '0 0 48 48', '<g filter="url(#z)">'+s+'</g>', 'background:#d6e6ea;border-radius:50%')
dock = th('<path d="M15 12c-4 8 11 25 20 22l1-6-6-3-3 3c-3-1-6-5-7-8l3-3-2-6z" fill="#17404b"/>') + icon(48, '#d6e6ea', '#17404b', '#17404b', .5) + th('<path d="M13 14h22v16H22l-9 7z" fill="#17404b"/>') + th('<path d="M12 18h6l3-4h6l3 4h6v17H12z" fill="#17404b"/>')
dock = dock.replace(' filter="url(#z)"', '')
phone = f'''<div class=phone><div class=sb><span>7:42</span><span style="margin-left:7px">{mk(R,15,'#fff','#fff')}</span><span style="margin-left:auto">82%</span></div>
<div class=note>{S(34,34,"0 0 34 34",f'<circle cx="17" cy="17" r="17" fill="{M}"/>').replace('</svg>', f'<svg x="6" y="6" width="22" height="22" viewBox="{-rr} {rcy-rr} {2*rr} {2*rr}">{b.body(R,1,0,0,"#fff","#fff")}</svg></svg>')}<div><b>Iskotify</b><br>DOST-SEI closes Oct 20, 8 days from now.</div></div>
<div class=grid>{t}</div><div class=dock>{dock}</div></div>'''
css = '''*{box-sizing:border-box}body{margin:0;width:1600px;height:1200px;background:#F6F3F1;font:15px/1.4 "Segoe UI",sans-serif;color:#1d1d1f;position:relative}
.p{position:absolute;border-radius:14px;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden}.l{position:absolute;color:#6b5b57;font-size:14px}
.phone{position:absolute;left:1262px;top:40px;width:298px;height:640px;border-radius:34px;border:7px solid #1d1d1f;background:#5c7f8a;padding:10px 12px;color:#fff;overflow:hidden}
.sb{display:flex;font-size:12px;align-items:center;padding:0 8px}.note{background:#fff;color:#1d1d1f;border-radius:16px;padding:10px 12px;margin:16px 0 44px;font-size:12.5px;display:flex;gap:10px;align-items:center;line-height:1.35}.note svg{flex:none}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:26px 0}.app{display:flex;flex-direction:column;align-items:center;font-size:11px;gap:5px}
.dock{position:absolute;left:12px;right:12px;bottom:18px;padding:10px 8px;border-radius:26px;background:#ffffff2e;display:flex;justify-content:space-between}
.h{position:absolute;left:40px;right:40px;top:1036px;display:grid;grid-template-columns:repeat(4,1fr);gap:32px}.h b{display:block;font-size:17px;margin-bottom:3px}'''
P = lambda x, y, w, h, bg, inner, st='': f'<div class=p style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background:{bg};{st}">{inner}</div>'
L = lambda x, y, s: f'<div class=l style="left:{x}px;top:{y}px">{s}</div>'
sizes = lambda f_: ''.join(f_(k) for k in (192, 96, 48, 24))
html = f'''<!doctype html><meta charset=utf-8><style>{css}</style>
{P(40,40,760,640,'#fff',mk(F,640,M,A),'padding-bottom:36px')}
{P(824,40,414,414,'#fff',con,'padding-bottom:26px')}{L(842,424,'14-unit grid (the gap). Humps r97, horn cradles r61, dot r29.')}
{P(824,478,199,202,'#fff',mk(F,166,I,I))}{P(1039,478,199,202,I,mk(F,166,'#fff','#fff'))}
{phone}
{P(40,704,560,300,'#fff','<div style="display:flex;gap:30px;align-items:flex-end">'+sizes(icon)+'</div>')}{L(58,974,'App icon at 192, 96, 48 and 24 px, as a launcher crops it')}
{P(624,704,456,300,'#fff',lock(404,M,A,I))}{P(1104,704,456,300,M,lock(404,'#fff',A,'#fff'))}
<div class=h><div><b>Carabao</b>Long, low horns that sweep out and curl in. Ears under them, a broad muzzle.</div>
<div><b>Open book</b>Each horn is a page rising from the gutter. The ears are the next leaf down.</div>
<div><b>Scholar</b>Dot for a head, pages for raised arms: an isko riding on the carabao.</div>
<div><b>The letter i</b>The gutter is the stem and the amber dot tops it. It is also the reminder dot.</div></div>'''
open(sys.argv[1], 'w', encoding='utf-8').write(html)
