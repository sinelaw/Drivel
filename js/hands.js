/* The driver's hands: turn a key, thumb or stick into a turn of the steering wheel. This only sets how far the wheel is turned; the car answers through the physics.
   A key is only up or down, so how long it is held says how much is meant:
   tap    a nudge. The wheel moves slowly at first, and eases back when the key is let go, so taps in a row hold a gentle bend.
   hold   after about a tenth of a second the hands speed up, and by two tenths they turn as fast as a driver catching a corner late.
   reach  how far a held key gets, 0 to 1. The first half covers what the car needs for bends well within its grip, in even steps of cornering force at any speed.
          The rest adds the extra angle that a tyre at its limit needs, up to the most it can use. More lock than that would only skid the front. */
(root => {
  const { PI, abs, atan, atan2, max, min, sign, exp } = Math, { clamp } = root.Phys || require('./physics.js'), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const SLOW = 2.4, FAST = 5, EASE = [0.08, 0.22];               // reach per second at first and in full swing, and the seconds held between which it speeds up
  class Hands {
    constructor() { this.reach = 0; this.held = 0; this.side = 0; this.left = null; }
    /* The angle that corners at the car's limit without any tyre slip, and the most the front tyres can use, both in radians at the road wheels.
       The speed is worked out here, because a car that was just put back where a drive was saved has not filled in its vb yet. */
    static geometry(car) { const s = car.spec, R = car.R, u = car.v, v = max(1, abs(R[0] * u[0] + R[3] * u[1] + R[6] * u[2])); return atan(s.wheelbase * s.real.skid[0] * 9.81 * car.grip / (v * v)); }
    static most(car) { const s = car.spec; return min(s.steerLock * PI / 180, Hands.geometry(car) + (s.tyre.apkF * PI / 180) * 1.05); }
    static angle(car, reach) { const most = Hands.most(car), soft = min(most, Hands.geometry(car)), r = abs(reach); return sign(reach) * (r * soft + r ** 3 * (most - soft)); }
    /* The reach that would hold the wheel where it is. The keys start from there when a thumb, a stick, the autopilot or a reset moved it, so taking over is no jerk. */
    take(car) { const a = abs(car.in.steer) * car.spec.steerLock * PI / 180; let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (Hands.angle(car, m) < a) lo = m; else hi = m; } this.reach = sign(car.in.steer) * hi; this.held = 0; this.side = 0; }
    /* key: 1 left, -1 right, 0 none */
    press(key, dt, sliding) {
      const r = this.reach;
      if (key && this.side && key !== this.side) this.held = 0;
      if (key) { this.side = key; this.held = min(this.held + dt, EASE[1]); } else this.held = max(0, this.held - dt * 2);        // a finger that lifts for an instant in a bend has not started over
      const quick = max(smooth(EASE[0], EASE[1], this.held), sliding), rate = SLOW + (FAST - SLOW) * quick;
      /* Without a key, or against the turn, the wheel runs back by itself as well: fast from a big angle, softly from a small one. */
      if (r && key !== sign(r)) { const back = abs(r) * (1 - exp(-3.2 * dt)) + 0.12 * dt; this.reach = abs(r) <= back ? 0 : r - sign(r) * back; }
      if (key) this.reach = clamp(this.reach + key * rate * dt, -1, 1);
    }
    /* st: 1 full left to -1 full right. Keys give only 1, 0 or -1; analog is a thumb or stick, which says by itself how far. */
    steer(car, st, dt, analog) {
      const s = car.spec, i = car.in, lock = s.steerLock * PI / 180, self = s.selfSteer;
      /* In a slide the front wheels swing towards the way the car is travelling, as they do when a driver lets the wheel run. */
      const beta = car.vb[0] > 5 ? atan2(car.vb[1], car.vb[0]) : 0, caught = clamp((abs(beta) - 0.05) * 12, 0, 1), help = clamp((beta * (self ? 1.1 : 0.80) - car.o[2] * 0.16) * caught, self ? -0.9 : -0.55, self ? 0.9 : 0.55);
      if (!analog) { if (i.steer !== this.left) this.take(car); this.press(st, dt, caught); }
      const want = clamp(((analog ? st * Hands.most(car) : Hands.angle(car, this.reach)) * (self ? 1 - 0.3 * caught : 1) + help) / lock, -1, 1), rate = max(caught * (self ? 8 : 5), 4.5) * dt;
      i.steer += clamp(want - i.steer, -rate, rate); this.left = analog ? null : i.steer;
    }
  }
  root.Hands = Hands; if (typeof module !== 'undefined') module.exports = Hands;
})(typeof window !== 'undefined' ? window : globalThis);
