"""A small rally wedge of about 1974 with its engine behind the seats, made for gravel: a flat sloping nose with a black band in its edge, a short roof, a level engine cover with slats, an upright tail, and dull black below the knee."""
from looks import *
soft = lambda t, q=6e-5: (np.sqrt(t * t + q) + t) / 2
STONE = ['#1b1d1f', .80, 0]; RUB = (24, 26, 28)
class Body(Car):
    id = 'rally'; L = 3.92; over = .83; wb = 2.30; RF = .356; RR = .370; HF = .3125; HR = .325; TOP = 1.13; belt = .80; r_ts = .034; r_f = .022; r_r = .018; r_c = .046; r_cw = .030; r_j = .012; r_b = .03; tris = 11000; floor = .165; beside = 1.0
    frontbox = [0, .34, 0, 1.2, .480, .612]; rearbox = [3.60, 4.1, 0, 1.2, .570, .780]; plate = [3.9, .482, 0]
    view = dict(top=1.84, base=1.12, roof=1.110, deck=.800, wr=.55)
    def setup(s):
        s.pl = cv((0, .760), (.2, .812), (.5, .842), (.83, .856), (1.3, .836), (2.3, .838), (2.7, .848), (3.13, .860), (3.6, .852), (3.92, .836))
        s.tc = cv((0, .590), (.05, .618), (.44, .710), (.83, .768), (1.11, .800), (1.8, .852), (2.4, .890), (2.72, .908), (3.15, .902), (3.56, .893), (3.72, .897), (3.84, .936), (3.92, .942))
        s.fb = cv((0, 0), (.4, .010), (.64, .032), (.75, .064), (.81, .115), (.85, .21), (.88, .34)); s.fv = cv((.15, .20), (.22, .13), (.30, .035), (.38, .006), (.46, 0), (.55, .012), (.60, .030), (.68, .10))
        s.rb = cv((0, 0), (.5, .010), (.70, .030), (.79, .066), (.84, .13), (.88, .27)); s.rv = cv((.18, .20), (.28, .115), (.40, .058), (.54, .018), (.68, 0), (.80, .018), (.90, .026), (.95, .030))
        s.ws = cv((.76, 1.060), (.80, 1.145), (1.035, 1.655), (1.12, 1.84)); s.rf = cv((1.5, .965), (1.75, 1.072), (1.90, 1.108), (2.05, 1.120), (2.25, 1.113), (2.40, 1.090), (2.50, 1.048), (2.70, .905), (2.9, .76))
        s.cp = cv((1.2, .680), (1.7, .712), (2.3, .714), (2.7, .672), (3.0, .58))
        s.band = rnd([(0, .600), (.822, .598), (.836, .494), (0, .494)], .014, True); s.ho = rnd([(0, .328), (.480, .328), (.480, .222), (0, .222)], .016, True); s.pn = rnd([(0, .766), (.826, .766), (.834, .584), (0, .584)], .016, True)
        s.sv = rnd([(2.425, .778), (2.580, .800), (2.632, .610), (2.480, .580)], .014); s.rad = [rnd([(.350, y), (.350, y + .115), (.560, y + .120), (.560, y + .005)], .010) for y in (.155, .300)]
        s.dlo = rnd([(1.432, .846), (1.80, 1.022), (2.05, 1.058), (2.335, 1.042), (2.520, .908), (2.500, .884)], .016); s.g1 = rnd([(1.475, .860), (1.81, 1.014), (2.05, 1.046), (2.208, 1.040), (2.224, .882)], .012)
        s.wsP = screen(s, .822, 1.058, .625, .530); s.bw = rnd([(2.505, 0), (2.512, .435), (2.535, .462), (2.655, .500), (2.672, .480), (2.676, 0), (2.672, -.480), (2.655, -.500), (2.535, -.462), (2.512, -.435)], .018)
        s.draw(); s.fit()
    def S(s, d, z):
        zc = .535 + .055 * (d - .1); kc = ss(.1, .5, d) * ss(2.9, 2.2, d); b = s.pl(d) - .8 * np.maximum(z - .56, 0) ** 2 - .30 * soft(.275 - z, .0008) - .20 * soft(z - zc) * kc - .010 * kc * bell(z, zc - .07, .05)
        return b + s.arch(d, z, (.022, .024), .075) - press(s.sv, d, z, .050)
    def T(s, d, y):
        y = np.abs(y); t = s.tc(d) - .034 * (y / .8) ** 3 + .034 * bell(d, .86, .36) * ss(.60, .78, y) + .026 * bell(d, 3.13, .42) * ss(.60, .78, y) - .010 * ss(.50, .46, y) * ss(.24, .30, d) * ss(1.1, .95, d)
        for P in s.rad: t = t - press(P, d, y, .030)
        return t
    def F0(s, y, z): y = np.abs(y); return s.fb(y) + s.fv(z)
    def F(s, y, z): return s.F0(y, z) + press(s.band, y, z, .036) + press(s.ho, y, z, .06)
    def R0(s, y, z): y = np.abs(y); return s.L - s.rb(y) - s.rv(z)
    def R(s, y, z): return s.R0(y, z) - press(s.pn, y, z, .055)
    def B(s, d, y): return .172 + .050 * ss(.55, .15, d) + .075 * ss(3.45, 3.80, d)
    def CF(s, y, z): return s.ws(z) + .34 * (np.abs(y) / .65) ** 2.3
    def CT(s, d, y): return s.rf(d) - .034 * (np.abs(y) / .55) ** 2.5
    def CS(s, d, z): return s.cp(d) - .445 * (z - .80) - .18 * np.maximum(z - .9, 0) ** 2
    def CR(s, y, z): return 2.90 - .10 * (np.abs(y) / .55) ** 2 + 0 * z
    def plate_at(s): return [3.917, .482, 0]
    def gaps(c):
        c.seam(('f', [[0, .612], [.40, .611], [.55, .610]]), ('t', [[.085, .556], [.20, .562], [.60, .590], [1.02, .612], [1.135, .600], [1.17, .575]]))
        c.seam(('s', [[1.345, .812], [1.300, .74], [1.282, .62], [1.284, .34], [1.300, .275], [1.34, .255], [2.19, .255], [2.262, .285], [2.325, .40], [2.346, .55], [2.338, .72], [2.318, .842]]))
        c.seam(('t', [[2.755, 0], [2.755, .45], [2.758, .535], [2.775, .575], [2.82, .592], [3.50, .620], [3.72, .630], [3.77, .615], [3.79, .50], [3.795, 0]]))
        c.seam(('r', [[0, .826], [.5, .826], [.78, .824]]), ('s', [[3.72, .822], [3.60, .818], [3.492, .720]]))
    def draw(c):
        c.fill('s', [(-.1, .360), (4.1, .360), (4.1, .14), (-.1, .14)], *STONE)
        for v in 'fr': c.fill(v, [(-.02, .360), (1., .360), (1., .14), (-.02, .14)], *STONE)
        c.gaps()
        c.fill('f', c.band, *HOLE); c.fill('f', c.ho, *HOLE); bars(c, 'f', c.ho, (.248, .275, .302), .006, SATIN); c.fill('r', c.pn, '#0b0c0d', .7)
        for P in c.rad:
            c.fill('t', P, *HOLE)
            for d in np.linspace(.376, .534, 7): c.line('t', [[d, 0], [d, .6]], .008, '#3a3e41', .5, clip=P, curved=False)
        c.fill('s', c.sv, *HOLE)
        for k in range(1, 5): c.line('s', [[2.40, .600 + k * .036], [2.66, .628 + k * .036]], .007, '#3a3e41', .5, clip=c.sv, curved=False)
        c.line('t', [[float(c.CF(np.array(y), np.array(.800))) - .012, y] for y in np.linspace(-.61, .61, 15)], .030, *BLACK)
        window(c, 't', c.wsP, BLACK, .016); window(c, 't', c.bw, BLACK, .014); c.fill('s', outset(c.dlo, .008), *BLACK); c.fill('s', c.g1, *GLASS)
        for k in range(5): c.line('s', [[2.266 + k * .046, .87], [2.238 + k * .046, 1.07]], .009, '#4a5258', .45, .3, clip=outset(c.dlo, -.010), curved=False)
        c.line('s', [[1.44, .925], [2.23, .945]], .010, *BLACK, clip=c.g1, curved=False)
        c.fill('s', rnd([(2.155, .690), (2.285, .694), (2.285, .738), (2.155, .734)], .008), '#0e0f10', .5); c.line('s', [[2.170, .722], [2.270, .725]], .014, '#2c2f32', .4, curved=False)
        c.fill('s', rnd([(3.325, .735), (3.445, .738), (3.445, .838), (3.325, .834)], .030), '#17191b', .5); c.fill('s', rnd([(.395, .500), (.455, .502), (.455, .528), (.395, .526)], .006), '#c9731c', .15)
    def fit(c):
        c.lips(.010); f0 = lambda y, z: float(c.F0(np.array(float(y)), np.array(float(z)))); r0 = lambda y, z: float(c.R0(np.array(float(y)), np.array(float(z))))
        def skin(P, at, col, kind, n=6):                    # a flat block in an opening: outline of a rectangle [y0, y1, z0, z1], its face at the depth that at gives
            y0, y1, z0, z1 = P; Y = np.linspace(y0, y1, n); Y = np.r_[y0, Y, y1]; G = [[at(y, z, 0 if i in (0, n + 1) or j in (0, 3) else 1) for i, y in enumerate(Y)] for j, z in enumerate((z0, z0, z1, z1))]; c.trim.grid(G, col, kind)
        fr = lambda o: (lambda y, z, k: [f0(y, z) + .034 - o * k, y, z]); rr = lambda o: (lambda y, z, k: [r0(y, z) - .053 + o * k, y, z])
        # the band: a broad ribbed lamp and an amber block at each end, slats between
        skin([.492, .738, .507, .588], fr(.022), (150, 156, 160), 0); skin([.500, .730, .514, .581], fr(.026), (226, 234, 238), 3); skin([.748, .806, .507, .588], fr(.024), (226, 120, 24), 3, 4)
        for y in np.linspace(.522, .708, 7): c.trim.tube([[f0(y, z) + .007, y, z] for z in (.516, .579)], .0035, (236, 242, 246), 3, 5)
        c.trim.ball([f0(.61, .548) + .006, .61, .548], (.006, .020, .020), (255, 250, 236), 4, axis=(-1, 0, 0), cap=.5, nu=14, nv=3)
        for z in (.517, .537, .557, .577): c.trim.tube([[f0(y, z) + .014, y, z] for y in np.linspace(0, .478, 7)], .0048, (70, 76, 80), 1, 5)
        # black rubber bumpers
        def belt(path, z0, z1, o): n = smooth(path, 4, False); t = np.gradient(n, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); m = np.c_[-t[:, 1], t[:, 0]]; m = m * np.sign(m[len(m) // 2, 1]); m[0] = [np.sign(m[1, 0]), 0]; c.trim.grid([np.c_[n + m * q, np.full(len(n), z)] for q, z in ((-.02, z1), (o * .7, z1), (o, z1 - .012), (o, z0 + .012), (o * .7, z0), (-.02, z0))], RUB, 1)
        row = np.linspace(0, .84, 16); S = lambda ds, z: [[d, float(c.S(np.array(d), np.array(z)))] for d in ds]
        belt([[f0(y, .40), y] for y in row] + S((.24, .33, .42, .465), .40), .366, .436, .030); belt([[r0(y, .48), y] for y in row] + S((3.68, 3.60, 3.53, 3.49), .48), .445, .520, .026)
        # four small square lamps with pale yellow glass
        for y in (.140, .360):
            d = f0(y, .45) - .030; c.trim.box([d, y, .452], (.075, .182, .118), (28, 30, 33), 1); c.trim.box([d - .036, y, .452], (.010, .160, .096), (238, 222, 150), 2)
            for q in np.linspace(-.055, .055, 5): c.trim.tube([[d - .041, y + q, .410], [d - .041, y + q, .494]], .003, (246, 236, 184), 2, 4)
            c.trim.box([d + .02, y, .385], (.03, .05, .05), (28, 30, 33), 1)
        # the tail panel: at each end one lamp with white, red and amber glass in one rim, and slats that let the heat out
        a, b = .430, .800; p = np.array([r0(.615, .675) - .018, .615, .675]); q = np.array([r0(b, .675) - r0(a, .675), b - a]); dome(c, p, (q[1], -q[0], .0), .185, .058, .012, .006, ((-1, -.58, (222, 220, 216), 8), (-.58, .42, (150, 8, 14), 7), (.42, 1, (214, 112, 20), 3)), ex=7., rib=.0095, turn=1)
        for z in np.linspace(.606, .744, 7): c.trim.tube([[r0(y, z) - .020, y, z] for y in np.linspace(0, .398, 5)], .0068, (52, 57, 61), 1, 5, .6)
        louvres(c, (2.83, .045, .440), (3.46, .045, .470), 8)
        for d, z1 in ((c.dF + .405, .235), (c.dR + .418, .265)): c.trim.box([d, .760, (z1 + .085) / 2], (.008, .205, z1 - .085), (20, 21, 22), 1)
        c.one.tube([[.03, -.66, .330], [-.012, -.66, .322], [-.020, -.66, .300], [-.008, -.66, .280], [.05, -.66, .275]], .008, (196, 40, 26), 1, 6)
        wiper(c, (.10, .812), (-.30, .985)); c.exhaust = [[3.895, y, .318, .034] for y in (.10, .22, -.10, -.22)]
