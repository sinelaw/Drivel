/* Checks types with inty (https://github.com/sinelaw/inty). node tools/types.js [file...]   Without files it checks the ones that are known to pass.
   Needs the inty program: built with  cargo build --release -p inty-cli  and on the path, or named in the variable INTY.
   What the files use of three.js is described in tools/types/three.d.js.
   inty reads modules, and the game's files are plain scripts that hang what they offer on the window. So it gets a copy of each file with the wrapping function
   taken off and the hand-over turned into an export. Every line keeps its number. Nothing in js/ is changed. The copies stay in the system's folder for
   temporary files, where the next run writes over them. */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const PASS = ['audio', 'drifter', 'rivals', 'roadgen', 'track', 'body', 'contact', 'cars', 'float', 'physics', 'hands', 'race', 'wear', 'sea', 'course', 'dial', 'cabin', 'engine', 'offroad', 'squeal', 'gurgle', 'rain', 'thunder', 'weather', 'sky', 'ground', 'people', 'trim', 'interior', 'carmodel', 'showroom', 'peopledata', 'grounddata', 'cardata', 'world', 'country', 'forest', 'nature', 'dive', 'menu', 'main', 'together'], names = process.argv.slice(2).map(f => path.basename(f, '.js')), list = names.length ? names : PASS;
const dir = path.join(os.tmpdir(), 'drivel-types'), done = new Set(), source = name => fs.readFileSync(path.join(__dirname, name === 'together' ? '.' : '../js', name + '.js'), 'utf8'); let bad = 0;
fs.mkdirSync(dir, { recursive: true });
/* The line that hands over:  root.X = X; if (typeof module !== 'undefined') module.exports = X;  or  window.X = X;  in a file that only a page uses */
const HAND = /^  (.*?)((?:(?:root|window)\.\w+ = \w+; ?)*)(?:if \(typeof module !== 'undefined'\) module\.exports = (?:(\w+)|\{ ([\w, ]+) \});)?$/, hung = t => [...t.matchAll(/\.(\w+) = (\w+);/g)];
/* Who hangs what on the window: by its name there, the file and what the file calls it */
const HUNG = new Map(), files = fs.readdirSync(path.join(__dirname, '../js')).map(f => path.basename(f, '.js'));
for (const file of files) for (const l of source(file).split('\n')) { const m = HAND.exec(l); if (m) for (const h of hung(m[2])) HUNG.set(h[1], { file, own: h[2] }); }
/* Writes the copy of a file, and of every file it needs: what it asks for with  root.X || require('./x.js'),  or finds on the window by its bare name, becomes an import on the line of the wrapping function. */
function copy(name) {
  if (done.has(name)) return; done.add(name); const wants = new Set(), given = new Set(), text = source(name), page = /^\(function \(\) \{$/m.test(text);
  const lines = text.split('\n').map(l => {
    if (/^\}\)\((typeof window .*)?\);$/.test(l)) return ''; const m = HAND.exec(l);
    if (m && (m[2] || m[3] || m[4])) {
      const news = new Set([...(m[3] || m[4] || '').split(', '), ...hung(m[2]).map(h => h[2])].filter(n => n && !given.has(n))); for (const n of news) given.add(n);
      return '  ' + m[1] + (news.size ? `export { ${[...news].join(', ')} };` : '');
    }
    return l.replace(/\(?root\.\w+ \|\| require\('\.\.?\/(?:js\/)?(\w+)\.js'\)\)?/g, (_, n) => { wants.add(n); return '$' + n; });
  }); for (const m of text.matchAll(/import type \{.*?\} from "\.\/(\w+)\.js"/g)) copy(m[1]);
  const from = n => { copy(n); const m = /module\.exports = (\w+);/.exec(source(n)); return m ? `import { ${m[1]} as $${n} } from './${n}.js';` : `import * as $${n} from './${n}.js';`; };
  const bare = ([n, h]) => { copy(h.file); return `import { ${h.own === n ? n : h.own + ' as ' + n} } from './${h.file}.js';`; }, used = ([n, h]) => h.file !== name && new RegExp('(?<![\\w.])' + n + '\\b(?=[.();[])').test(text);
  const top = lines.findIndex(l => /^\((function \((root)?\)|root =>) \{$/.test(l)); if (top >= 0) lines[top] = [...[...wants].map(from), ...(page ? [...HUNG].filter(used).map(bare) : [])].join(' ');
  if (!given.size && name !== 'main') console.log(`${name}: this file hands over what it offers in a way this script does not know yet`);
  fs.writeFileSync(path.join(dir, name + '.js'), lines.join('\n'));
}
/* a file and all that it brings along */
const reach = (name, all = new Set()) => { if (!all.has(name)) { all.add(name); for (const m of fs.readFileSync(path.join(dir, name + '.js'), 'utf8').matchAll(/ from '\.\/(\w+)\.js'/g)) reach(m[1], all); } return all; };
for (const name of list) {
  copy(name); const f = path.join(dir, name + '.js'), sound = [...reach(name)].some(n => /registerProcessor/.test(source(n))) ? ['--lib', 'builtin:audioworklet'] : [];
  const r = spawnSync(process.env.INTY || 'inty', ['--no-color', '--lib', path.join(__dirname, 'types/three.d.js'), '--lib', path.join(__dirname, 'types/page.d.js'), ...sound, f], { encoding: 'utf8', maxBuffer: 1e8 }); if (r.error) { console.error('inty did not start: ' + r.error.message); process.exit(2); }
  if (r.status) { bad++; console.log('FAIL', name + '\n' + (r.stderr + r.stdout).replaceAll(dir, 'js')); } else console.log('ok  ', name);
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
