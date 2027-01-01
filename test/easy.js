/* Easy, with its walls and extra grip: whatever the player does with keys, the car stays on the road. Players who only press gas, who hold the wheel to one side, and who push the keys at random. node test/easy.js [car|all] [track|all] [weather] [seconds] [all: show every line] */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Track = require('../js/track.js'), Hands = require('../js/hands.js'), Easy = require('../js/easy.js'), Weather = require('../js/weather.js'); let bad = 0;
const [, , one = 'all', where = 'all', sky = 'clear', secs = '90'] = process.argv;
const PLAYERS = {
  gas: () => ({ st: 0, gas: 1, br: 0, hb: 0 }), left: () => ({ st: 1, gas: 1, br: 0, hb: 0 }), right: () => ({ st: -1, gas: 1, br: 0, hb: 0 }),
  random: () => { let x = 12345, t = 0, k = { st: 0, gas: 1, br: 0, hb: 0 }; const rn = () => (x = (x * 16807) % 2147483647) / 2147483647; return dt => { if ((t -= dt) < 0) { t = 0.2 + rn() * 1.8; const g = rn(); k = { st: Math.floor(rn() * 3) - 1, gas: g < 0.75 ? 1 : 0, br: g > 0.92 ? 1 : 0, hb: rn() < 0.12 ? 1 : 0 }; } return k; }; } };
/* One drive. easy: false drives the same without the field */
function drive(spec, T, sky, name, secs, easy = true, s0, extra = easy) {
  const c = new Car(spec, T.ground), h = new Hands(), climate = Weather.climate(sky); climate.set(sky, T, 7); const air = climate.p; if (extra) c.extra = Easy.GRIP; c.grip = Math.min(T.def.grip || 1, air.grip); c.film = air.film > 0.02 ? (x, y) => climate.film(x, y) : null; c.aids = { auto: true, abs: true, tc: true, esc: true };
  T.place(c, s0 ?? (T.net ? T.net.start : T.length - 14)); for (let i = 0; i < 300; i++) c.step(0.001);
  const aid = new Easy(T, c), made = PLAYERS[name](), player = name === 'random' ? made : () => made, L = Track.spot(), r = { off: 0, wide: 0, out: 0, hit: 0, far: 0, top: 0, still: 0, turned: 0, held: 0, push: 0, at: [], cost: 0 };
  for (let n = 0; n < secs * 1000; n++) {
    if (n % 16 === 0) { climate.tick(0.016, c.p); c.wind = climate.wind; const k = player(0.016), i = c.in; h.steer(c, k.st, 0.016, false); i.throttle += Math.max(-0.016 * 9, Math.min(0.08, k.gas - i.throttle)); i.brake += Math.max(-0.19, Math.min(0.09, k.br - i.brake)); i.handbrake = k.hb; }
    c.step(0.001); if (n % 2 === 0) { r.hit = Math.max(r.hit, T.walls(c)); if (easy) { const t = process.hrtime.bigint(); r.push = Math.max(r.push, aid.field(false)); r.cost += Number(process.hrtime.bigint() - t) / 1e6; } }
    if (n % 20 === 0) {
      const edge = -aid.room(c.p[0], c.p[1], 11, L), rib = !T.endless && [T.locate(c.p[0], c.p[1], 11, L, c.p[2]).i].some(i => T.rib[i] || T.jn[i]), e = edge, wheels = rib ? 0 : c.w.filter(w => w.g.surf >= 2 && w.Fz > 0 && -aid.room(c.p[0] + c.R[0] * w.x + c.R[1] * w.y, c.p[1] + c.R[3] * w.x + c.R[4] * w.y, 10, L) > 0.6).length;
      if (wheels) { r.wide += 0.02; if (r.at.length < 4 && !(r.at.length && n - r.at.at(-1)[0] < 3000)) { T.locate(c.p[0], c.p[1], 11, L, c.p[2]); r.at.push([n, Math.round(L.s), 'd' + L.d.toFixed(1), 'v' + c.speed.toFixed(0), wheels]); } } if (wheels > 3) r.off += 0.02; if (!rib) r.out = Math.max(r.out, e); r.far += c.speed * 0.02; r.top = Math.max(r.top, c.speed * 3.6); if (c.speed < 0.5 && n > 3000) r.still += 0.02; if (c.R[8] < 0 && !T.rib[L.i]) r.turned += 0.02; if (aid.push) r.held += 0.02;
      if (!isFinite(c.p[0])) { r.off = 1e9; break; } } }
  return r;
}
if (require.main === module) {
  for (const t of Track.TRACKS) { if (where !== 'all' && t.id !== where) continue; const T = Track.build(t.id, 3, t.id === 'endless');
    for (const s of CARS) if (one === 'all' || one === s.id) for (const p in PLAYERS) { const r = drive(s, T, sky, p, +secs), good = r.off === 0 && r.wide < 1; if (!good) bad++;
      console.log(good ? 'ok  ' : 'FAIL', s.id, t.id, sky, p.padEnd(6), `${(r.far / 1000).toFixed(1)} km, top ${r.top.toFixed(0)} km/h, off ${r.off.toFixed(1)} s, a wheel off ${r.wide.toFixed(1)} s, middle ${r.out.toFixed(1)} m past the edge, wall ${r.hit.toFixed(1)}, field ${r.push.toFixed(1)} m/s, still ${r.still.toFixed(0)} s, on its roof ${r.turned.toFixed(0)} s, at the field ${r.held.toFixed(0)} s, ${(r.cost / +secs / 10).toFixed(1)}% of a core`, JSON.stringify(r.at)); } }
  /* away from the walls the car drives as with extra grip alone */
  { const T = Track.build('forest', 3), s = CARS.find(c => c.id === (one === 'all' ? 'roadster' : one)) || CARS[0], [a, b] = [true, false].map(e => drive(s, T, 'clear', 'gas', 8, e, undefined, true)), same = a.push === 0 && a.far === b.far && a.top === b.top; if (!same) bad++; console.log(same ? 'same' : 'FAIL', `${s.id} between the walls: ${a.far.toFixed(2)} m and top ${a.top.toFixed(1)} km/h with the walls, ${b.far.toFixed(2)} m and ${b.top.toFixed(1)} km/h without`); }
  console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
}
module.exports = { drive, PLAYERS };
