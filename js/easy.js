/* The levels: how much help the player gets. Real is the plain simulation. Arcade gives the tyres more grip than real ones have (Easy.GRIP, car.extra in physics.js). Easy has that grip and the walls below.
   Easy mode keeps the car on the road with a force field along both edges (drawn in field.js). It is a wall like the others in the physics, only a slippery one: where a corner of the body
   meets it, it pushes back, and the car slides on along it. Inside the walls nothing is touched: steering, gas and brakes stay the player's own.
   Loops have rails of their own. A car that is off the road, after an airdrop for one, is left alone until it drives back on. */
(function (root) {
  const Track = root.Track || require('./track.js'), { abs, max } = Math;
  const HERE = 13, LANE = 3.8, GAP = 0.5;                                  // the place where the track remembers where the car was found (track.js, seat), half the width of the road round the big jump, and how far outside the edge of the road the field stands, in metres
  class Easy {
    constructor(track, car) { this.t = track; this.c = car; this.on = false; this.at = Track.spot(); this.far = Track.spot(); this.side = 0; this.push = 0; this.hitAt = [0, 0]; }

    /* metres from a point to the edge of the road, less than 0 beyond it. A loop has rails, and is always road. side: how far to the left of the middle the point lies, on the road it is nearest to */
    room(x, y, slot, out, z) {
      const T = this.t, l = T.locate(x, y, slot, out, z), i = l.i; this.side = l.d; if (!T.endless && T.rib[i]) return 9;
      const w = T.hw[i] + ((T.hw[T.endless ? i + 1 : (i + 1) % T.N] ?? T.hw[i]) - T.hw[i]) * l.u, e = w - abs(l.d), o = this.shift(i, l.u), e2 = o ? LANE - abs(l.d + o) : -99; if (e2 <= e) return e; this.side = l.d + o; return e2;
    }
    /* how far to the right of the middle the road round the big jump lies, 0 where there is none */
    shift(i, u = 0) { const ring = this.t.ring; return ring && ring.big && this.t.near[i] ? ring.aside(i + u) : 0; }
    /* Where the field stands: not at loops. It takes over where the walls beside a loop's ends stop, flush with them, so that no car is already behind it */
    stands(i) { const T = this.t; return !!T.endless || !T.rib[i] && !T.loops.some(q => i > q.a - 12 && i < q.b + 6); }

    /* The push of the field, every 2 ms like that of the walls. free: the directions lead over open land. Returns the hardest impact speed */
    field(free) {
      const T = this.t, c = this.c, R = c.R, p = c.p; this.push = max(0, this.push - 0.004); let hit = 0;
      const e = this.room(p[0], p[1], HERE, this.at, p[2]); if (free || c.hull.sub > 0.25 || e < -2.5) this.on = false; else if (e > 0) this.on = true; if (!this.on) return 0;
      for (let k = 0; k < (R[8] < 0.8 ? 8 : 4); k++) {
        const b = c.corners[k], x = p[0] + R[0] * b[0] + R[1] * b[1] + R[2] * b[2], y = p[1] + R[3] * b[0] + R[4] * b[1] + R[5] * b[2], pen = -this.room(x, y, 4 + (k & 3), this.far, p[2]) - GAP;
        if (pen <= 0 || pen > 2 || !this.stands(this.far.i)) continue; const l = this.far, q = this.side > 0 ? 1 : -1; hit = max(hit, c.collide(k, q * l.ty, -q * l.tx, pen, 0, 0.03)); this.push = 1; this.hitAt = [x, y];
      }
      return hit;
    }
  }
  Easy.GRIP = 1.5; Easy.GAP = GAP; Easy.LANE = LANE; root.Easy = Easy; if (typeof module !== 'undefined') module.exports = Easy;
})(typeof window !== 'undefined' ? window : globalThis);
