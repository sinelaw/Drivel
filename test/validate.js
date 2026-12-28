const { Car, G } = require('../js/physics.js'), CARS = require('../js/cars.js');
const flat = (x, y, i, o) => { o.z = 0; o.nx = o.ny = 0; o.nz = 1; o.mu = 1; o.crr = 0.012; o.surf = 0; };
const dt = 0.001, only = process.argv[2];
const ok = c => { for (const v of [...c.p, ...c.v, ...c.o, ...c.q, c.we]) if (!isFinite(v)) throw Error('NaN at ' + c.time); };
const mk = s => { const c = new Car(s, flat); for (let i = 0; i < 1500; i++) c.step(dt); return c; };
for (const s of CARS) {
  if (only && s.id !== only) continue;
  const r = {}; let c = mk(s); ok(c);
  r.settle = c.w.map(w => Math.round(w.Fz)).join('/') + ' ideal ' + Math.round(c.w[0].Fz0) + '/' + Math.round(c.w[2].Fz0) + ' creep ' + c.v[0].toFixed(3) + ' rpm ' + c.rpm.toFixed(0);
  // drag strip (1 ft rollout is not subtracted)
  c.in.throttle = 1; c.in.brake = 1; for (let i = 0; i < 1500; i++) c.step(dt); c.in.brake = 0; r.hold = (c.p[0]).toFixed(2) + 'm ' + c.rpm.toFixed(0);
  const x0 = c.p[0], t0 = c.time; let last = 0, gears = [];
  while (c.time - t0 < 90) {
    c.step(dt); const v = c.v[0] * 3.6, t = c.time - t0, d = c.p[0] - x0;
    if (!r.t100 && v >= 100) r.t100 = t; if (!r.t200 && v >= 200) r.t200 = t; if (!r.qm && d >= 402.3) { r.qm = t; r.qmv = v; }
    if (c.gear !== last) { gears.push(c.gear + '@' + t.toFixed(1)); last = c.gear; }
  }
  ok(c); r.top = c.v[0] * 3.6; r.gears = gears.join(' ');
  // braking from 100
  c = mk(s); c.in.throttle = 1; while (c.v[0] * 3.6 < 104) c.step(dt); c.in.throttle = 0; while (c.v[0] * 3.6 > 100) c.step(dt);
  let x1 = c.p[0]; c.in.brake = 1; while (c.v[0] > 0.05) c.step(dt); r.stop100 = c.p[0] - x1; for (let i = 0; i < 2000; i++) c.step(dt); r.rest = c.v[0].toFixed(4);
  // skidpad: hold 45.7 m radius, creep speed up, record best sustained lateral g
  c = mk(s); const Rr = 45.72; c.reset(Rr, 0, Math.PI / 2); let vt = 12, best = 0, I = 0, avg = 0, off = 0; c.aids.esc = false;
  for (let i = 0; i < 60000; i++) {
    const rad = Math.hypot(c.p[0], c.p[1]), e = rad - Rr, th = Math.atan2(c.p[1], c.p[0]) + Math.PI / 2, de = c.v[0] * Math.cos(th - Math.PI / 2) + c.v[1] * Math.sin(th - Math.PI / 2);
    let hd = Math.atan2(c.v[1], c.v[0]) - th; I = Math.max(-1, Math.min(1, I + e * dt * 0.02));
    c.in.steer = Math.max(-1, Math.min(1, (Math.atan(s.wheelbase / Rr) + 0.04 * e + 0.05 * de) / (s.steerLock * Math.PI / 180) + I));
    vt += dt * 0.22; const ve = vt - c.speed; c.in.throttle = Math.max(0, Math.min(1, ve * 0.5 + 0.12)); 
    c.step(dt); avg += (c.speed * c.speed / rad / G - avg) * dt / 1.5;
    if (Math.abs(e) < 0.8) best = Math.max(best, avg); else if (i > 8000 && Math.abs(e) > 2.5) { off = c.time; break; }
  }
  ok(c); r.skid = best; r.endBeta = (Math.atan2(c.vb[1], c.vb[0]) * 57.3).toFixed(1);
  // weave at 120 km/h, aids off, to look for instability
  c = mk(s); c.aids.esc = false; c.in.throttle = 1; while (c.v[0] * 3.6 < 120) c.step(dt); c.in.throttle = 0.3; let mx = 0;
  for (let i = 0; i < 3000; i++) { c.in.steer = i < 500 ? 0.06 : i < 1000 ? -0.06 : 0; c.step(dt); mx = Math.max(mx, Math.abs(c.o[2])); } ok(c); r.weave = `peak ${mx.toFixed(2)} rad/s, after ${c.o[2].toFixed(4)}`;
  const f = (k, d = 1) => `${r[k] ? r[k].toFixed(d) : '-'} (real ${(s.real[k] || []).map(x => +x.toFixed(2)).join('-') || '?'})`;
  console.log(`\n${s.basis}\n 0-100 ${f('t100', 2)}  0-200 ${f('t200')}  400m ${f('qm')} @${r.qmv.toFixed(0)}  top ${f('top', 0)}  100-0 ${f('stop100')}  skid ${f('skid', 2)} beta ${r.endBeta}\n rest ${r.rest}  weave ${r.weave}\n ${r.settle} hold ${r.hold}\n ${r.gears}`);
}
