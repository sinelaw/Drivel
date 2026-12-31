/* Road wear: potholes, sunken cracked areas, patches and rough asphalt on the open road.
   There is one description of the damage. feel() gives its height to the tyres and sheets() draws it, so what is seen is what is driven over.
   Nothing here moves the car or the camera: a bump is only ever a change of road height that the suspension has to deal with.

   s: metres along the road, d: metres to the left of its middle. Damage is listed in cells of CELL metres and follows from the seed. */
(function (root) {
  const { sin, cos, min, max, abs, floor, ceil, sqrt, hypot, atan2, PI } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const CELL = 32, DS = 2, SPAN = 1.6;                                    // SPAN: a pothole's picture covers this many metres each way

  /* How worn the road is in each kind of place, 0 to 1: frost in the mountains, heat in the desert */
  /** const AGE: Dict<Number> */
  const AGE = { hills: 0.62, cliffs: 0.62, cape: 0.5, beach: 0.42, hairpins: 0.72, ledge: 0.85, summit: 1, valley: 0.66, plains: 0.58, desert: 0.8, canyon: 0.9 };

  /* ---- the potholes: length, width and depth in metres ---- */
  const HOLES = [[0.62, 0.50, 0.040], [0.88, 0.62, 0.055], [0.50, 0.56, 0.035], [1.10, 0.74, 0.065], [0.74, 0.84, 0.050], [0.42, 0.38, 0.030], [1.02, 0.52, 0.045], [0.80, 0.70, 0.060]].map(([l, w, h], k) => ({ l, w, h, k, p: [k * 1.7, k * 2.9 + 1, k * 4.3 + 2] }));
  /* 0 at the broken edge, 1 on the floor of the hole */
  const inside = (H, x, y) => { const a = atan2(y, x), r = 0.90 + 0.09 * sin(2 * a + H.p[0]) + 0.07 * sin(3 * a + H.p[1]) + 0.035 * sin(7 * a + H.p[2]) + 0.02 * sin(13 * a + H.p[0]); return 1 - smooth(0.70, 1, hypot(x / (H.l / 2), y / (H.w / 2)) / r); };
  const depth = (H, x, y) => { const q = inside(H, x, y); return q <= 0 ? 0 : H.h * q * (0.88 + 0.12 * sin(x * 13 + H.p[1]) * sin(y * 15 + H.p[2])); };

  /* What a wheel does over a hole. A round tyre bridges a narrow gap and rides over the edge gradually, so its path is the hole traced by a circle of the
     tyre's radius. The tread is flexible across its width, so the strips of it are averaged. */
  const GX = 81, GY = 81, GS = SPAN / 80, R = 0.32, REACH = 9;
  const felt = HOLES.map(H => {
    const D = new Float32Array(GX * GY), E = new Float32Array(GX * GY), Z = new Float32Array(GX * GY), X = new Float32Array(GX * GY), Y = new Float32Array(GX * GY), at = (A, i, j) => i < 0 || j < 0 || i >= GX || j >= GY ? 0 : A[j * GX + i];
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) D[j * GX + i] = -depth(H, (i - 40) * GS, (j - 40) * GS);
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { let z = -1; for (let k = -REACH; k <= REACH; k++) z = max(z, at(D, i + k, j) - (R - sqrt(R * R - k * k * GS * GS))); E[j * GX + i] = z; }
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { let z = 0; for (let k = -4; k <= 4; k++) z += at(E, i, j + k); Z[j * GX + i] = z / 9; }
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { X[j * GX + i] = (at(Z, i + 1, j) - at(Z, i - 1, j)) / (2 * GS); Y[j * GX + i] = (at(Z, i, j + 1) - at(Z, i, j - 1)) / (2 * GS); }
    return { Z, X, Y };
  });

  /* T: the track, net: its roads */
  function open(T, net) {
    const seed = net.seed || 1, cells = new Map();
    const hash = (i, j) => { let h = Math.imul(i + 11, 374761393) + Math.imul(j + 5, 668265263) + Math.imul(seed, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
    const wave = (x, j) => { const i = floor(x), t = smooth(0, 1, x - i); return lerp(hash(i, j), hash(i + 1, j), t); };
    /* On the road network a place is known by its road and how far along it is, because the numbers of nodes are used again for other roads. Byroads are narrower and more worn. */
    const run = s => net.runOf(floor(s / DS)), half = s => T.hw[floor(s / DS)], worn = net.worn;
    /* good and bad stretches a few hundred metres long */
    const age = s => { const q = run(s); return clamp((AGE[net.zone(s).k] ?? 0.6) * (q && q.cls ? 1.25 : 1) * (0.25 + 1.15 * (q ? wave((s - q.i0 * DS) / 210, 901 + q.salt | 0) : wave(s / 210, 901))), 0, 1); };
    /* the list for one cell. kind 0: pothole, 1: patch, 2: cracked and sunken, 3: a single crack. l, w: length and width. z: height of its middle */
    const cell = c => {
      const s0 = c * CELL, R = run(s0), id = R ? R.salt + c - R.i0 * DS / CELL : c; const old = cells.get(id); if (old && old.c === c) return old; if (cells.size > 600) cells.clear();
      let n = 0; const HW = half(s0 + 1), dirt = R ? R.cls === 2 : false, r = () => hash(id | 0, ++n), a = age(min(s0 + CELL / 2, R ? R.i1 * DS - 1 : 1e12)), a0 = age(s0), a1 = a * 2 - a0, list = [], L = { c, a0, a1: R ? clamp(a1, 0, 1) : a1, list }; if (R && R.kind) return L;
      const put = (kind, v, l, w, d, z, flip = false) => { if (abs(d) + w / 2 > HW - 0.12) return; const o = { kind, v, l, w, d, z, flip, s: s0 + l / 2 + 0.05 + r() * (CELL - l - 0.1) }; if (R && (o.s + o.l / 2 > R.i1 * DS - 2 || worn(o.s - o.l / 2) < 1 || worn(o.s + o.l / 2) < 1)) return; for (const q of list) if (o.kind < 3 && q.kind < 3 && abs(q.s - o.s) < (q.l + o.l) / 2 + 0.1 && abs(q.d - o.d) < (q.w + o.w) / 2 + 0.05) return; list.push(o); };
      const some = x => floor(x + r()), track = () => (r() < 0.5 ? -1 : 1) * (2.1 + (r() < 0.5 ? -0.78 : 0.78) + (r() - 0.5) * 0.9) * HW / 4.3;         // most damage is where wheels run
      for (let k = dirt ? 0 : some(a * 0.55); k > 0; k--) { const l = 1.4 + r() * 3.2, w = 0.9 + r() * 1.3; put(1, floor(r() * 4), l, w, clamp(track(), -HW + w / 2 + 0.2, HW - w / 2 - 0.2), r() < 0.6 ? 0.004 + r() * 0.006 : -0.006 - r() * 0.008); }
      for (let k = some(a * a * (dirt ? 2.2 : 1.5)); k > 0; k--) { const H = HOLES[floor(r() * HOLES.length)]; put(0, H.k, SPAN, H.w + 0.3, r() < 0.8 ? track() : (r() - 0.5) * 7, -H.h, r() < 0.5); }
      for (let k = dirt ? 0 : some(a * 0.9); k > 0; k--) { const l = 1.8 + r() * 2.6, w = 1.1 + r() * 0.9; put(2, floor(r() * 2), l, w, clamp(track(), -HW + w / 2 + 0.15, HW - w / 2 - 0.15), -0.006 - r() * 0.012); }
      for (let k = dirt ? 0 : some(a * 2.2); k > 0; k--) { const across = r() < 0.45; put(3, across ? 1 : 0, across ? 0.9 : 5 + r() * 7, across ? 3.2 + r() * 0.8 : 0.9, across ? (r() < 0.5 ? -1 : 1) * 2.1 : (r() - 0.5) * 7, 0); }
      cells.set(id, L); return L;
    };
    /* Height the damage adds under a wheel, and its slope along and across the road */
    const feel = (s, d, o) => {
      o.z = o.s = o.d = 0; o.hole = false; const e = half(s) - abs(d), wo = worn(s); if (e <= 0 || s < 0 || wo <= 0) return o; const L = cell(floor(s / CELL));
      const a = lerp(L.a0, L.a1, s / CELL - floor(s / CELL)) * smooth(0, 0.4, e) * wo;     // uneven asphalt, millimetres high
      const p = s * 2.03 + d * 0.7, q = s * 4.9 - d * 1.9 + 1, t = s * 9.1 + d * 3.1; o.z = a * (0.0042 * sin(p) + 0.0022 * sin(q) + 0.0010 * sin(t)); o.s = a * (0.0085 * cos(p) + 0.0108 * cos(q) + 0.0091 * cos(t)); o.d = a * (0.0029 * cos(p) - 0.0042 * cos(q) + 0.0031 * cos(t));
      for (let n = 0; n < L.list.length; n++) {
        const k = L.list[n], x = s - k.s, y = d - k.d; if (k.kind === 3 || abs(x) >= k.l / 2) continue;
        if (k.kind === 0) {
          if (abs(y) >= SPAN / 2) continue; const m = k.flip ? -1 : 1, f = m * x / GS + 40, g = y / GS + 40, i = clamp(floor(f), 0, GX - 2), j = clamp(floor(g), 0, GY - 2), u = f - i, v = g - j, c = j * GX + i, F = felt[k.v], get = A => lerp(lerp(A[c], A[c + 1], u), lerp(A[c + GX], A[c + GX + 1], u), v), z = get(F.Z);
          if (z < -0.002) o.hole = true; o.z += z; o.s += m * get(F.X); o.d += get(F.Y);
        } else {                                                                      // edges ramp over the length a tyre takes to climb them; a sunken area is a shallow bowl
          if (abs(y) >= k.w / 2) continue; const ra = k.kind === 1 ? 0.10 : k.l / 2, rb = k.kind === 1 ? 0.10 : k.w / 2, u = min(1, (k.l / 2 - abs(x)) / ra), v = min(1, (k.w / 2 - abs(y)) / rb), U = u * u * (3 - 2 * u), V = v * v * (3 - 2 * v);
          o.z += k.z * U * V; o.s -= (x > 0 ? 1 : -1) * k.z * V * 6 * u * (1 - u) / ra; o.d -= (y > 0 ? 1 : -1) * k.z * U * 6 * v * (1 - v) / rb;
        }
      }
      return o;
    };
    return { cell: c => cell(c).list, feel, age, half, CELL };
  }

  /* ---- the pictures: 4 x 4 tiles. Two rows of potholes, a row of patches, then two areas of crazed asphalt, a long crack and a crack across ---- */
  function atlas(low) {
    const S = low ? 192 : 256, A = S * 4, col = new Uint8Array(A * A * 4), nor = new Uint8Array(A * A * 4); let q = 99; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
    const lat = Array.from({ length: 4096 }, rnd), n1 = (x, y) => { const i = floor(x), j = floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), g = (a, b) => lat[((a & 63) + (b & 63) * 64)]; return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v); };
    /* distance to the nearest edge between cells of broken asphalt, and which cell */
    const crazed = (x, y) => { const i = floor(x), j = floor(y); let a = 9, b = 9; for (let p = i - 1; p <= i + 1; p++) for (let r = j - 1; r <= j + 1; r++) { const h = lat[(p * 7 + r * 131) & 4095], k = lat[(p * 57 + r * 23 + 900) & 4095], e = hypot(p + 0.15 + h * 0.7 - x, r + 0.15 + k * 0.7 - y); if (e < a) { b = a; a = e; } else if (e < b) b = e; } return b - a; };
    const H = new Float32Array(S * S);
    for (let t = 0; t < 16; t++) {
      const X0 = t % 4 * S, Y0 = (t >> 2) * S; let step = 1;
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const x = (i + 0.5) / S * 2 - 1, y = (j + 0.5) / S * 2 - 1, edge = 1 - smooth(0.86, 0.97, max(abs(x), abs(y))), g = rnd(), k = ((Y0 + j) * A + X0 + i) * 4; let v = 188 + (g - 0.5) * 60, tint = [1, 1, 1], a = 0, h = 0, dep = 0;
        if (t < 8) {
          const P = HOLES[t], mx = x * SPAN / 2, my = y * SPAN / 2, m = inside(P, mx, my), wide = inside({ ...P, l: P.l * 1.32, w: P.w * 1.36 }, mx, my), stone = n1(mx * 46 + t * 9, my * 46), dust = n1(mx * 7 + 3, my * 7 + t); dep = depth(P, mx, my); h = -dep + (m > 0.3 ? stone * 0.010 : 0); step = SPAN / S;
          const c = crazed(mx * 7 + t * 3, my * 7), cr = (1 - smooth(0.03, 0.09, c)) * wide;
          v *= 1 - 0.55 * cr; a = max(cr * 0.85, smooth(0, 0.25, m), wide * 0.25);
          if (m > 0) { const base = lerp(112, 170, smooth(0.45, 0.85, stone)) * (0.78 + 0.35 * dust) + (g - 0.5) * 34, rim = smooth(0, 0.25, m) * (1 - smooth(0.35, 0.8, m)); v = lerp(v, base * (1 - 0.42 * rim), smooth(0, 0.3, m)); tint = [1 + 0.03 * m, 1, 1 - 0.05 * m]; }
        } else if (t < 12) {
          const b = 0.90 + 0.02 * (n1(i / 9, t * 3) + n1(t * 5, j / 9)) - 0.02, e = max(abs(x), abs(y)), seal = smooth(b - 0.055, b - 0.035, e) * (1 - smooth(b, b + 0.02, e)); a = 1 - smooth(b, b + 0.02, e); v = (t & 1 ? 128 : 150) + (t === 11 ? 62 : 0) + (g - 0.5) * 44 + (n1(i / 30, j / 30 + t) - 0.5) * 26; v = lerp(v, 78 + g * 14, seal); a *= 0.95; h = a * 0.006; step = 0.012;
        } else if (t < 14) {
          const m = (1 - smooth(0.35, 0.92, hypot(x, y) * (0.85 + 0.35 * n1(x * 3 + t * 7, y * 3)))), wx = x * 4.6 + n1(x * 5, y * 5 + t) * 0.7 + t * 5, wy = y * 3.4 + n1(x * 5 + 9, y * 5) * 0.7, c = crazed(wx, wy), l = 1 - smooth(0.02, 0.075, c); v = lerp(176, 70, l) + (g - 0.5) * 30; a = m * max(l * 0.92, 0.30); h = -l * m * 0.008; step = 0.012;
        } else {
          const u = t === 14 ? x : y, w = t === 14 ? y : x, mid = (n1(u * 3 + 5, t) - 0.5) * 0.9 + (n1(u * 11, t + 3) - 0.5) * 0.28 + (n1(u * 40, t + 7) - 0.5) * 0.07, wid = 0.022 * (0.4 + n1(u * 6, 40)), l = 1 - smooth(wid, wid + 0.03, abs(w - mid)), b = 1 - smooth(0.012, 0.035, abs(w - mid - (u - 0.2) * (n1(u * 5, 50) - 0.2) * 0.8)); v = 66 + g * 16; a = max(l, u > 0.2 ? b * 0.7 : 0) * 0.85 * (1 - smooth(0.7, 0.95, abs(u))); h = -a * 0.006; step = 0.012;
        }
        H[j * S + i] = h; col[k] = clamp(v * tint[0], 0, 255); col[k + 1] = clamp(v, 0, 255); col[k + 2] = clamp(v * tint[2], 0, 255); col[k + 3] = a * edge * 255; nor[k + 2] = clamp(dep / 0.08, 0, 1) * 255; nor[k + 3] = 255;
      }
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = ((Y0 + j) * A + X0 + i) * 4, sx = (H[j * S + min(S - 1, i + 1)] - H[j * S + max(0, i - 1)]) / (2 * step), sy = (H[min(S - 1, j + 1) * S + i] - H[max(0, j - 1) * S + i]) / (2 * step); nor[k] = clamp(0.5 - sx * 0.5, 0, 1) * 255; nor[k + 1] = clamp(0.5 - sy * 0.5, 0, 1) * 255; }
    }
    const tex = (D, srgb = false) => { const t = new THREE.DataTexture(D, A, A); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    return { map: tex(col, true), normalMap: tex(nor) };
  }

  /* The surface the damage is drawn with. Potholes are drawn as hollows: each pixel looks along the line of sight down to the floor or wall of the hole. */
  function material(low) {
    const { map, normalMap } = atlas(low), m = new THREE.MeshStandardMaterial({ map, normalMap, vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.4, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), N = low ? 5 : 10;
    m.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
        vec2 wuv = vMapUv; mat3 wtb = getTangentFrame(-vViewPosition, normalize(vNormal), vMapUv);
        { vec2 gx = dFdx(vMapUv), gy = dFdy(vMapUv); if (vMapUv.y < .5) { vec3 V = normalize(vViewPosition) * wtb; vec2 st = -V.xy / max(V.z, .12) * (.08 * .25 / ${SPAN.toFixed(1)}) / ${N}.; float h = 0., d = 0., pd = 0.; for (int i = 0; i < ${N}; i++) { d = textureGrad(normalMap, wuv, gx, gy).b; if (h >= d) break; pd = d - h; wuv += st; h += 1. / ${N}.; } d = textureGrad(normalMap, wuv, gx, gy).b; if (h > d) wuv -= st * (h - d) / max(h - d + pd, .001); }
          vec4 tc = textureGrad(map, wuv, gx, gy); tc.a = max(tc.a, texture2D(map, vMapUv).a); diffuseColor *= tc; }`)
        .replace('#include <normal_fragment_maps>', `{ vec2 n2 = (texture2D(normalMap, wuv).xy * 2. - 1.) * normalScale; normal = normalize(wtb * vec3(n2, 1.)); }`);
    };
    return m;
  }

  /* The damage on nodes i0 to i1 as one mesh. The sheet lies in the triangles of the road, split at every row of them. tone gives the road's own colour there. */
  function sheet(T, W, i0, i1, o, mat, tone) {
    const HW = W.half(i0 * DS + DS), P = [], N = [], C = [], U = [], I = [], c0 = floor(i0 * DS / CELL), c1 = ceil(i1 * DS / CELL);
    const vert = (s, d, u, v) => { const f = s / DS, i = floor(f), t = f - i, j = i + 1, p = k => [T.x[k] - T.ty[k] * d, T.y[k] + T.tx[k] * d, T.height(k, 0, d)], a = p(i), b = p(j), g = (T.z[j] - T.z[i]) / DS, k = T.bank[i], l = 1 / hypot(g, k, 1), c = tone(f, d); P.push(lerp(a[0], b[0], t) - o[0], lerp(a[1], b[1], t) - o[1], lerp(a[2], b[2], t) + 0.004); N.push((-g * T.tx[i] + k * T.ty[i]) * l, (-g * T.ty[i] - k * T.tx[i]) * l, l); C.push(c[0], c[1], c[2]); U.push(u, v); };
    for (let c = c0; c < c1; c++) for (const q of W.cell(c)) {
      const tile = q.kind === 0 ? q.v : q.kind === 1 ? 8 + q.v : q.kind === 2 ? 12 + q.v : 14 + q.v, tx = tile % 4 / 4, ty = (tile >> 2) / 4, grow = q.kind === 1 ? 1 / 0.9 : 1, l = q.l * grow, w = (q.kind === 0 ? SPAN : q.w * grow), a = q.s - l / 2, cuts = [a]; for (let s = floor(a / DS) * DS + DS; s < a + l - 0.01; s += DS) cuts.push(s); cuts.push(a + l);
      const e0 = max(-HW, q.d - w / 2), e1 = min(HW, q.d + w / 2), nc = w > 1.7 ? 3 : 2; cuts.forEach((s, r) => { const u = (s - a) / l; for (let m = 0; m < nc; m++) { const d = lerp(e0, e1, m / (nc - 1)), n = P.length / 3; vert(s, d, tx + (q.flip ? 1 - u : u) / 4, ty + (d - q.d + w / 2) / w / 4); if (r && m) I.push(n - nc - 1, n - nc, n - 1, n - 1, n - nc, n); } });
    }
    for (let k = 0; k < I.length; k += 3) { const [a, b, c] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3]; if ((P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[b + 1] - P[a + 1]) * (P[c] - P[a]) < 0) [I[k + 1], I[k + 2]] = [I[k + 2], I[k + 1]]; }        // all facing up
    return I.length ? skin(o, mat, P, N, C, U, I) : null;
  }
  function skin(o, mat, P, N, C, U, I) {
    const g = new THREE.BufferGeometry(), F = (A, n) => new THREE.Float32BufferAttribute(A, n);
    g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(N, 3)); g.setAttribute('color', F(C, 3)); g.setAttribute('uv', F(U, 2)); g.setIndex(I); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.position.set(o[0], o[1], 0); m.receiveShadow = true; m.renderOrder = 0.6; return m;
  }

  /* Asphalt is never one even grey: blotches a hand to a few metres across, faint on a well-kept circuit and strong on an old road */
  function mottle(mat, amount, noi /*: { value: Texture | Null } */, low) {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { grit: { value: gravel(low) }, noi, drift: Blur.DRIFT }); sh.vertexShader = 'attribute vec2 edge;varying vec2 vE;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=edge;');
      sh.fragmentShader = `uniform vec4 drift;vec2 dU,dA,dB;vec4 drag(sampler2D t,vec2 p,float k){ if(dU==vec2(0.))return texture2D(t,p*k); vec4 c=vec4(0.); for(int i=0;i<${low ? 6 : 10};i++)c+=textureGrad(t,(p+dU*((float(i)+.5)/${low ? 6 : 10}.-.5))*k,dA*k,dB*k); return c/${low ? 6 : 10}.; }\n` + 'uniform sampler2D grit,noi;varying vec2 vE;vec4 gr;float worn;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      /* how far the road moved under this pixel while the light was gathered, as a step across its pictures: see blur.js */
      { dA=dFdx(vMapUv); dB=dFdy(vMapUv); dU=vec2(0.); vec3 a=dFdx(vRel),b=dFdy(vRel); float D=length(vRel); if(D<drift.w){ float aa=dot(a,a),bb=dot(b,b),ab=dot(a,b),p=dot(a,drift.xyz),q=dot(b,drift.xyz),n=aa*bb-ab*ab; if(n>0.)dU=(dA*(p*bb-q*ab)+dB*(q*aa-p*ab))/n*(1.-smoothstep(drift.w*.6,drift.w,D)); } }
      diffuseColor*=drag(map,vMapUv,1.);
      { float a = texture2D(map, vMapUv * .041 + .37).g, b = texture2D(map, vMapUv * .0093 + .11).g; diffuseColor.rgb *= 1. + ${amount.toFixed(3)} * ((a - .57) * 1.6 + (b - .57) * 2.4);
        gr = drag(grit, vMapUv, ${(3.4 / GRIT).toFixed(3)}); diffuseColor.rgb *= .62 + .76 * gr.b; worn = 1. - smoothstep(.09, .19, vColor.g); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
      { float e = 10. - vE.x; vec2 gx = dFdx(vMapUv), gy = dFdy(vMapUv); if (e < 1.2) { vec4 n = textureGrad(noi, vMapUv * 1.4, gx * 1.4, gy * 1.4), m = textureGrad(noi, vMapUv * .23, gx * .23, gy * .23); float k = smoothstep(.34, -.10, e - (n.r - .5) * .34 - (m.g - .5) * .62 - (gr.b - .5) * .30) + .34 * smoothstep(1.2, 0., e) * smoothstep(.40, .75, n.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.25, .22, .17), vec3(.48, .31, .16), vE.y) * (.45 + 1.1 * gr.b), min(k, 1.) * .92); worn *= 1. - min(k, 1.); } }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=1.-(.10+.22*worn)*smoothstep(.35,.85,gr.a);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 g=(gr.rg-.502)*1.5; normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz); }');
    };
  }
  /* How far each corner of a road's mesh is from the edge of the tarmac, and whether sand (1) or gravel (0) lies beside it. Kept as 10 less the distance. */
  function edge(geo, n, at) { const E = new Float32Array(n * 2); for (let k = 0; k < n; k++) { const [e, s] = at(k); E[k * 2] = 10 - e; E[k * 2 + 1] = s; } geo.setAttribute('edge', new THREE.BufferAttribute(E, 2)); }
  /* the same for tarmac seen from far off, or without an edge of this kind: all middle */
  function plain(geo) { const p = geo.attributes.position; if (p) geo.setAttribute('edge', new THREE.BufferAttribute(new Uint8Array(p.count * 2), 2)); }

  /* The stones in the tarmac, close up: a repeating picture of rounded chips pressed into bitumen. red, green: slope. blue: how light. alpha: height. From further off its smaller copies fade to plain grey by themselves. */
  const GRIT = 0.55; let chips /*: Texture | Null */ = null;
  function gravel(low) {
    const had = chips; if (had) return had; const S = low ? 256 : 512, H = new Float32Array(S * S), L = new Float32Array(S * S).fill(0.30), D = new Uint8Array(S * S * 4); let q = 4321; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, M = S - 1;
    for (let n = 0; n < 5200; n++) {
      const x = rnd() * S, y = rnd() * S, r = (0.0025 + rnd() ** 2 * 0.0050) / GRIT * S, f = 0.65 + rnd() * 0.35, a = rnd() * PI, c = cos(a), s = sin(a), top = 0.55 + rnd() * 0.45, tone = 0.42 + rnd() * 0.30 + (rnd() < 0.07 ? 0.28 : 0), R = ceil(r / f);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const u = i * c + j * s, v = (j * c - i * s) / f, d = (u * u + v * v) / (r * r); if (d >= 1) continue; const h = top * sqrt(1 - d * d), k = (floor(y + j) & M) * S + (floor(x + i) & M); if (h > H[k]) { H[k] = h; L[k] = lerp(0.30, tone, smooth(0.1, 0.5, h)); } }
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x, at = (i, j) => H[(y + j & M) * S + (x + i & M)], g = S / 512 * 0.9; D[k * 4] = clamp(0.5 - (at(1, 0) - at(-1, 0)) * g * 0.5, 0, 1) * 255; D[k * 4 + 1] = clamp(0.5 - (at(0, 1) - at(0, -1)) * g * 0.5, 0, 1) * 255; D[k * 4 + 2] = L[k] * 255; D[k * 4 + 3] = H[k] * 255; }
    const t = new THREE.DataTexture(D, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = low ? 2 : 6; t.needsUpdate = true; chips = t; return t;
  }
  const api = { open, material, sheet, mottle, edge, plain, HOLES, felt };
  root.Wear = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
