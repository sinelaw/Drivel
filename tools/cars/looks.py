"""finishes and lamp drawings shared by all the cars"""
from kit import *
GLASS = ['#0a0f13', .04, 0]; BLACK = ['#08090a', .55, 0]; HOLE = ['#040505', .97, 0]; GLOSS = ['#07080a', .10, 0]; MESH = ['#0b0c0d', .6, .2]; SATIN = ['#24272a', .38, .4]; CHROME = ['#e6e8ea', .10, 1]; ALU = ['#a9adb0', .32, .9]
FRAME = ['#0d0e10', .30, 0]

def window(c, v, P, trim=None, w=.012, seats=None):
    """dark glass with a rubber edge and an optional bright surround, plus a hint of the cabin behind it"""
    if trim: c.fill(v, outset(P, w), *trim)
    c.fill(v, P, *GLASS)
def bars(c, v, P, zs, w, col=SATIN, y=1.2):
    for z in zs: c.line(v, [[-.02, z], [y, z]], w, col[0], col[1], col[2], clip=P)
def bars_v(c, v, P, ys, w, col=SATIN, z=(0, 1.2)):
    for y in ys: c.line(v, [[y, z[0]], [y, z[1]]], w, col[0], col[1], col[2], clip=P)
def mesh(c, v, P, step=.022, w=.004, col='#2b2e31'):
    y0, z0 = P.min(0); y1, z1 = P.max(0); y0 = max(y0, 0)
    n = int((y1 - y0 + z1 - z0) / step) + 2; P = outset(P, -.020)
    for k in range(n):
        a = y0 - (z1 - z0) + k * step; c.line(v, [[a, z0], [a + z1 - z0, z1]], w, col, .75, 0, clip=P); c.line(v, [[a, z1], [a + z1 - z0, z0]], w, col, .75, 0, clip=P)
def projector(c, v, p, r, clip=None, ring=True, glow=1.):
    """a projector lamp: bright ring, dark throat, lit lens"""
    if ring: c.dot(v, p, r * 1.28, '#c9cfd4', .14, .9, clip=clip)
    c.dot(v, p, r * 1.10, '#101316', .2, .3, clip=clip); c.dot(v, p, r * .86, '#8f9ba5', .06, .5, clip=clip); c.dot(v, p, r * .70, '#b9c6cf', .05, .1, glow * .25, clip=clip); c.dot(v, p, r * .40, '#fbfdff', .05, 0, glow * .9, clip=clip)
def pod(c, y, z, r, deep=.05, at='f', col=(250, 252, 255), kind=4, ring=(196, 202, 207)):
    """a lamp standing in its housing, behind the cover: bright ring, dark throat, glass"""
    d, x = (surf(c, -.1, y, z, (1, 0, 0))[0] + deep, -1.) if at == 'f' else (surf(c, c.L + .1, y, z, (-1, 0, 0))[0] - deep, 1.); p = np.array([d, y, z])
    c.trim.lathe(p, (x, 0, 0), [[-.01, r * 1.16], [.016, r * 1.16], [.020, r * 1.08], [.012, r * .98]], ring, 0, 22); c.trim.ball(p + [x * .004, 0, 0], (r * .45, r * .97, r * .97), (120, 134, 144) if kind == 4 else col, 3 if kind == 4 else kind, axis=(x, 0, 0), cap=.5, nu=22, nv=5)
    if kind == 4: c.trim.ball(p + [x * (r * .45 + .004), 0, 0], (.003, r * .46, r * .46), col, 4, axis=(x, 0, 0), cap=.5, nu=14, nv=2)
