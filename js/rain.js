/* Rain as the ear gets it: one drop at a time. There is no noise loop here; what sounds like a hiss from afar is thousands of small knocks.

   Drops: how many of each size are in the air follows from the rate of rain (Marshall and Palmer, 1948) and how fast each size falls from
   Atlas, Srivastava and Sekhon (1973). A drop that lands gives up its momentum in about the time it takes to fall through its own width: a push of
   a fraction of a millisecond.
   Ground: the push on a hard road is a small dipole, heard straight above and hardly at all along the ground, so most of the sound comes from the
   few metres around the ear. Now and then a drop shuts a bubble into a puddle, and the bubble rings at a pitch set by its size (Minnaert, 1933).
   Roof and windscreen: the push sets the sheet moving. The spot that is hit gives off a tick, the whole panel hums with its own modes until its damping
   stops it, and the lining and seats take the edge off. The screen leans into the wind, so it is hit harder and more often the faster the car goes.

   Pressures are in pascals and turned into the game's units at the very end. One function, as engine.js. Test: node test/rain.js */
(function (root) {
  function make() {
    const { exp, log, sin, cos, sqrt, PI, max, min, random, abs } = Math, RHO = 1.2, C = 343, Z = 4096, LEAST = .8;       // mm: smaller drops are too light to hear
    const SIZE = 14, HEAR = 5, EAR = 1.4;                                            // kinds of push; metres of ground listened to, and the height of the ear
    const TOP = 9.65, fall = D => TOP - 10.3 * exp(-.6 * D), kilos = D => 1000 * PI / 6 * (D / 1000) ** 3, PUSH = .5;   // m/s and kg for a width in mm; share of the time D / speed, on a wet road where the film gives way first
    const MANY = 9000, SOME = 2000, ROUGH = .35;                                    // drops drawn a second; coarse asphalt is not the smooth hard floor of the theory, which comes out too loud. An estimate: it puts moderate rain near 60 dBA
    /* Far more drops land than anyone can tell apart, 40,000 a second within a few steps in a storm. So draw rate drops a second, the big ones that make the sound more often than
       the small, and weigh each one: a drop there are fewer of than were drawn is left out by lot, one there are more of stands for all of them, with their power. put: the share of
       the draws that fall on a square metre here. up, along: how the surface meets the drop, m/s */
    let D = 0, v = 0; const one = () => -log(1 - random()), draw = L => { D = (one() + one() + one() + one()) / L; return D > LEAST && D < 5.5; };
    const weigh = (L, rate, put, up, along) => { v = fall(D) * up + along; const k = 48000 * v / (rate * L ** 4 * D ** 3 * put); return k > 1 ? sqrt(k) : random() < k ? 1 : 0; }, slope = R => 4.1 * R ** -.21;

    class Part {
      constructor(sr) { this.sr = sr; this.l = new Float32Array(Z); this.r = new Float32Array(Z); this.at = 0; }
      /* mixes a prepared sound in, starting i samples from now */
      add(a, b, i, p, q) { const { l, r } = this, o = this.at + i, n = a.length; for (let k = 0; k < n; k++) { const j = o + k & Z - 1; l[j] += a[k] * p; r[j] += b[k] * q; } }
      due(rate, n) { const k = rate * n / this.sr; let c = 0, t = one(); while (t < k) { c++; t += one(); } return c; }
      out(l, r) { const n = l.length; for (let i = 0; i < n; i++) { const j = this.at + i & Z - 1; l[i] = this.l[j]; if (r) r[i] = this.r[j]; this.l[j] = this.r[j] = 0; } this.at = this.at + n & Z - 1; }
    }

    class Ground {
      constructor(sr) {
        this.sr = sr; this.part = new Part(sr); this.push = Array.from({ length: SIZE }, (_, i) => { const D = LEAST + (i + .5) * (5.5 - LEAST) / SIZE, a = PUSH * D / 1000 / fall(D) * sr, n = Math.ceil(a * 11), F = x => x <= 0 ? 0 : 1 - exp(-x / a) * (1 + x / a + x * x / (2 * a * a)), q = new Float32Array(n);
          for (let k = 0; k < n; k++) q[k] = (F(k + 1) - 2 * F(k) + F(k - 1)) * sr * sr; return q; });                  // the change of the push from sample to sample, for a push that adds up to 1
      }
      block(l, r, [rain, pool]) {
        const n = l.length; if (rain > .05) {
          const L = slope(rain), far = log(1 + HEAR * HEAR / (EAR * EAR)); for (let k = this.part.due(MANY, n); k > 0; k--) {
            if (!draw(L)) continue; const d2 = EAR * EAR * exp(far * random()), d = sqrt(d2), w = weigh(L, MANY, 1 / (PI * far * d2), 1, 0); if (!w) continue; const side = .5 + .5 * sin(2 * PI * random()) * sqrt(1 - EAR * EAR / d2), i = random() * n | 0;
            const p = w * ROUGH * kilos(D) * v * EAR / (d2 * 2 * PI * C), a = this.push[min(SIZE - 1, (D - LEAST) / (5.5 - LEAST) * SIZE | 0)]; this.part.add(a, a, i, p * sqrt(2 * (1 - side)), p * sqrt(2 * side));
            if (D > 1.5 && random() < pool * .1) this.bubble(i, .012 * D / d * sqrt(2 * (1 - side)), .012 * D / d * sqrt(2 * side));
          }
        }
        this.part.out(l, r);
      }
      bubble(i, p, q) { const { sr, part } = this, f = 3260 / (.6 + 1.2 * random()), w = 2 * PI * f / sr, k = exp(-PI * f / 22 / sr), n = min(Z - 256, 7 * 22 / (PI * f) * sr | 0); let g = 1; for (let j = 0; j < n; j++, g *= k) { const y = sin(w * j) * g, o = part.at + i + j & Z - 1; part.l[o] += y * p; part.r[o] += y * q; } }
    }

    /* A sheet of a by b metres. bend: speed of sound in it times its thickness, m2/s. m: kg/m2. damp: share of its energy lost in each radian. bow: hertz that its curve adds.
       lining: hertz above which what hangs under it swallows the sound. soft: m2 of absorption in the cabin, room: its m3. Gives a function that works out what is heard inside after a push of 1 N s at a random place on the sheet */
    const sheet = (sr, { a, b, bend, m, damp, bow, lining }, soft, room) => {
      const N = Math.ceil(sr * .035), S = a * b, fc = C * C / (1.8 * bend), edge = min(1, 2 * (a + b) * C / fc / (PI * PI * S)), fade = 55.3 * room / (C * soft), low = 1 - exp(-2 * PI * lining / sr), wide = 1 - exp(-1 / (6e-5 * sr)), keep = min(1, 60 / (S * 3500 / (2 * .96 * bend / (PI / 2))));   // a sheet has hundreds of modes: some 60 at each place, picked by lot, stand for them all
      const tick = sqrt(4 * RHO * C * RHO / (2 * PI * C * m * m) / soft) * sr;   // the spot that is hit, spread over the cabin's echoes
      const gain = sqrt(1 - exp(-13.8 / (fade * sr)));
      return () => {
        const x = .1 + .8 * random(), y = .1 + .8 * random(), T = [new Float32Array(N), new Float32Array(N)];
        for (let i = 0; i < N; i++) { const g = tick * gain * exp(-6.9 * i / (fade * sr)); for (const t of T) t[i] = (random() * 2 - 1) * 1.732 * g; }
        for (let p = 1; p < 60; p++) for (let q = 1; q < 60; q++) {
          const f = sqrt((.48 * bend * (p * p / (a * a) + q * q / (b * b))) ** 2 + bow * bow); if (f > 3500) break; const few = f < 250 ? 1 : keep; if (random() > few) continue; const s = min(1, edge * sqrt(f / fc)), v = 4 / (m * S) * sin(PI * p * x) * sin(PI * q * y) * RHO * C * sqrt(S * s / soft / few), n = min(N, 7 / (PI * f * damp) * sr | 0), k = exp(-PI * f * damp / sr), w = 2 * PI * f / sr, c = 2 * cos(w) * k, k2 = k * k, flip = f > 250 && random() < .5 ? -1 : 1;
          let y1 = v * cos(w) / k, y2 = v * cos(2 * w) / k2; for (let i = 0; i < n; i++) { const y0 = c * y1 - k2 * y2; y2 = y1; y1 = y0; T[0][i] += y0; T[1][i] += y0 * flip; }
        }
        /* the width of the push, the lining, and the cabin being too small for the deepest notes */
        for (const t of T) { let u = 0, w = 0, z = 0, h = 0; const deep = 1 - exp(-2 * PI * 90 / sr); for (let i = 0; i < N; i++) { u += (t[i] - u) * wide; w += (u - w) * wide; z += (w - z) * low; h += (z - h) * deep; t[i] = (z - h) * min(1, (N - i) / 200); } }
        return T;
      };
    };
    class Shell {
      constructor(o, sr) { const { roof } = o; this.part = new Part(sr); const plate = s => ({ s, T: [], make: sheet(sr, s, o.soft, o.room) }); this.roof = roof ? plate(roof) : null; this.screen = plate(o.screen); this.rake = o.rake; }
      hit({ s, T, make }, rain, up, along, n) {
        if (T.length < 8) T.push(make());                                       // one a block, so that the audio thread never stalls
        const L = slope(rain); for (let k = this.part.due(SOME, n); k > 0; k--) { if (!draw(L)) continue; const w = weigh(L, SOME, 1 / (s.a * s.b), up, along); if (!w) continue; const t = T[random() * T.length | 0], p = w * kilos(D) * v; this.part.add(t[0], t[1], random() * n | 0, p, p); }
      }
      block(l, r, [rain, speed]) { const n = l.length, { roof, screen, rake: a } = this; if (rain > .05) { if (roof) this.hit(roof, rain, 1, 0, n); this.hit(screen, rain, cos(a), abs(speed) * sin(a), n); } this.part.out(l, r); }
    }
    /* loud: game units for a pascal. shell: the sheets of a car (see cabin.js) to hear the rain from inside it, null for the ground around it */
    class Rain {
      constructor(o, sr) { const { shell } = o; this.ground = shell ? null : new Ground(sr); this.shell = shell ? new Shell(shell, sr) : null; this.loud = o.loud; }
      block(l, r, q) { this.ground?.block(l, r, q); this.shell?.block(l, r, q); for (let i = 0; i < l.length; i++) { l[i] *= this.loud; if (r) r[i] *= this.loud; } }
    }
    if (typeof registerProcessor === 'function') registerProcessor('rain', class extends AudioWorkletProcessor {
      static get parameterDescriptors() { return ['rain', 'with', 'run'].map(name => ({ name, defaultValue: 0, automationRate: 'k-rate' })); }
      constructor(o) { super(); this.m = new Rain(o.processorOptions, sampleRate); this.on = true; this.port.onmessage = () => { this.on = false; }; }
      process(_, [o], p) { if (p.run[0] > .5) this.m.block(o[0], o[1], [p.rain[0], p.with[0]]); return this.on; }
    });
    return Rain;
  }
  const Rain = make();
  root.Rain = Rain; root.makeRain = make; if (typeof module !== 'undefined') module.exports = { Rain };
})(typeof window !== 'undefined' ? window : globalThis);
