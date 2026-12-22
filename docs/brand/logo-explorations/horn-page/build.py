"""Iskotify horn-page mark: writes the SVGs in this folder from one set of half-drawings.
Mark units: x from the gutter, y down. Right half is drawn; the left is mirrored on purpose.
  python build.py"""
import re, pathlib
import numpy as np
HERE = pathlib.Path(__file__).parent
MAROON, AMBER, INK = '#800000', '#E8A33D', '#1D1D1F'

# ---------- mark (absolute M/L/C/Z only) ----------
def circ(x, y, r):
    k = r * .5523
    return (f'M{x} {y-r} C{x+k} {y-r} {x+r} {y-k} {x+r} {y} C{x+r} {y+k} {x+k} {y+r} {x} {y+r} '
            f'C{x-k} {y+r} {x-r} {y+k} {x-r} {y} C{x-r} {y-k} {x-k} {y-r} {x} {y-r}Z')
FULL = dict(
    page='M7 -52 C16 -87 42 -107 78 -107 C112 -107 124 -93 151 -93 C192 -93 213 -134 180 -184 C226 -161 252 -126 252 -86 '
         'C252 -45 211 -24 160 -24 C130 -24 110 -36 78 -36 C46 -36 19 -23 7 4Z',
    head='M0 62 C4 45 12.5 26 19.8 9.7 C30.2 -13.6 54 -22 78 -22 C106.7 -22 129.8 -10 160 -10 C186 -10 209 -14 231 -26 C225 18 183 48 142 41 '
         'C128 38 117 34 108 28 C107 58 102 78 95 95 C90.9 105 93 112 100 120 C116.6 139 121 165 113 188 C102 216 54 226 0 226',
    holes=['M46 165 C59 151 81 157 80 174 C67 188 42 183 46 165Z'],
    dot=(0, -132, 29))
REDUCED = dict(
    page='M11 -54 C20 -90 46 -110 82 -110 C114 -110 124 -97 152 -97 C194 -97 213 -138 180 -188 C228 -164 254 -128 254 -88 '
         'C254 -43 212 -20 160 -20 C130 -20 110 -32 82 -32 C52 -32 25 -20 11 4Z',
    head='M0 78 C5 58 19 34 30 15.1 C40.7 -3.2 61.9 -10 82 -10 C106.3 -10 129.4 2 160 2 C190 2 212 -4 235 -16 C229 30 186 58 144 50 '
         'C130 47 119 42 110 36 C108 62 102 82 95 99 C90.9 109 93 115 100 123 C116.6 142 121 167 113 189 C102 216 54 226 0 226',
    holes=['M40 171 C40 154 54 148 66 152 C82 156 88 170 84 180 C68 194 42 188 40 171Z'],
    dot=(0, -145, 32))

def parse(d):
    t = re.findall(r'[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?', d); out = []; i = 0; c = None
    while i < len(t):
        if t[i] in 'MLCZ': c = t[i]; i += 1
        if c == 'Z': out.append(('Z', [])); continue
        n = 6 if c == 'C' else 2
        v = list(map(float, t[i:i+n])); i += n
        out.append((c, [tuple(v[j:j+2]) for j in range(0, n, 2)]))
    return out
def f(v): s = f'{v:.2f}'.rstrip('0').rstrip('.'); return '0' if s in ('-0', '') else s
def emit(segs, fn=lambda p: p):
    return ' '.join(c + ' '.join(f(a) + ' ' + f(b) for a, b in map(fn, ps)) if ps else 'Z' for c, ps in segs).replace(' Z', 'Z')
def mirror(d): return [(c, [(-x, y) for x, y in ps]) for c, ps in parse(d)]
def close_mirror(d):
    """open half outline that starts and ends on the axis -> one closed symmetric outline"""
    s = parse(d); pts = [s[0][1][0]]; out = list(s)
    segs = []; cur = s[0][1][0]
    for c, ps in s[1:]: segs.append((c, cur, ps)); cur = ps[-1]
    for c, a, ps in reversed(segs):
        r = [a] if c == 'L' else [ps[1], ps[0], a]
        out.append((c, [(-x, y) for x, y in r]))
    return out + [('Z', [])]
def mark(m, s=1, ox=0, oy=0):
    fn = lambda p: (p[0]*s+ox, p[1]*s+oy)
    pages = [emit(parse(m['page']), fn), emit(mirror(m['page']), fn)]
    head = ' '.join([emit(close_mirror(m['head']), fn)] + [emit(g, fn) for h in m['holes'] for g in (parse(h), mirror(h))])
    return pages, head, emit(parse(circ(*m['dot'])), fn)
