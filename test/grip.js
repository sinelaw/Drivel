/* The extra grip of arcade and easy: with it no car rolls over or lifts two wheels on a flat road, whatever the driver does with wheel, brake and handbrake, and every car really corners harder. node test/grip.js */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Hands = require('../js/hands.js'), Easy = require('../js/easy.js'); let bad = 0;
const flat = (x, y, i, g) => { g.z = 0; g.nx = 0; g.ny = 0; g.nz = 1; g.mu = 1; g.surf = 0; g.rib = 0; g.h = 0; };
function drive(s, extra) {
  const r = { up: 1, side: 0, lift: 0 };
  for (const v0 of [12, 20, 30, 42]) for (const how of ['hold', 'slalom', 'brake', 'handbrake']) {
    const c = new Car(s, flat), h = new Hands(); c.extra = extra; c.aids = { auto: true, abs: true, tc: true, esc: true }; c.p = [0, 0, s.cg + 0.02]; for (let i = 0; i < 500; i++) c.step(0.001);
    for (let i = 0; i < 30000 && c.speed < v0; i++) { c.in.throttle = 1; c.step(0.001); }
    for (let i = 0; i < 6000; i++) {
      if (i % 16 === 0) h.steer(c, how === 'slalom' && Math.floor(i / 900) % 2 ? -1 : 1, 0.016, false); c.in.throttle = how === 'brake' ? 0 : 0.5; c.in.brake = how === 'brake' && i > 800 ? 1 : 0; c.in.handbrake = how === 'handbrake' && i > 300 && i < 1200 ? 1 : 0; c.step(0.001);
      r.up = Math.min(r.up, c.R[8]); if (i > 1000) r.side = Math.max(r.side, Math.abs(c.gs[1])); if (c.w.filter(w => w.Fz < 1).length > 1) r.lift += 0.001;
    }
  }
  return r;
}
for (const s of CARS) { const a = drive(s, 1), b = drive(s, Easy.GRIP), good = b.up > 0.95 && b.lift < 0.3 && b.side > a.side * 1.3; if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', s.id, `${a.side.toFixed(2)} g sideways as real, ${b.side.toFixed(2)} g with extra grip, two wheels up ${b.lift.toFixed(1)} s`); }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
