/* The way to a place that the player points at. It finds the place's name, the road that comes nearest to it and the shortest way there, and past the end of the road a way over open land
   that a car can climb. What comes out is a line like the autopilot's and the suggested line's, so both simply follow it. It moves nothing: the car gets there on its own wheels.
   On the endless roads the way is found over the network, much of which is only made for it, so seek() works bit by bit. A circuit has one road and walls beside it, and there the way is the
   racing line as far as the point nearest to the place. */
(function (root) {
  const { hypot, min, max, abs, floor, round, ceil, sqrt, atan2, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const BACK = 150;                                                              // metres of detour that are better than turning round
  const COST = [1, 1.12, 1.45];                                                  // a metre of main road, byroad and gravel track
  /* Over land: size of a square, how far from the place it looks at most, metres of road that are as good as one metre of land, and speed */
  const CELL = 14, WIDE = 1300, OFF = 3, WALK = 7;
  /* What a car can climb on grass and what it can drive across without sliding, as slopes. Four driven wheels do more than two. Measured with the physics, and a wet or snowy day takes its share */
  const able = car => { const four = car.spec.layout.startsWith('AWD'), g = min(1, car.grip); return { up: (four ? 0.30 : 0.16) * g, side: (four ? 0.40 : 0.27) * g }; };
  /* Whether it can go up by the slope g (down if it is less than 0) where the land is as steep as t */
  const goes = ({ up, side }, g, t) => g > 0 ? (g / up) ** 2 + max(0, t * t - g * g) / (side * side) < 1 : t < side * 1.25;

  /* the smallest first */
  class Heap {
    constructor() { this.a = []; }
    get n() { return this.a.length; }
    push(k, v) { const a = this.a; let i = a.length; a.push({ k, v }); while (i) { const p = i - 1 >> 1; if (a[p].k <= k) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
    pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1].k < a[c].k) c++; if (a[c].k >= a[i].k) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return top; }
  }

  /* ---- what a place is ---- */
  /* The top of the mountain or hill that a point is close to, or null. A click on a skyline seldom hits the very top. */
  const peak = (net, x0, y0, reach) => {
    let x = x0, y = y0, z = net.land(x, y); for (const step of [40, 16, 6]) for (let n = 0; n < 30; n++) { let bx = x, by = y, b = z; for (let k = 0; k < 8; k++) { const p = x + Math.cos(k * PI / 4) * step, q = y + Math.sin(k * PI / 4) * step, h = net.land(p, q); if (h > b) { b = h; bx = p; by = q; } } if (b === z) break; x = bx; y = by; z = b; if (hypot(x - x0, y - y0) > reach) return null; }
    let sum = 0; for (let k = 0; k < 12; k++) { const h = net.land(x + Math.cos(k * PI / 6) * 200, y + Math.sin(k * PI / 6) * 200); if (h > z) return null; sum += h / 12; } return z - sum > 22 ? { x, y, z } : null;
  };
  /* The place at a point: where it is, what to call it and what it is near. land: height of a circuit's country, which only world.js knows. reach: how far a mountain's top may be from the point and still be meant */
  const describe = (T, hit, land, reach = 220) => {
    const net = T.net; let { x, y, z } = hit, name = '', near = '';
    if (net) {
      z = net.land(x, y); const q = net.Q, top = q.shore > 0 && q.e > 12 && (q.mtn > 0.15 || z > 60) ? peak(net, x, y, reach) : null; if (top) { x = top.x; y = top.y; z = top.z; }
      net.land(x, y); if (z < 0.3) { z = 0; name = 'Sea'; }
      else if (q.e < 1) { T.locate(x, y, 12, SPOT); const r = net.runOf(SPOT.i); name = !r || r.kind ? 'Junction' : ['Main road', 'Byroad', 'Gravel track'][r.cls]; }
      else name = top ? q.mtn > 0.3 || z > 220 ? 'Mountain top' : 'Hilltop' : q.shore < 160 ? q.cliff > 0.5 ? 'Sea cliffs' : z < 12 ? 'Beach' : 'Coast' : q.can > 0.5 ? 'Red canyon' : q.des > 0.5 ? 'Desert' : q.mtn > 0.3 ? 'Mountainside' : q.field > 0.5 ? 'Farmland' : q.wood > 0.42 ? 'Forest' : 'Hills';
      let b = 1000; const S = 800, a0 = floor(x / S), b0 = floor(y / S); for (let a = a0 - 1; a <= a0 + 1; a++) for (let c = b0 - 1; c <= b0 + 1; c++) { const J = net.node(a, c); if (!J || J.kind === 'joint' || !J.n) continue; const d = hypot(J.x - x, J.y - y); if (d < b) { b = d; near = J.name; } }
    } else {
      let b = 1e9, i = 0; for (let k = 0; k < T.N; k++) { const d = hypot(T.x[k] - x, T.y[k] - y); if (d < b) { b = d; i = k; } } const lake = T.def.lake, wet = !!lake && hypot((x - lake.x) / lake.rx, (y - lake.y) / lake.ry) < 1 && z < lake.z + 1.5;
      if (b > 40 && b < 700 && !wet && land) z = land(x, y).z; name = b < T.hw[i] + 1 ? T.rib[i] ? 'Loop' : 'Track' : wet ? 'Lake' : z > 170 ? 'Mountain' : b < 60 ? 'Trackside' : z > 45 ? 'Hillside' : 'Forest';
      let c = 350; for (const [f, n] of T.names) { const k = floor(f * T.N) % T.N, d = hypot(T.x[k] - x, T.y[k] - y); if (d < c) { c = d; near = n; } }
    }
    return { x, y, z, name, near };
  };
  const SPOT = { i: 0, u: 0, s: 0, d: 0, h: 0, tx: 1, ty: 0, rib: false };

  /* ---- the way there ----
     A route: line: its line. end: the point of it where the way ends. leg: the point where it leaves the road for open land, or -1. loop: the line is a circuit's, without beginning or end.
     back: it begins by turning round. short: metres that remain between its end and the place. to: the place */
  /** type Route = { line: Line, end: Number, leg: Number, loop: Boolean, back: Boolean, short: Number, to: Place } */
  function* seek(T, car, to) {
    const net = T.net; if (!net) return circuit(T, to); const roads = yield* network(T, net, car, to), pick = yield* approach(T, net, roads, to, able(car)); if (!pick) return null;
    for (const l of pick.way.links) if (!l.run) yield* net.prepare(min(l.A.x, l.B.x), min(l.A.y, l.B.y), max(l.A.x, l.B.x), max(l.A.y, l.B.y));
    const made = net.lead(roads.i, pick.way.w, pick.way.turns, pick.j); if (!made) return null; const { line } = made; let end = made.end, leg = -1; yield;
    if (pick.path.length) { const g = overLand(net, line, end, pick.path); end = g.end; leg = g.leg; }
    return { line, end, leg, loop: false, back: pick.way.back, short: hypot(line.x[end] - to.x, line.y[end] - to.y), to };
  }
  const circuit = (T, to) => { let b = 1e9, m = 0; const l = T.line; for (let k = 0; k < l.M; k++) { const i = k * 2 % T.N; if (T.rib[i] || T.rib[(i + 6) % T.N] || T.inGap(i) || T.jumps.some(j => (i - j.lip + T.N) % T.N < 40)) continue; const d = hypot(l.x[k] - to.x, l.y[k] - to.y); if (d < b) { b = d; m = k; } } return { line: l, end: m, leg: -1, loop: true, back: false, short: b, to }; };

  /* How far it is from the car to every road around, whether that is laid yet or not. onto: for each arm that a road can be entered by, the metres to there and the arm before it.
     It starts both ways along the car's own road, but turning round has its price. */
  function* network(T, net, car, to) {
    const { r, i, w } = net.stance(car), onto = new Map(), open = new Heap(), mx = (car.p[0] + to.x) / 2, my = (car.p[1] + to.y) / 2, R = hypot(car.p[0] - to.x, car.p[1] - to.y) * 0.9 + 2600; let n = 0;
    const arrive = (from, J, cost, prev, dir) => {
      const outs = J.kind === 'junction' ? J.arms.filter(q => q !== from) : [J.kind === 'joint' ? from.over || from : from];
      for (const out of outs) { const had = onto.get(out); if (had && had.cost <= cost) continue; onto.set(out, { cost, prev, from, J, dir }); open.push(cost, out); }
    };
    for (const dir of [w, -w]) arrive(dir > 0 ? r.rb : r.ra, dir > 0 ? r.JB : r.JA, ((dir > 0 ? r.i1 - i : i - r.i0) * 2) * COST[r.cls] + (dir === w ? 0 : BACK), null, dir);
    while (open.n) {
      const { k, v: out } = open.pop(), at = onto.get(out); if (!at || at.cost < k) continue; if (++n % 30 === 0) yield;
      const J = net.goes(out); if (hypot(J.x - mx, J.y - my) > R) continue; const l = out.l, from = J.arms.find(q => q.l === l); if (from) arrive(from, J, at.cost + (l.run ? l.run.n * 2 : l.L * 1.25) * COST[l.cls], out, at.dir);
    }
    return { r, i, w, onto };
  }
  /* the cheapest way to node j of road b, or null: which way to set off, the turnings, and the roads it goes over */
  const wayTo = (roads, b, j) => {
    const { r, i, w, onto } = roads; let best = 1e12, by = null, dir = w, own = false, on = 1;          // on: which way along b it comes
    if (b === r) { dir = (j - i) * w >= 0 ? w : -w; best = abs(j - i) * 2 * COST[r.cls] + (dir === w ? 0 : BACK); own = true; on = dir; }
    for (const [out, d] of [[b.ra, j - b.i0], [b.rb, b.i1 - j]]) { const at = onto.get(out), c = at ? at.cost + d * 2 * COST[b.cls] : 1e12; if (c < best) { best = c; by = out; dir = at.dir; own = false; on = out === b.ra ? 1 : -1; } }
    return own || by ? { cost: best, by, w: dir, back: dir !== w, on } : null;
  };
  const spell = (roads, way) => { const turns = [], links = []; for (let out = way.by; out;) { const at = roads.onto.get(out); links.unshift(out.l); if (at.J.kind === 'junction') turns.unshift({ from: at.from, out }); out = at.prev; } return { ...way, turns, links }; };

  /* Where to leave the road network. Looks from every road near the place over the open land for squares that a car can get to, and takes the one closest to the place. */
  function* approach(T, net, roads, to, skill) {
    let near = [], wide = 700; const clip = (r, d) => r.box[0] < to.x + d && r.box[2] > to.x - d && r.box[1] < to.y + d && r.box[3] > to.y - d;
    for (; wide < 7000; wide *= 1.7) {
      yield* net.prepare(to.x - wide, to.y - wide, to.x + wide, to.y + wide); near = [];
      for (const r of net.runs) if (!r.kind && clip(r, wide)) for (let j = r.i0 + min(8, r.n >> 1); j <= r.i1 - 8; j += 3) { const d = hypot(T.x[j] - to.x, T.y[j] - to.y); if (d < wide) near.push({ r, j, d }); } near.sort((a, b) => a.d - b.d); if (near.some(q => wayTo(roads, q.r, q.j))) break;
    }
    const can = near.map(q => ({ ...q, way: wayTo(roads, q.r, q.j) })).filter(q => q.way); if (!can.length) return null; yield;
    const far = (x, y, z) => hypot(x - to.x, y - to.y, (z - to.z) * 1.5); let first = can[0], least = 1e12; for (const q of can) { const c = far(T.x[q.j], T.y[q.j], T.z[q.j]) + q.way.cost * 0.004; if (c < least) { least = c; first = q; } }
    if (first.d < T.hw[first.j] + 4 || can[0].d < T.hw[can[0].j] + 2) { const q = can[0].d < first.d ? can[0] : first; return { j: q.j, way: spell(roads, q.way), path: [] }; }
    /* squares around the place, which is in the middle of the middle one. A height is only worked out when it is asked for */
    const R = min(WIDE, can[0].d + 320), H = ceil(R / CELL), W = H * 2 + 1, Z = new Float32Array(W * W).fill(NaN), E = new Float32Array(W * W), cost = new Float32Array(W * W), prev = new Int32Array(W * W), seed = new Map(), open = new Heap();
    const X = k => to.x + (k % W - H) * CELL, Y = k => to.y + (floor(k / W) - H) * CELL, height = k => { if (Z[k] !== Z[k]) { Z[k] = net.land(X(k), Y(k)); E[k] = net.Q.e; } return Z[k]; }, inside = k => { const a = k % W, b = floor(k / W); return a > 0 && b > 0 && a < W - 1 && b < W - 1; };
    const tilt = k => hypot(height(k + 1) - height(k - 1), height(k + W) - height(k - W)) / (2 * CELL), fair = k => inside(k) && height(k) > 1.6 && E[k] > 4.5;
    /* where the car drives at node u, coming to a place to turn off */
    const lane = (q, u) => { const v = -q.way.on * T.hw[u] * 0.48; return [T.x[u] - T.ty[u] * v, T.y[u] + T.tx[u] * v]; };
    /* no bank or ditch on the straight way from one point to another, looked at in n steps */
    const even = (x0, y0, x1, y1, n) => { let z = net.land(x0, y0); const l = hypot(x1 - x0, y1 - y0) / n; for (let i = 1; i <= n; i++) { const h = net.land(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n), g = (h - z) / l; if (g > skill.up * 1.35 + 0.02 || g < -0.34) return false; z = h; } return true; };
    /* a rail or a wall of rock on that side, here or a little way along */
    const railed = (r, j, s) => { const F = s > 0 ? net.bl : net.br; for (let i = max(r.i0, j - 9); i <= min(r.i1, j + 9); i += 3) { net.detail(i); if (F[i]) return true; } return false; };
    let n = 0; for (const q of can) {
      if (q.d > R - CELL * 2) break; const { j } = q; if (++n % 6 === 0) yield;
      for (const s of [1, -1]) { if (railed(q.r, j, s)) continue; const o = s * (T.hw[j] + 12), k = (round((T.y[j] + T.tx[j] * o - to.y) / CELL) + H) * W + round((T.x[j] - T.ty[j] * o - to.x) / CELL) + H; if (k < 0 || k >= W * W || !fair(k)) continue; const l = hypot(X(k) - T.x[j], Y(k) - T.y[j]); if (l > 32 || !goes(skill, (height(k) - T.z[j]) / l, 0)) continue; const u = clamp(j - 4 * q.way.on, q.r.i0, q.r.i1), o0 = lane(q, u); if (!even(o0[0], o0[1], X(k), Y(k), 9)) continue; const c = q.way.cost / OFF + l, had = seed.get(k); if (!had || c < had.c) seed.set(k, { q, c, u }); }
    }
    const D = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (max(abs(a), abs(b)) === 1 || abs(a) + abs(b) === 3) D.push({ a, b, l: hypot(a, b) * CELL });
    const goal = H * W + H, start = far(T.x[first.j], T.y[first.j], T.z[first.j]) - 15; n = 0;
    /* The corners are rounded off after the way is found, so it is looked at once more. Where that leads over a bank beside the road, it is tried again without that turning */
    for (let tries = 0; tries < 10 && seed.size; tries++) {
      cost.fill(1e12); prev.fill(-1); for (const [k, { c }] of seed) { cost[k] = c; open.push(c, k); } let best = -1; least = start;
      while (open.n) {
        const { k: c, v: k } = open.pop(); if (c > cost[k] * 1.000001) continue; if (++n % 40 === 0) yield; const f = far(X(k), Y(k), Z[k]); if (f < least - 1) { least = f; best = k; } if (k === goal) break; const a0 = k % W, b0 = floor(k / W);
        for (const { a, b, l } of D) {
          if (a0 + a < 1 || a0 + a > W - 2 || b0 + b < 1 || b0 + b > W - 2) continue; const q = k + b * W + a; if (cost[q] <= c + l || !fair(q)) continue; const g = (height(q) - height(k)) / l, t = tilt(q), e = c + l * (1 + abs(g) * 2 + t * 2); if (e >= cost[q] || !goes(skill, g, t)) continue;
          if ((l > CELL * 1.2 || E[k] < 45) && !even(X(k), Y(k), X(q), Y(q), l > CELL * 1.2 ? 4 : 3)) continue; cost[q] = e; prev[q] = k; open.push(e, q);
        }
      }
      while (open.n) open.pop(); if (best < 0) break; const path = []; let k = best; for (; ; k = prev[k]) { path.unshift([X(k), Y(k)]); if (prev[k] < 0) break; }
      const from = seed.get(k); if (!from) break; const { q, u } = from, P = [lane(q, u), ...rounded(lane(q, u), path)]; let fine = true; for (let i = 1; i < P.length && fine; i++) fine = even(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], 2);
      if (fine) return { j: q.j, way: spell(roads, q.way), path }; seed.delete(k); yield;
    }
    return { j: first.j, way: spell(roads, first.way), path: [] };
  }
  /* a way from a point past others with its corners rounded off, as points 4 m apart, without the first */
  const rounded = (from, path) => {
    let P = [from, ...path]; for (let n = 0; n < 3; n++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if (i) Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]); if (i < P.length - 2) Q.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } Q.push(P[P.length - 1]); P = Q; }
    const out = []; let left = 4; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = hypot(b[0] - a[0], b[1] - a[1]); let t = left; for (; t <= l; t += 4) out.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]); left = t - l; }
    const to = P[P.length - 1], e = out[out.length - 1]; if (!e || hypot(to[0] - e[0], to[1] - e[1]) > 1) out.push(to); return out;
  };
  /* joins a way over land to the end of a line. leg: where it leaves the road */
  const overLand = (net, line, end, path) => {
    const cut = max(0, end - 2); for (const A of [line.off, line.x, line.y, line.z, line.k, line.seg, line.mu, line.at]) A.length = cut + 1; line.M = cut + 1; line.turns = line.turns.filter(q => q.m <= cut);
    const put = (x, y) => { const m = line.M, d = hypot(x - line.x[m - 1], y - line.y[m - 1]); line.x.push(x); line.y.push(y); line.z.push(net.land(x, y)); line.off.push(0); line.k.push(0); line.seg.push(4); line.mu.push(0.5); line.at.push(line.at[m - 1] + d); line.M++; };
    for (const [x, y] of rounded([line.x[cut], line.y[cut]], path)) put(x, y); const last = line.M - 1, b = max(0, last - 2), l = hypot(line.x[last] - line.x[b], line.y[last] - line.y[b]) || 1;
    for (let n = 1; n <= 12; n++) put(line.x[last] + (line.x[last] - line.x[b]) / l * 3 * n, line.y[last] + (line.y[last] - line.y[b]) / l * 3 * n); return { leg: cut, end: last };          // a little more line, for a driver who looks ahead
  };

  /* ---- leading a car there ---- */
  /* state: 'seek' while the way is looked for, 'go', 'there', and 'none' when there is no way. After a wrong turning it looks for a new way, and keeps the old one until it has that.
     take: called with a new route, when the driver should turn to it. */
  class Guide {
    /** const route: Route | Null */
    route = null;
    constructor(T, car, to) { this.T = T; this.to = to; this.state = 'seek'; this.job = seek(T, car, to); this.left = NaN; this.m = 0; this.rest = 0; this.best = 1e9; this.fresh = false; }
    get busy() { return this.job !== null; }
    /* works on the way for so many milliseconds. Returns true when there is a new one */
    work(ms) {
      if (!this.job) return false; const t0 = Date.now(); do { const r = this.job.next(); if (!r.done) continue; this.job = null; if (r.value) { this.route = r.value; this.state = 'go'; this.m = 0; this.best = 1e9; return true; } if (!this.route) this.state = 'none'; return false; } while (Date.now() - t0 < ms); return false;
    }
    again(car) { if (this.job || !this.route || this.route.loop) return; this.job = seek(this.T, car, this.to); this.rest = 3; }
    /* metres along the line from point a to its end */
    way(a) { const r = this.route; if (!r) return 0; const l = r.line; if (!r.loop) return l.at[r.end] - l.at[min(a, l.M - 1)]; let d = 0; for (let m = a; m !== r.end; m = (m + 1) % l.M) d += l.seg[m]; return d; }
    get land() { const r = this.route; return !!r && r.leg >= 0 && this.m >= r.leg; }
    /* The car is at point m of the line. Notices that it has arrived, or has gone another way */
    tick(car, m, dt) {
      const r = this.route; if (!r || this.state !== 'go') return; const l = r.line; this.m = m; this.rest -= dt; const off = hypot(l.x[m] - car.p[0], l.y[m] - car.p[1]); this.left = this.way(m); this.off = off;
      if (this.left < 9 && off < 14 || !r.loop && hypot(l.x[r.end] - car.p[0], l.y[r.end] - car.p[1]) < 7) { this.state = 'there'; return; } if (r.loop) return;
      this.best = min(this.best, this.left); if (this.rest <= 0 && (off > (this.land ? 60 : 32) || this.left > this.best + 70)) this.again(car);
    }
    /* how fast to be at point m: slowly over open land, and stopping at the end */
    limit(m, left = this.way(m)) { const r = this.route; if (!r) return 99; const v = sqrt(2 * 2.4 * max(0, left - 3)); if (r.leg < 0 || r.loop) return v; const d = r.line.at[r.leg] - r.line.at[min(m, r.line.M - 1)]; return min(v, sqrt((abs(d) < 25 ? 25 : WALK * WALK) + 2 * 2.4 * max(0, d))); }
    /* The next junction where it does not simply go straight on: metres to it and the angle, to the left. Null when there is none */
    get turn() { const r = this.route; if (!r || r.loop) return null; const l = r.line; for (const q of l.turns) if (q.m >= this.m && q.m < r.end && abs(q.turn) > 0.5) return { far: l.at[q.m] - l.at[this.m], turn: q.turn }; return null; }
  }

  /* ---- the line on the ground, a strip that lies before the car. It shows the suggested line on the endless roads, and the way to a place on all tracks ---- */
  class Ribbon {
    constructor(W, len = 110) {
      const n = this.len = len, P = this.P = new Float32Array((n + 1) * 6), C = this.C = new Float32Array((n + 1) * 6), g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < n; i++) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      this.pa = new THREE.BufferAttribute(P, 3); this.ca = new THREE.BufferAttribute(C, 3); g.setAttribute('position', this.pa); g.setAttribute('color', this.ca); g.setIndex(I);
      this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.userData.moves = true; W.add(this.mesh);
    }
    /* From point m0 on. v: speed to have at each point, speed: that of the car. guide: stops where its way does */
    paint(T, m0, v, speed, guide) {
      const l = T.line, r = guide ? guide.route : null, loop = !!r && r.loop, o = [l.x[m0], l.y[m0]], { P, C } = this, half = r ? 0.24 : 0.17; let D = 0, left = guide ? guide.way(m0) : 1e9, over = false; this.mesh.position.set(o[0], o[1], 0);
      for (let k = 0, m = m0; k <= this.len; k++) {
        const a = loop ? (m - 1 + l.M) % l.M : max(0, m - 1), b = loop ? (m + 1) % l.M : min(l.M - 1, m + 1), dx = l.x[b] - l.x[a], dy = l.y[b] - l.y[a], q0 = hypot(dx, dy) || 1, i = m * 2 % T.N, gone = loop && (T.rib[i] > 0 || !!T.inGap(i)), land = !!r && r.leg >= 0 && m > r.leg, z = loop ? gone ? T.z[i] : T.height(i, 0, l.off[m]) : l.z[m];
        const to = guide ? min(v[m], guide.limit(m, left)) : v[m], can = sqrt(max(0, speed * speed - 17 * D)), fast = can - to, c = fast > 1 ? [0.75, 0.04, 0.02] : fast > -2.5 && speed > to ? [0.8, 0.42, 0.02] : r ? [0.03, 0.30, 0.80] : [0.05, 0.42, 0.15], w = gone || over ? 0 : land ? 0.42 : half;
        for (let s = 0; s < 2; s++) { const e = s ? -w : w, q = (k * 2 + s) * 3; P[q] = l.x[m] - dy / q0 * e - o[0]; P[q + 1] = l.y[m] + dx / q0 * e - o[1]; P[q + 2] = z + (land ? 0.32 : 0.03); C.set(c, q); }          // over grass it is held higher, to be seen
        if (r && m === r.end) over = true; if (!over) { D += l.seg[m]; left -= l.seg[m]; m = loop ? (m + 1) % l.M : min(l.M - 1, m + 1); }
      }
      this.pa.needsUpdate = this.ca.needsUpdate = true;
    }
  }

  const api = { seek, describe, Guide, Ribbon };
  root.Guide = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
