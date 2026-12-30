/* The sounds of breaking things, worked out sample by sample: wood that cracks, foliage that is brushed or falls, a trunk that lands, and a rock that is struck. Each returns one piece of sound, about -1 to 1. */
(function (root) {
  const { sin, exp, PI, min, max, sqrt, abs, tanh, floor } = Math, TAU = PI * 2;
  const dice = s => () => (s = s * 16807 % 2147483647) / 2147483647;
  /* white noise through a band: middle f and width q, as a filter with two states */
  const band = (f, q, rate) => { const g = min(1.2, 2 * sin(PI * min(f, rate / 7) / rate)); let lo = 0, b = 0; return x => { lo += g * b; const hi = x - lo - q * b; b += g * hi; return b * q; }; };
  const level = (A, top) => { let m = 1e-9; for (const v of A) m = max(m, abs(v)); for (let i = 0; i < A.length; i++) A[i] = tanh(A[i] / m * 1.4) / tanh(1.4) * top; return A; };
  /* thick: the trunk in metres across, which sets how deep it sounds and how long it takes to tear. Fibres let go one bundle after the other, at first all but together, and each snap makes what is left of the trunk ring */
  function wood(rate, thick, seed = 7) {
    const rnd = dice(seed), big = min(1, thick / 0.4), len = floor(rate * (0.45 + 0.75 * big)), A = new Float32Array(len), snaps = 9 + floor(26 * big);
    for (let k = 0; k < snaps; k++) {
      const t0 = k < 3 ? k * 0.006 * (1 + rnd()) : 0.02 + (0.10 + 0.55 * big) * rnd() ** 1.8, a = (k < 3 ? 1 : 0.16 + 0.55 * rnd() ** 2) * (1 - 0.45 * t0), f = 900 + 3400 * rnd() * (1 - 0.45 * big), hit = band(f, 0.8, rate), decay = 0.0022 + 0.007 * rnd() * (0.5 + big), ring = (420 - 270 * big) * (0.75 + rnd() * 1.1), r2 = ring * 2.63, i0 = floor(t0 * rate), n = min(len - i0, floor(rate * 0.16));
      for (let i = 0; i < n; i++) { const t = i / rate; A[i0 + i] += a * (hit(rnd() * 2 - 1) * exp(-t / decay) * 2.6 + (sin(TAU * ring * t) * 0.55 + sin(TAU * r2 * t) * 0.28) * exp(-t / (0.018 + 0.03 * big))); }
    }
    const low = 90 - 38 * big; for (let i = 0; i < min(len, rate * 0.25); i++) { const t = i / rate; A[i] += 0.7 * sin(TAU * low * t * (1 - t)) * exp(-t / 0.05) * min(1, t * 900); } return level(A, 0.95);
  }
  /* Leaves and twigs brushing past, for as many seconds: a hiss made of countless small ticks */
  function swish(rate, secs, seed = 5) {
    const rnd = dice(seed), len = floor(rate * secs), A = new Float32Array(len), hi = band(4600, 0.9, rate), mid = band(1700, 0.9, rate); let grit = 0, slow = 0.5;
    for (let i = 0; i < len; i++) { const u = i / len; if (rnd() < 900 / rate) grit = 0.4 + rnd(); grit *= 1 - 260 / rate; slow += (rnd() - slow) * 40 / rate; const env = min(1, u * 12) * (1 - u) ** 1.7, x = rnd() * 2 - 1; A[i] = env * (hi(x) * (0.35 + grit) + mid(x) * (0.25 + 0.5 * grit)) * (0.6 + slow * 8 % 0.8); } return level(A, 0.7);
  }
  /* A trunk hits the ground: a dull thud, once more as it bounces, under the rush of its crown */
  function fall(rate, thick, seed = 3) {
    const rnd = dice(seed), big = min(1, thick / 0.4), len = floor(rate * (0.7 + 0.7 * big)), A = swish(rate, len / rate + 1e-6, seed + 2).slice(0, len), low = band(240, 1, rate), f = 84 - 36 * big; for (let i = 0; i < len; i++) { const t = i / rate, second = t - 0.17 - 0.1 * big, e = exp(-t / (0.06 + 0.07 * big)) * min(1, t * 500) + (second > 0 ? 0.4 * exp(-second / 0.06) * min(1, second * 500) : 0); A[i] = A[i] * 0.42 + e * (sin(TAU * f * t) * 1.1 + low(rnd() * 2 - 1) * 1.5); } return level(A, 0.95);
  }
  /* Metal on rock: a hard knock with little ring to it, and grit */
  function stone(rate, seed = 11) {
    const rnd = dice(seed), len = floor(rate * 0.32), A = new Float32Array(len), F = Array.from({ length: 9 }, () => [280 + 2900 * rnd() ** 1.6, 0.008 + 0.03 * rnd(), 0.3 + rnd()]), n = band(2600, 1.1, rate); for (let i = 0; i < len; i++) { const t = i / rate; let v = sin(TAU * 105 * t) * exp(-t / 0.045) * 1.6; for (const [f, d, a] of F) v += a * sin(TAU * f * t) * exp(-t / d); A[i] = min(1, t * 3000) * (v * 0.4 + n(rnd() * 2 - 1) * (exp(-t / 0.02) * 1.8 + (rnd() < 0.012 ? 1.4 : 0.10) * exp(-t / 0.10))); } return level(A, 0.95);
  }
  const api = { wood, swish, fall, stone };
  root.Crack = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
