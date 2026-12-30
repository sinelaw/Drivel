/* Easy mode keeps the car on the road, in two ways.
   A driver's aid does nearly all of it, with only what the driver has, the steering wheel and the pedals:
     steering   as long as the way the player steers stays on the road for the next moment, nothing is touched. When it would lead off the edge, the wheel is turned to the nearest way that stays on it.
     speed      looks down the road as far as it takes to stop. Before a bend it takes gas away, then brakes, to what the tyres can hold there.
     handbrake  at speed it would swing the tail off the road, so it works as the ordinary brake there.
   A force field stands along both edges of the road (drawn in field.js), for what the aid can't catch: a slide in the wet, or a shove from another car. It is a wall like the others in the
   physics, only a slippery one: where a corner of the body meets it, it pushes back.
   Loops and jumps need their speed, so there it only holds the car back from more than a racing driver would dare, and it steers along the loop.
   A car that is off the road, after an airdrop for one, is left alone until it drives back on. */
(function (root) {
  const Track = root.Track || require('./track.js'), { clamp, smooth } = root.Phys || require('./physics.js');
  const { PI, sin, cos, tan, atan, atan2, sqrt, abs, min, max, hypot, ceil } = Math, wrap = a => atan2(sin(a), cos(a));
  const HERE = 13, AHEAD = 14, STEPS = 14, WAYS = 12;                      // the places where the track remembers its last finds (track.js, seat). Points looked at along a way, and ways tried to each side
  const SHARE = 0.74, STOP = 0.62;                                         // of the grip there is: for bends, and for braking before them
  const GAP = 0.5;                                                         // the field stands so far outside the edge of the road, in metres
  class Easy {
    constructor(track, car) { this.t = track; this.c = car; this.on = false; this.held = 0; this.at = Track.spot(); this.far = Track.spot(); this.limit = 99; this.free = false; this.want = { throttle: 0, brake: 0, steer: 0, handbrake: 0 }; this.steer = 0; this.top = 99; this.left = 0; this.plan = 1; this.cap = 99; this.way = [0]; this.more = 0; this.round = false; this.line = false; this.push = 0; this.hitAt = [0, 0]; }
    /* What the player does with wheel and pedals is kept apart from what the car gets, because the hands go on from where they were */
    keep() { const { throttle, brake, steer, handbrake } = this.c.in; Object.assign(this.want, { throttle, brake, steer, handbrake }); }
    give() { Object.assign(this.c.in, this.want); }

    /* metres from a point to the edge of the road, less than 0 beyond it. A loop has rails, and is always road */
    room(x, y, slot, out) {
      const T = this.t, l = T.locate(x, y, slot, out), i = l.i; if (!T.endless && T.rib[i]) return 9;
      const w = T.hw[i] + ((T.hw[T.endless ? i + 1 : (i + 1) % T.N] ?? T.hw[i]) - T.hw[i]) * l.u, e = w - abs(l.d), ring = T.ring;
      const big = ring && ring.big, w0 = big && T.near[i] ? ring.aside(i + l.u) : 0; return w0 > 0.3 && this.round ? 3.8 - abs(l.d + w0) : e;                 // the road round the big jump
    }
    /* Over the big jump, or by the road round it? Settled where the road divides: over it only with the speed to clear it */
    fork(i) {
      const ring = this.t.ring, j = ring ? ring.big : null, c = this.c; if (!ring || !j || ring.aside(i) > 1.5) return; const x = ring.past(i); if (x > 0 || x < -j.up - 400) { this.round = false; return; }
      this.round = c.speed ** 2 + 2 * 9.81 * (max(0, c.gs[0]) * 0.75 * min(-x, 250) - j.h) < (j.least * 1.06) ** 2;
    }

    /* If the wheel were turned so that the car bends by k (1/m, to the left) for the next moment, and from then on it were steered back along the road with no more than most: would it stay on?
       round: it keeps to the bend k instead, as when turning off or turning round. Returns how badly it leaves the road, and how far it gets until its nose or tail is really off. */
    look(k, dist, dir, ends, most, round) {
      const c = this.c, s = c.spec, v = c.speed, slow = v < 3, h = c.yaw, go = slow ? h + (dir < 0 ? PI : 0) : atan2(c.v[1], c.v[0]), late = v * 0.18, first = late + max(1, v * 0.35), now = slow ? k : clamp(c.o[2] / v, -0.2, 0.2) * dir;
      const need = s.wid / 2 + 0.3 + 0.25 * smooth(8, 25, v), turn = h - go, ds = dist / STEPS; let x = c.p[0], y = c.p[1], a = go, bad = 0, far = dist, m = 0, b = k;
      for (let n = 1; n <= STEPS; n++) {
        const q = n * ds; if (q <= late) b = now; else if (round || q <= first) b = k; else { const g = this.back(x, y, a, v, m); m = g.m; b = clamp(g.k, -most * 0.85, most * 0.85); }
        a += b * ds / 2; x += cos(a) * ds; y += sin(a) * ds; a += b * ds / 2; const f = a + turn, cf = cos(f), sf = sin(f);
        for (const [at, had] of [[c.nose, ends[0]], [c.tail, ends[1]]]) { const e = this.room(x + cf * at, y + sf * at, AHEAD, this.far), short = min(need, had + 0.05 * q - 0.05) - e; if (short > 0) bad += short; if (e < min(0, had) - 0.35 && q < far) far = q - ds; }
      }
      return { bad, far };
    }
    /* the bend that leads from a place back to the middle of the road. m: how far along the way ahead it was before */
    back(x, y, a, v, m) {
      const W = this.way, n = W.length / 2, reach = 4 + v * 0.45; if (n < 2) return { k: 0, m }; while (m < n - 1 && hypot(W[m * 2] - x, W[m * 2 + 1] - y) < reach) m++;
      const dx = W[m * 2] - x, dy = W[m * 2 + 1] - y, D = hypot(dx, dy), t = wrap(atan2(dy, dx) - a); if (m === n - 1 && abs(t) > 1.5) return { k: 0, m }; return { k: 2 * sin(clamp(t, -1.5, 1.5)) / max(D, 2), m };
    }

    /* How fast the car may go now, for the bends, junctions and crests that come */
    ahead() {
      const T = this.t, c = this.c, s = c.spec, v = max(c.speed, 5), grip = c.grip * this.plan, g = 9.81 * grip, stop = 27.78 ** 2 / 2 / s.real.stop100[0] * grip * STOP, reach = v * v / 2 / stop + 25 + v * 0.3, lat = s.real.skid[0] * SHARE;
      let lim = 99, z0 = NaN, z1 = NaN; const late = v * 0.15;
      /* to be at speed u after d metres, on a road that falls by so much until there */
      const by = (u, d, fall) => { lim = min(lim, sqrt(max(u * u, u * u + 2 * stop * max(0, d - late) - 2 * 9.81 * max(0, fall)))); };
      const bend = (k, w, d, mu, fall) => { const q = abs(k) / max(0.4, 1 - abs(k) * w * 0.6); if (q > 1e-4) by(sqrt(lat * g * mu / q), d, fall); };
      const crest = (z, step, d, fall) => { if (!Number.isNaN(z0)) { const kz = (2 * z1 - z0 - z) / step ** 2; if (kz > 0.002) by(sqrt(5 / kz), d, fall); } z0 = z1; z1 = z; };
      const net = T.net, own = c.p[2] - s.cg, W = this.way; W.length = 0; const reach1 = max(reach, 30), ring = T.ring, see = i => { const w = this.round && ring && T.near[i] ? ring.aside(i) : 0; W.push(T.x[i] + T.ty[i] * w, T.y[i] - T.tx[i] * w); };
      this.line = false;
      if (!net) {
        const N = T.N, i0 = this.at.i, w = cos(c.yaw) * T.tx[i0] + sin(c.yaw) * T.ty[i0] < 0 ? -1 : 1; let floor0 = 0;
        for (let n = 0; n * T.ds < reach1; n += 2) {
          const i = ((i0 + n * w) % N + N) % N, d = n * T.ds; if (n) see(i); if (T.rib[i] || T.jn[i] && !this.round) continue; if (this.round && T.near[i] && ring && ring.aside(i) > 0) by(sqrt(s.real.skid[0] * grip * 5.5 / 0.0057), d, 0); bend(T.k[i], T.hw[i], d, 1, own - T.z[i]);
        }
        /* a loop or a jump near ahead: no slower than it needs, no faster than it stands */
        if (w > 0) for (const q of [...T.loops.map(q => [q.a * T.ds, q.b * T.ds, q.v, q.fast, false, q.b * T.ds + 4]), ...T.jumps.map(j => [j.s, j.s + j.gap + 5, max(j.v, j.least), j.fast, j.big, j.s + j.gap + j.down * 0.6])]) { const d = ((q[0] - this.at.s) % T.length + T.length) % T.length, inside = this.at.s >= q[0] && this.at.s <= q[1]; if ((inside || d < 220) && !(this.round && q[4])) { floor0 = max(floor0, q[2] * 1.06); if (!inside || T.rib[this.at.i]) by(q[3], inside ? 0 : d, 0); if (d < 125) this.line = true; } if (this.at.s >= q[0] && this.at.s <= q[5] && !(this.round && q[4])) this.line = true; }
        return max(lim, floor0);
      }
      let { r, i, w } = net.stance(c), d = 0; const STEP = 2;
      for (let turns = 0; turns < 5 && d < reach1; turns++) {
        const mu = r.cls === 2 ? 0.62 : 1, last = w > 0 ? r.i1 : r.i0; z0 = z1 = NaN;
        for (; (last - i) * w > 0 && d < reach1; i += STEP * w, d += STEP * T.ds) { see(i); bend(T.k[i], T.hw[i], d, mu, own - T.z[i]); if ((d / T.ds) % 4 < STEP) crest(T.z[i], 4 * T.ds, d - 4 * T.ds, own - T.z[i]); }
        if (d >= reach1) break; const J = w > 0 ? r.JB : r.JA, me = w > 0 ? r.rb : r.ra; let out = me.over || me;
        if (J.kind === 'end') { by(5, max(0, d - 12), own - J.z); break; }
        if (J.kind === 'junction') {                                              // which way the player will take is not known yet, so this is for the straightest
          let b = 9; for (const a of J.arms) if (a !== me) { const t = abs(wrap(a.th - me.th - PI)); if (t < b) { b = t; out = a; } }
          bend(tan(min(b, 2.6) / 2) / 15, 0, max(0, d - 16), 0.69, own - T.z[w > 0 ? r.i1 : r.i0]);
        }
        const n = out.l.run; if (!n || n.gone || n === r && J.kind !== 'junction') { by(8, d, 0); break; } r = n; w = out.end ? -1 : 1; i = out.end ? n.i1 : n.i0;
      }
      return lim;
    }

    /* plan: how much of the grip can be counted on in this weather, cap: how fast to go in it at most (weather.js). free: the directions lead over open land */
    watch(plan, cap, free) { this.plan = plan; this.cap = cap; this.free = free; }

    /* Where the field stands: not at loops, which have rails of their own */
    stands(i) { const T = this.t; return !!T.endless || !T.rib[i] && !T.loops.some(q => i > q.a - 12 && i < q.b + 12); }
    /* how far to the right of the middle the way of this car lies: the road round the big jump, when it takes that */
    shift(i) { const T = this.t, ring = T.ring, w = this.round && ring && T.near[i] ? ring.aside(i) : 0; return w > 0.3 ? w : 0; }
    /* The push of the field, every 2 ms like that of the walls. Returns the hardest impact speed */
    field() {
      this.push = max(0, this.push - 0.004); if (!this.on) return 0; const T = this.t, c = this.c, R = c.R, p = c.p; let hit = 0;
      for (let k = 0; k < (R[8] < 0.8 ? 8 : 4); k++) {
        const b = c.corners[k], x = p[0] + R[0] * b[0] + R[1] * b[1] + R[2] * b[2], y = p[1] + R[3] * b[0] + R[4] * b[1] + R[5] * b[2], pen = -this.room(x, y, 4 + (k & 3), this.far) - GAP;
        if (pen <= 0 || pen > 2 || !this.stands(this.far.i)) continue; const l = this.far, q = l.d + this.shift(l.i) > 0 ? 1 : -1; hit = max(hit, c.collide(k, q * l.ty, -q * l.tx, pen, 0, 0.03)); this.push = 1; this.hitAt = [x, y];
      }
      return hit;
    }

    /* Every 5 ms, between what the player does and what the car gets */
    drive(dt) {
      const T = this.t, c = this.c, s = c.spec, i = c.in, me = this.want, v = c.speed; this.give(); this.held = max(0, this.held - dt * 3);
      if (!T.endless) T.locate(c.p[0], c.p[1], HERE, this.at, c.p[2]);
      const ride = !T.endless && T.rib[this.at.i] > 0, e = ride ? -9 : -this.room(c.p[0], c.p[1], T.endless ? HERE : AHEAD, T.endless ? this.at : this.far), swims = c.hull.sub > 0.25;
      if (this.free || swims || e > 2.5 || c.R[8] < 0.3 && !ride) this.on = false; else if (e < 0) this.on = true; if (!this.on) { this.left = 0; this.steer = me.steer; return; }
      const lock = s.steerLock * PI / 180, dir = c.vb[0] > 0.5 ? 1 : c.vb[0] < -0.5 ? -1 : c.gear < 0 ? -1 : 1, bent = me.steer * lock; let hold = false;
      const ribbon = T.ring && dir > 0 ? Track.ribbon(T, c, this.at) : null;
      if ((this.left -= dt) <= 0) {
        this.left = 0.01; this.fork(this.at.i); this.top = min(this.ahead(), this.cap);
        if (ribbon !== null) this.steer = ribbon;
        else if (this.line && dir > 0) {                                        // the run-up to a loop or a jump, which has to be met straight and in the middle
          const hard = 0.85 * s.real.skid[0] * c.grip * 9.81 / max(100, v * v), g = clamp(this.back(c.p[0], c.p[1], v < 3 ? c.yaw : atan2(c.v[1], c.v[0]), v, 0).k, -hard, hard); this.steer = clamp((atan(g * s.wheelbase) + g * v * v * 0.0011 + 0.055 * (g * v - c.o[2])) / lock, -1, 1); hold = true;
        } else {
          const R = c.R, ends = [c.nose, c.tail].map(a => this.room(c.p[0] + R[0] * a, c.p[1] + R[3] * a, AHEAD, this.far)), stiff = s.wheelbase + 0.0011 * v * v, tight = tan(lock * 0.95) / s.wheelbase;
          const most = min(tight, s.real.skid[0] * 0.9 * c.grip * 9.81 / max(1, v * v)), k = clamp(tan(bent) / stiff, -most, most), dist = 5 + v * 1.7;
          const turn = k => { const a = this.look(k * dir, dist, dir, ends, most, dir < 0); if (a.bad <= 0 || dir < 0) return a; const b = this.look(k * dir, min(dist, v * 1.2 + 4), dir, ends, most, true); return b.bad <= 0 ? b : a; }; let a = turn(k), got = k;
          if (a.bad > 0) {
            let best = a; for (let n = 1; n <= WAYS * 2; n++) { const q = k + (n % 2 ? 1 : -1) * ceil(n / 2) / WAYS * 2 * most; if (abs(q) > most * 1.001) continue; const b = turn(q); if (b.bad < best.bad) { best = b; got = q; } if (b.bad <= 0) break; }
            /* the smallest change that will do, or if nothing will, straight back towards the middle */
            if (best.bad <= 0) { let lo = k, hi = got; for (let n = 0; n < 4; n++) { const m = (lo + hi) / 2, b = turn(m); if (b.bad <= 0) hi = m; else lo = m; } got = hi; } else if (dir > 0) got = clamp(this.back(c.p[0], c.p[1], v < 3 ? c.yaw : atan2(c.v[1], c.v[0]), v, 0).k, -most, most); a = best;
            const slip = dir > 0 ? atan2(c.vb[1], max(3, c.vb[0])) : 0;
            if (dir > 0 && v > 5) this.more = clamp(this.more + (got * v - c.o[2]) * 0.006, -0.06, 0.06); else this.more = 0;      // the wheel is turned further for as long as the car turns too little
            this.steer = clamp((atan(got * s.wheelbase) + got * v * v * 0.0011 + (dir > 0 && v > 3 ? 0.12 * (got * v - c.o[2]) + this.more : 0) + slip * 0.35 * smooth(0.05, 0.12, abs(slip))) / lock, -1, 1); hold = true;
            if (a.bad > 0 && v >= 7) this.top = min(this.top, v * 0.93);
          } else { this.steer = me.steer; this.more *= 0.9; }
        }
        if (hold || ribbon !== null) this.held = 1;
      }
      i.steer = this.steer;
      /* gas that only spins the wheels or the car round is taken away */
      { const tail = s.layout === 'FWD' ? 0 : max(c.w[2].slip, c.w[3].slip), wild = abs(c.o[2]) - min(v * tan(lock) / s.wheelbase, 9.81 * s.real.skid[0] * c.grip / max(1, v)) - 0.3; if (v < 15 && !c.launching) i.throttle *= max(0, 1 - max(0, wild) * 3) * clamp(1 - (tail - 1.2) * abs(c.steer) * 4, 0.1, 1); }
      if (me.handbrake > 0.2 && v > 6) { i.handbrake = 0; i.brake = max(i.brake, 0.7); }
      const top = dir < 0 ? min(this.top, 4) : this.top, over = top - v; this.limit = top;
      if (!c.launching && over < 3) i.throttle = min(i.throttle, clamp(over * 0.5 + 0.2, 0, 1)); if (over < -0.4) { i.throttle = 0; i.brake = max(i.brake, clamp(-(over + 0.4) * 0.35, 0, 1) * sqrt(max(0.1, 1 - (c.gs[1] / (s.real.skid[0] * c.grip)) ** 2))); if (over < -1) this.held = 1; }
    }
  }
  Easy.GAP = GAP; root.Easy = Easy; if (typeof module !== 'undefined') module.exports = Easy;
})(typeof window !== 'undefined' ? window : globalThis);
