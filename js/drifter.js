/* The autopilot for the drift coupe on the drift course. It drives with the same four controls as a player, stability and traction control off, and nothing
   else moves the car: every slide comes from the tyres.
   The plan is a path down the road, a speed for each part of it, and a tail angle: tail out in every bend, swinging over a little before the next one. On the
   straight it weaves, so the slide never has to end.
     steering   turns the front wheels to where the car is really going, then a little either side of that to turn the nose faster or slower
     gas        keeps the rear tyres spinning, more for speed or angle, less when the angle runs away
     handbrake  a short pull to break the rear loose when the angle is late in coming
   At a lower pace the slides get smaller and slower, and below a half it drives round without sliding. Past 1 it goes in too fast, and now and then spins. */
(function (root) {
  const Track = root.Track || require('./track.js');
  const { PI, sin, cos, atan, atan2, sqrt, abs, min, max, sign, hypot, floor, round, exp } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => atan2(sin(a), cos(a));
  const SET = { angle: 0.738, sat: 0.00615, lead: 4.5, blur: 11.9, weave: 3.28, wave: 117, grip: 0.951, look: 0.555, swing: 1.47, yaw: 0.129, ff: 0.958, base: 0.331, kv: 0.0754, kb: 1.263, hand: 0.247, slow: 1.70, inside: 2.08, up: 19.35, room: 7 };
  /* The style of a driver (Driver in track.js), who steers, brakes and uses the gas */
  class Slide {
    constructor(driver, set) { const none = new Float64Array(0); this.driver = driver; this.full = { ...SET, ...set }; this.set = this.full; this.pull = 0; this.rest = 0; this.shifted = 0; this.on = Track.spot(); this.mu = 1; this.px = none; this.py = none; this.K = none; this.B = none; this.V = none; }
    plan() {
      const me = this.driver, u = clamp(me.pace * 2 - 1, 0, 1); this.set = { ...this.full, angle: this.full.angle * (0.4 + 0.6 * u), grip: this.full.grip * (0.75 + 0.25 * u + 0.15 * Track.over(me.pace)) };
      const T = me.t, S = this.set, N = T.N, ds = T.ds, mod = i => (i % N + N) % N, near = (A, w) => { const n = max(1, round(w / ds)), o = new Float64Array(N); let s = 0; for (let k = -n; k <= n; k++) s += A[mod(k)]; for (let i = 0; i < N; i++) { o[i] = s / (2 * n + 1); s += A[mod(i + n + 1)] - A[mod(i - n)]; } return o; };
      const k0 = near(near(T.k, 14), 14), off = new Float64Array(N);
      /* where the road runs straight, weave from side to side, a whole number of times */
      for (let i = 0; i < N; i++) { if (abs(k0[i]) > 0.0035 || i && abs(k0[i - 1]) < 0.0035) continue; let n = 0; while (n < N && abs(k0[mod(i + n)]) < 0.0035) n++; const len = n * ds; if (len < S.wave * 0.9) continue; const waves = max(1, round(len / S.wave * 2) / 2), a = k0[mod(i - 4)]; for (let q = 0; q < n; q++) { const u = q / n, w = min(1, u * 5, (1 - u) * 5); off[mod(i + q)] = sign(a || 1) * -S.weave * sin(2 * PI * waves * u) * w; } }
      for (let i = 0; i < N; i++) off[i] += clamp(k0[i] / 0.014, -1, 1) * S.inside;
      const o = near(near(off, 10), 10), x = this.px = new Float64Array(N), y = this.py = new Float64Array(N), k = new Float64Array(N); for (let i = 0; i < N; i++) { x[i] = T.x[i] - T.ty[i] * o[i]; y[i] = T.y[i] + T.tx[i] * o[i]; }
      const h = 3; for (let i = 0; i < N; i++) { const a = mod(i - h), b = mod(i + h), d1 = atan2(y[i] - y[a], x[i] - x[a]), d2 = atan2(y[b] - y[i], x[b] - x[i]); k[i] = wrap(d2 - d1) / (h * ds); }
      const K = this.K = near(near(k, 5), 5), wide = near(near(K, S.blur), S.blur), lead = round(S.lead / ds); this.B = new Float64Array(N); for (let i = 0; i < N; i++) { const q = wide[mod(i + lead)] / S.sat; this.B[i] = -S.angle * q / (1 + q ** 4) ** 0.25; }
      const mu = this.mu = me.c.spec.real.skid[0] * me.c.grip * S.grip, V = this.V = new Float64Array(N); for (let i = 0; i < N; i++) V[i] = min(27, sqrt(mu * 9.81 / max(1e-3, abs(near1(K, i, mod))))); for (let i = 2 * N; i >= 0; i--) { const a = mod(i), b = mod(i + 1); V[a] = min(V[a], sqrt(V[b] ** 2 + 2 * S.slow * ds)); }
    }
    drive(dt) {
      const me = this.driver, T = me.t, c = me.c, S = this.set, s = c.spec, v = hypot(c.vb[0], c.vb[1]), L = this.on, N = T.N, ds = T.ds; this.rest -= dt; this.shifted -= dt; c.aids.tc = c.aids.esc = c.aids.auto = false;
      const beta = atan2(c.vb[1], c.vb[0]); c.in.handbrake = 0; T.locate(c.p[0], c.p[1], 8, L, c.p[2]);
      if (me.pace < 0.5 && abs(beta) < 0.25) { this.pull = 0; c.aids.auto = c.aids.tc = c.aids.esc = true; me.follow(dt); return; }
      if (v < 9 || abs(beta) > 1.75) { if (abs(beta) > 0.6 && v > 3) { c.in.throttle = 0; c.in.brake = 1; return; } c.aids.auto = c.aids.tc = c.aids.esc = true; me.follow(dt); const spin = c.shaft() * s.tyre.Rr.R - v; if (spin > 2) c.in.throttle *= clamp(1 - (spin - 2) * 0.3, 0.2, 1); me.find(true); return; }      // getting going, or gathering it up after a spin
      me.find(true); const at = d => (floor(L.s / ds + d / ds) % N + N) % N, here = at(0), e = (c.p[0] - this.px[here]) * -T.ty[here] + (c.p[1] - this.py[here]) * T.tx[here];
      /* the way the car travels, and the way it should: towards the path a little way ahead */
      const go = atan2(c.v[1], c.v[0]), D = 6 + v * S.look, m = at(D), dx = this.px[m] - c.p[0], dy = this.py[m] - c.p[1], miss = wrap(atan2(dy, dx) - go), bend = 2 * sin(miss) / hypot(dx, dy);
      const lim = this.mu * 1.15 * 9.81 / (v * v), turn = clamp(bend, -lim, lim), ease = clamp(1.35 - abs(e) / S.room, 0.25, 1), want = this.B[here] * ease;        // well off the path: less angle, more grip to get back with
      const yawWant = clamp(v * turn + S.swing * (beta - want), -1.9, 1.9), pk = s.tyre.apkF * PI / 180, front = atan2(c.vb[1] + c.a * c.o[2], max(3, c.vb[0]));
      const slip = clamp(S.ff * pk * v * v * turn / (this.mu * 9.81) + S.yaw * (yawWant - c.o[2]), -1.25 * pk, 1.25 * pk), st = clamp((front + slip) / (s.steerLock * PI / 180), -1, 1);
      c.in.steer += clamp(st - c.in.steer, -dt * 5, dt * 5);
      const V = this.V[at(v * 0.25)] * (0.7 + 0.3 * ease), a = abs(want), have = -beta * sign(-want), short = a - have;      // how much angle is missing
      const over = v - V; c.in.throttle = clamp(S.base * min(1, a / 0.35) + 0.15 - over * S.kv + S.kb * clamp(short, -0.6, 0.35) , over > 3 ? 0 : 0.12, 1); c.in.brake = over > 2.5 ? clamp((over - 2.5) * 0.18, 0, 0.6) : 0;
      if (this.rest < 0 && a > 0.3 && short > S.hand && sign(yawWant) === sign(-want) && c.o[2] * sign(-want) > 0.05 && have > -0.05) { this.pull = 0.35; this.rest = 1.6; } if (this.pull > 0) { this.pull -= dt; c.in.handbrake = short > 0.08 ? 1 : 0; }
      /* second for the tight bends, third for the fast ones: the revs of spinning wheels say nothing about which is right */
      if (c.gear < 2) c.shift(c.gear + 1); else if (c.gear > 3) c.shift(3); else if (c.gear === 2 && v > S.up && this.shifted < 0) { c.shift(3); this.shifted = 1; } else if (c.gear === 3 && v < S.up - 2.2 && this.shifted < 0) { c.shift(2); this.shifted = 1; }
    }
  }
  const near1 = (A, i, mod) => { let m = 0; for (let k = -3; k <= 3; k++) m += A[mod(i + k)] / 7; return m; };
  /* Gives a driver this style. set: changes to SET, for trying out */
  const slide = (driver, set) => { const s = new Slide(driver, set); driver.style = { plan: () => s.plan(), drive: dt => s.drive(dt) }; s.plan(); return s; };
  /* The autopilot for this car on this track */
  const pilot = (T, car, margin, pace) => { const d = new Track.Driver(T, car, margin, pace); if (T.def.id === 'drift' && car.spec.tuned) slide(d, {}); return d; };
  const api = { slide, pilot, SET };
  root.Drift = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
