/* Spectators. Twelve rigged people are posed here, not in advance: their bodies and movements are in figure.js. The nearest few dozen are full 3D bodies whose heads follow the car.
   Everyone farther away is a sprite, photographed from those same bodies when the page loads, so a full grandstand costs two triangles a head. */
(function () {
  const { sin, cos, PI, min, max, abs, floor, ceil, hypot, atan2 } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  let seed = 23; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, wrapA = a => atan2(sin(a), cos(a));
  const { NB, WIDE, SKIN, CLOTH, SHADES } = Figure, SITS = ['rest', 'lean', 'sitclap', 'sitcheer'], STANDS = ['cheer', 'clap', 'wave', 'fist', 'hips', 'film', 'stand', 'point'], KINDS = 4;

  const LIGHT = `vec3 sunC=mix(vec3(1.36,1.04,.70),dimS,wet)*sunK,skyC=mix(vec3(.30,.40,.60),dimA,wet); vec3 v=normalize(vRel); float nl=dot(N,SUN);
    vec3 c=al*(sunC*vS*(max(nl,0.)*1.25+vec3(.10,.035,.02)*smoothstep(-.35,.15,nl))+skyC*(.55+.45*N.y)*.95+vec3(.05,.045,.03)*max(-N.y,0.)); c+=al*sunC*vS*pow(1.-abs(dot(N,v)),3.)*max(dot(v,SUN),0.)*1.4;`;
  let shots /*: RenderTarget[] | Null */ = null, again = () => { };   // the photographs of everyone, taken once and used on every circuit, and what takes them again in another size
  const CW = 1.4, CH = 2.8, COLS = 32, ROWS = 16, YAWS = 5, YSTEP = .70;

  /* They look at one place, each from where they are. on: they have a body now, else they are part of a sprite batch, as number i of it, with their size in size. look: where the head has turned to, once it has been seen */
  /** type Person = { x: Number, y: Number, z: Number, a: Number, c: Number, k: Number, sit: Boolean, shade: Number, t: Number, ph: Number, sp: Number, s: Number, w: Number, on: Boolean, look: Number | Null, size: BufferAttribute | Null, i: Number } */

  function make(o) {
    const { scene, T, low, land } = o, renderer /*: Renderer */ = o.renderer, U = o.U, COVER = Nature.COVER, HEAD = `uniform float wet,dens;varying vec3 vRel;${Nature.AIR}`, END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', FOGGED = 'c*=lightAt(vRel);c*=1.+beam(vRel)*2.2/(.25+dimA.g*2.);c=mix(c,airCol(v,wet),airAmt(vRel,cameraPosition.y,dens));c=veil(c,vRel);';
    const D = PeopleData; const CAP = low ? 16 : 34, NEAR = low ? 25 : 32, raw = Uint8Array.from(atob(D.geo), c => c.charCodeAt(0)).buffer, group = new THREE.Group(); scene.add(group);

    /* where everyone is: { x, y, z in three.js axes, a: the way they face, c: who, k: which of their poses } */
    const L /*: Person[] */ = [], z0 = 0.2, put = (x, y, z, a, sit, shade) => L.push({ x, y: z, z: -y, a, c: 0, k: 0, sit, shade, t: floor(rnd() * SHADES.m.length), ph: rnd() * 6.28, sp: .85 + rnd() * .3, s: .97 + rnd() * .06, w: 0, on: false, look: null, size: null, i: 0 });
    for (let r = 0; r < 9; r++) for (let x = -93.6; x < 53.6; x += .60 + rnd() * .16) { if (rnd() < .10) continue; const sit = rnd() < .52; put(x, 21.2 + r * 1.05 + (sit ? .10 : -.22 + rnd() * .1), z0 + 1.876 + r * .55, (rnd() - .5) * .4, sit, r > 5 ? .8 : 1); }
    const spot = (i, s, far) => { i = (i % T.N + T.N) % T.N; if (T.loops.some(q => i > q.a - 30 && i < q.b + 30)) return; const w = s > 0 ? T.wl[i] : T.wr[i], d = s * (w + far), x = T.x[i] - T.ty[i] * d, y = T.y[i] + T.tx[i] * d, zv = T.height(i, 0, s * (w + .4)), h = land(x, y); if (h.lake < 1.4) return; const f = clamp((far - 4) / 7, 0, 1), z = far < 4 ? zv : max(h.z, lerp(zv, h.z - .15, f)); for (const q of L) if (hypot(q.x - x, q.z + y) < .55) return; put(x, y, z - .01, atan2(T.ty[i] * s, T.tx[i] * s) + (rnd() - .5) * .5, false, .9); };
    for (const [f] of T.names) { const i = floor(f * T.N), out = T.sm[i] < 0 ? 1 : -1; for (let k = 0; k < 46; k++) spot(floor(i + (rnd() - .5) * 44), rnd() < .82 ? out : -out, .75 + rnd() ** 1.5 * 3.1); }
    for (let k = 0; k < 90; k++) spot(floor(rnd() * T.N), rnd() < .5 ? 1 : -1, .75 + rnd() * 2);

    const shade = q => (D.people[q.c].sex === 'm' ? SHADES.m : SHADES.f)[q.t];

    /* each person has two standing and two seated acts */
    const NC = D.people.length, moves = {}; for (const k of [...SITS, ...STANDS]) moves[k] = Figure.act(k);
    const acts = D.people.map((c, i) => [STANDS[i * 3 % 8], STANDS[(i * 3 + 1 + (i / 3 | 0)) % 8], SITS[i % 4], SITS[(i + 2 + (i >> 2)) % 4]].map(k => moves[k]));
    L.forEach(q => { do q.c = floor(rnd() * NC); while (q.sit && D.people[q.c].skirt);   // a pencil skirt does not sit down well
      q.k = (q.sit ? 2 : 0) + (rnd() < .5 ? 1 : 0); q.w = acts[q.c][q.k].w * q.sp; });

    /* bodies */
    const im = new Image(), map = new THREE.Texture(im); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.anisotropy = 4;
    const BR = NC * KINDS * 2, BD = new Float32Array(NB * 8 * BR), bones = new THREE.DataTexture(BD, WIDE, BR, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
    const uni = Object.assign({ map: { value: map }, bones: { value: bones } }, U);
    const near = new THREE.ShaderMaterial({ uniforms: uni, side: THREE.DoubleSide, ...COVER, vertexShader: SKIN + `attribute vec4 at,sh;varying vec3 vRel,vN,vT;varying vec2 vU;varying float vS;void main(){vec3 p,n;rigged(p,n);float s=sin(at.w),c=cos(at.w);vec3 w=at.xyz+vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);vN=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);vU=uv;vS=sh.w;vT=sh.xyz;vRel=w-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: HEAD + `uniform sampler2D map;varying vec3 vN,vT;varying vec2 vU;varying float vS;void main(){vec4 t=texture2D(map,vU);float a=(t.a-.45)/max(fwidth(t.a),.02)+.5;if(a<.2)discard;${CLOTH}vec3 N=normalize(vN);${LIGHT}${FOGGED}gl_FragColor=vec4(c,clamp(a,0.,1.));${END}` });
    const bodies = D.people.map(c => {
      const body = Figure.unpack(D, raw, c), fig = Figure.shape(c, body), g = Figure.geometry(body); g.attributes.position.array.set(fig.P);
      const M = max(CAP, KINDS * 2 * YAWS), each = (name, n) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(M * n), n); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, q); return q; }, at = each('at', 4), slot = each('slot', 1), sh = each('sh', 4); g.instanceCount = 0;
      const m = new THREE.Mesh(g, near); m.frustumCulled = false; m.visible = false; group.add(m); return { m, g, at, slot, sh, fig };
    });

    /* photograph every act, from five sides, at both ends of the movement */
    const carV = new THREE.Vector3(), fwd = new THREE.Vector3(); let ready = false, clock = 9, live /*: Person[] */ = [];
    const span /*: Number[][] */ = [];   // span: how wide and tall each act gets, so that a sprite covers no more of the screen than it must
    const cellOf = (c, k, f) => ((c * KINDS + k) * 2 + f) * YAWS; 
    function photograph() {
      const need = NC * KINDS * 2 * YAWS, BANDS = 4, sc = new THREE.Scene(), cam = new THREE.Camera(), rows = ceil(need / COLS), pose = () => { bodies.forEach(({ fig: c, g, at, slot }, i) => { for (let k = 0; k < KINDS; k++) { let wide = .30, tall = 0; for (let f = 0; f < 2; f++) { const put = Figure.rig(c, acts[i][k], f, [0, 0], BD, ((i * KINDS + k) * 2 + f) * NB * 8); for (const { b, p, m } of [{ b: 14, p: c.tips.hdL, m: .06 }, { b: 25, p: c.tips.hdR, m: .06 }, { b: 4, p: [0, c.H, 0], m: .05 }, { b: 29, p: c.tips.ftL, m: .12 }, { b: 32, p: c.tips.ftR, m: .12 }, { b: 8, p: c.J[8], m: .1 }, { b: 19, p: c.J[19], m: .1 }, { b: 28, p: c.J[28], m: .12 }, { b: 31, p: c.J[31], m: .12 }]) { const v = put(b, p); wide = max(wide, hypot(v[0], v[2]) + m); tall = max(tall, v[1] + m); } } span[i * KINDS + k] = [min(1, wide * 2 / CW), min(1, tall / CH + .02)]; } let n = 0; for (let k = 0; k < KINDS; k++) for (let f = 0; f < 2; f++) for (let y = 0; y < YAWS; y++) { const cell = cellOf(i, k, f) + y; at.setXYZW(n, cell % COLS, floor(cell / COLS), rows, -(y - 2) * YSTEP); slot.setX(n, (i * KINDS + k) * 2 + f); n++; } at.needsUpdate = slot.needsUpdate = true; g.instanceCount = n; }); bones.needsUpdate = true; };
      pose(); const vs = SKIN + `attribute vec4 at;varying vec2 vU,vC;varying vec3 vN;void main(){vec3 p,n;rigged(p,n);float s=sin(at.w),c=cos(at.w);p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);vN=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);vU=uv;vC=vec2(p.x/${CW.toFixed(2)}+.5,p.y/${CH.toFixed(2)}+.012);gl_Position=vec4((at.xy+vC)/vec2(${COLS}.,at.z)*2.-1.,-p.z*.4,1.);}`;
      const sheet = (out, frag, clear) => { const m = new THREE.ShaderMaterial({ uniforms: uni, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: `uniform sampler2D map;varying vec2 vU,vC;varying vec3 vN;void main(){vec4 t=texture2D(map,vU);if(t.a<.4||vC.x<.01||vC.x>.99||vC.y<.004||vC.y>.996)discard;${frag}}` }), S = Nature.lean.on ? 1024 : 2048, H = S / COLS * 2 * rows, B = ceil(H / BANDS), t = new THREE.WebGLRenderTarget(S, B, { samples: 4 }), sc2 = new THREE.Scene(); Nature.resize(renderer, out, S, H); sc.clear(); for (const b of bodies) { const q = new THREE.Mesh(b.g, m); q.frustumCulled = false; sc.add(q); }
        /* keep a plain copy: the smooth-edged original takes nine times the memory. So much at once may be more than a phone has to spare, and it is drawn in bands, one after another in the same small picture */
        const c = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: t.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,u);}' }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), c); q.frustumCulled = false; sc2.add(q); renderer.setClearColor(clear, 0); out.scissorTest = true;
        for (let y = 0; y < H; y += B) { t.viewport.set(0, -y, S, H); renderer.setRenderTarget(t); renderer.clear(); renderer.render(sc, cam); out.viewport.set(0, y, S, B); out.scissor.set(0, y, S, min(B, H - y)); renderer.setRenderTarget(out); renderer.render(sc2, cam); } renderer.setRenderTarget(null); q.geometry.dispose(); c.dispose(); m.dispose(); t.dispose(); };
      const had = shots, made = had ?? [0, 1].map(() => Nature.picture(renderer, 1, 1, { depthBuffer: false })), draw = () => { const old = renderer.getClearColor(new THREE.Color()).clone(), oa = renderer.getClearAlpha(); pose(); sheet(made[0], 'gl_FragColor=vec4(sqrt(t.rgb),1.);', new THREE.Color(.36, .30, .27)); sheet(made[1], 'vec2 lu=fract(vU*vec2(4.,3.));gl_FragColor=vec4(normalize(vN)*.5+.5,lu.x<.5625&&lu.y<.625&&t.a<.9?.5:1.);', new THREE.Color(.5, .6, .9)); renderer.setClearColor(old, oa); for (const b of bodies) b.g.instanceCount = 0; }; if (!had) draw(); shots = made; Nature.lean.all.delete(again); again = draw; Nature.lean.all.add(again); const [sm, sn] = made.map(t => t.texture); for (const b of bodies) b.g.instanceCount = 0;

      const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({ map: { value: sm }, nrm: { value: sn }, car: { value: carV } }, U), ...COVER, side: THREE.DoubleSide,
        vertexShader: `attribute vec4 ia,ib,ic,id;varying vec3 vT;uniform float time;uniform vec3 car;varying vec3 vRel,vR,vF;varying vec2 vU;varying float vS;
          float wr(float a){return atan(sin(a),cos(a));} void main(){ vec3 b=ia.xyz,q=cameraPosition-b; float to=atan(q.x,q.z),body=ia.w+clamp(wr(atan(car.x-b.x,car.z-b.z)-ia.w),-1.2,1.2)*ic.y, rel=wr(to-body), y=clamp(floor(rel/${YSTEP.toFixed(2)}+.5),-2.,2.);
          float t=step(0.,sin(time*ib.z+ib.y)), cell=ib.x+t*${YAWS}.+2.+y; vec2 c=vec2(mod(cell,${COLS}.),floor(cell/${COLS}.)); vF=vec3(sin(to),0.,cos(to)); vR=vec3(vF.z,0.,-vF.x);
          vec2 sq=vec2(position.x*ic.z,position.y*ic.w); vec3 p=b+vR*sq.x*${CW.toFixed(2)}*ib.w+vec3(0.,(sq.y-.012)*${CH.toFixed(2)}*ib.w,0.); vU=(c+vec2(sq.x+.5,sq.y))/vec2(${COLS}.,${rows}.); vS=ic.x; vT=id.xyz; vRel=p-cameraPosition; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: HEAD + `uniform sampler2D map,nrm;varying vec3 vR,vF,vT;varying vec2 vU;varying float vS;void main(){ vec2 px=vU*vec2(textureSize(map,0)),gx=dFdx(px),gy=dFdy(px);float mip=max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy))));vec4 t=texture2D(map,vU);float a=(t.a*(1.+mip*.22)-.45)/max(fwidth(t.a),.02)+.5;if(a<.2)discard; vec3 al=t.rgb*t.rgb/max(t.a*t.a,.01),n; vec4 q=texture2D(nrm,vU); float ta=max(t.a,.1); n=q.xyz/ta*2.-1.; al=mix(al,al*1.7*vT,smoothstep(.9,.6,q.a/ta)); vec3 N=normalize(vR*n.x+vec3(0.,n.y,0.)+vF*n.z);${LIGHT}${FOGGED}gl_FragColor=vec4(c,clamp(a,0.,1.));${END}` });
      /* the stand is one batch, the trackside groups are split by place so that those behind the camera are skipped */
      const cells /*: Map<String, Person[]> */ = new Map(); L.forEach(q => { const k = q.z < -20 && q.z > -31 && abs(q.x + 20) < 75 ? `stand${floor(q.x / 38)}` : `${floor(q.x / 90)},${floor(q.z / 90)}`, there = cells.get(k); if (there) there.push(q); else cells.set(k, [q]); });
      const bg = new THREE.CircleGeometry(.42, 12); bg.rotateX(-PI / 2); const feet = L.filter(q => q.y > -99 && !(q.z < -20 && q.z > -31 && abs(q.x + 20) < 75)), blobs = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false }), feet.length), M = new THREE.Matrix4(); feet.forEach((q, i) => blobs.setMatrixAt(i, M.makeTranslation(q.x, q.y + .03, q.z))); blobs.computeBoundingSphere(); group.add(blobs);
      for (const Q of cells.values()) { const g = new THREE.InstancedBufferGeometry(), four = () => new Float32Array(Q.length * 4), ia = four(), ib = four(), ic = four(), id = four(), size = new THREE.InstancedBufferAttribute(ib, 4), box = new THREE.Box3(), v = new THREE.Vector3(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); Q.forEach((q, i) => { ia.set([q.x, q.y, q.z, q.a], i * 4); ib.set([cellOf(q.c, q.k, 0), q.ph, q.w, q.s], i * 4); id.set(shade(q), i * 4); ic.set([q.shade, q.sit ? .3 : .55, ...span[q.c * KINDS + q.k]], i * 4); box.expandByPoint(v.set(q.x, q.y + 1, q.z)); q.size = size; q.i = i; }); g.setAttribute('ia', new THREE.InstancedBufferAttribute(ia, 4)); size.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ib', size); g.setAttribute('ic', new THREE.InstancedBufferAttribute(ic, 4)); g.setAttribute('id', new THREE.InstancedBufferAttribute(id, 4)); g.instanceCount = Q.length; const ball = box.getBoundingSphere(new THREE.Sphere()); ball.radius += 2; g.boundingSphere = ball; const m = new THREE.Mesh(g, mat); group.add(m); }
      ready = true;
    }

    /* the closest people get bodies; the rest stay sprites */
    const show = (q, on) => { const { size } = q; if (size) { size.setW(q.i, on ? q.s : 0); size.needsUpdate = true; } };
    const out = { group, L, near: NEAR, cap: CAP, most: CAP, get ready() { return ready; }, get live() { return live.length; }, tick(cam, car, dt) {
      if (!ready) return; carV.copy(car); clock += dt; cam.getWorldDirection(fwd); const c = cam.position, t = U.time.value;
      if (clock > .12) { clock = 0; const R = out.near, S /*: { d: Number, q: Person }[] */ = []; for (const q of L) { const x = q.x - c.x, z = q.z - c.z, d = hypot(x, z, q.y + 1 - c.y); if (d < R && x * fwd.x + z * fwd.z > -2) S.push({ d: d - (q.on ? 1.5 : 0), q }); } S.sort((a, b) => a.d - b.d); const next = new Set(S.slice(0, out.cap).map(s => s.q)); for (const q of live) if (!next.has(q)) { q.on = false; show(q, true); } for (const q of next) if (!q.on) { q.on = true; show(q, false); } live = [...next]; }
      const n = new Array(NC).fill(0); live.forEach((q, i) => {
        const turnTo = clamp(wrapA(atan2(carV.x - q.x, carV.z - q.z) - q.a), -1.2, 1.2), body = q.a + turnTo * (q.sit ? .3 : .55), look = [clamp(wrapA(atan2(carV.x - q.x, carV.z - q.z) - body), -1.1, 1.1), clamp(atan2(q.y + 1.5 - carV.y - .6, hypot(carV.x - q.x, carV.z - q.z)), -.2, .5)], { at, slot, sh, fig } = bodies[q.c], k = n[q.c], w = sin(t * q.w + q.ph);
        n[q.c]++; const was = q.look ?? look[0], now = was + (look[0] - was) * min(1, dt * 7); q.look = now; Figure.rig(fig, acts[q.c][q.k], .5 + .5 * w, [now, look[1]], BD, i * NB * 8); at.setXYZW(k, q.x, q.y, q.z, body); slot.setX(k, i); const [r, g, b] = shade(q); sh.setXYZW(k, r, g, b, q.shade);
      });
      if (live.length) bones.needsUpdate = true; bodies.forEach(({ m, g, at, slot, sh }, i) => { m.visible = n[i] > 0; g.instanceCount = n[i]; if (n[i]) at.needsUpdate = slot.needsUpdate = sh.needsUpdate = true; });
    }};
    im.onload = () => { map.needsUpdate = true; photograph(); }; im.src = D.map; return out;
  }

  /* The bodies arrive after the circuit is up, so that they never delay the start */
  /** function none<a>() => a | Null */
  const none = () => null;
  /** function some<a>(x: a) => a | Null */
  const some = x => x;
  let here = false;
  const People = {
    forget() { shots = null; Nature.lean.all.delete(again); },
    /* where nobody stands beside the road, their pictures need no memory either */
    leave() { const had = shots; People.forget(); if (had) for (const t of had) t.dispose(); },
    load: o => new Promise(done => { if (here) return done(some(make(o))); const s = document.createElement('script'); s.src = 'js/peopledata.js'; s.onload = () => { here = true; done(some(make(o))); }; s.onerror = () => done(none()); document.head.appendChild(s); })
  };
  window.People = People;
})();
