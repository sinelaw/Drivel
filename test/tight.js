/* Less graphics memory: Low has smaller pictures of trees, plants and people, and Auto goes to that same Low after the graphics were lost or a visit was cut off in plain sight, and on a device with little memory. Nobody else is moved from the level they picked. node test/tight.js */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x ?? ''); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), ready = p => p.waitForFunction(() => window.sim && !document.getElementById('drive').disabled);
  const open = async (gfx, { track = 'forest', memory = 8 } = {}) => {
    const c = await b.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true }); await c.route('**/fonts.g*/**', r => r.abort());
    await c.addInitScript(([gfx, track, memory]) => { window.__manual = true; if (!localStorage.getItem('drivel.opt')) localStorage.setItem('drivel.opt', JSON.stringify({ gfx, track })); Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => memory, configurable: true }); }, [gfx, track, memory]);
    const p = await c.newPage(); p.setDefaultTimeout(90000); p.on('pageerror', e => { bad++; console.log('PAGEERROR', e.message); }); await p.goto(`http://localhost:${srv.address().port}/`); await ready(p); return p;
  };
  const how = p => p.evaluate(() => `${sim.opt.gfx}, level ${sim.level}, ${Nature.lean.on ? 'small' : 'large'}`), click = (p, ...L) => p.evaluate(L => { for (const g of L) document.getElementById('gfx-' + g).click(); }, L);
  /* every picture the trees, plants and people are drawn from, and how sharp the view is */
  const sizes = p => p.evaluate(() => { const r = new Set(); sim.sc.traverse(o => { const u = o.material && o.material.uniforms; for (const k of ['col', 'map', 'nrm']) { const t = u && u[k] && u[k].value; if (t && t.image) r.add(`${k} ${t.image.width}x${t.image.height}`); } }); return [...r].sort().join(', ') + `, sharpness ${sim.sharp}`; });
  const people = p => p.waitForFunction(() => { const q = sim.people; return q && q.ready; });
  /* the browser takes the graphics away and gives them back, when the page has been in sight for so many seconds */
  const lose = (p, secs) => p.evaluate(async secs => { const now = performance.now.bind(performance); document.dispatchEvent(new Event('visibilitychange')); performance.now = () => now() + secs * 1000; const v = document.getElementById('view'), x = v.getContext('webgl2').getExtension('WEBGL_lose_context'), on = n => new Promise(r => v.addEventListener(n, r, { once: true })), a = on('webglcontextlost'), z = on('webglcontextrestored'); x.loseContext(); await a; setTimeout(() => x.restoreContext(), 50); await z; performance.now = now; }, secs);

  await Promise.all([
    (async () => {
      for (const track of ['forest', 'endless']) {
        const crowd = track === 'forest' ? people : async () => { }, p = await open('auto', { track }); await crowd(p); const large = await sizes(p); await click(p, 'low'); const picked = await sizes(p); ok(`${track}: Low has smaller pictures`, picked !== large, `${picked} instead of ${large}`);
        await click(p, 'high'); ok('  and High the large ones again', await sizes(p) === large); await click(p, 'auto'); await p.evaluate(() => { for (let i = 0; i < 9000 && !Nature.lean.on; i++) if (sim.smooth.note(.04)) sim.applyFx(); }); ok('  Auto, slowed down to its lowest, is the same as Low', await sizes(p) === picked, await how(p));
        await p.evaluate(() => { sim.start(true); for (let i = 0; i < 60 * 60 && sim.level; i++) if (sim.smooth.note(1 / 60)) sim.applyFx(); }); const during = await p.evaluate(() => Nature.lean.on); await p.evaluate(() => sim.once.KeyP()); ok('  the large ones wait for a pause', during && await sizes(p) !== picked, await how(p)); await p.context().close();
        const q = await open('low', { track }); await crowd(q); ok('  Low from the start is the same too', await sizes(q) === picked); await q.context().close();
      }
    })(),
    (async () => {
      const p = await open('auto'), fine = await how(p); ok('Auto starts with everything', /level 0, large/.test(fine), fine); await p.reload(); await ready(p); ok('  also after closing in good order', await how(p) === fine);
      await lose(p, 0); ok('a loss just after coming back to the page changes nothing', await how(p) === fine, await how(p)); await lose(p, 60); ok('one in plain sight takes Auto to the lowest', /auto, level [1-9], small/.test(await how(p)), await how(p)); await p.reload(); await ready(p); ok('  and that is remembered', /small/.test(await how(p)) && /short of graphics memory/.test(await p.textContent('#gnote')), await p.textContent('#gnote'));
      await click(p, 'high', 'auto'); ok('  until Auto is picked anew', await how(p) === fine, await how(p));
      /* a crash leaves the mark in the tab's storage. Here the page just fails to take it away as it closes */
      await p.evaluate(() => { Storage.prototype.removeItem = () => { }; }); await p.reload(); await ready(p); ok('a visit that was cut off takes Auto to the lowest', /small/.test(await how(p)), await how(p)); await p.context().close();
    })(),
    (async () => {
      const p = await open('high'), was = await how(p); await lose(p, 60); ok('High stays High after a loss', await how(p) === was, await how(p)); await p.context().close();
      const q = await open('auto', { memory: 2 }); ok('a device with 2 GB starts at the lowest', /auto.*small/.test(await how(q)), await how(q)); await q.context().close(); const r = await open('medium', { memory: 2 }); ok('  but not when another level is picked', /medium.*large/.test(await how(r)), await how(r)); await r.context().close();
    })()
  ]);
  await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
