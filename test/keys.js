/* Steering with keys, which are only up or down: a tap must be a nudge, and holding must still turn the car as hard as it can. Every car, at three speeds, through the page's own steering. node test/keys.js [car id] */
const { at, hold, slip } = require('./corner.js'), CARS = require('../js/cars.js'), Hands = require('../js/hands.js'); let bad = 0;
const ok = (name, good, more = '') => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', name, more); };
/* key(t) says which key is down after t ms. fps: the keys are read once a picture, the physics runs in 1 ms steps. */
const run = (s, kmh, key, ms = 2500, fps = 60, feel = {}) => { const c = at(s, kmh, true), h = new Hands(), g = [], reach = []; Object.assign(h.feel, feel); let wheel = 0; let next = 0, slide = 0; for (let i = 0; i < ms; i++) { if (i >= next) { h.steer(c, key(i), 1 / fps, false); next += 1000 / fps; } hold(c, kmh / 3.6); c.step(.001); g.push(c.gs[1]); reach.push(h.reach); wheel = Math.max(wheel, Math.abs(c.steer) * 180 / Math.PI * s.steerRatio); slide = Math.max(slide, Math.abs(slip(c))); } return { g, reach, wheel, slide, c, turned: c.yaw * 180 / Math.PI, most: Math.max(...g.map(Math.abs)) }; };
for (const s of CARS.filter(c => !process.argv[2] || c.id === process.argv[2])) for (const kmh of [50, 90, 130]) {
  const tap = run(s, kmh, t => t < 80 ? 1 : 0), full = run(s, kmh, () => 1), t90 = full.g.findIndex(g => g > full.most * .9), beat = run(s, kmh, t => t % 300 < 80 ? 1 : 0, 4000), late = beat.g.slice(2000), mean = late.reduce((a, b) => a + b) / late.length, flick = run(s, kmh, t => t < 600 ? 1 : t < 1400 ? -1 : 0, 3000), name = `${s.id} at ${kmh} km/h:`;
  ok(`${name} a tap is a nudge`, tap.most > .02 && tap.most < full.most * .2, `${tap.most.toFixed(2)} g of ${full.most.toFixed(2)}, ${tap.turned.toFixed(1)}°`);
  ok(`${name} and the steering wheel hardly moves`, tap.wheel < 16, `${tap.wheel.toFixed(0)}°`);
  ok(`${name} the wheel eases back after it`, Math.abs(tap.reach.at(-1)) < .01);
  ok(`${name} taps in a row hold a gentle bend`, mean > .04 && mean < full.most * .5 && Math.max(...late) - Math.min(...late) < full.most * .2, `${mean.toFixed(2)} g, ${Math.min(...late).toFixed(2)} to ${Math.max(...late).toFixed(2)}`);
  ok(`${name} holding reaches all the grip soon`, full.most > s.real.skid[0] * .9 && t90 < 800, `90% after ${t90} ms`);
  ok(`${name} one side to the other`, Math.min(...flick.g.slice(600, 1400)) < -full.most * .7 && flick.slide < 25, `${Math.max(...flick.g.slice(0, 700)).toFixed(2)} to ${Math.min(...flick.g.slice(600, 1400)).toFixed(2)} g, slide ${flick.slide.toFixed(0)}°`);
}
{ const s = CARS[0], h = new Hands(), c = at(s, 90, true); c.in.steer = .08; h.steer(c, 0, 1 / 60, false); ok('taking over from the autopilot does not jerk the wheel', c.in.steer > .07 && c.in.steer <= .08, c.in.steer.toFixed(3)); }
{ const a = run(CARS[0], 90, t => t < 200 ? 1 : 0, 2500, 60), b = run(CARS[0], 90, t => t < 200 ? 1 : 0, 2500, 30); ok('a slow computer steers alike', Math.abs(a.turned / b.turned - 1) < .25, `${a.turned.toFixed(1)}° and ${b.turned.toFixed(1)}°`); }
for (const s of [CARS[0], CARS.at(-1)]) { const t = run(s, 5, t => t < 80 ? 1 : 0); ok(`${s.id} at walking pace: a tap hardly moves the steering wheel`, t.wheel < 16, `${t.wheel.toFixed(0)}°`); }
/* the player's sliders, at their ends */
{ const s = CARS[0], short = t => t < 80 ? 1 : 0, long = () => 1, tap = v => run(s, 60, short, 2500, 60, { tap: v }), t50 = f => { const r = run(s, 90, long, 2500, 60, f); return r.g.findIndex(g => g > r.most / 2); }, left = v => { const r = run(s, 90, t => t < 700 ? 1 : 0, 2500, 60, { back: v }); const i = r.reach.slice(700).findIndex(x => Math.abs(x) < .1); return i < 0 ? 1800 : i; };
  const a = [0, 50, 100].map(v => tap(v).most); ok('slider: tap strength', a[0] < a[1] * .5 && a[2] > a[1] * 2, a.map(x => x.toFixed(2) + ' g').join(', '));
  const b = [0, 50, 100].map(v => t50({ wait: v })); ok('slider: time before it speeds up', b[0] < b[1] && b[2] > b[1] + 100, b.join(', ') + ' ms'); const d = [0, 50, 100].map(v => t50({ fast: v })); ok('slider: speed when held', d[0] > d[1] + 50 && d[2] < d[1], d.join(', ') + ' ms');
  const e = [0, 50, 100].map(left); ok('slider: back to straight', e[0] > e[1] * 1.5 && e[2] < e[1] * .7 && e[2] > 0, e.join(', ') + ' ms');
  for (const f of [{ tap: 100, wait: 0, fast: 100, back: 100 }, { tap: 0, wait: 100, fast: 0, back: 0 }]) for (const fps of [20, 144]) { const r = run(s, 90, t => t < 500 ? 1 : 0, 6000, fps, f), x = r.reach.slice(520); ok(`sliders all at one end, ${fps} pictures a second: straightens without swinging past`, Math.min(...x) >= 0 && x.at(-1) < .1, x.at(-1).toFixed(3)); } }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
