"""Shape kit for the car bodies. A car is authored as a handful of surfaces, the way a designer sees it: a side surface, a top
surface, a front and a back face, and the same again for the cabin. Each is a height function; the body is where they meet, with a
chosen edge radius. Grilles, lamps and windows are outlines pressed into those surfaces and drawn on a sheet from the same points.
Metres: d back from the nose, y out from the centre line, z up from the ground."""
import numpy as np, base64, json, subprocess, os, struct
from scipy.interpolate import PchipInterpolator
import shapely
from shapely.geometry import Polygon, LineString
from skimage.measure import marching_cubes

HERE = os.path.dirname(os.path.abspath(__file__))
exp, hyp = np.exp, np.hypot
GAP = 'rgba(3,4,5,.6)'                                     # the colour that js/carmodel.js knows a gap by

def cv(*p):
    a = np.array(p, float); f = PchipInterpolator(a[:, 0], a[:, 1]); lo, hi = a[0, 0], a[-1, 0]
    return lambda x: f(np.clip(x, lo, hi))
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def bell(x, c, w): return exp(-((x - c) / w) ** 2)
def smax(a, b, k): h = np.maximum(k - np.abs(a - b), 0); return np.maximum(a, b) + h * h / (4 * k)
def smin(a, b, k): return -smax(-a, -b, k)
def ridge(x, c, up, down=None):
    """a crease: 1 on the line x = c, falling away over up on the high side and down on the low one. Its top is as sharp as the mesh can show without steps"""
    t = x - c; q = .007; return exp(-(np.sqrt(t * t + q * q) - q) / np.where(t > 0, up, down or up))
def flat(P, u, v, w): return ss(0, w, sdp(P, u, v))        # 0 inside an outline, 1 from w outside it: leaves room for lamps and windows

def rnd(pts, r=.02, sym=False):
    """rounded outline; sym outlines touch y = 0 and are mirrored there so the centre stays flat"""
    p = [tuple(q) for q in pts]
    if sym: p = p + [(-a, b) for a, b in reversed(p)]
    g = Polygon(p).buffer(0)
    if r: g = g.buffer(-r, quad_segs=5).buffer(2 * r, quad_segs=5).buffer(-r, quad_segs=5)
    if g.geom_type != 'Polygon': g = max(g.geoms, key=lambda q: q.area)
    g = g.simplify(.0008); return np.array(g.exterior.coords)[:-1]
def smooth(pts, n=8, closed=True):
    """Catmull-Rom through the points"""
    p = np.array(pts, float); m = len(p); out = []
    for i in range(m if closed else m - 1):
        a, b, c, d = (p[(i + k - 1) % m] if closed else p[min(max(i + k - 1, 0), m - 1)] for k in range(4))
        for t in np.arange(n) / n: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(p[-1])
    return np.array(out)
def outset(P, r): g = Polygon(P).buffer(r, quad_segs=5); g = g if g.geom_type == 'Polygon' else max(g.geoms, key=lambda q: q.area); return np.array(g.simplify(.0006).exterior.coords)[:-1]

def sdp(P, u, v):
    """signed distance from an outline, negative inside"""
    u, v = np.broadcast_arrays(u, v); sh = u.shape; u, v = u.ravel(), v.ravel(); d = np.full(u.shape, 1e9); ins = np.zeros(u.shape, bool)
    for a, b in zip(P, np.roll(P, -1, 0)):
        e = b - a; wx, wy = u - a[0], v - a[1]; t = np.clip((wx * e[0] + wy * e[1]) / max(e @ e, 1e-12), 0, 1); d = np.minimum(d, (wx - e[0] * t) ** 2 + (wy - e[1] * t) ** 2)
        c = (a[1] <= v) != (b[1] <= v)
        if abs(e[1]) > 1e-12: ins ^= c & (u < a[0] + (v - a[1]) / e[1] * e[0])
    return (np.where(ins, -1, 1) * np.sqrt(d)).reshape(sh)
