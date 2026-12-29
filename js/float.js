/* A car in the water: it hits the surface, floats, fills up and sinks. physics.js calls push() in every step and adds what it returns to the other forces on the car.

   The car is some thirty blocks: cabin, engine bay, boot, tyres. Each block feels the water on its own, so the car pitches, rolls and settles by itself:
   Lift: the weight of the water a block pushes aside, less that of the water that has got into it. Metal alone lifts about a third of a car's weight; it is the air inside that keeps it up.
   Blow: a block that goes under has to set the water around it moving, and the car pays for that with its own speed (von Karman, 1929). Flat on its belly that hurts, nose first much less.
   Drag, and the water that has to move along with the car, which makes it slow to start, stop and turn.
   Leaks: water comes in by the seams low in the doors and floor as fast as its pressure drives it, over the sill of an open car, and through the windows if the blow has broken them. Inside it
   runs to the lowest corner. The engine is the heavy end, so that end goes down first.
   The engine stops for good once it has breathed water.

   sea.level(x, y, depth, t) gives the height of the surface. Test: node test/float.js */
(function (root) {
  const G = 9.81, RHO = 1025, { min, max, abs, sqrt, hypot } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const SEAMS = .046, BOOT = .010, BAY = .25;                                     // m2 that let water in: cabin, boot, and the engine bay, which is open below
  const SCREEN = .45, BREAK = 25;                                                 // m2 of broken window, and the blow that breaks it, g
  const SPLIT = 8;                                                                // steps between looks at the waves and the leaks
  class Float {
    sub = 0; under = 0; dead = false; broken = false; gulp = 0; air = 0; blow = 0; slam = 0; n = 0; lag = 0; S0 = 0; gx = 0; gy = 0; rise = 0; fresh = true;
    constructor(s, car) {
      this.spec = s; this.m = car.m; const cg = s.cg, C = s.cabin, rear = s.front < .5, L = s.wheelbase, W = s.wid / 2 - .10, top = s.hgt - .06, cells = [], tanks = [];
      const xf = car.a - (rear ? .10 : .50), xr = -car.b + (rear ? .75 : .30), metal = .33e-3 * s.mass, size = s.len * s.wid / 8;
      /* a box of n blocks: x and z from and to, air and metal in m3 */
      const tank = (name, x0, x1, z0, z1, n, air, solid, holes) => {
        const T = { name, air, water: 0, level: -1e9, flow: 0, cells: [], holes: holes.map(([x, y, z, area]) => ({ x, y, z: z - cg, area })) }, [nx, ny, nz] = n, N = nx * ny * nz, dx = (x1 - x0) / nx, dy = 2 * W / ny, dz = (z1 - z0) / nz; tanks.push(T);
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) { const c = { x: x0 + (i + .5) * dx, y: -W + (j + .5) * dy, z: z0 + (k + .5) * dz - cg, dx, dy, dz, air: air / N, solid: solid * (nz === 1 ? 1 : k === 0 ? .46 : .54 / (nz - 1)) / (nx * ny), f: 0, w: 0, share: dx * dy * dz, at: 0, tall: 0, wheel: -1 }; T.cells.push(c); cells.push(c); }
        return T;
      };
      const mid = (xf + xr) / 2, sill = .88, bay = [rear ? car.tail + .15 : xf, rear ? xr : car.nose - .15], hold = [rear ? xf : car.tail + .15, rear ? car.nose - .15 : xr];
      this.cabin = tank('cabin', xr, xf, .24, top, [3, 2, 3], C.room, metal * .4, [...[xf, xr].flatMap(x => [W, -W].map(y => [x, y, .26, SEAMS / 4])), [mid, W, sill, C.gap / 2], [mid, -W, sill, C.gap / 2]]);
      this.bay = tank('bay', bay[0], bay[1], .20, .78, [2, 2, 2], .22 * size, metal * .4, [[(bay[0] + bay[1]) / 2, 0, .22, BAY]]);
      this.boot = tank('boot', hold[0], hold[1], .28, .85, [2, 2, 2], .34 * size, metal * .2, [[(hold[0] + hold[1]) / 2, 0, .32, BOOT]]);
      const all = cells.reduce((a, c) => a + c.share, 0); for (const c of cells) c.share /= all;
      for (const w of car.w) { const t = w.front ? s.tyre.F : s.tyre.Rr; cells.push({ x: w.x, y: w.y, z: w.hub, dx: 2 * t.R, dy: t.w, dz: 2 * t.R, air: 0, solid: Math.PI * (t.R ** 2 - t.rim ** 2) * t.w * .9, f: 0, w: 0, share: 0, at: 0, tall: 0, wheel: w.i }); }
      this.cells = cells; this.tanks = tanks;
      /* drag areas and the water set moving, along, across and up */
      this.S = [.45 * s.wid * s.hgt, .95 * s.len * s.hgt * .8, 1.15 * s.len * s.wid * .9]; const box = RHO * s.len * s.wid * s.hgt * .6; this.M = [.12 * box, .55 * box, .95 * box];
      this.mouth = [rear ? car.tail + .7 : car.nose - .45, 0, (rear ? .84 : .68) - cg];                       // where the engine breathes
      this.F = new Float64Array(6); this.A = new Float64Array(3); this.J = new Float64Array(3); this.reset();
    }
    reset() { for (const T of this.tanks) { T.water = 0; T.level = -1e9; T.flow = 0; } for (const c of this.cells) c.f = c.w = 0; this.sub = this.under = 0; this.dead = this.broken = false; this.gulp = this.air = this.blow = this.slam = 0; this.n = 0; this.lag = 0; this.S0 = 0; this.gx = this.gy = this.rise = 0; this.fresh = true; }
    /* what must be remembered of a drive: enough to go on just as wet */
    keep() { return this.sub > 0 || this.tanks.some(T => T.water > 0) || this.dead ? { water: this.tanks.map(T => T.water), dead: this.dead, broken: this.broken } : null; }
    restore(d) { this.reset(); if (!d) return; this.tanks.forEach((T, i) => { T.water = clamp(+d.water?.[i] || 0, 0, T.air); }); this.dead = !!d.dead; this.broken = !!d.broken; }
    /* how full the cabin is, 0 to 1 */
    get flood() { return this.cabin.water / this.cabin.air; }
    height(c, x, y, z) { const R = c.R; return c.p[2] + R[6] * x + R[7] * y + R[8] * z; }
    surface(R, x, y, z) { return this.S0 + this.gx * (R[0] * x + R[1] * y + R[2] * z) + this.gy * (R[3] * x + R[4] * y + R[5] * z); }

    /* the waves around the car, and the water inside it */
    look(dt, c, sea) {
      const [x, y] = c.p, dep = -c.w[0].g.z, t = sea.t, D = 1.5, h = sea.level(x, y, dep, t), was = this.S0; this.S0 = h; this.gx = (sea.level(x + D, y, dep, t) - h) / D; this.gy = (sea.level(x, y + D, dep, t) - h) / D;
      this.rise = dt === 0 ? 0 : clamp((h - was) / dt - this.gx * c.v[0] - this.gy * c.v[1], -3, 3);
      let air = 0; for (const T of this.tanks) {
        T.flow = 0; const E = c.R, tall = q => abs(E[6]) * q.dx + abs(E[7]) * q.dy + abs(E[8]) * q.dz; let lo = 1e9, hi = -1e9; for (const q of T.cells) { q.at = this.height(c, q.x, q.y, q.z); q.tall = tall(q); lo = min(lo, q.at - q.tall / 2); hi = max(hi, q.at + q.tall / 2); }
        for (const o of T.holes) { const z = this.height(c, o.x, o.y, o.z), area = o.area + (this.broken && T === this.cabin && o.z + this.spec.cg > .5 ? SCREEN / 2 : 0), head = clamp(max(this.surface(E, o.x, o.y, o.z) - z, 0) - max(T.level - z, 0), -1.2, 1.2); T.flow += .6 * area * Math.sign(head) * sqrt(2 * G * abs(head)); }
        const before = T.water; T.water = clamp(before + T.flow * dt, 0, T.air); T.flow = dt ? (T.water - before) / dt : 0; if (T.flow > 0) air += T.flow;
        /* it lies level, in the lowest part */
        if (T.water <= 1e-6) { T.level = -1e9; for (const q of T.cells) q.w = 0; continue; }
        const want = T.water / T.air * T.cells.length; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; let s = 0; for (const q of T.cells) s += clamp((m - q.at) / q.tall + .5, 0, 1); s < want ? lo = m : hi = m; } T.level = (lo + hi) / 2; for (const q of T.cells) q.w = clamp((T.level - q.at) / q.tall + .5, 0, 1);
      }
      this.air = air; this.under = h - this.height(c, 0, 0, this.spec.hgt - this.spec.cg);
      const [mx, my, mz] = this.mouth, wet = this.surface(c.R, mx, my, mz) > this.height(c, mx, my, mz); this.gulp = wet ? this.gulp + dt : 0; if (this.gulp > .4) this.dead = true;
    }

    /* Fills F with the push of the water, forces then turning forces in the car's axes, and A and J with what it adds to the car's weight and to its resistance to turning. False when the car is dry */
    push(dt, c, sea) {
      const { F, A, J, S, M } = this, R = c.R, o = c.o, vb = c.vb; this.lag += dt;
      if (this.n++ % SPLIT === 0) { this.look(this.fresh ? 0 : this.lag, c, sea); this.lag = 0; }
      F.fill(0); A.fill(0); J.fill(0); let sub = 0, slam = 0, hit = 0; const nx = R[6] - this.gx * R[0] - this.gy * R[3], ny = R[7] - this.gx * R[1] - this.gy * R[4], nz = R[8] - this.gx * R[2] - this.gy * R[5], r = this.rise, v0 = vb[0] - r * R[6], v1 = vb[1] - r * R[7], v2 = vb[2] - r * R[8], half = .5 * RHO;
      for (const q of this.cells) {
        const { x, y, z } = q, tall = abs(R[6]) * q.dx + abs(R[7]) * q.dy + abs(R[8]) * q.dz, f = clamp((this.surface(R, x, y, z) - this.height(c, x, y, z)) / tall + .5, 0, 1), df = this.fresh ? 0 : max(0, f - q.f) / dt; q.f = f; if (!f && !q.w) continue;
        const lift = RHO * G * (f * (q.solid + q.air) - q.w * q.air); let fx = lift * nx, fy = lift * ny, fz = lift * nz;
        const u0 = v0 + o[1] * z - o[2] * y, u1 = v1 + o[2] * x - o[0] * z, u2 = v2 + o[0] * y - o[1] * x;
        if (q.share) {
          const k = q.share, a = k * f, d = half * a * sqrt(u0 * u0 + u1 * u1 + u2 * u2); sub += a; fx -= d * S[0] * u0; fy -= d * S[1] * u1; fz -= d * S[2] * u2;
          if (df) { const j = k * df, b0 = j * M[0] * u0, b1 = j * M[1] * u1, b2 = j * M[2] * u2; fx -= b0; fy -= b1; fz -= b2; hit += hypot(b0, b1, b2); slam += b0 * u0 + b1 * u1 + b2 * u2; }
          const m0 = a * M[0], m1 = a * M[1], m2 = a * M[2], w = RHO * q.w * q.air; A[0] += m0 + w; A[1] += m1 + w; A[2] += m2 + w; J[0] += (m2 + w) * y * y + (m1 + w) * z * z; J[1] += (m2 + w) * x * x + (m0 + w) * z * z; J[2] += (m1 + w) * x * x + (m0 + w) * y * y;
        } else if (q.wheel >= 0) {                                                      // a spinning wheel paddles, though badly, and the water brakes it
          const w = c.w[q.wheel], s = w.om * w.R - u0, p = half * f * w.width * w.R * .05 * s * abs(s); fx += p * Math.cos(w.delta); fy += p * Math.sin(w.delta); w.om -= dt * clamp(half * f * w.width * w.R * .3 * s * abs(s) * w.R / this.spec.wheelI, -abs(w.om) * 20, abs(w.om) * 20);
        }
        F[0] += fx; F[1] += fy; F[2] += fz; F[3] += y * fz - z * fy; F[4] += z * fx - x * fz; F[5] += x * fy - y * fx;
      }
      this.fresh = false; this.sub = sub; this.slam = max(this.slam * (1 - dt * 6), slam / 1000); this.blow = max(this.blow * (1 - dt * 6), hit / this.m / G); if (hit / this.m / G > BREAK) this.broken = true;
      return sub > 0 || A[0] > 0 || F[2] !== 0;
    }
  }
  root.Float = Float; if (typeof module !== 'undefined') module.exports = Float;
})(typeof window !== 'undefined' ? window : globalThis);
