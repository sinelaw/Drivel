/* Turning back time in a race. A tape notes, a few times a second, everything that the physics knows of every car: where it is, how it moves and turns, its wheels, engine and gears, what its driver was up to, and how the race stood.
   To rewind is to put all of that back as it was. From there the physics goes on by itself, so with the same hands on the wheel the same would happen again. */
(function (root) {
  const EVERY = 0.25, KEEP = 60;                                                   // seconds between notes, and how far back they reach
  /* What a car is made of, and what the weather and the switches say, are not part of the moment */
  const CAR = new Set(['spec', 'ground', 'aids', 'grip', 'extra', 'wind', 'film', 'sea', 'things', 'hull', 'I', 'corners', 'seats', 'steady', 'ratios']), ENTRY = ['at', 'lost', 'idle', 'born', 'post', 'lead', 'style', 'wait', 'astray', 'road', 'turn'], DRIVER = ['m', 'aside', 'hold', 'owed', 'slow'], RACER = ['s', 'm', 'gone', 'time', 'off'];
  const copy = x => Array.isArray(x) ? x.map(copy) : ArrayBuffer.isView(x) ? x.slice() : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, copy(v)])) : x;
  /* Back into the same objects, since others hold on to them */
  const paste = (to, from) => { if (!from || typeof from !== 'object') return from; if (!to || typeof to !== 'object') return copy(from); for (const k of Object.keys(from)) to[k] = paste(to[k], from[k]); return to; };
  const some = (o, keys) => Object.fromEntries(keys.map(k => [k, copy(o[k])])), put = (o, d) => { for (const k of Object.keys(d)) o[k] = paste(o[k], d[k]); };
  /* What it takes to draw a car as it was, and to hear its engine: place, attitude, speed, revs, steering, gear, and for each wheel its height, its angle to the road and how far it has turned */
  const POSE = 25, look = (c, A, i) => { A.set(c.p, i); A.set(c.q, i + 3); A.set(c.v, i + 7); A[i + 10] = c.we; A[i + 11] = c.steer; A[i + 12] = c.gear; c.w.forEach((w, k) => { A[i + 13 + k * 3] = w.c; A[i + 14 + k * 3] = w.delta; A[i + 15 + k * 3] = w.ang; }); };
  const pose = (c, A, B, i, u) => {
    const mix = k => A[i + k] + (B[i + k] - A[i + k]) * u, R = c.R, v = c.v, s = A[i + 3] * B[i + 3] + A[i + 4] * B[i + 4] + A[i + 5] * B[i + 5] + A[i + 6] * B[i + 6] < 0 ? -1 : 1, q = [3, 4, 5, 6].map(k => A[i + k] * (1 - u) + s * B[i + k] * u), l = Math.hypot(...q) || 1;
    for (let k = 0; k < 3; k++) { c.p[k] = mix(k); v[k] = mix(7 + k); } for (let k = 0; k < 4; k++) c.q[k] = q[k] / l; c.rot(); for (let k = 0; k < 3; k++) c.vb[k] = R[k] * v[0] + R[k + 3] * v[1] + R[k + 6] * v[2]; c.speed = Math.hypot(c.vb[0], c.vb[1]); c.we = mix(10); c.steer = mix(11); c.gear = c.nextGear = A[i + 12]; c.shiftT = 0;
    c.w.forEach((w, k) => { w.c = mix(13 + k * 3); w.delta = mix(14 + k * 3); w.ang = mix(15 + k * 3); });
  };
  class Tape {
    /* things: what can be broken, see smash.js */
    constructor(T, field, race, things = null) { this.things = things; if (things) things.taped = true; this.T = T; this.field = field; this.race = race; this.notes = []; this.film = []; }
    /* Once for every picture, for running it backwards. clock: the time on the lap clock */
    shoot(clock) {
      const { field: f, race: r, film: F } = this; if (r.phase !== 'run' || F.length && r.t - F[F.length - 1].t < 0.012) return;
      const S = this.things, A = new Float32Array(POSE * f.all.length); f.all.forEach((e, k) => look(e.car, A, k * POSE)); F.push({ t: r.t, clock, A, s: S ? S.t : 0 }); if (F.length > 1200 && F[600].t < r.t - KEEP - 1) F.splice(0, 600);
    }
    /* Stands every car where it was at a moment of the race, between two pictures if need be. Only for looking at: back() is what puts the race itself back. Returns the lap clock. */
    show(t) {
      const F = this.film; let a = 0, b = F.length - 1; if (b < 0) return 0; while (b - a > 1) { const m = a + b >> 1; if (F[m].t <= t) a = m; else b = m; }
      const P = F[a], Q = F[b], u = Q.t > P.t ? Math.min(1, Math.max(0, (t - P.t) / (Q.t - P.t))) : 0; this.field.all.forEach((e, k) => { const i = k * POSE, far = Math.hypot(P.A[i] - Q.A[i], P.A[i + 1] - Q.A[i + 1]) > 9; pose(e.car, P.A, Q.A, i, far ? Math.round(u) : u); }); const S = this.things; if (S) S.undo(P.s + (Q.s - P.s) * u); return Q.clock > P.clock ? P.clock + (Q.clock - P.clock) * u : P.clock;          // one that was put back on the road is not drawn on its way there
    }
    /* the noted moment nearest to a time, or the first there is */
    aim(t) { const N = this.notes; let i = N.length - 1; while (i > 0 && N[i].t > t + EVERY / 2) i--; return i < 0 ? 0 : N[i].t; }
    /* more: what else the caller wants to have back */
    note(more) {
      const { T, field: f, race: r } = this, N = this.notes, last = N[N.length - 1]; if (r.phase !== 'run' || last && r.t < last.t + EVERY) return;
      const S = this.things; N.push({ t: r.t, s: S ? S.t : 0, tick: f.tick, more: copy(more), hints: T.hints ? T.hints.keep() : null, racers: r.cars.map(q => some(q, RACER)), cars: f.all.map(e => ({ e: some(e, ENTRY), car: some(e.car, Object.keys(e.car).filter(k => !CAR.has(k))), sea: e.car.hull.keep(), d: e.driver ? some(e.driver, DRIVER) : null, pace: e.driver ? e.driver.pace : 0 })) });
      while (N[0].t < r.t - KEEP) N.shift();
    }
    /* Puts everything back as it was at a noted moment, see aim(). Returns what the caller had noted then. */
    back(t) {
      const { T, field: f, race: r } = this, N = this.notes, F = this.film; while (N.length > 1 && N[N.length - 1].t > t + 1e-6) N.pop(); while (F.length > 1 && F[F.length - 1].t > t + 1e-6) F.pop(); const n = N[N.length - 1], net = T.net, S = this.things; if (!n) return null; if (S) S.undo(n.s);
      r.t = n.t; f.tick = n.tick; f.hit = f.loud = 0; r.cars.forEach((q, k) => put(q, n.racers[k])); if (T.hints) T.hints.back(n.hints);
      f.all.forEach((e, k) => {
        const s = n.cars[k], c = e.car, d = e.driver; put(e, s.e); put(c, s.car); c.hull.restore(s.sea); if (net) net.ensure(c.p[0], c.p[1], 300);
        if (d) f.as(e, () => { if (s.d) put(d, s.d); else d.find(false); if (s.d && e !== f.player && d.pace !== s.pace) { c.grip *= f.plan; d.setPace(s.pace); c.grip /= f.plan; put(d, s.d); } });
      });
      return copy(n.more);
    }
  }
  const api = { Tape, EVERY, KEEP };
  root.Rewind = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* The sound of it: the last half minute of what was heard, on a loop of tape that can be run backwards at any speed. The same source runs on the audio thread, see audio.js. */
