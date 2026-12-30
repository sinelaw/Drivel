/* The automatic graphics level on machines of different speed. node test/smooth.js */
const Smooth = require('../js/smooth.js'); let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
/* A machine: cost(level, s) is the seconds a picture takes to draw. The screen shows one every 1/hz second, so a picture that misses its turn waits for the next. */
function machine(cost, { secs = 300, hz = 60, start = 0, lowest = 6 } = {}) {
  const S = new Smooth(lowest, start), at = [], late = []; let changes = 0;
  for (let t = 0, i = 0; t < secs; i++) { const c = cost(S.level, t) * (1 + 0.04 * Math.sin(i * 1.7)), raw = Math.max(1, Math.ceil(c * hz - 1e-6)) / hz; t += raw; if (S.note(raw)) changes++; at[Math.floor(t)] = S.level; if (raw > 0.024) late[Math.floor(t / 60)] = (late[Math.floor(t / 60)] || 0) + raw; }
  return { S, at, changes, late, end: S.level };
}
let m = machine(() => 0.006); ok('a fast machine keeps everything', m.end === 0 && !m.changes);
m = machine(l => 0.030 * 0.8 ** l); ok('a slow one gives up only as much as it must', m.end === 3 && m.at.slice(20).every(l => l >= 2), `ends at ${m.end}`);
m = machine(l => 0.030 * 0.8 ** l, { secs: 1200 }); ok('and trials of more get rare', m.changes < 14 && m.late.slice(10).reduce((a, b) => a + b, 0) < 20, `${m.changes} changes in 20 minutes, late for ${m.late.slice(10).reduce((a, b) => a + b, 0).toFixed(1)} s of the last 10`);
m = machine(() => 1 / 30); ok('one held to 30 a second by something else gets everything back', m.end === 0 && m.S.done);
m = machine((l, t) => (t < 60 ? 0.030 : 0.010) * 0.8 ** l); ok('after a heavy place the graphics come back', m.at[50] >= 2 && m.end === 0, `${m.at[50]} then ${m.end}`);
m = machine(() => 0.006, { start: 4 }); ok('a level kept from last time is not kept for ever', m.end === 0);
m = machine(l => 0.030 * 0.8 ** l, { start: 3, secs: 15 }); ok('and a good one starts smoothly', !m.changes && !m.late[0]);
m = machine(l => 0.2 * 0.9 ** l); ok('one that is too slow at any level stays at the lowest', m.end === 6);
m = machine(l => 0.012 * 0.8 ** l, { hz: 120 }); ok('a screen of 120 a second counts as smooth at 60', m.end === 0 && !m.changes);
{ const S = new Smooth(6); let n = 0; for (let i = 0; i < 6000; i++) if (S.note(i % 200 ? 1 / 60 : 0.15)) n++; ok('a hitch now and then changes nothing', !n); }
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
