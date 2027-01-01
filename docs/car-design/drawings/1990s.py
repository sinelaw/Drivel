"""The drawings of the chapter on the 1990s. python3 1990s.py draws them again. All cars here are made up."""
from pen import *

TEAL, SILVER, WINE, GREEN9 = '#1f6f6b', '#aeb6bb', '#7a2433', '#3d6b57'
CLEAR, AMBER = '#dfe8ec', '#dd8a2a'


# ---------- helpers ----------
def alloy(v, d, R, rim, kind='soft', n=5, metal='#c6ccd0', lip=.0, disc=.72, dark='#1b1f22', caliper=None):
    """a cast wheel with a brake behind it. lip: depth of a polished outer ring, as a part of the rim"""
    z = R; v.circle(d, z, R, RUBBER, '#0d0f11', 1.5); v.circle(d, z, (R * 1.15 + rim) / 2.1, 'none', '#3c4246', 1.2); v.circle(d, z, rim, metal, '#3f474d', 1.5)
    r0 = rim * (1 - lip) if lip else rim * .94
    if lip: v.circle(d, z, rim * .965, '#eef1f3', '#8b959c', 1); v.circle(d, z, rim * (1 - lip * .55), '#b9c1c6', '#7c868d', 1)
    v.circle(d, z, r0, dark, '#3f474d', 1); v.circle(d, z, rim * disc, '#6f777d', '#4a5258', 1); v.circle(d, z, rim * disc * .55, '#3a4045')
    if caliper: v.shape([(d + rim * disc * math.cos(a) * k, z + rim * disc * math.sin(a) * k, .004) for a, k in ((.55, 1.04), (.2, 1.04), (-.15, 1.04), (-.15, .62), (.2, .62), (.55, .62))], caliper)
    at = lambda a, r, s: (d + r * math.cos(a) - s * math.sin(a), z + r * math.sin(a) + s * math.cos(a))
    def spoke(a, w0, w1, r1=r0, lean=0.): v.shape([(*at(a, rim * .10, -w0 * rim), .002), (*at(a, r1 * 1.01, (lean - w1) * rim), .004), (*at(a, r1 * 1.01, (lean + w1) * rim), .004), (*at(a, rim * .10, w0 * rim), .002)], metal, '#4c555c', 1)
    for i in range(n):
        a = i * 2 * math.pi / n + math.pi / 2
        if kind == 'soft': spoke(a, .17, .24)                       # a few broad spokes
        elif kind == 'slim': spoke(a, .09, .12, lean=.10)           # more and thinner, slightly swept
        elif kind == 'twin': spoke(a + .17, .05, .055, lean=-.04); spoke(a - .17, .05, .055, lean=.04)
    v.circle(d, z, rim * .25, metal, '#4c555c', 1.1); v.circle(d, z, rim * .10, tone(metal, -.25), '#4c555c', 1)
    for i in range(5): a = i * 2 * math.pi / 5 + .3; v.circle(d + rim * .175 * math.cos(a), z + rim * .175 * math.sin(a), rim * .022, '#2a3034')


def arches(v, B, axles, z, op, paint):
    """holes for the wheels, kept inside the body, with a folded lip"""
    for d in axles:
        v.circle(d, z, op + .008, 'none', tone(paint, .18), 2.2, clip=B); v.circle(d, z, op, '#0c0e10', tone(paint, -.6), 1.4, clip=B)


def mirror(v, d, z, c, w=.15, h=.095): v.shape([(d + .02, z - .035, .01), (d, z + .01, .02), (d + .035, z + h * .62, .03), (d + w, z + h * .66, .025), (d + w + .005, z - .005, .02), (d + .09, z - .022, .01)], S_GRAD(v, c), tone(c, -.6), 1.3)
def S_GRAD(v, c): return v.S.gradient([(0, tone(c, .35)), (1, tone(c, -.35))])
def handle(v, d, z, c, w=.15): v.box(d, z - .018, d + w, z + .018, tone(c, -.45), .016); v.box(d + .01, z - .002, d + w - .01, z + .016, tone(c, .12), .008, tone(c, -.5), 1)
def mir(h): return h + [(-a, *r) for a, *r in reversed(h)]
def strip(v, pts, c, B): v.line(pts, tone(c, -.55), 7.5, B, cap='butt'); v.line(pts, tone(c, .10), 5, B, cap='butt'); v.line([(p[0], p[1] + .006, *p[2:]) for p in pts], tone(c, .5), 1.2, B, cap='butt')
def lamp_side(v, pts, B, bowls):
    v.shape(pts, '#39424a', '#14181b', 2, B); i = v.clip(pts)
    for d, z, rx, ry, *col in bowls: v.circle(d, z, rx, col[0] if col else '#c9d4da', '#7d8a92', 1.2, i, ry=ry); v.circle(d, z, rx * .35, '#fdfbf0', clip=i, ry=ry * .35)
    v.shape(pts, '#dfeaf0', 'none', 1, B, opacity=.25); v.line([(p[0] + .012, p[1] - .010) for p in pts[1:4]], '#ffffff', 2, i, opacity=.7)


