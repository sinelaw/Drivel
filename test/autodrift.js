/* How well the autopilot drifts. node test/autodrift.js [laps] [-v] */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), { build, Driver } = require('../js/track.js'), { slide, SET } = require('../js/drifter.js'), T = build('drift');
function run(set, laps = 2, o = {}) {
  const c = new Car(CARS.find(c => c.id === 'coupe'), T.ground); c.grip = T.def.grip * (o.grip || 1); c.aids.tc = c.aids.esc = false; T.place(c, o.at ?? T.length - 14, 0); for (let i = 0; i < 400; i++) c.step(.001); const d = new Driver(T, c, .92), D = slide(d, set || {}); d.find(false);
  const L = {}, r = { t: 0, slide: 0, deg: 0, v: 0, off: 0, hit: 0, spin: 0, jerk: 0, laps: [], gap: 0, hb: 0, max: 0, seg: [] }; let prev = o.at ?? T.length - 14, st = 0, start = null, gap = 0, bad = 0, wild = 0, ps = 0;
  for (let i = 0; i < laps * 130000 && r.laps.length < laps; i++) {
    if (i % 5 === 0) { d.drive(.005); r.jerk += Math.abs(c.in.steer - ps); ps = c.in.steer; } c.step(.001); if (i % 2 === 0) { const h = T.walls(c); if (h > .5) r.hit = Math.max(r.hit, h); }
    if (i % 10) continue; T.locate(c.p[0], c.p[1], 11, L, c.p[2]); if (prev > T.length * .9 && L.s < T.length * .1) { if (start !== null) r.laps.push(+(c.time - start).toFixed(1)); start = c.time; } prev = L.s;
    if (start === null) continue; const b = Math.atan2(c.vb[1], c.vb[0]) * 57.3, a = Math.abs(b); r.t += .01; r.v += c.speed * .01; if (c.speed > 6 && a > 12 && a < 75) { r.slide += .01; r.deg += a * .01; gap = 0; r.max = Math.max(r.max, a); } else { gap += .01; r.gap = Math.max(r.gap, gap); }
    if (a > 85 && c.speed > 2 || c.speed < 2) { if (!wild) r.spin++; wild = 1; } else if (a < 40) wild = 0; if (c.w.filter(w => w.g.surf >= 2).length > 1) { r.off += .01; if (r.off > 1 && !r.where) r.where = L.s | 0; } r.hb += c.in.handbrake * .01; if (o.v && i % 1000 === 0) console.log('s', L.s.toFixed(0), 'k', (D.K[L.i] * 1000).toFixed(0), 'v', c.speed.toFixed(1), '/', D.V[L.i].toFixed(1), 'tail', b.toFixed(0), '/', (D.B[L.i] * 57.3).toFixed(0), 'd', L.d.toFixed(1), 'st', c.in.steer.toFixed(2), 'th', c.in.throttle.toFixed(2), 'br', c.in.brake.toFixed(2), 'hb', c.in.handbrake, 'g', c.gear, 'rpm', c.rpm | 0);
    if (o.quick && (r.spin > 3 || r.off > 15 || c.time > 25 && start === null)) break;
  }
  if (r.t < 1) r.t = 1; r.share = r.slide / r.t; r.mean = r.deg / (r.slide || 1); r.kmh = r.v / r.t * 3.6; r.score = r.share * 100 + Math.min(r.mean, 42) * 1.2 + Math.min(r.kmh, 80) * .5 - r.off * 4 / laps - r.spin * 25 / laps - (r.hit > 1 ? 15 + r.hit * 2 : 0) - r.jerk / r.t * 6 - r.gap * 2 - (r.laps.length < laps ? 60 : 0); return r;
}
const show = r => `score ${r.score.toFixed(0)}  sliding ${(r.share * 100).toFixed(0)}% of the lap, mean angle ${r.mean.toFixed(0)}, most ${r.max.toFixed(0)}, ${r.kmh.toFixed(0)} km/h, laps ${r.laps.join(' ')}, spins ${r.spin}, off road ${r.off.toFixed(1)} s, wall ${r.hit.toFixed(1)}, longest gap ${r.gap.toFixed(1)} s, handbrake ${r.hb.toFixed(1)} s, steering ${(r.jerk / r.t).toFixed(1)}`;
module.exports = { run, show, SET, T }; if (require.main === module) console.log(show(run({}, +process.argv[2] || 2, { v: process.argv.includes('-v') })));
