"""The drawings of the first chapter. python3 principles.py draws them again."""
from pen import *


def coupe(v, paint='silver', label=False):
    """a plain two-door car, made up for this book, that belongs to no decade"""
    wb, o, R = 2.62, .80, .33; f, r = o, o + wb
    B = v.body([(.03, .30, .05), (0, .52), (.05, .70, .07), (.55, .80), (1.15, .875), (1.56, .915, .03), (2.14, 1.285), (2.55, 1.345), (3.00, 1.30), (3.62, .985, .05), (4.10, .955), (4.24, .93, .04), (4.30, .66), (4.26, .36, .06), (3.9, .235, .05), (1.25, .20, .03), (.55, .22, .05)], paint)
    for d in (f, r): v.wheel(d, R, .215, 'multi', .385, '#4a545b')
    v.glass([(1.79, .925, .03), (2.20, 1.225, .06), (2.55, 1.275), (2.92, 1.235, .08), (3.27, 1.03, .04), (3.20, .955, .03)], 'black', 5)
    v.line([(2.74, .93, 0), (2.82, 1.27, 0)], BLACK, 8)
    v.seam([(1.70, .92, 0), (1.66, .60), (1.68, .32, .04), (2.72, .32, .05), (2.84, .55), (2.80, .94, 0)]); v.crease([(.95, .76, 0), (2.2, .765), (3.9, .80, 0)], B)
    v.chrome([(2.58, .825, .008), (2.74, .828, .008), (2.74, .848, .008), (2.58, .845, .008)])
    v.shape([(.07, .60, .02), (.34, .66, .03), (.30, .73, .03), (.08, .69, .02)], '#dfe7eb', '#4a545b'); v.shape([(4.10, .78, .02), (4.29, .77, .01), (4.28, .88, .02), (4.12, .89, .02)], '#a3201a', '#541410')
    return f, r, R


def proportions():
    S = Sheet('proportions', 1200, 760, 'Side view of a car with the measures that matter most'); v = View(S, 130, 560, 215); v.ground(-.4, 4.75); v.shade(.1, 4.25); f, r, R = coupe(v); D = 2 * R
    for i in range(3): v.circle(f + R + (i + .5) * (r - f - 2 * R) / 2.97, R, R * .985, '#c2331f22', RED, 1.6)
    v.text((f + r) / 2, .70, '3 wheels fit between the wheels', 20, RED, 'middle', True)
    v.dim(f, r, -.16, 'wheelbase', up=False); v.dim(0, f, -.16, 'front overhang', up=False); v.dim(r, 4.30, -.16, 'rear overhang', up=False)
    v.guide([(f, 0, 0), (f, 1.52, 0)]); v.guide([(1.56, .91, 0), (1.56, 1.52, 0)]); v.dim(f, 1.56, 1.48, 'axle to screen', BLUE)
    v.guide([(1.56, .915, 0), (2.25, .915, 0)], BLUE); v.angle(1.56, .915, 0, 32, .50, '', BLUE); v.note(2.02, 1.0, 560, 120, 'lean of the windscreen', col=BLUE)
    v.dimv(4.55, .945, 1.275, 'glass', GREEN); v.dimv(4.55, .22, .945, 'door', GREEN); v.guide([(3.3, .945, 0), (4.6, .945, 0)], GREEN); v.guide([(2.6, 1.275, 0), (4.6, 1.275, 0)], GREEN); v.guide([(3.4, .22, 0), (4.6, .22, 0)], GREEN)
    v.note(.58, .808, 60, 250, 'bonnet'); v.note(3.9, .965, 1010, 200, 'tail'); v.note(1.9, .22, 500, 700, 'sill'); v.note(3.2, 1.18, 860, 150, 'rear pillar'); S.save()


