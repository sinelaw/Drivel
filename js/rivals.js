/* The other cars. Each one is the same Car as the player's, with its own weight, tyres and engine, and a driver that has only the wheel, the pedals and the gears.
   When cars touch, contact.js pushes them apart. Nothing moves a car by any other means, except that one which is stuck, or on the endless roads left far behind, is put back on the road, as Reset does for the player. */
(function (root) {
  const Phys = root.Phys || require('./physics.js'), Track = root.Track || require('./track.js'), CARS = root.CARS || require('./cars.js'), { Pair } = root.Contact || require('./contact.js');
  const { min, max, abs, hypot, cos, sin, atan2, sign, floor } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const PAINT = [0x1d4f91, 0xf0eee6, 0x23262a, 0x2f7d4a, 0xb3202a, 0xd8641a, 0x7fa8bd], ROW = 8.5, FIRST = 14;          // metres between cars on the grid, and from the first one to the line

  /* Cars that make a match for the player's: none much quicker or slower, by the time they take to 100 km/h, and no two alike where that can be helped */
  function field(id, n) {
    const quick = c => c.real.t100[0], me = CARS.find(c => c.id === id), off = c => me ? abs(Math.log(quick(c) / quick(me))) : 0, near = CARS.filter(c => c !== me && off(c) < 0.45).sort((a, b) => off(a) - off(b)); if (me) near.push(me);
    const used = new Set(me ? [me.look.colour] : []), out = []; for (let k = 0; k < n; k++) { const spec = near[k % near.length]; let colour = spec.look.colour; if (used.has(colour)) colour = PAINT.find(c => !used.has(c)) ?? colour; used.add(colour); out.push({ spec, colour }); } return out;
  }

  /** function none<a>() => a | Null */
  const none = () => null;
  /* w: which way along its road it was going. on: it has room and has begun. back: it is in reverse. t: seconds since it wanted to. shut: seconds that another car has stood in its way */
  /** type Turning = { w: Number, on: Boolean, back: Boolean, t: Number, shut: Number } */
  /** function noTurn() => Turning | Null */
  const noTurn = () => null;
  /* One car of the field. seat: its number, 0 for the player's. at: where it is against the road. pace: how fast it is meant to go. lost, idle: seconds it has been off the road, and in one place. post: where it was when it last got anywhere.
     Outside a race: lead: metres it is ahead of the player, smoothed. style: the pace it has found to suit the player. wait: it stands and waits for them.
     On the endless roads: astray: seconds that the player has been going another way. turn: how it turns round in the road, while it does */
  const entry = (car, spec, colour, seat, pace) => ({ car, spec, colour, seat, pace, driver: none(), at: Track.spot(), lost: 0, idle: 0, born: 0, post: [0, 0, 0], lead: 0, style: 0.6, wait: false, astray: 0, road: NaN, turn: noTurn() });
  const PLACE = [0, 25, -20, 55, -45, 85], AFAR = 60, LOST = 1400;          // metres ahead of the player where each likes to be, at a middling speed, and how much farther ahead it starts to hold back; and how far off it is given up and put back near the player
  const n25 = t => t % 500 === 0;
  /* Turns round in the road as anyone would: slow down, full lock to the left up to the edge, back on the other lock, and again until it points the other way. Only with the wheel, pedals and gears.
     It starts when it has room: with another car close by, the one in front drives on a little and the one behind it stops. */
  const about = (T, all, e, dt) => {
    const net = T.net, c = e.car, d = e.driver, q = e.turn, L = e.at; if (!q || !d) return; q.t += dt; T.locate(c.p[0], c.p[1], 10, L, c.p[2]); const r = net ? net.runOf(L.i) : null, v = c.vb[0], C = cos(c.yaw), S = sin(c.yaw), half = c.spec.len / 2;
    const gx = q.w * L.tx, gy = q.w * L.ty, h = atan2(gx * S - gy * C, gx * C + gy * S), y = q.w * L.d, edge = T.hw[L.i] - 0.1, stop = () => { c.in.throttle = 0; c.in.brake = 1; }, along = o => (o.car.p[0] - c.p[0]) * C + (o.car.p[1] - c.p[1]) * S, across = o => (o.car.p[1] - c.p[1]) * C - (o.car.p[0] - c.p[0]) * S;          // h: how far it has turned, to the left. y: metres to the left of the middle
    if (abs(h) > 2.5 || q.t > 40) { if (c.gear < 0) { stop(); if (abs(v) < 0.5) c.shift(1); return; } e.turn = null; e.astray = 0; d.find(false); return; }
    if (!q.on) {
      const tight = !r || !!r.kind || L.i - r.i0 < 14 || r.i1 - L.i < 14, close = all.filter(o => o !== e && abs(o.car.p[2] - c.p[2]) < 4 && hypot(o.car.p[0] - c.p[0], o.car.p[1] - c.p[1]) < (o.turn ? 14 : 12 + o.car.speed)), ahead = close.some(o => o.turn && along(o) > 0);
      if (!tight && !ahead && v < 4 && (!close.length || q.t > 15)) q.on = true; else { d.hold = min(d.hold, tight ? 7 : 3); d.drive(dt); if (ahead && !tight) stop(); return; }
    }
    if (!q.back && y + sin(h) * half > edge && h > 0.3) q.back = true; else if (q.back && y - sin(h) * half < -edge) q.back = false;
    const s = q.back ? -1 : 1, near = all.some(o => { const a = along(o) * s; return o !== e && a > 0 && a < half + o.car.spec.len / 2 + 1.2 && abs(across(o)) < 2; });
    q.shut = near ? q.shut + dt : 0; if (q.shut > 3 + e.seat * 0.7) { q.back = !q.back; q.shut = 0; }          // boxed in: out the other way
    c.in.handbrake = 0; c.in.steer += clamp(s - c.in.steer, -3.5 * dt, 3.5 * dt); if (near || (c.gear > 0 ? 1 : -1) !== s || v * s < -0.3) { stop(); if (abs(v) < 0.5) c.shift(s); return; }
    const miss = 2.6 - v * s; c.in.throttle = clamp(0.12 + miss * 0.25, 0, 0.6); c.in.brake = miss < -0.6 ? clamp(-miss * 0.25, 0, 0.6) : 0;
  };
  class Field {
    /* player: their car. Its driver is told about the others too, while the autopilot has the wheel */
    constructor(T, player, n) {
      this.T = T; this.player = entry(player, player.spec, player.spec.look.colour, 0, 1); this.going = false; this.tick = 0; this.race = none(); this.hit = this.loud = 0; this.usual = 0; this.grip = -1; this.plan = 1;
      this.cars = field((player.spec.rest || player.spec).id, n).map(({ spec, colour }, k) => entry(new Phys.Car(spec, T.ground), spec, colour, k + 1, 0.95 - 0.06 * k));
      for (const e of this.cars) e.car.things = player.things;
      const sea = player.sea; if (sea) for (const e of this.cars) e.car.sea = { t: sea.t, level: (x, y, z, t) => sea.level(x, y, z, t) };        // the same waves for all, but each car counts its own time
      this.all = [this.player, ...this.cars]; this.pairs = []; for (let i = 0; i < this.all.length; i++) for (let j = 0; j < i; j++) this.pairs.push(new Pair(this.all[j].car, this.all[i].car));
    }
    as(e, f) { this.T.seat(e.seat); try { return f(); } finally { this.T.seat(0); } }
    /* Where the car in this place of the grid stands: two by two behind the line, on either side of the road. The player starts last. */
    static grid(T, k) { const s = (T.length - FIRST - ROW * k + T.length) % T.length, i = floor(s / T.ds); return [s, (k % 2 ? -1 : 1) * T.hw[i] * 0.42]; }
    /* Before the start: on a circuit the grid, on the endless roads one behind the other in front of the player */
    line() { this.going = false; this.cars.forEach((e, k) => { if (this.T.endless) this.ahead(e, 13 * (k + 1)); else { const [s, d] = Field.grid(this.T, k); this.put(e, s, d); } }); }
    /* Around a player who is already on the way */
    join() { this.going = true; this.usual = this.player.car.speed; this.cars.forEach((e, k) => this.ahead(e, 25 + 14 * k)); }
    ahead(e, far) {
      const T = this.T, p = this.player.car, L = Track.spot(); T.locate(p.p[0], p.p[1], 11, L, p.p[2]); const net = T.net; if (!net) { this.park(e, T.safe((L.s + far) % T.length)); return; }
      const w = cos(p.yaw) * L.tx + sin(p.yaw) * L.ty < 0 ? -1 : 1, r = net.runOf(L.i), end = r && !r.kind ? (w > 0 ? r.i1 * 4 - L.s : L.s - r.i0 * 4) : 0; let s = L.s + w * far;
      if (end < far + 30) this.as(e, () => { const x = p.p[0] + w * L.tx * far, y = p.p[1] + w * L.ty * far, q = Track.spot(); net.ensure(x, y, 300); T.locate(x, y, 11, q); s = q.s; }); this.park(e, s);
    }
    /* In the middle of the road, at the nearest place that is safe */
    park(e, s) { this.put(e, this.T.safe(s), 0); }
    /* Stand a car on the road, clear of all the others. d: metres to the left of the middle */
    put(e, s, d) {
      const T = this.T, c = e.car, p = this.player.car, race = this.race, me = e.driver; let off = d;
      this.as(e, () => { for (let n = 0; n < 12; n++) { if (T.endless) { const h = race ? race.home(e) : null; if (h && !n) s = this.stand(c, h); else if (!h) { c.p = [...p.p]; c.q = [...p.q]; c.rot(); } } T.place(c, s, off); if (this.clear(c)) break; off = 0; s = T.endless ? T.safe(s + 9) : (s - 9 + T.length) % T.length; } for (let i = 0; i < 300; i++) c.step(0.001); if (me) { me.find(false); me.aside = 0; } });
      e.lost = e.idle = 0; e.post = [...c.p]; e.born = 0; e.wait = false; e.turn = null; e.astray = 0; e.road = NaN; this.as(this.player, () => { T.locate(p.p[0], p.p[1], 11, this.player.at, p.p[2]); }); this.as(e, () => { T.locate(c.p[0], c.p[1], 11, e.at, c.p[2]); }); e.lead = this.ledBy(e);
    }
    /* Turn a car to face along the course at a place on it, before it is put on the road there. Returns how far along the road that is. */
    stand(c, h) { c.p = [h.x, h.y, h.z]; c.q = [cos(h.yaw / 2), 0, 0, sin(h.yaw / 2)]; c.rot(); const net = this.T.net; if (net) net.ensure(h.x, h.y, 300); return this.T.locate(h.x, h.y, 11, Track.spot()).s; }
    clear(c) { return this.all.every(o => o.car === c || !o.car.p || hypot(c.p[0] - o.car.p[0], c.p[1] - o.car.p[1], c.p[2] - o.car.p[2]) > 6.5); }
    /* The weather, as the player's car has it. A new plan is made when the grip has changed enough to matter. */
    weather(c, plan, cap) {
      const anew = abs(c.grip * plan - this.grip) > 0.05 || !this.cars[0]?.driver; if (anew) this.grip = c.grip * plan; this.plan = plan;
      for (const e of this.cars) { const q = e.car; q.wind = c.wind; q.film = c.film; q.grip = c.grip; if (anew) this.as(e, () => { const had = e.driver; q.grip = c.grip * plan; if (had) had.setPace(had.pace); else e.driver = new Track.Driver(this.T, q, 0.92, this.race ? e.pace : e.style); q.grip = c.grip; }); const d = e.driver; if (d) d.cap = cap; }
    }
    /* What touches is pushed apart. hit: the hardest knock since this was last set to 0. loud: the same, as heard from the player's car. Call before the cars take their step. */
    touch(dt) { for (const q of this.pairs) if (q.step(dt)) { if (q.hit) { const p = this.player.car.p; this.hit = max(this.hit, q.hit); this.loud = max(this.loud, q.hit * min(1, 8 / (hypot(q.where[0] - p[0], q.where[1] - p[1]) + 1))); } if (q.rub) for (const c of [q.a, q.b]) c.rub = max(c.rub || 0, min(1, q.rub / 60000)); } }
    /* One step of all but the player's car */
    step(dt) {
      const T = this.T, n = this.tick++; if (n % 20 === 0) this.watch(dt * 20);
      for (const e of this.cars) {
        const c = e.car, d = e.driver; T.seat(e.seat); if (this.going && e.turn) { if (n % 5 === 0) about(T, this.all, e, dt * 5); } else if (!this.going || e.wait) { c.in.throttle = 0; c.in.brake = 1; } else if (d && n % 5 === 0) d.drive(dt * 5);
        c.step(dt); if (n % 2 === 0) T.walls(c);
      }
      T.seat(0);
    }
    /* How far a car is ahead of the player: along the road on a circuit, and on the endless roads by the way the two of them point */
    ledBy(e) {
      const T = this.T, c = e.car, p = this.player.car; if (!T.endless) { const d = e.at.s - this.player.at.s, n = T.length; return d > n / 2 ? d - n : d < -n / 2 ? d + n : d; }
      if (!isNaN(e.road)) return e.road; const x = c.p[0] - p.p[0], y = c.p[1] - p.p[1], a = x * (cos(p.yaw) + cos(c.yaw)) + y * (sin(p.yaw) + sin(c.yaw)); return clamp(a / 40, -1, 1) * hypot(x, y);
    }
    /* On the endless roads: finds the way between a car and the player by road. One that is behind takes the player's turnings. One that the player has left, by turning round or by another road, turns round too. */
    seek(e, dt) {
      const T = this.T, net = T.net, p = this.player.car, c = e.car, d = e.driver, P = this.player.at, L = e.at; if (!net || !d || e.turn) return; if (net.runOf(P.i)?.kind || net.runOf(L.i)?.kind) return;
      const head = (q, S) => (q.speed > 2 ? q.v[0] * S.tx + q.v[1] * S.ty : cos(q.yaw) * S.tx + sin(q.yaw) * S.ty) < 0 ? -1 : 1, w = head(c, L), ahead = net.way(P.i, head(p, P), L.i, 1200), on = net.way(L.i, w, P.i, 2500), back = net.way(L.i, -w, P.i, 1500), far = on ? on.far : 1e9;
      if (ahead && ahead.far <= far) { e.road = on && on.far < 150 ? NaN : ahead.far; e.astray = 0; net.bind([]); return; }                // the player is coming after it
      if (!on && !back) { e.road = NaN; return; }
      if (back && back.far + 80 < far) { e.road = -back.far; if (p.speed > 3) e.astray += dt; if (e.astray > 1.2 && back.far > 20) e.turn = { w, on: false, back: false, t: 0, shut: 0 }; return; }
      e.astray = 0; e.road = -far; const r = net.runOf(L.i), left = r ? (w > 0 ? r.i1 - L.i : L.i - r.i0) * 2 : 0; if (on && left > 15 + max(0, c.speed ** 2 - 100) / 12 && net.bind(on.turns)) d.m = 0;          // too late to brake for another turning: it goes on, and turns round after it
    }
    /* Outside a race the others drive as the player does. Each has a place it likes, some ahead and some behind, and slowly finds the pace that keeps it there: more when it
       drops back, less when it gets away. Well ahead it goes no faster than the player has gone of late, and waits for one who has stopped. All of it is only how hard its driver tries. */
    suit(e, dt) {
      const d = e.driver, u = this.usual, at = (PLACE[e.seat] || 0) * (0.5 + u / 30); e.lead += (this.ledBy(e) - e.lead) * min(1, dt / 3); const miss = clamp(at - e.lead, -150, 150);
      if (abs(miss) < 150) e.style = clamp(e.style + miss * 1.2e-4 * dt, 0, 1); const most = max(u, this.player.car.speed) + (max(at, 0) + AFAR - e.lead) * 0.12; if (d) d.hold = min(d.hold, max(0, most)); e.wait = most < (e.wait ? 2 : 1) && e.car.speed < 2; return clamp(e.style + miss * 0.004, 0, 1);
    }
    /* Fifty times a second: each driver looks at the cars around */
    watch(dt) {
      const T = this.T, net = T.net, p = this.player.car, race = this.race; for (const e of this.all) if (e.driver && (e.seat || this.going)) this.as(e, () => { T.locate(e.car.p[0], e.car.p[1], 10, e.at, e.car.p[2]); this.look(e, dt); });
      if (!this.going) return; if (!race) { this.usual += (p.speed - this.usual) * min(1, dt / 8); this.as(this.player, () => { T.locate(p.p[0], p.p[1], 10, this.player.at, p.p[2]); }); }
      for (const e of this.cars) this.as(e, () => {
        const c = e.car, d = e.driver, L = e.at; if (!d) return; const wet = c.hull.sub > 0.25, gone = hypot(c.p[0] - p.p[0], c.p[1] - p.p[1]); e.born += dt; const mine = c.sea, sea = p.sea; if (mine && sea) mine.t = sea.t; if (![...c.p, ...c.v, ...c.o].every(Number.isFinite)) { c.reset(0, 0, 0); e.lost = 99; }
        if (net && gone > 200 && n25(this.tick)) net.ensure(c.p[0], c.p[1], 300); if (net && !race && (this.tick / 20 + e.seat * 4) % 20 < 1) this.seek(e, dt * 20);
        const want = race ? race.pace(e) : this.suit(e, dt), calm = !race && (e.wait || !!e.turn || d.hold < 1 && this.usual < 3), to = d.towards(want, dt, T.endless ? 0.01 : 0.03); if (to !== null) { c.grip *= this.plan; d.setPace(to); c.grip /= this.plan; }
        c.rescue(dt); if (hypot(c.p[0] - e.post[0], c.p[1] - e.post[1]) > 25) { e.post = [...c.p]; e.idle = 0; } else e.idle = calm ? 0 : e.idle + dt;
        const over = c.righting; e.lost = wet || (over ? over.t > 8 : c.speed < 1 && !calm) || abs(L.d) > T.hw[L.i] + 3 && !d.slow || T.rib[L.i] && c.speed < 2 ? e.lost + dt : 0;
        if (T.endless && (!race && gone > LOST || wet && (e.lost > 7 || c.p[2] < -4 && gone > 60))) { T.seat(0); this.ahead(e, 420); } else if (e.lost > 7 || e.idle > 12) { const s = T.safe(L.s); T.seat(0); this.park(e, s); }
      });
    }
    /* Past a slower car on the side with room, or behind it when there is none. Beside one, each keeps to its own side as far as the road allows; past that they lean on each other. */
    look(e, dt) {
      const T = this.T, c = e.car, d = e.driver, l = T.line, M = l.M, L = e.at, v = max(0, c.vb[0]), near = []; if (!d || !M) return;
      const side = (o, m) => { const n = (m + 1) % M, tx = l.x[n] - l.x[m], ty = l.y[n] - l.y[m], q = hypot(tx, ty) || 1; return ((o.p[1] - l.y[m]) * tx - (o.p[0] - l.x[m]) * ty) / q; }, mod = m => T.endless ? clamp(m, 0, M - 2) : (m % M + M) % M, mine = side(c, mod(d.m)), look = 14 + v * (T.endless ? 3 : 1.6);
      for (const o of this.all) {
        if (o === e || abs(o.car.p[2] - c.p[2]) > 3 || hypot(o.car.p[0] - c.p[0], o.car.p[1] - c.p[1]) > look + 8) continue;
        let b = 400, bm = -1, bs = 0, s = 0; for (let k = 0, m = mod(d.m); s < look && k < 80; k++) { const q = (l.x[m] - o.car.p[0]) ** 2 + (l.y[m] - o.car.p[1]) ** 2; if (q < b) { b = q; bm = m; bs = s; } s += l.seg[m]; m = mod(m + 1); }
        if (bm < 0) continue; const n = mod(bm + 1), tx = (l.x[n] - l.x[bm]) / (l.seg[bm] || 1), ty = (l.y[n] - l.y[bm]) / (l.seg[bm] || 1); if (bs === 0) bs = (o.car.p[0] - c.p[0]) * tx + (o.car.p[1] - c.p[1]) * ty;
        const long = (c.spec.len + o.car.spec.len) / 2; if (bs < -long) continue; near.push({ gap: bs - long, e: side(o.car, bm), v: o.car.v[0] * tx + o.car.v[1] * ty, w: (c.spec.wid + o.car.spec.wid) / 2 + 0.45 });
      }
      /* how far the line lets it go to either side before the edge of the road */
      const w = cos(c.yaw) * L.tx + sin(c.yaw) * L.ty < 0 ? -1 : 1, at = w * L.d - mine, net = T.net, junction = !!(net && net.runOf(L.i)?.kind), room = max(0, T.hw[L.i] - c.spec.wid / 2 - 0.3), lo = junction || T.near?.[L.i] ? -0.5 : min(0, -room - at), hi = junction || T.near?.[L.i] ? 0.5 : max(0, room - at);
      let hold = 99; const beside = near.filter(o => o.gap <= 0.5), soon = near.filter(o => o.gap <= 0.5 || o.gap < 6 + v * 0.25 || v > o.v && (o.gap - 2) / (v - o.v) < 3.5), free = x => x >= lo && x <= hi && soon.every(o => abs(x - o.e) > o.w - 0.01);
      /* the place across the road that is free of everyone, close to its line and to where it is */
      let want = NaN, cost = 1e9; for (const x of [0, ...soon.flatMap(o => [o.e + o.w, o.e - o.w])]) if (free(x) && beside.every(o => (x - o.e) * (mine - o.e) > 0)) { const q = abs(x - mine) + 0.5 * abs(x); if (q < cost) { cost = q; want = x; } }
      if (isNaN(want)) { want = 0; for (const o of beside) want = mine > o.e ? max(want, o.e + o.w) : min(want, o.e - o.w); }
      for (const o of soon) if (o.gap > 0.5 && abs(mine - o.e) < o.w * 0.85) hold = min(hold, max(0, o.v) + max(0, o.gap - 1.5) * 0.7 + 0.3);          // still behind it: brake in time
      d.aside += clamp(clamp(want, lo, hi) - d.aside, -3.2 * dt, 3.2 * dt); if (abs(d.aside) < 0.02 && !want) d.aside = 0; d.hold = hold;
    }
    dispose() { this.cars = []; this.all = [this.player]; this.pairs = []; }
  }
  const api = { Field, field, entry, about };
  root.Rivals = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
