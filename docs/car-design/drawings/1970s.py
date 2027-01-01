"""The drawings of the chapter on the 1970s. python3 1970s.py draws them again. All cars here are invented for this book."""
from pen import *

RUST, CREAM, MUSTARD, SAGE = '#9c4410', '#e6e3da', '#c99a2b', '#6f7f4f'
LENS, AMBER, CLEAR = '#a3201a', '#d9780e', '#dfe7ea'


def wheels(v, B, *w):
    """each wheel: place, tyre radius, rim radius, radius of the opening, style, spokes, metal. The dark of the opening stays inside the body"""
    for d, R, rim, op, style, n, metal in w:
        v.circle(d, R, op, '#0e1012', clip=B)
        v.wheel(d, R, rim, style, n=n, metal=metal)


def lipped(v, d, R, op, col, b0):
    """the folded edge of a wheel opening, from the sill at b0 over the top and down again"""
    a = math.asin(max(-1, (b0 - R) / op)); v.line([(d + op * math.cos(a + (math.pi - 2 * a) * i / 24), R + op * math.sin(a + (math.pi - 2 * a) * i / 24)) for i in range(25)], col, 2.6)


def bars(v, a0, a1, zs, col='#aeb6bb', w=2.4, clip=None, sym=False):
    for z in zs: v.line([(a0, z, 0), (a1, z, 0)], col, w, clip, sym)


def lens(v, a0, b0, a1, b1, col=LENS, n=0, sym=False):
    """a flat lamp glass in a dark frame, with n upright ribs"""
    v.box(a0, b0, a1, b1, tone(col, -.1), .012, '#2a1210' if col == LENS else '#3a444b', 2, sym=sym); h = (b1 - b0)
    for f in (1, -1) if sym else (1,):
        v.shape([(f * (a0 + .008), b1 - h * .42, .004), (f * (a1 - .008), b1 - h * .42, .004), (f * (a1 - .008), b1 - .009, .008), (f * (a0 + .008), b1 - .009, .008)], tone(col, .35), opacity=.55)
        for i in range(1, n): x = a0 + (a1 - a0) * i / n; v.line([(f * x, b0 + .006, 0), (f * x, b1 - .006, 0)], tone(col, -.35), 1.1)


# ---------------------------------------------------------------- side views

def muscle(v):
    f, r, R = .95, 3.795, .335
    B = v.body([(.14, .33, .05), (.095, .47), (.08, .62), (.045, .80), (.065, .875, .03), (.45, .922), (1.05, .950), (1.66, .968, .02), (2.085, 1.298, .10), (2.42, 1.335), (2.90, 1.322), (3.20, 1.265, .16), (3.93, .995, .07), (4.35, .985), (4.86, .965, .025), (4.945, .90, .02), (4.965, .66), (4.91, .40, .06), (4.30, .335), (4.05, .30, .03), (3.3, .28, .02), (1.30, .28, .03), (.60, .30)], RUST)
    v.shape([(1.28, .345, .01), (3.45, .345, .01), (3.45, .27, .01), (1.28, .27, .01)], '#1b1d1f', clip=B)
    wheels(v, B, (f, R, .200, .392, 'slots', 7, '#aeb4b8'), (r, R, .200, .380, 'slots', 7, '#aeb4b8')); lipped(v, f, R, .392, '#d9dee1', .30); lipped(v, r, R, .380, '#d9dee1', .31)
    # one window without a middle pillar
    v.glass([(1.87, .982, .02), (2.19, 1.245, .05), (2.45, 1.278), (2.86, 1.270), (3.10, 1.222, .06), (3.315, 1.055, .05), (3.24, .990, .03), (2.6, .980)], 'chrome', 5)
    G = v.clip([(1.87, .982, .02), (2.19, 1.245, .05), (2.45, 1.278), (2.86, 1.270), (3.10, 1.222, .06), (3.315, 1.055, .05), (3.24, .990, .03), (2.6, .980)])
    v.shape([(2.52, .96, .01), (2.58, 1.10, .05), (2.72, 1.11, .05), (2.80, .96, .01)], '#1a2026', clip=G); v.rim(2.10, 1.0, .10, .007, clip=G); v.line([(2.905, .97, 0), (2.955, 1.28, 0)], '#dfe3e6', 3.4, G)
    # a line from the lamp that dies in the door, and the hip that begins under the quarter window
    v.crease([(.16, .83, 0), (.9, .865), (1.7, .868), (2.35, .852)], B); v.crease([(2.75, .845, 0), (3.10, .872), (3.60, .918), (4.15, .912), (4.93, .865, 0)], B); v.crease([(1.42, .50, 0), (2.4, .492), (3.35, .51, 0)], B, w=2.5)
    v.seam([(1.70, .965, 0), (1.665, .80), (1.66, .42, .04), (1.72, .36, .03), (2.88, .36, .04), (2.935, .55), (2.915, .978, 0)]); v.seam([(.16, .895, 0), (1.58, .935, .0)]); v.seam([(3.98, .955, 0), (4.90, .935, 0)]); v.seam([(3.98, .955, 0), (3.97, .99, 0)])
    v.chrome([(2.66, .800, .01), (2.83, .803, .01), (2.83, .828, .01), (2.66, .825, .01)]); v.chrome([(1.90, .975, .01), (1.97, .975, .01), (1.96, 1.02, .01), (2.02, 1.03, .03), (2.01, 1.10, .03), (1.89, 1.085, .04), (1.87, 1.02, .03)])
    lens(v, .30, .66, .42, .70, AMBER); lens(v, 4.66, .66, 4.80, .70)
    v.shape([(.0, .69, .02), (.12, .69, .02), (.135, .86, .02), (.0, .86, .02)], '#16191b', clip=B)
    v.chrome([(.0, .46, .03), (.20, .45, .01), (.46, .46, .02), (.46, .565, .02), (.18, .585), (.005, .585, .03)]); v.chrome([(5.01, .47, .03), (4.80, .46, .01), (4.36, .475, .02), (4.36, .575, .02), (4.80, .60), (5.01, .60, .03)])
    v.chrome([(1.30, .342, 0), (3.44, .342, 0), (3.44, .356, 0), (1.30, .356, 0)]); v.chrome([(4.66, .315, .01), (4.90, .310, .01), (4.90, .365, .01), (4.66, .37, .01)]); v.line([(1.57, .963, 0), (1.80, 1.02, 0)], BLACK, 4)
    return f, r, R