def lean():
    S = Sheet('lean', 1200, 600, 'Cross-sections of a car body, seen from ahead: three ways the side glass can lean')
    def car(x, name, half, belt, roof, top, low, words, mood):
        v = View(S, x, 470, 172); v.ground(-1.05, 1.05); out = [(half - .10, .22, .05), (half - .01, .48), (half, .66), (half - .05, .86, .05), (belt, .93, .02), (roof, top - .10, .06), (roof - .16, top - .02), (0, top)]; full = out + [(-a, *r) for a, *r in reversed(out[:-1])]
        for y in (half - .11, -half + .11): v.box(y - .095, 0, y + .095, .62, RUBBER, .03)
        v.body(full, 'silver'); g = [(belt - .035, .955, .01), (roof - .005, top - .13, .02), (0, top - .10), (-roof + .005, top - .13, .02), (-belt + .035, .955, .01)]; v.glass(g, 'black', 4)
        a = math.degrees(math.atan2(belt - roof, top - .10 - .93)); v.guide([(belt, .93, 0), (belt, 1.52, 0)], BLUE); v.line([(belt, .93, 0), (roof - (belt - roof) * .25, top + .02, 0)], BLUE, 2.4); v.text(belt + .05, top + .04, f'{a:.0f}°', 24, BLUE, 'start', True); S.text(x, 52, name, 24, INK, 'middle', True); S.text(x, 525, words, 19, mood, 'middle')
    car(200, 'Upright', .83, .73, .655, 1.40, 0, 'Old cars and hatches:\ntall glass, straight pillars', SOFT); car(600, 'Leaning', .90, .76, .595, 1.33, 0, 'Most coupes:\nthe glass sits inside the shoulder', SOFT); car(1000, 'Tucked in', .97, .73, .625, 1.19, 0, 'Low sports cars:\nwide shoulders, small cabin', SOFT); S.save()


def plan():
    S = Sheet('plan', 1200, 560, 'Two cars seen from above: one with square ends, one whose ends curve in')
    for x, name, out, cab, c in ((60, 'A brick: ends square, glass flat', [(0, .84, .04), (4.3, .84, .04)], [(1.55, .66, .03), (3.65, .66, .03)], RED), (640, 'A car: ends and glass curve in', [(0, .30), (.10, .58), (.42, .78), (.85, .86), (2.1, .85), (3.4, .88), (4.0, .80), (4.24, .60), (4.3, .30)], [(1.50, .20), (1.72, .62, .06), (2.5, .68), (3.2, .60), (3.62, .44, .08), (3.70, .15)], GREEN)):
        v = View(S, x, 270, 117); w = lambda q: q + [(a, -b, *r) for a, b, *r in reversed(q)]
        for d in (.80, 3.42):
            for e in (1, -1): v.box(d - .33, e * .80 - .10, d + .33, e * .80 + .10, RUBBER, .03)
        v.body(w(out), 'silver'); i = w(cab); v.glass(i, 'black', 4); ro = [((a - 2.6) * .74 + 2.66, b * .86, *r) for a, b, *r in i]; v.shape(ro, '#c6cbcf', '#5d666d')
        S.text(x + 250, 60, name, 24, c, 'middle', True)
    S.text(310, 470, 'From the front corner the whole\nlong side shows, and it looks heavy.', 20, SOFT, 'middle'); S.text(890, 470, 'The corners are 20 to 35 cm further back\nthan the middle, so it looks shorter and lighter.', 20, SOFT, 'middle'); S.save()


