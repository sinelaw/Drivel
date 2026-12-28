/* The thunder model on its own: node test/thunder.js [out folder for .wav files] */
const { thunder } = require('../js/thunder.js'), fs = require('fs'), dir = process.argv[2]; let bad = 0;
const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const wav = (name, a, b, sr) => { const o = Buffer.alloc(44 + a.length * 4); o.write('RIFF', 0); o.writeUInt32LE(36 + a.length * 4, 4); o.write('WAVEfmt ', 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(sr, 24); o.writeUInt32LE(sr * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write('data', 36); o.writeUInt32LE(a.length * 4, 40); const q = x => Math.round(Math.max(-1, Math.min(1, x)) * 32767); for (let i = 0; i < a.length; i++) { o.writeInt16LE(q(a[i]), 44 + i * 4); o.writeInt16LE(q(b[i]), 46 + i * 4); } fs.writeFileSync(dir + '/' + name + '.wav', o); };
const check = (ok, ...say) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', ...say); }, rms = (d, a, b) => { let s = 0; a = Math.floor(a); b = Math.min(d.length, Math.floor(b)); for (let i = a; i < b; i++) s += d[i] * d[i]; return Math.sqrt(s / Math.max(1, b - a)); };
/* the share of the sound above 1 kHz, in dB */
const treble = (d, sr) => { const k = 1 - Math.exp(-2 * Math.PI * 1000 / sr); let a = 0, b = 0, hi = 0, all = 0; for (const x of d) { a += (x - a) * k; b += (x - a - b) * k; const h = x - a - b; hi += h * h; all += x * x; } return 10 * Math.log10(hi / all); };
/* how loud it is above 1.5 kHz over a stretch of time, in dB */
const loud = (d, sr, a, b) => { const k = 1 - Math.exp(-2 * Math.PI * 1500 / sr); let x = 0, y = 0, s = 1e-12; const n = Math.floor(b * sr); for (let i = Math.floor(a * sr); i < n; i++) { x += (d[i] - x) * k; y += (d[i] - x - y) * k; s += (d[i] - x - y) ** 2; } return 10 * Math.log10(s / (b - a)); };
for (const _ of thunder(500)); const hiss = {}, crack = {};
for (const r of [350, 700, 1500, 3000, 6000]) { let steps = 0, slow = 0, sum = 0, len = 0, tr = 0, half = 0, front = 0; const N = 8;
  for (let s = 0; s < N; s++) { const g = thunder(r, .5, seeded(s + 1)); let q; do { const t = performance.now(); q = g.next(); const ms = performance.now() - t; slow = Math.max(slow, ms); sum += ms; steps++; } while (!q.done); const { l, r: R, rate } = q.value;
    let top = 0; for (const d of [l, R]) for (const x of d) top = isFinite(x) ? Math.max(top, Math.abs(x)) : NaN; if (!(top > .5 && top <= 1)) { bad++; console.log('FAIL loudest point', top); }
    len += l.length / rate / N; tr += treble(l, rate) / N; front += loud(l, rate, 0, .25) - loud(l, rate, .5, 1.5); half += 20 * Math.log10(rms(l, 4 * rate, 6 * rate) / rms(l, 0, 2 * rate)) / N; if (dir && s < 3) wav('thunder-' + r + 'm-' + (s + 1), l, R, rate); }
  hiss[r] = tr; crack[r] = front / N; console.log(`${r} m: ${len.toFixed(1)} s long, above 1 kHz ${tr.toFixed(0)} dB, crack ${crack[r].toFixed(0)} dB over the treble that follows, 4 to 6 s after ${half.toFixed(0)} dB | ${(steps / N).toFixed(0)} steps, ${(sum / N).toFixed(0)} ms in all, slowest step ${slow.toFixed(1)} ms`); }
check(hiss[350] > hiss[1500] + 4 && hiss[1500] > hiss[6000] + 4, 'the farther the bolt, the duller the thunder');
check(crack[350] > 8 && crack[350] > crack[3000] + 6, 'a close bolt starts with a crack, a far one does not');
process.exit(bad ? 1 : 0);
