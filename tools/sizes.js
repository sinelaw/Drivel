/* Brings the file sizes in index.html up to date, for the loading screen. node tools/sizes.js   With --check it only says whether they are. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), root = path.join(__dirname, '..'), page = path.join(root, 'index.html'), html = fs.readFileSync(page, 'utf8');
const far = (a, b) => Math.abs(a - b) > Math.max(2000, b * .05); let stale = 0;
const next = html.replace(/(<script type="text\/plain" id="files">\n)([\s\S]*?)(<\/script>)/, (_, a, rows, z) => a + rows.trim().split('\n').map(l => {
  const [f, size, wire] = l.trim().split(' '), d = fs.readFileSync(path.join(root, f)), w = zlib.gzipSync(d, { level: 9 }).length; if (far(+size, d.length) || far(+wire, w)) { stale++; console.log('out of date:', f); } return `  ${f} ${d.length} ${w}\n`;
}).join('') + z);
if (process.argv.includes('--check')) { console.log(stale ? 'run node tools/sizes.js' : 'sizes are right'); process.exit(stale ? 1 : 0); } fs.writeFileSync(page, next);
