/* What a closed car does to the sound outside it, from its glass, sheet metal, seals and seats.

   A panel holds sound back by its weight: twice the mass or twice the pitch lets a quarter of the energy through (the mass law). Glass has a weak spot
   near 12 kHz divided by its millimetres, where sound in the air runs along it as fast as a bend does. A lined panel is two walls with foam between, and
   stops the treble better still. Seals and vents leak at every pitch alike, so they decide how much treble is left. Inside, seats and carpet soak the
   sound up. With the roof open the "leak" is as big as the cabin, and nearly everything comes in.
   The engine and the wheels also shake the shell through their mounts and bushes, which carry the low notes and give way to the high ones.

   curve() gives the share of the sound pressure that is left at a pitch, and filter() a filter with just that response. Test: node test/rain.js */
(function (root) {
  const { sqrt, min, exp, log, cos, PI } = Math;
  /* near: how much louder it is at the car's skin than at the chase camera, some six metres off. shake: what comes through the metal at low pitch, and up to how many hertz */
  /** const KINDS: Dict<{ near: Number, shake: Number, to: Number }> */
  const KINDS = { engine: { near: 2.4, shake: .8, to: 170 }, road: { near: 3, shake: 1.2, to: 220 }, wind: { near: 2, shake: 0, to: 1 }, far: { near: 1, shake: 0, to: 1 } };
  const wall = (f, kg) => 1 / (1 + (kg * f) ** 2 / 10 ** 4.7);                      // energy let through, averaged over all directions
  const curve = (c, kind, f) => {
    const K = KINDS[kind]; if (!K) throw Error(`no sound comes in by way of ${kind}`); const [Sg, mm] = c.glass, [Ss, kg, lined] = c.skin, x = log(max1(f) / (12000 / mm)) / log(2);
    const S = Sg * min(1, wall(f, 2.5 * mm) * (1 + 5 * exp(-x * x * 6))) + Ss * wall(f, kg) / (1 + lined * (f / 400) ** 2) + c.gap, soft = c.soft * (.25 + .75 * f * f / (f * f + 160000));
    const air = K.near * K.near * S / (S + soft), metal = K.shake * (kind === 'engine' ? c.mounts : 1) / (1 + (f / K.to) ** 2); return sqrt(air + metal * metal);
  }, max1 = f => f < 1 ? 1 : f;
  /* The shortest filter with that response: no pitch is held up more than it must be. By way of the cepstrum: the log of the response as a sum of cosines, folded onto positive time */
  const filter = (c, kind, sr, n = 1024) => {
    const L = new Float64Array(n + 1), q = new Float64Array(n), h = new Float32Array(n), M = 2 * n, T = Float64Array.from({ length: M }, (_, i) => cos(2 * PI * i / M)); for (let k = 0; k <= n; k++) L[k] = log(curve(c, kind, k * sr / M));
    const m = n / 4; for (let i = 0; i < m; i++) { let s = .5 * (L[0] + (i & 1 ? -L[n] : L[n])); for (let k = 1; k < n; k++) s += L[k] * T[i * k % M]; q[i] = s / n * (i ? 2 : 1); }
    h[0] = exp(q[0]); for (let i = 1; i < n; i++) { let s = 0; for (let k = 1; k <= min(i, m - 1); k++) s += k * q[k] * h[i - k]; h[i] = s / i; } return h;
  };
  /* The sheets the rain drums on, for rain.js */
  /** const ROOFS: Dict<{ a: Number, b: Number, bend: Number, m: Number, damp: Number, bow: Number, lining: Number }> */
  const ROOFS = {
    steel: { a: 1.15, b: 1.05, bend: 3.7, m: 7, damp: .09, bow: 110, lining: 420 }, bare: { a: 1.15, b: 1.05, bend: 3.7, m: 5.6, damp: .05, bow: 110, lining: 4000 },
    carbon: { a: 1.05, b: .9, bend: 9, m: 3.2, damp: .06, bow: 130, lining: 900 }, canvas: { a: .8, b: .8, bend: .6, m: 1.6, damp: .35, bow: 40, lining: 1500 }
  };
  const sheets = c => ({ soft: c.soft + c.gap, room: c.room, rake: c.rake * PI / 180, roof: ROOFS[`${c.roof}`] || null, screen: { a: c.screen[0], b: c.screen[1], bend: 5.2 * c.glass[1], m: 2.5 * c.glass[1], damp: .06, bow: 20, lining: 6000 } });
  const Cabin = { KINDS: Object.keys(KINDS), curve, filter, sheets };
  root.Cabin = Cabin; if (typeof module !== 'undefined') module.exports = Cabin;
})(typeof window !== 'undefined' ? window : globalThis);
