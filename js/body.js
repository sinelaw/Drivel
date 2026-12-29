/* The driver: what the seat does to them, and what that does to their sight.
   feel  the push of the seat in g, in the car's axes (forward, left, up), with gravity in it: 1 g up at rest. Measured like an accelerometer that settles in 0.05 s,
         so it sees walls and the ground as well as corners.
   eye   how well the eyes and brain are supplied with blood, 1 to 0. The supply falls as g presses blood down from the head, and what is stored there runs out over
         seconds: a sharp push in a loop passes before the sight goes. About 6 g held steady starts to narrow the sight after 3 s, takes it after 6 s and knocks out after 9 to 10 s.
   hit   a crash is a different matter: a sudden enough change of speed knocks the driver out at once. */
(function (root) {
  const G = 9.81, SETTLE = 0.05, STORE = 4.5, REFLEX = 8, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const KNOCK = 18, DAZE = 11, OUT = 4.5;                                          // m/s lost at once; seconds out (a real faint lasts longer)
  class Body {
    constructor() {
      this.feel = [0, 0, 1]; this.eye = 1; this.out = 0; this.help = 0; this.why = '';
      /** this.vs: Number[] | Null */
      this.vs = null;                                                              // the speed felt so far, or null before the first step
    }
    wake() { this.eye = 1; this.out = 0; this.help = 0; this.why = ''; this.still(); }
    still() { this.vs = null; }                                                    // the car was picked up and put down: not a crash
    step(dt, v, R) {
      const s = this.vs ?? [...v], a = [0, 0, 0]; let jolt = 0; this.vs = s;
      for (let k = 0; k < 3; k++) { const d = v[k] - s[k]; jolt += d * d; a[k] = d / SETTLE / G; s[k] += d * dt / SETTLE; } a[2] += 1; jolt = Math.sqrt(jolt);
      const f = this.feel; for (let k = 0; k < 3; k++) f[k] = R[k] * a[0] + R[k + 3] * a[1] + R[k + 6] * a[2];
      if (this.out > 0) { this.out -= dt; this.eye = this.out > 0 ? 0 : 0.2; return; }
      if (jolt > KNOCK) { this.out = OUT; this.eye = 0; this.why = 'hit'; return; }
      if (jolt > DAZE) this.eye = Math.min(this.eye, 1 - 0.65 * (jolt - DAZE) / (KNOCK - DAZE));
      this.help += (clamp((f[2] - 1) / 3, 0, 1) - this.help) * dt / REFLEX;         // the heart answers, but slowly
      const supply = clamp(1 - (f[2] - this.help * 1.2 - 3.07) / 2.3, 0, 1); this.eye += (supply - this.eye) * dt / (supply < this.eye ? STORE : 1.6);
      if (this.eye < 0.15) { this.out = OUT; this.why = 'g'; }
    }
    get loss() { return clamp((0.80 - this.eye) / 0.51, 0, 1); }                    // 0 clear sight, 1 none
  }
  root.Body = Body; if (typeof module !== 'undefined') module.exports = { Body, smooth };
})(typeof window !== 'undefined' ? window : globalThis);