def wedge(v):
    f, r, RF, RR = .83, 3.13, .3125, .325
    O = [(.13, .22, .03), (.03, .31), (.0, .47), (.035, .60, .03), (.44, .700), (.83, .757), (1.11, .776, .03), (1.77, 1.096, .12), (2.05, 1.12), (2.40, 1.100, .12), (2.72, .912, .06), (3.15, .902), (3.56, .890), (3.90, .940, .012), (3.90, .90, .01), (3.895, .80), (3.92, .70, .02), (3.87, .42, .03), (3.66, .30, .04), (3.40, .23), (2.75, .17, .02), (1.20, .17, .02), (.50, .19)]
    B = v.body(O, CREAM)
    v.shape([(-.1, .36, 0), (4, .36, 0), (4, .1, 0), (-.1, .1, 0)], '#24272a', clip=B)
    wheels(v, B, (f, RF, .205, .356, 'five', 8, '#9aa1a6'), (r, RR, .205, .370, 'five', 8, '#9aa1a6')); lipped(v, f, RF, .360, '#fbfaf5', .24); lipped(v, r, RR, .374, '#fbfaf5', .26)
    D = [(1.40, .815, .015), (1.80, 1.020, .05), (2.05, 1.056), (2.34, 1.040, .05), (2.545, .865, .03), (2.47, .835, .02)]; v.glass(D, 'black', 5); G = v.clip(D)
    v.shape([(2.10, .8, .02), (2.14, .94, .05), (2.22, 1.02, .04), (2.30, 1.0, .03), (2.34, .8, .02)], '#15181c', clip=G); v.rim(1.72, .84, .09, .007, clip=G)
    v.shape([(2.235, .8, 0), (2.215, 1.1, 0), (2.6, 1.1, 0), (2.6, .8, 0)], BLACK, clip=G)
    for i in range(4): v.line([(2.29 + i * .052, .83, 0), (2.255 + i * .052, 1.06, 0)], '#59626a', 2.6, G)
    v.crease([(.10, .535, 0), (1.3, .615), (2.5, .665, 0)], B); v.crease([(3.48, .715, 0), (3.90, .745, 0)], B)
    v.seam([(1.34, .80, 0), (1.285, .70), (1.28, .31, .04), (1.33, .255, .03), (2.24, .255, .05), (2.345, .45), (2.335, .80), (2.315, .834, 0)]); v.seam([(.30, .672, 0), (.31, .60, 0), (.465, .60, 0)]); v.seam([(2.74, .905, 0), (2.78, .84, .03), (3.80, .825, .0), (3.86, .852, 0)])
    v.shape([(2.43, .775, .015), (2.60, .80, .015), (2.655, .60, .02), (2.49, .57, .02)], '#101314', '#7d837f', 1.6)
    for i in range(3): v.line([(2.455 + i * .016, .735 - i * .05, 0), (2.60 + i * .014, .757 - i * .05, 0)], '#59626a', 2.4)
    v.box(2.15, .745, 2.28, .785, '#15181b', .008); v.box(2.17, .757, 2.255, .773, '#6a7278', .004)
    v.shape([(1.47, .815, .01), (1.53, .815, .01), (1.545, .865, .01), (1.60, .87, .02), (1.60, .945, .02), (1.50, .935, .03), (1.465, .875, .03)], '#1c1f22', '#0b0d0e')
    v.shape([(.018, .50, .01), (.20, .535, .02), (.20, .60, .01), (.06, .583, .01)], '#121517', clip=B); v.shape([(.055, .515, .01), (.17, .535, .01), (.17, .58, .01), (.075, .57, .01)], CLEAR, '#4a545b')
    lens(v, .36, .44, .46, .475, AMBER); v.shape([(3.84, .60, .01), (3.925, .60, .01), (3.925, .735, .01), (3.84, .735, .01)], LENS, '#2a1210', clip=B)
    v.shape([(.0, .36, .02), (.26, .36, .01), (.26, .43, .01), (.0, .435, .02)], '#1b1e20', '#0b0d0e'); v.shape([(3.92, .44, .02), (3.62, .44, .01), (3.62, .515, .01), (3.92, .515, .02)], '#1b1e20', '#0b0d0e')
    v.shape([(-.14, .405, .02), (-.01, .395, .02), (-.01, .505, .02), (-.14, .495, .02)], '#15181b', '#0b0d0e'); v.line([(-.145, .415, 0), (-.145, .485, 0)], '#f1e7b8', 5)
    v.shape([(3.52, .30, .005), (3.54, .09, .005), (3.57, .09, .005), (3.56, .30, .005)], '#1b1e20'); v.shape([(1.215, .25, .005), (1.235, .09, .005), (1.265, .09, .005), (1.255, .25, .005)], '#1b1e20')
    v.chrome([(3.72, .315, .01), (3.90, .315, .01), (3.90, .375, .01), (3.72, .375, .01)]); v.line([(1.12, .782, 0), (1.40, .90, 0)], BLACK, 3.5); v.line([(.10, .46, 0), (.10, .46, 0)], '#c2331f', 9)
    return f, r, RF


def side():
    S = Sheet('1970s-side', 1200, 1240, 'Side views of two invented cars of the seventies: a muscle coupe and a mid-engined rally wedge, to one scale'); k = 205
    S.text(30, 42, 'Muscle coupe, about 1970', 26, INK, 'start', True); v = View(S, 85, 500, k); v.ground(-.3, 5.3); v.shade(.1, 4.95); f, r, R = muscle(v)
    v.dim(f, r, -.13, 'wheelbase 2.85 m', up=False); v.dim(0, f, -.13, '1.4 wheels', up=False); v.dim(r, 5.01, -.13, '1.8 wheels', up=False)
    v.guide([(f, .97, 0), (f, 1.50, 0)], BLUE); v.guide([(1.66, .99, 0), (1.66, 1.50, 0)], BLUE); v.dim(f, 1.66, 1.45, '1.1 wheels', BLUE)
    v.note(2.93, 1.24, 760, 100, 'no middle pillar: one long\nopening with the glass down', anchor='start'); v.note(3.55, 1.13, 900, 180, 'broad rear pillar'); v.note(3.72, .925, 980, 240, 'hip over the wheel'); v.angle(1.66, .968, 0, 38, .42, '', BLUE); v.note(2.02, 1.10, 545, 100, '38°', col=BLUE, anchor='middle')
    v.note(.5, .925, 30, 130, 'long, nearly level bonnet')
    S.text(30, 650, 'Mid-engined rally wedge, about 1974', 26, INK, 'start', True); v = View(S, 190, 1100, k); v.ground(-.6, 4.6); v.shade(.1, 3.85); f, r, R = wedge(v)
    v.dim(f, r, -.13, 'wheelbase 2.30 m', up=False); v.dim(0, f, -.13, '1.3 wheels', up=False); v.dim(r, 3.92, -.13, '1.3 wheels', up=False)
    v.guide([(f, .78, 0), (f, 1.40, 0)], BLUE); v.guide([(1.11, .80, 0), (1.11, 1.40, 0)], BLUE); v.dim(f, 1.11, 1.36, '0.45 wheel', BLUE); v.angle(1.11, .776, 0, 26, .46, '', BLUE); v.note(1.55, .90, 505, 740, '26°', col=BLUE, anchor='middle')
    v.note(2.46, .97, 660, 750, 'slats for a rear side window, air intake below'); v.note(3.05, .902, 830, 815, 'flat cover over the engine'); v.note(3.91, .84, 1000, 880, 'tail cut off'); v.note(.35, .672, 25, 820, 'nose rises in one\nstraight slope')
    S.text(30, 1215, 'The coupe is 5.01 m long and 1.34 m high. The wedge is 3.92 m long and 1.12 m high.', 20, SOFT); S.save()