# ---------- the cars from the side ----------
def coupe(v, c, drift=False):
    """the game's car: as the factory built it, or rebuilt for drifting (2.5 cm lower)"""
    f, r, R = .86, 3.385, .316; h = -.025 if drift else 0; q = lambda P: [(p[0], p[1] + h, *p[2:]) for p in P]; v.shade(.1, 4.4)
    sill = .165 if drift else .18
    if drift:
        v.shape([(4.06, .90, .01), (4.14, .90, .01), (4.25, 1.085, .01), (4.16, 1.085, .01)], '#24282b', '#0e1011'); v.shape([(4.07, 1.082, .012), (4.20, 1.105), (4.36, 1.14, .008), (4.355, 1.118, .008), (4.20, 1.072), (4.08, 1.066, .01)], S_GRAD(v, c), tone(c, -.6), 1.5)
    B = v.body(q([(.07, .235, .05), (.005, .40), (.02, .545), (.11, .642), (.30, .722), (.66, .812), (1.06, .872), (1.44, .905, .03), (1.73, 1.062), (2.02, 1.205), (2.30, 1.272), (2.62, 1.29), (2.95, 1.262), (3.25, 1.172), (3.55, 1.022), (3.73, .962), (4.05, .948), (4.33, .945, .025), (4.395, .80), (4.445, .62), (4.44, .42), (4.36, .27, .06), (3.95, .225), (3.05, .18, .03), (1.25, .18, .03), (.45, .20)]), c)
    # surfaces: a high fold that fades at both ends, a low one that answers it
    v.crease(q([(1.10, .775), (1.9, .778), (2.9, .795), (3.75, .822), (4.05, .828)]), B, w=3); v.crease(q([(1.36, .345), (2.1, .335), (2.9, .36)]), B, w=3)
    arches(v, B, (f, r), R, .347 if drift else .366, c)
    G = q([(1.66, .926, .02), (2.05, 1.130, .05), (2.35, 1.206), (2.65, 1.223), (2.95, 1.196), (3.20, 1.095), (3.325, 1.005, .05), (3.24, .957, .03)]); v.glass(G, 'black', 4.5); k = v.clip(G)
    v.shape([(2.17, .9, 0), (2.18, 1.03, .05), (2.28, 1.06, .04), (2.40, .9, 0)], '#15191c', clip=k, opacity=.75)    # a seat behind the glass
    if drift: v.line([(2.52, .9, 0), (2.50, 1.25, 0)], '#c8cdd0', 6, k); v.line([(2.50, 1.18, 0), (3.3, .93, 0)], '#c8cdd0', 5, k)     # the cage
    v.line(q([(2.745, .94, 0), (2.79, 1.225, 0)]), BLACK, 9)
    v.seam(q([(1.60, .914, 0), (1.555, .75), (1.55, .50), (1.56, .225, .05), (2.66, .225, .07), (2.775, .42), (2.80, .70), (2.765, .946, 0)]))
    v.seam(q([(.445, .712, 0), (.75, .805), (1.25, .868), (1.47, .885, 0)]), clip=B)                                    # bonnet
    v.seam(q([(3.76, .953, 0), (3.84, .905, .04), (4.10, .895, 0)]), clip=B)                                          # boot lid
    v.seam(q([(.30, .600, 0), (.42, .575), (.52, .555, 0)]), clip=B); v.seam(q([(4.15, .712, 0), (3.95, .655), (3.75, .610, 0)]), clip=B)      # bumpers
    v.box(3.55, .735 + h, 3.69, .86 + h, 'none', .025, GAP, 1.6)                                                       # fuel flap
    lamp_side(v, q([(.075, .592, .02), (.10, .635, .02), (.27, .702), (.47, .745, .02), (.44, .665, .03), (.28, .610, .03)]), B, [(.175, .633 + h, .030, .024, AMBER), (.315, .672 + h, .066, .044)])
    L = q([(4.09, .842, .03), (4.22, .888, .03), (4.365, .880, .015), (4.42, .715, .015), (4.27, .735, .03)]); v.shape(L, '#8f1a1c', '#3a0c0d', 2, B); i = v.clip(L); v.shape(q([(4.05, .826, 0), (4.5, .818, 0), (4.5, .785, 0), (4.05, .793, 0)]), '#e0a06a', clip=i); v.line(q([(4.05, .765, 0), (4.5, .757, 0)]), '#c8302c', 3, i); v.line(q([(4.13, .845), (4.25, .877), (4.35, .872)]), '#ffd9d3', 1.6, i, opacity=.8)
    if not drift: strip(v, [(1.57, .485, 0), (2.772, .495, 0)], c, B); strip(v, [(1.27, .482, 0), (1.53, .484, 0)], c, B); strip(v, [(2.80, .496, 0), (2.99, .498, 0)], c, B)
    handle(v, 2.59, .838 + h, c); mirror(v, 1.72, .945 + h, c)
    v.box(1.30, .62 + h, 1.36, .645 + h, AMBER, .01, '#5b3a10', 1)
    if drift:
        v.shape([(.02, .195, .01), (-.035, .165, .008), (-.03, .150, .008), (.45, .158, .01), (.50, .20, .01)], '#1b1e20', '#0c0e0f')     # front lip
        v.shape([(1.20, .215, .02), (3.06, .215, .02), (3.10, .125, .02), (1.24, .125, .02)], S_GRAD(v, tone(c, -.25)), tone(c, -.7), 1.5); v.line([(1.27, .198, 0), (3.03, .198, 0)], tone(c, .25), 1.6)
        v.box(.075, .36, .125, .385, '#c0392b', .008); v.shape([(4.30, .205, .01), (4.455, .212, .012), (4.455, .288, .012), (4.38, .285, .01)], '#b9c0c4', '#4a5258'); v.shape([(.035, .405, .01), (.15, .400, .02), (.19, .335, .02), (.055, .320, .01)], '#0c0e10', tone(c, -.6), 1.5, B)
    for d in (f, r): alloy(v, d, R, .229 if drift else .203, 'twin' if drift else 'soft', 6 if drift else 5, lip=.17 if drift else 0, disc=.66, caliper='#a83226' if drift else None)
    return f, r, R


def roadster(v, c):
    f, r, R = .77, 3.04, .289; v.shade(.1, 3.9)
    # seats, steering wheel and the far side of the screen stand behind the door
    for x in (2.13,): v.shape([(x - .06, .7, 0), (x - .03, .90, .05), (x + .03, .94, .03), (x + .05, 1.04, .04), (x + .14, 1.06, .04), (x + .17, .95, .03), (x + .21, .92, .04), (x + .22, .7, 0)], '#5a483b', '#1d1713'); v.line([(x + .05, .945, 0), (x + .16, .945, 0)], '#1d1713', 2)
    v.line([(1.75, .78, 0), (1.865, .955, 0)], '#1a1d1f', 6)
    v.shape([(1.33, .83, .01), (1.725, 1.118, .02), (1.775, 1.118, .01), (1.60, .80, .01)], '#9fb6c0', 'none', 1, opacity=.55)
    B = v.body([(.06, .225, .05), (.0, .38), (.035, .51), (.16, .600), (.42, .690), (.80, .768), (1.30, .835, .03), (1.50, .828), (1.75, .808), (2.38, .815), (2.52, .852), (2.80, .872), (3.30, .845), (3.72, .770, .05), (3.90, .62), (3.95, .46), (3.90, .30), (3.80, .23, .05), (3.45, .205), (2.75, .17, .03), (1.10, .17, .03), (.45, .19)], c)
    v.crease([(.98, .665), (1.9, .655), (3.0, .69), (3.5, .705)], B, w=3); v.crease([(1.25, .305), (1.9, .30), (2.55, .315)], B, w=2.5); arches(v, B, (f, r), R, .337, c)
    v.line([(1.30, .828, 0), (1.735, 1.135, .02), (1.785, 1.137, 0)], tone(c, -.6), 9, cap='butt'); v.line([(1.30, .828, 0), (1.735, 1.135, .02), (1.785, 1.137, 0)], tone(c, .12), 6, cap='butt'); v.line([(1.34, .835, 0), (1.735, 1.113, 0)], '#15181b', 2)
    v.seam([(1.45, .832, 0), (1.42, .65), (1.43, .215, .05), (2.29, .215, .06), (2.38, .42), (2.40, .62), (2.37, .815, 0)]); v.seam([(.42, .672, 0), (.80, .745), (1.33, .812, 0)], clip=B); v.seam([(3.17, .852, 0), (3.28, .785, .05), (3.62, .755), (3.80, .70, 0)], clip=B)
    v.seam([(.22, .535, 0), (.36, .520), (.48, .470, 0)], clip=B); v.seam([(3.66, .565, 0), (3.52, .540), (3.35, .475, 0)], clip=B)
    v.shape([(2.47, .838, .01), (2.56, .895, .03), (2.95, .898, .03), (3.06, .862, .01)], '#2b2724', '#121010', 1.4)           # folded hood
    lamp_side(v, [(.10, .530, .025), (.15, .585, .03), (.33, .648, .03), (.42, .640, .03), (.38, .575, .03), (.20, .525, .03)], B, [(.27, .588, .064, .044)])
    L = [(3.60, .655, .03), (3.66, .735, .03), (3.80, .715, .02), (3.915, .585, .02), (3.72, .590, .03)]; v.shape(L, '#8f1a1c', '#3a0c0d', 2, B); i = v.clip(L); v.circle(3.765, .655, .040, '#d23a33', '#5d1012', 1.2, i)
    handle(v, 2.20, .722, c, .13); mirror(v, 1.50, .855, c, .14, .09); v.box(1.17, .56, 1.22, .582, AMBER, .008, '#5b3a10', 1)
    for d in (f, r): alloy(v, d, R, .178, 'slim', 7, disc=.60)


