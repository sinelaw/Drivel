/* Driving into rocks, trees and bushes: rocks hold, wheels climb the small ones, trees give way when the push is more than their wood bears, and none of it adds energy. node test/smash.js */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Smash = require('../js/smash.js'), Stone = require('../js/stone.js'); let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
const world = () => ({ ground: (x, y, i, o) => { o.z = 0; o.nx = 0; o.ny = 0; o.nz = 1; o.mu = 0.6; o.crr = 0.03; o.surf = 2; o.rib = false; return o; } });
const spec = id => CARS.find(c => c.id === id) || CARS[0], energy = c => { let e = c.m * (c.v[0] ** 2 + c.v[1] ** 2 + c.v[2] ** 2) / 2 + c.m * 9.81 * c.p[2]; for (let k = 0; k < 3; k++) e += c.I[k] * c.o[k] ** 2 / 2; for (const w of c.w) e += c.spec.wheelI * w.om ** 2 / 2; return e / c.m; };
const go = (s, V, items, sec = 3, side = 0) => {
  const W = world(), c = new Car(s, W.ground), S = new Smash.Things(W), hidden = new Set(), out = { c, S, hidden, gain: 0, high: 0, tell: [], hit: 0 }; S.taped = true; for (const t of items) t.show = on => { if (on) hidden.delete(t); else hidden.add(t); }; if (items.length) S.add(items);
  c.things = S; c.p = [-12, side, c.spec.cg + .02]; c.v = [V, 0, 0]; for (const w of c.w) w.om = V / w.R; c.aids.auto = false; c.gear = 0; c.we = 0; const past = []; const H = c.p[2];
  for (let i = 0; i < sec * 1000; i++) { S.step(.001, [c]); c.step(.001); out.tell.push(...S.tell); S.tell.length = 0; if (i % 5) continue; const e = energy(c); past.push(e); if (past.length > 60) past.shift(); out.gain = Math.max(out.gain, e - Math.min(...past)); out.high = Math.max(out.high, c.p[2] - H); if (!Number.isFinite(e)) throw Error('not a number'); }
  return out;
};
const tree = (kind, size, x = 0) => Smash.wood(x, 0, -.3, size, [kind + .3, 1, 1, 1]), stone = (type, size, id, x = 0) => Smash.rock({ z: 0, size, type, id }, x, 0), kmh = c => Math.hypot(c.v[0], c.v[1]) * 3.6;

/* Rocks */
{ let through = 0, thrown = 0, gain = 0, n = 0, who = ''; for (const type of Object.keys(Stone.TYPES)) for (let k = 0; k < 6; k++) for (const V of [8, 25, 50]) { const s = CARS[n++ % CARS.length], size = 1.6 + k * .3, r = go(s, V, [stone(type, size, (k * .137 + .05) % 1)], 2, (k % 3 - 1) * .6); if (r.c.p[0] > 1 && Math.abs(r.c.p[1]) < .8 && r.high < .8) through++; if (r.high > 5) { thrown++; who += ` ${s.id}/${type}/${size.toFixed(1)}/${V}:${r.high.toFixed(1)}`; } gain = Math.max(gain, r.gain); }
  ok('rocks: no car goes through a big one', through === 0, `${through} of ${n}`); ok('rocks: no car is thrown high', thrown <= 2, `${thrown} of ${n}${who}`); ok('rocks: they add no energy', gain < 60, `at most ${(gain / 9.81).toFixed(2)} m worth, of the 127 it brought`); }
{ const a = go(CARS[0], 20, [stone('boulder', 2, .3)], 1.5); ok('rocks: head-on at 72 km/h, a boulder stops a car', a.c.v[0] < 3 && a.c.p[0] < 0, `${kmh(a.c).toFixed(0)} km/h after, at ${a.c.p[0].toFixed(2)} m`); ok('rocks: it is told to the sound and the dust', a.tell.some(e => e.what === 'rock' && e.hard > 10)); }
{ const flat = go(CARS[0], 6, [], 3), a = go(CARS[0], 6, [stone('boulder', .3, .6)], 3, .8); ok('rocks: a wheel rolls over a small stone and feels it', a.high > .01 && a.c.p[0] > 1 && a.high < .5, `${(a.high * 100).toFixed(1)} cm up, ${a.c.p[0].toFixed(1)} m against ${flat.c.p[0].toFixed(1)}`); }

