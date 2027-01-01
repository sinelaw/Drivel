"""The pen for the drawings in this book: plain Python, no packages. A View turns metres into the picture, so a car is drawn in its real size.
Side views use (d, z): metres back from the nose and up from the ground. Front and rear views use (y, z), seen from ahead or behind, with y = 0 in the middle.
Plan views use (d, y). Dashboards use (x, z) in metres, as the driver sees them.

An outline is a list of points. (x, z) is a point that a curve runs through. (x, z, r) is a corner, rounded with radius r in metres (0 for a sharp one).
Between two corners with nothing between them the line is straight. So a boxy car is all corners, and a round one has few."""
import math, os
from html import escape

HERE = os.path.dirname(os.path.abspath(__file__))
INK, SOFT, RED, BLUE, GREEN = '#1d2328', '#66717a', '#c2331f', '#1f63a8', '#1f7a4a'
LIGHT = '#f4f3ee'                                           # for words on dark parts
GAP, BLACK, RUBBER = '#22282d', '#15181b', '#24272a'
PAINT = dict(red='#b5392c', blue='#4f7ea3', mint='#8fb5a5', orange='#c8642a', yellow='#d9a92e', green='#2f7566', wine='#6d2331', navy='#27538c', silver='#b4babf', white='#e4e4de', grey='#8b9399', brown='#8a5a3a', cream='#e6dcc2', black='#2b2f33')
FONT = 'font-family="Helvetica Neue, Helvetica, Arial, sans-serif"'


def tone(c, k):
    """a lighter (k > 0) or darker (k < 0) shade of a colour"""
    v = [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join('%02x' % round(x + (255 - x) * k if k > 0 else x * (1 + k)) for x in v)


def curve(pts, closed=True, n=14):
    """outline points to a fine line of points"""
    P = [tuple(map(float, p)) for p in pts]; m = len(P); corner = [len(p) > 2 for p in P]; out = []
    at = (lambda i: P[i % m][:2]) if closed else (lambda i: P[min(max(i, 0), m - 1)][:2])
    for i in range(m if closed else m - 1):
        j = (i + 1) % m; a, b = at(i), at(i + 1); ca, cb = corner[i], corner[j]
        seg = [a]
        if not (ca and cb):
            p0 = (2 * a[0] - b[0], 2 * a[1] - b[1]) if ca else at(i - 1); p3 = (2 * b[0] - a[0], 2 * b[1] - a[1]) if cb else at(i + 2)
            # centripetal Catmull-Rom: no loops or overshoot where points lie unevenly
            t = [0.]
            for u, v in ((p0, a), (a, b), (b, p3)): t.append(t[-1] + max(math.dist(u, v), 1e-6) ** .5)
            for k in range(1, n):
                x = t[1] + (t[2] - t[1]) * k / n; q = []
                for c in (0, 1):
                    l = lambda ta, tb, va, vb: va + (vb - va) * (x - ta) / (tb - ta)
                    a1, a2, a3 = l(t[0], t[1], p0[c], a[c]), l(t[1], t[2], a[c], b[c]), l(t[2], t[3], b[c], p3[c]); q.append(l(t[1], t[2], l(t[0], t[2], a1, a2), l(t[1], t[3], a2, a3)))
                seg.append(tuple(q))
        out.append((seg, P[i][2] if ca else 0))
    line = []; r_at = {}
    for seg, r in out: r_at[len(line)] = r; line += seg
    if not closed: line.append(P[-1][:2])
    # round the corners: cut the line r away from the corner on both sides and bend across
    N = len(line); res = []; cut = set(); bend = {}
    for i, r in r_at.items():
        if r <= 0 or (not closed and i == 0): continue
        def walk(s):
            d, k = 0., i
            while True:
                k2 = k + s
                if not closed and not 0 <= k2 < N: return line[k], k
                a, b = line[k % N], line[k2 % N]; l = math.dist(a, b)
                if d + l >= r: f = (r - d) / l; return (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f), k
                d += l; k = k2; cut.add(k % N)
                if abs(k - i) > N // 2: return line[k % N], k
        a, _ = walk(-1); b, _ = walk(1); c = line[i]; cut.add(i)
        bend[i] = [((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]) for t in (0, .125, .25, .375, .5, .625, .75, .875, 1)]
    for i, p in enumerate(line):
        if i in bend: res += bend[i]
        elif i not in cut: res.append(p)
    return res


class Sheet:
    def __init__(s, name, w, h, title=''): s.name, s.w, s.h, s.title, s.o, s.defs, s.n = name, w, h, title, [], [], 0
    def raw(s, t): s.o.append(t)
    def id(s): s.n += 1; return '%s-%d' % (s.name, s.n)
    def text(s, x, y, t, size=20, col=INK, anchor='start', bold=False, italic=False):
        """several lines with \\n"""
        halo = '#22282d' if sum(int(col[i:i + 2], 16) for i in (1, 3, 5)) > 480 else '#fbfaf7'
        for k, l in enumerate(t.split('\n')): s.raw(f'<text x="{x:.1f}" y="{y + k * size * 1.2:.1f}" {FONT} font-size="{size}" fill="{col}" stroke="{halo}" stroke-width="5" stroke-linejoin="round" paint-order="stroke" text-anchor="{anchor}"{" font-weight=\"600\"" if bold else ""}{" font-style=\"italic\"" if italic else ""}>{escape(l)}</text>')
    def gradient(s, stops, x2=0, y2=1):
        i = s.id(); s.defs.append(f'<linearGradient id="{i}" x1="0" y1="0" x2="{x2}" y2="{y2}">' + ''.join(f'<stop offset="{a}" stop-color="{c}"/>' for a, c in stops) + '</linearGradient>'); return f'url(#{i})'
    def save(s):
        with open(os.path.join(HERE, s.name + '.svg'), 'w') as f:
            f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s.w} {s.h}" width="{s.w}" height="{s.h}" role="img" aria-label="{escape(s.title, True)}"><title>{escape(s.title)}</title><defs>{"".join(s.defs)}</defs><rect width="{s.w}" height="{s.h}" fill="#fbfaf7"/>\n' + '\n'.join(s.o) + '\n</svg>\n')
        print(s.name)