def layouts():
    S = Sheet('layouts', 1200, 820, 'Four outlines: where the engine sits decides where the cabin sits')
    def car(x, y, name, words, pts, glass, f, r, R, eng, L):
        v = View(S, x, y, 112); v.ground(-.2, L + .2); v.body(pts, 'silver')
        for d in (f, r): v.wheel(d, R, R * .64, 'multi', R * 1.15)
        v.glass(glass, 'black', 4); v.box(*eng, '#c2331f', .03); S.o[-1] = S.o[-1].replace('opacity="1"', 'opacity=".82"'); S.text(x, y + 42, name, 21, INK, 'start', True); S.text(x, y + 70, words, 19, SOFT)
    car(50, 230, 'Engine in front, driving the rear wheels', 'Long from axle to screen. The cabin sits back.', [(.02, .34, .05), (0, .62), (.08, .76, .06), (.9, .90), (1.95, .965, .02), (2.50, 1.28), (2.85, 1.33), (3.4, 1.27), (4.0, 1.0, .05), (4.55, .93, .04), (4.6, .6), (4.5, .34, .06), (1.3, .24, .03)], [(2.16, .98, .03), (2.54, 1.22, .05), (2.9, 1.27), (3.3, 1.22, .07), (3.62, 1.04, .05), (3.5, .98, .02)], .85, 3.55, .34, (.72, .42, 1.55, .80), 4.6)
    car(650, 230, 'Engine across the front, driving the front wheels', 'Short from axle to screen. A tall box of a cabin.', [(.02, .32, .05), (0, .60), (.06, .82, .05), (.85, .95), (1.02, .965, .02), (1.62, 1.40, .10), (2.3, 1.45), (3.2, 1.40, .06), (3.66, .95, .05), (3.72, .6), (3.66, .34, .06), (1.2, .24, .03)], [(1.24, .985, .03), (1.70, 1.34, .05), (2.9, 1.34, .06), (3.16, 1.02, .05), (3.0, .97, .03)], .78, 3.18, .30, (.45, .45, .98, .84), 3.72)
    car(50, 590, 'Engine behind the seats', 'The cabin moves forward. The tail is high and short.', [(.06, .22, .03), (0, .42), (.10, .52, .04), (.9, .74), (1.38, .86), (2.15, 1.13), (2.5, 1.16), (3.0, 1.10), (3.9, .93), (4.38, .90, .03), (4.42, .6), (4.3, .28, .06), (1.5, .15, .03), (.5, .15, .03)], [(1.72, .86, .03), (2.22, 1.07, .05), (2.55, 1.10), (2.80, 1.05, .05), (2.92, .90, .03)], 1.05, 3.65, .34, (2.88, .36, 3.52, .82), 4.42)
    car(650, 590, 'Engine behind the rear wheels', 'Hardly any bonnet. The roof runs down over the engine.', [(.03, .34, .06), (0, .55), (.15, .74), (.62, .88), (.80, .95, .02), (1.22, 1.33, .10), (1.85, 1.41), (2.5, 1.32), (3.0, 1.0), (3.25, .70), (3.28, .5), (3.2, .34, .06), (1.0, .26, .03)], [(.98, .96, .03), (1.30, 1.28, .07), (1.9, 1.33), (2.3, 1.27, .07), (2.48, 1.02, .06), (2.3, .95, .03)], .66, 2.60, .28, (2.72, .38, 3.18, .74), 3.3)
    S.text(50, 745, 'Red: the engine. Get this right first. A cabin in the wrong place cannot be saved by detail.', 21, INK); S.save()


