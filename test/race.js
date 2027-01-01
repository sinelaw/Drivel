/* Races, with the autopilot in the player's place: everyone waits for the start, everyone gets home, and the order is right. node test/race.js [track] [size] */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Track = require('../js/track.js'), { Field } = require('../js/rivals.js'), { Race } = require('../js/race.js'); require('../js/drifter.js'); let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); }, only = process.argv[2], size = +process.argv[3] || 1;
for (const [track, id, seed] of [['forest', 'roadster', 1], ['stunt', 'tourer', 1], ['drift', 'roadster', 1], ['endless', 'roadster', 3], ['endless', 'supercar', 8]]) {
  if (only && only !== track) continue; const T = Track.build(track, seed), c = new Car(CARS.find(c => c.id === id), T.ground), F = new Field(T, c, 3), name = track + ' ' + seed; c.grip = T.def.grip || 1;
  if (T.endless) T.place(c, T.net.start); else T.place(c, ...Field.grid(T, 3)); const d = F.player.driver = new Track.Driver(T, c, 0.92, 0.7); F.weather(c, 1, 99); let t = Date.now(); const R = new Race(T, F, size); t = Date.now() - t; d.find(false);
  if (R.course) { const L = R.course; ok(`${name}: a course that never turns back or meets itself`, L.bad === 0 && L.at[L.M - 1] > R.length, `${R.length / 1000} km, ${L.turns.length} junctions, picked in ${t} ms`); }
  const p0 = F.all.map(e => [...e.car.p]); R.begin(); let moved = 0, off = 0, back = 0, t1 = 0, tried = F.cars.map(() => 0); const put = F.put; F.put = (...a) => { back++; put.apply(F, a); };
  for (let i = 0; i < 700000 && R.cars.some(q => q.time === null); i++) {
    if (i % 5 === 0) d.drive(0.005); if (R.held) c.in.brake = 1; F.touch(0.001); c.step(0.001); if (i % 2 === 0) T.walls(c); F.step(0.001); t1 = i / 1000;
    F.cars.forEach((e, k) => { tried[k] = Math.max(tried[k], e.driver.pace); }); if (i % 16 === 0) { const n = R.tick(0.016); if (n === 'go') moved = Math.max(...F.all.map((e, k) => Math.hypot(e.car.p[0] - p0[k][0], e.car.p[1] - p0[k][1]))); off = Math.max(off, ...R.cars.map(q => q.off)); if (T.endless) T.net.ensure(c.p[0], c.p[1], 300); }
  }
  const o = R.order(); ok(`${name}: nobody moves before the start`, moved < 0.5, moved.toFixed(2) + ' m'); ok(`${name}: everyone finishes`, R.cars.every(q => q.time !== null) && back <= 2, o.map(q => `${q.mine ? 'player' : q.e.spec.id} ${q.time?.toFixed(1) ?? q.gone.toFixed(0) + ' m'}`).join(', ') + `, put back ${back}, off the course ${off.toFixed(1)} s, ${t1.toFixed(0)} s`);
  ok(`${name}: the others race as hard as they mean to`, tried.every((p, k) => p > 0.85 && (!k || p < tried[k - 1])), tried.map(p => p.toFixed(2)).join(' ')); if (track === 'stunt') ok('stunt: the best of them is as quick as a good player, who took 1:33.8 in a car like these', Math.min(...R.cars.filter(q => !q.mine).map(q => q.time ?? 1e9)) < 94);
  ok(`${name}: in the order of their times`, o.every((q, k) => !k || q.time >= o[k - 1].time) && R.phase === 'done'); R.leave(); for (let i = 0; i < 3000; i++) F.step(0.001); ok(`${name}: and they drive on after it, or wait for a player who is far behind`, F.cars.every(e => e.car.speed > 3 || e.lead > 60 || track === 'stunt'), F.cars.map(e => `${(e.car.speed * 3.6).toFixed(0)} km/h, ${e.lead.toFixed(0)} m ahead`).join('; '));
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
