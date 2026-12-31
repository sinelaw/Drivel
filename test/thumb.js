/* Touch steering with the extra grip of arcade and easy: gentle near the middle at any speed, all of the grip at the edge, and a player with human reactions and an unsteady thumb changes lanes without swinging past. The red ends of the rail are where the tyres have no more to give. node test/thumb.js */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Hands = require('../js/hands.js'), Easy = require('../js/easy.js'), { abs, max, min, sign, atan2, sqrt } = Math; let bad = 0;
const flat = (x, y, i, g) => { g.z = 0; g.nx = 0; g.ny = 0; g.nz = 1; g.mu = 1; g.surf = 0; g.rib = 0; g.h = 0; }, ok = (n, c, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
const at = (s, v) => { const c = new Car(s, flat); c.extra = Easy.GRIP; c.aids = { auto: true, abs: true, tc: true, esc: true }; c.p = [0, 0, s.cg + 0.02]; for (let i = 0; i < 300; i++) c.step(0.001); c.v[0] = v; for (const w of c.w) w.om = v / w.R; return c; }, pace = (c, v) => { c.in.throttle = max(0, min(1, (v - c.vb[0]) * 0.6 + 0.15)); };
/* how hard the car corners, in g, with the thumb held at d */
function hold(s, v, d) { const c = at(s, v), h = new Hands(); let g = 0; for (let i = 0; i < 1800; i++) { if (i % 16 === 0) { h.steer(c, Hands.thumb(c, d), 0.016, true); pace(c, v); } c.step(0.001); if (i >= 1000) g += abs(c.o[2] * c.vb[0]) / 9.81 / 800; } return g; }
/* a lane change of 3.5 m. The player sees how fast the car is going sideways and how fast it should be, and the thumb follows a quarter of a second later and never quite holds still. Returns how far the car swings past, and the mean distance from the new lane */
function lane(s, v, thumb) {
  const c = at(s, v), h = new Hands(), seen = []; let sum = 0, over = 0, shake = 0, seed = 7; const rn = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
  for (let i = 0; i < 9000; i++) { const goal = i < 1000 ? 0 : 3.5; if (i % 16 === 0) { shake += rn() * 0.12 - shake * 0.08; seen.push((atan2(goal - c.p[1], v * 0.9) - atan2(c.R[3], c.R[0])) * v * 0.16); h.steer(c, thumb(c, max(-1, min(1, (seen.at(-16) || 0) + shake / 2))), 0.016, true); pace(c, v); } c.step(0.001); if (i >= 1000) { sum += (c.p[1] - goal) ** 2 / 8000; over = max(over, c.p[1] - goal); } }
  return [over, sqrt(sum)];
}
let now = 0, then = 0;
for (const s of CARS) for (const v of [25, 40]) {
  const g = [0.2, 0.5, 0.8].map(d => hold(s, v, d)), [over, off] = lane(s, v, Hands.thumb), [was, far] = lane(s, v, (c, d) => sign(d) * abs(d) ** 1.35); now += over / CARS.length / 2; then += was / CARS.length / 2;
  ok(`${s.id} at ${v * 3.6} km/h`, g[0] < 0.35 && g[1] > g[0] * 2.5 && g[2] > g[1] * 1.3 && over < 2, `${g.map(x => x.toFixed(2)).join(', ')} g at a fifth, half and four fifths of the pad. Swings ${over.toFixed(1)} m past a new lane, ${was.toFixed(1)} m with the curve of real, ${off.toFixed(1)} and ${far.toFixed(1)} m off on average`);
}
ok('the car swings far less than with the curve of real', now < then * 0.7, `${now.toFixed(1)} m on average, ${then.toFixed(1)} m with that curve`);
/* The red on the rail, in each level: where it starts the car already corners almost as hard as it can, and farther out it gains little. Rain leaves less room */
const push = (s, v, extra, d, wet = 1) => { const c = at(s, v), h = new Hands(); let g = 0, room = 1; c.extra = extra; c.grip = wet; for (const w of c.w) { w.T = 70; w.Tc = 60; } for (let i = 0; i < 1800; i++) { if (i % 16 === 0) { h.steer(c, Hands.thumb(c, i < 300 ? 0 : d), 0.016, true); pace(c, v); const r = h.room(c, 0.016); if (d === 0) room = r[0]; } c.step(0.001); if (i >= 1000) g += abs(c.o[2] * c.vb[0]) / 9.81 / 800; } return [g, room]; };
for (const s of CARS) for (const extra of [1, Easy.GRIP]) { const v = 25, red = push(s, v, extra, 0)[1], wet = push(s, v, extra, 0, 0.6)[1], here = push(s, v, extra, red)[0], best = max(...[0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map(d => push(s, v, extra, d)[0])); ok(`${s.id} ${extra > 1 ? 'arcade' : 'real'}: the red starts where the grip ends`, here > best * 0.8 && push(s, v, extra, red * 0.5)[0] < best * 0.8 && wet < red, `at ${red.toFixed(2)} of the pad: ${here.toFixed(2)} of ${best.toFixed(2)} g. In rain at ${wet.toFixed(2)}`); }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
