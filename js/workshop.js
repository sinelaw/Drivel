/* The spectator workshop: a room of its own, opened from the track section of the menu, where the player sets the proportions of the spectators and the two poses each movement goes between.
   What is made here is kept in the browser, only where it differs from the usual, and the crowd at the track gets it when the workshop closes. */
(function () {
  const { sin, cos, tan, PI, min, max, round, abs } = Math, { $ } = Menu, { FEATURES, ANGLES, MOVES, NB, WIDE } = Figure, RAD = PI / 180;
  const SHIRTS = [[.03, .10, .38], [.50, .035, .03], [.62, .40, .04], [.72, .70, .66], [.03, .22, .10], [.16, .42, .62]];
  const PARTS = { arms: ['armL', 'armR'], body: ['body'], legs: ['legL', 'legR'] };
  /* mine: { people: { m1: { neck: 104 } }, moves: { clap: { a: { 'armL.raise': 40 }, b: {}, w: 1.2 } } } */
  const kept = loadKept('crowd', {}), whole = o => o && typeof o === 'object' ? o : {}, mine = { people: whole(whole(kept).people), moves: whole(whole(kept).moves) };
  for (const k of Object.keys(mine.moves)) { const m = whole(mine.moves[k]); if (MOVES[k]) mine.moves[k] = { a: whole(m.a), b: whole(m.b), w: Number.isFinite(m.w) ? min(2, max(.3, m.w)) : 1 }; else delete mine.moves[k]; }
  for (const k of Object.keys(mine.people)) { const p = whole(mine.people[k]), q = {}; for (const f of FEATURES) if (Number.isFinite(p[f.id])) q[f.id] = min(f.hi, max(f.lo, p[f.id])); mine.people[k] = q; }

  const at = { who: 0, move: 'cheer', end: 'a', part: 'arms', tab: 'body', play: true, alike: true, every: false, yaw: .45 };
  let D = null, stage = null, live = false, dirty = false, after = () => { }, from = null;

  /* ---- the room: one person on a round floor ---- */
  function build() {
    const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(22, 1, .1, 40), raw = Uint8Array.from(atob(D.geo), c => c.charCodeAt(0)).buffer;
    renderer.setPixelRatio(min(2, devicePixelRatio || 1)); renderer.setClearColor(0, 0); const im = new Image(), map = new THREE.Texture(im); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; im.onload = () => { map.needsUpdate = true; }; im.src = D.map;
    const B = new Float32Array(NB * 8), bones = new THREE.DataTexture(B, WIDE, 1, THREE.RGBAFormat, THREE.FloatType), shirt = new THREE.Vector3(), eye = new THREE.Vector3();
    const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, bones: { value: bones }, vT: { value: shirt }, eye: { value: eye } }, side: THREE.DoubleSide, vertexShader: Figure.SKIN + 'varying vec3 vN,vP;varying vec2 vU;void main(){vec3 p,n;rigged(p,n);vN=n;vP=p;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: `uniform sampler2D map;uniform vec3 vT,eye;varying vec3 vN,vP;varying vec2 vU;void main(){vec4 t=texture2D(map,vU);if(t.a<.45)discard;${Figure.CLOTH}vec3 N=normalize(vN),V=normalize(eye-vP),s=normalize(vec3(-V.z,0.,V.x)),K=normalize(V+vec3(0.,.9,0.)-s*.9),F=normalize(V+s*1.2);float k=max(dot(N,K),0.),f=max(dot(N,F),0.),r=pow(1.-abs(dot(N,V)),3.);gl_FragColor=vec4(al*(vec3(1.25,1.16,1.02)*k+vec3(.26,.30,.36)*f+vec3(.30,.32,.33)+.12*N.y+vec3(.35)*r*max(N.y+.4,0.)),1.);\n#include <colorspace_fragment>\n}` });
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(.62, .64, .04, 64), new THREE.MeshBasicMaterial({ color: 0x31463c })), rim = new THREE.Mesh(new THREE.TorusGeometry(.62, .006, 6, 96), new THREE.MeshBasicMaterial({ color: 0xc6cac4 })), shade = new THREE.Mesh(new THREE.CircleGeometry(.36, 40), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3, depthWrite: false })), stool = new THREE.Mesh(new THREE.BoxGeometry(.46, 1, .40), new THREE.MeshBasicMaterial({ color: 0x20322a }));
    floor.position.y = -.021; rim.rotation.x = shade.rotation.x = -PI / 2; shade.position.y = .002; scene.add(floor, rim, shade, stool);
    const st = { renderer, scene, camera, B, bones, shirt, eye, mat, map, raw, stool, body: null, fig: null, mesh: null, id: '', w: 0, h: 0, frame: 0, beat: 0, last: 0 }; canvas.addEventListener('webglcontextlost', () => { if (stage === st) close(); }); $('cstage').append(canvas); return st;
  }
  const person = () => D.people[at.who];
  /* the body on the floor, as its sliders stand */
  function dress() {
    const s = stage, c = person(); if (!s) { $('cwho').textContent = c.sex === 'm' ? 'Man' : 'Woman'; return; }
    if (s.id !== c.id) { if (s.mesh) { s.scene.remove(s.mesh); s.mesh.geometry.dispose(); } s.id = c.id; s.body = Figure.unpack(D, s.raw, c); const g = Figure.geometry(s.body); g.setAttribute('slot', new THREE.InstancedBufferAttribute(new Float32Array(1), 1)); g.instanceCount = 1; s.mesh = new THREE.Mesh(g, s.mat); s.mesh.frustumCulled = false; s.scene.add(s.mesh); s.shirt.fromArray(SHIRTS[at.who % SHIRTS.length]); }
    s.fig = Figure.shape(c, s.body, mine.people[c.id] || {}); const p = s.mesh.geometry.attributes.position; p.array.set(s.fig.P); p.needsUpdate = true;
    $('cwho').textContent = `${c.sex === 'm' ? 'Man' : 'Woman'} ${D.people.filter((q, i) => q.sex === c.sex && i <= at.who).length}, ${s.fig.H.toFixed(2)} m`;
  }
  function draw(t) {
    const s = stage; if (!live || !s) return; s.frame = requestAnimationFrame(draw); const dt = min(.05, (t - s.last) / 1000); s.last = t; if (!s.fig) return;
    const c = $('cstage'), w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; if (s.w !== w || s.h !== h) { s.w = w; s.h = h; s.renderer.setSize(w, h, false); s.camera.aspect = w / h; s.camera.updateProjectionMatrix(); }
    const move = Figure.act(at.move, mine.moves[at.move]); s.beat += dt * move.w; const k = at.play ? .5 - .5 * cos(s.beat) : at.end === 'a' ? 0 : 1, put = Figure.rig(s.fig, move, k, [0, 0], s.B, 0); s.bones.needsUpdate = true;
    s.stool.visible = move.sit; if (move.sit) { const hip = put(0, s.fig.J[0]), top = max(.1, hip[1] - .075 * s.fig.H); s.stool.scale.y = top; s.stool.position.set(0, top / 2, hip[2] - .02); }
    const wide = 3.0, d = wide / 2 / tan(11 * RAD) * max(1, 1.5 / wide / s.camera.aspect); s.camera.position.set(sin(at.yaw) * d, 1.40, cos(at.yaw) * d); s.camera.lookAt(0, 1.02, 0); s.eye.copy(s.camera.position); s.renderer.render(s.scene, s.camera);
  }

  /* ---- the sliders ---- */
  const slider = (id, name, lo, hi, usual) => `<label class="slide" for="c-${id}">${name}<output id="c-${id}-v"></output><input type="range" id="c-${id}" data-id="${id}" min="${lo}" max="${hi}" step="1" style="--u:${(usual - lo) / (hi - lo)}"></label>`;
  const say = (id, v, text) => { const r = $('c-' + id); r.value = `${v}`; r.style.setProperty('--f', `${(v - +r.min) / (+r.max - +r.min)}`); r.setAttribute('aria-valuetext', $(`c-${id}-v`).textContent = text); };
  const shares = c => FEATURES.filter(f => !f.sex || f.sex === c.sex);
  const same = () => at.every ? D.people.filter(p => p.sex === person().sex) : [person()];
  function showBody(anew) {
    const c = person(), m = mine.people[c.id] || {}; if (anew) $('cshares').innerHTML = shares(c).map(f => slider(f.id, f.name, f.lo, f.hi, 100)).join(''); for (const f of shares(c)) { const v = m[f.id] ?? 100; say(f.id, v, `${v}%`); }
    $('cevery').textContent = c.sex === 'm' ? 'Change all the men together' : 'Change all the women together'; $('cusual').disabled = !same().some(p => Object.keys(mine.people[p.id] || {}).length);
  }
  /* the angles of the open pose that mean something: hands that hold on to something find their own way there */
  const usualOf = () => { const q = Figure.act(at.move, null); return at.end === 'a' ? q.a : q.b; };
  const held = id => MOVES[at.move].touch && /\.(palm|wrist)$/.test(id) || /^(hips|lap|knees)$/.test(MOVES[at.move].touch) && /\.bend$/.test(id);
  const rows = () => { const parts = PARTS[at.part]; return ANGLES.map((q, i) => ({ ...q, i })).filter(q => (at.alike ? parts[0] === q.part : parts.includes(q.part)) && !held(q.id)); };
  const slug = id => id.replace('.', '-');
  const even = () => { const { a, b } = Figure.act(at.move, mine.moves[at.move]), P = PARTS[at.part]; return P.length < 2 || [a, b].every(v => ANGLES.every((q, i) => q.part !== P[0] || v[i] === v[ANGLES.findIndex(r => r.id === q.id.replace(P[0], P[1]))])); };
  function showPose(anew) {
    const R = rows(), usual = usualOf(), q = Figure.act(at.move, mine.moves[at.move]), now = at.end === 'a' ? q.a : q.b, two = !at.alike && PARTS[at.part].length > 1;
    if (anew) { let part = ''; $('cangles').innerHTML = R.map(r => { const head = two && r.part !== part ? `<h3>${/L$/.test(r.part) ? 'Left' : 'Right'} ${at.part === 'arms' ? 'arm' : 'leg'}</h3>` : ''; part = r.part; return head + slider(slug(r.id), r.name, r.lo, r.hi, usual[r.i]); }).join(''); }
    for (const r of R) say(slug(r.id), now[r.i], `${round(now[r.i])}°`); const w = round((mine.moves[at.move]?.w ?? 1) * 100); say('speed', w, `${w}%`);
    $('calike-row').hidden = PARTS[at.part].length < 2; $('calike').checked = at.alike; $('cplay').checked = at.play; $('cend-' + at.end).checked = $('cpart-' + at.part).checked = $('cmove-' + at.move).checked = true; $('cback').disabled = !mine.moves[at.move];
  }
  const changed = () => { dirty = true; };
  const write = () => { for (const k of Object.keys(mine.people)) if (!Object.keys(mine.people[k]).length) delete mine.people[k]; for (const k of Object.keys(mine.moves)) { const m = mine.moves[k]; if (!Object.keys(m.a).length && !Object.keys(m.b).length && m.w === 1) delete mine.moves[k]; } saveKept('crowd', mine); };

  function wire() {
    const plate = (group, id, name) => `<label class="plate"><input type="radio" name="${group}" id="${group}-${id}" value="${id}"><b>${name}</b></label>`;
    $('cmoves').innerHTML = Object.entries(MOVES).map(([k, m]) => plate('cmove', k, m.name)).join(''); $('cends').innerHTML = plate('cend', 'a', 'From') + plate('cend', 'b', 'To'); $('cparts').innerHTML = plate('cpart', 'arms', 'Arms') + plate('cpart', 'body', 'Body') + plate('cpart', 'legs', 'Legs'); $('cpace').innerHTML = slider('speed', 'Speed', 30, 200, 100);
    $('cshares').addEventListener('input', e => { const id = e.target.dataset.id, v = +e.target.value; for (const p of same()) { const m = mine.people[p.id] ||= {}; if (v === 100) delete m[id]; else m[id] = v; } changed(); dress(); showBody(false); });
    $('cangles').addEventListener('input', e => {
      const id = e.target.dataset.id.replace('-', '.'), v = +e.target.value, usual = usualOf(), m = mine.moves[at.move] ||= { a: {}, b: {}, w: 1 }, P = PARTS[at.part], ids = at.alike && P.length > 1 ? [id, id.replace(P[0], P[1])] : [id];
      for (const k of ids) { if (v === usual[ANGLES.findIndex(q => q.id === k)]) delete m[at.end][k]; else m[at.end][k] = v; } at.play = false; changed(); showPose(false);
    });
    $('cpace').addEventListener('input', e => { (mine.moves[at.move] ||= { a: {}, b: {}, w: 1 }).w = +e.target.value / 100; at.play = true; changed(); showPose(false); });
    for (const id of ['cshares', 'cangles', 'cpace']) $(id).addEventListener('change', write);
    $('cmoves').addEventListener('change', e => { at.move = e.target.value; at.play = true; at.alike = even(); showPose(true); }); $('cends').addEventListener('change', e => { at.end = e.target.value; at.play = false; showPose(true); }); $('cparts').addEventListener('change', e => { at.part = e.target.value; at.alike = even(); showPose(true); });
    $('calike').addEventListener('change', e => { at.alike = e.target.checked; showPose(true); }); $('cplay').addEventListener('change', e => { at.play = e.target.checked; }); $('ceveryone').addEventListener('change', e => { at.every = e.target.checked; showBody(false); });
    const step = n => { at.who = (at.who + n + D.people.length) % D.people.length; dress(); showBody(true); }; $('cprev').onclick = () => step(-1); $('cnext').onclick = () => step(1);
    $('cusual').onclick = () => { for (const p of same()) delete mine.people[p.id]; changed(); write(); dress(); showBody(false); }; $('cback').onclick = () => { delete mine.moves[at.move]; at.alike = even(); changed(); write(); showPose(true); };
    $('ctabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) tab(b.dataset.tab); }); $('cdone').onclick = close;
    $('crowd').addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
    const c = $('cstage'); let x = 0, finger = -1; c.addEventListener('pointerdown', e => { finger = e.pointerId; x = e.clientX; c.setPointerCapture(finger); }); c.addEventListener('pointermove', e => { if (e.pointerId !== finger) return; at.yaw -= (e.clientX - x) * .011; x = e.clientX; }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { finger = -1; });
    c.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') at.yaw += .2; else if (e.key === 'ArrowRight') at.yaw -= .2; else return; e.preventDefault(); });
    addEventListener('keydown', e => { if (live && e.key === 'Escape') close(); });
  }
  const tab = k => { at.tab = k; for (const b of $('ctabs').children) if (b.dataset.tab === k) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); $('cbody').hidden = k !== 'body'; $('cmove').hidden = k !== 'move'; $('cpanel').scrollTop = 0; };

  let wired = false;
  /* done(changed) is called when the player leaves it */
  async function open(done) {
    if (live) return; const d = await People.data(); if (!d || live) return done(false); D = d; live = true; dirty = false; after = done; from = document.activeElement;
    if (!wired) { wired = true; wire(); } $('crowd').hidden = false; $('cnote').hidden = true; $('menu').inert = true;
    try { stage = build(); } catch (e) { stage = null; $('cnote').hidden = false; } dress(); tab(at.tab); at.alike = even(); showBody(true); showPose(true); $('cdone').focus(); const s = stage; if (s) { s.last = performance.now(); s.frame = requestAnimationFrame(draw); }
  }
  function close() {
    if (!live) return; live = false; write(); const s = stage; stage = null; if (s) { cancelAnimationFrame(s.frame); if (s.mesh) s.mesh.geometry.dispose(); s.renderer.dispose(); s.map.dispose(); s.renderer.forceContextLoss(); s.renderer.domElement.remove(); }
    $('crowd').hidden = true; $('menu').inert = false; if (from) from.focus(); after(dirty);
  }
  const Workshop = { open, close, mine, at, get on() { return live; }, refresh() { dress(); showBody(true); showPose(true); } };
  window.Workshop = Workshop;
})();
