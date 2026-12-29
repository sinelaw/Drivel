/* Thunder, worked out from the lightning that makes it. After Few, and Ribner and Roy (1982): the channel is a crooked line a few kilometres long, every
   few metres of it send out the same short shock (an N-wave), and thunder is all of them heard in the order they arrive. A stretch seen from the side
   arrives all at once and claps; one that points at you is drawn out and rumbles. The air takes the treble away with distance, and the land and the
   ragged air scatter the rest into a long tail. Close by, the leader that opens the channel is heard first, tearing like cloth, and then the crack of the
   stretch just above the ground. Runs without a screen, and in small steps: see test/thunder.js */
(function (root) {
  function make() {
    const { sin, cos, PI, min, max, sqrt, exp, log, floor, hypot, tanh } = Math, C = 343, SEG = 3.2, EAR = .12;
    const FINE = rnd => .06 + .5 * rnd() ** 2;                                     // a stretch is itself crooked, so its sound bunches up instead of arriving evenly
    const LEAD = .1;                                                              // seconds before the first arrival, for the leader
    const TEAR = 2.5;
    const RATE = 24000;                                                           // the air leaves nothing worth keeping above 12 kHz

    /* The flash: stretches of channel as [x, y, z, x, y, z, strength], metres, y up, strongest near the ground, the listener at the origin and the foot of the bolt r away along x */
    function* flash(r, rnd) {
      const S = [], gauss = () => sqrt(-2 * log(1 - rnd())) * cos(2 * PI * rnd());
      /* a walk that turns about 16 degrees at each step, and leans towards an aim that itself wanders every few hundred metres */
      const walk = (p, aim, len, k0, k1, wander, twig) => {
        let u = aim.slice(), goal = aim, turn = 0; const n = floor(len / SEG);
        for (let i = 0; i < n; i++) {
          if (i >= turn) { turn = i + (60 + rnd() * 240) / SEG; goal = aim.map(v => v + gauss() * wander); }
          u = u.map((v, j) => v + gauss() * .19 + goal[j] * .07); const l = hypot(...u); u = u.map(v => v / l);
          const q = p.map((v, j) => v + u[j] * SEG), k = k0 + (k1 - k0) * i / n; if (q[1] < 1) q[1] = 1;
          S.push([...p, ...q, k * (1 + 6 * exp(-q[1] / 60))]); p = q; twig(p, i / n);
        }
        return p;
      };
      const base = 1800 + rnd() * 1400, limb = [], bare = () => { };                                // the open channel, from the ground into the cloud
      const top = walk([r, 1, 0], [0, 1, 0], base, 1, .8, .45, (p, f) => { if (f < .8 && rnd() < .012) limb.push(p); }); yield;
      for (const p of limb) { const a = rnd() * 2 * PI; walk(p, [cos(a) * .8, -.6, sin(a) * .8], min(p[1] * .9, 60 + rnd() * 420), .5, .02, .4, bare); } yield;
      for (let i = 0, n = 2 + floor(rnd() * 2); i < n; i++) { const a = rnd() * 2 * PI; walk(top, [cos(a), .12, sin(a)], 900 + rnd() * 2600, .6, .02, .6, bare); yield; }   // and inside the cloud, where it runs level
      return S;
    }

    /* r: metres to the bolt. side: -1 it stands to the left, 1 to the right. Yields between steps; returns { rate, l, r }, never beyond 1 and always about as loud. The ear and any microphone round off the sharpest peaks, and so does the last line */
    function* thunder(r, side = 0, rnd = Math.random) {
      const S = yield* flash(r, rnd), sr = RATE, right = [sqrt(1 - side * side), side], gauss = () => sqrt(-2 * log(1 - rnd())) * cos(2 * PI * rnd());
      let first = 1e9, last = 0; for (const s of S) { const d = hypot(s[3], s[4], s[5]); first = min(first, d); last = max(last, d); }
      const T = min(20, (last - first) / C + 5), n = floor(T * sr), out = [new Float32Array(n), new Float32Array(n)], t0 = first / C - LEAD, close = 1 / (1 + (r / 900) ** 3);
      /* When each stretch is heard: from the moment its near end arrives until its far end does. Kept as the steps up and down, to be summed later */
      const put = (d, t, v) => { t = (t - t0) * sr; const i = floor(t), f = t - i; if (i < 0 || i > n - 2) return; d[i] += v * (1 - f); d[i + 1] += v * f; };
      const heard = (a, b, area, pan, least = 1 / sr) => { if (a > b) [a, b] = [b, a]; const all = b - a, w = max(all * FINE(rnd), least), m = a + w / 2 + max(0, all - w) * rnd(), v = area / (w * sr); for (let e = 0; e < 2; e++) { const o = (e ? -pan : pan) * EAR / C; put(out[e], m - w / 2 + o, v); put(out[e], m + w / 2 + o, -v); } };
      for (let i = 0; i < S.length; i++) {
        const [x, y, z, X, Y, Z, k] = S[i], a = hypot(x, y, z), b = hypot(X, Y, Z), q = k * 1000 / b;
        heard(a / C, b / C, q, (X * right[1] + Z * right[0]) / b);
        for (let j = 0; j < 2; j++) { const late = -log(1 - rnd()) * (j ? 1.7 : .35); heard(a / C + late, b / C + late + gauss() * .002, q * (j ? .34 : .30) * exp(-late * .25), rnd() * 2 - 1, .0015); }   // off the woods and hills, and bent by the wind
        if (i % 100 === 99) yield;
      }
      /* The strokes: the same channel fires again and again, some 60 ms apart, each weaker and shorter */
      const K = [[0, 1, (.0038 + rnd() * .0014) * (1 - .55 * close)]]; for (let t = 0, g = .75; K.length < 4 && rnd() < .72; g *= .75) { t += .035 + rnd() * .06; K.push([floor(t * sr), g * (.6 + rnd() * .5), .0030 + rnd() * .0010]); }
      /* The leader comes down in steps, faster and stronger until it meets the ground: dozens of small sharp shocks, each under a millisecond and too weak to carry far */
      const tear = out.map(() => new Float32Array(floor((LEAD + .03) * sr)));
      for (let i = 0; i < 45; i++) { const u = rnd() ** 1.7 * .085, g = TEAR * close * 1000 / r * exp(-u / .04) * (.15 + 1.6 * rnd() ** 4), m = 5 + floor(rnd() * 9), pan = side + (rnd() - .5) * .3; tear.forEach((d, e) => { const at = floor((LEAD - u + (e ? -pan : pan) * EAR / C) * sr); for (let j = 0; j < m; j++) d[at + j] += g * (1 - 2 * j / (m - 1)); }); }
      let top = 0; const part = floor(.2 * sr);
      for (const [ear, d] of out.entries()) {
        const H = new Float32Array(n); let h = 0; for (let i = 0; i < n; i++) { h += d[i]; H[i] = h; d[i] = 0; if (i % 12000 === 11999) yield; }
        const W = K.map(([at, g, w]) => ({ at, g, m: floor(w * sr), a: 0, b: 0 })); let p = 0, q = 0, lo = 0, sum = 0, m = 0;
        for (let i = 0; i < n; i += 64) {
          const far = (t0 + i / sr) * C / 1000, km = far * far / (far + .7), f1 = min(9000, 700 / km ** .95), k1 = 1 - exp(-2 * PI * f1 / sr), k2 = 1 - exp(-2 * PI * min(11000, f1 * 3) / sr), e = min(n, i + 64);   // what air at 20 degrees takes, but near the channel the shock is strong enough to keep its front sharp all the same
          for (let j = i; j < e; j++) {
            let v = j < tear[ear].length ? tear[ear][j] : 0; for (const s of W) { const u = j - s.at; if (u < 0) continue; const x = H[u], y = u >= s.m ? H[u - s.m] : 0; s.b += s.a - s.m * y; s.a += x - y; v += s.g * (s.a - 2 / s.m * s.b); }   // an N-wave passed over H, by two running sums
            p += (v - p) * k1; q += (p - q) * k2; lo += (q - lo) * .008; const o = d[j] = q - lo; sum += o * o; if (++m === part) { top = max(top, sqrt(sum / part)); sum = m = 0; }
          }
          if (i % 2048 === 1984) yield;
        }
      }
      for (const d of out) { const g = (.36 - .1 * close) / top, z = 1.5 * sr; for (let i = 0; i < n; i++) d[i] = tanh(d[i] * g) * min(1, (n - i) / z); yield; }
      return { rate: sr, l: out[0], r: out[1] };
    }
    return thunder;
  }
  const thunder = make();

  /* Builds the thunder for one bolt while the sound is still on its way: q.l and q.r hold it once it is ready. On a thread of its own, so that no frame waits
     for it; where a page may not have one, call step() every frame and it is made there, a millisecond or two at a time */
  /** function none<a>() => a | Null */
  const none = () => null;
  let hand = null, alone = false, n = 0; const jobs = new Map(), RATE = 24000;    // alone: there is no other thread to be had
  const hire = () => {
    try {
      const w = new Worker(URL.createObjectURL(new Blob([`const thunder=(${make.toString()})();onmessage=e=>{const g=thunder(e.data.r,e.data.side);let s;while(!(s=g.next()).done);postMessage({id:e.data.id,l:s.value.l,r:s.value.r},[s.value.l.buffer,s.value.r.buffer]);};`], { type: 'text/javascript' })));
      w.onmessage = e => { const q = jobs.get(e.data.id); jobs.delete(e.data.id); if (q) { q.l = e.data.l; q.r = e.data.r; } }; w.onerror = () => { w.terminate(); hand = null; alone = true; jobs.clear(); }; hand = w;
    } catch (e) { alone = true; }
  };
  const Thunder = { RATE, make: thunder,
    order(r, side) { const q = { l: none(), r: none(), g: none(), start: () => thunder(r, side) }; if (!hand && !alone) hire(); const w = hand; if (w) { jobs.set(++n, q); w.postMessage({ id: n, r, side }); } return q; },
    step(q, ms = 1.5) { if (q.l || hand) return; const g = q.g ?? q.start(); q.g = g; for (const end = performance.now() + ms; performance.now() < end;) { const s = g.next(), v = s.value; if (v) { q.l = v.l; q.r = v.r; return; } } } };
  root.Thunder = Thunder; if (typeof module !== 'undefined') module.exports = { thunder, Thunder };
})(typeof window !== 'undefined' ? window : globalThis);