def louvres(c, a, b, n, deep=.034, open=.30):
    """slats in body colour across an open recess in the top. a, b: front and rear edge of the recess, each as (d, y inner, y outer). Each slat has its front edge tucked under the one before and its rear lip up, so from behind there is a dark gap under every lip"""
    a, b = np.array(a, float), np.array(b, float); c.vent('t', rnd([(a[0], a[1]), (a[0], a[2]), (b[0], b[2]), (b[0], b[1])], .008), deep); step = (b[0] - a[0]) / n; W = np.linspace(0, 1, 5)
    c.fill('t', outset(rnd([(a[0], a[1]), (a[0], a[2]), (b[0], b[2]), (b[0], b[1])], .008), .004), *HOLE)
    D, Y = np.meshgrid(np.linspace(a[0] - .02, b[0] + .02, 40), np.linspace(min(a[1], b[1]) - .01, max(a[2], b[2]) + .01, 12), indexing='ij'); Z = np.full(D.shape, c.TOP + .05)
    for _ in range(80):
        f = c.field(D, Y, Z)
        if f.max() < .0004: break
        Z = Z - np.maximum(f * .7, 0)
    from scipy.interpolate import RegularGridInterpolator
    z = RegularGridInterpolator((D[:, 0], Y[0]), Z); up = lambda d, y: z(np.c_[np.full(len(y), d), y])
    for k in range(n):
        d0 = a[0] + step * (k + .02); d1 = d0 + step * (1.0 - open * .35); g = lambda d, h: (lambda e: (lambda y: np.c_[np.full(5, d), y, up(d, y) + h])(e[1] + .001 + (e[2] - e[1] - .002) * W))(a + (b - a) * (d - a[0]) / (b[0] - a[0]))
        rise = lambda t: -.013 + .017 * t; q = [(t, rise(t)) for t in (0, .5, .9)] + [(.98, rise(.95)), (1., rise(.98) - .004), (.97, rise(.9) - .006)]
        c.trim.grid([g(d0 + (d1 - d0) * t, h) for t, h in q], (255, 255, 255), 6); c.trim.grid([g(d0 + (d1 - d0) * t, rise(t) - .007) for t in (0, .97)], (3, 3, 4), 5, flip=True)
def strip(c, P, r, deep, glow=(205, 6, 22), core=(255, 58, 78)):
    """a brake light strip standing in its housing, deep behind the cover: a red bar with a brighter thread along its front. P: [y, z] points"""
    P = smooth(P, 4, False); f = lambda out: np.c_[c.R0(P[:, 0], P[:, 1]) - deep + out, P]
    c.trim.tube(f(0.), r, glow, 7, 6); c.trim.tube(f(r * .80), r * .42, core, 7, 4)
def bucket(c, v, P, edge='#0b0d0f', inside='#23282d'):
    """the dark housing behind a clear lamp cover"""
    c.fill(v, P, edge, .06, 0); c.fill(v, outset(P, -.008), inside, .35, .35)
def screen(c, z0, z1, y0, y1, n=14):
    """the windscreen outline seen from above, following the glass"""
    a = [(float(c.CF(np.array(y), np.array(z0))), y) for y in np.linspace(0, y0, n)]; b = [(float(c.CF(np.array(y), np.array(z1))), y) for y in np.linspace(y1, 0, n)]
    p = a + b; p = p + [(d, -y) for d, y in p[::-1]]; g = Polygon(p).buffer(0).buffer(-.03).buffer(.03); return np.array(g.exterior.coords)[:-1]
def on_front(c, y, z, out=0.):
    """point on the front face"""
    d = float(c.F(np.array(float(y)), np.array(float(z)))); return [d - out, y, z]
def on_rear(c, y, z, out=0.): d = float(c.R(np.array(float(y)), np.array(float(z)))); return [d + out, y, z]
def surf(c, d, y, z, dirn):
    """walk from a point along a direction (metres) until the body is met"""
    p = np.array([d, y, z], float); u = np.array(dirn, float); u /= np.linalg.norm(u)
    for _ in range(400):
        f = float(c.field(*[np.array(q) for q in p]))
        if f < .0008: break
        p += u * max(f * .6, .0006)
    return p
def grille_bars(c, P, zs, r, col, kind, out=.0, n=18, flat=.6, y0=0.):
    """real bars across an opening, following the curve of the nose"""
    g = Polygon(P)
    from shapely.geometry import LineString
    for z in zs:
        x = g.intersection(LineString([(0, z), (2, z)]))
        if x.is_empty: continue
        y1 = x.bounds[2]; f = c.F0 if hasattr(c, 'F0') else c.F
        c.trim.tube([[float(f(np.array(y), np.array(z))) + .012 - out, y, z] for y in np.linspace(y0, y1, n)], r, col, kind, 5, flat)