/* Trees. How fast must a car be to break one? */
const least = (s, kind, size) => { for (const V of [2, 4, 6, 8, 11, 14, 18, 22, 27, 33, 40, 50, 65, 80, 100]) if (go(s, V, [tree(kind, size)], 14 / V + .4).hidden.size) return V * 3.6; return 999; };
for (const [name, kind, size, a, b] of [['a sapling of 3 m', 2, 3, 0, 15], ['a spruce of 8 m', 2, 8, 15, 50], ['a spruce of 14 m', 2, 14, 40, 90], ['a broadleaf of 20 m', 9, 20, 60, 999]]) { const v = least(CARS[0], kind, size), t = tree(kind, size); ok(`trees: ${name} breaks at a sensible speed`, v >= a && v <= b, `${v === 999 ? 'never' : Math.round(v) + ' km/h'}, ${(t.r * 200).toFixed(0)} cm thick, bears ${(t.strength / 9810).toFixed(1)} t`); }
{ let gain = 0, who = '', high = 0, slow = 0, n = 0; for (const s of CARS.filter((_, i) => i % 3 === 0)) for (const size of [2.5, 5, 9, 14]) for (const V of [10, 25, 45]) { n++; const r = go(s, V, [tree(n % 14, size)], 3, (n % 3 - 1) * .5); if (r.gain > gain) { gain = r.gain; who = `${s.id}, ${size} m at ${V}`; } high = Math.max(high, r.high); if (r.c.v[0] < V) slow++; }
  ok('trees: they add no energy to a car', gain < 14, `at most ${(gain / 9.81).toFixed(2)} m worth (${who}), ${high.toFixed(1)} m up`); ok('trees: each one costs speed', slow === n, `${slow} of ${n}`); }
{ let down = 0, n = 0, late = 0, deep = 0; for (let k = 0; k < 14; k++) for (const V of [12, 30]) { const r = go(CARS[k % CARS.length], V, [tree(k, 7)], 14), q = r.S.trunks[0]; if (!q) continue; n++; const top = q.along(q.cut + q.len); if (top[2] < 2.5) down++; else console.log('   standing', k, V, top, q.asleep); if (!q.asleep && Math.hypot(q.p[0] - r.c.p[0], q.p[1] - r.c.p[1]) > 6) late++;                 // one that is still being pushed along does not count
      deep = Math.max(deep, -q.p[2]); }
  ok('trees: broken ones fall over, and come to rest', n > 20 && down === n && late <= n * .1, `${down} of ${n} down, ${late} still moving after 14 s, ${deep.toFixed(2)} m deep`); }
{ const r = go(CARS[0], 25, [tree(2, 6)], .8), p = go(CARS[0], 25, [], .8); ok('trees: a small one slows a car a little', r.c.v[0] > 10 && r.c.v[0] < p.c.v[0] - .15, `${(p.c.v[0] * 3.6).toFixed(0)} -> ${(r.c.v[0] * 3.6).toFixed(0)} km/h`); }

{ const b = [6.3, 1.1, 1, 1], r = go(CARS[0], 17, [Smash.coast(0, 0, -.25, 6, b)], 3), v = go(CARS[0], 17, [Smash.coast(0, 0, -.25, 6, b)], .85).c.v[0]; ok('cacti: heavy, but soft: the car breaks one, slows a lot and is not thrown back', r.hidden.size === 1 && r.c.v[0] > -2 && r.gain < 14, `61 -> ${(v * 3.6).toFixed(0)} -> ${(r.c.v[0] * 3.6).toFixed(0)} km/h, ${(r.gain / 9.81).toFixed(2)} m worth`); }

/* Bushes */
{ const r = go(CARS[0], 15, [tree(33, 1.4), tree(31, .8, 2)], 1.2), p = go(CARS[0], 15, [], 1.2); ok('bushes: pressed flat, for very little speed', r.hidden.size === 2 && r.c.v[0] < p.c.v[0] && r.c.v[0] > p.c.v[0] - 1.5, `${p.c.v[0].toFixed(2)} -> ${r.c.v[0].toFixed(2)} m/s`); }

/* Turning back time, and plots that go and come back */
{ const L = [tree(2, 6), tree(33, 1.4, -4)], r = go(CARS[0], 25, L, 2); const was = r.hidden.size; r.S.undo(.05); ok('back in time: what broke stands again', was === 2 && r.hidden.size === 0 && !r.S.trunks.length && !r.S.flat.length && !r.S.broken.size && L.every(t => !t.gone));
  const q = go(CARS[0], 25, [tree(2, 6)], 2), again = [tree(2, 6)], gone = new Set(), h = [...q.S.houses][0]; q.S.remove(h); for (const t of again) t.show = on => { if (!on) gone.add(t); }; q.S.add(again); ok('a plot that comes back keeps its broken trees', gone.size === 1 && again[0].gone); }
{ const W = world(), S = new Smash.Things(W), L = [], c = new Car(CARS[0], W.ground); for (let i = 0; i < 2000; i++) L.push(tree(i % 14, 9, 0)); L.forEach((t, i) => { t.x = i % 50 * 8 + 6; t.y = Math.floor(i / 50) * 8 - 160; }); S.add(L); c.things = S; c.p[2] = .5; c.v = [15, 0, 0]; const t0 = process.hrtime.bigint(); for (let i = 0; i < 3000; i++) { S.step(.001, [c]); } const ms = Number(process.hrtime.bigint() - t0) / 1e6; ok('quick enough', ms < 400, `${(ms / 3).toFixed(1)} ms for a second among 2000 trees`); }
/* The sounds are sound: loud enough, no clicks at the end, nothing that is not a number */
{ const Crack = require('../js/crack.js'), R = 48000; for (const [n, A] of [['wood, thin', Crack.wood(R, .08)], ['wood, thick', Crack.wood(R, .4)], ['foliage', Crack.swish(R, .5)], ['a trunk that lands', Crack.fall(R, .3)], ['a rock', Crack.stone(R)]]) { let top = 0, end = 0; A.forEach((v, i) => { if (!Number.isFinite(v)) top = NaN; top = Math.max(top, Math.abs(v)); if (i > A.length - 200) end = Math.max(end, Math.abs(v)); }); ok(`sound: ${n}`, top > .5 && top <= 1 && end < .1, `${(A.length / R).toFixed(2)} s, ends at ${end.toFixed(3)}`); } }
console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
