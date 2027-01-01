/* The car radio: jazz covers from music/, with pieces of spoken records from 1906 to 1925 between them (music/radio/, where each comes from is in music/README.md).
   One media element streams a file at a time, so nothing is fetched until the radio is on. While a file is on its way, and from one to the next, the set is between two stations: static, and the whistle of a carrier.
   The speaker effect is what a small paper cone in a door does to music: one channel, no deep bass, no high treble, a hump where the cone rings, a little bending when it is loud, a short echo off the glass, and the hiss of the set. Without it the music is as recorded.
   face() draws the display of the set in the cabin, see interior.js. Test: node test/radio.js */
(function (root) {
  const { min, max, floor, random, sin, PI, abs, exp, tanh } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  /* at: where it stands on the dial, 0 to 1 */
  /** type Item = { file: String, name: String, by: String, at: Number } */
  const song = (f, name) => ({ file: `music/${f}.webm`, name, by: 'Jazz', at: .62 }), talk = (f, name, by, at) => ({ file: `music/radio/${f}.webm`, name, by, at });
  const SONGS = [song('back-home-again-in-indiana', 'Back Home Again in Indiana'), song('bill-bailey', 'Bill Bailey'), song('chicago', 'Chicago'), song('rose-room', 'Rose Room'), song('they-didnt-believe-me', 'They Didn’t Believe Me')];
  const TALKS = [
    talk('cooking-lesson', 'Cooking lesson', '1924', .30), talk('prize-fight', 'The big fight', '1924', .44), talk('rabbits', 'A talk on rabbits', '1925', .81), talk('daily-dozen', 'Morning exercises', '1921', .17),
    talk('babe-ruth-1', 'Babe Ruth speaks', '1920', .52), talk('babe-ruth-2', 'Babe Ruth’s life story', '1920', .52), talk('babe-ruth-3', 'Babe Ruth signs off', '1920', .52),
    talk('edison-1', 'The Edison phonograph', '1906 advert', .09), talk('edison-2', 'Ask the dealer', '1906 advert', .09), talk('columbia-1', 'Records, 65 cents', '1913 advert', .90), talk('columbia-2', 'A point to remember', '1913 advert', .90)];
  /* these announce music, so a song follows */
  const LEADS = [talk('dance-music', 'Over to the band', '1925', .81), talk('station-xyz', 'Station XYZ calling', '1925', .81), talk('station-dab', 'Station DAB', '1924', .30), talk('station-wboe', 'Station WBOE', '1924', .70)];

  /* each of a list once in a random order, then all again, and never the same twice running */
  const deck = list => { let left = [], last = null; return () => { if (!left.length) { left = list.slice(); for (let i = left.length - 1; i > 0; i--) { const j = floor(random() * (i + 1)), a = left[i]; left[i] = left[j]; left[j] = a; } if (left.length > 1 && left[left.length - 1] === last) left.unshift(left.pop()); } last = left.pop(); return last; }; };
  /* What comes next. After each song something spoken, and before every second song an announcement too. The first is short, so that music follows soon */
  const programme = () => {
    const songs = deck(SONGS), talks = deck(TALKS), leads = deck(LEADS); let queue = [LEADS[0], songs()], n = 0;
    return { next() { if (!queue.length) { queue = [talks()]; if (n++ % 2) queue.push(leads()); queue.push(songs()); } return queue.shift(); }, song() { for (;;) { const q = this.next(); if (SONGS.includes(q)) return q; } } };
  };

  const BANDS = 7, TUNE = .7, CONE = 1.25;
  class Radio {
    constructor() { this.on = false; this.item = null; this.tuning = 0; this.live = false; this.lost = false; this.level = new Float32Array(BANDS); this.at = .5; this.volume = .6; this.small = true; this.list = programme(); this.A = null; this.to = null; this.fails = 0; this.wait = 0; this.seen = 0; this.blocked = false; this.din = null; this.wave = new Float32Array(2048); this.lift = 0; }
    /* the sound chain, made when the radio is first switched on */
    make(A) {
      const gain = (v, to) => { const g = A.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, filt = (type, f, q, db, to) => { const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; b.connect(to); return b; };
      this.A = A; const el = this.el = new Audio(); el.preload = 'auto';
      this.out = gain(0, null); this.ear = filt('lowpass', 20000, .5, 0, this.out); const mix = gain(1, this.ear); this.scope = A.createAnalyser(); this.scope.fftSize = 512; this.scope.smoothingTimeConstant = .6; mix.connect(this.scope); this.bins = new Uint8Array(256);
      /* the speaker, from its far end back to where the music comes in */
      const R = A.sampleRate, n = floor(R * .09), echo = A.createBuffer(2, n, R), hit = (d, t, v) => { d[floor(t * R)] += v; }; for (const c of [0, 1]) { const d = echo.getChannelData(c); hit(d, 0, .8); hit(d, c ? .0031 : .0023, .34); hit(d, c ? .0057 : .0069, .22); for (let i = floor(R * .004); i < n; i++) d[i] += (random() * 2 - 1) * .035 * exp(-i / R / .016); }
      const room = A.createConvolver(); room.normalize = false; room.buffer = echo; this.cone = gain(0, mix); room.connect(this.cone);
      const bend = A.createWaveShaper(), C = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 1.6; C[i] = tanh(x + .12 * x * x) / 1.15; } C[512] = 0; bend.curve = C;
      const top = filt('lowpass', 5200, .7, 0, filt('lowpass', 6400, .6, 0, room)); bend.connect(top); const low = filt('highpass', 150, .8, 0, filt('peaking', 320, .9, 2.5, filt('peaking', 2300, 1.1, 5, gain(CONE / 1.6, bend))));
      const mono = gain(1, low); mono.channelCount = 1; mono.channelCountMode = 'explicit'; this.plain = gain(0, mix); this.feed = gain(0, mono); this.feed.connect(this.plain); A.createMediaElementSource(el).connect(this.feed);
      /* static and whistle: both only through the speaker */
      const b = A.createBuffer(1, R * 2, R), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (random() * 2 - 1) * (random() < .0006 ? 3 : .5); const s = this.src = A.createBufferSource(); s.buffer = b; s.loop = true;
      this.static = gain(0, low); this.band = filt('bandpass', 1400, .8, 0, this.static); s.connect(this.band); this.hiss = gain(0, top); s.connect(this.hiss); s.start(); const o = this.osc = A.createOscillator(); o.frequency.value = 900; this.whistle = gain(0, low); o.connect(this.whistle); o.start();
      el.addEventListener('ended', () => this.play(this.list.next()));
      el.addEventListener('playing', () => { this.fails = 0; this.lost = false; });
      el.addEventListener('error', () => { if (this.item) this.miss(); });
      this.speaker(this.small);
    }
    /* where the sound goes: a new one for each car. noise: what the car sounds like, which the set plays a little louder against, as many do */
    attach(A, to, noise) { if (!this.A) this.make(A); if (this.to === to) return; if (noise) { const a = this.din = A.createAnalyser(); a.fftSize = 2048; noise.connect(a); } this.lift = 0; this.out.disconnect(); this.out.connect(to); this.to = to; }
    /* a file that does not come: try another, and after three wait longer */
    miss() { this.fails++; this.lost = this.fails >= 3; this.wait = this.lost ? 10 : 1; }
    play(item) { this.item = item; this.tuning = TUNE; this.wait = 0; this.seen = 0; if (!this.A) return; const t = this.A.currentTime, p = this.osc.frequency; this.feed.gain.cancelScheduledValues(t); this.feed.gain.setTargetAtTime(0, t, .03); p.cancelScheduledValues(t); p.setValueAtTime(600 + random() * 1800, t); p.exponentialRampToValueAtTime(140 + random() * 200, t + TUNE); this.el.src = item.file; this.go(); }
    go() { if (!this.live || !this.on || !this.item) return; const p = this.el.play(); if (p) p.catch(e => { if (e.name === 'NotAllowedError') this.blocked = true; }); }
    /* a browser that refused to play without a press gets another chance at each press */
    pressed() { if (this.blocked) { this.blocked = false; this.go(); } }
    power(on) { this.on = on; if (!on) { if (this.A) this.el.pause(); this.level.fill(0); } else if (!this.item) this.play(this.list.next()); else { this.tuning = TUNE; this.go(); } }
    /* on to the next song */
    skip() { if (this.on) this.play(this.list.song()); }
    speaker(small) { this.small = small; if (!this.A) return; const t = this.A.currentTime; this.cone.gain.setTargetAtTime(small ? 1 : 0, t, .04); this.plain.gain.setTargetAtTime(small ? 0 : 1, t, .04); }
    /* live: whether the game runs and has its sound on. Called from a click too, as some browsers only let sound start there */
    run(live) { if (live === this.live) return; this.live = live; if (!this.A) return; if (live) this.go(); else { this.el.pause(); this.out.gain.setTargetAtTime(0, this.A.currentTime, .03); } }
    /* decibels to add against the noise of the car, slowly */
    against(dt) { const a = this.din; if (!a) return; const d = this.wave; a.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x; const dB = 4.343 * Math.log(s / d.length + 1e-9); this.lift += (clamp((dB + 24) * .5, 0, 4) - this.lift) * (1 - exp(-dt * .8)); }
    /* inside: the ear is in the car. loss: how far the driver has passed out, or is under water. dead: the car has drowned, and its battery with it */
    tick(dt, inside, loss, dead) {
      const A = this.A; if (!A) return; const t = A.currentTime, S = (p, v, k = .04) => p.setTargetAtTime(v, t, k), go = this.on && this.live && !dead;
      if (go) this.against(dt); S(this.out.gain, go ? 2.6 * 10 ** (this.lift / 20) * this.volume * (inside ? 1 : .85) * (1 - .6 * loss) : 0, .05); S(this.ear.frequency, 20000 * .02 ** min(1, loss), .06);
      if (!go) { this.level.fill(0); S(this.hiss.gain, 0); S(this.static.gain, 0, .02); S(this.whistle.gain, 0, .02); return; }
      const here = this.el.readyState > 2 && !this.el.paused; if (this.wait > 0 && (this.wait -= dt) <= 0) this.play(this.list.song());
      if (this.tuning > 0) this.tuning = max(here ? 0 : .05, this.tuning - dt); const off = this.tuning > 0; this.seen += dt;
      S(this.feed.gain, off ? 0 : 1, .08); S(this.static.gain, off ? .22 : 0, .05); S(this.whistle.gain, off ? .035 : 0, .05); S(this.hiss.gain, .010, .1); S(this.band.frequency, off ? 900 + 1100 * abs(sin(t * 5)) : 1400, .05);
      this.at += ((this.item ? this.item.at : .5) - this.at) * (1 - exp(-dt * 6));
      this.scope.getByteFrequencyData(this.bins); const hz = A.sampleRate / 512; for (let i = 0; i < BANDS; i++) { const a = max(1, floor(120 * 1.75 ** i / hz)), b = max(a + 1, floor(120 * 1.75 ** (i + 1) / hz)); let m = 0; for (let k = a; k < b; k++) m = max(m, this.bins[k]); const v = clamp((m / 255 - .30) * 1.5, 0, 1); this.level[i] = max(v, this.level[i] - dt * 2.2); }
    }
    get title() { return !this.item ? '' : this.lost ? 'No signal' : this.item.name; }
  }

  /* ---- the display in the cabin ----
     dial: a lit scale with a needle that runs along it. cream: the same on a light ground. amber, white: a screen with the title and the level of seven bands; switched off, it shows the time.
     Gives false when nothing has changed since the last picture. side: what a screen shows at its right edge whether the radio is on or not */
  const FACE = '"Jost","Century Gothic",sans-serif', INK = { amber: { bg: '#150b04', lit: '#ffa64a', dim: '#9a5a20', rest: '#6a3f18' }, white: { bg: '#0a1116', lit: '#d9edf4', dim: '#7fa0ac', rest: '#5d7680' } };
  const two = n => String(n).padStart(2, '0');
  function face(d, r, side = '') {
    const { g, style } = d, W = g.canvas.width, H = g.canvas.height, on = !!r && r.on && r.live, now = new Date(), clock = `${now.getHours()}:${two(now.getMinutes())}`, scale = style === 'dial' || style === 'cream', bars = on ? [...r.level].map(v => floor(v * 7.99)) : [], title = on ? r.title : '';
    g.font = `500 ${H * .46}px ${FACE}`; const room = W * (side ? .48 : .66), wide = scale || !title ? 0 : g.measureText(title).width, run = wide > room ? floor(max(0, r.seen - 2) * H * .55) % floor(wide + H * 1.2) : 0;
    const key = scale ? `${on} ${on ? floor(r.at * W) : 0} ${bars[2] > 3}` : on ? `${title} ${bars} ${run}` : clock; if (key === d.last) return false; d.last = key;
    g.textBaseline = 'middle';
    if (scale) {
      const cream = style === 'cream', ink = cream ? on ? '#3a2410' : '#2a2620' : on ? '#ffe9b0' : '#8d8a78', x = .07 + .86 * (r ? r.at : .5); g.fillStyle = cream ? '#d8d0bb' : '#121a16'; g.fillRect(0, 0, W, H);
      if (on) { const k = bars[2] > 3 ? 1 : .9, a = g.createLinearGradient(0, H, 0, 0), c = (b, o) => `rgba(${b},${o * k})`; a.addColorStop(0, cream ? c('255,196,96', 1) : c('255,150,40', .62)); a.addColorStop(1, cream ? c('255,232,178', .9) : c('120,60,10', .35)); g.fillStyle = a; g.fillRect(0, 0, W, H); }
      g.fillStyle = ink; g.textAlign = 'center'; g.font = `500 ${H * .36}px ${FACE}`; for (const [i, t] of ['55', '7', '9', '11', '14', '16'].entries()) g.fillText(t, W * (.07 + .172 * i), H * .36); for (let i = 0; i <= 25; i++) { const h = H * (i % 5 ? .12 : .22); g.fillRect(W * (.07 + .0344 * i) - W * .0025, H * .88 - h, W * .005, h); }
      g.fillStyle = on ? '#e8301c' : '#a83a28'; g.fillRect(W * x - W * .006, H * .04, W * .012, H * .92); return true;
    }
    const c = INK[style]; g.fillStyle = c.bg; g.fillRect(0, 0, W, H); const pad = H * .22;
    if (side) { g.textAlign = 'right'; g.fillStyle = c.lit; g.font = `500 ${H * .34}px ${FACE}`; g.fillText(side, W - pad, H * .36); g.fillStyle = '#e0a050'; g.font = `500 ${H * .18}px ${FACE}`; g.fillText('AUTO', W - pad, H * .72); }
    g.textAlign = 'left'; if (!on) { g.fillStyle = c.rest; g.font = `500 ${H * .5}px ${FACE}`; g.fillText(clock, pad, H * .54); return true; }
    g.save(); g.beginPath(); g.rect(pad, 0, room, H); g.clip(); g.fillStyle = c.lit; g.font = `500 ${H * .46}px ${FACE}`; g.fillText(title, pad - run, H * .38); if (run) g.fillText(title, pad - run + wide + H * 1.2, H * .38); g.fillStyle = c.dim; g.font = `500 ${H * .26}px ${FACE}`; g.fillText(r.lost ? '' : r.item ? r.item.by : '', pad, H * .78); g.restore();
    const x0 = pad + room + H * .15, w = (W * (side ? .76 : 1) - pad - x0) / BANDS; bars.forEach((v, i) => { for (let k = 0; k < 7; k++) { g.fillStyle = k <= v ? c.lit : c.bg; if (k <= v) g.fillRect(x0 + i * w, H * (.84 - k * .11), w * .7, H * .07); } }); return true;
  }
  const Out = Object.assign(Radio, { SONGS, TALKS, LEADS, programme, face, BANDS });
  root.Radio = Out; if (typeof module !== 'undefined') module.exports = Out;
})(typeof window !== 'undefined' ? window : globalThis);