def saloon(v, c):
    f, r, R = .84, 3.49, .314; v.shade(.1, 4.45)
    B = v.body([(.07, .25, .05), (.005, .42), (.02, .575), (.10, .685), (.30, .765), (.70, .858), (1.22, .950, .03), (1.56, 1.142), (1.90, 1.322), (2.22, 1.388), (2.62, 1.40), (3.02, 1.366), (3.38, 1.262), (3.68, 1.100), (3.84, 1.030), (4.12, 1.012), (4.37, 1.000, .03), (4.45, .83), (4.50, .62), (4.49, .42), (4.41, .28, .06), (4.05, .235), (3.10, .19, .03), (1.25, .19, .03), (.45, .21)], c)
    v.crease([(1.10, .830), (2.2, .842), (3.4, .868), (4.05, .890)], B, w=3); v.crease([(1.34, .36), (2.2, .35), (3.0, .37)], B, w=2.5); arches(v, B, (f, r), R, .374, c)
    G = [(1.46, .972, .02), (1.93, 1.236, .05), (2.25, 1.312), (2.65, 1.326), (3.00, 1.294), (3.30, 1.190), (3.49, 1.065, .05), (3.40, 1.012, .03)]; v.glass(G, '#22272a', 4.5); k = v.clip(G)
    for x in (2.08, 2.98): v.shape([(x, .95, 0), (x + .02, 1.10, .05), (x + .12, 1.13, .04), (x + .22, .95, 0)], '#15191c', clip=k, opacity=.75)
    v.line([(2.395, .99, 0), (2.44, 1.325, 0)], '#22272a', 13); v.line([(3.20, 1.01, 0), (3.17, 1.25, 0)], '#22272a', 5)
    v.seam([(1.40, .958, 0), (1.355, .78), (1.36, .245, .05), (2.36, .245, .05), (2.395, .60), (2.40, .995, 0)]); v.seam([(2.36, .245, .05), (3.00, .245, .07), (3.08, .42, .06), (3.20, .66), (3.33, .80), (3.40, 1.005, 0)])
    v.seam([(.46, .775, 0), (.75, .845), (1.26, .928, 0)], clip=B); v.seam([(3.87, 1.022, 0), (3.94, .965, .04), (4.14, .955, 0)], clip=B); v.seam([(.33, .640, 0), (.42, .625), (.53, .590, 0)], clip=B); v.seam([(4.16, .745, 0), (3.98, .700), (3.83, .645, 0)], clip=B)
    lamp_side(v, [(.06, .615, .02), (.09, .672, .02), (.28, .748), (.47, .782, .02), (.45, .700, .03), (.26, .640, .03)], B, [(.19, .682, .054, .042), (.32, .712, .050, .042)]); v.shape([(.37, .69, .01), (.47, .782, .01), (.455, .69, .01)], AMBER, 'none', 1, B, opacity=.85)
    L = [(4.12, .940, .02), (4.38, .952, .02), (4.47, .760, .02), (4.20, .765, .04)]; v.shape(L, '#8f1a1c', '#3a0c0d', 2, B); i = v.clip(L); v.shape([(4.1, .875, 0), (4.5, .875, 0), (4.5, .83, 0), (4.1, .83, 0)], '#e0a06a', clip=i); v.line([(4.16, .925, 0), (4.37, .935, 0)], '#ffd9d3', 1.6, i, opacity=.8)
    for a, b in ((1.24, 1.34), (1.375, 2.36), (2.395, 3.04)): strip(v, [(a, .515, 0), (b, .518, 0)], c, B)
    handle(v, 2.19, .878, c); handle(v, 3.06, .893, c); mirror(v, 1.53, .990, c); v.box(1.19, .655, 1.245, .678, AMBER, .008, '#5b3a10', 1)
    for d in (f, r): alloy(v, d, R, .1905, 'slim', 10, disc=.60)


def side():
    S = Sheet('1990s-side', 1200, 920, 'Four cars of the nineties from the side, to one scale: a coupe as the factory built it, the same coupe rebuilt for drifting, an open two-seater and a saloon'); k = 121
    a = View(S, 32, 300, k); a.ground(-.15, 4.6); coupe(a, SILVER)
    b = View(S, 632, 300, k); b.ground(-.15, 4.6); coupe(b, TEAL, True)
    c = View(S, 62, 740, k); c.ground(-.4, 4.35); roadster(c, WINE)
    d = View(S, 632, 740, k); d.ground(-.15, 4.6); saloon(d, GREEN9)
    def name(x, y, t, l): S.text(x, y, t, 22, INK, 'start', True); S.text(x, y + 28, l, 19, SOFT)
    name(32, 40, 'Coupe, as built', 'Bumpers and rubbing strip in the body\'s colour'); name(632, 40, 'The same car, rebuilt for drifting', '2.5 cm lower, sill 12 cm off the road')
    name(32, 475, 'Small open two-seater', 'Short, low doors, hardly any trim'); name(632, 475, 'Saloon', 'One arc from bonnet to boot')
    for v, f, r, R, z in ((a, .86, 3.385, .316, 3), (b, .86, 3.385, .316, 3), (c, .77, 3.04, .289, 2.93), (d, .84, 3.49, .314, 3.22)): v.dim(f + R, r - R, -.15, '%s wheels between' % (('%.2f' % z).rstrip('0').rstrip('.') if z != 3 else '3.0'), up=False)
    a.guide([(1.44, .905, 0), (1.44, 1.42, 0)], BLUE); a.guide([(.86, .86, 0), (.86, 1.42, 0)], BLUE); a.dim(.86, 1.44, 1.37, '0.9 wheel', BLUE); a.note(2.02, 1.20, 300, 106, 'screen 28°', col=BLUE, size=19)
    a.note(4.37, .80, 500, 385, 'lamp round the corner', size=19, anchor='middle')
    b.note(4.3, 1.13, 1100, 118, 'wing below\nthe roof line', size=19, anchor='middle');
    c.note(1.52, .97, 180, 560, 'screen 36°', size=19, col=BLUE); c.note(2.78, .895, 420, 560, 'hood folds flat', size=19); d.note(3.50, 1.20, 1010, 560, 'fast rear window', size=19); d.note(.85, .89, 640, 568, 'bonnet falls to the lamps', size=19)
    S.text(32, 850, 'Not one sharp corner and not one bright strip, yet no car here is a ball. Each has one soft fold along the side', 20, INK); S.text(32, 876, 'and clear edges round the wheel openings, the windows and the tail.', 20, INK); S.save()


def drift():
    S = Sheet('1990s-drift', 1200, 760, 'The drift coupe of the game from the side, with its measures and with the parts that the rebuild adds'); v = View(S, 95, 540, 222); v.ground(-.35, 4.8); coupe(v, TEAL, True)
    v.dim(0, .86, -.14, '0.86 m', up=False); v.dim(.86, 3.385, -.14, 'wheelbase 2.525 m', up=False); v.dim(3.385, 4.445, -.14, '1.06 m', up=False); v.dimv(4.66, 0, 1.265, '1.265', side=1)
    v.guide([(2.62, 1.265, 0), (4.72, 1.265, 0)]); v.guide([(1.44, .88, 0), (1.44, 1.42, 0)], BLUE); v.guide([(.86, .82, 0), (.86, 1.42, 0)], BLUE); v.dim(.86, 1.44, 1.37, '0.58 m', BLUE)
    v.note(.02, .155, 30, 715, 'lip: a thin black plate'); v.note(4.42, .25, 1150, 715, 'one large pipe', anchor='end')
    v.note(.20, .62, 40, 330, 'clear lamp,\ntwo bowls'); v.note(1.73, 1.04, 395, 150, 'screen 28°', col=BLUE); v.note(2.51, 1.10, 590, 100, 'cage, seen through the glass'); v.note(4.18, 1.09, 960, 160, 'wing on the boot lid'); v.text(2.15, .62, 'sill skirt, 12 cm up', 20, LIGHT, 'middle'); S.raw('<path d="M%.1f %.1f L%.1f %.1f" stroke="%s" stroke-width="1.5"/>' % (*v.p(2.15, .59), *v.p(2.15, .17), LIGHT)); S.text(300, 715, '18 inch rims with a polished lip, 235 mm tyres in front and 255 mm behind', 20)
    v.note(3.385, .675, 760, 190, 'fender drawn out,\n3 cm over the tyre', anchor='start') ; S.save()


