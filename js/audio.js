/* Synthesised sound: the engine is modelled in engine.js, sliding tyres in squeal.js, loose ground in offroad.js and the sea in gurgle.js; here are rolling tyres, wind, kerbs, scrapes and impacts, the way in through the car's shell (cabin.js), and the mix. */
(function () {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const LOUD = .006;                                                            // of a sliding tyre, for a metre a second of rubber
  class Sound {
    constructor(spec) {
      const A = this.ctx = Sound.ctx || (Sound.ctx = new (window.AudioContext || window.webkitAudioContext)()); this.spec = spec; this.nodes = [];
      this.out = A.createGain(); this.out.gain.value = 0; const comp = A.createDynamicsCompressor(); this.out.connect(comp); this.ears = A.createBiquadFilter(); this.ears.type = 'lowpass'; this.ears.frequency.value = 20000; comp.connect(this.ears);
      const lid = A.createWaveShaper(), C = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const v = (i / 1024 - 1) * 2, m = Math.abs(v); C[i] = m < .7 ? v : Math.sign(v) * (.7 + .28 * Math.tanh((m - .7) / .28)); } lid.curve = C; const half = this.half = A.createGain(); half.gain.value = .5; this.ears.connect(half); half.connect(lid); lid.connect(A.destination);   // a close thunderclap bends instead of clipping
      this.comp = comp;
      const gain = (to, v = 0) => { const g = A.createGain(); g.gain.value = v; g.connect(to); return g; }, filt = (type, f, q, to) => { const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
      const loop = (buf, to) => { const s = A.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(to); s.start(); this.nodes.push(s); return s; };
      /* The models run on the audio thread, or on the page where a browser has no audio worklets. name: the processor's, make: gives the same thing as an object, names: its inputs in order, time: seconds each takes to follow */
      this.models = []; const loaded = Sound.module(A), model = this.model = (name, make, options, names, time, to) => {
        const M = { want: {}, stop: null, set(k, v) { this.want[k] = v; } }, N = names.length; this.models.push(M);
        const page = () => { if (this.gone || M.gone) return; const v = make(), w = M.want, s = A.createScriptProcessor(2048, 1, 2), l = new Float32Array(128), r = new Float32Array(128), q = new Array(N); s.onaudioprocess = e => { const a = e.outputBuffer.getChannelData(0), b = e.outputBuffer.getChannelData(1); if (!(w.run > .5)) { a.fill(0); b.fill(0); return; } for (let i = 0; i < 2048; i += 128) { for (let j = 0; j < N; j++) q[j] = w[names[j]] || 0; v.block(l, r, q); a.set(l, i); b.set(r, i); } }; s.connect(to); M.stop = () => { s.onaudioprocess = null; s.disconnect(); }; };
        const thread = () => { if (this.gone || M.gone) return; const w = new AudioWorkletNode(A, name, { numberOfInputs: 0, outputChannelCount: [2], processorOptions: options }), P = {}; for (const k of [...names, 'run']) { P[k] = w.parameters.get(k); P[k].value = M.want[k] || 0; } w.connect(to); w.onprocessorerror = () => { w.disconnect(); page(); }; M.set = (k, v) => { M.want[k] = v; if (k === 'run' || k === 'cut') P[k].value = v; else P[k].setTargetAtTime(v, A.currentTime, time[k] || 0.02); }; M.stop = () => { w.port.postMessage(0); w.disconnect(); }; };
        M.ready = loaded.then(thread).catch(page); return M;
      };
      /* What sounds outside the car goes by one of these ways: straight to the ear, or through the shell when the ear is in the car */
      this.ways = {}; for (const k of Cabin.KINDS) { const w = this.ways[k] = { in: A.createGain(), open: gain(this.out, 1) }; w.in.connect(w.open); }
      const { engine, road, wind } = this.ways; this.settle = Cabin.curve(spec.cabin, 'engine', 500) ** -.35; this.direct = gain(this.out, 1);   // for what is already as heard in the car
      const E = spec.engine, o = Object.assign({ cyl: E.cyl, idle: E.idle, redline: E.redline }, E.sound);
      this.eng = model('engine', () => new Voice(o, A.sampleRate), o, ['rpm', 'load', 'boost', 'cut', 'spin'], { rpm: 0.012 }, engine.in);
      this.off = model('offroad', () => new OffRoad(null, A.sampleRate), {}, OffRoad.names, {}, this.direct); { const o = { size: Squeal.size(spec), loud: LOUD }; this.sq = model('squeal', () => new Squeal(o, A.sampleRate), o, Squeal.names, {}, road.in); } 
      this.wet = gain(this.half); this.sea = null; this.soak = () => { this.sea = model('gurgle', () => new Gurgle(null, A.sampleRate), {}, Gurgle.names, { slam: .004, air: .05 }, this.wet); };   // the sea sounds right at the ear, so nothing muffles it. Made when the car first comes near the sea
      this.ready = Promise.all(this.models.map(m => m.ready));
      const n = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.gWind = gain(wind.in); this.fWind = filt('bandpass', 500, 0.5, this.gWind); loop(n, this.fWind);
      this.gRoad = gain(road.in); this.fRoad = filt('lowpass', 180, 0.7, this.gRoad); loop(n, this.fRoad).playbackRate.value = 0.7;
      this.gGr = gain(road.in); loop(n, filt('lowpass', 620, 0.8, this.gGr)).playbackRate.value = 0.45;   // kerbs, and the body scraping the ground
      this.noise = n;
    }
    /* once per page: hand the models' own source to the audio thread, by whichever route the page's rules allow */
    static module(A) {
      if (Sound.loaded && Sound.loaded.ctx === A) return Sound.loaded; if (!A.audioWorklet) return Promise.reject(Error('no worklets'));
      const text = [makeEngine.toString(), makeOffRoad.toString(), makeRain.toString(), makeSqueal.toString(), makeGurgle.toString()].map(f => `(${f})();`).join('\n'), blob = () => { const u = URL.createObjectURL(new Blob([text], { type: 'text/javascript' })); return A.audioWorklet.addModule(u).finally(() => URL.revokeObjectURL(u)); };
      const p = Sound.loaded = blob().catch(() => Promise.all(['js/engine.js', 'js/offroad.js', 'js/rain.js', 'js/squeal.js', 'js/gurgle.js'].map(f => A.audioWorklet.addModule(f)))).catch(() => A.audioWorklet.addModule('data:text/javascript,' + encodeURIComponent(text))); p.ctx = A; return p;
    }
    /* The ear moves into the car, or out of it, and gets used to a third of the difference in loudness */
    enter(inside) {
      if (inside === this.inside) return; this.inside = inside; const A = this.ctx, t = A.currentTime, to = (g, v) => g.gain.setTargetAtTime(v, t, 0.04);
      for (const k in this.ways) { const w = this.ways[k]; if (inside && !w.shell) { const h = Cabin.filter(this.spec.cabin, k, A.sampleRate), b = A.createBuffer(1, h.length, A.sampleRate), c = A.createConvolver(); b.copyToChannel(h, 0); c.normalize = false; c.buffer = b; w.shell = A.createGain(); w.shell.gain.value = 0; w.in.connect(w.shell); w.shell.connect(c); c.connect(this.out); } to(w.open, inside ? 0 : 1); if (w.shell) to(w.shell, inside ? this.settle : 0); }
    }
    /* drowned: how far under water the ear is, 0 to 1. Water shuts out the air's treble, and a closed cabin below the surface much the same */
    update(car, dt, live, loss = 0, inside = false, drowned = 0) {
      const A = this.ctx, t = A.currentTime, S = (p, v, k = 0.03) => p.setTargetAtTime(v, t, k), v = Math.abs(car.vb[0]), dct = car.spec.engine.sound.retard;
      S(this.out.gain, live ? 0.8 - 0.55 * loss : 0, 0.08); S(this.ears.frequency, 20000 * 0.015 ** Math.min(1, loss + drowned * 0.95), 0.06); if (car.sea && car.p[2] < 15 && !this.sea) this.soak(); S(this.wet.gain, live ? 0.8 - 0.6 * loss : 0, 0.05); for (const m of this.models) m.set('run', live ? 1 : 0); if (!live) { if (this.pack) for (const p of this.pack.values()) { p.M.set('run', 0); p.gain.gain.setTargetAtTime(0, t, 0.05); p.on = false; } return; } if (car.hull.dead && car.rpm < 60) this.eng.set('run', 0); this.enter(inside);
      const late = dct && (car.launching || car.shiftT > 0 && car.nextGear > car.gear && car.shiftT < 0.65 * car.spec.shift);   // the torque is cut with the spark, not the throttle
      this.eng.set('rpm', car.rpm); this.eng.set('load', late || car.cut > 0 ? car.air : car.load || 0); this.eng.set('cut', late || car.cut > 0 ? 1 : 0); this.eng.set('boost', car.boost); this.eng.set('spin', car.spin);
      S(this.gWind.gain, clamp((v / 75) ** 2, 0, 1) * 0.19); S(this.fWind.frequency, 350 + v * 9); S(this.gRoad.gain, clamp(v / 50, 0, 1) * 0.12);
      let kb = 0; for (const w of car.w) { const s = w.g.surf; if (s === 1) kb = clamp(v / 15, 0, 1); }
      const Q = Squeal.hear(car); if (car.hull.sub > 0.1) Q.fill(0); Squeal.names.forEach((k, i) => this.sq.set(k, Q[i])); S(this.gGr.gain, Math.max(kb * 0.42 * (0.6 + 0.4 * Math.sin(t * v * 2)), 0.5 * Math.sqrt(car.scrape)), 0.03);
      const P = OffRoad.power(car), snow = (car.grip < 0.5 ? 0.4 : 1) * (1 - 0.8 * Math.min(1, car.hull.sub * 3)); OffRoad.names.forEach((k, i) => this.off.set(k, k === 'v' ? v : P[i] * snow));   // snow muffles what lies under it
      if (this.sea) { const H = Gurgle.hear(car, drowned); Gurgle.names.forEach((k, i) => this.sea.set(k, H[i])); if (car.hull.sub <= 0) this.sea.set('run', 0); }
    }
    /* The engines of the cars around: the nearest few, from where they are, quieter with distance. The sound takes its time to arrive, which is what bends the note of a car going by.
       list: { car, d: metres away, x: -1 left to 1 right }, nearest first */
    others(list, most = 2) {
      const A = this.ctx, t = A.currentTime, pack = this.pack ||= new Map(), on = new Set();
      for (const { car, d, x } of list.slice(0, most)) {
        if (d > 160) break; on.add(car); let p = pack.get(car); const fresh = !p?.on;
        if (!p) { const E = car.spec.engine, o = Object.assign({ cyl: E.cyl, idle: E.idle, redline: E.redline }, E.sound); p = { gain: A.createGain(), pan: A.createStereoPanner ? A.createStereoPanner() : A.createGain(), late: A.createDelay(1) }; p.gain.gain.value = 0; p.late.connect(p.pan); p.pan.connect(p.gain); p.gain.connect(this.ways.wind.in); p.M = this.model('engine', () => new Voice(o, A.sampleRate), o, ['rpm', 'load', 'boost', 'cut', 'spin'], { rpm: 0.012 }, p.late); this.models.pop(); pack.set(car, p); }
        if (fresh) { p.late.delayTime.cancelScheduledValues(t); p.late.delayTime.setValueAtTime(d / 343, t); p.M.set('run', 1); p.on = true; } else p.late.delayTime.setTargetAtTime(d / 343, t, 0.05);
        p.gain.gain.setTargetAtTime(5 / (5 + d) * clamp((160 - d) / 60, 0, 1), t, 0.08); if (p.pan.pan) p.pan.pan.setTargetAtTime(x * 0.8, t, 0.05); p.M.set('rpm', car.rpm); p.M.set('load', car.cut > 0 ? car.air : car.load || 0); p.M.set('cut', car.cut > 0 ? 1 : 0); p.M.set('boost', car.boost); p.M.set('spin', car.spin); if (car.hull.dead && car.rpm < 60) p.M.set('run', 0); else if (car.sea) p.M.set('run', 1);
      }
      for (const [car, p] of pack) if (p.on && !on.has(car)) { p.gain.gain.setTargetAtTime(0, t, 0.05); if ((p.rest = (p.rest || 0) + 1) > 20) { p.M.set('run', 0); p.on = false; } } else p.rest = 0;
    }
    beep(go) { const A = this.ctx, o = A.createOscillator(), g = A.createGain(), t = A.currentTime; o.frequency.value = go ? 880 : 440; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.01); g.gain.setValueAtTime(0.16, t + (go ? 0.5 : 0.16)); g.gain.linearRampToValueAtTime(0, t + (go ? 0.6 : 0.2)); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.7); }
    /* they have left */
    alone() { for (const p of (this.pack || new Map()).values()) { p.M.stop?.(); p.M.gone = true; p.gain.disconnect(); } this.pack = null; }
    thump(v) { const A = this.ctx, s = A.createBufferSource(), g = A.createGain(), f = A.createBiquadFilter(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 300 + v * 60; g.gain.setValueAtTime(clamp(v / 9, 0.08, 1.4), A.currentTime); g.gain.exponentialRampToValueAtTime(0.001, A.currentTime + 0.4); s.connect(f); f.connect(g); g.connect(this.ways.road.in); s.start(0, Math.random(), 0.45); }
    dispose() { this.gone = true; this.alone(); this.out.gain.value = 0; this.models.forEach(m => m.stop && m.stop()); this.nodes.forEach(n => { try { n.stop(); } catch (e) { } }); this.comp.disconnect(); }
  }
  window.Sound = Sound;
})();
