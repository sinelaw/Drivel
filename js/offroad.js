/* What the tyres sound like off the road, worked out from what they do to the ground.

   A tyre on soft or loose ground loses power to it: the rolling drag times the speed, plus the grip times the slide. Some of that comes back as sound,
   so the loudness follows the power of each wheel, and two wheels on the grass make half as much of it as four, on the side they are on.

   Grass: blades brushed aside hiss, more over a tussock than between them, and the bumps of the soil come through as a rumble. The patch of tyre on the
   ground is 12 cm long, so it irons out anything shorter: the faster the car, the higher the rumble reaches.
   Stones: they lock together under the tyre and give way with a crack, over and over. Slowly that is a crunch, one crack at a time; faster they run together.
   Big stones crack lower and less often than small ones. A few are thrown up and knock on the floor of the car.

   It only listens to the car, as engine.js does, and is one function for the same reason. Test: node test/offroad.js */
(function (root) {
  function make() {
    const { exp, log, sin, cos, sqrt, PI, max, min, random } = Math;
    const BODY = 1100;                                                              // hertz: what the car's body lets in
    const PATCH = .12, TUSSOCK = .6;                                              // metres
    const GRASS = .017, STONE = .026;                                             // loudness for the square root of a kilowatt
    /* what rings: hertz, how sharply, cracks for each metre driven, share of the sound */
    const NAMES = ['grassL', 'stoneL', 'grassR', 'stoneR', 'v'], SIZES = [[420, 1.1, 24, .55], [900, 1.2, 60, .60], [1700, 1.2, 150, .42], [3000, 1.1, 300, .22]], FLOOR = [[260, 5, .5, .05], [410, 6, .7, .04]];

    /* One side of the car */
    class Side {
      constructor(sr) {
        this.sr = sr; this.g = this.s = this.a = this.b = this.c = this.d = this.e = this.t = this.t2 = this.p = this.h = 0;
        this.ring = [...SIZES, ...FLOOR].map(([f, Q, per, k]) => { const w = 2 * PI * f / sr, al = sin(w) / (2 * Q), n = 1 + al; return { b: al / n, a1: -2 * cos(w) / n, a2: (1 - al) / n, per, k: 42 * k * sqrt(Q / f / per), left: -log(1 - random()) / per, x1: 0, x2: 0, y1: 0, y2: 0 }; });
      }
      /* adds to o. grass, stone: kilowatts lost to each; v: m/s */
      block(o, grass, stone, v) {
        const { sr, ring } = this, n = o.length, low = f => 1 - exp(-2 * PI * f / sr), ease = low(6);
        const kr = low(v / (2 * PATCH)), k0 = low(45), kh = low(500), kb = low(BODY), kl = low(1500 + 25 * v), kt = low(max(.3, v / TUSSOCK / 4)), lumps = sqrt(2 / kt) * .75;
        const hard = sqrt(sr / max(v, .5)), G1 = GRASS * sqrt(grass), S1 = STONE * sqrt(stone), rumble = 1.1 * sqrt(2 / max(kr, 1e-4));
        if (G1 + S1 < 1e-5 && this.g + this.s < 1e-5) { this.g = this.s = 0; return; }
        for (let i = 0; i < n; i++) {
          this.g += (G1 - this.g) * ease; this.s += (S1 - this.s) * ease; let y = 0;
          if (this.g > 1e-6) {
            const w = random() * 2 - 1, u = random() * 2 - 1;
            this.t += (u - this.t) * kt; this.t2 += (this.t - this.t2) * kt; const lump = min(2, max(.35, 1 + this.t2 * lumps));
            this.a += (w - this.a) * kh; this.b += (w - this.a - this.b) * kl; this.e += (this.b - this.e) * kl;                      // the blades
            this.c += (u - this.c) * kr; this.d += (this.c - this.d) * kr; this.p += (this.d - this.p) * k0;                       // the soil
            y += this.g * lump * (this.e * 3 + (this.d - this.p) * rumble);
          }
          if (this.s > 1e-6) for (const r of ring) {
            let x = 0; r.left -= v / sr;                                          // metres to the next crack
            if (r.left < 0) { r.left = -log(1 - random()) / r.per; x = -log(1 - random()) * (random() < .5 ? -1 : 1) * hard * this.s * r.k; }
            const q = r.b * (x - r.x2) - r.a1 * r.y1 - r.a2 * r.y2; r.x2 = r.x1; r.x1 = x; r.y2 = r.y1; r.y1 = q; y += q;
          }
          this.h += (y - this.h) * kb; o[i] += this.h;
        }
      }
    }
    class OffRoad {
      static get names() { return NAMES; }
      /* What a car's wheels lose to the ground, in kilowatts: [grass left, stones left, grass right, stones right] */
      static power(car) {
        const P = [0, 0, 0, 0]; for (const w of car.w) if (w.g.surf >= 2) P[(w.side > 0 ? 0 : 2) + (w.g.surf === 3 ? 1 : 0)] += (w.g.crr * w.Fz * Math.abs(w.vx) + Math.hypot(w.Fx, w.Fy) * w.slide) / 1000; return P;
      }
      constructor(o, sr) { this.side = [new Side(sr), new Side(sr)]; this.x = new Float32Array(128); this.y = new Float32Array(128); }
      /* the inputs in the order of the names: power lost to grass and to stones on the left, the same on the right, and the speed */
      block(l, r, [grassL, stoneL, grassR, stoneR, v]) {
        const n = l.length; if (this.x.length !== n) { this.x = new Float32Array(n); this.y = new Float32Array(n); } const { x, y } = this; x.fill(0); y.fill(0);
        this.side[0].block(x, grassL, stoneL, v); this.side[1].block(y, grassR, stoneR, v); for (let i = 0; i < n; i++) { l[i] = x[i] + .45 * y[i]; if (r) r[i] = y[i] + .45 * x[i]; }
      }
    }
    if (typeof registerProcessor === 'function') registerProcessor('offroad', class extends AudioWorkletProcessor {
      static get parameterDescriptors() { return [...NAMES, 'run'].map(name => ({ name, defaultValue: 0, automationRate: 'k-rate' })); }
      constructor() { super(); this.m = new OffRoad(null, sampleRate); this.on = true; this.port.onmessage = () => { this.on = false; }; }
      /** method process(_: Float32Array[][], out: Float32Array[][], p: Dict<Float32Array>) => Boolean */
      process(_, [o], p) { const at = k => { const v = p[k]; return v ? v[0] : 0; }; if (at('run') > .5) this.m.block(o[0], o[1], NAMES.map(at)); return this.on; }
    });
    return OffRoad;
  }
  const OffRoad = make();
  root.OffRoad = OffRoad; root.makeOffRoad = make; if (typeof module !== 'undefined') module.exports = { OffRoad };
})(typeof window !== 'undefined' ? window : globalThis);
