/* Makes the icons and pictures in app/, for the installed game: node tools/app.js */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = path.join(root, 'app');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
/* a steering wheel in enamel on green leather. k: how much of the square it fills, less where the phone cuts the icon to a shape of its own */
const icon = (px, k) => `<body style="margin:0"><svg width="${px}" height="${px}" viewBox="-50 -50 100 100" style="display:block"><defs><radialGradient id="g" cy=".3"><stop offset="0" stop-color="#2f4a3e"/><stop offset="1" stop-color="#16241e"/></radialGradient></defs><rect x="-50" y="-50" width="100" height="100" fill="url(#g)"/><g transform="scale(${k})" fill="none" stroke="#f4f0e4" stroke-linecap="round"><circle r="36" stroke-width="7.5"/><path d="M-33-4Q-20-3-9 0M33-4Q20-3 9 0M0 9V33" stroke-width="7"/><circle r="10" fill="#f4f0e4" stroke="none"/><path d="M-5.5-35.6A36 36 0 0 1 5.5-35.6" stroke="#9e2a27" stroke-width="7.5" stroke-linecap="butt"/></g></svg>`;
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch();
  for (const [name, px, k] of [['icon-192', 192, 1], ['icon-512', 512, 1], ['icon-round', 512, .8], ['icon-apple', 180, .92]]) { const p = await b.newPage({ viewport: { width: px, height: px } }); await p.setContent(icon(px, k)); await p.screenshot({ path: path.join(out, name + '.png') }); await p.close(); }
  if (!process.argv.includes('--icons')) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), shot = n => p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 80, timeout: 120000 });
    await p.addInitScript(() => { window.__manual = true; }); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.sim && !document.getElementById('drive').disabled, null, { timeout: 120000 }); await p.waitForTimeout(8000);
    const draw = () => p.evaluate(() => { document.getElementById('version').hidden = true; sim.opt.gfx = 'high'; sim.applyFx(); for (let k = 0; k < 3; k++) sim.render(1 / 60); });
    await p.evaluate(() => document.querySelector('[data-tab=car]').click()); await p.evaluate(async () => { for (let i = 0; i < 200 && sim.pictures.state.pictures < 8; i++) { sim.render(1 / 60); await new Promise(r => setTimeout(r, 30)); } }); await draw(); await shot('cars');
    await p.evaluate(() => { sim.start(true); for (let t = 0; t < 15; t += 1 / 60) sim.quick(1 / 60); document.getElementById('msg').hidden = true; }); await draw(); await shot('drive');
  }
  await b.close(); srv.close();
})();
