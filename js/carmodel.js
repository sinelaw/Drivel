/* Car bodies. The shapes are authored in tools/cars from photographs of real cars and baked into cardata.js: a shell for one half
   of the car, small trim parts, and drawings. The drawings (windows, lamps, grilles, panel gaps) are painted on one sheet and laid on
   from the side, top, front and back. Each shell vertex carries how close it is to the side, top and end surfaces; the largest wins
   per pixel, so a drawing changes view exactly along a real edge of the body.
   Axes: x forward, y left, z up; origin at the centre of gravity. d is metres back from the nose, z in the data is up from the ground. */
(function () {
  const { sin, cos, PI, min, max, abs, sqrt, floor, hypot } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  /** function none<a>() => a | Null */
  const none = () => null;
  const v2 = p => new THREE.Vector2(p[0], p[1]), v3 = p => new THREE.Vector3(p[0], p[1], p[2]);
  /* finish of the paint, seats, wheels and calipers */
  /** const LOOK: Dict<{ metal: Number, rough: Number, seat: Number, alloy: Number, cal: Number }> */
  const LOOK = {
    mx5: { metal: .55, rough: .32, seat: 0x7c2f1c, alloy: 0xe2e4e6, cal: 0x55585b }, ctr: { metal: .0, rough: .42, seat: 0x1a1b1d, alloy: 0xa4a8ac, cal: 0xb01212 }, gt3: { metal: .0, rough: .42, seat: 0x141414, alloy: 0xb8893a, cal: 0x33363a },
    gtr: { metal: .55, rough: .30, seat: 0x6b4a30, alloy: 0xc4c8cc, cal: 0xb01212 }, sup: { metal: .45, rough: .28, seat: 0x1b1c1e, alloy: 0x4a4d51, cal: 0xd8a010 }, drf: { metal: .55, rough: .32, seat: 0x121315, alloy: 0xe8e6e0, cal: 0xb01212 },
    mus: { metal: .25, rough: .34, seat: 0x101112, alloy: 0xb9bcbf, cal: 0x33363a }, cin: { metal: .0, rough: .40, seat: 0x7c2f1c, alloy: 0xefe9da, cal: 0x33363a }
  };

  const PLAIN = 0xffffff, EDGE = .03, SHEET = 2048, KF = 640, ROW = { s: 0, t: 612, f: 1036 };
  /* two sheets: colour, and how rough, metallic and glowing it is */
  function drawArt(list, res, KS) {
    const { c: cA, g: a } = Nature.paper(res, res), { c: cB, g: b } = Nature.paper(res, res), k = res / SHEET; b.fillStyle = 'rgb(128,0,0)'; b.fillRect(0, 0, res, res);
    /** const V: Dict<Number[]> */
    const V = { s: [0, ROW.s, 2048, 612, KS], t: [0, ROW.t, 2048, 424, KS], f: [0, ROW.f, 640, 1000, KF], r: [700, ROW.f, 640, 1000, KF] };
    const path = (c, P) => { for (let i = 0; i < P.length; i += 2) if (i) c.lineTo(P[i] / 1000, P[i + 1] / 1000); else c.moveTo(P[0] / 1000, P[1] / 1000); };
    for (const { v, kind, P, w, col, r, m, g, clip } of list) for (const c of [a, b]) {
      const [x0, y0, W, H, S] = V[v] ?? []; c.save(); c.beginPath(); c.rect(x0 * k, y0 * k, W * k, H * k); c.clip(); c.setTransform(S * k, 0, 0, -S * k, (x0 + (v === 'f' || v === 'r' ? EDGE * S : 0)) * k, (y0 + H - (v === 't' ? EDGE * S : 0)) * k); c.lineJoin = c.lineCap = 'round';
      if (clip) { c.beginPath(); path(c, clip); c.closePath(); c.clip(); } c.beginPath(); path(c, P); if (kind !== 1) c.closePath(); const f = c === a ? col : `rgb(${r * 255 | 0},${m * 255 | 0},${g * 255 | 0})`;
      if (kind) { c.lineWidth = w / 1000 + (c === b ? .003 : 0); c.strokeStyle = f; c.stroke(); } else { c.fillStyle = f; c.fill(); } c.restore();
    }
    const tex = (c, pre) => { const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = pre; t.anisotropy = 8; return t; }; return [tex(cA, true), tex(cB, false)];
  }

  const smoothD = t => t * t * (3 - 2 * t);
  const geoOf = (P, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  /** type Heap = { P: Number[], N: Number[], W: Number[], C: Number[], F: Number[], I: Number[] } */
  const list = (g, name) => { const a = g.attributes[name]; if (!a) throw new Error(`a shape without ${name}`); return a.array; };
  /* A piece: its shape, where it goes (null: stay), and its colour. join makes many of them into one shape, so that small parts cost one draw */
  /** type Piece = [BufferGeometry, Matrix4 | Null, Number] */
  /** function join(pieces: Piece[]) => BufferGeometry */
  const join = pieces => { const P = [], N = [], C = [], c = new THREE.Color(); for (const [q, m, col] of pieces) { const g = q.index ? q.toNonIndexed() : q; if (m) g.applyMatrix4(m); const p = list(g, 'position'); for (const v of p) P.push(v); for (const v of list(g, 'normal')) N.push(v); c.set(col); for (let i = 0; i < p.length; i += 3) C.push(c.r, c.g, c.b); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return o; };
  const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  const raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  /* trim finishes: rough, metal, lamp glow, which glow (0 always, 1 brake, 2 reverse). The sixth is the body's own paint, which is not drawn as trim */
  const FIN = [[.12, 1, 0, 0], [.55, 0, 0, 0], [.07, .1, 0, 0], [.06, .35, 0, 0], [.06, 0, 1, 0], [.9, 0, 0, 0], [0, 0, 0, 0], [.07, 0, 1, 1], [.08, 0, 1, 2]];

  function build(spec, colour, lite) {                              // lite: another car's, with drawings half as sharp
    const s = spec, D = CarData[s.id], K = LOOK[s.id]; if (!D || !K) throw new Error(`no body for the car ${s.id}`); const KS = min(428, floor(SHEET / (D.L + .02))), L = D.L, hw = s.wid / 2, cg = s.cg, a = s.wheelbase * (1 - s.front), b = s.wheelbase * s.front, nose = a + D.over, g = new THREE.Group();
    const X = d => nose - d, Z = z => z - cg, dF = D.over, dR = D.over + s.wheelbase, [RF, RR] = D.arch;

    /* unpack: body and painted trim into one shell, the rest into one trim mesh. Halves are mirrored here. */
    /** const heap: () => Heap */
    const heap = () => ({ P: [], N: [], W: [], C: [], F: [], I: [] }), S = heap(), T = heap(), inks = q => ({ c: new Uint8Array(raw(q.c)), k: new Uint8Array(raw(q.k)) });   // W: how close to each view, for the shell. C, F: colour and finish, for the trim
    const put = (o, q, w /*: Int8Array | Null */, ink /*: { c: Uint8Array, k: Uint8Array } | Null */, sides) => { const p = new Int16Array(raw(q.p)), n = new Int8Array(raw(q.n)), I = new Uint16Array(raw(q.i)), cc = new THREE.Color();
      for (const m of sides) { const map = new Int32Array(p.length / 3).fill(-1); for (let t = 0; t < I.length; t += 3) { if (ink && (ink.k[I[t]] === 6) !== (o === S)) continue; const id = [0, 1, 2].map(j => { const i = I[t + j]; if (map[i] < 0) { map[i] = o.P.length / 3; o.P.push(X(p[i * 3] / 5000), m * p[i * 3 + 1] / 5000, Z(p[i * 3 + 2] / 5000)); o.N.push(-n[i * 3] / 127, m * n[i * 3 + 1] / 127, n[i * 3 + 2] / 127); if (o === S) o.W.push(...(w ? [w[i * 3] / 1000, w[i * 3 + 1] / 1000, w[i * 3 + 2] / 1000, 0] : [0, 0, 0, 1])); else if (ink) { const { c, k } = ink; cc.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, THREE.SRGBColorSpace); o.C.push(cc.r, cc.g, cc.b); o.F.push(...FIN[k[i]]); } } return map[i]; }); if (m > 0) o.I.push(id[0], id[2], id[1]); else o.I.push(...id); } } };
    const { trim, one } = D; put(S, D, new Int8Array(raw(D.w)), null, [1, -1]); for (const o of [S, T]) { put(o, trim, null, inks(trim), [1, -1]); if (one) put(o, one, null, inks(one), [1]); }
    const geo = (o /*: Heap */, extra /*: { name: String, v: Number[], k: Number }[] */) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3)); for (const { name, v, k } of extra) q.setAttribute(name, new THREE.Float32BufferAttribute(v, k)); q.setIndex(o.I); return q; };

    const low = matchMedia('(pointer: coarse)').matches, [mapA, mapB] = drawArt(D.art, (low ? 1024 : 2048) / (lite ? 2 : 1), KS), uTail = { value: .35 }, uRev = { value: 0 }, uIn = { value: 0 }, num = v => v.toFixed(4);
    const paint = new THREE.MeshPhysicalMaterial({ color: colour, roughness: K.rough, metalness: K.metal, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.05 });
    const inBox = (q /*: Number[] | Null */) => q ? `(d>${num(q[0])}&&d<${num(q[1])}&&y>${num(q[2])}&&y<${num(q[3])}&&z>${num(q[4])}&&z<${num(q[5])})` : 'false';
    paint.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { mapA: { value: mapA }, mapB: { value: mapB }, uTail, uIn }); sh.vertexShader = 'attribute vec4 near;varying vec3 vO;varying vec4 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vW=near;');
      const o = D.open; sh.fragmentShader = 'varying vec3 vO;varying vec4 vW;uniform sampler2D mapA,mapB;uniform float uTail,uIn;vec4 artB;float artA;vec3 glow;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `
          { float d=${num(nose)}-vO.x,z=vO.z+${num(cg)},y=abs(vO.y); artA=0.;artB=vec4(0.);glow=vec3(0.);
            if(vW.w<.5){ float r1=length(vec2(d-${num(dF)},z-${num(s.tyre.F.R)})),r2=length(vec2(d-${num(dR)},z-${num(s.tyre.Rr.R)})); if(y>${num(hw * D.cut)}&&(r1<${num(RF)}||r2<${num(RR)}))discard;
              ${o ? `vec2 h=vec2((d-${num((o[0] + o[1]) / 2)})/${num((o[1] - o[0]) / 2)},y/${num(o[2])}); if(z<${num(o[4])}&&z>.45&&pow(abs(h.x),${num(o[3])})+pow(h.y,${num(o[3])})<1.||uIn>.5&&z<${num(o[4])}&&z>.45&&abs(h.x)<1.&&y<.60)discard;` : ''}
              vec2 uvS=vec2(d*${num(KS)},${num(SHEET - 612)}+z*${num(KS)})/${num(SHEET)},uvT=vec2(d*${num(KS)},${num(SHEET - 1036 + EDGE * KS)}+y*${num(KS)})/${num(SHEET)},uvF=vec2(y*${num(KF)}+${num(EDGE * KF)}+(d>${num(L / 2)}?700.:0.),${num(SHEET - 2036)}+z*${num(KF)})/${num(SHEET)};
              bool face=vW.z>max(vW.x,vW.y)||${inBox(D.fb)}||${inBox(D.rb)},side=!face&&vW.x>vW.y;
              vec2 uv=side?uvS:face?uvF:uvT; vec2 gx=side?dFdx(uvS):face?dFdx(uvF):dFdx(uvT),gy=side?dFdy(uvS):face?dFdy(uvF):dFdy(uvT);
              vec4 t=textureGrad(mapA,uv,gx,gy); artB=textureGrad(mapB,uv,gx,gy); artA=t.a; if(t.a>.002){ vec3 c=pow(t.rgb/t.a,vec3(2.2)); diffuseColor.rgb=mix(diffuseColor.rgb,c,t.a); glow=c*artB.b*(d<${num(L / 2)}?1.5:uTail)*t.a; }
              if(z<${num(D.floor)}){ diffuseColor.rgb*=.12;artB.r=.9;artA=1.; } } }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,artB.r,artA);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,artB.g,artA);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glow;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-smoothstep(.25,.5,artB.r)*artA;');
    };
    paint.customProgramCacheKey = () => 'car' + s.id; const body = new THREE.Mesh(geo(S, [{ name: 'near', v: S.W, k: 4 }]), paint); body.castShadow = true; g.add(body);
    if (T.P.length) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uTail, uRev }); sh.vertexShader = 'attribute vec4 fin;varying vec4 vF;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=fin;'); sh.fragmentShader = 'varying vec4 vF;uniform float uTail,uRev;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vF.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vF.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vF.z*(vF.w<.5?1.1:vF.w<1.5?uTail:uRev);'); }; m.customProgramCacheKey = () => 'cartrim'; const o = new THREE.Mesh(geo(T, [{ name: 'color', v: T.C, k: 3 }, { name: 'fin', v: T.F, k: 4 }]), m); o.castShadow = true; g.add(o); }

    const metalM = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .16 }), dullM = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: .72, side: THREE.DoubleSide }), wellM = new THREE.MeshBasicMaterial({ color: 0x030304, side: THREE.DoubleSide }), metal /*: Piece[] */ = [], ext /*: Piece[] */ = [], dull /*: Piece[] */ = [], well /*: Piece[] */ = [];
    const box = (w, d, h) => new THREE.BoxGeometry(w, d, h), ball = () => new THREE.SphereGeometry(1, 22, 14), tube = (pts, r, n) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3)), n, r, 6);
    for (const { dw, t, R } of [{ dw: dF, t: s.tyre.F, R: RF }, { dw: dR, t: s.tyre.Rr, R: RR }]) for (const q of [1, -1]) well.push([new THREE.CylinderGeometry(R + .004, R + .004, hw * (1 - D.cut) - (D.well || .03), 30, 1, true, -1.85, 3.7), at(X(dw), q * (hw * (1 + D.cut) - (D.well || .03)) / 2, Z(t.R)), PLAIN], [new THREE.CircleGeometry(R + .01, 30, -.28, PI + .56), at(X(dw), q * hw * D.cut, Z(t.R), PI / 2), PLAIN]);
    well.push([box(L * .74, s.wid * .66, .10), at(X(L * .5), 0, Z(D.floor + .06)), PLAIN]);
    const exhaust = D.exhaust.map(([d, y, z, er]) => { metal.push([new THREE.LatheGeometry([[er * .86, -.02], [er * .86, .15], [er * .93, .165], [er, .15], [er, -.02]].map(v2), 20), at(X(d - .15), y, Z(z), 0, 0, PI / 2), 0xcfd2d4]); dull.push([new THREE.CircleGeometry(er * .88, 16), at(X(d - .06), y, Z(z), 0, -PI / 2), 0x020202]); return [X(d), y, Z(z)]; });
    if (s.id === 'mx5') {
      const X = d => nose - d - D.cock, front = z => lerp(D.view.base + .08, D.view.top, clamp((z - .86) / .345, 0, 1)) - D.cock;
      /* open cockpit: tub, seats, dashboard, screen */
      well.push([box(1.12, 1.20, .02), at(X(1.98), 0, Z(.42)), PLAIN]); for (const q of [1, -1]) well.push([box(1.16, .02, .46), at(X(1.98), q * .61, Z(.63)), PLAIN]); well.push([box(.02, 1.2, .46), at(X(1.42), 0, Z(.62)), PLAIN], [box(.02, 1.2, .46), at(X(2.52), 0, Z(.62)), PLAIN]);
      const cushion = () => { const q = ball(), p = list(q, 'position'); for (let i = 0; i < p.length; i++) p[i] = Math.sign(p[i]) * abs(p[i]) ** .55; q.computeVertexNormals(); return q; }, pad = (w, d, h, x, y, z, ry, c) => dull.push([cushion(), at(X(x), y, Z(z), 0, ry, 0, w, d, h), c]);
      for (const q of [1, -1]) { pad(.28, .24, .10, 1.98, q * .33, .52, 0, K.seat); pad(.095, .235, .34, 2.27, q * .33, .72, -.22, K.seat); for (const e of [1, -1]) pad(.12, .05, .24, 2.20, q * .33 + e * .19, .68, -.22, 0x6f3a19); ext.push([box(.80, .05, .06), at(X(1.98), q * .615, Z(.845)), 0x6f3a19]); }
      ext.push([box(.80, .13, .16), at(X(1.95), 0, Z(.60)), 0x17181a]); ext.push([new THREE.CapsuleGeometry(.075, 1.02, 4, 12), at(X(1.50), 0, Z(.835)), 0x4a2a16]); ext.push([new THREE.TorusGeometry(.165, .012, 8, 30), at(X(1.74), .33, Z(.86), 0, PI / 2 - .35), 0x1b0f08]); pad(.17, .62, .055, 2.64, 0, .865, 0, 0x15161a);
      const ring = [], G = [], GI = [], n1 = 26, m1 = 10; for (let i = 0; i <= m1; i++) for (let k = 0; k <= n1; k++) { const t = lerp(-1.02, 1.02, k / n1), z = lerp(.86, 1.205, i / m1), h = (z - .82) / .38, w = lerp(.70, .565, h), f = front(z); G.push(X(f + (1 - cos(t) ** .9) * .52), w * sin(t) / sin(1.02), Z(z)); } for (let i = 0; i < m1; i++) for (let k = 0; k < n1; k++) { const q = i * (n1 + 1) + k; GI.push(q, q + 1, q + n1 + 1, q + 1, q + n1 + 2, q + n1 + 1); }
      const pt = (i, k) => { const q = (i * (n1 + 1) + k) * 3; return [G[q], G[q + 1], G[q + 2]]; }; for (let i = 0; i <= m1; i += 2) ring.push(pt(i, 0)); for (let k = 1; k <= n1; k++) ring.push(pt(m1, k)); for (let i = m1 - 2; i >= 0; i -= 2) ring.push(pt(i, n1)); metal.push([tube(ring, .011, 90), null, 0xe8eaec]); 
      const scr = new THREE.Mesh(geoOf(G, GI), new THREE.MeshPhysicalMaterial({ color: 0x9fb4bd, transparent: true, opacity: .20, roughness: .03, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })); scr.renderOrder = 3; g.add(scr);
    }
    for (const { L, m } of [{ L: metal, m: metalM }, { L: dull, m: dullM }, { L: well, m: wellM }]) if (L.length) { const o = new THREE.Mesh(join(L), m); o.castShadow = L === dull; g.add(o); }
    const outer = ext.length ? new THREE.Mesh(join(ext), dullM) : null; if (outer) g.add(outer);   // dashboard and wheel seen from outside; the driver's view has its own
    /* the patch of shade under the car */
    const { c, g: q } = Nature.paper(128, 128), gr = q.createRadialGradient(64, 64, 14, 64, 64, 64); gr.addColorStop(0, '#000e'); gr.addColorStop(.62, '#000a'); gr.addColorStop(1, '#0000'); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); const tex = new THREE.CanvasTexture(c), NX = 9, NY = 5, P = new Float32Array(NX * NY * 3), C = new Float32Array(NX * NY * 4), UV = [], I = []; for (let i = 0; i < NX; i++) for (let k = 0; k < NY; k++) { UV.push(i / (NX - 1), k / (NY - 1)); if (i && k) { const q = i * NY + k; I.push(q - NY - 1, q - 1, q, q - NY - 1, q, q - NY); } }
    const G = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(P, 3), aC = new THREE.BufferAttribute(C, 4); G.setAttribute('position', aP); G.setAttribute('color', aC); G.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); G.setIndex(I);
    const under = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); under.frustumCulled = false; under.renderOrder = 2; g.add(under);
    /* The darkness where the body keeps daylight off the ground. It lies on the ground, whatever way up the car is, and fades as the car leaves it. The shadow the sun casts is separate.
       The mesh rides in the car's group, so each point found on the ground is turned back into the car's frame. */
    const H = s.hgt - .13, up = (s.hgt + .13) / 2 - cg, mid = X(L / 2), gr0 = { z: 0, nx: 0, ny: 0, nz: 1, mu: 1, crr: 0, surf: 0, rib: false, hole: false, h: 0 }, SLOT = 12;
    const shade = car => {
      const R = car.R, p = car.p, c0 = p[0] + R[0] * mid + R[2] * up, c1 = p[1] + R[3] * mid + R[5] * up, c2 = p[2] + R[6] * mid + R[8] * up; car.ground(c0, c1, SLOT, gr0, c2); const n0 = gr0.nx, n1 = gr0.ny, n2 = gr0.nz, rib = gr0.rib;
      const fn = R[0] * n0 + R[3] * n1 + R[6] * n2, ln = R[1] * n0 + R[4] * n1 + R[7] * n2, un = R[2] * n0 + R[5] * n1 + R[8] * n2, high = gr0.rib ? gr0.h : (c2 - gr0.z) * n2, low = high - (abs(fn) * L + abs(ln) * s.wid + abs(un) * H) / 2;      // the lowest the bodywork reaches
      if (low > 1.1) { under.visible = false; return; } under.visible = true;
      let f0 = R[0] - fn * n0, f1 = R[3] - fn * n1, f2 = R[6] - fn * n2, l = hypot(f0, f1, f2); if (l < .1) { const w = fn > 0 ? -1 : 1; f0 = w * R[2]; f1 = w * R[5]; f2 = w * R[8]; const d = f0 * n0 + f1 * n1 + f2 * n2; f0 -= d * n0; f1 -= d * n1; f2 -= d * n2; l = hypot(f0, f1, f2); }     // standing on its nose or tail, the car points where its roof or floor does
      f0 /= l; f1 /= l; f2 /= l; const s0 = n1 * f2 - n2 * f1, s1 = n2 * f0 - n0 * f2, s2 = n0 * f1 - n1 * f0, along = i => abs(R[i] * f0 + R[3 + i] * f1 + R[6 + i] * f2), across = i => abs(R[i] * s0 + R[3 + i] * s1 + R[6 + i] * s2), len = (along(0) * L + along(1) * s.wid + along(2) * H) * 1.16, wid = (across(0) * L + across(1) * s.wid + across(2) * H) * 1.34;
      const b0 = c0 - (high - .3) * n0, b1 = c1 - (high - .3) * n1, b2 = c2 - (high - .3) * n2;
      for (let i = 0, k = 0; i < NX; i++) for (let j = 0; j < NY; j++, k++) {
        const u = (i / (NX - 1) - .5) * len, v = (j / (NY - 1) - .5) * wid, x = b0 + f0 * u + s0 * v, y = b1 + f1 * u + s1 * v, z = b2 + f2 * u + s2 * v; car.ground(x, y, SLOT, gr0, z);
        const d = gr0.rib ? .03 - gr0.h : 0; let x1 = x + gr0.nx * d, y1 = y + gr0.ny * d, z1 = gr0.rib ? z + gr0.nz * d : gr0.z + .03, drop = -.27 - (x1 - b0) * n0 - (y1 - b1) * n1 - (z1 - b2) * n2; const off = gr0.rib !== rib || abs(drop) > 1;
        if (off) { x1 = x - n0 * .27; y1 = y - n1 * .27; z1 = z - n2 * .27; }                          // past the edge of a loop, a ramp or a cliff: end the patch there, clear, instead of hanging it down
        x1 -= p[0]; y1 -= p[1]; z1 -= p[2]; P[k * 3] = R[0] * x1 + R[3] * y1 + R[6] * z1; P[k * 3 + 1] = R[1] * x1 + R[4] * y1 + R[7] * z1; P[k * 3 + 2] = R[2] * x1 + R[5] * y1 + R[8] * z1;
        const gap = low + drop + abs(un) * (fn * u + abs(fn) * L / 2), t = clamp((gap - .2) / .9, 0, 1); C[k * 4 + 3] = off ? 0 : (1 - t) ** 2;
      }
      aP.needsUpdate = aC.needsUpdate = true;
    };
    { const { c, g: q } = Nature.paper(256, 64); q.fillStyle = '#f1eee4'; q.fillRect(0, 0, 256, 64); q.fillStyle = '#141414'; q.font = '600 44px "Jost","Century Gothic",sans-serif'; q.textAlign = 'center'; q.fillText(`DRVL ${CARS.indexOf(s) + 1}`, 128, 49); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(.46, .115), new THREE.MeshStandardMaterial({ map: t, roughness: .5 })); o.rotation.set(PI / 2, -PI / 2 + D.plate[2], 0); o.position.set(X(D.plate[0]) - .006, 0, Z(D.plate[1])); g.add(o); }

    /* wheels: rubber, bright parts, brake disc and caliper, four draws each */
    const rubber = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: .92 }), alloyC = K.alloy, alloy = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .85, roughness: s.id === 'mx5' ? .14 : .26, side: THREE.DoubleSide }), cal = new THREE.MeshStandardMaterial({ color: K.cal, roughness: .45 });
    const bar2 = (Q /*: Piece[] */, p, q, r) => { const A = v3(p), B = v3(q), e = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 4); Q.push([e, new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1)), alloyC]); };
    const rims = new Map(), once = (key, make) => { const had = rims.get(key); if (had) return had; const q = make(); rims.set(key, q); return q; }, wheels = []; for (let i = 0; i < 4; i++) {
      const f = i < 2, t = f ? s.tyre.F : s.tyre.Rr, R = t.R, w = t.w, r = s.id === 'mx5' ? t.rim - .004 : t.rim, hub = new THREE.Group(), spin = new THREE.Group(), o = i % 2 ? -1 : 1; hub.add(spin); g.add(hub);
      const lat = new THREE.Mesh(once(`t${f}`, () => new THREE.LatheGeometry([[r, -w * .46], [r + .012, -w * .49], [R - .045, -w * .515], [R - .014, -w * .47], [R - .002, -w * .40], [R, -w * .2], [R, w * .2], [R - .002, w * .40], [R - .014, w * .47], [R - .045, w * .515], [r + .012, w * .49], [r, w * .46]].map(v2), 48)), rubber); lat.castShadow = true; spin.add(lat);
      const rim = once(`${f} ${o}`, () => {
        const Q /*: Piece[] */ = [], lath = pts => new THREE.LatheGeometry(pts.map(v2), 48), ss = o > 0 ? 1 : -1; const prof = [[r - .034, .20], [r - .020, .34], [r - .012, .44], [r - .002, .475], [r + .004, .455]].map(p => [p[0], ss * p[1] * w]); if (o < 0) prof.reverse(); Q.push([lath(prof), null, alloyC]); const bg = new THREE.CylinderGeometry(r - .012, r - .012, w * .9, 40, 1, true); const { index } = bg, turned = index ? Array.from(index.array) : []; for (let k = 0; k < turned.length; k += 3) { const q = turned[k]; turned[k] = turned[k + 1]; turned[k + 1] = q; } bg.setIndex(turned); bg.computeVertexNormals(); Q.push([bg, null, 0x3a3d40]);
        const pol = (rr, an, y) => [cos(an) * rr, y, sin(an) * rr];
        if (s.id === 'mx5') { for (let k = 0; k < 40; k++) { const an = k / 40 * 2 * PI, sg = k % 2 ? 1 : -1, lay = k % 4 < 2; bar2(Q, pol(.045, an + sg * .55, o * w * (lay ? .40 : .12)), pol(r - .018, an, o * w * (lay ? .28 : .34)), .0028); } Q.push([new THREE.CylinderGeometry(o > 0 ? .030 : .046, o > 0 ? .046 : .030, .09, 20), at(0, o * w * .34, 0), alloyC]); Q.push([box(.13, .014, .022), at(0, o * w * .60, 0), alloyC], [box(.022, .014, .13), at(0, o * w * .60, 0), alloyC]); }
        else if (s.id === 'cin') {
          /* pressed steel: a painted dish with round holes near the edge, and a chromed cap over the nuts */
          const y1 = w * .40, dish = new THREE.LatheGeometry([[r - .004, y1], [r - .016, y1 - .012], [r - .030, y1 - .034], [r - .052, y1 - .030], [.078, y1 - .012], [.066, y1 - .012], [.0, y1 - .012]].map(v2), 40), cap = new THREE.LatheGeometry([[.070, y1 - .014], [.070, y1 - .004], [.060, y1 + .008], [.040, y1 + .017], [.018, y1 + .021], [0, y1 + .022]].map(v2), 32), turn = at(0, 0, 0, o < 0 ? PI : 0);
          Q.push([dish, turn, alloyC], [cap, turn, 0xf4f6f8]); for (let k = 0; k < 10; k++) { const an = k / 10 * 2 * PI; Q.push([new THREE.CylinderGeometry(.0085, .0085, .012, 10), at(cos(an) * (r - .058), o * (y1 - .032), sin(an) * (r - .058)), 0x08090a]); }
        }
        else {
          /* a cast face: a disc with openings cut between the spokes, bevelled and dished. an: spoke angles, w0 and w1: half width at hub and rim, r0: hub radius, inner: colour inside the openings */
          const even = n => Array.from({ length: n }, (_, k) => k / n * 2 * PI);
          /** const FACES: Dict<{ an: Number[], w0: Number, w1: Number, r0: Number, dish: Number, inner: Number }> */
          const FACES = { ctr: { an: even(5), w0: .040, w1: .058, r0: .085, dish: .010, inner: 0x1c1e20 }, gt3: { an: even(5), w0: .046, w1: .020, r0: .062, dish: .020, inner: alloyC }, gtr: { an: even(10), w0: .011, w1: .013, r0: .070, dish: .022, inner: 0x6a6e72 }, sup: { an: even(5).flatMap(q => [q - .19, q + .19]), w0: .012, w1: .012, r0: .072, dish: .026, inner: 0x232528 }, drf: { an: even(6), w0: .019, w1: .023, r0: .062, dish: .050, inner: 0x8d8b86 }, mus: { an: even(5), w0: .034, w1: .019, r0: .062, dish: .034, inner: 0x24272a } }, face = FACES[s.id]; if (!face) throw new Error(`no wheels for the car ${s.id}`);
          const { an, w0, w1, r0, dish, inner } = face, ro = r - .020, disc = new THREE.Shape(); disc.absarc(0, 0, r - .004, 0, 2 * PI);
          an.forEach((q, k) => { const e = k + 1 < an.length ? an[k + 1] : an[0] + 2 * PI, a0 = q + w0 / r0, a1 = e - w0 / r0, b0 = q + w1 / ro, b1 = e - w1 / ro, mid = (q + e) / 2; let H /*: Number[][] */ = []; const pt = (rr, t) => [cos(t) * rr, sin(t) * rr]; if (a1 > a0) H.push(pt(r0, a0), pt(r0, a1)); else { const rr = lerp(r0, ro, clamp((w0 / ((e - q) / 2) - r0) / (ro - r0 || 1), .02, .6)) + .01; H.push(pt(rr, mid)); } for (let m = 0; m <= 5; m++) H.push(pt(ro, lerp(b1, b0, m / 5)));
            for (let m = 0; m < 2; m++) H = H.flatMap((p, x) => { const n = H[(x + 1) % H.length], l = hypot(n[0] - p[0], n[1] - p[1]), f = min(.28, .012 / l); return [[lerp(p[0], n[0], f), lerp(p[1], n[1], f)], [lerp(n[0], p[0], f), lerp(n[1], p[1], f)]]; }); disc.holes.push(new THREE.Path(H.map(v2))); });
          const ex = new THREE.ExtrudeGeometry(disc, { depth: .022, bevelEnabled: true, bevelThickness: .005, bevelSize: .004, bevelOffset: -.004, bevelSegments: 1, curveSegments: 30 }), lid = ex.groups[0].count, E = list(ex, 'position'); if (o < 0) for (let k = 0; k < E.length; k += 9) for (let m = 0; m < 3; m++) { const q = E[k + 3 + m]; E[k + 3 + m] = E[k + 6 + m]; E[k + 6 + m] = q; }
          for (let k = 0; k < E.length; k += 3) { const x = E[k], y = E[k + 1], z = E[k + 2]; E[k] = x; E[k + 2] = y; E[k + 1] = o * (w * .40 - .024 + z - dish * (1 - smoothD(hypot(x, y) / r))); }
          for (let k = 0; k < E.length; k += 9) for (let m = 0; m < 3; m++) { const q = E[k + 3 + m]; E[k + 3 + m] = E[k + 6 + m]; E[k + 6 + m] = q; } ex.computeVertexNormals(); const cut = (a, b, col) => { const q = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) q.setAttribute(n, new THREE.Float32BufferAttribute(list(ex, n).slice(a * 3, b * 3), 3)); Q.push([q, null, col]); }; cut(0, lid, alloyC); cut(lid, E.length / 3, inner);
          Q.push([new THREE.CylinderGeometry(o > 0 ? r0 * .86 : r0 + .012, o > 0 ? r0 + .012 : r0 * .86, .045, 28), at(0, o * (w * .40 - dish * .92 - .018), 0), alloyC], [new THREE.CylinderGeometry(.030, .030, .012, 20), at(0, o * (w * .40 - dish * .92 + .006), 0), 0x1a1b1c]); for (let k = 0; k < 5; k++) { const an = (k + .5) / 5 * 2 * PI; Q.push([new THREE.CylinderGeometry(.008, .008, .02, 8), at(cos(an) * .050, o * (w * .40 - dish * .92 - .001), sin(an) * .050), 0x2a2c2e]); }
        }
        return join(Q);
      });
      spin.add(new THREE.Mesh(rim, alloy));
      const dr = r * (f ? .80 : .74), dm = new THREE.MeshStandardMaterial({ color: 0x77797b, metalness: .9, roughness: .35, emissive: 0xff3a08, emissiveIntensity: 0 }), disc = new THREE.Mesh(once(`d${f}`, () => new THREE.CylinderGeometry(dr, dr, .028, 40)), dm); disc.position.y = o * w * .05; spin.add(disc);
      const cp = new THREE.Mesh(once(`c${f}`, () => box(.085, .07, dr * .85)), cal); cp.position.set((f ? -1 : 1) * dr * .80, o * w * .09, .03); if (s.id !== 'cin') hub.add(cp); const bk = new THREE.Mesh(once(`b${f}`, () => new THREE.CircleGeometry(r, 28)), wellM); bk.rotation.x = PI / 2; bk.position.y = -o * w * .30; hub.add(bk); wheels.push({ hub, spin, dm });
    }
    /* the driver's view: see interior.js. It is built when it is first looked at */
    const e = Interior.eye(s, D); let room = none();
    const inside = on => { uIn.value = on ? 1 : 0; const had = room, now = on && !had ? Interior.build(s, D, S, new THREE.Color(colour).getHex(), low) : had; if (now) { if (now !== had) { room = now; g.add(now.group); } now.group.visible = on; } if (outer) outer.visible = !on; };
    const free = () => { g.traverse(o => { const map = o.material && o.material.map; if (map) map.dispose(); }); mapA.dispose(); mapB.dispose(); const r = room; if (r) r.free(); };
    return { group: g, wheels, paint, tail: uTail, rev: uRev, exhaust, under, shade, eye: [X(e[0]), e[1], Z(e[2])], bonnetEye: [X(D.view.base - .12), 0, Z(D.view.deck) + .17], get room() { return room; }, inside, free };
  }
  const CarModel = { build };
  window.CarModel = CarModel;
})();
