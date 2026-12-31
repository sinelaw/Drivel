/* Brings index.html up to date: the file sizes, for the loading screen, and the version shown at the bottom of the game. node tools/sizes.js   With --check it only says whether they are.
   The version is the day it was made and the start of a hash of all that the game is made of, so any change to the game changes it. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), root = path.join(__dirname, '..'), page = path.join(root, 'index.html'), html = fs.readFileSync(page, 'utf8');
const far = (a, b) => Math.abs(a - b) > Math.max(2000, b * .05); let stale = 0;
const next = html.replace(/(<script type="text\/plain" id="files">\n)([\s\S]*?)(<\/script>)/, (_, a, rows, z) => a + rows.trim().split('\n').map(l => {
  const [f, size, wire] = l.trim().split(' '), d = fs.readFileSync(path.join(root, f)), w = zlib.gzipSync(d, { level: 9 }).length; if (far(+size, d.length) || far(+wire, w)) { stale++; console.log('out of date:', f); } return `  ${f} ${d.length} ${w}\n`;
}).join('') + z);
const VERSION = /(<p id="version" data-id=")(\w*)("[^>]*>)[^<]*/, sum = crypto.createHash('sha256').update(next.replace(VERSION, '')); for (const d of ['art', 'css', 'js', 'lib']) for (const f of fs.readdirSync(path.join(root, d)).sort()) sum.update(f).update(fs.readFileSync(path.join(root, d, f)));
const id = sum.digest('hex').slice(0, 7), old = (VERSION.exec(next) || [])[2], today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); if (id !== old) { stale++; console.log(`version: ${old} is now ${id}`); }
if (process.argv.includes('--check')) { console.log(stale ? 'run node tools/sizes.js' : 'sizes are right'); process.exit(stale ? 1 : 0); } fs.writeFileSync(page, id === old ? next : next.replace(VERSION, `$1${id}$3${today}, ${id}`));
