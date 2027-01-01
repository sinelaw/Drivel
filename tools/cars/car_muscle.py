"""A long American hardtop of 1970 built for straight roads: a level bonnet, one round lamp in a square box each side of a low grille, no pillar behind the doors, a hip over the back wheel, and a sunken black band across the tail."""
from looks import *
soft = lambda t, q=6e-5: (np.sqrt(t * t + q) + t) / 2
class Body(Car):
    id = 'muscle'; L = 5.01; over = .95; wb = 2.845; RF = .392; RR = .380; HF = HR = .335; TOP = 1.345; belt = .955; r_ts = .034; r_f = .026; r_r = .022; r_c = .050; r_cw = .030; r_j = .016; r_b = .03; tris = 11000; floor = .27; under = False
    frontbox = [0, .30, 0, 1.2, .600, .862]; rearbox = [4.72, 5.1, 0, 1.2, .620, .905]; plate = [5.0, .537, 0]
    view = dict(top=2.15, base=1.68, roof=1.322, deck=.995, wr=.62)
    def setup(s):
        s.pl = cv((0, .905), (.15, .926), (.5, .940), (.95, .948), (1.7, .938), (2.5, .938), (3.1, .946), (3.795, .957), (4.4, .946), (4.8, .930), (5.01, .908))
        s.tc = cv((0, .868), (.06, .884), (.45, .932), (1.05, .964), (1.66, .996), (2.5, 1.000), (3.5, 1.010), (3.93, 1.006), (4.35, .996), (4.85, .978), (5.01, .970))
        s.fb = cv((0, 0), (.5, .010), (.70, .024), (.82, .046), (.88, .085), (.92, .16), (.95, .26)); s.fv = cv((.30, .155), (.40, .118), (.50, .098), (.64, .078), (.80, .046), (.85, .044), (.90, .070))
        s.rb = cv((0, 0), (.5, .008), (.72, .024), (.84, .050), (.90, .095), (.94, .19)); s.rv = cv((.30, .160), (.42, .100), (.55, .060), (.68, .044), (.88, .058), (.94, .074), (.99, .11))
        s.ws = cv((.94, 1.628), (.975, 1.672), (1.300, 2.088), (1.345, 2.165)); s.rf = cv((1.90, 1.225), (2.085, 1.300), (2.22, 1.324), (2.44, 1.335), (2.90, 1.324), (3.12, 1.292), (3.28, 1.238), (3.93, .998), (4.3, .86))
        s.cp = cv((1.6, .765), (2.2, .800), (2.9, .802), (3.5, .776), (4.0, .715))
        s.gr = rnd([(0, .836), (.537, .834), (.487, .655), (0, .655)], .018, True); s.lb = rnd([(.602, .838), (.846, .836), (.838, .607), (.600, .607)], .030); s.lo = rnd([(0, .428), (.405, .428), (.385, .338), (0, .338)], .016, True)
        s.bd = rnd([(0, .862), (.886, .862), (.852, .672), (0, .672)], .022, True)
        s.dlo = rnd([(1.875, .984), (2.192, 1.243), (2.45, 1.278), (2.86, 1.270), (3.10, 1.218), (3.318, 1.050), (3.235, .990), (2.6, .982)], .026)
        s.wsP = screen(s, 1.006, 1.268, .722, .618); s.bw = rnd([(3.235, 0), (3.240, .30), (3.262, .555), (3.30, .585), (3.82, .682), (3.868, .655), (3.876, .30), (3.878, 0), (3.876, -.30), (3.868, -.655), (3.82, -.682), (3.30, -.585), (3.262, -.555), (3.240, -.30)], .03)
        s.draw(); s.fit()
    def S(s, d, z):
        za = .826 + .050 * ss(.1, 1.5, d) - .016 * ss(1.7, 2.35, d); ka = ss(.10, .30, d) * ss(2.55, 1.9, d); zb = .845 + .074 * ss(2.75, 3.65, d) - .050 * ss(4.1, 4.95, d); kb = ss(2.55, 3.2, d); kl = ss(1.40, 1.7, d) * ss(3.36, 3.1, d)
        b = s.pl(d) - .80 * np.maximum(.60 - z, 0) ** 2 - .34 * soft(.395 - z, .0012) - .55 * np.maximum(z - .70, 0) ** 2 - .36 * soft(z - za) * ka - .46 * soft(z - zb) * kb + .007 * kl * ridge(z, .497, .022, .07) - .012 * ka * bell(z, za - .085, .055)
        return b + s.arch(d, z, (.006, .014), .10)
    def T(s, d, y):
        y = np.abs(y); dome = ss(.06, .40, d) * ss(1.70, 1.50, d); return s.tc(d) - (.075 - .022 * ss(2.4, 3.6, d)) * (y / .9) ** 3 + .026 * bell(d, 3.75, .55) * bell(y, .88, .16) + .016 * dome * ss(.515 - .05 * d, .445 - .05 * d, y) + .012 * ss(4.66, 4.92, d) * ss(.90, .75, y)
    def F0(s, y, z): y = np.abs(y); return s.fb(y) + s.fv(z)
    def F(s, y, z): return s.F0(y, z) + press(s.gr, y, z, .070) + press(s.lb, y, z, .042) + press(s.lo, y, z, .05) + well(s, y, z, .7225, .748, .076, .045)[2]
    def R0(s, y, z): y = np.abs(y); return s.L - s.rb(y) - s.rv(z)
    def R(s, y, z): return s.R0(y, z) - press(s.bd, y, z, .045)
    def B(s, d, y): return .282 + .045 * ss(4.05, 4.90, d) + .030 * ss(.60, .15, d)
    def CF(s, y, z): return s.ws(z) + .20 * (np.abs(y) / .74) ** 2.4
    def CT(s, d, y): return s.rf(d) - .042 * (np.abs(y) / .62) ** 2.6
    def CS(s, d, z): return s.cp(d) - .385 * (z - .955) - .16 * np.maximum(z - 1.05, 0) ** 2
    def CR(s, y, z): return 4.22 - .2 * (np.abs(y) / .7) ** 2 + 0 * z
    def plate_at(s): return [5.016, .537, 0]
    def gaps(c):
        c.seam(('f', [[0, .876], [.35, .875], [.60, .872], [.655, .876]]), ('t', [[.115, .664], [.22, .672], [.8, .652], [1.45, .628], [1.585, .622]]))
        c.seam(('t', [[3.915, 0], [3.915, .45], [3.920, .640], [3.96, .668], [4.45, .676], [4.86, .684]]), ('r', [[.684, .955], [.676, .920], [.655, .900], [.40, .892], [0, .888]]))
        c.seam(('s', [[1.700, .966], [1.672, .83], [1.660, .66], [1.662, .42], [1.684, .376], [1.73, .362], [2.82, .362], [2.880, .382], [2.915, .47], [2.932, .64], [2.928, .82], [2.915, .982]]))
    def draw(c):
        c.gaps()
        c.fill('f', c.gr, *HOLE); c.fill('f', c.lb, '#0c0d0e', .5); c.fill('f', c.lo, '#0a0b0c', .7); bars(c, 'f', c.lo, (.362, .386, .410), .006, SATIN)
        c.fill('r', c.bd, '#0b0c0d', .6)
        c.line('t', [[float(c.CF(np.array(y), np.array(.975))) - .020, y] for y in np.linspace(-.70, .70, 15)], .050, *BLACK)
        window(c, 't', c.wsP, CHROME, .016); window(c, 't', c.bw, CHROME, .016); window(c, 's', c.dlo, CHROME, .012); c.line('s', [[2.905, .96], [2.952, 1.30]], .014, *CHROME, clip=c.dlo)
        c.fill('s', [(1.26, .340), (3.46, .340), (3.46, .1), (1.26, .1)], '#141618', .6); c.line('s', [[1.318, .350], [3.434, .350]], .013, *CHROME, curved=False)
        c.fill('s', rnd([(.470, .662), (.585, .664), (.585, .698), (.470, .696)], .006), '#c9731c', .15); c.fill('s', rnd([(4.50, .676), (4.625, .676), (4.625, .710), (4.50, .710)], .006), '#8b0d12', .15, 0, .06)
    def fit(c):
        ch = (232, 234, 236); c.lips(.009, inset=0, col=ch, kind=0); rim(c, 'f', c.gr, .006, ch); rim(c, 'f', c.lb, .006, ch); rim(c, 'r', c.bd, .006, ch)
        grille_bars(c, outset(c.gr, -.006), [.678 + i * .0235 for i in range(7) if i != 3], .0045, (120, 128, 134), 0, -.020); grille_bars(c, outset(c.gr, -.004), (.749,), .0085, ch, 0, .004)
        d = float(c.F0(np.array(.7225), np.array(.748))) + .028; round_lamp(c, [d, .7225, .748], .0745, (-1, 0, 0), bulge=.30)
        # the amber glass sits under it in the same box, behind one bright bar
        f0 = lambda y, z: float(c.F0(np.array(float(y)), np.array(float(z)))); Y = np.r_[.614, np.linspace(.614, .828, 6), .828]; c.trim.grid([[[f0(y, z) + (.034 if i in (0, 7) or j in (0, 3) else .008), y, z] for i, y in enumerate(Y)] for j, z in enumerate((.615, .615, .647, .647))], (226, 128, 30), 3); c.trim.tube([[f0(y, .655) + .006, y, .655] for y in np.linspace(.604, .836, 6)], .0042, ch, 0, 5)
        # one long lamp a side in the band: red glass with a bright bar across it and white glass at its inner end, all in one rim, and a ribbed plate between them
        at = lambda y, z, o: [float(c.R0(np.array(float(y)), np.array(float(z)))) - .046 + o, y, z]
        def block(P, out, col, kind, n=9, m=4):
            (y0, z0), (y1, z1), (y2, z2), (y3, z3) = P; G = []
            for j in range(-1, m + 1):
                v = min(max(j, 0), m - 1) / (m - 1); row = []
                for i in range(-1, n + 1): u = min(max(i, 0), n - 1) / (n - 1); a = [y0 + (y1 - y0) * u, z0 + (z1 - z0) * u]; b = [y3 + (y2 - y3) * u, z3 + (z2 - z3) * u]; row.append(at(a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, 0 if i in (-1, n) or j in (-1, m) else out))
                G.append(row)
            c.trim.grid(G, col, kind)
        y, z = .622, .767; p = np.array(at(y, z, .016)); q = np.array(at(.80, z, 0)) - np.array(at(.45, z, 0)); dome(c, p, (q[1], -q[0], .06), .205, .066, .016, .0075, ((-1, -.66, (222, 220, 216), 8), (-.66, .17, (150, 8, 14), 7), (.17, 1, (150, 8, 14), 7)), ex=7., rib=.0085, turn=1)
        block([(0, .697), (.372, .697), (.372, .818), (0, .818)], .020, (132, 140, 145), 0, 6, 3)
        for z in (.716, .737, .758, .779, .800): c.trim.tube([at(y, z, .024) for y in np.linspace(0, .366, 5)], .0045, (168, 175, 180), 0, 4)
        # blade bumpers
        prof = [[-.03, 1.], [.010, 1.], [.026, .92], [.033, .78], [.034, .50], [.030, .22], [.020, .06], [.006, 0], [-.03, 0]]; row = np.linspace(0, .86, 16); S = lambda ds: [[d, float(c.S(np.array(d), np.array(.53))) + .006] for d in ds]
        Blade(c, [[float(c.fb(np.array(y))) + .036, y] for y in row] + S((.24, .32, .40, .46)), .462, .586, prof, dip=lambda y: -.025 * ss(.54, .44, y)); Blade(c, [[c.L - float(c.rb(np.array(y))) - .034, y] for y in row] + S((4.78, 4.66, 4.50, 4.37)), .474, .600, prof)
        handle(c, 2.655, 2.825, .806, ch, 0, .009); wiper(c, (.56, .992), (-.02, 1.012)); wiper(c, (.02, .992), (-.54, 1.012))
        c.exhaust = [[4.87, y, .318, .034] for y in (.60, -.60)]