def sections():
    """window, lamp, wheel opening and grille, cut through"""
    S = Sheet('sections', 1200, 1000, 'Cuts through a window, a headlamp, a wheel opening and a grille, wrong and right')
    def pane(x, y, t, good): S.raw(f'<rect x="{x}" y="{y}" width="270" height="290" rx="10" fill="#fff" stroke="{GREEN if good else RED}" stroke-width="2.5"/>'); S.text(x + 135, y + 322, t, 19, GREEN if good else RED, 'middle')
    def sheet(d, w=11, c='#8b9399'): S.raw(f'<path d="{d}" fill="none" stroke="#3d454b" stroke-width="{w + 3}" stroke-linejoin="round"/><path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linejoin="round"/>')
    def glass(d, w=6): S.raw(f'<path d="{d}" fill="none" stroke="#274a5e" stroke-width="{w + 2}"/><path d="{d}" fill="none" stroke="#8fc0d8" stroke-width="{w}"/>')
    for i, (n, yy) in enumerate((('A window', 70), ('A headlamp', 560))):
        S.text(30, yy - 22, n, 26, INK, 'start', True); S.text(630, yy - 22, ('The edge of a wheel opening', 'A grille')[i], 26, INK, 'start', True)
    # window
    pane(30, 70, 'dark paint on one smooth shell', False); sheet('M150 95 C190 160 205 250 205 335'); S.raw('<path d="M156 102 C190 165 200 210 203 268" stroke="#0f1315" stroke-width="5" fill="none"/>')
    pane(310, 70, 'a pane set 7 mm into a hole', True); sheet('M425 95 L441 122 L417 130'); sheet('M455 285 L484 270 L485 335'); glass('M428 130 C452 180 464 230 468 282'); S.raw('<rect x="330" y="285" width="68" height="45" rx="14" fill="#8a5a3a"/>'); S.text(330, 270, 'cabin', 17, SOFT)
    # arch
    pane(630, 70, 'cut into the fender\'s round top', False); sheet('M655 150 C740 105 790 130 803 205'); S.raw('<rect x="716" y="222" width="76" height="118" rx="14" fill="#24272a"/>'); S.text(812, 170, 'gapes', 17, RED)
    pane(910, 70, '5 cm of flat side above it,\nthen folded inwards', True); sheet('M935 118 C1030 100 1085 104 1092 150 L1094 196 L1068 203'); S.raw('<rect x="1000" y="222" width="76" height="118" rx="14" fill="#24272a"/>'); S.raw(f'<line x1="1118" y1="128" x2="1118" y2="196" stroke="{GREEN}" stroke-width="2.5"/>'); S.text(1126, 168, '5 cm', 17, GREEN)
    # lamp
    pane(30, 560, 'a white disc stuck on', False); sheet('M215 585 C160 640 150 760 160 825'); S.raw('<rect x="132" y="650" width="14" height="104" rx="4" fill="#fff" stroke="#3d454b" stroke-width="2"/>')
    pane(310, 560, 'glass, bulb, mirror bowl, dark well', True); sheet('M500 585 C452 610 440 622 436 640 L545 640 L545 765 L436 765 C436 785 440 805 446 825'); S.raw('<path d="M450 652 C530 655 530 750 450 753" fill="none" stroke="#9aa6ae" stroke-width="7"/><circle cx="484" cy="702" r="9" fill="#f5c84a" stroke="#8a6a10" stroke-width="1.5"/>'); glass('M440 650 C412 672 412 733 440 755'); S.raw('<circle cx="441" cy="646" r="7" fill="#e6eaec" stroke="#3d454b" stroke-width="2"/><circle cx="441" cy="759" r="7" fill="#e6eaec" stroke="#3d454b" stroke-width="2"/>')
    # grille
    pane(630, 560, 'bars drawn on the paint', False); sheet('M770 585 C752 660 752 750 765 825')
    for k in range(6): S.raw(f'<rect x="742" y="{640 + k * 24}" width="10" height="9" fill="#1d2328"/>')
    pane(910, 560, 'bars over a black hole 5 cm deep', True); sheet('M1040 585 L1028 632 L1096 636 L1096 786 L1028 790 L1040 825'); S.raw('<rect x="1080" y="644" width="9" height="134" fill="#0c0e0f"/>')
    for k in range(6): S.raw(f'<rect x="1032" y="{650 + k * 23}" width="22" height="9" rx="4" fill="#e6eaec" stroke="#3d454b" stroke-width="2"/>')
    S.text(30, 965, 'Each cut runs from the outside on the left to the inside on the right, except the wheel opening, which is seen from ahead.', 19, SOFT); S.save()


def gaps():
    S = Sheet('gaps', 1200, 560, 'The tail of a car twice: with panel gaps that stop and miss each other, and with gaps that follow real panels')
    for x, good in ((300, False), (900, True)):
        v = View(S, x, 400, 250); v.ground(-1.1, 1.1)
        for e in (1, -1): v.box(e * .74 - .11, 0, e * .74 + .11, .5, RUBBER, .03)
        o = [(.84, .30, .06), (.91, .52), (.90, .78), (.84, .93, .05), (.66, 1.0), (.50, 1.28, .09), (0, 1.33)]; v.body(o + [(-a, *r) for a, *r in reversed(o[:-1])], 'silver'); v.glass([(.57, 1.02, .04), (.45, 1.24, .06), (0, 1.27), (-.45, 1.24, .06), (-.57, 1.02, .04)], 'black', 4)
        v.shape([(.50, .74, .02), (.86, .72, .03), (.84, .86, .03), (.50, .87, .02)], '#a3201a', '#541410', sym=True); v.box(-.17, .60, .17, .69, '#e6e6e0', .01, '#5d666d')
        if good: v.seam([(.60, 1.0, 0), (.56, .93, .03), (.48, .90, .03), (.48, .74, .03), (.46, .56, .04), (0, .55)], sym=True); v.seam([(.47, .66, 0), (.70, .66), (.905, .64, 0)], sym=True)
        else:
            for q in ([(.60, .98, 0), (.64, .93, 0)], [(.43, .90, 0), (.43, .58, 0)], [(.38, .52, 0), (0, .52, 0)], [(.52, .67, 0), (.80, .65, 0)], [(.55, .62, 0), (.74, .61, 0)]): v.line(q, '#000', 5, sym=True)
        S.text(x, 40, 'Right' if good else 'Wrong', 26, GREEN if good else RED, 'middle', True); S.text(x, 455, ('Every gap is the edge of a panel that opens or comes off.\nIt runs on to another gap, a lamp, a window or a wheel.\nAbout 4 mm wide, darker than the paint, never black.' if good else 'Lines that stop in the middle of a panel.\nCorners that miss each other. Two lines side by side.\nThick and black, as if drawn with a pen.'), 20, SOFT, 'middle')
    S.save()


