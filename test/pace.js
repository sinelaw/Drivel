/* The pace slider's effect on the autopilot: slower when low, faster when high, always on the road, also while it is being moved about, on any track. node test/pace.js */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Track = require('../js/track.js'); require('../js/drifter.js'); let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
/* Drives for some seconds. pace: what the slider says at each moment */
function drive(track, id, secs, pace) {
  const T = Track.build(track, 3), c = new Car(CARS.find(c => c.id === id), T.ground), L = {}; c.grip = T.def?.grip || 1; T.place(c, T.start ?? T.length - 14, 0); const d = Track.pilot(T, c, 0.92, pace(0)), r = { km: 0, off: 0, wall: 0, spin: 0, brake: 0, slide: 0, lost: 0 }; d.find(false);
  for (let i = 0; i < secs * 1000; i++) {
    if (i % 16 === 0) { const p = d.towards(pace(i / 1000), 0.016); if (p !== null) d.setPace(p); } if (i % 5 === 0) d.drive(0.005); c.step(0.001); if (i % 2 === 0) r.wall = Math.max(r.wall, T.walls(c));
    if (i % 10) continue; T.locate(c.p[0], c.p[1], 11, L, c.p[2]); r.km += c.speed * 1e-5; if (Math.abs(L.d) > T.hw[L.i] + 0.5) r.off += 0.01; const b = Math.abs(Math.atan2(c.vb[1], c.vb[0])); if (c.speed > 6 && b > 0.2) r.slide += 0.01 / secs; if (c.speed > 3 && b > 1.6) r.spin += 0.01; if (T.endless) { T.ensure(c.p[0], c.p[1], 300); if (i % 20000 === 0) T.sweep(c.p[0], c.p[1]); }
  }
  r.end = c.speed * 3.6; r.kmh = r.km / secs * 3600; r.clean = r.off < 1 && r.wall < 1 && r.spin === 0; return r;
}
const say = r => `${r.kmh.toFixed(0)} km/h, off the road ${r.off.toFixed(1)} s, wall ${r.wall.toFixed(1)}, sliding ${(r.slide * 100).toFixed(0)}%`;
for (const [t, id] of [['endless', 'mx5'], ['forest', 'gt3'], ['stunt', 'sup'], ['drift', 'drf']]) {
  const [a, b, c] = [0, 0.5, 1].map(p => drive(t, id, 100, () => p)); ok(t === 'drift' ? 'drift: faster at first, then wider slides' : `${t}: each step up is faster`, a.kmh * 1.15 < b.kmh && (t === 'drift' ? a.slide < 0.05 && b.slide > 0.1 && c.slide > b.slide * 1.5 : b.kmh * 1.02 < c.kmh), [a, b, c].map(r => r.kmh.toFixed(0)).join(', ') + ' km/h'); ok(`${t}: on the road at every pace`, a.clean && b.clean && c.clean, [a, b, c].map(say).join(' | '));
  const w = drive(t, id, 150, s => [1, 0, 0.6, 0.1, 1, 0.45, 0.9, 0][Math.floor(s / 19) % 8]); ok(`${t}: moving the slider about upsets nothing`, w.clean, say(w));
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
