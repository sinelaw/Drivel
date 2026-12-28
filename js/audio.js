/* Synthesised sound: the engine itself is modelled in engine.js; here are tyres, wind, surface and impacts, and the mix. */
(function () {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  class Sound {
    constructor(spec) {
      const A = this.ctx = Sound.ctx || (Sound.ctx = new (window.AudioContext || window.webkitAudioContext)()); this.spec = spec; this.nodes = [];
      this.out = A.createGain(); this.out.gain.value = 0; const comp = A.createDynamicsCompressor(); this.out.connect(comp); this.ears = A.createBiquadFilter(); this.ears.type = 'lowpass'; this.ears.frequency.value = 20000; comp.connect(this.ears);
      const lid = A.createWaveShaper(), C = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const v = (i / 1024 - 1) * 2, m = Math.abs(v); C[i] = m < .7 ? v : Math.sign(v) * (.7 + .28 * Math.tanh((m - .7) / .28)); } lid.curve = C; const half = A.createGain(); half.gain.value = .5; this.ears.connect(half); half.connect(lid); lid.connect(A.destination);   // a close thunderclap bends instead of clipping
      this.comp = comp;
      const gain = (to, v = 0) => { const g = A.createGain(); g.gain.value = v; g.connect(to); return g; }, filt = (type, f, q, to) => { const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
      const loop = (buf, to) => { const s = A.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(to); s.start(); this.nodes.push(s); return s; };
      /* engine: the gas flow model in engine.js, run on the audio thread, or on the page where a browser has no audio worklets */
      const E = spec.engine, o = Object.assign({ cyl: E.cyl, idle: E.idle, redline: E.redline }, E.sound), names = ['rpm', 'load', 'boost', 'cut', 'spin', 'vent', 'run'];
      this.eng = gain(this.out, 1); this.want = {}; this.set = (k, v) => { this.want[k] = v; };
      const page = () => { if (this.gone) return; const v = new Voice(o, A.sampleRate), w = this.want, s = A.createScriptProcessor(2048, 1, 2), l = new Float32Array(128), r = new Float32Array(128); s.onaudioprocess = q => { const a = q.outputBuffer.getChannelData(0), b = q.outputBuffer.getChannelData(1); if (!(w.run > .5)) { a.fill(0); b.fill(0); return; } for (let i = 0; i < 2048; i += 128) { v.block(l, r, w.rpm, w.load, w.boost, w.cut, w.spin, w.vent); a.set(l, i); b.set(r, i); } }; s.connect(this.eng); this.stop = () => { s.onaudioprocess = null; s.disconnect(); }; };
      const thread = () => { if (this.gone) return; const w = new AudioWorkletNode(A, 'engine', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: o }), P = {}; for (const k of names) { P[k] = w.parameters.get(k); P[k].value = this.want[k] || 0; } w.connect(this.eng); w.onprocessorerror = () => { w.disconnect(); page(); }; this.set = (k, v) => { this.want[k] = v; if (k === 'run' || k === 'cut') P[k].value = v; else P[k].setTargetAtTime(v, A.currentTime, k === 'rpm' ? 0.012 : 0.02); }; this.stop = () => { w.port.postMessage(0); w.disconnect(); }; };
      this.ready = Sound.module(A).then(thread).catch(page);
      const n = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.gWind = gain(this.out); this.fWind = filt('bandpass', 500, 0.5, this.gWind); loop(n, this.fWind);
      this.gRoad = gain(this.out); this.fRoad = filt('lowpass', 180, 0.7, this.gRoad); loop(n, this.fRoad).playbackRate.value = 0.7;
      this.gSq = gain(this.out); this.f1 = filt('bandpass', 900, 14, this.gSq); this.f2 = filt('bandpass', 1370, 18, this.gSq); const sq = loop(n, this.f1); sq.connect(this.f2); sq.playbackRate.value = 0.9;
      this.gGr = gain(this.out); loop(n, filt('lowpass', 620, 0.8, this.gGr)).playbackRate.value = 0.45;
      this.noise = n;
    }
    /* once per page: hand the model's own source to the audio thread, by whichever route the page's rules allow */
    static module(A) {
      if (Sound.loaded && Sound.loaded.ctx === A) return Sound.loaded; if (!A.audioWorklet) return Promise.reject(Error('no worklets'));
      const blob = () => { const u = URL.createObjectURL(new Blob([makeEngine.text], { type: 'text/javascript' })); return A.audioWorklet.addModule(u).finally(() => URL.revokeObjectURL(u)); };
      const p = Sound.loaded = blob().catch(() => A.audioWorklet.addModule('js/engine.js')).catch(() => A.audioWorklet.addModule('data:text/javascript,' + encodeURIComponent(makeEngine.text))); p.ctx = A; return p;
    }
    update(car, dt, live, loss = 0) {
      const A = this.ctx, t = A.currentTime, S = (p, v, k = 0.03) => p.setTargetAtTime(v, t, k), v = Math.abs(car.vb[0]), dct = car.spec.engine.sound.retard;
      S(this.out.gain, live ? 0.8 - 0.55 * loss : 0, 0.08); S(this.ears.frequency, 20000 * 0.015 ** loss, 0.1); this.set('run', live ? 1 : 0); if (!live) return;
      const late = dct && (car.launching || car.shiftT > 0 && car.nextGear > car.gear && car.shiftT < 0.65 * car.spec.shift);   // the torque is cut with the spark, not the throttle
      this.set('rpm', car.rpm); this.set('load', late || car.cut > 0 ? car.air : car.load || 0); this.set('cut', late || car.cut > 0 ? 1 : 0); this.set('boost', car.boost); this.set('spin', car.spin); this.set('vent', car.vent);
      S(this.gWind.gain, clamp((v / 75) ** 2, 0, 1) * 0.19); S(this.fWind.frequency, 350 + v * 9); S(this.gRoad.gain, clamp(v / 50, 0, 1) * 0.12);
      let sq = 0, gr = 0, kb = 0; for (const w of car.w) { const s = w.g.surf; if (s < 2) sq = Math.max(sq, clamp((w.slip - 0.78) * 1.1, 0, 1) * clamp(Math.hypot(w.vx, w.vy) / 9, 0, 1) * clamp(w.Fz / 3000, 0, 1.2)); else if (w.Fz > 100) gr = Math.max(gr, clamp(v / 18, 0, 1) * (s === 3 ? 1 : 0.6)); if (s === 1) kb = clamp(v / 15, 0, 1); }
      const wet = car.grip < 0.5 ? 0.06 : car.grip < 0.9 ? 0.25 : 1; S(this.gSq.gain, sq * 0.95 * wet, 0.04); S(this.f1.frequency, 820 + 160 * sq + v * 3); S(this.f2.frequency, 1270 + 260 * sq + v * 4); S(this.gGr.gain, Math.max(gr * 0.8, kb * 0.42 * (0.6 + 0.4 * Math.sin(t * v * 2))), 0.03);
      if (car.scrape > 0.05) S(this.gGr.gain, 0.8);
    }
    thump(v) { const A = this.ctx, s = A.createBufferSource(), g = A.createGain(), f = A.createBiquadFilter(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 300 + v * 60; g.gain.setValueAtTime(clamp(v / 9, 0.08, 1.4), A.currentTime); g.gain.exponentialRampToValueAtTime(0.001, A.currentTime + 0.4); s.connect(f); f.connect(g); g.connect(this.out); s.start(0, Math.random(), 0.45); }
    dispose() { this.gone = true; this.out.gain.value = 0; if (this.stop) this.stop(); this.nodes.forEach(n => { try { n.stop(); } catch (e) { } }); this.comp.disconnect(); }
  }
  window.Sound = Sound;
})();