def press(P, u, v, depth, edge=.012):
    """0 outside an outline, falling to depth just inside it"""
    if abs(depth) <= .010: return 0 * u * v                 # glass sits flush; its frame is drawn
    return depth * ss(-.010, -.010 - edge, sdp(P, u, v))   # the wall falls inside the drawn outline, so the edge stays crisp

class Trim:
    """small separate parts. kinds: 0 chrome, 1 satin black, 2 gloss black, 3 lens glass, 4 lamp glow, 5 rubber, 6 paint, 7 red lens, 8 reverse lamp"""
    def __init__(s): s.P, s.N, s.C, s.K, s.I, s.n = [], [], [], [], [], 0
    def add(s, P, N, I, col, kind):
        P, N = np.asarray(P, float), np.asarray(N, float); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); I = np.asarray(I).reshape(-1, 3)
        f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); bad = (f * N[I].mean(1)).sum(1) < 0; I = I.copy(); I[bad] = I[bad][:, ::-1]
        s.P.append(P); s.N.append(N); s.C.append(np.tile(col, (len(P), 1))); s.K.append(np.full(len(P), kind)); s.I.append(I + s.n); s.n += len(P)
    def grid(s, G, col, kind, close=False, flip=False):
        """a sheet of points [rows, cols, 3] with smooth normals"""
        G = np.asarray(G, float); r, c = G.shape[:2]; du = np.gradient(G, axis=0) if r > 2 else np.repeat((G[1:] - G[:1]), r, 0); dv = np.gradient(G, axis=1) if not close else (np.roll(G, -1, 1) - np.roll(G, 1, 1)); N = np.cross(du, dv); N = -N if flip else N
        I = []; m = c if close else c - 1
        for i in range(r - 1):
            for j in range(m): k, l = i * c + j, i * c + (j + 1) % c; I += [[k, l, k + c], [l, l + c, k + c]]
        s.add(G.reshape(-1, 3), N.reshape(-1, 3), I, col, kind)
    def tube(s, pts, r, col, kind, seg=6, flat=1., up=None):
        p = np.array(pts, float); t = np.gradient(p, axis=0) if len(p) > 2 else np.repeat(p[1:] - p[:1], 2, 0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
        up = np.where(np.abs(t[:, 2:]) > .9, [[1., 0, 0]], [[0, 0, 1.]]) if up is None else np.tile(np.array(up, float), (len(p), 1)); a = np.cross(t, up); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(t, a); q = np.arange(seg) / seg * 2 * np.pi
        N = a[:, None] * np.cos(q)[None, :, None] + b[:, None] * np.sin(q)[None, :, None]; G = p[:, None] + (a[:, None] * np.cos(q)[None, :, None] + b[:, None] * np.sin(q)[None, :, None] * flat) * r; I = []
        for i in range(len(p) - 1):
            for j in range(seg): k, l = i * seg + j, i * seg + (j + 1) % seg; I += [[k, l, k + seg], [l, l + seg, k + seg]]
        s.add(G.reshape(-1, 3), N.reshape(-1, 3), I, col, kind)
        for e, sg in ((0, -1), (-1, 1)): s.add(G[e], np.tile(t[e] * sg, (seg, 1)), [[0, k, k + 1] for k in range(1, seg - 1)], col, kind)
    def ball(s, c, r, col, kind, axis=None, cap=1., nu=18, nv=8, ex=2.):
        """ellipsoid; with an axis it is a dome facing that way. ex above 2 squares it off"""
        r = np.broadcast_to(r, 3); u = np.arange(nu + 1) / nu * 2 * np.pi; v = np.linspace(0, np.pi * cap, nv + 1); f = lambda x: np.sign(x) * np.abs(x) ** (2 / ex)
        G = np.stack([np.cos(v)[:, None] * np.ones(nu + 1), f(np.sin(v)[:, None] * np.cos(u)), f(np.sin(v)[:, None] * np.sin(u))], -1); N = G / r; G = G * r
        if axis is not None: M = frame(axis); G, N = G @ M, N @ M
        I = []
        for i in range(nv):
            for j in range(nu): k = i * (nu + 1) + j; I += [[k, k + 1, k + nu + 1], [k + 1, k + nu + 2, k + nu + 1]]
        s.add((G + c).reshape(-1, 3), N.reshape(-1, 3), I, col, kind)
    def lathe(s, c, axis, prof, col, kind, nu=24):
        """profile of [distance along axis, radius]"""
        p = np.array(prof, float); t = np.gradient(p, axis=0); u = np.arange(nu + 1) / nu * 2 * np.pi; M = frame(axis)
        G = np.stack([p[:, :1] * np.ones(nu + 1), p[:, 1:] * np.cos(u), p[:, 1:] * np.sin(u)], -1) @ M + c; N = np.stack([-t[:, 1:] * np.ones(nu + 1), t[:, :1] * np.cos(u), t[:, :1] * np.sin(u)], -1) @ M; I = []
        for i in range(len(p) - 1):
            for j in range(nu): k = i * (nu + 1) + j; I += [[k, k + 1, k + nu + 1], [k + 1, k + nu + 2, k + nu + 1]]
        s.add(G.reshape(-1, 3), N.reshape(-1, 3), I, col, kind)
    def disc(s, c, axis, r, col, kind, nu=24): s.lathe(c, axis, [[0, r], [0.0004, r * .5], [0.0005, 1e-4]], col, kind, nu)
    def slab(s, A, B, col, kind):
        """solid between two matching outlines"""
        A, B = np.array(A, float), np.array(B, float); m = len(A); ce = (A.mean(0) + B.mean(0)) / 2
        for Q, O in ((A, B), (B, A)):
            n = np.cross(Q[1] - Q[0], Q[2] - Q[0]); n = n if n @ (Q.mean(0) - O.mean(0)) > 0 else -n; s.add(Q, np.tile(n, (m, 1)), [[0, k, k + 1] for k in range(1, m - 1)], col, kind)
        for i in range(m):
            j = (i + 1) % m; Q = np.array([A[i], A[j], B[j], B[i]]); n = np.cross(Q[1] - Q[0], Q[3] - Q[0]); n = n if n @ (Q.mean(0) - ce) > 0 else -n; s.add(Q, np.tile(n, (4, 1)), [[0, 1, 2], [0, 2, 3]], col, kind)
    def box(s, c, sz, col, kind, ax=None):
        h = np.array(sz) / 2; q = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]); A = np.c_[-np.ones(4), q] * h; B = np.c_[np.ones(4), q] * h
        if ax is not None: M = frame(ax); A, B = A @ M, B @ M
        s.slab(A + c, B + c, col, kind)
