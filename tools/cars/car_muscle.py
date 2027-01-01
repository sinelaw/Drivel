"""Hardtop muscle coupe of about 1970: long bonnet, short tail, hips over the rear wheels. One lamp a side at the ends of a wide grille, and two thin bars of light a side behind."""
from looks import *
class Body(Car):
    id = 'muscle'; L = 5.009; over = .950; wb = 2.845; RF = .388; RR = .378; HF = HR = .345; TOP = 1.36; belt = .95; floor = .19; r_ts = .042; r_f = .035; r_r = .040; r_c = .026; r_cw = .034; r_j = .018; tris = 9000; under = False
    frontbox = [0, .20, 0, 1.2, .30, .822]; rearbox = [4.88, 5.2, 0, 1.2, .30, .86]; view = dict(top=2.24, base=1.66, roof=1.325, deck=.985, wr=.64, dash=1.005); plate = [5.0, .375, 0]
    def setup(s):
        s.pl = cv((0, .880), (.10, .908), (.45, .935), (.95, .948), (1.6, .930), (2.4, .915), (3.0, .922), (3.75, .955), (4.4, .935), (4.85, .900), (5.009, .880)); s.sec = cv((.22, .095), (.30, .058), (.42, .024), (.56, .006), (.70, 0), (.80, .006), (.86, .022), (.92, .055), (1.0, .120))
        s.tc = cv((0, .838), (.06, .866), (.25, .898), (.6, .925), (1.0, .945), (1.6, .960), (2.2, .962), (3.0, .960), (3.6, .982), (4.0, .968), (4.35, .932), (4.7, .885), (4.92, .845), (5.009, .815))
        s.fb = cv((0, 0), (.02, .001), (.45, .032), (.62, .046), (.76, .060), (.87, .092), (.95, .16)); s.fv = cv((.22, .20), (.30, .11), (.38, .045), (.48, .012), (.60, 0), (.74, .002), (.82, .018), (.92, .08)); s.rb = cv((0, 0), (.45, .012), (.70, .040), (.86, .085), (.95, .17)); s.rv = cv((.25, .42), (.36, .26), (.46, .13), (.56, .045), (.66, .008), (.74, 0), (.82, .014), (.92, .06))
        s.ws = cv((.90, 1.57), (.955, 1.65), (1.30, 2.10), (1.45, 2.32)); s.rf = cv((1.5, 1.02), (1.85, 1.205), (2.12, 1.300), (2.38, 1.328), (2.65, 1.336), (2.95, 1.328), (3.20, 1.306), (3.42, 1.258), (3.60, 1.196), (3.80, 1.122), (4.00, 1.052), (4.20, .990), (4.42, .938), (4.7, .84)); s.cp = cv((1.6, .785), (2.0, .810), (2.5, .818), (3.0, .816), (3.5, .796), (3.9, .766), (4.4, .720))
        s.gr = rnd([(0, .800), (.560, .790), (.585, .700), (.560, .590), (0, .565)], .014, True); s.lb = [rnd([(y - .083, .757), (y + .083, .757), (y + .083, .591), (y - .083, .591)], .045) for y in (.735,)]; s.lo = rnd([(0, .375), (.44, .375), (.42, .290), (0, .290)], .018, True)
        
        s.dlo = rnd([(1.925, .970), (2.205, 1.264), (2.36, 1.282), (2.75, 1.282), (3.05, 1.258), (3.27, 1.208), (3.430, 1.118), (3.290, .974), (2.4, .966)], .022)
        s.wsP = screen(s, .972, 1.288, .755, .640); s.bw = rnd([(3.485, 0), (3.500, .575), (4.120, .645), (4.170, 0), (4.120, -.645), (3.500, -.575)], .045); s.draw(); s.fit()
    # a long crease from the front wheel that rises over the rear one, and a waist between them
    def S(s, d, z): return s.pl(d) - s.sec(z) + s.arch(d, z, (.016, .020), .13) + .013 * bell(z, .800 + .020 * ss(2.9, 3.8, d), .030) * ss(.25, .8, d) - .014 * bell(z, .54, .11) * ss(1.35, 1.8, d) * ss(3.35, 2.9, d)
    def T(s, d, y):
        y = np.abs(y); return s.tc(d) - .030 * (y / .86) ** 4 + .022 * bell(y, .74, .09) * ss(.05, .5, d) * ss(2.2, 1.7, d) + .040 * bell(d, 3.80, .50) * bell(y, .74, .12) + .030 * ss(.300, .200, y) * ss(.55, 1.35, d) * ss(1.62, 1.56, d) - .008 * ss(.55, .40, y) * ss(4.1, 4.3, d)
    def F0(s, y, z): y = np.abs(y); return s.fb(y) + s.fv(z)
    def F(s, y, z): return s.F0(y, z) + press(s.gr, y, z, .060) + press(s.lb[0], y, z, .020) + press(s.lo, y, z, .05) + well(s, y, z, .735, .674, .074, .045)[2]
    def R0(s, y, z): y = np.abs(y); return s.L - s.rb(y) - s.rv(z)
    def R(s, y, z): return s.R0(y, z)
    def B(s, d, y): return .282 + .05 * ss(3.95, 4.95, d) + .03 * ss(.60, .15, d)
    def CF(s, y, z): return s.ws(z) + .22 * (np.abs(y) / .75) ** 2.4
    def CT(s, d, y): return s.rf(d) - .020 * (np.abs(y) / .66) ** 2.6
    def CS(s, d, z): return s.cp(d) - .45 * (z - .97)
    def CR(s, y, z): return 4.56 - .1 * (np.abs(y) / .6) ** 2 + 0 * z
    def plate_at(s): return [4.985, .392, 0]
    def gaps(c):
        c.seam(('f', [[0, .814], [.44, .814], [.53, .825]]), ('t', [[.09, .575], [.22, .600], [.9, .615], [1.35, .635], [1.62, .68]]))
        c.seam(('t', [[4.215, 0], [4.215, .54], [4.28, .622], [4.70, .625], [4.84, .605], [4.90, .565]]), ('r', [[.535, .812], [0, .812]]))
        c.seam(('s', [[1.795, .957], [1.765, .82], [1.742, .56], [1.747, .37], [1.785, .335], [2.905, .335], [2.955, .38], [2.985, .60], [2.960, .840], [2.865, .957]]))
    def draw(c):
        ink = ['#0b0c0d', .34, 0]
        c.fill('s', [(1.36, .352), (3.35, .352), (3.35, .320), (1.36, .320)], *ink)
        c.gaps()
        c.fill('f', c.gr, *HOLE); bars(c, 'f', c.gr, np.arange(.562, .79, .0175), .0045, ['#3a3e42', .3, .7]); bars_v(c, 'f', c.gr, np.arange(.04, .60, .06), .003, ['#24272a', .4, .5])
        for P in c.lb: c.fill('f', outset(P, -.004), '#3b3e42', .3, .8)
        c.fill('f', c.lo, *HOLE); bars(c, 'f', c.lo, [.318, .346], .005)
        window(c, 't', c.wsP, CHROME, .016); window(c, 't', c.bw, CHROME, .016); window(c, 's', c.dlo, CHROME, .015); c.line('s', [[2.885, .955], [2.935, 1.28]], .012, *CHROME, clip=outset(c.dlo, .002)); c.line('t', [[float(c.CF(np.array(y), np.array(.960))) - .038, y] for y in np.linspace(-.66, .66, 15)], .034, *BLACK)
        c.line('t', [[1.575, 0], [1.575, .30]], .012, *BLACK)
        c.line('s', [[1.365, .306], [3.40, .306]], .014, *CHROME)
        c.line('s', [[.478, .452], [.538, .452]], .011, '#d8842a', .12); c.line('s', [[.478, .474], [.538, .474]], .011, '#d8842a', .12); c.line('s', [[4.70, .690], [4.82, .690]], .030, '#8c0c0c', .12, 0, .2)
    def fit(c):
        ch = (232, 234, 236); c.lips(.008, inset=0, col=ch, kind=0); rim(c, 'f', c.gr, .007); [rim(c, 'f', P, .006) for P in c.lb]
        grille_bars(c, outset(c.gr, -.004), (.640, .725), .006, ch, 0); c.one.tube([[float(c.F0(np.array(0.), np.array(z))) + .006, 0, z] for z in np.linspace(.575, .795, 5)], .014, ch, 0, 6)
        for y, z, r in ((.735, .674, .0740),): round_lamp(c, [float(c.F0(np.array(y), np.array(z))) + .016, y, z], r, (-1, .06, 0), glass=(186, 197, 204), bulge=.30)
        # bumpers: a flat chromed blade across each end, wrapped round the corner. The front one follows the pointed nose and holds the indicators, the rear one the lamps and a black pad
        prof = [[-.050, 1], [.008, 1], [.020, .985], [.027, .93], [.032, .60], [.029, .30], [.020, .07], [.010, .01], [-.030, 0]]
        side = lambda ds, z, o=.010: [[d, float(c.S(np.array(d), np.array(z))) + o] for d in ds]
        f = Blade(c, [[float(c.fb(np.array(y))) - .004, y] for y in np.linspace(0, .86, 16)] + side((.200, .30, .40, .46), .62), .388, .556, prof, dip=lambda y: -.022 * ss(.46, 0, y)); f.patch(.560, .735, .30, .68, .003, (30, 32, 34), 1); f.patch(.570, .725, .36, .62, .008, (206, 208, 204), 3)
        r = Blade(c, [[c.L - float(c.rb(np.array(y))) + .006, y] for y in np.linspace(0, .85, 16)] + side((4.83, 4.72, 4.60, 4.52), .66), .428, .640, prof); r.patch(.255, .820, .16, .84, .004, (18, 19, 21), 1); [r.patch(.265, .810, a, b, .010, (150, 12, 10), 7) for a, b in ((.22, .43), (.57, .78))]; r.patch(.265, .340, .22, .43, .013, (214, 210, 206), 3)
        mirror(c, 2.02, .955, 1.040, (.062, .070, .050), paint=False, foot=[2.05, .82, .965], col=ch, ex=2.4); handle(c, 2.72, 2.86, .872, out=.022, rise=0)
        for a, b in (((.60, .990), (.04, 1.010)), ((.02, .990), (-.54, 1.010))): wiper(c, a, b)
        for y in (.225,): c.trim.tube([[d, y, float(c.T(np.array(d), np.array(y))) + .010] for d in (1.30, 1.34, 1.38)], .012, ch, 0, 6)
        c.exhaust = [tailpipe(c, .60 * q, .285, .036, .05) for q in (1, -1)]