def sample(segs, n=60):
    P = []; cur = None
    for c, ps in segs:
        if c == 'C':
            t = np.linspace(0, 1, n)[:, None]; a, b, d, e = map(np.array, [cur, *ps])
            P.append((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*d+t**3*e)
        elif ps: P.append(np.array(ps))
        if ps: cur = ps[-1]
    return np.vstack(P)
def enclosing(m):
    P = np.vstack([sample(parse(m['page'])), sample(parse(m['head']))])
    ys = np.linspace(-60, 60, 1201); r = [np.hypot(P[:, 0], P[:, 1]-y).max() for y in ys]
    i = int(np.argmin(r)); return ys[i], r[i]

def svg(vb, title, body, extra=''):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img"{extra}>\n  <title>{title}</title>\n{body}</svg>\n'
def body(m, s, ox, oy, fg, ac):
    (r, l), h, d = mark(m, s, ox, oy)
    return (f'  <path fill="{fg}" d="{l}"/>\n  <path fill="{fg}" d="{r}"/>\n'
            f'  <path fill="{fg}" fill-rule="evenodd" d="{h}"/>\n  <path fill="{ac}" d="{d}"/>\n')

# ---------- wordmark: variable-width strokes, refitted to cubic outlines ----------
def bz(P, t): t = t[:, None]; return (1-t)**3*P[0]+3*(1-t)**2*t*P[1]+3*(1-t)*t*t*P[2]+t**3*P[3]
def fit(Q):
    T0 = Q[2]-Q[0]; T1 = Q[-1]-Q[-3]; T0 = T0/np.linalg.norm(T0); T1 = T1/np.linalg.norm(T1)
    u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; u /= u[-1]
    for _ in range(25):
        b = [(1-u)**3, 3*(1-u)**2*u, 3*(1-u)*u*u, u**3]
        A = np.stack([np.r_[b[1]*T0[0], b[1]*T0[1]], np.r_[-b[2]*T1[0], -b[2]*T1[1]]], 1)
        R = Q-np.outer(b[0]+b[1], Q[0])-np.outer(b[2]+b[3], Q[-1])
        a = np.linalg.lstsq(A, np.r_[R[:, 0], R[:, 1]], rcond=None)[0]
        C = np.array([Q[0], Q[0]+a[0]*T0, Q[-1]-a[1]*T1, Q[-1]])
        tt = np.linspace(0, 1, 800); u = tt[np.argmin(((Q[:, None]-bz(C, tt)[None])**2).sum(2), 1)]; u[0], u[-1] = 0, 1
    return C
def stroke(d, widths):
    segs = parse(d); cur = segs[0][1][0]; L = []; R = []
    for (c, ps), w0, w1 in zip(segs[1:], widths, widths[1:]):
        if c == 'L': a, b = np.array(cur), np.array(ps[0]); ps = [tuple(a+(b-a)/3), tuple(b-(b-a)/3), ps[0]]
        P = np.array([cur, *ps], float); t = np.linspace(0, 1, 160); X = bz(P, t); tt = t[:, None]
        D = 3*(1-tt)**2*(P[1]-P[0])+6*(1-tt)*tt*(P[2]-P[1])+3*tt*tt*(P[3]-P[2])
        N = np.stack([-D[:, 1], D[:, 0]], 1); N /= np.linalg.norm(N, axis=1)[:, None]
        e = t*t*(3-2*t); w = (w0+(w1-w0)*e)[:, None]/2
        A, B = X+N*w, X-N*w
        for i, j in ((0, 81), (80, 160)):
            L.append(fit(A[i:j])); R.append(fit(B[i:j][::-1]))
        cur = ps[-1]
    out = [('M', [tuple(L[0][0])])] + [('C', [tuple(p) for p in s[1:]]) for s in L]
    R = R[::-1]; out.append(('L', [tuple(R[0][0])]))
    return out + [('C', [tuple(p) for p in s[1:]]) for s in R] + [('Z', [])]
def rect(x0, y0, x1, y1): return parse(f'M{x0} {y0} L{x1} {y0} L{x1} {y1} L{x0} {y1}Z')

def letters():
    """each: (advance, [closed outlines]); baseline 0, x-height -200, cap -286.
    k, t, f and y end in the horn tip of the mark; the i carries its dot."""
    G = {}
    G['I'] = (50, ['M0 -286 L50 -286 L50 0 L0 0Z'])
    G['s'] = (150, [stroke('M135 -148 C124 -173 104 -184 77 -184 C45 -184 24 -169 24 -146 C24 -118 50 -111 78 -104 '
                           'C108 -97 132 -87 132 -57 C132 -31 109 -16 77 -16 C45 -16 22 -28 10 -56',
                           [37, 41, 46, 47, 46, 41, 37])])
    G['k'] = (166, ['M0 -300 L47 -300 L47 -126 C80 -130 92 -152 106 -172 C121 -193 140 -205 168 -208 '
                    'C151 -186 150 -148 108 -113 C130 -94 142 -50 168 0 L114 0 C95 -46 80 -74 47 -78 L47 0 L0 0Z'])
    G['o'] = (208, ['M104 -204 C163 -204 208 -160 208 -100 C208 -40 163 4 104 4 C45 4 0 -40 0 -100 C0 -160 45 -204 104 -204Z',
                    'M104 -163 C70 -163 47 -137 47 -100 C47 -63 70 -37 104 -37 C138 -37 161 -63 161 -100 C161 -137 138 -163 104 -163Z'])
    G['t'] = (128, ['M31 -262 L78 -262 L78 -200 L122 -200 L122 -160 L78 -160 L78 -74 C78 -49 88 -37 105 -37 C116 -37 126 -42 134 -52 '
                    'C133 -18 114 4 84 4 C49 4 31 -19 31 -62 L31 -160 L0 -160 L0 -200 L31 -200Z'])
    G['i'] = (47, ['M0 -200 L47 -200 L47 0 L0 0Z'])
    G['f'] = (122, ['M31 0 L31 -160 L0 -160 L0 -200 L31 -200 L31 -220 C31 -266 56 -292 95 -292 C125 -292 146 -274 150 -240 '
                    'C139 -249 126 -252 112 -252 C90 -252 78 -242 78 -217 L78 -200 L122 -200 L122 -160 L78 -160 L78 0Z'])
    G['y'] = (196, ['M-10 -208 C30 -206 52 -190 64 -160 L99 -64 L134 -160 C146 -190 168 -206 208 -208 C191 -192 188 -172 180 -150 '
                    'L122 -4 C102 48 74 76 26 76 L12 74 L12 34 C46 37 62 27 73 0 L75 -6 L18 -150 C10 -172 7 -192 -10 -208Z'])
    return {c: (w, [parse(d) if isinstance(d, str) else d for d in ps]) for c, (w, ps) in G.items()}
def wordmark(s=1, ox=0, oy=0, gapscale=1):
    G = letters(); x = 0; paths = []; dot = None
    kern = {'Is': 38, 'sk': 34, 'ko': 10, 'ot': 16, 'ti': 34, 'if': 26, 'fy': 24}
    word = 'Iskotify'
    for i, c in enumerate(word):
        adv, ps = G[c]
        fn = lambda p, x=x: ((p[0]+x)*s+ox, p[1]*s+oy)
        paths.append((c, 'evenodd' if c == 'o' else 'nonzero', ' '.join(emit(p, fn) for p in ps)))
        if c == 'i': dot = emit(parse(circ(23.5, -260, 29)), fn)
        x += adv + (kern[word[i:i+2]] if i < 7 else 0)
    return paths, dot, x*s
def wbody(s, ox, oy, fg, ac):
    p, d, w = wordmark(s, ox, oy)
    return ''.join(f'  <path fill="{fg}"' + (' fill-rule="evenodd"' if r == 'evenodd' else '') + f' d="{q}"/>\n' for _, r, q in p) + f'  <path fill="{ac}" d="{d}"/>\n', w

def lockup(fg, ac, ink):
    # mark stands 1.36x the ascender; its dot and the i dot share one diameter
    ms = .68; b, W = wbody(.68, 408, 258, ink, ac)
    return body(FULL, ms, 188, 172, fg, ac) + b, f'0 24 {f(408+W+16)} 322'

if __name__ == '__main__':
    cy, r = enclosing(FULL); rcy, rr = enclosing(REDUCED); print('full circle', cy, r, 'reduced', rcy, rr)
    w = lambda n, s: (HERE/n).write_text(s, encoding='utf-8', newline='\n')
    s = 240/r; T = 'Iskotify: carabao whose horns are an open book'
    w('primary.svg', svg('0 0 512 512', T, body(FULL, s, 256, 256-cy*s, MAROON, AMBER)))
    w('mono.svg', svg('0 0 512 512', T + ', one colour', body(FULL, s, 256, 256-cy*s, 'currentColor', 'currentColor')))
    # icon: the open-gap drawing, inside the 66/108 circle (radius 156.4), raised 10 units for optical centre
    s = 146/rr
    w('icon.svg', svg('0 0 512 512', 'Iskotify app icon', f'  <path fill="{MAROON}" d="M0 0 L512 0 L512 512 L0 512Z"/>\n' + body(REDUCED, s, 256, 246-rcy*s, '#FFFFFF', AMBER)))
    s = 255/rr
    w('reduced.svg', svg('0 0 512 512', 'Iskotify, small sizes', body(REDUCED, s, 256, 256-rcy*s, 'currentColor', 'currentColor')))
    for n, m in (('full', FULL), ('reduced', REDUCED)):   # clearances
        g = sample(parse(m['page'])); h = sample(parse(m['head'])); near = np.sqrt(((g[:, None]-h[None])**2).sum(2))
        x, y, q = m['dot']; on = near.min(1)[(g[:, 1] > -36) & (g[:, 0] > 25)]
        print(n, 'page/head gap', near.min().round(2), 'dot/page', (np.hypot(g[:, 0]-x, g[:, 1]-y).min()-q).round(2))
    print('reduced gap in 512 units', 22*s)
    b, W = wbody(1, 20, 320, INK, AMBER)
    w('wordmark.svg', svg(f'0 0 {f(W+40)} 420', 'Iskotify', b))
    lb, vb = lockup(MAROON, AMBER, INK)
    w('lockup.svg', svg(vb, 'Iskotify', lb))
