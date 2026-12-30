"""Turns the scattered layers into game textures, and makes soil, rock and sand. python3 bake.py INDIR OUT.js [preview.png]
Run cliff.py, slope.py and then meadow.py afterwards: they add the cliff, the steep bank of earth and the hillside of grass. Order: turf, forest floor, gravel, soil, rock, sand. Every layer: colour (square root of light) and height, tileable."""
import sys, io, base64, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates
src, out = sys.argv[1:3]; N = 1024; rng = np.random.default_rng(5); B = lambda a, s: gf(a, s, mode='wrap')
def scattered(n):
    c = np.asarray(Image.open(f'{src}/{n}-c.png').convert('RGBA'), np.float32) / 255; h = np.asarray(Image.open(f'{src}/{n}-h.png').convert('RGB'), np.float32); cover = (c[..., 3] > .5).astype(np.float32)
    z = np.where(cover > 0, (np.round(h[..., 0]) + h[..., 1] / 255) / 255 / 8 - .05, -.012); return c[..., :3] ** 2, z, cover
half = lambda a: a.reshape(N, 2, N, 2, *a.shape[2:]).mean((1, 3))
def fbm(f0, oct=7, gain=.5, seed=0, stretch=(1, 1)):                      # tileable, 0..1
    r = np.random.default_rng(seed); t = np.zeros((N, N), np.float32); a = 1; y, x = np.mgrid[0:N, 0:N] / N
    for o in range(oct):
        fy, fx = max(1, int(f0 * stretch[0]) << o), max(1, int(f0 * stretch[1]) << o)
        if max(fy, fx) > N // 2: break
        t += a * map_coordinates(r.random((fy, fx)), [y * fy, x * fx], order=3, mode='grid-wrap').astype(np.float32); a *= gain
    t -= t.mean(); return np.clip(.5 + t / (5 * t.std()), 0, 1)
def cells(n, seed):                                                          # distance to the nearest crack between n x n broken plates, and a number for each plate
    r = np.random.default_rng(seed); P = r.random((n, n, 2)); W = r.random((n, n)); y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N * n; w = (fbm(4, 6, seed=seed + 1) - .5) * 1.1; v = (fbm(4, 6, seed=seed + 2) - .5) * 1.1; x, y = x + w, y + v; i, j = np.floor(x).astype(int), np.floor(y).astype(int); a = np.full((N, N), 9.); b = a.copy(); q = np.zeros((N, N))
    for p in (-1, 0, 1):
        for s in (-1, 0, 1):
            c = P[(j + s) % n, (i + p) % n]; d = np.hypot(i + p + c[..., 0] - x, j + s + c[..., 1] - y); near = d < a; b = np.where(near, a, np.minimum(b, d)); q = np.where(near, W[(j + s) % n, (i + p) % n], q); a = np.where(near, d, a)
    return b - a, q
def shade(col, z, tile, k=1.):                                             # light lost between blades and stones: how far a point lies below its surroundings
    px = tile / z.shape[0]; o = 0
    for r, w in ((.003, .35), (.009, .4), (.03, .25)): o = o + w * np.clip((B(z, r / px) - z) / r, -.25, 1.2)
    return col * np.clip(1 - k * o, .10, 1.25)[..., None]
L = []; add = lambda c, z, tile, rng_: L.append((c, z, tile, rng_))
soilN = [fbm(f, 8, .62, 20 + f) for f in (3, 9, 40)]; grit = B(rng.standard_normal((N, N)), .7); grit /= grit.std()
soilz = (soilN[0] - .5) * .014 + (soilN[1] - .5) * .012 + (soilN[2] - .5) * .006 + grit * .0006; soilc = np.stack([.205 * (.45 + 1.1 * soilN[1]), .150 * (.45 + 1.1 * soilN[1]), .098 * (.45 + 1.1 * soilN[1])], -1) * (1 + .10 * grit)[..., None]
def over(name, basec, basez, lift=0):
    c, z, m = scattered(name); z = np.where(m > 0, z + lift, -.05); bz, bc = np.kron(basez, np.ones((2, 2))), np.kron(basec, np.ones((2, 2, 1))); top = (z > bz)[..., None]; c = np.where(top, c, bc); z = np.maximum(z, bz); return half(shade(c, z, 1.5)), half(z)
