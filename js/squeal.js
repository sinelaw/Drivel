/* The voice of a sliding tyre, from the tread blocks that make it.

   A tread block is a lump of rubber on the belt: it has weight, it is springy sideways, and it rubs on the road. Rubber grips best when it barely creeps and
   less the faster it slides. So the road drags the block along until its spring lets go, it snaps back, and is caught again, some hundreds of times a second.
   That is the squeal. Its pitch is the block's own: small stiff blocks sing higher, hot rubber is softer and lower, and slow sliding, where the block spends
   longer being dragged, is lower still. The belt ties neighbours together, so they fall into step, but the wheel keeps rolling and brings in fresh blocks,
   and the stones in the road catch each one differently, so the note is never clean. The faster it slides, the less the grip depends on speed: the note breaks up into a roar.
   On a wet road the water takes away the difference that drives it, and only a rush is left.

   Four tyres sound each on its own, by how fast it slides, how fast it rolls, its load and its heat, all from physics.js. Nothing goes back.
   Rubber figures are estimates. One function, as engine.js. Test: node test/squeal.js */
(function (root) {
  function make() {
    const { sqrt, min, max, abs, exp, PI, random, sin } = Math, N = 6, PATCH = .13, BACK = .15;   // blocks followed in each tyre; metres of contact; share of the time a block is off the road
    const WEIGHT = 4, PRESS = 2.6e5, DAMP = .04, HOLD = .50, CREEP = 5, TIE = 1.2, RUB = .28, GRAIN = .006;  // kg/m2 and Pa of a block, its damping, extra grip when still, m/s over which that fades, pull of the neighbours and the losses in the rubber between them, metres between stones
    const NAMES = [...[0, 1, 2, 3].flatMap(i => [`slide${i}`, `roll${i}`, `load${i}`, `heat${i}`]), 'bite'];
    class Tyre {
      constructor(sr, size) {
        this.sr = sr; this.V = this.W = 0; this.quiet = true; this.size = size * (1 + .08 * (random() - .5)); const F = () => new Float64Array(N); this.x = F(); this.v = F(); this.at = F(); this.tone = F(); this.rough = F(); this.held = new Uint8Array(N); this.l1 = this.h1 = this.h2 = this.o = 0;
        for (let i = 0; i < N; i++) { this.at[i] = (i + random() * .6) / N; this.tone[i] = 1 + .18 * (random() - .5); }
      }
      /* adds to o. slide, roll: m/s. load: N. heat: degrees C. bite: 1 on a dry road, 0 where the rubber never touches it */
      block(o, slide, roll, load, heat, bite) {
        const n = o.length, dt = 1 / this.sr, { x, v, at, tone, rough, held } = this; if (load < 50) slide = 0; if (slide < .02 && this.V < .02 && this.quiet) { this.V = slide; return; }
        const soft = max(.55, 1 - .0035 * (heat - 70)), w0 = 2 * PI * 860 * sqrt(soft) * this.size, g0 = PRESS / WEIGHT, mk = .65 * (.35 + .65 * bite), dm = HOLD * bite, pass = abs(roll) / PATCH * dt, damp = DAMP * (1 + 2.5 * (1 - bite)), area = sqrt(max(0, load) / 3500), kg = 1 - exp(-2 * PI * min(6000, slide / GRAIN + 30) * dt), kn = sqrt(2 / max(kg, 1e-3)) * .16, V0 = this.V, dV = (slide - V0) / n, k1 = 1 - exp(-2 * PI * 4200 * dt), k2 = 1 - exp(-2 * PI * 350 * dt), kup = 1 - exp(-dt / .02), kdn = 1 - exp(-dt / .15); let big = 0;
        for (let s = 0; s < n; s++) {
          const V = V0 + dV * s; let mid = 0, pace = 0, sum = 0; for (let i = 0; i < N; i++) { mid += x[i]; pace += v[i]; } mid /= N; pace /= N;
          for (let i = 0; i < N; i++) {
            let a = at[i] += pass * tone[i]; if (a >= 1) { at[i] = a -= 1 + .35 * random();   /* tyre makers vary the spacing on purpose */ tone[i] = 1 + .18 * (random() - .5); }
            const w = w0 * tone[i], b = a / (1 - BACK), g = b > 0 && b < 1 ? g0 * min(1.2, 6 * b * (1 - b)) : 0; rough[i] += ((random() * 2 - 1) * kn - rough[i]) * kg;
            const back = w * w * (x[i] + TIE * (x[i] - mid)) + 2 * RUB * w * (v[i] - pace), hold = g * (mk + dm) * (1 + rough[i]);
            if (held[i]) { if (back + 2 * damp * w * V > hold) held[i] = 0; else { v[i] = V; x[i] += V * dt; } }
            if (!held[i]) {
              const r = V - v[i], f = g * (mk + dm / (1 + abs(r) / CREEP)) * (1 + rough[i]); v[i] += ((r > 0 ? f : -f) - back - 2 * damp * w * v[i]) * dt; x[i] += v[i] * dt;
              if ((V - v[i]) * r <= 0 && back < hold && back > -hold) { held[i] = 1; v[i] = V; }
            }
            sum += v[i];
          }
          /* the wedge between tyre and road works as a horn from some 350 Hz up, and the rubber swallows the highest notes. Quiet and loud are brought closer together, as in engine.js */
          this.h1 += (sum - this.h1) * k2; const y = sum - this.h1; this.h2 += (y - this.h2) * k1; this.l1 += (this.h2 - this.l1) * k1; const z = this.l1 * area, e = z * z; this.o += (e - this.o) * (e > this.o ? kup : kdn); const y2 = z / (1 + this.o / 4) ** .22; big = max(big, abs(z)); o[s] += y2;
        }
        this.V = slide; this.quiet = big < .002 && slide < .02;
      }
    }
    class Squeal {
      static get names() { return NAMES; }
      /* What the wheels are doing, in the order of names */
      static hear(car) {
        const q = [], ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
        for (const w of car.w) q.push(w.g.surf < 2 ? Math.hypot(w.om * w.Re - w.vx, w.vy) * ease(.65, 1.5, w.slip) : 0, w.om * w.R, w.Fz, w.T); q.push(ease(.62, .97, car.grip)); return q;
      }
      /* A wide tyre has bigger blocks. Tall soft ones, as on old cars, sing lower for their width */
      static size(spec) { return [spec.tyre.F, spec.tyre.Rr].map(t => (.225 / t.w) ** .4 * (.09 / Math.min(.14, Math.max(.07, t.R - t.rim))) ** .25); }
      /* size: how much higher or lower than usual the front and the rear tyres sing */
      constructor(o, sr) { this.t = [0, 0, 1, 1].map(k => new Tyre(sr, o.size[k])); this.loud = o.loud || 1; this.a = new Float32Array(128); this.b = new Float32Array(128); }
      block(l, r, q) {
        const n = l.length; if (this.a.length !== n) { this.a = new Float32Array(n); this.b = new Float32Array(n); } const { a, b, t, loud } = this; a.fill(0); b.fill(0); for (let i = 0; i < 4; i++) t[i].block(i & 1 ? b : a, q[4 * i], q[4 * i + 1], q[4 * i + 2], q[4 * i + 3], q[16]);
        for (let i = 0; i < n; i++) { l[i] = (a[i] + .5 * b[i]) * loud; if (r) r[i] = (b[i] + .5 * a[i]) * loud; }
      }
    }
    if (typeof registerProcessor === 'function') registerProcessor('squeal', class extends AudioWorkletProcessor {
      static get parameterDescriptors() { return [...NAMES, 'run'].map(name => ({ name, defaultValue: 0, automationRate: 'k-rate' })); }
      constructor(o) { super(); this.m = new Squeal(o.processorOptions, sampleRate); this.on = true; this.port.onmessage = () => { this.on = false; }; }
      /** method process(_: Float32Array[][], out: Float32Array[][], p: Dict<Float32Array>) => Boolean */
      process(_, [o], p) { const at = k => { const v = p[k]; return v ? v[0] : 0; }; if (at('run') > .5) this.m.block(o[0], o[1], NAMES.map(at)); return this.on; }
    });
    return Squeal;
  }
  const Squeal = make();
  root.Squeal = Squeal; root.makeSqueal = make; if (typeof module !== 'undefined') module.exports = { Squeal };
})(typeof window !== 'undefined' ? window : globalThis);
