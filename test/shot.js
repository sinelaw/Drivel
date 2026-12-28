const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
const jobs = JSON.parse(process.argv[2]), [W, H] = (process.argv[3] || '1280x720').split('x').map(Number), touch = process.argv[4] === 'touch';
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch }), p = await c.newPage();
  p.on('console', m => { if (/error|warn/.test(m.type())) console.log(m.type(), m.text().slice(0, 300)); }); p.on('pageerror', e => console.log('PAGEERROR', e.stack.slice(0, 500)));
  await p.route('**/three.min.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(__dirname, '../node_modules/three/build/three.min.js')) })); await p.route('**/fonts.g*/**', r => { try { const u = r.request().url(); r.fulfill({ contentType: u.includes('/css') ? 'text/css' : 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body: require('child_process').execFileSync('curl', ['-s', '-m', '8', '-A', 'Mozilla/5.0 Chrome/130', u]) }); } catch (e) { r.abort(); } });
  await p.addInitScript(() => { window.__manual = true; }); const t0 = Date.now(); await p.goto(url); await p.waitForFunction(() => window.sim && !document.getElementById('drive').disabled, null, { timeout: 25000 }); await p.waitForFunction(() => sim.people?.ready, null, { timeout: 25000 }); console.log('boot ms', Date.now() - t0);
  for (const j of jobs) { const t = Date.now(); const r = await p.evaluate(j.js); await p.waitForTimeout(60); await p.screenshot({ path: `shots/${j.n}.jpg`, type: 'jpeg', quality: 82 }); console.log(j.n, Date.now() - t, 'ms', r ?? ''); }
  await b.close(); srv.close();
})();
