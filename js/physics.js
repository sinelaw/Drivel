/* Vehicle dynamics, integrated at 1 kHz.
   Written from scratch after studying TORCS's simuv2 engine. Body frame: x forward, y left, z up.
   Wheels: 0 front-left, 1 front-right, 2 rear-left, 3 rear-right.

   ground(x, y, wheelIndex, out, z) must fill out = { z, nx, ny, nz, mu, crr, surf }. On a loop, where one spot on the map can have
   road above and below it, ground sets out.rib and gives out.h, the distance from the point (x, y, z) to the road along its normal.
   A wheel on a rock gets the same from things.under(), which sets out.rock. */
(function (root) {
  const G = 9.81, RHO = 1.2, RPM = 30 / Math.PI, AMB = 22;
  const { sin, cos, tan, atan, atan2, sqrt, abs, min, max, sign, hypot, exp, PI } = Math;
  const Float = root.Float || require('./float.js');
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* Pacejka shape, normalised so the peak is 1 at slip 1. C sets how much grip is left when sliding. */
  function shape(C, E) {
    const target = tan(PI / (2 * C)); let lo = 0, hi = 20;
    for (let i = 0; i < 60; i++) { const B = (lo + hi) / 2; (B - E * (B - atan(B)) < target) ? lo = B : hi = B; }
    const B = (lo + hi) / 2;
    return s => { const b = B * s; return sin(C * atan(b - E * (b - atan(b)))); };
  }
  const MF = shape(1.42, 0.1), OPEN = { preload: 0, power: 0, coast: 0 };          // OPEN: a differential that never locks

  function lookup(curve, x) {
    if (x <= curve[0][0]) return curve[0][1];
    for (let i = 1; i < curve.length; i++) if (x < curve[i][0]) {
      const a = curve[i - 1], b = curve[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
    }
    return curve[curve.length - 1][1];
  }

  class Car {
    /* where it is, how it turns and moves, and the state of engine, gearbox and driving aids: reset() sets them for a start */
    p = [0, 0, 0]; q = [1, 0, 0, 0]; v = [0, 0, 0]; o = [0, 0, 0]; vb = [0, 0, 0]; acc = [0, 0, 0]; gs = [0, 0, 0]; azb = 0; esc = [0, 0, 0, 0]; steady = [[0, 0]];
    we = 0; boost = 0; spin = 0.05; air = 0; gear = 1; shiftT = 0; nextGear = 1; cut = 0; shiftHold = 0; clutchT = 1; og = 0; twist = 0; upHold = 0; tcCut = 1; steer = 0; te = 0; thr = 0; hit = 0; scrape = 0; time = 0;
    idleI = 0.1; absOn = 0; tcOn = 0; escOn = 0; steerTq = 0; speed = 0; odo = 0; lock = 0; over = 0; launching = false; load = 0; down = 0; lastLow = 0; cx = 0; tc = 0;
    gg = { z: 0, nx: 0, ny: 0, nz: 1, mu: 1, crr: 0, surf: 0, rib: false, hole: false, rock: false, h: 0 }; ug = { z: 0, nx: 0, ny: 0, nz: 1, mu: 1, crr: 0, surf: 0, rib: false, hole: false, rock: false, h: 0 };      // what lies under the bodywork, and under the car's middle
    righting /*: {t: Number, dir: Number, next: Number} | Null */ = null;
    film /*: ((Number, Number) => Number) | Null */ = null;                         // film(x, y): millimetres of water on the road
    sea /*: {t: Number, level: (Number, Number, Number, Number) => Number} | Null */ = null;      // the open water, see float.js
    things /*: Things | Null */ = null;                                             // rocks and plants that it can run into, see smash.js
    constructor(spec, ground) {
      this.spec = spec; this.ground = ground; this.grip = 1; this.extra = 1; this.wind = [0, 0]; this.rub = 0;       // grip: what the weather leaves of it. extra: 1 for real tyres, more for the easier levels. wind: m/s over the ground. rub: how hard it rubs along another car, 0 to 1
      this.aids = { abs: true, tc: true, esc: true, auto: true };
      this.in = { throttle: 0, brake: 0, steer: 0, handbrake: 0, clutch: 0 };
      const s = spec, m = this.m = s.mass, L = s.wheelbase;
      const a = this.a = L * (1 - s.front), b = this.b = L * s.front;
      this.ms = m - 4 * s.unsprung;
      const Iz = m * a * b * s.yawIndex;
      this.I = [m * s.kRoll * s.kRoll, Iz * 0.95, Iz];
      this.ratios = s.gears.map(g => g * s.final); this.revRatio = -s.reverse * s.final;
      this.w = [0, 1, 2, 3].map(i => {
        const f = i < 2, left = i % 2 === 0, t = f ? s.tyre.F : s.tyre.Rr, k = f ? s.trackF : s.trackR;
        const Fz0 = m * G * (f ? s.front : 1 - s.front) / 2, kt = 230000 + 250000 * (t.w - 0.2);
        return {
          i, front: f, side: left ? 1 : -1, x: f ? a : -b, y: (left ? 1 : -1) * k / 2,
          R: t.R, width: t.w, Fz0, kt, hub: t.R - Fz0 / kt - s.cg, F0: Fz0 - s.unsprung * G,
          k: f ? s.springF : s.springR, bump: f ? s.bumpF : s.bumpR, reb: f ? s.rebF : s.rebR, rc: f ? s.rcF : s.rcR,
          mu: f ? s.tyre.muF : s.tyre.muR, apk: tan((f ? s.tyre.apkF : s.tyre.apkR) * PI / 180), kpk: s.tyre.kpk,
          g: { z: 0, nx: 0, ny: 0, nz: 1, mu: 1, crr: 0.012, surf: 0, rib: false, hole: false, rock: false, h: 0 },
          c: 0, cv: 0, om: 0, ang: 0, kap: 0, alp: 0, Fz: Fz0, Fx: 0, Fy: 0, T: 45, Tc: 40, disc: 60, absF: 1, Fs: 0, slip: 0, delta: 0, vx: 0, vy: 0, tb: 0, Ftq: 0, water: 0, Re: 0, lift: 0, muNow: 0, slide: 0
        };
      });
      this.fzRef = m * G / 4;
      this.R = new Float64Array(9);
      const hx = s.len / 2, hy = s.wid / 2, zb = 0.13 - s.cg, zt = s.hgt - s.cg - 0.05;
      this.nose = this.a + (s.len - L) * 0.48; this.tail = this.nose - s.len;
      this.corners = [];
      for (const x of [this.nose, this.tail]) for (const y of [hy, -hy]) this.corners.push([x, y, zb + (x > 0 ? 0.07 : 0.11)]);      // bumpers sweep up at the ends, as on the drawn bodies
      for (const x of [hx * 0.15, -hx * 0.45]) for (const y of [hy * 0.7, -hy * 0.7]) this.corners.push([x, y, zt]);
      /* where the body sits down on a wheel whose suspension and tyre have no give left */
      this.seats = this.w.map(w => [w.x, w.y, w.hub + s.travel + 0.05 - w.R * 0.6]);
      this.hull = new Float(s, { a, b, m, nose: this.nose, tail: this.tail, w: this.w });
      const fan = s.engine.turbo;
      if (fan !== null) this.steady = s.engine.curve.map(([rpm]) => { this.spin = 0.05; this.boost = 0; for (let i = 0; i < 6000; i++) this.turbo(0.002, fan, rpm, 1, 1120); return [rpm, this.boost]; });   // boost with time to settle at full throttle: the torque curve was measured with it
      this.reset(0, 0, 0);
    }

    /* where the car is and how it moves, to write down, and to go on from there another time */
    keep() { return { p: this.p, q: this.q, v: this.v, o: this.o, we: this.we, gear: this.gear, nextGear: this.nextGear, shiftT: this.shiftT, shiftHold: this.shiftHold, upHold: this.upHold, clutchT: this.clutchT, cut: this.cut, thr: this.thr, tcCut: this.tcCut, twist: this.twist, boost: this.boost, spin: this.spin, air: this.air, idleI: this.idleI, steer: this.steer, lock: this.lock, og: this.og, cx: this.cx, azb: this.azb, tcOn: this.tcOn, vb: this.vb, gs: this.gs, esc: this.esc, w: this.w.map(({ c, cv, om, ang, T, Tc, disc, kap, alp, Fz, Fs, absF, slip, delta }) => ({ c, cv, om, ang, T, Tc, disc, kap, alp, Fz, Fs, absF, slip, delta })) }; }
    restore(d) {
      this.p = [...d.p]; this.q = [...d.q]; this.v = [...d.v]; this.o = [...d.o]; this.we = d.we; this.gear = d.gear; this.nextGear = d.nextGear; this.shiftT = d.shiftT; this.shiftHold = d.shiftHold; this.upHold = d.upHold; this.clutchT = d.clutchT; this.cut = d.cut; this.thr = d.thr; this.tcCut = d.tcCut; this.twist = d.twist; this.boost = d.boost; this.spin = d.spin; this.air = d.air; this.idleI = d.idleI; this.steer = d.steer; this.lock = d.lock;
      if (d.gs) { this.og = d.og; this.cx = d.cx; this.azb = d.azb; this.tcOn = d.tcOn; this.vb = [...d.vb]; this.gs = [...d.gs]; this.esc = [...d.esc]; }            // not in what was written down by older versions
      this.w.forEach((w, i) => { const k = d.w[i]; w.c = k.c; w.cv = k.cv; w.om = k.om; w.ang = k.ang; w.T = k.T; w.Tc = k.Tc; w.disc = k.disc; w.kap = k.kap; w.alp = k.alp; w.Fz = k.Fz; w.Fs = k.Fs; w.absF = k.absF; w.slip = k.slip; w.delta = k.delta; });
    }
    reset(x, y, yaw) {
      const g = { z: 0, nx: 0, ny: 0, nz: 1, mu: 1, crr: 0, surf: 0, rib: false, hole: false, rock: false, h: 0 };
      this.ground(x, y, 0, g, 0);
      const pitch = g.nx * cos(yaw) + g.ny * sin(yaw), roll = -(-g.nx * sin(yaw) + g.ny * cos(yaw));
      this.p = [x, y, g.z + this.spec.cg + 0.01];
      const cy = cos(yaw / 2), sy = sin(yaw / 2), cp = cos(pitch / 2), sp = sin(pitch / 2), cr = cos(roll / 2), sr = sin(roll / 2);
      this.q = [cr * cp * cy + sr * sp * sy, sr * cp * cy - cr * sp * sy, cr * sp * cy + sr * cp * sy, cr * cp * sy - sr * sp * cy];
      this.v = [0, 0, 0]; this.o = [0, 0, 0]; this.vb = [0, 0, 0]; this.acc = [0, 0, 0]; this.gs = [0, 0, 0]; this.azb = 0;
      this.we = this.spec.engine.idle / RPM; this.boost = 0; this.spin = 0.05; this.air = 0; this.gear = 1; this.shiftT = 0; this.nextGear = 1; this.cut = 0;
      this.shiftHold = 0; this.clutchT = 1; this.og = 0; this.twist = 0; this.upHold = 0; this.tcCut = 1; this.steer = 0; this.te = 0; this.thr = 0; this.hit = 0; this.scrape = 0; this.time = 0;
      this.idleI = 0.1; this.absOn = 0; this.tcOn = 0; this.escOn = 0; this.steerTq = 0; this.speed = 0; this.odo = 0; this.lock = 0;
      this.esc = [0, 0, 0, 0]; this.over = 0; this.righting = null; this.hull.reset();
      for (const w of this.w) Object.assign(w, { c: 0, cv: 0, om: 0, ang: 0, kap: 0, alp: 0, Fz: w.Fz0, Fx: 0, Fy: 0, T: 45, Tc: 40, disc: 60, absF: 1, Fs: w.F0, slip: 0, delta: 0, vx: 0, vy: 0, tb: 0, Ftq: 0 });
      this.rot();
    }

    rot() {
      const [w, x, y, z] = this.q, R = this.R;
      R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y);
      R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x);
      R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y);
    }
    get rpm() { return this.we * RPM; }
    get yaw() { return atan2(this.R[3], this.R[0]); }
    ratio(g) { return g > 0 ? this.ratios[g - 1] : g < 0 ? this.revRatio : 0; }

    shift(to) {
      if (this.shiftT > 0 || to === this.gear || to > this.ratios.length || to < -1) return false;
      // A real gearbox lets you over-rev on a bad downshift; the paddle-shift cars refuse, so we refuse for all.
      if (to > 0 && to < this.gear && this.shaft() * this.ratios[to - 1] > this.spec.engine.redline / RPM * 1.03) return false;
      if (to < 0 && this.vb[0] > 2) return false;
      this.nextGear = to; this.shiftT = this.spec.shift; return true;
    }

    /* Mean speed of the driven wheels, i.e. gearbox output divided by the final drive. */
    shaft() {
      const w = this.w, l = this.spec.layout;
      return l === 'FWD' ? (w[0].om + w[1].om) / 2 : (w[2].om + w[3].om) / 2;
    }

    autoBox(dt) {
      const e = this.spec.engine, red = e.redline, n = this.ratios.length, k = this.gear;
      this.shiftHold -= dt; this.upHold -= dt;
      if (this.shiftT > 0 || this.shiftHold > 0 || k < 1) return;
      const sh = max(0, this.shaft()) * RPM, thr = this.in.throttle, r = sh * this.ratios[k - 1];
      const up = red * (0.42 + 0.545 * thr ** 1.3), down = red * (0.22 + 0.38 * thr ** 1.5 + 0.25 * this.in.brake);
      const slipping = this.tcOn > 0.3 || abs(this.gs[1]) > 0.75 && thr < 0.95;
      const road = this.vb[0] / this.spec.tyre.Rr.R * RPM * this.ratios[k - 1];                  // revs if nothing were spinning: hold the gear while the wheels run away
      if (k < n && r > up && this.vb[0] > 2 && road > up * 0.62 && !slipping && this.in.brake < 0.1) { if (this.shift(k + 1)) { this.shiftHold = 0.45; this.upHold = 1.8; } }
      else if (k > 1 && (this.upHold <= 0 || this.in.brake > 0.1 || r < e.idle * 2)) {      // having just changed up, give the higher gear time to pull
        const rd = sh * this.ratios[k - 2];
        if (r < (k === 2 && thr < 0.6 ? e.idle * 1.5 : down) && rd < red * 0.93 && rd < red * (0.42 + 0.545 * thr ** 1.3) * 0.96 + this.in.brake * red * 0.4) { if (this.shift(k - 1)) this.shiftHold = 0.30; }
      }
    }

    engine(dt) {
      const e = this.spec.engine, rpm = this.we * RPM, s = this.spec;
      let thr = this.thr * this.tcCut;
      this.launching = !this.hull.dead && this.aids.tc && this.in.brake > 0.5 && this.in.throttle > 0.8 && abs(this.vb[0]) < 1 && abs(this.gear) === 1;
      if (this.launching) thr = clamp((s.launch * 1.05 - rpm) / 400, 0, 1);          // launch control: hold revs, clutch open
      if (this.shiftT > 0) {                                                        // lift for an upshift; on a downshift blip to the speed the lower gear needs
        const x = 1 - this.shiftT / s.shift, down = this.nextGear < this.gear && this.nextGear > 0;
        if (down) thr = x < 0.15 ? 0 : clamp((this.og * this.ratio(this.nextGear) - this.we) * RPM / 350, 0, 1); else thr *= s.dct ? (x < 0.35 ? 1 : 0.45) : 0;
      } else if (!s.dct && this.clutchT < 0.12) thr = min(thr, 0.25 + 0.75 * this.clutchT / 0.12);
      if (rpm > e.redline) this.cut = 0.045; if (this.cut > 0) { this.cut -= dt; thr = 0; }
      const err = (e.idle - rpm) / e.idle;                                        // idle speed controller
      this.idleI = clamp(this.idleI + err * dt * 1.5, 0, 0.35);
      if (rpm < e.idle * 1.3) thr = max(thr, clamp(this.idleI + err * 1.2, 0, 0.6));
      const dead = this.hull.dead; if (dead) thr = 0;                              // full of water: nothing burns, and the pistons soon lock
      const air = this.launching ? 1 : this.cut > 0 || s.dct && this.shiftT > 0 && this.nextGear > this.gear ? max(thr, this.thr) : thr;   // spark and fuel cuts leave the throttle open, so the turbo keeps its air
      let full = lookup(e.curve, rpm); const fan = e.turbo; if (fan !== null) { this.turbo(dt, fan, rpm, air, this.cut > 0 ? 650 : 700 + 420 * max(thr, this.launching ? 1 : 0)); full *= (1 + fan.boost * this.boost) / (1 + fan.boost * lookup(this.steady, rpm)); } this.air = air;
      const drag = dead ? (e.drag[0] * 3 + 25) * min(1, rpm / 60) : (e.drag[0] + e.drag[1] * rpm) * (rpm > 50 ? 1 : 0);
      this.te = thr * (full + drag) - drag; this.load = thr;
      return this.te;
    }

    /* Turbocharger, as a wheel with real inertia. The exhaust drives the turbine, the compressor takes power to squeeze the intake air, and what is
       left over speeds the shaft up or slows it down: that is the lag. Boost goes with shaft speed squared. A wastegate opens at the target,
       and when the throttle shuts a relief valve does, so the compressor keeps pumping into nothing and that work slows the shaft. spin and boost are 1 at the target. */
    turbo(dt, t, rpm, air, T3) {
      const d = this.spec.engine.sound, wm = t.shaft / RPM, B = t.boost, head = this.spin * this.spin * B;
      const Vd = PI / 4 * d.bore * d.bore * d.stroke * this.spec.engine.cyl, map = min(1 + B * this.boost, 0.25 + air * (0.80 + B)), m = 0.92 * Vd * rpm / 120 * 1.15 * map / t.n;   // air through each turbo, kg/s
      const open = smooth(0.02, 0.25, air), bleed = 1 - 0.85 * smooth(0.97, 1.03, this.spin), f = m / t.flow, er = 1 + min(1.8, 1.1 * f * f) * bleed;
      const drive = m * 1150 * T3 * 0.70 * (1 - er ** -0.25), charge = d.charge, valve = charge === undefined ? 0 : charge.valve, blow = PI / 4 * valve ** 2 * 0.7 * 236 * (1 + head) * smooth(0.02, 0.3, head), work = (m * open + blow * (1 - open) + 0.006 * this.spin) * 1005 * 300 / 0.72 * ((1 + head) ** 0.286 - 1), w = max(300, this.spin * wm);
      this.spin = max(0.02, this.spin + dt * ((drive - work) / w - 1.2e-6 * w) / (t.I * wm));
      const to = this.spin * this.spin * open; this.boost += (to - this.boost) * dt / (to > this.boost ? 0.06 : 0.13);
    }

    /* Electronics: ABS per wheel, traction control on engine torque, stability control on the brakes. */
    electronics(dt) {
      const a = this.aids, w = this.w, v = this.vb[0]; let active = 0;
      for (const q of w) {
        if (a.abs && this.in.brake > 0.05 && v > 2) {
          const target = q.front ? -q.kpk * 1.02 : -q.kpk * 0.85, e = q.kap - target;
          q.absF = clamp(q.absF + (e < 0 ? e * 260 : min(e * 160, 9)) * dt, 0.05, 1);
          if (q.absF < 0.93) active++;
        } else q.absF = min(1, q.absF + dt * 10);
      }
      this.absOn += ((active > 0 ? 1 : 0) - this.absOn) * min(1, dt * 20);
      const drv = this.spec.layout === 'FWD' ? [w[0], w[1]] : [w[2], w[3]];
      const slipOf = q => (q.om * q.R - q.vx) / max(abs(q.vx), 9);               // slip speed, softened at launch
      let sl = max(slipOf(drv[0]), slipOf(drv[1])); if (this.spec.awd) sl = max(sl, slipOf(w[0]), slipOf(w[1]));
      if (a.tc && this.gear > 0) {
        const side = max(abs(drv[0].alp), abs(drv[1].alp)) / drv[0].apk;
        // Front-wheel drive: wheelspin only makes the car run wide, so allow more of it, and judge by both wheels, not the unloaded inside one alone.
        const fwd = this.spec.layout === 'FWD'; if (fwd) { const l = drv[0].Fz + drv[1].Fz + 1; sl = 0.25 * sl + 0.75 * (slipOf(drv[0]) * drv[0].Fz + slipOf(drv[1]) * drv[1].Fz) / l; }
        const target = drv[0].kpk * (fwd ? clamp(1.25 - 0.45 * side, 0.75, 1.1) : clamp(1.15 - 0.6 * side, 0.3, 1)), e = target - sl;
        this.tcCut = clamp(this.tcCut + (e < 0 ? max(e, -0.2) * (v < 9 ? 22 : 60) : min(e * 60, 4.0)) * dt, v < 9 ? (this.spec.awd ? 0.85 : 0.45) * (this.grip < 0.55 ? this.grip * 0.5 : 1) : 0.12, 1);          // on snow it may shut the engine down much further
      } else this.tcCut = min(1, this.tcCut + dt * 5);
      this.tcOn += ((this.tcCut < 0.94 && this.in.throttle > 0.1 ? 1 : 0) - this.tcOn) * min(1, dt * 15);
      // Stability control compares yaw rate with what the steering asks for and brakes one wheel to correct.
      this.esc.fill(0); let on = 0;
      if (a.esc && v > 8) {
        const L = this.spec.wheelbase, lim = 1.02 * this.grip * this.extra * w[2].mu * G / v;
        const want = clamp(v * this.steer / (L * (1 + v * v / 1500)), -lim, lim), err = this.o[2] - want;
        const beta = atan2(this.vb[1] - this.b * this.o[2], v);
        const over = err * sign(this.o[2]);
        if ((over > 0.17 || abs(beta) > 0.13) && sign(beta) !== sign(this.o[2]) ) {
          const k = clamp((over - 0.12) * 3 + max(0, abs(beta) - 0.10) * 4, 0, 1);
          const outer = this.o[2] > 0 ? 1 : 0; this.esc[outer] = k * this.spec.brake.torque * 0.42; this.tcCut = min(this.tcCut, 1 - k * 0.8); on = k > 0.03 ? 1 : 0;
        }
      }
      this.escOn += (on - this.escOn) * min(1, dt * 12);
    }

    step(dt) {
      const s = this.spec, R = this.R, w = this.w, p = this.p, v = this.v, o = this.o, I = this.I, inp = this.in;
      this.time += dt;
      const vb = this.vb;
      vb[0] = R[0] * v[0] + R[3] * v[1] + R[6] * v[2]; vb[1] = R[1] * v[0] + R[4] * v[1] + R[7] * v[2]; vb[2] = R[2] * v[0] + R[5] * v[1] + R[8] * v[2];
      this.speed = hypot(vb[0], vb[1]); this.odo += vb[0] * dt;
      this.thr += clamp(inp.throttle - this.thr, -dt * 14, dt * 9);
      const lock = s.steerLock * PI / 180, target = inp.steer * lock;             // rack can only move so fast
      this.steer += clamp(target - this.steer, -dt * 1.9, dt * 1.9);
      const st = this.steer, L = s.wheelbase, tn = tan(st), k2 = s.trackF / 2;
      const dl = atan(tn * L / (L - tn * k2)), dr = atan(tn * L / (L + tn * k2)); // Ackermann
      w[0].delta = st + (dl - st) * 0.6; w[1].delta = st + (dr - st) * 0.6;

      if (this.aids.auto) this.autoBox(dt);
      this.electronics(dt);

      let Fx = 0, Fy = 0, Fzb = 0, Mx = 0, My = 0, Mz = 0, stq = 0;
      const arbF = s.arbF * (w[0].c - w[1].c), arbR = s.arbR * (w[2].c - w[3].c);
      const wet = this.grip, extra = this.extra, low = extra ** -1.3, film = this.film, sea = this.sea, shove = this.righting, things = this.things;

      for (let i = 0; i < 4; i++) {
        const q = w[i], g = q.g, zh = q.hub + q.c;
        const X = p[0] + R[0] * q.x + R[1] * q.y + R[2] * zh, Y = p[1] + R[3] * q.x + R[4] * q.y + R[5] * zh, Z = p[2] + R[6] * q.x + R[7] * q.y + R[8] * zh;
        this.ground(X, Y, i, g, Z); g.rock = things !== null && things.under(this, g, X, Y, Z, q.R);
        const n0 = R[0] * g.nx + R[3] * g.ny + R[6] * g.nz, n1 = R[1] * g.nx + R[4] * g.ny + R[7] * g.nz, n2 = R[2] * g.nx + R[5] * g.ny + R[8] * g.nz;
        const h = g.rib || g.rock ? g.h : (Z - g.z) * g.nz, defl = q.R * sqrt(max(0, 1 - n1 * n1)) - h;      // how far a round disc, leaning with the car, reaches down to the ground: on the car's side it hardly does
        const hx = vb[0] + o[1] * zh - o[2] * q.y, hy = vb[1] + o[2] * q.x - o[0] * zh, hz = vb[2] + o[0] * q.y - o[1] * q.x + q.cv;
        let Fz = 0;
        if (defl > 0) { const un = hx * n0 + hy * n1 + hz * n2, rim = q.R * 0.4; Fz = clamp(q.kt * defl * (defl > rim ? 1 - 0.95 * clamp((un - 0.3) / 1.5, 0, 1) * min(1, (defl - rim) / 0.05) : 1) - 900 * un, 0, 60000); }      // squashed to the rim, a tyre gives little of the blow back
        q.Fz = Fz; q.water = film !== null && g.surf < 2 && !g.rib && !g.rock && Fz > 1 ? film(X, Y) : 0;

        /* Suspension: spring, bump-dependent damper, anti-roll bar, bump stop */
        const av = abs(q.cv), knee = 0.12, C = q.cv > 0 ? q.bump : q.reb;
        const damp = sign(q.cv) * (av < knee ? C * av : C * knee + C * 0.45 * (av - knee));
        let Fs = max(0, q.F0 + q.k * q.c + damp);
        const arb = i < 2 ? arbF : arbR; Fs += q.side > 0 ? arb : -arb;
        const over = q.c - s.travel; if (over > 0) Fs += over * 160000 + over * over * 6e6;
        q.Fs = Fs;

        /* Tyre slip, carried with a relaxation length so it also works at a standstill */
        const cd = cos(q.delta), sd = sin(q.delta);
        let fx = cd, fy = sd, fz = 0; const d = fx * n0 + fy * n1; fx -= d * n0; fy -= d * n1; fz -= d * n2;
        const fl = 1 / hypot(fx, fy, fz); fx *= fl; fy *= fl; fz *= fl;
        const lx = n1 * fz - n2 * fy, ly = n2 * fx - n0 * fz, lz = n0 * fy - n1 * fx;
        const rcx = q.x - n0 * h, rcy = q.y - n1 * h, rcz = zh - n2 * h;
        const cx = vb[0] + o[1] * rcz - o[2] * rcy, cy = vb[1] + o[2] * rcx - o[0] * rcz, cz = vb[2] + o[0] * rcy - o[1] * rcx + q.cv;
        const vx = cx * fx + cy * fy + cz * fz, vy = cx * lx + cy * ly + cz * lz;
        const Re = q.R - max(0, defl) * 0.33, vsx = q.om * Re - vx, load = Fz / this.fzRef;
        q.vx = vx; q.vy = vy; q.Re = Re;
        const Lx = 0.16, Ly = 0.32 + 0.12 * min(load, 2), avx = abs(vx);
        let Ftx = 0, Fty = 0, rho = 0, mu = 0;
        const apk = q.apk * (0.80 + 0.20 * min(load, 2.5));                       // peak slip angle grows with load
        /* Water: the tread clears a thin film. In deeper water a wedge builds up under the tyre with the square of the speed and lifts it off the road (aquaplaning),
           almost entirely at about 90 km/h in 5 mm and 135 km/h in 1 mm. Wide tyres float sooner. Pushing the water aside also drags on the wheel. */
        let lift = 0, wade = 0; if (q.water > 0.05) { const vc = 38 * q.water ** -0.25 * (0.2 / q.width) ** 0.25; lift = min(0.93, (vx / vc) ** 4 * 0.8); wade = 0.35 * q.water * q.width * vx * avx; }
        q.lift = lift;
        if (Fz > 1) {
          q.kap = (q.kap + dt * vsx / Lx) / (1 + dt * avx / Lx);
          q.alp = (q.alp - dt * vy / Ly) / (1 + dt * avx / Ly);
          const lim = 1.3 + hypot(vx, vy, vsx) * 3, r0 = hypot(q.kap / q.kpk, q.alp / apk);
          if (r0 > lim) { q.kap *= lim / r0; q.alp *= lim / r0; }
          const tau = 0.012 / (1 + (vx * vx + vsx * vsx) * 0.5);                    // carcass damping, only matters near rest
          const kx = (q.kap + vsx * tau * 6) / q.kpk, ky = (q.alp - vy * tau * 6) / apk;
          rho = hypot(kx, ky);
          const temp = 1 - 0.085 * min(1, ((q.T - 82) / 60) ** 2) - 0.16 * smooth(125, 190, q.T);
          mu = q.mu * g.mu * wet * extra * temp * (1 - lift) * clamp(1 - 0.13 * (load - 1), 0.55, 1.16);  // load sensitivity
          if (rho > 1e-6) {
            const slide = 1 - 0.08 * smooth(4, 30, abs(rho > 3 ? hypot(vsx, vy) : 0));
            const F = mu * Fz * MF(rho) * slide;
            Ftx = F * (s.tyre.long ?? 1.09) * kx / rho; Fty = F * ky / rho;
          }
        } else { q.kap *= 1 - dt * 20; q.alp *= 1 - dt * 20; }
        q.Fx = Ftx; q.Fy = Fty; q.slip = rho; q.muNow = mu;
        q.slide = hypot(vsx, vy) * smooth(0.9, 2.0, rho);
        const trail = 0.028 * (q.width / 0.2) * clamp(1 - rho * 0.85, -0.08, 1);    // self-aligning torque
        const mz = -Fty * trail; if (i < 2) stq += mz - Fty * 0.022;

        /* Tyre heat: made by sliding and flexing, lost to air and road */
        const heat = (abs(Ftx * vsx) + abs(Fty * vy)) * 0.8 + Fz * avx * 0.012;
        q.T += dt * (heat / 3000 - (q.T - q.Tc) * 0.25 - (q.T - AMB) * (0.006 + 0.0007 * avx) * (wet < 0.9 ? 3 : 1)); q.T = min(q.T, 260);
        q.Tc += dt * ((q.T - q.Tc) * 0.05 - (q.Tc - AMB) * 0.0015);

        /* Forces into the body. Links carry part of the side load straight through (roll centre, anti-dive). */
        const ix = (Ftx - wade) * fx + Fty * lx + Fz * n0, iy = (Ftx - wade) * fy + Fty * ly + Fz * n1;
        const link = -q.side * iy * q.rc / abs(q.y) - (i < 2 ? 1 : -1) * ix * s.anti;
        let up = Fs + link;

        /* low: with grip beyond the real, a car would roll over in a bend. So it then leans and pitches as if its weight sat lower, by a little more than the grip is raised, so that the softest cars keep their inner wheels down too */
        /* Hub moves on its own mass. Hanging at the end of its travel, as in a jump, it hangs from the body: the spring can't push the two apart any more */
        let cdd = (Fz * n2 + Ftx * fz + Fty * lz - up) / s.unsprung - G * R[8] - this.azb; if (q.c <= -0.11 && cdd < 0) { up += cdd * s.unsprung; cdd = 0; }
        Fx += ix; Fy += iy; Fzb += up;
        Mx += q.y * up - rcz * low * iy; My += rcz * low * ix - q.x * up; Mz += rcx * iy - rcy * ix + mz;
        q.cv += clamp(cdd, -4000, 4000) * dt; q.c += q.cv * dt;
        if (q.c < -0.11) { q.c = -0.11; if (q.cv < 0) q.cv = 0; }
        if (q.c > s.travel + 0.05) { q.c = s.travel + 0.05; if (q.cv > 0) q.cv = 0; }
      }
      this.steerTq = stq;

      this.driveline(dt);

      /* Aerodynamics: drag against the air, vertical force at each axle */
      /* Air speed is the car's own less the wind's. A crosswind pushes ahead of the centre of gravity, so it also turns the car off its line. */
      const W = this.wind, w0 = R[0] * W[0] + R[3] * W[1], w1 = R[1] * W[0] + R[4] * W[1], w2 = R[2] * W[0] + R[5] * W[1], va0 = vb[0] - w0, va1 = vb[1] - w1, va2 = vb[2] - w2;
      const V = hypot(va0, va1, va2), qd = 0.5 * RHO * V;
      const face = max(0, va0) * va0 / (V * V + 0.01), rake = (w[0].c + w[1].c) / 2;
      const Fd = 0.5 * RHO * V * V * face;
      Fx -= qd * s.CdA * va0; Fy -= qd * 3.2 * va1; Fzb -= qd * 4 * va2; Mz += qd * 3.2 * w1 * 0.35;
      const lf = Fd * s.ClF * (1 + rake * 4), lr = Fd * s.ClR;
      Fzb -= lf + lr; My += this.a * lf - this.b * lr;
      this.down = lf + lr;

      /* Bodywork touching the ground: floor corners, roof corners, and the body coming down on its wheels. Metal crumples: it takes a force that grows with the dent to
         stop it, and hardly any of the blow comes back. So the ground may take speed from the car, square to its surface and by rubbing along it, but never throws it:
         out of a dent it is let go slowly, and slower the shallower it is. Each corner is worked out with what the ones before it have already done to the car's speed. */
      this.scrape = 0;
      const gg = this.gg, flat = R[8] > 0.97 && this.time - this.lastLow >= 1 && p[2] - w[0].g.z >= s.cg;
      if (!flat || w[0].c > s.travel || w[1].c > s.travel || w[2].c > s.travel || w[3].c > s.travel) { let b0 = vb[0], b1 = vb[1], b2 = vb[2], q0 = o[0], q1 = o[1], q2 = o[2]; for (let i = flat ? 8 : 0; i < 12; i++) {
        const c = i < 8 ? this.corners[i] : this.seats[i - 8], X = p[0] + R[0] * c[0] + R[1] * c[1] + R[2] * c[2], Y = p[1] + R[3] * c[0] + R[4] * c[1] + R[5] * c[2], Z = p[2] + R[6] * c[0] + R[7] * c[1] + R[8] * c[2];
        this.ground(X, Y, i < 8 ? 4 + (i & 3) : i - 8, gg, Z);
        const rib = gg.rib, pen = rib ? -gg.h : (gg.z - Z) * gg.nz; if (pen <= 0) continue;
        if (i < 8) this.lastLow = this.time;
        const n0 = R[0] * gg.nx + R[3] * gg.ny + R[6] * gg.nz, n1 = R[1] * gg.nx + R[4] * gg.ny + R[7] * gg.nz, n2 = R[2] * gg.nx + R[5] * gg.ny + R[8] * gg.nz;
        const u0 = b0 + q1 * c[2] - q2 * c[1], u1 = b1 + q2 * c[0] - q0 * c[2], u2 = b2 + q0 * c[1] - q1 * c[0], un = u0 * n0 + u1 * n1 + u2 * n2;
        /* the mass that a push in this direction feels here: the car's weight and how easily it turns */
        const feels = (x, y, z) => 1 / ((x * x + y * y) / this.m + z * z / this.ms + (c[1] * z - c[2] * y) ** 2 / I[0] + (c[2] * x - c[0] * z) ** 2 / I[1] + (c[0] * y - c[1] * x) ** 2 / I[2]);
        const N = clamp((min(pen * 5, 2.5) - un) * feels(n0, n1, n2) / dt, 0, 30000 + 1.5e6 * pen); if (N === 0) continue;
        const t0 = u0 - un * n0, t1 = u1 - un * n1, t2 = u2 - un * n2, sl = hypot(t0, t1, t2), f = sl > 1e-6 ? -min((rib ? 0.12 : 0.4) * N, sl * feels(t0 / sl, t1 / sl, t2 / sl) / dt) / sl : 0;
        const bx = N * n0 + f * t0, by = N * n1 + f * t1, bz = N * n2 + f * t2, mx = c[1] * bz - c[2] * by, my = c[2] * bx - c[0] * bz, mz = c[0] * by - c[1] * bx;
        Fx += bx; Fy += by; Fzb += bz; Mx += mx; My += my; Mz += mz;
        b0 += bx / this.m * dt; b1 += by / this.m * dt; b2 += bz / this.ms * dt; q0 += mx / I[0] * dt; q1 += my / I[1] * dt; q2 += mz / I[2] * dt;
        if (i < 8 && (!rib || i > 3)) this.scrape = max(this.scrape, min(1, min(N, 90000) * sl / 200000));     // heard as a scrape. Under 4 or 5 g the bumpers brush the smooth steel of a loop all the way round, which makes no noise worth hearing
      } }

      /* The sea. Water that has to move along with the car adds to its weight in every way but the pull of gravity */
      let J0 = 0, J1 = 0, J2 = 0, h0 = 0, h1 = 0, h2 = 0;
      if (sea !== null && p[2] < 6) { sea.t += dt; if (this.hull.push(dt, this, sea)) { const { F, A, J } = this.hull; Fx += F[0]; Fy += F[1]; Fzb += F[2]; Mx += F[3]; My += F[4]; Mz += F[5]; J0 = J[0]; J1 = J[1]; J2 = J[2]; h0 = A[0] / (this.m + A[0]); h1 = A[1] / (this.m + A[1]); h2 = A[2] / (this.ms + A[2]); } }
      else this.hull.sub = 0;

      if (shove !== null) { const [x, y] = this.heave(dt, shove); Mx += x; My += y; }

      /* Newton-Euler with full 3D rotation */
      const m = this.m, ax = Fx / m * (1 - h0) + h0 * G * R[6], ay = Fy / m * (1 - h1) + h1 * G * R[7], az = Fzb / this.ms * (1 - h2) + h2 * G * R[8];
      this.azb = az - G * R[8];
      const f1 = min(1, dt * 25);
      this.gs[0] += (ax / G - this.gs[0]) * f1; this.gs[1] += (ay / G - this.gs[1]) * f1; this.gs[2] += (az / G - this.gs[2]) * f1;
      v[0] += dt * (R[0] * ax + R[1] * ay + R[2] * az); v[1] += dt * (R[3] * ax + R[4] * ay + R[5] * az); v[2] += dt * (R[6] * ax + R[7] * ay + R[8] * az - G);
      /* A spinning body also turns its own axes about. Worked out from the start of the step alone, that part would feed a fast spin with energy from nowhere, so it is taken at the middle of the step. */
      const j0 = I[0] + J0, j1 = I[1] + J1, j2 = I[2] + J2, A0 = (I[2] - I[1]) / j0, A1 = (I[0] - I[2]) / j1, A2 = (I[1] - I[0]) / j2; let o0 = o[0], o1 = o[1], o2 = o[2];
      for (let k = 0; k < 3; k++) { const h = dt / 2, m0 = o[0] + h * (Mx / j0 - A0 * o1 * o2), m1 = o[1] + h * (My / j1 - A1 * o2 * o0), m2 = o[2] + h * (Mz / j2 - A2 * o0 * o1); o0 = m0; o1 = m1; o2 = m2; }
      o[0] = 2 * o0 - o[0]; o[1] = 2 * o1 - o[1]; o[2] = 2 * o2 - o[2];
      p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
      const Q = this.q, hd = dt / 2, a0 = Q[0], a1 = Q[1], a2 = Q[2], a3 = Q[3];
      Q[0] -= hd * (a1 * o[0] + a2 * o[1] + a3 * o[2]); Q[1] += hd * (a0 * o[0] + a2 * o[2] - a3 * o[1]);
      Q[2] += hd * (a0 * o[1] + a3 * o[0] - a1 * o[2]); Q[3] += hd * (a0 * o[2] + a1 * o[1] - a2 * o[0]);
      const nq = 1 / hypot(Q[0], Q[1], Q[2], Q[3]); Q[0] *= nq; Q[1] *= nq; Q[2] *= nq; Q[3] *= nq;
      this.rot();
    }

    /* Which way is up for the car, seen from its own axes: the ground's normal, or straight up where the ground is as good as a wall */
    upright() {
      const g = this.ug, R = this.R; this.ground(this.p[0], this.p[1], 12, g, this.p[2]);
      const [x, y, z] = g.nz > 0.5 ? [g.nx, g.ny, g.nz] : [0, 0, 1]; return [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z];
    }

    /* Call this as time passes, and a car left lying on its roof, side or nose gets pushed back onto its wheels. Returns true when a push begins. */
    rescue(dt) {
      if (this.hull.sub > 0.15) { this.over = 0; this.righting = null; return false; } if (this.righting !== null) return false;                // nobody heaves at a car in the sea
      this.over = hypot(...this.v) < 1.5 && this.upright()[2] < 0.75 ? this.over + dt : 0; if (this.over < 1.2) return false;
      this.over = 0; this.righting = { t: 0, dir: 0, next: 5 }; return true;
    }

    /* The push: a turning force from outside, as from people heaving at the sills. It has a limit, and it only turns the car. Weight, the ground and the
       suspension do the rest in step(), so the car rolls over its own edges, stays where it lies, and can fail to come round against a wall. Then it is pushed the other way. */
    heave(dt, h) {
      const [x, y, z] = this.upright(), o = this.o, W = this.m * G; h.t += dt;
      if (z > 0.97 || z > 0.9 && this.w.filter(w => w.Fz > 0).length > 2 || h.t > 20) { this.righting = null; return [0, 0]; }
      let roll = atan2(-y, z); if (h.dir === 0) h.dir = roll < 0 ? -1 : 1; if (h.t > h.next) { h.next += 5; h.dir = -h.dir; } if (abs(roll) > 2.4) roll = h.dir * abs(roll);
      const end = smooth(0.6, 0.85, abs(x)), wx = clamp(roll * 1.6, -1.3, 1.3) * (1 - end), wy = clamp(x * z * 1.6, -1, 1) * (1 - end) + sign(x) * end;        // standing on its nose or tail it is tipped down first
      return [clamp((wx - o[0]) * W * 2.5, -W * this.spec.wid * 0.8, W * this.spec.wid * 0.8), clamp((wy - o[1]) * W * 4, -W * 1.3, W * 1.3)];
    }

    driveline(dt) {
      const s = this.spec, w = this.w, inp = this.in, Iw = s.wheelI, e = s.engine;
      const te = this.engine(dt), Ie = e.inertia, fwd = s.layout === 'FWD', awd = s.awd, dct = !!s.dct;
      const A = fwd ? w[0] : w[2], B = fwd ? w[1] : w[3], T = [0, 0, 0, 0], ww = (A.om + B.om) / 2, r = this.ratio(this.gear), rn = this.ratio(this.nextGear);

      /* Clutches. c1 holds the gear in use. In a twin-clutch box c2 already has the next gear selected and takes over as c1 lets go,
         so drive never stops. In a manual the one clutch opens, the gears swap in neutral, and it closes again. */
      let c1 = s.clutch * (1 - inp.clutch), c2 = 0, sync = 0; const bite = dct ? 0.05 : 0.12;
      if (this.shiftT > 0) {
        const x = 1 - this.shiftT / s.shift, up = this.nextGear > this.gear && this.gear > 0;
        if (dct && up) { c2 = min(c1, 1.7 * max(120, abs(te))) * smooth(0.05, 0.40, x); c1 *= 1 - smooth(0.10, 0.42, x); }
        else { c1 *= 1 - smooth(0, 0.22, x); if (!dct && x > 0.3 && x < 0.8 && r * rn > 0) sync = s.Iin * rn * (r - rn) * this.og / (0.5 * s.shift); }   // synchroniser spins the input shaft to the new speed
        this.shiftT -= dt; if (this.shiftT <= 0) { this.gear = this.nextGear; this.clutchT = dct && up ? bite : 0; }
      } else { this.clutchT += dt; if (this.clutchT < bite) c1 *= this.clutchT / bite; }
      if (this.launching) c1 = 0;
      const neutral = !dct && this.shiftT > 0 && this.shiftT < s.shift * 0.75, r1 = neutral ? 0 : r;

      /* Gearbox output turns at og (in wheel speed units) and drives the wheels through shafts that twist */
      const Io = 0.06 + s.Iin * (r1 * r1 + (dct ? rn * rn : 0)), wind = s.shaft[0] * this.twist + s.shaft[1] * (this.og - ww);
      const clutch = (ratio, cap) => {                                             // the torque that would match the speeds, up to what the plates can hold
        if (!ratio || cap <= 0) return 0; const wg = this.og * ratio, rpm = this.we * RPM;
        const synced = abs(this.we - wg) * RPM < 250 && rpm > e.idle * 1.15;
        if (!synced && wg * RPM < s.launch) cap *= smooth(e.idle * 1.08, max(e.idle * 1.7, s.launch * (0.35 + 0.65 * this.thr)), rpm) * 0.85 + (wg * RPM > e.idle * 1.4 ? 0.3 : 0);
        const want = ((this.we - wg) / dt + te / Ie + ratio * wind / Io) / (1 / Ie + ratio * ratio / Io); if (cap === c1) this.lock = abs(want) < cap ? 1 : 0; return clamp(want, -cap, cap);
      };
      this.lock = 0; let t1 = clutch(r1, c1), t2 = c2 > 0 ? clutch(rn, c2) : 0; if (c2 > 0) t1 = clamp(t1 - t2, 0, c1);
      this.we = max(0, this.we + dt * (te - t1 - t2) / Ie); this.tc = t1 + t2;
      let drive = t1 * r1 + t2 * rn; drive *= drive * this.og >= 0 ? s.eff : 1 / s.eff;
      this.og = (this.og * Io + dt * (drive + sync - s.shaft[0] * this.twist + s.shaft[1] * ww) + dt * dt * s.shaft[0] * ww) / (Io + dt * s.shaft[1] + dt * dt * s.shaft[0]);
      this.twist += (this.og - ww) * dt; let out = s.shaft[0] * this.twist + s.shaft[1] * (this.og - ww);

      /* Centre coupling (all-wheel drive): sends torque forward as the rear axle starts to outrun the front */
      if (awd !== undefined) {
        const wf = (w[0].om + w[1].om) / 2, wr = (w[2].om + w[3].om) / 2, cap = awd.base + awd.max * abs(out) * (inp.handbrake > 0.2 ? 0 : 1);
        const dw = wr - wf * 0.997;
        this.cx = clamp(this.cx + dw * 22000 * dt, -awd.base, cap);
        const x = clamp(this.cx + dw * 500, -awd.base, cap); T[0] += x / 2; T[1] += x / 2; out -= x;
      }
      const diff = (a, b, ia, ib, inTq, d) => {                                     // limited-slip differential
        const cap = d.preload + (inTq * a.om >= 0 ? d.power : d.coast) * abs(inTq);
        const t = clamp((a.om - b.om) / dt * Iw * 0.35, -cap / 2, cap / 2);
        T[ia] += inTq / 2 - t; T[ib] += inTq / 2 + t;
      };
      if (fwd) diff(w[0], w[1], 0, 1, out, s.diffF ?? OPEN); else { diff(w[2], w[3], 2, 3, out, s.diffR ?? OPEN); if (awd !== undefined) diff(w[0], w[1], 0, 1, 0, s.diffF ?? OPEN); }

      for (let i = 0; i < 4; i++) {
        const q = w[i], bk = s.brake, C = (q.front ? bk.discF : bk.discR) * 480;
        const fade = 1 - 0.45 * smooth(bk.fade, bk.fade + 280, q.disc);
        let tb = inp.brake * bk.torque * (q.front ? bk.bias : 1 - bk.bias) / 2 * 1.0 * q.absF * fade + this.esc[i];
        if (!q.front) tb += inp.handbrake * 2600;
        q.tb = tb; q.Ftq = T[i];
        q.disc += dt * (tb * abs(q.om) * 0.9 / C - (q.disc - AMB) * (0.003 + 0.00028 * abs(q.vx || 0)));
        const rr = q.g.crr * q.Fz * q.R * (1 + (q.vx * q.vx) / 9000);
        const I = Iw; let om = q.om + dt * (T[i] - q.Fx * (q.Re || q.R)) / I;
        const stop = dt * (tb + rr) / I; om = abs(om) <= stop ? 0 : om - sign(om) * stop;
        q.om = om; q.ang = (q.ang + om * dt) % (2 * PI);
      }
    }

    /* Hit a wall: solve one contact impulse with friction at a body corner. n points back towards the track. A corner that is through the wall is pushed out again at
       walking pace or less: it is never simply put somewhere else. rub: friction of the wall */
    collide(corner, nx, ny, depth, nz = 0, rub = 0.28) {
      const R = this.R, k0 = this.corners[corner], c = [k0[0], k0[1], corner < 4 ? -0.04 : k0[2]], v = this.v, o = this.o, I = this.I;
      const n = [R[0] * nx + R[3] * ny + R[6] * nz, R[1] * nx + R[4] * ny + R[7] * nz, R[2] * nx + R[5] * ny + R[8] * nz];
      const apply = (d, j) => {
        for (let k = 0; k < 3; k++) v[k] += j / this.m * (R[k * 3] * d[0] + R[k * 3 + 1] * d[1] + R[k * 3 + 2] * d[2]);
        o[0] += j * (c[1] * d[2] - c[2] * d[1]) / I[0]; o[1] += j * (c[2] * d[0] - c[0] * d[2]) / I[1]; o[2] += j * (c[0] * d[1] - c[1] * d[0]) / I[2];
      };
      const vel = () => {
        const b0 = R[0] * v[0] + R[3] * v[1] + R[6] * v[2], b1 = R[1] * v[0] + R[4] * v[1] + R[7] * v[2], b2 = R[2] * v[0] + R[5] * v[1] + R[8] * v[2];
        return [b0 + o[1] * c[2] - o[2] * c[1], b1 + o[2] * c[0] - o[0] * c[2], b2 + o[0] * c[1] - o[1] * c[0]];
      };
      const eff = d => { const t = [c[1] * d[2] - c[2] * d[1], c[2] * d[0] - c[0] * d[2], c[0] * d[1] - c[1] * d[0]]; return 1 / this.m + t[0] * t[0] / I[0] + t[1] * t[1] / I[1] + t[2] * t[2] / I[2]; };
      let u = vel(); const un = u[0] * n[0] + u[1] * n[1] + u[2] * n[2];
      const out = max(min(depth * 8, 3), un < -2 ? -0.18 * un : 0); if (un >= out) return 0;
      const j = (out - un) / eff(n); apply(n, j);
      u = vel(); const k = u[0] * n[0] + u[1] * n[1] + u[2] * n[2], t = [u[0] - k * n[0], u[1] - k * n[1], 0], tl = hypot(t[0], t[1]);
      if (tl > 0.05) { t[0] /= -tl; t[1] /= -tl; apply(t, min(rub * j, tl / eff(t))); }
      this.hit = max(this.hit, -un); return max(0, -un);
    }
  }

  const api = { Car, G, RPM, clamp, smooth };
  root.Phys = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
