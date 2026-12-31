/* Scenery of the circuits. make() returns what main.js needs of a world, and make() in country.js the same. Everything is built in physics axes (x, y on the ground, z up) inside one group that is turned to three.js axes. */
(function () {
  const { sin, cos, PI, min, max, abs, floor, sqrt, hypot, atan2 } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const hash = (x, y) => { const h = sin(x * 127.1 + y * 311.7) * 43758.5453; return h - floor(h); };
  const noise = (x, y) => { const i = floor(x), j = floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
  const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.17;

  const TAU = 2 * PI, DARK = [0.050, 0.052, 0.058], WHITE = [0.80, 0.79, 0.76], RED = [0.62, 0.030, 0.012], WHOLE = [1, 1, 1];
  /** function none<a>() => a | Null */
  const none = () => null;
  /** function some<a>(x: a) => a | Null */
  const some = x => x;
  const V3 = a => new THREE.Vector3(a[0], a[1], a[2]);

  /* What strip() asks for each point of a sheet: its place, and if need be its colour, its place on the picture and what grows there (see ground.js). skip: no surface from here on.
     And one of many equal things: its place, turn and colour */
  /** type Point = { p: Number[], c?: Number[], u?: Number[], m?: Number[], skip?: Boolean } */
  /** type Thing = { p: Number[], r?: Number, c?: Number[] } */
  /** type Strip = (rows: Number, cols: Number, fn: (Number, Number) => Point, mat: Material, shadow?: Boolean) => Object3D */
  /** type Inst = (geo: BufferGeometry, mat: Material, list: Thing[], shadow: Boolean) => Undefined */

  function grain(size, base, spread, dots) {
    const { c, g } = Nature.paper(size, size), im = g.createImageData(size, size);
    for (let i = 0; i < size * size; i++) { const v = base + (rnd() - 0.5) * spread; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < dots; i++) { const v = base + (rnd() - 0.5) * spread * 1.3; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.arc(rnd() * size, rnd() * size, 1 + rnd() * 2.4, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  function make(renderer, scene, T, low) {
    const W = new THREE.Group(); W.rotation.x = -PI / 2; scene.add(W);
    Ground.load(low);
    const ring = T.ring; if (!ring) throw new Error('world.js draws circuits only');
    Nature.setLake(T.def.lake); const sunDir = Nature.SUN;

    /* sky, reflections and light */
    const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...Nature.AIRU, wet: { value: 0 }, lo: { value: 0 }, band: { value: 3.4 }, shaft: { value: 0 }, zen: { value: new THREE.Vector3() }, cloudD: { value: new THREE.Vector3() }, cloudL: { value: new THREE.Vector3() } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: Nature.SKY });
    const box = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), skyMat), sky = new THREE.Scene(); sky.add(box);
    const cube = new THREE.WebGLCubeRenderTarget(low ? 512 : 1024, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.1, 100, cube), pm = new THREE.PMREMGenerator(renderer);
    const noiseT = Nature.noise(), dome = Sky.dome(renderer, scene, noiseT, low);
    const sunL = new THREE.DirectionalLight(0xffe2b8, 3.4), hemi = new THREE.HemisphereLight(0xc9d2e2, 0x7a6f4c, 0.55); scene.add(sunL, sunL.target, hemi);
    sunL.castShadow = true; sunL.shadow.mapSize.set(low ? 1536 : 2048, low ? 1152 : 2048); Sky.shade(sunL);
    const fog = new THREE.Fog(0xffffff, 1, 0); scene.fog = fog;   // read by the haze in nature.js

    /* terrain height away from the track */
    const S = []; for (let i = 0; i < T.N; i += 9) S.push(i);
    const mount = Nature.mount(noise), wood = (x, y) => fbm(x / 130 + 3, y / 130);
    /* a corkscrew stands on level ground: how far a point is outside the ground it covers */
    const plots = T.loops.filter(q => q.lean > 0).map(q => { const o = T.RB[q.a].p, t = q.ea, l = [-t[1], t[0]], B = [1e9, -1e9, 1e9, -1e9]; for (let i = q.a; i <= q.b; i++) { const x = T.RB[i].p[0] - o[0], y = T.RB[i].p[1] - o[1], a = x * t[0] + y * t[1], b = x * l[0] + y * l[1]; B[0] = min(B[0], a); B[1] = max(B[1], a); B[2] = min(B[2], b); B[3] = max(B[3], b); } return { z: q.base - 1.2, off: (x, y) => { x -= o[0]; y -= o[1]; const a = x * t[0] + y * t[1], b = x * l[0] + y * l[1]; return hypot(max(0, B[0] - a, a - B[1]), max(0, B[2] - b, b - B[3])); } }; });
    const land = (x, y) => {
      let b = 1e9, bi = 0, ws = 0, zs = 0;
      for (const i of S) { const d2 = (x - T.x[i]) ** 2 + (y - T.y[i]) ** 2; if (d2 < b) { b = d2; bi = i; } const w = 1 / (d2 * d2 + 1e4); ws += w; zs += w * T.z[i]; }
      const d = sqrt(b), side = -(x - T.x[bi]) * T.ty[bi] + (y - T.y[bi]) * T.tx[bi] > 0, wall = side ? T.wl[bi] : T.wr[bi];
      const e = d - wall, hill = (fbm(x / 210 + 5, y / 210) - 0.42) * 46 * smooth(20, 260, e) + (fbm(x / 60, y / 60) - 0.5) * 7 * smooth(6, 60, e) + smooth(90, 800, e) * 165 * fbm(x / 420, y / 420 + 9) ** 1.5 + mount(x, y);
      let z = zs / ws + hill - 0.5 - (1 - smooth(4, 9, e)) * 3.5; const lake = Nature.lakeD(x, y, noise); if (lake < 1.7) z = lerp(z, Nature.LAKE.z + (lake - 1) * (lake < 1 ? 22 : 7), (1 - smooth(1.3, 1.7, lake)) * smooth(4, 26, e));
      for (const q of plots) { const o = q.off(x, y); if (o < 60) z = lerp(q.z, z, smooth(26, 60, o)); }
      return { z, e, d, lake };
    };
    const tone = (x, y, e = 0) => { const n = fbm(x / 34, y / 34), m = noise(x / 6, y / 6), f = max(smooth(0.355, 0.43, wood(x, y)) * smooth(3, 9, e), smooth(500, 800, e)) * 0.86; return [lerp(0.054 + n * 0.085 + m * 0.02, 0.066 + m * 0.03, f), lerp(0.108 + n * 0.085 + m * 0.03, 0.062 + m * 0.03, f), lerp(0.042 + n * 0.030, 0.03, f), 0.5 - 0.5 * f / 0.86]; };

    const roadTex = grain(512, 200, 70, 5000);
    const road = new THREE.MeshStandardMaterial({ map: roadTex, vertexColors: true, roughness: 0.93, metalness: 0, envMapIntensity: 0.4 }); Wear.mottle(road, 0.12, noiseT, low);          // circuits are well kept: even, and without holes
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const strip = (rows, cols, fn /*: (Number, Number) => Point */, mat, shadow = true) => {
      const P = new Float32Array((rows + 1) * cols * 3), C = new Float32Array((rows + 1) * cols * 3), U = new Float32Array((rows + 1) * cols * 2), I = []; let M /*: Uint8Array | Null */ = null;
      for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) { const k = r * cols + c, v = fn(r, c), col = v.c || WHOLE, mix = v.m; P.set(v.p, k * 3); C.set(col.slice(0, 3), k * 3); U.set(v.u || [0, 0], k * 2); if (mix) { const L = M || new Uint8Array((rows + 1) * cols * 4); M = L; L.set(mix.map(q => q * 255), k * 4); } if (r < rows && c < cols - 1 && !v.skip) I.push(k, k + cols, k + 1, k + 1, k + cols, k + cols + 1); }
      const g = new THREE.BufferGeometry(), mt = M; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (mt) g.setAttribute('mt', new THREE.BufferAttribute(mt, 4, true)); g.setIndex(I); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = shadow; if (mt || mat === road || mat === paint) Ground.mark(m); W.add(m); return m;
    };
    const N = T.N, pos = (i, d, z) => { i %= N; return [T.x[i] - T.ty[i] * d, T.y[i] + T.tx[i] * d, z]; };
    const lineOff = i => { const l = T.line, m = floor((i % N) / 2) % l.M; return l.off[m]; };

    /* road, darker where cars run */
    const RC = 13;
    const tar = strip(N, RC, (r, c) => {
      const i = r % N, d = (c / (RC - 1) * 2 - 1) * (T.hw[i] + 0.05), q = d - lineOff(i), rub = Math.exp(-q * q / 3.2) * (0.35 + 0.65 * smooth(0.002, 0.012, abs(T.sm[i]))), p = 0.9 + 0.16 * fbm(r / 9, d / 5), v = (0.215 - 0.085 * rub) * p;
      return { p: pos(i, d, T.vis(i, 0, d)), c: [v * 0.93, v, v * 1.05], u: [d / 3.4, r * T.ds / 3.4], skip: T.rib[i] > 0 };
    }, road);
    Wear.edge(tar.geometry, (N + 1) * RC, k => { const h = T.hw[floor(k / RC) % N]; return [h + 0.05 - abs((k % RC) / (RC - 1) * 2 - 1) * (h + 0.05), 0]; });
    for (const s of [-1, 1]) strip(N, 2, (r, c) => { const i = r % N, d = s * (T.hw[i] - 0.32) + (c ? 0.075 : -0.075); return { p: pos(i, d, T.vis(i, 0, d) + 0.008), c: [0.78, 0.77, 0.73], skip: T.rib[i] > 0 || !!T.inGap(i) }; }, paint);

    /* kerbs */
    const seg = 4;
    for (const s of [-1, 1]) strip(N * seg, 5, (r, c) => {
      const f = r / seg, i = floor(f) % N, u = f - floor(f), j = (i + 1) % N, hw = lerp(T.hw[i], T.hw[j], u), cc = s > 0 ? c : 4 - c, d = s * (hw - 0.02 + cc / 4 * 1.32), K = s > 0 ? ring.kl : ring.kr, a = pos(i, d, 0), b = pos(j, d, 0);
      const red = floor(r * T.ds / seg / 1.5) % 2, skip = min(K[i], K[j]) < 0.12 || T.rib[i] > 0;
      return { p: [lerp(a[0], b[0], u), lerp(a[1], b[1], u), T.height(i, u, d) + 0.012], c: red ? [0.62, 0.045, 0.03] : [0.80, 0.78, 0.73], skip };
    }, paint);

    /* verge, run-off and gravel, out to a skirt that meets the terrain */
    const grassMat = Ground.soil(new THREE.MeshLambertMaterial({ vertexColors: true }), { noi: noiseT }, 'k=mix(1.,.72+.56*texture2D(noi,vP.xz/22.5).r,.8)*(.80+.4*texture2D(noi,vP.zx/180.).g);');
    const f = [0, 0.05, 0.12, 0.22, 0.36, 0.52, 0.7, 0.86, 1];
    for (const s of [-1, 1]) strip(N, f.length + 2, (r, c) => {
      const i = r % N, cc = s > 0 ? c : f.length + 1 - c, wall = s > 0 ? T.wl[i] : T.wr[i], hw = T.hw[i]; let d = 0, z = 0;
      if (cc < f.length) { d = hw + (wall + 0.4 - hw) * f[cc]; z = T.vis(i, 0, s * d) - 0.002; } else { d = wall + (cc === f.length ? 4 : 11); const p = pos(i, s * d, 0); z = cc === f.length ? T.vis(i, 0, s * (wall + 0.4)) : land(p[0], p[1]).z - 0.15; }
      const p = pos(i, s * d, z), g = (s > 0 ? ring.gl[i] : ring.gr[i]) * smooth(4, 5, d - hw) * (d < wall + 1 ? 1 : 0), t = tone(p[0], p[1]), m = d < wall ? 1.12 : 1, b = (1 - smooth(0.15, 1.1, d - hw + (noise(p[0] / 2, p[1] / 2) - 0.5) * 0.7)) * (1 - g), n = 0.92 + 0.16 * noise(p[0], p[1]);
      return { p, c: [lerp(lerp(t[0] * m, 0.42 * n, g), 0.25 * n, b), lerp(lerp(t[1] * m, 0.365 * n, g), 0.22 * n, b), lerp(lerp(t[2] * m, 0.29 * n, g), 0.17 * n, b)], m: [0, d < wall - 0.2 ? 1 : 0, 0, lerp(t[3], 0.97, max(g, b))], u: [d / 4, r * T.ds / 4], skip: T.rib[i] > 0 };
    }, grassMat);

    /* open country */
    const X0 = -1250, Y0 = -1500, SZ = 2650, G = low ? 130 : 190;
    strip(G, G + 1, (r, c) => { const x = X0 + r / G * SZ, y = Y0 + c / G * SZ, h = land(x, y), t = tone(x, y, h.e); const q = land(x + 3, y).z - h.z, w = land(x, y + 3).z - h.z; return { p: [x, y, h.z], c: t, m: [smooth(0.55, 0.95, hypot(q, w) / 3), 0, 0, t[3]], u: [x / 9, y / 9] }; }, grassMat).renderOrder = 0.5;

    /* steel barriers */
    const steel = new THREE.MeshStandardMaterial({ color: 0xb9bcbc, roughness: 0.42, metalness: 0.75, side: THREE.DoubleSide });
    const prof = [[0, 0.30], [0.07, 0.36], [0.07, 0.44], [0, 0.50], [0.07, 0.56], [0.07, 0.64], [0, 0.70], [0, 0.82], [0.07, 0.88], [0.07, 0.96], [0, 1.02]];
    const posts /*: Thing[] */ = [];
    for (const s of [-1, 1]) {
      const m = strip(N / 2 | 0, prof.length, (r, c) => { const i = (r * 2) % N, w = (s > 0 ? T.wl[i] : T.wr[i]) + 0.12, q = prof[c], z = T.vis(i, 0, s * w); return { p: pos(i, s * (w - q[0]), z + q[1]), skip: c === 6 || T.rib[i] > 0 || T.rib[(i + 2) % N] > 0 }; }, steel); m.castShadow = true;
      for (let i = 0; i < N; i += 2) { if (T.rib[i]) continue; const w = (s > 0 ? T.wl[i] : T.wr[i]) + 0.24; posts.push({ p: pos(i, s * w, T.vis(i, 0, s * w) + 0.5) }); }
    }
    const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(1, 1, 1), Z = new THREE.Vector3(0, 0, 1), COL = new THREE.Color();
    const rocks = [], sorted = () => { const cells = new Map(); return { cells, add(k, o) { const L = cells.get(k); if (L) L.push(o); else cells.set(k, [o]); } }; };
    const inst = (geo, mat, list /*: Thing[] */, shadow) => {   // split into cells so off-screen parts are skipped
      const S = sorted(); for (const o of list) S.add(floor(o.p[0] / 260) * 1e4 + floor(o.p[1] / 260), o);
      for (const L of S.cells.values()) { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((o, i) => { m.setMatrixAt(i, M4.compose(V1.fromArray(o.p), QQ.setFromAxisAngle(Z, o.r || 0), V2)); const c = o.c; if (c) m.setColorAt(i, COL.setRGB(c[0], c[1], c[2])); }); m.castShadow = shadow; m.receiveShadow = shadow; m.computeBoundingSphere(); W.add(m); }
    };
    inst(new THREE.BoxGeometry(0.1, 0.1, 1.1), steel, posts, false);

    /* tyre stacks in front of the barrier where cars arrive fastest */
    const tyres /*: Thing[] */ = []; const tg = new THREE.CylinderGeometry(0.33, 0.33, 0.98, 10); tg.rotateX(PI / 2);
    for (let i = 0; i < N; i++) for (const s of [-1, 1]) if ((s > 0 ? ring.gl[i] : ring.gr[i]) > 0.8) for (const h of [0, 0.5]) { const w = (s > 0 ? T.wl[i] : T.wr[i]) + 0.55, p = pos(i, s * w, 0), a = pos(i + 1, s * w, 0), q = [lerp(p[0], a[0], h), lerp(p[1], a[1], h), T.height(i, h, s * w) + 0.52]; const b = floor((i * 2 + h * 2) / 8) % 2; tyres.push({ p: q, r: rnd() * 6, c: b ? [0.72, 0.70, 0.66] : [0.50, 0.04, 0.03] }); }
    inst(tg, new THREE.MeshStandardMaterial({ roughness: 0.9 }), tyres, false);

    const pads = T.loops.length ? stunts(T, ring, W, low, strip, pos, land, inst) : [];

    /* mountains, forest, lake and mist */
    const nat = Nature.build({ W, scene, renderer, T, low, land, noise, fbm, wood, mount: (x, y, oct) => mount(x, y, oct), noi: noiseT, plant: Forest.plant, off: (x, y, e) => onPad(pads, x, y, e) }); const lawn = Ground.field({ renderer, scene, low, U: nat.U, W, moved: () => 0 }), before = scene.onBeforeRender, setExtras = v => { nat.setExtras(v); lawn.set(v); }; scene.onBeforeRender = (r, s, c, g, m) => { before(r, s, c, g, m); lawn.aim(c); }; const tick = (p, dt, car) => { nat.tick(dt); lawn.tick(p, dt, car); for (const m of rocks) { const b = m.boundingSphere; if (!b) continue; const d = hypot(b.center.x - p.x, b.center.y + p.z) - b.radius; m.visible = d < (low ? 150 : 260); m.castShadow = d < 45; } };
    const eSky = new THREE.Mesh(box.geometry, skyMat), eScene = new THREE.Scene(), eCam = new THREE.CubeCamera(1, 9000, new THREE.WebGLCubeRenderTarget(low ? 256 : 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); eSky.scale.setScalar(150); eSky.renderOrder = -1; eCam.position.set(Nature.LAKE.x - 85, Nature.LAKE.z + 8.4, 5 - Nature.LAKE.y); eSky.position.copy(eCam.position); eScene.add(eSky, nat.envGroup); eScene.updateMatrixWorld(true);

    /* boulders in the woods and at their edge */
    const rock = Ground.stone(nat.U, low), boulder = rock.mat; {
      const S = sorted(); let r9 = 77, n = 0; const rn = () => (r9 = (r9 * 16807) % 2147483647) / 2147483647, free = (x, y) => wood(x, y) >= 0.33 && !(y > 4 && y < 58 && x > -330 && x < 330 || y < 4 && y > -46 && x > -110 && x < 90 || onPad(pads, x, y, 5));
      const put = (x, y, size, like /*: { col: Number[], type: String } | Null */) => { if (!free(x, y)) return none(); const h = land(x, y); if (h.e < 5 || h.lake < 1.1 || nat.forest.near(x, y, size * 1.3 + 0.5)) return none(); n++; const g = like || Ground.geology(noise(x / 210 + 31, y / 210), rn(), rn()); S.add(floor(x / 90) * 1e4 + floor(y / 90), { x, y, z: h.z, size, moss: rn(), id: rn(), ...g }); return some(g); };
      for (let k = 0; k < 6000 && n < (low ? 330 : 780); k++) { const i = floor(rn() * N), s = rn() < 0.5 ? 1 : -1, d = (s > 0 ? T.wl[i] : T.wr[i]) + 5 + rn() ** 1.6 * 90, x = T.x[i] - T.ty[i] * d * s, y = T.y[i] + T.tx[i] * d * s, size = 0.22 + rn() ** 5 * 2.1, g = put(x, y, size, none()); if (!g || size < 0.6) continue;
        for (let q = 1 + floor(rn() * 4); q--;) { const a = rn() * 7, l = size * (1.1 + rn() * 1.3); put(x + cos(a) * l, y + sin(a) * l, size * (0.15 + rn() * 0.32), g); } }   // what has broken off a big one lies round it
      for (const L of S.cells.values()) { const m = Ground.lay(L, rock, low); W.add(m); rocks.push(m); } }

    /* start straight: grandstand, pit building, gantry */
    const solid = (w, d, h, x, y, z, col, rough = 0.8) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), new THREE.MeshStandardMaterial({ color: col, roughness: rough })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; W.add(m); return m; };
    const z0 = 0.2; solid(150, 1.2, 1.6, -20, 20, z0 + 0.8, 0xe6e2d8);
    for (let k = 0; k < 9; k++) solid(150, 1.05, 0.55, -20, 21.2 + k * 1.05, z0 + 1.6 + k * 0.55, k % 2 ? 0xc9c4b8 : 0xb8b3a7);
    solid(154, 0.4, 9, -20, 31, z0 + 4.5, 0x8d1f16); const roof = solid(156, 13, 0.3, -20, 26, z0 + 10.6, 0xf0ece2); roof.rotation.x = -0.07; for (let k = 0; k <= 6; k++) solid(0.3, 0.3, 10.4, -95 + k * 25, 30.4, z0 + 5.2, 0x3a3a38);
    for (let k = 0; k < 9; k++) solid(149, 0.36, 0.07, -20, 21.34 + k * 1.05, z0 + 2.27 + k * 0.55, 0x2f5f86, 0.5);      // benches
    solid(120, 9, 5.2, -10, -24, z0 + 2.6, 0xece8de); solid(122, 11, 0.4, -10, -23.4, z0 + 5.4, 0x2c2d2e); solid(60, 7, 3, -10, -25, z0 + 7, 0xdcd7cb); solid(58, 0.1, 1.9, -10, -21.46, z0 + 7.1, 0x26313a, 0.1);
    for (let k = 0; k < 12; k++) solid(7.6, 0.1, 3.4, -64 + k * 9.8, -19.46, z0 + 1.7, k % 2 ? 0x34383b : 0x8d1f16, 0.4);
    const gx = T.jumps.length ? -286 : 24, gz = T.z[0] + 1; for (const s of [-8.8, 8.8]) solid(0.5, 0.5, 7, gx, s, gz + 2.6, 0x2b2b2a); solid(0.9, 18.2, 1.5, gx, 0, gz + 6.3, 0xf3efe5);
    const sign = (text, w, h, bg, fg, size) => { const { c, g } = Nature.paper(512, 512 * h / w | 0); g.fillStyle = bg; g.fillRect(0, 0, 512, c.height); g.fillStyle = fg; g.font = `600 ${size}px "Jost", "Century Gothic", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, c.height / 2 + size * 0.05); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); };
    const face = (m, x, y, z, a) => { m.rotation.set(PI / 2, 0, 0); const h = new THREE.Group(); h.add(m); h.rotation.z = a; h.position.set(x, y, z); W.add(h); };
    face(sign('DRIVEL', 16, 1.3, '#a3170f', '#fff', 40), gx - 0.47, 0, gz + 6.3, -PI / 2);
    // chequered line and grid boxes
    strip(4, 29, (r, c) => { const x = (r - 2) * 0.45, d = (c / 28 * 2 - 1) * 6.7, i = 0; return { p: [T.x[i] + x, T.y[i] + d, T.height(0, 0, d) + 0.012 + x * 0.004], u: [c / 2, r / 2] }; }, new THREE.MeshStandardMaterial({ map: (() => { const { c, g } = Nature.paper(2, 2); g.fillStyle = '#eee'; g.fillRect(0, 0, 2, 2); g.fillStyle = '#111'; g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })(), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));

    /* braking boards and corner names */
    const FAR /*: [Number, String][] */ = [[75, '150'], [50, '100'], [25, '50']], boards = v => {
      const l = T.line; let last = -999;
      for (let m = 0; m < l.M; m++) {
        const a = v[m], b = v[(m + 1) % l.M]; if (!(b < a - 0.15) || m - last < 90) continue;
        let e = m, lo = a; while (v[(e + 1) % l.M] < v[e % l.M] && e - m < 120) { e++; lo = v[e % l.M]; } if (a - lo < 14) continue; last = m;
        for (const [k, t] of FAR) { const i = ((e * 2 - k) % N + N) % N, s = T.sm[(e * 2) % N] < 0 ? 1 : -1, w = T.hw[i] + 3, p = pos(i, s * w, T.height(i, 0, s * w)); const a = atan2(T.ty[i], T.tx[i]); face(sign(t, 0.9, 1.1, '#f4f1ea', '#161616', 260), p[0], p[1], p[2] + 1.35, a - PI / 2); solid(0.08, 0.08, 0.9, p[0], p[1], p[2] + 0.4, 0x555555); }
      }
    };
    for (const [f, name] of T.names) { const i = floor(f * N), s = T.sm[i] < 0 ? 1 : -1, w = (s > 0 ? T.wl[i] : T.wr[i]) + 1.6, p = pos(i, s * w, T.height(i, 0, s * w)); face(sign(name, 7, 1.6, '#f4f1ea', '#a3170f', 84), p[0], p[1], p[2] + 2.1, atan2(T.ty[i], T.tx[i]) - PI / 2 + s * 0.7); }

    /* suggested line, coloured by what the car should be doing there */
    const LM = T.line.M, line = strip(LM, 2, (r, c) => { const m = r % LM, i = m * 2, d = T.line.off[m] + (c ? 0.17 : -0.17); return { p: pos(i, d, T.height(i, 0, d) + 0.02), c: [0.1, 0.5, 0.2], skip: T.rib[i] > 0 || T.rib[(i + 2) % N] > 0 || !!T.inGap(i) }; }, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false }), false); line.visible = false;
    const paintLine = (m0, v, speed) => { const c = line.geometry.attributes.color; if (!c) return; let d = 0; for (let k = 0; k < 110; k++) { const m = (m0 + k) % LM; d += T.line.seg[m]; const can = sqrt(max(0, speed * speed - 2 * 8.5 * d)), over = can - v[m]; const col = over > 1 ? [0.75, 0.04, 0.02] : over > -2.5 && speed > v[m] ? [0.8, 0.42, 0.02] : [0.05, 0.42, 0.15]; for (const r of m === 0 ? [0, LM] : [m]) for (const k of [r * 2, r * 2 + 1]) c.setXYZ(k, col[0], col[1], col[2]); } c.needsUpdate = true; };
    const trail = new Guide.Ribbon(W);                                           // and the way to a place

    /* weather: what it does to the ground. Everything else about it is in weather.js */
    const tint = (m, a, b, k, f = 1) => m.color.set(a).lerp(TC.set(b), k).multiplyScalar(f), TC = new THREE.Color(), soak = !!T.def.soaked;
    Sky.ground(road, 'road', true); Sky.ground(grassMat, 'grass'); Sky.ground(boulder, 'stone'); Sky.ground(paint, 'paint', true, true);
    const air = Sky.rig({ renderer, scene, U: nat.U, low, skyMat, dome, pm, sunL, hemi, sunDir, haze: 1, thick: 1, fog, origin: () => [0, 0], hemi0: 0.75, sun0: 5.2, cams: [{ eye: cc, scene: sky }, { eye: eCam, scene: eScene }], env: _ => eCam.renderTarget.texture, seen: _ => { nat.water.uniforms.cube.value = eCam.renderTarget.texture; },
      wet: (p, w, _) => { lawn.snow(p.snow); const r = road, s = soak ? 1 - w : 0; r.roughness = lerp(lerp(0.93, 0.24, w), 0.20, s); tint(r, 0xdde6f4, 0x8f949a, w).lerp(TC.set(0x7d8288), s); r.envMapIntensity = lerp(lerp(0.4, 0.9, w), 0.75, s); for (const m of [grassMat, boulder, ...lawn.mats]) tint(m, 0xffffff, 0xd2d8cc, w, 1.35); } });
    const dispose = () => { lawn.dispose(); Nature.clear(scene); noiseT.value.dispose(); air.dispose(); eCam.renderTarget.dispose(); pm.dispose(); const map = sunL.shadow.map; if (map) map.dispose(); };
    /* what a mirror leaves out: see Interior.Mirrors */
    const unseen = () => [...lawn.rings, air.rain], flat = on => nat.forest.flat(on);
    const follow = p => Sky.follow(sunL, p, air.dir);
    return { W, U: nat.U, land: some(land), wood: some(wood), things: none(), ruins() { }, sky: air, water: none(), line, trail, boards, paintLine, tick, settle: (c, ms) => { }, recentre: _ => false, setExtras, unseen, flat, follow, dispose };
  }

  /* The big jump: a ramp and a landing between concrete walls, nineteen buses side by side in the gap, and the road round it for slow cars */
  function leap(T, ring, j, W, strip /*: Strip */, pos, inst /*: Inst */, deck, shellM, tubeM) {
    const N = T.N, B = 6.1, at = (x, d, h) => { const f = j.lip + x / T.ds, i = floor(f), u = f - i, a = pos((i + N) % N, d, T.z[(i + N) % N]), b = pos((i + 1 + N) % N, d, T.z[(i + 1 + N) % N]); return [0, 1, 2].map(k => lerp(a[k], b[k], u) + (k === 2 ? h : 0)); }, base = x => at(x, 0, 0)[2], up = x => ring.lane(x, base(x), false), CONC = [0.36, 0.355, 0.335], BLACK = [0.02, 0.02, 0.02], YEL = [0.72, 0.44, 0.02];
    const flat = deck.clone(); flat.polygonOffset = true; flat.polygonOffsetFactor = -2; flat.polygonOffsetUnits = -2; const posts /*: Thing[] */ = [];
    for (const [x0, x1] of [[-j.up, -0.001], [j.gap + 0.001, j.gap + j.down]]) {
      const rows = round2(x1 - x0), X = r => x0 + (x1 - x0) * r / rows, end = x0 < 0 ? x1 : x0;
      const cols = [-B, -5.8, -5.8, -5.62, -5.62, -0.09, -0.09, 0.09, 0.09, 5.62, 5.62, 5.8, 5.8, B];
      strip(rows, cols.length, (r, c) => { const x = X(r), k = floor(c / 2), near = Math.abs(x - end) < 5, stripe = floor((x - x0) / 1.25) % 2; return { p: at(x, cols[c], up(x) + 0.012), c: near && k !== 1 && k !== 5 ? (stripe ? WHITE : RED) : k === 1 || k === 5 || k === 3 && floor(r / 3) % 2 ? WHITE : DARK }; }, flat).castShadow = true;
      for (const s of [-1, 1]) {
        strip(rows, 6, (r, c) => { const x = X(r), h = up(x), v = 0.86 + 0.14 * noise(x * 0.7, s * 3) - (r % 6 === 0 ? 0.22 : 0), z = [-0.6, max(0, h - 0.7), max(0, h - 0.7), h, h, h + 0.02][c]; return { p: at(x, s * (c < 5 ? B : B - 0.2), z), c: c < 2 ? CONC.map(q => q * v) : RED, skip: c === 1 || c === 3 }; }, shellM).castShadow = true;
        const rail = strip(rows, 4, (r, c) => { const x = X(r), h = up(x); return { p: at(x, s * (B - 0.05 + (c === 1 || c === 2 ? -0.06 : 0)), h + 0.42 + c * 0.13), c: [0.62, 0.63, 0.64], skip: h < 0.3 }; }, shellM); rail.castShadow = true; for (let r = 0; r <= rows; r += 3) if (up(X(r)) > 0.3) posts.push({ p: at(X(r), s * B, up(X(r)) + 0.42) });
      }
      strip(1, 25, (r, c) => ({ p: at(end, (c / 24 * 2 - 1) * B, r ? up(end) + 0.012 : -0.6), c: floor(c / 2) % 2 ? YEL : BLACK }), shellM);      // the end that faces the gap
    }
    inst(new THREE.BoxGeometry(0.09, 0.09, 0.84), tubeM, posts, false);
    /* the road round it */
    { const fork = Array.from({ length: N }, (_, i) => ring.aside(i)), wear = (r, d) => 0.085 * (0.9 + 0.16 * noise(r / 5, d)); const lane = deck.clone(); lane.roughness = 0.93; lane.metalness = 0; lane.polygonOffset = true; lane.polygonOffsetFactor = -1; lane.polygonOffsetUnits = -1;
      strip(N, 7, (r, c) => { const i = r % N, d = -fork[i] + (c / 6 * 2 - 1) * 3.8, v = wear(r, d); return { p: pos(i, d, T.vis(i, 0, d) + 0.006), c: [v * 0.93, v, v * 1.05], skip: fork[i] < 2.3 }; }, lane);
      for (const s of [-1, 1]) strip(N, 2, (r, c) => { const i = r % N, d = -fork[i] + s * 3.55 + (c ? 0.07 : -0.07); return { p: pos(i, d, T.vis(i, 0, d) + 0.014), c: WHITE, skip: fork[i] < (s > 0 ? 10 : 2.6) }; }, flat); }
    /* a bus, long side along x, 3.05 m to the roof the wheels meet in js/track.js */
    const P = [], C = [], face = (a, b, c, d, k) => { for (const v of [a, b, c, a, c, d]) { P.push(...v); C.push(...k); } }, box = (x0, x1, y0, y1, z0, z1, k) => { face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], k); face([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], k); face([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], k); face([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], k); face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k); }, W1 = [1, 1, 1], G = [0.012, 0.016, 0.02], IV = [0.78, 0.75, 0.66];
    box(-5.8, 5.8, -1.2, 1.2, 0.38, 1.45, W1); box(-5.72, 5.72, -1.15, 1.15, 1.45, 2.42, G); box(-5.8, 5.8, -1.2, 1.2, 2.42, 2.9, IV); box(-5.6, 5.6, -1.05, 1.05, 2.9, 3.05, IV); box(-5.83, 5.83, -1.0, 1.0, 0.30, 0.52, BLACK); for (let x = -5.72; x < 5.8; x += 1.43) for (const y of [-1.14, 1.14]) box(x - 0.06, x + 0.06, y - 0.05, y + 0.05, 1.45, 2.42, W1);
    for (const s of [-1, 1]) { box(s * 5.80, s * 5.84, 0.62, 0.98, 0.72, 0.95, s > 0 ? [0.9, 0.92, 0.95] : [0.45, 0.01, 0.01]); box(s * 5.80, s * 5.84, -0.98, -0.62, 0.72, 0.95, s > 0 ? [0.9, 0.92, 0.95] : [0.45, 0.01, 0.01]); }
    const ROUND /*: [Number, Number, Number[]][] */ = [[0.50, 1.215, BLACK], [0.27, 1.225, [0.5, 0.5, 0.52]]]; for (const x of [-3.5, 3.4]) for (const s of [-1, 1]) for (const [r, y, k] of ROUND) for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI, b = (i + 1) / 14 * 2 * PI, t = [[x, s * y, 0.5], [x + cos(a) * r, s * y, 0.5 + sin(a) * r], [x + cos(b) * r, s * y, 0.5 + sin(b) * r]]; if (s > 0) t.reverse(); for (const v of t) { P.push(...v); C.push(...k); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
    const n = 19, PAINT = [[0.55, 0.03, 0.02], [0.75, 0.42, 0.02], [0.03, 0.13, 0.30], [0.05, 0.22, 0.12], [0.60, 0.58, 0.52]], put /*: Thing[] */ = []; for (let k = 0; k < n; k++) { const x = 0.7 + (k + 0.5) * (j.gap - 1.4) / n, p = at(x, 0, 0), i = (j.lip + floor(x / T.ds)) % N; put.push({ p, r: atan2(T.ty[i], T.tx[i]) + PI / 2 + (k % 3 === 1 ? PI : 0), c: PAINT[(k * 2) % 5] }); }
    inst(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.1, envMapIntensity: 0.9 }), put, true);
    /* boards where the road divides */
    const board = (lines /*: [String, Number][] */, bg, x, d, h, w = 5.2, t = 2) => { const { c, g: q } = Nature.paper(512, 512 * t / w | 0); q.fillStyle = bg; q.fillRect(0, 0, 512, c.height); q.strokeStyle = q.fillStyle = '#fff'; q.lineWidth = 8; q.strokeRect(10, 10, 492, c.height - 20); q.textAlign = 'center'; q.textBaseline = 'middle'; lines.forEach(([s, size], k) => { q.font = `600 ${size}px "Jost", "Century Gothic", sans-serif`; q.fillText(s, 256, c.height * (k + 0.55) / lines.length); }); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, t), new THREE.MeshStandardMaterial({ map: m, roughness: 0.7, side: THREE.DoubleSide })), i = (j.lip + floor(x / T.ds) + N) % N, y = new THREE.Group(), p = at(x, d, h); o.rotation.x = PI / 2; y.add(o); y.position.set(p[0], p[1], p[2]); y.rotation.z = atan2(T.ty[i], T.tx[i]) - PI / 2; W.add(y); inst(new THREE.BoxGeometry(0.12, 0.12, h), tubeM, [-1, 1].map(s => ({ p: at(x + 0.1, d + s * w * 0.4, h / 2) })), false); };
    board([['19 BUSES', 88], ['150 km/h or 93 mph', 50]], '#a3170f', -178, T.wl[(j.lip - 89 + N) % N] + 3.4, 3.4); board([['SLOWER? KEEP RIGHT', 46]], '#1d3f63', -178, -T.wr[(j.lip - 89 + N) % N] - 3.4, 2.9, 5.2, 1);
  }
  const round2 = v => Math.max(1, Math.round(v / 1.25));
  /* whether a point is on one of the concrete pads, or within e metres of it */
  const onPad = (pads, x, y, e) => pads.some(q => { const a = (x - q.o[0]) * q.t[0] + (y - q.o[1]) * q.t[1], l = (x - q.o[0]) * q.l[0] + (y - q.o[1]) * q.l[1]; return a > q.a0 - e && a < q.a1 + e && l > q.l0 - e && l < q.l1 + e; });
  /* Loops, their steelwork and concrete pads, the rows of parked cars, and the catch fences beside the jumps */
  function stunts(T, ring, W, low, strip /*: Strip */, pos, land, inst /*: Inst */) {
    const pads = [], M4 = new THREE.Matrix4();
    const N = T.N, SUB = 3, F = { p: [0, 0, 0], t: [0, 0, 0], n: [0, 0, 0], l: [0, 0, 0] }, HW = 4.2;
    const deck = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.1, side: THREE.DoubleSide, envMapIntensity: 0.6 }), shellM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.25, side: THREE.DoubleSide, envMapIntensity: 0.8 }), tubeM = new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.35, metalness: 0.3 });
    const Y = new THREE.Vector3(0, 1, 0), unit = new THREE.CylinderGeometry(1, 1, 1, low ? 7 : 10, 1, true);
    for (const q of T.loops) {
      const rows = (q.b - q.a) * SUB, beams /*: [Vector3, Vector3, Number][] */ = [], at = (r, d, h) => { const i = min(q.a + floor(r / SUB), q.b - 1), u = r / SUB - (i - q.a); ring.frame(i, u, F); return [0, 1, 2].map(k => F.p[k] + F.l[k] * d + F.n[k] * h); };
      const cols = [-HW, -3.98, -3.98, -3.80, -3.80, -0.09, -0.09, 0.09, 0.09, 3.80, 3.80, 3.98, 3.98, HW];
      strip(rows, cols.length, (r, c) => { const k = floor(c / 2), dash = k === 3 && floor(r / 6) % 2 > 0; return { p: at(r, cols[c], 0), c: k === 1 || k === 5 || dash ? WHITE : DARK }; }, deck).castShadow = true;
      const side = [[HW, 0], [HW, 0.42], [HW, 0.42], [HW + 0.16, 0.42], [HW + 0.16, 0.42], [HW + 0.16, -0.30], [HW + 0.16, -0.30], [0, -0.30]];
      for (const s of [-1, 1]) strip(rows, side.length, (r, c) => ({ p: at(r, s * side[c][0], side[c][1]), c: c < 6 ? RED : WHITE, skip: c % 2 > 0 }), shellM).castShadow = true;
      const beam = (a, b, r) => beams.push([V3(a), V3(b), r]);
      for (let r = 0; r < rows; r += SUB) beam(at(r, 0, -1.7), at(min(rows, r + SUB), 0, -1.7), 0.24);                    // spine
      for (let r = 0; r <= rows; r += SUB * 2) for (const s of [-1, 1]) { beam(at(r, 0, -1.7), at(r, s * 3.9, -0.3), 0.10); if (r + SUB * 2 <= rows) beam(at(r, s * 3.9, -0.3), at(r + SUB * 2, 0, -1.7), 0.075); }
      const base = q.base, foot = (r, side2, out2) => { const a = at(r, 0, -1.7), l = q.l; beam(a, [a[0] + l[0] * side2 + q.t[0] * out2, a[1] + l[1] * side2 + q.t[1] * out2, base - 0.6], 0.30); };
      if (q.lean) {                                                                                      // a corkscrew: legs astride each turn, square to its axis, and a prop on either side
        for (let k = 0; k < q.turns; k++) { const top = floor(rows * (k + 0.5) / q.turns); beam(at(top, -5.6, -1.7), at(top, 5.6, -1.7), 0.20); for (const s of [-1, 1]) { const a = at(top, s * 5.6, -1.7), g = [F.l[0] * s, F.l[1] * s], v = hypot(F.t[0], F.t[1]); for (const o of [-1, 1]) beam(a, [a[0] + g[0] * 9 + F.t[0] / v * o * 7, a[1] + g[1] * 9 + F.t[1] / v * o * 7, base - 0.6], 0.30); }
          for (const f of [0.27, 0.73]) { const r = floor(rows * (k + f) / q.turns), a = at(r, 0, -1.7), s = f < 0.5 ? 1 : -1; for (const o of [-4, 4]) beam(a, [a[0] + q.ec[0] * s * 6 + q.ea[0] * o, a[1] + q.ec[1] * s * 6 + q.ea[1] * o, base - 0.6], 0.24); } }
      } else {
      const topR = floor(rows / 2); beam(at(topR, -5.6, -1.7), at(topR, 5.6, -1.7), 0.20); for (const s of [-1, 1]) for (const o of [-1, 1]) { const a = at(topR, s * 5.6, -1.7), l = q.l; beam(a, [a[0] + l[0] * s * 13 + q.t[0] * o * 15, a[1] + l[1] * s * 13 + q.t[1] * o * 15, base - 0.6], 0.30); }
      let lo = 0, hi = 0, lv = 1e9, hv = -1e9; for (let r = 0; r <= rows; r++) { const p = at(r, 0, 0), v = p[0] * q.t[0] + p[1] * q.t[1]; if (v > hv) { hv = v; hi = r; } if (v < lv && p[2] > base + 4) { lv = v; lo = r; } }
      for (const [r, o] of [[hi, 1], [lo, -1]]) for (const s of [-1, 1]) foot(r, s * 5, o * 7);
      }
      const m = new THREE.InstancedMesh(unit, tubeM, beams.length), Q = new THREE.Quaternion(), S = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(); beams.forEach(([a, b, r], i) => { D.copy(b).sub(a); const L = D.length(); m.setMatrixAt(i, M4.compose(C.copy(a).add(b).multiplyScalar(0.5), Q.setFromUnitVectors(Y, D.divideScalar(L)), S.set(r, L, r))); }); m.castShadow = !low; m.computeBoundingSphere(); W.add(m);
      /* pad: flat concrete under the loop, easing down to the grass at its edge */
      let a0 = 1e9, a1 = -1e9, l0 = 1e9, l1 = -1e9; const o = T.RB[q.a].p, pt = q.lean ? q.ea : q.t, pl = q.lean ? [-pt[1], pt[0]] : q.l; for (let i = q.a; i <= q.b; i++) { const p = T.RB[i].p, a = (p[0] - o[0]) * pt[0] + (p[1] - o[1]) * pt[1], l = (p[0] - o[0]) * pl[0] + (p[1] - o[1]) * pl[1]; a0 = min(a0, a); a1 = max(a1, a); l0 = min(l0, l); l1 = max(l1, l); } a0 -= 8; a1 += 8; l0 -= q.lean ? 12 : 22; l1 += q.lean ? 12 : 22; pads.push({ o, t: pt, l: pl, a0, a1, l0, l1 });
      const G1 = 26, G2 = 26; Ground.mark(strip(G1, G2 + 1, (r, c) => { const er = r === 0 ? -9 : r === G1 ? 9 : 0, ec = c === 0 ? -9 : c === G2 ? 9 : 0, a = lerp(a0, a1, clamp((r - 1) / (G1 - 2), 0, 1)) + er, l = lerp(l0, l1, clamp((c - 1) / (G2 - 2), 0, 1)) + ec, x = o[0] + pt[0] * a + pl[0] * l, y = o[1] + pt[1] * a + pl[1] * l, v = (0.15 + 0.05 * fbm(x / 3, y / 3)) * (0.9 + 0.1 * noise(x / 14, y / 14)); return { p: [x, y, er || ec ? land(x, y).z - 0.3 : base - 0.055], c: [v, v * 0.98, v * 0.93], u: [x / 3.4, y / 3.4] }; }, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
    }
    /* rows of parked cars between ramp and landing: one small body, repeated in different paint */
    { const body = [[-2.12, .24], [-2.15, .60], [-2.05, .84], [-1.55, .90], [-.95, 1.28], [.35, 1.30], [1.05, .90], [1.95, .78], [2.14, .56], [2.10, .24]], glass = [[-1.40, .92], [-.90, 1.23], [.32, 1.25], [.92, .92]], P = [], C = [], quad = (a, b, c, d, k) => { for (const v of [a, b, c, a, c, d]) { P.push(...v); C.push(...k); } }, W1 = [1, 1, 1], G = [0.012, 0.016, 0.02], B = [0.02, 0.02, 0.02];
      const wide = z => .88 - max(0, z - .86) * .42, n = body.length;
      for (let k = 0; k < n - 1; k++) { const [x0, z0] = body[k], [x1, z1] = body[k + 1], w0 = wide(z0), w1 = wide(z1), screen = k === 3 || k === 5; quad([x0, -w0, z0], [x0, w0, z0], [x1, w1, z1], [x1, -w1, z1], screen ? G : W1); }
      const fan = (poly, y, k, lift) => { for (const s of [-1, 1]) for (let i = 1; i < poly.length - 1; i++) { const t = [poly[0], poly[i], poly[i + 1]].map(([x, z]) => [x, s * (y(z) + lift), z]); if (s < 0) t.reverse(); for (const v of t) { P.push(...v); C.push(...k); } } };
      fan([[-2.12, .24], [-2.15, .60], [-2.05, .84], [2.0, .78], [2.14, .56], [2.10, .24]], wide, W1, 0); fan([[-2.05, .84], [-1.55, .90], [-.95, 1.28], [.35, 1.30], [1.05, .90], [1.95, .78]], wide, W1, 0); fan(glass, wide, G, .008);
      for (const x of [-1.32, 1.30]) fan(Array.from({ length: 14 }, (_, i) => [x + cos(-i / 14 * 2 * PI) * .32, .32 + sin(-i / 14 * 2 * PI) * .32]), () => .885, B, .01), fan(Array.from({ length: 10 }, (_, i) => [x + cos(-i / 10 * 2 * PI) * .19, .32 + sin(-i / 10 * 2 * PI) * .19]), () => .885, [.55, .56, .58], .02);
      for (const s of [-1, 1]) { quad([2.13, s * .78, .56], [2.13, s * .50, .56], [2.07, s * .50, .70], [2.07, s * .78, .70], [.9, .92, .95]); quad([-2.16, s * .80, .62], [-2.16, s * .50, .62], [-2.11, s * .50, .76], [-2.11, s * .80, .76], [.45, .01, .01]); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.computeVertexNormals();
      const COL = [[0.45, 0.03, 0.02], [0.62, 0.61, 0.57], [0.03, 0.09, 0.17], [0.10, 0.11, 0.12], [0.05, 0.15, 0.09], [0.35, 0.37, 0.39], [0.50, 0.27, 0.05]], put /*: [Number[], Number, Number[], Number][] */ = [];
      for (const j of T.jumps) { if (j.big) continue; const n = floor(j.gap / 1.95), rows = floor((2 * T.wl[j.lip]) / 4.75); for (let k = 0; k < n; k++) for (let r = 0; r < rows; r++) { const s = (k + 0.5) * j.gap / n / T.ds, i = (j.lip + floor(s)) % N, u = s - floor(s), d = (r - (rows - 1) / 2) * 4.7 + (noise(k * 7.3, r * 5.1 + j.k) - .5) * .25, a = pos(i, d, T.z[i]), b = pos(i + 1, d, T.z[(i + 1) % N]); put.push([[0, 1, 2].map(c => lerp(a[c], b[c], u)), atan2(T.ty[i], T.tx[i]) + PI / 2 + ((k + r) % 3 ? 0 : PI), COL[(k * 3 + r * 2 + j.k) % 7], (j.h - 0.3) / 1.24]); } }
      const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.15, side: THREE.DoubleSide, envMapIntensity: 0.9 }), put.length), Q = new THREE.Quaternion(), K = new THREE.Color(); put.forEach(([p, y, c, h], i) => { m.setMatrixAt(i, M4.compose(V3(p), Q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), y), new THREE.Vector3(1, 1, h))); m.setColorAt(i, K.setRGB(c[0], c[1], c[2])); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); W.add(m); }
    const big = ring.big; if (big) leap(T, ring, big, W, strip, pos, inst, deck, shellM, tubeM);
    /* catch fence */
    const { c: fc, g: f } = Nature.paper(64, 64); f.strokeStyle = '#d5d8da'; f.lineWidth = 3; f.beginPath(); f.moveTo(0, 0); f.lineTo(64, 64); f.moveTo(64, 0); f.lineTo(0, 64); f.stroke(); const ft = new THREE.CanvasTexture(fc); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.anisotropy = 4; const fence = new THREE.MeshLambertMaterial({ map: ft, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.55 }), poles /*: Thing[] */ = [];
    for (const s of [-1, 1]) { strip(N, 2, (r, c) => { const i = r % N, w = (s > 0 ? T.wl[i] : T.wr[i]) + 0.3, z = T.vis(i, 0, s * w); return { p: pos(i, s * w, z + (c ? 4.6 : 1.0)), u: [r * T.ds * 4, c * 14], skip: T.jn[i] === 0 }; }, fence, false).renderOrder = 2; for (let i = 0; i < N; i += 3) if (T.jn[i]) { const w = (s > 0 ? T.wl[i] : T.wr[i]) + 0.34; poles.push({ p: pos(i, s * w, T.vis(i, 0, s * w) + 2.3) }); } }
    inst(new THREE.BoxGeometry(0.09, 0.09, 4.7), tubeM, poles, false); return pads;
  }

  /* Rubber left on the road, and smoke, dust and spray */
  class Marks {
    last /*: (Number[] | Null)[] */ = [none(), none(), none(), none()];
    constructor(W) { const n = 1600; this.n = n; this.k = 0; this.dirty = false; const g = new THREE.BufferGeometry(); this.P = new Float32Array(n * 12); this.C = new Float32Array(n * 16); this.at = [new THREE.BufferAttribute(this.P, 3), new THREE.BufferAttribute(this.C, 4)]; const I = []; for (let i = 0; i < n; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setAttribute('position', this.at[0]); g.setAttribute('color', this.at[1]); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.frustumCulled = false; m.renderOrder = 1; W.add(m); }
    add(w, x, y, z, dx, dy, width, a, col /*: Number[] */) {
      const L = this.last[w]; if (a < 0.03) { this.last[w] = null; return; } const nx = -dy * width / 2, ny = dx * width / 2, cur = [x + nx, y + ny, z, x - nx, y - ny, z, a, x, y]; if (!L) { this.last[w] = cur; return; } if (hypot(x - L[7], y - L[8]) < 0.22) return;
      if (hypot(x - L[7], y - L[8]) < 6) { const k = this.k; this.P.set([L[0], L[1], L[2], L[3], L[4], L[5], cur[0], cur[1], cur[2], cur[3], cur[4], cur[5]], k * 12); for (let j = 0; j < 4; j++) { this.C.set(col, (k * 4 + j) * 4); this.C[(k * 4 + j) * 4 + 3] = j < 2 ? L[6] : a; } this.k = (k + 1) % this.n; this.dirty = true; } this.last[w] = cur;
    }
    flush() { if (this.dirty) { for (const a of this.at) a.needsUpdate = true; this.dirty = false; } }
  }
  class Puffs {
    constructor(W) {
      const n = 220;
      this.n = n; this.k = 0; this.L = Array.from({ length: n }, () => ({ t: 9, life: 1, p: [0, 0, -99], v: [0, 0, 0], s: 1, a: 0, c: [1, 1, 1] })); const g = new THREE.BufferGeometry(); this.P = new Float32Array(n * 3); this.D = new Float32Array(n * 2); this.C = new Float32Array(n * 3);
      this.at = [new THREE.BufferAttribute(this.P, 3), new THREE.BufferAttribute(this.D, 2), new THREE.BufferAttribute(this.C, 3)]; g.setAttribute('position', this.at[0]); g.setAttribute('dat', this.at[1]); g.setAttribute('col', this.at[2]);
      this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 } }, vertexShader: 'attribute vec2 dat;attribute vec3 col;varying vec3 c;varying float a;uniform float h;void main(){c=col;a=dat.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(dat.x*h/max(-m.z,.6),420.);}', fragmentShader: 'varying vec3 c;varying float a;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;gl_FragColor=vec4(c,a*(1.-r)*(1.-r));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
      const m = new THREE.Points(g, this.mat); m.frustumCulled = false; m.renderOrder = 3; W.add(m);
    }
    add(p, v, s, a, c, life) { const o = this.L[this.k]; this.k = (this.k + 1) % this.n; o.t = 0; o.life = life; o.p = p; o.v = v; o.s = s; o.a = a; o.c = c; }
    tick(dt) { this.L.forEach((o, i) => { o.t += dt; const f = o.t / o.life; if (f < 1) { for (let k = 0; k < 3; k++) { o.p[k] += o.v[k] * dt; o.v[k] *= 1 - dt * 1.6; } o.v[2] += dt * 0.35; this.P.set(o.p, i * 3); this.D.set([o.s * (0.6 + f * 2.6), o.a * (1 - f) * min(1, f * 12)], i * 2); this.C.set(o.c, i * 3); } else this.D[i * 2 + 1] = 0; }); for (const a of this.at) a.needsUpdate = true; }
  }
  const World = { make, Marks, Puffs };
  window.World = World;
})();
