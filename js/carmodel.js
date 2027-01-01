/* Car bodies. The shapes are written from scratch in tools/cars and baked into cardata.js: a shell for one half
   of the car, small trim parts, and drawings. The drawings (windows, lamps, grilles, panel gaps) are painted on one sheet and laid on
   from the side, top, front and back. Each shell vertex carries how close it is to the side, top and end surfaces; the largest wins
   per pixel, so a drawing changes view exactly along a real edge of the body.
   Windows and lamps are holes in the shell, with panes of their own set into them, and panel gaps are grooves that turn the light. Behind the windows is a plain cabin. The driver's view has a better one, see interior.js.
   Axes: x forward, y left, z up; origin at the centre of gravity. d is metres back from the nose, z in the data is up from the ground. */
(function () {
  const { sin, cos, PI, min, max, abs, sqrt, floor, hypot } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  /** function none<a>() => a | Null */
  const none = () => null;
  const v2 = p => new THREE.Vector2(p[0], p[1]), v3 = p => new THREE.Vector3(p[0], p[1], p[2]);
  /* finish of the paint, seats, wheels and calipers. wheel: how rough the metal of the wheels is */
  /** const LOOK: Dict<{ metal: Number, rough: Number, seat: Number, alloy: Number, cal: Number, wheel: Number }> */
  const LOOK = {
    roadster: { metal: .55, rough: .32, seat: 0x6e1c20, alloy: 0xdcdfe2, cal: 0x55585b, wheel: .16 }, hatch: { metal: .0, rough: .42, seat: 0x1a1b1d, alloy: 0xb4b8bb, cal: 0x3a3d40, wheel: .34 }, rally: { metal: .0, rough: .42, seat: 0x141414, alloy: 0x85898c, cal: 0x33363a, wheel: .50 },
    tourer: { metal: .55, rough: .30, seat: 0x6b4a30, alloy: 0xbfc3c7, cal: 0x6e1418, wheel: .30 }, supercar: { metal: .45, rough: .28, seat: 0x1b1c1e, alloy: 0xb6babe, cal: 0xd8a010, wheel: .32 }, coupe: { metal: .55, rough: .32, seat: 0x121315, alloy: 0xe4e4e2, cal: 0x7c2018, wheel: .18 },
    muscle: { metal: .25, rough: .34, seat: 0x101112, alloy: 0x83888c, cal: 0x33363a, wheel: .38 }, city: { metal: .0, rough: .40, seat: 0xb4a98f, alloy: 0xefe6d0, cal: 0x33363a, wheel: .36 }
  };

  const PLAIN = 0xffffff, EDGE = .03, SHEET = 2048, KF = 640, ROW = { s: 0, t: 612, f: 1036 };
  /* two sheets: colour, and how rough, metallic and glowing it is. Blue over a half is glow, and under it the depth of a groove. A gap between panels is drawn in the colour GAP */
  const GAP = 'rgba(3,4,5,.6)';
  function drawArt(list, res, KS) {
    const { c: cA, g: a } = Nature.paper(res, res), { c: cB, g: b } = Nature.paper(res, res), k = res / SHEET; b.fillStyle = 'rgb(128,0,128)'; b.fillRect(0, 0, res, res);
    /** const V: Dict<Number[]> */
    const V = { s: [0, ROW.s, 2048, 612, KS], t: [0, ROW.t, 2048, 424, KS], f: [0, ROW.f, 640, 1000, KF], r: [700, ROW.f, 640, 1000, KF] };
    const path = (c, P) => { for (let i = 0; i < P.length; i += 2) if (i) c.lineTo(P[i] / 1000, P[i + 1] / 1000); else c.moveTo(P[0] / 1000, P[1] / 1000); };
    for (const { v, kind, P, w, col, r, m, g, clip } of list) for (const c of [a, b]) {
      const [x0, y0, W, H, S] = V[v] ?? []; c.save(); c.beginPath(); c.rect(x0 * k, y0 * k, W * k, H * k); c.clip(); c.setTransform(S * k, 0, 0, -S * k, (x0 + (v === 'f' || v === 'r' ? EDGE * S : 0)) * k, (y0 + H - (v === 't' ? EDGE * S : 0)) * k); c.lineJoin = c.lineCap = 'round';
      if (clip) { c.beginPath(); path(c, clip); c.closePath(); c.clip(); } c.beginPath(); path(c, P); if (kind !== 1) c.closePath(); const f = c === a ? col : `rgb(${r * 255 | 0},${m * 255 | 0},${128 + g * 127 | 0})`;
      if (kind) { c.lineWidth = w / 1000 + (c === b && col !== GAP ? .003 : 0); c.strokeStyle = f; c.stroke(); } else { c.fillStyle = f; c.fill(); }
      if (c === b && kind && col === GAP) { c.globalCompositeOperation = 'multiply'; c.strokeStyle = 'rgb(255,255,224)'; for (const more of [8, 6.5, 5, 3.5, 2, .5]) { c.lineWidth = (w + more) / 1000; c.stroke(); } } c.restore();
    }
    const tex = (c, pre) => { const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = pre; t.anisotropy = 8; return t; }; return [tex(cA, true), tex(cB, false)];
  }

  /* A tyre, drawn from where each point of it is: charcoal, not black, with grooves round the tread and slits across it, and rings on its side. Lines too fine for the picture fade out. */
  const rubber = (R, w) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x2e2e2f, roughness: .70, envMapIntensity: .8 }), n = v => v.toFixed(4); m.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec3 vT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=position;');
      sh.fragmentShader = 'varying vec3 vT;\n' + sh.fragmentShader.replace('#include <map_fragment>', `{ float r=length(vT.xz),y=vT.y/${n(w)},t=atan(vT.z,vT.x),tread=smoothstep(${n(R - .010)},${n(R - .004)},r),k=y*6.5+.5,s=t*36.+abs(y)*5.; float fy=fwidth(k),fs=min(fwidth(s),fwidth(fract(t/6.2832+.5)*226.2+abs(y)*5.));
        float a=1.-smoothstep(.09,.09+fy*1.2,abs(fract(k)-.5)*-1.+.5),b=1.-smoothstep(.10,.10+fs*1.2,.5-abs(fract(s)-.5)); a=mix(a,.18,smoothstep(.3,1.,fy)); b=mix(b,.2,smoothstep(.3,1.,fs)); diffuseColor.rgb*=mix(1.,1.-.8*max(a,b),tread);
        float q=(r-${n(R - .06)})*260.,fq=fwidth(q); diffuseColor.rgb*=1.+(1.-tread)*(.30*sin(q)*(1.-smoothstep(.8,2.5,fq))*smoothstep(${n(R - .020)},${n(R - .028)},r)-.10); }`); }; m.customProgramCacheKey = () => `tyre${n(R)} ${n(w)}`; return m;
  };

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
  const FIN = [[.12, 1, 0, 0], [.55, 0, 0, 0], [.07, .1, 0, 0], [.06, .35, 0, 0], [.06, 0, 1, 0], [.9, 0, 0, 0], [0, 0, 0, 0], [.07, 0, 1, 1], [.08, 0, 1, 2], [.10, 1, .30, 0]];
  /* what bright metal and lacquer mirror: the sky down to a line of far trees and hills, and dark ground below it. That edge is what makes them look polished. v: what is mirrored, n: which way the surface faces, dark: how much of the light is left below the line */
  const LINE = (v, n, dark) => `{ vec3 r=inverseTransformDirection(reflect(-geometryViewDir,${n}),viewMatrix); float a=atan(r.z,r.x),h=.055+.020*sin(a*5.)+.014*sin(a*13.+1.)+.008*sin(a*37.); ${v}*=mix(${dark}*mix(1.9,.8,smoothstep(0.,.7,-r.y)),1.12,smoothstep(h-.016,h+.016,r.y)); }`;
  const shiny = m => { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + LINE('radiance', 'geometryNormal', '.26')); }; m.customProgramCacheKey = () => 'carbright'; return m; };

  /* sheet: pixels of its drawings along each side. A car of the player's own design (shape.js) is built as the car it started from, s, and then moved into its shape by reshape(). spec is the car itself */
  function build(spec, colour, sheet) {
    const s = spec.rest || spec, mine = !!spec.warp, D = CarData[s.id], K = LOOK[s.id]; if (!D || !K) throw new Error(`no body for the car ${s.id}`); const KS = min(428, floor(SHEET / (D.L + .02))), L = D.L, hw = s.wid / 2, cg = s.cg, a = s.wheelbase * (1 - s.front), b = s.wheelbase * s.front, nose = a + D.over, g = new THREE.Group();
    const X = d => nose - d, Z = z => z - cg, dF = D.over, dR = D.over + s.wheelbase, [RF, RR] = D.arch;

    /* the corners of a shape in the order in which put() first meets them */
    /** const order: (Uint16Array) => Number[] */
    const order = I => { const seen = new Set(); for (const i of I) seen.add(i); return [...seen]; };
    /* unpack: body and painted trim into one shell, the rest into one trim mesh. Halves are mirrored here. */
    /** const heap: () => Heap */
    const heap = () => ({ P: [], N: [], W: [], C: [], F: [], I: [] }), S = heap(), T = heap(), inks = q => ({ c: new Uint8Array(raw(q.c)), k: new Uint8Array(raw(q.k)) });   // W: how close to each view, for the shell. 2 in its last place is the cut edge of the sheet round a window. C, F: colour and finish, for the trim
    const put = (o, q, w /*: Int8Array | Null */, ink /*: { c: Uint8Array, k: Uint8Array } | Null */, sides) => { const p = new Int16Array(raw(q.p)), n = new Int8Array(raw(q.n)), I = new Uint16Array(raw(q.i)), cc = new THREE.Color();
      for (const m of sides) { const map = new Int32Array(p.length / 3).fill(-1); for (let t = 0; t < I.length; t += 3) { if (ink && (ink.k[I[t]] === 6) !== (o === S)) continue; const id = [0, 1, 2].map(j => { const i = I[t + j]; if (map[i] < 0) { map[i] = o.P.length / 3; o.P.push(X(p[i * 3] / 5000), m * p[i * 3 + 1] / 5000, Z(p[i * 3 + 2] / 5000)); o.N.push(-n[i * 3] / 127, m * n[i * 3 + 1] / 127, n[i * 3 + 2] / 127); if (o !== T) o.W.push(...(w ? [w[i * 3] / 1000, w[i * 3 + 1] / 1000, w[i * 3 + 2] / 1000, w[i * 3] > 0 ? 2 : 0] : [0, 0, 0, 1])); else if (ink) { const { c, k } = ink; cc.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, THREE.SRGBColorSpace); o.C.push(cc.r, cc.g, cc.b); o.F.push(...FIN[k[i]]); } } return map[i]; }); if (m > 0) o.I.push(id[0], id[2], id[1]); else o.I.push(...id); } } };
    const pan = heap(), kinds /*: Number[] */ = [], { trim, one, pane } = D; put(S, D, new Int8Array(raw(D.w)), null, [1, -1]); for (const o of [S, T]) { put(o, trim, null, inks(trim), [1, -1]); if (one) put(o, one, null, inks(one), [1]); }
    if (pane) { const k = new Uint8Array(raw(pane.k)); put(pan, pane, new Int8Array(raw(pane.w)), null, [1, -1]); for (const m of [1, -1]) for (const i of order(new Uint16Array(raw(pane.i)))) kinds.push(k[i]); }
    const geo = (o /*: Heap */, extra /*: { name: String, v: Number[], k: Number }[] */) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3)); for (const { name, v, k } of extra) q.setAttribute(name, new THREE.Float32BufferAttribute(v, k)); q.setIndex(o.I); return q; };

    /* The door mirrors come from interior.js and go on the end of both piles, so that inside and outside match. From the driver's seat they are left out, because the cabin has them in more detail */
    /* A flat panel is a few large triangles, which can't be bent. A design gets smaller ones: every side longer than a hand's width is halved until none is left. Neighbours share their sides, so no gaps open */
    const refine = (o, more /*: (Number) => Undefined */) => {
      for (let pass = 0; pass < 5; pass++) {
        const mids = new Map(), J = [], { P, N, W, I } = o; const mid = (i, j) => { let l = 0; for (let k = 0; k < 3; k++) l += (P[i * 3 + k] - P[j * 3 + k]) ** 2; if (l < .0081) return -1; const key = min(i, j) * 1e6 + max(i, j), had = mids.get(key); if (had !== undefined) return had; const n = P.length / 3; mids.set(key, n); let s = 0; for (let k = 0; k < 3; k++) { P.push((P[i * 3 + k] + P[j * 3 + k]) / 2); const v = N[i * 3 + k] + N[j * 3 + k]; N.push(v); s += v * v; } for (let k = 0; k < 3; k++) N[n * 3 + k] /= sqrt(s) || 1; for (let k = 0; k < 4; k++) W.push(k < 3 ? (W[i * 4 + k] + W[j * 4 + k]) / 2 : W[i * 4 + 3]); more(i); return n; };
        for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], m = [mid(v[0], v[1]), mid(v[1], v[2]), mid(v[2], v[0])], n = m.filter(x => x >= 0).length; if (!n) J.push(...v); else if (n === 3) J.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]); else if (n === 1) { const k = m.findIndex(x => x >= 0), a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3]; J.push(a, m[k], c, m[k], b, c); } else { const k = m.findIndex(x => x < 0), a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3], p = m[(k + 1) % 3], q = m[(k + 2) % 3]; J.push(a, b, p, a, p, q, q, p, c); } }
        o.I = J; if (!mids.size) break;
      }
    }; if (mine) { refine(S, () => { }); refine(pan, i => { kinds.push(kinds[i]); }); } const keepS = S.I.length, keepT = T.I.length;
    { const { coat, trim: arms, panes: glass } = Interior.doorMirrors(s.id, 0xffffff, nose, cg, false); for (const { q, line, dome } of glass) arms.add(Interior.pane(q, line, dome).g, null, [0xaab4ba, .03, 1, 0]);
      /* The paint shows only its front, so both shells have to face outwards. Each is one sheet: if most of it looks towards its own middle, all of it is turned round */
      const n = coat.P.length / 6, o1 = S.P.length / 3, turn = [0, 1].map(k => { const c = [0, 0, 0]; let t = 0; for (let i = k * n * 3; i < (k + 1) * n * 3; i++) c[i % 3] += coat.P[i] / n; for (let i = k * n * 3; i < (k + 1) * n * 3; i++) t += coat.N[i] * (coat.P[i] - c[i % 3]); return t < 0; }); for (const x of coat.P) S.P.push(x); coat.N.forEach((x, i) => S.N.push(turn[i < n * 3 ? 0 : 1] ? -x : x)); for (let i = 0; i < n * 2; i++) S.W.push(0, 0, 0, 1);
      for (let t = 0; t < coat.I.length; t += 3) { const [i, j, k] = [coat.I[t], coat.I[t + 1], coat.I[t + 2]], back = turn[i < n ? 0 : 1]; S.I.push(o1 + i, o1 + (back ? k : j), o1 + (back ? j : k)); }
      const o2 = T.P.length / 3; for (const x of arms.P) T.P.push(x); for (const x of arms.N) T.N.push(x); for (const x of arms.C) T.C.push(x); for (let i = 0; i < arms.F.length; i += 4) T.F.push(arms.F[i], arms.F[i + 1], 0, 0); for (const i of arms.I) T.I.push(o2 + i); }

    const low = matchMedia('(pointer: coarse)').matches, [mapA, mapB] = drawArt(D.art, sheet, KS), uTail = { value: .35 }, uRev = { value: 0 }, uIn = { value: 0 }, num = v => v.toFixed(4);
    /* where the red tail lamps are: out from the middle, up, and half their size, in the shader's own axes. Their light falls on the paint round them */
    const lamps = [9, -9, 9, -9]; for (let i = 0; i < kinds.length; i++) if (kinds[i] === 2) { const y = abs(pan.P[i * 3 + 1]), z = pan.P[i * 3 + 2]; lamps[0] = min(lamps[0], y); lamps[1] = max(lamps[1], y); lamps[2] = min(lamps[2], z); lamps[3] = max(lamps[3], z); }
    const paint = new THREE.MeshPhysicalMaterial({ color: colour, roughness: K.rough, metalness: K.metal, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.05 });
    const inBox = (q /*: Number[] | Null */) => q ? `(d>${num(q[0])}&&d<${num(q[1])}&&y>${num(q[2])}&&y<${num(q[3])}&&z>${num(q[4])}&&z<${num(q[5])})` : 'false';
    paint.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { mapA: { value: mapA }, mapB: { value: mapB }, uTail, uIn }); sh.vertexShader = `${mine ? 'attribute vec3 rest;' : ''}attribute vec4 near;uniform float uIn;varying vec3 vO;varying vec4 vW;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvO=${mine ? 'rest' : 'position'};vW=near;if(near.w>1.5)transformed-=normal*.004*uIn;`);
      const o = D.open; sh.fragmentShader = 'varying vec3 vO;varying vec4 vW;uniform sampler2D mapA,mapB;uniform float uTail,uIn;uniform mat3 normalMatrix;vec4 artB;float artA,occ;vec3 glow,dent;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `
          { float d=${num(nose)}-vO.x,z=vO.z+${num(cg)},y=abs(vO.y); artA=0.;occ=1.;artB=vec4(0.);glow=dent=vec3(0.); if(vW.w>1.5){ diffuseColor.rgb=vec3(.006);artB.r=.75;artA=1.; } else if(vW.w>.5&&min(length(vec2(d-${num(dF)},z-${num(s.tyre.F.R)}))-${num(RF)},length(vec2(d-${num(dR)},z-${num(s.tyre.Rr.R)}))-${num(RR)})<-.0022){ occ=.32; diffuseColor.rgb*=occ; }          // the folded edge of a wheel opening, in its shade
            if(vW.w<.5){ float r1=length(vec2(d-${num(dF)},z-${num(s.tyre.F.R)})),r2=length(vec2(d-${num(dR)},z-${num(s.tyre.Rr.R)})); if(y>${num(hw * D.cut)}&&(r1<${num(RF)}||r2<${num(RR)}))discard;
              /* less daylight gets to the edge of the wheel openings and low down the sides */
              occ=mix(.55,1.,smoothstep(${num(D.floor)},${num(D.floor + .24)},z)); if(y>${num(hw * D.cut)})occ*=mix(.5,1.,smoothstep(0.,.055,min(r1-${num(RF)},r2-${num(RR)})));
              ${o ? `vec2 h=vec2((d-${num((o[0] + o[1]) / 2)})/${num((o[1] - o[0]) / 2)},y/${num(o[2])}); if(z<${num(o[4])}&&z>.45&&pow(abs(h.x),${num(o[3])})+pow(h.y,${num(o[3])})<1.||uIn>.5&&z<${num(o[4])}&&z>.45&&abs(h.x)<1.&&y<.60)discard;` : ''}
              vec2 uvS=vec2(d*${num(KS)},${num(SHEET - 612)}+z*${num(KS)})/${num(SHEET)},uvT=vec2(d*${num(KS)},${num(SHEET - 1036 + EDGE * KS)}+y*${num(KS)})/${num(SHEET)},uvF=vec2(y*${num(KF)}+${num(EDGE * KF)}+(d>${num(L / 2)}?700.:0.),${num(SHEET - 2036)}+z*${num(KF)})/${num(SHEET)};
              bool face=vW.z>max(vW.x,vW.y)||${inBox(D.fb)}||${inBox(D.rb)},side=!face&&vW.x>vW.y;
              vec2 uv=side?uvS:face?uvF:uvT; vec2 gx=side?dFdx(uvS):face?dFdx(uvF):dFdx(uvT),gy=side?dFdy(uvS):face?dFdy(uvF):dFdy(uvT);
              vec4 t=textureGrad(mapA,uv,gx,gy); artB=textureGrad(mapB,uv,gx,gy); artA=t.a;
              float gap=artB.b,m=side||!face?${num(KS)}:${num(KF)}; if(gap<.49||textureGrad(mapB,uv,gx*4.,gy*4.).b<.49){ float e=.75/m*${num(KS)}/${num(SHEET)}; vec2 q=vec2(textureGrad(mapB,uv+vec2(e,0.),gx,gy).b-textureGrad(mapB,uv-vec2(e,0.),gx,gy).b,textureGrad(mapB,uv+vec2(0.,e),gx,gy).b-textureGrad(mapB,uv-vec2(0.,e),gx,gy).b)*(-.007*m/(2.*e*${num(SHEET)})); float w=vO.y<0.?-1.:1.; dent=side?vec3(-q.x,0.,q.y):face?vec3(0.,q.x*w,q.y):vec3(-q.x,q.y*w,0.); }
              { float deep=smoothstep(.26,.54,1.-gap*2.); diffuseColor.rgb*=1.-.75*deep; artB.r=mix(artB.r,.7,deep); artA=max(artA,deep); }
              diffuseColor.rgb*=occ; artB.b=max(0.,artB.b*2.-1.01); if(t.a>.002){ vec3 c=pow(t.rgb/t.a,vec3(2.2)); diffuseColor.rgb=mix(diffuseColor.rgb,c,t.a); glow=c*artB.b*(d<${num(L / 2)}?1.5:uTail)*t.a; }
              if(z<${num(D.floor)}){ diffuseColor.rgb*=.12;artB.r=.9;artA=1.; }
              ${lamps[1] < 0 ? '' : `if(d>${num(L - .5)}){ float o=length(max(max(vec2(${num(lamps[0])},${num(lamps[2])})-vec2(y,vO.z),vec2(y,vO.z)-vec2(${num(lamps[1])},${num(lamps[3])})),0.)); glow+=(diffuseColor.rgb*.5+.03)*vec3(1.,.05,.03)*(1.-artA)*uTail*.30*exp(-o*16.)*smoothstep(${num(L - .5)},${num(L - .15)},d); }`} } }`)
        .replace('#include <clearcoat_normal_fragment_begin>', 'if(dot(dent,dent)>0.){ vec3 o=normalMatrix*dent; normal=normalize(normal-min(1.,1.2/length(o))*(o-normal*dot(o,normal))); }\nvec3 clearcoatNormal=normal;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,artB.r,artA);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,artB.g,artA);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glow;')
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          ${LINE('clearcoatRadiance', 'geometryClearcoatNormal', '.30')} clearcoatRadiance*=occ; radiance*=occ;`).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-smoothstep(.25,.5,artB.r)*artA; { float lit=1.-smoothstep(.92,.96,artB.r)*artA; material.specularColor*=lit; material.specularF90*=lit; }');
    };
    paint.customProgramCacheKey = () => 'car' + s.id + (mine ? '+' : ''); const body = new THREE.Mesh(geo(S, [{ name: 'near', v: S.W, k: 4 }]), paint); body.castShadow = true; g.add(body);
    /* the panes: tinted windows, and clear and red covers over the lamps. What they mirror is added to what is seen through them, so a dark pane still shows the sky */
    const behind = new THREE.Group(); let panes = none(); g.add(behind);
    if (kinds.length) {
      const TINT = [[.004, .007, .008, .72], [.004, .005, .006, .10], [.10, .002, .002, .38]], tint /*: Number[] */ = []; for (const k of kinds) tint.push(...TINT[k]);
      const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, premultipliedAlpha: true, depthWrite: false, roughness: .02, metalness: 0, clearcoat: 1, clearcoatRoughness: .01, envMapIntensity: 1.15 });
      m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <premultiplied_alpha_fragment>', '#ifdef USE_FOG\ngl_FragColor.a=mix(gl_FragColor.a,1.,clamp(airAmt(vRel,cameraPosition.y,fogNear),0.,1.));\n#endif'); }; m.customProgramCacheKey = () => 'carpane';
      const o = new THREE.Mesh(geo(pan, [{ name: 'color', v: tint, k: 4 }, { name: 'near', v: pan.W, k: 4 }]), m); o.renderOrder = 3; panes = o; g.add(o); if (!D.open) cabin();
    }
    let trimO = none(); if (T.P.length) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uTail, uRev }); sh.vertexShader = 'attribute vec4 fin;varying vec4 vF;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=fin;'); sh.fragmentShader = 'varying vec4 vF;uniform float uTail,uRev;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vF.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vF.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vF.z*(vF.w<.5?1.1:vF.w<1.5?uTail:uRev);').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nif(vF.y>.5)' + LINE('radiance', 'geometryNormal', '.26')); }; m.customProgramCacheKey = () => 'cartrim'; const o = new THREE.Mesh(geo(T, [{ name: 'color', v: T.C, k: 3 }, { name: 'fin', v: T.F, k: 4 }]), m); o.castShadow = true; trimO = o; g.add(o); }

    /* the glass of round headlamps: a dome with upright ribs, clear enough to see the mirror and the bulb behind it */
    if (D.round) {
      const P = [], N = [], C = [], RB = [], I = [], M = 28, K = 7; for (const [d, y0, z0, ax, ay, az, r, bulge] of D.round) for (const m of [1, -1]) {
        const f = new THREE.Vector3(-ax, ay * m, az).normalize(), u = new THREE.Vector3(0, 0, 1).cross(f).normalize(), v = f.clone().cross(u), o = P.length / 3, h = bulge * r; for (let i = 0; i <= K; i++) for (let k = 0; k < M; k++) { const e = i / K, t = k / M * 2 * PI, a = cos(t) * e, b = sin(t) * e, c = sqrt(max(0, 1 - e * e * .96)), p = new THREE.Vector3().addScaledVector(u, a * r).addScaledVector(v, b * r).addScaledVector(f, (c - .2) * h / .8), n = new THREE.Vector3().addScaledVector(u, a * bulge).addScaledVector(v, b * bulge).addScaledVector(f, max(c, .25)).normalize();
          P.push(X(d) + p.x, m * y0 + p.y, Z(z0) + p.z); N.push(n.x, n.y, n.z); C.push(.05, .045, .035, .07); RB.push(u.x, u.y, u.z, a * r); if (i < K) { const q = o + i * M + k, q1 = o + i * M + (k + 1) % M; I.push(q, q + M, q1, q1, q + M, q1 + M); } } }
      const q = new THREE.BufferGeometry(); for (const [n, v, k] of [['position', P, 3], ['normal', N, 3], ['color', C, 4], ['rib', RB, 4]]) q.setAttribute(n, new THREE.Float32BufferAttribute(v, k)); q.setIndex(I);
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, premultipliedAlpha: true, depthWrite: false, roughness: .03, metalness: 0, envMapIntensity: 1.6 });
      m.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec4 rib;varying vec4 vRib;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRib=vec4(normalMatrix*rib.xyz,rib.w*620.);'); sh.fragmentShader = 'varying vec4 vRib;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', 'normal=normalize(normal+vRib.xyz*.30*cos(vRib.w)*(1.-smoothstep(.7,2.4,fwidth(vRib.w))));').replace('#include <premultiplied_alpha_fragment>', ''); }; m.customProgramCacheKey = () => 'carlens';
      const o = new THREE.Mesh(q, m); o.renderOrder = 3; g.add(o);
    }

    /* what is seen through the windows from outside: the inner side of the shell, a floor, a dashboard, seats and a wheel */
    function cabin() {
      const V = D.view, e = Interior.eye(s, D), all /*: Piece[] */ = [], inner /*: Number[] */ = [], { P, W, I } = S, from = V.base - .10, to = L - .30, inIt = i => { const d = nose - P[i * 3]; return W[i * 4 + 3] === 0 && d > from && d < to && P[i * 3 + 2] + cg > .42; }; for (let t = 0; t < I.length; t += 3) if (inIt(I[t]) && inIt(I[t + 1]) && inIt(I[t + 2])) inner.push(I[t], I[t + 1], I[t + 2]);
      const lining = new THREE.BufferGeometry(), own = body.geometry; for (const n of ['position', 'normal']) { const a = own.attributes[n]; if (a) lining.setAttribute(n, a); } lining.setIndex(inner); behind.add(new THREE.Mesh(lining, new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: .95, side: THREE.BackSide, envMapIntensity: .5 })));
      const pad = (d, y, z, w, b, h, lean, col, e = .5) => { const q = new THREE.SphereGeometry(1, 14, 10), p = list(q, 'position'); for (let i = 0; i < p.length; i++) p[i] = Math.sign(p[i]) * abs(p[i]) ** e; q.computeVertexNormals(); all.push([q, at(X(d), y, Z(z), 0, lean, 0, w / 2, b / 2, h / 2), col]); };
      /* the lowest the body and its windows come down to near d, out to w from the middle: whatever stands in the cabin stays under it */
      const lid = (d, w) => { let z = 9; for (const h of [S, pan]) for (let i = 0; i < h.P.length; i += 3) if (h.N[i + 2] > .15 && abs(nose - h.P[i] - d) < .10 && abs(h.P[i + 1]) < w && h.P[i + 2] + cg > .6) z = min(z, h.P[i + 2] + cg); return z; };
      const [ed, ey, ez] = e, half = V.wr, sill = V.deck, seat = K.seat, dark = 0x131416, back = ed + .20, roof = V.roof - .05;
      all.push([new THREE.BoxGeometry(to - from, half * 2 + .16, .02), at(X((to + from) / 2), 0, Z(.44)), dark]); pad((V.base + ed) / 2 - .10, 0, sill - .13, max(.3, ed - V.base - .52), half * 2 + .1, .26, .10, dark, .4);
      for (const q of [1, -1]) { const y = q * ey, top = min(ez + .02, roof - .10), h = top - .10 - .52; pad(ed - .02, y, .56, .50, .46, .20, -.06, seat); pad(back + .02, y, .52 + h / 2, .17, .44, h + .06, -.24, seat); for (const n of [1, -1]) pad(back - .05, y + n * .19, .50 + h / 2, .17, .09, h * .82, -.24, seat); if (s.era > 1970 || s.id === 'rally') pad(back + .13, y, top - .005, .09, .24, .17, -.16, seat); }
      all.push([new THREE.TorusGeometry(.175, .014, 8, 28), at(X(ed - .46), ey, Z(sill - .03), 0, PI / 2 - .38), dark], [new THREE.CylinderGeometry(.045, .045, .03, 12), at(X(ed - .46), ey, Z(sill - .03), 0, .38 * -1, PI / 2), dark]);
      if (s.id === 'rally' || s.id === 'supercar') all.push([new THREE.BoxGeometry(.05, half * 2 + .2, sill - .36), at(X(back + .28), 0, Z((sill + .52) / 2)), dark]);                  // the wall in front of the engine
      else {
        let d = back + .70; while (d > back + .30 && lid(d + .06, half) < sill + .16) d -= .05; const t = min(sill + .14, lid(d + .06, half) - .07); let end = d; while (end < to && lid(end + .10, half) > sill + .02) end += .05;
        pad(d - .22, 0, .60, .46, half * 2 - .10, .22, 0, seat); for (const q of [1, -1]) pad(d, q * half * .47, (.62 + t) / 2, .15, half * .88, t - .56, -.20, seat); if (end > d + .1) all.push([new THREE.BoxGeometry(end - d, half * 2 - .06, .02), at(X((d + end) / 2), 0, Z(sill - .06)), dark]);
      }
      const o = new THREE.Mesh(join(all), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, envMapIntensity: .6 })); behind.add(o);
    }
    const metalM = shiny(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .10 })), dullM = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: .72, side: THREE.DoubleSide }), wellM = new THREE.MeshBasicMaterial({ color: 0x030304, side: THREE.DoubleSide }), metal /*: Piece[] */ = [], ext /*: Piece[] */ = [], dull /*: Piece[] */ = [], well /*: Piece[] */ = [];
    const box = (w, d, h) => new THREE.BoxGeometry(w, d, h), ball = () => new THREE.SphereGeometry(1, 22, 14), tube = (pts, r, n) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3)), n, r, 6);
    for (const { dw, t, R, past } of [{ dw: dF, t: s.tyre.F, R: RF, past: D.ends[0] - .2 }, { dw: dR, t: s.tyre.Rr, R: RR, past: D.ends[1] - .2 }]) for (const q of [1, -1]) well.push([new THREE.CylinderGeometry(R + .004, R + .004, hw * (1 - D.cut) - (D.well || .03), 30, 1, true, -PI / 2 - past, PI + 2 * past), at(X(dw), q * (hw * (1 + D.cut) - (D.well || .03)) / 2, Z(t.R)), PLAIN], [new THREE.CircleGeometry(R + .01, 30, -past, PI + 2 * past), at(X(dw), q * hw * D.cut, Z(t.R), PI / 2), PLAIN]);
    well.push([box(L * .74, s.wid * .66, .10), at(X(L * .5), 0, Z(D.floor + .06)), PLAIN]);
    const exhaust = D.exhaust.map(([d, y, z, er]) => { metal.push([new THREE.LatheGeometry([[er * .86, -.02], [er * .86, .15], [er * .93, .165], [er, .15], [er, -.02]].map(v2), 20), at(X(d - .15), y, Z(z), 0, 0, PI / 2), 0xcfd2d4]); dull.push([new THREE.CircleGeometry(er * .88, 16), at(X(d - .06), y, Z(z), 0, -PI / 2), 0x020202]); return [X(d), y, Z(z)]; });
    if (s.id === 'roadster') {
      const X = d => nose - d - D.cock, front = z => lerp(D.view.base + .08, D.view.top, clamp((z - .86) / .345, 0, 1)) - D.cock;
      /* open cockpit: tub, seats, dashboard, screen */
      well.push([box(1.12, 1.20, .02), at(X(1.98), 0, Z(.42)), PLAIN]); for (const q of [1, -1]) well.push([box(1.16, .02, .46), at(X(1.98), q * .61, Z(.63)), PLAIN]); well.push([box(.02, 1.2, .46), at(X(1.42), 0, Z(.62)), PLAIN], [box(.02, 1.2, .46), at(X(2.52), 0, Z(.62)), PLAIN]);
      const cushion = () => { const q = ball(), p = list(q, 'position'); for (let i = 0; i < p.length; i++) p[i] = Math.sign(p[i]) * abs(p[i]) ** .55; q.computeVertexNormals(); return q; }, pad = (w, d, h, x, y, z, ry, c) => dull.push([cushion(), at(X(x), y, Z(z), 0, ry, 0, w, d, h), c]);
      for (const q of [1, -1]) { pad(.28, .24, .10, 1.98, q * .33, .52, 0, K.seat); pad(.095, .235, .34, 2.27, q * .33, .72, -.22, K.seat); for (const e of [1, -1]) pad(.12, .05, .24, 2.20, q * .33 + e * .19, .68, -.22, 0x6f3a19); ext.push([box(.80, .05, .06), at(X(1.98), q * .615, Z(.845)), 0x6f3a19]); }
      ext.push([box(.80, .13, .16), at(X(1.95), 0, Z(.60)), 0x17181a]); ext.push([new THREE.CapsuleGeometry(.075, 1.02, 4, 12), at(X(1.50), 0, Z(.835)), 0x4a2a16]); ext.push([new THREE.TorusGeometry(.165, .012, 8, 30), at(X(1.74), .33, Z(.86), 0, PI / 2 - .35), 0x1b0f08]); pad(.17, .62, .055, 2.64, 0, .865, 0, 0x15161a);
      const ring = [], G = [], GI = [], n1 = 26, m1 = 10; for (let i = 0; i <= m1; i++) for (let k = 0; k <= n1; k++) { const t = lerp(-1.02, 1.02, k / n1), z = lerp(.86, 1.205, i / m1), h = (z - .82) / .38, w = lerp(.70, .565, h), f = front(z); G.push(X(f + (1 - cos(t) ** .9) * .52), w * sin(t) / sin(1.02), Z(z)); } for (let i = 0; i < m1; i++) for (let k = 0; k < n1; k++) { const q = i * (n1 + 1) + k; GI.push(q, q + 1, q + n1 + 1, q + 1, q + n1 + 2, q + n1 + 1); }
      const pt = (i, k) => { const q = (i * (n1 + 1) + k) * 3; return [G[q], G[q + 1], G[q + 2]]; }; for (let i = 0; i <= m1; i += 2) ring.push(pt(i, 0)); for (let k = 1; k <= n1; k++) ring.push(pt(m1, k)); for (let i = m1 - 2; i >= 0; i -= 2) ring.push(pt(i, n1)); metal.push([tube(ring, .014, 90), null, 0xe8eaec]); ext.push([box(.012, .15, .045), at(X(front(1.16) - .035), 0, Z(1.150), 0, .15), 0x17181a]);
      const scr = new THREE.Mesh(geoOf(G, GI), new THREE.MeshPhysicalMaterial({ color: 0x9fb4bd, transparent: true, opacity: .20, roughness: .03, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })); scr.renderOrder = 3; g.add(scr);
    }
    for (const { L, m } of [{ L: metal, m: metalM }, { L: dull, m: dullM }, { L: well, m: wellM }]) if (L.length) { const o = new THREE.Mesh(join(L), m); o.castShadow = L === dull; g.add(o); }
    const outer = ext.length ? new THREE.Mesh(join(ext), dullM) : null; if (outer) g.add(outer);   // dashboard and wheel seen from outside; the driver's view has its own
    /* the patch of shade under the car */
    const { c, g: q } = Nature.paper(128, 128), gr = q.createRadialGradient(64, 64, 14, 64, 64, 64); gr.addColorStop(0, '#000c'); gr.addColorStop(.62, '#0008'); gr.addColorStop(1, '#0000'); q.fillStyle = gr; q.fillRect(0, 0, 128, 128);
    /* darkest close under the body and where the tyres stand. The picture lies with the nose to the right */
    const pool = (x, y, a, b, dark) => { q.save(); q.translate(x, y); q.scale(a, b); const r = q.createRadialGradient(0, 0, .25, 0, 0, 1); r.addColorStop(0, dark); r.addColorStop(.5, dark.slice(0, 4) + '6'); r.addColorStop(1, '#0000'); q.fillStyle = r; q.fillRect(-1, -1, 2, 2); q.restore(); };
    pool(64, 64, 56, 47, '#000c'); for (const [d, t] of [[dF, s.tyre.F], [dR, s.tyre.Rr]]) for (const e of [1, -1]) pool(64 + (L / 2 - d) / (L * 1.16) * 128, 64 + e * (hw - t.w / 2) / (s.wid * 1.34) * 128, t.R * .85 / (L * 1.16) * 128, t.w * 1.25 / (s.wid * 1.34) * 128, '#000f');
    const tex = new THREE.CanvasTexture(c), NX = 9, NY = 5, P = new Float32Array(NX * NY * 3), C = new Float32Array(NX * NY * 4), UV = [], I = []; for (let i = 0; i < NX; i++) for (let k = 0; k < NY; k++) { UV.push(i / (NX - 1), k / (NY - 1)); if (i && k) { const q = i * NY + k; I.push(q - NY - 1, q - 1, q, q - NY - 1, q, q - NY); } }
    const G = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(P, 3), aC = new THREE.BufferAttribute(C, 4); G.setAttribute('position', aP); G.setAttribute('color', aC); G.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); G.setIndex(I);
    const under = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); under.frustumCulled = false; under.renderOrder = 2; g.add(under);
    /* The darkness where the body keeps daylight off the ground. It lies on the ground, whatever way up the car is, and fades as the car leaves it. The shadow the sun casts is separate.
       The mesh rides in the car's group, so each point found on the ground is turned back into the car's frame. */
    let size = { L, wid: s.wid, H: s.hgt - .13, up: (s.hgt + .13) / 2 - cg, mid: X(L / 2) }; const gr0 = { z: 0, nx: 0, ny: 0, nz: 1, mu: 1, crr: 0, surf: 0, rib: false, hole: false, h: 0 }, SLOT = 12;
    const shade = car => {
      const { L, wid: wide, H, up, mid } = size, R = car.R, p = car.p, c0 = p[0] + R[0] * mid + R[2] * up, c1 = p[1] + R[3] * mid + R[5] * up, c2 = p[2] + R[6] * mid + R[8] * up; car.ground(c0, c1, SLOT, gr0, c2); const n0 = gr0.nx, n1 = gr0.ny, n2 = gr0.nz, rib = gr0.rib;
      const fn = R[0] * n0 + R[3] * n1 + R[6] * n2, ln = R[1] * n0 + R[4] * n1 + R[7] * n2, un = R[2] * n0 + R[5] * n1 + R[8] * n2, high = gr0.rib ? gr0.h : (c2 - gr0.z) * n2, low = high - (abs(fn) * L + abs(ln) * wide + abs(un) * H) / 2;      // the lowest the bodywork reaches
      if (low > 1.1) { under.visible = false; return; } under.visible = true;
      let f0 = R[0] - fn * n0, f1 = R[3] - fn * n1, f2 = R[6] - fn * n2, l = hypot(f0, f1, f2); if (l < .1) { const w = fn > 0 ? -1 : 1; f0 = w * R[2]; f1 = w * R[5]; f2 = w * R[8]; const d = f0 * n0 + f1 * n1 + f2 * n2; f0 -= d * n0; f1 -= d * n1; f2 -= d * n2; l = hypot(f0, f1, f2); }     // standing on its nose or tail, the car points where its roof or floor does
      f0 /= l; f1 /= l; f2 /= l; const s0 = n1 * f2 - n2 * f1, s1 = n2 * f0 - n0 * f2, s2 = n0 * f1 - n1 * f0, along = i => abs(R[i] * f0 + R[3 + i] * f1 + R[6 + i] * f2), across = i => abs(R[i] * s0 + R[3 + i] * s1 + R[6 + i] * s2), len = (along(0) * L + along(1) * wide + along(2) * H) * 1.16, wid = (across(0) * L + across(1) * wide + across(2) * H) * 1.34;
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
    const alloyC = K.alloy, alloy = shiny(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .92, roughness: K.wheel, side: THREE.DoubleSide })), cal = new THREE.MeshStandardMaterial({ color: K.cal, roughness: .45 });
    const rims = new Map(), once = (key, make) => { const had = rims.get(key); if (had) return had; const q = make(); rims.set(key, q); return q; }, wheels = []; for (let i = 0; i < 4; i++) {
      const f = i < 2, t = f ? spec.tyre.F : spec.tyre.Rr, R = t.R, w = t.w, r = t.rim, hub = new THREE.Group(), spin = new THREE.Group(), o = i % 2 ? -1 : 1; hub.add(spin); g.add(hub);
      const lat = new THREE.Mesh(once(`t${f}`, () => new THREE.LatheGeometry([[r, -w * .46], [r + .012, -w * .49], [R - .045, -w * .515], [R - .014, -w * .47], [R - .002, -w * .40], [R, -w * .2], [R, w * .2], [R - .002, w * .40], [R - .014, w * .47], [R - .045, w * .515], [r + .012, w * .49], [r, w * .46]].map(v2), 48)), rubber(R, w)); lat.castShadow = true; spin.add(lat);
      const rim = once(`${f} ${o}`, () => {
        const Q /*: Piece[] */ = [], lath = pts => new THREE.LatheGeometry(pts.map(v2), 48), ss = o > 0 ? 1 : -1; const prof = [[r - .034, .20], [r - .020, .34], [r - .012, .44], [r - .002, .475], [r + .004, .455]].map(p => [p[0], ss * p[1] * w]); if (o < 0) prof.reverse(); Q.push([lath(prof), null, { muscle: 0xf0f2f4, coupe: 0xf4f4f2 }[s.id] || alloyC]); const bg = new THREE.CylinderGeometry(r - .012, r - .012, w * .9, 40, 1, true); const { index } = bg, turned = index ? Array.from(index.array) : []; for (let k = 0; k < turned.length; k += 3) { const q = turned[k]; turned[k] = turned[k + 1]; turned[k + 1] = q; } bg.setIndex(turned); bg.computeVertexNormals(); Q.push([bg, null, 0x3a3d40]);
        const pol = (rr, an, y) => [cos(an) * rr, y, sin(an) * rr];
        /** type Steel = { n: Number, hole?: Number, slot?: Number[], cap: Number, capC: Number } */
        /** const STEEL: Dict<Steel> */
        const STEEL = { roadster: { n: 8, hole: .0095, cap: .062, capC: 0xf4f6f8 }, city: { n: 10, hole: .0085, cap: .052, capC: 0xf4f6f8 }, muscle: { n: 7, slot: [.58, .82, .17, .25], cap: .056, capC: 0xf0f2f4 }, hatch: { n: 7, slot: [.62, .84, .20, .26], cap: .048, capC: 0x26292b } }, steel = STEEL[s.id];
        if (steel) {
          /* pressed steel: a dish with round holes or slots near the edge, and a small cap over the nuts. slot: inner and outer edge as shares of the radius, and half the angle it takes at each */
          const y1 = w * .40, { cap: c, slot, hole } = steel, at0 = r - .056, prof = [[r - .004, y1 + .004], [r - .014, y1 - .010], [r - .026, y1 - .030], [r - .044, y1 - .034], [r - .070, y1 - .026], [c + .016, y1 - .008], [c + .004, y1 - .012], [.0, y1 - .012]], dish = new THREE.LatheGeometry(prof.map(v2), 40), cap = new THREE.LatheGeometry([[c, y1 - .014], [c, y1 - .002], [c * .90, y1 + .008], [c * .62, y1 + .015], [c * .28, y1 + .019], [0, y1 + .020]].map(v2), 32), turn = at(0, 0, 0, o < 0 ? PI : 0);
          Q.push([dish, turn, alloyC], [cap, turn, steel.capC]); const deep = q => { let i = 1; while (i < prof.length - 1 && prof[i][0] > q) i++; const [a, b] = prof[i - 1], [e, h] = prof[i]; return lerp(b, h, (a - q) / (a - e)); };
          for (let k = 0; k < steel.n; k++) {
            const an = k / steel.n * 2 * PI; if (hole) { Q.push([new THREE.CylinderGeometry(hole, hole, .010, 12), at(cos(an) * at0, o * (y1 - .033), sin(an) * at0), 0x08090a]); continue; } if (!slot) continue;
            /* a slot with round ends, laid just above the dish: a pressed edge that catches the light, and the dark inside it */
            for (const [grow, up, col] of [[.0045, .0022, alloyC], [0, .0040, 0x07080a]]) { const P = [], I = [], N = 12, M = 10, q0 = slot[0] * r - grow, q1 = slot[1] * r + grow; for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) { const u = i / M, e = j / N * 2 - 1, q = lerp(q0, q1, u), h = (lerp(slot[2], slot[3], u) + grow / q) * (1 - .5 * abs(u * 2 - 1) ** 5), t = an + e * h; P.push(cos(t) * q, o * (deep(q) + up), sin(t) * q); if (i < M && j < N) { const x = i * (N + 1) + j, y = x + N + 1; if (o > 0) I.push(x, x + 1, y, x + 1, y + 1, y); else I.push(x, y, x + 1, x + 1, y, y + 1); } } Q.push([geoOf(P, I), null, col]); }
          }
        } else {
          /* a cast or pressed face: a disc with openings cut in it, bevelled and dished. Each opening is an outline of [radius, angle] */
          const even = n => Array.from({ length: n }, (_, k) => k / n * 2 * PI), ro = r - .018, arc = (rr, a, b, n) => Array.from({ length: n + 1 }, (_, k) => [rr, lerp(a, b, k / n)]);
          /** type Face = { holes: Number[][][], hub: Number, dish: Number, inner: Number, cap: Number, capC: Number, nuts: Number } */
          /* openings between spokes at the angles an: half as wide at the hub (w0) and at the rim (w1) */
          const spokes = (an, r0, w0, w1) => an.map((q, k) => { const e = k + 1 < an.length ? an[k + 1] : an[0] + 2 * PI, a0 = q + w0 / r0, a1 = e - w0 / r0, out = arc(ro, e - w1 / ro, q + w1 / ro, 5); if (a1 > a0) return [[r0, a0], [r0, a1], ...out]; return [[lerp(r0, ro, clamp((w0 / ((e - q) / 2) - r0) / (ro - r0 || 1), .02, .6)) + .01, (q + e) / 2], ...out]; });
          /* arms that fork: wide openings between them, and a pointed one in each fork. part: half the angle between the two ends of an arm */
          const forks = (n, r0, w0, w1, part, tip) => even(n).flatMap(q => { const e = q + 2 * PI / n, rm = lerp(r0, ro, tip); return [[[r0, q + w0 / r0], [r0, e - w0 / r0], [rm, e - w0 * .95 / rm], ...arc(ro, e - part - w1 / ro, q + part + w1 / ro, 5), [rm, q + w0 * .95 / rm]], [[rm + .012, q], ...arc(ro, q + part - w1 / ro, q - part + w1 / ro, 4)]]; });
          /** const FACES: Dict<() => Face> */
          const FACES = {
            rally: () => ({ holes: spokes(even(8), .062, .0165, .0185), hub: .058, dish: .010, inner: 0x3c3f42, cap: .026, capC: 0x26282a, nuts: 5 }), coupe: () => ({ holes: spokes(even(6).flatMap(q => [q - .125, q + .125]), .060, .0075, .0085), hub: .060, dish: f ? .050 : .080, inner: 0x8b8b89, cap: .027, capC: 0x1a1b1c, nuts: 5 }),
            tourer: () => ({ holes: forks(7, .066, .0150, .0085, .20, .40), hub: .064, dish: .022, inner: 0x54585c, cap: .030, capC: 0x1a1b1c, nuts: 5 }), supercar: () => ({ holes: forks(5, .062, .0190, .0100, .26, .22), hub: .060, dish: .026, inner: 0x3c4043, cap: .030, capC: 0x1a1b1c, nuts: 5 })
          }, make = FACES[s.id]; if (!make) throw new Error(`no wheels for the car ${s.id}`);
          const { holes, hub: r0, dish, inner, cap, capC, nuts } = make(), disc = new THREE.Shape(); disc.absarc(0, 0, r - .004, 0, 2 * PI);
          for (const P of holes) { let H /*: Number[][] */ = P.map(([rr, t]) => [cos(t) * rr, sin(t) * rr]); for (let m = 0; m < 2; m++) H = H.flatMap((p, x) => { const n = H[(x + 1) % H.length], l = hypot(n[0] - p[0], n[1] - p[1]), f = min(.28, .010 / l); return [[lerp(p[0], n[0], f), lerp(p[1], n[1], f)], [lerp(n[0], p[0], f), lerp(n[1], p[1], f)]]; }); disc.holes.push(new THREE.Path(H.map(v2))); }
          const ex = new THREE.ExtrudeGeometry(disc, { depth: .022, bevelEnabled: true, bevelThickness: .005, bevelSize: .004, bevelOffset: -.004, bevelSegments: 1, curveSegments: 30 }), lid = ex.groups[0].count, E = list(ex, 'position'); if (o < 0) for (let k = 0; k < E.length; k += 9) for (let m = 0; m < 3; m++) { const q = E[k + 3 + m]; E[k + 3 + m] = E[k + 6 + m]; E[k + 6 + m] = q; }
          for (let k = 0; k < E.length; k += 3) { const x = E[k], y = E[k + 1], z = E[k + 2]; E[k] = x; E[k + 2] = y; E[k + 1] = o * (w * .40 - .024 + z - dish * (1 - smoothD(hypot(x, y) / r))); }
          for (let k = 0; k < E.length; k += 9) for (let m = 0; m < 3; m++) { const q = E[k + 3 + m]; E[k + 3 + m] = E[k + 6 + m]; E[k + 6 + m] = q; } ex.computeVertexNormals();
          { const Nn = list(ex, 'normal'); for (let k = 0; k < lid * 3; k += 3) { const q = hypot(E[k], E[k + 2]) || 1e-6, u = q / r, sl = dish * 6 * u * (1 - u) / r, l = hypot(sl, 1) * (Nn[k + 1] * o < 0 ? -1 : 1); Nn[k] = -E[k] / q * sl / l; Nn[k + 1] = o / l; Nn[k + 2] = -E[k + 2] / q * sl / l; } }      // the face is bowed, though its triangles are long and thin
          const cut = (a, b, col) => { const q = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) q.setAttribute(n, new THREE.Float32BufferAttribute(list(ex, n).slice(a * 3, b * 3), 3)); Q.push([q, null, col]); }; cut(0, lid, alloyC); cut(lid, E.length / 3, inner);
          const y0 = w * .40 - dish * .92; Q.push([new THREE.CylinderGeometry(o > 0 ? r0 * .86 : r0 + .012, o > 0 ? r0 + .012 : r0 * .86, .045, 28), at(0, o * (y0 - .018), 0), alloyC], [new THREE.CylinderGeometry(o > 0 ? cap * .84 : cap, o > 0 ? cap : cap * .84, .016, 24), at(0, o * (y0 + .008), 0), capC]); for (let k = 0; k < nuts; k++) { const an = (k + .5) / nuts * 2 * PI, q = lerp(cap, r0, .62) + .004; Q.push([new THREE.CylinderGeometry(.007, .007, .02, 8), at(cos(an) * q, o * (y0 - .001), sin(an) * q), 0x2a2c2e]); }
        }
        return join(Q);
      });
      spin.add(new THREE.Mesh(rim, alloy));
      const dr = r * (f ? .80 : .74), dm = new THREE.MeshStandardMaterial({ color: 0x4c4e50, metalness: .9, roughness: .35, emissive: 0xff3a08, emissiveIntensity: 0 }), disc = new THREE.Mesh(once(`d${f}`, () => new THREE.CylinderGeometry(dr, dr, .028, 40)), dm); disc.position.y = o * w * .05; spin.add(disc);
      const cp = new THREE.Mesh(once(`c${f}`, () => box(.085, .07, dr * .85)), cal); cp.position.set((f ? -1 : 1) * dr * .80, o * w * .09, .03); if (!['city', 'roadster', 'muscle', 'hatch'].includes(s.id)) hub.add(cp); const bk = new THREE.Mesh(once(`b${f}`, () => new THREE.CircleGeometry(r, 28)), wellM); bk.rotation.x = PI / 2; bk.position.y = -o * w * .30; hub.add(bk); wheels.push({ hub, spin, dm });
    }
    /* the driver's view: see interior.js. It is built when it is first looked at */
    const e = Interior.eye(s, D); let room = none(); const seats = { eye: [X(e[0]), e[1], Z(e[2])], bonnetEye: [X(D.view.base - .12), 0, Z(D.view.deck) + .17] };
    /* The player's own shape: every point of the car is moved from where the car it started from has it. What has an axis of its own, such as the number plate, moves as one piece. The wheels are not moved here: they stand where the physics has them.
       It is quick enough to be done again on every picture while the player pulls at the car. */
    const still = new Set([under, ...wheels.map(w => w.hub)]), home = mine ? Shape.home(s.id, nose, cg) : none(), built = spec.tyre; if (home) { home.take(g, still); body.geometry.setAttribute('rest', new THREE.Float32BufferAttribute(S.P.slice(), 3)); }
    const reshape = (sp, quick = false) => {
      const h = home, W = sp.warp; if (!h || !W) return; h.move(W, sp.cg, quick ? body.geometry : null); const nose1 = sp.wheelbase * (1 - sp.front) + W.over, go = h.point; size = { L: W.L, wid: sp.wid, H: sp.hgt - .13, up: (sp.hgt + .13) / 2 - sp.cg, mid: nose1 - W.L / 2 };
      for (const [i, q] of pipes.entries()) exhaust[i] = go(q); seats.eye = go([X(e[0]), e[1], Z(e[2])]); seats.bonnetEye = go([X(D.view.base - .12), 0, Z(D.view.deck) + .17]);
      wheels.forEach((w, i) => { const [a, b] = i < 2 ? [sp.tyre.F, built.F] : [sp.tyre.Rr, built.Rr]; w.hub.scale.set(a.R / b.R, a.w / b.w, a.R / b.R); });
    }, pipes = exhaust.map(q => q.slice()); reshape(spec);
    const whole = () => { const n = S.P.length / 3, I = S.I.slice(); for (let t = 0; t < pan.I.length; t += 3) if (kinds[pan.I[t]] === 0) I.push(pan.I[t] + n, pan.I[t + 1] + n, pan.I[t + 2] + n); const out = pan.P.map((x, i) => x + pan.N[i] * .007); return { P: S.P.concat(out), N: S.N.concat(pan.N), W: S.W.concat(pan.W), I }; };      // the shell with its windows closed, flush with the body
    const inside = on => { uIn.value = on ? 1 : 0; wellM.visible = !on; body.geometry.setDrawRange(0, on ? keepS : Infinity); if (trimO) trimO.geometry.setDrawRange(0, on ? keepT : Infinity); const had = room, now = on && !had ? Interior.build(s, D, whole(), new THREE.Color(colour).getHex(), low) : had; if (now) { if (now !== had) { room = now; if (home && spec.warp) now.settle(home.fellow(), spec.warp, spec.cg); g.add(now.group); } now.group.visible = on; } if (outer) outer.visible = !on; behind.visible = !on; if (panes) panes.visible = !on; };
    const free = () => { g.traverse(o => { const map = o.material && o.material.map; if (map) map.dispose(); }); mapA.dispose(); mapB.dispose(); const r = room; if (r) r.free(); };
    return { group: g, wheels, paint, tail: uTail, rev: uRev, exhaust, under, shade, body, get panes() { return panes; }, reshape, get eye() { return seats.eye; }, get bonnetEye() { return seats.bonnetEye; }, get room() { return room; }, inside, free };
  }
  const CarModel = { build };
  window.CarModel = CarModel;
})();
