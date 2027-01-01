/* Directions to a place: finds the way and lets the autopilot drive it, with nothing but the wheel, pedals and gears. node test/guide.js [track] [car] [seed] */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Track = require('../js/track.js'), Guide = require('../js/guide.js'), Rivals = require('../js/rivals.js'); let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); }, only = process.argv[2], hyp = Math.hypot;
/* the summit or other place to go to: looks round the start, in a ring from a to b metres */
const top = (net, x, y, a, b) => { let best = null; for (let k = 0; k < 400; k++) { const r = a + (b - a) * (k % 20) / 20, t = Math.floor(k / 20) * Math.PI / 10, p = x + Math.cos(t) * r, q = y + Math.sin(t) * r, z = net.land(p, q); if (!best || z > best.z) best = { x: p, y: q, z }; } return best; };
/* Drives there as the page does. Returns what happened on the way */
const drive = (T, c, guide, most = 900) => {
  const d = new Track.Driver(T, c, 0.92, T.endless ? 0.5 : 0.8), e = { ...Rivals.entry(c, c.spec, 0, 0, 0.5) }, out = { t: 0, wall: 0, slow: 0, again: 0, dist: 0, climb: 0, turned: false }; e.driver = d; d.find(false); let q = [...c.p], busy = 0, still = 0;
  for (let n = 0; out.t < most && guide.state !== 'there' && guide.state !== 'none'; n++, out.t = n / 1000) {
    if (n % 16 === 0) {
      if (guide.work(4) || !n) { const r = guide.route; out.again++; if (r.back) { e.turn = { w: T.net.stance(c).w, on: false, back: false, t: 0, shut: 0 }; out.turned = true; } if (!r.loop) { if (!r.back) { T.net.follow(r.line); d.find(false); } } }
      if (guide.route && !e.turn) { d.find(true); guide.tick(c, d.m, 0.016); d.end = guide.limit(d.m); } if (T.net) T.net.ensure(c.p[0], c.p[1], 300); out.dist += hyp(c.p[0] - q[0], c.p[1] - q[1]); q = [...c.p]; if (guide.land && c.speed < 0.5) still += 0.016; else still = 0; if (still > 12) break; out.slow = Math.max(out.slow, still);
    }
    if (n % 5 === 0) { if (e.turn) { d.hold = 99; Rivals.about(T, [e], e, 0.005); if (!e.turn) { d.hold = 99; T.net.follow(guide.route.line); d.find(false); } } else d.drive(0.005); }
    c.step(0.001); if (n % 2 === 0) out.wall = Math.max(out.wall, T.walls(c));
  }
  if (T.net) T.net.follow(null); return out;
};
const find = guide => { const t = Date.now(); let n = 0; while (guide.busy && n++ < 1e5) guide.work(4); return Date.now() - t; };
for (const id of ['forest', 'stunt', 'drift']) {
  if (only && only !== id) continue; const T = Track.build(id, 1), c = new Car(CARS.find(q => q.id === (process.argv[3] || 'roadster')), T.ground); c.grip = T.def.grip || 1; T.place(c, T.length - 14); for (let i = 0; i < 300; i++) c.step(0.001);
  for (const [n, x, y] of [['a far mountain', 2600, -1800], ['the far side of the track', T.x[T.N >> 1], T.y[T.N >> 1]]]) {
    const to = Guide.describe(T, { x, y, z: 300 }, null), g = new Guide.Guide(T, c, to); find(g); const r = g.route, i = r.end * 2; let b = 1e9; for (let k = 0; k < T.N; k++) b = Math.min(b, hyp(T.x[k] - x, T.y[k] - y));
    const o = drive(T, c, g), off = hyp(T.line.x[r.end] - c.p[0], T.line.y[r.end] - c.p[1]); ok(`${id}: to ${n} (${to.name})`, g.state === 'there' && off < 15 && r.short < b + 130 && o.wall < 1 && !T.rib[i], `${o.t.toFixed(0)} s, ${o.dist.toFixed(0)} m, ends ${off.toFixed(0)} m from the end of the line, ${r.short.toFixed(0)} m from the place, nearest road ${b.toFixed(0)}, ${(c.speed * 3.6).toFixed(0)} km/h, wall ${o.wall.toFixed(1)}`);
    T.place(c, (r.end * 4 + 60) % T.length); for (let k = 0; k < 300; k++) c.step(0.001);
  }
}
for (const seed of process.argv[4] ? [+process.argv[4]] : [3, 8, 21]) {
  if (only && only !== 'endless') continue; const T = Track.build('endless', seed), net = T.net, c = new Car(CARS.find(q => q.id === (process.argv[3] || 'roadster')), T.ground);
  const go = (n, p, from, w = 1) => {
    T.place(c, from); if (w < 0) { const [x, y] = c.p; c.reset(x, y, c.yaw + Math.PI); } for (let i = 0; i < 300; i++) c.step(0.001); const to = Guide.describe(T, p, null), g = new Guide.Guide(T, c, to), ms = find(g), r = g.route; if (!r) { ok(`${seed}: to ${n} (${to.name})`, false, 'no way: ' + g.state); return; }
    const l = r.line; let steep = 0, long = 0; for (let m = 1; m <= r.end; m++) long = Math.max(long, hyp(l.x[m] - l.x[m - 1], l.y[m] - l.y[m - 1])); if (r.leg >= 0) for (let m = r.leg + 6; m < r.end; m += 3) steep = Math.max(steep, Math.abs(l.z[Math.min(r.end, m + 3)] - l.z[m]) / 12);
    const far = l.at[r.end], o = drive(T, c, g), left = hyp(c.p[0] - to.x, c.p[1] - to.y);
    ok(`${seed}: to ${n} (${to.name}, ${to.z.toFixed(0)} m, near ${to.near})`, g.state === 'there' && o.wall < 1 && long < 12, `${far.toFixed(0)} m of way, straight ${hyp(to.x - net.x0, to.y - net.y0).toFixed(0)}, ${r.leg < 0 ? 'road all the way' : (far - l.at[r.leg]).toFixed(0) + ' m over land, steepest ' + steep.toFixed(2)}, found in ${ms} ms, ${g.state} after ${o.t.toFixed(0)} s, ${o.dist.toFixed(0)} m, at ${c.p[2].toFixed(0)} m up, ${left.toFixed(0)} m from it (line ends ${r.short.toFixed(0)}), wall ${o.wall.toFixed(1)}, ${o.again} ways, longest gap ${long.toFixed(1)}${o.turned ? ', turned round' : ''}, slow ${o.slow.toFixed(1)}`);
  };
  const s = net.start, i = s / 2, x = net.x0 = T.x[i], y = net.y0 = T.y[i]; net.ensure(x, y, 900);
  go('a mountain', top(net, x, y, 1200, 2600), s); go('a far mountain', top(net, x, y, 3500, 4500), s); go('the same, facing the other way', top(net, x, y, 1200, 2600), s, -1); go('a place just behind', { x: x - T.tx[i] * 300, y: y - T.ty[i] * 300, z: 0 }, s); go('a field near by', { x: x + 500, y: y + 700, z: 0 }, s);
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
