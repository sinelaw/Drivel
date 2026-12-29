/* Checks types with inty (https://github.com/sinelaw/inty). node tools/types.js [file...]   Without files it checks the ones that are known to pass.
   Needs the inty program: built with  cargo build --release -p inty-cli  and on the path, or named in the variable INTY.
   inty reads modules, and the game's files are plain scripts that hang what they offer on the window. So it gets a copy of each file with the wrapping function
   taken off and the hand-over turned into an export. Every line keeps its number. Nothing in js/ is changed. */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const PASS = ['body', 'contact', 'cars'], names = process.argv.slice(2).map(f => path.basename(f, '.js')), list = names.length ? names : PASS;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'types-')); let bad = 0;
for (const name of list) {
  const lines = fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8').split('\n').map(l => /^\(function \(root\) \{$/.test(l) || /^\}\)\(typeof window .*\);$/.test(l) || /^  root\.\w+ = \w+;$/.test(l) ? ''
    : l.replace(/^  (?:root\.\w+ = \w+; )?if \(typeof module !== 'undefined'\) module\.exports = (?:(\w+)|\{ ([\w, ]+) \});$/, (_, one, many) => `export { ${one || many} };`));
  const f = path.join(dir, name + '.js'); fs.writeFileSync(f, lines.join('\n'));
  if (!lines.some(l => l.startsWith('export {'))) console.log(`${name}: this file hands over what it offers in a way this script does not know yet`);
  const r = spawnSync(process.env.INTY || 'inty', ['--no-color', f], { encoding: 'utf8', maxBuffer: 1e8 }); if (r.error) { console.error('inty did not start: ' + r.error.message); fs.rmSync(dir, { recursive: true }); process.exit(2); }
  if (r.status) { bad++; console.log('FAIL', name + '\n' + (r.stderr + r.stdout).replaceAll(dir, 'js')); } else console.log('ok  ', name);
}
fs.rmSync(dir, { recursive: true }); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
