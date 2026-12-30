/* The open country. Land, sea and climate follow from the place on the map and the seed; a network of roads is laid over it without end in every
   direction, and the land is cut and banked round the roads. Everything can be thrown away and made again, in any order, and comes out the same.

   Sites, one in each square of S metres, are joined to their neighbours by roads. Each road looks for its own way over the land, going round hills,
   zigzagging up what is too steep and keeping to the coast where there is one. A road stays inside the diamond between its two sites and the middles
   of the squares beside them, so two roads can only meet at a site.

   Roads are stored as runs of nodes, 2 m apart, in shared arrays. A run is a road or the rounded corner between two roads at a junction. build()
   returns the same interface as the circuits in track.js; there, s is 2 m times the number of the node. */
(function (root) {
  const { hypot, sin, cos, atan2, min, max, abs, floor, round, ceil, sqrt, exp, PI, sign } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, wrap = a => atan2(sin(a), cos(a));
  const DS = 2, S = 800, G = 32, HW = 4.3, BK = 64;                                 // node spacing, size of a square, spacing of the grid roads are planned on, half width, nodes in a block
  const RJ = 32, FR = 13, CR = 12;                                                  // a junction reaches this far along its roads; radius of its corners; radius of a turning circle
  const SUNX = 0.908 / hypot(0.908, 0.33), SUNY = -0.33 / hypot(0.908, 0.33), RISE = 0.285 / hypot(0.908, 0.33);
  const CLASS = [{ name: 'road', hw: 4.3 }, { name: 'byroad', hw: 3.4 }, { name: 'track', hw: 3.0 }];
  /** const KINDS: Dict<String> */
  const KINDS = { cliffs: 'Sea cliffs', beach: 'Beach', ledge: 'Mountain road', summit: 'High pass', valley: 'Forest', plains: 'Farmland', hills: 'Hill country', desert: 'Desert', canyon: 'Red canyon' };

  /* A site is where roads can meet, a link the road between two sites, an arm the way a link leaves its site, a junction all that lies at a site.
     A run is a row of nodes from i0 to i1: a road from junction JA to JB, which it leaves by the arms ra and rb (kind 0), or the corner between two arms of one junction (kind 1) */
  /** type Site = { a: Number, b: Number, x: Number, y: Number, z: Number, gx: Number, gy: Number, mtn: Number, des: Number, field: Number } */
  /** type Link = { a: Number, b: Number, dir: Number, A: Site, B: Site, L: Number, wish: Boolean, cls: Number, salt: Number, run: Run | Null } */
  /** type Arm = { l: Link, end: Number, q: Number, th: Number, c: Number, s: Number, hw: Number, to: Site, over: Arm | Null, first: Boolean, way: Arm | Null, old: Boolean } */
  /** type Junction = { a: Number, b: Number, id: Number, n: Number, x: Number, y: Number, z: Number, gx: Number, gy: Number, kind: String, name: String, dirt: Boolean, built: Boolean, arms: Arm[], main: Arm[], corners: Run[] } */
  /** type Zone = { k: String, name: String } */
  /** type Run = { kind: Number, l: Link, JA: Junction, JB: Junction, ra: Arm, rb: Arm, cls: Number, salt: Number, t0: Number[], t1: Number[], ea: Number, eb: Number, i0: Number, i1: Number, n: Number, nb: Number, box: Number[], zones: Zone[], gone: Boolean } */
  /** type Tip = { r: Run, w: Number, i: Number } */
  /** type Turn = { m: Number, turn: Number } */
  /* A choice at a junction: who comes in by one arm leaves by the other. A way: how far to drive, and the choices on it */
  /** type Choice = { from: Arm, out: Arm } */
  /** type Way = { far: Number, turns: Choice[] } */
  /** type Line = { M: Number, off: Number[], x: Number[], y: Number[], z: Number[], k: Number[], seg: Number[], mu: Number[], at: Number[], turns: Turn[], bad: Number } */
  /** type Spot = { i: Number, u: Number, s: Number, d: Number, h: Number, tx: Number, ty: Number, rib: Boolean } */
  /* Where a point is against the road: the node it has passed (i) and how far on to the next (u), metres along the road (s) and to the left of its middle (d), which way the road goes there. On a loop's ribbon (rib) also how high above it (h) */
  /** function spot() => Spot */
  const spot = () => ({ i: 0, u: 0, s: 0, d: 0, h: 0, tx: 1, ty: 0, rib: false });
  /* What a tyre feels at a point: the height, which way is up, the grip, the drag and the kind of ground */
  /** type Feel = { z: Number, nx: Number, ny: Number, nz: Number, mu: Number, crr: Number, surf: Number, h: Number, rib: Boolean, hole: Boolean } */

  /* A field that is not on every kind of track, and what the other kinds have there */
  /** function some<a>(x: a) => a | Null */
  const some = x => x;
  /** function none<a>() => a | Null */
  const none = () => null;
  const doubles = n => new Float64Array(n);
  const newLine = () => ({ M: 0, off: [], x: [], y: [], z: [], k: [], seg: [], mu: [], at: [], turns: [], bad: 0 }), columns = l => [l.off, l.x, l.y, l.z, l.k, l.seg, l.mu];

  /* How the autopilot in a seat means to drive: the car, how much of its grip (margin) and of its pace (ease) it uses, the speeds along the line (v) and where on it the car is (m) */

  function build(seed, step, def) {
    const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 974634777) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
    const noise = (x, y) => { const i = floor(x), j = floor(y); let a = x - i, b = y - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); const p = hash(i, j), q = hash(i, j + 1); return (p + (hash(i + 1, j) - p) * a) * (1 - b) + (q + (hash(i + 1, j + 1) - q) * a) * b; };
    const fbm = (x, y) => noise(x, y) * 0.56 + noise(x * 1.7 - y * 1.2 + 7.3, x * 1.2 + y * 1.7 + 2.1) * 0.29 + noise(x * 2.9 - y * 3.2 + 1.7, x * 3.2 + y * 2.9 + 8.8) * 0.15;
    const ridges = (x, y, oct) => { let a = 0.56, s = 0, w = 1; for (let o = 0; o < oct; o++) { let n = 1 - abs(2 * noise(x, y) - 1); n *= n; s += n * a * w; w = clamp(n * 1.9, 0, 1); a *= 0.5; const t = x * 1.63 - y * 1.27 + 3.7; y = x * 1.27 + y * 1.63 + 1.3; x = t; } return s; };
    const key = (a, b) => (a + 1048576) * 2097152 + b + 1048576;

    /* ---- climate: what the land is like, kept on a grid of 64 m and blended between. ----
       shore: metres to the sea, mtn: mountains, des: desert, red: red rock, lush: green, wood: trees, field: farmland, cliff: cliffs (1) or beach (0), can: canyons, low: height of the lowland */
    const NC0 = 10, CG = 64, climate = new Map();
    const Q = { e: 999, zr: 0, corner: false, B: 0, band: 40, shore: 0, mtn: 0, des: 0, red: 0, lush: 0, wood: 0, field: 0, cliff: 0, can: 0, low: 0 };
    const cont = (x, y) => noise(x / 5200 + 3.1, y / 5200 + 8.7) * 0.70 + noise(x / 1900 + 41, y / 1900) * 0.30, SEA = 0.318;
    const weather = (i, j) => {
      const k = key(i, j), had = climate.get(k); if (had) return had; if (climate.size > 40000) climate.clear(); const x = i * CG, y = j * CG, v = cont(x, y), gx = (cont(x + 60, y) - v) / 60, gy = (cont(x, y + 60) - v) / 60, shore = clamp((v - SEA) / max(1 / 5000, hypot(gx, gy)), -3000, 3000), inland = smooth(150, 700, shore);
      const m = smooth(0.43, 0.73, noise(x / 4300 + 11, y / 4300 + 5) * 0.74 + noise(x / 1500 + 3, y / 1500 + 21) * 0.26) * smooth(-100, 650, shore), des = smooth(0.625, 0.695, noise(x / 5600 + 57, y / 5600 + 13) * 0.85 + noise(x / 1300, y / 1300 + 71) * 0.15) * inland, red = des * smooth(0.36, 0.60, noise(x / 1700 + 15, y / 1700));
      const field = (1 - smooth(0.05, 0.3, m)) * (1 - des) * smooth(0.46, 0.56, noise(x / 2400 + 9, y / 2400 + 33)) * smooth(100, 500, shore), damp = noise(x / 2600 + 71, y / 2600 + 2);
      const c = new Float32Array(NC0); c[0] = shore; c[1] = m; c[2] = des; c[3] = red; c[4] = (1 - des) * clamp(0.25 + damp * 0.9 - field * 0.15 - m * 0.1, 0, 1); c[5] = lerp(clamp((noise(x / 1300 + 5, y / 1300 + 91) - 0.25) * 1.9 + m * 0.25, 0.08, 0.92) * (1 - field * 0.85), 0.10, des); c[6] = field;
      c[7] = smooth(0.40, 0.52, noise(x / 2100 + 77, y / 2100 + 19)); c[8] = red * smooth(0.40, 0.52, noise(x / 2300 + 31, y / 2300 + 47)); c[9] = 20 + 44 * noise(x / 1700 + 23, y / 1700) + m * 215 * (0.55 + 0.45 * noise(x / 1100, y / 1100 + 17)) + des * 22; climate.set(k, c); return c;
    };
    const V = new Float32Array(NC0), near4 = { i: 1e9, j: 1e9, a: V, b: V, c: V, d: V };
    const feelClimate = (x, y) => { const p = x / CG, q = y / CG, i = floor(p), j = floor(q), f = p - i, g = q - j; if (near4.i !== i || near4.j !== j) { near4.i = i; near4.j = j; near4.a = weather(i, j); near4.b = weather(i + 1, j); near4.c = weather(i, j + 1); near4.d = weather(i + 1, j + 1); } const { a, b, c, d } = near4, wa = (1 - f) * (1 - g), wb = f * (1 - g), wc = (1 - f) * g, wd = f * g; for (let k = 0; k < NC0; k++) V[k] = a[k] * wa + b[k] * wb + c[k] * wc + d[k] * wd; return V; };

    /* ---- the shape of the land before any road is cut into it. Q keeps what was found, for colours and trees. dry: as if there were no sea ---- */
    const nat = (x, y, oct = 6, dry = false) => {
      const c = feelClimate(x, y), m = c[1], des = c[2], fld = c[6], cl = c[7], can = c[8]; let shore = c[0], z = c[9]; const band = lerp(70, 20, cl); Q.B = z; Q.shore = c[0]; Q.mtn = c[1]; Q.des = c[2]; Q.red = c[3]; Q.lush = c[4]; Q.wood = c[5]; Q.field = c[6]; Q.cliff = c[7]; Q.can = c[8]; Q.low = c[9]; Q.band = band;
      const rel = (4.5 + 9 * m + 4 * c[5]) * (1 - 0.65 * fld) * (1 - 0.55 * des); z += rel * 2 * (fbm(x / 150, y / 150) - 0.5) + (oct === 5 ? 0 : (noise(x / 24, y / 24) - 0.5) * (1.2 + rel * 0.10) * (1 - des * 0.6));
      if (m > 0.01) z += m * 470 * ridges(x / 1450 + 4.3, y / 1450 + 1.9, oct) ** 1.35;
      if (des > 0.02) {
        const n = noise(x / 330 + 3, y / 330) * 0.72 + noise(x / 95, y / 95) * 0.28, g = smooth(0.3, 0.9, des) * (1 - can); z += g * (smooth(0.605, 0.635, n) * 46 + smooth(0.69, 0.715, n) * 40 + smooth(0.52, 0.62, n) * 12);
        const r = 1 - abs(2 * noise((x + y * 0.5) / 120, (y - x * 0.4) / 58) - 1); z += des * (1 - can) * r * r * 5.5;
        if (can > 0.02) { const w = abs(noise(x / 640 + 5, y / 640 + 61) - 0.5) + (noise(x / 70, y / 70) - 0.5) * 0.03, h = 88 * smooth(0.055, 0.17, w), st = 21, q2 = h / st + (noise(x / 60, y / 60) - 0.5) * 0.4, f = floor(q2); z += can * (max(0, lerp(h, (f + smooth(0.52, 0.95, q2 - f)) * st, 0.85)) - 18); }
      }
      if (shore < 760) { const s = max(shore, 0); z = lerp(4.0 + (z - 4.0) * smooth(45, 720, s) * 0.9 + max(0, z - 4) * 0.1 * smooth(30, 200, s), z + (30 + 34 * noise(x / 700, y / 700 + 3)) * smooth(700, 80, s), cl); }
      if (z < 9) z = 3.6 + 5.4 * exp((z - 9) / 5.4);                                                    // nothing inland goes below the sea
      if (!dry && shore < 400) { shore += (noise(x / 170 + 9.1, y / 170 + 5.5) - 0.5) * lerp(50, 34, cl) + (noise(x / 26, y / 26) - 0.5) * min(12, 500 / band); if (shore < band) { const q = smooth(-0.55 * band, 0.45 * band, shore), out = max(0, -shore), rock = smooth(60, 30, band), low = -2.4 - min(16, out * 0.07) - rock * 2.5; z = lerp(low, z, q); if (rock > 0 && shore < -14) { const n = noise(x / 34 + 40, y / 34); z += rock * smooth(0.77, 0.86, n) * smooth(-14, -40, shore) * smooth(-330, -200, shore) * (18 + 22 * noise(x / 90, y / 90)); } } Q.shore = shore; }
      return z;
    };
    const zoneOf = (x, y, z) => { const c = feelClimate(x, y); return c[0] < 160 ? c[7] > 0.5 ? 'cliffs' : 'beach' : c[8] > 0.5 ? 'canyon' : c[2] > 0.5 ? 'desert' : c[1] > 0.30 ? z > 270 ? 'summit' : 'ledge' : c[6] > 0.5 ? 'plains' : c[5] > 0.42 ? 'valley' : 'hills'; };

    const zone = k => ({ k, name: KINDS[k] || '' }), zoneAt = s => { const i = floor(s / DS), r = runOf(i); if (!r) return zone('hills'); if (r.kind) { const e = r.l.run; return e ? e.zones[0] : zone('hills'); } return r.zones[min(r.nb - 1, (i - r.i0) >> 6)]; };

    /* ---- nodes of the runs ---- */
    let cap = 1 << 16; const CE = [0, 0.8, 2.2, 4, 6.5, 11], NC = CE.length, F = () => new Float32Array(cap), B8 = () => new Uint8Array(cap), empty = () => new Uint8Array(0), runs = new Set(), nodes = new Set();
    /* what only a road network has, beside what every track has (T) */
    const net = { seed, step, KINDS, CLASS, RJ, BK, CE, Q, runs, nodes, start: 0, cs: F(), fs: F(), vl: F(), vr: F(), bl: B8(), br: B8(), sd: B8(), ty8: B8(), cz: new Float32Array(cap * NC * 2) };          // cz: height of the ground beside the road, at the distances CE from its edge: left then right
    const T = { O: [0, 0], N: 1e9, ds: DS, length: 1e9, endless: true, def, rib: empty(), jn: empty(), near: empty(), loops: [], jumps: [], RB: [], names: [], line: newLine(), pace: none(),
      x: doubles(cap), y: doubles(cap), z: F(), k: F(), sm: F(), bank: F(), hw: F(), wl: F(), wr: F(), tx: F(), ty: F() };
    const vacant = n => { const L /*: (Run | Null)[] */ = []; for (let b = 0; b < n; b++) L.push(null); return L; }; let owner = vacant(cap / BK), done = new Uint8Array(cap / BK);                       // the run a block belongs to; whether its sides are known (1) and its rails (2)
    const take = n => {                                                                                  // n blocks in a row
      let r = 0; for (let b = 0; b < owner.length; b++) { r = owner[b] ? 0 : r + 1; if (r === n) return b - n + 1; }
      const more = (a, m) => { const b = new Float32Array(m); b.set(a); return b; }, far = a => { const b = doubles(cap); for (let i = 0; i < a.length; i++) b[i] = a[i]; return b; }, small = a => { const b = B8(); b.set(a); return b; }; owner = owner.concat(vacant(cap / BK)); cap *= 2;
      T.x = far(T.x); T.y = far(T.y); T.z = more(T.z, cap); T.k = more(T.k, cap); T.sm = more(T.sm, cap); T.bank = more(T.bank, cap); T.hw = more(T.hw, cap); T.wl = more(T.wl, cap); T.wr = more(T.wr, cap); T.tx = more(T.tx, cap); T.ty = more(T.ty, cap); net.cs = more(net.cs, cap); net.fs = more(net.fs, cap); net.vl = more(net.vl, cap); net.vr = more(net.vr, cap);
      net.bl = small(net.bl); net.br = small(net.br); net.sd = small(net.sd); net.ty8 = small(net.ty8); net.cz = more(net.cz, cap * NC * 2); const d = new Uint8Array(cap / BK); d.set(done); done = d; return take(n);
    };
    const cells = new Map(), CELL = 64;
    const runOf = i => owner[i >> 6] || null, run = i => { const r = owner[i >> 6]; if (!r) throw new Error(`no road at node ${i}`); return r; };          // the run a node belongs to
    /* P: list of x, y, z, bank, half width. kind 0 for a road, 1 for the corner of a junction */
    const addRun = (P, r /*: Run */) => {
      const n = P.length, nb = ceil(n / BK), b0 = take(nb); for (let b = 0; b < nb; b++) { owner[b0 + b] = r; done[b0 + b] = 0; } r.i0 = b0 * BK; r.i1 = r.i0 + n - 1; r.nb = nb; r.n = n;
      let x0 = 1e12, x1 = -1e12, y0 = 1e12, y1 = -1e12; for (let j = 0; j < n; j++) { const i = r.i0 + j, p = P[j]; T.x[i] = p[0]; T.y[i] = p[1]; T.z[i] = p[2]; T.bank[i] = p[3]; T.hw[i] = p[4]; net.ty8[i] = r.kind; x0 = min(x0, p[0]); x1 = max(x1, p[0]); y0 = min(y0, p[1]); y1 = max(y1, p[1]); } r.box = [x0, y0, x1, y1];
      for (let j = 0; j < n; j++) { const i = r.i0 + j, a = max(r.i0, i - 1), b = min(r.i1, i + 1); let x = T.x[b] - T.x[a], y = T.y[b] - T.y[a]; if (j === 0) [x, y] = r.t0; if (j === n - 1) [x, y] = r.t1; const l = hypot(x, y); T.tx[i] = x / l; T.ty[i] = y / l; }
      for (let j = 0; j < n; j++) { const i = r.i0 + j, a = max(r.i0, i - 1), b = min(r.i1, i + 1); T.k[i] = wrap(atan2(T.ty[b], T.tx[b]) - atan2(T.ty[a], T.tx[a])) / ((b - a) * DS); }
      for (let i = r.i0; i <= r.i1; i++) {
        let k = 0, c = 0; for (let j = max(r.i0, i - 7); j <= min(r.i1, i + 7); j++) { k += T.k[j]; c++; } T.sm[i] = k / c; const K = 1 / max(1e-4, abs(T.sm[i]), abs(T.k[i])), v = r.kind ? 1 : clamp((K * 0.86 - T.hw[i]) / 11, 0.3, 1); net.vl[i] = T.sm[i] > 0 ? v : 1; net.vr[i] = T.sm[i] < 0 ? v : 1;
        nat(T.x[i], T.y[i], 1); const coast = smooth(200, 60, Q.shore) * Q.cliff; net.cs[i] = clamp(0.40 + 1.25 * Q.mtn + 0.5 * Q.wood * (1 - Q.field) + coast * 1.2 + Q.can * 1.8, 0.35, 2.2); net.fs[i] = clamp(0.36 + 0.9 * Q.mtn + coast * 1.9 + Q.can * 0.6, 0.3, 2.3); net.sd[i] = Q.des > 0.5 || Q.shore < 75 && Q.cliff < 0.5 ? 1 : 0;
        if ((i - r.i0) % 3 === 0 || i === r.i1) { const c = key(floor(T.x[i] / CELL), floor(T.y[i] / CELL)); const L = cells.get(c); if (L) L.push(i); else cells.set(c, [i]); }
      }
      if (!r.kind) for (let q = 0; q < 6; q++) { for (let i = r.i0 + 1; i <= r.i1; i++) net.vl[i] = min(net.vl[i], net.vl[i - 1] + 0.12), net.vr[i] = min(net.vr[i], net.vr[i - 1] + 0.12); for (let i = r.i1 - 1; i >= r.i0; i--) net.vl[i] = min(net.vl[i], net.vl[i + 1] + 0.12), net.vr[i] = min(net.vr[i], net.vr[i + 1] + 0.12); }
      runs.add(r); return r;
    };
    const dropRun = r => { for (let j = 0; j < r.n; j += 1) { if (j % 3 && j !== r.n - 1) continue; const i = r.i0 + j, k = key(floor(T.x[i] / CELL), floor(T.y[i] / CELL)), L = cells.get(k); if (L) { const n = L.indexOf(i); if (n >= 0) L.splice(n, 1); if (!L.length) cells.delete(k); } } for (let b = 0; b < r.nb; b++) owner[(r.i0 >> 6) + b] = null; runs.delete(r); r.gone = true; };

    /* ---- sites and which of them are joined ---- */
    const sites = new Map(), H = (a, b, n) => hash(a * 31 + n * 7919, b * 37 - n * 104729);
    const site = (a, b) => {
      const k = key(a, b), had = sites.get(k); if (had !== undefined) return had; let best = 1e9, there /*: {x: Number, y: Number, gx: Number, gy: Number} | Null */ = null, s /*: Site | Null */ = null;
      for (let n = 0; n < 9; n++) { const x = (a + 0.5 + (H(a, b, n) - 0.5) * 0.46) * S, y = (b + 0.5 + (H(a, b, n + 40) - 0.5) * 0.46) * S, z = nat(x, y, 3), sh = Q.shore; if (sh < 48) continue; const gx = (nat(x + 45, y, 3) - nat(x - 45, y, 3)) / 90, gy = (nat(x, y + 45, 3) - nat(x, y - 45, 3)) / 90, w = hypot(gx, gy) * 160 + z * 0.10 - (sh < 140 ? 45 : sh < 220 ? 15 : 0); if (w < best) { best = w; there = { x, y, gx, gy }; } }
      const at = there; if (at) { const { x, y, gx, gy } = at; let z = 0; for (const [p, q] of [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]]) z += nat(x + p, y + q, 4, true) / 5; const g = hypot(gx, gy), f = g > 0.045 ? 0.045 / g : 1; s = { a, b, x, y, z: max(4.2, z), gx: gx * f, gy: gy * f, mtn: Q.mtn, des: Q.des, field: Q.field }; }
      sites.set(k, s); return s;
    };
    const links = new Map(), odd = n => ((n % 2) + 2) % 2;
    /* dir 0: to the next site along x, 1: along y. Every second line of the grid is a main road */
    const able = new Map(), could = (a, b, dir) => {                                                     // null: no road can go here. wish: whether chance wants one
      const k = key(a, b) * 2 + dir, had = able.get(k); if (had !== undefined) return had; if (able.size > 20000) able.clear(); let l /*: Link | Null */ = null; const A = site(a, b), B = dir ? site(a, b + 1) : site(a + 1, b);
      if (A && B) {
        const main = !odd(dir ? a : b), L = hypot(B.x - A.x, B.y - A.y), h = H(a, b, 77 + dir); let wet = 0; for (let n = 1; n < 10; n++) { nat(lerp(A.x, B.x, n / 10), lerp(A.y, B.y, n / 10), 1); if (Q.shore < 0) wet++; }
        const steep = abs(B.z - A.z) / L, m = (A.mtn + B.mtn) / 2; if (wet <= 2 && steep < 0.125) { const g = H(a, b, 81 + dir); l = { a, b, dir, A, B, L, wish: h < (main ? 0.94 : 0.66 - 0.28 * m), cls: main ? 0 : g < 0.26 + 0.3 * A.des ? 2 : 1, salt: floor(H(a, b, 85 + dir) * 1e9), run: null }; }
      }
      able.set(k, l); return l;
    };
    const wished = (a, b) => [could(a, b, 0), could(a, b, 1), could(a - 1, b, 0), could(a, b - 1, 1)].reduce((n, l) => n + (l && l.wish ? 1 : 0), 0);
    const link = (a, b, dir) => {                                                                        // a road that chance left out is made after all if a site would be left at a dead end
      const k = key(a, b) * 2 + dir, had = links.get(k); if (had !== undefined) return had; const c = could(a, b, dir), l /*: Link | Null */ = c ? c.wish || wished(a, b) < 2 || wished(dir ? a : a + 1, dir ? b + 1 : b) < 2 ? { ...c, run: null } : null : null; links.set(k, l); return l;
    };
    /* The roads that meet at a site and the ways they leave it. Two roads opposite each other run straight through. */
    const junctions = new Map(), mid2 = (p, q) => atan2(sin(p) + sin(q), cos(p) + cos(q)), LO = 65 * PI / 180;
    const NAMES = [['Ash', 'Bram', 'Cold', 'Dun', 'Elm', 'Fern', 'Gold', 'Hazel', 'Iron', 'Kings', 'Lark', 'Mill', 'North', 'Oak', 'Raven', 'Stone', 'Thorn', 'White', 'Wind', 'Wolf'], ['bridge', 'by', 'combe', 'dale', 'field', 'ford', 'ham', 'holt', 'ley', 'mere', 'moor', 'stead', 'stow', 'ton', 'wick', 'worth'], ['San Tomás', 'El Paso', 'Agua Fría', 'Red Rock', 'Dry Wells', 'Palo Alto', 'Mesa Verde', 'Coyote', 'Salina', 'Dos Cabezas'], ['Head', 'Bay', 'Cove', 'Point', 'Sands', 'Haven']];
    const node = (a, b) => {
      const k = key(a, b), had = junctions.get(k); if (had !== undefined) return had; const s = site(a, b), J /*: Junction | Null */ = s ? meet(a, b, s) : null; junctions.set(k, J); return J;
    };
    const meet = (a, b, s) => {
      const L = [link(a, b, 0), link(a, b, 1), link(a - 1, b, 0), link(a, b - 1, 1)], arms /*: Arm[] */ = [], way = L.map((l, n) => { if (!l) return 0; const o = n < 2 ? l.B : l.A; return atan2(o.y - s.y, o.x - s.x); });
      L.forEach((l, n) => { if (l) arms.push({ l, end: n < 2 ? 0 : 1, q: n, th: way[n], hw: CLASS[l.cls].hw, to: n < 2 ? l.B : l.A, c: 1, s: 0, over: null, first: false, way: null, old: false }); });
      const line = (p, q) => { const t = mid2(p.th, q.th + PI); p.th = t; q.th = t + PI; p.hw = q.hw = max(p.hw, q.hw); p.over = q; q.over = p; };
      const J /*: Junction */ = { a, b, x: s.x, y: s.y, z: s.z, gx: s.gx, gy: s.gy, arms, corners: [], main: [], name: '', built: false, n: arms.length, dirt: arms.length > 0 && arms.every(q => q.l.cls === 2), kind: arms.length > 2 ? 'junction' : arms.length === 2 ? 'joint' : 'end', id: key(a, b) };
      if (arms.length === 2) line(arms[0], arms[1]); else if (arms.length > 2) {
        const along = arms.filter(r => r.q % 2 === 0), across = arms.filter(r => r.q % 2 === 1), f = along.length === 2 ? along : across, o = f === along ? across : along, r = o[0]; line(f[0], f[1]); if (o.length === 2) line(r, o[1]);
        { const d = wrap(r.th - f[0].th), e = sign(d || 1) * clamp(abs(d), LO, PI - LO); r.th = f[0].th + e; const q = r.over; if (q) q.th = r.th + PI; }
        J.main = f; for (const r of arms) r.first = f.includes(r);                                    // the others give way
      }
      for (const r of arms) { r.th = wrap(r.th); r.c = cos(r.th); r.s = sin(r.th); } arms.sort((p, q) => p.th - q.th);
      nat(s.x, s.y, 1); const h = n => H(a, b, 200 + n), sea = Q.shore < 230; J.name = s.des > 0.5 ? NAMES[2][floor(h(1) * 10)] : NAMES[0][floor(h(1) * 20)] + (sea ? ' ' + NAMES[3][floor(h(2) * 6)] : NAMES[1][floor(h(2) * 16)]);
      return J;
    };
    const sure = (a, b) => { const J = node(a, b); if (!J) throw new Error(`no site at ${a}, ${b}`); return J; }, armOf = (J, l) => { const r = J.arms.find(r => r.l === l); if (!r) throw new Error('a road that is not at its junction'); return r; };
    const plane = (J, x, y) => J.z + J.gx * (x - J.x) + J.gy * (y - J.y);

    /* ---- the corners of a junction: the curve its tarmac ends in between one road and the next, with land on its left ---- */
    const pads = J => {
      if (J.built) return; J.built = true; if (J.kind === 'joint') return; const A = J.arms, list = J.kind === 'end' ? [[A[0], A[0]]] : A.map((p, n) => [p, A[(n + 1) % A.length]]);
      for (const [p, q] of list) {                                                                      // from q's road round into p's, so that the land between is on the left
        const P = [], step = 0.25, go = (x, y) => P.push([x, y]);
        if (p === q) {                                                                                // a dead end widens to a circle for turning
          const w = p.hw + FR, al = sqrt((CR + FR) ** 2 - w * w), aC = atan2(w, al), e = CR - HW; for (let s = RJ; s > al; s -= step) go(s, p.hw - HW);
          const R = FR + HW; for (let t = -PI / 2; t > -PI + aC; t -= step / R) go(al + cos(t) * R, w + sin(t) * R); for (let t = aC; t < 2 * PI - aC; t += step / e) go(cos(t) * e, sin(t) * e); for (let t = PI - aC; t > PI / 2 - 0.001 - 0; t -= step / R) if (t <= PI - aC) go(al + cos(t) * R, -w + sin(t) * R); for (let s = al; s <= RJ; s += step) go(s, -(p.hw - HW)); go(RJ, -(p.hw - HW));
          for (const g of P) { const x = g[0], y = -g[1]; g[0] = J.x + p.c * x - p.s * y; g[1] = J.y + p.s * x + p.c * y; }
        } else {
          const nx = -p.s, ny = p.c, mx = q.s, my = -q.c, d = nx * my - ny * mx, hp = p.hw - HW, hq = q.hw - HW, put = (r, al, lat) => go(J.x + r.c * al + lat * (r === p ? nx : mx), J.y + r.s * al + lat * (r === p ? ny : my));
          if (abs(d) < 0.02) { for (let s = RJ; s > 0; s -= step) put(q, s, hq); for (let s = 0; s < RJ; s += step) put(p, s, hp); }
          else { const u = p.hw + FR, w = q.hw + FR, cx = (u * my - w * ny) / d, cy = (w * nx - u * mx) / d, tp = p.c * cx + p.s * cy, tq = q.c * cx + q.s * cy, R = FR + HW; for (let s = RJ; s > tq; s -= step) put(q, s, hq); let a0 = atan2(-my, -mx), a1 = atan2(-ny, -nx), da = wrap(a1 - a0); for (let t = 0; t < 1; t += step / (abs(da) * R)) go(J.x + cx + cos(a0 + da * t) * R, J.y + cy + sin(a0 + da * t) * R); for (let s = tp; s < RJ; s += step) put(p, s, hp); }
          put(p, RJ, hp);
        }
        const pts = resample(P, 2), corner /*: Run */ = { kind: 1, l: p.l, JA: J, JB: J, ra: p, rb: q, cls: J.dirt ? 2 : 0, salt: 7, t0: [-q.c, -q.s], t1: [p.c, p.s], ea: 0, eb: 0, i0: 0, i1: 0, n: 0, nb: 0, box: [], zones: [], gone: false };
        const N = pts.map((g, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]); return [g[0], g[1], plane(J, g[0], g[1]), (-(b[1] - a[1]) * J.gx + (b[0] - a[0]) * J.gy) / l, HW]; }); addRun(N, corner); J.corners.push(corner);
      }
    };
    const resample = (P, ds) => { const acc = [0]; for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = acc[acc.length - 1], n = max(2, round(L / ds)), out = []; let j = 0; for (let i = 0; i <= n; i++) { const s = L * i / n; while (j < P.length - 2 && acc[j + 1] < s) j++; const u = clamp((s - acc[j]) / max(1e-9, acc[j + 1] - acc[j]), 0, 1); out.push([lerp(P[j][0], P[j + 1][0], u), lerp(P[j][1], P[j + 1][1], u)]); } return out; };

    /* ---- finding a way over the land ---- */
    const ground32 = new Map(), survey = (i, j) => { const k = key(i, j), had = ground32.get(k); if (had) return had;
      if (ground32.size > 60000) ground32.clear(); const x = i * G, y = j * G, h = nat(x, y, 4, true), sh = Q.shore, cl = Q.cliff, wig = 2.7 * (1 - 0.75 * Q.field) * (1 - 0.45 * Q.des), sx = (nat(x + 14, y, 4, true) - h) / 14, sy = (nat(x, y + 14, 4, true) - h) / 14;
      let w = 0.75 + wig * smooth(0.38, 0.66, noise(x / 190 + 7, y / 190)); w *= 1 + (hypot(sx, sy) / 0.6) ** 2; if (sh < 14) w *= 30; else if (sh < 34) w *= 2.2; else if (sh < (cl > 0.5 ? 90 : 130)) w *= 0.5; const v = [h, w]; ground32.set(k, v); return v; };
    const DIR = [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [-1, 2], [-1, 1], [-2, 1], [-1, 0], [-2, -1], [-1, -1], [-1, -2], [0, -1], [1, -2], [1, -1], [2, -1]], DL = DIR.map(d => hypot(...d) * G), TURN = [0, 5, 20, 46, 80];
    const compass = (c, s) => (round(atan2(s, c) / (PI / 8)) + 16) % 16;
    const crosses = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) <= 0 && o(c, d, a) * o(c, d, b) <= 0; };
    function* wayOver(l, ra, rb, soft = 1) {
      const { A, B } = l, ta = [A.x + ra.c * 48, A.y + ra.s * 48], tb = [B.x + rb.c * 48, B.y + rb.s * 48], ia = [round(ta[0] / G), round(ta[1] / G)], ib = [round(tb[0] / G), round(tb[1] / G)];
      const mid = (p, q) => { let x = 0, y = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const s = site(p + i, q + j), f = 0.5; x += (s ? s.x : (p + i + f) * S) / 4; y += (s ? s.y : (q + j + f) * S) / 4; } return [x, y]; }, C1 = l.dir ? mid(l.a, l.b) : mid(l.a, l.b - 1), C2 = l.dir ? mid(l.a - 1, l.b) : mid(l.a, l.b), poly = [[A.x, A.y], C1, [B.x, B.y], C2];
      const clear = ra.over && rb.over ? 118 : 100, ends = [{ J: A, q: ra }, { J: B, q: rb }], inside = (x, y) => { for (const { J, q } of ends) { const p = x - J.x, w = y - J.y, d = hypot(p, w); if (d < 120 && p * q.c + w * q.s < 58) return false; if (d < clear) return true; }/* leave the junction behind before turning */ for (let n = 0; n < 4; n++) { const p = poly[n], q = poly[(n + 1) % 4], ex = q[0] - p[0], ey = q[1] - p[1]; if ((ex * (y - p[1]) - ey * (x - p[0])) / hypot(ex, ey) < 30) return false; } return true; };
      const xs = [...poly.map(p => p[0]), ta[0], tb[0]], ys = [...poly.map(p => p[1]), ta[1], tb[1]], i0 = floor(min(...xs) / G) - 2, j0 = floor(min(...ys) / G) - 2, W = ceil(max(...xs) / G) + 3 - i0, Hh = ceil(max(...ys) / G) + 3 - j0, hh = new Float32Array(W * Hh), ww = new Float32Array(W * Hh);
      for (let j = 0; j < Hh; j++) { for (let i = 0; i < W; i++) { if (!inside((i0 + i) * G, (j0 + j) * G) && !(i0 + i === ia[0] && j0 + j === ia[1]) && !(i0 + i === ib[0] && j0 + j === ib[1])) { ww[j * W + i] = 0; continue; } const v = survey(i0 + i, j0 + j); hh[j * W + i] = v[0]; ww[j * W + i] = v[1]; } if (j % 3 === 2) yield; }
      const N = W * Hh * 16, cost = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), st = (ia[1] - j0) * W + ia[0] - i0, en = (ib[1] - j0) * W + ib[0] - i0, d0 = compass(ra.c, ra.s), d1 = compass(-rb.c, -rb.s);
      const heap = [], pri = []; const push = (n, p) => { let i = heap.length; heap.push(n); pri.push(p); while (i) { const q = (i - 1) >> 1; if (pri[q] <= p) break; heap[i] = heap[q]; pri[i] = pri[q]; i = q; } heap[i] = n; pri[i] = p; }, pop = () => { const r = heap[0], L = heap.length - 1, n = heap[L], p = pri[L]; heap.pop(); pri.pop(); if (L) { let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= L) break; if (c + 1 < L && pri[c + 1] < pri[c]) c++; if (pri[c] >= p) break; heap[i] = heap[c]; pri[i] = pri[c]; i = c; } heap[i] = n; pri[i] = p; } return r; };
      const ex = ib[0] - i0, ey = ib[1] - j0, rest = c => hypot(c % W - ex, floor(c / W) - ey) * G * 0.42; cost[st * 16 + d0] = 0; push(st * 16 + d0, rest(st)); let goal = -1, n = 0; const shut = new Uint8Array(N);
      while (heap.length) {
        const u = pop(); if (shut[u]) continue; shut[u] = 1; const c = u >> 4, d = u & 15; if (c === en) { goal = u; break; } if (++n % 260 === 0) yield; const i = c % W, j = (c - i) / W;
        const lim = c === st ? 2 : 4; for (let t = -lim; t <= lim; t++) { const e = (d + t + 16) & 15, p = i + DIR[e][0], q = j + DIR[e][1]; if (p < 0 || q < 0 || p >= W || q >= Hh) continue; const v = q * W + p; if (!ww[v]) continue; let extra = 0; if (v === en) { let o = abs(e - d1); o = min(o, 16 - o); if (o > 2) continue; extra = TURN[o]; } const k = v * 16 + e; if (shut[k]) continue; const g = abs(hh[v] - hh[c]) / DL[e], x = max(0, g - 0.03) / (0.036 * soft), f = cost[u] + DL[e] * (ww[c] + ww[v]) * 0.5 * (1 + x * x) + TURN[abs(t)] + extra; if (f < cost[k]) { cost[k] = f; from[k] = u; push(k, f + rest(v)); } }
      }
      const way = []; for (let u = goal; u >= 0; u = from[u]) { const c = u >> 4; way.push([(i0 + c % W) * G, (j0 + floor(c / W)) * G]); } way.reverse(); if (soft < 9) for (let p = 0; p < way.length - 3; p++) for (let q = p + 3; q < way.length - 1; q++) if (crosses(way[p], way[p + 1], way[q], way[q + 1]) || hypot(way[p][0] - way[q][0], way[p][1] - way[q][1]) < 34) return yield* wayOver(l, ra, rb, soft * 1.5);      // a road that meets itself: try again with less fear of gradients
      return way.slice(1, -1).filter(p => hypot(p[0] - ta[0], p[1] - ta[1]) > 36 && hypot(p[0] - tb[0], p[1] - tb[1]) > 36);
    }
    /* the points a road goes by become a smooth curve, and the land along it a profile no steeper than cars can use */
    function* lay(l) {
      const JA = sure(l.a, l.b), JB = l.dir ? sure(l.a, l.b + 1) : sure(l.a + 1, l.b), ra = armOf(JA, l), rb = armOf(JB, l), way = yield* wayOver(l, ra, rb), C = [];
      for (let n = -1; n < 5; n++) C.push([JA.x + ra.c * 12 * n, JA.y + ra.s * 12 * n]); C.push(...way); for (let n = 4; n > -2; n--) C.push([JB.x + rb.c * 12 * n, JB.y + rb.s * 12 * n]);
      const P = []; for (let n = 0; n < C.length - 3; n++) for (let q = 0; q < 14; q++) { const t = q / 14, a = (1 - t) ** 3 / 6, b = (3 * t ** 3 - 6 * t * t + 4) / 6, c = (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, d = t ** 3 / 6; P.push([0, 1].map(k => C[n][k] * a + C[n + 1][k] * b + C[n + 2][k] * c + C[n + 3][k] * d)); } P.push([JB.x, JB.y]);
      let R = resample(P, DS); const n = R.length, keep = 17;
      for (let it = 0; it < 90; it++) {
        const W = new Float32Array(n); let tight = false; for (let i = keep; i < n - keep; i++) { const a = R[i - 2], b = R[i], c = R[i + 2], k = abs(wrap(atan2(c[1] - b[1], c[0] - b[0]) - atan2(b[1] - a[1], b[0] - a[0]))) / (2 * DS); if (k > 1 / 14.5) { tight = true; for (let j = max(keep, i - 9); j <= min(n - keep - 1, i + 9); j++) W[j] = max(W[j], 0.5 + 0.5 * cos((j - i) / 10 * PI)); } }
        if (!tight) break; R = R.map((p, j) => W[j] ? [0, 1].map(q => lerp(p[q], (R[j - 2][q] + R[j - 1][q] + R[j + 1][q] + R[j + 2][q]) / 4, 0.7 * W[j] * min(1, (j - keep + 1) / 6, (n - keep - j) / 6))) : p); if (it % 8 === 7) yield;
      }      // open bends that came out too tight
      R = resample(R, DS); const N = R.length, z = new Float64Array(N), L = (N - 1) * DS, ga = JA.gx * ra.c + JA.gy * ra.s, gb = JB.gx * rb.c + JB.gy * rb.s, g = max(0.092, abs(JB.z + gb * RJ - JA.z - ga * RJ) / (L - 2 * RJ) * 1.12); yield;
      for (let i = 0; i < N; i++) { if (i % 3 === 0 || i === N - 1) { z[i] = max(4.2, nat(R[i][0], R[i][1], 4, true)); for (let j = i - 1, a = i - (i % 3 || 3); j > a && a >= 0; j--) z[j] = lerp(z[a], z[i], (j - a) / (i - a)); } if (i % 200 === 199) yield; }
      const pa = JA.z + ga * RJ, pb = JB.z + gb * RJ; for (let i = 0; i < N; i++) { const a = i * DS, b = L - a; z[i] = a <= RJ ? JA.z + ga * a : b <= RJ ? JB.z + gb * b : clamp(z[i], max(pa - g * (a - RJ), pb - g * (b - RJ)), min(pa + g * (a - RJ), pb + g * (b - RJ))); } const hi = z.slice(), lo = z.slice(), q = g * DS;
      for (let i = 1; i < N; i++) { hi[i] = min(hi[i], hi[i - 1] + q); lo[i] = max(lo[i], lo[i - 1] - q); } for (let i = N - 2; i >= 0; i--) { hi[i] = min(hi[i], hi[i + 1] + q); lo[i] = max(lo[i], lo[i + 1] - q); } for (let i = 0; i < N; i++) z[i] = (hi[i] + lo[i]) / 2; yield;
      const pre = i => i < 0 ? JA.z - ga * -i * DS : i >= N ? JB.z - gb * (i - N + 1) * DS : z[i], KR = 26, zs = new Float64Array(N); { const KW = []; let sum = 0; for (let j = -KR; j <= KR; j++) { const w = 1 + cos(j / (KR + 1) * PI); KW.push(w); sum += w; } for (let i = 0; i < N; i++) { let v = 0; for (let j = -KR; j <= KR; j++) v += pre(i + j) * KW[j + KR]; zs[i] = v / sum; } } yield;
      const hw = CLASS[l.cls].hw, sm = i => { let k = 0, c = 0; for (let j = max(3, i - 11); j <= min(N - 4, i + 11); j += 2) { const a = R[j - 3], b = R[j], d = R[j + 3]; k += wrap(atan2(d[1] - b[1], d[0] - b[0]) - atan2(b[1] - a[1], b[0] - a[0])) / 6; c++; } return c ? k / c : 0; };
      const pts = R.map((p, i) => { const a = i * DS, b = L - a, e = min(a, b), J = a < b ? JA : JB, r = a < b ? ra : rb, w = smooth(RJ, RJ + 78, e), wz = smooth(RJ, RJ + 44, e), ax = J === JA ? 1 : -1, across = (-r.s * J.gx + r.c * J.gy) * ax, bk = clamp(-sm(i) * 4.6, -0.065, 0.065); return [p[0], p[1], lerp(plane(J, p[0], p[1]), zs[i], wz), lerp(across, bk, w), lerp(r.hw, hw, smooth(RJ + 6, RJ + 50, e))]; });
      for (let it = 0; it < 3; it++) { const Z = pts.map(p => p[2]); for (let i = 17; i < N - 17; i++) { let v = 0, c = 0; for (let j = -8; j <= 8; j++) { const w = 9 - abs(j); v += w * Z[i + j]; c += w; } pts[i][2] = lerp(Z[i], v / c, smooth(RJ, RJ + 16, min(i, N - 1 - i) * DS)); } }        // no sudden dips where the road meets a junction
      const road /*: Run */ = { kind: 0, l, JA, JB, ra, rb, cls: l.cls, salt: l.salt, t0: [ra.c, ra.s], t1: [-rb.c, -rb.s], ea: JA.kind === 'joint' ? 0 : RJ / DS, eb: JB.kind === 'joint' ? 0 : RJ / DS, i0: 0, i1: 0, n: 0, nb: 0, box: [], zones: [], gone: false }; addRun(pts, road); for (let b = 0; b < road.nb; b++) { const i = min(road.i1, road.i0 + b * BK + 32); road.zones.push(zone(zoneOf(T.x[i], T.y[i], T.z[i]))); } l.run = road;
    }

    /* ---- squares: made when something needs them, dropped when they are far behind ---- */
    const squares = new Map();
    function* plan(a, b) { const J = node(a, b); for (const d of [0, 1]) { const l = link(a, b, d); if (l && !l.run) yield* lay(l); } if (J && J.n) { pads(J); nodes.add(J); } const q = squares.get(key(a, b)); if (q) q.ready = true; }
    const square = (a, b) => { const k = key(a, b), had = squares.get(k); if (had) return had; const q = { a, b, ready: false, gen: plan(a, b) }; squares.set(k, q); return q; };
    const box = (x0, y0, x1, y1) => [floor((x0 - 70) / S - 0.5) - 0, floor((y0 - 70) / S - 0.5) - 0, floor((x1 + 70) / S + 0.3), floor((y1 + 70) / S + 0.3)];
    const missing = (x0, y0, x1, y1) => { const [a0, b0, a1, b1] = box(x0, y0, x1, y1), out = []; for (let a = a0 - 1; a <= a1; a++) for (let b = b0 - 1; b <= b1; b++) { const q = square(a, b); if (!q.ready) out.push(q); } return out; };
    /* every road that touches this part of the map: a little at a time, or at once */
    function* prepare(x0, y0, x1, y1) { for (const q of missing(x0, y0, x1, y1)) while (!q.ready) { q.gen.next(); yield; } }
    const ready = (x0, y0, x1, y1) => missing(x0, y0, x1, y1).length === 0;
    const ensure = (x, y, r = 150) => { let n = 0; for (const q of missing(x - r, y - r, x + r, y + r)) { while (!q.ready) q.gen.next(); n++; } return n; };
    const sweep = (x, y, far = 6500) => { let n = 0; for (const [k, q] of squares) { if (!q.ready || hypot((q.a + 0.5) * S - x, (q.b + 0.5) * S - y) < far) continue; for (const d of [0, 1]) { const l = link(q.a, q.b, d), r = l ? l.run : null; if (l && r) { dropRun(r); l.run = null; } } const J = node(q.a, q.b); if (J) { for (const r of J.corners) dropRun(r); J.corners = []; J.built = false; nodes.delete(J); } squares.delete(k); n++; } return n; };

    /* ---- the roads cut into the land ----
       cell: spacing of the mesh this height is for. A coarse mesh gets a wider bench for the road, so that it never covers it. Very coarse ones leave the roads out. */
    const slope = i => { const r = run(i), a = max(r.i0, i - 1), b = min(r.i1, i + 1); return (T.z[b] - T.z[a]) / ((b - a) * DS); };
    /* Cuttings as broken rock: buttresses and gullies along the wall, and steps of harder and softer beds up it. Nothing within a few metres of the road changes. */
    const outcrop = (x, y) => smooth(0.45, 0.60, noise(x / 44 + 21, y / 44 + 6) * 0.62 + noise(x / 13 + 8, y / 13) * 0.38), craggy = (x, y) => { const w = noise(x / 60 + 5, y / 60) * 14, a = 1 - abs(2 * noise((x + w) / 21 + 3, (y - w) / 21) - 1), b = 1 - abs(2 * noise((x - w) / 47 + 13, (y + w) / 47 + 9) - 1); return [a * .45 + b * .55 - .52, noise(x / 85 + 2, y / 85 + 44), noise(x / 17, y / 17 + 3), outcrop(x, y)]; };
    const crag = (n, q, cs, b2) => {
      /* gentle at the foot, like a heap of what has come down, and steeper with height, so that a wall never stands right over the road */
      const foot = 3 + n[1] * 5, hi = max(0, q - 15), w0 = smooth(0.7, 1.2, cs); if (w0) { const run = 0.34 * min(q, foot) + cs * 0.66 * max(0, q - foot) + hi * hi * 0.041; b2 = lerp(b2, run - q * cs, w0); }
      const base = q * cs + b2; const k = smooth(0.55, 1.1, cs) * (0.30 + 0.70 * n[3]); if (!k) return base; const v = max(0, base + n[0] * 30 * smooth(foot, foot + 16, q) * k * min(1.1, cs)), st = 11 + n[1] * 12, t = v / st + n[2] * .55, f = floor(t), u = t - f, e = (f + smooth(.42, .95, u) - n[2] * .55) * st; return lerp(v, max(0, e), .9 * k * smooth(2, 8, v)); };
    const land = (x, y, cell = 0, oct = 6) => {
      let z = nat(x, y, oct), up = 1e9, lo = -1e9, e = 999, zr = 0, cn = false; Q.e = 999; Q.corner = false; if (cell > 40) return z; const nn = oct > 4 ? craggy(x, y) : null, a = floor(x / CELL), b = floor(y / CELL), wide = min(cell * 1.35, 42), e0 = max(2.2, cell > 8 ? wide : 2.2);
      for (let p = a - 1; p <= a + 1; p++) for (let q = b - 1; q <= b + 1; q++) {
        const L = cells.get(key(p, q)); if (!L) continue;
        for (let n = 0; n < L.length; n++) { const i = L[n], dx = x - T.x[i], dy = y - T.y[i], al = dx * T.tx[i] + dy * T.ty[i]; if (al > 90 || al < -90) continue; const s = dy * T.tx[i] - dx * T.ty[i], g = (abs(al) < 3.2 ? abs(s) : hypot(s, abs(al) - 3.2)) - T.hw[i], h = T.z[i] + slope(i) * clamp(al, -3.2, 3.2) + (g < 3 ? T.bank[i] * clamp(s, -T.hw[i], T.hw[i]) : 0), q2 = max(0, g - e0), b2 = q2 * q2 * 0.012; if (g < e) { e = g; zr = h; cn = net.ty8[i] === 1; } const c = h + (nn ? crag(nn, q2, net.cs[i], b2) : q2 * net.cs[i] + b2), f = h - q2 * net.fs[i] - b2; if (c < up) up = c; if (f > lo) lo = f; }
      }
      if (up < 1e8) { if (lo > up) z = e < e0 ? zr : (lo + up) / 2; else z = clamp(z, lo, up); if (cell) { const deep = cell > 8 ? 0.6 + cell * 0.05 : 1.9; z -= deep * (1 - smooth(cell > 8 ? wide * 0.8 : 2.6, cell > 8 ? wide + 4 : 2.6 + cell, e)); } }
      Q.e = e; Q.zr = zr; Q.corner = cn; return z;
    };
    /* roughly how far the nearest road is, up to 200 m */
    const roadDist = (x, y) => { const a = floor(x / CELL), b = floor(y / CELL); let d = 4e4; for (let p = a - 3; p <= a + 3; p++) for (let q = b - 3; q <= b + 3; q++) { const L = cells.get(key(p, q)); if (L) for (let n = 0; n < L.length; n += 3) { const i = L[n], r = (x - T.x[i]) ** 2 + (y - T.y[i]) ** 2; if (r < d) d = r; } } return sqrt(d); };

    /* Ground beside the road, and where it needs a rail (a drop) or meets rock (a cutting) */
    const sides = b => { if (done[b]) return; done[b] = 1; const a = b * BK, r = run(a), z = min(r.i1, a + BK - 1); for (let i = a; i <= z; i++) for (let s = 0; s < 2; s++) for (let c = 0; c < NC; c++) { const h = T.hw[i], d = (s ? -1 : 1) * (h + CE[c] * (s ? net.vr[i] : net.vl[i])); net.cz[(i * 2 + s) * NC + c] = c < 3 ? T.z[i] + T.bank[i] * clamp(d, -h - 0.8, h + 0.8) - [0, 0.03, 0.14][c] : r.kind && s ? T.z[i] - 0.3 : land(T.x[i] - T.ty[i] * d, T.y[i] + T.tx[i] * d) - (c === NC - 1 ? 0.25 : 0.05); } };
    const raw = (i, s) => { const c = (i * 2 + s) * NC, z = net.cz[c]; return net.cz[c + NC - 1] - z < -3.2 && net.cz[c + 4] - z < -1.3 ? 1 : net.cz[c + 3] - z > 1.25 ? 2 : 0; };
    const detail = i => {
      const b = i >> 6; if (done[b] === 2) return; ensure(T.x[i], T.y[i], 230); const r = run(i), b0 = r.i0 >> 6; for (const n of [b - 1, b, b + 1]) if (n >= b0 && n < b0 + r.nb) sides(n); const z = min(r.i1, b * BK + BK - 1);
      for (let i = b * BK; i <= z; i++) for (let s = 0; s < 2; s++) { let f = 0; if (!r.kind && i - r.i0 >= r.ea && r.i1 - i >= r.eb) { f = raw(i, s); if (!f) for (let j = -7; j <= 7 && !f; j++) { const q = clamp(i + j, r.i0, r.i1); if (raw(q, s) === 1) f = 1; } } (s ? net.br : net.bl)[i] = f; (s ? T.wr : T.wl)[i] = T.hw[i] + (f === 1 ? 1.55 : f === 2 ? 2.7 : 5); }
      done[b] = 2;
    };
    const goes = r => r.end ? sure(r.l.a, r.l.b) : r.l.dir ? sure(r.l.a, r.l.b + 1) : sure(r.l.a + 1, r.l.b);                 // the site a road leads to

    /* ---- where a point is: the run it belongs to, how far along and how far to the left ---- */
    let hint = new Int32Array(15).fill(-1); const loc = spot();
    const nearest = (x, y) => {
      let b = 1e12, i = -1; const p0 = floor(x / CELL), q0 = floor(y / CELL);
      for (let ring = 1; ring < 40 && i < 0; ring = ring < 3 ? ring + 2 : ring * 2) for (let p = p0 - ring; p <= p0 + ring; p++) for (let q = q0 - ring; q <= q0 + ring; q++) { const L = cells.get(key(p, q)); if (L) for (let n = 0; n < L.length; n++) { const j = L[n]; if (net.ty8[j]) continue; const r = (x - T.x[j]) ** 2 + (y - T.y[j]) ** 2; if (r < b) { b = r; i = j; } } }
      return i;
    };
    const walk = (x, y, i) => { const r = run(i); for (let k = 0; k < 40; k++) { const a = (x - T.x[i]) * T.tx[i] + (y - T.y[i]) * T.ty[i]; if (a > DS * 1.001 && i < r.i1 - 1) i = min(r.i1 - 1, i + max(1, min(12, floor(a / DS * 0.7)))); else if (a < 0 && i > r.i0) i = max(r.i0, i - max(1, min(12, floor(-a / DS * 0.7)))); else break; } return i; };
    /* at a junction: on one of its roads, or on the corner between two of them */
    const inJunction = (J, x, y, i) => {
      const rx = x - J.x, ry = y - J.y; let b = 1e9, on /*: Arm | Null */ = null, best = 1e9, by /*: Run | Null */ = null;
      for (const r of J.arms) { const al = rx * r.c + ry * r.s, lat = abs(ry * r.c - rx * r.s); if (al < 0) continue; if ((lat < r.hw || al > RJ) && lat - r.hw < b && al < RJ + 30) { b = lat - r.hw; on = lat >= r.hw && al <= RJ ? null : r; } }
      const R = on;
      if (R && (b < 0 || hypot(rx, ry) > RJ + 16)) { const r = R.l.run; if (!r) return i; const al = min(rx * R.c + ry * R.s, 60) / DS; return walk(x, y, clamp(R.end ? r.i1 - 1 - floor(al) : r.i0 + floor(al), r.i0, r.i1 - 1)); }
      const an = atan2(ry, rx), turn = a => ((a % (2 * PI)) + 2 * PI) % (2 * PI); let k = i; for (const r of J.corners) if (r.ra === r.rb || turn(an - r.ra.th) < turn(r.rb.th - r.ra.th)) for (let j = r.i0; j < r.i1; j++) { const d = (x - T.x[j]) ** 2 + (y - T.y[j]) ** 2; if (d < best) { best = d; k = j; by = r; } }
      const C = by; if (R && C && hypot(x - T.x[k], y - T.y[k]) - HW > b + 0.5) { const r = R.l.run, al = (rx * R.c + ry * R.s) / DS; if (r) return walk(x, y, clamp(R.end ? r.i1 - 1 - floor(al) : r.i0 + floor(al), r.i0, r.i1 - 1)); }
      if (C) { const a = (x - T.x[k]) * T.tx[k] + (y - T.y[k]) * T.ty[k]; if (a < 0 && k > C.i0) k--; } return k;
    };
    const junctionAt = (i, x, y) => { const r = runOf(i); if (!r) return null; if (r.kind) return hypot(x - r.JA.x, y - r.JA.y) < 62 ? r.JA : null; const J = i - r.i0 < r.i1 - i ? r.JA : r.JB; return J.kind !== 'joint' && (x - J.x) ** 2 + (y - J.y) ** 2 < 2500 ? J : null; };
    /** function locate(x: Number, y: Number, slot: Number, out: Spot, z?: Number | Undefined) => Spot */
    const locate = (x, y, slot, out, z) => {
      let i = hint[slot]; const had = i >= 0 ? runOf(i) : null, at = had && had.kind ? junctionAt(i, x, y) : null, r = had && had.kind && !at ? null : had;
      if (!at) { if (r) i = walk(x, y, i); let d = 0; if (r) d = (y - T.y[i]) * T.tx[i] - (x - T.x[i]) * T.ty[i]; if (!r || abs(d) > T.hw[i] + 5 || (x - T.x[i]) ** 2 + (y - T.y[i]) ** 2 > d * d + 25) { let n = nearest(x, y); if (n < 0) { ensure(x, y, 900); n = nearest(x, y); } if (n >= 0) i = walk(x, y, n); else if (i < 0) i = floor(net.start / DS); } }
      const J = at || junctionAt(i, x, y);
      if (J && J.built) i = inJunction(J, x, y, i); else { const q = run(i), a = (x - T.x[i]) * T.tx[i] + (y - T.y[i]) * T.ty[i], arm = q.kind ? null : i >= q.i1 - 1 && a > DS ? q.rb : i === q.i0 && a < 0 ? q.ra : null, on = arm ? arm.over : null, n = on ? on.l.run : null; if (on && n && n !== q) i = walk(x, y, on.end ? n.i1 - 1 : n.i0); }        // over the end of one road and onto the next
      hint[slot] = i; i = min(i, run(i).i1 - 1);
      const j = i + 1, u = clamp(((x - T.x[i]) * T.tx[i] + (y - T.y[i]) * T.ty[i]) / DS, 0, 1), px = T.x[i] + (T.x[j] - T.x[i]) * u, py = T.y[i] + (T.y[j] - T.y[i]) * u, tx = T.tx[i] + (T.tx[j] - T.tx[i]) * u, ty = T.ty[i] + (T.ty[j] - T.ty[i]) * u;
      out.i = i; out.u = u; out.s = (i + u) * DS; out.d = (y - py) * tx - (x - px) * ty; out.tx = tx; out.ty = ty; out.rib = false; return out;
    };

    /* ---- what the tyres feel: exactly the surfaces that are drawn. Near the road a strip, beyond it a grid of triangles.
       A height is kept once it is worked out, so the roads around it have to be laid first, or the car would go on feeling land that a road has since been cut into. ---- */
    const grid = new Map(), GS = step, gridZ = (a, b) => { const k = key(a, b), had = grid.get(k); if (had !== undefined) return had; if (grid.size > 60000) grid.clear(); ensure(a * GS, b * GS, 90); const z = land(a * GS, b * GS, GS); grid.set(k, z); return z; };
    const open = (x, y) => { const p = x / GS, q = y / GS, a = floor(p), b = floor(q), f = p - a, g = q - b, z10 = gridZ(a + 1, b), z01 = gridZ(a, b + 1); if (f + g < 1) { const z = gridZ(a, b); return z + (z10 - z) * f + (z01 - z) * g; } const z = gridZ(a + 1, b + 1); return z + (z01 - z) * (1 - f) + (z10 - z) * (1 - g); };
    /* how much a place on the road can be worn: not in junctions */
    const worn = s => { const i = s / DS, r = runOf(i); return !r || r.kind ? 0 : min(r.ea ? smooth(r.ea + 1, r.ea + 6, i - r.i0) : smooth(0, 4, i - r.i0), r.eb ? smooth(r.eb + 1, r.eb + 6, r.i1 - i) : smooth(0, 4, r.i1 - i)); };
    const half = (i, u) => T.hw[i] + (T.hw[i + 1] - T.hw[i]) * u;
    const strip = (i, u, d) => { const s = d < 0 ? 1 : 0, va = s ? net.vr : net.vl, e = (abs(d) - half(i, u)) / (va[i] + (va[i + 1] - va[i]) * u); let c = 0; while (c < NC - 2 && CE[c + 1] < e) c++; const t = clamp((e - CE[c]) / (CE[c + 1] - CE[c]), 0, 1), o = (i * 2 + s) * NC + c, q = o + NC * 2, Z = net.cz; return lerp(lerp(Z[o], Z[o + 1], t), lerp(Z[q], Z[q + 1], t), u); };
    /** function height(i: Number, u: Number, d: Number, look?: Boolean) => Number */
    const height = (i, u, d, look) => {                          // look, and z in locate and ground, only matter on a circuit, where one road can lie above another
      const r = run(i); if (i >= r.i1) { i = r.i1 - 1; u = 1; } if (done[i >> 6] !== 2) detail(i); if (done[(i + 1) >> 6] !== 2) detail(i + 1); const e = abs(d) - half(i, u), s = (i + u) * DS;
      if (e < 0) { const w = worn(s) * (r.cls === 2 ? 2.4 : 1); return lerp(T.z[i], T.z[i + 1], u) + lerp(T.bank[i], T.bank[i + 1], u) * d + w * (0.0022 * sin(s * 1.9 + d * 0.9) * sin(s * 0.37 + 1) + 0.0030 * sin(s * 0.61 + d * 0.3)); }
      const v = (d < 0 ? net.vr : net.vl)[i], x = T.x[i] + (T.x[i + 1] - T.x[i]) * u - T.ty[i] * d, y = T.y[i] + (T.y[i + 1] - T.y[i]) * u + T.tx[i] * d; if (e > CE[NC - 1] * v) return open(x, y); const z = strip(i, u, d); if (e > 1.4) { const g = open(x, y); return g > z ? lerp(z, g, smooth(1.4, 2.2, e)) : z; } return z + 0.010 * sin(s * 1.13 + d * 0.9) * smooth(0.5, 2, e);
    };
        const safe = s => { const i0 = clamp(floor(s / DS), 0, cap - 1), at = runOf(i0), r = at ? at.kind ? at.l.run : at : null; if (!at || !r) return net.start; const i = r === at ? i0 : r.JA === at.JA ? r.i0 : r.i1, m = min(28, r.n / 3); return clamp(i, r.i0 + m, r.i1 - m) * DS; };
    const surface = (x, y) => { const l = locate(x, y, 9, loc); return abs(l.d) - T.hw[l.i] > CE[NC - 1] * 0.99 ? open(x, y) : height(l.i, l.u, l.d); };
    const wear = (root.Wear || require('./wear.js')).open(T, { seed, runOf, worn, zone: zoneAt }), WQ = { z: 0, s: 0, d: 0, hole: false };        // potholes, patches and rough asphalt
    /** function ground(x: Number, y: Number, slot: Number, o: Feel, z0?: Number) => Feel */
    const ground = (x, y, slot, o, z0) => {
      const l = locate(x, y, slot, loc), { i, u, d } = l, w = half(i, u), e = abs(d) - w; o.rib = o.hole = false; let z = 0, nx = 0, ny = 0; const v = (d < 0 ? net.vr : net.vl)[i];
      if (e > CE[NC - 1] * v) { z = open(x, y); nx = (z - open(x + 0.08, y)) / 0.08; ny = (z - open(x, y + 0.08)) / 0.08; }
      else {                                                                          // how far from node i to i + 1, measured at this distance from the middle: in a bend the inside of the road is shorter
        const j = i + 1, ax = T.x[i] - T.ty[i] * d, ay = T.y[i] + T.tx[i] * d, ex = T.x[j] - T.ty[j] * d - ax, ey = T.y[j] + T.tx[j] * d - ay, ee = max(0.01, ex * ex + ey * ey), t = clamp(((x - ax) * ex + (y - ay) * ey) / ee, -0.2, 1.2), sc = DS / sqrt(ee);
        z = height(i, t, d); let zs = t < 0.85 ? (height(i, t + 0.12, d) - z) / (0.12 * DS) : (z - height(i, t - 0.12, d)) / (0.12 * DS), zd = (height(i, t, d + 0.06) - z) / 0.06; wear.feel((i + clamp(t, 0, 0.999)) * DS, d, WQ); z += WQ.z; zs = (zs + WQ.s) * sc; zd += WQ.d; o.hole = WQ.hole;
        nx = -(zs * l.tx - zd * l.ty); ny = -(zs * l.ty + zd * l.tx);
      }
      const k = 1 / hypot(nx, ny, 1); o.z = z; o.nx = nx * k; o.ny = ny * k; o.nz = k;
      if (e < 0) { const q = run(i), J = q.kind ? null : i - q.i0 < q.ea ? q.JA : q.i1 - i < q.eb ? q.JB : null; if (J ? J.dirt : q.cls === 2) { o.surf = 3; o.mu = 0.74; o.crr = 0.022; } else { o.surf = 0; o.mu = 1; o.crr = 0.012; } } else if (e < 1.1) { o.surf = 1; o.mu = 0.86; o.crr = 0.018; } else if (net.sd[i]) { o.surf = 3; o.mu = 0.56; o.crr = 0.075; } else { o.surf = 2; o.mu = 0.52; o.crr = 0.05; }
      return o;
    };
    const L2 = spot();
    const walls = car => {
      let hit = 0; const R = car.R, p = car.p;
      for (let c = 0; c < (R[8] < 0.8 ? 8 : 4); c++) {
        const b = car.corners[c], x = p[0] + R[0] * b[0] + R[1] * b[1] + R[2] * b[2], y = p[1] + R[3] * b[0] + R[4] * b[1] + R[5] * b[2], z = p[2] + R[6] * b[0] + R[7] * b[1] + R[8] * b[2]; locate(x, y, 4 + (c & 3), L2); const i = L2.i; if (done[i >> 6] !== 2) detail(i);
        const f = L2.d > 0 ? net.bl[i] : net.br[i], pen = f ? abs(L2.d) - (L2.d > 0 ? T.wl[i] : T.wr[i]) : 0; if (pen <= 0 || pen > 1.3 || f === 1 && z > T.z[i] + 1.1) continue;     // behind the rail, or over it
        hit = max(hit, L2.d > 0 ? car.collide(c, L2.ty, -L2.tx, pen, 0) : car.collide(c, -L2.ty, L2.tx, pen, 0));
      }
      return hit;
    };
    /* Put the car on the right-hand side of the road, facing the way it was going */
    const place = (car, s, d = 0) => { const i = floor(s / DS), w = car.p && hypot(car.p[0] - T.x[i], car.p[1] - T.y[i]) < 900 && cos(car.yaw) * T.tx[i] + sin(car.yaw) * T.ty[i] < 0 ? -1 : 1, o = d || -T.hw[i] * 0.48 * w; ensure(T.x[i], T.y[i], 250); hint.fill(i); car.reset(T.x[i] - T.ty[i] * o, T.y[i] + T.tx[i] * o, atan2(T.ty[i] * w, T.tx[i] * w)); };
    const sun = (() => { const M = new Map(), S = 32, D = [22, 60, 130, 250, 430, 700, 1050], at = (a, b) => { const k = key(a, b), had = M.get(k); if (had !== undefined) return had; if (M.size > 60000) M.clear(); const x = a * S, y = b * S, z = nat(x, y, 4); let v = 1; for (const d of D) { const up = nat(x + SUNX * d, y + SUNY * d, 4) - z - d * RISE; v = min(v, 1 - smooth(-6, 14 + d * 0.03, up)); if (v <= 0) break; } M.set(k, v); return v; }; return (x, y) => { const p = x / S, q = y / S, a = floor(p), b = floor(q), f = p - a, g = q - b; return lerp(lerp(at(a, b), at(a + 1, b), f), lerp(at(a, b + 1), at(a + 1, b + 1), f), g); }; })();     // 1 in sunlight, 0 in the shadow of a mountain

    /* ---- the way the autopilot goes: along its own lane, choosing a road at each junction. It is made as it is needed, and again when the car goes another way ---- */
    let line = T.line, tip /*: Tip | Null */ = null, turns = 1;
    /* Every car on the road has a seat of its own: the track remembers there where each of its corners was last found, and the way its driver means to go. The player's is 0, and it is the one in use unless a car is just being seen to. */
    let bound /*: Choice[] */ = [], went /*: Choice[] */ = [];          // the turnings this one has been told to take, and those its line takes
    let seat = 0, route /*: Line | Null */ = null, planning /*: { turns: Turn[], ends: Boolean } | Null */ = null; const newSeat = (hint, line) => { let tip /*: Tip | Null */ = null, route /*: Line | Null */ = null; const bound /*: Choice[] */ = [], went /*: Choice[] */ = []; return { hint, line, tip, turns: 1, route, pace: none(), bound, went }; }, seats = [newSeat(hint, line)];
    const sit = k => { if (k === seat) return; const o = seats[seat], n = seats[k] ||= newSeat(new Int32Array(15).fill(-1), newLine()); o.line = line; o.route = route; o.tip = tip; o.turns = turns; o.bound = bound; o.went = went; o.pace = T.pace; seat = k; bound = n.bound; went = n.went; hint = n.hint; line = T.line = n.line; tip = n.tip; turns = n.turns; route = n.route; T.pace = n.pace; };
    const put = (x, y, z, mu) => { const m = line.M; if (m && hypot(x - line.x[m - 1], y - line.y[m - 1]) < 1.2) return; line.x.push(x); line.y.push(y); line.z.push(z); line.mu.push(mu); line.off.push(0); line.k.push(0); line.seg.push(4); line.M++; };
    const onLane = (r, i, w) => { const o = (-T.hw[i] * 0.48 + clamp(T.sm[i] * w * 55, -0.9, T.hw[i] * 0.3)) * w; put(T.x[i] - T.ty[i] * o, T.y[i] + T.tx[i] * o, T.z[i] + T.bank[i] * o, r.cls === 2 ? 0.62 : 1); };
    /* Everyone goes the way the first of them took, so that a field of cars stays together. When the player comes by again, a new one is chosen. */
    const choose = (J, from) => { const told = bound.find(q => q.from === from); if (told) return told.out; if (planning) return pick(J, from); const had = from.way; if (had && !(seat === 0 && from.old)) { if (seat === 0) from.old = true; return had; } from.old = seat === 0; const way = pick(J, from); from.way = way; return way; };
    const pick = (J, from) => { let sum = 0; const O = J.arms.filter(r => r !== from), W = O.map(r => { const N = goes(r), w = [3, 1.6, 0.5][r.l.cls] * (N.kind === 'end' ? 0.05 : 1) * (r === from.over ? 1.5 : 1); sum += w; return w; }); let t = hash(turns++, 4242) * sum; for (let n = 0; n < O.length; n++) if ((t -= W[n]) <= 0) return O[n]; return O[O.length - 1]; };
    const extend = to => {
      while (line.M < to) {
        const at = tip; if (!at) return; const { r, w } = at, last = w > 0 ? r.i1 : r.i0, J = w > 0 ? r.JB : r.JA, me = w > 0 ? r.rb : r.ra, stop = J.kind === 'joint' ? 0 : J.kind === 'end' ? 13 : 9; let i = at.i; for (; (last - i) * w > stop; i += 2 * w) onLane(r, i, w);
        ensure(J.x, J.y, 420); let out = me; const plan = planning;
        const bend = (p, c1, s1, q, c2, s2, f, mu) => { const A = [p[0] + c1 * f, p[1] + s1 * f], B = [q[0] - c2 * f, q[1] - s2 * f]; for (let t = 0; t <= 1.001; t += 0.125) { const e = 1 - t, x = e ** 3 * p[0] + 3 * e * e * t * A[0] + 3 * e * t * t * B[0] + t ** 3 * q[0], y = e ** 3 * p[1] + 3 * e * e * t * A[1] + 3 * e * t * t * B[1] + t ** 3 * q[1]; put(x, y, plane(J, x, y), mu); } };
        const lane = (r, a, w) => { const h = r.hw * 0.48 * w; return [J.x + r.c * a - r.s * h, J.y + r.s * a + r.c * h]; };        // w 1: coming in, -1: going out
        if (J.kind === 'end') { const on = a => [J.x + cos(a) * 7.4, J.y + sin(a) * 7.4], a0 = me.th + 1.15, a1 = me.th + 2 * PI - 1.15; bend(lane(me, 24, 1), -me.c, -me.s, on(a0), -sin(a0), cos(a0), 7, 0.5); for (let a = a0 + 0.4; a < a1 - 0.2; a += 0.4) { const [x, y] = on(a); put(x, y, plane(J, x, y), 0.5); } bend(on(a1), -sin(a1), cos(a1), lane(me, 24, -1), me.c, me.s, 7, 0.5); if (plan) plan.ends = true; }
        else if (J.kind === 'joint') out = me.over || me; else { out = choose(J, me); went.push({ from: me, out }); }
        const n = out.l.run; if (!n) return; const W = out.end ? -1 : 1, j0 = out.end ? n.i1 : n.i0;
        if (J.kind === 'junction') { const p = lane(me, 18, 1), q = lane(out, 18, -1); if (plan) plan.turns.push({ m: line.M, turn: wrap(out.th - me.th - PI) }); bend(p, -me.c, -me.s, q, out.c, out.s, max(4, hypot(p[0] - q[0], p[1] - q[1]) * 0.42), out === me.over ? 1 : 0.69); }
        tip = { r: n, w: W, i: j0 + W * (J.kind === 'joint' ? 1 : J.kind === 'end' ? 14 : 11) };
      }
    };
    /* At the usual pace, a half, this is touring, well inside what the car can do. At full pace it uses the grip there is. */
    const pace = (d, from) => {
      const M = line.M; for (let m = max(0, from - 6); m < M; m++) { const a = max(0, m - 3), b = min(M - 1, m + 3), x1 = line.x[m] - line.x[a], y1 = line.y[m] - line.y[a], x2 = line.x[b] - line.x[m], y2 = line.y[b] - line.y[m]; line.k[m] = a === m || b === m ? 0 : wrap(atan2(y2, x2) - atan2(y1, x1)) / ((hypot(x1, y1) + hypot(x2, y2)) / 2); line.seg[m] = m < M - 1 ? hypot(line.x[m + 1] - line.x[m], line.y[m + 1] - line.y[m]) : 4; }
      const s = d.c.spec, p = d.ease, wild = max(0, p - 1) * 4, g = 9.81 * d.grip, lat = s.real.skid[0] * d.margin * (p < 0.5 ? 0.32 + 0.68 * p : 0.66 + 0.30 * (min(1, p) - 0.5) + 0.32 * min(1, wild) + 0.30 * max(0, wild - 1)), v = d.v, stop = 27.78 ** 2 / 2 / s.real.stop100[0] * d.grip * (p < 0.5 ? 0.2 + 0.7 * p : 0.55 + 0.3 * (min(1, p) - 0.5) + 0.15 * wild), top = 11 + 50 * p, lift = 1.4 + 5.6 * p; from = max(0, from - 130); v.length = M;
      for (let m = from; m < M; m++) { const a = max(0, m - 3), b = min(M - 1, m + 3), kz = abs(line.z[a] + line.z[b] - 2 * line.z[m]) / 144; v[m] = min(sqrt(lift / max(1e-4, kz - 0.001)), top * (line.mu[m] === 0.62 ? 0.6 : 1), sqrt(lat * g * line.mu[m] / max(1e-5, abs(line.k[m])))); } v[M - 1] = min(v[M - 1], 12);
      for (let m = M - 2; m >= from; m--) { const dz = (line.z[m + 1] - line.z[m]) / max(1, line.seg[m]); v[m] = min(v[m], sqrt(v[m + 1] ** 2 + 2 * max(1, stop * line.mu[m] + 9.81 * dz) * line.seg[m])); }
    };
    const LS = spot();
    /* the road a car is on or nearest to, the node it is at and which way along it the car points */
    const stance = c => { locate(c.p[0], c.p[1], 8, LS); ensure(c.p[0], c.p[1], 300); let r = run(LS.i), i = LS.i; if (r.kind) { const J = r.JA; let b = -9, A = J.arms[0]; for (const a of J.arms) { const q = a.c * cos(c.yaw) + a.s * sin(c.yaw); if (q > b) { b = q; A = a; } } r = A.l.run || r; i = A.end ? r.i1 - 6 : r.i0 + 6; } return { r, i: clamp(i, r.i0, r.i1), w: cos(c.yaw) * T.tx[i] + sin(c.yaw) * T.ty[i] < 0 ? -1 : 1 }; };
    /* begins the line anew, from node i along its road (w: 1) or back (-1) */
    const setOut = (r, i, w) => { for (const A of columns(line)) A.length = 0; line.M = 0; went = []; tip = { r, w, i }; if (abs((w > 0 ? r.i1 : r.i0) - i) < 10 && (w > 0 ? r.JB : r.JA).kind !== 'joint') onLane(r, clamp(i - 4 * w, r.i0, r.i1), w); };
    const reroute = d => { const { r, i, w } = stance(d.c); setOut(r, i, w); extend(300); d.m = 0; pace(d, 0); };
    /* keep the plan long enough ahead of the car and short behind it */
    const steer = (d, near) => {
      if (route) {                                                               // in a race the way is given
        if (!near) { let b = 1e12; for (let k = 0; k < line.M; k++) { const q = (line.x[k] - d.c.p[0]) ** 2 + (line.y[k] - d.c.p[1]) ** 2; if (q < b) { b = q; d.m = k; } } } if (d.v.length !== line.M) pace(d, 0); return;
      }
      const at = tip; if (!at || !line.M) { reroute(d); return; }                              // nothing planned yet: the suggested line can ask before the autopilot ever has
      if (near && line.M && d.v.length !== line.M && !at.r.gone) { let b = 1e12; for (let k = 0; k < line.M; k++) { const q = (line.x[k] - d.c.p[0]) ** 2 + (line.y[k] - d.c.p[1]) ** 2; if (q < b) { b = q; d.m = k; } } pace(d, 0); }       // another car or other weather, the same way
      if (!near) { reroute(d); return; } const m = d.m; if (hypot(line.x[m] - d.c.p[0], line.y[m] - d.c.p[1]) > 40 || at.r.gone) { reroute(d); return; }
      if (m > 600) { for (const A of columns(line)) A.splice(0, m - 60); d.v.splice(0, m - 60); line.M -= m - 60; d.m = 60; } if (line.M - d.m < 220) { const M = line.M; extend(M + 80); pace(d, M); }
    };
    /* A course for a race: at least so many metres of road from where the car stands, the way it points, that neither turns back nor comes near itself.
       It is a line like the autopilot's, with at: metres from its beginning, and turns: where it goes through a junction and which way */
    const course = (car, metres) => {
      const was = seat; const none /*: Line | Null */ = null; let best = none, least = 1e9;
      for (let n = 0; n < 10 && least > 0; n++) {
        sit(9); route = null; line = T.line = newLine(); tip = null; turns = 1000 + n * 97; const plan = { turns: [], ends: false }; planning = plan; const d = { c: car, grip: 1, margin: 0.92, ease: 0.5, v: [], m: 0 };
        try { reroute(d); const at = [0]; for (;;) { while (at.length < line.M) { const m = at.length; at.push(at[m - 1] + hypot(line.x[m] - line.x[m - 1], line.y[m] - line.y[m - 1])); } if (at[at.length - 1] > metres) break; extend(line.M + 60); }
          let bad = plan.ends ? 1000 : 0; const seen = new Map(); for (let m = 0; m < line.M; m++) { const a = floor(line.x[m] / 40), b = floor(line.y[m] / 40); for (let p = a - 1; p <= a + 1; p++) for (let q = b - 1; q <= b + 1; q++) { const o = seen.get(key(p, q)); if (o !== undefined && at[m] - at[o] > 300) bad++; } if (!seen.has(key(a, b))) seen.set(key(a, b), m); }
          pace(d, 0); if (bad < least) { least = bad; best = { ...line, at, turns: plan.turns.filter(q => q.m < line.M), bad }; }
        } finally { planning = null; }
      }
      sit(was); return best;
    };
    /* The line of a given way: from node i, along its run (w: 1) or back (-1), by these turnings to node j. at: metres from its beginning. end: the point of the line that is beside node j; it goes on a little after that. Null if it never comes there */
    const lead = (i, w, choices, j) => {
      const was = seat, plan = { turns: newTurns(), ends: false }; let end = -1, made = newLine(); sit(9); route = null; line = T.line = made; bound = choices; planning = plan;
      try {
        setOut(run(i), i, w); const x = T.x[j], y = T.y[j];
        for (let n = 0; n < 200 && end < 0 && tip; n++) { extend(line.M + 1); if (plan.turns.length < choices.length) continue; let b = 14 * 14; for (let m = choices.length ? plan.turns[choices.length - 1].m : 0; m < line.M; m++) { const q = (line.x[m] - x) ** 2 + (line.y[m] - y) ** 2; if (q < b) { b = q; end = m; } } }
        if (end > line.M - 14) extend(line.M + 14);
      } finally { planning = null; bound = []; went = []; tip = null; sit(was); }
      if (end < 0) return null; const M = made.M = min(made.M, end + 14); for (const A of columns(made)) A.length = M; const at = [0]; for (let m = 1; m < M; m++) at.push(at[m - 1] + hypot(made.x[m] - made.x[m - 1], made.y[m] - made.y[m - 1])); made.at = at; made.turns = plan.turns.filter(q => q.m < end); return { line: made, end };
    };
    /** function newTurns() => Turn[] */
    const newTurns = () => [];
    /* From now on the driver in this seat keeps to a course, or with null goes where the roads lead */
    const follow = (r /*: Line | Null */) => { route = r; line = T.line = r || newLine(); tip = null; const p = T.pace; if (p) p.v.length = 0; };
    /* The shortest way to drive from node i, along its run (w: 1) or back (-1), to node j without turning round, or null if it is longer than most. Only over roads that are laid. */
    const way = (i, w, j, most) /*: Way | Null */ => {
      const a = runOf(i), b = runOf(j); if (!a || !b || a.kind || b.kind) return null; if (a === b && (j - i) * w >= 0) return { far: abs(j - i) * DS, turns: [] };
      const open = [{ r: a, w, far: (w > 0 ? a.i1 - i : i - a.i0) * DS, turns: newWay() }], seen = new Set(); let best /*: Way | Null */ = null;
      while (open.length) {
        open.sort((p, q) => q.far - p.far); const at = open.pop(); if (!at || at.far > most || best && at.far >= best.far) break; const from = at.w > 0 ? at.r.rb : at.r.ra, J = at.w > 0 ? at.r.JB : at.r.JA; if (seen.has(from)) continue; seen.add(from);
        for (const out of J.kind === 'junction' ? J.arms.filter(q => q !== from) : [J.kind === 'joint' ? from.over || from : from]) {
          const r = out.l.run; if (!r || r.gone) continue; const turns = J.kind === 'junction' ? [...at.turns, { from, out }] : at.turns; if (r === b) { const far = at.far + abs(j - (out.end ? r.i1 : r.i0)) * DS; if (far <= most && (!best || far < best.far)) best = { far, turns }; }
          open.push({ r, w: out.end ? -1 : 1, far: at.far + r.n * DS, turns });
        }
      }
      return best;
    };
    /** function newWay() => Choice[] */
    const newWay = () => [];
    /* From now on the driver in this seat takes these turnings, and elsewhere goes where it likes. If its line goes another way it makes a new one, and the driver starts at the beginning of that. Returns whether it did. */
    const bind = turns => { bound = turns; const p = T.pace; if (!p || !went.some(q => turns.some(o => o.from === q.from && o.out !== q.out))) return false; locate(p.c.p[0], p.c.p[1], 8, LS); const on = runOf(LS.i); if (!on || on.kind) return false; reroute(p); return true; };
    const speeds = (car, margin = 0.93, ease = 0.5) => { const d = { c: car, margin, ease, grip: car.grip, v: [], m: 0 }; T.pace = d; return d.v; };

    /* ---- a good place to begin: on a main road by the sea, with mountains near ---- */
    { let best = -1e9, link0 /*: Link | Null */ = null; for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) { const l = link(a, b, 0) || link(a, b, 1); if (!l || l.cls) continue; const mx = (l.A.x + l.B.x) / 2, my = (l.A.y + l.B.y) / 2, c = feelClimate(mx, my), w = (c[0] < 300 ? 3 : c[0] < 700 ? 1.5 : 0) + c[7] * (c[0] < 600 ? 1.2 : 0) + l.A.mtn + l.B.mtn - hypot(a, b) * 0.12 + sure(a, b).n * 0.15; if (w > best) { best = w; link0 = l; } } const B = link0; if (B) { ensure((B.A.x + B.B.x) / 2, (B.A.y + B.B.y) / 2, 300); const r = B.run; if (r) net.start = (r.i0 + min(60, r.n >> 2)) * DS; } }
    return Object.assign(T, { height, vis: (i, u, d) => height(i, u, d), inGap: _ => none(), locate, safe, ground, walls, place, seat: sit, steer: some(steer), speeds, ring: none(),
      net: some(Object.assign(net, { slope, outcrop, runOf, worn, zone: zoneAt, node, plane, goes, nat, noise, fbm, hash, land, prepare, ready, ensure, sweep, roadDist, sides, detail, open, surface, wear, sun, course, follow, way, bind, stance, lead })) });
  }
  const api = { build, spot, newLine, KINDS, HW };
  root.RoadGen = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
