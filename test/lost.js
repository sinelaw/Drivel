/* The browser takes the graphics memory away: the player is told when it does not come back, and drives on when it does. And how much of it the spectators' pictures need while they are drawn. When the game then uses less is in test/tight.js. node test/lost.js */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x ?? ''); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true }), p = await c.newPage(); p.setDefaultTimeout(90000); p.on('pageerror', e => { bad++; console.log('PAGEERROR', e.message); }); await p.route('**/fonts.g*/**', r => r.abort());
  /* the smooth-edged pictures that exist at one time, in bytes: 4 samples of 4 bytes for each point */
  await p.addInitScript(() => { const G = WebGL2RenderingContext.prototype, { renderbufferStorageMultisample: make, bindRenderbuffer: bind, deleteRenderbuffer: drop } = G, all = new Map(); let at = null; window.most = 0;
    G.bindRenderbuffer = function (t, r) { at = r; bind.call(this, t, r); }; G.deleteRenderbuffer = function (r) { all.delete(r); drop.call(this, r); }; G.renderbufferStorageMultisample = function (t, n, f, w, h) { make.call(this, t, n, f, w, h); all.set(at, n * w * h * 4); window.most = Math.max(window.most, [...all.values()].reduce((a, v) => a + v, 0)); }; });
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.sim && !document.getElementById('drive').disabled); await p.waitForFunction(() => sim.people && window.most > 0); await p.waitForTimeout(500);
  const most = await p.evaluate(() => window.most / 1e6); ok('the spectators are drawn with little memory', most < 60, `${most.toFixed(0)} MB`);

  const lose = () => p.evaluate(() => { window.ext ||= document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context'); ext.loseContext(); }), note = () => p.evaluate(() => { const n = document.querySelectorAll('#trouble'); return n.length ? `${n.length} ${n[0].textContent}` : ''; }), drive = () => p.evaluate(() => { document.getElementById('drive').click(); return sim.mode; });
  ok('no message while all is well', await note() === ''); await drive(); await p.waitForFunction(() => sim.mode === 'drive');
  await lose(); await p.waitForFunction(() => sim.mode === 'pause'); ok('a loss pauses the drive, without a message at first', await note() === '');
  await p.waitForSelector('#trouble', { timeout: 30000 }); ok('then the player is told, once', /^1 The graphics have stopped/.test(await note()), await note()); ok('  and can’t drive without a picture', await drive() === 'pause' && /^1 /.test(await note()));
  fs.mkdirSync(path.join(root, 'shots'), { recursive: true }); await p.screenshot({ path: path.join(root, 'shots/lost.png') });
  await p.evaluate(() => ext.restoreContext()); await p.waitForFunction(() => !document.getElementById('trouble')); ok('the message goes when the graphics come back', true); await p.waitForFunction(() => !document.getElementById('view').getContext('webgl2').isContextLost()); ok('  and the drive goes on', await drive() === 'drive');
  await lose(); await p.waitForFunction(() => sim.mode === 'pause'); await drive(); ok('a second loss: pressing Resume tells at once', /^1 /.test(await note()));
  await Promise.all([p.waitForNavigation(), p.click('#trouble button')]); await p.waitForFunction(() => window.sim && !document.getElementById('drive').disabled); ok('the button starts the game afresh', await note() === '' && await drive() === 'drive');
  await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
