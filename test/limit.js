const { Car, G } = require('../js/physics.js'), CARS = require('../js/cars.js');
const flat = (x, y, i, o) => { o.z = 0; o.nx = o.ny = 0; o.nz = 1; o.mu = 1; o.crr = 0.012; };
for (const s of CARS) for (const mode of ['lift', 'power', 'handbrake']) for (const aids of [false, true]) {
  const c = new Car(s, flat); const R = 60; c.reset(R, 0, Math.PI / 2); c.aids = { auto: true, abs: true, esc: aids, tc: aids };
  let pre = 0; let vt = Math.sqrt(s.real.skid[0] * G * R) * (mode === 'handbrake' ? 0.85 : 0.965), t = 0, I = 0, hold = 0, mb = 0, frozen = 0;
  for (let i = 0; i < 16000; i++) {
    const rad = Math.hypot(c.p[0], c.p[1]), e = rad - R, th = Math.atan2(c.p[1], c.p[0]), de = c.v[0] * Math.cos(th) + c.v[1] * Math.sin(th);
    if (i < 12000) { I = Math.max(-1, Math.min(1, I + e * 2e-5)); c.in.steer = Math.max(-1, Math.min(1, (Math.atan(s.wheelbase / R) + .03 * e + .05 * de) / (s.steerLock * Math.PI / 180) + I)); c.in.throttle = Math.max(0, Math.min(i < 9000 ? .35 : 1, (vt - c.speed) * .5 + .15)); if (i > 9000) pre = Math.max(pre, Math.abs(Math.atan2(c.vb[1], c.vb[0]))); if (i === 11999) hold = c.speed / vt; }
    else { if (mode === 'lift') c.in.throttle = 0; if (mode === 'power') c.in.throttle = 1; if (mode === 'handbrake') { c.in.throttle = 0; c.in.handbrake = i < 12700 ? 1 : 0; } if(c.speed>3) mb = Math.max(mb, Math.abs(Math.atan2(c.vb[1] - 0, c.vb[0]))); }
    c.step(.001);
  }
  console.log(s.id.padEnd(4), mode.padEnd(10), aids ? 'aids on ' : 'aids off', 'max body slip', (mb * 57.3).toFixed(0) + ' deg  | before: slip', (pre * 57.3).toFixed(1), 'speed/target', hold.toFixed(2));
}
