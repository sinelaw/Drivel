/* The pace slider's effect on the autopilot: slower when low, faster when high, on the road at every pace but the reckless end, also while it is being moved about, on any track. node test/pace.js */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Track = require('../js/track.js'), Drift = require('../js/drifter.js'); let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
/* Drives for some seconds. pace: what the slider says at each moment */
function drive(track, id, secs, pace) {
  const T = Track.build(track, 3), c = new Car(CARS.find(c => c.id === id), T.ground), L = {}; c.grip = T.def?.grip || 1; c.aids.esc = pace(0) <= Track.WILD; T.place(c, T.net ? T.net.start : T.length - 14, 0); const d = Drift.pilot(T, c, 0.92, pace(0)), r = { km: 0, off: 0, wall: 0, spin: 0, slide: 0, rescued: 0, loose: 0 }; let lost = 0, idle = 0, post = c.p.slice(); d.find(false);
  for (let i = 0; i < secs * 1000; i++) {
    if (i % 16 === 0) { const p = d.towards(pace(i / 1000), 0.016); if (p !== null) d.setPace(p); } if (i % 5 === 0) d.drive(0.005); c.step(0.001); if (i % 2 === 0) r.wall = Math.max(r.wall, T.walls(c));
    if (i % 10) continue; T.locate(c.p[0], c.p[1], 11, L, c.p[2]); if (T.rib[L.i] && !L.rib) r.loose++;
    lost = c.speed < 2 && i > 4000 || c.R[8] < 0.35 ? lost + 0.03 : Math.abs(L.d) > T.hw[L.i] + 3 ? lost + 0.01 : 0; if (Math.hypot(c.p[0] - post[0], c.p[1] - post[1]) > 30) { post = c.p.slice(); idle = 0; } else idle += 0.01; if (lost > (pace(0) > Track.WILD ? 7 : 12) || idle > (pace(0) > Track.WILD ? 6 : 10)) { lost = idle = 0; r.rescued++; T.place(c, T.safe(L.s), 0); d.find(false); }          /* as the game does */
    r.km += c.speed * 1e-5; if (Math.abs(L.d) > T.hw[L.i] + 0.5) r.off += 0.01; const b = Math.abs(Math.atan2(c.vb[1], c.vb[0])); if (c.speed > 6 && b > 0.2) r.slide += 0.01 / secs; if (c.speed > 3 && b > 1.6) r.spin += 0.01; if (T.endless) { T.net.ensure(c.p[0], c.p[1], 300); if (i % 20000 === 0) T.net.sweep(c.p[0], c.p[1]); }
  }
  r.end = c.speed * 3.6; r.kmh = r.km / secs * 3600; r.clean = r.off < 1 && r.wall < 1 && r.spin === 0; return r;
}
const say = r => `${r.kmh.toFixed(0)} km/h, off the road ${r.off.toFixed(1)} s, wall ${r.wall.toFixed(1)}, sliding ${(r.slide * 100).toFixed(0)}%`;
for (const [t, id] of [['endless', 'roadster'], ['forest', 'rally'], ['stunt', 'supercar'], ['drift', 'coupe']]) {
  const [a, b, c] = [0, 0.5, 1].map(p => drive(t, id, 100, () => p)); ok(t === 'drift' ? 'drift: faster at first, then wider slides' : `${t}: each step up is faster`, a.kmh * 1.15 < b.kmh && (t === 'drift' ? a.slide < 0.05 && b.slide > 0.1 && c.slide > b.slide * 1.5 : b.kmh * 1.02 < c.kmh), [a, b, c].map(r => r.kmh.toFixed(0)).join(', ') + ' km/h'); ok(`${t}: on the road at every pace`, a.clean && b.clean && c.clean && !(a.loose + b.loose + c.loose + a.rescued), [a, b, c].map(say).join(' | '));
  const w = drive(t, id, 150, s => [1, 0, 0.6, 0.1, 1, 0.45, 0.9, 0][Math.floor(s / 19) % 8]); ok(`${t}: moving the slider about upsets nothing`, w.clean, say(w));
}
/* Past full pace: quicker through the bends, off the road at times, but it gets back and carries on */
{
  const at = p => { const T = Track.build('forest'), c = new Car(CARS[0], T.ground), v = T.speeds(c, 0.92, p), k = T.line.k, b = [...v].filter((_, m) => Math.abs(k[m]) > 0.01); return b.reduce((a, x) => a + x, 0) / b.length; }; ok('reckless: aims higher in the bends, and insane higher still', at(1.25) > at(1) * 1.05 && at(1.5) > at(1.25) * 1.05, [1, 1.25, 1.5].map(p => (at(p) * 3.6).toFixed(0)).join(', ') + ' km/h');
  let off = 0; for (const [t, id] of [['endless', 'roadster'], ['endless', 'supercar'], ['forest', 'rally'], ['stunt', 'supercar'], ['drift', 'coupe']]) { const r = drive(t, id, 240, () => 1.25); off += r.off; ok(`reckless on ${t} with ${id}: keeps going`, r.kmh > 55 && r.rescued < 4, `${say(r)}, spinning ${r.spin.toFixed(1)} s, put back ${r.rescued} times`); } ok('reckless: runs off the road at times', off > 3, off.toFixed(1) + ' s');
  { const T = Track.build('stunt'), c = new Car(CARS[0], T.ground), v = [1, 1.25, 1.5].map(p => T.speeds(c, 0.92, p)), same = (at, name) => ok(`stunt: ${name} are taken faster in the red as well`, v[1][at] > v[0][at] * 1.1 && v[2][at] > v[1][at] * 1.1, v.map(v => (v[at] * 3.6).toFixed(0)).join(', ') + ' km/h'); same(T.loops[0].a / 2 | 0, 'loops'); same(T.jumps[0].lip / 2 | 0, 'jumps'); }
  let wild = 0; for (const [t, id] of [['endless', 'roadster'], ['endless', 'supercar'], ['forest', 'supercar'], ['stunt', 'rally'], ['stunt', 'supercar'], ['stunt', 'coupe'], ['drift', 'tourer'], ['drift', 'coupe']]) { const r = drive(t, id, 150, () => 1.5); wild += r.off; ok(`insane on ${t} with ${id}: crashes, but keeps going`, r.kmh > 55 && r.rescued < 12, `${say(r)}, spinning ${r.spin.toFixed(1)} s, put back ${r.rescued} times`); } ok('insane: off the road far more', wild > 60, wild.toFixed(0) + ' s');
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
