/* Weather in plain numbers, which runs without a screen: what each kind of weather is, where on the map it stands, how the wind blows and
   how deep the water lies at any spot. The physics reads those numbers; nothing here moves the car. sky.js draws it and makes its sound. */
(function (root) {
  const { sin, cos, PI, min, max, abs, floor, exp, hypot, random, sqrt } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* cover: how far the light goes from the golden evening to the colours given here. murk: haze. gap: glow of the sun below the cloud.
     zen: sky overhead. lid: how much darker the haze is higher up. band: how tightly the light hugs the horizon. lo: where cloud begins. dimS, dimA: sun and sky light on the scenery.
     film, pool: millimetres of water on the road and in its hollows. wind, gust: m/s. fog: extinction per metre on top of the haze.
     plan, cap: how the autopilot allows for the conditions, as a share of the grip and as a top speed in m/s. */
  /** type Air = { cover: Number, dens: Number, murk: Number[], gap: Number[], zen: Number[], band: Number, lo: Number, cloudD: Number[], cloudL: Number[], dimS: Number[], dimA: Number[], sun: Number, sunC: Number[], hemi: Number, rays: Number, broken: Number, lid: Number,
   *   water: Number, film: Number, pool: Number, snow: Number, rain: Number, flakes: Number, fog: Number, wind: Number, gust: Number, grip: Number, bolts: Number, lamps: Number, plan: Number, cap: Number } */
  /** const CLEAR: Air */
  const CLEAR = { cover: 0, dens: 1, murk: [.47, .52, .56], gap: [0, 0, 0], zen: [.20, .24, .29], band: 3.4, lo: .30, cloudD: [.25, .27, .30], cloudL: [.48, .53, .58], dimS: [.20, .22, .24], dimA: [.42, .47, .52], sun: 5.2, sunC: [1, .63, .323], hemi: 1, rays: 1, broken: 0, lid: 0,
    water: 0, film: 0, pool: 0, snow: 0, rain: 0, flakes: 0, fog: 0, wind: 0, gust: 0, grip: 1, bolts: 0, lamps: 0, plan: 1, cap: 99 };
  const of = o => ({ ...CLEAR, ...o });
  /** const TYPES: Dict<{ name: String, note: String, p: Air }> */
  const TYPES = {
    clear: { name: 'Clear', note: 'Low sun, dry road', p: CLEAR },
    blustery: { name: 'Blustery', note: 'Crosswind in strong gusts', p: of({ cover: .66, dens: 1.1, murk: [.30, .36, .43], gap: [.95, .66, .34], zen: [.045, .12, .27], lo: .33, cloudD: [.07, .09, .14], cloudL: [.80, .78, .78], dimS: [1.45, 1.05, .64], dimA: [.34, .37, .42], sun: 4.6, hemi: .95, rays: .85, broken: .85, lid: .35, wind: 9, gust: 10, plan: .95, cap: 60 }) },
    rain: { name: 'Rain', note: 'Wet road, a little less grip', p: of({ cover: 1, dens: 2.4, murk: [.46, .48, .49], gap: [.14, .12, .09], zen: [.20, .22, .24], lo: .22, cloudD: [.23, .24, .26], cloudL: [.49, .50, .51], dimA: [.46, .46, .455], sun: 1.0, sunC: [.88, .85, .79], hemi: 1.2, rays: 0, lid: .30, water: 1, film: .2, pool: .9, rain: .55, fog: .0004, wind: 4, gust: 3, grip: .68, lamps: .5, plan: .92, cap: 36 }) },
    storm: { name: 'Thunderstorm', note: 'Standing water, wind and lightning', p: of({ cover: 1, dens: 1.5, murk: [.070, .105, .145], gap: [.90, .44, .15], zen: [.014, .025, .044], band: 15, lo: .20, cloudD: [.012, .019, .030], cloudL: [.120, .165, .22], dimS: [.40, .24, .12], dimA: [.115, .165, .230], sun: 1.3, sunC: [1, .52, .22], hemi: .42, rays: 0, lid: .82, water: 1, film: .8, pool: 4, rain: 1, fog: .0005, wind: 11, gust: 9, grip: .64, bolts: 1, lamps: 1, plan: .78, cap: 25 }) },
    fog: { name: 'Fog', note: 'You see about 150 metres', p: of({ cover: 1, dens: 1.6, murk: [.44, .46, .47], gap: [.62, .44, .24], zen: [.34, .39, .43], lo: .60, cloudD: [.40, .43, .46], cloudL: [.52, .54, .56], dimS: [.46, .38, .28], dimA: [.44, .45, .455], sun: 1.1, sunC: [1, .80, .58], hemi: 1.1, rays: 0, water: .35, fog: .0150, wind: .6, grip: .92, lamps: 1, plan: .97, cap: 30 }) },
    snow: { name: 'Snow', note: 'White road, very little grip', p: of({ cover: 1, dens: 1.8, murk: [.50, .56, .64], gap: [.30, .19, .13], zen: [.34, .40, .48], lo: .24, cloudD: [.34, .38, .45], cloudL: [.56, .60, .67], dimS: [.40, .36, .34], dimA: [.55, .62, .73], sun: 1.5, sunC: [1, .86, .76], hemi: 1.9, rays: 0, snow: 1, flakes: 1, fog: .0022, wind: 4, gust: 3, grip: .36, lamps: .6, plan: .72, cap: 24 }) },
    mixed: { name: 'Changing', note: 'Storms, rain and fog you can see coming', p: CLEAR }
  };
  const type = k => { const q = TYPES[k]; if (!q) throw new Error(`no weather is called ${k}`); return q; };
  /** function mix(a: Air, b: Air, t: Number) => Air */
  const mix = (a, b, t) => {
    const n = (u, v) => lerp(u, v, t), l = (u, v) => u.map((q, i) => lerp(q, v[i], t));
    return { cover: n(a.cover, b.cover), dens: n(a.dens, b.dens), murk: l(a.murk, b.murk), gap: l(a.gap, b.gap), zen: l(a.zen, b.zen), band: n(a.band, b.band), lo: n(a.lo, b.lo), cloudD: l(a.cloudD, b.cloudD), cloudL: l(a.cloudL, b.cloudL), dimS: l(a.dimS, b.dimS), dimA: l(a.dimA, b.dimA), sun: n(a.sun, b.sun), sunC: l(a.sunC, b.sunC), hemi: n(a.hemi, b.hemi), rays: n(a.rays, b.rays), broken: n(a.broken, b.broken), lid: n(a.lid, b.lid),
      water: n(a.water, b.water), film: n(a.film, b.film), pool: n(a.pool, b.pool), snow: n(a.snow, b.snow), rain: n(a.rain, b.rain), flakes: n(a.flakes, b.flakes), fog: n(a.fog, b.fog), wind: n(a.wind, b.wind), gust: n(a.gust, b.gust), grip: n(a.grip, b.grip), bolts: n(a.bolts, b.bolts), lamps: n(a.lamps, b.lamps), plan: n(a.plan, b.plan), cap: n(a.cap, b.cap) };
  };

  /* Weather that stands somewhere. Between fair skies there are round places of storm, rain, fog and snow, some kilometres apart, and all of them drift with the wind.
     R: smallest and largest radius, m. foot, top: height of the cloud. murk, thick: colour of the rain or fog and its extinction per metre. light: what is left of the daylight on the land below. */
  const FAIR = { ...mix(CLEAR, type('blustery').p, .5), rays: 1, lo: .66 }, GRID = 3500, NEAR = 6, STEPS = 8, SUNX = .940, SUNY = -.342, RISE = .295;
  /** type Kind = { R: Number[], foot: Number, top: Number, murk: Number[], thick: Number, light: Number, streak: Number, anvil: Number, say: String } */
  /** const CELL: Dict<Kind> */
  const CELL = {
    storm: { R: [1250, 1650], foot: 700, top: 2700, murk: [.065, .092, .128], thick: .0017, light: .34, streak: 1, anvil: 1, say: 'Into the thunderstorm' },
    rain: { R: [1000, 1500], foot: 620, top: 1500, murk: [.30, .345, .40], thick: .0014, light: .62, streak: .8, anvil: 0, say: 'Into the rain' },
    snow: { R: [1100, 1600], foot: 540, top: 1350, murk: [.50, .56, .64], thick: .0021, light: .80, streak: .35, anvil: 0, say: 'Into the snow' },
    fog: { R: [700, 1050], foot: 0, top: 95, murk: [.50, .51, .52], thick: .0150, light: 1, streak: 0, anvil: 0, say: 'Into the fog' }
  };

  const cell = k => { const q = CELL[k]; if (!q) throw new Error(`no place of ${k}`); return q; };
  /* One such place. a: where it was when the drive began, before the wind carried it. moved, said: whether it was made to cross the car's way, or has been announced. The rest is worked out from where the car is */
  /** type Cell = { kind: String, C: Kind, a: Number[], R: Number, foot: Number, top: Number, light: Number, said: Boolean, moved: Boolean, x: Number, y: Number, far: Number, rank: Number, fade: Number, w: Number } */

  /* Hollows in the road. One small repeating picture gives the depth for the wheels and the drawing alike, so water is where you see it. */
  const PN = 128, POOL = (() => {
    let s = 77; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647, A = [8, 16, 32].map(p => ({ p, G: Float32Array.from({ length: p * p }, () => rn()) })), D = new Uint8Array(PN * PN);
    for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) { let v = 0, a = .56; for (const { p, G } of A) { const X = x / PN * p, Y = y / PN * p, i = floor(X), j = floor(Y), u = smooth(0, 1, X - i), w = smooth(0, 1, Y - j), g = (q, r) => G[(r % p) * p + q % p]; v += a * lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), w); a *= .5; } D[y * PN + x] = clamp((v / .98 - .5) * 1.5 + .5, 0, 1) * 255; } return D;
  })();
  const read = (u, v) => { u = (u - floor(u)) * PN - .5; v = (v - floor(v)) * PN - .5; const i = floor(u), j = floor(v), f = u - i, g = v - j, a = i & 127, b = i + 1 & 127, c = (j & 127) * PN, d = (j + 1 & 127) * PN; return (lerp(lerp(POOL[c + a], POOL[c + b], f), lerp(POOL[d + a], POOL[d + b], f), g)) / 255; };
  const hollow = (x, y) => { const n = read(x / 36, y / 36) * .62 + read(y / 9 + .31, x / 9 + .31) * .38; return smooth(.56, .74, n); };

  /** function none<a>() => a | Null */
  const none = () => null;
  class Climate {
    map /*: Map<Number, Cell | Null> */ = new Map();
    /* near: the places in sight, the furthest first. now: where the car is. base: the air between the places, or the same weather everywhere, p: the air at the car */
    constructor() {
      this.type = 'clear'; this.now = 'clear'; this.base = CLEAR; this.p = CLEAR; this.near = []; this.t = 0; this.wind = [0, 0]; this.gust = 0; this.sunK = 1; this.shade = 0; this.toward = 2.2;
      this.film = (x, y) => { const p = this.p; return p.film + (p.pool > 0 ? p.pool * hollow(x, y) : 0); };
      this.T = none(); this.seed = 0; this.from = [0, 0]; this.was = [0, 0]; this.low = 0; this.dry = 0; this.since = 0; this.pace = 13; this.ahead = 0;
    }
    /* another weather on the same track */
    change(kind) { this.set(kind, this.T, floor(random() * 1e6)); }
    /* T: the track, or null. seed: which of the changing skies */
    set(kind, T, seed) {
      this.T = T; this.type = TYPES[kind] ? kind : 'clear'; this.near = []; this.now = this.type; this.shade = 0; this.toward = 2.2; const place = this.type === 'mixed'; this.base = this.p = place ? FAIR : type(this.type).p;
      if (place) {
        const net = T ? T.net : null, i = T && net ? floor(net.start / T.ds) : 0, h = T ? Math.atan2(T.ty[i], T.tx[i]) : 0; this.seed = seed; this.from = T ? [T.x[i], T.y[i]] : [0, 0]; this.low = T ? T.z[0] : 0; this.map.clear(); this.dry = 0; this.was = this.from; this.since = this.t; this.toward = h + PI + (this.hash(1, 2) - .5) * .7; this.pace = T && T.endless ? 3 : 13;
        const s = Math.atan2(SUNY, SUNX), d = Math.atan2(sin(h - s), cos(h - s)); this.ahead = abs(d) < .56 ? s + (d < 0 ? -.56 : .56) : h + (this.hash(3, 4) - .5) * .3; this.now = 'clear'; this.place(this.from[0], this.from[1], T ? T.z[i] : 0, 0);
      }
      this.blow();
    }
    /* Changing weather, to go on with later: which sky it is, how far the wind has carried it, and the places that were moved or have been announced. */
    keep() { return this.type === 'mixed' ? { seed: this.seed, t: this.t, since: this.since, dry: this.dry, places: [...this.map].flatMap(([k, c]) => c && (c.said || c.moved) ? [{ k, a: c.a, said: c.said }] : []) } : null; }
    resume(d, p) {                                                             // on the same track. p: where the car is
      if (!d || this.type !== 'mixed') return false; this.set('mixed', this.T, d.seed); this.t = d.t; this.since = d.since; this.dry = d.dry; this.was = [p[0], p[1]];
      for (const { k, a, said } of d.places) if (a) { const i = Math.round(k / 1e5), c = this.make(i, k - i * 1e5); if (c) { c.a = [...a]; c.moved = true; c.said = said; this.map.set(k, c); } } this.place(p[0], p[1], p[2], 0); this.blow(); return true;
    }
    hash(i, j) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(this.seed, 974634777) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
    /** method make(i: Number, j: Number) => Cell | Null */
    make(i, j) {                                                              // one square of the sky; its corner is where the drive began, and it moves with the wind
      const r = k => this.hash(i * 7 + k, j * 13 - k), first = i === 0 && j === 0, T = this.T, net = T ? T.net : null; let a = [(i + (r(1) - .5) * .5) * GRID, (j + (r(2) - .5) * .5) * GRID], kind = 'storm', R = r(4);
      if (first) { const h = this.ahead; a = [cos(h) * 4200, sin(h) * 4200]; R = .3; }   // the first storm stands ahead of the start
      else { const f = cell('storm').R[1]; if (r(3) > .74 || hypot(...a) < f + 1500 || hypot(a[0] - cos(this.ahead) * 4200, a[1] - sin(this.ahead) * 4200) < f + 1400) return null; const b = a[0] * SUNX + a[1] * SUNY; if (b > 0 && abs(a[0] * SUNY - a[1] * SUNX) < f * 1.2) return null; }
      const x = this.from[0] + a[0], y = this.from[1] + a[1], z = net ? net.land(x, y, 0, 2) : this.low, high = net ? net.Q.mtn : 0, dry = net ? net.Q.des : 0;
      if (!first) { const q = r(5); kind = high > .45 ? q < .50 ? 'snow' : q < .75 ? 'storm' : q < .88 ? 'fog' : 'rain' : dry > .5 ? 'storm' : q < .40 ? 'storm' : q < .70 ? 'rain' : 'fog'; }
      const C = cell(kind), low = max(z, 0); return { kind, C, a, R: lerp(C.R[0], C.R[1], R), foot: C.foot ? max(C.foot, low + 480) : 0, top: C.foot ? C.top + (r(6) - .5) * 300 : low + C.top, light: C.light, said: false, moved: false, x, y, far: 0, rank: 0, fade: 0, w: 0 };
    }
    place(x, y, z, dt) {
      const T = this.T, open = T ? T.endless : false;
      const d = (this.t - this.since) * this.pace, D = [cos(this.toward) * d, sin(this.toward) * d], u = x - this.from[0] - D[0], v = y - this.from[1] - D[1], I = Math.round(u / GRID), J = Math.round(v / GRID), L /*: Cell[] */ = []; let news /*: String | Null */ = null;
      if (this.map.size > 400) this.map.clear();
      for (let i = I - 2; i <= I + 2; i++) for (let j = J - 2; j <= J + 2; j++) { const k = i * 1e5 + j, had = this.map.get(k), c = had === undefined ? this.make(i, j) : had; if (had === undefined) this.map.set(k, c); if (!c) continue; c.x = this.from[0] + c.a[0] + D[0]; c.y = this.from[1] + c.a[1] + D[1]; c.far = hypot(c.x - x, c.y - y); c.rank = c.far + (c.kind === 'storm' ? -1200 : c.kind === 'fog' ? min(1500, c.far * .5) : 0); if (c.far < 9400) L.push(c); }
      L.sort((a, b) => a.rank - b.rank); const edge = L[NEAR] ? L[NEAR].rank : 1e9; L.length = min(L.length, NEAR); L.sort((a, b) => a.far - b.far); let p = this.base, most = 0, top = 'clear', shade = 0;
      for (const c of L) {
        c.fade = smooth(9400, 7600, c.far) * smooth(edge, edge - 600, c.rank); c.w = c.fade * (1 - smooth(.55, 1.05, c.far / c.R)); const w = c.foot ? c.w : c.w * (1 - smooth(c.top - 45, c.top + 5, z));
        if (w > 0) { p = mix(p, type(c.kind).p, w); if (w > most) { most = w; top = c.kind; } } if (w > .12 && !c.said) { c.said = true; news = c.C.say; } if (w < .02 && c.said) { c.said = false; news = 'The sky is clearing'; }
        if (c.foot) { const ox = c.x - x, oy = c.y - y, b = ox * SUNX + oy * SUNY, q = c.R * c.R * 1.15 - ox * ox - oy * oy + b * b; if (q > 0) { const s = sqrt(q), a = z + max(0, b - s) * RISE, e = z + max(0, b + s) * RISE; shade = max(shade, c.fade * smooth(0, 350, min(e, c.top) - max(a, c.foot))); } }
      }
      /* On open roads you could drive round it all for a long time. After a while in the dry the most fitting place comes across the car's way, faster the longer it takes. */
      if (open && dt > 0) { this.dry = most > .5 ? 0 : this.dry + dt; const go = hypot(x - this.was[0], y - this.was[1]) || 1, hx = (x - this.was[0]) / go, hy = (y - this.was[1]) / go; let way /*: Cell | Null */ = null, b = 1e9; if (this.dry > 40) for (const c of L) { const e = c.far - 1800 * ((c.x - x) * hx + (c.y - y) * hy) / max(1, c.far); if (e < b) { b = e; way = c; } } const q = way; if (q && q.far > q.R * .3) { const m = min(22, 6 + (this.dry - 40) * .12) * dt / q.far; q.moved = true; const mx = (q.x - x) * m, my = (q.y - y) * m; q.a[0] -= mx; q.a[1] -= my; q.x -= mx; q.y -= my; } this.was = [x, y]; }
      this.near = L.reverse(); this.p = p; this.now = most > .3 ? top : 'clear'; this.shade = shade; return news;
    }
    blow() {                                                                   // slow swells and quick gusts; the direction wanders
      const p = this.p, t = this.t, g = max(0, .34 * sin(t * .39) + .30 * sin(t * .83 + 1.3) + .24 * sin(t * 1.9 + 4) + .12 * sin(t * 4.3 + 2) + .10), a = this.toward + .30 * sin(t * .061) + .10 * sin(t * .37), v = p.wind + p.gust * min(1, g * 1.25);
      this.gust = v; this.wind[0] = cos(a) * v; this.wind[1] = sin(a) * v; this.sunK = 1 - p.broken * smooth(.35, .75, .5 + .30 * sin(t * .17 + .6) + .22 * sin(t * .29 + 2)); this.sunK *= 1 - .94 * this.shade;
    }
    /* p: where the car is */
    tick(dt, p) { this.t += dt; const news = this.type === 'mixed' ? this.place(p[0], p[1], p[2], dt) : null; this.blow(); return news; }   // news: a line for the driver when the weather changes
  }
  const climate = kind => { const c = new Climate(), T = none(); c.set(kind, T, floor(random() * 1e6)); return c; };
  const api = { TYPES, CELL, CLEAR, type, climate, hollow, smooth, POOL, PN, SUNX, SUNY, STEPS };
  root.Weather = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
