/* In and out of the loops along the very edge: nothing may stop a car that slides along the rail and on past its end. Slides every car down both sides, in the three levels, at two speeds. node test/exits.js [car|all] [all: show every line] */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Track = require('../js/track.js'), Easy = require('../js/easy.js'), T = Track.build('stunt', 3), L = Track.spot(), [, , one = 'all', all] = process.argv; let bad = 0, n = 0;
for (const s of CARS) if (one === 'all' || one === s.id) for (const level of ['real', 'arcade', 'easy']) for (const q of T.loops) for (const end of ['in', 'out']) for (const side of [1, -1]) for (const v of [12, 30]) {
  const c = new Car(s, T.ground), aid = new Easy(T, c), i = end === 'out' ? q.b - 3 : q.a - 20, half = Math.max(...c.corners.map(b => b[1])); if (level !== 'real') c.extra = Easy.GRIP; c.aids = { auto: true, abs: true, tc: true, esc: true };
  T.place(c, i * T.ds, side * (4.15 - half)); const t = [T.tx[i], T.ty[i], 0]; for (let k = 0; k < 3; k++) c.v[k] = t[k] * v; for (const w of c.w) w.om = v / w.R;
  let worst = 0, at = 0;                                                                // the most speed along the road that one push takes, in m/s
  const until = end === 'out' ? q.b + 24 : q.a - 1;
  for (let k = 0; k < 4000; k++) { c.in.throttle = 0.3; c.in.steer = side * 0.02; c.step(0.001); if (k % 2) continue; T.locate(c.p[0], c.p[1], 11, L, c.p[2]); if (L.i >= until) break; const was = c.v[0] * L.tx + c.v[1] * L.ty; T.walls(c); if (level === 'easy') aid.field(false); const lost = was - c.v[0] * L.tx - c.v[1] * L.ty; if (lost > worst) { worst = lost; at = L.i - (end === 'out' ? q.b : q.a); } }
  const good = worst < 0.15 * v; n++; if (!good) bad++; if (all || !good) console.log(good ? 'ok  ' : 'FAIL', s.id, level, 'loop', q.k + 1, end, side > 0 ? 'left' : 'right', v, 'm/s: loses', worst.toFixed(1), 'm/s at once,', at, 'points from its end');
}
console.log(bad ? `FAIL ${bad} of ${n}` : `ok   nothing stops a car along the edges of the loops, ${n} tries`); process.exit(bad ? 1 : 0);