def hatch(v):
    f, r, R = .74, 3.14, .285
    B = v.body([(.10, .25, .04), (.03, .40), (.0, .70, .02), (.05, .785, .03), (.55, .850), (1.05, .890, .02), (1.52, 1.335, .09), (2.0, 1.40), (2.75, 1.375), (3.10, 1.32, .07), (3.60, .875, .04), (3.67, .80), (3.66, .40), (3.58, .26, .05), (2.7, .215, .02), (1.1, .215, .02)], MUSTARD)
    wheels(v, B, (f, R, .165, .335, 'steel', 10, '#b8bfc4'), (r, R, .165, .325, 'steel', 10, '#b8bfc4'))
    D = [(1.20, .895, .02), (1.58, 1.255, .05), (2.1, 1.305), (2.80, 1.285, .05), (3.03, 1.20, .05), (3.09, .905, .04)]; v.glass(D, 'black', 4); G = v.clip(D); v.line([(2.20, .87, 0), (2.25, 1.33, 0)], MUSTARD, 11, G); v.line([(2.20, .87, 0), (2.25, 1.33, 0)], BLACK, 2, G)
    v.crease([(.10, .735, 0), (1.9, .775), (3.60, .785, 0)], B); v.seam([(1.12, .885, 0), (1.10, .6), (1.11, .30, .04), (2.14, .30, .05), (2.20, .55), (2.19, .89, 0)]); v.seam([(3.10, 1.318, 0), (3.47, .93, .03), (3.50, .50, .02), (3.66, .50, 0)]); v.seam([(.07, .785, 0), (.10, .76, .01), (1.04, .87, 0)])
    v.shape([(.0, .60, .01), (.06, .60, .01), (.08, .73, .01), (.01, .73, .01)], CLEAR, '#4a545b', clip=B); lens(v, .10, .615, .20, .72, AMBER); lens(v, 3.57, .60, 3.665, .77)
    for a, b in ((-.05, .40), (3.72, 3.46)): v.shape([(a, .40, .03), (b, .41, .01), (b, .50, .01), (a, .505, .03)], '#24282b', '#0b0d0e')
    v.line([(-.045, .47, 0), (.40, .47, 0)], '#dfe3e6', 2.4); v.line([(3.715, .47, 0), (3.47, .47, 0)], '#dfe3e6', 2.4); v.chrome([(2.0, .745, .01), (2.13, .745, .01), (2.13, .768, .01), (2.0, .768, .01)]); v.shape([(1.30, .90, .01), (1.36, .90, .01), (1.37, .99, .02), (1.28, .98, .02)], BLACK)
    return f, r, R


def saloon(v):
    f, r, R = .80, 3.40, .31
    B = v.body([(.10, .30, .04), (.04, .45), (.0, .76, .02), (.04, .835, .03), (.7, .885), (1.42, .925, .02), (1.94, 1.345, .09), (2.35, 1.41), (2.90, 1.395), (3.14, 1.33, .09), (3.58, .945, .04), (4.10, .925), (4.37, .905, .03), (4.45, .80), (4.43, .45), (4.33, .31, .05), (2.9, .25, .02), (1.2, .25, .02)], SAGE)
    wheels(v, B, (f, R, .180, .36, 'cap', None, '#b8bfc4'), (r, R, .180, .35, 'cap', None, '#b8bfc4'))
    D = [(1.60, .935, .02), (2.01, 1.27, .05), (2.45, 1.315), (2.86, 1.305), (3.07, 1.24, .05), (3.27, 1.02, .05), (3.20, .94, .03)]; v.glass(D, 'chrome', 4); G = v.clip(D); v.line([(2.44, .92, 0), (2.48, 1.33, 0)], SAGE, 12, G); v.line([(2.44, .92, 0), (2.48, 1.33, 0)], BLACK, 2, G); v.line([(2.98, .92, 0), (3.00, 1.3, 0)], '#dfe3e6', 2.4, G)
    v.crease([(.06, .775, 0), (2.2, .825), (4.42, .82, 0)], B); v.seam([(1.53, .93, 0), (1.50, .65), (1.51, .35, .04), (2.42, .35, .04), (2.45, .6), (2.44, .935, 0)]); v.seam([(2.46, .35, .03), (2.95, .35, .05), (3.06, .60), (3.24, .76), (3.23, .94, 0)]); v.seam([(.05, .835, 0), (.09, .81, .01), (1.40, .905, 0)]); v.seam([(3.62, .94, 0), (3.66, .90, .01), (4.40, .885, 0)])
    v.chrome([(.10, .565, 0), (.43, .58, 0), (.43, .594, 0), (.10, .58, 0)]); v.chrome([(1.18, .585, 0), (3.03, .59, 0), (3.03, .604, 0), (1.18, .60, 0)])
    v.shape([(.0, .63, .01), (.05, .63, .01), (.06, .76, .01), (.0, .76, .01)], CLEAR, '#4a545b', clip=B); lens(v, .08, .65, .17, .75, AMBER); lens(v, 4.33, .64, 4.44, .79)
    for a, b in ((-.07, .41), (4.52, 3.84)): v.chrome([(a, .44, .02), (b, .45, .01), (b, .545, .01), (a, .55, .02)]); v.line([(a, .497, 0), (b, .497, 0)], BLACK, 5)
    for a in (2.26, 3.0): v.chrome([(a, .775, .01), (a + .13, .775, .01), (a + .13, .798, .01), (a, .798, .01)])
    v.chrome([(1.70, .94, .01), (1.75, .94, .01), (1.77, 1.03, .02), (1.67, 1.02, .02)])
    return f, r, R


def side2():
    S = Sheet('1970s-side-2', 1200, 470, 'Side views of two everyday cars of the seventies: an early front-drive hatch and a three-box saloon'); k = 126
    v = View(S, 50, 330, k); v.ground(-.2, 3.9); v.shade(.1, 3.6); hatch(v); w = View(S, 590, 330, k); w.ground(-.2, 4.65); w.shade(.1, 4.35); saloon(w)
    S.text(50, 40, 'Front-drive hatch, about 1974', 24, INK, 'start', True); S.text(590, 40, 'Three-box saloon, about 1972', 24, INK, 'start', True)
    v.note(3.42, 1.03, 400, 90, 'one sloping\nrear door'); v.note(1.30, 1.10, 50, 90, 'engine across,\nscreen well forward'); w.note(3.36, 1.14, 1005, 90, 'bonnet, cabin and\nboot all separate'); w.note(1.0, .90, 590, 110, 'flat bonnet')
    v.dim(.74, 3.14, -.14, '2.40 m', up=False); w.dim(.80, 3.40, -.14, '2.60 m', up=False); S.text(50, 448, 'Hatch: 3.77 m long, 1.40 m high. Saloon: 4.59 m long, 1.41 m high. Drawn to one scale.', 20, SOFT); S.save()


# ---------------------------------------------------------------- front and rear views

def mirrorpts(h): return h + [(-a, *r) for a, *r in reversed([p for p in h if p[0] > 1e-6])]


def tyres(v, c, w, h): v.box(c - w / 2, 0, c + w / 2, h, RUBBER, .03, '#0e1012', sym=True)


