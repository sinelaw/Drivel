/* Can the car get away in every direction? Follows the roads from the start of many seeds, on the plan only. node test/reach.js [seeds] [squares out] */
const R = require('../js/roadgen.js'), far = +process.argv[3] || 30; const all = [];
for (let seed = 1; seed <= (+process.argv[2] || 12); seed++) {
  const T = R.build(seed, 4, null), J0 = T.net.runOf(T.net.start / 2).JA, seen = new Set([J0.a + ',' + J0.b]), st = [J0], out = new Set(); let n = 0; const K = [0, 0, 0, 0, 0];
  while (st.length) { const J = st.pop(); n++; K[J.n]++; if (Math.hypot(J.a - J0.a, J.b - J0.b) > far) { out.add(Math.floor((Math.atan2(J.b - J0.b, J.a - J0.a) + Math.PI) / (Math.PI / 4)) % 8); continue; } for (const r of J.arms) { const N = T.net.goes(r), k = N.a + ',' + N.b; if (!seen.has(k)) { seen.add(k); st.push(N); } } }
  const land = {}; let c = 0; for (let a = -far; a <= far; a += 2) for (let b = -far; b <= far; b += 2) { const x = (J0.a + a) * 800, y = (J0.b + b) * 800; T.net.nat(x, y, 1); const q = T.net.Q, k = q.shore < 0 ? 'sea' : q.shore < 200 ? 'coast' : q.des > 0.5 ? 'desert' : q.mtn > 0.3 ? 'mountains' : q.field > 0.5 ? 'farmland' : q.wood > 0.42 ? 'forest' : 'hills'; land[k] = (land[k] || 0) + 1; c++; }
  all.push(out.size); console.log(`seed ${seed}: ${n} sites reached, a way out ${(far * 0.8).toFixed(0)} km away in ${out.size} of 8 directions, sites with 1 to 4 roads: ${K.slice(1)}, land: ${Object.entries(land).sort((p, q) => q[1] - p[1]).map(([k, v]) => k + ' ' + (v / c * 100).toFixed(0) + '%').join(' ')}`);
}