add(*over('turf', soilc * .7, soilz * .5 - .004), 1.5, .07); add(*over('forest', soilc * .55, soilz * .4 - .004), 1.5, .05); add(*over('gravel', soilc * 1.25, soilz * .3 - .010), 1.5, .06); add(*over('pebbles', soilc, soilz), 1.5, .035)
# rock, 3 m: weathered plates with cracks, grain and lichen
d, q = cells(3, 50); d2, q2 = cells(9, 60); big = fbm(2, 8, .55, 70); fine = fbm(24, 6, .7, 71); ridge = 1 - np.abs(2 * fbm(5, 7, .55, 72) - 1); cr = np.exp(-(d / .028) ** 2) * np.clip((fbm(4, 5, seed=76) - .42) * 6, 0, 1); cr2 = np.exp(-(d2 / .05) ** 2) * (fbm(3, 4, seed=73) > .66)
rz = (big - .5) * .11 + (q - .5) * .035 + (q2 - .5) * .010 + (ridge - .5) * .060 + (fine - .5) * .014 + grit * .0007 - cr * .030 - cr2 * .012; t = np.clip(.5 + (ridge - .5) * .5 + (fine - .5) * 1.1 + (q - .5) * .35, 0, 1)[..., None]
rc = (np.array([.150, .140, .128]) * (1 - t) + np.array([.42, .395, .36]) * t) * (1 + .04 * grit)[..., None]; li = np.clip((fbm(9, 7, .6, 74) - .62) * 9, 0, 1)[..., None]; rc = rc * (1 - li * .7) + li * .7 * np.array([.40, .41, .30]) * (.6 + .7 * fine[..., None]); rust = np.clip((fbm(4, 6, .6, 75) - .6) * 5, 0, 1)[..., None]; rc = rc * (1 - rust * .45) + rust * .45 * np.array([.30, .20, .12]); add(shade(rc, rz, 3., .9), rz, 3., .22)
# sand, 1.5 m: wind ripples and grains
y, x = np.mgrid[0:N, 0:N] / N; w = fbm(2, 5, .45, 80) * .55; ph = (y * 11 + w * 5 + np.sin(x * 2 * np.pi) * .3) * 2 * np.pi; rip = np.sin(ph + .55 * np.sin(ph)); g2 = rng.standard_normal((N, N)); g2 = B(g2, .55); g2 /= g2.std(); sz = rip * .0038 * (.35 + fbm(2, 4, seed=81)) + (fbm(3, 7, .55, 82) - .5) * .012 + g2 * .00035
sc = np.array([.50, .385, .235]) * (.86 + .10 * rip + .3 * (fbm(5, 6, seed=83) - .5) + .11 * g2)[..., None]; add(shade(sc, sz, 1.5, .8), sz, 1.5, .03)
lines = []; pics = []; kb = 0
for c, z, tile, r in L:
    c = np.clip(c, 0, 1); z = z - np.median(z); mean = c.mean((0, 1)); low = B(c.mean(-1), N / 7); c = c * (.35 + .65 * low.mean() / low)[..., None]                # even out broad light and dark, which would show as a repeat
    ims = []
    for a, qy in ((np.sqrt(np.clip(c, 0, 1)), 72), (np.repeat(np.clip(.5 + z / r, 0, 1)[..., None], 3, -1), 62)):
        im = Image.fromarray((a * 255 + .5).astype(np.uint8)); f = io.BytesIO(); im.save(f, 'WEBP', quality=qy, method=6); ims.append(base64.b64encode(f.getvalue()).decode()); kb += len(f.getvalue()) / 1024; pics.append(im)
    mean = np.clip(c, 0, 1).mean((0, 1)); lines.append("{tile:%g,range:%g,mean:[%.4f,%.4f,%.4f],c:'%s',h:'%s'}" % (tile, r, *mean, *ims)); print(tile, mean.round(3), [len(i) // 1366 for i in ims])
open(out, 'w').write("/* Close-up ground, made by tools/ground: turf, forest floor, gravel, soil, rock, sand. tile: metres across. range: metres from the lowest to the highest point. */\n(function () {\n  const GroundData = [\n" + ',\n'.join(lines) + "\n];\n  window.GroundData = GroundData;\n})();\n"); print('KB', round(kb))
if len(sys.argv) > 3:
    s = Image.new('RGB', (3 * 640, 2 * 640)); [s.paste(pics[k * 2].resize((640, 640)), (k % 3 * 640, k // 3 * 640)) for k in range(6)]; s.save(sys.argv[3], quality=90)