def muscle_end(v, rear):
    tyres(v, .80, .215, .6); v.box(-.7, .22, .7, .5, '#101314', .03)
    hull = mirrorpts([(.84, .30, .05), (.925, .42), (.957, .62), (.948, .80), (.905, .945 if rear else .915, .05), (.80, .968, .03), (.675, 1.262, .09), (.50, 1.318), (0, 1.335)]); B = v.body(hull, RUST)
    if not rear:
        v.glass(mirrorpts([(.735, .982, .03), (.625, 1.235, .06), (0, 1.282)]), 'chrome', 4); G = v.clip(mirrorpts([(.735, .982, .03), (.625, 1.235, .06), (0, 1.282)]))
        v.shape([(.16, .97, .02), (.20, 1.09, .05), (.52, 1.09, .05), (.56, .97, .02)], '#20272c', clip=G, sym=True); v.box(-.10, 1.19, .10, 1.24, '#1b2023', .01, '#8b9399', clip=G)
        v.shape(mirrorpts([(.90, .905, .04), (.72, .978, .02), (0, .992)]), tone(RUST, .22), clip=B); v.line([(-.72, .972, 0), (0, .986), (.72, .972, 0)], BLACK, 4)
        v.crease([(.50, .868, 0), (.43, .955, 0)], B, sym=True); v.seam([(.66, .873, 0), (.62, .965, 0)], sym=True); v.seam([(-.66, .872, 0), (0, .876), (.66, .872, 0)])
        for a, b in ((-.52, .02), (.08, .62)): v.line([(a, .992, 0), (b, 1.004, 0)], BLACK, 3)
        # grille between two deep, square lamp boxes
        g = mirrorpts([(.535, .835, .025), (.485, .655, .03)]); v.shape(g, '#0d0f10', '#dfe3e6', 4); C = v.clip(g); bars(v, -.6, .6, [.68 + i * .024 for i in range(7)], '#7f888e', 3, C); v.line([(-.6, .752, 0), (.6, .752, 0)], '#eef1f2', 5, C)
        v.box(.60, .655, .845, .84, '#15181a', .035, '#dfe3e6', 3.5, sym=True); v.lamp(.7225, .748, .078, sym=True)
        v.chrome([(-.955, .46, .03), (.955, .46, .03), (.955, .585, .02), (.52, .585, .02), (.46, .56, .02), (-.46, .56, .02), (-.52, .585, .02), (-.955, .585, .02)])
        lens(v, .60, .385, .76, .43, AMBER, 4, sym=True); v.box(-.40, .335, .40, .425, '#101314', .02); bars(v, -.38, .38, [.36, .385, .41], '#3f474c', 2)
        v.box(-.26, .445, .26, .545, '#e9e7df', .008, '#4c555c')
        v.chrome([(1.05, 1.02, .03), (.93, 1.02, .03), (.93, 1.10, .03), (1.05, 1.10, .03)]); v.line([(.93, 1.03, 0), (.79, .99, 0)], '#aab3b9', 6)
    else:
        q = mirrorpts([(.70, 1.005, .04), (.585, 1.232, .07), (0, 1.268)]); v.glass(q, 'chrome', 4); G = v.clip(q); v.shape([(.06, .98, .02), (.08, 1.07, .04), (.60, 1.07, .04), (.64, .98, .02)], '#20272c', clip=G, sym=True)
        v.shape(mirrorpts([(.895, .935, .03), (.72, .99, .02), (0, .996)]), tone(RUST, .22), clip=B); v.crease(mirrorpts([(.895, .915, .03), (0, .925)]), B)
        v.seam([(.66, .985, 0), (.685, .93, .02), (.40, .905, .02), (.385, .645, .03), (0, .64)], sym=True)
        # a sunken band with one long lamp a side, each cut by a bright bar
        v.shape(mirrorpts([(.885, .86, .03), (.85, .675, .03)]), '#16191b', '#dfe3e6', 3.5)
        for e in (1, -1):
            P = [(e * .40, .70, .02), (e * .825, .70, .02), (e * .85, .84, .02), (e * .40, .815, .02)]; v.shape(P, LENS, '#2a1210', 2); C = v.clip(P); v.shape([(e * .41, .77, 0), (e * .86, .77, 0), (e * .86, .83, 0), (e * .41, .805, 0)], tone(LENS, .35), clip=C, opacity=.5); v.line([(e * .39, .758, 0), (e * .87, .763, 0)], '#eef1f2', 5, C); v.box(e * .41, .708, e * .50, .75, CLEAR, .006)
        v.shape(mirrorpts([(.365, .825, .015), (.365, .70, .015)]), '#8f979c', '#4c555c'); bars(v, -.35, .35, [.72 + i * .021 for i in range(5)], '#6c757b', 2)
        v.chrome([(-.95, .47, .03), (.95, .47, .03), (.95, .60, .02), (-.95, .60, .02)]); v.box(-.26, .485, .26, .59, '#e9e7df', .008, '#4c555c'); v.chrome([(-1.05, 1.02, .03), (-.93, 1.02, .03), (-.93, 1.10, .03), (-1.05, 1.10, .03)]); v.box(-1.038, 1.032, -.942, 1.088, '#8fa3ae', .02, '#4c555c', 1); v.line([(-.93, 1.03, 0), (-.79, .99, 0)], '#aab3b9', 6); v.circle(.60, .325, .038, '#15181b', '#c9ced2', 4, sym=True); v.line([(-.80, .40, 0), (.80, .40, 0)], tone(RUST, -.55), 2)


