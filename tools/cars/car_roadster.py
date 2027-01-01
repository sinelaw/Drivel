"""A cheap, cheerful open two-seater of about 1962: round lamps in swollen corners, a letterbox of a mouth between them, doors that dip and a fuller haunch behind, and a tail that falls away to a large and a small round lamp each side."""
from looks import *
LAMP = (.640, .660, .089, .080); LAMP_D = .068; CH = (232, 234, 236)
class Body(Car):
    id = 'roadster'; L = 3.92; over = .66; wb = 2.309; RF = .352; RR = .345; HF = HR = .308; TOP = 1.0; cabin = False; r_ts = .060; r_f = .060; r_r = .040; r_b = .035; tris = 10500; cock = .10; floor = .20; open = [1.50, 2.60, .60, 5, 2.0]
    plate = [3.92, .585, 0]
    view = dict(top=1.725, base=1.325, roof=1.2, deck=.840, wr=.575)
    def setup(s):
        s.pl = cv((0, .69), (.10, .765), (.30, .826), (.66, .860), (1.2, .853), (1.95, .842), (2.6, .855), (2.969, .866), (3.40, .850), (3.65, .822), (3.82, .782), (3.92, .735))
        s.sec = cv((.14, .21), (.22, .140), (.30, .082), (.40, .034), (.50, .008), (.59, 0), (.68, .006), (.75, .028), (.81, .066), (.88, .12), (.95, .19))
        s.tc = cv((0, .620), (.06, .682), (.15, .716), (.35, .758), (.75, .806), (1.15, .831), (1.40, .842), (2.05, .818), (2.40, .826), (2.75, .850), (3.05, .844), (3.45, .788), (3.75, .716), (3.92, .655))
        s.hf = cv((-.05, .02), (.06, .072), (.22, .088), (.66, .088), (1.1, .074), (1.6, .050), (2.05, .046), (2.6, .066), (2.97, .074), (3.4, .066), (3.75, .050), (3.92, .03))
        s.fb = cv((0, 0), (.3, .014), (.5, .046), (.64, .092), (.74, .158), (.82, .27), (.88, .42)); s.fv = cv((.20, .155), (.285, .088), (.40, .026), (.52, 0), (.62, .018), (.70, .064), (.80, .16))
        s.rb = cv((0, 0), (.4, .018), (.60, .054), (.72, .110), (.80, .190), (.86, .32)); s.rv = cv((.20, .175), (.30, .092), (.40, .024), (.49, 0), (.58, .012), (.66, .052), (.72, .100), (.82, .21))
        s.gr = rnd([(0, .602), (.428, .608), (.345, .474), (0, .466)], .024, True)
        s.draw(); s.fit()
    def S(s, d, z):
        a = .655 + .045 * ss(.2, .8, d) - .105 * ss(1.2, 2.5, d); b = .715 + .033 * bell(d, 2.9, .5) - .075 * ss(3.15, 3.75, d)
        return s.pl(d) - s.sec(z) * (1 + .25 * ss(3.2, 3.9, d)) + s.arch(d, z, (.010, .010), .13) + .009 * ridge(z, a, .035, .09) * ss(.30, .8, d) * ss(2.5, 1.9, d) + .010 * ridge(z, b, .035, .09) * ss(2.35, 2.8, d) * ss(3.80, 3.3, d) - .010 * bell(z, .335, .085) * ss(1.05, 1.3, d) * ss(2.6, 2.4, d)
    def T(s, d, y): y = np.abs(y); return s.tc(d) - .070 * (y / .82) ** 2.8 + s.hf(d) * bell(y, .655, .150) + .009 * bell(y, 0, .16) * ss(.25, .6, d) * ss(1.35, 1.1, d)
    def F0(s, y, z): y = np.abs(y); return s.fb(y) + s.fv(z)
    def F(s, y, z): w, d, deep = well(s, y, z, *LAMP, LAMP_D, .16); return s.F0(y, z) * (1 - w) + d * w + deep + press(s.gr, y, z, .055)
    def R0(s, y, z): y = np.abs(y); return s.L - s.rb(y) - s.rv(z)
    def R(s, y, z): y = np.abs(y); return s.R0(y, z) + .006 * ridge(z, .712, .03, .05) * ss(.50, .42, y)
    def B(s, d, y): return .215 + .045 * ss(3.3, 3.85, d) + .035 * ss(.45, .10, d)
    def gaps(c):
        c.seam(('t', [[.115, 0], [.125, .26], [.175, .355], [.42, .400], [1.0, .440], [1.27, .458], [1.335, .425], [1.345, 0]]))
        c.seam(('s', [[1.545, .838], [1.515, .72], [1.505, .55], [1.520, .32], [1.580, .268], [2.28, .268], [2.375, .31], [2.430, .46], [2.436, .66], [2.415, .842]]))
        c.seam(('t', [[3.050, 0], [3.050, .38], [3.085, .470], [3.30, .495], [3.70, .485]]), ('r', [[.478, .705], [.468, .62], [.448, .52], [.415, .482], [0, .476]]))
    def draw(c):
        c.gaps()
        c.fill('f', c.gr, *HOLE); bars_v(c, 'f', c.gr, np.arange(.015, .44, .022), .0032, ['#4a5157', .6, .3])
        for z in (.486, .508, .560, .582): c.line('f', [[-.02, z], [.5, z]], .0032, '#4a5157', .6, .3, clip=c.gr, curved=False)
        c.fill('s', rnd([(.98, .238), (2.66, .238), (2.66, .12), (.98, .12)], .008), *BLACK)
        c.fill('t', rnd([(1.370, .03), (1.400, .03), (1.412, .40), (1.382, .40)], .008), *BLACK)
        c.fill('t', rnd([(2.56, 0), (2.56, .58), (2.64, .66), (2.86, .57), (2.90, 0), (2.86, -.57), (2.64, -.66), (2.56, -.58)], .03), '#14100e', .8)
    def fit(c):
        c.lips(.009); f0 = lambda y, z: float(c.F0(np.array(float(y)), np.array(float(z))))
        # the mouth: one bright bar across it, and a bright lip along its lower edge only
        grille_bars(c, outset(c.gr, -.003), (.536,), .0085, CH, 0, .006, y0=0.)
        low = smooth([(0, .462), (.20, .463), (.320, .468), (.352, .486), (.382, .530), (.410, .572)], 5, False); c.trim.tube([[f0(y, z) - .002, y, z] for y, z in low], .0070, CH, 0, 7)
        twin(c, *LAMP[:2], LAMP[2], .092, .068, (-1, .08, .05))
        # tail lamps: red and amber glass in one rim
        p = surf(c, 4.2, .638, .628, (-1, 0, 0)); dome(c, p + [.004, 0, 0], (1, .24, .16), .100, .044, .022, .007, ((-1, -.34, (214, 116, 26), 3), (-.34, 1, (150, 8, 14), 7)), ex=2.8, rib=.0095, turn=1)
        # thin blades that stand clear of the paint, each with two overriders
        prof = [[-.012, 1.], [.006, 1.], [.014, .86], [.018, .5], [.014, .14], [.006, 0], [-.012, 0]]; row = np.linspace(0, .80, 16); S = lambda ds, z: [[d, float(c.S(np.array(d), np.array(z))) + .020] for d in ds]
        Blade(c, [[float(c.fb(np.array(y))) - .034, y] for y in row] + S((.285, .340), .41), .384, .434, prof); Blade(c, [[c.L - float(c.rb(np.array(y))) + .034, y] for y in row] + S((3.64, 3.56, 3.48), .43), .404, .456, prof)
        c.trim.ball([float(c.fb(np.array(.36))) - .052, .36, .410], (.024, .024, .056), CH, 0, nu=16, nv=8); c.trim.ball([c.L - float(c.rb(np.array(.40))) + .052, .40, .430], (.024, .024, .056), CH, 0, nu=16, nv=8)
        for y in (.30,): c.trim.box([f0(y, .41) - .006, y, .410], (.05, .03, .022), (60, 64, 68), 0); c.trim.box([float(c.R0(np.array(y), np.array(.43))) + .010, y, .430], (.05, .03, .022), (60, 64, 68), 0)
        c.trim.tube([on_rear(c, y, .688, .014) for y in np.linspace(0, .07, 5)], .009, CH, 0, 6)
        handle(c, 2.235, 2.365, .735, CH, out=.020); p = surf(c, 2.96, .9, .770, (0, -1, 0)); c.one.lathe(p, (0, 1, .25), [[-.01, .040], [.010, .040], [.016, .034], [.018, .020], [.019, .001]], CH, 0, 22)
        for y in (-.30, .02): q = np.linspace(y, y + .34, 6); c.one.tube([[1.375 + .05 * (abs(v) / .5) ** 2 + .012 * k / 5, v, float(c.T(np.array(1.39), np.array(v))) + .014 + .004 * k] for k, v in enumerate(q)], .0045, (40, 42, 44), 1, 4)
        c.exhaust = [[3.90, .48, .252, .026]]
