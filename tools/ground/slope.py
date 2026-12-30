"""The close-up of a steep bank of earth: packed ground cut by small rain channels, with stones half buried in it. python3 tools/ground/slope.py js/grounddata.js [preview.png]
It becomes the eighth picture in grounddata.js, or takes the place of the one there. Run it after cliff.py. Row 0 is the lowest."""
import sys, io, re, base64, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates
N, TILE, RANGE = 1024, 10., .9; px = TILE / N; B = lambda a, s: gf(a, s, mode='wrap'); y, x = np.mgrid[0:N, 0:N] / N
def fbm(fy, fx, oct=6, gain=.5, seed=0):                                    # tileable, about -.5..+.5
    r = np.random.default_rng(seed); t = np.zeros((N, N)); a = 1
    for o in range(oct):
        p, q = fy << o, fx << o
        if max(p, q) > N // 2: break
        t += a * map_coordinates(r.random((p, q)), [y * p, x * q], order=3, mode='grid-wrap'); a *= gain
    t -= t.mean(); return np.clip(t / (4 * t.std()), -.6, .6)
def bend(a, dx, dy): return map_coordinates(a, [(y + dy) * N, (x + dx) * N], order=1, mode='grid-wrap')
rill = np.abs(bend(fbm(1, 7, 4, .55, 1), fbm(3, 2, 5, .5, 2) * .10, 0)); rill = np.exp(-(rill / .15) ** 1.6) * np.clip(.55 + fbm(2, 3, 3, .5, 3) * 2.2, 0, 1)          # channels that rain has cut, running down
z = fbm(3, 5, 7, .55, 4) * .34 - rill * .15 + fbm(26, 30, 5, .7, 5) * .085 - np.abs(fbm(12, 16, 6, .6, 6)) * .13
r = np.random.default_rng(9); many = np.clip(.5 + fbm(3, 5, 5, .55, 7) * 3 + rill * .35, 0, 1); who = np.zeros((N, N)); stone = np.zeros((N, N)); base = B(z, 6)
sizes = np.sort(.022 * (1 - r.random(15000) * .9965) ** (-1 / 2.35))[::-1]; sizes = np.minimum(sizes, .27)
for i, s in enumerate(sizes):                                               # stones: an ellipsoid with a few flat faces, sunk to about half
    cx, cy = r.integers(0, N, 2); 
    if r.random() > .10 + .9 * many[cy, cx]: continue
    n = int(s * 1.5 / px) + 2; Y, X = np.mgrid[-n:n + 1, -n:n + 1] * px; a = r.random() * 3.14; u, v = X * np.cos(a) + Y * np.sin(a), (Y * np.cos(a) - X * np.sin(a)) * (1.15 + r.random() * .7); h = np.full(u.shape, s * .62)
    for k in range(7): t = k * .9 + r.random() * .7; h = np.minimum(h, s * (1.02 + r.random() * .35) * 1.15 - (u * np.cos(t) + v * np.sin(t)) * (1.0 + r.random() * .8))
    h = h + (u * r.normal(0, .22) + v * r.normal(0, .22)); I = np.ix_((np.arange(cy - n, cy + n + 1)) % N, (np.arange(cx - n, cx + n + 1)) % N); H = base[I] + h - s * (.28 + r.random() * .22); m = H > z[I]; z[I] = np.where(m, H, z[I]); who[I] = np.where(m, r.random(), who[I]); stone[I] = np.where(m, 1, stone[I])
z = B(z, .6); low = B(z, N / 6); z = z - .6 * (low - low.mean()); stone = B(stone, .7)[..., None]
ao = 0
for rr, a in ((.03, .5), (.09, .55), (.28, .45)): ao = ao + a * np.clip((B(z, rr / px) - z) / rr, -.4, 1.2)
tone = np.clip(.5 + fbm(4, 7, 7, .62, 10) * .75 + fbm(40, 40, 4, .7, 11) * .3 - rill * .12, 0, 1)[..., None]
c = np.array([.175, .125, .078]) * (1 - tone) + np.array([.37, .285, .19]) * tone; g = who[..., None]; c = c * (1 - stone * .85) + stone * .85 * (np.array([.20, .160, .115]) * (1 - g) + np.array([.46, .39, .30]) * g)
c = np.clip(c * np.clip(1 - .95 * ao, .2, 1.25)[..., None], 0, 1); lum = B(c.mean(-1), N / 6); c = np.clip(c * (.35 + .65 * lum.mean() / lum)[..., None], 0, 1); z = z - np.median(z); print('height', z.min().round(2), z.max().round(2), 'mean', c.mean((0, 1)).round(3), 'stone', stone.mean().round(2))
ims = []
for a, q in ((np.sqrt(c), 66), (np.repeat(np.clip(.5 + z / RANGE, 0, 1)[..., None], 3, -1), 68)):
    im = Image.fromarray((a * 255 + .5).astype(np.uint8)); b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); ims.append((im, base64.b64encode(b.getvalue()).decode())); print('KB', len(b.getvalue()) // 1024)
line = "{tile:%g,range:%g,mean:[%.4f,%.4f,%.4f],c:'%s',h:'%s'}" % (TILE, RANGE, *c.mean((0, 1)), ims[0][1], ims[1][1])
s = open(sys.argv[1]).read(); head, body, tail = re.fullmatch(r"(.*?const GroundData = \[\n)(.*?)(\n\];.*)", s, re.S).groups(); L = body.split(',\n'); assert len(L) >= 7
open(sys.argv[1], 'w').write(head.replace('cliff. tile', 'cliff, slope. tile') + ',\n'.join(L[:7] + [line] + L[8:]) + tail)
if len(sys.argv) > 2:
    gx, gy = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * px), (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / (2 * px); l = np.clip((-gx * .55 - gy * .5 + .62) / np.sqrt(gx ** 2 + gy ** 2 + 1), 0, 1)
    p = np.sqrt(np.clip(c * (.25 + 1.5 * l[..., None]), 0, 1)); Image.fromarray((np.concatenate([np.sqrt(c), p], 1)[::-1] * 255).astype(np.uint8)).save(sys.argv[2])