def wedge_end(v, rear):
    tyres(v, .75, .225 if rear else .205, .55); v.box(-.64, .14, .64, .4, '#101314', .03)
    hull = mirrorpts([(.76, .18, .03), (.86, .29), (.88, .50), (.868, .69), (.80, .90 if rear else .772, .06), (.715, .885 if rear else .795, .02), (.590, 1.062, .07), (.48, 1.105), (0, 1.12)]); B = v.body(hull, CREAM); v.shape([(-1, .1, 0), (1, .1, 0), (1, .36, 0), (-1, .36, 0)], '#24272a', clip=B)
    if not rear:
        W = mirrorpts([(.655, .800, .03), (.555, 1.035, .05), (0, 1.075)]); v.glass(W, 'black', 5); G = v.clip(W); v.shape([(.20, .78, .02), (.24, .93, .05), (.30, .985, .03), (.42, .985, .03), (.48, .93, .05), (.54, .78, .02)], '#20272c', clip=G, sym=True); v.line([(.50, .79, 0), (.46, 1.07, 0)], '#c9ced2', 5, G, True)
        v.shape(mirrorpts([(.84, .665, .05), (.79, .765, .04), (.62, .788), (0, .797)]), tone(CREAM, .35), clip=B); v.seam([(.52, .622, 0), (.56, .79, 0)], sym=True); v.seam([(-.52, .618, 0), (0, .622), (.52, .618, 0)]); v.line([(-.50, .797, 0), (.36, .815, 0)], BLACK, 3.5); v.crease([(.79, .612, 0), (.72, .78, 0)], B, sym=True)
        for x in (.16, .30): v.shape([(x, .675, .01), (x + .11, .675, .01), (x + .115, .735, .01), (x + .005, .735, .01)], '#15181b', sym=True)
        # a black band in the edge of the nose: a wide lamp at each end, slats between
        v.shape(mirrorpts([(.805, .598, .02), (.82, .495, .02)]), '#111415', '#54595b', 2); bars(v, -.44, .44, [.52, .545, .57], '#596168', 2.6)
        v.box(.49, .508, .735, .588, CLEAR, .012, '#6f7b83', 2.5, sym=True)
        for x in [.525 + i * .035 for i in range(6)]: v.line([(x, .514, 0), (x, .582, 0)], '#9db0ba', 1.3, sym=True)
        v.circle(.61, .548, .020, '#fdfbf0', sym=True); lens(v, .745, .508, .80, .588, AMBER, sym=True)
        v.shape([(-.87, .365, .02), (.87, .365, .02), (.87, .435, .02), (-.87, .435, .02)], '#1b1e20', '#0b0d0e'); v.box(-.48, .215, .48, .325, '#0d0f10', .02); bars(v, -.46, .46, [.24, .27, .30], '#434b50', 2.6)
        for x in (.14, .36): v.box(x - .09, .39, x + .09, .505, '#15181b', .015, '#3a4146', 2, sym=True); v.box(x - .075, .403, x + .075, .492, '#f1e7b8', .01, '#b9ad78', 1.5, sym=True); [v.line([(x - .05 + i * .025, .41, 0), (x - .05 + i * .025, .486, 0)], '#cdbf88', 1.2, sym=True) for i in range(5)]
        v.line([(.66, .33, 0), (.66, .29, 0), (.70, .29, 0)], '#c2331f', 7)
        for e in (1, -1): v.box(e * .80, .88, e * .94, .955, '#1c1f22', .02, '#0b0d0e'); v.line([(e * .83, .89, 0), (e * .76, .81, 0)], '#1c1f22', 7)
    else:
        W = mirrorpts([(.50, .925, .03), (.455, 1.045, .04), (0, 1.075)]); v.glass(W, 'black', 4); v.shape(mirrorpts([(.795, .875, .04), (.70, .905, .03), (0, .915)]), tone(CREAM, .3), clip=B)
        v.shape(mirrorpts([(.79, .855, .015), (.775, .935, .015), (.5, .945), (0, .948)]), CREAM, '#77776f', 1.6); v.seam([(-.80, .830, 0), (.80, .830, 0)])
        v.shape(mirrorpts([(.825, .765, .02), (.825, .585, .02)]), '#111415', '#54595b', 2); bars(v, -.36, .36, [.61 + i * .026 for i in range(6)], '#4b5359', 4)
        for e in (1, -1): lens(v, min(e * .41, e * .60), .605, max(e * .41, e * .60), .745, LENS, 5); lens(v, min(e * .61, e * .70), .605, max(e * .61, e * .70), .745, AMBER, 2); lens(v, min(e * .71, e * .805), .605, max(e * .71, e * .805), .745, LENS, 2)
        v.shape([(-.87, .445, .02), (.87, .445, .02), (.87, .52, .02), (-.87, .52, .02)], '#1b1e20', '#0b0d0e'); v.box(-.26, .425, .26, .535, '#e9e7df', .008, '#4c555c')
        for x in (.10, .22): v.circle(x, .335, .036, '#0c0e0f', '#c9ced2', 4); v.circle(-x, .335, .036, '#0c0e0f', '#c9ced2', 4)
        for e in (1, -1): v.box(e * .655, .09, e * .865, .275, '#1b1e20', .01)


def ends():
    S = Sheet('1970s-ends', 1200, 1010, 'Front and rear views of the muscle coupe and the rally wedge'); k = 262
    for x, y, fn, rear, t in ((300, 420, muscle_end, False, 'Muscle coupe, front'), (900, 420, muscle_end, True, 'Muscle coupe, rear'), (300, 890, wedge_end, False, 'Rally wedge, front'), (900, 890, wedge_end, True, 'Rally wedge, rear')):
        v = View(S, x, y, k); v.ground(-1.08, 1.08); v.shade(-.95, .95); fn(v, rear); S.text(x, y - 372 if y < 500 else y - 325, t, 24, INK, 'middle', True)
    S.text(300, 455, 'Lamps in square boxes, a wide low grille\nand a thin bright blade of a bumper', 20, SOFT, 'middle'); S.text(900, 455, 'One sunken band from side to side,\nwith a long lamp at each end', 20, SOFT, 'middle')
    S.text(300, 925, 'Lamps in the edge of the nose, black bumper,\ntwo extra lamps a side for night stages', 20, SOFT, 'middle'); S.text(900, 925, 'A black panel with flat lamps in blocks\nof red and amber, and a slatted middle', 20, SOFT, 'middle'); S.save()


# ---------------------------------------------------------------- cabins

def sky(v, W, z): v.box(-.72, z, W, .62, '#dbe6ec', 0)


def rows(S, v, x, z, w, n, step, col='#59626a', h=2): [v.line([(x, z - i * step, 0), (x + w, z - i * step, 0)], col, h) for i in range(n)]


def counter(v, x, z, t, w=.029):
    """a mechanical counter: white figures on black drums"""
    v.box(x - .006, z - .017, x + len(t) * w + .006, z + .017, '#07090a', .003, '#8b9399', 1.5)
    for i, c in enumerate(t): v.box(x + i * w + .001, z - .013, x + (i + 1) * w - .001, z + .013, '#23282c', .001); v.S.text(*v.p(x + (i + .5) * w, z - .0110), c, 19, '#f2f0e6', 'middle', True)


def toggle(v, x, z, col='#d5dadd', up=True):
    v.circle(x, z, .0085, '#8b9399', '#1b1f22', 1.2); e = .022 if up else -.022; v.line([(x, z, 0), (x, z + e, 0)], '#20262a', 8); v.line([(x, z, 0), (x, z + e, 0)], col, 5)


