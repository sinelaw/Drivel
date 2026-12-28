/* The engine sound model on its own: node test/engine.js [car] [out folder for .wav files] */
const { Engine, Voice } = require('../js/engine.js'), CARS = require('../js/cars.js'), fs = require('fs'), sr = 24000, out48 = 48000, only = process.argv[2], dir = process.argv[3];
const spec = (s, o = {}) => ({ ...s.engine.sound, cyl: s.engine.cyl, idle: s.engine.idle, redline: s.engine.redline, ...o });
const run = (e, secs, f) => { const n = Math.round(secs * sr / 128), a = new Float32Array(n * 128), b = new Float32Array(n * 128); for (let i = 0; i < n; i++) { const [r, l, t = 0, c = 0] = f(i * 128 / sr); e.block(a.subarray(i * 128, i * 128 + 128), b.subarray(i * 128, i * 128 + 128), r, l, t, c, t); run.flow = (run.flow || 0) + (e.flowSum || 0) / 128; } return [a, b]; };
const rms = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length), line = (a, f) => { let x = 0, y = 0; for (let i = 0; i < a.length; i++) { const w = .5 - .5 * Math.cos(2 * Math.PI * i / a.length), p = 2 * Math.PI * f * i / sr; x += a[i] * w * Math.cos(p); y += a[i] * w * Math.sin(p); } return 4 * Math.hypot(x, y) / a.length; };
const wav = (name, a, b) => { const o = Buffer.alloc(44 + a.length * 4); o.write('RIFF', 0); o.writeUInt32LE(36 + a.length * 4, 4); o.write('WAVEfmt ', 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(sr, 24); o.writeUInt32LE(sr * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write('data', 36); o.writeUInt32LE(a.length * 4, 40); const q = x => Math.round(Math.max(-1, Math.min(1, x)) * 32767); for (let i = 0; i < a.length; i++) { o.writeInt16LE(q(a[i]), 44 + i * 4); o.writeInt16LE(q(b[i]), 46 + i * 4); } fs.writeFileSync(dir + '/' + name + '.wav', o); };
for (const s of CARS) if (!only || only === 'all' || s.id === only) {
  const E = s.engine, N = E.cyl;
  let e = new Engine(spec(s), sr); run(e, 1, () => [2000, 0, 0, 1]); if (spec(s).retard) { e = new Engine(spec(s, { retard: false }), sr); run(e, 1, () => [2000, 0, 0, 1]); }
  const out = [s.id];
  for (const [rpm, load, bo] of [[E.idle, .1, 0], [3000, .3, .2], [3000, 1, 1], [E.redline * .9, 1, 1], [E.redline * .7, 0, 0]]) {
    e = new Engine(spec(s), sr); run(e, 1.5, () => [rpm, load, bo]); e.peak = 0; run.flow = 0; const t = process.hrtime.bigint(), [a] = run(e, 1, () => {  return [rpm, load, bo]; }), ms = Number(process.hrtime.bigint() - t) / 1e6, fr = run.flow;
    const f0 = rpm / 120, L = []; for (let k = 1; k <= 4 * N; k++) L.push(line(a, k * f0)); const tot = Math.hypot(...L), fire = Math.hypot(...L.filter((_, i) => (i + 1) % N === 0)), ve = fr / (sr / 128) / (e.Vs * N * rpm / 120 * 1.184);
    out.push(`${Math.round(rpm)}/${load}: peak ${(e.peak / 1e5).toFixed(0)}bar map ${(e.Pp / 1e5).toFixed(2)} fill ${ve.toFixed(2)} Tex ${e.Te | 0} level ${e.level.toFixed(0)} out ${rms(a).toFixed(3)} max ${a.reduce((m, x) => Math.max(m, Math.abs(x)), 0).toFixed(2)} uneven ${(Math.sqrt(Math.max(0, tot * tot - fire * fire)) / tot).toFixed(2)} cpu ${(ms / 10).toFixed(1)}%`);
  }
  console.log(out.join('\n   '));
}
/* What the pipes do: the same engine with equal and with mismatched headers. "uneven" is the share of the note that does not repeat with every firing */
const uneven = (o, rpm) => { const e = new Engine(o, sr), N = e.n; run(e, 1.5, () => [rpm, 1]); const [a, b] = run(e, 1, () => [rpm, 1]); for (let i = 0; i < a.length; i++) a[i] += b[i]; let f = 0, t = 0; for (let k = 1; k <= 4 * N; k++) { const v = line(a, k * rpm / 120) ** 2; t += v; if (k % N === 0) f += v; } return Math.sqrt(1 - f / t); };
if (!only || only === 'all') {
  const s = spec(CARS[1], { pops: 0 }), p = s.pipes, with_ = prim => uneven({ ...s, pipes: { ...p, prim } }, 4000), eq = with_([.45, .45, .45, .45]), un = with_([.72, .38, .55, .30]); console.log(eq < un * .5 ? 'ok  ' : 'FAIL', 'four with equal headers', eq.toFixed(2), 'with mismatched headers', un.toFixed(2));
  const v = new Voice(spec(CARS[4]), 44100), l = new Float32Array(128), r = new Float32Array(128); let bad = 0, top = 0; for (let i = 0; i < 9000; i++) { const t = i / 345; v.block(l, r, 900 + 8000 * Math.abs(Math.sin(t * 1.7)), i % 200 < 100 ? 1 : 0, 0, i % 77 < 5 ? 1 : 0); for (const x of l) { if (!isFinite(x)) bad++; top = Math.max(top, Math.abs(x)); } } console.log(!bad && top <= 1 ? 'ok  ' : 'FAIL', 'stays finite through wild revs and cuts, loudest', top.toFixed(2));
}
