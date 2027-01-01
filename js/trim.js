/* What the inside of a car is made of: finishes, shapes, and the light in the cabin.
   The light is worked out from the shapes. Once, when a cabin is built, the graphics chip looks at it from many sides and notes for every corner how much sky it sees and how closely other parts stand round it. That gives soft shade in recesses and under edges.
   The sunshine is a picture of the cabin seen from the sun, drawn anew as the car turns, so pillars, wheel and mirrors throw their shadows across the dashboard. */
(function () {
  const { sin, cos, PI, min, max, abs, sqrt, floor, hypot, sign } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const flat = ([x, y, z]) => new THREE.Vector3(x, y, z), part = (g, name) => { const a = g.attributes[name]; if (!a) throw new Error(`a shape without ${name}`); return a; };
  /* finish: [colour, rough, metallic, weave, glow]. Weaves: 0 none, 1 leather grain, 2 cloth or suede, 3 carbon fibre, 4 wood, 5 brushed metal, 6 punched holes, 7 lacquered paint. 3, 4 and 7 lie under a clear coat */
  const hide = c => [c, .47, 0, 1, 0], vinyl = c => [c, .56, 0, 1, 0], suede = c => [c, .96, 0, 2, 0], cloth = suede, paint = c => [c, .34, 0, 7, 0], plain = (c, r = .55) => [c, r, 0, 0, 0], CARPET = [0x1d1e21, 1, 0, 2, 0], CHROME = [0xe6e8ea, .11, 1, 0, 0], ALU = [0xc0c4c7, .25, .95, 0, 0], STEEL = [0x8b8f93, .42, .9, 5, 0], CARBON = [0x34373b, .22, .1, 3, 0], WOOD = [0x5a2410, .42, 0, 4, 0], BLACK = [0x17181b, .60, 0, 1, 0], GLOSS = [0x0a0b0c, .12, 0, 0, 0], RUBBER = [0x0d0e10, .85, 0, 0, 0], DARK = [0x040405, 1, 0, 0, 0], HOLES = [0x232529, .7, 0, 6, 0], lamp = (c, k = 1) => [c, .4, 0, 0, k];
  const F = { hide, vinyl, suede, cloth, paint, plain, CARPET, CHROME, ALU, STEEL, CARBON, WOOD, BLACK, GLOSS, RUBBER, DARK, HOLES, lamp };

  /* a small picture of heights: leather grain in red, woven cloth in green and long streaks in blue, laid on by the shader at different sizes */
  let tile /*: Texture | Null */ = null; const weave = () => {
    const had = tile; if (had) return had; const N = 256, G = 20, { c, g } = Nature.paper(N, N), im = g.createImageData(N, N); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, pts = Array.from({ length: G * G }, () => [r(), r()]), streak = Array.from({ length: N }, () => r()), W = N / G;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let a = 1e9, b = 1e9; const cx = floor(x / W), cy = floor(y / W); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const p = pts[(cy + j + G) % G * G + (cx + i + G) % G], d = hypot(x - (cx + i + p[0]) * W, y - (cy + j + p[1]) * W); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const k = (y * N + x) * 4, e = clamp((b - a) / (W * .45), 0, 1), u = x / N * 32, v = y / N * 32, up = (floor(u) + floor(v)) % 2, t = up ? sin(PI * (v % 1)) * .7 + .3 * sin(PI * (u % 1)) : sin(PI * (u % 1)) * .7 + .3 * sin(PI * (v % 1));
      im.data[k] = 255 * (e * (2 - e) * .92 + r() * .08); im.data[k + 1] = 255 * clamp(t * .8 + r() * .2, 0, 1); im.data[k + 2] = 255 * clamp(streak[y] * .6 + streak[(y + 1) % N] * .25 + r() * .15, 0, 1); im.data[k + 3] = 255;
    }
    g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; tile = t; return t;
  };

  /* a smooth curve through points, n pieces between two of them */
  const curve = (P, n) => { const m = P.length, out = []; if (m < 2) return P; for (let i = 0; i < m - 1; i++) { const a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(m - 1, i + 2)], len = (p, q) => sqrt(hypot(...p.map((x, k) => x - q[k])) + 1e-9), t1 = len(b, a), t2 = len(c, b), t3 = len(d, c); for (let k = 0; k < n; k++) { const t = k / n; out.push(b.map((_, j) => { const m1 = i === 0 ? c[j] - b[j] : t2 * ((b[j] - a[j]) / t1 - (c[j] - a[j]) / (t1 + t2)) + c[j] - b[j], m2 = i === m - 2 ? c[j] - b[j] : t2 * ((d[j] - c[j]) / t3 - (d[j] - b[j]) / (t2 + t3)) + c[j] - b[j], a2 = 2 * (b[j] - c[j]) + m1 + m2, a3 = -3 * (b[j] - c[j]) - 2 * m1 - m2; return ((a2 * t + a3) * t + m1) * t + b[j]; })); } } out.push(P[m - 1]); return out; };
  /* outlines, against the clock: a box with round corners, a circle, and a free shape whose corners [x, y, r] are rounded by r */
  const corners = (P, n = 5) => { const out = [], m = P.length; for (let i = 0; i < m; i++) { const p = P[i], a = P[(i + m - 1) % m], b = P[(i + 1) % m], la = hypot(a[0] - p[0], a[1] - p[1]), lb = hypot(b[0] - p[0], b[1] - p[1]), r = min(p[2] || 0, la * .48, lb * .48); if (r < 1e-5) { out.push([p[0], p[1]]); continue; } const s = [p[0] + (a[0] - p[0]) / la * r, p[1] + (a[1] - p[1]) / la * r], e = [p[0] + (b[0] - p[0]) / lb * r, p[1] + (b[1] - p[1]) / lb * r]; for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t, w = 1.17; const A = u * u, B = 2 * u * t * w * .8, C = t * t, S = A + B + C; out.push([(A * s[0] + B * p[0] + C * e[0]) / S, (A * s[1] + B * p[1] + C * e[1]) / S]); } } return out; };
  const box = (w, h, r = .003, x = 0, y = 0) => corners([[x - w / 2, y - h / 2, r], [x + w / 2, y - h / 2, r], [x + w / 2, y + h / 2, r], [x - w / 2, y + h / 2, r]]), round = (r, n = 32, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + r * cos(i / n * 2 * PI), y + r * sin(i / n * 2 * PI)]);

  /* A pile of parts that becomes one mesh. v turns [d, y, z] into the car's own axes. */
  class Parts {
    v /*: (Number[]) => Vector3 */ = flat;
    constructor(v) { this.v = v; this.P = []; this.N = []; this.C = []; this.F = []; this.I = []; this.c = new THREE.Color(); }
    /** method add(g: BufferGeometry, m: Matrix4 | Null, mat: Number[]) => Parts */
    add(g, m, mat) {
      if (m) g.applyMatrix4(m); const p = part(g, 'position').array, n = part(g, 'normal').array, { index } = g, o = this.P.length / 3, k = p.length / 3, { c } = this; c.set(mat[0]); if (mat[3] === 1 || mat[3] === 2) c.addScalar(.004); for (let i = 0; i < p.length; i++) { this.P.push(p[i]); this.N.push(n[i]); } for (let i = 0; i < k; i++) { this.C.push(c.r, c.g, c.b); this.F.push(mat[1], mat[2], mat[3], mat[4]); }
      if (index) for (const i of index.array) this.I.push(o + i); else for (let i = 0; i < k; i++) this.I.push(o + i); g.dispose(); return this;
    }
    /* a sheet through rows of points */
    sheet(G, mat) { const g = new THREE.BufferGeometry(), P = [], I = [], w = G[0].length; for (const r of G) for (const q of r) { const a = this.v(q); P.push(a.x, a.y, a.z); } for (let i = 0; i < G.length - 1; i++) for (let j = 0; j < w - 1; j++) { const k = i * w + j; I.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, null, mat); }
    /* a block with rounded edges. size: [front to back, across, high]; turn: tilt back (radians), turn left, lean */
    /** method block(p: Number[], size: Number[], mat: Number[], round?: Number, turn?: Number[]) => Parts */
    block(p, [a, b, h], mat, round = .006, [ry, rz, rx] = [0, 0, 0]) {
      const r = min(round, a / 2.01, b / 2.01, h / 2.01), g = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3), P = part(g, 'position').array, N = part(g, 'normal').array, H = [a / 2, b / 2, h / 2]; for (let i = 0; i < P.length; i += 3) { const d = [0, 0, 0]; for (let k = 0; k < 3; k++) { const s = sign(P[i + k]), out = abs(P[i + k]) > .9; P[i + k] = s * (H[k] - r); d[k] = out ? s : 0; } const l = hypot(...d); for (let k = 0; k < 3; k++) { P[i + k] += d[k] / l * r; N[i + k] = d[k] / l; } }
      return this.add(g, new THREE.Matrix4().compose(this.v(p), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZYX')), new THREE.Vector3(1, 1, 1)), mat);
    }
    /* a soft pad: a ball squared off by e below 1 */
    /** method pad(p: Number[], size: Number[], mat: Number[], e?: Number, turn?: Number[]) => Parts */
    pad(p, [a, b, h], mat, e = .5, [ry, rz, rx] = [0, 0, 0]) { const g = new THREE.SphereGeometry(1, 20, 12), P = part(g, 'position').array, f = v => sign(v) * abs(v) ** e; for (let i = 0; i < P.length; i++) P[i] = f(P[i]); g.scale(a / 2, b / 2, h / 2); g.computeVertexNormals(); return this.add(g, new THREE.Matrix4().compose(this.v(p), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZYX')), new THREE.Vector3(1, 1, 1)), mat); }
    /** method bar(p: Number[], q: Number[], r0: Number, mat: Number[], r1?: Number, n?: Number) => Parts */
    bar(p, q, r0, mat, r1 = r0, n = 12) { const A = this.v(p), B = this.v(q), g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), n); return this.add(g, new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()), new THREE.Vector3(1, 1, 1)), mat); }
    /** method tube(pts: Number[][], r: Number, mat: Number[], closed?: Boolean, n?: Number, seg?: Number) => Parts */
    tube(pts, r, mat, closed = false, n = 24, seg = 8) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => this.v(p)), closed), n, r, seg, closed), null, mat); }
    ball(p, r, mat) { return this.add(new THREE.SphereGeometry(r, 16, 10), new THREE.Matrix4().setPosition(this.v(p)), mat); }
    /* turned on a lathe round the z axis of the place q (see at). prof: [radius, height] */
    /** method turned(q: Matrix4, prof: Number[][], mat: Number[], n?: Number) => Parts */
    turned(q, prof, mat, n = 32) { const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), n); g.rotateX(PI / 2); return this.add(g, q, mat); }
    /* ---- shapes that lie on a place q: x to the driver's right, y up, z towards the driver ---- */
    /* A profile drawn along an outline. line: points [x, y], against the clock. prof: rows of [how far out, height]. */
    /** method sweep(q: Matrix4, line: Number[][], prof: Number[][], mat: Number[], cap?: Boolean, open?: Boolean) => Parts */
    sweep(q, line, prof, mat, cap = false, open = false) {
      const n = line.length, P = [], N = [], I = [], out = line.map((p, i) => { const a = open && i === 0 ? p : line[(i + n - 1) % n], b = open && i === n - 1 ? p : line[(i + 1) % n], x = b[1] - a[1], y = a[0] - b[0], l = hypot(x, y) || 1; return [x / l, y / l]; });
      prof.forEach(([o, z], j) => { const a = prof[max(0, j - 1)], b = prof[min(prof.length - 1, j + 1)], du = b[0] - a[0], dz = b[1] - a[1], l = hypot(du, dz) || 1; line.forEach((p, i) => { P.push(p[0] + out[i][0] * o, p[1] + out[i][1] * o, z); N.push(out[i][0] * dz / l, out[i][1] * dz / l, -du / l); }); });
      for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < (open ? n - 1 : n); i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
      if (cap) { const [o, z] = prof[prof.length - 1], b = P.length / 3, ring = line.map((p, i) => new THREE.Vector2(p[0] + out[i][0] * o, p[1] + out[i][1] * o)); for (const p of ring) { P.push(p.x, p.y, z); N.push(0, 0, 1); } for (const t of THREE.ShapeUtils.triangulateShape(ring, [])) I.push(b + t[0], b + t[1], b + t[2]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return this.add(g, q, mat);
    }
    /* a shell drawn out behind an outline on a place q. secs: rows of [height, size across, size up, shift across, shift up] */
    /** method pod(q: Matrix4, line: Number[][], secs: Number[][], mat: Number[], n?: Number) => Parts */
    pod(q, line, secs, mat, n = 4) { const p = new Parts(flat), L = [...line, line[0]]; p.sheet(curve(secs, n).map(([z, sx, sy, dx, dy]) => L.map(([x, y]) => [x * sx + dx, y * sy + dy, z])), mat); return this.join(p, q); }
    /* a limb through [d, y, z, half its breadth, half its thickness], an oval all along */
    /** method limb(S: Number[][], mat: Number[], n?: Number, seg?: Number) => Parts */
    limb(S, mat, n = 6, seg = 20) {
      const c = curve(S, n), V = c.map(p => this.v(p)), p = new Parts(flat), rows = V.map((o, i) => { const t = V[min(V.length - 1, i + 1)].clone().sub(V[max(0, i - 1)]).normalize(), u = new THREE.Vector3(1, 0, 0).addScaledVector(t, -t.x).normalize(), w = t.clone().cross(u), [, , , a, b] = c[i]; return Array.from({ length: seg + 1 }, (_, j) => { const f = j / seg * 2 * PI, q = o.clone().addScaledVector(u, cos(f) * a).addScaledVector(w, sin(f) * b); return [q.x, q.y, q.z]; }); });
      p.sheet(rows, mat); return this.join(p, new THREE.Matrix4());
    }
    /* a plate with rounded edges: from height z0 to z1, r the rounding */
    /** method slab(q: Matrix4, line: Number[][], z0: Number, z1: Number, mat: Number[], r?: Number) => Parts */
    slab(q, line, z0, z1, mat, r = .003) { const prof = [[0, z0], [0, z1 - r]]; for (let i = 1; i <= 4; i++) { const a = i / 4 * PI / 2; prof.push([-r * (1 - cos(a)), z1 - r + r * sin(a)]); } return this.sweep(q, line, prof, mat, true); }
    /* all of another pile, set on a place; bend: moves its points first */
    /** method join(p: Parts, m: Matrix4, bend?: (Vector3) => Undefined) => Parts */
    join(p, m, bend = undefined) { const a = new THREE.Vector3(), o = this.P.length / 3, n = new THREE.Vector3(); for (let i = 0; i < p.P.length; i += 3) { a.set(p.P[i], p.P[i + 1], p.P[i + 2]); if (bend) bend(a); a.applyMatrix4(m); n.set(p.N[i], p.N[i + 1], p.N[i + 2]).transformDirection(m); this.P.push(a.x, a.y, a.z); this.N.push(n.x, n.y, n.z); } for (const x of p.C) this.C.push(x); for (const x of p.F) this.F.push(x); for (const i of p.I) this.I.push(o + i); return this; }
    /* a small block standing at [x, y, z] on a place */
    block2(q, p, size, mat) { const b = new Parts(flat); b.block(p, size, mat, min(...size) * .3); return this.join(b, q); }
    /* a flat plate */
    face(q, line, z, mat) { return this.sweep(q, line, [[0, z - .0001], [0, z]], mat, true); }
    /* A smooth skin through a few rows of points [d, y, z]; nu by nv pieces between them */
    /** method skin(G: Number[][][], mat: Number[], nu?: Number, nv?: Number) => Parts */
    skin(G, mat, nu = 3, nv = 3) { const across = G.map(r => curve(r, nv)), turned = across[0].map((_, j) => curve(across.map(r => r[j]), nu)); return this.sheet(turned[0].map((_, i) => turned.map(c => c[i])), mat); }
    /* sewing thread along points [d, y, z]: single stitches, each a small ridge */
    /** method stitch(pts: Number[][], mat: Number[], step?: Number, w?: Number) => Parts */
    stitch(pts, mat, step = .0056, w = .00058) {
      const A = pts.map(p => this.v(p)), P = [], N = [], I = [], a = new THREE.Vector3(), b = new THREE.Vector3(); let left = 0;
      for (let i = 0; i < A.length - 1; i++) { const l = A[i].distanceTo(A[i + 1]); while (left < l) { a.copy(A[i]).lerp(A[i + 1], left / l); b.copy(A[i]).lerp(A[i + 1], min(1, (left + step * .66) / l)); const t = b.clone().sub(a).normalize(), s = new THREE.Vector3(0, 0, 1).cross(t), k = P.length / 3; if (s.lengthSq() < .01) s.set(0, 1, 0); s.normalize(); const u = t.clone().cross(s); for (const q of [a, b]) for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const n = s.clone().multiplyScalar(x).addScaledVector(u, y); P.push(q.x + n.x * w, q.y + n.y * w, q.z + n.z * w); N.push(n.x, n.y, n.z); } for (let j = 0; j < 4; j++) { const m = (j + 1) % 4; I.push(k + j, k + m, k + 4 + j, k + m, k + 4 + m, k + 4 + j); } left += step; } left -= l; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return this.add(g, null, mat);
    }
    mesh(material) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('fin', new THREE.Float32BufferAttribute(this.F, 4)); g.setIndex(this.I); return new THREE.Mesh(g, material); }
  }

  /* ---- the finish of a surface and the light on it ---- */
  /* fin: the finish is in the shape (see Parts). skin: so is the place on the outside of the body, key then names the car. weave, glow: the same all over. over: more code for the colour */
  /** type Dress = { fin?: Boolean, skin?: Boolean, key?: String, weave?: String, glow?: String, over?: String } */
  function dress(m, U, o /*: Dress */) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U); sh.vertexShader = (o.fin ? 'attribute vec4 fin;varying vec4 vF;' : '') + (o.skin ? 'attribute vec3 skin;varying vec3 vS;' : '') + 'attribute vec2 sees;varying vec2 vA;uniform mat4 toCar;uniform float sunward;varying vec3 vO;varying vec3 vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vO=(toCar*modelMatrix*vec4(position,1.)).xyz;vL=mat3(toCar)*mat3(modelMatrix)*normal;vA=sees;${o.fin ? 'vF=fin;' : ''}${o.skin ? 'vS=skin;' : ''}`)
        .replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0\nvDirectionalShadowCoord[0].z-=sunward;\n#endif');      // the car's own roof does not count, trees and stands do
      sh.fragmentShader = `${o.fin ? 'varying vec4 vF;' : ''}${o.skin ? 'varying vec3 vS;' : ''}varying vec2 vA;uniform sampler2D weave;uniform highp sampler2D sunD;uniform mat4 sunM,toCar;uniform vec4 frame,day;varying vec3 vO;varying vec3 vL;
        vec3 dyz(vec3 p){return vec3(frame.x-p.x,p.y,p.z+frame.z);}
        
        /* how much of the sun reaches a point: nine looks at the picture of depths, blended between its dots */
        float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
        float cloud(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
        /* the clear coat on wood, carbon and paint: how it mirrors the light from one side */
        float gloss(vec3 n,vec3 h){float a=.0036,d=dot(n,h);d=d*d*(a-1.)+1.;return a/(3.1416*d*d);}
        float shine(vec3 p,vec3 n){ if(day.z<.5)return 1.; vec3 q=(sunM*vec4(p+n*.005,1.)).xyz*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 1.; float s=0.,z=q.z-day.y; vec2 u=q.xy*day.x-.5,i=floor(u),f=u-i;
          for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ float w=(x==-1?1.-f.x:x==2?f.x:1.)*(y==-1?1.-f.y:y==2?f.y:1.); s+=w*step(z,texelFetch(sunD,ivec2(clamp(i+vec2(x,y),vec2(0.),vec2(day.x-1.))),0).r); } return s/9.; }
        ` + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          vec3 qS=dyz(${o.skin ? 'vS' : 'vO'});`)
          .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 aL=abs(vL); int ax=aL.z>max(aL.x,aL.y)?0:aL.y>aL.x?1:2; vec2 uw=ax==0?vO.xy:ax==1?vO.xz:vO.yz; float kind=${o.fin ? 'vF.z' : o.weave || '0.'},rgh=${o.fin ? 'vF.x' : 'roughness'},near=0.; vec2 dents=vec2(0.);
          if(kind>.5&&kind<6.5){ float px=length(fwidth(uw)); vec2 sc=kind<1.5?vec2(24.):kind<2.5?vec2(20.):kind<4.5&&kind>3.5?vec2(1.1,7.):vec2(3.),q=(kind<4.5&&kind>3.5?uw.yx:uw)*sc; vec3 w=texture2D(weave,q).rgb;
            if(kind<2.5){ near=smoothstep(.0022,.0005,px); bool hide=kind<1.5; vec2 e=vec2(1./256.,0.); float a=texture2D(weave,q+e.xy).x,b=texture2D(weave,q+e.yx).x; if(!hide){a=texture2D(weave,q+e.xy).y;b=texture2D(weave,q+e.yx).y;} float h=hide?w.r:w.g; dents=vec2(a-h,b-h)*near*(hide?1.1:1.5);
              diffuseColor.rgb*=mix(1.,hide?.80+.24*h:.62+.55*h,near); rgh+=hide?.12*(1.-h)*near:0.; }
            else if(kind<3.5){ vec2 c=floor(uw*430.); float d=mod(c.x+c.y,2.),f=smoothstep(.0028,.0009,px); diffuseColor.rgb*=mix(1.,.70+.60*d,f);rgh+=.10*d*f; }
            else if(kind<4.5){ float v=texture2D(weave,uw.yx*vec2(.35,2.2)+w.b*.02).b; diffuseColor.rgb*=.34+.55*w.b+.50*v; rgh+=.22*(.5-w.b)+.12*(.5-v); } else if(kind<5.5){diffuseColor.rgb*=.90+.16*w.b;rgh+=.10*w.b;}
            else { vec2 c=fract(uw*190.)-.5; float f=smoothstep(.0050,.0015,px); diffuseColor.rgb*=mix(.75,1.-.8*smoothstep(.36,.26,length(c)),f); } }
          /* no large surface is equally smooth all over: hands, sun and cloths leave it a little uneven */
          if(kind<5.5||kind>6.5){ float u=cloud(uw*7.)*.6+cloud(uw*23.+9.)*.4-.5; rgh+=u*(kind>2.5?.12:.22); diffuseColor.rgb*=1.+u*.10; }
          ${o.over || ''}`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rgh,.05,1.);').replace('#include <metalnessmap_fragment>', `float metalnessFactor=${o.fin ? 'vF.y' : 'metalness'};`)
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(near>0.){ vec3 g=ax==0?vec3(dents,0.):ax==1?vec3(dents.x,0.,dents.y):vec3(0.,dents); normal=normalize(normal-(viewMatrix*vec4(g*mat3(toCar),0.)).xyz); }')
          .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=diffuseColor.rgb*${o.fin ? 'vF.w' : o.glow || '0.'};`)
          .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
          { float s=shine(vO,gl_FrontFacing?vL:-vL); reflectedLight.directDiffuse*=s;reflectedLight.directSpecular*=s;
            #if NUM_DIR_LIGHTS>0
            if(kind>2.5&&kind<4.5||kind>6.5){ vec3 l=directionalLights[0].direction,e=normalize(vViewPosition),h=normalize(l+e); reflectedLight.directSpecular+=directionalLights[0].color*s*max(0.,dot(normal,l))*min(8.,gloss(normal,h))*.045; }
            #endif
          }`)
          /* daylight: what a corner sees of the sky, and a little that comes back from the rest of the cabin, less in recesses */
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          { vec3 nL=normalize(gl_FrontFacing?vL:-vL),rL=normalize(mat3(toCar)*(vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix).xyz); float open=min(1.,vA.x*day.w*.8),shut=vA.y*vA.y*(.45+.55*vA.y),a=min(vA.x*day.w,1.2)+(.05+shut)*.42; reflectedLight.indirectDiffuse*=a*mix(vec3(.80,.94,1.16),vec3(1.),open);
            #ifdef USE_ENVMAP
            reflectedLight.indirectDiffuse+=BRDF_Lambert(material.diffuseColor)*getIBLIrradiance((viewMatrix*vec4(0.,1.,0.,0.)).xyz)*vec3(1.05,1.,.92)*(.03+shut)*(.11+.40*max(0.,-nL.z));
            #endif
            /* what a shiny part mirrors: the bright windows all round, and the dark cabin above and below them */
            float soft=.10+.5*material.roughness,glass=smoothstep(-.12-soft,-.02+soft,rL.z)*(1.-smoothstep(.42-soft*.5,.62+soft,rL.z)); vec3 sp=reflectedLight.indirectSpecular; sp=mix(sp,vec3(dot(sp,vec3(.3,.6,.1)))*vec3(1.03,1.,.95),.45);
            reflectedLight.indirectSpecular=sp*(day.w<2.?1.:.08+.85*material.roughness+.55*metalnessFactor+1.35*glass)*clamp(vA.x*2.2+vA.y*.75,0.,1.);
            #ifdef USE_ENVMAP
            if(kind>2.5&&kind<4.5||kind>6.5){ vec3 e=normalize(vViewPosition); float f=.04+.96*pow(1.-clamp(dot(normal,e),0.,1.),5.),g=smoothstep(-.18,.02,rL.z)*(1.-smoothstep(.40,.66,rL.z)); reflectedLight.indirectSpecular+=getIBLRadiance(e,normal,.06)*f*(day.w<2.?1.:.06+1.3*g)*clamp(vA.x*2.2+vA.y*.6,0.,1.); }
            #endif
            }`);
    }; m.customProgramCacheKey = () => `room${o.fin ? 1 : 0}${o.key || ''}${o.weave || ''}${o.glow || ''}${o.over ? 1 : 0}`; return m;
  }

  /* ---- working the light out ---- */
  /* a mesh of the cabin: its shape, where it stands in the car, and whether it is the lining, which shuts out the sky */
  /** type Piece = { g: BufferGeometry, m: Matrix4, lining: Boolean } */
  class Light {
    /* U: what the shader is told. at: the middle of the cabin, r: how far it reaches, eye: where it is seen from; all in the car's own axes */
    constructor(U, at, r, eye) { this.U = U; this.at = at; this.r = r; this.eye = eye; this.all = new THREE.Scene(); this.some = new THREE.Scene(); this.mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); this.cam = new THREE.OrthographicCamera(-r, r, r, -r, 0, 2 * r); this.done = false; this.was = new THREE.Vector3(); this.n = 0; for (const s of [this.all, this.some]) s.matrixWorldAutoUpdate = false; }
    pieces /*: Piece[] */ = []; moving /*: { o: Object3D, to: Object3D }[] */ = []; map /*: RenderTarget | Null */ = null;
    /* what throws shade. o: a mesh in the group the cabin is built in */
    /** method take(o: Object3D, root: Object3D, lining: Boolean, still: Boolean) => Undefined */
    take(o, root, lining, still) {
      let m = new THREE.Matrix4(), p = o; while (p && p !== root) { p.updateMatrix(); m = p.matrix.clone().multiply(m); p = p.parent; }
      this.pieces.push({ g: o.geometry, m, lining, o, root }); const put = to => { const q = new THREE.Mesh(o.geometry, this.mat); q.matrixAutoUpdate = false; q.matrixWorldAutoUpdate = false; q.frustumCulled = false; q.matrixWorld.copy(m); to.add(q); if (!still) this.moving.push({ o, to: q }); return q; };
      put(this.all); if (!lining) put(this.some);
      /* until the light has been worked out, everything is a little bright */
      const n = part(o.geometry, 'position').count, a = new Float32Array(n * 2).fill(.4); o.geometry.setAttribute('sees', new THREE.BufferAttribute(a, 2));
    }
    /* the pieces have moved: where each stands now, for the sky's light */
    again() { const r = this.r, c = this.cam; c.left = c.bottom = -r; c.right = c.top = r; c.far = 2 * r; c.updateProjectionMatrix(); for (const q of this.pieces) { const { o, root } = q; let m = new THREE.Matrix4(), p = o; while (p && p !== root) { p.updateMatrix(); m = p.matrix.clone().multiply(m); p = p.parent; } q.m.copy(m); } this.done = false; }
    target(size) { const t = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); t.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); return t; }
    /* the camera looks along -l, from the side the light comes from */
    aim(l) { const c = this.cam; c.position.copy(this.at).addScaledVector(l, this.r); c.up.set(0, 0, 1); if (abs(l.z) > .98) c.up.set(1, 0, 0); c.lookAt(this.at); c.updateMatrixWorld(true); return new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); }
    /* the sky as every corner sees it, added up over many directions */
    sky(r, low) {
      const n = this.pieces.reduce((s, p) => s + part(p.g, 'position').count, 0), W = 256, H = Math.ceil(n / W), P = new Float32Array(n * 3), N = new Float32Array(n * 3), S = new Float32Array(n * 2), a = new THREE.Vector3(), b = new THREE.Vector3(); let k = 0;
      for (const { g, m } of this.pieces) { const p = part(g, 'position'), q = part(g, 'normal'); for (let i = 0; i < p.count; i++, k++) { a.fromBufferAttribute(p, i).applyMatrix4(m); b.fromBufferAttribute(q, i).transformDirection(m); if (b.x * (this.eye.x - a.x) + b.y * (this.eye.y - a.y) + b.z * (this.eye.z - a.z) < 0) b.negate(); a.toArray(P, k * 3); b.toArray(N, k * 3); S[k * 2] = (k % W + .5) / W * 2 - 1; S[k * 2 + 1] = (floor(k / W) + .5) / H * 2 - 1; } }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('slot', new THREE.BufferAttribute(S, 2));
      const D = [this.target(512), this.target(512)], sum = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }), out = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
      const u = { a: { value: D[0].depthTexture }, b: { value: D[1].depthTexture }, V: { value: new THREE.Matrix4() }, l: { value: new THREE.Vector3() } }, add = new THREE.ShaderMaterial({ uniforms: u, blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'attribute vec2 slot;uniform mat4 V;varying vec3 n,q;void main(){n=normal;q=(V*vec4(position+normal*.007,1.)).xyz*.5+.5;gl_Position=vec4(slot,0.,1.);gl_PointSize=1.;}', fragmentShader: 'varying vec3 n,q;uniform highp sampler2D a,b;uniform vec3 l;float s(sampler2D t){return step(q.z-.0010,texture2D(t,q.xy).r);}void main(){float w=max(0.,dot(n,l));float sky=l.z>0.?1.:.35;float o=q.z-.0010-texture2D(b,q.xy).r;gl_FragColor=vec4(w*sky*s(a),w*(o<0.?1.:smoothstep(.0,.20,o)),w,1.);}' });
      const pts = new THREE.Points(G, add), dots = new THREE.Scene(); pts.frustumCulled = false; dots.add(pts); const full = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, toneMapped: false, uniforms: { t: { value: sum.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){vec4 c=texture2D(t,u);gl_FragColor=vec4(c.rg/max(c.b,.001),0.,1.);}' })), last = new THREE.Scene(); full.frustumCulled = false; last.add(full);
      const was = r.getRenderTarget(), auto = r.autoClear, shade = r.shadowMap.autoUpdate, col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), M = low ? 48 : 96, l = u.l.value; r.shadowMap.autoUpdate = false; r.autoClear = true; r.setClearColor(0x000000, 0);
      try {
        r.setRenderTarget(sum); r.clear(); for (let i = 0; i < M; i++) { const z = 1 - (i + .5) / M * 1.75, h = sqrt(max(0, 1 - z * z)), f = i * 2.39996; l.set(h * cos(f), h * sin(f), z); u.V.value.copy(this.aim(l)); r.autoClear = true; r.setRenderTarget(D[0]); r.render(this.all, this.cam); r.setRenderTarget(D[1]); r.render(this.some, this.cam); r.autoClear = false; r.setRenderTarget(sum); r.render(dots, this.cam); }
        r.autoClear = true; r.setRenderTarget(out); r.render(last, this.cam); const px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(out, 0, 0, W, H, px);
        let k = 0; for (const { g } of this.pieces) { const A = part(g, 'sees'); for (let i = 0; i < A.count; i++, k++) { A.array[i * 2] = px[k * 4] / 255; A.array[i * 2 + 1] = px[k * 4 + 1] / 255; } A.needsUpdate = true; }
      } finally { r.setRenderTarget(was); r.autoClear = auto; r.shadowMap.autoUpdate = shade; r.setClearColor(col, al); for (const t of D) { t.depthTexture.dispose(); t.dispose(); } sum.dispose(); out.dispose(); G.dispose(); add.dispose(); full.geometry.dispose(); full.material.dispose(); }
    }
    /* before each picture. l: towards the sun, in the car's own axes */
    draw(r, l, low) {
      if (!this.done) { this.done = true; this.sky(r, low); } this.n++; const U = this.U; let t = this.map; if (!t) { t = this.target(low ? 640 : 1280); this.map = t; U.sunD.value = t.depthTexture; U.day.value.x = t.width; } else if (low && this.n % 2 && this.was.distanceTo(l) < .05) return; this.was.copy(l);
      U.day.value.z = 1; U.sunM.value.copy(this.aim(l)); const root = this.all; for (const { o, to } of this.moving) { let m = new THREE.Matrix4(), p = o; while (p && p !== this.root) { p.updateMatrix(); m = p.matrix.clone().multiply(m); p = p.parent; } to.matrixWorld.copy(m); }
      const was = r.getRenderTarget(), auto = r.autoClear, shade = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.autoClear = true; try { r.setRenderTarget(t); r.render(root, this.cam); } finally { r.setRenderTarget(was); r.autoClear = auto; r.shadowMap.autoUpdate = shade; }
    }
    root /*: Object3D | Null */ = null;
    free() { const t = this.map; if (t) { t.depthTexture.dispose(); t.dispose(); } this.mat.dispose(); }
  }
  window.Trim = { F, Parts, Light, dress, weave, curve, corners, box, round, part, flat };
})();
