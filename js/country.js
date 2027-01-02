/* What the endless road looks like. Land, sea, road, trees and stones are made in pieces ahead of the car, a few milliseconds of work per frame,
   and thrown away behind it. The shape of everything comes from roadgen.js. make() returns the same as the one in world.js. */
(function () {
  const { sin, cos, PI, min, max, abs, floor, round, sqrt, hypot, atan2, exp, ceil, sign } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const HAZE = 0.66;

  /** function none<a>() => a | Null */
  const none = () => null;
  /** function some<a>(x: a) => a | Null */
  const some = x => x;

  /* what a list holds under a key, made if it is not there yet */
  /** function found<k, a>(M: Map<k, a>, key: k, make: () => a) => a */
  const found = (M, key, make) => { const had = M.get(key); if (had !== undefined) return had; const t = make(); M.set(key, t); return t; };

  function grain(size, base, spread, dots, rnd) {
    const { c, g } = Nature.paper(size, size), im = g.createImageData(size, size);
    for (let i = 0; i < size * size; i++) { const v = base + (rnd() - 0.5) * spread; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0);
    for (let i = 0; i < dots; i++) { const v = base + (rnd() - 0.5) * spread * 1.3; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.arc(rnd() * size, rnd() * size, 1 + rnd() * 2.4, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function noiseTex(rnd) {
    const S = 256, R /*: Float32Array[] */ = [], val = (o, x, y, p) => { const A = R[o] ||= Float32Array.from({ length: p * p }, rnd), i = floor(x), j = floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), g = (a, b) => A[(b % p) * p + a % p]; return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v); };
    const D = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let c = 0; c < 4; c++) { let s = 0, a = 0.5; for (let o = 0; o < 6; o++) { const p = 4 << o; s += a * val(c * 8 + o, x / S * p, y / S * p, p); a *= 0.5; } D[(y * S + x) * 4 + c] = clamp((s - 0.5) * 1.7 + 0.5, 0, 1) * 255; }
    const t = new THREE.DataTexture(D, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }

  /* Plants of the coast and the desert, each modelled leaf by leaf. Near the eye the model itself is drawn; further off its picture, taken from eight sides
     into a sheet of colour and a sheet of surface directions, one row for each form. Of every kind there are two to six forms, and each plant then gets a stance and colour of its own (Forest.OWN). Woodland trees come from forest.js. */
  /** function many<a>(L: [Number, a][]) => a[] */
  const many = L => L.flatMap(([n, w]) => Array.from({ length: n }, () => w));
  const PLANTS = 13, KIND = { palm: 0, cactus: 1, bush: 2, joshua: 3 }, FORMS = [[0, 1, 2, 3, 4, 5], [6, 7, 8], [9, 10], [11, 12]], PALMS = [[8, 7], [10, 9], [5, 5], [9, 9], [7, 6], [2.2, 3]], WAYS = many([[2, [0.55, 0.075, 0.12, 0.04]], [1, [0.14, 0.02, 0.18, 0.06]], [1, [0.16, 0.035, 0.12, 0.03]], [1, [0.22, 0.04, 0.20, 0.06]], [1, [0.16, 0.0, 0.25, 0.20]], [3, [0.07, 0.008, 0.16, 0.10]], [2, [0.30, 0.02, 0.30, 0.30]], [2, [0.14, 0.02, 0.30, 0.16]]]), TONES = many([[2, [[0.72, 0.98, 0.90], [1.70, 1.15, 0.65]]], [1, [[0.85, 0.95, 1.45], [1.25, 1.05, 1.0]]], [1, [[0.75, 0.92, 0.85], [1.40, 1.12, 0.80]]], [2, [[0.75, 1.0, 0.90], [1.60, 1.15, 0.70]]], [3, [[0.80, 0.96, 1.15], [1.30, 1.06, 0.72]]], [2, [[0.72, 1.02, 0.80], [1.45, 1.02, 0.75]]], [2, [[0.85, 1.0, 1.0], [1.30, 1.05, 0.70]]]]), HALF = 0.3125, FOOT = 0.04, TALL = 0.92;       // half a picture's width; where the foot stands in it, and how much of it one unit fills
  /* how palms and cacti differ branch by branch: see CROWN in forest.js */
  const CROWN = [...Array(6).fill([0, 0, 0.34, 0.75]), ...Array(3).fill([0, 0, 0, 0.55]), ...Array(4).fill([0, 0, 0, 0])];
  function plantSheet(renderer /*: Renderer */, low, rnd) {
    let P = [0], C = [0], N = [0], B = [0], twig = [0, 0, 0, 0], count = 0; const branch = o => { twig = [...o, ++count + 0.5]; }, trunk = () => { twig = [0, 0, 0, 0]; }; const norm = v => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const tri = (a, q, c, col, n) => { P.push(...a, ...q, ...c); for (let i = 0; i < 3; i++) { B.push(...twig); C.push(...col); N.push(...n); } };
    const tube = (a, b, r0, r1, col, n = 8) => { for (let k = 0; k < n; k++) { const p = k / n * 2 * PI, q = (k + 1) / n * 2 * PI, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = norm(d), s = abs(f[1]) > 0.9 ? [1, 0, 0] : norm([-f[1], f[0], 0]), t = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]], o = (c, g, r) => [c[0] + (s[0] * cos(g) + t[0] * sin(g)) * r, c[1] + (s[1] * cos(g) + t[1] * sin(g)) * r, c[2] + (s[2] * cos(g) + t[2] * sin(g)) * r], nn = o([0, 0, 0], (p + q) / 2, 1); tri(o(a, p, r0), o(a, q, r0), o(b, q, r1), col, nn); tri(o(a, p, r0), o(b, q, r1), o(b, p, r1), col, nn); } };
    /* a crown made of balls of leaves */
    const leaves = (ox, lumps, n, col, e, mid) => { for (const l of lumps) for (let k = 0; k < n; k++) { const q = norm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), r = l[3] * (0.62 + 0.5 * rnd()), p = [ox + l[0] + q[0] * r, l[1] + q[1] * r * (l[4] || 1), l[2] + q[2] * r], j = () => (rnd() - 0.5) * 2 * e, ao = (0.62 + 0.38 * q[1]) * (0.7 + 0.45 * clamp((p[1] - mid) * 4 + 0.5, 0, 1)) * (0.75 + rnd() * 0.5); tri([p[0] + j(), p[1] + j(), p[2] + j()], [p[0] + j(), p[1] + j(), p[2] + j()], [p[0] + j(), p[1] + j(), p[2] + j()], col.map(c => c * ao), norm([l[0] * 2 + q[0], 0.35 + q[1], l[2] * 2 + q[2]])); } };
    /* trunks: x and z of the top, and its height. n: fronds, long and wide, from up (how steeply the topmost rise) to down (how low the last ones hang). skirt: how many of the lowest are dead */
    const palm = (o /*: { trunks: Number[][], n: Number, long: Number, thick?: Number, wide?: Number, up?: Number, down?: Number, arch?: Number, skirt?: Number, seg?: Number } */) => { const { trunks, thick = 1, n, long, wide = 1, up: U = 0.95, down = 1.5, arch = 1.25, skirt = 4, seg = 22 } = o; for (const [tx, tz, tall] of trunks) {
      const at = t => [tx * (t ** 0.6 - 0.45), tall * t, tz * (t ** 0.6 - 0.45)]; let a = at(0); const turn = rnd() * 6; for (let k = 0; k < 12; k++) { const t = (k + 1) / 12, b = at(t), g = k % 2 ? 0.26 : 0.19, foot = k ? 1 : 1.35; tube(a, b, (0.0125 - t * 0.003) * thick * foot, (0.0115 - t * 0.003) * thick, [g, g * 0.82, g * 0.6], trunks.length > 1 ? 6 : 8); a = b; }
      const top = a; for (let f = 0; f < n; f++) { const az = turn + f * 2.4 + (rnd() - 0.5) * 0.5, up = U - (f / n) * down + (rnd() - 0.5) * 0.16, L = long * (0.86 + rnd() * 0.26), ca = cos(az), sa = sin(az), old = f >= n - skirt; branch(top); let p = top; for (let k = 0; k < seg; k++) { const t = (k + 1) / seg, r = L * t * (1 - 0.12 * t) * (old ? 0.72 : 1), y = top[1] + (up * t - arch * t * t) * L * 0.95, q = [top[0] + ca * r, max(0.004, y), top[2] + sa * r]; for (const s of [-1, 1]) { const w = 0.058 * wide * (long / 0.27) * (22 / seg) ** 0.3 * sin(PI * min(1, 0.12 + t * 0.86)) * (0.85 + rnd() * 0.3), e = [q[0] - sa * s * w * 0.8 + ca * w * 0.5, max(0, q[1] - w * (0.45 + 0.4 * rnd())), q[2] + ca * s * w * 0.8 + sa * w * 0.5], g = 0.7 + rnd() * 0.5; tri(p, q, e, old ? [0.3 * g, 0.2 * g, 0.09 * g] : [0.10 * g, 0.17 * g, 0.04 * g], norm([ca * 0.4 - sa * s * 0.3, 0.85, sa * 0.4 + ca * s * 0.3])); } p = q; } } trunk(); }
    };
    /* a ribbed stem along a path, closed by a dome; out: the level direction the path leans in */
    const stem = (path, r, ribs, out) => {
      const w = [-out[1], 0, out[0]], rows = [], n = ribs * 2, ring = (c, d, q, dome) => { const u = [d[1] * w[2] - d[2] * w[1], d[2] * w[0] - d[0] * w[2], d[0] * w[1] - d[1] * w[0]], R = []; for (let k = 0; k <= n; k++) { const g = k / n * 2 * PI, e = q * (k % 2 ? 0.80 : 1.04), cg = cos(g), sg = sin(g), o = [0, 1, 2].map(i => w[i] * cg + u[i] * sg), v = k % 2 ? 0.50 : 1.16; R.push([[0, 1, 2].map(i => c[i] + o[i] * e), norm([0, 1, 2].map(i => o[i] * (1 - dome) + d[i] * dome)), [0.118 * v + dome * 0.03, 0.172 * v + dome * 0.03, 0.078 * v]]); } rows.push(R); };
      let d = [0, 1, 0]; path.forEach((c, i) => { const a = path[max(0, i - 1)], b = path[min(path.length - 1, i + 1)]; d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); ring(c, d, r * (i ? 1 : 0.86), 0); }); const e = path[path.length - 1]; for (const q of [0.35, 0.7, 1.05, 1.4, 1.57]) ring([0, 1, 2].map(i => e[i] + d[i] * r * sin(q)), d, r * max(0.02, cos(q)), sin(q));
      for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < n; k++) for (const v of [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i][k], rows[i + 1][k + 1], rows[i + 1][k]]) { P.push(...v[0]); B.push(...twig); N.push(...v[1]); C.push(...v[2]); }
    };
    const cactus = (r, arms) => {
      stem([[0, -0.03, 0], [0, 0.3, 0], [0, 0.6, 0], [0, 0.95 - r, 0]], r, 12, [1, 0]);
      for (const [a, y0, out, y1] of arms) { const c = [cos(a), sin(a)], B = 0.06, at = (x, y) => [c[0] * x, y, c[1] * x], L = [at(0.02, y0 - 0.006), at(out - B, y0)]; for (const q of [0.4, 0.8, 1.2, 1.57]) L.push(at(out - B + B * sin(q), y0 + B * (1 - cos(q)))); L.push(at(out, y1)); branch(at(0.01, y0)); stem(L, 0.0225, 8, c); } trunk();
    };
    const bush = (ox, wide, high) => { const L = []; for (let k = 0; k < 26; k++) { const a = rnd() * 6.283, r = 0.17 * sqrt(rnd()); L.push([cos(a) * r * wide, 0.05 + (0.02 + (0.19 - r) * (0.5 + rnd()) * 1.1) * high, sin(a) * r, 0.038 + rnd() * 0.028]); } leaves(ox, L, 170, [0.165, 0.165, 0.075], 0.0108, 0.14); };
    const joshua = (ox, foot, deep) => {
      const tuft = (p, d) => { for (let k = 0; k < 190; k++) { const n = norm([d[0] * 0.5 + rnd() - 0.5, d[1] * 0.6 + rnd() - 0.4, d[2] * 0.5 + rnd() - 0.5]), L = 0.055 * (0.7 + rnd() * 0.5), g = 0.6 + rnd() * 0.6, s = [n[2] * 0.004, 0.002, -n[0] * 0.004]; tri([p[0] + s[0], p[1] + s[1], p[2] + s[2]], [p[0] - s[0], p[1] - s[1], p[2] - s[2]], [p[0] + n[0] * L, p[1] + n[1] * L, p[2] + n[2] * L], [0.15 * g, 0.18 * g, 0.085 * g], n); } };
      const limb = (a, d, r, n) => { const L = 0.10 + rnd() * 0.07, b = [a[0] + d[0] * L, a[1] + d[1] * L, a[2] + d[2] * L]; tube(a, b, r, r * 0.86, [0.17, 0.13, 0.095], 7); if (n <= 0) { tuft(b, d); return; } const t = rnd() * 6.28; for (const s of [0, PI]) limb(b, norm([d[0] * 0.6 + cos(t + s) * 0.62, d[1] * 0.6 + 0.5, d[2] * 0.6 + sin(t + s) * 0.62]), r * 0.84, n - 1 - (rnd() < 0.25 ? 1 : 0)); }; tube([ox, 0, 0], [ox, foot, 0], 0.026, 0.021, [0.16, 0.125, 0.09], 8); limb([ox, foot, 0], [0.12, 0.99, 0], 0.021, deep); if (deep > 2) limb([ox, foot - 0.03, 0], norm([-0.6, 0.7, 0.2]), 0.016, 2);
    };
    const forms = [() => palm({ trunks: [[0.11, 0.02, 0.68]], n: 21, long: 0.26 }), () => palm({ trunks: [[0.035, 0.02, 0.80]], thick: 0.80, n: 16, long: 0.19, down: 1.2, skirt: 2 }),                                                                       // coconut palms, leaning or tall and slim
      () => palm({ trunks: [[0.012, 0, 0.46]], thick: 2.6, n: 38, long: 0.30, wide: 0.75, up: 1.5, down: 2.1, arch: 1.0, skirt: 5, seg: 17 }), () => palm({ trunks: [[0.02, 0.01, 0.84]], thick: 0.95, n: 40, long: 0.125, wide: 1.9, up: 1.2, down: 2.9, arch: 0.7, skirt: 17, seg: 12 }),      // a stout date palm; a fan palm, small-headed over a skirt of dead leaves
      () => palm({ trunks: [[0.13, 0.03, 0.74], [-0.11, 0.07, 0.56], [-0.01, -0.12, 0.40]], thick: 0.85, n: 13, long: 0.19, skirt: 2, seg: 18 }), () => palm({ trunks: [[0.01, 0, 0.10]], thick: 2.4, n: 17, long: 0.36, up: 2.3, down: 1.9, arch: 1.3, skirt: 2 }),                             // three from one root; a young one, hardly any trunk yet
      () => cactus(0.036, [[3.0, 0.36, 0.118, 0.70], [0.1, 0.47, 0.108, 0.84], [1.75, 0.56, 0.095, 0.76]]), () => cactus(0.042, [[1.2, 0.42, 0.105, 0.62]]), () => cactus(0.034, [[0.4, 0.30, 0.130, 0.66], [2.6, 0.38, 0.120, 0.80], [4.4, 0.45, 0.105, 0.72], [5.6, 0.52, 0.100, 0.88], [1.6, 0.60, 0.095, 0.78]]), () => bush(0, 1, 1), () => bush(0, 0.72, 1.75), () => joshua(0, 0.3, 3), () => joshua(0, 0.42, 2)];
    const geos = forms.map(f => { P = []; C = []; N = []; B = []; count = 0; trunk(); f(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('bough', new THREE.Float32BufferAttribute(B, 4)); return g; });
    /* Each row is drawn with smooth edges into a strip and copied from there, so that only one strip needs the memory for that */
    const blank = () => { const t = Nature.picture(renderer, 1, 1, { depthBuffer: false }); t.texture.anisotropy = 2; return t; }, a = blank(), b = blank();
    const shoot = () => { const S = (low ? 256 : 312) / (Nature.lean.on ? 2 : 1), wide = 2 * HALF, cam = new THREE.OrthographicCamera(0, 8 * wide, 1, 0, -2, 2), sc = new THREE.Scene(), old = renderer.getClearColor(new THREE.Color()).clone(), oa = renderer.getClearAlpha(), ac = renderer.autoClear, w = S * wide * 8, strip = new THREE.WebGLRenderTarget(w, S, { samples: 4 });
    const copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: strip.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,u);}' })), cs = new THREE.Scene(); copy.frustumCulled = false; cs.add(copy);
    const sheet = (t, frag, clear) => { const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute vec3 tint;varying vec3 c,n;void main(){c=tint;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 c,n;void main(){' + frag + '}', uniforms: {} }); Nature.resize(renderer, t, w, S * PLANTS); t.scissorTest = true;
      geos.forEach((g, k) => { sc.clear(); for (let q = 0; q < 8; q++) { const o = new THREE.Mesh(g, m); o.position.set((q + 0.5) * wide, FOOT, 0); o.rotation.y = -q / 8 * 2 * PI; o.scale.setScalar(TALL); o.frustumCulled = false; sc.add(o); } renderer.setClearColor(clear, 0); renderer.setRenderTarget(strip); renderer.clear(); renderer.render(sc, cam); t.viewport.set(0, k * S, w, S); t.scissor.copy(t.viewport); renderer.autoClear = false; renderer.setRenderTarget(t); renderer.render(cs, cam); renderer.autoClear = ac; }); renderer.setRenderTarget(null); m.dispose(); };
    sheet(a, 'gl_FragColor=vec4(sqrt(c),1.);', new THREE.Color(0.24, 0.27, 0.17)); sheet(b, 'vec3 q=normalize(n);gl_FragColor=vec4(q*.5+.5,1.);', new THREE.Color(0.5, 0.75, 0.75)); renderer.setClearColor(old, oa); strip.dispose(); copy.geometry.dispose(); copy.material.dispose(); }; shoot(); Nature.lean.all.add(shoot); return { a, b, geos, redraw: shoot };
  }

  function make(renderer /*: Renderer */, scene, T, low) { const net = T.net; if (!net) throw new Error('country.js draws endless roads only');
    let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const W = new THREE.Group(); W.rotation.x = -PI / 2; scene.add(W); const SUN = Nature.SUN, O = T.O, Q = net.Q, H = net.hash, N2 = net.noise;
    Ground.load(low);
    const U = { ...Nature.AIRU, wet: { value: 0 }, dens: { value: HAZE }, time: { value: 0 }, noi: { value: noiseTex(rnd) } };
    /** const mirror: { value: Texture | Null } */
    const mirror = { value: null };                                                   // the sky, for the sea
    const HEAD = `uniform float wet,dens,time;uniform sampler2D noi;varying vec3 vRel;${Nature.AIR}\n`, SUNLIT = 'vec3 sunC=mix(vec3(1.50,1.02,.58),dimS,wet)*sunK,skyC=mix(vec3(.30,.40,.60),dimA,wet);', FOGGED = Nature.FOGGED, END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

    /* sky and light, as on the circuits */
    const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...Nature.AIRU, wet: { value: 0 }, lo: { value: 0 }, band: { value: 3.4 }, shaft: { value: 0 }, zen: { value: new THREE.Vector3() }, cloudD: { value: new THREE.Vector3() }, cloudL: { value: new THREE.Vector3() } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: Nature.SKY }), sky = new THREE.Scene(); sky.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), skyMat));
    const cube = new THREE.WebGLCubeRenderTarget(low ? 512 : 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.1, 100, cube), pm = new THREE.PMREMGenerator(renderer);
    const dome = Sky.dome(renderer, scene, U.noi, low);
    const sunL = new THREE.DirectionalLight(0xffe2b8, 3.4), hemi = new THREE.HemisphereLight(0xd3d6da, 0x807552, 0.55); scene.add(sunL, sunL.target, hemi);
    sunL.castShadow = true; sunL.shadow.mapSize.set(low ? 1536 : 2048, low ? 1152 : 2048); Sky.shade(sunL); const fog = new THREE.Fog(0xffffff, HAZE, 0); scene.fog = fog;

    /* ---- colour of the land. m: how much rock, snow, sand and red banding the surface shows ---- */
    const q0 = { coarse: false }, paint = (x, y, z, nz, c, m, k) => {                                                             // uses what net.land left in Q
      let kind = 0.5; const far = q0.coarse, n = far ? net.fbm(x / 330, y / 330) : net.fbm(x / 46, y / 46), b = far ? 0.5 : N2(x / 9, y / 9), f = N2(x / 170 + 4, y / 170), q = Q, coast = q.shore < 500, sun = net.sun(x, y);
      let g = mix3([0.245 + n * 0.100, 0.222 + n * 0.085, 0.105], [0.138 + n * 0.080, 0.166 + n * 0.085, 0.062], clamp(q.lush * 1.25 - 0.1 + (f - 0.5) * 0.9, 0, 1));                      // dry grass to green
      if (q.wood > 0.25 && q.e > 7) { const w = smooth(0.60 - q.wood * 0.45, 0.72 - q.wood * 0.45, net.fbm(x / 130 + 3, y / 130)) * smooth(300, 230, z) * smooth(0.55, 0.75, nz) * smooth(7, 17, q.e + (b - 0.5) * 7); g = mix3(g, [0.135, 0.122, 0.068], w * 0.7); kind = 0.5 - 0.42 * w; }
      if (q.field > 0.3 && q.e > 16) { const a = floor(x / 210 + N2(x / 300, y / 300) * 0.6), h = floor(y / 160 + a * 0.37), p = H(a + 91, h); g = mix3(g, p < 0.3 ? [0.40, 0.31, 0.09] : p < 0.55 ? [0.14, 0.20, 0.045] : p < 0.7 ? [0.23, 0.15, 0.085] : g, 0.7 * smooth(0.3, 0.6, q.field) * smooth(0.93, 0.985, nz) * smooth(16, 24, q.e)); }      // fields
      let sand = 0, rock = smooth(0.86, 0.68, nz + (b - 0.5) * 0.12) , snow = 0, red = 0;
      if (q.des > 0.02) { const s = mix3([0.50, 0.365, 0.225], [0.47, 0.250, 0.140], clamp(q.red * 0.8 + (f - 0.5) * 0.7, 0, 1)); g = mix3(g, s.map(v => v * (0.86 + n * 0.28)), q.des); sand = q.des; }
      const bank = smooth(0.87, 0.71, nz) * lerp(1, far ? 0.5 : 0.12 + 0.88 * smooth(0.50, 0.68, N2(x / 17 + z / 23, y / 17 + 9)), (1 - q.des) * smooth(0.36, 0.52, nz)); if (bank > 0) { g = mix3(g, mix3([0.215, 0.172, 0.105].map(v => v * (0.75 + n * 0.5)), g, max(q.des, 0.25)), bank); rock *= lerp(1, 0.04 + 0.96 * net.outcrop(x, y), smooth(0.30, 0.42, nz)); }              // slopes of packed earth, with rock breaking through
      let r = coast ? [0.30, 0.265, 0.21] : mix3([0.215, 0.205, 0.192], [0.37, 0.29, 0.205], q.des); r = r.map(v => v * (0.72 + n * 0.55)); if (q.red > 0.02) { const band = 0.72 + 0.45 * N2(z / 4.2 + b * 0.35, 1.5) + 0.2 * N2(z / 1.3, 7.7); r = mix3(r, [0.45 * band, 0.225 * band, 0.130 * band], q.red); red = q.red; }
      const high = z > 300 ? smooth(350, 470, z + (n - 0.5) * 170) * (1 - q.des) : 0; if (high > 0) { snow = high * smooth(0.60, 0.80, nz + (b - 0.5) * 0.1); }
      let col = mix3(g, r, rock); if (q.shore < 160) { const s = smooth(8.5, 4.2, z + (b - 0.5) * 2) * smooth(0.55, 0.8, nz); if (s > 0) { const wetS = smooth(0.9, 0.1, z); col = mix3(col, mix3([0.56, 0.45, 0.30], [0.27, 0.205, 0.135], wetS), s); rock *= 1 - s; const bed = smooth(-1, -3, z) * s; if (bed) col = mix3(col, [0.42, 0.36, 0.25].map(v => v * (0.75 + n * 0.5)), bed); sand = max(sand, s * (1 - wetS), bed); } }
      if (snow) { col = mix3(col, [0.80, 0.84, 0.90], snow); rock *= 1 - snow; }
      const e = q.e; if (e < 3 && q.des < 0.5) col = mix3(col, [0.25, 0.22, 0.17], (1 - smooth(1.2, 3, e)) * 0.75).map(v => v * lerp(0.72, 1, smooth(0, 1.3, e))), kind = lerp(kind, 1, 1 - smooth(1.4, 3.4, e));                                                                          // gravel shoulder
      const s = 0.72 + 0.28 * sun; c[k] = col[0] * s; c[k + 1] = col[1] * lerp(s, 1, 0.10 * (1 - sun)); c[k + 2] = col[2] * lerp(s, 1, 0.45 * (1 - sun)); const o = k / 3 * 4; m[o] = rock * 255; m[o + 1] = snow * 255; m[o + 2] = sand * 255; m[o + 3] = min(0.97, kind) * 255;
    };
    /* Beyond the close-ups: broad light and dark, strata on rock, ripples on sand. Near the eye only its slow part stays. */
    const FARLAND = `float nr=1.-smoothstep(40.,150.,D),mid=1.-smoothstep(REACH*.5,REACH,D),soft=max(vM.y,vM.z*.62); vec2 tw=vec2(vP.x*.8+vP.z*.6,vP.z*.8-vP.x*.6);
          vec4 a=vec4(.5),r=vec4(.5),e=NOI(vP.xz/450.+.7,450.),fb=vec4(.5); if(D<700.)fb=(NOI(vP.xz/37.5+.3,37.5)+NOI(tw/45.,45.))*.7-.2; if(D>150.)fb=mix(NOI(vP.zx/180.+.1,180.),fb,1.-smoothstep(150.,700.,D)); if(mid<1.)a=NOI(vP.xz/4.5,4.5);
          if(vM.x>.004&&D>900.){ vec2 h=vec2(vP.x+vP.z,vP.y); r=mix(vec4(.5),NOI(h/vec2(225.,90.),110.),smoothstep(900.,1500.,D)); }
          k=mix(.71+.42*fb.g+.36*e.b,1.,soft*.8); k=mix(k,.68+.72*r.r,vM.x);
          bump=mix(vec3(a.g+fb.r-1.,0.,a.b+fb.a-1.)*.55*(1.-soft*.75)*(1.-mid*.7),vec3(r.g-.5,(r.b-.5)*.5,r.a-.5)*1.3,vM.x); if(vM.z>.01&&nr>0.){ float rip=NOI(vec2(tw.x,tw.y*.25)/7.5,7.5).b-.5; bump+=vec3(rip,0.,-rip)*vM.z*nr*.35; } bump*=mix(1.,.55,smoothstep(300.,1500.,D));`;
    const earth = Ground.soil(new THREE.MeshLambertMaterial({ vertexColors: true }), { noi: U.noi }, FARLAND, true);

    /* ---- pieces: what is shown, what is wanted, and a queue of work ---- */
    /* a list of corners, as three.js wants it, for a mesh of n points */
    const corners = (I /*: Number[] */, n) => n > 65535 ? new THREE.BufferAttribute(new Uint32Array(I), 1) : new THREE.BufferAttribute(new Uint16Array(I), 1);
    const mesh = (P, C, M /*: Uint8Array | Null */, I /*: BufferAttribute */, mat, at, n /*: Float32Array | Null */) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (M) g.setAttribute('mt', new THREE.BufferAttribute(M, 4, true)); g.setIndex(I); if (n) g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); else g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.position.set(at[0], at[1], 0); return m; };
    const drop = o => { W.remove(o); o.traverse(q => { const g = q.geometry; if (g && !q.userData.shared) g.dispose(); if (q.isInstancedMesh) q.dispose(); }); };
    /* put something in the world that will never move: its place is worked out once */
    const place = L => { W.updateWorldMatrix(true, false); for (const o of L) { W.add(o); o.updateMatrixWorld(true); o.traverse(q => { q.matrixAutoUpdate = q.matrixWorldAutoUpdate = false; }); } };
    const cam = { x: 0, y: 0, z: 0 }; let tick = 0;
    /* What there is to do for a piece: make() does it bit by bit, away() is how far off a finished piece of ground is, or 1e9 if it is not ground. Every kind of piece has a task */
    /** type Task = { ready: Boolean, make: () => Iterator<Undefined>, away: () => Number } */
    const want /*: { d: Number, t: Task }[] */ = [], FARAWAY = () => 1e9; let job /*: { t: Task, g: Iterator<Undefined> } | Null */ = null, rush = false, built = 0;
    const busy = t => { const j = job; return !!j && j.t === t; };

    /* land and sea: squares that double in size with distance */
    const FINE = 256 / net.step, WIDE = low ? 40 : 64, SZ0 = 256, LV = 4, FAR = low ? 4300 : 5600, SPLIT = low ? 0.85 : 1.15, tiles = new Map(); let shown = new Set(), afloat = false;
    const indexFor = RES => { const GN = RES + 3, I = []; for (let r = 0; r < GN - 1; r++) for (let c = 0; c < GN - 1; c++) { const k = r * GN + c; I.push(k, k + GN, k + 1, k + GN, k + GN + 1, k + 1); } return new THREE.BufferAttribute(new Uint16Array(I), 1); }, fineIdx = indexFor(FINE), wideIdx = FINE === WIDE ? fineIdx : indexFor(WIDE);       // the squares close by are finer than the rest
    const water = Sea.make({ renderer, U: { ...U, cube: mirror }, low, HEAD, SUNLIT, FOGGED, END, SUN: Nature.SUN }), sea = water.mat;
    /* bed: the sea floor under a tile that was made without it, which is a tile of its own, of: the tile it lies under */
    /** type Tile = { k: String, lv: Number, a: Number, b: Number, size: Number, x: Number, y: Number, seen: Number, bare: Boolean, land: Object3D | Null, sea: Object3D | Null, bed: Tile | Null, of: Tile | Null, task: Task } */
    function* buildTile(t /*: Tile */) {
      const RES = t.lv ? WIDE : FINE, GN = RES + 3, tileIdx = t.lv ? wideIdx : fineIdx, cell = t.size / RES, X = t.x, Y = t.y, Z = new Float32Array(GN * GN), P = new Float32Array(GN * GN * 3), C = new Float32Array(GN * GN * 3), M = new Uint8Array(GN * GN * 4), N = new Float32Array(GN * GN * 3), S /*: Number[][] */ = [], oct = t.lv > 1 ? 5 : 6; let lo = 1e9, hi = -1e9; if (cell <= 40) yield* net.prepare(X - cell * 2, Y - cell * 2, X + t.size + cell * 2, Y + t.size + cell * 2);
      const near = t.lv === 0, a0 = round(X / cell), b0 = round(Y / cell);
      for (let r = 0; r < GN; r++) { for (let c = 0; c < GN; c++) { const k = r * GN + c, x = X + (r - 1) * cell, y = Y + (c - 1) * cell; const z = Z[k] = net.land(x, y, cell, oct); if (z < lo) lo = z; if (z > hi) hi = z; S[k] = [Q.shore, Q.e, Q.B, Q.lush, Q.wood, Q.des, Q.red, Q.field]; } if (r % 2) yield; }
      t.bare = near && hi <= -7;
      if (hi > -7 || t.of) {
        for (let r = 0; r < GN; r++) {
          for (let c = 0; c < GN; c++) {
            const edge = r === 0 || c === 0 || r === GN - 1 || c === GN - 1, r1 = clamp(r, 1, GN - 2), c1 = clamp(c, 1, GN - 2), k = r * GN + c, q = r1 * GN + c1, x = (r1 - 1) * cell, y = (c1 - 1) * cell, z = Z[q];
            let nx = (Z[q - GN] - Z[q + GN]) / (2 * cell), ny = (Z[q - 1] - Z[q + 1]) / (2 * cell); const l = 1 / sqrt(nx * nx + ny * ny + 1); nx *= l; ny *= l; P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = edge ? z - cell * 1.1 : z; N[k * 3] = nx; N[k * 3 + 1] = ny; N[k * 3 + 2] = l;
            const s = S[q]; Q.shore = s[0]; Q.e = s[1]; Q.B = s[2]; Q.lush = s[3]; Q.wood = s[4]; Q.des = s[5]; Q.red = s[6]; Q.field = s[7]; q0.coarse = t.lv > 1; paint(X + x, Y + y, z, l, C, M, k * 3); q0.coarse = false;
          } yield;
        }
        const m = mesh(P, C, M, tileIdx, earth, [X, Y], N); m.receiveShadow = near; m.renderOrder = 0.5; if (near) Ground.mark(m); t.land = m;
      }
      if (lo < 0.6 && !t.of) {
        const D = new Float32Array(RES * RES + 2 * RES + 1), SP = new Float32Array(D.length * 3), I = [], n = RES + 1; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const k = r * n + c; SP[k * 3] = r * cell; SP[k * 3 + 1] = c * cell; D[k] = -Z[(r + 1) * GN + c + 1]; }
        if (hi < -7 && !near) { const g = 4; for (let r = 0; r < RES; r += g) for (let c = 0; c < RES; c += g) { const k = r * n + c; I.push(k, k + g * n, k + g, k + g * n, k + g * n + g, k + g); } } else for (let r = 0; r < RES; r++) for (let c = 0; c < RES; c++) { const k = r * n + c; if (max(D[k], D[k + 1], D[k + n], D[k + n + 1]) > -0.7) I.push(k, k + n, k + 1, k + n, k + n + 1, k + 1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(SP, 3)); g.setAttribute('dep', new THREE.BufferAttribute(D, 1)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, sea); m.position.set(X, Y, 0); m.renderOrder = 1.5; t.sea = m;
      }
      for (const m of [t.land, t.sea]) if (m) { m.visible = false; place([m]); } t.task.ready = true; const top = t.of, floor = t.land; if (top && floor) { if (tiles.get(t.k) === top) top.land = floor; else strip(floor); }
    }
    const away = t => hypot(max(t.x - cam.x, 0, cam.x - t.x - t.size), max(t.y - cam.y, 0, cam.y - t.y - t.size));
    /* all tiles share one list of corners, which must outlive them */
    const strip = m => { m.geometry.index = null; drop(m); };
    const newTile = (k, lv, a, b, size, of /*: Tile | Null */) => {
      /** const t: Tile */
      const t = { k, lv, a, b, size, x: a * size, y: b * size, seen: tick, bare: false, land: null, sea: null, bed: null, of, task: { ready: false, make: () => buildTile(t), away: () => lv ? 1e9 : away(t) } }; return t;
    };
    const tileAt = (lv, a, b) => { const k = `${lv}:${a},${b}`, t = found(tiles, k, () => newTile(k, lv, a, b, SZ0 << lv, null)); t.seen = tick; return t; };
    const DIVE = 14;                                                          // the sea floor in deep water is only made for an eye that is about to see it
    const visit = (t /*: Tile */, show) => { const d = away(t); if (d > FAR) return; if (!t.task.ready) { want.push({ d: d * 0.4 + (4 - t.lv) * 120 - (rush && d < 60 ? 2000 : 0), t: t.task }); return; } if (t.lv > 0 && d < t.size * SPLIT) { const K /*: Tile[] */ = []; for (let i = 0; i < 4; i++) K.push(tileAt(t.lv - 1, t.a * 2 + (i & 1), t.b * 2 + (i >> 1))); let all = true; for (const c of K) if (!c.task.ready) { all = false; want.push({ d: away(c) * 0.4 + (4 - c.lv) * 120 - (rush && d < 60 ? 2000 : 0), t: c.task }); } if (all) { for (const c of K) visit(c, show); return; } } show.add(t); if (t.bare && !t.land && cam.z < DIVE && d < 170) { const b = t.bed || newTile(t.k, 0, t.a, t.b, t.size, t); t.bed = b; if (!b.task.ready) want.push({ d: d * 0.4 - (cam.z < 3 && d < 60 ? 500 : 0), t: b.task }); } };

    /* ---- the road, in lengths of 128 m ---- */
    const RN = 64, NEAR = low ? 300 : 420, ROADFAR = 1750, NC = net.CE.length;
    const road = new THREE.MeshStandardMaterial({ map: grain(512, 200, 70, 5000, rnd), vertexColors: true, roughness: 0.93, metalness: 0, envMapIntensity: 0.4 }); Wear.mottle(road, 0.42, U.noi, low); const worn = Wear.material(low);
    const marking = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), steel = new THREE.MeshStandardMaterial({ color: 0xc3c6c6, roughness: 0.42, metalness: 0.7, side: THREE.DoubleSide }), wood = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), wire = new THREE.LineBasicMaterial({ color: 0x15171a, transparent: true, opacity: 0.55 });
    const at = (i, d) => [T.x[i] - T.ty[i] * d, T.y[i] + T.tx[i] * d];
    function* sheetOf(rows, cols, fn, mat, o, skip = (r, c) => false) { const P = new Float32Array(rows * cols * 3), C = new Float32Array(P.length), UV = new Float32Array(rows * cols * 2), I = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const k = r * cols + c; fn(r, c, P, C, UV, k); if (r < rows - 1 && c < cols - 1 && !skip(r, c)) I.push(k, k + cols, k + 1, k + 1, k + cols, k + cols + 1); if (c === cols - 1 && r % 12 === 11) yield; } const m = mesh(P, C, null, corners(I, rows * cols), mat, o, null); m.geometry.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); m.receiveShadow = true; return m; }
    function* verge(i0, rowsN, jump, cols, o, near, one = false, end = i0 + (rowsN - 1) * jump) {                                                   // both sides in one mesh, made of the same earth as the land
      const nc = cols.length, P = new Float32Array(rowsN * nc * 6), C = new Float32Array(P.length), M = new Uint8Array(rowsN * nc * 8), I = [], NN = new Float32Array(P.length);
      for (let s = 0; s < (one ? 1 : 2); s++) for (let r = 0; r < rowsN; r++) for (let c = 0; c < nc; c++) { const i = min(end, i0 + r * jump), q = cols[c], d = (s ? -1 : 1) * (T.hw[i] + net.CE[q] * (s ? net.vr[i] : net.vl[i])), [x, y] = at(i, d), z = net.cz[(i * 2 + s) * NC + q], k = s * rowsN * nc + r * nc + c; P[k * 3] = x - o[0]; P[k * 3 + 1] = y - o[1]; P[k * 3 + 2] = z - (near ? 0 : 0.05); const w = at(i, d * 1.02), za = net.cz[(i * 2 + s) * NC + min(NC - 1, q + 1)], zb = net.cz[(i * 2 + s) * NC + max(0, q - 1)], span = (net.CE[min(NC - 1, q + 1)] - net.CE[max(0, q - 1)]) * (s ? net.vr[i] : net.vl[i]), sl = (za - zb) / span * (s ? -1 : 1), g = net.slope(i); let nx = sl * T.ty[i] - g * T.tx[i], ny = -sl * T.tx[i] - g * T.ty[i]; const l = 1 / hypot(nx, ny, 1); NN[k * 3] = nx * l; NN[k * 3 + 1] = ny * l; NN[k * 3 + 2] = l; net.land(x, y); Q.e = net.CE[q]; paint(x, y, z, l, C, M, k * 3); if (r < rowsN - 1 && c < nc - 1) { if (s) I.push(k, k + 1, k + nc, k + 1, k + nc + 1, k + nc); else I.push(k, k + nc, k + 1, k + 1, k + nc, k + nc + 1); } if (c === nc - 1 && r % 10 === 9) yield; }
      const m = mesh(P, C, M, corners(I, P.length / 3), earth, o, NN); m.receiveShadow = near; return m;
    }
    /* a give-way sign: a white triangle on a red one. Half the width, colour, how far before the post */
    const YIELD /*: [Number, Number[], Number][] */ = [[0.45, [0.70, 0.045, 0.02], 0.06], [0.27, [0.85, 0.84, 0.8], 0.075]];
    const boxes = () => { const P = [], C = []; return { quad(a, b, c, d, col) { for (const v of [a, b, c, a, c, d]) { P.push(...v); C.push(...col); } }, box(x, y, z, w, d, h, a, col) { const ca = cos(a), sa = sin(a), p = (i, j, k) => [x + ca * w * i - sa * d * j, y + sa * w * i + ca * d * j, z + h * k], e = 0.5; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const n = [i * e, j * e], q = [-j * e * 1, i * e * 1]; this.quad(p(n[0], n[1], 0), p(q[0], q[1], 0), p(q[0], q[1], 1), p(n[0], n[1], 1), col); } this.quad(p(-e, -e, 1), p(e, -e, 1), p(e, e, 1), p(-e, e, 1), col); }, get n() { return P.length; }, mesh(mat, o) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.position.set(o[0], o[1], 0); return m; } }; };
    const padShade = (x, y) => 0.218 * (0.80 + 0.36 * net.fbm(x / 7, y / 7)), padHere = p => padShade(p[0], p[1]);
    /* A piece of road or a junction. near: as seen from close by, far: from further off, sign: the picture on its signpost, forget: takes it out of the list it is in */
    const piece = (make, forget) => { const p = { near: new THREE.Group(), far: new THREE.Group(), sign: none(), items: [], house: none(), seen: tick, d: 1e9, forget, task: { ready: false, make: () => make(p), away: () => p.d } }; return p; };
    /* Posts and signs that can be run down. m: the mesh of boxes they are part of, o: where it lies. marks: for each of them the thing for smash.js, its first and last place in the mesh, the post itself first, and
       what else hangs on it. A broken one is cut in two where it breaks: the stump stays in the mesh, and the rest is drawn for itself */
    /** type Mark = { t: Thing, a: Number, b: Number, face?: Mesh } */
    const POST = 90, stakes = (m, o, marks) => { const A = m.geometry.getAttribute('position'), whole = A.array.slice(); for (const { t, a, b, face } of marks) {
      const cut = t.sunk + .22, foot = [t.x - o[0], t.y - o[1], t.z];
      t.show = on => { const Z = A.array; for (let k = a; k < b; k++) Z[k] = on ? whole[k] : k >= a + POST ? foot[k % 3] - (k % 3 === 2 ? 1 : 0) : k % 3 === 2 ? min(whole[k], foot[2] + cut) : whole[k]; A.needsUpdate = true; if (face) face.visible = on; };
      t.look = () => { const g = new THREE.BufferGeometry(), P = new Float32Array(b - a), G = new THREE.Group(); for (let k = a; k < b; k++) { const v = whole[k] - foot[k % 3]; P[k - a] = k % 3 === 2 ? max(v, cut) : v; } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); for (const n of ['normal', 'color']) g.setAttribute(n, new THREE.BufferAttribute(m.geometry.getAttribute(n).array.slice(a, b), 3));
        const q = new THREE.Mesh(g, m.material), L = [q]; if (face) { const f = new THREE.Mesh(face.geometry, face.material); f.position.set(-foot[0], -foot[1], -foot[2]); f.userData.shared = true; L.push(f); } for (const e of L) { e.castShadow = true; G.add(e); } return G; };
    } return marks.map(q => q.t); };
    /* A junction: tarmac out to the curve of its corners, the ground beside them, give-way lines, and a signpost that names where each road goes */
    function* buildPad(t, J) {
      const o = [round(J.x), round(J.y)]; yield* net.prepare(J.x - 200, J.y - 200, J.x + 200, J.y + 200); for (const r of J.corners) for (let i = r.i0; i <= r.i1 + 63; i += 64) net.detail(min(i, r.i1)); yield;
      const { near, far } = t, lit = 0.62 + 0.38 * net.sun(J.x, J.y), ring = [], pt = (r, al, lat) => [J.x + r.c * al - r.s * lat, J.y + r.s * al + r.c * lat];
      J.arms.forEach((p, n) => { for (let k = 0; k <= 8; k++) ring.push(pt(p, net.RJ, (k / 4 - 1) * (p.hw + 0.05))); const C = J.corners.find(r => r.ra === p); if (C) for (let i = C.i1 - 1; i > C.i0; i--) ring.push(at(i, 4.35)); });
      const n = ring.length, fan = (F, dz) => { const rows = F.length, V = rows * n + 1, P = new Float32Array(V * 3), C = new Float32Array(V * 3), UV = new Float32Array(V * 2), I = [], put = (k, x, y) => { P[k * 3] = x - o[0]; P[k * 3 + 1] = y - o[1]; P[k * 3 + 2] = net.plane(J, x, y) + dz; if (J.dirt) { const v = (0.72 + 0.5 * net.fbm(x / 7, y / 7)) * lit, c = net.sd[J.corners[0].i0] ? [0.40, 0.27, 0.155] : [0.27, 0.225, 0.165]; for (let q = 0; q < 3; q++) C[k * 3 + q] = v * c[q]; } else { const v = padShade(x, y) * lit; C[k * 3] = v * 0.97; C[k * 3 + 1] = v; C[k * 3 + 2] = v * 1.02; } UV[k * 2] = (x - o[0]) / 3.4; UV[k * 2 + 1] = (y - o[1]) / 3.4; };
        F.forEach((f, r) => ring.forEach(([x, y], k) => put(r * n + k, lerp(J.x, x, f), lerp(J.y, y, f)))); put(V - 1, J.x, J.y); for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) { const b = (k + 1) % n; if (r === rows - 1) I.push(V - 1, r * n + k, r * n + b); else I.push(r * n + k, r * n + b, r * n + n + k, r * n + n + k, r * n + b, r * n + n + b); }
        const m = mesh(P, C, null, corners(I, V), road, o, null); m.geometry.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); Wear.plain(m.geometry); m.receiveShadow = true; return m; };
      near.add(Ground.mark(fan([1, 0.8, 0.6, 0.4, 0.2], 0))); far.add(fan([1, 0.5], 0.04)); yield;
      for (const r of J.corners) { near.add(Ground.mark(yield* verge(r.i0, r.n, 1, [0, 1, 2, 3, 4, 5], o, true, true))); far.add(yield* verge(r.i0, ceil((r.n - 1) / 3) + 1, 3, [0, 2, 4, 5], o, false, true, r.i1)); yield; }
      /* lines */
      if (!J.dirt) {
        const P = [], C = [], I = [], bar = (a, b, c, d, col) => { const k = P.length / 3; for (const [x, y] of [a, b, c, d]) { P.push(x - o[0], y - o[1], net.plane(J, x, y) + 0.010); C.push(col[0] * lit, col[1] * lit, col[2] * lit); } const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0; I.push(...(up ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2])); }, W = [0.74, 0.73, 0.69], Y = [0.72, 0.50, 0.10];
        for (const r of J.corners) if (r.ra.l.cls === 0 && r.rb.l.cls === 0 || r.ra.over === r.rb && r.ra.l.cls === 0) for (let i = r.i0; i < r.i1; i++) bar(at(i, 3.90), at(i + 1, 3.90), at(i + 1, 4.02), at(i, 4.02), W);
        for (const r of J.arms) {
          let stop = 0; if (J.main.length && !r.first && r.l.cls < 2) { const m = J.main[0], side = sign(m.c * r.s - m.s * r.c), nx = -m.s * side, ny = m.c * side, h = m.hw + 0.7, on = (lat, e) => { const g = h + e, a = nx * g, b = ny * g, l0 = b * r.c - a * r.s, dl = m.s * r.c - m.c * r.s, t2 = (lat - l0) / dl; return [J.x + a + m.c * t2, J.y + b + m.s * t2]; }; for (let l = 0.3; l < r.hw - 0.5; l += 0.95) bar(on(l, 0), on(l + 0.6, 0), on(l + 0.6, 0.35), on(l, 0.35), W); stop = (h + 1.4) / max(0.5, abs(m.c * r.s - m.s * r.c)); }
          if (r.l.cls === 0) for (let a = stop + 0.5; a < net.RJ - 2; a += 6) bar(pt(r, a, -0.07), pt(r, min(net.RJ, a + 3), -0.07), pt(r, min(net.RJ, a + 3), 0.07), pt(r, a, 0.07), Y);
        }
        if (I.length) { const m = mesh(new Float32Array(P), new Float32Array(C), null, corners(I, P.length / 3), marking, o, null); m.receiveShadow = true; near.add(m); }
      }
      yield;
      if (J.kind === 'junction') {
        const B = boxes(), marks /*: Mark[] */ = [], on = (x, y) => [x - o[0], y - o[1], net.surface(x, y)];
        for (const r of J.arms) if (!r.first && r.l.cls < 2) { const [x, y] = pt(r, 17.5, r.hw + 1.5), p = on(x, y), f = [r.c, r.s], l = [-f[1], f[0]], q = (u, v, e) => [p[0] + l[0] * u + f[0] * e, p[1] + l[1] * u + f[1] * e, p[2] + v], a = B.n; B.box(p[0], p[1], p[2] - 0.3, 0.07, 0.07, 2.4, r.th, [0.42, 0.42, 0.42]); for (const [z, c, e] of YIELD) { const y0 = 2.05 - z * 0.62, y1 = 2.05 + z * 0.62 * 0.72; B.quad(q(-z, y1, e), q(0, y0, e), q(0, y0, e), q(z, y1, e), c); } B.quad(q(-0.45, 2.25, 0.05), q(0.45, 2.25, 0.05), q(0, 1.77, 0.05), q(0, 1.77, 0.05), [0.35, 0.35, 0.35]); marks.push({ t: Smash.sign(x, y, p[2], 2.45, 0.035, 0.45, 0.3, 3), a, b: B.n }); }
        /* the signpost stands in the widest corner beside a road that gives way */
        const span = r => ((r.rb.th - r.ra.th) % (2 * PI) + 2 * PI) % (2 * PI), C = J.corners.filter(r => r.ra.over !== r.rb || J.n === 2).sort((a, b) => span(b) - span(a))[0] || J.corners[0], i = floor((C.i0 + C.i1) / 2), [x, y] = at(i, 4.3 + 2.1), p = on(x, y), from = B.n; B.box(p[0], p[1], p[2] - 0.4, 0.11, 0.11, 3.5, 0, [0.62, 0.61, 0.58]);
        const H1 = 56, { c: cv, g } = Nature.paper(420, H1 * 8), G = { P: [], U: [], I: [] }; g.textBaseline = 'middle';
        J.arms.forEach((r, k) => {
          const name = net.goes(r).name, way = r.l.run, km = ((way ? way.n * 2 : 0) / 1000).toFixed(1), z = p[2] + 2.75 - k * 0.36, len = 2.1, h = 0.30;
          for (const back of [0, 1]) { const Y0 = (k * 2 + back) * H1 + 2, h2 = H1 - 4; g.beginPath(); if (back) { g.moveTo(418, Y0); g.lineTo(26, Y0); g.lineTo(2, Y0 + h2 / 2); g.lineTo(26, Y0 + h2); g.lineTo(418, Y0 + h2); } else { g.moveTo(2, Y0); g.lineTo(394, Y0); g.lineTo(418, Y0 + h2 / 2); g.lineTo(394, Y0 + h2); g.lineTo(2, Y0 + h2); } g.closePath(); g.fillStyle = r.l.cls === 0 ? '#0f5a3c' : '#eeebe0'; g.fill(); g.lineWidth = 4; g.strokeStyle = r.l.cls === 0 ? '#eeebe0' : '#1c1c1a'; g.stroke(); g.fillStyle = g.strokeStyle; g.font = '600 30px Jost, "Avenir Next", sans-serif'; g.textAlign = 'left'; g.fillText(name, back ? 34 : 16, Y0 + h2 / 2 + 2, 270); g.textAlign = 'right'; g.fillText(km, back ? 404 : 386, Y0 + h2 / 2 + 2);
            /* front: read with the arrow to the right. back: from the other side, arrow to the left */
            const e = (back ? 1 : -1) * 0.07, a = u => [p[0] + r.c * (0.05 + u * len) - r.s * e, p[1] + r.s * (0.05 + u * len) + r.c * e], v0 = 1 - (Y0 - 2) / cv.height, v1 = 1 - (Y0 + H1 - 2) / cv.height, b = G.P.length / 3, [A, D] = [a(0), a(1)], u0 = back ? 1 : 0; G.P.push(A[0], A[1], z, D[0], D[1], z); G.P.push(D[0], D[1], z + h, A[0], A[1], z + h); G.U.push(u0, v1, 1 - u0, v1, 1 - u0, v0, u0, v0); G.I.push(...(back ? [b, b + 2, b + 1, b, b + 3, b + 2] : [b, b + 1, b + 2, b, b + 2, b + 3])); }
        });
        const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(G.P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(G.U, 2)); q.setIndex(G.I); q.computeVertexNormals(); q.computeBoundingSphere(); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const face = new THREE.MeshLambertMaterial({ map: tx, alphaTest: 0.5 }), m = new THREE.Mesh(q, face); t.sign = face; m.position.set(o[0], o[1], 0); m.castShadow = true; near.add(m); marks.push({ t: Smash.sign(x, y, p[2], 3.1, 0.055, 0.9, 0.3, 2), a: from, b: from + POST, face: m });
        const w = B.mesh(wood, o); w.castShadow = true; near.add(w); t.items = stakes(w, o, marks);
      }
      near.visible = far.visible = false; place([near, far]); t.task.ready = true;
    }
    /* r0: the run, nr: which block of it. The parts of a road inside a junction belong to the junction. */
    function* buildRoad(t, r0, nr) {
      const { near, far } = t, i0 = max(r0.i0 + nr * RN, r0.i0 + r0.ea), i1 = min(r0.i0 + nr * RN + RN, r0.i1 - r0.eb), RR = i1 - i0; if (RR < 1) { t.task.ready = true; return; }
      const o = [round(T.x[i0]), round(T.y[i0])]; yield* net.prepare(T.x[i0] - 160, T.y[i0] - 160, T.x[i0] + 160, T.y[i0] + 160); for (let b = max(r0.i0, i0 - RN) >> 6; b <= min(r0.i1, i1 + RN) >> 6; b++) { net.sides(b); yield; } net.detail(i0); net.detail(i1); yield;
      const sunAt = []; for (let r = 0; r <= RN; r += 8) { const i = min(i1, i0 + r); sunAt.push(net.sun(T.x[i], T.y[i])); } const lit = r => { const a = clamp(r, 0, RN) / 8, b = floor(a); return 0.62 + 0.38 * lerp(sunAt[b], sunAt[min(b + 1, sunAt.length - 1)], a - b); };
      const dirt = r0.cls === 2, sandy = net.sd[i0] === 1, tone = dirt ? sandy ? [0.40, 0.27, 0.155] : [0.27, 0.225, 0.165] : [1.03, 1, 0.94], j0 = i0 - r0.i0 + (r0.salt % 5000), shade = (i, d) => { const h = T.hw[floor(i)], w = abs(abs(d) - h * 0.49), rub = exp(-((w - h * 0.174) ** 2) / 0.18) * 0.32, n = net.fbm((i - i0 + j0) / 9, d / 5); if (dirt) return (0.72 + 0.5 * n) * (1 + 0.5 * rub) - 0.22 * exp(-d * d / 0.5) * (0.4 + n); const old = net.wear.age(i * 2); const v = (0.205 - 0.05 * rub + 0.035 * old) * (0.80 + 0.36 * n), w2 = net.worn(i * 2); return w2 < 1 ? lerp(padHere(at(floor(i), d)), v, w2) : v; };                // old asphalt bleaches
      const RC = 11, tar = (jump, cols, dz) => (r, c, P, C, UV, k) => { const i = min(i1, i0 + r * jump), d = (c / (cols - 1) * 2 - 1) * (T.hw[i] + 0.05), [x, y] = at(i, d); P[k * 3] = x - o[0]; P[k * 3 + 1] = y - o[1]; P[k * 3 + 2] = (jump > 1 ? T.z[i] + T.bank[i] * d : T.height(i, 0, d)) + dz; const v = shade(i, d) * lit(i - i0); C[k * 3] = v * tone[0]; C[k * 3 + 1] = v * tone[1]; C[k * 3 + 2] = v * tone[2]; UV[k * 2] = d / 3.4; UV[k * 2 + 1] = i * 2 / 3.4; };
      { const m = yield* sheetOf(RR + 1, RC, tar(1, RC, 0), road, o); if (!dirt) Wear.edge(m.geometry, (RR + 1) * RC, k => { const i = min(i1, i0 + floor(k / RC)), h = T.hw[i] + 0.05; return [h - abs((k % RC) / (RC - 1) * 2 - 1) * h, net.sd[i] === 1 ? 1 : 0]; }); else Wear.plain(m.geometry); near.add(Ground.mark(m)); } yield;
      const bends = i => abs(T.sm[i]) > 0.011;
      if (r0.cls === 0) near.add(yield* sheetOf(RR + 1, 6, (r, c, P, C, UV, k) => { const i = i0 + r, h = T.hw[i], d = [-h + 0.28, -h + 0.40, -0.07, 0.07, h - 0.40, h - 0.28][c], [x, y] = at(i, d), s = lit(r); P[k * 3] = x - o[0]; P[k * 3 + 1] = y - o[1]; P[k * 3 + 2] = T.height(i, 0, d) + 0.008; const mid = c === 2 || c === 3; C[k * 3] = (mid ? 0.72 : 0.74) * s; C[k * 3 + 1] = (mid ? 0.50 : 0.73) * s; C[k * 3 + 2] = (mid ? 0.10 : 0.69) * s; }, marking, o, (r, c) => c % 2 > 0 || c === 2 && !bends(i0 + r) && (i0 + r) % 6 > 2)); yield;
      const holes = Wear.sheet(T, net.wear, r0.i0 + nr * RN, r0.i0 + nr * RN + RN, o, worn, (f, d) => { const v = shade(f, d) * lit(clamp(f - i0, 0, RN)); return [v * tone[0], v * tone[1], v * tone[2]]; }); if (holes) near.add(holes); yield;
      near.add(Ground.mark(yield* verge(i0, RR + 1, 1, [0, 1, 2, 3, 4, 5], o, true))); yield;

      /* rails, posts, hairpin boards, poles */
      const S = boxes(), B = boxes(), marks /*: Mark[] */ = [], pl = [], pt = (i, d, z) => { const [x, y] = at(i, d); return [x - o[0], y - o[1], z]; }, zone = r0.zones[nr], prof = [[0, 0.38], [0.07, 0.46], [0.02, 0.56], [0.07, 0.66], [0, 0.74]];
      for (let s = 0; s < 2; s++) {
        const F = s ? net.br : net.bl, D = s ? T.wr : T.wl, e = s ? -1 : 1;
        for (let r = 0; r + 2 <= RR; r += 2) { const i = i0 + r, j = i + 2, f = F[i] === 1 && F[j] === 1, a = atan2(T.ty[i], T.tx[i]), gz = k => T.z[k] - 0.1 + T.bank[k] * e * 5; if (dirt && !f && r % 48) continue; if (f) { for (let q = 0; q < 4; q++) { const A = prof[q], C = prof[q + 1], v = [0.92, 0.72, 0.9, 0.7][q] * lit(r); S.quad(pt(i, e * (D[i] - A[0]), gz(i) + A[1]), pt(j, e * (D[j] - A[0]), gz(j) + A[1]), pt(j, e * (D[j] - C[0]), gz(j) + C[1]), pt(i, e * (D[i] - C[0]), gz(i) + C[1]), [v, v, v]); } const p = pt(i, e * (D[i] + 0.09), gz(i) - 0.5); S.box(p[0], p[1], p[2], 0.11, 0.08, 1.2, a, [0.5, 0.5, 0.5]); } else if (r % 12 === 0 && !F[i]) { const p = pt(i, e * (T.hw[i] + 1.05), gz(i) - 0.1), n = B.n; B.box(p[0], p[1], p[2], 0.10, 0.10, 1.0, a, [0.72, 0.71, 0.68]); B.box(p[0], p[1], p[2] + 0.72, 0.108, 0.108, 0.16, a, s ? [0.55, 0.05, 0.02] : [0.03, 0.03, 0.03]); marks.push({ t: Smash.sign(p[0] + o[0], p[1] + o[1], gz(i), 0.9, 0.05, 0.05, 0.1, 0.6), a: n, b: B.n }); } }
      }
      if (r0.cls < 2) for (let r = 0; r < RR; r += r0.cls ? 9 : 5) { const i = i0 + r, k = T.sm[i]; if (abs(k) < 0.026) continue; const s = k > 0 ? -1 : 1, i2 = i, d = s * ((s > 0 ? T.wl : T.wr)[i2] + 0.7), p = pt(i2, d, T.z[i2] + 0.65), a = atan2(T.ty[i2], T.tx[i2]) - s * 0.35, f = [cos(a), sin(a)], l = [-f[1], f[0]], O2 = (u, v) => [p[0] + l[0] * u - f[0] * 0.05, p[1] + l[1] * u - f[1] * 0.05, p[2] + v], n = B.n, z = max(p[2] - 1.6, net.surface(p[0] + o[0], p[1] + o[1])); B.box(p[0], p[1], p[2] - 1.6, 0.07, 0.07, 2.2, a, [0.3, 0.3, 0.3]); B.quad(O2(0.45, 0), O2(-0.45, 0), O2(-0.45, 0.8), O2(0.45, 0.8), [0.70, 0.045, 0.02]); const g = -s, w = (u, v) => { const q = O2(u, v); return [q[0] - f[0] * 0.02, q[1] - f[1] * 0.02, q[2]]; }; for (const v of [0, 1]) { const tip = 0.24 * g * -1, y0 = v ? 0.4 : 0.07, y1 = v ? 0.73 : 0.4, x0 = v ? tip : -tip, x1 = v ? -tip : tip; B.quad(w(x0 + 0.1, y0), w(x0 - 0.1, y0), w(x1 - 0.1, y1), w(x1 + 0.1, y1), [0.85, 0.84, 0.8]); } if (p[2] + 0.8 - z > 0.5) marks.push({ t: Smash.sign(p[0] + o[0], p[1] + o[1], z, p[2] + 0.8 - z, 0.035, 0.45, 0.3, 3), a: n, b: B.n }); }
      if (r0.cls < 2 && r0.salt % 3 && RR === RN && ['plains', 'desert', 'hills'].includes(zone.k)) {                                                    // a line of poles and their wires
        const tops = []; for (let r = 0; r <= RN; r += 32) { const i = i0 + r, d = 13.5, [x, y] = at(i, d), z = net.land(x, y) - 0.4, a = atan2(T.ty[i], T.tx[i]), p = [x - o[0], y - o[1], z], n = B.n; if (r < RN) { B.box(p[0], p[1], p[2], 0.24, 0.24, 9, a, [0.16, 0.115, 0.08]); B.box(p[0], p[1], z + 8.1, 0.12, 2.3, 0.14, a, [0.15, 0.11, 0.08]); marks.push({ t: Smash.sign(x, y, z + 0.4, 8.6, 0.12, 1.15, 1.3, 1.2, 0.25), a: n, b: B.n }); } tops.push([-1, 0, 1].map(k => [p[0] - T.ty[i] * k, p[1] + T.tx[i] * k, z + 8.35])); }
        for (let q = 0; q < tops.length - 1; q++) for (let k = 0; k < 3; k++) { const a = tops[q][k], b = tops[q + 1][k]; for (let n = 0; n < 8; n++) for (const u of [n / 8, (n + 1) / 8]) pl.push(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u) - 5.2 * u * (1 - u)); }
      }
      if (S.n) { const m = S.mesh(steel, o); m.castShadow = true; near.add(m); } if (B.n) { const m = B.mesh(wood, o); m.castShadow = true; near.add(m); t.items = stakes(m, o, marks); } if (pl.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pl, 3)); const m = new THREE.LineSegments(g, wire); m.position.set(o[0], o[1], 0); near.add(m); } yield;
      { const n = ceil(RR / 4) + 1; const m = yield* sheetOf(n, 3, tar(4, 3, 0.04), road, o); Wear.plain(m.geometry); far.add(m); far.add(yield* verge(i0, n, 4, [0, 2, 4, 5], o, false, false, i1)); }
      near.visible = far.visible = false; place([near, far]); t.task.ready = true;
    }

    /* ---- plants and stones ---- */
    const quad = (x0, x1, y0, y1) => { const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let k = 0; k < 5; k++) { const y = lerp(y0, y1, k / 4); P.push(x0, y, 0, x1, y, 0); if (k) { const a = k * 2 - 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };       // in four steps, so that it can bend
    const sheet = plantSheet(renderer, low, rnd), near = { value: low ? 48 : 72 }, TU = { map: { value: sheet.a.texture }, nrm: { value: sheet.b.texture }, near, ...Forest.own(WAYS, TONES, CROWN), ...U }, COVER = Nature.COVER;
    /* ia: place and size. ib: kind and, after the point, which way it is turned; width; brightness; sunlight */
    const SWAY = 'ia.w*.010*sin(time*1.3+b.x*.13+b.z*.09)*(k0<5.5||k0>8.5?1.:0.)';
    const OWNS = Forest.OWN(PLANTS, 'k'), TV = f => `attribute vec4 ia,ib;uniform float time,near;${OWNS}varying vec2 vU,vU2;varying float vMix,vG;varying vec3 vRt,vF;varying vec4 vB;varying float vH; void main(){ vec3 b=(modelMatrix*vec4(ia.xyz,1.)).xyz; vF=${f}; vRt=vec3(vF.z,0.,-vF.x); vB=ib; vH=position.y; vG=0.; float k0=floor(ib.x); vec4 g=grow(ib,position.y); float sw=position.y*position.y*${SWAY}; vec3 p=b+vRt*(position.x*ia.w*ib.y*g.w+sw)+g.xyz*ia.w;
      float a=(atan(vF.x,vF.z)/6.283185-fract(ib.x))*8.,q=floor(a),y=(floor(ib.x)+${FOOT}+position.y*${TALL})/${PLANTS}.,x=.5+position.x*${(TALL / 2 / HALF).toFixed(4)}; vMix=smoothstep(.30,.70,a-q); vU=vec2((mod(q+16.,8.)+x)/8.,y); vU2=vec2((mod(q+17.,8.)+x)/8.,y);`;
    const IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';
    /* face: how far the surface looks towards the eye */
    const LEAFLIGHT = `${SUNLIT} float L=dot(N,SUN),up=smoothstep(.0,.75,vH),sh=vB.w; al3*=mix(vec3(1.),vK,leafy(al3)); float back=pow(max(dot(v,SUN),0.),5.)*(1.-abs(face)*.7);
        al3=mix(al3,vec3(.62,.67,.75),snowK*smoothstep(-.25,.65,N.y+(vH-.55)*.6)*.85); vec3 c=al3*(sunC*max(L*.8+.2,0.)*sh*1.35+skyC*(.55+.45*N.y)*mix(.60,1.,up)*mix(1.45,2.5,wet)+sunC*vec3(1.1,1.15,.5)*back*2.2*sh); ${FOGGED}`;
    const leaf = new THREE.ShaderMaterial({ uniforms: TU, ...COVER, side: THREE.DoubleSide, vertexShader: 'varying vec3 vRel;' + TV('normalize(vec3(cameraPosition.x-b.x,0.,cameraPosition.z-b.z))') + 'vG=1.-smoothstep(near-6.,near,distance(b.xz,cameraPosition.xz));vRel=p-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(vG>.999)gl_Position=vec4(2.,2.,2.,1.);}',
      fragmentShader: HEAD + IGN + Forest.LEAFY + `uniform sampler2D map,nrm;varying vec2 vU,vU2;varying float vMix,vG;varying vec3 vRt,vF;varying vec4 vB;varying float vH; void main(){ if(vG>0.&&ign(gl_FragCoord.xy)<vG)discard; vec2 px=vU*vec2(textureSize(map,0)),gx=dFdx(px),gy=dFdy(px);float mip=max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy))));vec4 t=mix(texture2D(map,vU),texture2D(map,vU2),vMix);t.rgb/=max(t.a,.04);float al=t.a*(1.+mip*.28); al=(al-.42)/max(fwidth(al),.02)+.5; if(al<.2)discard;
        vec4 nq=texture2D(nrm,vMix<.5?vU:vU2);vec3 n=nq.xyz/max(nq.a,.04)*2.-1.; vec3 N=normalize(vRt*n.x+vec3(0.,n.y,0.)+vF*n.z), al3=t.rgb*t.rgb*vB.z, v=normalize(vRel); float face=n.z; ${LEAFLIGHT} gl_FragColor=vec4(c,clamp(al,0.,1.));${END}` });
    const leafShadow = new THREE.ShaderMaterial({ uniforms: TU, side: THREE.DoubleSide, vertexShader: TV(`normalize(vec3(${SUN.x},0.,${SUN.z}))`) + 'gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: '#include <packing>\nuniform sampler2D map;varying vec2 vU;void main(){if(texture2D(map,vU).a<.4)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}' });
    const cards = L => {                                                         // L: x, y, z, size and four more numbers for each
      const n = L.length / 8, g = quad(-HALF / TALL, HALF / TALL, 0, 1), A = new Float32Array(n * 4), B = new Float32Array(n * 4); let x0 = 1e12, x1 = -1e12, y0 = 1e12, y1 = -1e12, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { const o = i * 8; x0 = min(x0, L[o]); x1 = max(x1, L[o]); y0 = min(y0, L[o + 1]); y1 = max(y1, L[o + 1]); z0 = min(z0, L[o + 2]); z1 = max(z1, L[o + 2] + L[o + 3] * 1.05); }
      const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]; for (let i = 0; i < n; i++) { const o = i * 8; for (let k = 0; k < 4; k++) { A[i * 4 + k] = L[o + k] - (k < 3 ? c[k] : 0); B[i * 4 + k] = L[o + 4 + k]; } } const ia = new THREE.InstancedBufferAttribute(A, 4); g.setAttribute('ia', ia); g.setAttribute('ib', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 4); const m = new THREE.Mesh(g, leaf); m.position.set(c[0], c[1], c[2]); Object.assign(m, { customDepthMaterial: leafShadow }); return { m, ia };
    };
    /* the plant itself, lit by the same rule as its picture */
    const whole = new THREE.ShaderMaterial({ uniforms: TU, side: THREE.DoubleSide, vertexShader: OWNS + Forest.SPROUT + `attribute vec4 ia,ib,bough;attribute vec3 tint;uniform float time,near;varying vec3 vRel,vN,vC;varying vec4 vB;varying float vH,vG; void main(){ vec3 b=ia.xyz; float a=fract(ib.x)*6.283185,c=cos(a),s=sin(a); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vec3 q=position,qn=normal,F=normalize(vec3(cameraPosition.x-b.x,0.,cameraPosition.z-b.z)); float k0=floor(ib.x); grow(ib,0.); sprout(q,qn,bough,cS); vec4 g=grow(ib,q.y); q.xz*=ib.y*g.w; q.y=0.; vec3 p=b+(R*q+g.xyz)*ia.w+vec3(F.z,0.,-F.x)*position.y*position.y*${SWAY};
        vN=R*qn; vC=tint*ib.z; vB=ib; vH=position.y; vG=1.-smoothstep(near-6.,near,distance(b.xz,cameraPosition.xz)); vRel=p-cameraPosition; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: HEAD + IGN + Forest.LEAFY + `varying vec3 vN,vC;varying vec4 vB;varying float vH,vG; void main(){ if(ign(gl_FragCoord.xy)>=vG)discard; vec3 N=normalize(vN),al3=vC,v=normalize(vRel); float face=dot(N,-v); ${LEAFLIGHT} gl_FragColor=vec4(c,1.);${END}` });
    const MOST = low ? 40 : 90, whole3 = sheet.geos.map(g0 => { const g = new THREE.InstancedBufferGeometry(); for (const [k, a] of Object.entries(g0.attributes)) g.setAttribute(k, a); const four = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); a.usage = THREE.DynamicDrawUsage; return a; }, ia = four(), ib = four(); g.setAttribute('ia', ia); g.setAttribute('ib', ib); g.instanceCount = 0; const m = new THREE.Mesh(g, whole); m.frustumCulled = false; m.visible = false; m.renderOrder = -0.5; scene.add(m); return { m, g, ia, ib }; });
    const SINGLE = low ? 170 : 230, kit = Forest.kit(renderer, { low, U, single: SINGLE }); scene.add(kit.near);
    /* what has been broken: see felled() in forest.js. Leaves take their tone in LEAFLIGHT, and bare wood must not */
    const lying = [Forest.felled(sheet.geos, TU, whole.vertexShader.replace('vec3 p=b+(R*q+g.xyz)*ia.w+vec3', 'vec3 p=(R*q+g.xyz)*ia.w; p+=vec3').replace(/;\s*vN=R\*qn;/, '; p+=b; vN=R*qn;'), whole.fragmentShader.replace('float back=', 'RAW float back='), {}, 40), kit.fall()]; for (const q of lying) scene.add(q.group);
    const FLIP = [0, 2, 1], SIGN = [1, 1, -1], turned = R => { const m = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) m.push(SIGN[i] * SIGN[j] * R[FLIP[i] * 3 + FLIP[j]]); return m; }, UP = [1, 0, 0, 0, 1, 0, 0, 0, 1];          // the physics has z up, the picture y
    const down = new Map(); let bare = true; const ruins = () => {
      const { trunks, flat } = things, rows = [[], []]; for (const [q, g] of down) if (!trunks.includes(q)) { drop(g); down.delete(q); } if (bare && !trunks.length && !flat.length) return; bare = !trunks.length && !flat.length;
      const put = (t, p, m, mid, cut, side) => { const wood = t.drawn === 'forest'; rows[wood ? 1 : 0].push({ k: wood ? kit.model(t.b[0]) : floor(t.b[0]), s: t.size, b: t.b, p: [p[0] - O[0], p[2], O[1] - p[1]], m, mid, cut, side: t.sort && t.sort.leaf === 'cactus' ? side * 0.25 : side, r: t.r }); };
      for (const q of trunks) { const t = q.thing; if (t.drawn === 'sign') { const g = found(down, q, () => { const g = t.look(); g.matrixAutoUpdate = false; W.add(g); return g; }), R = q.R, p = q.along(0); g.matrix.set(R[0], R[1], R[2], p[0], R[3], R[4], R[5], p[1], R[6], R[7], R[8], p[2], 0, 0, 0, 1); g.matrixWorldNeedsUpdate = true; continue; } put(t, q.p, turned(q.R), q.mid, q.cut, 1); put(t, [t.x, t.y, t.z], UP, 0, q.cut, -1); }
      for (const { t, since, way } of flat) { const u = smooth(0, 0.16, things.t - since), c = cos(way), s = sin(way), w = 1 + u * 0.16; put(t, [t.x, t.y, t.z + t.sunk * u * 0.9], [w, 0, 0, c * u * 0.55, 1 - u * 0.84, -s * u * 0.55, 0, 0, w], 0, 0, 0); }          // pressed to the ground, the way the car went
      lying.forEach((q, i) => q.fill(rows[i]));
    };
    const CS = 128, plots = new Map(), PF = low ? 760 : 1150;                                             // plots of land, how big they are and how far they are shown
    /* Every frame, the plants near enough to be drawn whole, nearest first */
    const sight = new THREE.Vector3(), nearPlants = c => {
      const x = c.position.x + O[0], y = O[1] - c.position.z, R = near.value, N /*: { d: Number, L: Number[], o: Number }[] */ = []; c.getWorldDirection(sight); for (const t of plots.values()) { if (!t.task.ready || !t.g.visible || hypot(max(t.x - x, 0, x - t.x - CS), max(t.y - y, 0, y - t.y - CS)) > R) continue; for (const L of t.plants) for (let o = 0; o < L.length; o += 8) { const dx = L[o] - x, dy = L[o + 1] - y, d = hypot(dx, dy); if (d < R && L[o + 3] && (d < 12 || dx * sight.x - dy * sight.z + (L[o + 2] - c.position.y) * sight.y > -L[o + 3])) N.push({ d, L, o }); } }
      N.sort((a, b) => a.d - b.d); const fill = whole3.map(() => 0); for (const { L, o } of N) { const k = floor(L[o + 4]); if (fill[k] >= MOST) continue; const g = whole3[k], q = fill[k]++ * 4; g.ia.array[q] = L[o] - O[0]; g.ia.array[q + 1] = L[o + 2]; g.ia.array[q + 2] = O[1] - L[o + 1]; g.ia.array[q + 3] = L[o + 3]; for (let j = 0; j < 4; j++) g.ib.array[q + j] = L[o + 4 + j]; }
      whole3.forEach(({ m, g, ia, ib }, k) => { g.instanceCount = fill[k]; m.visible = fill[k] > 0; if (fill[k]) for (const a of [ia, ib]) { a.clearUpdateRanges(); a.addUpdateRange(0, fill[k] * 4); a.needsUpdate = true; } });
    };

    const rock = Ground.stone(U, low), rockMat = rock.mat;
    const lawn = Ground.field({ renderer, scene, low, U, W, moved: () => built }); scene.onBeforeRender = (r, q, c, g, m) => { kit.tick(c); nearPlants(c); lawn.aim(c); };
    /* What grows and lies on one plot. Near roads it is shown as far as the eye goes. Deep in the woods, far from any road, stands of trees do for the distance,
       and the single trees and undergrowth (deep) are only made once the camera comes near. t.more: how many of those there will be. */
    /** type Tree = { x: Number, y: Number, z: Number, size: Number, kind: Number | String, tint?: Number, shade?: Number, deep?: Boolean } */
    function* flora(t, deep) {
      yield* net.prepare(t.x - 170, t.y - 170, t.x + CS + 170, t.y + CS + 170); const L = [], R = [], F /*: Tree[] */ = [], a = t.a, b = t.b, n = low ? 210 : 400, g = floor(sqrt(n)), st = CS / g; let work = 0, more = 0;
      for (let p = 0; p < g; p++) for (let q = 0; q < g; q++) {
        const k = p * g + q, h = s => H(a * 7 + s * 131, b * 13 + k * 3 + 17), x = t.x + (p + h(1)) * st, y = t.y + (q + h(2)) * st; if (++work % 40 === 0) yield;
        net.nat(x, y, 1); if (Q.shore < 9) continue; const w = net.fbm(x / 130 + 3, y / 130), beach = Q.shore < 260 && Q.cliff < 0.5, des = Q.des > 0.5, thick = Q.wood; let pr = smooth(0.60 - thick * 0.45, 0.70 - thick * 0.45, w) * min(1, 0.35 + thick * 1.1); if (des) pr = 1; else if (beach) pr = Q.shore < 95 ? 0.03 + 0.34 * smooth(0.44, 0.66, N2(x / 38 + 11, y / 38)) : pr * 0.8;                  /* palms stand in loose groves */ else pr = max(pr, 0.022); const scrub = !des && !beach && Q.field < 0.3 && h(16) < 0.80 * smooth(0.40, 0.62, N2(x / 48 + 31, y / 48 + 7)); const isRock = h(3) < (des ? 0.05 : Q.mtn > 0.35 ? 0.07 : 0.02);
        const bare = h(4) > pr; if (isRock ? deep : bare && !scrub) continue; const lush = Q.lush, coast = Q.shore < 380, open = min(1, Q.mtn * 1.6 + smooth(420, 200, Q.shore)); const z = net.land(x, y, net.step); const e = Q.e, B = Q.B, shore = Q.shore, red = Q.red; if (e < (isRock ? 7 : 6.2) || z < 3.2) continue; if (!isRock) { if (Q.corner && e < 13) continue; if ((e > 60 && !des && net.roadDist(x, y) > 165) !== deep) { more++; continue; } if (e < 85 && !des && z < Q.zr - 1.2 && h(12) < open * 0.88) continue; } /* clear sight at junctions, and a view where the land falls away */ const gz = e < 12 ? net.surface(x, y) : net.open(x, y), sl = abs(net.land(x + 3, y, net.step) - z) + abs(net.land(x, y + 3, net.step) - z);
        if (isRock) { if (sl > 6) continue; const s = 0.30 + h(5) ** 5 * 3.6, G = Ground.geology(N2(x / 260 + 31, y / 260), h(6), h(7)); if (red > 0.4) { G.type = ['slab', 'slab', 'block', 'fin', 'boulder'][floor(h(8) * 5)]; const v = 0.80 + h(7) * 0.45; G.col = [0.46 * v, (0.21 + h(6) * 0.05) * v, 0.12 * v]; } else if (coast) G.col = G.col.map((c, i) => c * [1.25, 1.18, 1.05][i]);
          R.push({ x: x - t.x, y: y - t.y, z: gz, size: s, moss: des ? 0 : h(8), id: h(9), ...G }); if (s > 0.8) for (let j = 0; j < 1 + h(10) * 4; j++) { const an = h(20 + j) * 7, l = s * (1.1 + h(30 + j) * 1.3), u = x + cos(an) * l, w1 = y + sin(an) * l; if (e - l < 7) continue; R.push({ x: u - t.x, y: w1 - t.y, z: e < 16 ? net.surface(u, w1) : net.open(u, w1), size: s * (0.15 + h(40 + j) * 0.30), moss: des ? 0 : h(50 + j), id: h(60 + j), ...G }); } continue; }
        if (sl > (des ? 6.6 : 5.2) || z > 330 + h(5) * 90) continue; const steep = sl > 3.1 || bare, r = steep ? 0.95 : h(6); let kind = -1, name = '', size = 0;                    // kind: one of FORMS, or name: a tree of forest.js
        if (des || steep) { kind = r < 0.32 ? KIND.cactus : r < 0.48 ? KIND.joshua : KIND.bush; size = steep ? 0.8 + h(7) ** 1.6 * 1.7 : kind === KIND.bush ? 1.7 + h(7) ** 1.4 * 3.6 : kind === KIND.cactus ? 1.6 + h(7) ** 0.8 * 5.6 : 2.6 + h(7) * 4.6; }
        else if (beach && (shore < 95 || r >= 0.5 && r < 0.7)) { kind = KIND.palm; size = 8 + h(7) * 6; } else if (beach) { name = r < 0.30 ? 'pine' : r < 0.44 ? 'broadleaf' : r < 0.5 ? 'umbrella' : 'bush'; size = r < 0.5 ? 7 + h(7) * 5 : 1.5 + h(7) * 1.8; }
        else if (coast) { name = r < 0.30 ? 'pine' : r < 0.42 ? 'spruce' : r < 0.60 ? 'broadleaf' : r < 0.64 ? 'umbrella' : 'bush'; size = name === 'bush' ? 1.4 + h(7) * 2 : name === 'spruce' ? 3 + h(7) * 7 : 6 + h(7) * 7; } else {                                                                                               // woodland: firs up high, mixed with birch and broadleaved trees lower down
          const sun = net.sun(x, y), gold = N2(x / 75 + 50, y / 75) > 0.62 && r < 0.6 && z < 260, fir = z > 120 + h(8) * 70 || lush > 0.8 && r < 0.8, k2 = gold ? 'birch' : fir ? (r > 0.75 ? 'pine' : 'spruce') : r < 0.55 ? 'broadleaf' : r < 0.75 ? 'spruce' : r < 0.9 ? 'birch' : 'bush'; if (k2 !== 'bush' && e < 8.5) continue;
          size = k2 === 'bush' ? 1.8 + h(7) * 1.8 : k2 === 'spruce' ? 6 + h(7) * 22 : k2 === 'pine' ? 9 + h(7) * 17 : 5 + h(7) * 13; F.push({ x: x - t.x, y: y - t.y, z: gz - 0.3, size: size * lerp(1, 0.55, smooth(240, 400, z)), kind: k2, tint: (0.8 + h(10) * 0.4) * (0.6 + 0.4 * sun), shade: clamp(thick * 0.55 + (1 - sun) * 0.6, 0, 1), deep }); continue;
        }
        if (name) { if (name !== 'bush' && e < 8.5) continue; const sun = net.sun(x, y); F.push({ x: x - t.x, y: y - t.y, z: gz - 0.25, size, kind: name, tint: (name === 'umbrella' ? 0.85 : 0.52) * (0.8 + h(10) * 0.45) * (0.6 + 0.4 * sun), shade: 0.3 + (1 - sun) * 0.5, deep }); continue; }
        if (kind !== KIND.bush && e < 8.5) continue; const form = FORMS[kind]; let one = floor(h(13) * form.length); if (kind === KIND.palm) { if (h(14) < 0.45) one = floor(clamp(N2(x / 120 + 5, y / 120) * 1.6 - 0.3, 0, 0.99) * 5); size = PALMS[one][0] + h(7) * PALMS[one][1]; }   // each stretch of coast has its favourite kind
        if (bare) for (let j = 0; j < 1 + h(17) * 3; j++) {                                                                 // more of the same scrub around it, smaller
          const an = h(60 + j) * 7, l = 1.5 + h(70 + j) * 4, u = x + cos(an) * l, v = y + sin(an) * l; net.land(u, v, net.step); if (Q.e < 7 || Q.corner && Q.e < 13) continue; L.push(u, v, (Q.e < 12 ? net.surface(u, v) : net.open(u, v)) - 0.2, 0.6 + h(80 + j) * 1.1, form[floor(h(90 + j) * form.length)] + h(100 + j) * 0.996, 1.05 + h(110 + j) * 0.3, 0.78 + h(120 + j) * 0.5, 0.22 + 0.78 * net.sun(u, v));
        }
        L.push(x, y, gz - 0.25, size, form[one] + h(11) * 0.996, (kind === KIND.palm || kind === KIND.cactus ? 1 : 1.05) + h(9) * 0.3, 0.78 + h(10) * 0.5, 0.22 + 0.78 * net.sun(x, y));
      }
      /* Where the bedrock comes to the surface of a grassy hill: a ledge of broken slabs along the slope */
      for (let c = 0; c < 7; c++) {
        const h = s => H(a * 11 + s * 97, b * 17 + c * 5 + 71), x = t.x + h(1) * CS, y = t.y + h(2) * CS; yield; const z = net.land(x, y, net.step); if (Q.des > 0.4 || Q.field > 0.3 || Q.shore < 60 || Q.e < 13 || z > 330 || h(3) > 0.22 + 0.20 * Q.mtn + 0.20 * smooth(500, 200, Q.shore)) continue;
        const gx = net.land(x + 4, y, net.step) - z, gy = net.land(x, y + 4, net.step) - z, m = hypot(gx, gy); if (m < 0.7 || m > 3.6) continue; const ux = -gy / m, uy = gx / m, big = 0.9 + h(4) * 1.7, G = Ground.geology(N2(x / 260 + 31, y / 260), h(6), h(7)), n = 6 + h(5) * 9;
        for (let j = 0; j < n; j++) { const s = (j - n / 2) * big * (0.70 + h(20 + j) * 0.4), d = (h(40 + j) - 0.5) * big * 2.4, u = x + ux * s + gx / m * d, v = y + uy * s + gy / m * d; net.land(u, v, net.step); if (Q.e < 12) continue; const size = big * (0.45 + h(60 + j) ** 1.5 * 1.0); R.push({ x: u - t.x, y: v - t.y, z: net.open(u, v) - size * 0.22, size, moss: h(80 + j) * 0.6, id: h(100 + j), ...G, col: G.col.map((c, i) => lerp(c, [0.40, 0.365, 0.305][i], 0.65)), type: h(120 + j) < 0.6 ? 'slab' : 'block' }); }
      }
      /* On the banks beside a road: shrubs that hold on where trees cannot, and at the foot of them the rocks that came down */
      for (const r of net.runs) {
        if (r.kind || r.box[0] > t.x + CS + 70 || r.box[2] < t.x - 70 || r.box[1] > t.y + CS + 70 || r.box[3] < t.y - 70) continue;
        for (let i = r.i0 + r.ea + 12; i < r.i1 - r.eb - 12; i++) for (let k = 0; k < (low ? 6 : 9); k++) {
          const h = s => H(i - r.i0 + s * 211, (r.l.salt % 9973) + k * 37 + 5), foot = k < 2, side = k % 2 ? -1 : 1, d = T.hw[i] + (foot ? 3 + h(1) ** 1.5 * 8 : 6 + h(1) ** 1.4 * 46), v = (h(2) - 0.5) * 2, x = T.x[i] - T.ty[i] * d * side + T.tx[i] * v, y = T.y[i] + T.tx[i] * d * side + T.ty[i] * v; if (x < t.x || y < t.y || x >= t.x + CS || y >= t.y + CS) continue; if (++work % 40 === 0) yield;
          const z = net.land(x, y, net.step), e = Q.e, up = z - Q.zr, des = Q.des > 0.5, red = Q.red, coast = Q.shore < 380; if (Q.corner || z > 330 || Q.shore < 40 || !foot && up < 0.4) continue;                                                // nothing on the side that falls away, which would hide the view
          if (foot) {
            const s = 0.15 + h(5) ** 4 * 1.25; if (e - s < 2.4 + s || up > 5 || h(3) > 0.10 + 0.5 * N2(x / 26 + 3, y / 26) || net.land(T.x[i] - T.ty[i] * (T.hw[i] + 13) * side, T.y[i] + T.tx[i] * (T.hw[i] + 13) * side) - T.z[i] < 3) continue; const G = Ground.geology(N2(x / 260 + 31, y / 260), h(6), h(7)), v = 0.80 + h(7) * 0.45; G.type = h(8) < 0.7 ? 'block' : 'slab'; G.col = G.col.map((c, i) => lerp(c, [0.30, 0.25, 0.17][i] * v, 0.6)); if (red > 0.4) G.col = [0.46 * v, (0.21 + h(6) * 0.05) * v, 0.12 * v]; else if (des) G.col = [0.40 * v, 0.30 * v, 0.20 * v];
            R.push({ x: x - t.x, y: y - t.y, z: net.surface(x, y), size: s, moss: des ? 0 : h(8), id: h(9), fallen: true, ...G }); continue;
          }
          const sl = abs(net.land(x + 3, y, net.step) - z) + abs(net.land(x, y + 3, net.step) - z), sun = net.sun(x, y);
          if (e > 11 && k === 2 && sl > 1.2 && sl < 5 && h(4) < 0.10 + 0.45 * net.outcrop(x, y)) {                      // a piece of the rock below that stands out of the slope
            const size = 1.3 + h(5) ** 1.6 * 3.4; if (e < 8 + size * 1.5) continue; net.land(x, y); paint(x, y, z, 0.35, CC, MM, 0); const w = (des ? 1.35 : 0.95) / (0.56 + 0.44 * sun); R.push({ x: x - t.x, y: y - t.y, z: net.open(x, y) - size * 0.42, size, moss: 0, id: h(9), fallen: true, type: h(8) < 0.55 ? 'slab' : 'block', col: [CC[0], CC[1], CC[2]].map(c => lerp(c, (CC[0] + CC[1] + CC[2]) / 3, 0.35) * w) }); continue;
          }
          if (e < 5.5 || sl < 1.0 || sl > 11 || h(3) > (des ? 1 : 0.7) * smooth(0.2, des ? 0.5 : 0.7, N2(x / 22 + 9, y / 22))) continue; const gz = e < 16 ? net.surface(x, y) : net.open(x, y), size = 0.7 + h(5) ** 1.8 * 1.9;
          if (des || h(12) < 0.85) { const form = FORMS[KIND.bush]; L.push(x, y, gz - 0.2, size, form[floor(h(13) * form.length)] + h(11) * 0.996, 1.05 + h(9) * 0.3, 0.78 + h(10) * 0.5, 0.22 + 0.78 * sun); }
          else F.push({ x: x - t.x, y: y - t.y, z: gz - 0.15, size: size * 0.95, kind: 'fern', tint: (0.50 + h(10) * 0.35) * (0.6 + 0.4 * sun), shade: 0.3 + (1 - sun) * 0.5, deep: false });
        }
      }
      net.nat(t.x + CS / 2, t.y + CS / 2, 1); if (Q.des < 0.3) for (let k = 0; k < (low ? 90 : 170); k++) {                                         // ferns, bushes and saplings at the edge of the wood
        const h = s => H(a * 11 + s * 57, b * 17 + k * 5 + 3), x = t.x + h(1) * CS, y = t.y + h(2) * CS; if (k % 30 === 0) yield; net.nat(x, y, 1); if (Q.shore < 500 || Q.des > 0.3 || Q.wood < 0.3 || net.fbm(x / 130 + 3, y / 130) < 0.57 - Q.wood * 0.45) continue;
        const z = net.land(x, y, net.step), e = Q.e; if (e < 4.6 || z > 330 || Q.corner && e < 9) continue; if (e > 48 !== deep) { more++; continue; } const r = h(3), k2 = r < 0.4 ? 'fern' : r < 0.75 ? 'bush' : 'saplings'; F.push({ x: x - t.x, y: y - t.y, z: net.surface(x, y) - 0.12, size: k2 === 'fern' ? 1.3 + h(4) : k2 === 'bush' ? 1.8 + h(4) * 1.8 : 2.5 + h(4) * 4, kind: k2, tint: (0.8 + h(5) * 0.4) * (0.6 + 0.4 * net.sun(x, y)), shade: 0.4, deep: false });
      }
      return { L, R, F, more };
    }
    const CC = new Float32Array(3), MM = new Uint8Array(4), casters = g => { const L = []; g.traverse(o => { if (o.castShadow) L.push(o); }); return L; };
    /* a plot of land. g: all that stands on it, plants: what cards() takes, items: what can be run into (smash.js), house: that these are close enough to be, casts: what throws a shadow, deep: the part made only near the camera */
    const newPlot = (a, b, x, y) => { const t = { a, b, x, y, seen: tick, d: 0, more: 0, count: 0, plants: [], items: [], house: none(), casts: [], rocks: [], wood: none(), deep: none(), g: new THREE.Group(), task: { ready: false, make: () => buildPlot(t), away: FARAWAY } }; return t; };
    const newDeep = t => { const d = { plants: [], items: [], house: none(), casts: [], wood: none(), g: none(), task: { ready: false, make: () => buildDeep(d, t), away: FARAWAY } }; return d; };
    const newStand = (a, b, x, y) => { const t = { a, b, x, y, seen: tick, count: 0, wood: none(), task: { ready: false, make: () => buildStand(t), away: FARAWAY } }; return t; };
    /* What stands on a plot, for the physics: it draws nothing itself, but knows how each plant is hidden once it is broken */
    const things = new Smash.Things(T), standing = (t, wood, L, ia, R) => {
      const out = []; if (wood) for (const o of wood.rows) { const a = o.a, q = Smash.wood(t.x + a[0], t.y + a[1], a[2], a[3], o.b); if (q) { q.show = on => Nature.hide(o, !on); out.push(q); } }
      for (let o = 0; o < L.length; o += 8) { const size = L[o + 3], q = Smash.coast(L[o], L[o + 1], L[o + 2], size, L.slice(o + 4, o + 8)); q.show = on => { L[o + 3] = on ? size : 0; if (ia) { ia.setW(o / 8, L[o + 3]); ia.needsUpdate = true; } }; out.push(q); }
      for (const r of R) if (r.size > 0.12) out.push(Smash.rock(r, t.x + r.x, t.y + r.y)); return out;
    };
    /* only what is near the camera can be run into */
    const REACH = 300, house = (q, d) => { const h = q.house; if (h ? d > REACH + 90 : d < REACH && q.items.length) { if (h) { things.remove(h); q.house = none(); } else q.house = some(things.add(q.items)); } }, unhouse = q => { const h = q.house; if (h) things.remove(h); q.house = none(); };
    function* buildPlot(t) {
      const { L, R, F, more } = yield* flora(t, false); t.more = more; t.plants = [L]; let ia = none();
      const G = t.g; if (F.length) { const wood = kit.patch(F); wood.group.position.set(t.x, t.y, 0); G.add(wood.group); t.casts = casters(wood.group); t.wood = some(wood); }
      if (L.length) { const c = cards(L); ia = some(c.ia); t.casts.push(c.m); G.add(c.m); }
      for (const [heap, reach] of [[R.filter(r => !r.fallen), 420], [R.filter(r => r.fallen), 170]]) if (heap.length) { const m = Ground.lay(heap, rock, low); m.position.set(t.x, t.y, 0); m.userData.reach = reach; t.rocks.push(m); G.add(m); }
      place([G]); t.count = L.length / 8 + F.length; t.items = standing(t, t.wood, L, ia, R); t.task.ready = true;
    }
    const LEAD = SINGLE + 190;                                                                            // from the middle of a plot, so that it is ready some 100 m before anything on it shows
    function* buildDeep(d, t) {
      const { L, F } = yield* flora(t, true); d.task.ready = true; if (plots.get(`${t.a},${t.b}`) !== t) return; const G = new THREE.Group(); d.g = some(G); let ia = none();
      if (F.length) { const wood = kit.patch(F); wood.group.position.set(t.x, t.y, 0); G.add(wood.group); d.casts = casters(wood.group); d.wood = some(wood); }
      if (L.length) { const c = cards(L); ia = some(c.ia); d.casts.push(c.m); G.add(c.m); t.plants = [...t.plants, L]; d.plants = L; } d.items = standing(t, d.wood, L, ia, []);
      G.visible = false; place([G]);
    }
    const dropDeep = t => { const d = t.deep; if (!d) return; const { wood, g } = d; if (wood) wood.dispose(); if (g) drop(g); t.plants = t.plants.filter(L => L !== d.plants); unhouse(d); d.task.ready = true; t.deep = none(); };
    /* whole stands of trees on the hills further off */
    const SS = 480, stands = new Map(), SF = low ? 2000 : 2700;
    function* buildStand(t) {
      yield* net.prepare(t.x - 200, t.y - 200, t.x + SS + 200, t.y + SS + 200); const F /*: Tree[] */ = [], g = low ? 16 : 21, st = SS / g; for (let p = 0; p < g; p++) for (let q = 0; q < g; q++) {
        const h = s => H(t.a * 7 + s * 91 + p * 3, t.b * 13 + q * 29 + 5), x = t.x + (p + 0.5 + (h(1) - 0.5) * 0.98) * st, y = t.y + (q + 0.5 + (h(2) - 0.5) * 0.98) * st; if (q === 0) yield; net.nat(x, y, 1); const th = Q.wood; if (Q.shore < 90 || Q.des > 0.35 || th < 0.09 || net.fbm(x / 130 + 3, y / 130) + (h(5) - 0.5) * 0.14 < 0.63 - th * 0.45) continue;
        const z = net.land(x, y, 8), line = 300 + (N2(x / 160, y / 160) - 0.5) * 150; if (z > line || Q.e < 60 || z < 8 || net.roadDist(x, y) < 150 || hypot(net.land(x + 24, y, 8) - z, net.land(x, y + 24, 8) - z) / 24 > 1.05) continue; const sun = net.sun(x, y); F.push({ x: x - t.x, y: y - t.y, z: z - 2, size: (20 + h(3) * 9) * (1 - 0.35 * smooth(line - 110, line, z)), kind: N2(x / 75 + 50, y / 75) > 0.62 && z < 220 ? 'goldstand' : 'stand', tint: (0.78 + h(4) * 0.4) * (0.55 + 0.45 * sun), shade: clamp(0.6 + (1 - sun) * 0.4, 0, 1), deep: false });
      }
      if (F.length) { const wood = kit.patch(F, false); wood.group.position.set(t.x, t.y, 0); t.wood = some(wood); place([wood.group]); } t.count = F.length; t.task.ready = true;
    }

    /* ---- deciding what to show and building what is missing ---- */
    const display = (t, on) => { const { land, sea } = t; if (land) land.visible = on; if (sea) sea.visible = on; };
    const roads = new Set(), lengths = new Map(), pads = new Map();        // the pieces of road, those of each run, and the one of each junction
    const survey = () => {
      tick++; want.length = 0; const show = new Set(), S = SZ0 << LV; for (let a = floor((cam.x - FAR) / S); a <= floor((cam.x + FAR) / S); a++) for (let b = floor((cam.y - FAR) / S); b <= floor((cam.y + FAR) / S); b++) { const t = tileAt(LV, a, b); if (away(t) < FAR) visit(t, show); }
      for (const t of shown) if (!show.has(t)) display(t, false); for (const t of show) display(t, true); shown = show; afloat = [...show].some(t => !!t.sea);
      for (const [k, t] of tiles) if (tick - t.seen > 40 && !busy(t.task)) { const { land, sea } = t; if (land) strip(land); if (sea) drop(sea); tiles.delete(k); }
      /* roads and junctions near the camera */
      const ask = (t, d) => { roads.add(t); t.seen = tick; t.d = d; if (!t.task.ready) want.push({ d: d * 0.35 - (rush && d < 260 ? 2000 : 0), t: t.task }); else { house(t, d); t.near.visible = d < NEAR; t.far.visible = d >= NEAR; if (t.far.visible) t.far.children.forEach((m, i) => { m.visible = !i || d < 900; }); } };
      for (const r of net.runs) { if (r.kind || hypot(max(r.box[0] - cam.x, 0, cam.x - r.box[2]), max(r.box[1] - cam.y, 0, cam.y - r.box[3])) > ROADFAR) continue; const L = found(lengths, r, () => new Map());
        for (let b = 0; b < r.nb; b++) { const i = min(r.i1, r.i0 + b * RN + 32), d = hypot(T.x[i] - cam.x, T.y[i] - cam.y); if (d > ROADFAR) continue; ask(found(L, b, () => piece(t => buildRoad(t, r, b), () => { L.delete(b); if (!L.size) lengths.delete(r); })), d); } }
      for (const J of net.nodes) { if (J.kind === 'joint') continue; const d = hypot(J.x - cam.x, J.y - cam.y); if (d > ROADFAR || J.arms.some(r => !r.l.run)) continue; ask(found(pads, J, () => piece(t => buildPad(t, J), () => { pads.delete(J); })), d); }
      for (const t of roads) { if (t.task.ready && t.seen !== tick) t.near.visible = t.far.visible = false; if (tick - t.seen > 60 && !busy(t.task)) { if (t.task.ready) { unhouse(t); drop(t.near); drop(t.far); const face = t.sign; if (face) { const { map } = face; if (map) map.dispose(); face.dispose(); } } t.forget(); roads.delete(t); } }
      if (tick % 50 === 0 && job === null) net.sweep(cam.x, cam.y);
      const R = PF + CS; for (let a = floor((cam.x - R) / CS); a <= floor((cam.x + R) / CS); a++) for (let b = floor((cam.y - R) / CS); b <= floor((cam.y + R) / CS); b++) { const x = a * CS, y = b * CS, d = hypot(x + 64 - cam.x, y + 64 - cam.y); if (d > PF) continue; const t = found(plots, `${a},${b}`, () => newPlot(a, b, x, y)); t.seen = tick; t.d = d; if (!t.task.ready) want.push({ d: d + 60, t: t.task }); }
      for (const [k, t] of plots) {
        if (t.task.ready) {
          t.g.visible = t.seen === tick; for (const m of t.casts) m.castShadow = t.d < 190; for (const m of t.rocks) m.visible = t.d < m.userData.reach;
          if (t.more && t.d < LEAD && t.seen === tick) { const old = t.deep, d = old ? old : newDeep(t); t.deep = some(d); if (!d.task.ready) want.push({ d: t.d, t: d.task }); } else { const d = t.deep; if (d && t.d > LEAD + 130 && !busy(d.task)) dropDeep(t); }
          const d = t.deep, g = d ? d.g : none(); if (d) house(d, t.d); house(t, t.d); if (d && g) { g.visible = t.d < SINGLE + 95 && t.seen === tick; for (const m of d.casts) m.castShadow = t.d < 190; }
        }
        if (tick - t.seen > 40 && !busy(t.task)) { if (t.task.ready) { dropDeep(t); unhouse(t); const { wood } = t; if (wood) wood.dispose(); drop(t.g); } plots.delete(k); }
      }
      const E = SF + SS; for (let a = floor((cam.x - E) / SS); a <= floor((cam.x + E) / SS); a++) for (let b = floor((cam.y - E) / SS); b <= floor((cam.y + E) / SS); b++) { const x = a * SS, y = b * SS, d = hypot(x + SS / 2 - cam.x, y + SS / 2 - cam.y); if (d > SF) continue; const t = found(stands, `${a},${b}`, () => newStand(a, b, x, y)); t.seen = tick; if (!t.task.ready) want.push({ d: d * 0.6 + 250, t: t.task }); }
      for (const [k, t] of stands) { const { wood } = t; if (wood) wood.group.visible = t.seen === tick; if (tick - t.seen > 40 && !busy(t.task)) { if (wood) wood.dispose(); stands.delete(k); } }
      want.sort((a, b) => b.d - a.d);
    };
    const work = ms => { const t0 = performance.now(); do { let j = job; if (!j) { const w = want.pop(); if (!w) return false; if (w.t.ready) continue; j = { t: w.t, g: w.t.make() }; job = j; } if (j.g.next().done) { if (j.t.away() < 100) built++; job = null; stale = true; } } while (performance.now() - t0 < ms); return true; };
    let stale = true, count = 0;
    /* Whether the ground close by is still one of the coarse pieces meant for a distance, as when the car has come down far from where it took off. They can lie metres above or below
       the real ground, so the fine piece then comes before all else, even if it costs a few frames. */
    const rough = () => { for (const t of shown) if (t.lv > 0 && away(t) < 60) return true; return false; };
    /* c: camera, in the turned and shifted axes that three.js draws in */
    const look = c => { cam.x = c.x + O[0]; cam.y = -c.z + O[1]; cam.z = c.y; net.ensure(cam.x, cam.y, 250); };
    const setExtras = v => { kit.reach(v); near.value = low ? (v ? 48 : 36) : v ? 72 : 48; lawn.set(v); };
    /* The first pictures draw one empty triangle with every surface there is, so that the phone never stops to prepare a shader when the first signpost or rock comes into view. */
    const ALL /*: [String, Number][] */ = [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['mt', 4], ['dep', 1]], warm = new THREE.Group(), board = new THREE.MeshLambertMaterial({ map: sheet.a.texture, alphaTest: 0.5 }); { const g = new THREE.BufferGeometry(), z = n => new THREE.BufferAttribute(new Float32Array(3 * n), n); for (const [k, n] of ALL) g.setAttribute(k, z(n));
      const rocks = new THREE.InstancedMesh(g, rockMat, 1), F = kit.mats; rocks.setColorAt(0, new THREE.Color(1, 1, 1)); for (const m of [road, worn, marking, steel, wood, earth, board]) warm.add(new THREE.Mesh(g, m)); const wet = new THREE.Mesh(g, sea), string = new THREE.LineSegments(g, wire); warm.add(wet, Object.assign(new THREE.Mesh(g, leaf), { customDepthMaterial: leafShadow }), Object.assign(new THREE.Mesh(g, F.picture), { customDepthMaterial: F.depth }), new THREE.Mesh(g, F.solid), new THREE.Mesh(g, whole)); warm.add(rocks, string); for (const o of warm.children) { o.frustumCulled = false; o.castShadow = o !== wet && o !== string; o.userData.shared = true; } scene.add(warm); }
    let drawn = 0; const tickAll = (c, dt, car) => { if (warm.parent && ++drawn > 2) { scene.remove(warm); warm.children[0].geometry.dispose(); } U.time.value += dt; look(c); if (afloat) water.tick(U.time.value); rush = rough(); if (++count % 8 === 0 || stale) { stale = false; survey(); }
      work(rush ? 14 : low ? 3 : 4); rush = false; lawn.tick(c, dt, car); };
    const settle = (c, ms) => { const t0 = performance.now(); look(c);
      /* the ground and the road around the car come first and are always finished, or a slow phone would start with the car buried in rough ground */
      rush = true; for (let k = 0; k < 60; k++) { survey(); if (job === null && !(want.length && want[want.length - 1].d < 0)) break; do work(0); while (job !== null); } rush = false;
      for (let k = 0; k < 400; k++) { survey(); if (!want.length && job === null) break; while (work(40)) if (performance.now() - t0 > ms) return; } survey(); };
    /* Keep the numbers small: move the origin along with the car. The step is a whole number of repeats of every pattern in the shaders. */
    const recentre = p => { if (hypot(p[0] - O[0], p[1] - O[1]) < 2400) return false; O[0] = round(p[0] / 1800) * 1800; O[1] = round(p[1] / 1800) * 1800; W.position.set(-O[0], 0, O[1]); W.updateMatrix(); W.updateMatrixWorld(true); return true; };

    /* suggested line: the next 220 m. The same strip shows the way to a place */
    const trail = new Guide.Ribbon(W), line = trail.mesh, paintLine = (m0, v, speed) => trail.paint(T, m0, v, speed, null);

    /* weather: what it does to the ground. Everything else about it is in weather.js */
    const TC = new THREE.Color(), tint = (m, a, b, k, f = 1) => m.color.set(a).lerp(TC.set(b), k).multiplyScalar(f); Sky.ground(road, 'croad', true); Sky.ground(worn, 'worn', true); Sky.ground(marking, 'marking', true, true); Sky.ground(earth, 'earth'); Sky.ground(rockMat, 'stone');                    // the stones borrow the earth's changes
    const air = Sky.rig({ renderer, scene, U, low, skyMat, dome, pm, sunL, hemi, sunDir: SUN, haze: HAZE, thick: 1.6, hemi0: 2.2, sun0: 5.0, fog, origin: () => O, cams: [{ eye: cc, scene: sky }], env: c => c.texture, seen: c => { mirror.value = c.texture; },
      wet: (p, w, c) => { water.blow(p, c); lawn.snow(p.snow); const r = road; r.roughness = lerp(0.93, 0.24, w); tint(r, 0xdde6f4, 0x8f949a, w); r.envMapIntensity = lerp(0.4, 0.9, w); worn.color.copy(r.color); worn.roughness = lerp(0.93, 0.12, w); worn.envMapIntensity = r.envMapIntensity; worn.normalScale.setScalar(lerp(1, 0.45, w)); for (const m of [earth, rockMat, ...lawn.mats]) tint(m, 0xffffff, 0xd2d8cc, w, 1.35); } });
    const dispose = () => { for (const q of lying) q.dispose(); kit.dispose(); lawn.dispose(); water.dispose(); Nature.clear(scene); for (const g of sheet.geos) g.dispose(); for (const m of [board, worn, earth, rockMat]) m.dispose(); for (const m of [leaf, leafShadow, whole]) m.dispose(); skyMat.dispose(); Nature.lean.all.delete(sheet.redraw); for (const t of [sheet.a, sheet.b]) t.dispose(); U.noi.value.dispose(); air.dispose(); pm.dispose(); const map = sunL.shadow.map; if (map) map.dispose(); };
    /* what a mirror leaves out: see Interior.Mirrors */
    let plain = 0; const unseen = () => [...lawn.rings, ...whole3.map(q => q.m), ...lying.map(q => q.group), air.rain], flat = on => { kit.flat(on); if (on) { plain = near.value; near.value = -50; } else near.value = plain; };
    const follow = p => Sky.follow(sunL, p, air.dir);
    return { W, U, land: none(), wood: none(), things: some(things), ruins, sky: air, water: some(water), line, trail, boards: _ => { }, paintLine, tick: tickAll, settle, recentre, setExtras, unseen, flat, follow, dispose };
  }
  const Country = { make };
  window.Country = Country;
})();
