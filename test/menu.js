/* The camera behind the menu has to turn on every picture the screen shows, as it does while driving. Steps the page's own frame loop by hand, without drawing. node test/menu.js */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x ?? ''); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => { bad++; console.log('PAGEERROR', e.message); });
  await p.route('**/fonts.g*/**', r => r.abort()); await p.addInitScript(() => { let q = [], now = 1000; window.requestAnimationFrame = f => q.push(f); window.step = ms => { now += ms; const a = q; q = []; for (const f of a) f(now); }; });
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.sim && !document.getElementById('drive').disabled, null, { timeout: 60000, polling: 200 });
  await p.evaluate(() => { sim.gl.draw = () => { }; });
  /* the share of screen pictures with a new camera place, and the camera's turn in a second */
  const look = hz => p.evaluate(hz => { const at = () => { const c = sim.cam.position, q = sim.car.p; return Math.atan2(-c.z - q[1], c.x - q[0]); }; step(1000 / hz); let moved = 0, turn = 0, was = at(); for (let i = 0; i < hz; i++) { step(1000 / hz + (i % 2 ? .4 : -.4)); const a = at(), d = Math.atan2(Math.sin(a - was), Math.cos(a - was)); if (Math.abs(d) > 1e-6) moved++; turn += d; was = a; } return { mode: sim.mode, moved: moved / hz, turn }; }, hz);
  for (const m of ['menu', 'pause']) { if (m === 'pause') await p.evaluate(() => { sim.start(false); step(16); document.getElementById('bpause').click(); }); for (const hz of [60, 120]) { const r = await look(hz); ok(`${m} at ${hz} Hz moves on every picture`, r.mode === m && r.moved === 1 && Math.abs(r.turn - .1) < .005, `${r.mode}, ${Math.round(r.moved * hz)} of ${hz}, turned ${r.turn.toFixed(3)}`); } }
  await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
