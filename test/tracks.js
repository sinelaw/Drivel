/* Shape checks for every circuit: length, tightest bend, gaps, joints and clearance inside the loops. */
const { build, TRACKS } = require('../js/track.js');
for (const def of TRACKS) { if (def.open) continue; const t0 = Date.now(), T = build(def.id), N = T.N; let k = 0, gap = 1e9, wi, step = 0, sm = 9;
  for (let i = 0; i < N; i++) { k = Math.max(k, Math.abs(T.k[i])); const j = (i + 1) % N, a = T.rib[i] ? T.RB[i].p : [T.x[i], T.y[i], T.z[i]], b = T.rib[j] ? T.RB[j].p : [T.x[j], T.y[j], T.z[j]], d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / T.ds; step = Math.max(step, d); sm = Math.min(sm, d); }
  for (let i = 0; i < N; i += 3) for (let j = i + 60; j < N; j += 3) { if (N - (j - i) < 60 || T.near[i] && T.near[j]) continue; const d = Math.hypot(T.x[i] - T.x[j], T.y[i] - T.y[j]) - Math.max(T.wl[i], T.wr[i]) - Math.max(T.wl[j], T.wr[j]); if (d < gap) { gap = d; wi = [i, j]; } }
  console.log(def.id, 'ms', Date.now() - t0, 'length', T.length.toFixed(0), 'N', N, 'min radius', (1 / k).toFixed(0), 'gap', gap.toFixed(0), wi, 'node spacing', sm.toFixed(3), step.toFixed(3));
  for (const q of T.loops) { let top = 0, close = 1e9; for (let i = q.a; i <= q.b; i++) { top = Math.max(top, T.RB[i].p[2]); for (let j = q.a; j <= q.b; j++) if (Math.abs(i - j) > 8 && Math.min(i, j) < q.a + 24 && Math.max(i, j) > q.b - 24) close = Math.min(close, Math.hypot(...[0, 1, 2].map(c => T.RB[i].p[c] - T.RB[j].p[c]))); } console.log('  loop at', (q.a * T.ds).toFixed(0), 'length', (q.b - q.a) * T.ds | 0, 'top', top.toFixed(1), 'legs apart', close.toFixed(1)); }
  for (const j of T.jumps) console.log('  jump at', j.s.toFixed(0), [T.x[j.lip], T.y[j.lip]].map(v => v.toFixed(0)));
}
