/* The spectators' bodies against measured people, and every movement against what joints can do. node test/people.js   No browser needed.
   The shares of body height are from Drillis and Contini, and Gordon and others (ANSUR), allowing for joint centres and 25 mm of sole. */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'); globalThis.window = globalThis; globalThis.THREE = {};
for (const f of ['js/figure.js', 'js/peopledata.js']) (0, eval)(fs.readFileSync(path.join(root, f), 'utf8'));
const F = Figure, D = PeopleData, raw = Uint8Array.from(Buffer.from(D.geo, 'base64')).buffer, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), deg = 180 / Math.PI;
const NORM = { shoulders: { m: [.200, .228], f: [.182, .208] }, upper: { m: [.162, .180], f: [.162, .180] }, fore: { m: [.136, .160], f: [.134, .154] }, hand: { m: [.095, .118], f: [.092, .116] }, thigh: { m: [.225, .260], f: [.225, .260] }, shin: { m: [.235, .275], f: [.235, .270] }, fingertips: { m: [.355, .400], f: [.355, .400] }, head: { m: [.118, .142], f: [.118, .142] } };
let bad = 0; const fail = t => { bad++; console.log('  BAD', t); }, table = [];
for (const c of D.people) {
  const f = F.shape(c, F.unpack(D, raw, c), {}), J = f.J, H = f.H - .025, up = far(J[6], J[8]), fore = far(J[8], J[10]), hand = far(J[10], f.tips.hdL);
  const r = { shoulders: 2 * J[6][0] / H, upper: up / H, fore: fore / H, hand: hand / H, thigh: far(J[27], J[28]) / H, shin: far(J[28], J[29]) / H, fingertips: (J[6][1] - .025 - up - fore - hand) / H };
  table.push({ who: c.id, height: +H.toFixed(2), ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, +v.toFixed(3)])) }); for (const k in r) { const [lo, hi] = NORM[k][c.sex]; if (r[k] < lo || r[k] > hi) fail(`${c.id} ${k} ${r[k].toFixed(3)}, people have ${lo} to ${hi}`); }
  if (H < 1.5 || H > 1.98) fail(`${c.id} is ${H.toFixed(2)} m tall`);
  /* every movement, all the way: nothing undefined, elbows and wrists within reach, hands where they should be, feet on the ground */
  for (const k in F.MOVES) for (let t = 0; t <= 1; t += .25) {
    const out = new Float32Array(F.NB * 8), put = F.rig(f, F.act(k, null), t, [0, 0], out, 0), at = i => put(i, J[i]), say = s => `${c.id} ${k} at ${t}: ${s}`; if (![...out].every(Number.isFinite)) { fail(say('not a number')); continue; }
    const tips = [put(14, f.tips.hdL), put(25, f.tips.hdR)], ang = (a, b, d) => { const u = a.map((v, i) => v - b[i]), w = d.map((v, i) => v - b[i]); return 180 - deg * Math.acos(Math.max(-1, Math.min(1, u.reduce((s, v, i) => s + v * w[i], 0) / Math.hypot(...u) / Math.hypot(...w)))); };
    [6, 17].forEach((s, i) => { const bend = ang(at(s), at(s + 2), at(s + 4)), knuckle = at(s + 7), wrist = ang(at(s + 2), at(s + 4), knuckle); if (bend > 150) fail(say(`elbow ${bend.toFixed(0)}°`)); if (wrist > 78) fail(say(`wrist ${wrist.toFixed(0)}°`)); if (Math.abs(far(at(s), at(s + 2)) - up) > .004 || Math.abs(far(at(s + 2), at(s + 4)) - fore) > .004) fail(say('an arm changed its length')); if (tips[i][1] < 0) fail(say('hand below the ground')); });
    if (!f || F.MOVES[k].touch === 'meet' && t === 0 && far(at(13), at(24)) > .075) fail(say(`hands ${(far(at(13), at(24)) * 100).toFixed(1)} cm apart in a clap`));
    const low = Math.min(at(29)[1] - J[29][1], at(32)[1] - J[32][1]); if (Math.abs(low) > .002) fail(say('feet off the ground'));
  }
}
console.table(table); console.log(bad ? `${bad} things are wrong` : 'the spectators are built and move like people'); process.exit(bad ? 1 : 0);
