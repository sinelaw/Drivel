/* The large map: the land and the roads around the car, seen from above with north up. The endless roads have no edge, so it always shows a square of country with the car in the middle.
   The land is worked out from the same formulas as the scenery, one row of dots at a time, so that the page never stands still. */
(function () {
  const { min, max, floor, round, ceil, hypot, sqrt, sin, cos } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, C = Dial.col, WAY = '#4aa3ff';
  const SPANS = [[1000, 2000, 4000], [2000, 4000, 8000]];                         // metres from edge to edge: of a circuit's country, and on the endless roads, where net.sweep keeps no roads beyond 6.5 km
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const WATER = [[104, 152, 160], [44, 82, 104]], GRASS = [[139, 140, 88], [98, 126, 74]], WOOD = [58, 88, 60], CORN = [176, 160, 92], SAND = [214, 192, 146], DUNE = [203, 160, 106], RED = [184, 104, 70], ROCK = [128, 122, 114], SNOW = [236, 240, 244];
  /* What the ground looks like from above at a point, and its height: on the endless roads, and round a circuit */
  const country = net => { const Q = net.Q; return (x, y, out) => {
    const z = net.nat(x, y, 5); out.z = z; if (z < 0) return mix(WATER[0], WATER[1], clamp(-z / 14, 0, 1)); let c = mix(GRASS[0], GRASS[1], clamp(Q.lush * 1.2, 0, 1)); const { shore, wood, field, des, red, cliff } = Q;
    if (field > 0.3) c = mix(c, CORN, smooth(0.3, 0.6, field) * 0.7); if (wood > 0.09 && des < 0.35 && shore > 60 && z < 300) c = mix(c, WOOD, smooth(0.60 - wood * 0.45, 0.68 - wood * 0.45, net.fbm(x / 130 + 3, y / 130)));          // where the stands of trees grow in country.js
    if (des > 0.02) c = mix(c, mix(DUNE, RED, red), des); if (shore < -8) c = ROCK; else if (shore < 160 && cliff < 0.6) c = mix(c, SAND, smooth(9, 4.5, z)); out.snow = 1 - des; return c;
  }; };
  const valley = ({ land, wood }) => (x, y, out) => { const h = land(x, y); out.z = h.z; out.snow = 1; if (h.lake < 1) return WATER[0]; return mix(GRASS[1], WOOD, max(smooth(0.355, 0.43, wood(x, y)) * smooth(3, 9, h.e), smooth(500, 800, h.e))); };

  /* The roads of the endless country within `far` metres of (x, y), drawn with (x, y) in the middle of a sheet `size` wide, k dots to the metre. w: widths of the three kinds of road, ring: of the dark edge */
  const roads = (g, T, x, y, size, k, w, ring, dash) => {
    const net = T.net; if (!net) return; const far = size / 2 / k, P = [[], [], []], step = max(1, round(1.5 / k)); g.lineJoin = g.lineCap = 'round';
    for (const r of net.runs) { if (r.kind || r.box[0] > x + far || r.box[2] < x - far || r.box[1] > y + far || r.box[3] < y - far) continue; P[r.cls].push(r); }
    for (const back of [1, 0]) for (const c of [2, 1, 0]) { g.beginPath(); for (const r of P[c]) for (let i = r.i0, first = true; ; i = min(r.i1, i + min(8, step))) { const a = size / 2 + (T.x[i] - x) * k, b = size / 2 - (T.y[i] - y) * k; if (first) g.moveTo(a, b); else g.lineTo(a, b); first = false; if (i === r.i1) break; } g.setLineDash(!back && c === 2 ? dash : []); g.lineWidth = w[c] + (back ? ring : 0); g.strokeStyle = back ? '#0006' : C(c === 0 ? 'ivory' : c === 1 ? 'sage' : 'copper'); g.stroke(); }
    g.setLineDash([]);
  };

  /* What is on the map besides the land. to: where the directions lead, or null. pick: the place just pointed at, or null */
  /** type Marks = { car: Car, others: Number[][], route: Route | Null, at: Number, course: { line: Line, from: Number, to: Number } | Null, to: Place | Null, pick: Place | Null } */
  class Atlas {
    constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.ground = document.createElement('canvas'); this.level = 1; this.job = null; this.x = this.y = 0; this.marks = null; }
    get span() { return SPANS[this.T.net ? 1 : 0][this.level]; }
    /* metres between two dots of the screen's own grid, as the page counts them */
    get grain() { return this.span / this.canvas.clientWidth; }
    /* Begins a map of track T round (x, y). world: its scenery, which knows a circuit's country */
    open(T, world, x, y) { this.T = T; this.world = world; this.x = x; this.y = y; this.fit(); }
    fit() { const c = this.canvas, n = max(200, round(c.clientWidth * min(devicePixelRatio || 1, 2))); if (c.width !== n) c.width = c.height = n; this.job = this.survey(); this.old = -1; this.count = 0; }
    get finest() { return this.level === 0; }
    get widest() { return this.level === 2; }
    zoom(d) { const l = clamp(this.level + d, 0, 2); if (l === this.level) return false; this.level = l; this.fit(); return true; }
    close() { this.job = null; this.marks = null; }
    /* The land first in large squares, which takes no time, then finely, and last the roads that nobody has been near yet */
    *survey() {
      const { T, x, y, span, ground: G } = this, net = T.net, n = min(this.canvas.width, net ? 640 : 320), at = net ? country(net) : valley(this.world), g = G.getContext('2d'), R = span / 2; G.width = G.height = n;
      for (const s of [8, 1]) {
        const m = ceil(n / s), d = span / m, line = span > 5000 ? 50 : span > 1500 ? 25 : 10, I = g.createImageData(m, s === 1 ? 1 : m), up = new Float32Array(m), out = { z: 0, snow: 0 }; let few = 0;
        for (let r = 0; r < m; r++) {
          const Y = y + R - (r + 0.5) * d; let left = 0; if (!r) for (let c = 0; c < m; c++) { at(x - R + (c + 0.5) * d, Y + d, out); up[c] = out.z; } at(x - R - 0.5 * d, Y, out); left = out.z;
          for (let c = 0; c < m; c++) {
            let col = at(x - R + (c + 0.5) * d, Y, out); const z = out.z, e = (z - left) / d, f = (up[c] - z) / d, wet = z < 0 || col === WATER[0];
            if (!wet) {
              const steep = hypot(e, f); col = mix(col, ROCK, smooth(0.55, 0.95, steep)); if (z > 300) col = mix(col, SNOW, smooth(340, 460, z) * out.snow * smooth(1.3, 0.8, steep));
              const l = (0.62 * e - 0.62 * f) * 1.6, light = clamp(1 - l * 0.62 / sqrt(1 + 2.56 * steep * steep), 0.42, 1.4), edge = s === 1 && (floor(z / line) !== floor(left / line) || floor(z / line) !== floor(up[c] / line)) ? floor(max(z, left, up[c]) / line) % 4 ? 0.93 : 0.82 : 1; col = [col[0] * light * edge, col[1] * light * edge, col[2] * light * edge];          // light from the north-west, and lines of equal height
            } else if (net && (left >= 0 || up[c] >= 0)) col = mix(col, SNOW, 0.35);
            const o = ((s === 1 ? 0 : r * m) + c) * 4; I.data[o] = col[0]; I.data[o + 1] = col[1]; I.data[o + 2] = col[2]; I.data[o + 3] = 255; up[c] = left = z;
          }
          if (s === 1) { g.putImageData(I, 0, r); if (++few % 8 === 0) yield; }
        }
        if (s > 1) { const t = document.createElement('canvas'); t.width = t.height = m; t.getContext('2d').putImageData(I, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(t, 0, 0, n, n); yield; }
      }
      if (net) yield* net.prepare(x - R, y - R, x + R, y + R);
    }
    /* Goes on with the map for so many milliseconds and draws it when something is new. marks: a function that tells what is on it now */
    tick(ms, marks) {
      const job = this.job, t0 = performance.now(); if (job) do { if (job.next().done) { this.job = null; break; } } while (performance.now() - t0 < ms);
      if (!job && this.old === 0) return; if (job && this.job && this.count++ % 6) return; this.old = this.job ? 1 : 0; this.draw(marks());
    }
    /* something on it has changed */
    touch() { this.old = -1; }
    /* from the world to the picture and, in the page's own pixels, back */
    to(x, y) { const n = this.canvas.width, k = n / this.span; return [n / 2 + (x - this.x) * k, n / 2 - (y - this.y) * k]; }
    from(px, py) { const n = this.canvas.clientWidth, k = this.span / n; return [this.x + (px - n / 2) * k, this.y - (py - n / 2) * k]; }
    draw(q /*: Marks */) {
      const { g, T, canvas, span } = this, n = canvas.width, u = n / canvas.clientWidth, k = n / span, net = T.net, wide = span > 5000 ? 0.75 : span > 3000 ? 1 : 1.35, dot = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r * u, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 2 * u; g.strokeStyle = '#fff'; g.stroke(); };
      g.setLineDash([]); g.imageSmoothingEnabled = true; g.drawImage(this.ground, 0, 0, n, n); g.lineJoin = g.lineCap = 'round';
      if (net) roads(g, T, this.x, this.y, n, k, [3.4, 2.4, 1.8].map(w => w * wide * u), 1.8 * u, [5 * u, 4 * u]);
      else { const path = () => { g.beginPath(); for (let i = 0; i < T.N; i += 3) g.lineTo(...this.to(T.x[i], T.y[i])); g.closePath(); }; path(); g.strokeStyle = '#0008'; g.lineWidth = max(7 * u, 16 * k); g.stroke(); path(); g.strokeStyle = C('ivory'); g.lineWidth = max(4 * u, 11 * k); g.stroke(); const [a, b] = this.to(T.x[0], T.y[0]); g.save(); g.translate(a, b); g.rotate(-Math.atan2(T.ty[0], T.tx[0])); g.fillStyle = C('garnet-lit'); g.fillRect(-2 * u, -8 * u, 4 * u, 16 * u); g.restore(); }
      const trace = (l, a, b, colour, loop) => { g.beginPath(); for (let m = a; ; m = loop ? (m + 1) % l.M : m + 1) { g.lineTo(...this.to(l.x[m], l.y[m])); if (m === b || !loop && m > b) break; } g.lineWidth = 7 * u; g.strokeStyle = '#0007'; g.stroke(); g.lineWidth = 4 * u; g.strokeStyle = colour; g.stroke(); };
      if (q.course) trace(q.course.line, q.course.from, q.course.to, C('garnet-lit'), false); if (q.route) trace(q.route.line, min(q.at, q.route.loop ? q.at : q.route.end), q.route.end, WAY, q.route.loop);
      /* the names, where there is room between them */
      const said /*: Number[][] */ = [], write = (x, y, t) => { if (x < 40 * u || x > n - 40 * u || y < 24 * u || y > n - 34 * u || said.some(s => Math.abs(s[0] - x) < 96 * u && Math.abs(s[1] - y) < 22 * u)) return; said.push([x, y]); g.font = `500 ${13 * u}px ${Dial.FACE}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 3.5 * u; g.strokeStyle = '#0b1310cc'; g.strokeText(t, x, y - 8 * u); g.fillStyle = C('ivory'); g.fillText(t, x, y - 8 * u); };
      { const [a, b] = this.to(q.car.p[0], q.car.p[1]); said.push([a, b]); } if (net) { const near = [...net.nodes].filter(J => J.kind !== 'joint' && J.name).map(J => ({ J, d: hypot(J.x - this.x, J.y - this.y) })).sort((a, b) => a.d - b.d); for (const { J } of near) write(...this.to(J.x, J.y), J.name); } else for (const [f, name] of T.names) { const i = floor(f * T.N) % T.N; write(...this.to(T.x[i], T.y[i]), name); }
      for (const o of q.others) { const [a, b] = this.to(o[0], o[1]); dot(a, b, 5, C('copper')); } if (q.to) { const [a, b] = this.to(q.to.x, q.to.y), c = clamp(a, 10 * u, n - 10 * u), d = clamp(b, 10 * u, n - 10 * u); dot(c, d, 7, WAY); }          // at the edge while it is farther than the map reaches
      { const [a, b] = this.to(q.car.p[0], q.car.p[1]), s = 1.15 * u; g.save(); g.translate(a, b); g.rotate(-q.car.yaw + Math.PI / 2); g.beginPath(); g.moveTo(0, -12 * s); g.lineTo(8 * s, 9 * s); g.lineTo(0, 5 * s); g.lineTo(-8 * s, 9 * s); g.closePath(); g.fillStyle = C('garnet-lit'); g.fill(); g.lineWidth = 2 * u; g.strokeStyle = '#fff'; g.stroke(); g.restore(); }
      if (q.pick) { const [a, b] = this.to(q.pick.x, q.pick.y), s = u; g.beginPath(); g.moveTo(a, b); g.bezierCurveTo(a - 5 * s, b - 9 * s, a - 11 * s, b - 14 * s, a - 11 * s, b - 21 * s); g.arc(a, b - 21 * s, 11 * s, Math.PI, 0); g.bezierCurveTo(a + 11 * s, b - 14 * s, a + 5 * s, b - 9 * s, a, b); g.closePath(); g.fillStyle = C('garnet-lit'); g.fill(); g.lineWidth = 2 * u; g.strokeStyle = '#fff'; g.stroke(); g.beginPath(); g.arc(a, b - 21 * s, 4 * s, 0, 7); g.fillStyle = '#fff'; g.fill(); }
      /* which way is north */
      g.save(); g.translate(n - 24 * u, 30 * u); g.beginPath(); g.moveTo(0, -16 * u); g.lineTo(6 * u, 0); g.lineTo(-6 * u, 0); g.closePath(); g.fillStyle = C('ivory'); g.strokeStyle = '#0b1310cc'; g.lineWidth = 3 * u; g.stroke(); g.fill(); g.font = `500 ${13 * u}px ${Dial.FACE}`; g.textAlign = 'center'; g.strokeText('N', 0, 14 * u); g.fillText('N', 0, 14 * u); g.restore();
    }
  }
  /* A round length for the scale: at most `most` metres, in the unit chosen. Returns metres and what to call them */
  const scale = (most, mph) => { const unit = mph ? most < 1609 ? 0.3048 : 1609.34 : most < 1000 ? 1 : 1000, v = most / unit, p = 10 ** floor(Math.log10(v)), r = [5, 2, 1].map(q => q * p).find(q => q <= v) || p; return { m: r * unit, text: `${r} ${mph ? unit < 1 ? 'ft' : 'mi' : unit === 1 ? 'm' : 'km'}` }; };
  window.Atlas = Object.assign(Atlas, { roads, scale });
})();