def frame(a):
    a = np.array(a, float); a /= np.linalg.norm(a); u = np.array([0, 0, 1.]) if abs(a[2]) < .9 else np.array([1., 0, 0]); b = np.cross(u, a); b /= np.linalg.norm(b); return np.array([a, b, np.cross(a, b)])

class Car:
    id = ''; L = 4.5; over = .9; wb = 2.6; RF = .39; RR = .39; HF = .35; HR = .35; TOP = 1.4; r_ts = .10; r_f = .10; r_r = .08; r_c = .10; r_cw = .10; r_j = .03; r_b = .03; tris = 9000; open = None; frontbox = None; rearbox = None; rearview = False; under = True; beside = 1.10; cabin = True
    def __init__(s): s.art = []; s.round = []; s.lens = []; s.trim = Trim(); s.one = Trim(); s.dF, s.dR = s.over, s.over + s.wb; s.setup()
    # drawing: v is s, t, f or r
    def fill(s, v, P, c, r=.5, m=0, g=0, clip=None): s.art.append([v, 0, P, 0, c, r, m, g, clip])
    def line(s, v, P, w, c='#060708', r=.7, m=0, g=0, clip=None, curved=True, closed=False): s.art.append([v, 2 if closed else 1, smooth(P, 6, closed) if curved and len(P) > 2 else np.array(P, float), w, c, r, m, g, clip])
    def dot(s, v, c, r, col, ro=.3, m=0, g=0, clip=None, sq=1.): q = np.arange(28) / 28 * 2 * np.pi; s.fill(v, np.c_[c[0] + np.cos(q) * r, c[1] + np.sin(q) * r * sq], col, ro, m, g, clip)
    def seam(s, *runs, w=.0045):
        """The gap between two panels, along points on the surface: (view, points) for each stretch, in order. The points are met on the body
        and the line between them follows it, and each part is drawn on every sheet that may show it. So a gap goes round a corner in one piece"""
        go = dict(s=(1, -1), t=(2, -1), f=(0, 1), r=(0, -1)); at = dict(s=(0, 2), t=(0, 1), f=(1, 2), r=(1, 2)); A = []
        for v, P in runs:
            P = smooth(P, 8, False) if len(P) > 2 else np.array(P, float); k, dirn = go[v]; q = np.zeros((len(P), 3)); q[:, at[v]] = P; q[:, k] = s.beside if v == 's' else s.TOP + .05 if v == 't' else -.1 if v == 'f' else s.L + .1
            for _ in range(900):
                f = s.field(*q.T)
                if not (f > .0006).any(): break
                q[:, k] += dirn * np.where(f > .0006, np.clip(f * .6, .0005, .03), 0)
            A.append(q)
        A = np.concatenate(A); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]; t = np.linspace(0, l[-1], int(l[-1] / .008) + 2); q = np.stack([np.interp(t, l, A[:, k]) for k in range(3)], 1)
        for _ in range(12):
            f = s.field(*q.T); g = np.stack([(s.field(*(q + e).T) - s.field(*(q - e).T)) / .004 for e in np.eye(3) * .002], 1); q = q - g * np.clip(f / np.maximum((g ** 2).sum(1), .2), -.02, .02)[:, None]
        q[:, 1] = np.maximum(q[:, 1], 0); W = s.field(*q.T, full=True)[1]; box = lambda b: np.all([(q[:, k] > b[2 * k]) & (q[:, k] < b[2 * k + 1]) for k in range(3)], 0) if b else np.zeros(len(q), bool); face = box(s.frontbox) | box(s.rearbox)
        for v, k in (('s', 0), ('t', 1), ('f', 2), ('r', 2)):
            on = W[:, k] - np.delete(W, k, 1).max(1) > -.03; on = (on | face) & ((q[:, 0] < s.L / 2) == (v == 'f')) if k == 2 else on
            on = on | np.r_[on[1:], False] | np.r_[False, on[:-1]]; e = np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0]))
            for a, b in zip(e[::2], e[1::2]):
                if b - a > 2: s.line(v, np.array(LineString(q[a:b][:, at[v]]).simplify(.0005).coords), w, GAP, curved=False)
    def lamp(s, v, P, deep=.045, kind=1): s.lens.append((v, P, deep, kind))
    def vent(s, v, P, deep=.03):
        """an open recess with straight walls, for louvres. What is drawn in it lies on its floor"""
        s.lens.append((v, P, deep, 3))
    def arch(s, d, z, amp, lip=.10):
        o = 0
        for dw, R, H, a in ((s.dF, s.RF, s.HF, amp[0]), (s.dR, s.RR, s.HR, amp[1])): r = hyp(d - dw, (z - H)); o = o + a * exp(-(np.maximum(r - R, 0) / lip) ** 1.6) * ss(H - .30, H - .05, z)
        return o
    def parts(s, d, y, z):
        """the surfaces: [side, top, end, bottom] of the body and of the cabin, as distances (negative inside)"""
        n = lambda f, u, v: 1 / np.sqrt(1 + ((f(u + .004, v) - f(u - .004, v)) / .008) ** 2 + ((f(u, v + .004) - f(u, v - .004)) / .008) ** 2)
        nn = lambda f, u, v: np.maximum(n(f, u, v), .25)
        bs = (y - s.S(d, z)) * nn(s.S, d, z); bt = (z - s.T(d, y)) * nn(s.T, d, y); bf = (s.F(y, z) - d) * nn(s.F, y, z); br = (d - s.R(y, z)) * nn(s.R, y, z); bb = s.B(d, y) - z
        B = [bs, bt, bf, br, bb]
        if not s.cabin: return B, None
        cs = (y - s.CS(d, np.maximum(z, s.belt)) + .9 * np.maximum(s.belt - z, 0)) * nn(s.CS, d, z); ct = (z - s.CT(d, y)) * nn(s.CT, d, y); cf = (s.CF(y, z) - d) * nn(s.CF, y, z); cr = (d - s.CR(y, z)) * nn(s.CR, y, z)
        return B, [cs, ct, cf, cr]
    def field(s, d, y, z, full=False):
        B, C = s.parts(d, y, z); b = smax(B[0], B[1], s.r_ts); b = smax(b, B[2], s.r_f); b = smax(b, B[3], s.r_r); b = smax(b, B[4], s.r_b); o = b
        if C: c = smax(C[0], C[1], s.r_c); c = smax(c, C[2], s.r_cw); c = smax(c, C[3], s.r_cw); c = np.maximum(c, .40 - z); o = smin(b, c, s.r_j)
        o = s.carve(o, d, y, z)
        if not full: return o
        end = np.maximum(B[2], B[3]); W = np.stack(np.broadcast_arrays(*((B[0], np.maximum(B[1], B[4] - .02)) if s.under else (np.maximum(B[0], B[4]), B[1])), end), -1)
        if C: W2 = np.stack(np.broadcast_arrays(C[0], np.maximum(C[1], C[2]) if s.rearview else np.maximum(np.maximum(C[1], C[2]), C[3]), C[3] if s.rearview else C[3] * 0 - .1), -1); W = np.where((c < b)[..., None], W2, W)
        return o, W
    def carve(s, o, d, y, z): return o
    def bake(s, h=.010):
        D, Y, Z = np.arange(-.04, s.L + .05, h), np.arange(0, 1.12, h), np.arange(.06, s.TOP + .06, h); V = s.field(D[:, None, None], Y[None, :, None], Z[None, None, :]); V = np.broadcast_to(V, (len(D), len(Y), len(Z))).astype(np.float32)
        P, I, N, _ = marching_cubes(V, 0, spacing=(h, h, h)); P = P + [D[0], 0, Z[0]]
        f = '/tmp/_car_%s' % s.id; P.astype('f4').tofile(f + '.p'); N.astype('f4').tofile(f + '.n'); I.astype('u4').tofile(f + '.i'); subprocess.run(['node', os.path.join(HERE, 'simplify.mjs'), f, str(s.tris)], check=True)
        P = np.fromfile(f + '.p2', 'f4').reshape(-1, 3).astype(float); I = np.fromfile(f + '.i2', 'u4').reshape(-1, 3); mid = P[:, 1] < 1e-4
        def grad(P, e=.0015): return np.stack([(s.field(*(P + np.eye(3)[k] * e).T) - s.field(*(P - np.eye(3)[k] * e).T)) / (2 * e) for k in range(3)], 1)
        g = grad(P); l = (g ** 2).sum(1); st = np.clip(s.field(*P.T) / np.maximum(l, .2), -.006, .006); P = P - g * st[:, None]; P[mid, 1] = 0; g = grad(P, .003); g[mid, 1] = 0; N = g / np.linalg.norm(g, axis=1, keepdims=True)
        fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); fl = (fn * N[I].mean(1)).sum(1) < 0; 
        if fl.mean() > .5: I = I[:, ::-1]
        W = s.field(*P.T, full=True)[1]; W = np.clip(W - W.max(1, keepdims=True), -.12, 0); return s.pack(*s.glaze(P, N, W, I))
    def panes(s):
        """what is cut out of the body: [view, outline, depth, kind]. kinds: 0 window, 1 clear lamp cover, 2 red lamp cover, 3 an open recess, which gets no pane. Whatever is drawn on a window later, such as a pillar, stays body"""
        out = []
        for k, (v, kind, P, w, col, *_) in enumerate(s.art):
            if kind != 0 or col != '#0a0f13' or s.painted(v, P): continue
            g = Polygon(P).buffer(0)
            for v2, k2, P2, w2, col2, _r, _m, _g, clip in s.art[k + 1:]:
                if v2 != v or col2.startswith('rgba') or col2 == col: continue
                q = Polygon(P2).buffer(0) if k2 == 0 else LineString(np.r_[P2, P2[:1]] if k2 == 2 else P2).buffer(w2 / 2, cap_style='flat')
                if clip is not None: q = q.intersection(Polygon(clip).buffer(0))
                if q.intersects(g): g = g.difference(q)
            for q in getattr(g, 'geoms', [g]):
                if q.area > 2e-3: out.append((v, q.simplify(.0008), .024, 0))
        return out + [(v, Polygon(P).buffer(0), deep, kind) for v, P, deep, kind in s.lens]
    def painted(s, v, P): return False                     # glass that nothing is seen through
    def glaze(s, P, N, W, I):
        """Cuts the windows and lamps out of the body along their outlines, sets a pane into each opening, and gives the opening the thickness of the sheet round it."""
        fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); fl = (fn * N[I].mean(1)).sum(1) < 0; I = I.copy(); I[fl] = I[fl][:, ::-1]
        V = np.c_[P, N, W]; tri = V[I]; keep = tri; add = []; glass = []; own = dict(s=(0, 2, 0), t=(0, 1, 1), f=(1, 2, 2), r=(1, 2, 2))
        def split(T, Q, H):
            """the parts of a triangle inside and outside Q; H: how far each corner is inside its view, which may run out within the triangle"""
            a, b = ax; p2 = T[:, [a, b]]; A = np.c_[p2, np.ones(3)]; t = Polygon(p2)
            if np.linalg.cond(A) > 1e9 or t.area < 1e-9: return ([T], []) if Q.contains(shapely.Point(p2.mean(0))) and H.mean() > 0 else ([], [T])
            c = Q
            if H.min() < 0:
                h = [];
                for i in range(3):
                    j = (i + 1) % 3
                    if H[i] >= 0: h.append(p2[i])
                    if (H[i] >= 0) != (H[j] >= 0): h.append(p2[i] + (p2[j] - p2[i]) * H[i] / (H[i] - H[j]))
                if len(h) < 3: return [], [T]
                c = Q.intersection(Polygon(h).buffer(0))
            M = np.linalg.inv(A)
            def tris(g):
                o = []
                for q in getattr(g, 'geoms', [g]):
                    if q.geom_type != 'Polygon' or q.area < 2e-9: continue
                    for u in shapely.constrained_delaunay_triangles(q).geoms:
                        x = np.array(u.exterior.coords)[:3]; y = (np.c_[x, np.ones(3)] @ M) @ T
                        if u.area < 1e-10: continue
                        if (np.cross(y[1, :3] - y[0, :3], y[2, :3] - y[0, :3]) @ y[:, 3:6].mean(0)) < 0: y = y[::-1]
                        o.append(y)
                return o
            return tris(t.intersection(c)), tris(t.difference(c))
        for v, Q, deep, kind in s.panes():
            a, b, o = own[v]; ax = (a, b); x0, y0, x1, y1 = Q.bounds; shapely.prepare(Q); c = keep.mean(1); n = keep[:, :, 3:6].mean(1); w = keep[:, :, 6:9]; H = w[:, :, o] - np.max(np.delete(w, o, 2), 2)
            box = (s.frontbox if v == 'f' else s.rearbox if v == 'r' else None)
            if box: inside = np.all([(keep[:, :, k] > box[k * 2] - .001) & (keep[:, :, k] < box[k * 2 + 1] + .001) for k in range(3)], 0).all(1); H = np.where(inside[:, None], 1, H)
            m = (keep[:, :, a].max(1) > x0) & (keep[:, :, a].min(1) < x1) & (keep[:, :, b].max(1) > y0) & (keep[:, :, b].min(1) < y1) & (H.max(1) > 0) & dict(s=n[:, 1] > 0, t=n[:, 2] > 0, f=(n[:, 0] < 0) & (c[:, 0] < s.L / 2), r=(n[:, 0] > 0) & (c[:, 0] > s.L / 2))[v]
            ins, outs = [], [keep[~m]]
            for T, h in zip(keep[m], H[m]):
                i, o2 = split(T, Q, h); ins += i; outs += [np.array(o2)] if o2 else []
            keep = np.concatenate(outs)
            if not ins: print(s.id, 'nothing to cut for', v, kind); continue
            G = np.array(ins); key = np.round(G[:, :, :3] * 1e4).astype(int); idx = {}; E = {}; rep = {}
            for t in range(len(G)):
                q = []
                for k in range(3): kk = tuple(key[t, k]); q.append(idx.setdefault(kk, len(idx))); rep[q[-1]] = G[t, k]
                for k in range(3):
                    e = (q[k], q[(k + 1) % 3])
                    if e[0] != e[1]: E[e] = E.get(e, 0) + 1
            push = (lambda p, z: np.r_[p[:3] + np.array([1. if v == 'f' else -1., 0, 0]) * z, p[3:]]) if kind in (1, 2) else (lambda p, z: np.r_[p[:3] - p[3:6] * z, p[3:]])
            for (i, j), k in E.items():                                   # the edge of the sheet, all round
                if (j, i) in E: continue
                A, B = rep[i], rep[j]
                if A[1] < 1e-4 and B[1] < 1e-4: continue
                C, D = push(A, deep), push(B, deep); q = np.array([A, B, D, C]); nn = np.cross(q[1, :3] - q[0, :3], q[3, :3] - q[0, :3]); l = np.linalg.norm(nn)
                if l < 1e-12: continue
                q[:, 3:6] = nn / l; q[:, 6:9] = [.1, 0, 0]; add += [q[[0, 1, 2]], q[[0, 2, 3]]]
            if kind: add += [np.array([np.r_[push(x, deep)[:3], x[3:6] if kind == 3 else [-1. if v == 'f' else 1., 0, 0], x[6:]] for x in T]) for T in G]   # what is drawn in the lamp lies behind its cover
            if not kind and s.cabin:                                      # a window follows the cabin's own surface, without the fold where the cabin meets the body
                def f(q):
                    C = s.parts(*q.T)[1]; return smax(smax(smax(C[0], C[1], s.r_c), C[2], s.r_cw), C[3], s.r_cw)
                def slope(q, e=.002): g = np.stack([(f(q + np.eye(3)[k] * e) - f(q - np.eye(3)[k] * e)) / (2 * e) for k in range(3)], 1); return g, np.maximum((g ** 2).sum(1), .2)
                q = G.reshape(-1, 9); mid = q[:, 1] < 1e-4; g, l = slope(q[:, :3]); q[:, :3] -= g * np.clip(f(q[:, :3]) / l, -.012, .012)[:, None]; q[mid, 1] = 0; g, _ = slope(q[:, :3]); g[mid, 1] = 0; q[:, 3:6] = g / np.linalg.norm(g, axis=1, keepdims=True)
            if kind == 3: continue
            sink = .0015 if kind else .007; glass.append((np.array([[push(x, sink) for x in T] for T in G]), kind))
        def weld(T):
            F = T.reshape(-1, 9); k = np.c_[np.round(F[:, :3] * 5000), np.round(F[:, 3:6] * 12), np.round(F[:, 6:9] * 100)].astype(int); _, f, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); i = inv.reshape(-1, 3)
            i = i[(i[:, 0] != i[:, 1]) & (i[:, 1] != i[:, 2]) & (i[:, 0] != i[:, 2])]; return F[f], i
        F, i = weld(np.concatenate([keep] + ([np.array(add)] if add else []))); s.pane = []
        for T, kind in glass: g, j = weld(T); s.pane.append((g, j, kind))
        return F[:, :3], F[:, 3:6], F[:, 6:9], i
    def pack(s, P, N, W, I):
        b = lambda a, t: base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode(); T = [s.trim, s.one]; q = lambda a, e, t: np.concatenate([np.zeros(e)] + a) if a else np.zeros(e, t)
        def tr(t): return None if not t.P else dict(p=b(np.round(np.concatenate(t.P) * 5000), '<i2'), n=b(np.round(np.concatenate(t.N) * 127), 'i1'), c=b(np.clip(np.round(np.concatenate(t.C)), 0, 255), 'u1'), k=b(np.concatenate(t.K), 'u1'), i=b(np.concatenate(t.I), '<u2'))
        art = [dict(v=v, kind=k, P=[round(x * 1000) for x in np.asarray(P2).ravel().tolist()], w=round(w * 1000, 1), col=c, r=r, m=m, g=g, **(dict(clip=[round(x * 1000) for x in np.asarray(cl).ravel().tolist()]) if cl is not None else {})) for v, k, P2, w, c, r, m, g, cl in s.art]
        def panes():
            if not s.pane: return None
            o, I2 = 0, []
            for g, j, k in s.pane: I2.append(j + o); o += len(g)
            g = np.concatenate([g for g, _, _ in s.pane]); return dict(p=b(np.round(g[:, :3] * 5000), '<i2'), n=b(np.round(g[:, 3:6] * 127), 'i1'), w=b(np.round(g[:, 6:9] * 1000), 'i1'), k=b(np.concatenate([np.full(len(g), k) for g, _, k in s.pane]), 'u1'), i=b(np.concatenate(I2), '<u2'))
        out = dict(L=s.L, over=s.over, p=b(np.round(P * 5000), '<i2'), n=b(np.round(N * 127), 'i1'), w=b(np.round(W * 1000), 'i1'), i=b(I, '<u2'), trim=tr(s.trim), one=tr(s.one), pane=panes(), art=art, **s.meta()); print(s.id, 'panes', sum(len(j) for _, j, _ in s.pane), 'verts', len(P), 'tris', len(I), 'trim tris', sum(len(i) for t in T for i in t.I), 'KB', len(json.dumps(out)) // 1024, flush=True); return out
    belt = .90; cut = .55; floor = .16; view = None; plate = None; well = None; exhaust = []; cock = 0
    def meta(s): return dict(arch=[s.RF, s.RR], fb=s.frontbox, rb=s.rearbox, open=s.open, floor=s.floor, view=s.view, plate=s.plate_at(), exhaust=s.exhaust, cock=s.cock, cut=s.cut, **({'well': s.well} if s.well else {}), **({'round': s.round} if s.round else {}), ends=s.ends)
    def plate_at(s):
        y, z = np.meshgrid(np.linspace(0, .235, 7), s.plate[1] + np.linspace(-.06, .06, 5)); return [round(float(s.R(y, z).max()) + .007, 4), s.plate[1], 0]
    def lips(s, r=.010, inset=.004, col=(255, 255, 255), kind=6):
        """the edge of each wheel opening: the sheet folded inwards, r wide where it turns. ends: how far below the axle's height each opening goes on, in radians, for the lining behind it"""
        s.ends = []
        for dw, R, H in ((s.dF, s.RF, s.HF), (s.dR, s.RR, s.HR)):
            a = np.linspace(-.60, np.pi + .60, 64); d = dw - np.cos(a) * R; z = H + np.sin(a) * R; k = z > s.B(d, .8) + .016; a, d, z = a[k], d[k], z[k]; y = np.full(len(d), s.beside)
            for _ in range(60): y = y - np.maximum(s.field(d + 0, y, z) * .8, 0)
            k = y > np.median(y) - .12; a, d, z, y = a[k], d[k], z[k], y[k]; s.ends.append(round(float(-min(a[0], np.pi - a[-1])), 3)); n = np.c_[-np.cos(a), 0 * a, np.sin(a)]; p = np.c_[d, y, z]; G = []
            for out, up in ((.75 * r, -.002), (.5 * r, .0012), (.1 * r, .0022), (-.25 * r, .0008), (-.42 * r, -.0030), (-.48 * r, -.012), (-.48 * r, -.030)): G.append(p + n * out + [0, up - inset * 0, 0])
            G = np.array(G); s.trim.grid(G, col, kind, flip=np.cross(G[2, 8] - G[1, 8], G[2, 9] - G[2, 8])[1] < 0)
