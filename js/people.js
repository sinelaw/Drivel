/* Spectators. Twelve rigged people are posed here, not in advance. The nearest few dozen are full 3D bodies whose heads follow the car.
   Everyone farther away is a sprite, photographed from those same bodies when the page loads, so a full grandstand costs two triangles a head. */
(function () {
  const { sin, cos, PI, min, max, abs, floor, ceil, hypot, atan2 } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  let seed = 23; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, wrapA = a => atan2(sin(a), cos(a));
  const NB = 19, PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17];   // hips spine chest neck head, left and right arm, left and right leg

  /* A pose is 41 numbers: hips, spine and head as pitch, turn and lean; then where each limb points as [outwards, up, forwards];
     hands as [roll, bend]; shoulder lift; and a hop. Two poses make a movement. */
  /** type Pose = { hips?: Number[], spine?: Number[], head?: Number[], uaL?: Number[], faL?: Number[], hL?: Number[], cL?: Number, uaR?: Number[], faR?: Number[], hR?: Number[], cR?: Number, thL?: Number[], shL?: Number[], thR?: Number[], shR?: Number[], hop?: Number } */
  /** function pose(o: Pose) => Number[] */
  const pose = o => {
    const uaL = o.uaL ?? [.16, -1, .02], faL = o.faL ?? [.06, -1, .28], hL = o.hL ?? [0, 0], cL = o.cL ?? 0, thL = o.thL ?? [.09, -1, .02], shL = o.shL ?? [.02, -1, -.05], none = [0, 0, 0];   // the right side does as the left unless told otherwise
    return [...(o.hips ?? none), ...(o.spine ?? none), ...(o.head ?? none), ...uaL, ...faL, ...hL, cL, ...(o.uaR ?? uaL), ...(o.faR ?? faL), ...(o.hR ?? hL), o.cR ?? cL, ...thL, ...shL, ...(o.thR ?? thL), ...(o.shR ?? shL), o.hop ?? 0];
  };
  const SEAT = [.20, -.06, 1], SHIN = [.02, -1, .06], UP = [.10, 0, 0], HANG = [.18, -1, .04], HF = [.05, -1, .30];
  /* a movement goes between two poses and back, w: how fast */
  /** const POSES: Dict<{ a: Pose, b: Pose, w: Number }> */
  const POSES = {
    cheer: { a: { uaL: [.55, .75, .30], faL: [.10, 1, .20], cL: .35, head: [-.12, 0, 0] }, b: { uaL: [.75, .45, .35], faL: [.35, .95, .30], cL: .28, thL: [.12, -1, .16], shL: [.03, -1, -.22], hop: 0 }, w: 9 },
    clap: { a: { uaL: [.16, -.86, .45], faL: [-.62, .42, .72], hL: [-1.3, 0] }, b: { uaL: [.26, -.86, .40], faL: [-.22, .44, .86], hL: [-1.3, 0] }, w: 17 },
    wave: { a: { uaR: [.60, .55, .30], faR: [-.25, 1, .20], hR: [0, 0], cR: .25, uaL: HANG, faL: HF, spine: [0, 0, -.05] }, b: { uaR: [.62, .60, .28], faR: [.55, .85, .20], hR: [0, 0], cR: .25, uaL: HANG, faL: HF, spine: [0, 0, .04] }, w: 8 },
    fist: { a: { uaR: [.40, .80, .30], faR: [.02, 1, .05], cR: .32, uaL: [.35, -.9, .2], faL: [-.1, .2, .95], head: [-.08, 0, 0] }, b: { uaR: [.55, .05, .55], faR: [.05, 1, .30], cR: .1, uaL: [.40, -.9, .1], faL: [0, 0, 1], thL: [.10, -1, .12], shL: [.02, -1, -.16] }, w: 7 },
    hips: { a: { uaL: [.72, -.72, -.22], faL: [-.72, -.55, .50], hL: [0, .4], hips: [0, .10, .05], thL: [.16, -1, .05], thR: [.05, -1, 0] }, b: { uaL: [.70, -.74, -.18], faL: [-.72, -.55, .52], hL: [0, .4], hips: [0, -.06, -.02], spine: [.03, .05, 0], thL: [.13, -1, .03], thR: [.09, -1, 0] }, w: .9 },
    film: { a: { uaL: [.18, -.42, .86], faL: [-.30, .55, .80], hL: [.6, 0], head: [.02, 0, 0] }, b: { uaL: [.20, -.38, .88], faL: [-.31, .58, .78], hL: [.6, 0], hips: [0, .05, .02] }, w: 1.1 },
    stand: { a: { uaL: HANG, faL: HF, hips: [0, .08, .03], thL: [.13, -1, .04] }, b: { uaL: [.16, -1, 0], faL: [.02, -1, .34], hips: [0, -.08, -.03], spine: [.03, 0, .02] }, w: .8 },
    point: { a: { uaR: [.42, .02, .92], faR: [.22, .10, 1], uaL: HANG, faL: [-.3, -.6, .8], spine: [.04, -.12, 0] }, b: { uaR: [.30, .06, .95], faR: [.12, .16, 1], uaL: HANG, faL: [-.3, -.55, .8], spine: [.04, .08, 0] }, w: 1.6 },
    rest: { a: { thL: SEAT, shL: SHIN, spine: UP, uaL: [.18, -.84, .52], faL: [.02, -.42, .90], hL: [0, .25] }, b: { thL: SEAT, shL: SHIN, spine: [.18, .06, 0], uaL: [.18, -.86, .48], faL: [.02, -.36, .92], hL: [0, .25] }, w: .8 },
    lean: { a: { thL: SEAT, shL: SHIN, spine: [.62, 0, 0], head: [-.45, 0, 0], uaL: [.16, -.80, .52], faL: [-.34, -.10, .94] }, b: { thL: SEAT, shL: SHIN, spine: [.54, .05, 0], head: [-.40, 0, 0], uaL: [.16, -.82, .48], faL: [-.34, -.04, .94] }, w: .7 },
    sitclap: { a: { thL: SEAT, shL: SHIN, spine: UP, uaL: [.16, -.84, .48], faL: [-.62, .40, .74], hL: [-1.3, 0] }, b: { thL: SEAT, shL: SHIN, spine: UP, uaL: [.26, -.84, .42], faL: [-.22, .42, .88], hL: [-1.3, 0] }, w: 16 },
    sitcheer: { a: { thL: SEAT, shL: SHIN, spine: [0, 0, 0], uaL: [.50, .80, .28], faL: [.10, 1, .15], cL: .3, head: [-.1, 0, 0] }, b: { thL: SEAT, shL: SHIN, spine: UP, uaL: [.72, .40, .40], faL: [.30, .95, .30], cL: .22 }, w: 8 },
  };
  const act = k => { const q = POSES[k]; if (!q) throw new Error(`nobody knows how to ${k}`); return { a: pose(q.a), b: pose(q.b), w: q.w }; };
  const SITS = ['rest', 'lean', 'sitclap', 'sitcheer'].map(act), STANDS = ['cheer', 'clap', 'wave', 'fist', 'hips', 'film', 'stand', 'point'].map(act), KINDS = 4;

  /* small matrix helpers, row major 3x3 */
  const mul = (a, b) => [a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8], a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8], a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8]];
  const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]], unit = v => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const turn = (u, a) => { const c = cos(a), s = sin(a), t = 1 - c, [x, y, z] = u; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
  const euler = (p, y, r) => mul(turn([0, 1, 0], y), mul(turn([1, 0, 0], p), turn([0, 0, 1], r)));
  const aim = (a, b) => { const x = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = hypot(...x), c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return s < 1e-5 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : turn([x[0] / s, x[1] / s, x[2] / s], atan2(s, c)); };

  /* Turn the pose at t, 0 to 1, of a movement into 19 bone matrices for one person, written as three texels a bone. look is [turn, tilt] of the head beyond the pose. */
  function rig(c, act, t, look, out, at) {
    const q = act.a.map((v, i) => lerp(v, act.b[i], t)), J = c.J, R = [], P = [], I = 0, side = [1, -1];
    R[0] = euler(q[0], q[1], q[2]); R[1] = mul(R[0], euler(q[3] * .5, q[4] * .5 + look[0] * .10, q[5] * .5)); R[2] = mul(R[1], euler(q[3] * .5, q[4] * .5 + look[0] * .15, q[5] * .5)); R[3] = mul(R[2], euler(q[6] * .4 + look[1] * .4, q[7] * .4 + look[0] * .30, q[8] * .4)); R[4] = mul(R[3], euler(q[6] * .6 + look[1] * .6, q[7] * .6 + look[0] * .45, q[8] * .6));
    for (const s of [0, 1]) {
      const o = 5 + s * 4, k = 9 + s * 9, m = side[s], T = i => unit([q[i] * m, q[i + 1], q[i + 2]]), dir = (i, j) => unit(sub(J[j], J[i]));
      R[o] = mul(R[2], turn([0, 0, 1], q[k + 8] * m)); const ua = aim(dir(o + 1, o + 2), T(k)), d2 = dir(o + 2, o + 3), fa = mul(aim(app(ua, d2), T(k + 3)), ua); R[o + 1] = mul(R[2], ua); R[o + 2] = mul(R[2], mul(fa, turn(d2, q[k + 6] * m * .5))); R[o + 3] = mul(R[2], mul(fa, mul(turn(d2, q[k + 6] * m), turn(unit([d2[2], 0, -d2[0]]), q[k + 7]))));
      const g = 13 + s * 3, l = 27 + s * 6, th = aim(dir(g, g + 1), T(l)), sh = aim(dir(g + 1, g + 2), T(l + 3)); R[g] = mul(R[0], th); R[g + 1] = mul(R[0], sh); R[g + 2] = euler(0, q[1] * .4 + m * .10, 0);
    }
    P[0] = [0, J[0][1], J[0][2]]; for (let i = 1; i < NB; i++) { const p = PAR[i], d = app(R[p], sub(J[i], J[p])); P[i] = [P[p][0] + d[0], P[p][1] + d[1], P[p][2] + d[2]]; }
    const drop = min(P[15][1] - J[15][1], P[18][1] - J[18][1]) - q[39], fz = (P[15][2] + P[18][2]) / 2 * (q[29] > .6 ? 0 : 1);   // stand on the lower foot
    for (let i = 0; i < NB; i++) { const m = R[i], j = J[i], r = app(m, j), o = at + i * 12; out[o] = m[0]; out[o + 1] = m[1]; out[o + 2] = m[2]; out[o + 3] = P[i][0] - r[0]; out[o + 4] = m[3]; out[o + 5] = m[4]; out[o + 6] = m[5]; out[o + 7] = P[i][1] - r[1] - drop; out[o + 8] = m[6]; out[o + 9] = m[7]; out[o + 10] = m[8]; out[o + 11] = P[i][2] - r[2] - fz; }
  }

  const SKIN = `attribute vec3 bi,bw;attribute float slot;uniform sampler2D bones;
    void rigged(out vec3 p,out vec3 n){ p=vec3(0.);n=vec3(0.); for(int k=0;k<3;k++){ int x=int(bi[k]+.5)*3,y=int(slot+.5); vec4 a=texelFetch(bones,ivec2(x,y),0),b=texelFetch(bones,ivec2(x+1,y),0),c=texelFetch(bones,ivec2(x+2,y),0),v=vec4(position,1.); p+=bw[k]*vec3(dot(a,v),dot(b,v),dot(c,v)); n+=bw[k]*vec3(dot(a.xyz,normal),dot(b.xyz,normal),dot(c.xyz,normal)); } }`;
  const LIGHT = `vec3 sunC=mix(vec3(1.36,1.04,.70),dimS,wet)*sunK,skyC=mix(vec3(.30,.40,.60),dimA,wet); vec3 v=normalize(vRel); float nl=dot(N,SUN);
    vec3 c=al*(sunC*vS*(max(nl,0.)*1.25+vec3(.10,.035,.02)*smoothstep(-.35,.15,nl))+skyC*(.55+.45*N.y)*.95+vec3(.05,.045,.03)*max(-N.y,0.)); c+=al*sunC*vS*pow(1.-abs(dot(N,v)),3.)*max(dot(v,SUN),0.)*1.4;`;
  /* shirts are stored as grey cloth and take their colour from the wearer; the texture marks them with a lower alpha */
  const CLOTH = 'vec2 lu=fract(vU*vec2(4.,3.));float cl=lu.x<.5625&&lu.y<.625?1.-smoothstep(.86,.94,t.a):0.;vec3 al=mix(t.rgb,t.rgb*1.7*vT,cl);', TINT = [[.50, .035, .03], [.03, .10, .38], [.72, .70, .66], [.035, .035, .04], [.62, .40, .04], [.03, .22, .10], [.60, .16, .03], [.16, .42, .62], [.30, .05, .22], [.33, .32, .31], [.70, .62, .46], [.05, .30, .32]];
  let shots /*: Texture[] | Null */ = null;   // the photographs of everyone, taken once and used on every circuit
  const CW = 1.24, CH = 2.48, COLS = 32, ROWS = 16, YAWS = 5, YSTEP = .70;

  /* They look at one place, each from where they are. on: they have a body now, else they are part of a sprite batch, as number i of it, with their size in size. look: where the head has turned to, once it has been seen */
  /** type Person = { x: Number, y: Number, z: Number, a: Number, c: Number, k: Number, sit: Boolean, shade: Number, t: Number, ph: Number, sp: Number, s: Number, w: Number, on: Boolean, look: Number | Null, size: BufferAttribute | Null, i: Number } */

  function make(o) {
    const { scene, T, low, land } = o, renderer /*: Renderer */ = o.renderer, U = o.U, COVER = Nature.COVER, HEAD = `uniform float wet,dens;varying vec3 vRel;${Nature.AIR}`, END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', FOGGED = 'c*=lightAt(vRel);c*=1.+beam(vRel)*2.2/(.25+dimA.g*2.);c=mix(c,airCol(v,wet),airAmt(vRel,cameraPosition.y,dens));c=veil(c,vRel);';
    const D = PeopleData; const CAP = low ? 16 : 34, NEAR = low ? 25 : 32, raw = Uint8Array.from(atob(D.geo), c => c.charCodeAt(0)).buffer, group = new THREE.Group(); scene.add(group);

    /* where everyone is: { x, y, z in three.js axes, a: the way they face, c: who, k: which of their poses } */
    const L /*: Person[] */ = [], z0 = 0.2, put = (x, y, z, a, sit, shade) => L.push({ x, y: z, z: -y, a, c: 0, k: 0, sit, shade, t: floor(rnd() * TINT.length), ph: rnd() * 6.28, sp: .85 + rnd() * .3, s: .97 + rnd() * .06, w: 0, on: false, look: null, size: null, i: 0 });
    for (let r = 0; r < 9; r++) for (let x = -93.6; x < 53.6; x += .60 + rnd() * .16) { if (rnd() < .10) continue; const sit = rnd() < .52; put(x, 21.2 + r * 1.05 + (sit ? .10 : -.22 + rnd() * .1), z0 + 1.876 + r * .55, (rnd() - .5) * .4, sit, r > 5 ? .8 : 1); }
    const spot = (i, s, far) => { i = (i % T.N + T.N) % T.N; if (T.loops.some(q => i > q.a - 30 && i < q.b + 30)) return; const w = s > 0 ? T.wl[i] : T.wr[i], d = s * (w + far), x = T.x[i] - T.ty[i] * d, y = T.y[i] + T.tx[i] * d, zv = T.height(i, 0, s * (w + .4)), h = land(x, y); if (h.lake < 1.4) return; const f = clamp((far - 4) / 7, 0, 1), z = far < 4 ? zv : max(h.z, lerp(zv, h.z - .15, f)); for (const q of L) if (hypot(q.x - x, q.z + y) < .55) return; put(x, y, z - .01, atan2(T.ty[i] * s, T.tx[i] * s) + (rnd() - .5) * .5, false, .9); };
    for (const [f] of T.names) { const i = floor(f * T.N), out = T.sm[i] < 0 ? 1 : -1; for (let k = 0; k < 46; k++) spot(floor(i + (rnd() - .5) * 44), rnd() < .82 ? out : -out, .75 + rnd() ** 1.5 * 3.1); }
    for (let k = 0; k < 90; k++) spot(floor(rnd() * T.N), rnd() < .5 ? 1 : -1, .75 + rnd() * 2);

    /* each person has two standing and two seated acts */
    const NC = D.people.length, acts = D.people.map((c, i) => [STANDS[i * 3 % 8], STANDS[(i * 3 + 1 + (i / 3 | 0)) % 8], SITS[i % 4], SITS[(i + 2 + (i >> 2)) % 4]]);
    L.forEach(q => { do q.c = floor(rnd() * NC); while (q.sit && D.people[q.c].id === 'f4');   // a pencil skirt does not sit down well
      q.k = (q.sit ? 2 : 0) + (rnd() < .5 ? 1 : 0); q.w = acts[q.c][q.k].w * q.sp; });

    /* bodies */
    const im = new Image(), map = new THREE.Texture(im); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.anisotropy = 4;
    const BR = NC * KINDS * 2, BD = new Float32Array(NB * 12 * BR), bones = new THREE.DataTexture(BD, NB * 3, BR, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
    const uni = Object.assign({ map: { value: map }, bones: { value: bones } }, U);
    const near = new THREE.ShaderMaterial({ uniforms: uni, side: THREE.DoubleSide, ...COVER, vertexShader: SKIN + `attribute vec4 at,sh;varying vec3 vRel,vN,vT;varying vec2 vU;varying float vS;void main(){vec3 p,n;rigged(p,n);float s=sin(at.w),c=cos(at.w);vec3 w=at.xyz+vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);vN=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);vU=uv;vS=sh.w;vT=sh.xyz;vRel=w-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: HEAD + `uniform sampler2D map;varying vec3 vN,vT;varying vec2 vU;varying float vS;void main(){vec4 t=texture2D(map,vU);float a=(t.a-.45)/max(fwidth(t.a),.02)+.5;if(a<.2)discard;${CLOTH}vec3 N=normalize(vN);${LIGHT}${FOGGED}gl_FragColor=vec4(c,clamp(a,0.,1.));${END}` });
    const bodies = D.people.map(c => {
      const n = c.v[1], ib = new THREE.InterleavedBuffer(new Int16Array(raw, c.v[0], n * 10), 10), u16 = new THREE.InterleavedBuffer(new Uint16Array(raw, c.v[0], n * 10), 10), i8 = new THREE.InterleavedBuffer(new Int8Array(raw, c.v[0], n * 20), 20), u8 = new THREE.InterleavedBuffer(new Uint8Array(raw, c.v[0], n * 20), 20), g = new THREE.InstancedBufferGeometry();
      const P = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = ib.array[i * 10 + k] / 10000; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(u16, 2, 3, true)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(i8, 3, 10, true)); g.setAttribute('bi', new THREE.InterleavedBufferAttribute(u8, 3, 13)); g.setAttribute('bw', new THREE.InterleavedBufferAttribute(u8, 3, 16, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(raw, c.i[0], c.i[1]), 1));
      const M = max(CAP, KINDS * 2 * YAWS), each = (name, n) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(M * n), n); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, q); return q; }, at = each('at', 4), slot = each('slot', 1), sh = each('sh', 4); g.instanceCount = 0;
      const m = new THREE.Mesh(g, near); m.frustumCulled = false; m.visible = false; group.add(m); return { m, g, at, slot, sh };
    });

    /* photograph every act, from five sides, at both ends of the movement */
    const carV = new THREE.Vector3(), fwd = new THREE.Vector3(); let ready = false, clock = 9, live /*: Person[] */ = [];
    const span /*: Number[][] */ = [];   // span: how wide and tall each act gets, so that a sprite covers no more of the screen than it must
    const cellOf = (c, k, f) => ((c * KINDS + k) * 2 + f) * YAWS; 
    function photograph() {
      const need = NC * KINDS * 2 * YAWS, S = 2048, sc = new THREE.Scene(), cam = new THREE.Camera(), rows = ceil(need / COLS); D.people.forEach((c, i) => { for (let k = 0; k < KINDS; k++) { let wide = .30, tall = 0; for (let f = 0; f < 2; f++) { const at = ((i * KINDS + k) * 2 + f) * NB * 12; rig(c, acts[i][k], f, [0, 0], BD, at); for (const { b, p, m } of [{ b: 8, p: c.tips.hdL, m: .13 }, { b: 12, p: c.tips.hdR, m: .13 }, { b: 4, p: [0, c.H, 0], m: .05 }, { b: 15, p: c.tips.ftL, m: .12 }, { b: 18, p: c.tips.ftR, m: .12 }, { b: 7, p: c.J[7], m: .1 }, { b: 11, p: c.J[11], m: .1 }, { b: 14, p: c.J[14], m: .12 }, { b: 17, p: c.J[17], m: .12 }]) { const v = [0, 1, 2].map(r => BD[at + b * 12 + r * 4] * p[0] + BD[at + b * 12 + r * 4 + 1] * p[1] + BD[at + b * 12 + r * 4 + 2] * p[2] + BD[at + b * 12 + r * 4 + 3]); wide = max(wide, hypot(v[0], v[2]) + m); tall = max(tall, v[1] + m); } } span[i * KINDS + k] = [min(1, wide * 2 / CW), min(1, tall / CH + .02)]; } const { g, at, slot } = bodies[i]; let n = 0; for (let k = 0; k < KINDS; k++) for (let f = 0; f < 2; f++) for (let y = 0; y < YAWS; y++) { const cell = cellOf(i, k, f) + y; at.setXYZW(n, cell % COLS, floor(cell / COLS), rows, -(y - 2) * YSTEP); slot.setX(n, (i * KINDS + k) * 2 + f); n++; } at.needsUpdate = slot.needsUpdate = true; g.instanceCount = n; });
      bones.needsUpdate = true; const old = renderer.getClearColor(new THREE.Color()).clone(), oa = renderer.getClearAlpha(), H = S / COLS * 2 * rows, vs = SKIN + `attribute vec4 at;varying vec2 vU,vC;varying vec3 vN;void main(){vec3 p,n;rigged(p,n);float s=sin(at.w),c=cos(at.w);p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);vN=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);vU=uv;vC=vec2(p.x/${CW.toFixed(2)}+.5,p.y/${CH.toFixed(2)}+.012);gl_Position=vec4((at.xy+vC)/vec2(${COLS}.,at.z)*2.-1.,-p.z*.4,1.);}`;
      const sheet = (frag, clear) => { const m = new THREE.ShaderMaterial({ uniforms: uni, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: `uniform sampler2D map;varying vec2 vU,vC;varying vec3 vN;void main(){vec4 t=texture2D(map,vU);if(t.a<.4||vC.x<.01||vC.x>.99||vC.y<.004||vC.y>.996)discard;${frag}}` }), t = new THREE.WebGLRenderTarget(S, H, { samples: 4 }), out = new THREE.WebGLRenderTarget(S, H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); sc.clear(); for (const b of bodies) { const q = new THREE.Mesh(b.g, m); q.frustumCulled = false; sc.add(q); } renderer.setClearColor(clear, 0); renderer.setRenderTarget(t); renderer.clear(); renderer.render(sc, cam);
        /* keep a plain copy: the smooth-edged original takes nine times the memory */
        const c = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: t.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,u);}' }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), c); q.frustumCulled = false; sc.clear(); sc.add(q); renderer.setRenderTarget(out); renderer.render(sc, cam); renderer.setRenderTarget(null); q.geometry.dispose(); c.dispose(); m.dispose(); t.dispose(); return out.texture; };
      const made = shots ?? [sheet('gl_FragColor=vec4(sqrt(t.rgb),1.);', new THREE.Color(.36, .30, .27)), sheet('vec2 lu=fract(vU*vec2(4.,3.));gl_FragColor=vec4(normalize(vN)*.5+.5,lu.x<.5625&&lu.y<.625&&t.a<.9?.5:1.);', new THREE.Color(.5, .6, .9))]; shots = made; const [sm, sn] = made; renderer.setClearColor(old, oa); for (const b of bodies) b.g.instanceCount = 0;

      const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({ map: { value: sm }, nrm: { value: sn }, car: { value: carV } }, U), ...COVER, side: THREE.DoubleSide,
        vertexShader: `attribute vec4 ia,ib,ic,id;varying vec3 vT;uniform float time;uniform vec3 car;varying vec3 vRel,vR,vF;varying vec2 vU;varying float vS;
          float wr(float a){return atan(sin(a),cos(a));} void main(){ vec3 b=ia.xyz,q=cameraPosition-b; float to=atan(q.x,q.z),body=ia.w+clamp(wr(atan(car.x-b.x,car.z-b.z)-ia.w),-1.2,1.2)*ic.y, rel=wr(to-body), y=clamp(floor(rel/${YSTEP.toFixed(2)}+.5),-2.,2.);
          float t=step(0.,sin(time*ib.z+ib.y)), cell=ib.x+t*${YAWS}.+2.+y; vec2 c=vec2(mod(cell,${COLS}.),floor(cell/${COLS}.)); vF=vec3(sin(to),0.,cos(to)); vR=vec3(vF.z,0.,-vF.x);
          vec2 sq=vec2(position.x*ic.z,position.y*ic.w); vec3 p=b+vR*sq.x*${CW.toFixed(2)}*ib.w+vec3(0.,(sq.y-.012)*${CH.toFixed(2)}*ib.w,0.); vU=(c+vec2(sq.x+.5,sq.y))/vec2(${COLS}.,${rows}.); vS=ic.x; vT=id.xyz; vRel=p-cameraPosition; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: HEAD + `uniform sampler2D map,nrm;varying vec3 vR,vF,vT;varying vec2 vU;varying float vS;void main(){ vec2 px=vU*vec2(${S}.,${H.toFixed(1)}),gx=dFdx(px),gy=dFdy(px);float mip=max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy))));vec4 t=texture2D(map,vU);float a=(t.a*(1.+mip*.22)-.45)/max(fwidth(t.a),.02)+.5;if(a<.2)discard; vec3 al=t.rgb*t.rgb/max(t.a*t.a,.01),n; vec4 q=texture2D(nrm,vU); float ta=max(t.a,.1); n=q.xyz/ta*2.-1.; al=mix(al,al*1.7*vT,smoothstep(.9,.6,q.a/ta)); vec3 N=normalize(vR*n.x+vec3(0.,n.y,0.)+vF*n.z);${LIGHT}${FOGGED}gl_FragColor=vec4(c,clamp(a,0.,1.));${END}` });
      /* the stand is one batch, the trackside groups are split by place so that those behind the camera are skipped */
      const cells /*: Map<String, Person[]> */ = new Map(); L.forEach(q => { const k = q.z < -20 && q.z > -31 && abs(q.x + 20) < 75 ? `stand${floor(q.x / 38)}` : `${floor(q.x / 90)},${floor(q.z / 90)}`, there = cells.get(k); if (there) there.push(q); else cells.set(k, [q]); });
      const bg = new THREE.CircleGeometry(.42, 12); bg.rotateX(-PI / 2); const feet = L.filter(q => q.y > -99 && !(q.z < -20 && q.z > -31 && abs(q.x + 20) < 75)), blobs = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false }), feet.length), M = new THREE.Matrix4(); feet.forEach((q, i) => blobs.setMatrixAt(i, M.makeTranslation(q.x, q.y + .03, q.z))); blobs.computeBoundingSphere(); group.add(blobs);
      for (const Q of cells.values()) { const g = new THREE.InstancedBufferGeometry(), four = () => new Float32Array(Q.length * 4), ia = four(), ib = four(), ic = four(), id = four(), size = new THREE.InstancedBufferAttribute(ib, 4), box = new THREE.Box3(), v = new THREE.Vector3(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); Q.forEach((q, i) => { ia.set([q.x, q.y, q.z, q.a], i * 4); ib.set([cellOf(q.c, q.k, 0), q.ph, q.w, q.s], i * 4); id.set(TINT[q.t], i * 4); ic.set([q.shade, q.sit ? .3 : .55, ...span[q.c * KINDS + q.k]], i * 4); box.expandByPoint(v.set(q.x, q.y + 1, q.z)); q.size = size; q.i = i; }); g.setAttribute('ia', new THREE.InstancedBufferAttribute(ia, 4)); size.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ib', size); g.setAttribute('ic', new THREE.InstancedBufferAttribute(ic, 4)); g.setAttribute('id', new THREE.InstancedBufferAttribute(id, 4)); g.instanceCount = Q.length; const ball = box.getBoundingSphere(new THREE.Sphere()); ball.radius += 2; g.boundingSphere = ball; const m = new THREE.Mesh(g, mat); group.add(m); }
      ready = true;
    }

    /* the closest people get bodies; the rest stay sprites */
    const show = (q, on) => { const { size } = q; if (size) { size.setW(q.i, on ? q.s : 0); size.needsUpdate = true; } };
    const out = { group, L, near: NEAR, cap: CAP, most: CAP, get ready() { return ready; }, get live() { return live.length; }, tick(cam, car, dt) {
      if (!ready) return; carV.copy(car); clock += dt; cam.getWorldDirection(fwd); const c = cam.position, t = U.time.value;
      if (clock > .12) { clock = 0; const R = out.near, S /*: { d: Number, q: Person }[] */ = []; for (const q of L) { const x = q.x - c.x, z = q.z - c.z, d = hypot(x, z, q.y + 1 - c.y); if (d < R && x * fwd.x + z * fwd.z > -2) S.push({ d: d - (q.on ? 1.5 : 0), q }); } S.sort((a, b) => a.d - b.d); const next = new Set(S.slice(0, out.cap).map(s => s.q)); for (const q of live) if (!next.has(q)) { q.on = false; show(q, true); } for (const q of next) if (!q.on) { q.on = true; show(q, false); } live = [...next]; }
      const n = new Array(NC).fill(0); live.forEach((q, i) => {
        const turnTo = clamp(wrapA(atan2(carV.x - q.x, carV.z - q.z) - q.a), -1.2, 1.2), body = q.a + turnTo * (q.sit ? .3 : .55), look = [clamp(wrapA(atan2(carV.x - q.x, carV.z - q.z) - body), -1.1, 1.1), clamp(atan2(q.y + 1.5 - carV.y - .6, hypot(carV.x - q.x, carV.z - q.z)), -.2, .5)], { at, slot, sh } = bodies[q.c], k = n[q.c], w = sin(t * q.w + q.ph);
        n[q.c]++; const was = q.look ?? look[0], now = was + (look[0] - was) * min(1, dt * 7); q.look = now; rig(D.people[q.c], acts[q.c][q.k], .5 + .5 * w, [now, look[1]], BD, i * NB * 12); at.setXYZW(k, q.x, q.y, q.z, body); slot.setX(k, i); const [r, g, b] = TINT[q.t]; sh.setXYZW(k, r, g, b, q.shade);
      });
      if (live.length) bones.needsUpdate = true; bodies.forEach(({ m, g, at, slot, sh }, i) => { m.visible = n[i] > 0; g.instanceCount = n[i]; if (n[i]) at.needsUpdate = slot.needsUpdate = sh.needsUpdate = true; });
    } };
    im.onload = () => { map.needsUpdate = true; photograph(); }; im.src = D.map; return out;
  }

  /* The bodies arrive after the circuit is up, so that they never delay the start */
  /** function none<a>() => a | Null */
  const none = () => null;
  /** function some<a>(x: a) => a | Null */
  const some = x => x;
  let here = false;
  const People = {
    forget() { shots = null; },
    load: o => new Promise(done => { if (here) return done(some(make(o))); const s = document.createElement('script'); s.src = 'js/peopledata.js'; s.onload = () => { here = true; done(some(make(o))); }; s.onerror = () => done(none()); document.head.appendChild(s); })
  };
  window.People = People;
})();
