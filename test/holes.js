/* Potholes: how many there are, and what each does to each car at three speeds, driven with hands off the wheel. node test/holes.js */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), W = require('../js/wear.js'), { build, Driver } = require('../js/track.js'), { Body } = require('../js/body.js');
const N = {}; let km = 0; for (const seed of [1, 2, 3]) { const T = build('endless', seed); { const i = T.net.start / 2; T.net.ensure(T.x[i], T.y[i], 3000); } for (const r of T.net.runs) if (!r.kind) for (let c = r.i0 / 16; c * 16 + 16 < r.i1; c++) { const k = T.net.zone(c * 32).name, n = N[k] ||= [0, 0, 0, 0, 0]; n[4] += 0.032; for (const q of T.net.wear.cell(c)) n[q.kind]++; } }
for (const k in N) console.log(k.padEnd(16), ['potholes', 'patches', 'crazed', 'cracks'].map((t, i) => `${t} ${(N[k][i] / N[k][4]).toFixed(0)}/km`).join('  '));
/* the slope given must be the slope of the height given */
{ const T = build('endless', 2), o = {}, p = {}; let e = 0, z = 0; for (let i = 0; i < 200000; i++) { const r = T.net.runOf(T.net.start / 2), s = r.i0 * 2 + 80 + Math.random() * (r.n * 2 - 160), d = Math.random() * 7.6 - 3.8; T.net.wear.feel(s, d, o); T.net.wear.feel(s + 0.001, d, p); if (Math.abs((p.z - o.z) / 0.001 - o.s) > 0.12) e++; z = Math.min(z, o.z); } console.log('deepest felt', (z * 1000).toFixed(0), 'mm; slope wrong at', (e / 2000).toFixed(2), '% of points'); }
for (const s of CARS) for (const v of [14, 25, 40]) {
  let g = 0, gl = 9, trav = 0, yaw = 0, fz = 0, air = 0, dev = 0, out = false;
  for (let h = 0; h < 8; h++) for (const side of [-1, 1]) {
    const F = { cell: 0 }, H = W.felt[h], y0 = side * s.trackF / 2, ground = (x, y, i, o) => { const f = (x - 40) / 0.02 + 40, q = (y - y0) / 0.02 + 40; o.z = 0; o.nx = o.ny = 0; o.nz = 1; o.mu = 1; o.crr = 0.012; o.surf = 0; if (f > 0 && f < 80 && q > 0 && q < 80) { const c = Math.floor(q) * 81 + Math.floor(f), n = 1 / Math.hypot(H.X[c], H.Y[c], 1); o.z = H.Z[c]; o.nx = -H.X[c] * n; o.ny = -H.Y[c] * n; o.nz = n; } return o; };
    const c = new Car(s, ground), b = new Body(); for (let t = 0; t < 500; t++) c.step(0.001); c.v[0] = v; for (const w of c.w) w.om = v / w.R; c.gear = v < 20 ? 2 : 4; c.nextGear = c.gear; c.og = v / s.tyre.Rr.R; c.we = Math.min(c.og * c.ratios[c.gear - 1], s.engine.redline / 10);
    for (let t = 0; t < 3500; t++) { c.in.throttle = 0.15; c.step(0.001); b.step(0.001, c.v, c.R); if (b.out > 0) out = true; if (c.p[0] > 36 && c.p[0] < 60) { g = Math.max(g, c.gs[2]); gl = Math.min(gl, c.gs[2]); for (const w of c.w) { fz = Math.max(fz, w.Fz / w.Fz0); trav = Math.max(trav, w.c); } } }
    yaw = Math.max(yaw, Math.abs(c.yaw) * 57.3); dev = Math.max(dev, Math.abs(c.p[1]));
  }
  console.log(`${s.id} ${(v * 3.6).toFixed(0)} km/h: body ${gl.toFixed(2)} to ${g.toFixed(2)} g, wheel up to ${(trav * 1000).toFixed(0)} mm of ${(s.travel * 1000).toFixed(0)}, tyre load x${fz.toFixed(1)}, turned ${yaw.toFixed(1)} deg, moved ${dev.toFixed(2)} m aside${out ? ', DRIVER KNOCKED OUT' : ''}`);
}
