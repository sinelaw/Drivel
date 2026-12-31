/* The driver's hands: turn a key, thumb or stick into a turn of the steering wheel. This only sets how far the wheel is turned; the car answers through the physics.
   A key is only up or down, so how long it is held says how much is meant:
   tap    a nudge. The hands start slowly and smoothly, and ease back when the key is let go, so taps in a row hold a gentle bend.
   hold   after a moment the hands speed up to as fast as a driver catching a corner late.
   switch a key against a hard turn is urgent, and gets fast hands at once.
   limit  hands turn a real steering wheel only so many degrees a second. That matters most at walking pace, where the front wheels can turn far.
   feel   the player's four sliders: how strong a tap is, how long until holding speeds up, how fast the hands get, and how fast they go back. Each is 0 to 100, and 50 is the usual.
   reach  how far a held key gets, 0 to 1. The first half covers what the car needs for bends well within its grip, in even steps of cornering force at any speed.
          The rest adds the extra angle that a tyre at its limit needs, up to the most it can use. More lock than that would only skid the front. */
(root => {
  const { PI, abs, atan, atan2, max, min, sign, exp } = Math, { clamp } = root.Phys || require('./physics.js'), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const SLOW = 1.5, FAST = 5, BACK = 3, TURN = [170, 1000], SMOOTH = 0.045;   // reach per second in a tap, in full swing, and back for each unit of reach; the steering wheel's degrees per second in a tap and in full swing; seconds the hands take to get going
  const USUAL = { tap: 50, wait: 50, fast: 50, back: 50 }, times = v => 4 ** ((v - 50) / 50);                                      // a slider's ends are a quarter and four times the usual
  class Hands {
    left /*: Number | Null */ = null;
    constructor() { this.reach = 0; this.speed = 0; this.held = 0; this.side = 0; this.feel = { ...USUAL }; }
    static get USUAL() { return USUAL; }
    static times(v) { return times(v); }
    /* Seconds a key is held before the hands speed up, and until they are in full swing. */
    get ease() { const t = 0.12 * times(this.feel.wait); return [t, t * 1.6 + 0.1]; }
    /* The angle that corners at the car's limit without any tyre slip, and the most the front tyres can use, both in radians at the road wheels.
       The speed is worked out here, because a car that was just put back where a drive was saved has not filled in its vb yet. */
    static geometry(car) { const s = car.spec, R = car.R, u = car.v, v = max(1, abs(R[0] * u[0] + R[3] * u[1] + R[6] * u[2])); return atan(s.wheelbase * s.real.skid[0] * 9.81 * car.grip * car.extra / (v * v)); }
    static most(car) { const s = car.spec; return min(s.steerLock * PI / 180, Hands.geometry(car) + (s.tyre.apkF * PI / 180) * 1.05); }
    static angle(car, reach) { const most = Hands.most(car), soft = min(most, Hands.geometry(car)), r = abs(reach); return sign(reach) * (r * soft + r ** 3 * (most - soft)); }
    /* A thumb on the pad, d from -1 to 1, as a share of the most the front tyres can use. The middle is gentle. The added grip of the easier levels makes a car answer each degree more strongly,
       so there the thumb follows the same curve as a held key: even steps of cornering force at any speed, and the sharpest angles only near the edge of the pad. */
    static thumb(car, d) { return sign(d) * (car.extra > 1 ? Hands.angle(car, abs(d) ** 1.6) / Hands.most(car) : abs(d) ** 1.35); }
    /* The reach that would hold the wheel where it is. The keys start from there when a thumb, a stick, the autopilot or a reset moved it, so taking over is no jerk. */
    take(car) { const a = abs(car.in.steer) * car.spec.steerLock * PI / 180; let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (Hands.angle(car, m) < a) lo = m; else hi = m; } this.reach = sign(car.in.steer) * hi; this.speed = 0; this.held = 0; this.side = 0; }
    /* key: 1 left, -1 right, 0 none */
    press(key, dt, sliding, car) {
      const r = this.reach, f = this.feel, [from, to] = this.ease, tap = times(f.tap), fast = max(times(f.fast), tap * SLOW / FAST);
      if (key && this.side && key !== this.side) this.held = 0;
      if (key) { this.side = key; this.held = min(this.held + dt, to); } else this.held = max(0, this.held - dt * 2);        // a finger that lifts for an instant in a bend has not started over
      const quick = max(smooth(from, to, this.held), sliding, key * r < 0 ? smooth(0.2, 0.6, abs(r)) : 0), mix = (a, b) => a + (b - a) * quick, soft = min(Hands.most(car), Hands.geometry(car)), gain = (soft + 3 * r * r * (Hands.most(car) - soft)) * 180 / PI * car.spec.steerRatio;
      /* Without a key, or against the turn, the wheel runs back by itself as well: fast from a big angle, softly from a small one. */
      const back = r && key !== sign(r) ? (abs(r) * BACK + 0.1) * times(f.back) : 0, most = d => d / max(gain, 1);
      const want = key * min(mix(SLOW * tap, FAST * fast), most(mix(TURN[0] * tap, TURN[1] * fast))) - sign(r) * min(back, most(TURN[1] * times(f.back)));
      this.speed += (want - this.speed) * (1 - exp(-dt / (SMOOTH * (1 - 0.6 * sliding)))); this.reach = clamp(r + this.speed * dt, -1, 1);
      if (!key && this.reach * r <= 0 && this.speed * r <= 0) this.reach = this.speed = 0; else if (abs(this.reach) === 1) this.speed = 0;
    }
    /* st: 1 full left to -1 full right. Keys give only 1, 0 or -1; analog is a thumb or stick, which says by itself how far. */
    steer(car, st, dt, analog) {
      const s = car.spec, i = car.in, lock = s.steerLock * PI / 180, self = s.selfSteer;
      /* In a slide the front wheels swing towards the way the car is travelling, as they do when a driver lets the wheel run. */
      const beta = car.vb[0] > 5 ? atan2(car.vb[1], car.vb[0]) : 0, caught = clamp((abs(beta) - 0.05) * 12, 0, 1), help = clamp((beta * (self ? 1.1 : 0.80) - car.o[2] * 0.16) * caught, self ? -0.9 : -0.55, self ? 0.9 : 0.55);
      /* How far the rear tyres slide, which is what calls for quick hands. In a slow tight bend the car points inwards without any slide. */
      const tail = car.vb[0] > 5 ? atan2(car.vb[1] - car.o[2] * s.wheelbase / 2, car.vb[0]) : 0;
      if (!analog) { if (i.steer !== this.left) this.take(car); this.press(st, dt, clamp((abs(tail) - 0.10) * 10, 0, 1), car); }
      const want = clamp(((analog ? st * Hands.most(car) : Hands.angle(car, this.reach)) * (self ? 1 - 0.3 * caught : 1) + help) / lock, -1, 1), rate = max(caught * (self ? 8 : 5), 4.5) * dt;
      i.steer += clamp(want - i.steer, -rate, rate); this.left = analog ? null : i.steer;
    }
  }
  root.Hands = Hands; if (typeof module !== 'undefined') module.exports = Hands;
})(typeof window !== 'undefined' ? window : globalThis);
