/* Weather. The first half is plain numbers and runs without a screen: what each kind of weather is, where on the map it stands, how the wind blows and
   how deep the water lies at any spot. The physics reads those numbers; nothing here moves the car. The second half draws it: sky, light,
   haze, rain and snow, wet and white ground, lightning, the headlamps, and the sound of it all. */
(function (root) {
  const { sin, cos, PI, min, max, abs, floor, exp, hypot, random, sqrt } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* cover: how far the light goes from the golden evening to the colours given here. murk: haze. gap: glow of the sun below the cloud.
     zen: sky overhead. lid: how much darker the haze is higher up. band: how tightly the light hugs the horizon. lo: where cloud begins. dimS, dimA: sun and sky light on the scenery.
     film, pool: millimetres of water on the road and in its hollows. wind, gust: m/s. fog: extinction per metre on top of the haze.
     plan, cap: how the autopilot allows for the conditions, as a share of the grip and as a top speed in m/s. */
  const CLEAR = { cover: 0, dens: 1, murk: [.47, .52, .56], gap: [0, 0, 0], zen: [.20, .24, .29], band: 3.4, lo: .30, cloudD: [.25, .27, .30], cloudL: [.48, .53, .58], dimS: [.20, .22, .24], dimA: [.42, .47, .52], sun: 5.2, sunC: [1, .63, .323], hemi: 1, rays: 1, broken: 0, lid: 0,
    water: 0, film: 0, pool: 0, snow: 0, rain: 0, flakes: 0, fog: 0, wind: 0, gust: 0, grip: 1, bolts: 0, lamps: 0, plan: 1, cap: 99 };
  const of = o => ({ ...CLEAR, ...o });
  const TYPES = {
    clear: { name: 'Clear', note: 'Low sun, dry road', p: CLEAR },
    blustery: { name: 'Blustery', note: 'Crosswind in strong gusts', p: of({ cover: .66, dens: 1.1, murk: [.24, .34, .47], gap: [.95, .66, .34], zen: [.045, .12, .27], lo: .33, cloudD: [.07, .09, .14], cloudL: [.80, .78, .78], dimS: [1.45, 1.05, .64], dimA: [.27, .35, .48], sun: 4.6, hemi: .95, rays: .85, broken: .85, lid: .35, wind: 9, gust: 10, plan: .95, cap: 60 }) },
    rain: { name: 'Rain', note: 'Wet road, a little less grip', p: of({ cover: 1, dens: 2.4, murk: [.40, .46, .51], gap: [.10, .09, .06], zen: [.17, .21, .26], lo: .22, cloudD: [.20, .23, .27], cloudL: [.42, .47, .52], dimA: [.38, .43, .49], sun: .7, sunC: [.75, .80, .85], hemi: 1.2, rays: 0, lid: .30, water: 1, film: .2, pool: .9, rain: .55, fog: .0004, wind: 4, gust: 3, grip: .68, lamps: .5, plan: .92, cap: 36 }) },
    storm: { name: 'Thunderstorm', note: 'Standing water, wind and lightning', p: of({ cover: 1, dens: 1.5, murk: [.070, .105, .145], gap: [.90, .44, .15], zen: [.014, .025, .044], band: 15, lo: .20, cloudD: [.012, .019, .030], cloudL: [.120, .165, .22], dimS: [.40, .24, .12], dimA: [.115, .165, .230], sun: 1.3, sunC: [1, .52, .22], hemi: .42, rays: 0, lid: .82, water: 1, film: .8, pool: 4, rain: 1, fog: .0005, wind: 11, gust: 9, grip: .64, bolts: 1, lamps: 1, plan: .78, cap: 25 }) },
    fog: { name: 'Fog', note: 'You see about 150 metres', p: of({ cover: 1, dens: 1.6, murk: [.42, .46, .49], gap: [.62, .44, .24], zen: [.34, .39, .43], lo: .60, cloudD: [.40, .43, .46], cloudL: [.52, .54, .56], dimS: [.46, .38, .28], dimA: [.40, .44, .48], sun: 1.1, sunC: [1, .80, .58], hemi: 1.1, rays: 0, water: .35, fog: .0150, wind: .6, grip: .92, lamps: 1, plan: .97, cap: 30 }) },
    snow: { name: 'Snow', note: 'White road, very little grip', p: of({ cover: 1, dens: 1.8, murk: [.50, .56, .64], gap: [.30, .19, .13], zen: [.34, .40, .48], lo: .24, cloudD: [.34, .38, .45], cloudL: [.56, .60, .67], dimS: [.40, .36, .34], dimA: [.55, .62, .73], sun: 1.5, sunC: [1, .86, .76], hemi: 1.9, rays: 0, snow: 1, flakes: 1, fog: .0022, wind: 4, gust: 3, grip: .36, lamps: .6, plan: .72, cap: 24 }) },
    mixed: { name: 'Changing', note: 'Storms, rain and fog you can see coming' }
  };
  const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, b[k][i], t)) : lerp(a[k], b[k], t); return o; };

  /* Weather that stands somewhere. Between fair skies there are round places of storm, rain, fog and snow, some kilometres apart, and all of them drift with the wind.
     R: smallest and largest radius, m. foot, top: height of the cloud. murk, thick: colour of the rain or fog and its extinction per metre. light: what is left of the daylight on the land below. */
  const FAIR = { ...mix(CLEAR, TYPES.blustery.p, .5), rays: 1 }, GRID = 3500, NEAR = 6, STEPS = 8, SUNX = .940, SUNY = -.342, RISE = .295;
  const CELL = {
    storm: { R: [1250, 1650], foot: 700, top: 2700, murk: [.065, .092, .128], thick: .0017, light: .34, streak: 1, anvil: 1, say: 'Into the thunderstorm' },
    rain: { R: [1000, 1500], foot: 620, top: 1500, murk: [.30, .345, .40], thick: .0014, light: .62, streak: .8, anvil: 0, say: 'Into the rain' },
    snow: { R: [1100, 1600], foot: 540, top: 1350, murk: [.50, .56, .64], thick: .0021, light: .80, streak: .35, anvil: 0, say: 'Into the snow' },
    fog: { R: [700, 1050], foot: 0, top: 95, murk: [.50, .51, .52], thick: .0150, light: 1, streak: 0, anvil: 0, say: 'Into the fog' }
  };

  /* Hollows in the road. One small repeating picture gives the depth for the wheels and the drawing alike, so water is where you see it. */
  const PN = 128, POOL = (() => {
    let s = 77; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647, A = [8, 16, 32].map(p => [p, Float32Array.from({ length: p * p }, rn)]), D = new Uint8Array(PN * PN);
    for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) { let v = 0, a = .56; for (const [p, G] of A) { const X = x / PN * p, Y = y / PN * p, i = floor(X), j = floor(Y), u = smooth(0, 1, X - i), w = smooth(0, 1, Y - j), g = (q, r) => G[(r % p) * p + q % p]; v += a * lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), w); a *= .5; } D[y * PN + x] = clamp((v / .98 - .5) * 1.5 + .5, 0, 1) * 255; } return D;
  })();
  const read = (u, v) => { u = (u - floor(u)) * PN - .5; v = (v - floor(v)) * PN - .5; const i = floor(u), j = floor(v), f = u - i, g = v - j, a = i & 127, b = i + 1 & 127, c = (j & 127) * PN, d = (j + 1 & 127) * PN; return (lerp(lerp(POOL[c + a], POOL[c + b], f), lerp(POOL[d + a], POOL[d + b], f), g)) / 255; };
  const hollow = (x, y) => { const n = read(x / 36, y / 36) * .62 + read(y / 9 + .31, x / 9 + .31) * .38; return smooth(.56, .74, n); };

  class Climate {
    constructor(type) { this.t = 0; this.wind = [0, 0]; this.sunK = 1; this.film = (x, y) => { const p = this.p; return p.film + (p.pool > 0 ? p.pool * hollow(x, y) : 0); }; this.set(type); }
    /* T: the track. base: the air between the places, or the same weather everywhere. near: the places in sight, the furthest first. now: where the car is. */
    set(type, T = this.T) {
      this.T = T; this.type = TYPES[type] ? type : 'clear'; this.near = []; this.now = this.type; this.shade = 0; this.toward = 2.2; const place = this.type === 'mixed'; this.base = this.p = place ? FAIR : TYPES[this.type].p;
      if (place) { const i = T && T.start === undefined ? 0 : T ? floor(T.start / T.ds) : 0, h = T ? Math.atan2(T.ty[i], T.tx[i]) : 0; this.seed = api.seed ?? floor(random() * 1e6); this.from = T ? [T.x[i], T.y[i]] : [0, 0]; this.map = new Map(); this.dry = 0; this.was = this.from; this.since = this.t; this.toward = h + PI + (this.hash(1, 2) - .5) * .7; this.pace = T && T.endless ? 3 : 13; { const s = Math.atan2(SUNY, SUNX), d = Math.atan2(sin(h - s), cos(h - s)); this.ahead = abs(d) < .56 ? s + (d < 0 ? -.56 : .56) : h + (this.hash(3, 4) - .5) * .3; } this.now = 'clear'; this.place(...this.from, T ? T.z[i] : 0); }
      this.blow();
    }
    /* Changing weather, to go on with later: which sky it is, how far the wind has carried it, and the places that were moved or have been announced. */
    keep() { return this.type === 'mixed' ? { seed: this.seed, t: this.t, since: this.since, dry: this.dry, places: [...this.map].filter(([, c]) => c && (c.said || c.moved)).map(([k, c]) => [k, c.a, c.said]) } : null; }
    resume(d, p) {                                                             // on the same track. p: where the car is
      if (!d || this.type !== 'mixed') return false; const old = api.seed; api.seed = d.seed; this.set('mixed'); api.seed = old; this.t = d.t; this.since = d.since; this.dry = d.dry; this.was = [p[0], p[1]];
      for (const [k, a, said] of d.places) { const i = Math.round(k / 1e5), c = this.make(i, k - i * 1e5); if (c) { c.a = [...a]; c.moved = true; c.said = said; this.map.set(k, c); } } this.place(...p); this.blow(); return true;
    }
    hash(i, j) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(this.seed, 974634777) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
    make(i, j) {                                                              // one square of the sky; its corner is where the drive began, and it moves with the wind
      const r = k => this.hash(i * 7 + k, j * 13 - k), first = i === 0 && j === 0, T = this.T, wild = !!T && T.endless; let a = [(i + (r(1) - .5) * .5) * GRID, (j + (r(2) - .5) * .5) * GRID], kind = 'storm', R = r(4);
      if (first) { const h = this.ahead; a = [cos(h) * 4200, sin(h) * 4200]; R = .3; }   // the first storm stands ahead of the start
      else { const f = CELL.storm.R[1]; if (r(3) > .74 || hypot(...a) < f + 1500 || hypot(a[0] - cos(this.ahead) * 4200, a[1] - sin(this.ahead) * 4200) < f + 1400) return null; const b = a[0] * SUNX + a[1] * SUNY; if (b > 0 && abs(a[0] * SUNY - a[1] * SUNX) < f * 1.2) return null; }
      const x = this.from[0] + a[0], y = this.from[1] + a[1], z = wild ? T.land(x, y, 0, 2) : T ? this.from2 ||= T.z[0] : 0, high = wild && T.Q ? T.Q.mtn : 0, dry = wild && T.Q ? T.Q.des : 0;
      if (!first) { const q = r(5); kind = high > .45 ? q < .50 ? 'snow' : q < .75 ? 'storm' : q < .88 ? 'fog' : 'rain' : dry > .5 ? 'storm' : q < .40 ? 'storm' : q < .70 ? 'rain' : 'fog'; }
      const C = CELL[kind], low = max(z, 0); return { kind, C, a, R: lerp(C.R[0], C.R[1], R), foot: C.foot ? max(C.foot, low + 480) : 0, top: C.foot ? C.top + (r(6) - .5) * 300 : low + C.top, light: C.light, said: false };
    }
    place(x, y, z, dt = 0) {
      const T0 = this.T && this.T.endless;
      const d = (this.t - this.since) * this.pace, D = [cos(this.toward) * d, sin(this.toward) * d], u = x - this.from[0] - D[0], v = y - this.from[1] - D[1], I = Math.round(u / GRID), J = Math.round(v / GRID), L = []; let news = null;
      if (this.map.size > 400) this.map.clear();
      for (let i = I - 2; i <= I + 2; i++) for (let j = J - 2; j <= J + 2; j++) { const k = i * 1e5 + j; let c = this.map.get(k); if (c === undefined) this.map.set(k, c = this.make(i, j)); if (!c) continue; c.x = this.from[0] + c.a[0] + D[0]; c.y = this.from[1] + c.a[1] + D[1]; c.far = hypot(c.x - x, c.y - y); c.rank = c.far + (c.kind === 'storm' ? -1200 : c.kind === 'fog' ? min(1500, c.far * .5) : 0); if (c.far < 9400) L.push(c); }
      L.sort((a, b) => a.rank - b.rank); const edge = L[NEAR] ? L[NEAR].rank : 1e9; L.length = min(L.length, NEAR); L.sort((a, b) => a.far - b.far); let p = this.base, most = 0, top = 'clear', shade = 0;
      for (const c of L) {
        c.fade = smooth(9400, 7600, c.far) * smooth(edge, edge - 600, c.rank); c.w = c.fade * (1 - smooth(.55, 1.05, c.far / c.R)); const w = c.foot ? c.w : c.w * (1 - smooth(c.top - 45, c.top + 5, z));
        if (w > 0) { p = mix(p, TYPES[c.kind].p, w); if (w > most) { most = w; top = c.kind; } } if (w > .12 && !c.said) { c.said = true; news = c.C.say; } if (w < .02 && c.said) { c.said = false; news = 'The sky is clearing'; }
        if (c.foot) { const ox = c.x - x, oy = c.y - y, b = ox * SUNX + oy * SUNY, q = c.R * c.R * 1.15 - ox * ox - oy * oy + b * b; if (q > 0) { const s = sqrt(q), a = z + max(0, b - s) * RISE, e = z + max(0, b + s) * RISE; shade = max(shade, c.fade * smooth(0, 350, min(e, c.top) - max(a, c.foot))); } }
      }
      /* On open roads you could drive round it all for a long time. After a while in the dry the most fitting place comes across the car's way, faster the longer it takes. */
      if (T0 && dt > 0) { this.dry = most > .5 ? 0 : this.dry + dt; const go = hypot(x - this.was[0], y - this.was[1]) || 1, hx = (x - this.was[0]) / go, hy = (y - this.was[1]) / go; let q = null, b = 1e9; if (this.dry > 40) for (const c of L) { const e = c.far - 1800 * ((c.x - x) * hx + (c.y - y) * hy) / max(1, c.far); if (e < b) { b = e; q = c; } } if (q && q.far > q.R * .3) { const m = min(22, 6 + (this.dry - 40) * .12) * dt / q.far; q.moved = true; const mx = (q.x - x) * m, my = (q.y - y) * m; q.a[0] -= mx; q.a[1] -= my; q.x -= mx; q.y -= my; } this.was = [x, y]; }
      this.near = L.reverse(); this.p = p; this.now = most > .3 ? top : 'clear'; this.shade = shade; return news;
    }
    blow() {                                                                   // slow swells and quick gusts; the direction wanders
      const p = this.p, t = this.t, g = max(0, .34 * sin(t * .39) + .30 * sin(t * .83 + 1.3) + .24 * sin(t * 1.9 + 4) + .12 * sin(t * 4.3 + 2) + .10), a = this.toward + .30 * sin(t * .061) + .10 * sin(t * .37), v = p.wind + p.gust * min(1, g * 1.25);
      this.gust = v; this.wind[0] = cos(a) * v; this.wind[1] = sin(a) * v; this.sunK = 1 - p.broken * smooth(.35, .75, .5 + .30 * sin(t * .17 + .6) + .22 * sin(t * .29 + 2)); this.sunK *= 1 - .94 * this.shade;
    }
    tick(dt, x, y, z) { this.t += dt; const news = this.type === 'mixed' && x !== undefined ? this.place(x, y, z, dt) : null; this.blow(); return news; }   // news: a line for the driver when the weather changes
  }
  const api = { TYPES, Climate, hollow }; root.Weather = api; if (typeof module !== 'undefined') { module.exports = api; return; }

  /* ---------------------------------------------------------------- drawing ---- */
  const A = Nature.AIRU, clock = { value: 0 }, G = { poolT: { value: null }, org: { value: new THREE.Vector2() }, waterK: { value: 0 }, poolK: { value: 0 }, rainK: { value: 0 }, flashK: { value: 0 }, wxT: clock };
  const poolTex = () => { const t = new THREE.DataTexture(POOL, PN, PN, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };

  /* Teaches a material to lie under snow, and a road to hold puddles that rain falls into. Call it after the material has its own changes. */
  api.ground = (mat, name, road) => {
    const old = mat.onBeforeCompile; mat.customProgramCacheKey = () => 'wx' + name; if (road) G.poolT.value ||= poolTex();
    mat.onBeforeCompile = (s, r) => {
      if (old) old.call(mat, s, r); Object.assign(s.uniforms, G);
      s.fragmentShader = 'uniform sampler2D poolT;uniform vec2 org;uniform float waterK,poolK,rainK,flashK,wxT;float wxH(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}\n' + s.fragmentShader
        .replace('#include <normal_fragment_begin>', `float wxP=0.,sk=snowK; vec3 wxW=vRel+cameraPosition; vec2 wxQ=vec2(wxW.x,-wxW.z)+org;
          ${road ? `if(waterK+sk>0.){ float n=texture2D(poolT,wxQ/36.).r*.62+texture2D(poolT,wxQ.yx/9.+.31).r*.38; wxP=smoothstep(.52,.66,n)*poolK; diffuseColor.rgb*=1.-.45*wxP; roughnessFactor=mix(roughnessFactor,.05,wxP);
            float w=sk*(.50+.42*smoothstep(.36,.60,n)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.76,.82),w); roughnessFactor=max(mix(roughnessFactor,.62,w),flashK); }`
          : `if(sk>0.){ float up=dot(normalize(vNormal),(viewMatrix*vec4(0.,1.,0.,0.)).xyz); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88)*(.88+.14*fract(sin(dot(floor(wxQ*6.),vec2(12.9,78.2)))*437.5)),sk*.93*smoothstep(.42,.78,abs(up))); }`}
          #include <normal_fragment_begin>`)
        .replace('#include <emissivemap_fragment>', road ? `if(wxP>0.){ vec3 n=vec3(0.,1.,0.); float D=length(vRel); if(rainK>0.&&D<26.) for(int k=0;k<2;k++){ vec2 g=wxQ*(k==0?3.1:4.3)+float(k)*7.7,c=floor(g),f=fract(g)-.5; float h=wxH(c),t=fract(wxT*1.5+h); f-=(vec2(wxH(c+3.),wxH(c+9.))-.5)*.4; float r=length(f),q=r-t*.42; n.xz+=f/(r+.02)*sin(q*46.)*exp(-abs(q)*22.)*(1.-t)*.55*rainK*(1.-D/26.)*vec2(1.,-1.); }
          normal=normalize(mix(normal,(viewMatrix*vec4(normalize(n),0.)).xyz,wxP)); }\n#include <emissivemap_fragment>` : '#include <emissivemap_fragment>');
    };
  };

  /* The sky is drawn last, so pixels already covered by trees and road cost nothing. The clouds of the places on the map are drawn over it where they stand:
     side: the flank of a cloud, seen from outside. belly: its underside, seen from below, found by stepping along the view until it meets the lumps. anvil: the flat top of a storm, spreading far beyond it. */
  const CLOUDS = `
    float fluff(vec2 p,float l){ return textureLod(noi,p,l).r*.72+textureLod(noi,p*4.+.37,l+2.).g*.28; }
    float heap(vec2 p,float l){ return abs(textureLod(noi,p,l).b-.5)*2.6*.62+abs(textureLod(noi,p*3.+.21,l+1.6).g-.5)*2.6*.38; }
    /* how high the underside hangs over a spot: soft lumps, and a ragged rim that lifts towards the flank */
    float belly(vec2 P,float R,vec2 id,float foot,float l){ vec4 n=textureLod(noi,P/1900.+id,l); return foot+130.*smoothstep(.55,1.05,length(P)/R+(n.g-.5)*.4)-150.*smoothstep(.30,.75,n.b); }
    vec3 clouds(vec3 c,vec3 v){ float H=max(length(v.xz),.0005),g=v.y/H,cy=cameraPosition.y; vec2 d=v.xz/H,S=normalize(SUN.xz); vec3 far=airCol(v,0.); float sun=max(dot(v,SUN),0.),sun8=pow(sun,8.);
      for(int i=0;i<6;i++){ if(float(i)>=lid.y)break; vec4 A=wxA[i],E=wxD[i]; { vec2 o=A.xy-cameraPosition.xz; float b=dot(o,d),q=dot(o,o)-b*b,R=A.z*(E.w>0.?2.7:1.36); if(q>R*R||(b<0.&&dot(o,o)>R*R))continue; } if(E.x>0.){ vec2 o=A.xy-cameraPosition.xz; float b=dot(o,d),dark=1.-wxC[i].x; vec2 id=vec2(A.z*.137,A.z*.071);
        if(E.w>0.&&g>.002){ float t=(E.y*.96-cy)/g; vec2 P=d*t-o; float R=A.z*2.3,e=length(P-S*A.z*-.35)/R; if(e<1.&&t<26000.){ float n=fluff(P/5200.+id,log2(1.+t/9000.)); c=mix(c,mix(mix(vec3(.60,.52,.52),vec3(1.10,.86,.66),clamp(n*1.3-.15,0.,1.))*(.72+.5*sun8),far,1.-exp(-t*.00005)),smoothstep(1.,.35,e+(n-.5)*.9)*.80*E.z); } }
        float R=A.z*1.22,x=(o.y*d.x-o.x*d.y)/R; if(b>0.&&abs(x)<1.&&dot(o,o)>R*R){ float t=max(b-.45*R,60.),y=cy+g*t,T=E.y-E.x,hh=(y-E.x)/T; if(y>E.x-200.&&hh<1.12&&abs(x)<1.12-.42*hh){
          float l=log2(1.+t/2600.); vec2 p=vec2(x*R/2400.+atan(o.y,o.x)*.4775,y/2400.)+id; float n=heap(p,l),f=textureLod(noi,p*2.,l+1.).r,best=-1.,near=1e9; vec3 N=vec3(0.),C0=vec3(o.x,E.x-cy,o.y); 
          for(int k=0;k<7;k++){ float h=float(k)/6.,an=float(k)*2.4+A.z,r=A.z*(.60-.20*h)*min(1.,T/1500.); vec3 C=C0+vec3(cos(an)*A.z*(.52-.30*h),r*.62+h*(T-1.55*r),sin(an)*A.z*(.52-.30*h)); r*=.80+.42*n; float bb=dot(C,v),q=1.-(dot(C,C)-bb*bb)/(r*r); if(q>best)best=q; if(q>0.){ float z=bb-r*sqrt(q); if(z<near){ near=z; N=(v*z-C)/r; } } }
          if(best>0.){ vec2 gr=vec2(f-textureLod(noi,p*2.+vec2(.035,0.),l+1.).r,f-textureLod(noi,p*2.+vec2(0.,.035),l+1.).r); vec3 side=vec3(-d.y,0.,d.x); N=normalize(N+(side*gr.x+vec3(0.,gr.y,0.))*3.4); float h=clamp((y-E.x)/T,0.,1.),a=smoothstep(0.,.16,best+(f-.5)*.12)*smoothstep(-90.,70.,y-E.x+(f-.5)*160.),lit=smoothstep(-.35,.95,dot(N,SUN)+.12*N.y+(n-.4)*.35);
            vec3 k=mix(vec3(.215,.25,.335)*(.80+.35*N.y),vec3(1.42,1.03,.70),lit); { float w=1.-dark*1.12; k=mix(mix(vec3(.26,.30,.35)*w*w,vec3(.52,.57,.62)*w,clamp(.35+n*.6+lit*.3,0.,1.)),k,smoothstep(-.05,.42,(cy+g*max(b-.95*A.z,200.)-E.x)/T+(n-.4)*.25)); } k+=vec3(1.1,.66,.32)*sun8*(1.-smoothstep(.0,.45,best))*.9; c=mix(c,mix(k,far,1.-exp(-t*.00005)),a*E.z); } } }
        if(g>.0005&&cy<E.x-40.){ float Q=A.z*1.08,q=Q*Q-dot(o,o)+b*b; if(q>0.){ float s=sqrt(q),ta=max(max(b-s,0.),(E.x-150.-cy)/g),tb=min(b+s,(E.x+131.-cy)/g); if(tb>ta){
          float l=clamp(log2(max(ta,1.)*.0004/max(g,.08)),3.2,5.5),w=1.-dark*1.12,dt=(tb-ta)/9.,t=tb,f0=-1.,top=-1e4,on=0.,in0=0.,W=A.z*mix(.70,.97,min(1.,(E.y-E.x)/1500.));
          for(int k=0;k<10;k++){ float u=ta+dt*float(k),f=cy+g*u-belly(d*u-o,A.z,id,E.x,l); if(k==0)in0=smoothstep(-130.,20.,f); on=max(on,smoothstep(-15.,75.,f)*smoothstep(1.06,.80,length(d*u-o)/W)); if(f>0.&&top<=0.)t=k==0?ta:u-dt*f/max(f-f0,1.); top=max(top,f); f0=f; }
          vec2 P=d*t-o,p=P/1900.+id; float r=length(P)/A.z,y0=belly(P,A.z,id,E.x,l),face=belly(P-d*90.,A.z,id,E.x,l)-y0,sunny=belly(P+S*90.,A.z,id,E.x,l)-y0,n=fluff(p*1.7+.13,max(l-2.2,0.)),thin=smoothstep(.60,1.12,r+(n-.5)*.3);
          vec3 k=mix(vec3(.26,.30,.35)*w*w,vec3(.52,.57,.62)*w,clamp(.36+face*.0030+sunny*.0016+(n-.5)*1.1+.25*thin,0.,1.)); k+=vec3(.85,.50,.22)*thin*sun8*.16; c=mix(c,mix(k,far,1.-exp(-t*.00004)),clamp(mix(on+(n-.5)*3.*on*(1.-on),smoothstep(-25.,75.,top)*smoothstep(1.06,.80,r*A.z/W+(n-.5)*.3),in0),0.,1.)*E.z); } } }
        } c=veil1(c,v*1e5,i,E.x>0.?E.x+120.:A.w); } return c; }`;
  api.dome = (scene, noi) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { ...A, noi, cube: { value: null }, flash: { value: 0 }, near: { value: 1 }, bolt: { value: new THREE.Vector3(1, 0, 0) } },
      vertexShader: 'varying vec3 d;void main(){d=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.)*mat3(viewMatrix);gl_Position=vec4(position.xy,.9999999,1.);}',
      fragmentShader: `varying vec3 d;uniform samplerCube cube;uniform sampler2D noi;uniform float flash,near;uniform vec3 bolt;${Nature.AIR}${CLOUDS} void main(){ if(under.x>.5||under.x>.2&&d.y<-.03*length(d)){ gl_FragColor=vec4(seaCol(normalize(d)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\nreturn; } vec3 c=textureCube(cube,d).rgb; if(lid.y>.5&&d.y>-.35*length(d))c=clouds(c,normalize(d));
        if(flash>0.){ float s=dot(normalize(d),bolt),l=dot(c,vec3(.3,.5,.2)); c+=flash*vec3(.62,.70,1.)*(.10*near+min(l,.6)*3.2)*(.30*near+1.7*exp((s-1.)*mix(70.,5.,near))); }
        gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); return m;
  };

  /* Rain and snow: drops that hang in the world around the eye. The streak is the path a drop takes past the eye in a sixtieth of a second or so. */
  function drops(scene, low) {
    const N = low ? 1500 : 3600, g = new THREE.InstancedBufferGeometry(), S = new Float32Array(N * 4), B = new THREE.Vector3(26, 15, 26); for (let i = 0; i < N * 4; i++) S[i] = random();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('sd', new THREE.InstancedBufferAttribute(S, 4));
    const u = { off: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, mid: { value: new THREE.Vector3() }, box: { value: B }, wide: { value: .003 }, time: { value: 0 }, soft: { value: 0 }, near: { value: 1 }, px: { value: .001 }, col: { value: new THREE.Vector3() }, al: { value: .4 } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 sd;uniform vec3 off,vel,mid,box;uniform float wide,time,soft,near,px;varying vec2 q;varying float a;
      void main(){ vec3 p=mod(sd.xyz*box+off-mid,box)-box*.5+mid; p+=soft*vec3(sin(time*1.3+sd.w*40.),sin(time*.9+sd.w*70.)*.4,cos(time*1.1+sd.w*55.))*.35; vec3 r=p-cameraPosition; float D=length(r),w=max(wide*(.7+.6*sd.w),D*px); vec3 s=vel*(.75+.5*sd.w); float L=length(s); vec3 ax=L>.0001?s/L:vec3(0.,1.,0.); L=max(L,w*2.); vec3 si=cross(ax,r); si/=max(length(si),.001);
        a=smoothstep(near,near+.9,D)*(1.-smoothstep(box.x*.34,box.x*.5,D))*min(1.,wide*1.6/w); q=vec2(position.x,position.y*2.-1.); p+=si*position.x*w+ax*(position.y-.5)*L; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec2 q;varying float a;uniform vec3 col;uniform float al,soft;void main(){ float e=soft>.5?max(0.,1.-dot(q,q)):(1.-q.x*q.x)*(1.-q.y*q.y); gl_FragColor=vec4(col,a*al*e);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m); const W = new THREE.Vector3(), F = new THREE.Vector3(), last = new THREE.Vector3(), cv = new THREE.Vector3(); let seen = false;
    const fall = (cam, c, dt, inside, light) => {
      const p = c.p, n = max(p.rain, p.flakes); m.visible = n > .02; if (!m.visible) { seen = false; return; } const snow = p.flakes > p.rain; g.instanceCount = floor(N * n);
      if (dt > 0) { cv.copy(cam.position).sub(last).divideScalar(dt); if (!seen || cv.length() > 130) cv.set(0, 0, 0); } last.copy(cam.position); seen = true;
      W.set(c.wind[0] * (snow ? .8 : .7), snow ? -1.5 : -8.6, -c.wind[1] * (snow ? .8 : .7)); const o = u.off.value.addScaledVector(W, dt); for (const k of ['x', 'y', 'z']) o[k] = ((o[k] % B[k]) + B[k]) % B[k];
      cam.getWorldDirection(F); u.mid.value.copy(cam.position).addScaledVector(F, 6.5); u.vel.value.copy(W).sub(cv).multiplyScalar(snow ? .010 : .021); u.time.value = c.t; u.soft.value = snow ? 1 : 0; u.wide.value = snow ? .017 : .0042; u.near.value = inside ? 1.9 : .5; u.px.value = Math.tan(cam.fov * PI / 360) * 1.1 / innerHeight; u.al.value = snow ? .95 : .5; u.col.value.set(...light).multiplyScalar(snow ? 1.7 : 2.3);
    }; fall.mesh = m; return fall;
  }

  /* A bolt: a jagged path from cloud to ground with a few branches, drawn as ribbons that always face the eye */
  function bolts(scene) {
    const CAP = 420, g = new THREE.BufferGeometry(), a = new Float32Array(CAP * 12), b = new Float32Array(CAP * 12), w = new Float32Array(CAP * 12), I = []; for (let i = 0; i < CAP; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('to', new THREE.BufferAttribute(b, 3)); g.setAttribute('w', new THREE.BufferAttribute(w, 3)); g.setIndex(I);
    const u = { k: { value: 0 }, asp: { value: 1 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute vec3 to,w;uniform float asp;varying float s,o;void main(){vec4 A=projectionMatrix*viewMatrix*vec4(position,1.),B=projectionMatrix*viewMatrix*vec4(to,1.);s=w.x;o=w.z;vec2 d=(B.xy/B.w-A.xy/A.w)*vec2(asp,1.);d/=max(length(d),1e-5);if(w.y<0.)d=-d;A.xy+=vec2(-d.y/asp,d.x)*w.x*abs(w.y)*A.w;gl_Position=A;if(A.w<1.||B.w<1.)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: 'varying float s,o;uniform float k;void main(){float e=1.-abs(s);gl_FragColor=vec4(vec3(.62,.72,1.)*e*e*o*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 1.2; m.visible = false; scene.add(m);
    const build = (x, z, ground, top, thin = 1) => {
      const L = []; const run = (p, q, n, wide, lum, deep) => { let P = [p, q]; for (let s = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * .13; P.length < n; s *= .56) { const O = [P[0]]; for (let i = 1; i < P.length; i++) { const A = P[i - 1], B = P[i]; O.push([(A[0] + B[0]) / 2 + (random() - .5) * 2 * s, (A[1] + B[1]) / 2 + (random() - .5) * s * .7, (A[2] + B[2]) / 2 + (random() - .5) * 2 * s], B); } P = O; }
        for (let i = 1; i < P.length; i++) { const f = deep ? 1 - i / P.length * .8 : 1; L.push([P[i - 1], P[i], wide * f, lum * f]); if (deep < 2 && random() < (deep ? .05 : .085)) { const h = P[i], r = (h[1] - ground) * (.25 + random() * .35), an = random() * 6.3; if (r > 25) run(h, [h[0] + cos(an) * r, h[1] - r * (.7 + random() * .5), h[2] + sin(an) * r], 12, wide * .5, lum * .45, deep + 1); } } };
      /* it comes out of the cloud, so its top is lost in it */
      run([x + (random() - .5) * 260, top, z + (random() - .5) * 260], [x, ground, z], 50, .0021 * thin, 9, 0); for (const s of L) s[3] *= .04 + .96 * smooth(top, lerp(ground, top, .55), s[0][1]); let n = 0;
      const put = (s, wide, lum) => { for (const [e, side, far] of [[0, -1, 0], [0, 1, 0], [1, -1, 1], [1, 1, 1]]) { const k = n * 3, p = far ? s[1] : s[0], q = far ? s[0] : s[1]; a.set(p, k); b.set(q, k); w[k] = side; w[k + 1] = far ? -wide : wide; w[k + 2] = lum; n++; } };
      for (const s of L.slice(0, CAP - 50)) put(s, s[2], s[3]); for (let i = 1; i < 50 && n < CAP * 4 - 4; i++) if (L[i] && L[i][2] > .002 * thin) put(L[i], .016 * thin, .06 * L[i][3]); g.setDrawRange(0, n / 4 * 6); for (const k of ['position', 'to', 'w']) g.attributes[k].needsUpdate = true;
    };
    return { build, show(k, asp) { m.visible = k > .02; u.k.value = k; u.asp.value = asp; } };
  }

  /* Everything a world needs to wear its weather. o: { renderer, scene, U, low, skyMat, dome, pm, sunL, hemi, sunDir, haze, thick, hemi0, sun0, soaked, origin(),
       cams: [[CubeCamera, scene], ...] the first one draws the sky, env(): the cube to light the scene with, seen(cube): told when the sky changes, wet(p, w): colours the ground } */
  api.rig = o => {
    const { renderer, scene, U, low, skyMat, dome, pm, sunL, hemi } = o, D = dome.material.uniforms, SK = skyMat.uniforms, rainfall = drops(scene, low), bolt = bolts(scene), calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .22 : 1;
    const first = o.cams[0][0], cubeA = first.renderTarget; const lights = o.cams.length > 1 ? o.cams.slice(1) : o.cams; let other = null, local = cubeA, env = null, job = null, c = null, flash = 0, hit = null, wait = 4, light = [1, 1, 1]; const out = { rain: rainfall.mesh, rays: 1, haze: null, thunder: [], get env() { return env; }, get flash() { return flash; }, get baking() { return !!job; } }, V = new THREE.Vector3(), Q = new THREE.Vector3(), hz = new THREE.Color();
    const v3 = (u, a, f = 0, t) => u.value.set(a[0] + (t ? t[0] * f : 0), a[1] + (t ? t[1] * f : 0), a[2] + (t ? t[2] * f : 0));
    const air = (b, p, f, k, n) => { v3(A.murk, b.murk, f, [.16, .19, .27]); v3(A.gapC, b.gap); v3(A.dimS, p.dimS); v3(A.dimA, p.dimA, f, [.85, 1.0, 1.35]); A.wx.value.set(b.fog, p.snow, k, A.wx.value.w); A.lid.value.set(b.lid, n, b.cover); U.wet.value = p.cover; U.dens.value = scene.fog.near = o.haze * (1 + (b.dens - 1) * o.thick); scene.fog.far = p.cover; };   // b: the air, p: the light where the car is
    const places = O => { let k = 1; c.near.forEach((q, i) => { const C = q.C, f = q.fade; A.wxA.value[i].set(q.x - (O ? O[0] : 0), (O ? O[1] : 0) - q.y, q.R, q.top); A.wxB.value[i].set(...C.murk, C.thick * f); A.wxC.value[i].set(lerp(1, C.light, f), q.kind === 'snow' ? f : 0, C.streak, 1); A.wxD.value[i].set(q.foot, q.top, f, C.anvil); k *= lerp(1, lerp(1, C.light, f), 1 - smooth(.55, 1.05, q.far / q.R)); }); A.wxC.value[0].w = 1 / k; const E = c.near.map(q => q.far - q.R * 1.05), n = E.length; A.wxC.value[1].w = min(1e6, ...E); A.wxC.value[2].w = min(1e6, ...E.slice(0, max(0, n - 1))); return c.near.length; };
    const paint = p => { SK.wet.value = p.cover; v3(SK.zen, p.zen); v3(SK.cloudD, p.cloudD); v3(SK.cloudL, p.cloudL); SK.lo.value = p.lo; SK.band.value = p.band; SK.shaft.value = p.rain; };
    /* One face of one cube at a time, so that a turn in the weather never costs a whole frame */
    const face = (cc, sc, i) => { if (cc.coordinateSystem !== renderer.coordinateSystem) { cc.coordinateSystem = renderer.coordinateSystem; cc.updateCoordinateSystem(); } cc.updateMatrixWorld(true); const t = cc.renderTarget, gm = t.texture.generateMipmaps, tm = renderer.toneMapping, was = renderer.getRenderTarget(); renderer.toneMapping = THREE.NoToneMapping; t.texture.generateMipmaps = gm && i === 5; renderer.setRenderTarget(t, i); renderer.render(sc, cc.children[i]); renderer.setRenderTarget(was); t.texture.generateMipmaps = gm; renderer.toneMapping = tm; };
    const relight = () => { const e = pm.fromCubemap(o.env(local)); scene.environment = e.texture; if (env) env.dispose(); env = e; };
    const all = p => { air(p, p, 0, 1, 0); paint(p); for (const [cc, sc] of o.cams) for (let i = 0; i < 6; i++) face(cc, sc, i); };
    const ground = p => { const w = max(p.water, p.snow * .15); G.waterK.value = p.water; G.poolK.value = max(min(1, p.pool / .9), 0); G.rainK.value = p.rain; o.wet(p, w, c); };
    /* start afresh in this weather */
    out.set = climate => { c = climate; job = null; first.renderTarget = local = cubeA; all(c.base); relight(); D.cube.value = cubeA.texture; o.seen(cubeA); lit0 = c.base; flash = 0; hit = null; bolt.show(0, 1); out.thunder.length = 0; wait = 3.5; ground(c.p); out.tick(null, 0); };
    let lit0 = null;
    const apart = (a, b) => max(abs(a.cover - b.cover) * 1.2, abs(a.cloudL[1] - b.cloudL[1]) * 2.2, abs(a.murk[1] - b.murk[1]) * 2.2, abs(a.zen[1] - b.zen[1]) * 2.2);
    const turn = () => {                                                       // under a storm the road and the car mirror the storm: draw the light again, one side a frame, whenever it has changed enough
      if (c.type !== 'mixed') return; if (!job && apart(lit0, c.p) > 1 / STEPS) { if (o.cams.length === 1) other ||= new THREE.WebGLCubeRenderTarget(cubeA.width / 2, { type: THREE.HalfFloatType, generateMipmaps: cubeA.texture.generateMipmaps, minFilter: cubeA.texture.minFilter }); job = { p: c.p, i: 0 }; }
      if (!job) return; const F = lights.length * 6; if (job.i === F) { lit0 = job.p; job = null; if (other) local = other; relight(); o.seen(local); return; }
      const [cc, sc] = lights[floor(job.i / 6)]; if (other) first.renderTarget = other; air(job.p, job.p, 0, 1, 0); paint(job.p); face(cc, sc, job.i++ % 6);
    };
    const go = (x, z, r, a, foot, dir) => { const g = exp(-max(0, r - 2200) / 1500); hit = { t: 0, r, g, dir: new THREE.Vector3(cos(a), .75, sin(a)).normalize(), again: .13 + random() * .12, pow: lerp(1, clamp(1.25 - r / 4200, .45, 1.1), g) }; D.near.value = g; D.bolt.value.copy(dir).normalize(); bolt.build(x, z, foot[0], foot[1], clamp(2600 / r, .45, 1)); out.thunder.push({ at: c.t + r / 343, r, side: clamp((sin(a) * V.x - cos(a) * V.z) / max(hypot(V.x, V.z), .01), -1, 1) }); wait = 3.2 + random() ** 1.5 * 9; };
    const strike = cam => {
      cam.getWorldDirection(V); const E = cam.position; if (c.type === 'mixed') { const O = o.origin ? o.origin() : null, S = c.near.filter(q => q.kind === 'storm' && q.fade > .5 && q.far < 8500); if (!S.length) { wait = 2; return; } let best = null;
        for (let i = 0; i < 5; i++) { const q = S[floor(random() * S.length)], h = random() * 6.3, u = q.R * .8 * sqrt(random()), x = q.x - (O ? O[0] : 0) + cos(h) * u - E.x, z = (O ? O[1] : 0) - q.y + sin(h) * u - E.z, r = hypot(x, z), s = (x * V.x + z * V.z) / r + random() * .5; if (r > 320 && (!best || s > best.s)) best = { x, z, r, s, q }; }
        if (!best) { wait = 1; return; } const { x, z, r, q } = best; go(E.x + x, E.z + z, r, Math.atan2(z, x), [min(E.y, q.foot) - 160, q.foot + 60], new THREE.Vector3(x, r > 2500 ? q.foot + 350 - E.y : r * .22, z)); return; }
      const r = 500 + random() ** 1.4 * 3000, a = Math.atan2(V.z, V.x) + (random() < .72 ? (random() - .5) * 1.3 : (random() - .5) * 6.3); go(E.x + cos(a) * r, E.z + sin(a) * r, r, a, [E.y - 60, E.y + max(620, r * .42) + random() * 260], new THREE.Vector3(cos(a), .22, sin(a)));
    };
    out.strike = strike;
    /* cam: the camera, or null. drop: seconds. lamp: { p, d, u } in three.js axes, or null. inside: the eye is in the car */
    out.tick = (cam, dt, lamp, inside) => {
      const p = c.p, O = o.origin ? o.origin() : null; clock.value = c.t; if (dt > 0) turn();
      if (cam && (p.bolts > .5 || c.type === 'mixed') && dt > 0 && (wait -= dt) < 0 && !hit) strike(cam);
      let glow = 0; if (hit) { hit.t += dt; const t = hit.t, s = q => q < 0 ? 0 : min(1, q / .018) * exp(-q * 9); glow = (s(t) + .75 * s(t - hit.again)) * hit.pow * calm; flash = glow * hit.g; bolt.show(min(1, (s(t) + s(t - hit.again)) * 1.6) * (calm < 1 ? .5 : 1), cam ? cam.aspect : 1); if (t > 1) { hit = null; flash = glow = 0; bolt.show(0, 1); } }
      const n = places(O); air(c.base, p, flash, c.sunK, n); ground(p); D.flash.value = glow; G.flashK.value = flash > 0 ? .55 : 0;               // a mirror-like road would show the steps in the bolt's shadows
      G.org.value.set(O ? ((O[0] % 36) + 36) % 36 : 0, O ? ((O[1] % 36) + 36) % 36 : 0);
      /* the one light that casts shadows is the sun, or for an instant the bolt */
      const lit = flash > .16; sunL.intensity = lit ? 4.2 * flash : p.sun * (p.cover ? 1 : o.sun0 / 5.2) * c.sunK; lit ? sunL.color.setRGB(.66, .76, 1) : sunL.color.setRGB(...p.sunC); out.dir = lit && hit ? hit.dir : o.sunDir; hemi.intensity = o.hemi0 * p.hemi + flash * 1.1;
      out.rays = p.rays * lerp(1, c.sunK, .85) * (1 - c.shade); if (p.cover < .05) out.haze = null; else { const f = v => { v = v * .55; v = (v * (2.51 * v + .03)) / (v * (2.43 * v + .59) + .14); return clamp(v, 0, 1) ** (1 / 2.2); }; out.haze = hz.setRGB(f(p.murk[0]), f(p.murk[1]), f(p.murk[2])); out.mixH = p.cover; }
      const lk = lamp ? p.lamps : 0; A.wx.value.w = lk; if (lk) { A.lampP.value.copy(lamp.p); A.lampD.value.copy(lamp.d); A.lampU.value.copy(lamp.u); }
      light = [0, 1, 2].map(i => lerp(.75, A.dimA.value.getComponent(i), p.cover)); if (cam) rainfall(cam, c, dt, inside, light);
    };
    out.dispose = () => { if (env) env.dispose(); cubeA.dispose(); if (other) other.dispose(); };
    return out;
  };

  /* Sound: rain, wind and thunder, played through the car's own output so that pause, volume and blackout treat them alike */
  const LOUD = 1.5;                                                              // thunder is mostly short peaks, which the limiter in audio.js rounds off
  const LOUDRAIN = .35;                                                         // game units for a pascal
  api.Sound = class {
    constructor(s) {
      const X = this.x = s.ctx, { wind, far } = s.ways, sheets = Cabin.sheets(s.spec.cabin), n = X.createBufferSource(), b = X.createBiquadFilter(), g = X.createGain(); this.s = s;
      n.buffer = s.noise; n.loop = true; n.playbackRate.value = .5; b.type = 'bandpass'; b.frequency.value = 260; b.Q.value = 1.6; g.gain.value = 0; n.connect(b); b.connect(g); g.connect(wind.in); n.start(0, random()); s.nodes.push(n); this.wind = { g: g.gain, f: b.frequency };
      const rain = (o, to) => { o.loud = LOUDRAIN; return s.model('rain', () => new Rain(o, X.sampleRate), o, ['rain', 'with'], { rain: .1 }, to); }; this.skin = X.createGain(); this.skin.gain.value = 0; this.skin.connect(s.out);
      this.ground = rain({ part: 'ground' }, far.in); this.shell = rain({ part: 'shell', ...sheets }, this.skin); this.open = s.spec.cabin.gap > .1;
    }
    update(c, sky, v, inside) {
      const t = this.x.currentTime, S = (p, q, k = .15) => p.setTargetAtTime(q, t, k), p = c.p, air = max(0, c.gust - 3), mm = 28 * p.rain ** 1.4, s = this.s;   // 12 mm an hour in rain, 28 in a storm. Only what can be heard is worked out: outside the drumming is far off, and under a roof it drowns the ground
      this.ground.set('rain', inside && !this.open ? 0 : mm); this.ground.set('with', min(1, p.pool / .9)); this.shell.set('rain', inside ? mm : 0); this.shell.set('with', v); S(this.skin.gain, inside ? s.settle : 0, .04); S(this.wind.g, clamp(air / 18, 0, 1) * .55, .3); S(this.wind.f, 170 + c.gust * 17, .3);
      for (const q of sky.thunder.splice(0)) { if (q.r >= 7500) continue; q.made ||= Thunder.order(q.r, q.side); Thunder.step(q.made); if (q.at <= c.t && q.made.l) this.clap(q.r, q.made); else sky.thunder.push(q); }
    }
    clap(r, { l, r: right }) {
      const X = this.x, s = X.createBufferSource(), g = X.createGain(), b = X.createBuffer(2, l.length, Thunder.RATE); b.copyToChannel(l, 0); b.copyToChannel(right, 1);
      s.buffer = b; g.gain.value = LOUD * clamp(1.5 - r / 3600, .4, 1.4) * (1 - smooth(3500, 7500, r)); s.connect(g); g.connect(this.s.ways.far.in); s.start();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