def cabin():
    S = Sheet('cabin', 1200, 720, 'Driver\'s view of a plain dashboard with its zones'); v = View(S, 430, 470, 620); W = 1.24
    v.box(-.70, -.40, W, .62, '#d8e3ea', 0); v.shape([(-.70, .62, 0), (-.70, .30, 0), (-.56, .03, 0), (-.50, .03, 0), (-.36, .62, 0)], '#4a4f54', INK)                # pillar
    v.shape([(-.70, .03, .01), (-.35, .055), (0, .085), (.35, .06), (W, .05, 0), (W, -.40, 0), (-.70, -.40, 0)], S.gradient([(0, '#6b7177'), (.25, '#4a4f54'), (1, '#1f2326')]), INK, 2)
    v.shape([(-.24, .01, .04), (-.20, .11, .05), (0, .125), (.20, .11, .05), (.24, .01, .04)], '#3a3f44', INK); v.shape([(-.215, -.10, .03), (-.19, .085, .05), (0, .098), (.19, .085, .05), (.215, -.10, .03)], '#14171a', INK)
    v.dial(-.10, .005, .072, to=.3); v.dial(.10, .005, .072, to=.45); v.vent(-.44, -.04, -.30, .02); v.vent(.33, -.03, .47, .03); v.vent(.49, -.03, .63, .03)
    v.box(.33, -.13, .63, -.055, '#14171a', .01, '#8b9399', 2); v.knob(.36, -.092, .018); v.knob(.60, -.092, .018); v.box(.40, -.11, .56, -.075, '#e0963a', .004)
    for i in range(3): v.knob(.38 + i * .10, -.19, .024)
    v.box(.72, -.17, 1.18, -.03, '#565c62', .015, '#15181b', 2.5); v.box(.91, -.055, .99, -.04, '#c9ced2', .005)
    v.rim(0, -.15, .19, .0155); v.shape([(-.18, -.16, .01), (-.06, -.11, .02), (.06, -.11, .02), (.18, -.16, .01), (.06, -.20, .03), (.02, -.335, .01), (-.02, -.335, .01), (-.06, -.20, .03)], '#2b3034', '#0c0e0f'); v.circle(0, -.155, .055, '#3a3f44', '#0c0e0f')
    v.box(.28, .40, .62, .50, '#9fb3bf', .02, '#15181b', 6)
    v.note(0, .115, 300, 60, 'hood: keeps the sun off the dials'); v.note(-.10, .05, 215, 210, 'dials: seen through the\ntop half of the wheel'); v.note(-.60, .25, 20, 40, 'pillar: real thickness'); v.note(.45, .03, 780, 290, 'vents: blades in a deep box'); v.note(.60, -.15, 850, 660, 'middle: radio, then heater', col=LIGHT)
    v.note(1.0, .055, 940, 370, 'top: dull, so it throws\nno glare on the glass'); v.note(.95, -.17, 850, 615, 'glovebox: closed gap all round', col=LIGHT); v.note(.5, .50, 760, 70, 'mirror: 15 to 25° right of the eye'); v.note(.10, -.315, 540, 700, 'wheel: 36 to 40 cm across', col=LIGHT); S.save()


if __name__ == '__main__':
    for f in (proportions, lean, plan, layouts, sections, gaps, cabin): f()
