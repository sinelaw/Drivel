/* The circuits: each is a smoothed closed path with elevation, camber, kerbs, grass, gravel and walls. The stunt park adds ramps and loops.
   ground() is what the tyres feel; world.js draws its meshes from the same height function. */
(function (root) {
  const { hypot, sin, cos, atan2, min, max, abs, floor, round, sqrt, PI, sign, atan, fround } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const DS = 2;
  // x, y, height. Every circuit starts along y = 0, where the grandstand is.
  const FOREST = [
    [-300, 0, 0], [-100, 0, 0.5], [100, 0, 1.5], [300, 0, 3], [480, -6, 5], [600, -62, 7], [634, -170, 9], [648, -285, 13],
    [715, -385, 18], [790, -490, 21], [765, -615, 23], [650, -668, 27], [535, -655, 30], [440, -705, 27], [385, -790, 20], [338, -858, 14], [306, -884, 12], [276, -868, 11], [266, -826, 10.5],
    [256, -735, 10], [238, -640, 11], [212, -550, 14], [135, -465, 19], [100, -360, 20], [5, -292, 16], [-130, -300, 12], [-280, -332, 9],
    [-430, -352, 7], [-560, -322, 5], [-606, -215, 3], [-545, -95, 1], [-430, -12, 0]
  ];
  const STUNT = [
    [-300, 0, 0.4], [-150, 0, 0.4], [0, 0, 0.4], [150, 0, 0.4], [290, -4, 0.4], [405, -52, 0.4], [452, -150, 0.4], [455, -270, 0.4], [440, -390, 0.4], [370, -480, 0.4], [250, -505, 0.4], [120, -500, 0.4], [0, -498, 0.4], [-120, -500, 0.4],
    [-240, -500, 0.4], [-340, -500, 0.4], [-420, -500, 0.4], [-500, -500, 0.4], [-570, -500, -7], [-640, -500, -13], [-715, -498, -13.5], [-790, -465, -12], [-838, -395, -9.5], [-850, -310, -6.5], [-846, -225, -3.5],
    [-815, -122, -1], [-755, -68, 0.4], [-700, -64, 0.4], [-650, -64, 0.4], [-606, -64, 0.4], [-600, 0, 0.4], [-550, 0, 0.4], [-500, 0, 0.4], [-440, 0, 0.4], [-380, 0, 0.4]
  ];
  const DRIFT = [
    [-300, 0, 0], [-150, 0, 0], [0, 0, 1], [90, -2, 1.5], [170, -28, 2], [205, -95, 3], [160, -152, 4], [80, -150, 5], [5, -135, 6], [-62, -160, 7], [-78, -225, 7.5], [-25, -268, 7], [50, -262, 6], [120, -285, 5], [140, -350, 4], [90, -400, 3.5],
    [10, -395, 4], [-70, -365, 5], [-150, -330, 6], [-185, -262, 6], [-170, -185, 5], [-215, -122, 4], [-290, -125, 3], [-345, -180, 2], [-410, -200, 1], [-462, -150, 0.5], [-455, -65, 0], [-395, -10, 0]
  ];
  /* A loop's road is narrower than the circuit, tightest at the top (rt) and gentlest at the bottom (rb), like a roller coaster. shift: how far
     sideways it lets the car out, so that the way in and the way out do not meet; from: sideways offset of the road that leads in.
     A corkscrew is the same kind of road wound at a slant: lean is the angle between the road and a plain loop, in radians, and turns how often it goes round. It lets the car out far to one side, where the
     circuit has to go on.
     A jump's ramp is a parabola `up` m long and `h` m high, then a row of parked cars `gap` m long, then a landing slope `down` m long. v: a sensible speed.
     A big jump stands on the left of a wider road: the ramp's last part is straight, the gap is full of buses, and the landing is the side of a hill, which falls away as the car does.
     Slow cars go round it on a road to the right. steep: slope of the ramp, least: the speed at the lip that just reaches the far side, run: metres of run-up. */
  /** type Loop = { at: Number[], v: Number, from: Number, shift?: Number, lean?: Number, turns?: Number, rb?: Number, rt?: Number } */
  /** type Jump = { at: Number[], up: Number, gap: Number, down: Number, v: Number, h?: Number, big?: Boolean, tip?: Number, steep?: Number, least?: Number, run?: Number } */
  /** type Course = { id: String, name: String, len: String, blurb: String, pts: Number[][], open?: Boolean, names?: [Number, String][], bank?: Number, maxBank?: Number, wide?: Number, blur?: Number, soaked?: Boolean, grip?: Number,
       lake?: { x: Number, y: Number, rx: Number, ry: Number, z: Number }, loops?: Loop[], jumps?: Jump[] } */
  /** const TRACKS: Course[] */
  const TRACKS = [
    { id: 'forest', name: 'Forest circuit', len: '3.9 km', blurb: 'Fast and flowing, with a long drop through the trees.', pts: FOREST, names: [[0.20, 'Quarry'], [0.33, 'Beacon'], [0.47, 'Long Drop'], [0.56, 'Millpond'], [0.71, 'Twist'], [0.90, 'Station']] },
    { id: 'stunt', name: 'Stunt park', len: '3.6 km', blurb: 'Three loops, a corkscrew, three small jumps and one over nineteen buses, which takes 150 km/h. Only your speed carries you: too slow, and you fall.', pts: STUNT, bank: 22, maxBank: 0.32, lake: { x: -20, y: -245, rx: 185, ry: 105, z: -2.5 }, names: [[0.15, 'The Wall'], [0.32, 'Bus Stop'], [0.632, 'Nineteen Buses'], [0.73, 'Low Bank'], [0.822, 'Last Bank'], [0.853, 'Corkscrew']],
      loops: [{ at: [453, -190], shift: 15, from: -15, v: 31 }, { at: [40, -499], shift: 15, from: 0, v: 31 }, { at: [-62, -499], shift: -15, from: 15, v: 31 }, { at: [-650, -64], lean: 0.60, turns: 2, rb: 18, rt: 9, from: 0, v: 31 }],
      jumps: [{ at: [-90, 0], up: 46, h: 1.55, gap: 7.8, down: 75, v: 31 }, { at: [250, -505], up: 42, h: 1.45, gap: 5.9, down: 66, v: 28 }, { at: [-850, -290], up: 44, h: 1.5, gap: 7.8, down: 70, v: 30 },
        { big: true, at: [-440, -500], up: 63, tip: 18, steep: 0.17, gap: 50, down: 150, v: 42, least: 39, run: 350 }] },
    { id: 'drift', name: 'Drift course', len: '2.3 km', blurb: 'Tight linked bends on soaking tarmac, so the tail slides at lower speeds. Points for angle and speed.', pts: DRIFT, soaked: true, grip: 0.62, wide: 1.5, blur: 4, lake: { x: 345, y: -330, rx: 120, ry: 110, z: 1.5 }, names: [[0.21, 'First Flick'], [0.40, 'Switchback'], [0.56, 'Pine Bend'], [0.80, 'Long Slide']] },
    /* pts here only draws the small picture in the menu: the road itself comes from roadgen.js */
    { id: 'endless', name: 'Endless roads', len: 'No limits', open: true, blurb: 'Open country without end in every direction: main roads, byroads, gravel tracks and junctions. Mountains, sea cliffs, beaches, forest, farmland and red desert. Go where you like.', pts: [[0, 0], [60, 10], [90, 50], [40, 75], [30, 110], [90, 125], [150, 105], [175, 140], [120, 170], [110, 210], [170, 225], [235, 205], [260, 245]] }
  ];

  /** type Spot = { i: Number, u: Number, s: Number, d: Number, h: Number, tx: Number, ty: Number, rib: Boolean } */
  /* What a tyre feels at a point: the height, which way is up, the grip, the drag and the kind of ground */
  /** type Feel = { z: Number, nx: Number, ny: Number, nz: Number, mu: Number, crr: Number, surf: Number, h: Number, rib: Boolean, hole: Boolean } */

  const Roads = root.RoadGen || require('./roadgen.js'), spot = Roads.spot;
  /* A field that is not on every kind of track, and what the other kinds have there */
  /** function some<a>(x: a) => a | Null */
  const some = x => x;
  /** function none<a>() => a | Null */
  const none = () => null;

  function build(id = 'forest', seed = 1, low = false) {
    const def = TRACKS.find(t => t.id === id) || TRACKS[0]; if (def.open) return Roads.build(seed, low ? 3.2 : 4, def);
    const PTS = def.pts, n = PTS.length, raw = [];
    for (let i = 0; i < n; i++) {
      const a = PTS[(i + n - 1) % n], b = PTS[i], c = PTS[(i + 1) % n], d = PTS[(i + 2) % n];
      for (let k = 0; k < 60; k++) {
        const t = k / 60, t2 = t * t, t3 = t2 * t;
        raw.push([0, 1, 2].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
      }
    }
    const resample = (P, ds) => {
      const N = P.length, acc = [0]; for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N]; acc.push(acc[i] + hypot(b[0] - a[0], b[1] - a[1])); }
      const L = acc[N], M = round(L / ds), out = []; let j = 0;
      for (let i = 0; i < M; i++) { const s = i * L / M; while (acc[j + 1] < s) j++; const u = (s - acc[j]) / (acc[j + 1] - acc[j]), a = P[j], b = P[(j + 1) % N]; out.push(a.map((v, k) => v + (b[k] - v) * u)); }
      return { P: out, ds: L / M };
    };
    const blur = (P, r, times, dims) => {
      for (let q = 0; q < times; q++) {
        const N = P.length, sum = dims.map(k => { let s = 0; for (let j = -r; j <= r; j++) s += P[(j + N) % N][k]; return s; }), out = P.map(p => p.slice());
        for (let i = 0; i < N; i++) dims.forEach((k, a) => { out[i][k] = sum[a] / (2 * r + 1); sum[a] += P[(i + r + 1) % N][k] - P[(i - r + N) % N][k]; });
        P = out;
      }
      return P;
    };
    const even = resample(blur(blur(resample(raw, DS).P, def.blur || 7, 3, [0, 1]), 22, 3, [2]), DS), ds = even.ds, { P, RB, loops } = addLoops(even.P, ds, def.loops || []);
    const N = P.length, F = () => new Float32Array(N); let kl = F(), kr = F(); const gl = F(), gr = F(), T = { O: [0, 0], N, ds, length: N * ds, x: new Float64Array(N), y: new Float64Array(N), z: F(), tx: F(), ty: F(), k: F(), bank: F(), hw: F(), wl: F(), wr: F(), sm: F(), rib: new Uint8Array(N), jn: new Uint8Array(N), near: new Uint8Array(N), def, names: def.names || [], loops, RB };                // near: the road is narrow and walled in by a loop or a ramp
    for (let i = 0; i < N; i++) { T.x[i] = fround(P[i][0]); T.y[i] = fround(P[i][1]); T.z[i] = P[i][2]; const a = P[(i + N - 1) % N], b = P[(i + 1) % N], l = hypot(b[0] - a[0], b[1] - a[1]); T.tx[i] = (b[0] - a[0]) / l; T.ty[i] = (b[1] - a[1]) / l; }
    for (const q of T.loops) for (let i = q.a; i <= q.b; i++) { T.tx[i] = q.t[0]; T.ty[i] = q.t[1]; if (i < q.b) T.rib[i] = q.k + 1; }
    const at = (A, i) => A[(i % N + N) % N];
    for (let i = 0; i < N; i++) { let d = atan2(at(T.ty, i + 2), at(T.tx, i + 2)) - atan2(at(T.ty, i - 2), at(T.tx, i - 2)); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; T.k[i] = d / (4 * ds); }
    const avg = (A, r) => { const o = F(); for (let i = 0; i < N; i++) { let s = 0; for (let j = -r; j <= r; j++) s += at(A, i + j); o[i] = s / (2 * r + 1); } return o; };
    const ks = avg(T.k, 12), kw = avg(T.k, 22), ahead = F();
    for (let i = 0; i < N; i++) { let s = 0; for (let j = 0; j < 40; j++) s += at(T.k, i - j); ahead[i] = s / 40; }   // run-off sits after the turn-in
    for (let i = 0; i < N; i++) {
      T.bank[i] = clamp(-ks[i] * (def.bank || 5.5), -(def.maxBank || 0.07), def.maxBank || 0.07);   // camber leans into the turn
      const s = i * ds, start = s < 520 || s > T.length - 260; T.hw[i] = (start ? 7 : 6) + (def.wide || 0);
      const o = clamp(abs(kw[i] + ahead[i]) / 2 * 1900, 0, 20), left = kw[i] + ahead[i] < 0;
      T.wl[i] = T.hw[i] + 6 + (left ? o : 0); T.wr[i] = T.hw[i] + 6 + (left ? 0 : o);
      kl[i] = smooth(0.004, 0.007, abs(ks[i])); kr[i] = kl[i];
      gl[i] = left ? smooth(6, 12, o) : 0; gr[i] = left ? 0 : smooth(6, 12, o);
    }
    const jumps = (def.jumps || []).map((j, k) => { let b = 1e9, lip = 0; for (let i = 0; i < N; i++) { const q = hypot(T.x[i] - j.at[0], T.y[i] - j.at[1]); if (!T.rib[i] && q < b) { b = q; lip = i; } } const { up, tip = 0, steep = 0, h = steep * (up + tip) / 2 } = j; return { at: j.at, up, gap: j.gap, down: j.down, v: j.v, fast: FASTJUMP, big: j.big || false, tip, steep, h, least: j.least || 0, run: j.run || 0, top: T.z[lip] + h, k, lip, s: lip * ds }; });
    const big = jumps.find(j => j.big) || null;
    for (const j of jumps) { const a = floor(j.up / ds) + 1, b = floor((j.gap + j.down) / ds) + 2; for (let i = -a; i <= b; i++) T.jn[(j.lip + i + N) % N] = j.k + 1; for (let i = -a - 8; i <= b; i++) T.near[(j.lip + i + N) % N] = 1; }
    for (const q of T.loops) for (let i = q.a - 24; i <= q.b + 20; i++) { const m = (i + N) % N; T.near[m] = 1; T.hw[m] = LOOPW; T.bank[m] = 0; }
    for (let i = 0; i < N; i++) if (T.near[i]) { T.wl[i] = T.wr[i] = T.hw[i] + 1.1; gl[i] = gr[i] = kl[i] = kr[i] = 0; }
    if (big) for (let i = -FORK - 60; i < 260; i++) { const m = (big.lip + i + N) % N, o = aside(i * ds); if (!T.jn[m] && !o) continue; T.near[m] = 1; T.hw[m] = LANE; T.bank[m] = kl[m] = kr[m] = gl[m] = gr[m] = 0; T.wl[m] = LANE + max(1.1, 4.2 * min(1, o / SIDE)); T.wr[m] = max(LANE + 1.1, o + 4.8); }
    T.hw = avg(T.hw, 15); T.wl = avg(T.wl, 12); T.wr = avg(T.wr, 12); T.bank = avg(T.bank, 10); kl = avg(kl, 4); kr = avg(kr, 4);
    T.sm = ks;
    for (const q of T.loops) for (let i = q.a - 8; i <= q.b + 6; i++) { T.hw[i] = LOOPW; T.wl[i] = T.wr[i] = LOOPW + (T.rib[i] ? 9 : 0.5); T.bank[i] = T.sm[i] = T.k[i] = 0; }
    if (T.loops.length) T.sm = avg(T.sm, 3);

    /* The big jump. x: metres past its lip. aside: how far to the right the road round it lies. lane: height of the ramp, the buses' roofs or the landing over the ground */
    function aside(x) { if (!big) return 0; const a = -big.up - 10, b = big.gap + big.down - 45; return SIDE * smooth(a - 110, a, x) * (1 - smooth(b, b + 120, x)); }
    const past = i => { const x = (i - (big ? big.lip : 0)) * ds; return x > T.length / 2 ? x - T.length : x < -T.length / 2 ? x + T.length : x; };
    const beside = i => big ? aside(past(i)) : 0;
    const lane = (x, z, roofs) => {
      const j = big; if (!j || x <= -j.up || x >= j.gap + j.down) return 0;
      if (x <= 0) { const u = x + j.up, c = j.up - j.tip; return j.steep * (u < c ? u * u / 2 / c : u - c / 2); }
      if (x < j.gap) return roofs && x > 0.7 && x < j.gap - 0.7 ? BUS : 0;
      const e = x - j.gap, r = 60, fall = 0.135 * e + 0.075 * (e < r ? e * e / 2 / r : e - r / 2), q = j.top - 0.2 - fall - z, k = 2.3 * smooth(0, 50, e); return (q + sqrt(q * q + k * k)) / 2 * (1 - smooth(j.gap + j.down - 40, j.gap + j.down, x));       // eased into the foot of the hill
    };

    /* Every car on the road has a seat of its own: the track remembers there where each of its corners was last found. The player's is 0, and it is the one in use unless a car is just being seen to. */
    let hint = new Int32Array(15); const seats = [hint], loc = spot();
    const seat = k => { hint = seats[k] ||= new Int32Array(15); };
    const plain = (x, y, slot, out) => {
      let i = hint[slot], moved = 0;
      for (let k = 0; k < 60; k++) {
        const a = (x - T.x[i]) * T.tx[i] + (y - T.y[i]) * T.ty[i];
        if (a > ds * 1.001) { const m = max(1, min(40, floor(a / ds * 0.8))); i = (i + m) % N; moved += m; } else if (a < 0) { const m = max(1, min(40, floor(-a / ds * 0.8))); i = (i - m + N) % N; moved += m; } else break;
      }
      let dx = x - T.x[i], dy = y - T.y[i];
      if (dx * dx + dy * dy > 3600) { let b = 1e12; for (let j = 0; j < N; j += 4) { const q = (x - T.x[j]) ** 2 + (y - T.y[j]) ** 2; if (q < b) { b = q; i = j; } } dx = x - T.x[i]; dy = y - T.y[i]; }
      hint[slot] = i;
      const j = (i + 1) % N, u = clamp((dx * T.tx[i] + dy * T.ty[i]) / ds, 0, 1), px = T.x[i] + (T.x[j] - T.x[i]) * u, py = T.y[i] + (T.y[j] - T.y[i]) * u;
      const tx = T.tx[i] + (T.tx[j] - T.tx[i]) * u, ty = T.ty[i] + (T.ty[j] - T.ty[i]) * u;
      out.i = i; out.u = u; out.s = (i + u) * ds; out.d = -(x - px) * ty + (y - py) * tx; out.tx = tx; out.ty = ty; out.rib = false; return out;
    };
    /* On a circuit with loops the search follows the road in three dimensions, and looks further when a point has left the road. */
    const looped = (x, y, slot, out, z) => {
      let i = hint[slot];
      const along = i => { const q = T.RB[i]; return T.rib[i] && z !== undefined ? (x - q.p[0]) * q.t[0] + (y - q.p[1]) * q.t[1] + (z - q.p[2]) * q.t[2] : (x - T.x[i]) * T.tx[i] + (y - T.y[i]) * T.ty[i]; };
      const walk = () => { for (let k = 0; k < 60; k++) { const a = along(i), far = !T.rib[i] && !T.rib[(i + 24) % N] && !T.rib[(i - 24 + N) % N] ? 24 : 1; if (a > ds * 1.008) i = (i + max(1, min(far, floor(a / ds * 0.8)))) % N; else if (a < 0) i = (i - max(1, min(far, floor(-a / ds * 0.8))) + N) % N; else break; } };
      walk(); let lost = false;
      if (T.rib[i] && z !== undefined) { rib(i, x, y, z, RQ); lost = RQ.h > 5 || RQ.h < -1.5 || abs(RQ.d) > LOOPW + 2; } else lost = (x - T.x[i]) ** 2 + (y - T.y[i]) ** 2 > 900;
      if (lost) { let b = 1e12, zz = z === undefined ? T.z[i] : z; for (let j = 0; j < N; j += 2) { const q = T.rib[j] ? T.RB[j].p : null, D = q ? (x - q[0]) ** 2 + (y - q[1]) ** 2 + (zz - q[2]) ** 2 : (x - T.x[j]) ** 2 + (y - T.y[j]) ** 2 + (zz - T.z[j]) ** 2; if (D < b) { b = D; i = j; } } walk(); }
      hint[slot] = i; const j = (i + 1) % N;
      if (T.rib[i]) { rib(i, x, y, z === undefined ? T.RB[i].p[2] : z, RQ); out.i = i; out.u = RQ.u; out.s = (i + RQ.u) * ds; out.d = RQ.d; out.h = RQ.h; out.rib = RQ.h > -1.5 && RQ.h < 5 && abs(RQ.d) < LOOPW + 0.25; out.tx = T.tx[i]; out.ty = T.ty[i]; return out; }
      const dx = x - T.x[i], dy = y - T.y[i], u = clamp((dx * T.tx[i] + dy * T.ty[i]) / ds, 0, 1), px = T.x[i] + (T.x[j] - T.x[i]) * u, py = T.y[i] + (T.y[j] - T.y[i]) * u, tx = T.tx[i] + (T.tx[j] - T.tx[i]) * u, ty = T.ty[i] + (T.ty[j] - T.ty[i]) * u;
      out.i = i; out.u = u; out.s = (i + u) * ds; out.d = -(x - px) * ty + (y - py) * tx; out.tx = tx; out.ty = ty; out.rib = false; return out;
    };
    /** function locate(x: Number, y: Number, slot: Number, out: Spot, z?: Number | Undefined) => Spot */
    const locate = (x, y, slot, out, z) => T.loops.length ? looped(x, y, slot, out, z) : plain(x, y, slot, out);
    /* Where a point sits against the loop's surface between nodes i and i + 1: how far along (u), across (d) and above it (h), with the local axes */
    const RQ = { u: 0, d: 0, h: 0, tw: 0, p: [0, 0, 0], t: [0, 0, 0], n: [0, 0, 0], l: [0, 0, 0] };
    const frame = (i, u, o) => {
      const A = T.RB[i], B = T.RB[i + 1], u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * ds, c = 3 * u2 - 2 * u3, e = (u3 - u2) * ds, a1 = 6 * u2 - 6 * u, b1 = 3 * u2 - 4 * u + 1, e1 = 3 * u2 - 2 * u, { p, t, n, l } = o;
      for (let k = 0; k < 3; k++) { p[k] = a * A.p[k] + b * A.t[k] + c * B.p[k] + e * B.t[k]; t[k] = a1 * (A.p[k] - B.p[k]) / ds + b1 * A.t[k] + e1 * B.t[k]; n[k] = A.n[k] + (B.n[k] - A.n[k]) * u; }
      const q = 1 / hypot(t[0], t[1], t[2]); t[0] *= q; t[1] *= q; t[2] *= q; const w = n[0] * t[0] + n[1] * t[1] + n[2] * t[2]; for (let k = 0; k < 3; k++) n[k] -= w * t[k]; const m = 1 / hypot(n[0], n[1], n[2]); n[0] *= m; n[1] *= m; n[2] *= m;
      l[0] = n[1] * t[2] - n[2] * t[1]; l[1] = n[2] * t[0] - n[0] * t[2]; l[2] = n[0] * t[1] - n[1] * t[0];
      o.tw = ((A.n[0] - B.n[0]) * l[0] + (A.n[1] - B.n[1]) * l[1] + (A.n[2] - B.n[2]) * l[2]) * m * q / ds; return o;      // how fast the road twists about its middle, in radians a metre
    };
    const rib = (i, x, y, z, o) => {
      let u = clamp(((x - T.RB[i].p[0]) * T.RB[i].t[0] + (y - T.RB[i].p[1]) * T.RB[i].t[1] + (z - T.RB[i].p[2]) * T.RB[i].t[2]) / ds, 0, 1); for (let q = 0; q < 2; q++) { frame(i, u, o); u = clamp(u + ((x - o.p[0]) * o.t[0] + (y - o.p[1]) * o.t[1] + (z - o.p[2]) * o.t[2]) / ds, 0, 1); }
      const dx = x - o.p[0], dy = y - o.p[1], dz = z - o.p[2]; o.u = u; o.h = dx * o.n[0] + dy * o.n[1] + dz * o.n[2]; o.d = dx * o.l[0] + dy * o.l[1] + dz * o.l[2]; return o;
    };
    /* extra height on a jump, s metres round the lap. roofs: count the roofs of the parked cars as ground */
    const jump = (k, s, roofs) => { const j = jumps[k]; let x = s - j.s; if (x > T.length / 2) x -= T.length; if (x < -T.length / 2) x += T.length; if (x <= -j.up) return 0; if (x <= 0) return j.h * ((x + j.up) / j.up) ** 2; const roof = roofs ? j.h - 0.3 : 0; if (x < 0.5) return j.h + (roof - j.h) * x / 0.5; if (x < j.gap - 0.5) return roof; if (x < j.gap) return roof + (j.h - 0.05 - roof) * (x - j.gap + 0.5) / 0.5; const e = (x - j.gap) / j.down; return e >= 1 ? 0 : (j.h - 0.05) * (1 - e * e * (3 - 2 * e)); };
    const inGap = i => { if (!T.jn[i]) return null; const j = jumps[T.jn[i] - 1], x = (i - j.lip) * ds; return x > 0 && x < j.gap ? j : null; };
    const height = (i, u, d, look = false) => {
      const j = (i + 1) % N, L = A => A[i] + (A[j] - A[i]) * u, hw = L(T.hw), ad = abs(d), s = (i + u) * ds;
      if (T.rib[i]) return L(T.z) - 0.05;
      let z = L(T.z) + L(T.bank) * clamp(d, -hw - 1.3, hw + 1.3); if (T.jn[i]) { const j = jumps[T.jn[i] - 1]; if (!j.big) z += jump(j.k, s, !look); else if (!look && ad < LANE + 0.1) z += lane(past(i + u), z, true); }
      if (ad < hw) return z + 0.0022 * sin(s * 1.9 + d * 0.9) * sin(s * 0.37 + 1) + 0.0035 * sin(s * 0.61 + d * 0.3);
      const kerb = d > 0 ? L(kl) : L(kr), e = ad - hw;
      if (e < 1.3 && kerb > 0.02) z += kerb * (0.055 * sin(PI * min(1, e / 1.3)) + 0.010 * (sin(s * 5.2) > 0 ? 1 : 0) * smooth(0, 0.3, e));
      const g = smooth(0.9, 3, e);
      return z + g * (0.022 * sin(s * 1.13 + d * 0.4) + 0.018 * sin(s * 0.47 - d * 1.3) - 0.03) + (e > 4 ? min(0.5, (e - 4) * 0.02) : 0);
    };
    const vis = (i, u, d) => height(i, u, d, true);                                  // what is drawn: the parked cars are separate, so the gap shows as a gap
    /** function ground(x: Number, y: Number, slot: Number, o: Feel, Z?: Number) => Feel */
    const ground = (x, y, slot, o, Z) => {
      const l = locate(x, y, slot, loc, Z); o.rib = false;
      if (T.rib[l.i]) {
        if (l.rib && Z !== undefined) { o.rib = true; o.h = l.h; o.z = Z; o.mu = LOOPMU;
          /* A twisting road climbs or falls along its edges though its middle doesn't. Without that slope a fast car near the edge sinks through the steel: the push square to the middle's surface doesn't see it coming. */
          const { n, t, d, tw } = RQ, a = d * tw, q = 1 / sqrt(1 + a * a); o.nx = (n[0] - t[0] * a) * q; o.ny = (n[1] - t[1] * a) * q; o.nz = (n[2] - t[2] * a) * q; o.crr = 0.012; o.surf = 0; return o; }
        o.z = T.z[l.i] - 0.05; o.nx = o.ny = 0; o.nz = 1; o.mu = 0.75; o.crr = 0.02; o.surf = 0; return o;      // the concrete pad under the loop
      }
      const i = l.i, j = (i + 1) % N, u = l.u, d = l.d;
      const z = height(i, u, d), zs = u < 0.85 ? (height(i, u + 0.12, d) - z) / (0.12 * ds) : (z - height(i, u - 0.12, d)) / (0.12 * ds), zd = (height(i, u, d + 0.06) - z) / 0.06;
      const nx = -(zs * l.tx - zd * l.ty), ny = -(zs * l.ty + zd * l.tx), q = 1 / sqrt(nx * nx + ny * ny + 1);
      o.z = z; o.nx = nx * q; o.ny = ny * q; o.nz = q;
      const hw = T.hw[i], e = abs(d) - hw, kerb = d > 0 ? kl[i] : kr[i];
      if (e < 0 || big && T.near[i] && abs(d + beside(i + u)) < 3.8) { o.surf = 0; o.mu = 1; o.crr = 0.012; }
      else if (e < 1.3 && kerb > 0.3) { o.surf = 1; o.mu = 0.94; o.crr = 0.014; }
      else {
        const gravel = e > 4.5 && (d > 0 ? gl[i] : gr[i]) > 0.5;
        if (gravel) { o.surf = 3; o.mu = 0.52; o.crr = 0.24; } else { o.surf = 2; o.mu = 0.48; o.crr = 0.055; }
      }
      return o;
    };
    /* The big jump's own walls: a rail along each side of the ramp and the landing, their sides and the buses seen from the road below, and the two ends that face each other across the gap */
    const sides = (car, c, z) => {
      if (!big) return 0;
      const i = L2.i, x = past(i + L2.u), px = car.p[0] - T.x[i], py = car.p[1] - T.y[i], tx = T.tx[i], ty = T.ty[i], dc = -px * ty + py * tx, xc = past(i) + px * tx + py * ty, z0 = T.z[i] + (T.z[(i + 1) % N] - T.z[i]) * L2.u, up = lane(x, z0, true), h = z - z0;
      if (abs(dc) < LANE + 0.1) {
        if (xc > 0 && xc < big.gap) {
          const far = x - big.gap + 0.4; if (far > 0 && far < 4 && h < lane(big.gap, z0, false) - 0.35) return car.collide(c, -tx, -ty, far, 0);
          if (x < 0.4 && x > -4 && h < lane(0, z0, false) - 0.35) return car.collide(c, tx, ty, 0.4 - x, 0); return 0;
        }
        const e = abs(L2.d) - LANE + 0.1, q = L2.d > 0 ? -1 : 1; if (up > 0.4 && e > 0 && (x < 0 || x > big.gap) && h > up - 1.5 && h < up + 1.2) return car.collide(c, -q * ty, q * tx, e, 0); return 0;
      }
      const e = LANE + 0.5 - abs(L2.d), q = dc > 0 ? 1 : -1; return up > 0.4 && e > 0 && h < up - 0.1 ? car.collide(c, -q * ty, q * tx, e, 0) : 0;
    };
    /* Push the car back if any low corner is through a wall. Returns the hardest impact speed. */
    const L2 = spot();
    const walls = car => {
      let hit = 0; const R = car.R, p = car.p;
      for (let c = 0; c < (R[8] < 0.8 ? 8 : 4); c++) {                                 // the roof counts as well once the car is tipping over
        const b = car.corners[c], x = p[0] + R[0] * b[0] + R[1] * b[1] + R[2] * b[2], y = p[1] + R[3] * b[0] + R[4] * b[1] + R[5] * b[2], z = p[2] + R[6] * b[0] + R[7] * b[1] + R[8] * b[2];
        locate(x, y, 4 + (c & 3), L2, z);
        if (T.rib[L2.i]) { if (L2.rib || L2.h > -1 && L2.h < 2.5 && abs(L2.d) < LOOPW + 1) { const l = RQ.l, e = abs(L2.d) - LOOPW, q = L2.d > 0 ? -1 : 1, mid = L2.d - (x - p[0]) * l[0] - (y - p[1]) * l[1] - (z - p[2]) * l[2]; if (e > 0 && mid * -q < LOOPW) hit = max(hit, car.collide(c, q * l[0], q * l[1], e, q * l[2])); } continue; }   // side rails, which can't fetch back a car that is over them
        if (big && T.jn[L2.i] === big.k + 1) hit = max(hit, sides(car, c, z));
        /* The barrier runs from post to post as it is drawn. It comes nearer to the road and draws away from it, so a push square to the road would let a fast car slip through where it closes in */
        const i = L2.i, q = L2.d > 0 ? 1 : -1, W = q > 0 ? T.wl : T.wr; if (abs(L2.d) < min(W[i], W[(i + 1) % N]) - 1.5) continue;
        let near = 1e9, e = 0, nx = 0, ny = 0, m = (i - 3 + N) % N, ax = T.x[m] - T.ty[m] * q * W[m], ay = T.y[m] + T.tx[m] * q * W[m];
        for (let k = 0; k < 7; k++) {
          m = (m + 1) % N; const bx = T.x[m] - T.ty[m] * q * W[m], by = T.y[m] + T.tx[m] * q * W[m], sx = bx - ax, sy = by - ay, len = hypot(sx, sy); if (len < 0.01) continue;
          const u = clamp(((x - ax) * sx + (y - ay) * sy) / (len * len), 0, 1), far = hypot(x - ax - sx * u, y - ay - sy * u); if (far < near + 1e-6) { const vx = q * sy / len, vy = -q * sx / len, deep = -(x - ax) * vx - (y - ay) * vy; if (far < near - 1e-6 || deep < e) { nx = vx; ny = vy; e = deep; } near = min(near, far); } ax = bx; ay = by;      // nearest to a post where two stretches meet: through the wall only if behind both
        }
        if (e > 0) hit = max(hit, car.collide(c, nx, ny, e, 0));
      }
      return hit;
    };
    const place = (car, s, d = 0) => {
      const i = floor(((s / ds) % N + N) % N); hint.fill(i);
      car.reset(T.x[i] - T.ty[i] * d, T.y[i] + T.tx[i] * d, atan2(T.ty[i], T.tx[i]));
    };

    /* Racing line: relax the path towards minimum curvature inside the track edges */
    const M = floor(N / 2), off = new Float32Array(M), X = new Float64Array(M), Y = new Float64Array(M);
    for (const step of [16, 8, 4, 2, 1]) for (let it = 0; it < 220; it++) for (let m = 0; m < M; m++) {
      const i = m * 2, a = (m - step + M) % M, b = (m + step) % M, nx = -T.ty[i], ny = T.tx[i];
      const ax = T.x[a * 2] - T.ty[a * 2] * off[a], ay = T.y[a * 2] + T.tx[a * 2] * off[a], bx = T.x[b * 2] - T.ty[b * 2] * off[b], by = T.y[b * 2] + T.tx[b * 2] * off[b];
      const w = T.near[i] ? 0.2 : T.hw[i] - 1.25, t = ((ax + bx) / 2 - T.x[i]) * nx + ((ay + by) / 2 - T.y[i]) * ny; off[m] = clamp(off[m] + (t - off[m]) * 0.9, -w, w);
    }
    for (let q = 0; q < 3; q++) { const c = off.slice(); for (let m = 0; m < M; m++) off[m] = (c[(m + M - 1) % M] + 2 * c[m] + c[(m + 1) % M]) / 4; }
    for (let m = 0; m < M; m++) { X[m] = T.x[m * 2] - T.ty[m * 2] * off[m]; Y[m] = T.y[m * 2] + T.tx[m * 2] * off[m]; }
    const lk = new Float32Array(M), seg = new Float32Array(M);
    for (let m = 0; m < M; m++) {
      const a = (m - 3 + M) % M, b = (m + 3) % M, x1 = X[m] - X[a], y1 = Y[m] - Y[a], x2 = X[b] - X[m], y2 = Y[b] - Y[m];
      let d = atan2(y2, x2) - atan2(y1, x1); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; lk[m] = d / ((hypot(x1, y1) + hypot(x2, y2)) / 2); seg[m] = hypot(X[(m + 1) % M] - X[m], Y[(m + 1) % M] - Y[m]);
    }
    for (const q of T.loops) for (let m = floor(q.a / 2) - 5; m <= q.b / 2 + 5; m++) { lk[m] = 0; seg[m] = 2 * ds; }
    const line = { ...Roads.newLine(), M, off: [...off], x: [...X], y: [...Y], k: [...lk], seg: [...seg] };
    /* How fast this car can take each point of the line: cornering limit, then a backwards pass for braking.
       Below full pace (1) it uses less of the grip and has a top speed, except on the run-up to a loop or a jump, which need their speed. Above it everything is taken too fast, loops and jumps as well. */
    const runup = new Uint8Array(M); for (const [a, b, r] of [...T.loops.map(q => [q.a * ds, q.b * ds, 200]), ...jumps.map(j => [j.s, j.s + j.gap, max(200, j.run)])]) for (let m = floor((a - r) / ds / 2); m <= (b + 40) / ds / 2; m++) runup[(m + M) % M] = 1;
    const speeds = (car, margin = 0.93, pace = 1) => {
      const s = car.spec, g = 9.81 * car.grip, v = new Float32Array(M), at = p => ({ lat: s.real.skid[0] * margin * share(p), stop: 27.78 ** 2 / 2 / (s.real.stop100[0] * 1.04) * car.grip * margin * (share(p) + share(min(1, p))) / 2, top: min(95, 11 + 84 * p ** 1.6) }), full = at(max(1, pace)), eased = at(pace);
      const df = 0.6 * (s.ClF + s.ClR) / s.mass;
      for (let m = 0; m < M; m++) { const { lat, top } = runup[m] ? full : eased, k = max(abs(lk[m]), 1e-5), den = k - lat * df * car.grip; v[m] = den > 1e-5 ? min(top, sqrt(lat * g / den)) : top; }
      for (const q of T.loops) for (let m = floor(q.a / 2) - 4; m <= q.b / 2 + 1; m++) v[m] = stunt(q, pace, car.grip); for (const j of jumps) for (let m = j.big ? -12 : -8; m <= (j.big ? 25 : 0); m++) v[(floor(j.lip / 2) + m + M) % M] = min(stunt(j, pace, car.grip), v[(floor(j.lip / 2) + m + M) % M]);
      for (let q = 0; q < 2; q++) for (let m = M - 1; m >= 0; m--) {
        const { lat, stop } = runup[m] ? full : eased, b = (m + 1) % M, used = min(1, (v[b] * v[b] * abs(lk[m])) / (lat * g)), dz = (T.z[(b * 2) % N] - T.z[m * 2]) / seg[m];
        v[m] = min(v[m], sqrt(v[b] ** 2 + 2 * (stop * sqrt(max(0.06, 1 - used * used)) + 9.81 * dz) * seg[m]));
      }
      return [...v];
    };
    /* A car put back on the road near a loop or a jump needs a run-up */
    const safe = s => { for (const f of [...T.loops.map(q => [q.a * ds, q.b * ds, 0]), ...jumps.map(j => [j.s, j.s + j.gap + 6, j.run])]) { const x = s - f[0], r = f[2] || 170; if (x > 60 - r && s < f[1] + 4) return (f[0] - r + T.length) % T.length; } return s; };
    /* where each corner of every car was last found, to go back to with them. Beside a loop two stretches of road are close to each other, and the wrong one is easily found */
    const hints = some({ keep: () => seats.map(h => h.slice()), back: s => s.forEach((h, k) => seats[k].set(h)) });
    return Object.assign(T, { hints, jumps, line, seat, locate, inGap, height, vis, ground, walls, place, speeds, safe, endless: false, steer: none(), pace: none(), net: none(),
      ring: some({ big, past, aside: beside, lane, frame, ribAt: rib, kl, kr, gl, gr }) });
  }

  /* Cut the path where each loop stands and splice in a road that climbs, turns over and comes down to one side.
     The loop is a helix wound on a barrel of changing radius, so a car that enters straight needs no steering to follow it. */
  const LANE = 6, SIDE = 11.6, BUS = 3.05, FORK = 90;                               // the big jump: half its width, how far off the road round it runs, height of a bus
  const LOOPW = 4.2, LOOPMU = 0.6;                                                 // smooth painted steel: well below tarmac
  function addLoops(P, ds, specs /*: Loop[] */) {
    if (!specs.length) return { P, RB: [], loops: [] };
    const N0 = P.length, near = q => { let b = 1e9, k = 0; P.forEach((p, i) => { const d = hypot(p[0] - q[0], p[1] - q[1]); if (d < b) { b = d; k = i; } }); return k; };
    const L = specs.map((q, k) => ({ v: q.v, from: q.from, shift: q.shift || 0, lean: q.lean || 0, turns: q.turns || 1, rb: q.rb || 26, rt: q.rt || 13, k, c: near(q.at), end: 0, out: 0 })), out = [], RB = [], loops = [], lerp = (a, b, u) => a + (b - a) * u, S = (a, b, v) => smooth(a, b, v);
    const dir = L.map(q => { const a = P[(q.c + N0 - 6) % N0], b = P[(q.c + 6) % N0], l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    const off = i => { let k = 0; while (k < L.length && i >= L[k].c) k++; const was = k ? L[k - 1].out : 0, end = k ? L[k - 1].end : -999, next = k < L.length ? L[k].from : 0; return k < L.length ? (was === next ? was : lerp(was, next, S(L[k].c - 80, L[k].c - 16, i))) : lerp(was, 0, S(end + 16, end + 80, i)); };
    /* A loop never lets the car out quite in line with the road it joins. The road starts where the loop ends, in its direction, and eases over to its own line in the next EASE points: d metres to the side at first, turned by k */
    const EASE = 24, ease = { from: 0, d: 0, k: 0, gap: 0 }, eased = i => { const s = (i - ease.from) * ds + ease.gap, u = s / (EASE * ds); return u >= 1 ? 0 : (1 - u) ** 2 * (ease.d * (1 + 2 * u) + ease.k * s); };
    const side = (i, o) => { const a = P[(i + N0 - 1) % N0], b = P[(i + 1) % N0], l = hypot(b[0] - a[0], b[1] - a[1]); return [P[i % N0][0] - (b[1] - a[1]) / l * o, P[i % N0][1] + (b[0] - a[0]) / l * o, P[i % N0][2]]; };
    const lay = pts => { const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const n = round(acc[acc.length - 1] / ds); let j = 0; for (let i = 0; i < n; i++) { const s = i * acc[acc.length - 1] / n; while (j < acc.length - 2 && acc[j + 1] < s) j++; const u = (s - acc[j]) / (acc[j + 1] - acc[j]); out.push(pts[j].map((v, k) => lerp(v, pts[j + 1][k], u))); } };
    let run = [P[0]], from = 1;
    for (const q of L) {
      for (let i = from; i < q.c; i++) run.push(side(i, off(i) + eased(i)));
      const t = dir[q.k], l = [-t[1], t[0]], b = P[q.c], P0 = [b[0] + l[0] * q.from, b[1] + l[1] * q.from, b[2]]; run.push(P0); lay(run);
      /* the shape: heading angle f against distance c round the barrel */
      const { rb, rt } = q, round1 = 2 * PI * q.turns, C = [[0, 0, 0, 0]]; { let f = 0, a = 0, z = 0, c = 0; const h = 0.002; while (f < round1) { const r = rt + (rb - rt) * ((1 + cos(f)) / 2) ** 2; a += cos(f) * h * r; z += sin(f) * h * r; c += h * r; f += h; C.push([c, f, a, z]); } }
      const total = C[C.length - 1][0], aT = C[C.length - 1][2]; let al = q.lean; if (!al) for (let k = 0; k < 40; k++) al = Math.asin(clamp((q.shift + sin(al) * aT) / total, -0.5, 0.5));   // cos(al)*S*sin(al) - sin(al)*aT = shift, with S = total/cos(al)
      const len = total / cos(al), n = round(len / ds), sc = n * ds / len, ec = [cos(al) * t[0] - sin(al) * l[0], cos(al) * t[1] - sin(al) * l[1]], ea = [sin(al) * t[0] + cos(al) * l[0], sin(al) * t[1] + cos(al) * l[1]], a0 = out.length; let j = 0;
      for (let i = 0; i <= n; i++) {
        const c = total * i / n; while (j < C.length - 2 && C[j + 1][0] < c) j++; const u = clamp((c - C[j][0]) / (C[j + 1][0] - C[j][0]), 0, 1), f = i === n ? round1 : lerp(C[j][1], C[j + 1][1], u), a = lerp(C[j][2], C[j + 1][2], u) * sc, z = i === n ? 0 : lerp(C[j][3], C[j + 1][3], u) * sc, w = c / cos(al) * sin(al) * sc;
        RB[a0 + i] = { p: [P0[0] + ec[0] * a + ea[0] * w, P0[1] + ec[1] * a + ea[1] * w, P0[2] + z], t: [cos(al) * cos(f) * ec[0] + sin(al) * ea[0], cos(al) * cos(f) * ec[1] + sin(al) * ea[1], cos(al) * sin(f)], n: [-sin(f) * ec[0], -sin(f) * ec[1], cos(f)] };
        if (i < n) out.push([RB[a0 + i].p[0], RB[a0 + i].p[1], P0[2]]);
      }
      const E = RB[a0 + n].p, mid = [0, 1, 2].map(k => q.lean ? (P0[k] + E[k]) / 2 : RB[a0 + (n >> 1)].p[k]); if (q.lean) mid[2] += rt + rb;
      loops.push({ k: q.k, a: a0, b: a0 + n, v: q.v, fast: FASTLOOP, t, l, base: P0[2], ec, ea, lean: q.lean, turns: q.turns, shift: q.shift || (E[0] - P0[0]) * l[0] + (E[1] - P0[1]) * l[1], mid });
      const  fwd = (E[0] - b[0]) * t[0] + (E[1] - b[1]) * t[1]; run = [[E[0], E[1], P0[2]]]; from = q.c; while (((P[from % N0][0] - b[0]) * t[0] + (P[from % N0][1] - b[1]) * t[1]) < fwd + 1) from++;
      q.end = q.lean ? from : q.c; q.out = q.lean ? (E[0] - P[from % N0][0]) * l[0] + (E[1] - P[from % N0][1]) * l[1] : q.from + q.shift;      // how far to the side of the circuit it lets the car out
      const A = side(from, q.out), B = side(from + 1, q.out), g = hypot(B[0] - A[0], B[1] - A[1]), hx = (B[0] - A[0]) / g, hy = (B[1] - A[1]) / g; ease.from = from; ease.gap = (A[0] - E[0]) * hx + (A[1] - E[1]) * hy; ease.d = (E[1] - A[1]) * hx - (E[0] - A[0]) * hy; ease.k = (hx * t[1] - hy * t[0]) / (hx * t[0] + hy * t[1]);
    }
    for (let i = from; i < N0; i++) run.push(side(i, off(i) + eased(i))); run.push(P[0]); lay(run); return { P: out, RB, loops };
  }

  /* The autopilot's pace runs from 0, a gentle outing, to 1, all the grip it dares to use, and on to TOP, where it takes bends faster than the tyres can hold and runs wide. Past WILD it crashes a good deal. On the endless road it normally tours at a half, on a circuit it races. */
  const usual = T => T.endless ? 0.5 : 1, TOP = 1.5, over = p => max(0, p - 1) * 4, share = p => 0.32 + 0.68 * min(1, p) + 0.50 * min(1, over(p)) + 0.30 * max(0, over(p) - 1);
  const haste = p => sqrt(share(max(1, p))) * (1 + 0.2 * max(0, over(p) - 1));        // how much faster than the safe speed to take loops and jumps, much as in bends: grip goes with speed squared
  /* The speed to take a loop or a jump at, in m/s. v: a sensible one, which an easy drive keeps to. fast: a racing driver's, up to what the car still comes out of on its wheels and on the road. In the wet it leaves that alone, for the bend that follows. */
  const FASTLOOP = 50, FASTJUMP = 44, stunt = (q, p, grip) => (q.v + (q.fast - q.v) * smooth(0.6, 0.95, p) * smooth(0.45, 0.85, grip)) * haste(p);
  /* How to turn the wheel to follow a loop, or null away from one. There "straight on" is along the ribbon, whichever way up it is. at: where the car is */
  const FR = { u: 0, d: 0, h: 0, p: [0, 0, 0], t: [0, 0, 0], n: [0, 0, 0], l: [0, 0, 0] };
  const ribbon = (T, c, at) => {
    const i = at.i, ring = T.ring, q = T.loops.find(q => i >= q.a - 14 && i <= q.b + 3); if (!q) return null;
    const on = ring && T.rib[i] ? ring.ribAt(i, c.p[0], c.p[1], c.p[2], FR) : null, t = on ? on.t : [...q.t, 0], l = on ? on.l : [...q.l, 0], d = on ? on.d : at.d, R = c.R, dot = a => R[0] * a[0] + R[3] * a[1] + R[6] * a[2], psi = atan2(dot(l), dot(t));
    const crab = clamp(9.81 * l[2] / max(4, c.gs[2] * 9.81) * c.spec.tyre.apkF * PI / 180, -0.12, 0.12);       // on a slanted stretch it points a little uphill, or its weight would pull it down to the rail
    return clamp(-(d * 0.035 + (psi - crab) * 0.8 + c.o[2] * 0.08) / (c.spec.steerLock * PI / 180), -1, 1);
  };
  /* Autopilot: follows the racing line and speed profile using the same controls a player has */
  class Driver {
    style /*: { plan: () => Undefined, drive: (Number) => Undefined } | Null */ = null;          // another way to drive than along the line, see drifter.js
    slow /*: Boolean | Null */ = null;                                             // round the big jump (true) or over it, once decided
    constructor(track, car, margin, pace = usual(track)) { this.t = track; this.c = car; this.margin = margin; this.pace = pace; this.v = track.speeds(car, margin, pace); this.m = 0; this.aside = 0; this.hold = 99; this.cap = 99; this.end = 99; this.owed = 0; this.at = spot(); }
    /* Only the target speeds change. The car gets there with its pedals. */
    setPace(p) { this.pace = p; const plan = this.t.pace; if (plan) { plan.ease = p; plan.grip = this.c.grip; plan.margin = this.margin; this.v.length = 0; this.find(true); } else this.v = this.t.speeds(this.c, this.margin, p); const s = this.style; if (s) s.plan(); }
    /* On the way to another pace: up in a couple of seconds, down slowly enough that it is no emergency stop. Returns the next step, or null when there. least: smaller steps are saved up until they make one. */
    towards(p, dt, least = 0.01) { this.owed += dt; const d = clamp(p - this.pace, -0.1 * this.owed, 0.5 * this.owed); if (abs(d) < least && d !== 0 && this.pace + d !== p) return null; this.owed = 0; return d === 0 ? null : this.pace + d; }
    find(near) {
      const steer = this.t.steer, plan = this.t.pace; if (steer && plan) { plan.m = this.m; steer(plan, near); this.m = plan.m; }                    // on the road network the way ahead is made as it is needed
      const l = this.t.line, c = this.c; let b = 1e12, r = near ? 25 : l.M, best = this.m;
      for (let k = near ? -8 : 0; k < r; k++) { const m = ((this.m + k) % l.M + l.M) % l.M, q = (l.x[m] - c.p[0]) ** 2 + (l.y[m] - c.p[1]) ** 2; if (q < b) { b = q; best = m; } }
      this.m = best; return sqrt(b);
    }
    drive(dt) { const s = this.style; if (s) s.drive(dt); else this.follow(dt); }
    /* along the line */
    follow(dt) {
      const l = this.t.line, c = this.c, M = l.M, T = this.t, ring = T.ring; if (T.loops.length) { T.locate(c.p[0], c.p[1], 9, this.at, c.p[2]); this.m = floor(this.at.i / 2) % M; } else if (this.find(true) > 30) this.find(false);
      const st0 = ribbon(T, c, this.at); if (st0 !== null) {
        const i = this.at.i, q = T.loops.find(q => i >= q.a - 14 && i <= q.b + 3) || T.loops[0]; c.in.steer += clamp(st0 - c.in.steer, -dt * 3.5, dt * 3.5); const e = stunt(q, this.pace, this.c.grip) - c.speed; c.in.throttle = clamp(e * 0.6 + 0.4, 0, 1); c.in.brake = e < -2 && !T.rib[i] ? clamp(-(e + 2) * 0.2, 0, 1) : 0; if (c.gear < 1) c.shift(1); return;
      }
      const o = this.round();
      const v = max(3, c.speed), look = 5 + v * 0.36, yaw = c.yaw; let m = this.m, acc = 0; while (acc < look && !T.rib[m * 2 % T.N]) { acc += l.seg[m]; m = (m + 1) % M; }
      /* aside: metres to the left of the line, to get past another car. hold: no faster than this, behind one. Both are set in rivals.js. end: no faster than this, to stop at the place it is being led to, see guide.js */
      const h = this.aside, m1 = h ? (m + 1) % M : m, hx = h ? l.x[m1] - l.x[m] : 0, hy = h ? l.y[m1] - l.y[m] : 0, hl = hypot(hx, hy) || 1;
      const w = ring && o ? ring.aside(m * 2) : 0, dx = l.x[m] + T.ty[m * 2] * w - hy / hl * h - c.p[0], dy = l.y[m] - T.tx[m * 2] * w + hx / hl * h - c.p[1], D = hypot(dx, dy), al = atan2(dy, dx) - yaw, a = atan2(sin(al), cos(al));
      const L = c.spec.wheelbase, kd = 2 * sin(a) / D, want = atan(kd * L) + kd * v * v * 0.0011;
      const beta = atan2(c.vb[1], max(3, c.vb[0]));
      const st = (want + 0.055 * (kd * v - c.o[2]) + min(0, 0) + beta * 0.35 * smooth(0.05, 0.12, abs(beta))) / (c.spec.steerLock * PI / 180);
      c.in.steer += clamp(clamp(st, -1, 1) - c.in.steer, -dt * 3.5, dt * 3.5);
      let q = this.m, ah = 0; while (ah < v * 0.13) { ah += l.seg[q]; q = (q + 1) % M; }
      const e = min(this.v[q] * (1 - 0.015 * abs(h)), this.hold, this.end, o ? sqrt(c.spec.real.skid[0] * c.grip * 6.4 / 0.0057) : 99, (this.cap || 99) * (1 + 0.25 * over(this.pace))) - c.speed, side = min(1, abs(c.gs[1]) / (c.spec.real.skid[0] * c.grip));
      c.in.throttle = clamp(e * 0.6 + 0.25, 0, min(1 - 0.55 * side ** 3, T.loops.length ? 1 : 0.45 + 1.1 * this.pace)); c.in.brake = e < -0.5 ? clamp(-(e + 0.5) * 0.33, 0, 1) : 0; if (c.in.brake > 0) c.in.throttle = 0;
      if (c.gear < 1) c.shift(1);
    }
    /* Over the buses, or round them? Decided where the road divides, from the speed and how hard the car is still pulling. At insane pace it tries with too little. */
    round() {
      const T = this.t.ring, j = T ? T.big : null; if (!T || !j) return false; const c = this.c, x = T.past(this.at.i), a = -j.up - 120; if (x < a || x > j.gap + j.down + 80) { this.slow = null; return false; }
      const slow = this.slow ?? (x > a + 40 ? abs(this.at.d) > LANE : c.speed ** 2 + 2 * 9.81 * (max(0, c.gs[0]) * 0.75 * -x - j.h) < (j.least * (over(this.pace) > 1 ? 0.8 : 1.02)) ** 2); this.slow = slow; return slow;
    }
  }
  const api = { build, spot, Driver, ribbon, TRACKS, usual, share, over, TOP, WILD: 1.25 };
  root.Track = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
