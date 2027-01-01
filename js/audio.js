/* Synthesised sound: the engine is modelled in engine.js, sliding tyres in squeal.js, loose ground in offroad.js and the sea in gurgle.js; here are rolling tyres, wind, kerbs, scrapes and impacts, the way in through the car's shell (cabin.js), and the mix. */
(function () {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const LOUD = .006;                                                            // of a sliding tyre, for a metre a second of rubber
  const ENGINE = ['rpm', 'load', 'boost', 'cut', 'spin'], voice = E => ({ cyl: E.cyl, idle: E.idle, redline: E.redline, sound: E.sound });

  /* The page has one audio context, and hands the models' own source to its audio thread once, by whichever route the page's rules allow */
  let ctx /*: AudioContext<Number> | Null */ = null, loaded /*: Promise<Undefined> | Null */ = null;
  const context = () => { const had = ctx; if (had) return had; const A = new AudioContext(); ctx = A; return A; };
  const load = A => {
    const had = loaded; if (had) return had; if (!A.audioWorklet) return Promise.reject(new Error('no worklets'));
    const text = [makeEngine.toString(), makeOffRoad.toString(), makeRain.toString(), makeSqueal.toString(), makeGurgle.toString(), makeReel.toString()].map(f => `(${f})();`).join('\n'), blob = () => { const u = URL.createObjectURL(new Blob([text], { type: 'text/javascript' })); return A.audioWorklet.addModule(u).finally(() => URL.revokeObjectURL(u)); };
    const p = blob().catch(() => Promise.all(['js/engine.js', 'js/offroad.js', 'js/rain.js', 'js/squeal.js', 'js/gurgle.js', 'js/rewind.js'].map(f => A.audioWorklet.addModule(f))).then(() => { })).catch(() => A.audioWorklet.addModule('data:text/javascript,' + encodeURIComponent(text))); loaded = p; return p;
  };

  /* One of the sound models. It runs on the audio thread, or on the page where a browser has no audio worklets. names: its inputs in order, time: seconds each takes to follow */
  class Model {
    want /*: Map<String, Number> */ = new Map();                                    // what each input is meant to be
    inputs /*: Map<String, AudioParam> */ = new Map();                              // on the audio thread
    time /*: Map<String, Number> */;
    constructor(A, names, time) {
      this.A = A; this.names = names; this.time = new Map(Object.entries(time)); this.gone = false; this.halt = () => { }; this.ready = Promise.resolve(undefined);
    }
    start(node, make, to) { this.ready = load(this.A).then(() => this.thread(node, make, to)).catch(() => this.page(make, to)); }
    set(k, v) { this.want.set(k, v); const p = this.inputs.get(k); if (!p) return; if (k === 'run' || k === 'cut') p.value = v; else p.setTargetAtTime(v, this.A.currentTime, this.time.get(k) || 0.02); }
    stop() { this.gone = true; this.halt(); }
    page(make, to) {
      if (this.gone) return; const block = make(), w = this.want, N = this.names, s = this.A.createScriptProcessor(2048, 1, 2), l = new Float32Array(128), r = new Float32Array(128);
      s.onaudioprocess = e => { const a = e.outputBuffer.getChannelData(0), b = e.outputBuffer.getChannelData(1); if (!((w.get('run') || 0) > .5)) { a.fill(0); b.fill(0); return; } for (let i = 0; i < 2048; i += 128) { block(l, r, N.map(k => w.get(k) || 0)); a.set(l, i); b.set(r, i); } }; s.connect(to); this.halt = () => { s.onaudioprocess = null; s.disconnect(); };
    }
    thread(node, make, to) {
      if (this.gone) return; const w = node();
      for (const k of [...this.names, 'run']) { const p = w.parameters.get(k); if (p) { p.value = this.want.get(k) || 0; this.inputs.set(k, p); } } w.connect(to); this.halt = () => { w.port.postMessage(0); w.disconnect(); };
      w.onprocessorerror = () => { w.disconnect(); this.inputs = new Map(); this.page(make, to); };
    }
  }

  /* name: the processor's, options: what it is made with, make: gives a function that fills the next piece of sound, for the page */
  const run = (A, name, make, options, names, time, to) => { const m = new Model(A, names, time); m.start(() => new AudioWorkletNode(A, name, { numberOfInputs: 0, outputChannelCount: [2], processorOptions: options }), make, to); return m; };
  const engine = (A, E, to) => { const o = voice(E); return run(A, 'engine', () => { const m = new Voice(o, A.sampleRate); return (l, r, q) => m.block(l, r, q); }, o, ENGINE, { rpm: 0.012 }, to); };

  class Sound {
    gone = false;
    cracks /*: Map<String, AudioBuffer> */ = new Map();
    inside /*: Boolean | Null */ = null;                                           // whether the ear is in the car
    sea /*: Model | Null */ = null;
    hush = 1;                                                                      // the car's own sound steps back a little while the radio is on
    constructor(spec) {
      const A = this.ctx = context(); this.spec = spec; this.pack = new Map(); const nodes = this.nodes = [];
      const out = this.out = A.createGain(); out.gain.value = 0; const comp = A.createDynamicsCompressor(); this.out.connect(comp); this.ears = A.createBiquadFilter(); this.ears.type = 'lowpass'; this.ears.frequency.value = 20000; comp.connect(this.ears);
      const lid = A.createWaveShaper(), C = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const v = (i / 1024 - 1) * 2, m = Math.abs(v); C[i] = m < .7 ? v : Math.sign(v) * (.7 + .28 * Math.tanh((m - .7) / .28)); } lid.curve = C; const half = this.half = A.createGain(); half.gain.value = .5; this.ears.connect(half); half.connect(lid); const live = this.live = A.createGain(); lid.connect(live); live.connect(A.destination); this.lid = lid;   // a close thunderclap bends instead of clipping
      for (const n of [out, comp, this.ears]) { n.channelCount = 2; n.channelCountMode = 'explicit'; }   // always stereo: what sounds comes and goes between one channel and two, and a filter that changes over in the middle of a sound can click
      this.comp = comp;
      const gain = (to, v = 0) => { const g = A.createGain(); g.gain.value = v; g.connect(to); return g; }, filt = (type, f, q, to) => { const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
      const loop = (buf, to) => { const s = A.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(to); s.start(); nodes.push(s); return s; };
      /* What sounds outside the car goes by one of these ways: straight to the ear, or through the shell when the ear is in the car */
      const none = () => { const n /*: AudioNode<Number> | Null */ = null; return n; }, way = kind => { const w = { kind, in: A.createGain(), open: gain(out, 1), shell: none() }; w.in.connect(w.open); return w; }, road = way('road'), wind = way('wind'), ways = this.ways = { engine: way('engine'), road, wind, far: way('far') };
       this.settle = Cabin.curve(spec.cabin, 'engine', 500) ** -.35; this.direct = gain(this.out, 1);   // for what is already as heard in the car
      const R = A.sampleRate, eng = this.eng = engine(A, spec.engine, ways.engine.in);
      const off = this.off = run(A, 'offroad', () => { const m = new OffRoad(null, R); return (l, r, q) => m.block(l, r, q); }, {}, OffRoad.names, {}, this.direct); const sq = { size: Squeal.size(spec), loud: LOUD }; this.sq = run(A, 'squeal', () => { const m = new Squeal(sq, R); return (l, r, q) => m.block(l, r, q); }, sq, Squeal.names, {}, road.in); this.models = [eng, off, this.sq];
      this.wet = gain(half);
      this.ready = Promise.all(this.models.map(m => m.ready));
      const n = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.gWind = gain(wind.in); this.fWind = filt('bandpass', 500, 0.5, this.gWind); loop(n, this.fWind);
      this.gRoad = gain(road.in); this.fRoad = filt('lowpass', 180, 0.7, this.gRoad); loop(n, this.fRoad).playbackRate.value = 0.7;
      this.gGr = gain(road.in); loop(n, filt('lowpass', 620, 0.8, this.gGr)).playbackRate.value = 0.45;   // kerbs, and the body scraping the ground
      this.noise = n;
    }
    model(name, make, options, names, time, to) { const m = run(this.ctx, name, make, options, names, time, to); this.models.push(m); return m; }
    /* The sea sounds right at the ear, so nothing muffles it. Made when the car first comes near the sea */
    soak() { const R = this.ctx.sampleRate, m = run(this.ctx, 'gurgle', () => { const m = new Gurgle(null, R); return (l, r, q) => m.block(l, r, q); }, {}, Gurgle.names, { slam: .004, air: .05 }, this.wet); this.sea = m; this.models.push(m); }
    /* The ear moves into the car, or out of it, and gets used to a third of the difference in loudness */
    enter(inside) {
      if (inside === this.inside) return; this.inside = inside; const A = this.ctx, t = A.currentTime, to = (g, v) => g.gain.setTargetAtTime(v, t, 0.04);
      const { engine, road, wind, far } = this.ways; for (const w of [engine, road, wind, far]) { if (inside && !w.shell) { const h = Cabin.filter(this.spec.cabin, w.kind, A.sampleRate), b = A.createBuffer(1, h.length, A.sampleRate), c = A.createConvolver(), g = A.createGain(); b.copyToChannel(h, 0); c.normalize = false; c.buffer = b; w.shell = g; g.gain.value = 0; w.in.connect(g); g.connect(c); c.connect(this.out); } to(w.open, inside ? 0 : 1); const shell = w.shell; if (shell) to(shell, inside ? this.settle : 0); }
    }
    /* drowned: how far under water the ear is, 0 to 1. Water shuts out the air's treble, and a closed cabin below the surface much the same */
    update(car, dt, live, loss = 0, inside = false, drowned = 0) {
      const A = this.ctx, t = A.currentTime, S = (p, v, k = 0.03) => p.setTargetAtTime(v, t, k), v = Math.abs(car.vb[0]), dct = car.spec.engine.sound.retard ?? false;
      S(this.out.gain, live ? (0.8 - 0.55 * loss) * this.hush : 0, 0.08); S(this.ears.frequency, 20000 * 0.015 ** Math.min(1, loss + drowned * 0.95), 0.06); if (car.sea && car.p[2] < 15 && !this.sea) this.soak(); S(this.wet.gain, live ? 0.8 - 0.6 * loss : 0, 0.05); for (const m of this.models) m.set('run', live ? 1 : 0); if (!live) { for (const p of this.pack.values()) { p.M.set('run', 0); p.gain.gain.setTargetAtTime(0, t, 0.05); p.on = false; } return; } if (car.hull.dead && car.rpm < 60) this.eng.set('run', 0); this.enter(inside);
      const late = dct && (car.launching || car.shiftT > 0 && car.nextGear > car.gear && car.shiftT < 0.65 * car.spec.shift);   // the torque is cut with the spark, not the throttle
      this.eng.set('rpm', car.rpm); this.eng.set('load', late || car.cut > 0 ? car.air : car.load || 0); this.eng.set('cut', late || car.cut > 0 ? 1 : 0); this.eng.set('boost', car.boost); this.eng.set('spin', car.spin);
      S(this.gWind.gain, clamp((v / 75) ** 2, 0, 1) * 0.19); S(this.fWind.frequency, 350 + v * 9); S(this.gRoad.gain, clamp(v / 50, 0, 1) * 0.12);
      let kb = 0; for (const w of car.w) { const s = w.g.surf; if (s === 1) kb = clamp(v / 15, 0, 1); }
      const Q = Squeal.hear(car); if (car.hull.sub > 0.1) Q.fill(0); Squeal.names.forEach((k, i) => this.sq.set(k, Q[i])); S(this.gGr.gain, Math.max(kb * 0.42 * (0.6 + 0.4 * Math.sin(t * v * 2)), 0.5 * Math.sqrt(car.scrape)), 0.03);
      const P = OffRoad.power(car), snow = (car.grip < 0.5 ? 0.4 : 1) * (1 - 0.8 * Math.min(1, car.hull.sub * 3)); OffRoad.names.forEach((k, i) => this.off.set(k, k === 'v' ? v : P[i] * snow));   // snow muffles what lies under it
      const sea = this.sea; if (sea) { const H = Gurgle.hear(car, drowned); Gurgle.names.forEach((k, i) => sea.set(k, H[i])); if (car.hull.sub <= 0) sea.set('run', 0); }
    }
    /* one more car around */
    join(car) { const A = this.ctx, gain = A.createGain(), pan = A.createStereoPanner(), late = A.createDelay(1); gain.gain.value = 0; late.connect(pan); pan.connect(gain); gain.connect(this.ways.wind.in); const p = { gain, pan, late, M: engine(A, car.spec.engine, late), on: false, rest: 0 }; this.pack.set(car, p); return p; }
    /* The engines of the cars around: the nearest few, from where they are, quieter with distance. The sound takes its time to arrive, which is what bends the note of a car going by.
       list: { car, d: metres away, x: -1 left to 1 right }, nearest first */
    others(list, most = 2) {
      const A = this.ctx, t = A.currentTime, pack = this.pack, on = new Set();
      for (const { car, d, x } of list.slice(0, most)) {
        if (d > 160) break; on.add(car); const had = pack.get(car), p = had ? had : this.join(car), fresh = !p.on;
        if (fresh) { p.late.delayTime.cancelScheduledValues(t); p.late.delayTime.setValueAtTime(d / 343, t); p.M.set('run', 1); p.on = true; } else p.late.delayTime.setTargetAtTime(d / 343, t, 0.05);
        p.gain.gain.setTargetAtTime(5 / (5 + d) * clamp((160 - d) / 60, 0, 1), t, 0.08); p.pan.pan.setTargetAtTime(x * 0.8, t, 0.05); p.M.set('rpm', car.rpm); p.M.set('load', car.cut > 0 ? car.air : car.load || 0); p.M.set('cut', car.cut > 0 ? 1 : 0); p.M.set('boost', car.boost); p.M.set('spin', car.spin); if (car.hull.dead && car.rpm < 60) p.M.set('run', 0); else if (car.sea) p.M.set('run', 1);
      }
      for (const [car, p] of pack) if (p.on && !on.has(car)) { p.gain.gain.setTargetAtTime(0, t, 0.05); p.rest++; if (p.rest > 20) { p.M.set('run', 0); p.on = false; } } else p.rest = 0;
    }
    reel /*: AudioWorkletNode | Null */ = null; rolling = false;
    /* From now on what is heard is kept on tape too, so that it can be run backwards */
    record() { if (this.rolling) return; this.rolling = true; load(this.ctx).then(() => { if (this.gone) return; const w = new AudioWorkletNode(this.ctx, 'reel', { outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' }); this.lid.connect(w); w.connect(this.ctx.destination); this.reel = w; }).catch(() => { }); }
    /* Runs the tape backwards at this many times its speed instead of the sound of now. 0: back to normal */
    wind(speed) { const w = this.reel, t = this.ctx.currentTime, p = w ? w.parameters.get('speed') : null; if (p) p.setValueAtTime(speed, t); this.live.gain.setTargetAtTime(speed > 0 ? w ? 0 : 0.3 : 1, t, 0.02); }
    beep(go) { const A = this.ctx, o = A.createOscillator(), g = A.createGain(), t = A.currentTime; o.frequency.value = go ? 880 : 440; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.01); g.gain.setValueAtTime(0.16, t + (go ? 0.5 : 0.16)); g.gain.linearRampToValueAtTime(0, t + (go ? 0.6 : 0.2)); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.7); }
    /* they have left */
    alone() { for (const p of this.pack.values()) { p.M.stop(); p.gain.disconnect(); } this.pack.clear(); }
    thump(v) { const A = this.ctx, s = A.createBufferSource(), g = A.createGain(), f = A.createBiquadFilter(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 300 + v * 60; g.gain.setValueAtTime(clamp(v / 9, 0.08, 1.4), A.currentTime); g.gain.exponentialRampToValueAtTime(0.001, A.currentTime + 0.4); s.connect(f); f.connect(g); g.connect(this.ways.road.in); s.start(0, Math.random(), 0.45); }
    /* Something breaks or is struck, see crack.js. name: which sound, thick: of the trunk, loud: about 1, d: metres away, x: -1 left to 1 right. Each is worked out once, in three sizes */
    crash(name, thick, loud, d = 0, x = 0) {
      const A = this.ctx, size = thick < 0.12 ? 0.08 : thick < 0.28 ? 0.2 : 0.42, key = name + size, had = this.cracks.get(key), t = A.currentTime + d / 343; if (loud * 8 / (8 + d) < 0.02) return; let b = had; if (!b) { const D = name === 'wood' ? Crack.wood(A.sampleRate, size) : name === 'fall' ? Crack.fall(A.sampleRate, size) : name === 'stone' ? Crack.stone(A.sampleRate) : Crack.swish(A.sampleRate, 0.3 + size); b = A.createBuffer(1, D.length, A.sampleRate); b.copyToChannel(D, 0); this.cracks.set(key, b); }
      const s = A.createBufferSource(), g = A.createGain(), p = A.createStereoPanner(); s.buffer = b; s.playbackRate.value = 0.88 + Math.random() * 0.26; g.gain.value = Math.min(1.5, loud) * 8 / (8 + d); p.pan.value = x * 0.8; s.connect(g); g.connect(p); p.connect(this.ways.road.in); s.start(t);
    }
    dispose() { this.gone = true; const w = this.reel; if (w) { w.port.postMessage(0); w.disconnect(); } this.alone(); this.out.gain.value = 0; this.models.forEach(m => m.stop()); this.nodes.forEach(n => { try { n.stop(); } catch (e) { } }); this.comp.disconnect(); }
  }
  window.Sound = Sound;
})();
