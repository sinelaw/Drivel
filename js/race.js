/* A race: the start, who is where, and the finish. It only watches the cars and holds them on their brakes until the start; how they go is up to their drivers.
   On a circuit it goes over laps. On the endless roads it follows a course that roadgen.js picks through them, from where the player stands. */
(function (root) {
  const Track = root.Track || require('./track.js'), { min, max, abs, hypot, atan2 } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  /** function none<a>() => a | Null */
  const none = () => null;
  /* How hard the others race: the first of them to the limit of the tyres and a little over it, each of the rest a little less. RAIN: how much of that they leave for a wet road.
     NERVE: how much of its car's grip a driver counts on, where 0.92 is a careful one */
  const HARD = 1.06, STEP = 0.04, RAIN = 0.4, NERVE = 1.04, CALM = 0.92, LAPS = [0, 1, 3, 5], KM = [0, 2, 5, 10], ROW = 13, LEAD = 14, AFTER = 500, COUNT = 5;      // metres between cars on an open road, from the first one to the line, and of road after the finish

  /* A course through the open roads: for each of its M points where it is and how far along, and the bends on the way */
  /** import type { Line } from "./roadgen.js" */
  class Race {
    course /*: Line | Null */ = null;
    /* size: 1 short, 2 medium, 3 long */
    constructor(T, field, size) {
      this.T = T; this.field = field; this.phase = 'grid'; this.t = -COUNT; const n = field.cars.length, net = T.net; this.laps = T.endless ? 0 : LAPS[size]; this.start = this.end = 0; this.length = this.laps * T.length;
      this.cars = field.all.map(e => ({ e, mine: e === field.player, s: none(), m: 0, gone: 0, time: none(), off: 0, near: false })); field.race = this; field.going = false; this.nerve(NERVE);
      if (net) {
        this.start = ROW * n + LEAD; this.length = KM[size] * 1000; this.course = net.course(field.player.car, this.start + this.length + AFTER); this.end = this.start + this.length;
        for (const q of this.cars) { q.gone = -LEAD - ROW * (q.mine ? n : q.e.seat - 1); q.m = this.index(q.gone + this.start); }
        for (const e of field.all) field.as(e, () => { net.follow(this.course); const d = e.driver; if (d) d.m = 0; });
        for (const q of this.cars) if (!q.mine) field.put(q.e, 0, 0);
      } else field.line();
      for (const q of this.cars) this.where(q);
    }
    index(d) { const c = this.course, A = c ? c.at : []; let a = 0, b = A.length - 1; while (b - a > 1) { const c = a + b >> 1; A[c] <= d ? a = c : b = c; } return a; }
    /* the spot on the course where a car was last, for putting it back */
    home(e) { const c = this.course, q = this.cars.find(q => q.e === e), m = c && q ? min(q.m, c.M - 2) : 0; return c && q ? { x: c.x[m], y: c.y[m], z: c.z[m], yaw: atan2(c.y[m + 1] - c.y[m], c.x[m + 1] - c.x[m]) } : null; }
    nerve(margin) { for (const e of this.field.cars) { const d = e.driver; if (d) d.margin = margin; } }
    get held() { return this.phase === 'grid' || this.phase === 'count'; }
    begin() { if (this.phase === 'grid') { this.phase = 'count'; this.t = -COUNT; } }
    /* and an easy lap once they are home */
    pace(e) { const q = this.cars[e.seat]; return q.time !== null ? 0.4 : HARD - STEP * (e.seat - 1) - RAIN * clamp((this.T.def.grip || 1) - e.car.grip, 0, 0.4); }
    /* How far a car has come. Laps are counted along the road, backwards too. On a course only the stretch around where it was is looked at, so that leaving it and joining it farther on gains nothing. */
    where(q) {
      const T = this.T, p = q.e.car.p, c = this.course;
      if (!c) { const L = Track.spot(); this.field.as(q.e, () => { T.locate(p[0], p[1], 12, L, p[2]); }); const s = L.s, was = q.s, len = T.length; if (was === null) q.gone = s > len / 2 ? s - len : s; else { let d = s - was; if (d > len / 2) d -= len; if (d < -len / 2) d += len; q.gone += d; } q.s = s; return; }
      let b = 45 * 45, m = -1; for (let k = max(0, q.m - 12); k < min(c.M - 1, q.m + 20); k++) { const d = (c.x[k] - p[0]) ** 2 + (c.y[k] - p[1]) ** 2; if (d < b) { b = d; m = k; } } if (m < 0) return; q.near = true;
      const dx = c.x[m + 1] - c.x[m], dy = c.y[m + 1] - c.y[m], l = hypot(dx, dy) || 1; q.m = m; q.gone = c.at[m] + clamp(((p[0] - c.x[m]) * dx + (p[1] - c.y[m]) * dy) / l, -6, 6) - this.start;
    }
    /* Call as time passes. Returns what has just happened: a number of seconds to go, 'go', or 'home' when the player finishes */
    tick(dt) {
      if (this.phase === 'grid') return null; const was = this.t; this.t += dt; let news /*: Number | String | Null */ = null;
      if (this.phase === 'count') { if (this.t >= 0) { this.phase = 'run'; this.field.going = true; news = 'go'; } else if (Math.ceil(-this.t) !== Math.ceil(-was) || was === -COUNT) news = Math.ceil(-this.t); }
      for (const q of this.cars) {
        q.near = false; const old = q.gone; this.where(q); q.off = this.course && !q.near ? q.off + dt : 0;
        if (this.phase !== 'count' && q.time === null && q.gone >= this.length) { q.time = this.t - dt * clamp((q.gone - this.length) / max(1e-6, q.gone - old), 0, 1); if (q.mine) { this.phase = 'done'; news = 'home'; } }
      }
      return news;
    }
    get me() { return this.cars[0]; }
    /* first to last: those who are home by their times, then the rest by how far they are */
    order() { return [...this.cars].sort((a, b) => a.time !== null || b.time !== null ? (a.time ?? 1e9) - (b.time ?? 1e9) : b.gone - a.gone); }
    get place() { return this.order().indexOf(this.me) + 1; }
    get lap() { return clamp(Math.floor(this.me.gone / this.T.length) + 1, 1, this.laps); }
    get left() { return clamp(this.length - this.me.gone, 0, this.length); }
    leave() { const net = this.T.net; this.field.race = null; this.nerve(CALM); if (net) for (const e of this.field.all) this.field.as(e, () => { net.follow(null); const d = e.driver; if (d) d.find(false); }); }
  }
  const api = { Race, LAPS, KM };
  root.Racing = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