# ---------- from ahead and behind ----------
def ends():
    S = Sheet('1990s-ends', 1200, 1130, 'The coupe from ahead and from behind, as built and rebuilt for drifting')
    def shell(v, w, h, c, track, tw):
        v.shade(-w, w); q = lambda P: [(a, b + h, *r) for a, b, *r in P]
        for e in (1, -1): v.box(e * track - tw / 2, 0, e * track + tw / 2, .5, RUBBER, .035, '#0d0f11'); [v.line([(e * track + k * tw, .02, 0), (e * track + k * tw, .25, 0)], '#0b0d0e', 2) for k in (-.25, 0, .25)]
        half = [(w - .12, .20, .05), (w - .035, .30), (w - .004, .45), (w, .58), (w - .012, .72), (w - .05, .835), (w - .125, .905, .03), (w - .271, 1.180, .07), (.44, 1.258), (.22, 1.285), (0, 1.29)]
        return q, v.body(q(mir(half)), c)
    def front(x, y, drift, c):
        v = View(S, x, y, 268); h = -.025 if drift else 0; w = .90 if drift else .865; v.ground(-1.05, 1.05); q, B = shell(v, w, h, c, .78 if drift else .738, .235 if drift else .205)
        v.glass(q(mir([(.655, .915, .03), (.525, 1.195, .05), (.25, 1.232), (0, 1.236)])), 'black', 4.5); k = v.clip(q(mir([(.655, .915, .03), (.525, 1.195, .05), (0, 1.236)])))
        v.shape(q([(-.60, .90, 0), (-.60, .945, .02), (-.2, .955), (.2, .955), (.6, .945, .02), (.60, .90, 0)]), '#14181a', clip=k); v.box(-.09, 1.155 + h, .09, 1.20 + h, '#14181a', .015, clip=k)
        for e in (1, -1): v.shape(q([(e * .24, .95, 0), (e * .25, 1.06, .04), (e * .31, 1.09, .03), (e * .41, 1.09, .03), (e * .47, 1.06, .04), (e * .48, .95, 0)]), '#1a1f22', clip=k, opacity=.8)
        if drift: v.line(q([(.56, .94, 0), (.47, 1.19, .04), (-.47, 1.19, .04), (-.56, .94, 0)]), '#b9c0c4', 4, k)
        v.line(q([(.60, .926, 0), (.08, .938, 0)]), '#0d0f10', 4); v.line(q([(-.02, .926, 0), (-.54, .938, 0)]), '#0d0f10', 4)
        # bonnet: its edge runs over the lamps
        v.seam(q(mir([(.655, .885, 0), (.665, .80), (.60, .738), (.47, .705, .05), (.25, .688), (0, .684)])), clip=B); v.crease(q([(.50, .885, 0), (.42, .80), (.35, .710, 0)]), B, sym=True, w=3)
        v.crease(q([(w - .11, .855), (w - .10, .80), (w - .06, .745)]), B, sym=True, w=3)
        # mouth and bumper
        if not drift:
            z = .560; v.shape(q(mir([(.34, z + .032, .02), (.30, z - .02, .025), (0, z - .026)])), '#0c0e10', tone(c, -.55), 2); v.line(q(mir([(.315, z + .004, 0), (0, z)])), tone(c, .05), 5)
        if drift:
            M = q(mir([(.43, .520, .03), (.50, .430, .03), (.45, .285, .04), (0, .275)])); v.shape(M, '#0a0c0d', tone(c, -.6), 2.4); i = v.clip(M); v.box(-.36, .285, .36, .455, '#a5aeb3', .01, '#353c40', 2, i)
            for n in range(11): v.line([(-.36, .297 + n * .0148, 0), (.36, .297 + n * .0148, 0)], '#596268', 2, i)
            v.box(-.36, .285, -.325, .455, '#8a9499', .01, '#353c40', 1.2, i); v.box(.325, .285, .36, .455, '#8a9499', .01, '#353c40', 1.2, i)
            v.shape(q([(.60, .415, .025), (.77, .435, .03), (.785, .365, .025), (.64, .320, .03)]), '#0c0e10', tone(c, -.6), 2, sym=True); v.shape([(-.84, .185, .01), (.84, .185, .01), (.875, .150, .01), (-.875, .150, .01)], '#1b1e20', '#0c0e0f'); v.box(.24, .505, .30, .527, '#c0392b', .006)
        else:
            v.shape(q(mir([(.49, .405, .03), (.45, .285, .035), (0, .275)])), '#0c0e10', tone(c, -.55), 2); [v.line(q([(-.46, z, 0), (.46, z, 0)]), '#3b4247', 3) for z in (.325, .365)]
            v.circle(.62, .345, .048, '#cfd9de', '#22282c', 3, sym=True, ry=.040); v.box(-.26, .440, .26, .545 - .01, '#e9e9e3', .01, '#5d666d')
        v.seam(q([(.50, .583, 0), (.70, .566), (w - .01, .560, 0)]), clip=B, sym=True) if not drift else v.seam(q([(.50, .583, 0), (w - .01, .566, 0)]), clip=B, sym=True)
        P = q([(.415, .622, .035), (.440, .682, .035), (.62, .718), (w - .09, .742, .03), (w - .028, .700, .03), (w - .026, .630, .035), (.66, .600)]); v.shape(P, '#333c43', '#111517', 2.2, sym=True)
        for e in (1, -1):
            i = v.clip([(e * p[0], *p[1:]) for p in P])
            for y0, z0, a, g in ((.512, .654, .036, '#dd8a2a'), (w - .155, .668, .064, '#ccd7dd')): v.circle(e * y0, z0 + h, a, g, '#76838b', 1.5, i, ry=a * .88); v.circle(e * y0, z0 + h, a * .60, tone(g, -.18), '#8796a0', 1, i, ry=a * .52); v.circle(e * y0, z0 + h, a * .26, '#fffdf2', clip=i)
            v.line(q([(e * .46, .675), (e * .62, .706), (e * .76, .728)]), '#fff', 2, i, opacity=.75)
        v.seam(q([(w - .008, .545, 0), (w + .0, .545, 0)]), sym=True)
        for e in (1, -1): v.shape(q([(e * (w - .10), .93, .01), (e * (w - .085), 1.015, .035), (e * (w + .06), 1.012, .035), (e * (w + .075), .945, .03), (e * (w - .02), .922, .02)]), S_GRAD(v, c), tone(c, -.6), 1.4)
        return v
    def rear(x, y, drift, c):
        v = View(S, x, y, 268); h = -.025 if drift else 0; w = .90 if drift else .865; v.ground(-1.05, 1.05); q, B = shell(v, w, h, c, .7625 if drift else .735, .255 if drift else .205)
        P = q(mir([(.565, 1.000, .05), (.475, 1.185, .06), (.22, 1.222), (0, 1.226)])); v.glass(P, 'black', 4.5); k = v.clip(P)
        for e in (1, -1): v.shape(q([(e * .25, .99, 0), (e * .26, 1.07, .04), (e * .33, 1.10, .03), (e * .43, 1.07, .04), (e * .45, .99, 0)]), '#1a1f22', clip=k, opacity=.8)
        for n in range(6): v.line(q([(-.55, 1.03 + n * .030, 0), (.55, 1.03 + n * .030, 0)]), '#8a6a4a', 1, k, opacity=.6)
        if drift: v.line(q([(-.42, 1.18, 0), (.30, .99, 0)]), '#b9c0c4', 4, k); v.line(q([(.42, 1.18, 0), (-.30, .99, 0)]), '#b9c0c4', 4, k)
        v.box(-.13, 1.005 + h, .13, 1.022 + h, '#b3211d', .006, '#3a0c0d', 1.5)
        # tail: edge of the boot lid, lamps, bumper
        v.crease(q(mir([(w - .07, .915), (.55, .938), (0, .946)])), B, w=3.5)
        v.seam(q([(.585, .985, 0), (.60, .952, .02), (.535, .935, .03), (.515, .84), (.505, .735, .03), (.470, .688, .03), (0, .680)]), clip=B, sym=True); v.seam(q([(.480, .692, 0), (.65, .692), (w - .003, .662, 0)]), clip=B, sym=True)
        L = q([(.545, .880, .03), (.70, .894), (w - .075, .882, .03), (w - .012, .785, .03), (w - .020, .722, .03), (.68, .712), (.585, .722, .04)]); v.shape(L, '#8a1719', '#340a0b', 2.2, sym=True)
        for e in (1, -1):
            i = v.clip([(e * p[0], *p[1:]) for p in L]); v.shape(q([(e * .5, .822, 0), (e * .95, .818, 0), (e * .95, .782, 0), (e * .5, .786, 0)]), '#e0a06a', '#5a1012', 1.5, i); [v.line(q([(e * .5, z, 0), (e * .95, z - .004, 0)]), '#c8302c', 3, i) for z in (.845, .760, .738)]; v.line(q([(e * .57, .866), (e * .70, .879), (e * .78, .870)]), '#ffd9d3', 2, i, opacity=.75)
        v.crease(q([(-.50, .820, 0), (0, .826), (.50, .820, 0)]), B, w=3); v.box(-.29, .505 + h, .29, .635 + h, tone(c, -.35), .03, tone(c, -.6), 1.5); v.box(-.26, .517 + h, .26, .622 + h, '#e9e9e3', .01, '#5d666d')
        v.crease(q([(.33, .485, 0), (.55, .487), (w - .03, .50)]), B, w=3, sym=True); v.box(.60, .395 + h, .70, .420 + h, '#a3201a', .008, '#3a0c0d', 1, sym=True)
        if drift:
            D = mir([(.56, .315, .02), (.52, .185, .01), (0, .185, 0)]); v.shape(D, '#101314', tone(c, -.6), 2); [v.line([(t, .19, 0), (t, .30, 0)], '#3b4246', 4) for t in (-.3, -.1, .1, .3)]; v.circle(-.62, .255, .060, '#c9cfd3', '#4a5258', 2); v.circle(-.62, .255, .047, '#0c0e0f', '#7c868d', 1)
            for e in (1, -1): v.shape([(e * .42, .905, .005), (e * .44, 1.09, .005), (e * .46, 1.09, .005), (e * .47, .905, .005)], '#24282b', '#0e1011')
            v.shape([(-.73, 1.085, .01), (-.73, 1.118, .015), (-.4, 1.130), (.4, 1.130), (.73, 1.118, .015), (.73, 1.085, .01), (.4, 1.097), (-.4, 1.097)], S_GRAD(v, c), tone(c, -.6), 1.6)
            for e in (1, -1): v.shape([(e * .725, 1.055, .012), (e * .725, 1.145, .02), (e * .742, 1.145, .01), (e * .742, 1.055, .01)], tone(c, -.2), tone(c, -.6), 1.4)
        else: v.shape([(-.66, .212, .01), (-.66, .255, .012), (-.52, .255, .012), (-.52, .212, .01)], '#15181a', '#aab3b9', 3)
        for e in (1, -1): v.shape(q([(e * (w - .10), .93, .01), (e * (w - .085), 1.015, .035), (e * (w + .06), 1.012, .035), (e * (w + .075), .945, .03), (e * (w - .02), .922, .02)]), S_GRAD(v, c), tone(c, -.6), 1.4)
        return v
    a = front(300, 455, False, SILVER); b = rear(900, 455, False, SILVER); c = front(300, 985, True, TEAL); d = rear(900, 985, True, TEAL)
    S.text(40, 40, 'As built: 1.73 m wide', 23, INK, 'start', True); S.text(40, 570, 'Rebuilt for drifting: 1.80 m wide, 2.5 cm lower', 23, INK, 'start', True)
    a.note(.64, .672, 470, 75, 'clear cover,\nbowls inside', anchor='start', size=19); a.note(-.62, .345, 30, 510, 'fog lamp set into the bumper', size=19); a.note(.0, .30, 330, 510, 'the main intake is low', size=19)
    b.note(0, 1.013, 700, 75, 'third brake lamp', size=19); b.note(.72, .808, 1030, 75, 'bands, not\nround lamps', size=19); b.note(-.59, .235, 640, 510, 'one small pipe', size=19); b.note(.30, .49, 960, 510, 'bumper in one piece', size=19)
    c.note(.1, .37, 330, 1040, 'cooler behind a wide mouth', size=19); c.note(-.72, .375, 40, 1040, 'air for the brakes', size=19); d.note(.5, 1.12, 1000, 610, 'wing, 1.46 m wide', size=19); d.note(-.62, .22, 640, 1040, '9 cm pipe', size=19); d.note(.81, .03, 1000, 1040, 'tyres at the edge', size=19)
    S.text(40, 1085, 'The rebuild keeps the lamps, bonnet, doors, glass and boot lid of the factory car.\nOnly the low parts and the fenders change.', 20, INK); S.save()