def cabin():
    """the muscle coupe: a deep padded brow from door to door, a dished bright panel for the driver, a console"""
    S = Sheet('1970s-cabin', 1200, 672, 'Dashboard of the muscle coupe, from the driver\'s seat'); v = View(S, 440, 380, 610); W = 1.25; sky(v, W, 0)
    v.shape([(-.45, .10, 0), (-.20, .135), (.35, .15), (.95, .125), (W, .10, 0), (W, 0, 0), (-.45, 0, 0)], S.gradient([(0, tone(RUST, .25)), (1, tone(RUST, -.35))]), tone(RUST, -.6)); v.crease([(.02, .135, 0), (.10, .06, 0)]); v.crease([(.66, .135, 0), (.60, .06, 0)])
    v.shape([(-.72, .62, 0), (-.72, .0, 0), (-.56, .06, .02), (-.52, .09, .02), (-.33, .62, 0)], '#2c2b2b', INK); v.line([(-.525, .09, 0), (-.335, .62, 0)], '#c4cace', 4)
    v.shape([(-.72, .62, 0), (W, .62, 0), (W, .545, 0), (.35, .575), (-.34, .56, 0)], '#4a4846', INK)
    # brow, face, knee roll
    v.shape([(-.72, 0, 0), (W, 0, 0), (W, -.50, 0), (-.72, -.50, 0)], S.gradient([(0, '#302f30'), (1, '#131415')]))
    v.shape([(-.60, -.035, .02), (W, -.035, 0), (W, -.155, 0), (-.60, -.155, .02)], '#26282a', INK, 1.5)
    v.shape([(-.66, -.02, .02), (-.60, .06, .03), (-.25, .088), (.30, .094), (W, .07, 0), (W, -.03, 0), (.36, -.022, .02), (.31, -.012, .02), (-.27, -.012, .02), (-.31, -.024, .02), (-.66, -.035, .02)], S.gradient([(0, '#77716c'), (.35, '#4d4a48'), (.8, '#343333'), (1, '#1d1d1e')]), INK, 2)
    for z in (.022,): v.line([(-.62, z + .0, 0), (-.25, z + .022), (.30, z + .026), (W, z + .01, 0)], '#2a2929', 1.6); v.line([(-.62, z - .004, 0), (-.25, z + .018), (.30, z + .022), (W, z + .006, 0)], '#8a847e', 1)
    v.shape([(-.66, -.165, .03), (W, -.165, 0), (W, -.235, 0), (-.66, -.235, .03)], S.gradient([(0, '#6a6561'), (.4, '#454341'), (1, '#1f1f20')]), INK, 1.5)
    # the driver's panel: two square pits with round dials, and a pair of small ones on each side
    v.shape([(-.285, -.022, .02), (.285, -.022, .02), (.27, -.160, .03), (-.27, -.160, .03)], S.gradient([(0, '#73797d'), (.5, '#a9aeb1'), (1, '#7d8386')]), '#e4e8ea', 3.5)
    for x, t in ((-.083, .36), (.083, .22)): v.box(x - .066, -.152, x + .066, -.030, '#0c0e10', .018, '#e4e8ea', 2.2); v.dial(x, -.088, .055, hand='#e8862c', to=t, ring=None)
    for x in (-.208, .208): v.box(x - .042, -.152, x + .042, -.030, '#0c0e10', .018, '#e4e8ea', 2.2); v.dial(x, -.061, .024, hand='#e8862c', to=.55, n=3, ring=None); v.dial(x, -.119, .024, hand='#e8862c', to=.66, n=3, ring=None)
    # ribbed band, radio, heater, glovebox
    v.vent(-.51, -.13, -.385, -.06, 4, '#aab3b9'); v.box(.325, -.235, .665, -.022, '#1b1d1f', .012, '#c9ced2', 2.5)
    v.box(.395, -.092, .595, -.040, '#0b0d0e', .006, '#c9ced2', 2); v.box(.405, -.066, .585, -.046, '#dfe6cf', .003)
    for i in range(9): x = .416 + i * .0198; v.line([(x, -.064, 0), (x, -.056 if i % 2 else -.052, 0)], INK, 1.4)
    v.line([(.52, -.066, 0), (.52, -.046, 0)], '#d23a22', 3)
    for i in range(5): v.box(.408 + i * .036, -.088, .437 + i * .036, -.073, '#d5dadd', .003, '#4c555c', 1)
    for x in (.360, .630): v.knob(x, -.066, .019)
    for i, k in enumerate((.3, .7, .45)): z = -.125 - i * .032; v.line([(.40, z, 0), (.60, z, 0)], '#050607', 6); v.box(.40 + .2 * k - .007, z - .011, .40 + .2 * k + .007, z + .011, '#d5dadd', .003, '#4c555c', 1)

    for i in range(7): v.line([(.70, -.052 - i * .015, 0), (W, -.052 - i * .015, 0)], '#43484c', 3.2)
    v.chrome([(.69, -.040, 0), (W, -.040, 0), (W, -.034, 0), (.69, -.034, 0)]); v.seam([(.72, -.158, .0), (.72, -.168, .02), (.72, -.230, .015), (1.20, -.230, .015), (1.20, -.160, 0)]); v.knob(.96, -.185, .013)
    # console with a lever, and the door
    v.shape([(.33, -.235, .01), (.66, -.235, .01), (.72, -.46, 0), (.28, -.46, 0)], S.gradient([(0, '#3b3a3a'), (1, '#1c1c1d')]), INK); v.shape([(.38, -.30, .02), (.61, -.30, .02), (.64, -.46, 0), (.35, -.46, 0)], '#8d9396', '#e4e8ea', 2.5); v.shape([(.43, -.46, 0), (.455, -.36, .03), (.535, -.36, .03), (.56, -.46, 0)], '#141516')
    v.line([(.495, -.37, 0), (.50, -.26, 0)], '#d5dadd', 8); v.circle(.50, -.245, .026, '#17191a', '#000', 1.5); v.circle(.493, -.236, .007, '#6b7277')
    v.shape([(-.72, -.02, 0), (-.655, -.03, .02), (-.64, -.46, 0), (-.72, -.46, 0)], '#3a3837', INK); v.shape([(-.72, -.24, 0), (-.60, -.25, .03), (-.59, -.31, .03), (-.72, -.32, 0)], '#55504c', INK); v.chrome([(-.70, -.13, .008), (-.635, -.135, .008), (-.635, -.155, .008), (-.70, -.15, .008)])
    # thin dark wood rim, three plain arms with a long groove, and a squared cushion
    for a in (-8, 188, 270):
        c, n = math.cos(math.radians(a)), math.sin(math.radians(a)); q = lambda r, w: (r * c - w * n, -.15 + r * n + w * c); v.shape([(*q(.05, -.022), .003), (*q(.183, -.013), .003), (*q(.183, .013), .003), (*q(.05, .022), .003)], S.gradient([(0, '#dfe4e7'), (1, '#8b9296')]), '#3d454b', 1.5); v.line([(*q(.075, 0), 0), (*q(.165, 0), 0)], '#2b3034', 5)
    v.rim(0, -.15, .188, .0125, '#4a2414'); v.box(-.068, -.196, .068, -.104, '#2b2c2e', .03, '#0c0e0f', 2); v.box(-.056, -.184, .056, -.116, '#3b3c3e', .022, '#55585b', 1.5); v.circle(0, -.15, .015, '#15181b', '#c9ced2', 2)
    v.line([(.42, .545, 0), (.42, .47, 0)], '#aab3b9', 7); v.box(.28, .39, .56, .475, '#9fb3bf', .018, '#dfe3e6', 7); v.shape([(-.72, .25, 0), (-.68, .25, .02), (-.68, .17, .02), (-.72, .17, 0)], '#c9ced2', '#4c555c')
    for a, b in ((-.28, .20), (.34, .86)): v.line([(a, .112, 0), (b, .145, 0)], BLACK, 5)
    v.note(-.10, .07, 290, 120, 'padded brow, one line of thread'); v.note(-.13, -.115, 20, 590, 'round dials in square pits,\norange hands', col=LIGHT); v.note(.208, -.145, 300, 650, 'small dials in pairs', col=LIGHT); v.note(.56, -.056, 690, 210, 'radio: lit scale and five push buttons'); v.note(.62, -.19, 880, 625, 'heater: three slides', col=LIGHT); v.note(1.12, -.11, 900, 570, 'ribs across the far side', col=LIGHT); v.note(.54, .44, 850, 75, 'bright mirror on a stalk')
    S.save()


