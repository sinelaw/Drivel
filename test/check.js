/* Runs the driving tests and judges their results, for pull requests. node test/check.js [part]   parts: cars, forest, stunt, drift, endless, pace, keys, flip, crash, leap, sea, sound, smash, rivals, race, rewind, guide, airdrop, easy, exits, grip, thumb, smooth */
const { execFileSync } = require('child_process'), path = require('path'), CARS = require('../js/cars.js'), part = process.argv[2]; let bad = 0;
const ok = (name, good, more = '') => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', name, more); };
const run = (f, ...a) => { try { return execFileSync('node', [path.join(__dirname, f), ...a], { encoding: 'utf8', timeout: 400000 }); } catch (e) { ok(`${f} ${a.join(' ')} runs to the end`, false, String(e.stderr || e.message).slice(0, 600)); return ''; } };
const num = (s, re) => +(re.exec(s) || [])[1];                          // NaN when the figure is missing, and every comparison with NaN fails
/* Each car against test figures of real cars of its kind and age, with 15% to spare. */
if (!part || part === 'cars') for (const c of CARS) {
  const s = run('validate.js', c.id); let n = 0;
  for (const [, what, is, lo, hi] of s.matchAll(/(0-100|0-200|400m|top|100-0|skid) ([\d.]+) \(real ([\d.]+)(?:-([\d.]+))?\)/g)) { n++; if (!(+is > lo * .85 && +is < (hi || lo) * 1.15)) ok(`${c.id} ${what}`, false, `${is}, the real car ${lo}${hi ? ' to ' + hi : ''}`); }
  ok(`${c.id}: ${n} figures within 15% of real cars of its kind`, n > 1); ok(`${c.id}: stands still when parked`, Math.abs(num(s, /creep (-?[\d.]+)/)) < .01 && Math.abs(num(s, /hold (-?[\d.]+)/)) < .05);
}
/* The autopilot, which has only the wheel, pedals and gears, gets every car round every circuit. */
for (const t of ['forest', 'stunt', 'drift']) if (!part || part === t) {
  const s = run('laps.js', 'all', t);
  for (const c of CARS) { const rows = s.split('\n').filter(l => l.startsWith(c.id + ' grip')); ok(`${c.id} laps the ${t} track cleanly`, rows.length > 0 && rows.every(l => /laps [\d.]+ [\d.]+ vmax/.test(l) && num(l, /offroad s ([\d.]+)/) <= 2 && num(l, /wall hit ([\d.]+)/) <= .5), rows.map(l => l.slice(4, 60)).join(' | ')); }
  if (t === 'stunt') ok('no car leaves a loop or the corkscrew at racing speed', (s.match(/loop\d: in at/g) || []).length === CARS.length * 4 && !s.includes('LEFT THE ROAD'));
}
if (!part || part === 'endless') { const s = run('tour.js', 'roadster', '10'); ok('10 km of endless road without leaving it', num(s, /off the road ([\d.]+)/) <= 1 && num(s, /stopped ([\d.]+)/) <= 5 && num(s, /hardest wall ([\d.]+)/) <= 1, s.slice(0, 80)); }
if (!part || part === 'pace') { const s = run('pace.js'); ok('the pace slider, on every kind of track', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
if (!part || part === 'smooth') { const s = run('smooth.js'); ok('the automatic graphics level', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
if (!part || part === 'keys') { const s = run('keys.js'); ok('steering with keys', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
if (!part || part === 'flip') { const s = run('flip.js'); ok('flipped cars are righted where they lie', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
if (!part || part === 'crash') { const s = run('crash.js'); ok('crashes end on the ground, not in it or in the sky', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
if (!part || part === 'leap') { const s = run('leap.js'); ok('the big jump and the corkscrew take real speed', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
if (!part || part === 'sea') for (const [f, n] of [['float.js', 'cars in the sea float, fill and sink'], ['gurgle.js', 'sound of the sea']]) { const s = run(f); ok(n, s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
if (!part || part === 'sound') { const s = run('engine.js'); ok('engine sound model', s.includes('ok  ') && !s.includes('FAIL'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); const t = run('thunder.js'); ok('thunder model', t.includes('ok  ') && !t.includes('FAIL'), t.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); const u = run('offroad.js'); ok('off-road sound model', u.includes('ok  ') && !u.includes('FAIL'), u.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); const q = run('squeal.js'); ok('tyre squeal model', q.includes('ok  ') && !q.includes('FAIL'), q.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); const r = run('rain.js'); ok('rain and cabin sound model', r.includes('ok  ') && !r.includes('FAIL'), r.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
/* Off the road: rocks, trees, cacti and bushes */
if (!part || part === 'smash') { const s = run('smash.js'); ok('rocks hold, and trees break', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
/* Crashes between cars, and a field of six on every track */
if (!part || part === 'rivals') { const s = run('rivals.js'); ok('other cars, and crashes between them', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
/* Races on every kind of track, from the start signal to the last car home */
if (!part || part === 'race') { const s = run('race.js'); ok('races', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
if (!part || part === 'rewind') { const s = run('rewind.js'); ok('turning back time in a race', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
/* Directions to a place on every kind of track, with the autopilot to follow them */
if (!part || part === 'guide') { const s = run('guide.js'); ok('directions lead to the place, by road and over land', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
/* Airdrops onto roads, open land, slopes and the sea */
if (!part || part === 'airdrop') { const s = run('airdrop.js'); ok('airdropped cars fall and land by themselves', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
if (!part || part === 'thumb') { const s = run('thumb.js'); ok('a thumb steers gently with the extra grip', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
if (!part || part === 'grip') { const s = run('grip.js'); ok('extra grip, and no car rolls over with it', s.includes('all passed'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
/* Easy: players who hold gas and wheel, or press keys at random, in the dry, the wet and on snow */
if (!part || part === 'easy') for (const [car, track, sky] of [['roadster', 'forest', 'clear'], ['muscle', 'drift', 'storm'], ['rally', 'stunt', 'clear'], ['hatch', 'endless', 'snow']]) { const s = run('easy.js', car, track, sky, '40'); ok(`easy keeps the ${car} on the road: ${track}, ${sky}`, (s.match(/^ok /gm) || []).length === 4 && !s.includes('FAIL'), s.split('\n').filter(l => l.startsWith('FAIL')).join('; ')); }
/* Along the edges of the loops' ends, in every level */
if (!part || part === 'exits') { const s = run('exits.js'); ok('nothing stops a car where the rail of a loop ends', s.includes('ok  ') && !s.includes('FAIL'), s.split('\n').filter(l => l.startsWith('FAIL')).slice(0, 5).join('; ')); }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
