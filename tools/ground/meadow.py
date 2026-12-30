"""The close-up of a grassy hillside from some way off: tussocks, dry patches, heather, sheep tracks and a few stones. python3 tools/ground/meadow.py js/grounddata.js [preview.png]
It becomes the ninth picture in grounddata.js, or takes the place of the one there. Run it after slope.py."""
import sys, io, re, base64, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates
N, TILE, RANGE = 1024, 22., 1.4; px = TILE / N; B = lambda a, s: gf(a, s, mode='wrap'); y, x = np.mgrid[0:N, 0:N] / N
def fbm(fy, fx, oct=6, gain=.5, seed=0):                                    # tileable, about -.5..+.5
    r = np.random.default_rng(seed); t = np.zeros((N, N)); a = 1
    for o in range(oct):
        p, q = fy << o, fx << o
        if max(p, q) > N // 2: break
        t += a * map_coordinates(r.random((p, q)), [y * p, x * q], order=3, mode='grid-wrap'); a *= gain
    t -= t.mean(); return np.clip(t / (4 * t.std()), -.6, .6)
def bend(a, dx, dy): return map_coordinates(a, [(y + dy) * N, (x + dx) * N], order=1, mode='grid-wrap')
r = np.random.default_rng(4); dry = np.clip(.42 + fbm(3, 3, 5, .55, 1) * 2.0, 0, 1); lushp = np.clip(.5 + fbm(4, 4, 5, .55, 2) * 2.4, 0, 1); heath = np.clip(fbm(4, 4, 5, .55, 3) * 5 - .75, 0, 1)
z = fbm(3, 3, 6, .5, 5) * .22 + fbm(60, 60, 4, .75, 6) * .05; hue = np.zeros((N, N, 3)); G1, G2, ST, HE = map(np.array, ([.085, .135, .040], [.150, .200, .060], [.36, .30, .135], [.155, .105, .085]))
fine = np.clip(.5 + fbm(90, 90, 3, .8, 7) * 1.1, 0, 1)[..., None]; g = lushp[..., None]; c = (G1 * g + G2 * (1 - g)) * (.65 + .7 * fine); d = (dry * .55)[..., None]; c = c * (1 - d) + ST * d * (.65 + .7 * fine)
def clump(cx, cy, s, tall, col, ragged):                                      # a tuft seen from above: a dome of blades that lean outwards, darker between them
    n = int(s * 1.35 / px) + 2; Y, X = np.mgrid[-n:n + 1, -n:n + 1] * px; q = np.hypot(X, Y) / s; k = r.integers(26, 44); an = np.arctan2(Y, X) / 6.2832 * k + r.normal(0, .8) * q * 3 + jit[:2 * n + 1, :2 * n + 1] * 1.6
    j = np.floor(an).astype(int) % k; q = q / (.55 + .6 * r.random(k) ** .7)[j] / (1 + ragged * np.sin(an / k * 18.85 + r.random() * 6)); blade = r.random(k)[j] * .75 + .25 * (1 - np.abs(2 * (an % 1) - 1)); h = tall * np.clip(1 - q ** 1.5, 0, 1) * (.6 + .4 * blade)
    I = np.ix_((np.arange(cy - n, cy + n + 1)) % N, (np.arange(cx - n, cx + n + 1)) % N); H = base[I] + h; m = np.clip((1.0 - q) * 3.5, 0, 1) * (H > z[I]); z[I] = np.where(m > .15, np.maximum(H, z[I]), z[I]); t = (m * .92)[..., None]; c[I] = c[I] * (1 - t) + col * (.45 + .95 * blade)[..., None] * t
base = z.copy(); jit = r.normal(0, 1, (120, 120)); jit = gf(jit, 1.2); jit /= jit.std() * 2.2
for i in range(9000):
    cx, cy = r.integers(0, N, 2); s = .10 + r.random() ** 2.6 * .30; w = dry[cy, cx]
    if r.random() > .25 + .75 * lushp[cy, cx]: continue
    k = np.clip(w * 1.1 - .25 + r.normal(0, .22), 0, 1); clump(cx, cy, s, s * .62, (G1 * .9 + G2 * .5) * (1 - k) + ST * 1.1 * k, .12)
