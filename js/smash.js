/* What stands beside the road and can be run into. Rocks don't give way: they are as solid as they look, for the body of a car and under its wheels. Trees, palms and cacti stand until the push on
   the trunk is more than wood of that thickness can bear. Then they break off, and the trunk is a body of its own, with weight, that the car goes on pushing, and that falls, lands and comes to rest by itself.
   Bushes and ferns are pressed flat and hold a car back a little. A car feels all of this only as forces, by the same rule as when it meets another car (contact.js).
   What it looks and sounds like is in debris.js and crack.js. */
(function (root) {
  const { Pair, hull, solid, shove, speedAt } = root.Contact || require('./contact.js'), Stone = root.Stone || require('./stone.js');
  const { min, max, abs, sqrt, hypot, cos, sin, round, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, G = 9.81;
  const none = () => null, HEAVY = 1e12, CRUSH = 2.4e6, ROCKY = 3e6, SLOT = 14;                       // an unmoving body's weight; how hard a car's nose is against a trunk and a rock, in newtons for a metre of depth; the place where the track remembers where the last trunk was found
  const GREEN = 1000, FIBRE = 6e5;                                                 // kilograms in a cubic metre of trunk, with the branches that go with it; what the last fibres hold, in pascals
  const MOST = 48, FLAT = 70;                                                      // trunks that lie about, and bushes, before the farthest is cleared away

  /* The plants. r: radius of the trunk, wide: of the crown, both for each metre of height. hard: how tough it is against fir wood (dead wood is weak, a cactus is mostly water).
     heavy: its weight against that of living wood. leaf: what flies off it. */
  /** type Sort = { r: Number, wide: Number, hard: Number, heavy: Number, leaf: String } */
  const sort = (r, wide, hard, leaf, heavy = 1) => ({ r, wide, hard, heavy, leaf });
  const TREES = [sort(.0078, .20, 1, 'needle'), sort(.0078, .14, 1, 'needle'), sort(.0078, .22, 1, 'needle'), sort(.0078, .185, 0.87, 'needle'), sort(.0078, .17, 1.07, 'needle'), sort(.0078, .20, 1.07, 'needle'), sort(.0084, .145, 1, 'gold'), sort(.0064, .20, 1, 'gold'), sort(.0084, .185, 1.13, 'leaf'), sort(.0084, .135, 1.13, 'leaf'), sort(.0092, .22, 1.13, 'leaf'), sort(.0140, .215, 1, 'needle'), sort(.0140, .205, 1, 'needle'), sort(.0145, .08, 0.3, 'bare', .7)];
  const YOUNG = [[10, 2], [11, 0], [12, 6], [13, 9], [15, 4]], UNDER = Array.from({ length: 16 }, (_, k) => k < 3 ? 'leaf' : k === 6 || k === 7 || k === 14 ? 'gold' : k === 8 || k === 9 ? 'needle' : 'leaf');
  const COAST = [sort(.0125, .24, 0.67, 'palm'), sort(.0100, .18, 0.67, 'palm'), sort(.0230, .27, 0.53, 'palm'), sort(.0119, .13, 0.67, 'palm'), sort(.0106, .19, 0.67, 'palm'), sort(.0300, .30, 0.1, 'palm'), sort(.036, .11, 0.05, 'cactus', 1.7), sort(.042, .09, 0.05, 'cactus', 1.7), sort(.034, .12, 0.05, 'cactus', 1.7), null, null, sort(.024, .16, 0.23, 'bare', .6), sort(.024, .14, 0.23, 'bare', .6)];

  /* One thing. x, y, z: its foot. size: height of a plant, or about the half width of a rock. b: the numbers it is drawn by. show(on): draws it standing, or not. gone: it is broken. seen: it is drawn. sunk: how much of it is under ground. look(): makes the picture of a sign that lies broken */
  class Thing {
    constructor(what, x, y, z, size, of) { this.what = what; this.x = x; this.y = y; this.z = z; this.size = size; this.sort = of; this.b = [0, 1, 1, 1]; this.drawn = ''; this.gone = false; this.seen = true; this.sunk = 0; this.stone = null; this.reach = 0; this.show = _ => { }; this.look = none; }
    stand(on) { this.gone = !on; if (this.seen !== on) { this.seen = on; this.show(on); } }
    get r() { const s = this.sort; return s ? s.r * this.size * this.b[1] : 0; }
    /* The push that breaks it, in newtons. Fir trees that rolling rocks broke took up to 38.7 D^2.31 joules, for a trunk of D centimetres (Dorren and Berger, Tree Physiology 26, 2006). Those joules go into
       the nose of the car as it is crushed against the trunk, so the push that it has reached by then tells when. Cars that were towed into wooden poles say the same: at 45 to 49 km/h, poles of 23 and 30 cm
       broke and one of 24 cm held (Atlantic City, 2003), and here trunks like those break at 38 to 52 km/h. The work it takes to tear the wood alone is far less. */
    get strength() { const s = this.sort; return s ? sqrt(3 * CRUSH * 38.7 * (200 * this.r) ** 2.31 * s.hard) : 0; }
    get key() { return `${round(this.x * 20)},${round(this.y * 20)}`; }
  }
  /* A plant of forest.js, by its number there: trees up to 13, undergrowth from 30. drawn: which file draws it */
  const wood = (x, y, z, size, b) => {
    const k = Math.floor(b[0]), under = k - 30; if (k > 13 && under < 0) return null; const young = under >= 0 ? YOUNG.find(q => q[0] === under) : null, of = under < 0 ? TREES[k] : young ? TREES[young[1]] : null;
    const t = new Thing(of ? 'tree' : 'bush', x, y, z, size * (under < 0 ? 1 : .93), of); t.b = b; t.drawn = 'forest'; t.sunk = under < 0 ? .3 : .12; t.reach = of ? t.r : size * (under < 3 ? .30 : .27); if (!of) t.sort = sort(0, .3, under < 3 ? 0 : 1, UNDER[under]); return t;
  };
  /* and one of country.js */
  const coast = (x, y, z, size, b) => { const of = COAST[Math.floor(b[0])], t = new Thing(of ? 'tree' : 'bush', x, y, z, size, of); t.b = b; t.drawn = 'coast'; t.sunk = .25; t.reach = of ? t.r : size * .2; if (!of) t.sort = sort(0, .2, 1, 'dry'); return t; };
  /* and a rock, as ground.js is told of it: see Stone.pose */
  const rock = (r, x, y) => { const t = new Thing('rock', x, y, r.z, r.size, null); t.stone = { x, y, z: r.z, size: r.size, type: r.type, id: r.id }; t.reach = r.size * 1.75; return t; };

  /* What people have put up beside the road breaks by the same rule. high: metres above the ground, thick: radius of the post, wide: half the width of what it carries. hard and heavy as above: a hollow
     post of plastic or thin steel gives way much sooner than wood as thick, on purpose. low: it breaks so far above the ground */
  const sign = (x, y, z, high, thick, wide, hard, heavy, low = .06) => { const t = new Thing('tree', x, y, z, high, sort(thick / high, wide / high, hard, 'post', heavy)); t.drawn = 'sign'; t.sunk = low - .22; t.reach = thick; return t; };

  /* a trunk standing on end, between two heights, seen from a point at the height mid */
  const post = (r, low, high, mid, thin = .5) => {
    const P = [], F = [], N = 8; for (const [z, k] of [[low, 1.05], [high, thin]]) for (let i = 0; i < N; i++) P.push([cos(i / N * 2 * PI) * r * k, sin(i / N * 2 * PI) * r * k, z - mid]);
    const slope = r * (1.05 - thin) / (high - low), l = hypot(1, slope); for (let i = 0; i < N; i++) { const a = (i + .5) / N * 2 * PI, j = (i + 1) % N; F.push({ I: [i, j, N + j, N + i], n: [cos(a) / l, sin(a) / l, slope / l] }); }
    F.push({ I: P.slice(0, N).map((_, i) => N + i), n: [0, 0, 1] }, { I: P.slice(0, N).map((_, i) => N - 1 - i), n: [0, 0, -1] }); return solid(P, F);
  };
  const still = p => ({ p, R: [1, 0, 0, 0, 1, 0, 0, 0, 1], v: [0, 0, 0], o: [0, 0, 0], I: [HEAVY, HEAVY, HEAVY], m: HEAVY });

  /* A tree that has broken off. Its own axis z runs along the trunk, from the break at the height cut. It is moved by gravity, the ground, the air and the cars, and by nothing else.
     p, q, v, o as a car's. asleep: it has come to rest. seen: where it was at earlier moments, for turning back time */
  class Trunk {
    R = [1, 0, 0, 0, 1, 0, 0, 0, 1]; v = [0, 0, 0]; o = [0, 0, 0]; q = [1, 0, 0, 0]; asleep = false; calm = 0; owed = 0; drop = 0; landed = false; seen = []; held = true;
    constructor(t) {
      const s = t.sort, L = t.size * .93, cut = min(t.sunk + .22, L * .4), r = t.r, len = L - cut; this.thing = t; this.r = r; this.cut = cut; this.len = len; this.mid = cut + len * .38;
      this.m = max(1.5, GREEN * s.heavy * PI * r * r * len * .5); const I = this.m * len * len * .075; this.I = [I, I, max(this.m * (s.wide * t.size * .4) ** 2, I * .02)]; this.p = [t.x, t.y, t.z + this.mid];
      /* where it feels the ground: along the trunk, and round the crown, whose branches give way and only soften the fall */
      const w = s.leaf === 'cactus' ? 0 : s.wide * t.size * .75; this.feet = [0, .3, .62, 1].map(u => ({ c: [0, 0, cut + len * u - this.mid], r: r * (1 - u * .6), soft: false }));
      if (w > .15) for (const u of [.45, .75]) for (let k = 0; k < 4; k++) this.feet.push({ c: [cos(k * PI / 2 + u) * w * (1.3 - u), sin(k * PI / 2 + u) * w * (1.3 - u), cut + len * u - this.mid], r: 0, soft: true });
      this.air = .5 * 1.2 * .4 * 2 * max(w, r) * len * .6; this.body = post(r, cut, cut + len * .9, this.mid, .4);
    }
    turn() { const [w, x, y, z] = this.q, R = this.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y); R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x); R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y); }
    /* the point of the trunk at a height, as it stood */
    along(h) { const R = this.R, p = this.p, z = h - this.mid; return [p[0] + R[2] * z, p[1] + R[5] * z, p[2] + R[8] * z]; }
    /* One step. ground(x, y): its height there. Returns how fast the trunk hits the ground, in the moment it first does */
    step(dt, ground) {
      const { p, v, o, m, R, r } = this; let bang = 0; v[2] -= G * dt;
      for (const f of this.feet) {
        const c = f.c, a = [R[0] * c[0] + R[1] * c[1] + R[2] * c[2], R[3] * c[0] + R[4] * c[1] + R[5] * c[2], R[6] * c[0] + R[7] * c[1] + R[8] * c[2]], z = p[2] + a[2] - f.r; if (z > p[2] + 1) continue; const pen = ground(p[0] + a[0], p[1] + a[1]) - z; if (pen <= 0) continue;
        const u = speedAt(this, a), N = m * (f.soft ? clamp(pen * 6 - u[2] * 1.3, 0, 5) : clamp(min(pen, .5) * 340 - u[2] * (u[2] < 0 ? 16 : 5), 0, 400)), side = hypot(u[0], u[1]), rub = side > 1e-5 ? min((f.soft ? .8 : .6) * N, side * m * .12 / dt) / side : 0;
        if (!f.soft && c[2] > 0 && -u[2] > bang) bang = -u[2]; shove(this, a, [-u[0] * rub, -u[1] * rub, N], dt);
      }
      { const c = [R[2] * this.len * .25, R[5] * this.len * .25, R[8] * this.len * .25], u = speedAt(this, c), s = hypot(u[0], u[1], u[2]), k = min(this.air * s, m * .2 / dt); shove(this, c, [-u[0] * k, -u[1] * k, -u[2] * k], dt); }
      /* The last fibres of the break still drag it back while they tear, until its foot is too far from the stump. That is what makes it topple instead of flying off */
      if (this.held) { const t = this.thing, h = this.cut - this.mid, c = [R[2] * h, R[5] * h, R[8] * h], u = speedAt(this, c), s = hypot(u[0], u[1], u[2]); if (hypot(p[0] + c[0] - t.x, p[1] + c[1] - t.y, p[2] + c[2] - t.z - this.cut) > .25 + r * 3) this.held = false; else if (s > 1e-4) { const k = min(FIBRE * t.sort.hard * PI * r * r, m * .15 * s / dt) / s; shove(this, c, [-u[0] * k, -u[1] * k, -u[2] * k], dt); } }
      const I = this.I, a = o[0], b = o[1]; o[0] += dt * (I[1] - I[2]) / I[0] * b * o[2]; o[1] += dt * (I[2] - I[0]) / I[1] * a * o[2]; o[2] *= 1 - dt * 2;
      for (let k = 0; k < 3; k++) { v[k] = clamp(v[k], -90, 90); o[k] = clamp(o[k], -25, 25); p[k] += v[k] * dt; }
      const Q = this.q, h = dt / 2, [w, x, y, z] = Q; Q[0] -= h * (x * o[0] + y * o[1] + z * o[2]); Q[1] += h * (w * o[0] + y * o[2] - z * o[1]); Q[2] += h * (w * o[1] + z * o[0] - x * o[2]); Q[3] += h * (w * o[2] + x * o[1] - y * o[0]); const l = 1 / hypot(Q[0], Q[1], Q[2], Q[3]); for (let k = 0; k < 4; k++) Q[k] *= l; this.turn();
      if (hypot(v[0], v[1], v[2]) + hypot(o[0], o[1]) * this.len * .3 < .25) { this.calm += dt; if (this.calm > .7 && R[8] < .9) { this.asleep = true; v.fill(0); o.fill(0); } } else this.calm = 0;
      if (this.landed || bang < 1.2) return 0; this.landed = true; return bang;
    }
  }

  /* the nearest point of a triangle */
  const nearest = (p, a, b, c) => {
    const s = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], d = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], to = (u, v, k) => [u[0] + v[0] * k, u[1] + v[1] * k, u[2] + v[2] * k], ab = s(b, a), ac = s(c, a), ap = s(p, a), d1 = d(ab, ap), d2 = d(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
    const bp = s(p, b), d3 = d(ab, bp), d4 = d(ac, bp); if (d3 >= 0 && d4 <= d3) return b; const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return to(a, ab, d1 / (d1 - d3)); const cp = s(p, c), d5 = d(ab, cp), d6 = d(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return to(a, ac, d2 / (d2 - d6)); const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return to(b, s(c, b), (d4 - d3) / (d4 - d3 + d5 - d6)); const k = 1 / (va + vb + vc); return to(to(a, ab, vb * k), ac, vc * k);
  };

  /* All of it. The world tells what grows and lies on each plot of land as it makes them (add), and takes it away again with the plot (remove). */
  class Things {
    /* ground(x, y): height of the land. tell: what has happened since the last picture, for debris.js. t: seconds, which run back when time does */
    constructor(T) {
      const feel = { z: 0, nx: 0, ny: 0, nz: 1, mu: 1, crr: 0, surf: 0, rib: false, hole: false, rock: false, h: 0 }; this.ground = (x, y) => T.ground(x, y, SLOT, feel, 0).z;
      this.houses = new Set(); this.broken = new Set(); this.trunks = []; this.flat = []; this.past = []; this.tell = []; this.around = new Map(); this.t = 0; this.n = 0; this.news = 0; this.taped = false; this.shot = 0; this.tight = false;
    }
    /* L: things of one plot. What was broken before is broken still. Returns what remove() wants */
    add(L) {
      let x0 = 1e12, x1 = -1e12, y0 = 1e12, y1 = -1e12; for (const t of L) { x0 = min(x0, t.x); x1 = max(x1, t.x); y0 = min(y0, t.y); y1 = max(y1, t.y); if (this.broken.size || t.gone || !t.seen) t.stand(!this.broken.has(t.key)); }
      const h = { L, box: [x0 - 5, x1 + 5, y0 - 5, y1 + 5] }; this.houses.add(h); this.news++; return h;
    }
    remove(h) { this.houses.delete(h); this.news++; }
    /* the things that stand within r metres */
    near(x, y, r) { const out = []; for (const h of this.houses) { const b = h.box; if (x < b[0] - r || x > b[1] + r || y < b[2] - r || y > b[3] + r) continue; for (const t of h.L) if (!t.gone && abs(t.x - x) < r + t.reach && abs(t.y - y) < r + t.reach && hypot(t.x - x, t.y - y) < r + t.reach) out.push(t); } return out; }
    /* What a car has close by, looked up again each metre or so */
    of(c) {
      const had = this.around.get(c), p = c.p; if (had && had.news === this.news && abs(p[0] - had.x) + abs(p[1] - had.y) < 1.2) return had;
      const me = had ? had.hull : hull(c), old = new Map(had ? had.L.map(q => [q.t, q]) : []), L = this.near(p[0], p[1], me.r + 1.4).map(t => old.get(t) || this.meet(c, me, t)), now = { hull: me, L, rocks: L.filter(q => q.t.what === 'rock'), logs: had ? had.logs : new Map(), x: p[0], y: p[1], news: this.news }; this.around.set(c, now); return now;
    }
    meet(c, me, t) {
      if (t.what === 'bush') return { t, pair: null, top: t.z + t.size * .5, r: t.reach }; if (t.what === 'tree') { const high = max(1, t.size * .8), mid = high / 2; return { t, pair: new Pair(c, still([t.x, t.y, t.z + mid]), me, post(t.r, 0, high, mid, .5), CRUSH), top: t.z + high, r: t.r }; }
      const s = t.stone, P = Stone.points(s), { P: Q, F } = Stone.wrap(P), at = Stone.pose(s).at, body = solid(Q, F); return { t, pair: new Pair(c, still(at), me, body, ROCKY), top: at[2] + max(...Q.map(p => p[2])), r: body.r };
    }
    /* One step, before the cars take theirs */
    step(dt, cars) {
      this.t += dt; this.n++; if (this.around.size > cars.length) for (const c of this.around.keys()) if (!cars.includes(c)) this.around.delete(c);
      for (const c of cars) {
        const near = this.of(c), p = c.p; for (const q of near.L) {
          const t = q.t; if (t.gone || p[2] - near.hull.r > q.top || hypot(t.x - p[0], t.y - p[1]) > near.hull.r + q.r * 1.2 + .3) continue; const pair = q.pair; if (!pair) { this.brush(c, t); continue; }
          if (!pair.step(dt)) continue; if (pair.rub) c.rub = max(c.rub || 0, min(1, pair.rub / 60000)); const what = t.what === 'rock' ? 'rock' : 'knock'; if (pair.hit > .6) this.tell.push({ what, t, p: [...pair.where], v: [...c.v], hard: pair.hit, c }); if (what === 'knock' && pair.force > t.strength) this.fell(c, t, pair);
        }
        for (const k of this.trunks) { let q = near.logs.get(k); const a = p[0] - k.p[0], b = p[1] - k.p[1], e = p[2] - k.p[2]; if (a * a + b * b + e * e > (near.hull.r + k.len * .65) ** 2) continue; if (!q) { q = new Pair(c, k, near.hull, k.body, min(CRUSH * .6, k.m * 3e4)); near.logs.set(k, q); }
          if (q.step(dt)) { k.asleep = false; k.calm = 0; if (q.rub) c.rub = max(c.rub || 0, min(1, q.rub / 90000)); if (q.hit > 1.5) this.tell.push({ what: 'knock', t: k.thing, p: [...q.where], v: [...c.v], hard: q.hit * .5, c }); } }
      }
      /* Nothing touches most of them, and then a step of 4 ms will do */
      if (this.n % 4 === 0) for (const k of this.trunks) { if (k.asleep) continue; const bang = k.step(dt * 4, this.ground); if (bang) this.tell.push({ what: 'land', t: k.thing, p: k.along(k.mid + k.len * .3), v: [...k.v], hard: bang, trunk: k }); }
      if (this.taped && this.t - this.shot > .033) { this.shot = this.t; for (const k of this.trunks) if (!k.asleep) k.seen.push({ t: this.t, p: [...k.p], q: [...k.q], v: [...k.v], o: [...k.o], held: k.held }); }
    }
    take(t, more) { t.stand(false); this.broken.add(t.key); this.past.push({ t: this.t, thing: t, ...more }); if (this.past.length > 400) this.past.shift(); }
    /* It breaks. What the car was pushing against is now only as heavy as the trunk, and gives way */
    fell(c, t, pair) {
      const k = new Trunk(t), near = this.around.get(c); this.trunks.push(k); this.take(t, { trunk: k, flat: null }); if (this.trunks.length > MOST) this.clear(this.trunks, k => k.p, c);
      if (near) { const q = new Pair(c, k, near.hull, k.body, min(CRUSH * .6, k.m * 3e4)); near.logs.set(k, q); } this.tell.push({ what: 'break', t, p: [...pair.where], v: [...c.v], hard: hypot(c.v[0], c.v[1], c.v[2]), c, trunk: k });
    }
    /* Pressed flat by whatever is lower than it is tall. It costs the car a little of its speed: a metre of bush about 900 joules */
    brush(c, t) {
      const R = c.R, x = t.x - c.p[0], y = t.y - c.p[1], z = t.z + t.sunk + .25 - c.p[2], a = R[0] * x + R[3] * y + R[6] * z, b = R[1] * x + R[4] * y + R[7] * z, e = R[2] * x + R[5] * y + R[8] * z, v = hypot(c.v[0], c.v[1], c.v[2]); if (a > c.nose + t.reach * .5 || a < c.tail || abs(b) > c.spec.wid / 2 + t.reach * .45 || e < -1.2 || e > c.spec.hgt || v < .4) return;
      const J = min((t.sort ? t.sort.hard : 0) * 900 * t.size / v, c.m * v * .03), r = [R[0] * a + R[1] * b + R[2] * -.1, R[3] * a + R[4] * b + R[5] * -.1, R[6] * a + R[7] * b + R[8] * -.1]; if (J > 0) shove(c, r, [-c.v[0] / v * J, -c.v[1] / v * J, 0], 1);
      const f = { t, since: this.t, way: Math.atan2(c.v[1], c.v[0]) }; this.flat.push(f); if (this.flat.length > FLAT) this.clear(this.flat, f => [f.t.x, f.t.y], c); this.take(t, { trunk: null, flat: f }); this.tell.push({ what: 'bush', t, p: [t.x, t.y, t.z + t.sunk + .4], v: [...c.v], hard: v, c });
    }
    clear(L, at, c) { let far = -1, k = 0; L.forEach((q, i) => { const p = at(q), d = hypot(p[0] - c.p[0], p[1] - c.p[1]); if (d > far) { far = d; k = i; } }); const [gone] = L.splice(k, 1); for (const q of this.around.values()) q.logs.delete(gone); }

    /* For a wheel whose hub is at (x, y, z), with a tyre of radius R: is a rock or a trunk nearer to the hub than the ground that g tells of? Then g gets the distance to it, h, and the direction from it */
    under(c, g, x, y, z, R) {
      const near = this.around.get(c); if (!near || !near.rocks.length && !near.logs.size) return false; let best = min(R + .03, (z - g.z) * g.nz), n /*: Number[] | Null */ = null;
      for (const { t, pair, top } of near.rocks) {
        if (!pair || z - top > R || hypot(x - t.x, y - t.y) > pair.hb.r + R) continue; const at = pair.b.p, p = [x - at[0], y - at[1], z - at[2]], { P, F } = pair.hb; let deep = -1e9, face = F[0]; for (const f of F) { const a = P[f.I[0]], d = (p[0] - a[0]) * f.n[0] + (p[1] - a[1]) * f.n[1] + (p[2] - a[2]) * f.n[2]; if (d > deep) { deep = d; face = f; } } if (deep > best) continue;
        if (deep <= 0) { best = deep; n = face.n; continue; }
        for (const f of F) { const a = P[f.I[0]]; if ((p[0] - a[0]) * f.n[0] + (p[1] - a[1]) * f.n[1] + (p[2] - a[2]) * f.n[2] <= 0) continue; const q = nearest(p, a, P[f.I[1]], P[f.I[2]]), d = hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d < best && d > 1e-6) { best = d; n = [(p[0] - q[0]) / d, (p[1] - q[1]) / d, (p[2] - q[2]) / d]; } }
      }
      for (const k of near.logs.keys()) { if (k.r < .07) continue; const R9 = k.R, u = clamp((x - k.p[0]) * R9[2] + (y - k.p[1]) * R9[5] + (z - k.p[2]) * R9[8], k.cut - k.mid, k.cut + k.len * .9 - k.mid), a = x - k.p[0] - R9[2] * u, b = y - k.p[1] - R9[5] * u, e = z - k.p[2] - R9[8] * u, l = hypot(a, b, e), d = l - k.r * (1 - .6 * (u + k.mid - k.cut) / k.len); if (d < best && l > 1e-6) { best = d; n = [a / l, b / l, e / l]; } }
      if (!n || n[2] < .25) return false; g.h = best; g.nx = n[0]; g.ny = n[1]; g.nz = n[2]; g.mu = .8; g.crr = .015; return true;          // a face that is as good as upright stops the body, not the tyre
    }

    /* For the autopilot off the road: how many metres to the left of its line, from point m on, it should keep so as to pass clear of trunks and rocks. now: where it keeps at the moment. tight: there is no clear way */
    way(c, l, m, now) {
      const p = c.p, S = this.near(p[0], p[1], 26).filter(t => t.what === 'tree' ? t.r > .03 : t.what === 'rock' && t.size > .28), half = c.spec.wid / 2 + .45, P /*: Number[][] */ = []; for (const k of this.trunks) for (const u of [0, .25, .5, .75]) if (k.r > .1) { const q = k.along(k.cut + k.len * u); if (hypot(q[0] - p[0], q[1] - p[1]) < 26) P.push([q[0], q[1], k.r + .3]); } for (const t of S) P.push([t.x, t.y, t.what === 'rock' ? t.size * 1.3 : t.r]);
      this.tight = false; if (!P.length) return 0; let best = 0, least = 1e9; const start = max(0, m - 1), lx = l.x[start + 1] - l.x[start], ly = l.y[start + 1] - l.y[start], at = ((p[1] - l.y[start]) * lx - (p[0] - l.x[start]) * ly) / (hypot(lx, ly) || 1);        // at: where the car is now
      for (let k = 0; k <= 20; k++) {
        const o = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .8; let cost = abs(o) * .8 + abs(o - now) * .7;
        for (let j = start, s = -4; j < min(l.M - 1, start + 8) && s < 26; j++) {
          const x0 = l.x[j], y0 = l.y[j], d = hypot(l.x[j + 1] - x0, l.y[j + 1] - y0) || 1, tx = (l.x[j + 1] - x0) / d, ty = (l.y[j + 1] - y0) / d;
          for (const [x, y, r] of P) { const a = x - x0, b = y - y0, u = a * tx + b * ty; if (u < -1 || u > d + 1 || (x - p[0]) * tx + (y - p[1]) * ty < -1) continue; const off = abs(b * tx - a * ty - at - (o - at) * clamp((s + u) / 9, 0, 1)) - r - half; if (off < 0) cost += 40 * (1 - s / 36) + 30 * min(1, -off); else if (off < .6) cost += (.6 - off) * 6; } s += d;          // it takes some 9 m to get over there
        } if (cost < least) { least = cost; best = o; }
      } this.tight = least > 35; return best;
    }

    /* Turning back time to the moment t: what broke since then stands again, and trunks lie, or fall, as they did */
    undo(t) {
      while (this.past.length && this.past[this.past.length - 1].t > t) { const e = this.past.pop(); if (!e) break; const { thing: q, trunk, flat } = e; this.broken.delete(q.key); q.stand(true); for (const h of this.houses) for (const o of h.L) if (o.gone && o.key === q.key) o.stand(true); this.trunks = this.trunks.filter(k => k !== trunk); this.flat = this.flat.filter(f => f !== flat); for (const n of this.around.values()) if (trunk) n.logs.delete(trunk); this.news++; }
      for (const k of this.trunks) { const S = k.seen; let back = false; while (S.length > 1 && S[S.length - 1].t > t) { S.pop(); back = true; } const s = S[S.length - 1]; if (!back || !s) continue; k.p = [...s.p]; k.q = [...s.q]; k.v = [...s.v]; k.o = [...s.o]; k.asleep = false; k.calm = 0; k.held = s.held; k.turn(); k.landed = k.R[8] < .5; } this.t = min(this.t, t); this.shot = this.t; this.tell.length = 0;
    }
  }
  const api = { Things, Trunk, Thing, wood, coast, rock, sign };
  root.Smash = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
