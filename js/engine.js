/* The engine as a sound source, worked out from its gas flow. Nothing here is a recording or a tuned tone.

   Each cylinder is a volume of gas that the crank squeezes and expands: pressure, mass and temperature follow the piston,
   the valves, the burning fuel and the heat lost to the walls. Each pipe carries pressure waves both ways, delayed by its
   length over the speed of sound in gas that hot. Where pipes meet, a wave splits by their areas; at a closed valve it comes
   back upright, at an open end upside down. So the firing order, equal or unequal header lengths, log manifolds, turbines
   and silencers shape the note for the reasons they do on a real car. What is heard is the pressure left at the tailpipes
   and the intake mouth, plus a little of the cylinder pressure through the block.

   It only listens to the car: revs, throttle, boost and ignition cuts come from physics.js and nothing goes back.
   SI units. The whole file is one function so that audio.js can hand its text to the audio thread. */
(function (root) {
  /** import type { EngineSound } from "./cars.js" */
  /** type Motor = { cyl: Number, idle: Number, redline: Number, sound: EngineSound } */
  function make() {
    const P0 = 101325, R = 287, g = 1.35, N = 1440, { sqrt, min, max, abs, sin, cos, exp, PI, floor, random } = Math, JET = 3.2e3, disc = d => PI * d * d / 4;
    const bump = x => x <= 0 || x >= 1 ? 0 : min(1, 1.35 * sin(PI * x) ** 2), wrap = d => ((d % 720) + 720) % 720;

    const volume = (V, d) => { const f = wrap(d) * N / 720, i = floor(f); return V[i] + (V[i + 1] - V[i]) * (f - i); };

    class Engine {
      constructor(o /*: Motor */, sr) {
        const e = o.sound, x = e.pipes, n = this.n = o.cyl, { sec, turbine, louvre } = x; this.e = e; this.idle = o.idle; this.redline = o.redline; this.sr = sr; this.dt = 1 / sr;
        /* crank and valve tables over the 720 degrees of one cycle; 0 is the top of the compression stroke */
        const A = disc(e.bore), r = e.stroke / 2, l = e.stroke * 1.6, Vs = A * e.stroke, Vc = Vs / (e.cr - 1), v = e.valves; this.Vs = Vs; this.A = A;
        this.V = new Float64Array(N + 1); this.Ae = new Float64Array(N + 1); this.Ai = new Float64Array(N + 1);
        for (let i = 0; i <= N; i++) { const d = i * 720 / N, a = d * PI / 180; this.V[i] = Vc + A * (r * (1 - cos(a)) + l - sqrt(l * l - (r * sin(a)) ** 2)); this.Ae[i] = A * .105 * bump((d - v[0]) / (v[1] - v[0])); this.Ai[i] = A * .140 * bump((d - v[2]) / (v[3] - v[2])); }
        /* cylinders */
        const F = () => new Float64Array(n); this.th = F(); this.p = F().fill(P0); this.m = F(); this.fresh = F(); this.Q = F(); this.bs = F(); this.bl = F().fill(1); this.old = F(); this.me = F(); this.mi = F(); this.left = F(); this.surge = this.W = this.Wm = 0;
        const ev = e.at || e.order.map((_, i) => i * 720 / n); e.order.forEach((c, i) => { this.th[c - 1] = wrap(-ev[i]); }); for (let i = 0; i < n; i++) { this.m[i] = P0 * volume(this.V, this.th[i]) / (R * 400); this.old[i] = P0; }
        /* pipes and what joins them. End 2k is the way into pipe k, end 2k + 1 the way out */
        this.pipes = []; this.joins = []; this.turbines = []; this.sieves = []; this.tails = [];
        const pipe = (L, d, zone, loss = 1, S = disc(d)) => this.pipes.push({ L, S, zone, loss }) - 1, join = (...q) => this.joins.push(q);
        this.prim = x.prim.map(L => pipe(L, x.d1, 0)); const flow = (e.bore ** 2 * PI / 4 * e.stroke * n) * o.redline / 120 * 1.18 * (1 + e.boost), nb = x.banks.length;
        const mains = x.banks.map((gs, b) => {
          const ends = []; for (const q of gs) { const from = x.groups[q].map(c => 2 * this.prim[c - 1] + 1); if (sec) { const s = pipe(sec[0] * (1 + .06 * q), sec[1], 0); join(...from, 2 * s); ends.push(2 * s + 1); } else ends.push(...from); }
          const m = pipe(x.pipe[0] * (1 + (x.uneven ?? 0) * b), x.pipe[1], 1);
          if (turbine) { const s = pipe(.09, x.pipe[1] * .8, 0); join(...ends, 2 * s); this.turbines.push({ a: 2 * s + 1, b: 2 * m, k: turbine * 1e5 / (flow / nb) ** 2, q: 0 }); } else join(...ends, 2 * m); return 2 * m + 1; });
        const box = (from, k) => { const b = pipe(x.box[0], x.box[1], 2, x.box[2]), t = pipe(x.tail[0] * (1 + .05 * k), x.tail[1], 2); if (louvre) { const c = from.length > 1 ? pipe(.05, x.pipe[1], 1) : -1; if (c >= 0) join(...from, 2 * c); this.sieves.push({ a: c < 0 ? from[0] : 2 * c + 1, b: 2 * b, r: louvre[0] }, { a: 2 * t, b: 2 * b + 1, r: louvre[1] }); } else { join(...from, 2 * b); join(2 * b + 1, 2 * t); } this.tails.push({ e: 2 * t + 1, lp: 0, k: 1 - exp(-2 * PI * 450 / (2 * PI * .6 * x.tail[1] / 2) / sr), pan: 0, jet: .012 / disc(x.tail[1]) ** 2 }); };
        if (x.cross && nb > 1) { const c = mains.map(() => pipe(.25, x.pipe[1], 1)); join(...mains, ...c.map(k => 2 * k)); c.forEach((k, i) => box([2 * k + 1], i)); } else mains.forEach((m, i) => box([m], i));
        const T = this.tails; T.forEach((t, i) => { t.pan = T.length > 1 ? (i ? 1 : -1) * (e.wide ?? .3) : 0; });
        /* intake: a runner to each cylinder, a plenum, the throttle, and the duct to the open air */
        this.run = this.th.length ? Array.from(this.th, (_, i) => pipe(e.runner * (1 + .03 * (i % 2)), sqrt(4 * A * .26 / PI), 3)) : []; this.duct = pipe(e.duct, sqrt(4 * A * n * .16 / PI), 3); this.dl = 0;
        this.Vp = Vs * n * 1.1; this.Pp = P0 * .5; this.Up = P0; this.mt = this.puff = this.jetM = this.jetS = 0; this.kb = 1 - exp(-2 * PI * 1100 / sr);
        const K = this.pipes.length, Z = this.size = 1 << Math.ceil(Math.log2(sr * .016)); this.mask = Z - 1; this.K = K; this.buf = new Float32Array(2 * K * Z); this.D = new Float64Array(K); this.Y = new Float64Array(K); this.arr = new Float64Array(2 * K); this.out = new Float64Array(2 * K); this.lp = new Float64Array(2 * K); this.kl = new Float64Array(K); this.gl = new Float64Array(K); this.w = 0;
        this.joinsE = this.joins.map(q => Int32Array.from(q));
        this.cat = x.cat ?? .84; this.Te = 650; this.rpm = o.idle; this.load = .1; this.boost = 0; this.cut = 0; this.level = 1; const at = k => 1 - (1 - k) ** (48000 / sr); this.k1 = at(.35); this.k2 = at(.06); this.k3 = at(.3); this.k4 = at(.5); this.dc = 0; this.dcx = 0; this.bk = 0; this.b2 = 0; this.spin = 0; this.ph = 0; this.n1 = this.n2 = this.n3 = this.n4 = this.n5 = this.n6 = this.f1 = this.f2 = 0; this.Pc = P0; this.mc = this.mv = this.md = this.lid = this.still = 0; this.L = this.Rr = this.tb = 0; this.flowSum = 0; this.heatSum = 0; this.peak = 0; this.wet = 0; this.zT = [0, 0, 0, 0]; this.Kt = this.rhoU = this.lift = this.age = this.U0 = 0; this.K0 = -1; this.tune();
      }
      /* the slow part, once a block: gas temperature, so pipe delays, and how far the throttle is open */
      tune() {
        const temp = [this.Te, 300 + (this.Te - 300) * .72, 300 + (this.Te - 300) * .5, 305]; this.zT = temp;
        for (let k = 0; k < this.K; k++) { const p = this.pipes[k], c = sqrt(1.36 * R * temp[p.zone]), to = max(1.01, p.L / c * this.sr); this.D[k] += this.D[k] ? (to - this.D[k]) * .008 : to; this.Y[k] = p.S / c; const a = sqrt(p.S / PI); this.gl[k] = exp(-.0014 * p.L / a) * (p.loss < 1 ? .3 + .6 * p.loss : 1) * (p.zone === 1 ? this.cat : 1); this.kl[k] = 1 - exp(-2 * PI * (p.loss < 1 ? 1500 + 9000 * p.loss : min(10500, 560 * a / .02 * 40 / (.3 + p.L))) / this.sr); }
        /* the pedal asks for torque, as in a modern car, so open the throttle until the plenum holds that much air */
        const e = this.e, up = this.Up = P0 * (1 + e.boost * this.boost), want = up * min(1, .2 + .8 * this.load), rho = up / (R * 305), need = .85 * this.Vs * this.n * this.rpm / 120 * want / (R * 305);
        this.Kt = min(this.A * this.n * .16, need / sqrt(2 * rho * max(up - want, up * .004))); this.rhoU = rho;
      }
      /* flow through an opening of effective area a from pressure P and density d into a pipe end, whose incoming wave is b and admittance Y */
      jet(a, P, d, b, Y) {
        const D = P - P0 - 2 * b; if (a <= 0) return 0; const q = a * a * 2 * d, z = q / Y;
        return D > 0 ? min(.5 * (sqrt(z * z + 4 * q * D) - z), a * .68 * sqrt(max(0, P) * d)) : 0;
      }
      back(a, d, D, Y) { const q = a * a * 2 * d, z = q / Y; return -.5 * (sqrt(z * z + 4 * q * D) - z); }
      step(rpm) {
        const { n, dt, V, Ae, Ai, th, p, m, arr, out, buf, D, Y, size, mask, K, kl, gl, lp, zT } = this, w = this.w = this.w + 1 & mask, e = this.e;
        /* With few cylinders, or a lumpy idle, the crank surges on each push and sags in between. The average speed is still the car's */
        const crank = e.crank; if (crank) { const om = rpm * PI / 30, k = dt * rpm / 180; this.Wm += (this.W - this.Wm) * k; this.surge = max(-.3, min(.3, this.surge + (this.W - this.Wm) / (crank * om * om) - this.surge * k)); this.W = 0; } const dd = rpm * 6 * dt * (1 + this.surge);
        /* waves arriving at every pipe end; a strong pulse travels faster at its crest and so sharpens on the way */
        for (let k = 0, o = 0; k < K; k++) {
          const d0 = D[k], S = k < this.duct - n ? 2.2e-6 : 0;
          for (let s = 0; s < 2; s++, o += size) {
            let d = d0, i = d | 0, f = d - i, a = buf[o + (w - i & mask)], y = a + (buf[o + (w - i - 1 & mask)] - a) * f;
            if (S && d0 > 8) { d = d0 * (1 - max(-.09, min(.09, y * S))); i = d | 0; f = d - i; a = buf[o + (w - i & mask)]; y = a + (buf[o + (w - i - 1 & mask)] - a) * f; }
            const j = 2 * k + s; lp[j] += (y - lp[j]) * kl[k]; y = lp[j] * gl[k]; arr[2 * k + 1 - s] = S && y < -4e4 ? -4e4 : y;
          }
        }
        /* cylinders */
        let port = 0, knock = 0; const rE = P0 / (R * zT[0]);
        for (let c = 0; c < n; c++) {
          let t = th[c], f = t * N / 720, i = f | 0; f -= i; const v0 = V[i] + (V[i + 1] - V[i]) * f, ae = Ae[i], ai = Ai[i]; t += dd; if (t >= 720) t -= 720; th[c] = t; f = t * N / 720; i = f | 0; f -= i; const v1 = V[i] + (V[i + 1] - V[i]) * f, dV = v1 - v0, vm = .5 * (v0 + v1), pc = p[c], rho = m[c] / v0, Tc = pc / (rho * R);
          let H = 0, me = 0, mi = 0; const pe = 2 * this.prim[c], pi = 2 * this.run[c] + 1;
          if (ae > 0) { const b = arr[pe], x = pc - P0 - 2 * b; me = x > 0 ? this.jet(ae, pc, rho, b, Y[pe >> 1]) : this.back(ae, rE, -x, Y[pe >> 1]); if (me > 0) { this.flowSum += me; this.heatSum += me * Tc; } }
          if (ai > 0) { const b = arr[pi], x = P0 + 2 * b - pc; mi = x > 0 ? -this.back(ai, max(.1, (P0 + 2 * b) / (R * 305)), x, Y[pi >> 1]) : -this.jet(ai, pc, rho, b, Y[pi >> 1]); this.fresh[c] += mi * dt; }
          /* the rush past the valve is the noise of a jet: loud while the gas leaves near the speed of sound, all but gone when the piston only pushes it out */
          const mach = me ? min(1, abs(me) / (ae * .68 * sqrt(max(pc, P0) * rho))) : 0, hiss = me * (random() - .5) * .05 * mach * mach; out[pe] = arr[pe] + (me + hiss) / Y[pe >> 1]; out[pi] = arr[pi] - mi / Y[pi >> 1];
          H = R * ((mi > 0 ? mi * 305 : mi * Tc) - (me > 0 ? me * Tc : me * zT[0]));
          /* spark. The charge is the air that really got in. Every burn is a little different, more so at light load */
          if (t > 690 && t - dd <= 690) {
            const air = max(0, this.fresh[c]), rough = .035 + .10 * (1 - min(1, air / (this.Vs * 1.0))); this.fresh[c] = 0; let on = this.cut < .5 && (!!e.carb || this.load > .03 || rpm < this.idle * 1.35), late = 0;   // injection shuts off when the pedal is lifted; a carburettor goes on feeding a little, so the engine burbles instead
            if (!on) { if (this.cut >= .5 && e.retard) { on = true; late = 1; } }   // a dual-clutch box holds the fuel on and delays the spark to cut the torque
            /* Lope. A cam that holds both valves open together lets burnt gas back into the cylinder at idle. Too much of it and the flame dies half way;
               the fuel left over then feeds the next beat, which kicks harder. So the idle stumbles by itself, and cleans up with throttle and revs.
               Each charge swirls differently, so no two burns meet quite the same mix. Without that scatter weak and strong beats would take strict turns, and be heard as a false note */
            const lope = e.lope; let burn = 1, fuel = air; if (lope) { fuel += this.left[c]; const stale = 1 - min(1, fuel / m[c]); burn = 1 / (1 + exp((stale - lope + .18 * (random() + random() - 1)) / .05)); this.left[c] = on ? fuel * (1 - burn) * stale : 0; }
            this.Q[c] = on ? fuel * burn * 2.55e6 * (1 + rough * (random() + random() - 1)) : 0; this.bs[c] = late ? 70 + 25 * random() : -17 + 11 * e.boost * this.boost + 8 * rough * (random() - .5) * 10; this.bl[c] = late ? 90 : 58 * (1 + rough * (random() - .3));
            /* lifting off: fuel left on the port walls now and then lights as the exhaust valve opens */
            if (on && !late) this.wet += (this.load - this.wet) * .02; else this.wet *= 1 - 100 / (rpm * n);
            if (!on && rpm > this.redline * .42 && random() < e.pops * this.wet * 120 / (rpm * n)) { this.Q[c] = max(air, this.Vs * .2) * 2.55e6 * (.35 + .5 * random()); this.bs[c] = 118 + 30 * random(); this.bl[c] = 40; }
          }
          let q = 0; if (this.Q[c] > 0) { const a = ((t > 600 ? t - 720 : t) - this.bs[c]) / this.bl[c]; if (a > 0 && a < 1) { const s = sin(PI * a); q = this.Q[c] * 2 * s * s / this.bl[c] * rpm * 6; } }
          q -= (180 + 1.1e-3 * pc) * this.A * 3 * (Tc - 430);
          const h = .5 * g * dV; let pn = (pc * (vm - h) + dt * ((g - 1) * q + g * H)) / (vm + h), mn = m[c] + (mi - me) * dt; if (!(pn > 4000)) pn = 4000; if (pn > this.peak) this.peak = pn; const lo = pn * v1 / (R * 3200), hi = pn * v1 / (R * 230); mn = mn < lo ? lo : mn > hi ? hi : mn;
          knock += pn - pc; this.W += (.5 * (pn + pc) - P0) * dV; p[c] = pn; m[c] = mn; port += mi; this.me[c] = me; this.mi[c] = mi;
        }
        /* where pipes meet: one shared pressure, and as much gas out as in */
        const J = this.joinsE; for (let j = 0; j < J.length; j++) { const q = J[j]; let a = 0, b = 0; for (let i = 0; i < q.length; i++) { const y = Y[q[i] >> 1]; a += y * arr[q[i]]; b += y; } const P = 2 * a / b; for (let i = 0; i < q.length; i++) out[q[i]] = P - arr[q[i]]; }
        /* a turbine is a tight nozzle: it holds the pulses back and lets the average through */
        for (const u of this.turbines) { const ya = 1 / Y[u.a >> 1], yb = 1 / Y[u.b >> 1], q = 2 * (arr[u.a] - arr[u.b]) / (ya + yb + 4000 + u.k * abs(u.q)); u.q += (q - u.q) * this.k4; out[u.a] = arr[u.a] - ya * q; out[u.b] = arr[u.b] + yb * q; }
        /* a silencer with louvred tubes: gas has to squeeze through many small holes between pipe and chamber. Their drag, r times what the pipe itself puts up,
           soaks up the wave that comes back along the pipe. Without them a long tailpipe rings like an organ pipe */
        for (const u of this.sieves) { const ya = 1 / Y[u.a >> 1], yb = 1 / Y[u.b >> 1], q = 2 * (arr[u.a] - arr[u.b]) / (ya + yb + u.r * ya); out[u.a] = arr[u.a] - ya * q; out[u.b] = arr[u.b] + yb * q; }
        /* tailpipes: low notes mostly turn back at the open end, high ones leave. Fast gas adds a rush of its own */
        let L = 0, Q = 0; const T = this.tails; for (let i = 0; i < T.length; i++) { const t = T[i], a = arr[t.e]; t.lp += (a - t.lp) * t.k; const b = -.97 * t.lp; out[t.e] = b; const u = (a - b) * Y[t.e >> 1], s = a + b + (random() - .5) * u * u * t.jet; L += s * (1 - t.pan); Q += s * (1 + t.pan); }
        /* plenum, throttle, intake mouth */
        let sum = 0; const Pr = this.Pp - P0; for (let c = 0; c < n; c++) { const j = 2 * this.run[c], a = arr[j], b = Pr - a; out[j] = b; sum += (b - a) * Y[j >> 1]; }
        const dj = 2 * this.duct, da = arr[dj], up = this.Up + 2 * da * (e.boost ? .25 : 1), x = up - this.Pp, qk = this.Kt * this.Kt * 2 * this.rhoU, z = qk / Y[this.duct]; const mt = x > 0 ? .5 * (sqrt(z * z + 4 * qk * x) - z) : -.5 * (sqrt(z * z - 4 * qk * x) - z);
        this.Pp = max(9000, this.Pp + 1.35 * R * 305 / this.Vp * (mt - sum) * dt); const turbo = e.charge; if (turbo) this.charge(turbo, mt); out[dj] = da - (mt - this.mt + this.puff) / Y[this.duct]; this.mt += (mt - this.mt) * 20 * dt;   // the steady draw is left out: only its ripple sounds
        const me = arr[dj + 1]; this.dl += (me - this.dl) * this.k3; out[dj + 1] = -.93 * this.dl; const inl = (me - .93 * this.dl) * (e.boost ? .35 : 1);
        for (let k = 0, o = 0; k < K; k++, o += 2 * size) { buf[o + w] = out[2 * k]; buf[o + size + w] = out[2 * k + 1]; }
        /* block: the sharp part of the pressure rise, through the metal */
        this.bk += (knock * this.sr / 48000 - this.bk) * this.k1; this.b2 += (this.bk - this.b2) * this.k2; const blk = (this.bk - this.b2) * e.block;
        /* an air-cooled engine's fan, turning with the crank: the rush grows with the fifth power of its rim speed and rises in pitch along with it */
        const blades = e.fan; let fan = 0; if (blades) { const u = PI * blades.d * blades.ratio * rpm / 60, k = 1 - exp(-2 * PI * u / blades.slot * dt); this.f1 += ((random() - .5) * blades.k * u ** 2.5 / sqrt(k) - this.f1) * k; this.f2 += (this.f1 - this.f2) * k; fan = this.f2; }
        /* turbocharger: a tone at the speed the shaft really turns, air rushing through the wheel, and the jet through the relief valve */
        let tb = 0; if (turbo) {
          const s = this.spin, h = random() - .5; this.ph += s * (e.shaft ?? 0) / 60 * dt; if (this.ph > 1) this.ph -= 1; const a = 2 * PI * this.ph, kf = min(.9, (900 + 5200 * s) * 2 * PI * dt * .6);
          this.n1 += (h * s * s * (6 + 260 * abs(this.mc)) - this.n1) * kf; this.n2 += (this.n1 - this.n2) * kf * .25;
          /* a jet is loudest near .2 U / d, so the rush falls in pitch as well as strength while the pressure runs out. It blows back into the intake, whose pipe and filter box swallow the hiss */
          const M = this.jetM, kj = min(.9, 2 * PI * .2 * M * 345 / turbo.valve * dt); this.n3 += (h * JET * this.jetS * M ** 4 / sqrt(kj + 1e-4) - this.n3) * kj; this.n4 += (this.n3 - this.n4) * kj * .5; this.n5 += (this.n3 - this.n4 - this.n5) * this.kb;
          this.n6 += ((sin(a) + .35 * sin(2 * a + .4)) * s ** 4 * 9 + (this.n1 - this.n2) * 1.6 - this.n6) * this.kb;   // the whistle and the rush through the wheel leave by the same filter box
          tb = (this.n6 + this.n5) * (e.whistle ?? 0); }
        this.tb = tb; this.L = L * e.exh + inl * e.inl + blk + fan; this.Rr = Q * e.exh + inl * e.inl + blk + fan;
      }
      /* Between compressor and throttle lies a volume of squeezed air. The wheel pushes air in as hard as its speed allows, the engine draws it out, and
         when the throttle shuts, the sudden gap between charge pipe and plenum lifts the relief valve off its spring. The air leaves at the speed its
         pressure gives it. Too little flow for the shaft speed and the wheel stalls: the air rushes back through it and the charge flutters (surge). */
      charge(c, mt) {
        const dt = this.dt, s = this.spin, nv = c.n, B = this.e.boost * P0; this.md += (mt - this.md) * 200 * dt;
        const w = 1 / (c.surge * (s + .02)), x = this.mc * w, v = 1 / (5.5 * c.surge * (.35 + .65 * s)), z = abs(this.mc) * v, head = x < 0 ? .3 : x < 1 ? .3 + .7 * x * x * (3 - 2 * x) : 1;
        const k = nv * disc(c.duct[1]) / c.duct[0] * dt, drag = B * (.8 * z ** 3 * v + (x < 0 ? s * s * -x * w : 0));   // the wheel chokes at high flow, and resists air coming back
        this.mc = (this.mc + k * (P0 + B * s * s * head - this.Pc)) / (1 + k * drag);
        const to = this.Pc - this.Pp < 2e4 ? 0 : max(0, min(1, (1.4 - (this.md + (mt - this.md) * 2) / (c.surge * (s + .02))) / .4)); this.lid += (to - this.lid) * dt / .012;
        const pr = max(1, this.Pc / P0), u = min(313, sqrt(2 * 1005 * 320 * (1 - pr ** -.2857))), a = this.lid * nv * disc(c.valve) * .7, rho = P0 / (R * (320 - u * u / 2010)) * max(1, pr / 1.893);
        this.mv = a * rho * u; this.jetM = u / 345; this.jetS = sqrt(a) * rho;
        this.Pc = max(.7 * P0, this.Pc + 1.4 * R * 320 / c.vol * (this.mc - this.md - this.mv) * dt);
        const net = this.mc - this.mv - this.md; this.still += (net - this.still) * 20 * dt; this.puff = net - this.still;   // what the mouth of the intake feels of all this
      }
      /* fill one block, gliding to the new revs. Quiet and loud are brought closer together, as an ear or a small speaker needs, but slowly: turned up during a gear change, the first beat after it would come as a bang */
      block(l, r, [rpm, load, boost, cut, spin]) {
        const n = l.length, r0 = this.rpm, e = this.e; rpm = max(150, rpm || 0); if (e.carb && cut > .5) load = cut = 0;   /* an old car's driver lifts to change gear; nothing cuts the spark */
        this.load += (load - this.load) * (1 - exp(-n * this.dt / .045));   // the throttle plate takes a moment to swing; shut in an instant, the air in the intake would hit it like a hammer
        this.boost = boost; this.cut = cut; this.spin = max(0, spin); this.flowSum = this.heatSum = 0; this.tune(); let E = 0; const g0 = this.lift, K1 = this.Kt, U1 = this.Up; if (this.K0 < 0) { this.K0 = K1; this.U0 = U1; } const K0 = this.K0, U0 = this.U0; this.K0 = K1; this.U0 = U1; const g1 = this.lift = (this.age = min(1, this.age + n * this.dt * 2)) ** 3 * this.e.gain / this.level ** .5;   // fades in while the pipes fill
        for (let i = 0; i < n; i++) { const f = (i + 1) / n, lift = g0 + (g1 - g0) * f; this.Kt = K0 + (K1 - K0) * f; this.Up = U0 + (U1 - U0) * f; this.step(r0 + (rpm - r0) * f); let a = this.L, b = this.Rr; const M = .5 * (a + b), S = a - M; this.dc += (M - this.dc) * 90 * this.dt; const y = M - this.dc; E += y * y; const w = this.tb * e.gain * .06; l[i] = Math.tanh((y + S) * lift + w); if (r) r[i] = Math.tanh((y - S) * lift + w); }
        this.rpm = rpm; E = sqrt(E / n) || 0; const k = 1 - exp(-n * this.dt / (E > this.level ? .03 : 1.5)); this.level = max(40, this.level + (E - this.level) * k); if (!(this.level < 1e7)) this.level = 1e3;
        if (this.flowSum > 0) { const T = max(480, min(1200, this.heatSum / this.flowSum * .82)); this.Te += (T - this.Te) * min(1, n * this.dt / .5); }
      }
    }
    /* The gas flow is solved at half the output rate, which still reaches 12 kHz and lets a phone keep up with a V12; the samples between are filled in by a short filter */
    const M = 8, H = Float32Array.from({ length: 2 * M }, (_, i) => { const x = i - M + .5; return sin(PI * x) / (PI * x) * cos(PI * x / (2 * M + 1)) ** 2; });
    class Voice {
      constructor(e, sr) { this.m = new Engine(e, sr / 2); this.h = [0, 0].map(() => new Float32Array(64 + 2 * M)); }
      block(l, r, q) {
        const n = l.length / 2, h = this.h; for (const b of h) { if (b.length < n + 2 * M) return; b.copyWithin(0, n, n + 2 * M); }
        this.m.block(h[0].subarray(2 * M, 2 * M + n), h[1].subarray(2 * M, 2 * M + n), q);
        [l, r].forEach((o, k) => { if (!o) return; const b = h[k]; for (let i = 0; i < n; i++) { let y = 0; for (let j = 0; j < 2 * M; j++) y += H[j] * b[i + j + 1]; o[2 * i] = b[i + M]; o[2 * i + 1] = y; } });
      }
    }
    if (typeof registerProcessor === 'function') registerProcessor('engine', class extends AudioWorkletProcessor {
      static get parameterDescriptors() { return ['rpm', 'load', 'boost', 'cut', 'spin', 'run'].map(name => ({ name, defaultValue: 0, automationRate: 'k-rate' })); }
      constructor(o) { super(); this.m = new Voice(o.processorOptions, sampleRate); this.on = true; this.port.onmessage = () => { this.on = false; }; }
      process(_, [o], p) { if (p.run[0] > .5) this.m.block(o[0], o[1], [p.rpm[0], p.load[0], p.boost[0], p.cut[0], p.spin[0]]); return this.on; }
    });
    return { Engine, Voice };
  }
  const { Engine, Voice } = make();
  root.Engine = Engine; root.Voice = Voice; root.makeEngine = make; if (typeof module !== 'undefined') module.exports = { Engine, Voice };
})(typeof window !== 'undefined' ? window : globalThis);
