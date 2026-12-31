/* Takes the pictures on the loading screen, art/hill-wide.webp and art/hill-tall.webp, with the game's own graphics: node tools/poster.js
   The autopilot drives a car flat out over a hilltop on the endless roads. It comes up the hill at more than 200 km/h, and from there on the physics alone moves it: at that speed it leaves the ground by itself.
   Just after that time stands still, and the game draws the moment several times larger than the picture needs, which smooths every edge.
   --try draws them small and fast, into shots/. Needs playwright. Afterwards run node tools/sizes.js */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, small = process.argv.includes('--try');
/* The hill. land: which endless roads, x, y: its top, runs: how far before it the car sets off, v: at how many m/s at first. from, to: how far past the top it may be in the picture, in metres, and high: how high every tyre has to be over the road, in centimetres */
const HILL = { car: 'mx5', land: 17, x: -2999, y: 1358, runs: [100, 120, 150, 180], v: 60, from: 1, to: 11, high: 10 };
/* The thunderstorm of the game's changing weather, put where the picture needs it. turn: radians to the left of straight behind the car, far: metres */
const STORM = { turn: -.12, far: 2100 };
/* at: the eye, to: what it looks at, both in metres from the middle of the car: ahead, left, up. bolt: where it strikes, as for the storm, seconds since then, and which of the many shapes. light: the exposure, .92 in the game. over: how many times larger it is drawn */
const SHOTS = {
  wide: { w: 2560, h: 1440, over: 2, at: [5.2, 2.7, .1], to: [0, -.8, .55], fov: 62, light: .58, bolt: { turn: -.04, far: 1150, t: .12, shape: 47514 }, q: .86 },
  tall: { w: 1200, h: 2400, over: 2, at: [6, 2.7, .1], to: [0, -.1, .7], fov: 80, light: .54, bolt: { turn: .08, far: 1150, t: .12, shape: 47514 }, q: .84 }
};
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });

