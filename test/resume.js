/* Coming back to a drive on the endless roads after the page is closed, without a word or after a pause. node test/resume.js */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x ?? ''); }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/* two browsers side by side, to be done sooner */
async function part(which, b) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await c.route('**/fonts.g*/**', r => r.abort()); await c.addInitScript(() => { window.__manual = true; let s = localStorage.visits = (+localStorage.visits || 0) + 1; Math.random = () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; return ((s ^ s >>> 14) >>> 0) / 4294967296; }; });          // the same lands every time, and others on every visit
  const ready = p => p.waitForFunction(() => window.sim && !document.getElementById('drive').disabled, null, { timeout: 90000 });
  const open = async () => { const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => { bad++; console.log('PAGEERROR', e.message); }); await p.goto(`http://localhost:${srv.address().port}/`); await ready(p); return p; };
  const crash = async p => { const s = await c.newCDPSession(p); s.send('Page.crash').catch(() => { }); await p.waitForEvent('crash'); await p.close(); };          // no last word from the page, as when a phone closes it
  const at = p => p.evaluate(() => { const c = sim.car, k = sim.keep(); return { ...JSON.parse(JSON.stringify(k)), mode: sim.mode, name: c.spec.id, z: c.p[2] - k.land, up: c.R[8], cam: sim.opt.cam, weather: sim.climate.type, storms: sim.climate.near.map(q => [q.kind, Math.round(q.x), Math.round(q.y)]).sort().join(' '), text: document.getElementById('drive').textContent, anew: !document.getElementById('anew').hidden }; });
  const run = (p, s) => p.evaluate(s => { for (let t = 0; t < s; t += 1 / 60) sim.quick(1 / 60); }, s), coast = p => p.evaluate(() => { sim.start(false); for (let t = 0; t < 90; t++) sim.quick(1 / 60); return [...sim.car.p]; });
  const shot = async (p, n) => { fs.mkdirSync('shots', { recursive: true }); await p.evaluate(() => { for (let k = 0; k < 3; k++) sim.render(1 / 60); }); await p.screenshot({ path: `shots/${n}.png` }); };

  let p = await open(), s = await at(p), o;
  if (which === 'back') {
  ok('the first visit starts at the beginning', s.mode === 'menu' && s.text === 'Drive' && !s.anew);
  await p.evaluate(() => { document.getElementById('car-tourer').click(); document.getElementById('track-endless').click(); }); await p.waitForTimeout(300); await ready(p); s = await at(p); ok('no drive to go on with yet', s.mode === 'menu' && !s.anew);
  await p.evaluate(() => { sim.start(true); sim.once.KeyC(); }); await run(p, 40); await p.evaluate(() => sim.render(1 / 60)); const a = await at(p); ok('drove away', a.far > 300, `${Math.round(a.far)} m`);
  await crash(p); p = await open(); s = await at(p);
  ok('closed without warning: the same land, car, camera and weather', s.seed === a.seed && s.name === 'tourer' && s.cam === 1 && s.weather === a.weather); ok('  at most 2 seconds back', far(s.p, a.p) < 2.2 * Math.max(20, Math.hypot(...a.v)), far(s.p, a.p).toFixed(1) + ' m'); ok('  offers to go on, or to start elsewhere', s.mode === 'pause' && s.text === 'Resume' && s.anew); await shot(p, 'resume-menu');

  await p.evaluate(() => sim.start(true)); await run(p, 7.3); await p.evaluate(() => sim.once.KeyP()); const k = await at(p), on = await coast(p);
  await crash(p); p = await open(); s = await at(p); ok('after a pause: the very same place, speed and heading', far(s.p, k.p) < 1e-6 && far(s.v, k.v) < 1e-6 && s.q.every((v, i) => Math.abs(v - k.q[i]) < 1e-9) && s.gear === k.gear, `${(Math.hypot(...k.v) * 3.6).toFixed(0)} km/h`);
  ok('  the same storms in the same places', s.storms === k.storms && s.storms.length > 0, s.storms === k.storms ? '' : `${s.storms} instead of ${k.storms}`); ok('  the distance goes on', Math.abs(s.far - k.far) < .01 && s.own === k.own); const again = await coast(p); ok('  and it drives on as it would have', far(on, again) < .05 && Math.hypot(...k.v) > 5, `${far(on, again).toFixed(4)} m apart after 1.5 s, ${far(on, k.p).toFixed(0)} m on`); await shot(p, 'resume-drive');

  return c.close(); }

  await p.evaluate(() => { document.getElementById('car-tourer').click(); document.getElementById('track-endless').click(); }); await p.waitForTimeout(300); await ready(p); await p.evaluate(() => sim.start(true)); await run(p, 12); const again = (await at(p)).p;
  await p.evaluate(() => { sim.once.KeyP(); document.getElementById('car-roadster').click(); }); o = await at(p); ok('another car takes the place of the last one, standing on the road', o.name === 'roadster' && far(o.p, again) < 60 && Math.hypot(...o.v) < .1 && o.up > .9 && o.z > .2 && o.z < 1 && o.mode === 'pause', `${far(o.p, again).toFixed(1)} m, ${JSON.stringify([o.name, o.v, o.up, o.z, o.mode])}`);
  await p.reload(); await ready(p); s = await at(p); ok('  and is remembered', s.name === 'roadster' && far(s.p, o.p) < .1);
  await p.evaluate(() => { document.getElementById('track-forest').click(); }); await p.waitForTimeout(300); await ready(p); s = await at(p); ok('a circuit starts at its start', s.mode === 'menu' && s.text === 'Drive' && !s.anew);
  await p.reload(); await ready(p); await p.evaluate(() => { document.getElementById('track-endless').click(); }); await p.waitForTimeout(300); await ready(p); s = await at(p); ok('  and the drive is still there afterwards', s.seed === o.seed && far(s.p, o.p) < .1 && s.mode === 'pause');

  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('drivel.journey')); d.land -= 3; d.p[2] -= 3; localStorage.setItem('drivel.journey', JSON.stringify(d)); sim.loadTrack(); }); await p.waitForTimeout(300); await ready(p); s = await at(p); ok('land that has changed: put on the road, not under it', s.z > .2 && s.z < 1 && far(s.p, o.p) < 60, s.z.toFixed(2));
  await p.tap('#anew'); await p.waitForTimeout(300); await ready(p); s = await at(p); ok('starting somewhere new: other land, from its beginning', s.seed !== o.seed && s.mode === 'menu' && s.far === 0 && !s.anew);
  await p.evaluate(() => sim.start(true)); await run(p, 5); const n = await at(p); await crash(p); p = await open(); s = await at(p); ok('  which is then the one remembered', s.seed === n.seed && far(s.p, n.p) < 60);
  /* records from the time when the cars had other short names */
  await p.evaluate(() => { sim.once.KeyP(); window.sim.remember = 0; for (const k of ['opt', 'journey']) { const d = JSON.parse(localStorage.getItem('drivel.' + k)); d.car = 'mus'; localStorage.setItem('drivel.' + k, JSON.stringify(d)); } localStorage.setItem('drivel.best.ctr.stunt2.rain', '{"t":61.5,"trace":[0]}'); localStorage.setItem('drivel.drift.drift.drf', '4321'); });
  await crash(p); p = await open(); s = await at(p); const old = await p.evaluate(() => [localStorage.getItem('drivel.best.hatch.stunt2.rain'), localStorage.getItem('drivel.drift.drift.coupe'), Object.keys(localStorage).filter(k => /\b(ctr|drf)\b/.test(k)).length, sim.opt.car]); ok('a car, a drive and best results kept under an old name are found again', s.name === 'muscle' && old[3] === 'muscle' && s.seed === n.seed && s.mode === 'pause' && /61\.5/.test(old[0]) && old[1] === '4321' && old[2] === 0, JSON.stringify([s.name, old]));
  await p.evaluate(() => { window.sim.remember = 0; }); await crash(p); p = await c.newPage(); await p.addInitScript(() => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('drivel.journey', '{"track":"endless","seed":5,"p":[1,2],"w":[]}'); } }); await p.goto(`http://localhost:${srv.address().port}/`); await ready(p); s = await at(p); ok('a damaged record does not keep the game from starting', s.mode === 'menu' && s.text === 'Drive' && s.p.every(Number.isFinite));
  await c.close();
}
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await Promise.all([chromium.launch(), chromium.launch()]); await Promise.all([part('back', b[0]), part('other', b[1])]);
  await Promise.all(b.map(q => q.close())); srv.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
