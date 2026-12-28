/* How long each gear change interrupts drive, how it feels, and what the driveshafts do when the throttle is stamped on. */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), flat = (x, y, i, o) => { o.z = 0; o.nx = o.ny = 0; o.nz = 1; o.mu = 1; o.crr = .012; };
for (const s of CARS) {
  const d = new Car(s, flat); d.reset(0, 0, 0); d.in.throttle = 1; let k = 0, g0 = 0, lost = 0, out = []; for (let i = 0; i < 16000 && out.length < 3; i++) { const g = d.gs[0]; d.step(.001); if (d.shiftT > 0 && !k) { k = i; g0 = g; lost = 0; } if (k) { if (d.gs[0] < g0 * .3) lost++; if (i - k > 700) { out.push(`${d.gear - 1}-${d.gear}: ${lost} ms`); k = 0; } } }
  // downshift 3 to 2 while braking, engine speed against what second gear needs when the clutch closes
  const c = new Car(s, flat); c.reset(0, 0, 0); c.in.throttle = 1; while (c.gear < 3 || c.shiftT > 0) c.step(.001); c.aids.auto = false; c.in.throttle = 0; c.in.brake = .3; while (c.shaft() * c.ratio(2) * 9.549 > s.engine.redline * .72) c.step(.001); c.in.brake = 0; for (let i = 0; i < 300; i++) c.step(.001); c.shift(2); let jolt = 0; const base = c.gs[0]; while (c.shiftT > 0) c.step(.001); const err = c.rpm - c.shaft() * c.ratio(2) * 9.549; for (let i = 0; i < 300; i++) { c.step(.001); jolt = Math.max(jolt, Math.abs(c.gs[0] - base)); }
  // stamp on the throttle in second
  for (let i = 0; i < 1500; i++) c.step(.001); c.in.throttle = 1; const T = []; let p = 0, pp = 0; for (let i = 0; i < 1500; i++) { c.step(.001); if (p > pp && p >= c.twist && T.length < 5) T.push(i); pp = p; p = c.twist; }
  console.log(s.id.padEnd(4), 'drive lost', out.join(', '), '| rev match error', err | 0, 'rpm, jolt', jolt.toFixed(2), 'g | shaft peaks at ms', T.join(' '), 'twist', (c.twist * 57.3).toFixed(1), 'deg');
}