def mirror(c, d, y, z, sz=(.085, .105, .062), paint=True, foot=None, col=(12, 13, 14), ex=3.6):
    """door mirror: painted shell, dark glass, stalk to the door"""
    k = 6 if paint else 0; c.trim.ball([d, y, z], sz, (255, 255, 255), k, nu=20, nv=10, ex=ex); c.trim.ball([d + sz[0] * .55, y, z], (sz[0] * .52, sz[1] * .80, sz[2] * .76), (22, 28, 34), 2, nu=16, nv=6, ex=ex)
    f = foot or [d - .02, y - .15, z - .09]; c.trim.tube([f, [(f[0] + d) / 2, (f[1] + y) / 2 + .01, (f[2] + z) / 2 - .012], [d, y - sz[1] * .4, z - sz[2] * .5]], .014, col, 1, 6)
def wiper(c, a, b, side=0):
    """from pivot a to tip b, both as [y, z] on the windscreen"""
    p = [[float(c.CF(np.array(abs(y)), np.array(z))) - .012, y, z + .010] for y, z in zip(np.linspace(a[0], b[0], 7), np.linspace(a[1], b[1], 7))]; c.one.tube(p, .006, (9, 9, 10), 1, 4)

def rim(c, v, P, r=.007, col=(228, 230, 232), kind=0, out=0., off=.002, step=3):
    """a bead laid round an outline on the front or back face"""
    from shapely.geometry import box
    g = Polygon(outset(P, off)); cut = g.bounds[0] < -.001; P = np.array((g.intersection(box(0, -1, 3, 3)) if cut else g).exterior.coords)[:-1]
    if cut: k = [i for i in range(len(P)) if P[i, 0] < 1e-6 and P[(i + 1) % len(P), 0] < 1e-6][0]; P = np.roll(P, -k - 1, 0)
    else: P = np.r_[P, P[:1]]
    q = [P[0]]
    for a, b in zip(P[:-1], P[1:]):
        n = max(1, int(np.hypot(*(b - a)) / .05)); q += [a + (b - a) * t / n for t in range(1, n + 1)]
    q = np.array(q); f = (lambda y, z: (c.F0(y, z)) - out) if v == 'f' else (lambda y, z: (c.R0(y, z)) + out); c.trim.tube(np.c_[f(q[:, 0], q[:, 1]), q], r, col, kind, 6)
def round_lamp(c, p, r, axis, ring=(228, 230, 232), glass=(200, 210, 216), deep=.0, kind=3, bulge=.45, lit=True, cup=.53):
    """a round lamp standing in its own chrome ring. lit: a headlamp. It is a bowl of mirror with a bulb in it, cup times its radius deep, so the body needs a hollow there: see well(). Its ribbed glass is made by carmodel.js"""
    p, x = np.array(p, float), np.array(axis, float); x /= np.linalg.norm(x)
    if lit:
        c.trim.lathe(p, x, [[-.05, r * 1.10], [.0, r * 1.14], [.010, r * 1.13], [.018, r * 1.07], [.018, r * 1.00], [.006, r * .95]], ring, 0, 32)
        c.trim.lathe(p, x, [[.006, r * .96]] + [[-u * cup * r, v * r] for u, v in ((.30, .88), (.64, .70), (.87, .48), (.98, .26), (1., .02))], (255, 228, 184), 9, 28); c.trim.ball(p - x * r * cup * .56, r * .17, (255, 246, 226), 4, nu=12, nv=8)
        c.round.append([round(float(v), 4) for v in (*(p + x * .006), *x, r * .97, bulge)]); return
    c.trim.lathe(p, x, [[-.05, r * 1.10], [.0, r * 1.13], [.014, r * 1.09], [.016, r * .98], [.004, r * .95]], ring, 0, 26); c.trim.ball(p + x * .002, (r * bulge, r * .97, r * .97), glass, kind, axis=x, cap=.5, nu=26, nv=6)
def well(c, y, z, y0, z0, r, deep, d0=None, lean=0., soft=.06):
    """for F(): the hollow behind a headlamp at y0, z0, as [how much of it counts here, how far back it is]. With d0 the body round the lamp is a flat face at d0 too, which leans back towards the outside"""
    q = hyp(np.abs(y) - y0, z - z0); return ss(r * 1.2 + soft, r * 1.12, q), (d0 or 0) + lean * (np.abs(y) - y0), deep * ss(r * 1.04, r * .90, q)
