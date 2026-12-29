/* Cars left on their roof, side, nose or tail must come back onto their wheels where they lie, pushed no faster than the physics allows. node test/flip.js */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), Track = require('../js/track.js'); let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
const slope = k => { const n = 1 / Math.hypot(k, 1); return (x, y, i, o) => { o.z = k * y; o.nx = 0; o.ny = -k * n; o.nz = n; o.mu = 0.5; o.crr = 0.05; o.surf = 2; o.rib = false; return o; }; };
const POSE = { roof: [Math.PI, 0], 'roof, tilted': [2.8, 0.1], 'left side': [-Math.PI / 2, 0], 'right side': [Math.PI / 2, 0], nose: [0, 1.5], tail: [0, -1.5] };
/* drop the car in the given pose, let it settle, and wait for it to be righted */
function lay(spec, ground, place, [roll, pitch], walls, gas = 0) {
  const c = new Car(spec, ground); place(c); c.q = mul(mul(c.q, [Math.cos(pitch / 2), 0, Math.sin(pitch / 2), 0]), [Math.cos(roll / 2), Math.sin(roll / 2), 0, 0]); c.p[2] += Math.abs(pitch) > 1 ? 2.3 : 0.7; c.rot(); c.in.throttle = gas; c.in.brake = gas ? 0 : 1;
  let up = null, spin = 0, jump = 0, from = null, t = 0, was = [...c.p], lift = 0; const hold = () => c.upright()[2] > 0.95 && c.w.every(w => w.Fz > 0);
  for (let i = 0; i < 30000 && up === null; i++) { t = i / 1000; if (i % 16 === 0 && c.rescue(0.016) && !from) from = [...c.p]; c.step(0.001); if (walls && i % 2) walls(c); jump = Math.max(jump, Math.hypot(c.p[0] - was[0], c.p[1] - was[1], c.p[2] - was[2])); was = [...c.p]; if (c.righting) { spin = Math.max(spin, Math.hypot(...c.o)); lift = Math.max(lift, c.p[2] - from[2]); } if (hold() && !c.righting && i > 1500) up = t; }
  const q = from || c.p, moved = Math.hypot(c.p[0] - q[0], c.p[1] - q[1]); return { c, up, spin, jump, moved, lift, helped: !!from };
}
/* What is left to gravity goes with the square root of size, so a small car may drop onto its wheels a little quicker */
for (const s of CARS) for (const k of [0, 0.25]) {
  const r = Object.entries(POSE).map(([n, a]) => [n, lay(s, slope(k), c => c.reset(0, 0, 0), a)]), worst = f => Math.max(...r.map(q => q[1][f]));
  ok(`${s.id} on ${k ? 'a 14 degree bank' : 'the flat'}`, r.every(([, q]) => q.up !== null && q.moved < 5 && q.spin < 4.2 * Math.max(1, Math.sqrt(1.735 / s.wid)) && q.jump < 0.02), r.map(([n, q]) => `${n} ${q.up === null ? 'NEVER' : q.up.toFixed(1) + ' s'}`).join(', ') + `; moved up to ${worst('moved').toFixed(1)} m, turned at up to ${worst('spin').toFixed(1)} rad/s`);
}
{ const r = lay(CARS[0], slope(0), c => c.reset(0, 0, 0), POSE.roof, null, 1); ok('with the gas held down', r.up !== null); }
{ const c = new Car(CARS[0], slope(0.5)); c.in.brake = c.in.handbrake = 1; let n = 0; for (let i = 0; i < 6000; i++) { if (i % 16 === 0 && c.rescue(0.016)) n++; c.step(0.001); } ok('a car standing on a steep bank is left alone', n === 0); }
/* on the real tracks, on and beside the road, and against the walls */
for (const t of ['forest', 'stunt', 'drift', 'endless']) {
  const T = Track.build(t, 3), out = []; let n = 0;
  for (const s of [CARS[1], CARS[4]]) for (const [d, at] of [[0, 200], [6, 700], [-9, 1100], [99, 500], [-99, 900]]) for (const p of ['roof', 'left side', 'right side']) {
    const S = T.safe((T.net ? T.net.start : 0) + at), i = Math.floor(S / T.ds || S / 2), side = Math.abs(d) < 50 ? d : Math.sign(d) * ((d > 0 ? T.wl : T.wr)[i] - s.wid * 0.6);
    const r = lay(s, T.ground, c => T.place(c, S, side), POSE[p], T.walls); n++; if (r.up === null || r.moved > 8) out.push(`${s.id} ${p} at ${S.toFixed(0)} m, ${side.toFixed(0)} m aside: ${r.up}, moved ${r.moved.toFixed(1)}, up ${r.c.upright()[2].toFixed(2)}`);
  }
  ok(`${t}: ${n} cars righted where they lay`, !out.length, out.join('; '));
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
