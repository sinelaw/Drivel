/* Car against car. Each car's body is a solid of flat faces: upright sides with the corners cut off, and above the waistline a cabin that leans in.
   Where two of them overlap, metal is being crushed: they push each other apart with a force that grows with the depth, and hardly spring back.
   The same force acts on both cars, the other way round, at the same points, so whatever speed and spin one gains the other loses. Rubbing along
   each other drags as well. Nothing here sets how a car moves: the forces do, through its weight and its inertia, along with those of the tyres. */
(function (root) {
  const { min, max, abs, sqrt, hypot } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const CRUSH = 1.4e6, RUB = 0.35;                                                 // newtons for a metre of depth, and friction of panel on panel

  /** type Hull = { P: Number[][], F: { I: Number[], n: Number[] }[], r: Number, at: Number[][], n: Number[][], o: Float64Array } */
  /** type Car = {
   *   spec: { wid: Number, cg: Number, hgt: Number, len: Number }, nose: Number, tail: Number,
   *   p: Number[], v: Number[], o: Number[], R: Float64Array, m: Number, I: Number[], shell?: Hull,
   * } */

  /* The solid, in the car's own axes. A ring is eight corners, from how far it reaches ahead, back and to the side, and how much is cut off its corners. */
  /** function hull(car: Car) => Hull */
  function hull(car) {
    const s = car.spec, hy = s.wid / 2, up = z => z - s.cg, P = [], F = [];
    const ring = (f, b, y, cut, z) => { const at = P.length; for (const [x, w] of [[f, y - cut], [f - cut, y], [b + cut, y], [b, y - cut], [b, cut - y], [b + cut, -y], [f - cut, -y], [f, cut - y]]) P.push([x, w, z]); return at; };
    const waist = up(s.hgt * 0.55), low = ring(car.nose, car.tail, hy, 0.24, up(0.17)), mid = ring(car.nose, car.tail, hy, 0.24, waist), top = ring(car.nose - s.len * 0.44, car.tail + s.len * 0.20, hy * 0.68, 0.24, up(s.hgt - 0.03));
    const face = I => { const [a, b, c] = I.map(i => P[i]), u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n); F.push({ I, n: n.map(q => q / l) }); };
    for (const [a, b] of [[low, mid], [mid, top]]) for (let k = 0; k < 8; k++) { const m = (k + 1) % 8; face([a + k, a + m, b + m, b + k]); }
    face([0, 1, 2, 3, 4, 5, 6, 7].map(k => top + k)); face([7, 6, 5, 4, 3, 2, 1, 0].map(k => low + k));
    return { P, F, r: max(...P.map(p => hypot(...p))), at: P.map(() => [0, 0, 0]), n: F.map(() => [0, 0, 0]), o: new Float64Array(F.length) };
  }
  /* where its corners and faces are now, measured from the point c */
  /** function turn(h: Hull, car: Car, c: Number[]) => Undefined */
  function turn(h, car, c) {
    const R = car.R, x = car.p[0] - c[0], y = car.p[1] - c[1], z = car.p[2] - c[2];
    h.P.forEach((p, i) => { const q = h.at[i]; q[0] = x + R[0] * p[0] + R[1] * p[1] + R[2] * p[2]; q[1] = y + R[3] * p[0] + R[4] * p[1] + R[5] * p[2]; q[2] = z + R[6] * p[0] + R[7] * p[1] + R[8] * p[2]; });
    h.F.forEach((f, i) => { const p = f.n, n = h.n[i], a = h.at[f.I[0]]; n[0] = R[0] * p[0] + R[1] * p[1] + R[2] * p[2]; n[1] = R[3] * p[0] + R[4] * p[1] + R[5] * p[2]; n[2] = R[6] * p[0] + R[7] * p[1] + R[8] * p[2]; h.o[i] = n[0] * a[0] + n[1] * a[1] + n[2] * a[2]; });
  }
  /* how far the other solid stays in front of face i: below zero it reaches through */
  const gap = (h, i, other) => { const n = h.n[i]; let g = 1e9; for (const q of other.at) { const d = n[0] * q[0] + n[1] * q[1] + n[2] * q[2]; if (d < g) g = d; } return g - h.o[i]; };

  /* a force f on the car at the point r from its centre, for a time dt */
  /** function shove(car: Car, r: Number[], f: Number[], dt: Number) => Undefined */
  function shove(car, r, f, dt) {
    const R = car.R, k = dt / car.m, x = r[1] * f[2] - r[2] * f[1], y = r[2] * f[0] - r[0] * f[2], z = r[0] * f[1] - r[1] * f[0]; car.v[0] += f[0] * k; car.v[1] += f[1] * k; car.v[2] += f[2] * k;
    car.o[0] += dt * (R[0] * x + R[3] * y + R[6] * z) / car.I[0]; car.o[1] += dt * (R[1] * x + R[4] * y + R[7] * z) / car.I[1]; car.o[2] += dt * (R[2] * x + R[5] * y + R[8] * z) / car.I[2];
  }
  /** const speedAt: (Car, Number[]) => Number[] */
  const speedAt = (car, r) => { const R = car.R, o = car.o, a = R[0] * o[0] + R[1] * o[1] + R[2] * o[2], b = R[3] * o[0] + R[4] * o[1] + R[5] * o[2], c = R[6] * o[0] + R[7] * o[1] + R[8] * o[2]; return [car.v[0] + b * r[2] - c * r[1], car.v[1] + c * r[0] - a * r[2], car.v[2] + a * r[1] - b * r[0]]; };

  class Pair {
    /** method constructor(a: Car, b: Car) => Undefined */
    constructor(a, b) { this.a = a; this.b = b; this.ha = a.shell ||= hull(a); this.hb = b.shell ||= hull(b); this.face = -1; this.on = false; this.hit = 0; this.rub = 0; this.where = [0, 0, 0]; }
    /* Push the two apart for a time dt, if they touch. hit: how fast they met, in the moment they do. rub: power lost in rubbing. Returns whether they touch. */
    step(dt) {
      const { a, b, ha, hb } = this; this.hit = this.rub = 0;
      if ((a.p[0] - b.p[0]) ** 2 + (a.p[1] - b.p[1]) ** 2 + (a.p[2] - b.p[2]) ** 2 > (ha.r + hb.r) ** 2) { this.on = false; return false; }
      turn(ha, a, a.p); turn(hb, b, a.p); const n = ha.F.length, g = i => i < n ? gap(ha, i, hb) : gap(hb, i - n, ha);
      if (!this.on && this.face >= 0 && g(this.face) > 0) return false;                // the face that kept them apart a moment ago still does
      let best = -1, far = -1e9; for (let i = 0; i < 2 * n; i++) { const d = g(i); if (d > 0) { this.face = i; this.on = false; return false; } if (d > far) { far = d; best = i; } }
      /* They push square to the face they met at, for as long as they touch, unless another one is clearly nearer: in a deep dent the nearest way out can be the wrong one */
      const fresh = !this.on; if (fresh || far > g(this.face) * 0.35) this.face = best; this.on = true;
      const own = this.face < n, H = own ? ha : hb, K = own ? hb : ha, i = own ? this.face : this.face - n, N = H.n[i], A = own ? a : b, B = own ? b : a;
      /* the other car's face that looks this way, cut down to what lies over this one */
      let m = 0, d = 2; K.n.forEach((q, k) => { const e = q[0] * N[0] + q[1] * N[1] + q[2] * N[2]; if (e < d) { d = e; m = k; } });
      let poly = K.F[m].I.map(k => K.at[k]); const I = H.F[i].I;
      for (let k = 0; k < I.length && poly.length; k++) {
        const p = H.at[I[k]], q = H.at[I[(k + 1) % I.length]], ex = q[0] - p[0], ey = q[1] - p[1], ez = q[2] - p[2], c = [ey * N[2] - ez * N[1], ez * N[0] - ex * N[2], ex * N[1] - ey * N[0]], lim = c[0] * p[0] + c[1] * p[1] + c[2] * p[2], cut = [];
        for (let j = 0; j < poly.length; j++) { const s = poly[j], t = poly[(j + 1) % poly.length], u = c[0] * s[0] + c[1] * s[1] + c[2] * s[2] - lim, w = c[0] * t[0] + c[1] * t[1] + c[2] * t[2] - lim; if (u <= 0) cut.push(s); if (u < 0 && w > 0 || u > 0 && w < 0) { const f = u / (u - w); cut.push([s[0] + (t[0] - s[0]) * f, s[1] + (t[1] - s[1]) * f, s[2] + (t[2] - s[2]) * f]); } }
        poly = cut;
      }
      const deep = p => H.o[i] - (N[0] * p[0] + N[1] * p[1] + N[2] * p[2]); poly = poly.filter(p => deep(p) > 0);
      if (!poly.length) { let q = K.at[0]; for (const p of K.at) if (deep(p) > deep(q)) q = p; poly = [q]; }
      const D = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], c = poly.length, light = 0.25 / (1 / a.m + 1 / b.m) / c; let closing = 0; const F = [];
      for (const p of poly) {
        const e = deep(p), ra = p, rb = [p[0] - D[0], p[1] - D[1], p[2] - D[2]], va = speedAt(a, ra), vb = speedAt(b, rb), sgn = own ? 1 : -1;
        const u = [(vb[0] - va[0]) * sgn, (vb[1] - va[1]) * sgn, (vb[2] - va[2]) * sgn], un = u[0] * N[0] + u[1] * N[1] + u[2] * N[2], t = [u[0] - un * N[0], u[1] - un * N[1], u[2] - un * N[2]], tl = hypot(t[0], t[1], t[2]);
        const push = CRUSH / c * e * (un < 0 ? 1 + 0.5 * min(1, -un) : 1 - 0.96 * clamp((un - 0.1) / 0.6, 0, 1)), drag = tl > 1e-6 ? min(RUB * push, tl * light / dt) / tl : 0;
        closing = max(closing, -un); this.rub += drag * tl * tl; this.where = [p[0] + a.p[0], p[1] + a.p[1], p[2] + a.p[2]]; F.push([ra, rb, [(push * N[0] - drag * t[0]) * sgn, (push * N[1] - drag * t[1]) * sgn, (push * N[2] - drag * t[2]) * sgn]]);
      }
      for (const [ra, rb, f] of F) { shove(b, rb, f, dt); shove(a, ra, [-f[0], -f[1], -f[2]], dt); }
      if (fresh) this.hit = closing; return true;
    }
  }
  const api = { Pair, hull };
  root.Contact = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
