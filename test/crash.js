/* Crashes, falls and hard landings: the ground stops a car, and never swallows it or throws it into the air. node test/crash.js [track]   track: flat, bank, forest, stunt, drift, endless */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Track = require('../js/track.js'), only = process.argv[2]; let bad = 0, seed = 1;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
const rnd = () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; return ((seed ^ seed >>> 14) >>> 0) / 4294967296; }, any = (a, b) => a + (b - a) * rnd();
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]], turn = (axis, a) => [0, 1, 2, 3].map(k => k ? (k === axis ? Math.sin(a / 2) : 0) : Math.cos(a / 2));
const bank = k => { const n = 1 / Math.hypot(k, 1); return { ground: (x, y, i, o) => { o.z = k * y; o.nx = 0; o.ny = -k * n; o.nz = n; o.mu = 0.9; o.crr = 0.02; o.surf = 0; o.rib = false; return o; } }; };
/* all the energy of motion and height there is, for each kilogram of car */
const energy = c => { let e = c.m * (c.v[0] ** 2 + c.v[1] ** 2 + c.v[2] ** 2) / 2 + c.m * 9.81 * c.p[2]; for (let k = 0; k < 3; k++) e += c.I[k] * c.o[k] ** 2 / 2; for (const w of c.w) e += c.spec.wheelI * w.om ** 2 / 2; return e / c.m; };
const N = 48;
for (const id of ['flat', 'bank', 'forest', 'stunt', 'drift', 'endless']) if (!only || only === id) {
  const T = id === 'flat' ? bank(0) : id === 'bank' ? bank(0.4) : Track.build(id, 3), g = {}; for (const fast of [false, true]) { const name = fast ? `${id} at 250 to 400 km/h` : id; let gain = 0, deep = 0, who = '', where = '';
  for (let n = 0; n < N; n++) {
    seed = n * 7919 + 13; const c = new Car(CARS[n % CARS.length], T.ground), falls = n % 3, V = fast ? any(70, 110) : any(8, 50); if (T.place) T.place(c, T.net ? T.net.start + any(0, 600) : any(0, T.length)); const way = c.yaw + (falls ? any(-3.1, 3.1) : any(-0.5, 0.5));
    if (falls) { c.q = mul(mul(turn(3, any(-3.1, 3.1)), turn(2, any(-1.5, 1.5))), turn(1, any(-3.1, 3.1))); c.p[2] += any(2.5, 10); c.o = [any(-6, 6), any(-4, 4), any(-4, 4)]; c.rot(); } else for (const w of c.w) w.om = V / w.R;
    c.v = [Math.cos(way) * V, Math.sin(way) * V, falls ? fast ? any(-30, 0) : any(-8, 8) : 0]; c.aids.auto = false; c.gear = 0; c.we = 0; const past = [];           // out of gear and with the engine off, nothing may add to its energy
    for (let i = 0; i < 6000; i++) {
      c.step(0.001); if (T.walls && i % 2 === 0) T.walls(c); if (i % 5) continue;
      const e = energy(c); past.push(e); if (past.length > 60) past.shift(); const up = e - Math.min(...past); if (up > gain) { gain = up; who = `${c.spec.id}, crash ${n}`; }
      if (!c.w[0].g.rib) for (const k of c.corners) { const R = c.R, z = c.p[2] + R[6] * k[0] + R[7] * k[1] + R[8] * k[2]; T.ground(c.p[0] + R[0] * k[0] + R[1] * k[1] + R[2] * k[2], c.p[1] + R[3] * k[0] + R[4] * k[1] + R[5] * k[2], 12, g, z); const d = g.rib ? 0 : (g.z - z) * g.nz; if (d > deep) { deep = d; where = `${c.spec.id}, crash ${n}`; } }
    }
  }
  /* springs and tyres give back what they took, which is worth a hop of a metre or two */
  ok(`${name}: ${N} crashes, none thrown`, gain < 28, `at most ${(gain / 9.81).toFixed(1)} m worth of energy (${who})`); if (id !== 'stunt') ok(`${name}: none buried`, deep < (fast ? 1.3 : 0.65), `a corner at most ${deep.toFixed(2)} m deep (${where})`);          // in the stunt park a car can hang over the edge of a bus, which is a step in the ground
} }
/* Tumbling freely in the air, however fast, a car keeps the energy of its spin */
if (!only || only === 'flat') { const c = new Car(CARS[1], bank(0).ground), spin = () => c.I.reduce((e, I, k) => e + I * c.o[k] ** 2 / 2, 0); c.p[2] = 500; c.aids.auto = false; c.gear = 0; c.o = [40, 40, 35]; for (const w of c.w) w.c = -0.11; const was = spin(); for (let i = 0; i < 2000; i++) c.step(0.001); ok('a fast tumble keeps its energy', Math.abs(spin() / was - 1) < 0.02, `${(spin() / was * 100).toFixed(1)}% left after 2 s`); }
/* A car thrown to where no road has been laid yet must feel the same ground as one that finds the roads there */
if (!only || only === 'endless') {
  const A = Track.build('endless', 4), B = Track.build('endless', 4), a = {}, b = {}, i = B.net.start / 2 | 0; let worst = 0, n = 0; seed = 5; B.net.ensure(B.x[i], B.y[i], 2600);
  for (let k = 0; k < 4000; k++) { const x = B.x[i] + any(-2400, 2400), y = B.y[i] + any(-2400, 2400); A.ground(x, y, 0, a, 0); n++; } seed = 5; A.net.ensure(B.x[i], B.y[i], 2600); for (let k = 0; k < 4000; k++) { const x = B.x[i] + any(-2400, 2400), y = B.y[i] + any(-2400, 2400); A.ground(x, y, 0, a, 0); B.ground(x, y, 0, b, 0); worst = Math.max(worst, Math.abs(a.z - b.z)); }
  ok('endless: the ground stays the same once a road is laid nearby', worst < 0.3, `${n} places, at most ${worst.toFixed(2)} m apart`);
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
