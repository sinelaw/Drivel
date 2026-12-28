/* Throw the cars into sharp corners at speed and measure what a test track would. node test/corner.js [car id] */
const { Car, G } = require('../js/physics.js'), CARS = require('../js/cars.js'), D = 180 / Math.PI;
const flat = (x, y, i, o) => { o.z = 0; o.nx = o.ny = 0; o.nz = 1; o.mu = 1; o.crr = 0.012; }, cl = (v, a, b) => Math.max(a, Math.min(b, v));
/* the page's own steering: a finger or key asks for the most the front tyres can use, plus the slide helper */
const wheel = (c, st, dt, analog = true) => { const s = c.spec, v = Math.max(1, Math.abs(c.vb[0])), lock = s.steerLock / D, use = Math.min(lock, Math.atan(s.wheelbase * s.real.skid[0] * 9.81 * c.grip / (v * v)) + s.tyre.apkF / D * 1.05), beta = c.vb[0] > 5 ? Math.atan2(c.vb[1], c.vb[0]) : 0, caught = cl((Math.abs(beta) - .05) * 12, 0, 1), help = cl((beta * .8 - c.o[2] * .16) * caught, -.55, .55), want = cl((st * use + help) / lock, -1, 1), rate = Math.max(caught * 5, (analog ? 4.5 : st === 0 ? 2.8 : 1.5 * cl(use / lock * 1.6, .22, 1))); c.in.steer += cl(want - c.in.steer, -rate * dt, rate * dt); };
const at = (s, kmh, aids, grip = 1) => { const c = new Car(s, flat); c.grip = grip; c.reset(0, 0, 0); for (let i = 0; i < 300; i++) c.step(.001); const v = kmh / 3.6; c.v[0] = v; for (const w of c.w) { w.om = v / w.R; w.T = 70; w.Tc = 60; } let g = 1; while (g < c.ratios.length && v / c.w[2].R * c.ratios[g - 1] * 9.549 > s.engine.redline * .8) g++; c.gear = c.nextGear = g; c.og = c.shaft(); c.we = c.og * c.ratio(g); c.aids = { auto: true, abs: true, esc: aids, tc: aids }; return c; };
const hold = (c, v) => { c.in.throttle = cl((v - c.speed) * .5 + .12 + (v / 90) ** 2 * .6, 0, 1); };
const roll = c => Math.asin(cl(c.R[7], -1, 1)) * D, slip = c => c.speed > 3 ? Math.atan2(c.vb[1], c.vb[0]) * D : 0;
module.exports = { at, wheel, hold, roll, slip, flat, cl };
if (require.main === module) for (const s of CARS.filter(c => !process.argv[2] || c.id === process.argv[2])) {
  console.log('\n' + s.name + `, real cornering limit ${s.real.skid[0]} g`);
  for (const aids of [true, false]) for (const k of [60, 100, 150, 200]) for (const how of ['hold', 'lift', 'brake']) {
    const c = at(s, k, aids), v = k / 3.6; let pg = 0, ms = 0, mr = 0, air = 0, t90 = 0, sg = 0, n = 0, py = 0, Y = [], flip = false;
    for (let i = 0; i < 4000; i++) { wheel(c, 1, .001); if (how === 'hold') hold(c, v); else { c.in.throttle = 0; c.in.brake = how === 'brake' && i > 300 ? Math.min(1, (i - 300) / 150) : 0; } c.step(.001); Y.push(c.o[2]); if (c.speed > 4) { pg = Math.max(pg, Math.abs(c.gs[1])); ms = Math.max(ms, Math.abs(slip(c))); mr = Math.max(mr, Math.abs(roll(c))); } air = Math.max(air, c.w.filter(w => w.Fz < 1).length); if (c.R[8] < .3) flip = true; if (i > 1200 && i < 2200) { sg += Math.abs(c.gs[1]); n++; } }
    py = Math.max(...Y.slice(0, 1200)); t90 = Y.findIndex(y => y > py * .9);
    console.log(`${aids ? 'aids on ' : 'aids off'} ${String(k).padStart(3)} km/h ${how.padEnd(5)} peak ${pg.toFixed(2)} g, held ${(sg / n).toFixed(2)} g, turn-in ${t90} ms, slide ${ms.toFixed(0)}°, roll ${mr.toFixed(1)}°, wheels up ${air}, speed after 4 s ${(c.speed * 3.6).toFixed(0)}${flip ? ' ROLLED OVER' : ''}`);
  }
}