# ---------- cabins ----------
def vent9(v, x, z, w, h, n=4):
    """a nineties vent: blades behind a rounded frame"""
    v.box(x - w / 2, z - h / 2, x + w / 2, z + h / 2, '#0b0d0e', .020, '#23272a', 6); v.box(x - w / 2 - .006, z - h / 2 - .006, x + w / 2 + .006, z + h / 2 + .006, 'none', .024, '#6b7278', 1.2)
    for i in range(n): y = z - h / 2 + h * (i + .5) / n; v.line([(x - w * .44, y, 0), (x + w * .44, y, 0)], '#596168', 3)
    v.line([(x, z - h * .42, 0), (x, z + h * .42, 0)], '#3a4046', 5); v.box(x - .010, z - .008, x + .010, z + .008, '#7a8288', .004)


def base(name, title, drift):
    S = Sheet(name, 1200, 900, title); v = View(S, 430, 430, 620); W = 1.25; L = -.70; c = TEAL
    v.box(L, -.80, W, .70, '#d6e2e9', 0); v.shape([(L, .12, 0), (-.3, .17), (.4, .175), (W, .14, 0), (W, -.1, 0), (L, -.1, 0)], '#9db0a6', opacity=.7)
    bon = [(L, .03, 0), (-.45, .085), (0, .110), (.5, .115), (1.0, .095), (W, .075, 0), (W, -.1, 0), (L, -.1, 0)]; v.shape(bon, S.gradient([(0, tone(c if drift else SILVER, .15)), (1, tone(c if drift else SILVER, -.35))]), '#3a4246', 1.5)
    # roof edge, pillar, mirror
    lin = tone(c, -.45) if drift else '#b7b2a8'; v.shape([(L, .70, 0), (L, .575, 0), (-.25, .600), (.3, .612), (.8, .605), (W, .575, 0), (W, .70, 0)], lin, '#2a2f33', 2); v.shape([(L, .62, 0), (L, .36, 0), (-.50, .045, 0), (-.425, .045, 0), (-.56, .33), (-.63, .62, 0)], S.gradient([(0, tone(lin, .08)), (1, tone(lin, -.28))], 1, 0), '#2a2f33', 2)
    v.line([(.60, .60, 0), (.60, .53, 0)], '#1b1f22', 9); v.box(.475, .435, .745, .535, '#1b1f22', .035, '#0c0e0f', 2); v.box(.487, .446, .733, .524, '#8fa3ae', .028, '#4c565d', 1.5); v.shape([(.487, .446, .02), (.733, .446, .02), (.733, .476, 0), (.487, .476, 0)], '#5c6a66', opacity=.8)
    # door mirror through the side window
    v.shape([(L, .145, 0), (-.66, .165, .03), (-.545, .150, .04), (-.535, .06, .03), (L, .045, 0)], tone(c if drift else SILVER, -.25), '#22282c', 2); v.shape([(L, .135, 0), (-.655, .152, .02), (-.560, .139, .03), (-.553, .070, .02), (L, .058, 0)], '#9fb3bd', '#1b1f22', 1.5)
    # dashboard: one long soft wave, lower on the passenger's side
    top = [(L, .000, .0), (-.50, .035), (-.30, .065), (-.16, .118), (.02, .132), (.20, .118), (.34, .078), (.52, .070), (.72, .060), (1.0, .038), (W, .018, 0)]
    v.shape(top + [(W, -.80, 0), (L, -.80, 0)], S.gradient([(0, '#686d71'), (.10, '#54595d'), (.32, '#3a3e42'), (1, '#1d2023')]), '#15181a', 2.5)
    low = '#2c3033' if drift else '#77716a'
    v.shape([(L, -.155, 0), (-.25, -.165), (.22, -.165), (.70, -.120), (1.0, -.108), (W, -.118, 0), (W, -.80, 0), (L, -.80, 0)], S.gradient([(0, tone(low, .10)), (.3, low), (1, tone(low, -.55))]), '#15181a', 2)
    v.line([(L, -.018), (-.45, .012), (-.27, .040)], '#8d9397', 2, opacity=.7); v.line([(.40, .050), (.72, .035), (1.0, .013), (W, -.006, 0)], '#8d9397', 2, opacity=.7)
    return S, v, c


