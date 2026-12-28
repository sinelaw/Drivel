/* Can each car start and hold a powered slide? A simple driver flicks the car, then balances throttle and countersteer. Aids off. */
const { Car, G } = require('../js/physics.js'), CARS = require('../js/cars.js');
const flat = (x, y, i, o) => { o.z = 0; o.nx = o.ny = 0; o.nz = 1; o.mu = 1; o.crr = 0.012; }, D = 57.3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
for (const s of CARS) {
  /* power oversteer: steady 20 m bend in second gear, then floor it */
  { const R = 22, c = new Car(s, flat); c.reset(R, 0, Math.PI / 2); c.aids = { auto: true, abs: true, esc: false, tc: false }; let I = 0, mb = 0, wide = 0, spin = 0, vt = Math.sqrt(s.real.skid[0] * G * R) * .90;
    for (let i = 0; i < 9500; i++) { const rad = Math.hypot(c.p[0], c.p[1]), e = rad - R, th = Math.atan2(c.p[1], c.p[0]), de = c.v[0] * Math.cos(th) + c.v[1] * Math.sin(th); if (i < 8000) { I = clamp(I + e * 3e-5, -1, 1); c.in.steer = clamp((Math.atan(s.wheelbase / R) + .03 * e + .05 * de) / (s.steerLock / D) + I, -1, 1); c.in.throttle = clamp((vt - c.speed) * .5 + .15, 0, 1); } else { c.in.throttle = 1; mb = Math.max(mb, -Math.atan2(c.vb[1], c.vb[0]) * D); wide = Math.max(wide, e); spin = Math.max(spin, c.w[2].kap, c.w[0].kap); } c.step(.001); }
    console.log(s.id, 'floor it in a slow bend: tail angle', mb.toFixed(0), 'deg, ran wide', wide.toFixed(1), 'm, wheel slip', spin.toFixed(2)); }
  /* held drift */
  let best = null; for (const target of [20, 30]) for (const v0 of [12, 16]) for (const kick of [0, .5]) { const c = new Car(s, flat); c.reset(0, 0, 0); c.aids = { auto: false, abs: true, esc: false, tc: false }; for (let i = 0; i < 300; i++) c.step(.001); c.in.throttle = 1; let n = 0; c.aids.auto = true; while (c.speed < v0 && n++ < 9000) c.step(.001); c.aids.auto = false; if (c.gear !== 2) c.shift(2); for (let i = 0; i < 300; i++) c.step(.001);
    let held = 0, run = 0, bs = 0, m = 0, vs = 0; for (let i = 0; i < 14000; i++) { const b = -Math.atan2(c.vb[1], Math.max(1, c.vb[0])) * D; /* + = tail out in a left turn */ const db = (b - bs) * 1000; bs = b; m += (db - m) * .02;
      if (i < 900 && b < target * .7) { c.in.steer = .55; c.in.throttle = i > 250 ? 1 : 0; c.in.handbrake = i > 250 && i < 250 + kick * 1000 ? 1 : 0; } else { c.in.handbrake = 0; const e = b - target; c.in.steer = clamp((-b - .9 * e - .10 * m + 14) / s.steerLock, -1, 1); c.in.throttle = clamp(.62 - e * .025 - m * .004, 0, 1); }
      c.step(.001); if (b > 10 && b < 55 && c.speed > 5) { run++; vs += c.speed; held = Math.max(held, run); } else run = 0; }
    if (!best || held > best.held) best = { held, target, v0, kick, v: vs / 14000 }; }
  console.log(s.id, 'longest held drift', (best.held / 1000).toFixed(1), 's of 14', JSON.stringify(best));
}
