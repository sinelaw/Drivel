/* Steering with keys, which are only up or down: a tap must be a nudge, and holding must still turn the car as hard as it can. Every car, at three speeds, through the page's own steering. node test/keys.js [car id] */
const { at, hold, slip } = require('./corner.js'), CARS = require('../js/cars.js'), Hands = require('../js/hands.js'); let bad = 0;
const ok = (name, good, more = '') => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', name, more); };
/* key(t) says which key is down after t ms. fps: the keys are read once a picture, the physics runs in 1 ms steps. */
const run = (s, kmh, key, ms = 2500, fps = 60) => { const c = at(s, kmh, true), h = new Hands(), g = [], reach = []; let next = 0, slide = 0; for (let i = 0; i < ms; i++) { if (i >= next) { h.steer(c, key(i), 1 / fps, false); next += 1000 / fps; } hold(c, kmh / 3.6); c.step(.001); g.push(c.gs[1]); reach.push(h.reach); slide = Math.max(slide, Math.abs(slip(c))); } return { g, reach, slide, c, turned: c.yaw * 180 / Math.PI, most: Math.max(...g.map(Math.abs)) }; };
for (const s of CARS.filter(c => !process.argv[2] || c.id === process.argv[2])) for (const kmh of [50, 90, 130]) {
  const tap = run(s, kmh, t => t < 80 ? 1 : 0), full = run(s, kmh, () => 1), t90 = full.g.findIndex(g => g > full.most * .9), beat = run(s, kmh, t => t % 300 < 80 ? 1 : 0, 4000), late = beat.g.slice(2000), mean = late.reduce((a, b) => a + b) / late.length, flick = run(s, kmh, t => t < 600 ? 1 : t < 1200 ? -1 : 0, 3000), name = `${s.id} at ${kmh} km/h:`;
  ok(`${name} a tap is a nudge`, tap.most > .02 && tap.most < full.most * .2, `${tap.most.toFixed(2)} g of ${full.most.toFixed(2)}, ${tap.turned.toFixed(1)}°`);
  ok(`${name} the wheel eases back after it`, Math.abs(tap.reach.at(-1)) < .01);
  ok(`${name} taps in a row hold a gentle bend`, mean > .04 && mean < full.most * .5 && Math.max(...late) - Math.min(...late) < full.most * .2, `${mean.toFixed(2)} g, ${Math.min(...late).toFixed(2)} to ${Math.max(...late).toFixed(2)}`);
  ok(`${name} holding reaches all the grip soon`, full.most > s.real.skid[0] * .9 && t90 < 700, `90% after ${t90} ms`);
  ok(`${name} one side to the other`, Math.min(...flick.g.slice(600, 1200)) < -full.most * .7 && flick.slide < 25, `${Math.max(...flick.g.slice(0, 700)).toFixed(2)} to ${Math.min(...flick.g.slice(600, 1300)).toFixed(2)} g, slide ${flick.slide.toFixed(0)}°`);
}
{ const s = CARS[0], h = new Hands(), c = at(s, 90, true); c.in.steer = .08; h.steer(c, 0, 1 / 60, false); ok('taking over from the autopilot does not jerk the wheel', c.in.steer > .07 && c.in.steer <= .08, c.in.steer.toFixed(3)); }
{ const a = run(CARS[0], 90, t => t < 200 ? 1 : 0, 2500, 60), b = run(CARS[0], 90, t => t < 200 ? 1 : 0, 2500, 30); ok('a slow computer steers alike', Math.abs(a.turned / b.turned - 1) < .25, `${a.turned.toFixed(1)}° and ${b.turned.toFixed(1)}°`); }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