def binnacle(v, drift):
    v.shape([(-.255, -.06, .03), (-.235, .05), (-.15, .108), (0, .122), (.15, .108), (.235, .05), (.255, -.06, .03)], '#2b2f33', '#0e1011', 2); O = [(-.225, -.075, .03), (-.212, .035), (-.14, .085), (0, .098), (.14, .085), (.212, .035), (.225, -.075, .03)]; v.shape(O, '#0e1113', '#050607', 2)
    F, I, H = ('#ecebe4', '#1b1e20', '#c8281c') if drift else ('#121517', '#f0eee4', '#ff6a2a')
    if drift: v.dial(.0, .008, .078, F, I, H, .36, '#c9ced2'); v.dial(.140, .000, .056, F, I, H, .22, '#c9ced2'); v.dial(-.135, .030, .033, F, I, H, .6, '#c9ced2', 4); v.dial(-.150, -.044, .033, F, I, H, .45, '#c9ced2', 4)
    else: v.dial(-.075, .008, .066, F, I, H, .18, None); v.dial(.075, .008, .066, F, I, H, .26, None); v.dial(-.175, -.010, .036, F, I, H, .55, None, 4); v.dial(.175, -.010, .036, F, I, H, .7, None, 4); v.box(.045, -.046, .105, -.028, '#1d2a22', .004); [v.box(.052 + i * .010, -.042, .058 + i * .010, -.032, '#9fd6ae', .001) for i in range(5)]


def radio(v, x0, z0, x1, z1, tape=True):
    v.box(x0, z0, x1, z1, '#17191b', .006, '#050607', 2); h = z1 - z0; w = x1 - x0; v.box(x0 + w * .25, z0 + h * .56, x0 + w * .78, z1 - h * .12, '#10160f', .004, '#3a4145', 1.2); v.text(x0 + w * .515, z0 + h * .60, 'FM 98.4', 19, '#ffb04a', 'middle')
    v.knob(x0 + w * .12, z0 + h * .60, h * .22, '#3c4246'); v.box(x0 + w * .83, z0 + h * .60, x1 - w * .04, z0 + h * .84, '#3c4246', .003, '#0b0d0e', 1)
    for i in range(6): v.box(x0 + w * (.25 + i * .09), z0 + h * .34, x0 + w * (.325 + i * .09), z0 + h * .48, '#4b5257', .002, '#0b0d0e', 1)
    if tape: v.box(x0 + w * .17, z0 + h * .08, x0 + w * .86, z0 + h * .26, '#050607', .003, '#4b5257', 1.2)


def cabin():
    S, v, c = base('1990s-cabin', 'The dashboard of the coupe as the factory built it, from the driver\'s seat', False); binnacle(v, False)
    vent9(v, -.52, -.045, .120, .065); vent9(v, 1.13, -.045, .125, .062)
    # the middle faces the driver: its left edge is nearer than its right
    M = [(.285, .030, .035), (.43, .044), (.640, .022, .035), (.655, -.33, .03), (.60, -.47, .03), (.60, -.80, 0), (.24, -.80, 0), (.24, -.47, .03), (.275, -.33, .02)]; v.shape(M, S.gradient([(0, '#4a4f53'), (.4, '#33373b'), (1, '#1f2225')]), '#0e1011', 2.5); v.line([(.292, .018), (.43, .031), (.63, .010)], '#90979b', 1.6, opacity=.6)
    vent9(v, .375, -.022, .125, .064); vent9(v, .555, -.028, .125, .064); v.box(.455, -.040, .477, -.006, '#a3241b', .004, '#0e1011', 1.5)
    v.box(.400, -.098, .530, -.070, '#0d1210', .006, '#3a4145', 1.5); v.text(.465, -.095, '8:08', 19, '#7fe0b0', 'middle')
    radio(v, .305, -.205, .628, -.112)
    for i, x in enumerate((.350, .465, .580)):
        v.circle(x, -.265, .040, '#202427', '#0d0f10', 1.5); v.knob(x, -.265, .029, '#42484d')
        for k in range(7): a = math.radians(210 - k * 40); v.circle(x + .036 * math.cos(a), -.265 + .036 * math.sin(a), .0022, '#d9dde0' if i else ('#4b8fd0' if k < 3 else '#d0503c'))
    v.box(.315, -.345, .615, -.318, '#1c1f21', .008, '#0c0e0f', 1.5); [v.box(.325 + i * .072, -.341, .388 + i * .072, -.322, '#4a5055', .004, '#0c0e0f', 1) for i in range(4)]
    # lever in a leather gaiter, handbrake beside it
    v.box(.285, -.66, .560, -.40, '#15181a', .03, '#4a5055', 2); v.shape([(.335, -.60, .02), (.400, -.49, .02), (.440, -.49, .02), (.505, -.60, .02), (.42, -.625)], '#2a2624', '#0e0d0c', 2); [v.line([(.35 + i * .025, -.60), (.405 + i * .006, -.50)], '#4a4440', 1.6) for i in range(6)]
    v.line([(.42, -.50, 0), (.418, -.42, 0)], '#aab2b7', 7); v.shape([(.388, -.425, .015), (.384, -.375, .025), (.418, -.358), (.452, -.375, .025), (.448, -.425, .015)], '#2a2624', '#0e0d0c', 2); v.line([(.402, -.378), (.418, -.370), (.436, -.378)], '#8d8782', 2)
    # passenger: airbag lid above, glovebox below
    v.shape([(.745, .020, .02), (1.02, .000, .02), (1.02, -.082, .02), (.745, -.075, .02)], 'none', '#14171a', 2); v.line([(.752, .013, 0), (1.015, -.006, 0)], '#858b8f', 1.2, opacity=.6)
    v.shape([(.730, -.155, .025), (1.20, -.150, .03), (1.19, -.330, .05), (.745, -.335, .03)], S.gradient([(0, '#837d76'), (1, '#4a4642')]), '#1b1918', 2.2); v.box(.925, -.190, 1.015, -.165, '#2a2725', .010, '#100f0e', 1.5)
    # wheel with a full cushion
    x, z, R = 0, -.165, .187; v.shape([(-.285, -.088, .008), (-.20, -.100, .006), (-.20, -.118, .006), (-.285, -.112, .008)], '#23272a', '#0c0e0f', 1.5); v.shape([(.285, -.088, .008), (.20, -.100, .006), (.20, -.118, .006), (.285, -.112, .008)], '#23272a', '#0c0e0f', 1.5)
    v.rim(x, z, R, .0155, '#26292c')
    sp = S.gradient([(0, '#4d5256'), (1, '#25282b')]); v.shape([(-R + .008, z + .030, .01), (-.085, z + .062, .03), (0, z + .075), (.085, z + .062, .03), (R - .008, z + .030, .01), (R - .010, z - .020, .01), (.105, z - .040, .03), (.110, -.311, .01), (.060, -.336, .01), (.035, z - .085, .03), (-.035, z - .085, .03), (-.060, -.336, .01), (-.110, -.311, .01), (-.105, z - .040, .03), (-R + .010, z - .020, .01)], sp, '#0c0e0f', 2)
    v.shape([(-.088, z + .045, .03), (0, z + .060), (.088, z + .045, .03), (.082, z - .055, .035), (0, z - .072), (-.082, z - .055, .035)], S.gradient([(0, '#5a6065'), (1, '#33373a')]), '#101214', 2); v.circle(0, z, .020, '#3b4044', '#1a1d1f', 1.5); v.line([(-.009, z - .009, 0), (0, z + .010, 0), (.009, z - .009, 0)], '#c9ced2', 2.4)
    v.note(-.03, .125, 330, 135, 'hood and dashboard\nare one wave', anchor='middle'); v.note(-.13, .05, 130, 255, 'black dials, lit\norange at night'); v.note(.42, .03, 560, 215, 'middle turned 10 to 15°\ntowards the driver'); v.note(.88, .008, 890, 190, 'lid of the second airbag,\nonly a fine line'); v.note(-.045, -.200, 110, 760, 'full cushion:\nan airbag is inside', col=LIGHT)
    v.note(.60, -.165, 905, 700, 'radio with tape slot,\namber figures', col=LIGHT); v.note(.590, -.28, 905, 780, 'three round heater knobs', col=LIGHT); v.note(-.62, -.27, 20, 860, 'lower half in a warmer grey', col=LIGHT); v.note(.49, -.585, 905, 850, 'lever in a leather gaiter', col=LIGHT); S.save()