/* in the page: the drive over the hill, again and again a little faster, until the car flies straight and level enough */
function drive(o) {
  const S = sim, T = S.T, c = S.car, L = Track.spot(), at = () => { T.locate(c.p[0], c.p[1], 11, L, c.p[2]); return L.s - top; }; T.net.ensure(o.x, o.y, 900); T.locate(o.x, o.y, 10, L); const top = L.s, hill = L.i;
  /* how high each tyre is over the road, cm */
  const high = () => c.w.map(w => { const R = c.R, g = {}, x = c.p[0] + R[0] * w.x + R[1] * w.y, y = c.p[1] + R[3] * w.x + R[4] * w.y; T.ground(x, y, 11, g, c.p[2]); return Math.round((c.p[2] + R[6] * w.x + R[7] * w.y + R[8] * (w.hub + w.c) - w.R - g.z) * 100); });
  const pace = document.getElementById('prange'); pace.value = pace.max; pace.dispatchEvent(new Event('input', { bubbles: true })); S.start(true); for (let i = 0; i < 400; i++) S.quick(1 / 60);          // the autopilot takes a moment to get into that mood
  for (let v = o.v; v < o.v + 10; v += .5) for (const run of o.runs) {
    const s = hill - run / T.ds, yaw = Math.atan2(T.ty[s], T.tx[s]);
    S.W.traverse(m => { const k = m.geometry && m.geometry.attributes.color; if (k && k.count === 6400) { k.array.fill(0); k.needsUpdate = true; } });          // without the tyre marks of the tries before
    c.reset(T.x[s], T.y[s], yaw); for (let i = 0; i < 400; i++) c.step(.001); c.v = [Math.cos(yaw) * v, Math.sin(yaw) * v, 0]; for (const w of c.w) w.om = v / w.R; c.gear = 5; S.driver.find(false);
    for (let n = 0, x; n < 1000 && (x = at()) < o.to; n++) {
      S.quick(1 / 120); if (x < o.from) continue; const [a, b, d, e] = high(); if (Math.min(a, b, d, e) < o.high || a + b < d + e - 12 || Math.abs(a - b) > 10 || Math.abs(Math.sin(Math.atan2(L.ty, L.tx) - c.yaw)) > .05) continue;
      S.world.recentre(c.p); S.world.settle(S.world.W.localToWorld(new THREE.Vector3(...c.p)), 4000); S.world.follow(S.world.W.localToWorld(new THREE.Vector3(...c.p))); S.render(1e-4); return { 'set off at': v, 'before the top, m': run, 'km/h': Math.round(c.speed * 3.6), 'past the top, m': Math.round(x), 'tyres over the road, cm': high() };
    }
  }
  throw new Error('the car never flew high enough');
}
/* in the page: the storm, and no other weather near it */
function brew(o) {
  const S = sim, W = S.climate, c = S.car, a = c.yaw + Math.PI + o.turn; W.set('mixed', S.T, 1); for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) W.map.set(i * 1e5 + j, null);
  const q = W.make(0, 0); q.R = q.C.R[0]; q.a = [c.p[0] + Math.cos(a) * o.far - W.from[0], c.p[1] + Math.sin(a) * o.far - W.from[1]]; q.moved = q.said = true; W.since = W.t; W.map.set(0, q); W.place(...c.p, 0); W.blow(); S.world.sky.set(W);
  for (let i = 0; i < 40; i++) S.world.sky.tick(S.cam, 1e-4, null, false);                                   // the light is drawn again one side at a time
}
/* in the page: one picture of that moment */
function draw({ o, scale }) {
  const S = sim, c = S.car, p = c.p, g = S.gl.r, w = Math.round(o.w * scale), h = Math.round(o.h * scale), C = Math.cos(c.yaw), D = Math.sin(c.yaw), at = ([a, l, u]) => [p[0] + C * a - D * l, p[1] + D * a + C * l, p[2] + u], view = [...at(o.at), ...at(o.to), o.fov];
  g.setPixelRatio(1); g.setSize(w, h, false); g.toneMappingExposure = o.light; S.cam.aspect = w / h; S.look(...view);
  /* The game's own lightning, with its dice loaded so that it strikes where the picture needs it: which storm, the direction from its middle, how far from there, and how well that suits, five times over */
  const b = o.bolt, a = c.yaw + Math.PI + b.turn, q = S.climate.near.find(q => q.kind === 'storm'), x = p[0] + Math.cos(a) * b.far - q.x, y = p[1] + Math.sin(a) * b.far - q.y, one = [0, (Math.atan2(-y, x) + 2 * Math.PI) % (2 * Math.PI) / 6.3, Math.min(1, Math.hypot(x, y) / (q.R * .8)) ** 2, 0], dice = [one, one, one, one, one].flat(), random = Math.random;
  let s = b.shape; Math.random = () => { if (dice.length) return dice.shift(); s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; return ((s ^ s >>> 14) >>> 0) / 4294967296; }; S.world.sky.strike(S.cam); S.world.sky.tick(S.cam, b.t, null, false); Math.random = random; S.look(...view);
  let from = g.domElement; if (scale > 1) { const k = document.createElement('canvas'), x = k.getContext('2d'); k.width = o.w; k.height = o.h; x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, o.w, o.h); from = k; } return from.toDataURL('image/webp', o.q);
}
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.setDefaultTimeout(300000); p.on('pageerror', e => { console.log(e.message); process.exitCode = 1; }); await p.route('**/fonts.g*/**', r => r.abort());
  /* the same drive every time, and the best graphics whatever machine this runs on */
  await p.addInitScript(car => {
    window.__manual = true; Object.defineProperty(navigator, 'hardwareConcurrency', { value: 16 }); let s = 7; Math.random = () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; return ((s ^ s >>> 14) >>> 0) / 4294967296; };
    localStorage.setItem('drivel.opt', JSON.stringify({ car, track: 'forest', weather: 'mixed', gfx: 'high', rivals: 0, mates: 0, race: 0, black: false, sound: false }));
  }, HILL.car);
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.sim && !document.getElementById('drive').disabled, null, { polling: 300 });
  await p.evaluate(async land => { sim.opt.track = 'endless'; sim.build(land); await Ground.load(false); }, HILL.land); console.log(JSON.stringify(await p.evaluate(drive, HILL))); await p.evaluate(brew, STORM);
  const dir = small ? 'shots' : 'art'; fs.mkdirSync(path.join(root, dir), { recursive: true });
  for (const [name, o] of Object.entries(SHOTS)) { const data = Buffer.from((await p.evaluate(draw, { o, scale: small ? .35 : o.over })).split(',')[1], 'base64'), f = `${dir}/hill-${name}.webp`; fs.writeFileSync(path.join(root, f), data); console.log(f, `${o.w} by ${o.h},`, Math.round(data.length / 1024), 'KB'); }
  await b.close(); srv.close();
})().catch(e => { console.log(e.message); process.exit(1); });
