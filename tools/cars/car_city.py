"""A tiny upright car of about 1963, a bread tin with soft corners: two round lamps joined by a pressed trough, hardly any nose, a light steel roof above the gutter, and an engine that breathes through slots in its lid."""
from looks import *
IVORY = ('#ece6d4', .24); CH = (232, 234, 236)
class Body(Car):
    id = 'city'; L = 2.970; over = .530; wb = 1.840; RF = RR = .302; HF = HR = .254; TOP = 1.37; belt = .84; floor = .19; r_ts = .050; r_f = .050; r_r = .045; r_c = .058; r_cw = .044; r_j = .014; r_b = .030; tris = 7500; rearview = True; under = False; beside = .71; well = .055
    frontbox = [0, .22, 0, .56, .46, .735]; rearbox = [2.60, 3.1, 0, .62, .30, .855]; plate = [2.96, .560, 0]
    view = dict(top=1.05, base=.805, roof=1.300, deck=.935, wr=.455, eye=.27, back=.60, dash=1.000)
    def setup(s):
        s.pl = cv((0, .53), (.08, .588), (.22, .632), (.53, .652), (1.0, .656), (1.8, .657), (2.37, .655), (2.68, .636), (2.86, .595), (2.97, .54)); s.sec = cv((.18, .10), (.24, .060), (.32, .026), (.42, .006), (.54, 0), (.68, .002), (.76, .012), (.83, .034), (.89, .068), (1.0, .13))
        s.tc = cv((0, .620), (.05, .712), (.12, .792), (.26, .866), (.50, .908), (.80, .934), (1.2, .934), (2.40, .930), (2.58, .912), (2.72, .874), (2.84, .795), (2.92, .700), (2.97, .60))
        s.fb = cv((0, 0), (.25, .008), (.42, .030), (.52, .072), (.58, .135), (.63, .26), (.70, .7)); s.fv = cv((.225, .10), (.30, .052), (.38, .022), (.52, 0), (.64, .016), (.74, .066), (.86, .20))
        s.rb = cv((0, 0), (.22, .008), (.40, .032), (.50, .072), (.57, .140), (.63, .28), (.70, .7)); s.rv = cv((.23, .135), (.30, .082), (.38, .026), (.47, 0), (.58, .016), (.70, .064), (.80, .130), (.90, .25))
        s.ws = cv((.84, .735), (.932, .803), (1.262, 1.058), (1.36, 1.135)); s.rf = cv((.85, 1.06), (1.058, 1.250), (1.20, 1.292), (1.38, 1.313), (1.75, 1.325), (2.12, 1.313), (2.43, 1.270), (2.65, 1.20))
        s.cp = cv((.7, .590), (1.2, .608), (1.9, .608), (2.35, .592), (2.6, .562))
        s.tr = rnd([(0, .710), (.465, .710), (.535, .650), (.465, .590), (0, .590)], .022, True)
        s.g1 = rnd([(.995, .890), (1.196, 1.170), (1.222, 1.192), (1.722, 1.199), (1.736, .890)], .016); s.g2 = rnd([(1.838, .890), (1.822, 1.199), (2.250, 1.192), (2.405, .940), (2.372, .890)], .026)
        s.wsP = screen(s, .958, 1.212, .500, .405); s.rw = rnd([(0, 1.196), (.372, 1.184), (.442, .972), (.424, .952), (0, .944)], .024, True)
        s.draw(); s.fit()
    def S(s, d, z): return s.pl(d) - s.sec(z) + s.arch(d, z, (.012, .012), .07) + .007 * ridge(z, .712 - .05 * ss(.7, .2, d) - .05 * ss(2.5, 2.8, d), .016, .05) * ss(.22, .5, d) * ss(2.82, 2.5, d)
    def T(s, d, y): y = np.abs(y); return s.tc(d) - .062 * (y / .60) ** 3 + .008 * bell(y, 0, .09) * ss(.10, .35, d) * ss(.78, .65, d)
    def F0(s, y, z): y = np.abs(y); return s.fb(y) + s.fv(z)
    def F(s, y, z): return s.F0(y, z) + .015 * ss(.004, -.020, sdp(s.tr, np.abs(y), z)) + well(s, y, z, .470, .650, .074, .055)[2]
    def R0(s, y, z): y = np.abs(y); return s.L - s.rb(y) - s.rv(z)
    def R(s, y, z): return s.R0(y, z)
    def B(s, d, y): return .222 + .055 * ss(2.62, 2.86, d) + .050 * ss(.28, .08, d)
    def CF(s, y, z): return s.ws(z) + .125 * (np.abs(y) / .55) ** 2.3
    def CT(s, d, y): return s.rf(d) - .052 * (np.abs(y) / .45) ** 2.6
    def CS(s, d, z): return s.cp(d) - .315 * (z - .84) - .20 * np.maximum(z - 1.02, 0) ** 2
    def CR(s, y, z): return 2.588 - .43 * (np.maximum(z, .74) - .905) + .9 * np.minimum(z - .74, 0) - .12 * (np.abs(y) / .5) ** 2.6
    def gaps(c):
        c.seam(('t', [[.110, 0], [.118, .20], [.155, .335], [.27, .425], [.50, .466], [.68, .462], [.742, .410], [.752, 0]]))
        c.seam(('s', [[.945, .892], [.900, .850], [.878, .74], [.874, .60], [.876, .330], [.915, .288], [1.700, .288], [1.755, .315], [1.778, .42], [1.782, .60], [1.782, .88], [1.782, 1.05], [1.780, 1.234]]))
        c.seam(('r', [[0, .338], [.345, .338], [.384, .365], [.382, .50], [.372, .64], [.335, .765], [.275, .835], [.19, .858], [0, .862]]))
    def draw(c):
        c.gaps()
        window(c, 't', c.wsP, BLACK, .012); window(c, 's', c.g1, BLACK, .012); window(c, 's', c.g2, BLACK, .012); window(c, 'r', c.rw, BLACK, .014); c.line('s', [[1.176, .87], [1.176, 1.20]], .016, *CHROME, clip=c.g1, curved=False)
        # ivory steel above the gutter
        e = [(float(c.CF(np.array(abs(y)), np.array(1.240))), y) for y in np.linspace(-.42, .42, 15)]; c.fill('t', np.array([(e[0][0], -.470)] + e + [(e[-1][0], .470), (2.28, .460), (2.38, .405), (2.435, .32), (2.445, .20), (2.445, -.20), (2.435, -.32), (2.38, -.405), (2.28, -.460)]), *IVORY); c.fill('s', [(1.05, 1.236), (2.60, 1.236), (2.60, 1.40), (1.05, 1.40)], *IVORY); c.fill('r', [(-.6, 1.236), (.6, 1.236), (.6, 1.40), (-.6, 1.40)], *IVORY)
        for i in range(4): y = i * .050; c.fill('f', rnd([(y - .011, .614), (y + .011, .614), (y + .011, .686), (y - .011, .686)], .008), *HOLE)
        for i in range(5): z = .722 + i * .024; c.fill('r', rnd([(.062, z), (.255, z), (.255, z + .011), (.062, z + .011)], .004), *HOLE)
        for i in range(5): d = 2.475 + i * .028; c.line('s', [[d, .765], [d, .832]], .011, '#050606', .8, curved=False)
        c.fill('s', rnd([(.82, .248), (2.08, .248), (2.08, .12), (.82, .12)], .01), *BLACK)
    def fit(c):
        c.lips(.007); f0 = lambda y, z: float(c.F0(np.array(float(y)), np.array(float(z)))); r0 = lambda y, z: float(c.R0(np.array(float(y)), np.array(float(z))))
        for dw in (c.dF, c.dR):                            # the side rolls in under the wheels' middle, so a dark strip joins each lip to the wheel well
            a = np.linspace(-.40, np.pi + .40, 36); p = np.array([surf(c, dw - np.cos(q) * (c.RF + .003), c.beside, c.HF + np.sin(q) * (c.RF + .003), (0, -1, 0)) for q in a if c.HF + np.sin(q) * c.RF > c.B(dw - np.cos(q) * c.RF, .8) + .012]); G = np.stack([p - [0, .004, 0], np.c_[p[:, 0], np.minimum(p[:, 1], .605) - .02, p[:, 2]]], 1)
            for k in (False, True): c.trim.grid(G, (2, 2, 3), 1, flip=k)
        twin(c, .470, .650, .0725, .078, .056, (-1, .05, .03), (255, 255, 255), 6)
        p = surf(c, 3.2, .518, .620, (-1, 0, 0)); dome(c, p + [.003, 0, 0], (1, .55, .14), .030, .060, .019, .006, ((-1, .28, (150, 8, 14), 7), (.28, 1, (214, 116, 26), 3)), ex=2.5)
        prof = [[-.010, 1.], [.005, 1.], [.012, .86], [.015, .5], [.012, .14], [.005, 0], [-.010, 0]]; row = np.linspace(0, .58, 14); S = lambda ds: [[d, float(c.S(np.array(d), np.array(.41))) + .016] for d in ds]
        Blade(c, [[float(c.fb(np.array(y))) - .018, y] for y in row] + S((.18, .225)), .384, .424, prof); Blade(c, [[c.L - float(c.rb(np.array(y))) + .018, y] for y in row] + S((2.76, 2.70)), .394, .434, prof)
        c.trim.ball([float(c.fb(np.array(.28))) - .032, .28, .405], (.017, .018, .043), CH, 0, nu=12, nv=7); c.trim.ball([c.L - float(c.rb(np.array(.30))) + .032, .30, .415], (.017, .018, .043), CH, 0, nu=12, nv=7)
        c.trim.tube([on_rear(c, y, .664, .013) for y in np.linspace(0, .055, 4)], .008, CH, 0, 6)
        handle(c, 1.625, 1.730, .775, CH, out=.018, rise=0); wiper(c, (.34, .962), (.03, .988)); wiper(c, (-.04, .962), (-.35, .988))
        c.trim.tube([surf(c, d, .9, z, (0, -1, 0)) for d, z in smooth([(.905, .935), (1.000, 1.065), (1.085, 1.178), (1.17, 1.228), (1.40, 1.236), (1.75, 1.236), (2.05, 1.236), (2.30, 1.236), (2.400, 1.236)], 5, False)] + [surf(c, 2.44 - .02 * k, .46, 1.236, (-np.sin(t), -np.cos(t), 0)) for k, t in ((0, .8),)] + [surf(c, 2.7, y, 1.236, (-1, 0, 0)) for y in np.linspace(.40, 0, 9)], .0060, CH, 0, 5, up=(0, 0, 1))
        c.exhaust = [[2.955, .22, .258, .021]]
