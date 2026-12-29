/* What a car in the sea sounds like: the blow as it hits the water, waves slapping at the doors, water pouring in, and the air going out in bubbles.

   Bubbles: one that has just closed rings like a bell, at a pitch set by its size alone: 3.3 kHz for one of 1 mm radius, 330 Hz for 1 cm (Minnaert, 1933). It dies away in some ten turns or more, and climbs a little
   as the bubble rises. The air that leaves the car goes in bubbles of all sizes, and through a narrow gap in gulps: a big one, a pause while water fills its place, and the next.
   Splash: water thrown up and torn apart, a broad hiss that opens fast and closes slowly, with a crowd of bubbles as it falls back.
   Under water: only the deep, slow murmur of the sea, and one's own bubbles.

   One function, for the same reason as engine.js. Test: node test/gurgle.js */
(function (root) {
  function make() {
    const { exp, log, sin, sqrt, PI, max, min, random } = Math;
    const NAMES = ['slam', 'air', 'lap', 'rush', 'under'], RINGS = 28, HISS = .30, BELL = .16, GULP = .24, POUR = .055, LAP = .05, DEEP = .06;      // loudness of each
    class Gurgle {
      static get names() { return NAMES; }
      /* What there is to hear of a car, in the order of the names. under: is the ear under water */
      static hear(car, under) { const h = car.hull, on = h.sub > 0; return [on ? h.slam : 0, on ? h.air * 1000 : 0, on && h.under < 0 ? min(1, h.sub * 2) * (.35 + min(.65, Math.abs(h.rise) * .8)) : 0, on ? Math.hypot(...car.v) * min(1, h.sub * 1.5) : 0, under]; }
      constructor(o, sr) { this.sr = sr; this.ring = Array.from({ length: RINGS }, () => ({ on: false, t: 0, ph: 0, f: 0, climb: 0, d: 0, a: 0, up: 0, g: 0, l: 0, r: 0, left: 0, y: 0 })); this.k = 0; this.env = this.fall = this.last = 0; this.wait = 0; this.t = 0; this.z = new Float64Array(12); this.sl = 0; this.pour = this.lap = this.deep = 0; }
      /* r: radius, m. loud: 0 to 1. life: how many times longer than a small bubble it rings */
      /** method bubble(r: Number, loud: Number, climb?: Number, life?: Number) => Undefined */
      bubble(r, loud, climb = .25, life = 1) { const q = this.ring[this.k]; this.k = (this.k + 1) % RINGS; const f = 3.26 / r, pan = random(), T = life * 11 / (PI * f) * (1 + 500 / f); q.on = true; q.t = 0; q.ph = 0; q.f = f; q.climb = climb / (T * 3); q.d = exp(-1 / (T * this.sr)); q.a = loud; q.up = min(.25, f / this.sr * 1.5); q.g = 0; q.l = sqrt(1 - pan * .8); q.r = sqrt(.2 + pan * .8); q.left = T * 7 * this.sr; }
      /* slam: kW lost to the splash. air: litres a second leaving the car. lap: how hard waves work at the hull, 0 to 1. rush: speed through the water, m/s. under: is the ear under water, 0 to 1 */
      block(l, r, [slam, air, lap, rush, under]) {
        const n = l.length, { sr, z } = this, dt = n / sr, low = f => 1 - exp(-2 * PI * f / sr), hit = min(1, sqrt(max(0, slam) / 900)); this.t += dt;
        this.env = max(this.env * exp(-dt / .45), hit); this.fall += (this.env - this.fall) * (1 - exp(-dt / .35)); const go = (x, v, s) => x + (v - x) * (1 - exp(-dt / s));
        this.pour = go(this.pour, min(1, sqrt(max(0, air) / 90)), .12); this.lap = go(this.lap, min(1, lap), .3); this.deep = go(this.deep, under, .15); this.sl = go(this.sl, min(1, rush / 6), .1);
        const small = 14 * this.pour + 170 * this.fall + 9 * this.lap * (1 + sin(this.t * 2.1)) + (under > .5 ? 5 * this.sl : 0);
        for (let p = small * dt; p > 0; p--) if (random() < p) this.bubble(.0012 * exp(random() * 2.4), BELL * (.25 + random() * .75) * (.35 + .65 * max(this.pour, this.fall)));
        if (air > 1 && (this.wait -= dt) < 0) { this.wait = (.10 + random() * .22) * (1 + 14 / (air + 4)); const R = .016 + .020 * random() * min(1, .4 + air / 60); this.bubble(R, GULP * min(1, .20 + .75 * sqrt(air / 100)), .9, 1.6); }
        const hz = 350 + 5200 * this.env * (1 - .75 * this.deep), a = low(hz), b = low(120), c = low(under > .5 ? 380 : 900), d = low(180), e = low(75), swing = .5 + .5 * sin(this.t * 1.7 + 1.3 * sin(this.t * .63)), wash = this.lap * swing * swing * (1 - this.deep);
        for (let i = 0; i < n; i++) for (let right = 0; right < 2; right++) {
          const o = right ? r : l, s = right * 6; if (!o) continue; const w = random() * 2 - 1;
          z[s] += (w - z[s]) * a; z[s + 1] += (z[s] - z[s + 1]) * b; z[s + 2] += (w - z[s + 2]) * c; z[s + 3] += (z[s + 2] - z[s + 3]) * d; z[s + 4] += (w - z[s + 4]) * e; z[s + 5] += (z[s + 4] - z[s + 5]) * e;
          let y = (z[s] - z[s + 1]) * HISS * this.env * 1.4 + (z[s + 2] - z[s + 3]) * (POUR * 4 * this.pour + LAP * 4 * wash + .10 * this.sl) + z[s + 5] * DEEP * 22 * (this.deep * (.6 + .4 * swing) + this.env * 1.2);
          for (const q of this.ring) if (q.on) { if (!right) { q.t++; if (q.t > q.left) { q.on = false; continue; } q.g += (1 - q.g) * q.up; q.a *= q.d; q.ph += 2 * PI * q.f * (1 + q.climb * q.t / sr) / sr; q.y = sin(q.ph) * q.a * q.g; } y += q.y * (right ? q.r : q.l); }
          o[i] = y / (1 + .35 * (y < 0 ? -y : y));
        }
      }
    }
    if (typeof registerProcessor === 'function') registerProcessor('gurgle', class extends AudioWorkletProcessor {
      static get parameterDescriptors() { return [...NAMES, 'run'].map(name => ({ name, defaultValue: 0, automationRate: 'k-rate' })); }
      constructor() { super(); this.m = new Gurgle(null, sampleRate); this.on = true; this.port.onmessage = () => { this.on = false; }; }
      /** method process(_: Float32Array[][], out: Float32Array[][], p: Dict<Float32Array>) => Boolean */
      process(_, [o], p) { const at = k => { const v = p[k]; return v ? v[0] : 0; }; if (at('run') > .5) this.m.block(o[0], o[1], NAMES.map(at)); return this.on; }
    });
    return Gurgle;
  }
  const Gurgle = make();
  root.Gurgle = Gurgle; root.makeGurgle = make; if (typeof module !== 'undefined') module.exports = { Gurgle };
})(typeof window !== 'undefined' ? window : globalThis);
