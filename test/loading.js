/* The loading screen on a good, a slow and a dropping connection, and with a missing file. node test/loading.js */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, big = 'js/grounddata.js', stamp = 'Mon, 28 Dec 2026 12:00:00 GMT';
let way = {}, asked = [], drops = 0, bad = 0; const ok = (name, good, more = '') => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', name, more); };
/* Serves like GitHub Pages: compressed, or a plain part of a file when asked for one. way.rate: bytes a second. way.drop: cut the big file this many times. */
const srv = http.createServer((q, r) => {
  const name = q.url === '/' ? 'index.html' : q.url.slice(1).split('?')[0], f = path.join(root, name); if (!fs.existsSync(f) || way.missing === name) { r.writeHead(404); return r.end(); }
  let d = fs.readFileSync(f); const from = +(/bytes=(\d+)-/.exec(q.headers.range || '') || [])[1], h = { 'content-type': types[path.extname(f)] || 'text/plain', 'last-modified': way.stamp || stamp }; if (name === big) asked.push(from || 0);
  if (from >= 0) { h['content-range'] = `bytes ${from}-${d.length - 1}/${d.length}`; d = d.subarray(from); } else { d = zlib.gzipSync(d); h['content-encoding'] = 'gzip'; }
  h['content-length'] = d.length; r.writeHead(from >= 0 ? 206 : 200, h); const cut = name === big && drops < (way.drop || 0) ? (drops++, Math.floor(d.length * .4)) : Infinity;
  if (cut === Infinity && !way.rate) return r.end(d);
  let at = 0; const step = Math.ceil((way.rate || 5e6) / 20), t = setInterval(() => { if (r.destroyed) return clearInterval(t); const e = Math.min(d.length, at + step, cut); r.write(d.subarray(at, e)); at = e; if (at >= cut) { clearInterval(t); if (way.changed) way.stamp = 'Mon, 28 Dec 2026 13:00:00 GMT'; setTimeout(() => r.destroy(), 100); } else if (at >= d.length) { clearInterval(t); r.end(); } }, 50);
});
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch();
  /* the real main.js starts the game, which touch.js covers: here a stand-in for it says whether every file arrived whole */
  async function visit(w, during) {
    way = w; asked = []; drops = 0; const p = await b.newPage({ viewport: { width: 390, height: 780 } }), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.route('**/fonts.g*/**', r => r.abort());
    await p.addInitScript(() => { window.seen = []; const go = () => { const e = document.getElementById('lbar'); if (e) seen.push(+e.getAttribute('aria-valuenow')); }; setInterval(go, 100); const T = Blob.prototype.text; window.sums = 0; Blob.prototype.text = async function () { sums += this.size; const s = await T.call(this); return s.includes('new THREE.WebGLRenderer({ canvas: $(') ? 'window.started = true' : s; }; });
    await p.goto(url, { waitUntil: 'commit' }); if (during) await during(p); const end = await p.waitForFunction(() => !document.getElementById('load') ? 'open' : !document.getElementById('lagain').hidden && 'failed', null, { timeout: 60000 }).then(h => h.jsonValue());
    const r = { end, errors, ...await p.evaluate(() => ({ seen, sums, started: !!window.started, parts: !!(window.THREE && window.GroundData?.length && window.CarData), text: document.getElementById('load')?.innerText })) }; await p.close(); return r;
  }
  const size = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/id="files">\n([\s\S]*?)<\/script>/)[1].trim().split('\n').reduce((a, l) => a + fs.statSync(path.join(root, l.trim().split(' ')[0])).size, 0);
  const whole = r => r.end === 'open' && r.started && r.parts && r.sums === size && !r.errors.length, rises = s => s.every((v, i) => !i || v >= s[i - 1]);
  const shot = async (p, n) => { fs.mkdirSync('shots', { recursive: true }); await p.screenshot({ path: `shots/${n}.png` }); };
  let r = await visit({}); ok('good connection: every file arrives whole and the game starts', whole(r), r.errors[0]);
  let mid; r = await visit({ rate: 130000 }, async p => { await p.waitForTimeout(4000); mid = await p.evaluate(() => document.getElementById('load').innerText.replace(/\s+/g, ' ')); await shot(p, 'loading'); });
  ok('slow connection: starts', whole(r)); ok('  the figures rise steadily', rises(r.seen) && new Set(r.seen).size > 8, `${new Set(r.seen).size} steps`); ok('  size and time left are shown', /\d+%, [\d.]+ of [\d.]+ MB.*(seconds|minute)/.test(mid), mid);
  r = await visit({ drop: 3 }); ok('three drops: starts, and nothing is lost', whole(r) && rises(r.seen)); ok('  goes on where it stopped', asked.length === 4 && asked.every((v, i) => !i || v > asked[i - 1]), asked.join(', '));
  r = await visit({ drop: 1, changed: true }); ok('a new version in the middle: starts over and still arrives whole', r.end === 'open' && r.started && r.parts && !r.errors.length, asked.join(', '));
  r = await visit({ missing: big }); ok('missing file: says so and offers another try', r.end === 'failed' && r.text.includes(big), r.text?.replace(/\s+/g, ' '));
  await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