for i in range(1500):
    cx, cy = r.integers(0, N, 2)
    if r.random() < heath[cy, cx]: s = .22 + r.random() * .38; clump(cx, cy, s, s * .75, HE * (.7 + r.random() * .7) + np.array([.05, .06, .0]) * r.random(), .22)
path = np.abs(np.roll(fbm(2, 1, 5, .5, 8), 0, 0)); path = np.exp(-(path / .016) ** 2) * np.clip(.35 + fbm(3, 3, 3, .5, 9) * 3, 0, 1); z = z - path * .12; t = np.clip(path * .85, 0, 1)[..., None]; c = c * (1 - t) + np.array([.30, .235, .15]) * (.7 + .6 * fine) * t          # where sheep walk
base = B(z, 5)
for i in range(90):
    cx, cy = r.integers(0, N, 2); s = .07 + r.random() ** 3 * .32; n = int(s * 1.5 / px) + 2; Y, X = np.mgrid[-n:n + 1, -n:n + 1] * px; h = np.full(X.shape, s * .55)
    for k in range(7): a = k * .9 + r.random() * .7; h = np.minimum(h, s * (1.1 + r.random() * .3) - (X * np.cos(a) + Y * np.sin(a)) * (1 + r.random() * .8))
    I = np.ix_((np.arange(cy - n, cy + n + 1)) % N, (np.arange(cx - n, cx + n + 1)) % N); H = base[I] + h - s * .15; m = H > z[I]; z[I] = np.where(m, H, z[I]); t = m[..., None] * .9; c[I] = c[I] * (1 - t) + np.array([.42, .40, .35]) * (.7 + r.random() * .5) * t
z = B(z, .7); c = np.stack([B(c[..., i], .5) for i in range(3)], -1); low = B(z, N / 6); z = z - .6 * (low - low.mean()); ao = 0
for rr, a in ((.06, .5), (.18, .6), (.5, .4)): ao = ao + a * np.clip((B(z, rr / px) - z) / rr, -.4, 1.2)
c = np.clip(c * np.clip(1 - 1.0 * ao, .2, 1.3)[..., None], 0, 1); lum = B(c.mean(-1), N / 5); c = np.clip(c * (.5 + .5 * lum.mean() / lum)[..., None], 0, 1); z = z - np.median(z); print('height', z.min().round(2), z.max().round(2), 'mean', c.mean((0, 1)).round(3))
ims = []
for a, q in ((np.sqrt(c), 62), (np.repeat(np.clip(.5 + z / RANGE, 0, 1)[..., None], 3, -1), 68)):
    im = Image.fromarray((a * 255 + .5).astype(np.uint8)); b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); ims.append((im, base64.b64encode(b.getvalue()).decode())); print('KB', len(b.getvalue()) // 1024)
line = "{tile:%g,range:%g,mean:[%.4f,%.4f,%.4f],c:'%s',h:'%s'}" % (TILE, RANGE, *c.mean((0, 1)), ims[0][1], ims[1][1])
s = open(sys.argv[1]).read(); head, body, tail = re.fullmatch(r"(.*?const GroundData = \[\n)(.*?)(\n\];.*)", s, re.S).groups(); L = body.split(',\n')[:8]; assert len(L) == 8
open(sys.argv[1], 'w').write(head.replace('slope. tile', 'cliff, slope, meadow. tile') + ',\n'.join(L + [line]) + tail)
if len(sys.argv) > 2:
    gx, gy = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * px), (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / (2 * px); l = np.clip((-gx * .55 - gy * .5 + .62) / np.sqrt(gx ** 2 + gy ** 2 + 1), 0, 1)
    p = np.sqrt(np.clip(c * (.25 + 1.5 * l[..., None]), 0, 1)); Image.fromarray((np.concatenate([np.sqrt(c), p], 1)[::-1] * 255).astype(np.uint8)).save(sys.argv[2])
