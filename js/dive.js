/* What a car in the sea looks like, above and below: spray, bubbles, stirred-up sand, sunbeams, specks drifting by, and the water that rises in the cabin.
   It only draws what float.js has worked out, and moves nothing but the water. The colour of the deep, the ripples of light and the surface seen from below are in nature.js and sea.js.
   In sight coordinates x and z lie flat and y is up; the car's own are x and y flat and z up. */
(function () {
  const { min, max, abs, hypot, random, exp, sqrt, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, G = 9.81;
  const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', SPRAY = 0, FROTH = 1, BUBBLE = 2, SAND = 3, FLOOR = .27;                        // how high the cabin floor lies
  class Dive {
    of /*: Object3D | Null */ = null;                                              // the car whose body has been measured
    /* O: the drawing origin. sea: the water, see sea.js. net: the roads and the land, see roadgen.js */
    constructor(world, sea, net, O, scene, low) {
      this.world = world; this.net = net; this.O = O; this.sea = sea; const U = world.U, A = Nature.AIRU, N = this.N = low ? 420 : 800; this.k = 0; this.L = Array.from({ length: N }, () => ({ kind: 0, t: 9, life: 1, p: [0, 0, 0], v: [0, 0, 0], s: 0, a: 0, grow: 0, r: 0 })); this.live = 0; this.time = 0; this.z0 = 0;
      this.film = 0; this.eye = false; this.wade = 0; this.under = 0; this.frames = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .25 : 1;
      /* drops, froth, bubbles and sand. dat: size, m; how solid; which kind; a number of its own */
      const g = new THREE.BufferGeometry(); this.P = new Float32Array(N * 3); this.D = new Float32Array(N * 4); const spot = new THREE.BufferAttribute(this.P, 3), dat = new THREE.BufferAttribute(this.D, 4); g.setAttribute('position', spot); g.setAttribute('dat', dat); this.sheets = [spot, dat];
      const HEAD = `uniform float wet,time;uniform sampler2D noi;varying vec3 vRel;${Nature.AIR}\n`; this.h = { value: 800 };
      const bits = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...A, wet: U.wet, time: U.time, noi: U.noi, h: this.h }, vertexShader: 'attribute vec4 dat;varying vec4 q;varying vec3 vRel;uniform float h;void main(){ q=dat; vec4 w=modelMatrix*vec4(position,1.); vRel=w.xyz-cameraPosition; vec4 m=viewMatrix*w; gl_Position=projectionMatrix*m; float s=dat.x*h/max(-m.z,.4); q.y*=min(1.,s/1.5)*smoothstep(.25,1.,-m.z); gl_PointSize=clamp(s,1.5,520.); if(dat.y<=0.)gl_Position=vec4(2.,2.,2.,1.); }',
        fragmentShader: HEAD + `varying vec4 q; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard; float a=q.y; vec3 sunC=mix(vec3(1.5,1.02,.58),dimS,wet)*sunK,skyC=mix(vec3(.30,.40,.60),dimA,wet),c;
          if(q.z>1.5&&q.z<2.5){ float e=sqrt(r),rim=smoothstep(.55,.95,e)*smoothstep(1.,.93,e),gl=smoothstep(.32,.0,length(p-vec2(-.35,-.42))); c=(skyC*1.1+sunC*.35)*(rim+gl*1.6)+.03; a*=.10+rim*.75+gl; }
          else { float n=textureLod(noi,gl_PointCoord*(q.z<.5?.42:.22)+q.w,0.).r; a*=(1.-r)*smoothstep(q.z<.5?.42:.22,q.z<.5?.62:.75,n+(1.-r)*.28); c=q.z>2.5?vec3(.34,.27,.18)*(sunC*.5+skyC*.8):(sunC*.62+skyC*.75)*.95; }
          if(wetRay(vRel))c=inSea(c,vRel); if(a<.004)discard; gl_FragColor=vec4(c,min(a,1.));${END}` })); bits.renderOrder = 3; this.bits = bits;
      /* specks in the water, in a box that goes along with the eye */
      const M = low ? 260 : 520, S = new Float32Array(M * 3).map(random), mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(S, 3));
      const on = this.on = { value: 0 }, specks = this.specks = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...A, time: U.time, h: this.h, on }, vertexShader: `uniform float time,h;uniform vec4 under;varying float a;const vec3 B=vec3(16.,10.,16.);void main(){ vec3 s=position,p=mod(s*B+vec3(time*.10,-time*.03,time*.06)+.25*sin(time*.4+s.yzx*40.)-cameraPosition,B)-B*.5; float D=length(p); vec4 m=viewMatrix*vec4(p+cameraPosition,1.); gl_Position=projectionMatrix*m; a=smoothstep(.5,1.3,D)*smoothstep(8.,3.,D)*step(p.y+cameraPosition.y,under.y-.1); gl_PointSize=clamp((.006+.012*s.x*s.z)*h/max(-m.z,.4),1.,14.); }`, fragmentShader: `varying float a;uniform float on;${Nature.AIR} void main(){ vec2 p=gl_PointCoord*2.-1.; gl_FragColor=vec4(seaCol(vec3(0.,1.,0.))*1.5+.02,a*on*.5*max(0.,1.-dot(p,p)));${END}` })); specks.renderOrder = 2.6;
      /* sunbeams: a few steps along the view, each asking how much light the waves above let through. Nothing nearer than two and a half metres is touched */
      const clear = this.clear = { value: 1 }, beams = this.beams = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...A, wet: U.wet, time: U.time, noi: U.noi, on, clear },
        vertexShader: 'varying vec3 d;void main(){ d=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.)*mat3(viewMatrix); gl_Position=vec4(position.xy,-projectionMatrix[2][2]+projectionMatrix[3][2]/2.5,1.); }',
        fragmentShader: `varying vec3 d;uniform float time,on,clear;uniform sampler2D noi;${Nature.AIR} void main(){ if(on*clear<.01)discard; vec3 v=normalize(d); float s=0.,j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5); const float N=${low ? '6.' : '11.'};
          for(float i=0.;i<N;i++){ float t=2.5+26.*(i+j)/N; vec3 p=cameraPosition+v*t; float dp=under.y-p.y; if(dp<0.)break; vec2 q=p.xz+SUNW.xz/SUNW.y*dp; float n=textureLod(noi,q/22.+time*.006,1.).r*.6+textureLod(noi,q.yx/9.-time*.011,1.).g*.4; s+=smoothstep(.50,.78,n)*exp(-t*.075-dp*.06); }
          float g=max(dot(v,SUNW),0.); vec3 c=vec3(.20,.50,.46)*(s/N)*(.35+1.9*g*g*g)*on*clear*under.w; gl_FragColor=vec4(c,1.);${END}` })); beams.renderOrder = 2.5;
      /* the water inside: a level sheet that ends at the walls of the cabin */
      this.hull = { value: this.sea.hull }; this.box = { value: new THREE.Vector4() }; const pg = new THREE.PlaneGeometry(6, 6);
      const pool = this.pool = new THREE.Mesh(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...A, wet: U.wet, time: U.time, noi: U.noi, hull: this.hull, box: this.box, shape: this.sea.shape, span: this.sea.span }, vertexShader: 'varying vec3 vRel,p;uniform mat4 hull;void main(){ vec4 w=modelMatrix*vec4(position,1.); p=(hull*w).xyz; vRel=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: HEAD + `varying vec3 p;uniform vec4 box,span;uniform sampler2D shape; void main(){ if(p.x<box.x||p.x>box.y||p.z<box.w||abs(p.y)>texture2D(shape,(p.xz-span.xz)/span.yw).r*1.5-box.z)discard; vec3 v=normalize(vRel),w=vRel+cameraPosition; vec2 n=vec2(texture2D(noi,w.xz/2.3+time*.05).r-.5,texture2D(noi,w.zx/1.9-time*.06).g-.5)+(texture2D(noi,w.xz/.7-time*.09).rb-.5)*.4; vec3 m=normalize(vec3(n.x*.5,1.,n.y*.5)); float F=.03+.97*pow(1.-abs(dot(v,m)),5.);
          vec3 sunC=mix(vec3(1.5,1.02,.58),dimS,wet)*sunK,skyC=mix(vec3(.30,.40,.60),dimA,wet); float day=under.x>.5?.35:1.; vec3 c=vec3(.035,.15,.16)*(sunC*.4+skyC)*day+(skyC*.8+sunC*.25*smoothstep(.15,.4,n.x))*F*day; gl_FragColor=vec4(c,.70+.3*F);${END}` })); pool.renderOrder = 1.6; pool.visible = false;
      for (const m of [bits, specks, beams, pool]) m.frustumCulled = false; scene.add(specks, beams); world.W.add(bits, pool); this.meshes = [bits, specks, beams, pool]; this.sea.dry.w = 99; this.sea.skirt.w = 0;
    }
    add(kind, p, v, size, a, life, grow = 0) { const o = this.L[this.k]; this.k = (this.k + 1) % this.N; o.kind = kind; o.t = 0; o.p = p; o.v = v; o.s = size; o.a = a; o.life = life; o.grow = grow; o.r = random(); }
    /* how high the sea stands at a place on the map */
    level(x, y) { return this.sea.level(x, y, -this.net.surface(x, y), this.time); }

    /* what the car does to the water, for a slice of time */
    stir(car, dt) {
      const H = car.hull, R = car.R, at = (x, y, z) => [car.p[0] + R[0] * x + R[1] * y + R[2] * z, car.p[1] + R[3] * x + R[4] * y + R[5] * z, car.p[2] + R[6] * x + R[7] * y + R[8] * z], r = random, some = n => floor(n) + (r() < n % 1 ? 1 : 0), floor = Math.floor;
      this.wade *= exp(-dt / 2.5); if (H.sub <= 0) return; const v = hypot(...car.v), wide = car.spec.wid / 2, edge = H.cells.filter(c => c.share > 0 && c.f > .02 && c.f < .98);
      this.wade = max(this.wade, min(1, H.slam / 700 + (H.under < 0 ? v / 14 : 0)));
      /* thrown up all round, along the line where the hull meets the water; harder blows throw it higher */
      const hard = sqrt(min(1, H.slam / 1500)), n = edge.length ? min(46, H.slam * dt * 1.6) : 0; for (let i = some(n); i > 0; i--) { const c = edge[floor(r() * edge.length)], side = c.y > 0 ? 1 : -1, end = r() < .45, x = end ? (r() < .5 ? car.nose : car.tail) : c.x + (r() - .5) * c.dx * 2, y = end ? (r() - .5) * 2 * wide : side * (wide + .1), p = at(x, y, c.z); p[2] = H.surface(car.R, x, y, c.z) + .05;
        const ox = p[0] - car.p[0], oy = p[1] - car.p[1], l = hypot(ox, oy) || 1, out = (1 + 5 * r()) * (.35 + hard), up = (1.5 + 8.5 * r() ** 1.4) * (.25 + hard); this.add(SPRAY, p, [ox / l * out + car.v[0] * .35, oy / l * out + car.v[1] * .35, up], .12 + r() * .42 * (.4 + hard), .6 + r() * .4, 2.6, .5); }
      /* wheels and bow in shallow water, or pushing along afloat */
      if (v > 1.5 && H.under < 0) for (const c of H.cells) if (c.wheel && c.f > .02 && c.f < 1 && r() < min(1, v / 9) * dt * 50) { const p = at(c.x, c.y, c.z); p[2] = H.surface(car.R, c.x, c.y, c.z); this.add(SPRAY, p, [car.v[0] * .5 + (r() - .5) * v * .3, car.v[1] * .5 + (r() - .5) * v * .3, .6 + v * .22 * r()], .18 + r() * .3, .5, 1.4, .5); }
      /* air on its way out, and the cloud of it that a hard blow drags down */
      const air = H.air * 1000; for (const K of H.tanks) if (K.flow > 0) for (let i = some(min(14, K.flow * 1000 * dt * 6)); i > 0; i--) { const c = K.cells[floor(r() * K.cells.length)], side = r() < .5 ? -1 : 1, p = at(c.x + (r() - .5) * c.dx, side * (wide + .02), c.z + (r() - .3) * c.dz); if (p[2] < H.S0) this.add(BUBBLE, p, [(r() - .5) * .7, (r() - .5) * .7, .5 + r() * .5], .015 + .075 * r() ** 2.2, .9, 9, .25); }
      if (H.slam > 60) for (let i = some(min(22, H.slam * dt * .7)); i > 0; i--) { const p = at(lerp(car.tail, car.nose, r()), (r() - .5) * 2.2 * wide, (r() - .7) * .8); if (p[2] < H.S0) r() < .6 ? this.add(BUBBLE, p, [(r() - .5) * 2 + car.v[0] * .4, (r() - .5) * 2 + car.v[1] * .4, -1.2 * r() - hard * 1.5], .02 + .06 * r(), .8, 7, .2) : this.add(FROTH, p, [(r() - .5) + car.v[0] * .3, (r() - .5) + car.v[1] * .3, -hard * 1.5], .35 + r() * .6, .35, 2.2, 1.1); }
      /* sand lifts where the car settles or slides on the bottom */
      if (H.under > 0) { if (car.scrape > 0 || v > .15) for (const w of car.w) if ((w.Fz > 200 || car.scrape > 0) && r() < min(1, v * .8 + .15) * dt * 26) this.add(SAND, [car.p[0] + R[0] * w.x + R[1] * w.y + (r() - .5), car.p[1] + R[3] * w.x + R[4] * w.y + (r() - .5), max(w.g.z, car.p[2] - 1.2) + .15], [car.v[0] * .3 + (r() - .5) * .7, car.v[1] * .3 + (r() - .5) * .7, .25 + r() * .35], .6 + r() * .6, .42, 6, 1.6); }
    }
    move(dt) {
      let live = 0; const { P, D, L } = this; for (let i = 0; i < this.N; i++) { const o = L[i]; if (o.t >= o.life) { D[i * 4 + 1] = 0; continue; } o.t += dt; const f = min(1, o.t / o.life), v = o.v, p = o.p, k = o.kind; live++;
        if (k === SPRAY) { v[2] -= G * dt; const q = 1 - dt * .5; v[0] *= q; v[1] *= q; if (p[2] < this.z0 - .5 && v[2] < 0) o.t = o.life; }
        else { const q = exp(-dt * (k === BUBBLE ? 2.2 : 1.4)); v[0] *= q; v[1] *= q; v[2] += ((k === BUBBLE ? .35 + 2.6 * sqrt(o.s) : k === FROTH ? .45 : -.02) - v[2]) * (1 - q); if (k === BUBBLE) { v[0] += (random() - .5) * dt * 5; v[1] += (random() - .5) * dt * 5; } if (k !== SAND && p[2] > this.z0 - .08) { o.life = min(o.life, o.t + .12); v[2] = 0; } }
        for (let j = 0; j < 3; j++) p[j] += v[j] * dt; P.set(p, i * 3); D[i * 4] = o.s * (1 + o.grow * (k === SAND || k === FROTH ? sqrt(f) : f) * (k === SPRAY ? 2.4 : 1)); D[i * 4 + 1] = o.a * min(1, o.t * (k === SAND ? 3 : 30)) * (k === BUBBLE ? min(1, (1 - f) * 8) : 1 - f); D[i * 4 + 2] = k; D[i * 4 + 3] = o.r; }
      this.live = live; for (const a of this.sheets) a.needsUpdate = true;
    }

    /* once a picture. o: camera, car, its drawn model, seconds, is the eye in the car, the weather, the lens of the camera, height of the picture in pixels */
    tick({ camera, car, group, dt, inside, eyeZ, climate, lens, tall, moving }) {
      const c = camera.position, O = this.O, H = car.hull, A = Nature.AIRU, U = this.world.U; this.time = U.time.value; this.h.value = tall / (2 * Math.tan(camera.fov * PI / 360));
      const near = c.y < 5, x = c.x + O[0], y = O[1] - c.z, s = near ? this.level(x, y) : 0, eye = near && c.y < s, S = this.sea; this.z0 = H.sub > 0 && H.S0 !== null ? H.S0 : s;
      if (moving) this.stir(car, dt); if (this.live || H.sub > 0) this.move(dt); this.bits.visible = this.live > 0 || this.frames < 4;
      /* the eye goes under or comes up: water runs over it */
      if (eye !== this.eye) { this.eye = eye; this.film = eye ? .7 : 1; this.on.value = 0; } if (!inside && !eye && H.slam > 300 && c.y < s + 3.5) this.film = max(this.film, min(.8, H.slam / 1600)); this.film *= exp(-dt * (eye ? 3.2 : 1.7)); if (this.film < .01) this.film = 0;
      const cab = H.cabin, full = H.flood > .97 || H.sub <= 0, soaked = inside && H.sub > 0 && (H.flood > .97 || cab.level > car.p[2] + eyeZ);
      lens.x = eye && (!inside || soaked) || soaked ? this.calm : 0; lens.y = inside && !soaked ? 0 : this.film * this.calm; lens.z = this.time % 628; this.under = eye ? 1 : soaked ? .8 : 0;
      const p = climate.p; A.under.value.set(eye ? 1 : inside && H.sub > 0 ? .3 : 0, s, this.time % 1000, lerp(1, clamp(A.dimA.value.y * 1.2 + .2, .3, 1), p.cover) * lerp(.55, 1, A.wx.value.z)); this.on.value += ((eye ? 1 : 0) - this.on.value) * (1 - exp(-dt * 2)); if (!eye) this.on.value = 0;
      this.clear.value = (1 - p.cover * .9) * A.wx.value.z; const warm = this.frames++ < 4; this.beams.visible = eye && this.clear.value > .05 || warm; this.specks.visible = eye || warm;
      /* the car in the surface, and the water in the car */
      if (H.sub > 0) { group.updateWorldMatrix(true, false); S.hull.copy(group.matrixWorld).invert(); const cg = car.spec.cg, f = cab.cells, x0 = min(...f.map(q => q.x - q.dx / 2)), x1 = max(...f.map(q => q.x + q.dx / 2)); if (group !== this.of) this.fit(group); S.dry.set(x0, x1 + .25, .04, full ? 99 : FLOOR - cg); S.skirt.set(car.tail + .12, car.nose - .12, car.spec.wid / 2 - .10, H.under < .3 ? max(this.wade, .10) : this.wade); this.box.value.set(x0 - .1, x1 + .35, .05, FLOOR - cg); } else { S.dry.w = 99; S.skirt.w = this.wade = 0; }
      this.pool.visible = H.sub > 0 && !full && cab.level > -1e8 || warm; if (cab.level > -1e8) this.pool.position.set(car.p[0], car.p[1], cab.level);
    }
    /* Measure the painted body from the side: how far out it reaches at each place along it and each height. The sea is cut away, and the water in the cabin shown, only within that, however the car lies. */
    fit(group /*: Object3D */) {
      this.of = group; const parts = []; for (const o of group.children) { const g = o.geometry; if (g && g.attributes.near !== undefined) parts.push(g); } if (!parts.length) return; const G = parts[0]; G.computeBoundingBox(); const bounds = G.boundingBox; if (!bounds) return;      // the body and its windows
      const W = 128, H = 48, M = new Uint8Array(W * H), { min: a, max: b } = bounds, sx = (b.x - a.x) / W, sz = (b.z - a.z) / H;
      for (const part of parts) { const spot = part.getAttribute('position'), index = part.index; if (!spot || !index) continue; const P = spot.array, I = index.array; for (let t = 0; t < I.length; t += 3) {
        const [i, j, k] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3]; if (P[i + 1] < 0 || P[j + 1] < 0 || P[k + 1] < 0) continue; const X = [i, j, k].map(q => (P[q] - a.x) / sx - .5), Z = [i, j, k].map(q => (P[q + 2] - a.z) / sz - .5), d = (Z[1] - Z[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Z[0] - Z[2]); if (abs(d) < 1e-9) continue;
        for (let x = max(0, Math.ceil(min(...X))); x <= min(W - 1, max(...X)); x++) for (let z = max(0, Math.ceil(min(...Z))); z <= min(H - 1, max(...Z)); z++) { const l = ((Z[1] - Z[2]) * (x - X[2]) + (X[2] - X[1]) * (z - Z[2])) / d, m = ((Z[2] - Z[0]) * (x - X[2]) + (X[0] - X[2]) * (z - Z[2])) / d; if (l < -.001 || m < -.001 || l + m > 1.001) continue; M[z * W + x] = max(M[z * W + x], min(255, (l * P[i + 1] + m * P[j + 1] + (1 - l - m) * P[k + 1]) / 1.5 * 255)); }
      } }
      for (let x = 0; x < W; x++) M[x] = M[(H - 1) * W + x] = 0; for (let z = 0; z < H; z++) M[z * W] = M[z * W + W - 1] = 0;          // nothing outside it
      const old = this.sea.shape.value; if (old) old.dispose(); const T = this.sea.shape.value = new THREE.DataTexture(M, W, H, THREE.RedFormat); T.minFilter = T.magFilter = THREE.LinearFilter; T.unpackAlignment = 1; T.needsUpdate = true; this.sea.span.value.set(a.x, b.x - a.x, a.z, b.z - a.z);
    }
    dispose() { const old = this.sea.shape.value; if (old) old.dispose(); this.sea.shape.value = null; Nature.AIRU.under.value.x = 0; for (const m of this.meshes) { m.geometry.dispose(); m.material.dispose(); } }
  }
  window.Dive = Dive;
})();