def cabin2():
    """the rally wedge: a low flat shelf, one deep hood, a plate of switches, and the co-driver's instruments"""
    S = Sheet('1970s-cabin-2', 1200, 690, 'Dashboard of the rally wedge, from the driver\'s seat'); v = View(S, 440, 378, 610); W = 1.25; sky(v, W, 0)
    v.shape([(-.55, .085, 0), (-.40, .16), (-.16, .145), (.3, .13), (.72, .145), (1.0, .165), (W, .11, 0), (W, 0, 0), (-.55, 0, 0)], S.gradient([(0, '#f4f2ea'), (1, '#a9a69c')]), '#77776f')
    v.shape([(-.72, .62, 0), (-.72, 0, 0), (-.60, .05, .02), (-.55, .06, .02), (-.18, .62, 0)], '#e1ded4', INK); v.line([(-.55, .06, 0), (-.18, .62, 0)], BLACK, 7); v.line([(-.69, -.05, 0), (-.63, .12), (-.33, .62, 0)], '#3f4549', 24); v.line([(-.697, -.05, 0), (-.637, .12), (-.337, .62, 0)], '#7b848a', 5)
    v.shape([(-.72, .62, 0), (W, .62, 0), (W, .50, 0), (.35, .535), (-.24, .52, 0)], '#cfccc2', INK); v.line([(-.28, .545, 0), (W, .548, 0)], '#3f4549', 22); v.line([(-.28, .552, 0), (W, .555, 0)], '#7b848a', 5)
    v.shape([(-.72, .0, 0), (W, .0, 0), (W, -.53, 0), (-.72, -.53, 0)], S.gradient([(0, '#2b2d30'), (1, '#121314')]))
    v.shape([(-.66, .0, .02), (-.62, .058, .02), (-.3, .072), (.35, .075), (W, .062, 0), (W, -.006, 0), (-.66, -.01, .02)], S.gradient([(0, '#56595b'), (.5, '#35383a'), (1, '#1a1c1d')]), INK, 2)
    # face: one flat black plate with visible screws
    v.shape([(-.62, -.012, .01), (W, -.012, 0), (W, -.175, 0), (-.62, -.175, .01)], '#1a1c1e', '#4b5359', 1.5)
    v.shape([(-.285, -.165, .02), (-.285, .055, .05), (-.20, .112, .06), (.20, .112, .06), (.285, .055, .05), (.285, -.165, .02)], S.gradient([(0, '#5b5e60'), (.35, '#3a3d3f'), (1, '#1f2122')]), INK, 2); v.shape([(-.262, -.155, .02), (-.262, .045, .045), (-.19, .088, .05), (.19, .088, .05), (.262, .045, .045), (.262, -.155, .02)], '#0d0f10', '#000', 2)
    v.dial(-.075, -.012, .072, hand='#e8862c', to=.42, ring='#2f353a', n=8); v.dial(.085, -.006, .060, hand='#e8862c', to=.28, ring='#2f353a', n=7)
    for x, z, t in ((-.200, .012, .6), (-.200, -.058, .5), (.198, .012, .7), (.198, -.058, .55)): v.dial(x, z, .027, hand='#e8862c', to=t, ring='#2f353a', n=3)
    # switches
    v.box(.315, -.165, .665, -.022, '#8f979c', .008, '#22282d', 2)
    for x in (.327, .653):
        for z in (-.034, -.153): v.circle(x, z, .005, '#d5dadd', '#3d454b', 1)
    for i in range(6): toggle(v, .362 + i * .051, -.065, up=i % 3 != 1); v.box(.345 + i * .051, -.103, .379 + i * .051, -.091, '#15181b', .002)
    for i, c in enumerate(('#c0301c', '#2f8f4e', '#d9a02a', '#2c66a8')): v.circle(.365 + i * .045, -.133, .011, c, '#22282d', 2.5); v.circle(.362 + i * .045, -.129, .003, '#ffffff')
    v.box(.555, -.155, .642, -.113, '#b32a1c', .005, '#3a0f0a', 2); v.line([(.565, -.134, 0), (.632, -.134, 0)], '#7c1a10', 3)
    # the far side: distance counters, two stopwatches, a lamp on a bendy stalk
    v.box(.715, -.150, .935, -.030, '#15181a', .008, '#8b9399', 2); counter(v, .732, -.060, '4187'); counter(v, .732, -.118, '0632'); v.knob(.895, -.060, .013); v.knob(.895, -.118, .013)
    for x in (1.0, 1.10): v.circle(x, -.092, .040, '#d5dadd', '#4c555c', 1.5); v.circle(x, -.092, .033, '#f1eee2', '#4c555c', 1); [v.line([(x + .031 * math.cos(a), -.092 + .031 * math.sin(a), 0), (x + .025 * math.cos(a), -.092 + .025 * math.sin(a), 0)], INK, 1.3) for a in [i * math.pi / 6 for i in range(12)]]; v.line([(x, -.092, 0), (x + .010, -.068, 0)], '#c2331f', 2); v.box(x - .006, -.053, x + .006, -.040, '#8b9399', .002)
    v.line([(1.185, -.05, 0), (1.17, .06), (1.11, .12), (1.05, .10, 0)], '#15181b', 7); v.shape([(1.06, .125, .01), (1.00, .095, .01), (1.01, .065, .01), (1.075, .088, .01)], '#1b1e20', '#8b9399', 1.5)
    # below: bare painted floor tunnel, lever, fire bottle, door without a lining
    v.shape([(.34, -.235, .02), (.62, -.235, .02), (.70, -.50, 0), (.26, -.50, 0)], S.gradient([(0, '#45484a'), (1, '#1d1f20')]), INK); v.shape([(.405, -.50, 0), (.43, -.37, .03), (.53, -.37, .03), (.555, -.50, 0)], '#111314'); v.line([(.48, -.38, 0), (.475, -.245, 0)], '#d5dadd', 9); v.circle(.475, -.225, .027, '#a9aeb1', '#3d454b', 1.5); v.circle(.467, -.215, .008, '#f4f6f7')
    v.shape([(-.72, -.03, 0), (-.655, -.04, .02), (-.64, -.50, 0), (-.72, -.50, 0)], '#e1ded4', INK); v.line([(-.70, -.20, 0), (-.668, -.235), (-.668, -.30), (-.70, -.33, 0)], '#15181b', 9)
    v.shape([(.80, -.215, .02), (1.20, -.215, .02), (1.20, -.245, .02), (.80, -.245, .02)], '#c9ced2', '#4c555c'); v.box(.80, -.40, 1.16, -.30, '#b32a1c', .045, '#3a0f0a', 2); v.box(.93, -.405, .965, -.295, '#2b3034', .004); v.box(1.06, -.405, 1.095, -.295, '#2b3034', .004)
    for a in (-28, 90, 208):
        c, n = math.cos(math.radians(a)), math.sin(math.radians(a)); q = lambda r, w: (r * c - w * n, -.15 + r * n + w * c); v.shape([(*q(.04, -.019), .003), (*q(.170, -.015), .003), (*q(.170, .015), .003), (*q(.04, .019), .003)], '#33383c', '#0c0e0f', 1.5); [v.circle(*q(r, 0), .0075, '#0c0e0f', '#6b7277', 1.2) for r in (.085, .112, .139)]
    v.rim(0, -.15, .176, .016, '#2d2e30'); v.box(-.010, .010, .010, .042, '#e2b32c', .002); v.circle(0, -.15, .050, '#25292c', '#0c0e0f', 2); v.circle(0, -.15, .030, '#3a3f43', '#6b7277', 1.5); [v.circle(.040 * math.cos(i * math.pi / 3), -.15 + .040 * math.sin(i * math.pi / 3), .0045, '#c9ced2') for i in range(6)]
    v.box(.28, .37, .54, .445, '#9fb3bf', .016, '#15181b', 8); v.line([(.41, .45, 0), (.41, .525, 0)], BLACK, 7); v.line([(-.10, .14, 0), (.55, .165, 0)], BLACK, 5)
    v.note(0, .10, 290, 130, 'one deep hood'); v.note(-.63, .125, 15, 150, 'roll cage,\npainted'); v.note(.49, -.08, 560, 185, 'switches on a bare metal plate'); v.note(.79, -.050, 780, 245, 'distance counters'); v.note(1.0, -.06, 975, 282, 'stopwatches'); v.note(1.172, .05, 1080, 120, 'map lamp\non a stalk'); v.note(-.665, -.27, 75, 590, 'strap to close\nthe bare door', col=LIGHT); v.note(.0, -.325, 290, 670, 'suede rim, 35 cm', col=LIGHT)
    S.save()