def cabin2():
    S, v, c = base('1990s-cabin-2', 'The dashboard of the same coupe after the rebuild for drifting', True)
    binnacle(v, True)
    # cage: a tube down the pillar and one along the door
    tube = lambda P, w=23, col=c: (v.line(P, tone(col, -.65), w + 4, cap='butt'), v.line(P, col, w, cap='butt'), v.line([(p[0] - .006, p[1] + .004, *p[2:]) for p in P], tone(col, .45), w * .2, cap='butt'))
    tube([(-.560, .70, 0), (-.520, .40), (-.440, .06), (-.425, -.10, .03), (-.44, -.80, 0)]); tube([(-.70, .600, 0), (-.57, .588), (.3, .600), (W2, .590, 0)], 20)
    tube([(-.70, -.30, 0), (-.435, -.44, 0)], 20)
    vent9(v, -.56, -.050, .100, .060); vent9(v, 1.13, -.045, .125, .062)
    # three extra dials in one hood that grows out of the top
    v.shape([(.315, .050, 0), (.345, .085, .02), (.352, .152, .035), (.475, .166), (.598, .152, .035), (.605, .085, .02), (.640, .045, 0)], S.gradient([(0, '#5d6266'), (1, '#2f3336')]), '#0e1011', 2.2); v.shape([(.362, .090, .025), (.366, .142, .025), (.475, .152), (.584, .142, .025), (.588, .090, .025), (.475, .084)], '#0c0e0f', '#050607', 1.5)
    for x, t in ((.402, .45), (.475, .3), (.548, .55)): v.dial(x, .118, .0285, '#ecebe4', '#1b1e20', '#c8281c', t, '#c9ced2', 4)
    M = [(.285, .030, .035), (.43, .044), (.640, .022, .035), (.655, -.34, .03), (.285, -.34, .02)]; v.shape(M, S.gradient([(0, '#4a4f53'), (1, '#2a2e31')]), '#0e1011', 2.5); vent9(v, .375, -.022, .125, .064); vent9(v, .555, -.028, .125, .064); radio(v, .305, -.165, .628, -.082, False)
    # plate of folded aluminium with switches
    v.shape([(.300, -.190, .012), (.640, -.190, .012), (.636, -.325, .012), (.304, -.325, .012)], S.gradient([(0, '#c3c9cd'), (.5, '#9ca4a9'), (1, '#7d868c')]), '#33393d', 2); [v.circle(a, b, .005, '#5b6469', '#2e3438', 1) for a in (.314, .626) for b in (-.202, -.313)]
    for i in range(4):
        x = .355 + i * .050; v.circle(x, -.250, .012, '#dfe3e6', '#3d454b', 1.2); v.line([(x, -.250, 0), (x + .003, -.222, 0)], '#f1f3f4', 7); v.line([(x, -.250, 0), (x + .003, -.222, 0)], '#737c82', 2)
    for i in range(4): v.box(.340 + i * .050, -.292, .370 + i * .050, -.280, '#2b3236', .002)
    v.circle(.585, -.245, .026, '#22272a', '#0d0f10', 1.5); v.circle(.585, -.245, .020, '#b3261c', '#4a0d09', 1.5)
    # bare tunnel, short lever with a tall knob, upright handbrake
    v.shape([(.26, -.80, 0), (.29, -.50, .03), (.36, -.40, .04), (.58, -.40, .04), (.66, -.50, .03), (.70, -.80, 0)], S.gradient([(0, tone(c, .05)), (1, tone(c, -.5))]), '#10201f', 2); v.seam([(.47, -.40, 0), (.475, -.80, 0)])
    v.shape([(.375, -.60, .02), (.415, -.50, .02), (.455, -.50, .02), (.500, -.60, .02)], '#1f2224', '#0c0e0f', 2); v.line([(.435, -.52, 0), (.433, -.43, 0)], '#c3cacd', 8); v.box(.413, -.445, .453, -.345, '#e9e7e0', .018, '#4c5358', 2)
    v.line([(.605, -.66, 0), (.592, -.45, 0)], '#7d1a13', 15); v.line([(.605, -.66, 0), (.592, -.45, 0)], '#c23a2b', 11); v.line([(.594, -.50, 0), (.586, -.362, 0)], '#0c0e0f', 25); v.line([(.594, -.50, 0), (.586, -.362, 0)], '#2b2f32', 21); v.box(.56, -.685, .65, -.615, '#a3abb0', .010, '#33393d', 2)
    # passenger's side: lid replaced by a plain panel, footwell in bare metal
    v.shape([(.745, -.02, .015), (1.03, -.035, .015), (1.03, -.100, .015), (.745, -.092, .015)], '#24282a', '#0e1011', 2); [v.circle(a, b, .004, '#8a9297') for a, b in ((.757, -.034), (1.018, -.047), (.757, -.079), (1.018, -.087))]
    v.shape([(.74, -.20, .03), (1.25, -.19, 0), (1.25, -.80, 0), (.78, -.80, 0)], S.gradient([(0, tone(c, -.70)), (1, tone(c, -.35))]), '#0c1615', 2); v.seam([(.85, -.66, 0), (1.25, -.655, 0)])
    v.box(.95, -.60, 1.12, -.50, '#b02a20', .045, '#3f0d09', 2); v.box(.98, -.61, .995, -.49, '#c9ced2', .002, '#4c5358', 1); v.box(1.07, -.61, 1.085, -.49, '#c9ced2', .002, '#4c5358', 1); v.box(.93, -.57, .955, -.53, '#1a1d1f', .004)
    # wheel: three bare spokes and a deep dish
    x, z, R = 0, -.165, .172; v.rim(x, z, R, .0165, '#2b2d30')
    for a in (0, 180, 270):
        t = math.radians(a); at = lambda r, s: (x + r * math.cos(t) - s * math.sin(t), z + r * math.sin(t) + s * math.cos(t)); v.shape([(*at(.030, -.024), .003), (*at(R - .012, -.017), .003), (*at(R - .012, .017), .003), (*at(.030, .024), .003)], S.gradient([(0, '#dfe3e6'), (1, '#9aa3a8')]), '#3d454b', 1.6)
        for r, q in ((.072, .0095), (.100, .008), (.125, .0065)): p = at(r, 0); v.circle(*p, q, '#15181a', '#5b6469', 1.2)
    v.circle(x, z, .046, '#3a3f43', '#0d0f10', 2); [v.circle(x + .037 * math.cos(i * math.pi / 3), z + .037 * math.sin(i * math.pi / 3), .0035, '#c9ced2') for i in range(6)]; v.circle(x, z, .025, '#17191b', '#7b858c', 1.5); v.line([(-.009, z - .009, 0), (0, z + .010, 0), (.009, z - .009, 0)], '#c9ced2', 2.4); v.line([(-.012, z + R, 0), (.012, z + R, 0)], '#c0392b', 20, cap='butt')
    v.note(.475, .155, 600, 200, 'three dials share one hood'); v.note(-.02, .07, 200, 215, 'white faces'); v.note(-.50, .32, 190, 105, 'cage tube follows the pillar'); v.note(.93, -.03, 890, 240, 'airbag gone,\nplate screwed on'); v.note(-.10, -.165, 195, 760, 'dished wheel, 34 cm,\nthree metal spokes', col=LIGHT)
    v.note(.64, -.25, 905, 640, 'switches on a folded plate', col=LIGHT); v.note(.593, -.43, 905, 850, 'upright handbrake, a hand\nfrom the wheel', col=LIGHT); v.note(.425, -.40, 560, 870, 'tall white knob', col=LIGHT, anchor='end'); v.note(1.03, -.505, 960, 700, 'extinguisher', col=LIGHT); S.save()
