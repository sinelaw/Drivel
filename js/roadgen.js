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
  const KINDS = { cliffs: 'Sea cliffs', beach: 'Beach', ledge: 'Mountain road', summit: 'High pass', valley: 'Forest', plains: 'Farmland', hills: 'Hill country', desert: 'Desert', canyon: 'Red canyon' };

  function build(seed = 1, step = 4) {
    const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 974634777) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
    const noise = (x, y) => { const i = floor(x), j = floor(y); let a = x - i, b = y - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); const p = hash(i, j), q = hash(i, j + 1); return (p + (hash(i + 1, j) - p) * a) * (1 - b) + (q + (hash(i + 1, j + 1) - q) * a) * b; };
    const fbm = (x, y) => noise(x, y) * 0.56 + noise(x * 1.7 - y * 1.2 + 7.3, x * 1.2 + y * 1.7 + 2.1) * 0.29 + noise(x * 2.9 - y * 3.2 + 1.7, x * 3.2 + y * 2.9 + 8.8) * 0.15;
    const ridges = (x, y, oct) => { let a = 0.56, s = 0, w = 1; for (let o = 0; o < oct; o++) { let n = 1 - abs(2 * noise(x, y) - 1); n *= n; s += n * a * w; w = clamp(n * 1.9, 0, 1); a *= 0.5; const t = x * 1.63 - y * 1.27 + 3.7; y = x * 1.27 + y * 1.63 + 1.3; x = t; } return s; };
    const key = (a, b) => (a + 1048576) * 2097152 + b + 1048576;

    /* ---- climate: what the land is like, kept on a grid of 64 m and blended between. ----
       shore: metres to the sea, mtn: mountains, des: desert, red: red rock, lush: green, wood: trees, field: farmland, cliff: cliffs (1) or beach (0), can: canyons, low: height of the lowland */
    const CH = ['shore', 'mtn', 'des', 'red', 'lush', 'wood', 'field', 'cliff', 'can', 'low'], NC0 = CH.length, CG = 64, climate = new Map();
    const T = { ds: DS, length: 1e9, endless: true, network: true, seed, rib: [], jn: [], near: [], loops: [], jumps: [], RB: [], names: [], step, def: null, KINDS, CLASS, RJ, BK };
    const Q = T.Q = { e: 999, zr: 0, corner: false, B: 0, band: 40 }; for (const k of CH) Q[k] = 0;
    const cont = (x, y) => noise(x / 5200 + 3.1, y / 5200 + 8.7) * 0.70 + noise(x / 1900 + 41, y / 1900) * 0.30, SEA = 0.318;
    const weather = (i, j) => {
      const k = key(i, j); let c = climate.get(k); if (c) return c; if (climate.size > 40000) climate.clear(); const x = i * CG, y = j * CG, v = cont(x, y), gx = (cont(x + 60, y) - v) / 60, gy = (cont(x, y + 60) - v) / 60, shore = clamp((v - SEA) / max(1 / 5000, hypot(gx, gy)), -3000, 3000), inland = smooth(150, 700, shore);
      const m = smooth(0.43, 0.73, noise(x / 4300 + 11, y / 4300 + 5) * 0.74 + noise(x / 1500 + 3, y / 1500 + 21) * 0.26) * smooth(-100, 650, shore), des = smooth(0.625, 0.695, noise(x / 5600 + 57, y / 5600 + 13) * 0.85 + noise(x / 1300, y / 1300 + 71) * 0.15) * inland, red = des * smooth(0.36, 0.60, noise(x / 1700 + 15, y / 1700));
      const field = (1 - smooth(0.05, 0.3, m)) * (1 - des) * smooth(0.46, 0.56, noise(x / 2400 + 9, y / 2400 + 33)) * smooth(100, 500, shore), damp = noise(x / 2600 + 71, y / 2600 + 2);
      c = new Float32Array(NC0); c[0] = shore; c[1] = m; c[2] = des; c[3] = red; c[4] = (1 - des) * clamp(0.25 + damp * 0.9 - field * 0.15 - m * 0.1, 0, 1); c[5] = lerp(clamp((noise(x / 1300 + 5, y / 1300 + 91) - 0.25) * 1.9 + m * 0.25, 0.08, 0.92) * (1 - field * 0.85), 0.10, des); c[6] = field;
      c[7] = smooth(0.40, 0.52, noise(x / 2100 + 77, y / 2100 + 19)); c[8] = red * smooth(0.40, 0.52, noise(x / 2300 + 31, y / 2300 + 47)); c[9] = 20 + 44 * noise(x / 1700 + 23, y / 1700) + m * 215 * (0.55 + 0.45 * noise(x / 1100, y / 1100 + 17)) + des * 22; climate.set(k, c); return c;
    };
    const near4 = { i: 1e9, j: 1e9, a: null, b: null, c: null, d: null }, V = new Float32Array(NC0);
    const feelClimate = (x, y) => { const p = x / CG, q = y / CG, i = floor(p), j = floor(q), f = p - i, g = q - j; if (near4.i !== i || near4.j !== j) { near4.i = i; near4.j = j; near4.a = weather(i, j); near4.b = weather(i + 1, j); near4.c = weather(i, j + 1); near4.d = weather(i + 1, j + 1); } const { a, b, c, d } = near4, wa = (1 - f) * (1 - g), wb = f * (1 - g), wc = (1 - f) * g, wd = f * g; for (let k = 0; k < NC0; k++) V[k] = a[k] * wa + b[k] * wb + c[k] * wc + d[k] * wd; return V; };

    /* ---- the shape of the land before any road is cut into it. Q keeps what was found, for colours and trees. dry: as if there were no sea ---- */
    const nat = (x, y, oct = 6, dry) => {
      const c = feelClimate(x, y), m = c[1], des = c[2], fld = c[6], cl = c[7], can = c[8]; let shore = c[0], z = c[9]; const band = lerp(70, 20, cl); Q.B = z; for (let k = 0; k < NC0; k++) Q[CH[k]] = c[k]; Q.band = band;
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

    /* ---- nodes of the runs ---- */
    const F32 = ['z', 'k', 'sm', 'bank', 'hw', 'wl', 'wr', 'tx', 'ty', 'cs', 'fs', 'vl', 'vr'], F64 = ['x', 'y'], U8 = ['bl', 'br', 'sd', 'ty8']; let cap = 1 << 16;
    const CE = [0, 0.8, 2.2, 4, 6.5, 11], NC = CE.length; T.CE = CE;
    for (const k of F32) T[k] = new Float32Array(cap); for (const k of F64) T[k] = new Float64Array(cap); for (const k of U8) T[k] = new Uint8Array(cap); T.cz = new Float32Array(cap * NC * 2);          // cz: height of the ground beside the road, at the distances CE from its edge: left then right
    let owner = new Array(cap / BK).fill(null), done = new Uint8Array(cap / BK);                       // the run a block belongs to; whether its sides are known (1) and its rails (2)
    const take = n => {                                                                                  // n blocks in a row
      let r = 0; for (let b = 0; b < owner.length; b++) { r = owner[b] ? 0 : r + 1; if (r === n) return b - n + 1; }
      const c = cap; cap *= 2; const g = (k, m) => { const a = new T[k].constructor(m); a.set(T[k]); T[k] = a; }; for (const k of [...F32, ...F64, ...U8]) g(k, cap); g('cz', cap * NC * 2); owner = owner.concat(new Array(c / BK).fill(null)); const d = new Uint8Array(cap / BK); d.set(done); done = d; return take(n);
    };
    const runs = T.runs = new Set(), cells = new Map(), CELL = 64;
    const runOf = T.runOf = i => owner[i >> 6];
    /* P: list of x, y, z, bank, half width. kind 0 for a road, 1 for the corner of a junction */
    const addRun = (P, r) => {
      const n = P.length, nb = ceil(n / BK), b0 = take(nb); for (let b = 0; b < nb; b++) { owner[b0 + b] = r; done[b0 + b] = 0; } r.i0 = b0 * BK; r.i1 = r.i0 + n - 1; r.nb = nb; r.n = n;
      let x0 = 1e12, x1 = -1e12, y0 = 1e12, y1 = -1e12; for (let j = 0; j < n; j++) { const i = r.i0 + j, p = P[j]; T.x[i] = p[0]; T.y[i] = p[1]; T.z[i] = p[2]; T.bank[i] = p[3]; T.hw[i] = p[4]; T.ty8[i] = r.kind; x0 = min(x0, p[0]); x1 = max(x1, p[0]); y0 = min(y0, p[1]); y1 = max(y1, p[1]); } r.box = [x0, y0, x1, y1];
      for (let j = 0; j < n; j++) { const i = r.i0 + j, a = max(r.i0, i - 1), b = min(r.i1, i + 1); let x = T.x[b] - T.x[a], y = T.y[b] - T.y[a]; if (j === 0 && r.t0) [x, y] = r.t0; if (j === n - 1 && r.t1) [x, y] = r.t1; const l = hypot(x, y); T.tx[i] = x / l; T.ty[i] = y / l; }
      for (let j = 0; j < n; j++) { const i = r.i0 + j, a = max(r.i0, i - 1), b = min(r.i1, i + 1); T.k[i] = wrap(atan2(T.ty[b], T.tx[b]) - atan2(T.ty[a], T.tx[a])) / ((b - a) * DS); }
      for (let i = r.i0; i <= r.i1; i++) {
        let k = 0, c = 0; for (let j = max(r.i0, i - 7); j <= min(r.i1, i + 7); j++) { k += T.k[j]; c++; } T.sm[i] = k / c; const K = 1 / max(1e-4, abs(T.sm[i]), abs(T.k[i])), v = r.kind ? 1 : clamp((K * 0.86 - T.hw[i]) / 11, 0.3, 1); T.vl[i] = T.sm[i] > 0 ? v : 1; T.vr[i] = T.sm[i] < 0 ? v : 1;
        nat(T.x[i], T.y[i], 1); const coast = smooth(200, 60, Q.shore) * Q.cliff; T.cs[i] = clamp(0.40 + 1.25 * Q.mtn + 0.5 * Q.wood * (1 - Q.field) + coast * 1.2 + Q.can * 1.8, 0.35, 2.2); T.fs[i] = clamp(0.36 + 0.9 * Q.mtn + coast * 1.9 + Q.can * 0.6, 0.3, 2.3); T.sd[i] = Q.des > 0.5 || Q.shore < 75 && Q.cliff < 0.5 ? 1 : 0;
        if ((i - r.i0) % 3 === 0 || i === r.i1) { const c = key(floor(T.x[i] / CELL), floor(T.y[i] / CELL)); (cells.get(c) || cells.set(c, []).get(c)).push(i); }
      }
      if (!r.kind) for (let q = 0; q < 6; q++) { for (let i = r.i0 + 1; i <= r.i1; i++) T.vl[i] = min(T.vl[i], T.vl[i - 1] + 0.12), T.vr[i] = min(T.vr[i], T.vr[i - 1] + 0.12); for (let i = r.i1 - 1; i >= r.i0; i--) T.vl[i] = min(T.vl[i], T.vl[i + 1] + 0.12), T.vr[i] = min(T.vr[i], T.vr[i + 1] + 0.12); }
      runs.add(r); return r;
    };
    const dropRun = r => { for (let j = 0; j < r.n; j += 1) { if (j % 3 && j !== r.n - 1) continue; const i = r.i0 + j, k = key(floor(T.x[i] / CELL), floor(T.y[i] / CELL)), L = cells.get(k); if (L) { const n = L.indexOf(i); if (n >= 0) L.splice(n, 1); if (!L.length) cells.delete(k); } } for (let b = 0; b < r.nb; b++) owner[(r.i0 >> 6) + b] = null; runs.delete(r); r.gone = true; };

    /* ---- sites and which of them are joined ---- */
    const sites = new Map(), H = (a, b, n) => hash(a * 31 + n * 7919, b * 37 - n * 104729);
    const site = (a, b) => {
      const k = key(a, b); let s = sites.get(k); if (s !== undefined) return s; let best = 1e9; s = null;
      for (let n = 0; n < 9; n++) { const x = (a + 0.5 + (H(a, b, n) - 0.5) * 0.46) * S, y = (b + 0.5 + (H(a, b, n + 40) - 0.5) * 0.46) * S, z = nat(x, y, 3), sh = Q.shore; if (sh < 48) continue; const gx = (nat(x + 45, y, 3) - nat(x - 45, y, 3)) / 90, gy = (nat(x, y + 45, 3) - nat(x, y - 45, 3)) / 90, w = hypot(gx, gy) * 160 + z * 0.10 - (sh < 140 ? 45 : sh < 220 ? 15 : 0); if (w < best) { best = w; s = { a, b, x, y, gx, gy }; } }
      if (s) { let z = 0; for (const [p, q] of [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]]) z += nat(s.x + p, s.y + q, 4, true) / 5; s.z = max(4.2, z); const g = hypot(s.gx, s.gy), f = g > 0.045 ? 0.045 / g : 1; s.gx *= f; s.gy *= f; s.mtn = Q.mtn; s.des = Q.des; s.field = Q.field; }
      sites.set(k, s); return s;
    };
    const links = new Map(), odd = n => ((n % 2) + 2) % 2;
    /* dir 0: to the next site along x, 1: along y. Every second line of the grid is a main road */
    const able = new Map(), could = (a, b, dir) => {                                                     // null: no road can go here. wish: whether chance wants one
      const k = key(a, b) * 2 + dir; let l = able.get(k); if (l !== undefined) return l; if (able.size > 20000) able.clear(); l = null; const A = site(a, b), B = dir ? site(a, b + 1) : site(a + 1, b);
      if (A && B) {
        const main = !odd(dir ? a : b), L = hypot(B.x - A.x, B.y - A.y), h = H(a, b, 77 + dir); let wet = 0; for (let n = 1; n < 10; n++) { nat(lerp(A.x, B.x, n / 10), lerp(A.y, B.y, n / 10), 1); if (Q.shore < 0) wet++; }
        const steep = abs(B.z - A.z) / L, m = (A.mtn + B.mtn) / 2; if (wet <= 2 && steep < 0.125) { const g = H(a, b, 81 + dir); l = { a, b, dir, A, B, L, wish: h < (main ? 0.94 : 0.66 - 0.28 * m), cls: main ? 0 : g < 0.26 + 0.3 * A.des ? 2 : 1, salt: floor(H(a, b, 85 + dir) * 1e9) }; }
      }
      able.set(k, l); return l;
    };
    const wished = (a, b) => [could(a, b, 0), could(a, b, 1), could(a - 1, b, 0), could(a, b - 1, 1)].reduce((n, l) => n + (l && l.wish ? 1 : 0), 0);
    const link = (a, b, dir) => {                                                                        // a road that chance left out is made after all if a site would be left at a dead end
      const k = key(a, b) * 2 + dir; let l = links.get(k); if (l !== undefined) return l; const c = could(a, b, dir); l = c && (c.wish || wished(a, b) < 2 || wished(...(dir ? [a, b + 1] : [a + 1, b])) < 2) ? { ...c, run: null } : null; links.set(k, l); return l;
    };
    /* The roads that meet at a site and the ways they leave it. Two roads opposite each other run straight through. */
    const nodes = new Map(), mid2 = (p, q) => atan2(sin(p) + sin(q), cos(p) + cos(q)), LO = 65 * PI / 180;
    const NAMES = [['Ash', 'Bram', 'Cold', 'Dun', 'Elm', 'Fern', 'Gold', 'Hazel', 'Iron', 'Kings', 'Lark', 'Mill', 'North', 'Oak', 'Raven', 'Stone', 'Thorn', 'White', 'Wind', 'Wolf'], ['bridge', 'by', 'combe', 'dale', 'field', 'ford', 'ham', 'holt', 'ley', 'mere', 'moor', 'stead', 'stow', 'ton', 'wick', 'worth'], ['San Tomás', 'El Paso', 'Agua Fría', 'Red Rock', 'Dry Wells', 'Palo Alto', 'Mesa Verde', 'Coyote', 'Salina', 'Dos Cabezas'], ['Head', 'Bay', 'Cove', 'Point', 'Sands', 'Haven']];
    const node = (a, b) => {
      const k = key(a, b); let J = nodes.get(k); if (J !== undefined) return J; const s = site(a, b); if (!s) { nodes.set(k, null); return null; }
      const L = [link(a, b, 0), link(a, b, 1), link(a - 1, b, 0), link(a, b - 1, 1)], arms = [], way = L.map((l, n) => { if (!l) return 0; const o = n < 2 ? l.B : l.A; return atan2(o.y - s.y, o.x - s.x); });
      L.forEach((l, n) => { if (l) arms.push({ l, end: n < 2 ? 0 : 1, q: n, th: way[n], hw: CLASS[l.cls].hw, to: n < 2 ? l.B : l.A }); }); const at = q => arms.find(r => r.q === q);
      const line = (p, q) => { const t = mid2(p.th, q.th + PI); p.th = t; q.th = t + PI; p.hw = q.hw = max(p.hw, q.hw); p.over = q; q.over = p; };
      J = { a, b, x: s.x, y: s.y, z: s.z, gx: s.gx, gy: s.gy, arms, corners: [], n: arms.length, dirt: arms.length > 0 && arms.every(q => q.l.cls === 2), kind: arms.length > 2 ? 'junction' : arms.length === 2 ? 'joint' : 'end', id: k };
      if (arms.length === 2) line(arms[0], arms[1]); else if (arms.length > 2) {
        const p = [at(0), at(2)], q = [at(1), at(3)], f = p[0] && p[1] ? p : q, o = f === p ? q : p; line(f[0], f[1]); if (o[0] && o[1]) line(o[0], o[1]);
        for (const r of o) if (r && !(r === o[1] && o[0])) { const d = wrap(r.th - f[0].th), e = sign(d || 1) * clamp(abs(d), LO, PI - LO); r.th = f[0].th + e; if (r.over) r.over.th = r.th + PI; }
        J.main = f; for (const r of arms) r.first = f.includes(r);                                    // the others give way
      }
      for (const r of arms) { r.th = wrap(r.th); r.c = cos(r.th); r.s = sin(r.th); } arms.sort((p, q) => p.th - q.th);
      const h = n => H(a, b, 200 + n), sea = nat(s.x, s.y, 1) && Q.shore < 230; J.name = s.des > 0.5 ? NAMES[2][floor(h(1) * 10)] : NAMES[0][floor(h(1) * 20)] + (sea ? ' ' + NAMES[3][floor(h(2) * 6)] : NAMES[1][floor(h(2) * 16)]);
      nodes.set(k, J); return J;
    };
    const plane = (J, x, y) => J.z + J.gx * (x - J.x) + J.gy * (y - J.y);

    /* ---- the corners of a junction: the curve its tarmac ends in between one road and the next, with land on its left ---- */
    const pads = J => {
      if (J.built) return; J.built = true; if (J.kind === 'joint') return; const A = J.arms, list = J.kind === 'end' ? [[A[0], A[0]]] : A.map((p, n) => [p, A[(n + 1) % A.length]]);
      for (const [p, q] of list) {                                                                      // from q's road round into p's, so that the land between is on the left
        const P = [], step = 0.25, go = (x, y) => P.push([x, y]); let C;
        if (p === q) {                                                                                // a dead end widens to a circle for turning
          const w = p.hw + FR, al = sqrt((CR + FR) ** 2 - w * w), aC = atan2(w, al), e = CR - HW; for (let s = RJ; s > al; s -= step) go(s, p.hw - HW); C = [al, w];
          const R = FR + HW; for (let t = -PI / 2; t > -PI + aC; t -= step / R) go(al + cos(t) * R, w + sin(t) * R); for (let t = aC; t < 2 * PI - aC; t += step / e) go(cos(t) * e, sin(t) * e); for (let t = PI - aC; t > PI / 2 - 0.001 - 0; t -= step / R) if (t <= PI - aC) go(al + cos(t) * R, -w + sin(t) * R); for (let s = al; s <= RJ; s += step) go(s, -(p.hw - HW)); go(RJ, -(p.hw - HW));
          for (const g of P) { const x = g[0], y = -g[1]; g[0] = J.x + p.c * x - p.s * y; g[1] = J.y + p.s * x + p.c * y; }
        } else {
          const nx = -p.s, ny = p.c, mx = q.s, my = -q.c, d = nx * my - ny * mx, hp = p.hw - HW, hq = q.hw - HW, put = (r, al, lat) => go(J.x + r.c * al + lat * (r === p ? nx : mx), J.y + r.s * al + lat * (r === p ? ny : my));
          if (abs(d) < 0.02) { for (let s = RJ; s > 0; s -= step) put(q, s, hq); for (let s = 0; s < RJ; s += step) put(p, s, hp); }
          else { const u = p.hw + FR, w = q.hw + FR, cx = (u * my - w * ny) / d, cy = (w * nx - u * mx) / d, tp = p.c * cx + p.s * cy, tq = q.c * cx + q.s * cy, R = FR + HW; for (let s = RJ; s > tq; s -= step) put(q, s, hq); let a0 = atan2(-my, -mx), a1 = atan2(-ny, -nx), da = wrap(a1 - a0); for (let t = 0; t < 1; t += step / (abs(da) * R)) go(J.x + cx + cos(a0 + da * t) * R, J.y + cy + sin(a0 + da * t) * R); for (let s = tp; s < RJ; s += step) put(p, s, hp); }
          put(p, RJ, hp);
        }
        const pts = resample(P, 2), run = { kind: 1, J, p, q, cls: J.dirt ? 2 : 0, salt: 7, t0: [-q.c, -q.s], t1: [p.c, p.s] };
        const N = pts.map((g, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]); return [g[0], g[1], plane(J, g[0], g[1]), (-(b[1] - a[1]) * J.gx + (b[0] - a[0]) * J.gy) / l, HW]; }); addRun(N, run); J.corners.push(run);
      }
    };
    const resample = (P, ds) => { const acc = [0]; for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = acc[acc.length - 1], n = max(2, round(L / ds)), out = []; let j = 0; for (let i = 0; i <= n; i++) { const s = L * i / n; while (j < P.length - 2 && acc[j + 1] < s) j++; const u = clamp((s - acc[j]) / max(1e-9, acc[j + 1] - acc[j]), 0, 1); out.push([lerp(P[j][0], P[j + 1][0], u), lerp(P[j][1], P[j + 1][1], u)]); } return out; };

    /* ---- finding a way over the land ---- */
    const ground32 = new Map(), survey = (i, j) => { const k = key(i, j); let v = ground32.get(k); if (!v) {
      if (ground32.size > 60000) ground32.clear(); const x = i * G, y = j * G, h = nat(x, y, 4, true), sh = Q.shore, cl = Q.cliff, wig = 2.7 * (1 - 0.75 * Q.field) * (1 - 0.45 * Q.des), sx = (nat(x + 14, y, 4, true) - h) / 14, sy = (nat(x, y + 14, 4, true) - h) / 14;
      let w = 0.75 + wig * smooth(0.38, 0.66, noise(x / 190 + 7, y / 190)); w *= 1 + (hypot(sx, sy) / 0.6) ** 2; if (sh < 14) w *= 30; else if (sh < 34) w *= 2.2; else if (sh < (cl > 0.5 ? 90 : 130)) w *= 0.5; ground32.set(k, v = [h, w]); } return v; };
    const DIR = [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [-1, 2], [-1, 1], [-2, 1], [-1, 0], [-2, -1], [-1, -1], [-1, -2], [0, -1], [1, -2], [1, -1], [2, -1]], DL = DIR.map(d => hypot(...d) * G), TURN = [0, 5, 20, 46, 80];
    const compass = (c, s) => (round(atan2(s, c) / (PI / 8)) + 16) % 16;
    const crosses = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) <= 0 && o(c, d, a) * o(c, d, b) <= 0; };
    function* wayOver(l, ra, rb, soft = 1) {
      const { A, B } = l, ta = [A.x + ra.c * 48, A.y + ra.s * 48], tb = [B.x + rb.c * 48, B.y + rb.s * 48], ia = [round(ta[0] / G), round(ta[1] / G)], ib = [round(tb[0] / G), round(tb[1] / G)];
      const mid = (p, q) => { let x = 0, y = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const s = site(p + i, q + j), f = 0.5; x += (s ? s.x : (p + i + f) * S) / 4; y += (s ? s.y : (q + j + f) * S) / 4; } return [x, y]; }, C1 = l.dir ? mid(l.a, l.b) : mid(l.a, l.b - 1), C2 = l.dir ? mid(l.a - 1, l.b) : mid(l.a, l.b), poly = [[A.x, A.y], C1, [B.x, B.y], C2];
      const clear = ra.over && rb.over ? 118 : 100, inside = (x, y) => { for (const [J, q] of [[A, ra], [B, rb]]) { const p = x - J.x, w = y - J.y, d = hypot(p, w); if (d < 120 && p * q.c + w * q.s < 58) return false; if (d < clear) return true; }/* leave the junction behind before turning */ for (let n = 0; n < 4; n++) { const p = poly[n], q = poly[(n + 1) % 4], ex = q[0] - p[0], ey = q[1] - p[1]; if ((ex * (y - p[1]) - ey * (x - p[0])) / hypot(ex, ey) < 30) return false; } return true; };
      const xs = [...poly.map(p => p[0]), ta[0], tb[0]], ys = [...poly.map(p => p[1]), ta[1], tb[1]], i0 = floor(min(...xs) / G) - 2, j0 = floor(min(...ys) / G) - 2, W = ceil(max(...xs) / G) + 3 - i0, Hh = ceil(max(...ys) / G) + 3 - j0, hh = new Float32Array(W * Hh), ww = new Float32Array(W * Hh);
      for (let j = 0; j < Hh; j++) { for (let i = 0; i < W; i++) { if (!inside((i0 + i) * G, (j0 + j) * G) && !(i0 + i === ia[0] && j0 + j === ia[1]) && !(i0 + i === ib[0] && j0 + j === ib[1])) { ww[j * W + i] = 0; continue; } const v = survey(i0 + i, j0 + j); hh[j * W + i] = v[0]; ww[j * W + i] = v[1]; } if (j % 3 === 2) yield; }
      const N = W * Hh * 16, cost = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), st = (ia[1] - j0) * W + ia[0] - i0, en = (ib[1] - j0) * W + ib[0] - i0, d0 = compass(ra.c, ra.s), d1 = compass(-rb.c, -rb.s);
      const heap = [], pri = []; const push = (n, p) => { let i = heap.length; heap.push(n); pri.push(p); while (i) { const q = (i - 1) >> 1; if (pri[q] <= p) break; heap[i] = heap[q]; pri[i] = pri[q]; i = q; } heap[i] = n; pri[i] = p; }, pop = () => { const r = heap[0], n = heap.pop(), p = pri.pop(), L = heap.length; if (L) { let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= L) break; if (c + 1 < L && pri[c + 1] < pri[c]) c++; if (pri[c] >= p) break; heap[i] = heap[c]; pri[i] = pri[c]; i = c; } heap[i] = n; pri[i] = p; } return r; };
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
      const JA = node(l.a, l.b), JB = l.dir ? node(l.a, l.b + 1) : node(l.a + 1, l.b), ra = JA.arms.find(r => r.l === l), rb = JB.arms.find(r => r.l === l), way = yield* wayOver(l, ra, rb), C = [];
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
      const pre = i => i < 0 ? JA.z - ga * -i * DS : i >= N ? JB.z - gb * (i - N + 1) * DS : z[i], KR = 26, zs = new Float64Array(N); { const KW = [], one = []; let sum = 0; for (let j = -KR; j <= KR; j++) { const w = 1 + cos(j / (KR + 1) * PI); KW.push(w); sum += w; } void one; for (let i = 0; i < N; i++) { let v = 0; for (let j = -KR; j <= KR; j++) v += pre(i + j) * KW[j + KR]; zs[i] = v / sum; } } yield;
      const hw = CLASS[l.cls].hw, sm = i => { let k = 0, c = 0; for (let j = max(3, i - 11); j <= min(N - 4, i + 11); j += 2) { const a = R[j - 3], b = R[j], d = R[j + 3]; k += wrap(atan2(d[1] - b[1], d[0] - b[0]) - atan2(b[1] - a[1], b[0] - a[0])) / 6; c++; } return c ? k / c : 0; };
      const pts = R.map((p, i) => { const a = i * DS, b = L - a, e = min(a, b), J = a < b ? JA : JB, r = a < b ? ra : rb, w = smooth(RJ, RJ + 78, e), wz = smooth(RJ, RJ + 44, e), ax = J === JA ? 1 : -1, across = (-r.s * J.gx + r.c * J.gy) * ax, bk = clamp(-sm(i) * 4.6, -0.065, 0.065); return [p[0], p[1], lerp(plane(J, p[0], p[1]), zs[i], wz), lerp(across, bk, w), lerp(r.hw, hw, smooth(RJ + 6, RJ + 50, e))]; });
      for (let it = 0; it < 3; it++) { const Z = pts.map(p => p[2]); for (let i = 17; i < N - 17; i++) { let v = 0, c = 0; for (let j = -8; j <= 8; j++) { const w = 9 - abs(j); v += w * Z[i + j]; c += w; } pts[i][2] = lerp(Z[i], v / c, smooth(RJ, RJ + 16, min(i, N - 1 - i) * DS)); } }        // no sudden dips where the road meets a junction
      const run = { kind: 0, l, JA, JB, ra, rb, cls: l.cls, salt: l.salt, t0: [ra.c, ra.s], t1: [-rb.c, -rb.s], ea: JA.kind === 'joint' ? 0 : RJ / DS, eb: JB.kind === 'joint' ? 0 : RJ / DS }; addRun(pts, run); run.zones = []; for (let b = 0; b < run.nb; b++) { const i = min(run.i1, run.i0 + b * BK + 32), k = zoneOf(T.x[i], T.y[i], T.z[i]); run.zones.push({ k, name: KINDS[k] }); } l.run = run; return run;
    }

    /* ---- squares: made when something needs them, dropped when they are far behind ---- */
    const squares = new Map(); T.nodes = new Set();
    function* plan(q) { const J = node(q.a, q.b); for (const d of [0, 1]) { const l = link(q.a, q.b, d); if (l && !l.run) yield* lay(l); } if (J && J.n) { pads(J); T.nodes.add(J); } q.J = J; q.ready = true; q.gen = null; version++; }
    let version = 0; const square = (a, b) => { const k = key(a, b); let q = squares.get(k); if (!q) { squares.set(k, q = { a, b, k, ready: false, J: null, gen: null }); q.gen = plan(q); } return q; };
    const box = (x0, y0, x1, y1) => [floor((x0 - 70) / S - 0.5) - 0, floor((y0 - 70) / S - 0.5) - 0, floor((x1 + 70) / S + 0.3), floor((y1 + 70) / S + 0.3)];
    const missing = (x0, y0, x1, y1) => { const [a0, b0, a1, b1] = box(x0, y0, x1, y1), out = []; for (let a = a0 - 1; a <= a1; a++) for (let b = b0 - 1; b <= b1; b++) { const q = square(a, b); if (!q.ready) out.push(q); } return out; };
    /* every road that touches this part of the map: a little at a time, or at once */
    T.prepare = function* (x0, y0, x1, y1) { for (const q of missing(x0, y0, x1, y1)) while (q.gen) { q.gen.next(); yield; } };
    T.ready = (x0, y0, x1, y1) => missing(x0, y0, x1, y1).length === 0;
    T.ensure = (x, y, r = 150) => { let n = 0; for (const q of missing(x - r, y - r, x + r, y + r)) { while (q.gen) q.gen.next(); n++; } return n; };
    T.sweep = (x, y, far = 6500) => { let n = 0; for (const [k, q] of squares) { if (!q.ready || hypot((q.a + 0.5) * S - x, (q.b + 0.5) * S - y) < far) continue; for (const d of [0, 1]) { const l = link(q.a, q.b, d); if (l && l.run) { dropRun(l.run); l.run = null; } } if (q.J) { for (const r of q.J.corners) dropRun(r); q.J.corners = []; q.J.built = false; T.nodes.delete(q.J); } squares.delete(k); n++; } return n; };

    /* ---- the roads cut into the land ----
       cell: spacing of the mesh this height is for. A coarse mesh gets a wider bench for the road, so that it never covers it. Very coarse ones leave the roads out. */
    T.gr2 = i => { const r = owner[i >> 6], a = max(r.i0, i - 1), b = min(r.i1, i + 1); return (T.z[b] - T.z[a]) / ((b - a) * DS); };
    const land = T.land = (x, y, cell = 0, oct = 6) => {
      let z = nat(x, y, oct), up = 1e9, lo = -1e9, e = 999, zr = 0, cn = false; Q.e = 999; Q.corner = false; if (cell > 40) return z; const a = floor(x / CELL), b = floor(y / CELL), wide = min(cell * 1.35, 42), e0 = max(2.2, cell > 8 ? wide : 2.2);
      for (let p = a - 1; p <= a + 1; p++) for (let q = b - 1; q <= b + 1; q++) {
        const L = cells.get(key(p, q)); if (!L) continue;
        for (let n = 0; n < L.length; n++) { const i = L[n], dx = x - T.x[i], dy = y - T.y[i], al = dx * T.tx[i] + dy * T.ty[i]; if (al > 90 || al < -90) continue; const s = dy * T.tx[i] - dx * T.ty[i], g = (abs(al) < 3.2 ? abs(s) : hypot(s, abs(al) - 3.2)) - T.hw[i], h = T.z[i] + T.gr2(i) * clamp(al, -3.2, 3.2) + (g < 3 ? T.bank[i] * clamp(s, -T.hw[i], T.hw[i]) : 0), q2 = max(0, g - e0), b2 = q2 * q2 * 0.012; if (g < e) { e = g; zr = h; cn = T.ty8[i] === 1; } const c = h + q2 * T.cs[i] + b2, f = h - q2 * T.fs[i] - b2; if (c < up) up = c; if (f > lo) lo = f; }
      }
      if (up < 1e8) { if (lo > up) z = e < e0 ? zr : (lo + up) / 2; else z = clamp(z, lo, up); if (cell) { const deep = cell > 8 ? 0.6 + cell * 0.05 : 1.9; z -= deep * (1 - smooth(cell > 8 ? wide * 0.8 : 2.6, cell > 8 ? wide + 4 : 2.6 + cell, e)); } }
      Q.e = e; Q.zr = zr; Q.corner = cn; return z;
    };
    /* roughly how far the nearest road is, up to 200 m */
    T.roadDist = (x, y) => { const a = floor(x / CELL), b = floor(y / CELL); let d = 4e4; for (let p = a - 3; p <= a + 3; p++) for (let q = b - 3; q <= b + 3; q++) { const L = cells.get(key(p, q)); if (L) for (let n = 0; n < L.length; n += 3) { const i = L[n], r = (x - T.x[i]) ** 2 + (y - T.y[i]) ** 2; if (r < d) d = r; } } return sqrt(d); };

    /* Ground beside the road, and where it needs a rail (a drop) or meets rock (a cutting) */
    const sides = b => { if (done[b]) return; done[b] = 1; const r = owner[b], a = b * BK, z = min(r.i1, a + BK - 1); for (let i = a; i <= z; i++) for (let s = 0; s < 2; s++) for (let c = 0; c < NC; c++) { const h = T.hw[i], d = (s ? -1 : 1) * (h + CE[c] * (s ? T.vr[i] : T.vl[i])); T.cz[(i * 2 + s) * NC + c] = c < 3 ? T.z[i] + T.bank[i] * clamp(d, -h - 0.8, h + 0.8) - [0, 0.03, 0.14][c] : r.kind && s ? T.z[i] - 0.3 : land(T.x[i] - T.ty[i] * d, T.y[i] + T.tx[i] * d) - (c === NC - 1 ? 0.25 : 0.05); } };
    const raw = (i, s) => { const c = (i * 2 + s) * NC, z = T.cz[c]; return T.cz[c + NC - 1] - z < -3.2 && T.cz[c + 4] - z < -1.3 ? 1 : T.cz[c + 3] - z > 1.25 ? 2 : 0; };
    T.sides = sides; const detail = T.detail = i => {
      const b = i >> 6; if (done[b] === 2) return; const r = owner[b], b0 = r.i0 >> 6; for (const n of [b - 1, b, b + 1]) if (n >= b0 && n < b0 + r.nb) sides(n); const z = min(r.i1, b * BK + BK - 1);
      for (let i = b * BK; i <= z; i++) for (let s = 0; s < 2; s++) { let f = 0; if (!r.kind && i - r.i0 >= r.ea && r.i1 - i >= r.eb) { f = raw(i, s); if (!f) for (let j = -7; j <= 7 && !f; j++) { const q = clamp(i + j, r.i0, r.i1); if (raw(q, s) === 1) f = 1; } } T[s ? 'br' : 'bl'][i] = f; T[s ? 'wr' : 'wl'][i] = T.hw[i] + (f === 1 ? 1.55 : f === 2 ? 2.7 : 5); }
      done[b] = 2;
    };
    T.node = node; T.plane = plane; T.goes = r => r.end ? node(r.l.a, r.l.b) : r.l.dir ? node(r.l.a, r.l.b + 1) : node(r.l.a + 1, r.l.b);                 // the site a road leads to
    T.nat = nat; T.noise = noise; T.fbm = fbm; T.hash = hash;

    /* ---- where a point is: the run it belongs to, how far along and how far to the left ---- */
    let hint = new Int32Array(13).fill(-1); const loc = {};
    const nearest = (x, y) => {
      let b = 1e12, i = -1; const p0 = floor(x / CELL), q0 = floor(y / CELL);
      for (let ring = 1; ring < 40 && i < 0; ring = ring < 3 ? ring + 2 : ring * 2) for (let p = p0 - ring; p <= p0 + ring; p++) for (let q = q0 - ring; q <= q0 + ring; q++) { const L = cells.get(key(p, q)); if (L) for (let n = 0; n < L.length; n++) { const j = L[n]; if (T.ty8[j]) continue; const r = (x - T.x[j]) ** 2 + (y - T.y[j]) ** 2; if (r < b) { b = r; i = j; } } }
      return i;
    };
    const walk = (x, y, i) => { const r = owner[i >> 6]; for (let k = 0; k < 40; k++) { const a = (x - T.x[i]) * T.tx[i] + (y - T.y[i]) * T.ty[i]; if (a > DS * 1.001 && i < r.i1 - 1) i = min(r.i1 - 1, i + max(1, min(12, floor(a / DS * 0.7)))); else if (a < 0 && i > r.i0) i = max(r.i0, i - max(1, min(12, floor(-a / DS * 0.7)))); else break; } return i; };
    /* at a junction: on one of its roads, or on the corner between two of them */
    const inJunction = (J, x, y, i) => {
      const rx = x - J.x, ry = y - J.y; let b = 1e9, R = null, best = 1e9, C = null;
      for (const r of J.arms) { const al = rx * r.c + ry * r.s, lat = abs(ry * r.c - rx * r.s); if (al < 0) continue; if ((lat < r.hw || al > RJ) && lat - r.hw < b && al < RJ + 30) { b = lat - r.hw; R = r; if (lat >= r.hw && al <= RJ) R = null; } }
      if (R && (b < 0 || hypot(rx, ry) > RJ + 16)) { const run = R.l.run; if (!run) return i; const al = min(rx * R.c + ry * R.s, 60) / DS; return walk(x, y, clamp(R.end ? run.i1 - 1 - floor(al) : run.i0 + floor(al), run.i0, run.i1 - 1)); }
      const an = atan2(ry, rx), turn = a => ((a % (2 * PI)) + 2 * PI) % (2 * PI); let k = i; for (const r of J.corners) if (r.p === r.q || turn(an - r.p.th) < turn(r.q.th - r.p.th)) for (let j = r.i0; j < r.i1; j++) { const d = (x - T.x[j]) ** 2 + (y - T.y[j]) ** 2; if (d < best) { best = d; k = j; C = r; } }
      if (R && R.l.run && C && hypot(x - T.x[k], y - T.y[k]) - HW > b + 0.5) { const run = R.l.run, al = (rx * R.c + ry * R.s) / DS; return walk(x, y, clamp(R.end ? run.i1 - 1 - floor(al) : run.i0 + floor(al), run.i0, run.i1 - 1)); }
      if (C) { const a = (x - T.x[k]) * T.tx[k] + (y - T.y[k]) * T.ty[k]; if (a < 0 && k > C.i0) k--; } return k;
    };
    const junctionAt = (i, x, y) => { const r = owner[i >> 6]; if (!r) return null; if (r.kind) return hypot(x - r.J.x, y - r.J.y) < 62 ? r.J : null; const J = i - r.i0 < r.i1 - i ? r.JA : r.JB; return J.kind !== 'joint' && (x - J.x) ** 2 + (y - J.y) ** 2 < 2500 ? J : null; };
    T.locate = (x, y, slot, out) => {
      let i = hint[slot], J = null, r = i >= 0 ? owner[i >> 6] : null; if (r && r.kind) { J = junctionAt(i, x, y); if (!J) r = null; }
      if (!J) { if (r) i = walk(x, y, i); let d = 0; if (r) d = (y - T.y[i]) * T.tx[i] - (x - T.x[i]) * T.ty[i]; if (!r || abs(d) > T.hw[i] + 5 || (x - T.x[i]) ** 2 + (y - T.y[i]) ** 2 > d * d + 25) { let n = nearest(x, y); if (n < 0) { T.ensure(x, y, 900); n = nearest(x, y); } if (n >= 0) i = walk(x, y, n); else if (i < 0) i = T.start / DS; } J = junctionAt(i, x, y); }
      if (J && J.built) i = inJunction(J, x, y, i); else { const q = owner[i >> 6], a = (x - T.x[i]) * T.tx[i] + (y - T.y[i]) * T.ty[i], arm = i >= q.i1 - 1 && a > DS ? q.rb : i === q.i0 && a < 0 ? q.ra : null, n = arm && arm.over ? arm.over.l.run : null; if (n && n !== q) i = walk(x, y, arm.over.end ? n.i1 - 1 : n.i0); }        // over the end of one road and onto the next
      hint[slot] = i; r = owner[i >> 6]; if (i >= r.i1) i = r.i1 - 1;
      const j = i + 1, u = clamp(((x - T.x[i]) * T.tx[i] + (y - T.y[i]) * T.ty[i]) / DS, 0, 1), px = T.x[i] + (T.x[j] - T.x[i]) * u, py = T.y[i] + (T.y[j] - T.y[i]) * u, tx = T.tx[i] + (T.tx[j] - T.tx[i]) * u, ty = T.ty[i] + (T.ty[j] - T.ty[i]) * u;
      out.i = i; out.u = u; out.s = (i + u) * DS; out.d = (y - py) * tx - (x - px) * ty; out.tx = tx; out.ty = ty; out.rib = false; return out;
    };

    /* ---- what the tyres feel: exactly the surfaces that are drawn. Near the road a strip, beyond it a grid of triangles ---- */
    const grid = new Map(), GS = step; T.gridZ = (a, b) => { const k = key(a, b); let z = grid.get(k); if (z === undefined) { if (grid.size > 60000) grid.clear(); z = land(a * GS, b * GS, GS); grid.set(k, z); } return z; };
    const open = T.open = (x, y) => { const p = x / GS, q = y / GS, a = floor(p), b = floor(q), f = p - a, g = q - b, z10 = T.gridZ(a + 1, b), z01 = T.gridZ(a, b + 1); if (f + g < 1) { const z = T.gridZ(a, b); return z + (z10 - z) * f + (z01 - z) * g; } const z = T.gridZ(a + 1, b + 1); return z + (z01 - z) * (1 - f) + (z10 - z) * (1 - g); };
    /* how much a place on the road can be worn: not in junctions */
    T.worn = s => { const i = s / DS, r = owner[i >> 6]; return !r || r.kind ? 0 : min(r.ea ? smooth(r.ea + 1, r.ea + 6, i - r.i0) : smooth(0, 4, i - r.i0), r.eb ? smooth(r.eb + 1, r.eb + 6, r.i1 - i) : smooth(0, 4, r.i1 - i)); };
    const half = (i, u) => T.hw[i] + (T.hw[i + 1] - T.hw[i]) * u;
    const strip = (i, u, d) => { const s = d < 0 ? 1 : 0, va = s ? T.vr : T.vl, e = (abs(d) - half(i, u)) / (va[i] + (va[i + 1] - va[i]) * u); let c = 0; while (c < NC - 2 && CE[c + 1] < e) c++; const t = clamp((e - CE[c]) / (CE[c + 1] - CE[c]), 0, 1), o = (i * 2 + s) * NC + c, q = o + NC * 2, Z = T.cz; return lerp(lerp(Z[o], Z[o + 1], t), lerp(Z[q], Z[q + 1], t), u); };
    T.height = (i, u, d) => {
      const r = owner[i >> 6]; if (i >= r.i1) { i = r.i1 - 1; u = 1; } if (done[i >> 6] !== 2) detail(i); if (done[(i + 1) >> 6] !== 2) detail(i + 1); const e = abs(d) - half(i, u), s = (i + u) * DS;
      if (e < 0) { const w = T.worn(s) * (r.cls === 2 ? 2.4 : 1); return lerp(T.z[i], T.z[i + 1], u) + lerp(T.bank[i], T.bank[i + 1], u) * d + w * (0.0022 * sin(s * 1.9 + d * 0.9) * sin(s * 0.37 + 1) + 0.0030 * sin(s * 0.61 + d * 0.3)); }
      const v = (d < 0 ? T.vr : T.vl)[i], x = T.x[i] + (T.x[i + 1] - T.x[i]) * u - T.ty[i] * d, y = T.y[i] + (T.y[i + 1] - T.y[i]) * u + T.tx[i] * d; if (e > CE[NC - 1] * v) return open(x, y); const z = strip(i, u, d); if (e > 2.4) { const g = open(x, y); return g > z ? lerp(z, g, smooth(2.4, 4.2, e)) : z; } return z + 0.010 * sin(s * 1.13 + d * 0.9) * smooth(0.5, 2, e);
    };
    T.vis = T.height; T.inGap = () => null;
    T.safe = s => { let i = clamp(floor(s / DS), 0, cap - 1), r = owner[i >> 6]; if (!r) return T.start; if (r.kind) { r = r.p.l.run; i = r.ra === r || r.JA === owner[floor(s / DS) >> 6].J ? r.i0 : r.i1; } const m = min(28, r.n / 3); return clamp(i, r.i0 + m, r.i1 - m) * DS; };
    T.surface = (x, y) => { const l = T.locate(x, y, 9, loc); return abs(l.d) - T.hw[l.i] > CE[NC - 1] * 0.99 ? open(x, y) : T.height(l.i, l.u, l.d); };
    const wear = T.wear = (root.Wear || require('./wear.js')).open(T), WQ = { z: 0, s: 0, d: 0, hole: false };        // potholes, patches and rough asphalt
    T.ground = (x, y, slot, o) => {
      const l = T.locate(x, y, slot, loc), { i, u, d } = l, w = half(i, u), e = abs(d) - w; o.rib = o.hole = false; let z, nx, ny; const v = (d < 0 ? T.vr : T.vl)[i];
      if (e > CE[NC - 1] * v) { z = open(x, y); nx = (z - open(x + 0.08, y)) / 0.08; ny = (z - open(x, y + 0.08)) / 0.08; }
      else {                                                                          // how far from node i to i + 1, measured at this distance from the middle: in a bend the inside of the road is shorter
        const j = i + 1, ax = T.x[i] - T.ty[i] * d, ay = T.y[i] + T.tx[i] * d, ex = T.x[j] - T.ty[j] * d - ax, ey = T.y[j] + T.tx[j] * d - ay, ee = max(0.01, ex * ex + ey * ey), t = clamp(((x - ax) * ex + (y - ay) * ey) / ee, -0.2, 1.2), sc = DS / sqrt(ee);
        z = T.height(i, t, d); let zs = t < 0.85 ? (T.height(i, t + 0.12, d) - z) / (0.12 * DS) : (z - T.height(i, t - 0.12, d)) / (0.12 * DS), zd = (T.height(i, t, d + 0.06) - z) / 0.06; wear.feel((i + clamp(t, 0, 0.999)) * DS, d, WQ); z += WQ.z; zs = (zs + WQ.s) * sc; zd += WQ.d; o.hole = WQ.hole;
        nx = -(zs * l.tx - zd * l.ty); ny = -(zs * l.ty + zd * l.tx);
      }
      const k = 1 / hypot(nx, ny, 1); o.z = z; o.nx = nx * k; o.ny = ny * k; o.nz = k;
      if (e < 0) { const q = owner[i >> 6], J = q.kind ? null : i - q.i0 < q.ea ? q.JA : q.i1 - i < q.eb ? q.JB : null; if (J ? J.dirt : q.cls === 2) { o.surf = 3; o.mu = 0.74; o.crr = 0.022; } else { o.surf = 0; o.mu = 1; o.crr = 0.012; } } else if (e < 1.1) { o.surf = 1; o.mu = 0.86; o.crr = 0.018; } else if (T.sd[i]) { o.surf = 3; o.mu = 0.56; o.crr = 0.075; } else { o.surf = 2; o.mu = 0.52; o.crr = 0.05; }
      return o;
    };
    const L2 = {};
    T.walls = car => {
      let hit = 0; const R = car.R, p = car.p;
      for (let c = 0; c < 4; c++) {
        const b = car.corners[c], x = p[0] + R[0] * b[0] + R[1] * b[1] + R[2] * b[2], y = p[1] + R[3] * b[0] + R[4] * b[1] + R[5] * b[2], z = p[2] + R[6] * b[0] + R[7] * b[1] + R[8] * b[2]; T.locate(x, y, 4 + c, L2); const i = L2.i; if (done[i >> 6] !== 2) detail(i);
        const f = L2.d > 0 ? T.bl[i] : T.br[i], pen = f ? abs(L2.d) - (L2.d > 0 ? T.wl[i] : T.wr[i]) : 0; if (pen <= 0 || pen > 1.3 || f === 1 && z > T.z[i] + 1.1) continue;     // behind the rail, or over it
        hit = max(hit, L2.d > 0 ? car.collide(c, L2.ty, -L2.tx, pen) : car.collide(c, -L2.ty, L2.tx, pen));
      }
      return hit;
    };
    /* Put the car on the right-hand side of the road, facing the way it was going */
    T.place = (car, s, d) => { const i = floor(s / DS), w = car.p && hypot(car.p[0] - T.x[i], car.p[1] - T.y[i]) < 900 && cos(car.yaw) * T.tx[i] + sin(car.yaw) * T.ty[i] < 0 ? -1 : 1, o = d || -T.hw[i] * 0.48 * w; T.ensure(T.x[i], T.y[i], 250); hint.fill(i); car.reset(T.x[i] - T.ty[i] * o, T.y[i] + T.tx[i] * o, atan2(T.ty[i] * w, T.tx[i] * w)); };
    T.zone = s => { const i = floor(s / DS), r = owner[i >> 6]; if (!r) return { k: 'hills', name: KINDS.hills }; if (r.kind) { const e = r.p.l.run; return e ? e.zones[0] : { k: 'hills', name: KINDS.hills }; } return r.zones[min(r.nb - 1, (i - r.i0) >> 6)]; };
    T.sun = (() => { const M = new Map(), S = 32, D = [22, 60, 130, 250, 430, 700, 1050], at = (a, b) => { const k = key(a, b); let v = M.get(k); if (v === undefined) { if (M.size > 60000) M.clear(); const x = a * S, y = b * S, z = nat(x, y, 4); v = 1; for (const d of D) { const up = nat(x + SUNX * d, y + SUNY * d, 4) - z - d * RISE; v = min(v, 1 - smooth(-6, 14 + d * 0.03, up)); if (v <= 0) break; } M.set(k, v); } return v; }; return (x, y) => { const p = x / S, q = y / S, a = floor(p), b = floor(q), f = p - a, g = q - b; return lerp(lerp(at(a, b), at(a + 1, b), f), lerp(at(a, b + 1), at(a + 1, b + 1), f), g); }; })();     // 1 in sunlight, 0 in the shadow of a mountain

    /* ---- the way the autopilot goes: along its own lane, choosing a road at each junction. It is made as it is needed, and again when the car goes another way ---- */
    const newLine = () => ({ M: 0, off: [], x: [], y: [], z: [], k: [], seg: [], mu: [] }); let line = T.line = newLine(), tip = null, turns = 1;
    /* Every car on the road has a seat of its own: the track remembers there where each of its corners was last found, and the way its driver means to go. The player's is 0, and it is the one in use unless a car is just being seen to. */
    let seat = 0, route = null, planning = false; const seats = [{ hint, line, tip, turns, route, pace: null }]; T.seat = k => { if (k === seat) return; const o = seats[seat], n = seats[k] ||= { hint: new Int32Array(13).fill(-1), line: newLine(), tip: null, turns: 1, route: null, pace: null }; o.line = line; o.route = route; o.tip = tip; o.turns = turns; o.pace = T.pace; seat = k; hint = n.hint; line = T.line = n.line; tip = n.tip; turns = n.turns; route = n.route; T.pace = n.pace; };
    const put = (x, y, z, mu) => { const m = line.M; if (m && hypot(x - line.x[m - 1], y - line.y[m - 1]) < 1.2) return; line.x.push(x); line.y.push(y); line.z.push(z); line.mu.push(mu); line.off.push(0); line.k.push(0); line.seg.push(4); line.M++; };
    const onLane = (r, i, w) => { const o = (-T.hw[i] * 0.48 + clamp(T.sm[i] * w * 55, -0.9, T.hw[i] * 0.3)) * w; put(T.x[i] - T.ty[i] * o, T.y[i] + T.tx[i] * o, T.z[i] + T.bank[i] * o, r.cls === 2 ? 0.62 : 1); };
    /* Everyone goes the way the first of them took, so that a field of cars stays together. When the player comes by again, a new one is chosen. */
    const choose = (J, from) => { if (planning) return pick(J, from); if (from.way && !(seat === 0 && from.old)) { if (seat === 0) from.old = true; return from.way; } from.old = seat === 0; return from.way = pick(J, from); };
    const pick = (J, from) => { let sum = 0; const O = J.arms.filter(r => r !== from), W = O.map(r => { const N = T.goes(r), w = [3, 1.6, 0.5][r.l.cls] * (N.kind === 'end' ? 0.05 : 1) * (r === from.over ? 1.5 : 1); sum += w; return w; }); let t = hash(turns++, 4242) * sum; for (let n = 0; n < O.length; n++) if ((t -= W[n]) <= 0) return O[n]; return O[O.length - 1]; };
    const extend = to => {
      while (line.M < to) {
        const { r, w } = tip, last = w > 0 ? r.i1 : r.i0, J = w > 0 ? r.JB : r.JA, me = w > 0 ? r.rb : r.ra, stop = J.kind === 'joint' ? 0 : J.kind === 'end' ? 13 : 9; let i = tip.i; for (; (last - i) * w > stop; i += 2 * w) onLane(r, i, w);
        T.ensure(J.x, J.y, 420); let out = me;
        const bend = (p, c1, s1, q, c2, s2, f, mu) => { const A = [p[0] + c1 * f, p[1] + s1 * f], B = [q[0] - c2 * f, q[1] - s2 * f]; for (let t = 0; t <= 1.001; t += 0.125) { const e = 1 - t, x = e ** 3 * p[0] + 3 * e * e * t * A[0] + 3 * e * t * t * B[0] + t ** 3 * q[0], y = e ** 3 * p[1] + 3 * e * e * t * A[1] + 3 * e * t * t * B[1] + t ** 3 * q[1]; put(x, y, plane(J, x, y), mu); } };
        const lane = (r, a, w) => { const h = r.hw * 0.48 * w; return [J.x + r.c * a - r.s * h, J.y + r.s * a + r.c * h]; };        // w 1: coming in, -1: going out
        if (J.kind === 'end') { const on = a => [J.x + cos(a) * 7.4, J.y + sin(a) * 7.4], a0 = me.th + 1.15, a1 = me.th + 2 * PI - 1.15; bend(lane(me, 24, 1), -me.c, -me.s, on(a0), -sin(a0), cos(a0), 7, 0.5); for (let a = a0 + 0.4; a < a1 - 0.2; a += 0.4) put(...on(a), plane(J, ...on(a)), 0.5); bend(on(a1), -sin(a1), cos(a1), lane(me, 24, -1), me.c, me.s, 7, 0.5); if (planning) planning.ends = true; }
        else out = J.kind === 'joint' ? me.over : choose(J, me);
        const n = out.l.run, W = out.end ? -1 : 1, j0 = out.end ? n.i1 : n.i0;
        if (J.kind === 'junction') { const p = lane(me, 18, 1), q = lane(out, 18, -1); if (planning) planning.push({ m: line.M, turn: wrap(out.th - me.th - PI) }); bend(p, -me.c, -me.s, q, out.c, out.s, max(4, hypot(p[0] - q[0], p[1] - q[1]) * 0.42), out === me.over ? 1 : 0.69); }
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
    const LS = {};
    const reroute = d => { const c = d.c; T.locate(c.p[0], c.p[1], 8, LS); T.ensure(c.p[0], c.p[1], 300); let r = owner[LS.i >> 6], i = LS.i; if (r.kind) { const J = r.J; let b = -9, A = J.arms[0]; for (const a of J.arms) { const q = a.c * cos(c.yaw) + a.s * sin(c.yaw); if (q > b) { b = q; A = a; } } r = A.l.run; i = A.end ? r.i1 - 6 : r.i0 + 6; } const w = cos(c.yaw) * T.tx[i] + sin(c.yaw) * T.ty[i] < 0 ? -1 : 1; for (const k of ['off', 'x', 'y', 'z', 'k', 'seg', 'mu']) line[k].length = 0; line.M = 0; tip = { r, w, i: clamp(i, r.i0, r.i1) }; if (abs((w > 0 ? r.i1 : r.i0) - i) < 10 && (w > 0 ? r.JB : r.JA).kind !== 'joint') onLane(r, clamp(i - 4 * w, r.i0, r.i1), w); extend(300); d.m = 0; pace(d, 0); };
    /* keep the plan long enough ahead of the car and short behind it */
    T.steer = (d, near) => {
      if (route) {                                                               // in a race the way is given
        if (!near) { let b = 1e12; for (let k = 0; k < line.M; k++) { const q = (line.x[k] - d.c.p[0]) ** 2 + (line.y[k] - d.c.p[1]) ** 2; if (q < b) { b = q; d.m = k; } } } if (d.v.length !== line.M) pace(d, 0); return;
      }
      if (!tip || !line.M) { reroute(d); return; }                              // nothing planned yet: the suggested line can ask before the autopilot ever has
      if (near && line.M && d.v.length !== line.M && !tip.r.gone) { let b = 1e12; for (let k = 0; k < line.M; k++) { const q = (line.x[k] - d.c.p[0]) ** 2 + (line.y[k] - d.c.p[1]) ** 2; if (q < b) { b = q; d.m = k; } } pace(d, 0); }       // another car or other weather, the same way
      if (!near) { reroute(d); return; } const m = d.m; if (hypot(line.x[m] - d.c.p[0], line.y[m] - d.c.p[1]) > 40 || tip.r.gone) { reroute(d); return; }
      if (m > 600) { for (const k of ['off', 'x', 'y', 'z', 'k', 'seg', 'mu']) line[k].splice(0, m - 60); d.v.splice(0, m - 60); line.M -= m - 60; d.m = 60; } if (line.M - d.m < 220) { const M = line.M; extend(M + 80); pace(d, M); }
    };
    /* A course for a race: at least so many metres of road from where the car stands, the way it points, that neither turns back nor comes near itself.
       It is a line like the autopilot's, with at: metres from its beginning, and turns: where it goes through a junction and which way */
    T.course = (car, metres) => {
      const was = seat; let best = null;
      for (let n = 0; n < 10 && !(best && best.bad === 0); n++) {
        T.seat(9); route = null; line = T.line = newLine(); tip = null; turns = 1000 + n * 97; planning = []; const d = { c: car, grip: 1, margin: 0.92, ease: 0.5, v: [], m: 0 };
        try { reroute(d); const at = [0]; for (;;) { while (at.length < line.M) { const m = at.length; at.push(at[m - 1] + hypot(line.x[m] - line.x[m - 1], line.y[m] - line.y[m - 1])); } if (at[at.length - 1] > metres) break; extend(line.M + 60); }
          let bad = planning.ends ? 1000 : 0; const seen = new Map(); for (let m = 0; m < line.M; m++) { const a = floor(line.x[m] / 40), b = floor(line.y[m] / 40); for (let p = a - 1; p <= a + 1; p++) for (let q = b - 1; q <= b + 1; q++) { const o = seen.get(key(p, q)); if (o !== undefined && at[m] - at[o] > 300) bad++; } if (!seen.has(key(a, b))) seen.set(key(a, b), m); }
          pace(d, 0); if (!best || bad < best.bad) best = { ...line, at, turns: planning.filter(q => q.m < line.M), bad };
        } finally { planning = false; }
      }
      T.seat(was); return best;
    };
    /* From now on the driver in this seat keeps to a course, or with null goes where the roads lead */
    T.follow = r => { route = r; line = T.line = r || newLine(); tip = null; if (T.pace) T.pace.v.length = 0; };
    T.speeds = (car, margin = 0.93, ease = 0.5) => { const d = { c: car, margin, ease, grip: car.grip, v: [], m: 0 }; T.pace = d; return d.v; };

    /* ---- a good place to begin: on a main road by the sea, with mountains near ---- */
    { let best = -1e9, B = null; for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) { const l = link(a, b, 0) || link(a, b, 1); if (!l || l.cls) continue; const mx = (l.A.x + l.B.x) / 2, my = (l.A.y + l.B.y) / 2, c = feelClimate(mx, my), w = (c[0] < 300 ? 3 : c[0] < 700 ? 1.5 : 0) + c[7] * (c[0] < 600 ? 1.2 : 0) + l.A.mtn + l.B.mtn - hypot(a, b) * 0.12 + node(a, b).n * 0.15; if (w > best) { best = w; B = l; } } T.ensure((B.A.x + B.B.x) / 2, (B.A.y + B.B.y) / 2, 300); T.start = (B.run.i0 + min(60, B.run.n >> 2)) * DS; }
    T.N = 1e9; return T;
  }
  const api = { build, KINDS, HW };
  root.RoadGen = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
