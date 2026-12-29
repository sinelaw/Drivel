/* Is each pothole felt exactly where it is drawn, and is the road free of steps? node test/match.js */
const { build } = require('../js/track.js'), W = require('../js/wear.js'); let worst = 0, n = 0, step = 0, at = 0;
for (const seed of [1, 2, 3]) { const T = build('endless', seed), o = {};
  for (let c = 45; c < T.N / 16 - 20; c++) for (const q of T.net.wear.cell(c)) if (q.kind === 0) {
    const pos = (s, d) => { const f = s / 2, i = Math.floor(f), u = f - i, P = k => [T.x[k] - T.ty[k] * d, T.y[k] + T.tx[k] * d], a = P(i), b = P(i + 1); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
    let last = null; for (let x = -0.7; x <= 0.7; x += 0.01) { const f = (q.flip ? -x : x) / 0.02 + 40, i = Math.floor(f), Z = W.felt[q.v].Z, want = Z[40 * 81 + i] + (Z[40 * 81 + i + 1] - Z[40 * 81 + i]) * (f - i), p = pos(q.s + x, q.d); T.ground(p[0], p[1], 0, o); const s = q.s + x, k = Math.floor(s / 2), g = o.z - T.height(k, s / 2 - k, q.d); worst = Math.max(worst, Math.abs(g - want)); if (last !== null) { const j = Math.abs(o.z - last); if (j > step) { step = j; at = q.s; } } last = o.z; } n++; } }
console.log(`${n} potholes: felt depth differs from the drawn one by at most ${(worst * 1000).toFixed(1)} mm (rough asphalt adds up to 7), biggest step in 1 cm ${(step * 1000).toFixed(1)} mm`);
