/* A studio for the spectators: draws them in any movement, tries other proportions and poses beside the present ones, and writes the changes into js/figure.js. Not part of the game.
   node tools/people/studio.js --help */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), root = path.join(__dirname, '../..'), SOURCE = path.join(root, 'js/figure.js'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const HELP = `node tools/people/studio.js [options]

Who and what
  --who m1,f2      men, women, all, or ids (default: all twelve)
  --move clap      movements, or all (default: stand)
  --at 0,1         moments between a movement's two poses, a at 0 and b at 1 (default: 0)
  --yaw 0,45       sides to look from, in degrees. 180 is from behind (default: 25)
  --view full      full, top (head to hips), head or feet
  --shade 3        the colour of their suits and dresses, 0 to 11 (default: one each)
  --plain          grey bodies, to judge the shape without the clothes
  --out file.png   the picture (default: shots/spectators.png)

Changes to try. The picture then shows now, changed, and one laid over the other
  --set shoulders=90,upper=115     proportions of everyone in --who, in % of the body as modelled
  --pose a.armL.raise=60,b.arm.bend=20
                   angles of the movement in --move, in degrees, in pose a or b. arm and leg mean both sides
  --speed 9        how fast the movement in --move goes
  --save           also write the changes into js/figure.js

  --list           the proportions, angles and movements there are, with their limits and present values
`;
const load = source => { const w = {}; new Function('window', source)(w); return w.Figure; };
const stop = t => { console.error(t); process.exit(1); };

/* ---- what was asked for ---- */
const FLAGS = ['help', 'list', 'plain', 'save'], WORDS = ['who', 'move', 'at', 'yaw', 'view', 'out', 'set', 'pose', 'speed', 'shade'], ask = {};
for (let v = process.argv.slice(2), i = 0; i < v.length; i++) { const k = v[i].replace(/^--/, ''); if (!v[i].startsWith('--') || ![...FLAGS, ...WORDS].includes(k)) stop(`${v[i]} is not an option. See --help`); if (FLAGS.includes(k)) ask[k] = true; else if (v[++i] === undefined) stop(`--${k} needs a value`); else ask[k] = v[i]; }
if (ask.help) { console.log(HELP); process.exit(); }
const F = load(read('js/figure.js')), D = new Function(`const window = {}; ${read('js/peopledata.js')}; return window.PeopleData || PeopleData;`)(), split = t => t.split(',').map(s => s.trim()).filter(Boolean);
const number = (t, what) => { const v = +t; if (t.trim() === '' || !Number.isFinite(v)) stop(`${what} needs a number, not "${t}"`); return v; }, pairs = t => split(t).map(s => { const m = s.match(/^([^=]+)=(.*)$/); return m ? [m[1], number(m[2], m[1])] : stop(`"${s}" should be name=number`); }), within = (v, q, what) => { if (v < q.lo || v > q.hi) stop(`${what} goes from ${q.lo} to ${q.hi}, not ${v}`); };
const crowd = !ask.who || ask.who === 'all' ? D.people : /^(men|women)$/.test(ask.who) ? D.people.filter(p => p.sex === ask.who[0].replace('w', 'f')) : split(ask.who).map(id => D.people.find(p => p.id === id) || stop(`nobody is called ${id}. There are ${D.people.map(p => p.id).join(', ')}`));
const moves = !ask.move ? ['stand'] : ask.move === 'all' ? Object.keys(F.MOVES) : split(ask.move); for (const k of moves) if (!F.MOVES[k]) stop(`there is no movement ${k}. There are ${Object.keys(F.MOVES).join(', ')}`);

if (ask.list) {
  console.log('Proportions, in %:'); console.table(Object.fromEntries(F.FEATURES.map(f => [f.id, { from: f.lo, to: f.hi, ...Object.fromEntries(D.people.map(p => [p.id, f.sex && f.sex !== p.sex ? '' : F.TUNED[p.id]?.[f.id] ?? 100])) }])));
  for (const k of ask.move ? moves : Object.keys(F.MOVES)) { const m = F.MOVES[k], q = F.act(k); console.log(`${k}: ${m.name}, speed ${m.w}${m.touch ? `, hands kept on: ${m.touch}` : ''}`); if (ask.move) console.table(Object.fromEntries(F.ANGLES.map((r, i) => [r.id, { what: r.name, from: r.lo, to: r.hi, a: q.a[i], b: q.b[i] }]))); }
  if (!ask.move) console.log('Add --move to see the angles of one.'); process.exit();
}

/* ---- the changes ---- */
const share = {}, trial = { a: {}, b: {} };
for (const [id, v] of pairs(ask.set || '')) { const f = F.FEATURES.find(q => q.id === id) || stop(`there is no proportion ${id}. There are ${F.FEATURES.map(q => q.id).join(', ')}`); within(v, f, id); const odd = crowd.find(p => f.sex && f.sex !== p.sex); if (odd) stop(`${id} is only for ${f.sex === 'm' ? 'men' : 'women'}, and ${odd.id} is in --who`); share[id] = v; }
if ((ask.pose || ask.speed) && (moves.length !== 1 || !ask.move)) stop('--pose and --speed change one movement: name it with --move');
for (const [name, v] of pairs(ask.pose || '')) { const m = name.match(/^([ab])\.(arm|leg|armL|armR|legL|legR|body)\.(\w+)$/) || stop(`"${name}" should look like a.armL.raise`), ids = (/^(arm|leg)$/.test(m[2]) ? [m[2] + 'L', m[2] + 'R'] : [m[2]]).map(p => `${p}.${m[3]}`); for (const id of ids) { const q = F.ANGLES.find(r => r.id === id) || stop(`there is no angle ${id}. There are ${F.ANGLES.map(r => r.id).join(', ')}`); within(v, q, id); trial[m[1]][id] = v; } }
const shade = ask.shade ? number(ask.shade, '--shade') : -1; if (ask.shade && ![...F.SHADES.m.keys()].includes(shade)) stop('--shade is a whole number from 0 to 11');
const speed = ask.speed ? number(ask.speed, '--speed') : 0; if (ask.speed && speed <= 0) stop('--speed has to be above 0');
const reshaped = Object.keys(share).length > 0, reposed = Object.keys(trial.a).length + Object.keys(trial.b).length > 0; if (ask.save && !reshaped && !reposed && !speed) stop('there is nothing to save: use --set, --pose or --speed');

/* ---- writing them down ---- */
const wordy = o => { const t = Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'object' ? wordy(v) : v}`).join(', '); return t ? `{ ${t} }` : '{}'; };
/* a pose as figure.js writes it: only what differs from a body at rest, and the right side only where it differs from the left */
const written = angles => { const part = p => Object.fromEntries(F.ANGLES.map((q, i) => [q, angles[i]]).filter(([q, v]) => q.part === p && v !== q.d).map(([q, v]) => [q.id.split('.')[1], v])), o = {}, body = part('body'); if (Object.keys(body).length) o.body = body; for (const k of ['arm', 'leg']) { const l = part(k + 'L'), r = part(k + 'R'); if (Object.keys(l).length) o[k] = l; if (wordy(l) !== wordy(r)) o[k + 'R'] = r; } return wordy(o); };
function save() {
  let s = fs.readFileSync(SOURCE, 'utf8'); const swap = (what, re, by) => { if (!re.test(s)) stop(`${what} is not where it was in js/figure.js: change it by hand`); s = s.replace(re, by); }, want = {};
  if (reshaped) for (const c of crowd) { const now = { ...F.TUNED[c.id], ...share }; for (const k in now) if (now[k] === 100) delete now[k]; want[c.id] = now; swap(c.id, new RegExp(`^(    ${c.id}: )\\{[^}]*\\}`, 'm'), (_, head) => head + wordy(now)); }
  const k = moves[0], goal = F.act(k, trial); if (reposed) swap(k, new RegExp(`^(    ${k}: \\{.*?gap: \\[[^\\]]*\\], )a: .*( \\},?)$`, 'm'), (_, head, tail) => `${head}a: ${written(goal.a)}, b: ${written(goal.b)}${tail}`);
  if (speed) swap(k, new RegExp(`^(    ${k}: \\{.*? w: )[\\d.]+`, 'm'), (_, head) => head + speed);
  /* read it back before it replaces the file */
  const G = load(s), got = G.act(k), same = (a, b) => JSON.stringify(a) === JSON.stringify(b); for (const id in want) if (!same(G.TUNED[id], want[id])) stop(`${id} did not come out right: nothing was saved`); if (!same([got.a, got.b], [goal.a, goal.b]) || got.w !== (speed || goal.w)) stop(`${k} did not come out right: nothing was saved`);
  fs.writeFileSync(SOURCE, s); execFileSync('node', [path.join(root, 'tools/sizes.js')]); console.log('Saved in js/figure.js. Check it with: node test/people.js');
}

/* ---- the picture ---- */
async function draw() {
  const at = split(ask.at || '0').map(t => number(t, '--at')), yaw = split(ask.yaw || '25').map(t => number(t, '--yaw')), VIEW = { full: [1.10, 2.5, 230, 400], top: [1.40, 1.15, 330, 380], head: [1.63, .5, 330, 330], feet: [.20, .55, 330, 330] }[ask.view || 'full'] || stop('--view is full, top, head or feet'); for (const t of at) if (t < 0 || t > 1) stop('--at goes from 0 to 1');
  const cells = crowd.flatMap(c => moves.flatMap(move => at.flatMap(t => yaw.map(y => ({ who: c.id, move, t, yaw: y, say: [c.id, move, at.length > 1 && `at ${t}`, yaw.length > 1 && `${y}°`].filter(Boolean).join(' ') }))))); if (cells.length > 60) stop(`that is ${cells.length} pictures, and 60 is the most: ask for fewer people, movements, moments or sides`);
  const [mid, tall, cw, ch] = VIEW, cols = Math.min(cells.length, Math.max(4, Math.floor(1840 / cw))), out = path.resolve(ask.out || path.join(root, 'shots/spectators.png')), browser = await require('playwright').chromium.launch();
  try {
    const page = await browser.newPage(), wrong = []; page.on('pageerror', e => wrong.push(e.message)); page.on('console', m => { if (m.type() === 'error') wrong.push(m.text()); }); await page.setContent('<canvas id="sheet"></canvas>'); for (const f of ['lib/three.min.js', 'js/figure.js', 'js/peopledata.js']) await page.addScriptTag({ path: path.join(root, f) });
    const png = await page.evaluate(async ({ cells, cols, cw, ch, mid, tall, plain, share, trial, both, shade }) => {
      const D = PeopleData, F = Figure, raw = Uint8Array.from(atob(D.geo), c => c.charCodeAt(0)).buffer, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(cw, ch, false); const im = new Image(); im.src = D.map; await im.decode(); const map = new THREE.Texture(im); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true;
      const B = new Float32Array(F.NB * 8), bones = new THREE.DataTexture(B, F.WIDE, 1, THREE.RGBAFormat, THREE.FloatType), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, cw / ch, .1, 50), bg = [225, 229, 232]; r.setClearColor(0, 0);
      const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, bones: { value: bones }, plain: { value: plain ? 1 : 0 }, vT: { value: new THREE.Vector3() } }, side: THREE.DoubleSide, vertexShader: F.SKIN + 'varying vec3 vN;varying vec2 vU;void main(){vec3 p,n;rigged(p,n);vN=n;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
        fragmentShader: `uniform sampler2D map;uniform float plain;uniform vec3 vT;varying vec3 vN;varying vec2 vU;void main(){vec4 t=texture2D(map,vU);if(t.a<.45)discard;${F.CLOTH}al=mix(al,vec3(.45),plain);vec3 N=normalize(vN),e=cameraPosition*vec3(1.,0.,1.),L=normalize(e+vec3(0.,2.5,0.)+cross(vec3(0.,1.,0.),e)*.9);gl_FragColor=vec4(al*(max(dot(N,L),0.)*1.5+.35+.2*N.y),1.);\n#include <colorspace_fragment>\n}` });
      const lab = 26, rows = Math.ceil(cells.length / cols), names = both ? ['Now', 'Changed', 'Overlay: red only now, blue only changed'] : [''], head = both ? 30 : 0, part = head + rows * (ch + lab), sheet = document.getElementById('sheet'); sheet.width = Math.max(cols * cw, both ? 460 : 0); sheet.height = part * names.length; const g = sheet.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, sheet.width, sheet.height); g.fillStyle = '#1b1b1b'; g.font = '20px sans-serif'; names.forEach((t, i) => g.fillText(t, 8, i * part + 22)); g.font = '15px sans-serif';
      const pad = document.createElement('canvas'); pad.width = cw; pad.height = ch; const pg = pad.getContext('2d', { willReadFrequently: true }), shoot = (q, changed) => {
        const c = D.people.find(p => p.id === q.who), L = F.SHADES[c.sex]; mat.uniforms.vT.value.fromArray(L[shade < 0 ? D.people.indexOf(c) % L.length : shade]); const body = F.unpack(D, raw, c), fig = F.shape(c, body, changed ? share : {}), geo = F.geometry(body); geo.attributes.position.array.set(fig.P); geo.instanceCount = 1; geo.setAttribute('slot', new THREE.InstancedBufferAttribute(new Float32Array(1), 1)); F.rig(fig, F.act(q.move, changed ? trial : null), q.t, [0, 0], B, 0); bones.needsUpdate = true;
        const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; scene.add(m); const y = q.yaw * Math.PI / 180, d = tall / 2 / Math.tan(Math.PI / 18), s = fig.H / 1.75, k = tall < 2 ? s : 1, sat = F.MOVES[q.move].sit && tall < 2 ? .42 * s : 0; camera.position.set(Math.sin(y) * d, mid * k - sat, Math.cos(y) * d); camera.lookAt(0, mid * k - sat, 0); r.render(scene, camera); scene.remove(m); geo.dispose(); pg.clearRect(0, 0, cw, ch); pg.drawImage(r.domElement, 0, 0); return pg.getImageData(0, 0, cw, ch);
      };
      cells.forEach((q, n) => {
        const X = n % cols * cw, Y = head + Math.floor(n / cols) * (ch + lab), put = (px, i) => { for (let o = 0; o < px.data.length; o += 4) { const a = px.data[o + 3] / 255; for (let k = 0; k < 3; k++) px.data[o + k] = px.data[o + k] * a + bg[k] * (1 - a); px.data[o + 3] = 255; } g.putImageData(px, X, i * part + Y); g.fillStyle = '#1b1b1b'; g.fillText(q.say, X + 8, i * part + Y + ch + 18); };
        const now = shoot(q, false); if (!both) { put(now, 0); return; } const then = shoot(q, true), over = pg.createImageData(cw, ch); for (let o = 0; o < over.data.length; o += 4) { const a = now.data[o + 3] > 127, b = then.data[o + 3] > 127; over.data.set(a && b ? [190, 197, 201, 255] : a ? [222, 84, 66, 255] : b ? [44, 120, 214, 255] : [...bg, 255], o); } put(now, 0); put(then, 1); put(over, 2);
      }); return sheet.toDataURL('image/png');
    }, { cells, cols, cw, ch, mid, tall, plain: !!ask.plain, share, trial, both: reshaped || reposed, shade });
    if (wrong.length) stop(`the picture went wrong: ${wrong[0]}`); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.from(png.split(',')[1], 'base64')); console.log(`Picture: ${out}`);
  } finally { await browser.close(); }
}
draw().then(() => { if (ask.save) save(); }).catch(e => stop(e.message));