W2 = 1.25


# ---------- details ----------
def details():
    S = Sheet('1990s-details', 1200, 1080, 'Details of the nineties: a clear headlamp, a cut through a bumper, a cut through a door window, two wheels')
    def cell(x, y, w, h, t): S.raw(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#fff" stroke="#b6bdc1" stroke-width="1.5"/>'); S.text(x + 20, y + 36, t, 22, INK, 'start', True)
    cell(25, 25, 660, 400, 'Headlamp with a clear cover'); cell(710, 25, 465, 400, 'Cut through the front bumper'); cell(25, 450, 465, 440, 'Cut through the door window'); cell(515, 450, 660, 440, 'Wheel as built, and for drifting')
    # lamp
    v = View(S, 25, 425, 1000); P = [(.110, .130, .03), (.130, .200, .035), (.30, .268), (.500, .300, .025), (.560, .215, .035), (.540, .150, .04), (.33, .115)]; v.shape([(.02, .07, .02), (.02, .300, .02), (.30, .318), (.64, .322, .02), (.64, .07, .02)], S.gradient([(0, tone(SILVER, .35)), (1, tone(SILVER, -.25))]), 'none'); v.seam([(.02, .222, 0), (.118, .222, .02), (.30, .288), (.505, .320), (.64, .325, 0)]); v.seam([(.02, .100, 0), (.33, .096), (.545, .132), (.64, .135, 0)])
    v.shape(P, '#2b3339', '#0e1214', 5); i = v.clip(P)
    for y, z, a in ((.205, .182, .046), (.430, .212, .084)):
        v.circle(y, z, a, S.gradient([(0, '#8c9ba4'), (.5, '#e9f0f3'), (1, '#93a2ab')]), '#56636b', 2, i); v.circle(y, z, a * .74, S.gradient([(0, '#eef4f6'), (.5, '#9cabb4'), (1, '#e2eaee')]), '#8b99a1', 1.2, i)
        for k in range(10): t = k * math.pi / 5; v.line([(y + a * .34 * math.cos(t), z + a * .34 * math.sin(t), 0), (y + a * .95 * math.cos(t), z + a * .95 * math.sin(t), 0)], '#7f8e97', 1.3, i)
        v.circle(y, z, a * .30, '#4b565d', '#39434a', 1.5, i); v.circle(y, z, a * .17, '#fff6d8', '#c9a84a', 1.5, i)
    v.circle(.205, .182, .046, '#e0902f', '#8a5714', 2, i); v.circle(.205, .182, .030, '#eba955', '#b56c1e', 1.5, i); v.circle(.205, .182, .011, '#fff0cf', '#a8741f', 1.2, i); v.line([(.150, .196), (.30, .250), (.48, .282)], '#ffffff', 5, i, opacity=.75)
    v.note(.205, .165, 50, 405, 'amber indicator', size=19); v.note(.430, .212, 300, 405, 'one bulb for both beams', size=19); v.note(.30, .253, 180, 95, 'smooth cover of plastic, the lines are in the mirror', size=19)
    # bumper
    d = 'M842 92 C800 112 786 150 786 190 C786 250 790 290 806 330 C812 345 835 352 870 352'; S.raw(f'<path d="{d}" fill="none" stroke="#3d454b" stroke-width="12"/><path d="{d}" fill="none" stroke="{SILVER}" stroke-width="8"/>'); S.raw('<path d="M803 160 C798 190 799 225 806 262 L862 262 L862 160 Z" fill="#e9dfc0" stroke="#a7986a" stroke-width="2"/><rect x="864" y="150" width="42" height="122" rx="6" fill="none" stroke="#3d454b" stroke-width="9"/><path d="M906 212 L985 212" stroke="#3d454b" stroke-width="18"/>')
    S.text(930, 130, 'painted plastic skin,\n3 mm thick', 19, INK); S.raw('<path d="M925 124 L830 104" stroke="#1d2328" stroke-width="1.5"/>'); S.text(930, 290, 'foam, then a\nhidden beam', 19, INK); S.raw('<path d="M925 284 L840 235" stroke="#1d2328" stroke-width="1.5"/>'); S.text(735, 400, 'radius at the corner: 6 to 10 cm', 19, SOFT)
    # window
    S.raw(f'<path d="M180 505 C215 515 232 535 240 560" fill="none" stroke="#3d454b" stroke-width="15"/><path d="M180 505 C215 515 232 535 240 560" fill="none" stroke="{SILVER}" stroke-width="11"/><path d="M243 568 L262 606 L236 616 L218 580 Z" fill="#1d2124" stroke="#0c0e0f" stroke-width="2"/><path d="M247 606 C275 665 292 722 300 800" fill="none" stroke="#274a5e" stroke-width="9"/><path d="M247 606 C275 665 292 722 300 800" fill="none" stroke="#8fc0d8" stroke-width="6.5"/><path d="M280 742 L308 748 L314 772 L288 776 Z" fill="#1d2124"/><path d="M312 776 C340 790 352 820 354 862" fill="none" stroke="#3d454b" stroke-width="13"/><path d="M312 776 C340 790 352 820 354 862" fill="none" stroke="{SILVER}" stroke-width="9"/>')
    def lab(x, y, t, a, b): S.text(x, y, t, 19, INK); S.raw(f'<path d="M{x - 6} {y - 7} L{a} {b}" stroke="#1d2328" stroke-width="1.5"/>')
    lab(300, 530, 'roof, no gutter', 234, 535); lab(300, 600, 'black rubber', 256, 600); lab(318, 672, 'pane 5 mm\nbehind the skin', 283, 680); lab(385, 800, 'door', 346, 805); S.text(50, 700, 'inside', 19, SOFT); S.text(50, 870, 'Glass and sheet nearly flush', 19, SOFT)
    w = View(S, 515, 800, 405); w.ground(.05, 1.58); alloy(w, .43, .316, .203, 'soft', 5, disc=.66); alloy(w, 1.18, .316, .229, 'twin', 6, lip=.17, disc=.66, caliper='#a83226'); S.text(690, 842, '16 inch, 205 wide', 19, INK, 'middle', True); S.text(690, 868, 'face close to the edge', 19, SOFT, 'middle'); S.text(993, 842, '18 inch, 235 to 255 wide', 19, INK, 'middle', True); S.text(985, 868, 'face 5 to 9 cm deep, same tyre height', 19, SOFT, 'middle')
    # radii
    S.text(25, 940, 'Radii of the decade', 22, INK, 'start', True)
    for k, (r, t) in enumerate(((9, 'corners of nose and tail\n6 to 10 cm'), (5, 'roof edge, corners of lamps\n3 to 6 cm'), (1.5, 'edge of a wheel opening\n1 to 2 cm'))): x = 40 + k * 390; q = r * 6.5; S.raw(f'<path d="M{x} {1050} L{x} {970 + q} Q{x} {970} {x + q} 970 L{x + 85} 970" fill="none" stroke="{TEAL}" stroke-width="7"/>'); S.text(x + 105, 1000, t, 19, INK)
    S.save()


if __name__ == '__main__':
    for f in (side, drift, ends, cabin, cabin2, details): f()