function makeReel() {
  class Reel {
    constructor(rate, secs = 30) { this.n = Math.round(rate * secs); this.L = new Int16Array(this.n); this.R = new Int16Array(this.n); this.at = 0; this.have = 0; this.loud = 0; }
    /* a, b: what is heard now, left and right. l, r: what the tape plays. speed: 0 while it records, and more to run back that many times as fast */
    block(a, b, l, r, speed) {
      const { L, R, n } = this;
      if (!(speed > 0)) { this.loud = 0; for (let i = 0; i < l.length; i++) { this.at = (Math.floor(this.at) + 1) % n; L[this.at] = Math.max(-1, Math.min(1, a ? a[i] : 0)) * 32767; R[this.at] = Math.max(-1, Math.min(1, b ? b[i] : 0)) * 32767; l[i] = r[i] = 0; } this.have = Math.min(n - 2, this.have + l.length); return; }
      for (let i = 0; i < l.length; i++) {
        const on = this.have > speed; this.loud += ((on ? 1 : 0) - this.loud) * 0.004; if (on) { this.at = (this.at - speed + n) % n; this.have -= speed; } const k = Math.floor(this.at), m = (k + 1) % n, u = this.at - k, g = this.loud / 32767;
        l[i] = (L[k] + (L[m] - L[k]) * u) * g; r[i] = (R[k] + (R[m] - R[k]) * u) * g;
      }
    }
  }
  if (typeof registerProcessor !== 'undefined') registerProcessor('reel', class extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{ name: 'speed', defaultValue: 0, minValue: 0, maxValue: 8, automationRate: 'k-rate' }]; }
    constructor() { super(); this.reel = new Reel(sampleRate); this.on = true; this.port.onmessage = () => { this.on = false; }; }
    process(inputs, outputs, params) { const q = inputs[0], o = outputs[0]; this.reel.block(q[0], q[1] || q[0], o[0], o[1], params.speed[0]); return this.on; }
  });
  return Reel;
}
{ const Reel = makeReel(), root = typeof window !== 'undefined' ? window : globalThis; root.Reel = Reel; if (typeof module !== 'undefined') module.exports.Reel = Reel; }
