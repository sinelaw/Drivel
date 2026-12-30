/* The shape of a stone. A ball is cut by random planes like broken rock and then weathered: rounded boulders, broken blocks, bedded slabs and upright fins, each cut five times over.
   Every stone is a blend of two shapes of its type, stretched and tilted its own way. All of that follows from the few numbers a stone is given, so what ground.js draws and what smash.js
   lets the cars run into are one and the same. One unit across, z up. */
(function (root) {
  const { sin, cos, PI, min, max, abs, floor, sqrt, hypot } = Math, TAU = PI * 2, FORMS = 5, ROWS = FORMS * 4, TYPES = { boulder: 0, block: 1, slab: 2, fin: 3 };
  /* form k: from a direction to the point of the surface that lies there */
  let made = null;
  const forms = () => {
    if (made) return made; let sd = 41; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, L = [];
    for (let k = 0; k < ROWS; k++) {
      const type = floor(k / FORMS), cuts = Array.from({ length: [9, 15, 13, 12][type] }, () => { const a = rnd() * TAU, u = type > 1 ? rnd() * .9 - .35 : rnd() * 1.7 - .7, q = sqrt(1 - u * u); return [cos(a) * q, sin(a) * q, u, type ? .50 + rnd() * .34 : .74 + rnd() * .20]; }), o = [rnd() * 9, rnd() * 9, rnd() * 9], soft = type ? .06 : .16, size = [[1.18, 1.02, .86], [1.14, 1.02, .98], [1.42, 1.14, .58], [1.02, .74, 1.34]][type], lean = type === 3 ? .18 + rnd() * .25 : 0, beds = 5 + rnd() * 4;
      if (type === 2) cuts.push([.10, .06, .99, .56 + rnd() * .16]); const wave = (v, f, s) => sin(v[0] * f + o[0] + s) * sin(v[1] * f * 1.1 + o[1] + s * 2) + sin(v[2] * f * .9 + o[2] + s * 3) * .6;
      L.push(v => {
        let r = 1; for (const c of cuts) { const d = v[0] * c[0] + v[1] * c[1] + v[2] * c[2]; if (d > .05) { const e = c[3] / d; r = r < e ? r - max(0, soft - (e - r)) * .25 : e; } } r *= 1 + (type ? .030 : .055) * wave(v, type ? 4 : 2.6, 0) + .018 * wave(v, 9, 1) + .010 * wave(v, 19, 2); const z = v[2] * r;
        if (type === 2) { const b = z * beds + wave(v, 2, 3) * .25, s = sin(floor(b) * 12.9 + o[0]) * .5 + .5; r *= 1 - .13 * s * (1 - abs(v[2])); }   // beds of harder and softer rock
        return [(v[0] * r + lean * z) * size[0], v[1] * r * size[1], max(-.5, z * size[2])];
      });
    }
    made = L; return L;
  };
  /* What becomes of one stone. r: { x, y, z: the ground, size: about its half width in metres, type: a name of TYPES, id: any number from 0 to 1 that belongs to this one }.
     a, b, mix: its two shapes and how much of the second. at: its middle. tilt: turned about x, y and z, z first. scale: along its own axes. grain: a spare number */
  const pose = r => {
    let s = floor(r.id * 2147483000) + 1; const h = () => (s = s * 16807 % 2147483647) / 2147483647; h(); h(); const type = TYPES[r.type] ?? 0, a = type * FORMS + floor(h() * FORMS), b = type * FORMS + floor(h() * FORMS), lean = type === 2 ? .22 : .5, high = r.size * (.82 + h() * .4);
    const at = [r.x, r.y, r.z + r.size * (.14 - h() * .26)], tilt = [(h() - .5) * lean, (h() - .5) * lean, h() * TAU], scale = [r.size * (.80 + h() * .45), r.size * (.80 + h() * .45), high]; return { type, a, b, at, tilt, scale, mix: h() * .99, grain: h() * .99 };
  };
  const AROUND = Array.from({ length: 46 }, (_, i) => { const z = 1 - (i + .5) / 46 * 2, q = sqrt(1 - z * z), a = i * 2.399963; return [cos(a) * q, sin(a) * q, z]; });
  /* points on its surface, measured from its middle */
  const points = r => {
    const { a, b, mix, tilt, scale } = pose(r), F = forms(), [cx, cy, cz] = tilt.map(cos), [sx, sy, sz] = tilt.map(sin);
    return AROUND.map(v => { const A = F[a](v), B = F[b](v), [x0, y0, z0] = [0, 1, 2].map(k => (A[k] + (B[k] - A[k]) * mix) * scale[k]), x1 = x0 * cz - y0 * sz, y1 = x0 * sz + y0 * cz, x2 = x1 * cy + z0 * sy, z2 = z0 * cy - x1 * sy; return [x2, y1 * cx - z2 * sx, y1 * sx + z2 * cx]; });
  };
  /* The solid of flat faces that just holds a set of points: its corners P, and faces F with the corners I of each, counted against the clock from outside, and its direction n */
  const wrap = P => {
    const face = (a, b, c) => { const [p, q, r] = [P[a], P[b], P[c]], u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(n[0], n[1], n[2]) || 1; return { I: [a, b, c], n: n.map(x => x / l), o: (n[0] * p[0] + n[1] * p[1] + n[2] * p[2]) / l }; }, over = (f, p) => f.n[0] * p[0] + f.n[1] * p[1] + f.n[2] * p[2] - f.o;
    const most = f => P.reduce((b, p, i) => f(p) > f(P[b]) ? i : b, 0), a = most(p => p[0]), b = most(p => -p[0]), c = most(p => { const u = [0, 1, 2].map(k => P[b][k] - P[a][k]), v = [0, 1, 2].map(k => p[k] - P[a][k]); return hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); }), g = face(a, b, c), d = most(p => abs(over(g, p)));
    const [x, y, z] = over(g, P[d]) > 0 ? [a, c, b] : [a, b, c]; let F = [face(x, y, z), face(x, d, y), face(y, d, z), face(z, d, x)];
    P.forEach((p, i) => { const seen = F.filter(f => over(f, p) > 1e-6); if (!seen.length) return; const edges = new Set(seen.flatMap(({ I }) => [`${I[0]},${I[1]}`, `${I[1]},${I[2]}`, `${I[2]},${I[0]}`])); F = F.filter(f => !seen.includes(f)); for (const e of edges) { const [u, v] = e.split(',').map(Number); if (!edges.has(`${v},${u}`)) F.push(face(u, v, i)); } });
    const used = [...new Set(F.flatMap(f => f.I))], to = new Map(used.map((i, k) => [i, k])); return { P: used.map(i => P[i]), F: F.map(f => ({ I: f.I.map(i => to.get(i) ?? 0), n: f.n })) };
  };
  const api = { FORMS, ROWS, TYPES, forms, pose, points, wrap };
  root.Stone = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
