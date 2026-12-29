/* Checks types with inty (https://github.com/sinelaw/inty). node tools/types.js [file...]   Without files it checks the ones that are known to pass.
   Needs the inty program: built with  cargo build --release -p inty-cli  and on the path, or named in the variable INTY.
   What the files use of three.js is described in tools/types/three.d.js.
   inty reads modules, and the game's files are plain scripts that hang what they offer on the window. So it gets a copy of each file with the wrapping function
   taken off and the hand-over turned into an export. Every line keeps its number. Nothing in js/ is changed. The copies stay in the system's folder for
   temporary files, where the next run writes over them. */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const PASS = ['body', 'contact', 'cars', 'float', 'physics', 'hands', 'sea', 'together'], names = process.argv.slice(2).map(f => path.basename(f, '.js')), list = names.length ? names : PASS;
const dir = path.join(os.tmpdir(), 'drivel-types'), done = new Set(), source = name => fs.readFileSync(path.join(__dirname, name === 'together' ? '.' : '../js', name + '.js'), 'utf8'); let bad = 0;
fs.mkdirSync(dir, { recursive: true });
/* Writes the copy of a file, and of every file it asks for with  root.X || require('./x.js'),  which becomes an import on the line of the wrapping function. */
function copy(name) {
  if (done.has(name)) return; done.add(name); const wants = new Set();
  const lines = source(name).split('\n').map(l => /^\}\)\(typeof window .*\);$/.test(l) || /^  root\.\w+ = \w+;$/.test(l) ? ''
    : l.replace(/^  (.*?)(?:root\.\w+ = \w+; )?if \(typeof module !== 'undefined'\) module\.exports = (?:(\w+)|\{ ([\w, ]+) \});$/, (_, before, one, many) => `  ${before}export { ${one || many} };`)
      .replace(/\(?root\.\w+ \|\| require\('\.\.?\/(?:js\/)?(\w+)\.js'\)\)?/g, (_, n) => { wants.add(n); return '$' + n; }));
  const from = n => { copy(n); const m = /module\.exports = (\w+);/.exec(source(n)); return m ? `import { ${m[1]} as $${n} } from './${n}.js';` : `import * as $${n} from './${n}.js';`; };
  const top = lines.findIndex(l => /^\((function \(root\)|root =>) \{$/.test(l)); if (top >= 0) lines[top] = [...wants].map(from).join(' ');
  if (!lines.some(l => /^  .*export \{/.test(l))) console.log(`${name}: this file hands over what it offers in a way this script does not know yet`);
  fs.writeFileSync(path.join(dir, name + '.js'), lines.join('\n'));
}
for (const name of list) {
  copy(name); const f = path.join(dir, name + '.js');
  const r = spawnSync(process.env.INTY || 'inty', ['--no-color', '--lib', path.join(__dirname, 'types/three.d.js'), f], { encoding: 'utf8', maxBuffer: 1e8 }); if (r.error) { console.error('inty did not start: ' + r.error.message); process.exit(2); }
  if (r.status) { bad++; console.log('FAIL', name + '\n' + (r.stderr + r.stdout).replaceAll(dir, 'js')); } else console.log('ok  ', name);
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