class View:
    """x0, y0: where the picture has the point (0, 0). k: pixels a metre. back=True: the car points to the right"""
    def __init__(s, sheet, x0, y0, k, back=False): s.S, s.x0, s.y0, s.k, s.e, s.hull = sheet, x0, y0, k, -1 if back else 1, None
    def p(s, a, b): return s.x0 + s.e * a * s.k, s.y0 - b * s.k
    def _d(s, pts, closed, flip=1): q = [s.p(flip * a, b) for a, b in curve(pts, closed)]; q = [x for i, x in enumerate(q) if i == 0 or math.dist(x, q[i - 1]) > .05]; return 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in q) + ('Z' if closed else '')
    def clip(s, pts, sym=False):
        """an outline to keep other drawing inside: pass the result as clip="""
        i = s.S.id(); s.S.defs.append(f'<clipPath id="{i}"><path d="{s._d(pts, True)}{s._d(pts, True, -1) if sym else ""}"/></clipPath>'); return i
    def _put(s, pts, closed, attr, clip, sym):
        c = f' clip-path="url(#{clip})"' if clip else ''
        for f in (1, -1) if sym else (1,): s.S.raw(f'<path d="{s._d(pts, closed, f)}" {attr}{c}/>')
    def shape(s, pts, fill, edge='none', w=1.5, clip=None, sym=False, opacity=1): s._put(pts, True, f'fill="{fill}" stroke="{edge}" stroke-width="{w}" stroke-linejoin="round" opacity="{opacity}"', clip, sym)
    def line(s, pts, col=INK, w=2, clip=None, sym=False, dash='', cap='round', opacity=1): s._put(pts, False, f'fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="{cap}" stroke-linejoin="round" opacity="{opacity}"' + (f' stroke-dasharray="{dash}"' if dash else ''), clip, sym)
    def circle(s, a, b, r, fill='none', edge='none', w=1.5, clip=None, sym=False, ry=None):
        for f in (1, -1) if sym else (1,): x, y = s.p(f * a, b); s.S.raw(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{r * s.k:.1f}" ry="{(ry or r) * s.k:.1f}" fill="{fill}" stroke="{edge}" stroke-width="{w}"' + (f' clip-path="url(#{clip})"' if clip else '') + '/>')
    def box(s, a0, b0, a1, b1, fill, r=.01, edge='none', w=1.5, clip=None, sym=False): s.shape([(a0, b0, r), (a1, b0, r), (a1, b1, r), (a0, b1, r)], fill, edge, w, clip, sym)

    # ---- parts of a car ----
    def body(s, pts, paint, sym=False):
        """painted sheet metal: light from the sky above, a horizon across the side, the ground's shade below. Returns a clip"""
        c = PAINT.get(paint, paint); g = s.S.gradient([(0, tone(c, .38)), (.38, tone(c, .10)), (.55, c), (.62, tone(c, -.16)), (1, tone(c, -.42))]); s.shape(pts, g, tone(c, -.6), 2, sym=sym); s.hull = s.clip(pts, sym); return s.hull
    def glass(s, pts, frame=None, fw=6, sym=False):
        """a pane set into its opening. frame: None, 'chrome', 'black' or a colour"""
        if frame: col = dict(chrome='#dfe3e6', black=BLACK).get(frame, frame); s.shape(pts, 'none', tone('#dfe3e6', -.45) if frame == 'chrome' else col, fw + 1.6, sym=sym); s.shape(pts, 'none', col, fw, sym=sym)
        s.shape(pts, s.S.gradient([(0, '#7d919d'), (.45, '#4b5c67'), (1, '#323f48')], .25, 1), '#12171a', 1.6, sym=sym)
    def chrome(s, pts, sym=False, edge='#5d666d'): s.shape(pts, s.S.gradient([(0, '#f7f9fa'), (.42, '#d3d9dd'), (.50, '#6f7a82'), (.62, '#aab3b9'), (1, '#e8ecee')]), edge, 1.2, sym=sym)
    def seam(s, pts, closed=False, clip=None, sym=False): (s.shape(pts, 'none', GAP, 1.7, clip, sym) if closed else s.line(pts, GAP, 1.7, clip, sym))
    def crease(s, pts, clip=None, sym=False, w=3.5):
        """a fold in the sheet: light above, shade below"""
        o = .5 * w / s.k; s.line([(p[0], p[1] + o, *p[2:]) for p in pts], '#ffffff', w, clip, sym, opacity=.45); s.line([(p[0], p[1] - o, *p[2:]) for p in pts], '#000000', w, clip, sym, opacity=.28)
    def lamp(s, a, b, r, sym=False, ring=True):
        """a round headlamp: chrome ring, mirror bowl, ribbed glass"""
        if ring: s.circle(a, b, r, '#dfe3e6', '#59626a', 1.4, sym=sym)
        s.circle(a, b, r * .84, '#9fb0ba', '#3a444b', 1.2, sym=sym); s.circle(a, b, r * .30, '#fdfbf0', sym=sym)
        for f in (1, -1) if sym else (1,):
            for t in (-.6, -.4, -.2, 0, .2, .4, .6): h = r * .84 * math.sqrt(1 - t * t); s.line([(f * a + t * r * .84, b - h, 0), (f * a + t * r * .84, b + h, 0)], '#e9f0f3', .9, opacity=.7)
    def ground(s, a0, a1, b=0): x0, y = s.p(a0, b); x1, _ = s.p(a1, b); s.S.raw(f'<line x1="{x0:.1f}" y1="{y:.1f}" x2="{x1:.1f}" y2="{y:.1f}" stroke="#9aa3a9" stroke-width="2"/>')
    def shade(s, a0, a1):
        """the dark patch on the road under the car"""
        x0, y = s.p(a0, 0); x1, _ = s.p(a1, 0); s.S.raw(f'<ellipse cx="{(x0 + x1) / 2:.1f}" cy="{y:.1f}" rx="{abs(x1 - x0) / 2:.1f}" ry="{.045 * s.k:.1f}" fill="#000" opacity=".22"/>')
    def wheel(s, d, R, rim, style='five', opening=None, lip=None, n=None, metal='#c9ced2', z=None):
        """R: tyre radius, rim: rim radius. opening: radius of the hole in the body, or None when it is drawn by hand. style: wire, steel, cap, slots, five, multi, turbine, mesh, blades, twin"""
        z = R if z is None else z
        if opening:
            s.circle(d, z, opening, '#0e1012', lip or '#0e1012', 3 if lip else 1, s.hull)               # never black below the body
        s.circle(d, z, R, RUBBER, '#101214', 1.5); s.circle(d, z, (R + rim) / 2, 'none', '#3a3f43', 1.2); s.circle(d, z, rim, metal, '#4c555c', 1.5)
        ray = lambda a, r: (d + r * math.cos(a), z + r * math.sin(a)); T = 2 * math.pi; dark = '#23282c'; hub = lambda r, c=metal: s.circle(d, z, r * rim, c, '#4c555c', 1.2)
        def holes(n, r0, r1, w0, w1, off=.5, lean=0, rr=.012):
            for i in range(n):
                a = (i + off) * T / n + math.pi / 2; A = T / n; q = [(a - A * .5 * (1 - w0), r0), (a + A * .5 * (1 - w0), r0), (a + lean + A * .5 * (1 - w1), r1), (a + lean - A * .5 * (1 - w1), r1)]; s.shape([(*ray(x, y * rim), rr) for x, y in q], dark, '#4c555c', 1)
        if style == 'wire':
            s.circle(d, z, rim * .90, '#4a5258'); n = n or 24
            for i in range(n):
                for e in (1, -1): a = i * T / n; s.line([(*ray(a, rim * .20), 0), (*ray(a + e * .42, rim * .90), 0)], '#e3e7ea', 1.2)
            hub(.22); hub(.10)
        elif style == 'steel': s.circle(d, z, rim * .86, tone(metal, -.08), '#6a737a', 1.2); holes(n or 10, .62, .76, .55, .62); hub(.50, '#e6eaec'); hub(.30, '#f3f5f6')
        elif style == 'cap': s.circle(d, z, rim * .86, '#e6eaec', '#6a737a', 1.2); hub(.66, '#f3f5f6'); hub(.28, '#d4dade')
        elif style == 'slots': holes(n or 8, .48, .80, .42, .50, rr=.02); hub(.26)
        elif style == 'five': holes(n or 5, .34, .88, .42, .30, rr=.03); hub(.20)
        elif style == 'multi': holes(n or 10, .30, .90, .36, .36, rr=.012); hub(.20)
        elif style == 'turbine': holes(n or 14, .50, .86, .40, .40, lean=.22, rr=.008); hub(.36)
        elif style == 'mesh':
            s.circle(d, z, rim * .88, dark); n = n or 16
            for i in range(n):
                for e in (1, -1): a = i * T / n; s.line([(*ray(a, rim * .22), 0), (*ray(a + e * .5, rim * .90), 0)], metal, 3)
            hub(.26)
        elif style == 'blades': holes(n or 5, .24, .92, .62, .72, lean=.18, rr=.02); hub(.18)
        elif style == 'twin':
            m = n or 5
            s.circle(d, z, rim * .92, dark)
            for i in range(m):
                for e in (1, -1): a = i * T / m + math.pi / 2; s.line([(*ray(a + e * .16, rim * .16), 0), (*ray(a + e * .17, rim * .93), 0)], metal, 6)
            hub(.20)
    # ---- parts of a cabin ----
    def dial(s, x, z, r, face='#101315', ink='#f0eee4', hand='#e0452c', to=.6, ring='#d5dadd', n=8):
        """to: where the hand stands, 0 to 1"""
        if ring: s.circle(x, z, r * 1.10, ring, '#4c555c', 1.2)
        s.circle(x, z, r, face, '#0b0d0e', 1); at = lambda f, q: (x + r * q * math.cos(math.radians(225 - 270 * f)), z + r * q * math.sin(math.radians(225 - 270 * f)))
        for i in range(n * 2 + 1): s.line([(*at(i / n / 2, .90), 0), (*at(i / n / 2, .74 if i % 2 == 0 else .82), 0)], ink, 1.8 if i % 2 == 0 else 1)
        s.line([(*at(to, -.15), 0), (*at(to, .74), 0)], hand, 2.4); s.circle(x, z, r * .10, '#2a2f33')
    def vent(s, x0, z0, x1, z1, n=4, frame='#2c3135', blade='#5a636a', round_=False):
        if round_: r = (x1 - x0) / 2; s.circle((x0 + x1) / 2, (z0 + z1) / 2, r, '#0d0f10', frame, 4)
        else: s.box(x0, z0, x1, z1, '#0d0f10', .006, frame, 4)
        for i in range(n):
            z = z0 + (z1 - z0) * (i + .5) / n; t = 2 * (i + .5) / n - 1; h = (x1 - x0) / 2 * (math.sqrt(1 - t * t) * .88 if round_ else .92); c = (x0 + x1) / 2; s.line([(c - h, z, 0), (c + h, z, 0)], blade, 2.6)
    def knob(s, x, z, r, col='#c9ced2'): s.circle(x, z, r, col, '#3d454b', 1.4); s.circle(x, z, r * .62, tone(col, .25), '#7b858c', 1); s.line([(x, z + r * .2, 0), (x, z + r * .9, 0)], '#2a2f33', 1.6)
    def rim(s, x, z, R, t=.016, col='#1d2023', clip=None, foot=0, edge='#0c0e0f'):
        """the rim of a steering wheel. foot: a flat bottom at this part of the radius, such as .8"""
        q = [(x + R * math.cos(a), max(z + R * math.sin(a), z - R * (foot or 1))) for a in [i * math.pi / 40 for i in range(80)]]; s.shape(q, 'none', edge, t * 2 * s.k + 2.5, clip); s.shape(q, 'none', col, t * 2 * s.k, clip); s.shape(q, 'none', tone(col, .28), t * .5 * s.k, clip, opacity=.6)

    # ---- notes on the drawing ----
    def text(s, a, b, t, size=20, col=INK, anchor='start', bold=False, italic=False, dx=0, dy=0): x, y = s.p(a, b); s.S.text(x + dx, y + dy, t, size, col, anchor, bold, italic)
    def note(s, a, b, x, y, t, size=20, col=INK, anchor='start', side=False):
        """a label at the picture's own (x, y), with a thin line to the point (a, b) of the car. side: the line leaves from the side of the first word, for a point at about the same height"""
        q, r = s.p(a, b); n = t.count('\n'); below = r > y; yy = y + 7 + n * size * 1.2 if below else y - size * .95; tx = x if anchor == 'middle' else x + (14 if anchor == 'start' else -14)
        if side: tx, yy = x + (-8 if anchor == 'start' else 8), y - size * .35
        s.S.raw(f'<line x1="{tx:.1f}" y1="{yy:.1f}" x2="{q:.1f}" y2="{r:.1f}" stroke="{col}" stroke-width="1.5"/><circle cx="{q:.1f}" cy="{r:.1f}" r="3.6" fill="{col}"/>'); s.S.text(x, y, t, size, col, anchor)
    def dim(s, a0, a1, b, t, col=RED, size=20, up=True, ticks=12):
        """a measure along the car, at the height b"""
        x0, y = s.p(a0, b); x1, _ = s.p(a1, b); s._dim(x0, y, x1, y, col, ticks); s.S.text((x0 + x1) / 2, y - 9 if up else y + size + 5, t, size, col, 'middle', True)
    def dimv(s, a, b0, b1, t, col=RED, size=20, side=1, ticks=12):
        """a measure upwards, at a along the car. side: 1 writes to the right, -1 to the left"""
        x, y0 = s.p(a, b0); _, y1 = s.p(a, b1); s._dim(x, y0, x, y1, col, ticks); s.S.text(x + side * 11, (y0 + y1) / 2 + size * .35 - t.count('\n') * size * .6, t, size, col, 'start' if side > 0 else 'end', True)
    def _dim(s, x0, y0, x1, y1, col, t):
        l = math.hypot(x1 - x0, y1 - y0) or 1; u, v = (x1 - x0) / l, (y1 - y0) / l; o = f'<line x1="{x0:.1f}" y1="{y0:.1f}" x2="{x1:.1f}" y2="{y1:.1f}" stroke="{col}" stroke-width="2"/>'
        for x, y in ((x0, y0), (x1, y1)): o += f'<line x1="{x - v * t / 2:.1f}" y1="{y + u * t / 2:.1f}" x2="{x + v * t / 2:.1f}" y2="{y - u * t / 2:.1f}" stroke="{col}" stroke-width="2"/>'
        s.S.raw(o)
    def guide(s, pts, col=RED, w=1.6): s.line(pts, col, w, dash='7 6', cap='butt')
    def angle(s, a, b, deg0, deg1, r, t, col=RED, size=20):
        """an angle at a corner, between two directions in degrees, counted up from straight back (or to the right)"""
        q = [(a + r * math.cos(math.radians(deg0 + (deg1 - deg0) * i / 20)), b + r * math.sin(math.radians(deg0 + (deg1 - deg0) * i / 20))) for i in range(21)]; s.line(q, col, 2); m = math.radians((deg0 + deg1) / 2); s.text(a + (r + .05) * math.cos(m), b + (r + .05) * math.sin(m), t, size, col, 'start' if s.e > 0 else 'end', True, dy=6)
    def band(s, a0, a1, b0, b1, col=RED, opacity=.14): s.box(a0, b0, a1, b1, col, 0); s.S.o[-1] = s.S.o[-1].replace('opacity="1"', f'opacity="{opacity}"')
