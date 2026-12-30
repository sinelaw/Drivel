"""The close-up of a cliff: beds of hard and soft rock, broken into faces. python3 tools/ground/cliff.py js/grounddata.js [preview.png]
It becomes the seventh picture in grounddata.js, or takes the place of the one there. The other six are made by bake.py. Row 0 is the lowest."""
import sys, io, re, base64, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates
N, TILE, RANGE = 1024, 16., 2.4; px = TILE / N; B = lambda a, s: gf(a, s, mode='wrap'); y, x = np.mgrid[0:N, 0:N] / N
def fbm(fy, fx, oct=6, gain=.5, seed=0):                                    # tileable, about -.5..+.5
    r = np.random.default_rng(seed); t = np.zeros((N, N)); a = 1
    for o in range(oct):
        p, q = fy << o, fx << o
        if max(p, q) > N // 2: break
        t += a * map_coordinates(r.random((p, q)), [y * p, x * q], order=3, mode='grid-wrap'); a *= gain
    t -= t.mean(); return np.clip(t / (4 * t.std()), -.6, .6)
def facets(nx, ny, seed, tall, tilt, k, wx, wy):                              # broken faces: every piece is a tilted plane, and the one that stands out most shows
    q = np.random.default_rng(seed); P = q.random((ny, nx, 2)); H = q.random((ny, nx)) ** 1.3 * tall; T = q.normal(0, tilt, (ny, nx, 2)); T[..., 1] -= tilt * .55; u, v = (x + wx) * nx, (y + wy) * ny; a, b = np.floor(u).astype(int), np.floor(v).astype(int); top = np.full((N, N), -99.); who = np.zeros((N, N), int)
    for s in (-1, 0, 1):
        for t in (-1, 0, 1):
            m, n = (b + s) % ny, (a + t) % nx; dx, dy = (u - a - t - P[m, n, 0]) * TILE / nx, (v - b - s - P[m, n, 1]) * TILE / ny; h = H[m, n] + T[m, n, 0] * dx + T[m, n, 1] * dy - k * ((dx * nx / TILE) ** 2 + (dy * ny / TILE) ** 2); q2 = h > top; top = np.where(q2, h, top); who = np.where(q2, m * nx + n, who)
    return top - top.mean(), who
r = np.random.default_rng(11)
w1, w2 = fbm(3, 3, 7, .55, 1), fbm(3, 3, 7, .55, 2); sag = fbm(1, 2, 4, .5, 3) * .055
A, ia = facets(5, 7, 21, 1.10, .20, 1.35, w1 * .065, w2 * .032 + sag); C, ic = facets(13, 21, 22, .44, .24, .50, w1 * .045, w2 * .024 + sag); D, id_ = facets(34, 60, 23, .13, .26, .155, w1 * .03, w2 * .016 + sag)
e = np.concatenate([[0], np.cumsum(r.random(19) ** 1.6 + .15)]); e /= e[-1]; v = (y + sag + w2 * .020) % 1; bed = np.clip(np.searchsorted(e, v, side='right') - 1, 0, 18); f = (v - e[bed]) / (e[bed + 1] - e[bed]); hard = r.random(19)[bed]     # beds of harder and softer rock run through it all
shelf = (B((hard - .5) * .50, 2.0)) * np.clip(.65 + fbm(2, 2, 4, .5, 5) * 1.6, 0, 1)
split = np.exp(-(np.abs(fbm(4, 3, 7, .52, 6)) / .006) ** 1.2) * np.clip(fbm(3, 3, 4, .5, 7) * 5 - .8, 0, 1)                   # a few long cracks
z = B(A * .62 + C * (.9 - .3 * hard) + D * (1.15 - .5 * hard), .8) + shelf - split * .10 + fbm(20, 24, 6, .66, 8) * .12 - np.abs(fbm(5, 7, 7, .55, 9)) * .45
low = B(z, N / 5); z = z - .6 * (low - low.mean())
ao = 0
for rr, a in ((.05, .45), (.16, .55), (.5, .50), (1.3, .30)): ao = ao + a * np.clip((B(z, rr / px) - z) / rr, -.35, 1.2)
up = np.clip((np.roll(z, 1, 0) - np.roll(z, -1, 0)) / (2 * px), 0, 1.2)          # ledges, where dust settles
rnd = lambda J, seed: np.random.default_rng(seed).random(9000)[J]
tone = np.clip(.5 + (np.random.default_rng(51).random(19)[bed] - .5) * .34 + (rnd(ia, 52) - .5) * .16 + (rnd(ic, 53) - .5) * .22 + (rnd(id_, 54) - .5) * .12 + fbm(7, 7, 7, .65, 10) * .6, 0, 1)[..., None]
c = np.array([.200, .180, .155]) * (1 - tone) + np.array([.50, .455, .395]) * tone; dust = np.clip(up * 1.3 - .25 + fbm(20, 20, 4, .6, 12) * .5, 0, 1)[..., None]; c = c * (1 - dust * .6) + dust * .6 * np.array([.47, .40, .30])
streak = np.clip(fbm(2, 34, 5, .55, 13) * 1.6 + fbm(3, 3, 3, .5, 14) * 1.2 - .10, 0, 1)[..., None]; c = c * (1 - streak * .38); rust = np.clip(fbm(4, 3, 6, .6, 15) * 3 - .35, 0, 1)[..., None]; c = c * (1 - rust * .4) + rust * .4 * np.array([.36, .23, .13])
c = np.clip(c * np.clip(1 - .95 * ao, .16, 1.22)[..., None], 0, 1); lum = B(c.mean(-1), N / 6); c = np.clip(c * (.35 + .65 * lum.mean() / lum)[..., None], 0, 1); z = z - np.median(z); print('height', z.min().round(2), z.max().round(2), 'mean', c.mean((0, 1)).round(3))
ims = []
for a, q in ((np.sqrt(c), 74), (np.repeat(np.clip(.5 + z / RANGE, 0, 1)[..., None], 3, -1), 72)):
    im = Image.fromarray((a * 255 + .5).astype(np.uint8)); b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); ims.append((im, base64.b64encode(b.getvalue()).decode())); print('KB', len(b.getvalue()) // 1024)
line = "{tile:%g,range:%g,mean:[%.4f,%.4f,%.4f],c:'%s',h:'%s'}" % (TILE, RANGE, *c.mean((0, 1)), ims[0][1], ims[1][1])
s = open(sys.argv[1]).read(); head, body, tail = re.fullmatch(r"(.*?const GroundData = \[\n)(.*?)(\n\];.*)", s, re.S).groups(); L = body.split(',\n'); assert len(L) >= 6
open(sys.argv[1], 'w').write(head.replace('rock, sand. tile', 'rock, sand, cliff. tile') + ',\n'.join(L[:6] + [line] + L[7:]) + tail)
if len(sys.argv) > 2:
    gx, gy = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * px), (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / (2 * px); l = np.clip((-gx * .55 + gy * -.5 * -1 * -1 + .62) / np.sqrt(gx ** 2 + gy ** 2 + 1), 0, 1)
    p = np.sqrt(np.clip(c * (.25 + 1.5 * l[..., None]), 0, 1)); Image.fromarray((np.concatenate([np.sqrt(c), p], 1)[::-1] * 255).astype(np.uint8)).save(sys.argv[2])
