/* Motion blur. A picture is not one instant: an eye or a camera gathers light for a while, and in that time whatever moves draws a streak. The game draws one instant, so this file
   works out how far each point of the picture moved since the last one, and smears it along that way. Nothing here depends on a speed of its own: what stands still in the picture stays
   sharp, and the length of each streak is the distance that the physics moved the car, the camera or the wheel.
   In two parts, because a road under the camera moves too far in one picture for the first to look clean:
   1. The whole picture, from how far away each point is. Four steps: how each point moves; the most that anything moves in each square of 32 pixels; the same with the squares around it; and
      the smear itself, SEEN, which nature.js does where it puts the picture on the page. A nearer thing that stands still is never smeared over (after McGuire and others, 2012).
      The spokes of a wheel smear round within the wheel and touch nothing else.
   2. The pictures on the ground close by, in wear.js and ground.js. They read DRIFT, how far the eye moved, and average their stones and turf along it.
   The driver's own car stands still, because the eye goes with it, but its wheels turn. Test: node test/blur.js */
(function () {
  const { min, max, ceil } = Math, SQ = 16, CARS = 6, LONG = 1 / 30;        // SQ: side of a square, in points of half the picture's sharpness. LONG: the longest time gathered, in seconds
  /* DRIFT: x, y, z: how far the eye moved while the light was gathered. w: how far off the ground still needs smearing by itself */
  const DRIFT = { value: new THREE.Vector4(0, 0, 0, 0) };
  /** const none: () => Texture | Null */
  const none = () => null;
  const U = { mvV: { value: none() }, mvN: { value: none() }, mvS: { value: new THREE.Vector3(1, 1, 0) } };     // mvS: the picture's size, and a number that changes with each picture, so that the grain of the smear evens out, or 0 if there is nothing to smear
  /* seen(t, u): the picture t at u, smeared. Light adds up as light, so the colours are squared first */
  const SEEN = taps => `uniform sampler2D mvV,mvN;uniform vec3 mvS;
    vec3 seen(sampler2D t,vec2 u){ vec3 c0=texture2D(t,u).rgb; if(mvS.z<.5)return c0; float j=fract(52.9829*fract(dot(gl_FragCoord.xy+5.588*mvS.z,vec2(.06711,.00584))))-.5;
      vec2 n=texture2D(mvN,u+vec2(j,fract(j*7.31)-.5)*12./mvS.xy).xy; float ln=length(n); vec4 x=texture2D(mvV,u); float lo=length(x.xy); if(max(ln,lo)<.6)return c0; bool rim=x.w<.5; float lx=max(lo,.5),w=1./lx*.6; vec3 s=c0*c0*w;
      for(int i=0;i<${taps};i++){ bool self=rim||lo>.6&&(ln<.6||(i/2)*2==i); float k=(float(i)+.5+j*.95)/${taps}.*2.-1.,d=abs(k)*(self?lo:ln); vec2 p=u+(self?x.xy:n)*k/mvS.xy; if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)continue; vec4 y=texture2D(mvV,p); if(rim!=(y.w<.5))continue; float ly=max(length(y.xy),.5); if(lo<.6&&ly<.6)continue; float e=.04*min(x.z,y.z)+.03,front=clamp(1.-(y.z-x.z)/e,0.,1.),back=clamp(1.-(x.z-y.z)/e,0.,1.);
        float a=(front*clamp(1.-d/ly,0.,1.)/ly+(lo<.6?0.:back*clamp(1.-d/lx,0.,1.)/lx+(1.-smoothstep(.95*ly,1.05*ly,d))*(1.-smoothstep(.95*lx,1.05*lx,d))*2./max(lx,ly)))*${(12 / taps).toFixed(2)}; vec3 c=texture2D(t,p).rgb; s+=c*c*a; w+=a; }
      return sqrt(s/w); }`;
  /* How far each point moved, in pixels to either side, and how far away it is. Everything is measured from the eye, so that no number gets large. */
  const FLOW = `uniform highp sampler2D z;uniform mat4 inv,was;uniform mat3 turn;uniform vec3 go;uniform vec2 px;uniform float most;uniform int n;uniform mat4 toCar[${CARS}],then[${CARS}];uniform vec4 box[${CARS}],foot[${CARS}],hub[${CARS * 4}],tyre[${CARS * 4}];varying vec2 u;
    void main(){ float d=1.; for(int i=0;i<4;i++){ vec2 e=vec2(i<2?-.25:.25,(i/2)*2==i?-.25:.25)/px; d=min(d,min(texture2D(z,u+e).r,texture2D(z,u+e*2.6).r)); }                        // the nearest of what lies here, so that the edge of a near thing always counts as that thing
      float rim=1.; vec4 h=inv*vec4(vec3(u,d)*2.-1.,1.); vec3 q=h.xyz/h.w,r=turn*q,o=d>=1.?r:r+go; bool still=false;
      for(int i=0;i<${CARS};i++){ if(i>=n)break; vec3 p=(toCar[i]*vec4(r,1.)).xyz; if(abs(p.x)>box[i].x||abs(p.y)>box[i].y||p.z>box[i].z||p.z<foot[i].y)continue;
        bool body=p.z>box[i].w; vec3 b=p;
        for(int k=i*4;k<i*4+4;k++){ vec3 a=p-hub[k].xyz; float c=cos(hub[k].w),s=sin(hub[k].w); a=vec3(c*a.x+s*a.y,c*a.y-s*a.x,a.z); if(abs(a.y)<tyre[k].y&&dot(a.xz,a.xz)<tyre[k].x*tyre[k].x){ vec3 v=vec3(a.z,0.,-a.x)*tyre[k].z; b=p-vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z); body=true; rim=0.; break; } }
        if(!body)continue; if(foot[i].x>.5){ if(b==p)still=true; o=r+(then[i]*vec4(b-p,0.)).xyz; } else o=(then[i]*vec4(b,1.)).xyz; break; }
      vec2 v=vec2(0.); if(!still){ vec4 c=was*vec4(o,1.); if(c.w>.05)v=(u-(c.xy/c.w*.5+.5))*px; } float l=length(v); if(l>most)v*=most/l; gl_FragColor=vec4(v,min(-q.z,60000.),rim); }`;
  const LARGEST = `uniform sampler2D t;uniform vec2 p;varying vec2 u;void main(){ vec2 b=vec2(0.); float m=0.; vec2 o=floor(gl_FragCoord.xy)*${SQ}.; for(int j=0;j<8;j++)for(int i=0;i<8;i++){ vec4 w=texture2D(t,(o+vec2(float(i),float(j))*2.+1.)*p); vec2 v=w.xy; float l=dot(v,v)*w.w; if(l>m){m=l;b=v;} } gl_FragColor=vec4(b,0.,1.); }`;
  const AROUND = 'uniform sampler2D t;uniform vec2 p;varying vec2 u;void main(){ vec2 b=vec2(0.); float m=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 v=texture2D(t,u+vec2(float(i),float(j))*p).xy; float l=dot(v,v); if(l>m){m=l;b=v;} } gl_FragColor=vec4(b,0.,1.); }';

  /** type Moving = { group: Object3D, own: Boolean, spec: Spec, w: Wheel[] } */
  class Blur {
    /** function (renderer: Renderer) => Undefined */
    constructor(renderer) {
      this.r = renderer; this.on = true; this.live = false; this.time = 0; this.turn = 0; this.eye = new THREE.Vector3(); this.base = new THREE.Vector3(); this.at = new THREE.Vector3(); this.rot = new THREE.Matrix4(); this.fresh = true; this.pan = false; this.k = 0; this.list = []; this.old = new Map();
      this.go = new THREE.Vector3(); this.shift = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.bufs = null; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const page = new THREE.PlaneGeometry(2, 2), many = (n, f) => Array.from({ length: n }, f);
      const step = (fragmentShader, uniforms) => { const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader }), s = new THREE.Mesh(page, m), sc = new THREE.Scene(); s.frustumCulled = false; sc.add(s); return { U: uniforms, run: to => { renderer.setRenderTarget(to); renderer.render(sc, this.cam); } }; };
      const M4 = () => new THREE.Matrix4(), V4 = () => new THREE.Vector4();
      this.flow = step(FLOW, { z: { value: none() }, inv: { value: M4() }, was: { value: M4() }, turn: { value: new THREE.Matrix3() }, go: { value: this.go }, px: { value: new THREE.Vector2() }, most: { value: 30 }, n: { value: 0 }, toCar: { value: many(CARS, M4) }, then: { value: many(CARS, M4) }, box: { value: many(CARS, V4) }, foot: { value: many(CARS, V4) }, hub: { value: many(CARS * 4, V4) }, tyre: { value: many(CARS * 4, V4) } });
      this.largest = step(LARGEST, { t: { value: none() }, p: { value: new THREE.Vector2() } }); this.around = step(AROUND, { t: { value: none() }, p: { value: new THREE.Vector2() } });
    }
    /* after a jump in place or time there is nothing to compare with */
    cut() { this.fresh = true; }
    /* Before a picture is drawn: how far the eye has come since the last. W: what the world hangs in, which moves when the endless roads shift their origin. cars: the driver's own first.
       whole: smear the whole picture and not only the ground. pan: the camera turns to follow the car, as beside the track. In the other views the driver's gaze holds the distance still. */
    begin({ camera, W, cars, dt, on, whole, pan }) {
      const now = camera.position, s = this.shift.copy(W.position).sub(this.base), own = cars[0].group.position, first = this.fresh || !on || dt <= 0; this.base.copy(W.position); this.eye.add(s); this.go.copy(now).sub(this.eye);
      const went = own.distanceTo(this.at), hop = this.go.length() > went * 1.3 + .6; this.at.copy(own); this.eye.copy(now); this.time = this.time && dt > 0 ? this.time + (dt - this.time) * .1 : dt; this.k = first || hop ? 0 : min(this.time, LONG) / dt; this.go.multiplyScalar(this.k); this.fresh = !on; this.list = cars; this.pan = pan; this.live = on && whole && this.k > 0;
      DRIFT.value.set(this.go.x, this.go.y, this.go.z, on && this.go.length() > .02 ? whole ? 8 : 18 : 0); if (!on) this.old.clear();
    }
    size(w, h) {
      const B = this.bufs; if (B && B.w === w && B.h === h) return B; if (B) for (const t of [B.v, B.a, B.b]) t.dispose(); const a = max(1, ceil(w / 2)), b = max(1, ceil(h / 2)), t = (x, y) => new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      return this.bufs = { w, h, v: t(a, b), a: t(ceil(a / SQ), ceil(b / SQ)), b: t(ceil(a / SQ), ceil(b / SQ)) };
    }
    /* After it is drawn: work out what moved. frame: the picture, with its depths */
    end(frame, camera) {
      const F = this.flow.U, eye = camera.position, k = this.k, live = this.live; this.live = false; U.mvS.value.z = 0; let n = 0;
      if (this.fresh) { this.rot.extractRotation(camera.matrixWorld); return; }
      for (const c of this.list) {
        const g = c.group, now = g.matrixWorld, had = this.old.get(g), near = c.own || eye.distanceTo(g.position) < 90; if (live && near && n < CARS && (had || c.own)) {
          F.toCar.value[n].copy(now).setPosition(this.at2(now, eye)).invert(); const then = F.then.value[n]; then.copy(now).setPosition(this.at2(now, eye));
          /* where the car was, seen from where the eye was, scaled to the time gathered */
          if (!c.own && had) { const A = then.elements, O = had.m.elements; for (let i = 0; i < 12; i++) A[i] += (O[i] - A[i]) * k; A[12] += (O[12] + (this.base.x - had.x) - now.elements[12]) * k + this.go.x; A[13] += (O[13] - now.elements[13]) * k + this.go.y; A[14] += (O[14] + (this.base.z - had.z) - now.elements[14]) * k + this.go.z; }
          const s = c.spec, low = min(...c.w.map((w, i) => w.hub + w.c - (i < 2 ? s.tyre.F : s.tyre.Rr).R)); F.box.value[n].set(s.len / 2 + .45, s.wid / 2 + .22, s.hgt - s.cg + .2, low + .10); F.foot.value[n].set(c.own ? 1 : 0, low - .01, 0, 0);
          c.w.forEach((w, i) => { const t = i < 2 ? s.tyre.F : s.tyre.Rr; F.hub.value[n * 4 + i].set(w.x, w.y, w.hub + w.c, w.delta); F.tyre.value[n * 4 + i].set(t.R + .004, t.w * .56, max(-1.2, min(1.2, w.om * this.time)), 0); }); n++;
        }
        const keep = had || { m: new THREE.Matrix4(), x: 0, z: 0 }; keep.m.copy(now); keep.x = this.base.x; keep.z = this.base.z; if (!had) this.old.set(g, keep);
      }
      if (this.old.size > 12) this.old.clear();
      if (live) {
        const B = this.size(frame.width, frame.height), r = this.r, ac = r.autoClear; r.autoClear = false; F.n.value = n; F.z.value = frame.depthTexture; F.inv.value.copy(camera.projectionMatrixInverse); F.turn.value.setFromMatrix4(camera.matrixWorld); this.m.extractRotation(camera.matrixWorld); if (this.pan) this.m.copy(this.rot); this.m.transpose(); F.was.value.multiplyMatrices(camera.projectionMatrix, this.m);
        F.px.value.set(B.w / 2, B.h / 2); this.flow.run(B.v); this.largest.U.t.value = B.v.texture; this.largest.U.p.value.set(1 / B.v.width, 1 / B.v.height); this.largest.run(B.a); this.around.U.t.value = B.a.texture; this.around.U.p.value.set(1 / B.a.width, 1 / B.a.height); this.around.run(B.b);
        U.mvV.value = B.v.texture; U.mvN.value = B.b.texture; this.turn = this.turn % 63 + 1; U.mvS.value.set(B.w, B.h, this.turn); r.setRenderTarget(null); r.autoClear = ac;
      }
      this.rot.extractRotation(camera.matrixWorld);
    }
    /* a place of the world, measured from the eye */
    at2(m, eye) { const e = m.elements; return this.shift.set(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z); }
  }
  window.Blur = Object.assign(Blur, { DRIFT, U, SEEN });
})();
