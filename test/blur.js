/* Motion blur, in a browser: what moves smears by as much as the physics moved it, and what stands still stays sharp. Pictures in shots/. node test/blur.js   Only one half of it: node test/blur.js own, or others */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
const half = process.argv[2]; let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
(async () => {
  fs.mkdirSync('shots', { recursive: true }); await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true }), p = await c.newPage(); let wrong = 0;
  p.on('pageerror', e => { wrong++; console.log('PAGEERROR', e.message); }); p.on('console', m => { if (/error|warn/.test(m.type()) && /INVALID|LINK|ERROR/.test(m.text())) { wrong++; console.log(m.text().slice(0, 600)); } });
  await p.route('**/fonts.g*/**', r => r.abort());
  await p.addInitScript(() => { window.__manual = true; const P = WebGL2RenderingContext.prototype, L = P.linkProgram; P.linkProgram = function (q) { L.call(this, q); if (!this.getProgramParameter(q, this.LINK_STATUS)) console.error('LINK', this.getProgramInfoLog(q), ...this.getAttachedShaders(q).map(s => this.getShaderInfoLog(s))); }; });
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.sim && !document.getElementById('drive').disabled, null, { timeout: 120000 });
  await p.evaluate(() => {
    sim.opt.gfx = 'high'; sim.applyFx(); sim.start(true); sim.pilot(true); const cv = [...document.querySelectorAll('canvas')].sort((a, b) => b.width - a.width)[0], gl = cv.getContext('webgl2');
    window.to = v => { let n = 0; while (Math.abs(sim.car.speed - v) > .3 && n++ < 6000) sim.quick(1 / 60); };
    const grab = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, D = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, D); return { w, h, D }; };
    /* the same instant smeared and sharp, and how each point moved */
    window.pair = (n = 2) => { for (let i = 0; i < n; i++) sim.render(1 / 60); const a = grab(), drift = Blur.DRIFT.value.clone(), z = Blur.U.mvS.value.z, B = sim.gl.motion.bufs; let V = null; if (z) { V = new Uint16Array(B.v.width * B.v.height * 4); sim.gl.r.readRenderTargetPixels(B.v, 0, 0, B.v.width, B.v.height, V); } Blur.DRIFT.value.w = 0; sim.gl.draw(sim.sc, sim.cam, sim.world.sky); return { a, s: grab(), drift, z, V, B }; };
    window.differ = (q, x0, y0, x1, y1) => { let n = 0, s = 0; for (let y = y0 * q.a.h | 0; y < y1 * q.a.h; y++) for (let x = x0 * q.a.w | 0; x < x1 * q.a.w; x++) for (let k = 0; k < 3; k++, n++) s += Math.abs(q.a.D[(y * q.a.w + x) * 4 + k] - q.s.D[(y * q.a.w + x) * 4 + k]); return s / n; };
    window.rough = (P, x0, y0, x1, y1) => { let n = 0, s = 0; for (let y = y0 * P.h | 0; y < y1 * P.h; y++) for (let x = x0 * P.w | 0; x < x1 * P.w; x++, n++) s += Math.abs(P.D[(y * P.w + x) * 4] - P.D[((y + 2) * P.w + x) * 4]); return s / n; };
    window.flow = (q, x, y) => { const i = ((y * q.B.v.height | 0) * q.B.v.width + (x * q.B.v.width | 0)) * 4, h = k => THREE.DataUtils.fromHalfFloat(q.V[i + k]); return [h(0), h(1), h(2)]; };
  });
  if (half !== 'others') {
  const still = await p.evaluate(() => { sim.car.v = [0, 0, 0]; const q = pair(1); sim.gl.motion.cut(); const r = pair(1); return [r.z, differ(r, 0, 0, 1, 1)]; }); ok('after a jump the first picture is sharp', still[0] === 0 && still[1] < .01, still);
  const fast = await p.evaluate(() => {
    to(33); const q = pair(), w = q.a.w, cam = sim.cam; const [vx, vy, z] = flow(q, .2, .12);
    /* the same point worked out here: where it is, and where it was seen from where the eye was */
    const u = (Math.floor(.2 * q.B.v.width) + .5) / q.B.v.width, v = (Math.floor(.12 * q.B.v.height) + .5) / q.B.v.height, P = new THREE.Vector3(u * 2 - 1, v * 2 - 1, .5).applyMatrix4(cam.projectionMatrixInverse); P.multiplyScalar(z / -P.z); const R = new THREE.Matrix4().extractRotation(cam.matrixWorld), I = R.clone().transpose(), W = P.applyMatrix4(R).add(new THREE.Vector3(q.drift.x, q.drift.y, q.drift.z)).applyMatrix4(I).applyMatrix4(cam.projectionMatrix);
    let ex = (u - (W.x * .5 + .5)) * q.B.w / 2, ey = (v - (W.y * .5 + .5)) * q.B.h / 2; const l = Math.hypot(ex, ey), k = Math.min(1, 30 / l);
    return { go: Math.hypot(q.drift.x, q.drift.y, q.drift.z), should: sim.car.speed / 60, flow: [vx, vy], want: [ex * k, ey * k], sky: differ(q, .02, .9, .4, 1), car: differ(q, .45, .32, .55, .42), road: [rough(q.s, .1, .03, .3, .16), rough(q.a, .1, .03, .3, .16)], side: differ(q, .85, .2, 1, .4) };
  });
  await p.screenshot({ path: 'shots/blur-sharp.png' }); await p.evaluate(() => { sim.render(1 / 60); }); await p.screenshot({ path: 'shots/blur.png' });
  ok('the eye moves as far as the physics moved the car', Math.abs(fast.go / fast.should - 1) < .05, `${fast.go.toFixed(3)} m, ${fast.should.toFixed(3)} m`);
  ok('a point on the road smears by the way it moved', Math.hypot(fast.flow[0] - fast.want[0], fast.flow[1] - fast.want[1]) < 1, `${fast.flow.map(v => v.toFixed(1))} px, ${fast.want.map(v => v.toFixed(1))} px`);
  ok('the sky stays sharp', fast.sky < .3, fast.sky.toFixed(3)); ok('the own car stays sharp', fast.car < .3, fast.car.toFixed(3)); ok('the stones of the road blur', fast.road[1] < fast.road[0] * .6, fast.road.map(v => v.toFixed(2))); ok('the roadside blurs', fast.side > 1, fast.side.toFixed(2));
  const slow = await p.evaluate(() => { sim.place(0); to(3); return Math.hypot(...flow(pair(), .2, .12).slice(0, 2)); }); ok('at walking pace it smears by much less', slow > .2 && slow < Math.hypot(...fast.flow) / 6, slow.toFixed(2) + ' px');
  const pace = await p.evaluate(() => { to(33); sim.gl.motion.time = 0; for (let i = 0; i < 2; i++) sim.render(1 / 120); const a = Math.hypot(...Blur.DRIFT.value.toArray().slice(0, 3)); sim.gl.motion.time = 0; for (let i = 0; i < 2; i++) sim.render(1 / 60); return [a / sim.car.speed * 120, Math.hypot(...Blur.DRIFT.value.toArray().slice(0, 3)) / sim.car.speed * 60]; }); ok('a streak lasts one picture, whatever the rate of pictures', pace.every(v => Math.abs(v - 1) < .1), pace.map(v => v.toFixed(2)));
  const off = await p.evaluate(() => { sim.opt.blur = false; const q = pair(); sim.opt.blur = true; return [q.z, differ(q, 0, 0, 1, 1)]; }); ok('switched off, nothing blurs', off[0] === 0 && off[1] < .01, off);
  const low = await p.evaluate(() => { sim.opt.gfx = 'low'; sim.applyFx(); to(33); const q = pair(), r = [q.z, rough(q.s, .1, .03, .3, .16), rough(q.a, .1, .03, .3, .16)]; sim.opt.gfx = 'high'; sim.applyFx(); return r; }); ok('at low graphics only the ground blurs', low[0] === 0 && low[2] < low[1] * .8, low.map(v => v.toFixed(2)));
  }
  if (half !== 'own') {
  /* another car that keeps pace stays about as sharp as the own one, while the road beside it smears */
  const near = await p.evaluate(() => {
    document.getElementById('drives-race').click(); sim.start(true); sim.pilot(true); let best = null; for (let n = 0; n < 900 && !best; n++) { sim.quick(1 / 60); if (n < 240 || n % 10) continue; sim.cam.updateMatrixWorld(); const o = sim.others.cars.map(e => e.car).find(c => { const P = new THREE.Vector3(c.p[0], c.p[2], -c.p[1]), d = P.distanceTo(sim.cam.position), q = P.project(sim.cam); return d > 5 && d < 32 && Math.abs(q.x) < .8 && Math.abs(q.y) < .8 && q.z < 1 && Math.hypot(c.v[0] - sim.car.v[0], c.v[1] - sim.car.v[1]) < 6 && sim.car.speed > 15; }); if (o) best = o; } if (!best) return null;
    const q = pair(), P = new THREE.Vector3(best.p[0], best.p[2] + .1, -best.p[1]).project(sim.cam), f = flow(q, P.x / 2 + .5, P.y / 2 + .5), m = sim.gl.motion; const d = P.set(best.p[0], best.p[2], -best.p[1]).distanceTo(sim.cam.position), road = flow(q, P.x, 0.1) && Math.hypot(q.drift.x, q.drift.y, q.drift.z); return { d, z: f[2], flow: Math.hypot(f[0], f[1]), speed: sim.car.speed, drift: road, rel: Math.hypot(best.v[0] - sim.car.v[0], best.v[1] - sim.car.v[1], best.v[2] - sim.car.v[2]) / 60, scale: q.B.h / 2 / Math.tan(sim.cam.fov * Math.PI / 360) / 2 };
  });
  await p.evaluate(() => { sim.render(1 / 60); }); await p.screenshot({ path: 'shots/blur-others.png' });
  ok('another car smears only by how it moves against the own', near && near.flow <= near.rel * near.scale / near.d * 1.5 + 1, JSON.stringify(near));
  }
  ok('no errors', wrong === 0); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e); process.exit(1); });
