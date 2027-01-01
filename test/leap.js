/* The big jump and the corkscrew in the stunt park: speed alone decides who gets over and round, and in the air nothing but weight and wind acts on the car. node test/leap.js */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Track = require('../js/track.js'), T = Track.build('stunt'), B = T.ring.big, Q = T.loops.find(q => q.lean); let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
/* sets a car rolling at v m/s, s metres round the lap, and lets the autopilot steer and hold that speed */
function go(id, s, v, until, pace = 1) {
  const c = new Car(CARS.find(c => c.id === id), T.ground), L = {}, r = { c, air: 0, fall: 0, n: 0, round: false }; T.place(c, s); for (let i = 0; i < 300; i++) c.step(.001); const y = c.yaw; c.v = [Math.cos(y) * v, Math.sin(y) * v, 0]; for (const w of c.w) w.om = v / w.R; while (c.gear < 3) c.gear++;
  const d = new Track.Driver(T, c, .93, pace); if (pace === 1 && v) { B.v = B.fast = v; Q.v = Q.fast = v; d.setPace(1); } B.v = B.v0; B.fast = B.f0; d.find(false); if (v) Object.defineProperty(d, 'slow', { get: () => false, set() { } });
  for (let i = 0; i < 40000; i++) { if (i % 5 === 0) d.drive(.005); const vz = c.v[2]; c.step(.001); if (i % 2 === 0) T.walls(c); T.locate(c.p[0], c.p[1], 11, L, c.p[2]); r.x = T.ring.past(L.i + L.u); if (d.slow) r.round = true; if (T.rib[L.i] && !L.rib) r.left = true;
    if (r.x > 5 && r.x < B.gap - 5 && c.w.every(w => w.Fz === 0) && c.R[8] > .9) { r.fall += (c.v[2] - vz) / -.001; r.n++; } if (r.x > -2 && r.x < 2) r.lip = c.speed; if (until(L, c, r, i)) { r.done = true; break; } } Q.v = Q.v0; Q.fast = Q.f0; return r;
}
B.v0 = B.v; Q.v0 = Q.v; B.f0 = B.fast; Q.f0 = Q.fast; const over = (L, c, r) => r.x > B.gap + B.down && r.x < 400, kmh = v => (v * 3.6).toFixed(0) + ' km/h';
for (const id of ['roadster', 'supercar']) {
  const slow = go(id, B.s - 180, 33, over), fast = go(id, B.s - 180, 42, over);
  ok(`${id}: falls short when slow`, !slow.done, kmh(slow.lip)); ok(`${id}: gets over with enough speed`, fast.done && fast.c.R[8] > .95, kmh(fast.lip)); ok(`${id}: falls as fast as gravity says`, Math.abs(fast.fall / fast.n - 9.81) < .6, (fast.fall / fast.n).toFixed(2) + ' m/s2');
}
const end = L => L.i > Q.b + 4 && L.i < Q.b + 60; for (const id of ['roadster', 'muscle']) { const a = go(id, Q.a * T.ds - 90, 17, end), b = go(id, Q.a * T.ds - 90, 31, end); ok(`${id}: too slow for the corkscrew at ${kmh(17)}, and falls off`, a.left || !a.done); ok(`${id}: round it at ${kmh(31)}`, b.done && !b.left && b.c.R[8] > .95); }
/* from a standing start the tiny car can't reach the speed, and takes the road round the buses. The supercar can. */
{ const a = go('city', B.s - B.run, 0, over), b = go('supercar', B.s - B.run, 0, over); ok('the tiny car goes round', a.done && a.round, a.lip && kmh(a.lip)); ok('the supercar goes over', b.done && !b.round, kmh(b.lip)); }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
