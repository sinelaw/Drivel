/* The force field of easy mode, as it looks: a glowing wall along each edge of the road. A blue tint under the glow keeps it visible in bright sun. It is drawn where easy.js lets it push, and flares up where the car touches it. */
(function () {
  const { hypot, max, min, abs, exp } = Math, HIGH = 1.7, FAR = 240, STEP = 60, MOST = 3000;                 // metres high, how far it is drawn, how far the car goes before it is laid out again, and nodes at most
  class Field {
    constructor(W, time) {
      this.home = W; this.at = [1e9, 1e9]; this.level = 0; this.P = new Float32Array(MOST * 6); this.S = new Float32Array(MOST * 4); this.I = new Uint16Array(MOST * 6); const g = this.g = new THREE.BufferGeometry(); this.pa = new THREE.BufferAttribute(this.P, 3); this.sa = new THREE.BufferAttribute(this.S, 2); this.ia = new THREE.BufferAttribute(this.I, 1); g.setAttribute('position', this.pa); g.setAttribute('at', this.sa); g.setIndex(this.ia); g.setDrawRange(0, 0);
      const U = this.U = { time, level: { value: 0 }, push: { value: 0 }, car: { value: new THREE.Vector3() }, hit: { value: new THREE.Vector3() } };
      /* at: metres along the wall and up it. A net of hexagons, light running along it, a bright foot, and more of all that near the car */
      const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: 'attribute vec2 at;varying vec2 a;varying vec3 q;varying float d;void main(){a=at;q=position;vec4 e=modelViewMatrix*vec4(position,1.);d=length(e.xyz);gl_Position=projectionMatrix*e;}',
        fragmentShader: `uniform float time,level,push;uniform vec3 car,hit;varying vec2 a;varying vec3 q;varying float d;
          float hex(vec2 p){ p.x*=1.1547; p.y+=mod(floor(p.x),2.)*.5; p=abs(fract(p)-.5); return abs(max(p.x*1.5+p.y,p.y*2.)-1.); }
          void main(){ float up=a.y/${HIGH.toFixed(1)},near=exp(-dot(q-car,q-car)/90.),w=clamp(d*.012,.05,1.),net=(1.-smoothstep(0.,w+.03,hex(a*2.2)))*(1.-smoothstep(30.,70.,d));
            float run=pow(.5+.5*sin(a.x*.32-time*2.6),6.),foot=exp(-a.y*9.),r=length(q-hit),wave=push*(exp(-r*r*.5)*1.6+exp(-abs(r-(1.-push)*7.)*2.5)*.8);
            float fade=level*(1.-smoothstep(${(FAR * 0.55).toFixed(1)},${(FAR * 0.95).toFixed(1)},d))*smoothstep(.4,2.2,d),top=pow(1.-up,.7),rim=exp(-abs(a.y-${(HIGH - 0.06).toFixed(2)})*30.);
            float s=(.16+.16*run+net*(.65+.9*near)+near*.12+wave*(.5+net))*top+foot*(1.1+.5*run)+rim*(.45+.4*run);
            vec3 c=mix(vec3(.02,.34,1.),vec3(.35,.92,1.),clamp(s*.7,0.,1.))*s*1.5; gl_FragColor=vec4(c*fade,clamp((.30+net*.25)*top+foot*.5+rim*.3+wave*.2,0.,.8)*fade); }` });
      const o = this.mesh = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 5; o.userData.moves = true; W.add(o);
    }
    /* Lays the walls out along the roads around the car. easy: knows where the edge of the road is */
    lay(T, easy, x0, y0) {
      this.at = [x0, y0]; this.mesh.position.set(x0, y0, 0); const net = T.net, L = Track.spot(), { P, S, I } = this, GAP = window.Easy.GAP; let n = 0, k = 0;
      /* one side of a stretch of road, from node a to b. Inside a junction one road's edge lies on the other's tarmac, and no wall stands there */
      const side = (a, b, q, at, round) => {
        let on = false, s = a * T.ds; for (let j = a; j <= b && n < MOST; j++) {
          const i = at(j), o = easy.shift(i), w = (round ? window.Easy.LANE : T.hw[i]) + GAP, d = q * w - (round ? o : 0), x = T.x[i] - T.ty[i] * d, y = T.y[i] + T.tx[i] * d; if (hypot(x - x0, y - y0) > FAR || round && !o || !easy.stands(i) || easy.room(x, y, 14, L) > -GAP + 0.2) { on = false; continue; }
          s = j * T.ds; const z = net ? net.surface(x, y) : T.height(i, 0, d); for (let v = 0; v < 2; v++) { const p = n * 6 + v * 3; P[p] = x - x0; P[p + 1] = y - y0; P[p + 2] = z - 0.05 + v * HIGH; S[n * 4 + v * 2] = s; S[n * 4 + v * 2 + 1] = v * HIGH; }
          if (on) { const c = n * 2; I[k++] = c - 2; I[k++] = c; I[k++] = c - 1; I[k++] = c - 1; I[k++] = c; I[k++] = c + 1; } n++; on = true;
        }
      };
      if (net) { for (const r of net.runs) { const [a, b, c, d] = r.box; if (x0 < a - FAR || x0 > c + FAR || y0 < b - FAR || y0 > d + FAR) continue; for (const q of [1, -1]) side(r.i0, r.i1, q, j => j, false); } }
      else { const N = T.N; for (const q of [1, -1]) for (const round of T.ring && T.ring.big ? [false, true] : [false]) side(0, N, q, j => j % N, round); }
      this.pa.needsUpdate = this.sa.needsUpdate = this.ia.needsUpdate = true; this.g.setDrawRange(0, k);
    }
    /* Every picture. on: whether it stands now; it comes and goes softly */
    tick(T, easy, car, on, dt) {
      const l = this.level = on ? min(1, this.level + dt * 1.6) : max(0, this.level - dt * 2.5), U = this.U; this.mesh.visible = l > 0; if (!l) { this.at = [1e9, 1e9]; return; }
      const p = car.p; if (hypot(p[0] - this.at[0], p[1] - this.at[1]) > STEP) this.lay(T, easy, p[0], p[1]); const [x, y] = this.at; U.level.value = l; U.push.value = easy.push; U.car.value.set(p[0] - x, p[1] - y, p[2]); U.hit.value.set(easy.hitAt[0] - x, easy.hitAt[1] - y, p[2]);
    }
  }
  window.Field = Field;
})();