def handle(c, d0, d1, z, col=(228, 230, 232), kind=0, r=.008, rise=.004, out=.010):
    d = np.linspace(d0, d1, 5); c.trim.tube([[q, float(c.S(np.array(q), np.array(z))) + out * np.sin(np.pi * (.12 + .76 * k / 4)), z + rise * k / 4] for k, q in enumerate(d)], r, col, kind, 6)
def wing(c, d0, d1, w, z, th, col=(255, 255, 255), kind=6, rake=.03, n=7, bow=0., plan=0.):
    """aerofoil across the car"""
    t = np.linspace(0, 1, n); up = z + rake * t + th * np.sin(np.pi * t ** .6) * .6; lo = z + rake * t - th * np.sin(np.pi * t ** .8) * .5; ys = np.linspace(0, w, 9); f = lambda e: np.array([[[d0 + (d1 - d0) * q + plan * (y / w) ** 2, y, h - bow * (y / w) ** 2] for q, h in zip(t, e)] for y in ys])
    c.trim.grid(f(up), col, kind); c.trim.grid(f(lo), col, kind, flip=True)
    A = f(up)[-1]; B = f(lo)[-1][::-1]; c.trim.add(np.r_[A, B], np.tile([0, 1., 0], (2 * n, 1)), [[k, k + 1, 2 * n - 1 - k] for k in range(n - 1)] + [[k + 1, 2 * n - 2 - k, 2 * n - 1 - k] for k in range(n - 1)], col, kind)
def tailpipe(c, y, z, r, out=.03): return [float(c.R(np.array(abs(y)), np.array(z))) + out, y, z, r]
class Blade:
    """a pressed bumper: one flat-faced section carried along a path [d, y] seen from above, from the middle of the car round to its side.
    prof: [out, up] from the top inner edge to the bottom one, up as a share of the height. dip lowers it, by y"""
    def __init__(s, c, path, z0, z1, prof, dip=lambda y: 0 * y, col=(232, 234, 236)):
        P = smooth(path, 4, False); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.c_[-t[:, 1], t[:, 0]]; n = n * np.sign(n[len(n) // 2, 1] + 1e-9)
        n[0] = [np.sign(n[1, 0]), 0]; s.P, s.n, s.z, s.dip, s.f = P, n, (z0, z1), dip, np.array(prof, float); s.c = c; q = s.f; c.trim.grid(np.array([s.at(P[:, 1] * 0 + np.arange(len(P)), u, o) for o, u in q]), col, 0)
        e = s.at(np.full(len(q), len(P) - 1.), q[:, 1], q[:, 0]); m = e.mean(0); c.trim.add(np.r_[e, m[None]], np.tile([t[-1, 0], t[-1, 1], 0], (len(e) + 1, 1)), [[k, k + 1, len(e)] for k in range(len(e) - 1)], col, 0)
    def at(s, k, u, o):
        """point at path index k, height share u, standing out by o"""
        i = np.arange(len(s.P)); p = [np.interp(k, i, s.P[:, j]) + o * np.interp(k, i, s.n[:, j]) for j in (0, 1)]; return np.stack([p[0], p[1], s.z[0] + (s.z[1] - s.z[0]) * u + s.dip(p[1])], -1)
    def patch(s, y0, y1, u0, u1, out, col, kind, n=14, m=5, bevel=.004):
        """a lamp or pad set in the face, between two distances from the middle"""
        i = np.arange(len(s.P)); a, b = (np.interp(y, s.P[:, 1], i) for y in (y0, y1)); K = np.r_[a, np.linspace(a, b, n), b]; U = np.r_[u0, np.linspace(u0, u1, m), u1]; o = np.argsort(s.f[:, 1]); face = np.interp(U, s.f[o, 1], s.f[o, 0]); G = []
        for j, (u, f) in enumerate(zip(U, face)): G.append(s.at(K, u, f + np.r_[-.006, np.full(n, out if 0 < j < len(U) - 1 else -.006), -.006]))
        s.c.trim.grid(np.array(G), col, kind)