# ---------------------------------------------------------------- details

def details():
    S = Sheet('1970s-details', 1200, 1250, 'Details of the seventies: lamps, bumpers in section, window frames and wheels')
    def head(y, t): S.text(30, y, t, 26, INK, 'start', True)
    head(44, 'Lamps'); v = View(S, 30, 300, 620)
    v.box(0, .02, .40, .36, RUST, .01); v.box(.05, .06, .35, .32, '#14171a', .045, '#dfe3e6', 6); v.lamp(.20, .19, .095); S.text(154, 330, 'round glass in a square box', 20, SOFT, 'middle')
    v = View(S, 320, 300, 620); v.box(0, .02, .58, .36, CREAM, .01); v.box(.03, .10, .55, .28, '#121517', .012, '#54595b', 2); v.box(.045, .115, .38, .265, CLEAR, .014, '#5d6971', 3)
    for i in range(1, 11): v.line([(.045 + i * .0305, .122, 0), (.045 + i * .0305, .258, 0)], '#9db0ba', 1.5)
    v.circle(.21, .19, .032, '#fdfbf0'); lens(v, .395, .115, .535, .265, AMBER, 5); S.text(500, 330, 'broad lamp with fine ribs, amber beside it', 20, SOFT, 'middle')
    v = View(S, 730, 300, 620); v.box(0, .02, .72, .36, RUST, .01); v.box(.03, .09, .69, .29, '#14171a', .03, '#dfe3e6', 4)
    for i, c in enumerate((LENS, LENS, AMBER, CLEAR)): x = .05 + i * .155; lens(v, x, .11, x + .145, .27, c, 6)
    S.text(953, 330, 'tail lamp: flat blocks in a sunken frame', 20, SOFT, 'middle')
    head(405, 'Bumpers, cut through (outside is on the left)')
    def cut(d, w, c, e='#3d454b'): S.raw(f'<path d="{d}" fill="none" stroke="{e}" stroke-width="{w + 3}" stroke-linejoin="round"/><path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linejoin="round"/>')
    body = lambda x: cut(f'M{x + 232} 430 C{x + 205} 470 {x + 196} 500 {x + 198} 530 L{x + 206} 640', 8, '#9c4410')
    body(40); cut('M150 500 C108 505 98 530 98 556 C98 582 108 602 150 606', 7, '#e6eaec'); S.raw('<rect x="152" y="542" width="92" height="22" fill="#4c555c"/>'); S.text(165, 685, 'about 1970: a thin\nbright blade, close in', 20, SOFT, 'middle')
    body(430); S.raw('<rect x="470" y="498" width="62" height="112" rx="8" fill="#e6eaec" stroke="#3d454b" stroke-width="2.5"/><rect x="482" y="510" width="38" height="88" rx="4" fill="#fbfaf7" stroke="#3d454b" stroke-width="2"/><rect x="452" y="532" width="20" height="44" rx="7" fill="#24272a"/><rect x="532" y="538" width="62" height="32" rx="3" fill="#aab3b9" stroke="#3d454b" stroke-width="2"/><rect x="594" y="544" width="60" height="20" fill="#4c555c"/><path d="M536 502 L622 500 M536 606 L628 606" stroke="#24272a" stroke-width="6" stroke-dasharray="10 5"/>'); S.text(560, 685, 'from 1973, United States: a beam\non shock absorbers, with a rubber strip', 20, SOFT, 'middle')
    body(850); S.raw('<path d="M1046 640 C960 648 930 630 926 590 L926 530 C930 506 960 500 1044 504 L1044 516 C975 512 942 518 940 536 L940 588 C944 618 970 634 1046 627 Z" fill="#33383c" stroke="#101214" stroke-width="2"/><path d="M945 560 L1046 560" stroke="#4c555c" stroke-width="12"/>'); S.text(1000, 685, 'late in the decade: a grained\nplastic shell in dark grey', 20, SOFT, 'middle')
    head(765, 'Window edges')
    v = View(S, 40, 920, 620); v.box(0, 0, .52, .19, S.gradient([(0, '#7d919d'), (1, '#3b4a54')]), 0); v.box(0, 0, .52, .035, RUST, 0); v.line([(0, .037, 0), (.52, .037, 0)], '#3d454b', 9); v.line([(0, .037, 0), (.52, .037, 0)], '#eef1f2', 6); v.line([(.29, .04, 0), (.31, .19, 0)], '#3d454b', 9); v.line([(.29, .04, 0), (.31, .19, 0)], '#eef1f2', 6); S.text(201, 950, 'hardtop: two panes meet at a\nthin bright edge, no frame', 20, SOFT, 'middle')
    v = View(S, 440, 920, 620); v.box(0, 0, .52, .19, S.gradient([(0, '#7d919d'), (1, '#3b4a54')]), 0); v.box(0, 0, .52, .035, CREAM, 0); v.line([(0, .039, 0), (.52, .039, 0)], '#15181b', 11); v.shape([(.23, .03, 0), (.25, .19, 0), (.32, .19, 0), (.30, .03, 0)], '#202427'); v.line([(.265, .036, 0), (.285, .19, 0)], '#05070a', 2.5); S.text(601, 950, 'from about the middle of the\ndecade: dull black frames', 20, SOFT, 'middle')
    v = View(S, 840, 920, 620); v.box(0, 0, .52, .19, RUST, 0); v.shape([(0, .035, 0), (.20, .035, .03), (.28, .19, 0), (0, .19, 0)], S.gradient([(0, '#7d919d'), (1, '#3b4a54')]), '#eef1f2', 5); v.box(.285, .035, .50, .175, '#1a1d1f', .012, '#3d1a06', 2)
    for i in range(6): v.line([(.298, .055 + i * .021, 0), (.487, .055 + i * .021, 0)], '#596168', 4)
    S.text(1001, 950, 'slats beside the rear seat\nor the engine', 20, SOFT, 'middle')
    head(1035, 'Wheels'); v = View(S, 0, 1215, 180)
    for x, a, t in ((.50, (.335, .200, 'slots', 7, '#aeb4b8'), 'Muscle coupe:\n15 inch steel,\nseven slots,\nbright outer ring'), (2.10, (.3125, .205, 'five', 8, '#8f969b'), 'Rally wedge:\n15 inch cast,\neight flat arms,\nlow tyre'), (3.72, (.285, .165, 'steel', 10, '#b8bfc4'), 'Hatch: 13 inch\npressed steel\nwith a tall tyre'), (5.18, (.31, .180, 'cap', None, '#b8bfc4'), 'Saloon:\n14 inch with\na bright cap')):
        v.wheel(x, a[0], a[1], a[2], n=a[3], metal=a[4]); v.S.text(*v.p(x + .40, .50), t, 19, SOFT)
        if 'Muscle' in t: v.circle(x, a[0], .192, 'none', '#f7f9fa', 5)
    S.save()


if __name__ == '__main__':
    for f in (side, side2, ends, cabin, cabin2, details): f()
