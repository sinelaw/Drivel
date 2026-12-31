/* The Update button: there when the server has a newer version, and it brings that one, styles included. node test/update.js */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
/* keeps files for ten minutes in the browser, like GitHub Pages. newer: a later version is out */
let newer = false, bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x ?? ''); };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain', 'cache-control': 'max-age=600' }); if (newer && !e && f.endsWith('index.html')) d = String(d).replace(/data-id="\w+"/, 'data-id="abcdef0"'); if (newer && !e && f.endsWith('style.css')) d += '#version{--newer:1}'; r.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch();
  const visit = async (name, size) => {
    newer = false; const c = await b.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true }), p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => { bad++; console.log('PAGEERROR', e.message); });
    await p.route('**/fonts.g*/**', r => r.abort()); await p.addInitScript(() => { window.__manual = true; }); const ready = () => p.waitForFunction(() => window.sim && !document.getElementById('drive').disabled && !document.getElementById('load'), null, { timeout: 90000 });
    /* the page asks at most once a minute, so the clock is moved on */
    const ask = async () => { await p.evaluate(() => { const n = performance.now(); performance.now = () => n + 120000; dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(500); }, at = () => p.evaluate(() => ({ offered: !document.getElementById('update').hidden, id: document.getElementById('version').dataset.id, css: getComputedStyle(document.getElementById('version')).getPropertyValue('--newer') }));
    await p.goto(`http://localhost:${srv.address().port}/`); await ready(); await ask(); let s = await at(); ok(`${name}: nothing to update to`, !s.offered);
    newer = true; await ask(); s = await at(); ok('  a new version is offered', s.offered); await p.evaluate(() => sim.render(1 / 60)); fs.mkdirSync('shots', { recursive: true }); await p.screenshot({ path: `shots/update-${name}.png` });
    const top = await p.evaluate(() => { const r = document.getElementById('update').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && e.id === 'update'; }); ok('  in plain sight', top);
    if (name === 'tall') { await c.setOffline(true); await p.tap('#update'); await p.waitForFunction(() => /No connection/.test(document.getElementById('update').textContent)); ok('  without a connection the game stays', await p.evaluate(() => !!window.sim)); await c.setOffline(false); }
    await Promise.all([p.waitForEvent('load'), p.tap('#update')]); await ready(); s = await at(); ok('  a tap brings it, with its styles', s.id === 'abcdef0' && s.css === '1' && !s.offered, JSON.stringify(s)); await c.close();
  };
  await visit('tall', [390, 844]); await visit('wide', [844, 390]);
  await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
