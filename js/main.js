/* Game loop, input, cameras and display. The physics runs in 1 ms steps, whatever the frame rate. */
(function () {
/* The game, from the moment there is a renderer to draw with. The first track, its scenery and the car come before all else, so from here on they are always there; what may be missing starts out as none(). */
function play(renderer) {
  const { sin, cos, PI, min, max, abs, atan, atan2, hypot, floor, sqrt, sign, exp } = Math, clamp = Phys.clamp, C = Dial.col, { $, coarse, low, opt, hands, hex, carOf, designs, designOf, specOf, keepDesign, flags, setLevel, drives, showDrives, showPicks, showSpec, syncMenu } = Menu;
  /** function none<a>() => a | Null */
  const none = () => null;
  /** function some<a>(x: a) => a | Null */
  const some = x => x;
  const pen = c => { const g = c.getContext('2d'); if (!g) throw new Error('no canvas to draw on'); return g; };
  const camera = new THREE.PerspectiveCamera(50, 1, 0.15, 9500), glare = new Nature.Glare(renderer, low), mirrors = new Interior.Mirrors(renderer, low), climate = Weather.climate(opt.weather), body = new Body();
  let mode = 'menu', pilot = false, acc = 0, orbit = 0.4, roar /*: Voices | Null */ = null, sound /*: Sound | Null */ = null;
  /* the car radio. It plays while the game runs and has its sound on */
  const radio = new Radio(); radio.small = opt.speaker; radio.volume = opt.volume / 100; let titled = '', titleT = 0;
  /* How much is drawn. 0 is everything; then glare goes, then mist and grass, then sharpness, a step at a time. The player picks it, or leaves it to smooth.js, whose choice is remembered for the next visit. */
  const full = min(devicePixelRatio || 1, low ? 1.5 : 2), lowest = 2 + Math.ceil(Math.log(0.75 / full) / Math.log(0.82)); let smooth = new Smooth(lowest, loadKept('level', 0) | 0), level = 0;
  /* Nobody tells how much graphics memory there is. But a device with no more than 2 GB in all has little, and one that took the graphics away, or cut the last visit off while the game was in sight, had too little.
     tight: on such a device Auto stays at the lowest, which is the same as picking Low. It needs the least memory, see Nature.lean. Picking Auto anew gives it another try. */
  const weak = (navigator.deviceMemory || 8) <= 2; let tight = weak || loadKept('tight', false) === true, seen = performance.now(); const wants = () => { const g = opt.gfx; return g === 'high' ? 0 : g === 'medium' ? max(1, min(3, lowest - 1)) : g === 'low' || tight ? lowest : smooth.level; };
  const squeeze = () => { if (opt.gfx !== 'auto' || tight) return; tight = true; saveKept('tight', true); };
  { /* a mark that is there while the game is in sight, and that a page takes away when it closes in good order. Each tab has its own, which outlives a crash of the page */
    const mark = on => { try { if (on) sessionStorage.setItem('drivel.on', '1'); else sessionStorage.removeItem('drivel.on'); } catch (e) { } }, was = (() => { try { return sessionStorage.getItem('drivel.on'); } catch (e) { return null; } })(); if (was) squeeze();
    const look = () => { if (!document.hidden) seen = performance.now(); mark(!document.hidden); }; look(); document.addEventListener('visibilitychange', look); addEventListener('pageshow', look); addEventListener('pagehide', () => mark(false)); }
  Nature.lean.set(wants() >= lowest);
  /* one circuit with its scenery, the marks and smoke on it, its weather, and what is under water */
  const newSeed = () => 1 + floor(Math.random() * 1e6);
  const lay = seed => {
    const T = Track.build(opt.track, seed, low), scene = new THREE.Scene(), world = T.endless ? Country.make(renderer, scene, T, low) : World.make(renderer, scene, T, low), marks = new World.Marks(world.W), puffs = new World.Puffs(world.W), things = world.things, debris = things ? some(new Debris(world.W, things.ground, puffs, low)) : null, sea = world.water, net = T.net, dive = sea && net ? some(new Dive(world, sea, net, T.O, scene, low)) : none();
    glare.lens.value.set(0, 0, 0, 1); climate.set(opt.weather, T, floor(Math.random() * 1e6)); world.sky.set(climate); return { T, scene, world, marks, puffs, debris, dive };
  };
  /* the chosen car. SHARP: pixels of the drawings on it. The other cars have half of that */
  const SHARP = low ? 1024 : 2048;
  const fetchCar = () => { const spec = carOf(), car = new Phys.Car(spec, T.ground), model = CarModel.build(spec, spec.look.colour, SHARP), water = world.water; car.sea = water ? { t: 0, level: (x, y, depth, t) => water.level(x, y, depth, t) } : null; car.things = world.things; world.W.add(model.group); return { car, model }; };
  /* the drive that was left on the endless roads, or null */
  const left = loadKept('journey', none()), again = left && left.seed && left.track === opt.track ? left : null;
  let { T, scene, world, marks, puffs, debris, dive } = lay(again ? again.seed : newSeed()), { car, model } = fetchCar();
  let people = none();
  /* easy mode: the walls that keep the player on the road (easy.js), and how they look (field.js) */
  let easy = new Easy(T, car), wall = new Field(world.W, world.U.time), helps = false;
  /* The other cars: how they drive is in rivals.js, and here is what they look like */
  let others = none(), views = [];
  /* The race, when one is chosen: its rules are in race.js, and what marks it on the open road in course.js */
  let race = none(), course = none(), sorted = 0, shownRace = '';
  /* the last minute of it, to turn back to. winding: it is running back, from one time to another and now at t. still: seconds that time stands still after that, to take in where you are. backing: the key is held */
  /** type Winding = { from: Number, to: Number, t: Number, speed: Number } */
  let tape = none(), winding /*: Winding | Null */ = null, still = 0, backing = false; const STEP = 2, HOLD = 0.4;
  const callOff = () => { endGuide(); const r = race, c = course; if (r) r.leave(); race = null; tape = null; still = 0; backing = false; if (winding) { winding = null; document.body.classList.remove('winding'); const S = sound; if (S) S.wind(0); } $('bback').hidden = true; if (c) Course.free(c); course = null; sheetAt = null; $('race').hidden = $('result').hidden = $('lights').hidden = true; };
  const setRace = () => {
    const field = others; callOff(); if (!opt.race || !field) return; if (T.endless) { T.locate(car.p[0], car.p[1], 11, L, car.p[2]); T.place(car, T.safe(L.s), 0); for (let i = 0; i < 300; i++) car.step(0.001); }
    if (pilot) field.player.driver = some(driver); const r = new Racing.Race(T, field, opt.race); race = r; tape = new Rewind.Tape(T, field, r, world.things); driver.v.length = T.endless ? 0 : driver.v.length; driver.find(false); const way = r.course, net = T.net; if (way && net) { const c = Course.build(T, net, r, way); course = c; world.W.add(c); } shownRace = ''; lap.valid = false; camInit = false; marks.last.fill(null);
  };
  const nth = n => `${n}${['', 'st', 'nd', 'rd'][n] || 'th'}`;
  /* the start signal, the player's place and the way still to go, and the table at the end */
  function raceTick(dt) {
    const r = race; if (!r) return; if (r.phase === 'grid') r.begin(); const n = r.tick(dt), S = sound;
    if (r.held || r.t < 1) { $('lights').hidden = false; [...$('lights').children].forEach((o, i) => { o.className = r.held ? (i < 6 - Math.ceil(-r.t) ? 'on' : '') : 'go'; }); } else $('lights').hidden = true;
    if (n && S && opt.sound && n !== 'home') S.beep(n === 'go'); if (n === 'go') { newLap(true); say('Go!', 1.2); } if (n === 'home') { say(r.place === 1 ? 'You win!' : `You finish ${nth(r.place)}`, 3); $('result').hidden = false; }
    if (r.me.off > 3 && r.phase === 'run' && msgT <= 0) say('Off the course. Go back to the flags, or press Reset', 2.5);
    if ((sorted -= dt) > 0 && !n) return; sorted = 0.25; const o = r.order(), k = o.indexOf(r.me), near = o[k ? k - 1 : 1], gap = abs(near.gone - r.me.gone) / max(5, (k ? r.me : near).e.car.speed);
    const text = r.phase === 'done' ? '' : `${r.course ? (r.left < 1000 && !opt.mph ? `${Math.ceil(r.left / 10) * 10} m` : km(r.left)) + ' to go' : `Lap ${r.lap} of ${r.laps}`}|${r.held ? '' : near.time !== null ? '' : k ? `${gap.toFixed(1)} s behind` : `${gap.toFixed(1)} s ahead`}`, all = `${k + 1}|${text}`;
    $('race').hidden = r.phase === 'done'; $('bback').hidden = r.phase !== 'run'; if (all !== shownRace) { shownRace = all; $('rplace').textContent = `${k + 1}/${o.length}`; const [a, b] = text.split('|'); $('rleft').textContent = a; $('rgap').textContent = b || ''; }
    if (r.phase === 'done') { const t0 = o[0].time || 0; $('rtitle').textContent = k ? `You finish ${nth(k + 1)}` : 'You win'; $('rlist').replaceChildren(...o.map((q, i) => { const li = document.createElement('li'), a = document.createElement('i'), b = document.createElement('span'), c = document.createElement('span'); a.className = 'chip'; a.style.backgroundColor = '#' + hex(q.mine ? car.spec.look.colour : q.e.colour); b.textContent = q.mine ? 'You' : q.e.spec.name; const t = q.time ?? -1; c.textContent = t < 0 ? 'On the way' : i ? '+' + (t - t0).toFixed(1) + ' s' : fmt(t); li.className = q.mine ? 'me' : ''; li.append(a, b, c); return li; })); }
  }
  /* Turning back time, in steps of 2 seconds, or for as long as the key is held. First the tape is seen and heard running backwards, faster than it was. Then everything is put back as it was then: every car, and the clock.
     The lap no longer counts for the best time. */
  function rewind() {
    const r = race, w = tape; if (!r || !w || r.phase !== 'run' || mode !== 'drive') return; const on = winding, from = on ? on.to : r.t, to = w.aim(from - STEP); if (from - to < 0.05) { if (!on) say('Back at the start', 1); return; }
    if (on) { on.to = to; return; } winding = { from: r.t, to, t: r.t, speed: 0.5 }; still = 0; document.body.classList.add('winding'); marks.last.fill(null);
  }
  function wind(dt) {
    const q = winding, w = tape, S = sound; if (!q || !w) return; if (backing && q.t - q.to < 0.6) rewind(); const left = q.t - q.to; q.speed = min(q.speed + dt * 14, 3.2, 0.5 + left * 5); q.t = max(q.to, q.t - q.speed * dt);
    lap.t = w.show(q.t); if (S && opt.sound) S.wind(q.speed); $('rwound').textContent = (q.from - q.t).toFixed(1) + ' s'; if (q.t <= q.to) unwind();
  }
  /* the tape has stopped: from here it is driving again */
  function unwind() {
    const q = winding, w = tape, S = sound; if (!q || !w) return; winding = null; document.body.classList.remove('winding'); if (S) S.wind(0); const m = w.back(q.to); if (!m) return; still = HOLD;
    lap.t = m.t; lap.on = m.on; lap.prev = m.prev; lap.trace.length = min(lap.trace.length, floor(lap.prev / T.length * 200) + 1); lap.valid = false; lap.back = true; $('delta').textContent = '';
    body.wake(); fainted = false; acc = 0; fall = down = stuck = astray = idle = 0; drift.run = 0; sorted = 0; marks.last.fill(null);
  }
  const shed = g => g.traverse(o => { const s = o.geometry; if (s) s.dispose(); });
  const sendAway = () => { callOff(); for (const { model } of views) { model.free(); world.W.remove(model.group); shed(model.group); } views = []; others = null; const S = sound; if (S) S.alone(); driver.aside = 0; driver.hold = 99; };
  const callUp = () => { sendAway(); if (!opt.rivals) return; const field = new Rivals.Field(T, car, opt.rivals); others = field; views = field.cars.map(e => { const model = CarModel.build(e.spec, e.colour, SHARP / 2); model.inside(false); model.group.userData.moves = true; world.W.add(model.group); return { car: e.car, model, seat: e.seat, d: 0, at: v3of(e.car.p) }; }); forecast(); };
  /* a time of NaN: there is none yet */
  const lap = { t: 0, on: false, valid: true, back: false, auto: false, prev: 0, last: NaN, trace: [0], best: NaN, ref: [0] }, L = Track.spot(), keys = new Set(), fresh = new Set(), lifted = new Set(), touch = { steer: 0, gas: 0, brake: 0, hand: 0, ui: coarse };
  /* soaked: the road is wet, from rain or because the course is watered */
  const soaked = () => climate.p.water > 0.5 || !!T.def.soaked && !white(), white = () => climate.p.snow > 0.5, grip = () => min(T.def.grip || 1, climate.p.grip), kind = () => opt.weather === 'clear' || opt.weather === 'rain' && T.def.soaked ? '' : '.' + (opt.weather === 'rain' ? 'wet' : opt.weather), helped = () => opt.level === 'real' ? '' : '.grip', bestKey = () => 'best.' + opt.car + (opt.track === 'forest' ? '' : opt.track === 'stunt' ? '.stunt2' : '.' + opt.track) + kind() + helped(), driftKey = () => 'drift.' + opt.track + '.' + opt.car + kind() + helped();
  /* The autopilot plans for the grip there is, and slows for deep water, gusts and what it can see */
  let planned = 0; const planning = f => { const g = car.grip; car.grip = g * climate.p.plan; const q = f(); car.grip = g; planned = g * climate.p.plan; return q; };
  /* How hard the autopilot drives, 0 to 1 and a little beyond, set by the slider that shows while it does. The endless road and the circuits each keep their own. */
  /** const paces: Dict<Number> */
  const paces = {}, paceKey = () => T.endless ? 'pace.tour' : 'pace.lap', pace = () => { const k = paceKey(), p = paces[k] ?? clamp(+loadKept(k, Track.usual(T)) || 0, 0, Track.TOP); paces[k] = p; return p; }, paceWord = p => p > Track.WILD ? 'Insane' : p > 1 ? 'Reckless' : ['Relaxed', 'Easy', 'Brisk', 'Fast', 'Flat out'][min(4, floor(p * 5))];
  car.grip = grip(); let driver = planning(() => Drift.pilot(T, car, 0.92, pace()));
  const plan = () => { planning(() => { const same = driver.c === car && driver.t === T, m = same ? driver.m : 0; driver = Drift.pilot(T, car, 0.92, same ? driver.pace : pace()); driver.m = m; if (same && pilot) driver.find(false); }); driver.cap = climate.p.cap; };
  const showPace = () => { const p = pace(), r = $('prange'); r.value = `${Math.round(p * 100)}`; r.style.setProperty('--f', `${p / Track.TOP}`); r.classList.toggle('hot', p > 1); r.setAttribute('aria-valuetext', $('pword').textContent = paceWord(p)); };
  const setPace = v => { const p = clamp(Math.round(v * 100) / 100, 0, Track.TOP); paces[paceKey()] = p; saveKept(paceKey(), p); applyAids(); };
  const forecast = () => { car.grip = grip(); car.wind = climate.wind; car.film = climate.p.film > 0.02 ? (x, y) => climate.film(x, y) : null; driver.cap = climate.p.cap; if ((pilot || world.line.visible || world.trail.mesh.visible) && abs(car.grip * climate.p.plan - planned) > (T.endless ? 0.08 : 0.05)) plan(); const field = others; if (field) field.weather(car, climate.p.plan, climate.p.cap); };          // a new plan takes a moment, so only for those who look at it
  /* On the endless road the drawing origin (T.O) moves along with the car, so that numbers stay small. */
  const v3 = (x, y, z) => new THREE.Vector3(x - T.O[0], z, T.O[1] - y), v3of = p => v3(p[0], p[1], p[2]);

  /* menu. The level stands among these choices too, but changes nothing about who drives, so the drive goes on */
  $('drives').addEventListener('change', e => { const v = e.target.value, n = e.target.name; if (n === 'levels') { setLevel(v); saveKept('opt', opt); syncMenu(); newLap(true); loadBest(); return; } if (n === 'mates') opt.mates = Number(v); if (n === 'rivals') opt.count = Number(v); if (n === 'races') opt.size = Number(v); const as = n === 'drives' ? v : drives(); opt.race = as === 'race' ? opt.size : 0; opt.rivals = opt.race ? opt.count : opt.mates; saveKept('opt', opt); syncMenu(); newField(); });
  /* Other cars or another race: on a circuit everyone goes to the grid, on the endless roads it starts from here */
  const newField = () => { if (mode === 'pause' && (T.endless || !opt.race)) { callUp(); const field = others; if (opt.race) setRace(); else if (field) field.join(); } else { spawn(); mode = 'menu'; invite(); } };
  /* A drift car comes with traction and stability control off. The driver's own choice returns with the next car. */
  const carAids = () => { const a = carOf().aids, k = opt.kept, set = q => { opt.tc = q.tc; opt.esc = q.esc; }; if (a && !k) { opt.kept = some({ tc: opt.tc, esc: opt.esc }); set(a); } else if (!a && k) { set(k); opt.kept = null; } applyAids(); };
  $('tracks').addEventListener('change', e => { opt.track = e.target.value; saveKept('opt', opt); syncMenu(); loadTrack(false); });
  $('weathers').addEventListener('change', e => { opt.weather = e.target.value; saveKept('opt', opt); showPicks(); climate.change(opt.weather); world.sky.set(climate); forecast(); plan(); newLap(true); loadBest(); marks.last.fill(null); remember(); });
  const showGfx = () => { const g = opt.gfx; $('gfx-' + g).checked = true; $('gnote').textContent = g === 'high' ? 'Everything, at full sharpness.' : g === 'medium' ? 'No glare, less grass, and a little less sharp.' : g === 'low' ? 'The least to draw, for the smoothest drive.' : tight ? 'Now at the lowest, because this device is short of graphics memory.' : `Follows how fast this device draws. Now ${level === 0 ? 'at the highest' : level >= lowest ? 'at the lowest' : `${lowest - level + 1} of ${lowest + 1}, where ${lowest + 1} is the highest`}.`; };
  /* The smaller pictures come at once. The large ones take a moment to draw, so they wait for a pause */
  const trim = () => { const on = wants() >= lowest; if (on || mode !== 'drive') Nature.lean.set(on); };
  const applyFx = () => { level = wants(); if (!gone) trim(); showGfx(); glare.on = opt.fx && level < 1; world.setExtras(opt.fx && level < 2); const c = people; if (c) c.cap = level < 2 ? c.most : 6; const r = max(min(0.75, full), full * 0.82 ** max(0, level - 2)); if (r !== ratio) { ratio = r; resize(); } };
  const applyAids = () => { car.aids.auto = opt.auto; car.aids.abs = opt.abs; car.aids.tc = opt.tc || pilot; car.aids.esc = pilot ? pace() <= Track.WILD : opt.esc;  /* at the wildest pace nothing catches a slide */ showLine(); atWheel(); };
  /* the suggested line, or in its place the way to where the player wants to go */
  const showLine = () => { const on = mode === 'drive', way = !!led(); world.line.visible = on && opt.line && !way; if (on && way) world.trail.mesh.visible = true; else if (world.trail.mesh !== world.line) world.trail.mesh.visible = false; };
  /* While the autopilot drives, the pace slider shows and the steering pad moves over for it. When the player takes over, the controls go back to showing the fingers. */
  const thumb = $('tsteer').firstElementChild, knob = thumb ? thumb : $('tsteer'), atWheel = () => { $('pace').hidden = !pilot; document.body.classList.toggle('auto', pilot); showPace(); if (!pilot) { knob.style.left = ''; for (const f of [freeSteer, freePedals, freeHand]) f.again(); } };
  /* The on-screen controls move as the autopilot works them: each stands where a thumb would have to be to do the same. */
  const ghost = () => {
    const i = car.in, s = clamp(i.steer * car.spec.steerLock * PI / 180 / Hands.most(car), -1, 1), d = -sign(s) * abs(s) ** (1 / 1.35), gas = i.throttle ** (1 / 1.25), br = i.brake, P = $('tpedals').style;
    knob.style.transform = ''; knob.style.left = `calc(50% + ${d.toFixed(3)}*min(42%,84px,50% - 34px))`; knob.style.setProperty('--r', `${(d * 115).toFixed(1)}deg`);
    P.setProperty('--y', br > 0.02 ? `calc(58.5% + ${br.toFixed(3)}*(41.5% - 18px))` : gas > 0.02 ? `calc(51.5% - ${gas.toFixed(3)}*(51.5% - 18px))` : '55%'); $('tgas').style.setProperty('--f', gas.toFixed(3)); $('tbrake').style.setProperty('--f', br.toFixed(3)); $('thand').classList.toggle('on', i.handbrake > 0.5);
  };
  /* changed: it has another shape than before, so it can't go on in the very place and posture of the old one */
  const takeCar = (id, changed) => { opt.car = id; carAids(); saveKept('opt', opt); syncMenu(); showSpec(); const d = T.endless && mode === 'pause' ? some(keep()) : none(); spawn(); mode = 'menu'; if (d) { if (changed) d.car = ''; restore(d); remember(); } invite(); };
  $('cars').addEventListener('change', e => takeCar(e.target.value, false));
  { const r = $('ovolume'), show = () => { r.value = `${opt.volume}`; r.style.setProperty('--f', `${opt.volume / 100}`); $('ovolumev').textContent = `${opt.volume}%`; radio.volume = opt.volume / 100; }; r.addEventListener('input', () => { opt.volume = Number(r.value); saveKept('opt', opt); show(); }); show(); }
  for (const { id, set } of flags) $(id).addEventListener('change', e => { set(e.target.checked); saveKept('opt', opt); for (const f of flags) $(f.id).checked = f.on(); $('unit').textContent = opt.mph ? 'mph' : 'km/h'; showDrives(); applyAids(); radio.speaker(opt.speaker); if (id === 'ofx') { smooth = new Smooth(lowest); saveKept('level', 0); applyFx(); } });
  $('gfx').addEventListener('change', e => { opt.gfx = e.target.value; saveKept('opt', opt); if (opt.gfx === 'auto') { smooth = new Smooth(lowest, smooth.level); tight = weak; saveKept('tight', false); } applyFx(); });
  /* The same race from its start or, when it is over, another one: on the endless roads that begins from here */
  const rerun = () => { const r = race, field = others, c = r && r.phase !== 'done' ? r.course : null; if (T.endless && field) { if (c) field.stand(car, { x: c.x[0], y: c.y[0], z: c.z[0], yaw: atan2(c.y[1] - c.y[0], c.x[1] - c.x[0]) }); setRace(); } else { spawn(); mode = 'menu'; } if (mode !== 'drive') start(pilot); $('view').focus(); };
  $('ragain').onclick = $('rnew').onclick = rerun; $('rleave').onclick = () => { callOff(); lap.valid = false; invite(); $('drive').focus(); }; $('rclose').onclick = () => { callOff(); $('view').focus(); };
  $('drive').onclick = () => start(false); $('anew').onclick = () => loadTrack(true); $('watch').onclick = () => start(true);

  /* set-up */
  const loadBest = () => { if (T.endless) { trip.best = trip.saved = loadKept('farthest', 0); lap.best = NaN; lap.ref = []; showDrift(); return; } const b = loadKept(bestKey(), { t: NaN, trace: [0] }); lap.best = b.t; lap.ref = b.trace; $('best').textContent = fmt(lap.best); drift.best = loadKept(driftKey(), 0); drift.total = 0; showDrift(); };
  const fmt = t => Number.isNaN(t) ? '–' : `${floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`;
  const newLap = clear => { lap.t = 0; lap.valid = true; lap.back = false; lap.auto = false; lap.trace = []; if (clear) { lap.on = false; } $('delta').textContent = ''; };
  /* another car, or the same one again, at the start */
  function spawn() { model.free(); world.W.remove(model.group); shed(model.group); sendAway(); arrive(false); }
  const arrive = going => { const n = fetchCar(); car = n.car; model = n.model; easy = new Easy(T, car); if (wall.home !== world.W) wall = new Field(world.W, world.U.time); helps = false; begin(going); };
  /* going: a drive that was left is about to go on, so no race and no line-up */
  function begin(going) {
    forecast(); applyAids(); if (driver.c !== car || driver.t !== T) plan(); const S = sound; if (S) S.dispose(); sound = null; roar = null; body.wake();
    const net = T.net, [s0, d0] = opt.rivals && !T.endless ? Rivals.Field.grid(T, opt.rivals) : [net ? net.start : T.length - 14, 0]; T.place(car, s0, d0); lap.prev = s0; trip.from = trip.far = 0; trip.at = null; trip.own = 0; trip.zone = ''; lap.last = NaN; $('last').textContent = '–'; newLap(true); loadBest(); for (let i = 0; i < 400; i++) car.step(0.001);
    callUp(); const field = others; if (field) { if (opt.race && !going) setRace(); else field.line(); } camInit = false; marks.last.fill(null);
  }
  /* ---- directions: the player points at a place in the picture, and the line that otherwise shows how to drive leads there. guide.js finds the way, pointer.js what was pointed at ----
     turn: how the autopilot turns round first, as the other cars do. parked: it has arrived */
  const eye = new Pointer.Eye(renderer), spot = new Pointer.Sheet($('spot'), $('view')), WAY = '#4aa3ff'; let guide /*: Leading | Null */ = null, self = none(), parked = false, wanted = none();
  const led = () => { const g = guide; return g && g.state === 'go' ? g.route : null; }, aim = () => { const g = guide; return g ? g.to : wanted; }, overland = () => { const g = guide; return !!g && !!led() && g.land; }, turning0 = () => { const e = self; return !!e && !!e.turn; };
  const far = m => opt.mph ? m < 300 ? `${Math.round(m * 3.281 / 50) * 50} ft` : km(m) : m < 1000 ? `${Math.round(m / 10) * 10} m` : km(m), height = z => opt.mph ? `${Math.round(z * 3.281)} ft` : `${Math.round(z)} m`;
  function endGuide() { const g = guide; wanted = none(); if (!g) return; guide = null; self = none(); driver.end = 99; driver.hold = 99; const net = T.net; if (net && g.T === T) net.follow(null); sheetAt = null; if (g.T === T && driver.t === T) { plan(); driver.find(false); } showLine(); $('way').hidden = $('pin').hidden = true; }
  /* auto: the autopilot drives there */
  function leadTo(to, auto) { endGuide(); guide = new Guide.Guide(T, car, to); lap.valid = lap.valid && !auto; if (auto) { pilot = true; drift.run = drift.total = 0; car.in.throttle = car.in.brake = 0; applyAids(); driver.find(false); } sheetAt = null; say('Finding the way', 1.2); }
  /* The way is there: the driver follows its line. An autopilot that has to turn round does that first, and keeps to the old line until then */
  function takeRoute() {
    const g = guide, r = g ? g.route : null, net = T.net; if (!g || !r) return; sheetAt = null; if (net) { if (r.back && pilot) { const e = Rivals.entry(car, car.spec, 0, 0, 0.5); e.driver = some(driver); e.turn = { w: net.stance(car).w, on: false, back: false, t: 0, shut: 0 }; self = some(e); } else { net.follow(r.line); driver.find(false); } }
    if (r.back) say('Turn round when you can', 2.5); showLine();
  }
  /* off the road there are trees and rocks to steer clear of */
  let dodge = 0, looked = 0; const swerve = dt => { const things = world.things, land = overland(); if (!things || !land && !dodge) return; looked -= dt; if (looked <= 0) { looked = 0.05; dodge = land ? things.way(car, T.line, driver.m, dodge) : 0; if (!others) driver.hold = land && things.tight ? 3.5 : 99; } driver.aside += clamp(dodge - driver.aside, -4 * dt, 4 * dt); if (!dodge && abs(driver.aside) < 0.02) driver.aside = 0; };
  function atHelm(dt) {
    swerve(dt); const e = self, g = guide, r = g ? g.route : null, net = T.net; if (!e || !r || !net) { driver.drive(dt); return; } const field = others; e.driver = some(driver); if (!field) driver.hold = 99; Rivals.about(T, field ? [e, ...field.cars] : [e], e, dt); if (e.turn) return; self = none(); driver.hold = 99; net.follow(r.line); driver.find(false);
  }
  /* early: the car can get no farther */
  function arrived(early) {
    const g = guide, r = led(); if (!g || !r) return; const { to } = g, short = hypot(to.x - car.p[0], to.y - car.p[1]), was = pilot; endGuide(); if (was) { pilot = false; parked = true; applyAids(); }
    say(short < 45 ? `You have arrived: ${to.name}` : early ? `Too steep to go on. ${to.name} is ${far(short)} away` : r.leg < 0 ? `The road goes no closer. ${to.name} is ${far(short)} away` : `As close as a car can get. ${to.name} is ${far(short)} away`, 5);
  }
  /* the directions leave the road here, or are over open land already: easy mode lets go */
  const leaving = () => { const h = guide, r = led(); return !!h && !!r && (h.land || r.leg >= 0 && r.line.at[r.leg] - r.line.at[h.m] < 60); };
  /* every picture: looks for the way while there is none, then shows it */
  function leadOn(dt) {
    const g = guide, r = led(); if (!g || !r) return; const e = self; if (e && !pilot) { self = none(); const net = T.net; if (net) net.follow(r.line); driver.find(false); } if (self) return;
    if (T.loops.length && !pilot) { T.locate(car.p[0], car.p[1], 11, L, car.p[2]); driver.m = floor(L.i / 2) % T.line.M; } else if (driver.find(true) > 25) driver.find(false); if (driver.style) driver.style = null;          // it goes there without drifting
    g.tick(car, driver.m, dt); if (g.state === 'there') { g.state = 'go'; arrived(false); return; } driver.end = g.limit(driver.m, g.left); world.trail.paint(T, driver.m, driver.v, car.speed, g);
  }
  const ARROW = { on: 'M20 35V7M10 17L20 7l10 10', left: 'M28 35V20q0-6-6-6H7M16 5L7 14l9 9', right: 'M12 35V20q0-6 6-6h15M24 5l9 9-9 9', back: 'M29 35V15a8 8 0 0 0-16 0v16M5 23l8 8 8-8' };
  function showWay(dt) {
    if (!spot.open) wanted = none(); const g = guide; if (g && g.work(6)) takeRoute(); if (g && g.state === 'none') { endGuide(); say('No road leads there', 3); }
    const h = guide, r = led(), to = aim(), pin = $('pin'); $('way').hidden = !r; if (to) {
      const v = v3(to.x, to.y, to.z + 1).project(camera), on = v.z < 1 && v.z > -1 && abs(v.x) < 1.05 && abs(v.y) < 1.05; pin.hidden = !on; if (on) { pin.style.transform = `translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px)`; $('pfar').textContent = far(hypot(to.x - car.p[0], to.y - car.p[1])); }
    } else pin.hidden = true;
    if (!h || !r) return; const q = h.turn, round0 = turning0() || r.back && h.way(0) - h.left < 15 && cos(car.yaw) * (r.line.x[4] - r.line.x[0]) + sin(car.yaw) * (r.line.y[4] - r.line.y[0]) < 0, near = r.leg >= 0 && !h.land ? r.line.at[r.leg] - r.line.at[h.m] : 1e9;
    let way = 'on', text = h.land ? 'Over open land' : 'Straight on'; if (round0) { way = 'back'; text = 'Turn round'; } else if (q && q.far < near) { way = q.turn > 0 ? 'left' : 'right'; text = q.far < 25 ? `Turn ${way}` : `${far(q.far)}, turn ${way}`; } else if (near < 1e9) { const l = r.line, a = r.leg, b = min(r.end, a + 6), c = max(0, a - 4), s = (l.x[a] - l.x[c]) * (l.y[b] - l.y[a]) - (l.y[a] - l.y[c]) * (l.x[b] - l.x[a]); way = s > 0 ? 'left' : 'right'; text = near < 25 ? `Leave the road, ${way}` : `${far(near)}, leave the road`; }
    if ($('wnext').textContent !== text) { $('wnext').textContent = text; const p = $('warrow').firstElementChild; if (p) p.setAttribute('d', ARROW[way]); } const name = to ? to.name : '', line = `${name}${to && to.near ? ', ' + to.near : ''} · ${far(max(0, h.left || 0))}`; if ($('wto').textContent !== line) $('wto').textContent = line;
  }
  /* the click itself */
  function pointAt(x, y) {
    if (mode !== 'drive' || winding) return; if (spot.open) { spot.close(); return; } const land = world.land, sea = world.water ? 0 : null, own = model.group;
    const hit = eye.look(scene, camera, x, y, innerWidth, innerHeight, () => { const d = dive, off = [...world.unseen(), own, world.line, world.trail.mesh, wall.mesh, ...(d ? d.meshes : [])].filter(o => o.visible); for (const o of off) o.visible = false; return () => { for (const o of off) o.visible = true; }; }, sea); if (!hit) { spot.show(x, y, 'Sky', 'Click on the land to get directions.', []); return; }
    const to = Guide.describe(T, { x: hit.x + T.O[0], y: T.O[1] - hit.z, z: hit.y }, land ? (x, y) => land(x, y) : null), r = race, racing = !!r && r.phase !== 'done'; if (!guide) wanted = some(to);
    spot.show(x, y, to.name, about(to) + (racing ? '. No directions during a race.' : ''), ways(to, racing));
  }
  const about = to => [to.near ? 'Near ' + to.near : '', `${far(hypot(to.x - car.p[0], to.y - car.p[1]))} away`, to.z > 1 && T.endless ? `${height(to.z)} high` : ''].filter(q => q).join(', ');
  const ways = (to, racing) => [{ text: 'Directions', main: true, off: racing, act: () => { closeMap(); leadTo(to, false); } }, { text: 'Drive me there', off: racing, act: () => { closeMap(); leadTo(to, true); } }, ...(guide ? [{ text: 'End directions', act: () => { endGuide(); atlas.touch(); } }] : [])];
  Pointer.clicks($('view'), pointAt); $('wend').addEventListener('pointerdown', e => e.preventDefault()); $('wend').onclick = () => { endGuide(); $('view').focus({ preventScroll: true }); };

  /* ---- the large map, which opens with a click on the small one. atlas.js draws it, and airdrop.js puts the car down at a place on it. Time stands still while it is open ----
     pick: the place that was pointed at on it */
  const atlas = new Atlas($('atlas')), sure = $('sure'); let mapOpen = false, pick = none();
  const marked = () => { const r = race, c = r ? r.course : null, g = guide, to = g ? g.to : null; return { car, others: views.map(o => o.car.p), route: led(), at: g ? g.m : 0, course: r && c ? { line: c, from: r.index(r.start), to: r.index(r.end) } : null, to, pick }; };
  function openMap() { if (mode !== 'drive' || winding || mapOpen) return; spot.close(); mapOpen = true; pick = null; keys.clear(); fresh.clear(); lifted.clear(); letGo(); backing = false; const S = sound; if (S) S.update(car, 0, false, 0, false, 0); $('large').hidden = false; atlas.open(T, world, car.p[0], car.p[1]); measure(); $('mclose').focus({ preventScroll: true }); }
  function closeMap() { if (!mapOpen) return; mapOpen = false; spot.close(); if (sure.open) sure.close(); pick = null; atlas.close(); $('large').hidden = true; sheetAt = null; frames = 0; $('view').focus({ preventScroll: true }); }
  /* the scale under the map, and which way it can still go */
  const measure = () => { const q = Atlas.scale(atlas.grain * 120, opt.mph); $('mbar').style.width = `${(q.m / atlas.grain).toFixed(1)}px`; $('mscale').textContent = q.text; $('mnear').disabled = atlas.finest; $('mfar').disabled = atlas.widest; };
  const zoomMap = d => { if (sure.open) return; spot.close(); pick = null; if (atlas.zoom(d)) measure(); };
  function mapTick() { if (pick && !spot.open && !sure.open) { pick = null; atlas.touch(); } atlas.tick(10, marked); }
  function pointOnMap(px, py) {
    if (spot.open) { spot.close(); return; } const b = $('atlas').getBoundingClientRect(), [x, y] = atlas.from(px - b.left, py - b.top), land = world.land, r = race, racing = !!r && r.phase !== 'done';
    const to = Guide.describe(T, { x, y, z: land ? land(x, y).z : 0 }, land ? (x, y) => land(x, y) : null, min(220, atlas.grain * 18)); pick = some(to); atlas.touch();
    spot.show(px, py, to.name, about(to) + (racing ? '. Not during a race.' : ''), [...ways(to, racing), { text: 'Drop me here', off: racing, act: () => askDrop(to) }]);
  }
  /* The question before an airdrop, with what the driver should know about the place */
  function askDrop(to) {
    const at = Airdrop.landing(T, car, to), name = to.name + (to.near ? ` near ${to.near}` : ''); pick = some({ ...to, x: at.x, y: at.y }); atlas.touch();
    $('swhere').textContent = `${name}, ${far(hypot(at.x - car.p[0], at.y - car.p[1]))} from here. Your car is let go ${opt.mph ? '11 ft' : '3.5 m'} above the ${at.kind === 'sea' ? 'water' : 'ground'} and falls the rest of the way.`;
    const warn = at.kind === 'sea' ? 'This is open water. The car will float for a while and then sink.' : at.short > 25 ? `Cars can only land on the track here, so you come down at its nearest point, ${far(at.short)} from the place you chose.` : at.slope > Airdrop.STEEP ? 'It is very steep there. The car may slide or roll over.' : ''; $('swarn').textContent = warn; $('swarn').hidden = !warn;
    $('syes').onclick = () => { sure.close(); closeMap(); airdrop(at); }; sure.showModal(); $('syes').focus();
  }
  $('sno').onclick = () => sure.close();
  function airdrop(at) {
    const g = guide, to = g ? g.to : null, was = pilot, field = others, net = T.net; endGuide(); if (race) callOff(); body.wake(); Airdrop.drop(T, car, at); if (pilot && at.kind !== 'road') { pilot = false; applyAids(); } parked = !pilot;          // the autopilot only knows roads. A player's car stands on its brakes until they drive on
    car.in.throttle = car.in.brake = car.in.steer = car.in.handbrake = 0; T.locate(car.p[0], car.p[1], 11, L, car.p[2]); newLap(true); lap.valid = false; lap.prev = L.s; acc = 0; fall = loose = down = stuck = astray = idle = 0; fainted = struck = false; drift.run = 0; trip.wet = 0; trip.sunk = false; camInit = false; marks.last.fill(null); driver.find(false);
    if (net) { world.recentre(car.p); world.settle(v3of(car.p), low ? 1800 : 2500); } if (field) field.join(); if (to && hypot(to.x - at.x, to.y - at.y) > 60) leadTo(to, pilot); say(was && !pilot ? 'Airdrop! You have control' : 'Airdrop!', 1.6); remember();
  }
  Pointer.clicks($('map'), openMap); Pointer.clicks($('atlas'), pointOnMap); $('mclose').onclick = closeMap; $('mnear').onclick = () => zoomMap(-1); $('mfar').onclick = () => zoomMap(1);
  $('large').addEventListener('wheel', e => { if (abs(e.deltaY) > 20) zoomMap(e.deltaY > 0 ? 1 : -1); }, { passive: true });

  /* another circuit. The last one is thrown away first, so a phone never holds two. */
  function build(seed = newSeed(), going = false) {
    people = null; const d = dive; if (d) d.dispose(); dive = null; model.free(); world.dispose(); if (opt.track === 'endless' || wants() >= lowest !== Nature.lean.on) People.leave(); Nature.lean.set(wants() >= lowest); const n = lay(seed); T = n.T; scene = n.scene; world = n.world; marks = n.marks; puffs = n.puffs; debris = n.debris; dive = n.dive; applyFx(); sendAway(); arrive(going); moveIn(going);
  }
  function moveIn(going) {
    world.boards(driver.v); settleDown(); drawMapBase(); resize(); applyAids();
    $('klast').textContent = T.endless ? 'Height' : 'Last'; $('kbest').textContent = T.endless ? 'Farthest' : 'Best'; $('watch').textContent = T.endless ? 'Watch the drive' : 'Watch a lap';
    const land = world.land; if (!land) { if (!going) world.settle(v3of(car.p), low ? 1800 : 2500); return; }                               // no crowd out on the endless roads
    const mine = scene; setTimeout(() => { if (mine === scene) People.load({ scene, renderer, T, low, land, U: world.U }).then(p => { if (mine === scene) { people = some(p); applyFx(); } }); }, 60);
  }
  /* Scenery never moves, so three.js need not work out thousands of positions again for every frame. */
  const settleDown = () => { scene.updateMatrixWorld(true); scene.matrixAutoUpdate = world.W.matrixAutoUpdate = false; const d = dive, wet = d ? d.meshes : []; for (const o of world.W.children) if (o !== model.group && !o.userData.moves && o !== world.line && !wet.includes(o)) o.traverse(q => { q.matrixAutoUpdate = q.matrixWorldAutoUpdate = false; }); };
  let building = 0;
  function loadTrack(anew) { const n = ++building; mode = 'menu'; $('anew').hidden = true; $('drive').disabled = $('watch').disabled = true; $('drive').textContent = 'Preparing the track'; setTimeout(() => { if (n !== building) return; if (anew) build(); else goBack(); $('drive').disabled = $('watch').disabled = false; invite(); }, 80); }
  /* what the menu offers: to go on with a drive, or to begin one */
  const over = () => { const r = race; return !!r && r.phase === 'done'; }, onGrid = () => { const r = race; return !!r && r.phase === 'grid'; };
  const invite = () => { $('drive').textContent = mode === 'pause' && !onGrid() ? 'Resume' : race ? 'Race' : 'Drive'; $('anew').hidden = !(T.endless && mode === 'pause'); const on = !!race && !over() && !onGrid(), paused = mode === 'pause'; $('rleave').hidden = !(paused && on); $('rnew').hidden = !(paused && opt.race && !onGrid()); $('rnew').textContent = on ? 'Restart' : 'New race'; $('watch').hidden = !$('rnew').hidden; };
  let ratio = 0; const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); puffs.mat.uniforms.h.value = h * ratio; };
  function start(auto) {
    if (gone) { dark(true); return; } const fresh = mode === 'menu'; keys.clear(); mode = 'drive'; pilot = auto; if (low) pictures.drop(); document.body.classList.remove('menu'); $('hud').hidden = false; $('touch').hidden = !touch.ui; $('tup').hidden = $('tdown').hidden = opt.auto; $('tele').hidden = !opt.tele; car.in.throttle = car.in.brake = 0; if (auto) { driver.find(false); }
    awake(true); smooth.again(); applyAids(); if (opt.sound && !sound) try { sound = new Sound(car.spec); } catch (e) { sound = null; } const S = sound; if (S) S.ctx.resume(); listen(); $('view').focus(); if (onGrid()) say(auto ? 'Autopilot is racing. Take over when you like.' : 'Wait for the lights', 3); else if (fresh) say(auto ? touch.ui ? 'Autopilot is driving. Steer or use the pedals to take over.' : 'Autopilot is driving. Press O to take over.' : touch.ui ? 'Slide your left thumb to steer' : T.endless ? 'W or ↑ to go. The roads never end.' : 'W or ↑ to go. Your lap starts at the line.', 3.5);
  }
  function pause() { if (mode !== 'drive') return; closeMap(); backing = false; unwind(); mode = 'pause'; if (!gone) trim(); radio.run(false); awake(false); $('grey').hidden = $('dark').hidden = true; shownLoss = -1; letGo(); document.body.classList.add('menu'); $('hud').hidden = $('touch').hidden = true; invite(); remember(); const S = sound; if (S) S.update(car, 0, false, 0, false, 0); showLine(); spot.close(); syncMenu(); $('drive').focus(); }
  /* The back button pauses the drive instead of leaving. From the menu, a first press only warns and the next one leaves.
     It works by keeping two extra steps in the page's history. Browsers only respect steps added after a touch or a key, so they are topped up then. */
  { const depth = () => history.state?.guard | 0; let t = 0;
    const arm = () => { for (let d = depth(); d < 2; d++) history.pushState({ guard: d + 1 }, ''); $('leaving').hidden = true; };
    for (const n of ['click', 'pointerup', 'touchend', 'keydown']) addEventListener(n, arm, true);
    addEventListener('popstate', () => { if (designer.open) { designer.leave(); return; } if (mode === 'drive') { if (mapOpen) closeMap(); else pause(); return; } if (depth()) { history.back(); return; } $('leaving').hidden = false; clearTimeout(t); t = setTimeout(() => { $('leaving').hidden = true; }, 4000); }); }
  /* keep the screen on while driving, where the browser allows it */
  let lock = none(); const awake = on => { if (!on) { const had = lock; if (had) had.then(l => { if (l) l.release(); }).catch(() => { }); lock = null; } else if (!lock) try { { const w = navigator.wakeLock; if (w) lock = some(w.request('screen').then(l => some(l)).catch(() => none())); } } catch (e) { } };
  let msgT = 0; const say = (t, s = 2) => { $('msg').textContent = t; $('msg').classList.add('on'); msgT = s; };
  /* auto: the autopilot asks for it */
  const reset = auto => {
    const r = race, field = others; if (r && r.held || winding) return; if (auto) body.still(); else body.wake(); T.locate(car.p[0], car.p[1], 11, L, car.p[2]); const home = r && field && r.course && r.phase === 'run' ? r.home(field.player) : null; let at = T.safe(field && home ? field.stand(car, home) : L.s);
    const q = auto && pilot ? T.loops.findIndex(q => abs(q.a * T.ds - 170 - at) < 1) : -1; if (q >= 0 && q === fell) { at = T.loops[q].b * T.ds + 6; fell = -1; } else fell = q; T.place(car, at, 0);
    for (let n = 0; field && n < 12 && !field.clear(car); n++) { at = T.safe(T.endless ? at + 9 : (at - 9 + T.length) % T.length); T.place(car, at, 0); } down = 0; fall = 0; drift.run = 0; lap.valid = false; acc = 0; camInit = false; marks.last.fill(null); if (pilot) driver.find(false);
  };

  /* input */
  const nextCamera = () => { opt.cam = (opt.cam + 1) % 4; saveKept('opt', opt); camInit = false; say(['Chase', 'Driver', 'Bonnet', 'Trackside'][opt.cam], 0.9); };
  /** const once: Dict<() => Undefined> */
  const once = { KeyC: nextCamera, KeyT: () => { opt.tele = !opt.tele; $('tele').hidden = !opt.tele; saveKept('opt', opt); }, KeyL: () => { opt.line = !opt.line; applyAids(); saveKept('opt', opt); }, KeyO: () => { pilot = !pilot; drift.run = drift.total = 0; applyAids(); if (pilot) driver.find(false); car.in.throttle = car.in.brake = 0; say(pilot ? 'Autopilot on' : 'You have control', 1.2); }, Comma: () => nudge(-0.1), Period: () => nudge(0.1), KeyR: () => reset(false), KeyM: () => openMap(), KeyB: () => switchRadio(), KeyN: () => radio.skip(), KeyP: pause, Escape: () => { if (spot.open) spot.close(); else pause(); }, KeyQ: () => man(-1), KeyE: () => man(1) };
  /* the radio: tuned in when a drive begins, and by its buttons */
  const listen = () => { const S = sound; if (S && opt.radio) radio.attach(S.ctx, S.half, S.ears); if (S) S.hush = opt.radio ? 0.7 : 1; radio.run(mode === 'drive' && opt.sound && !!S); if (radio.on !== opt.radio) radio.power(opt.radio); $('bradio').setAttribute('aria-pressed', `${opt.radio}`); $('bnext').hidden = !opt.radio; };
  const switchRadio = () => { opt.radio = !opt.radio; saveKept('opt', opt); titled = ''; listen(); if (opt.radio && !opt.sound) say('The sound is off. Turn it on under Setup.', 2.5); };
  const playRadio = dt => {
    radio.tick(dt, opt.cam === 1, min(1, (opt.black ? body.loss : 0) + (dive ? dive.under * 0.9 : 0)), car.hull.dead && car.rpm < 60); const t = opt.radio && radio.live ? radio.title : '', e = $('song'), q = radio.item;
    if (t !== titled) { titled = t; if (t) { e.textContent = q && !radio.lost ? `${t} · ${q.by}` : t; titleT = 6; } e.classList.toggle('on', !!t); } else if (titleT > 0 && msgT <= 0 && (titleT -= dt) <= 0) e.classList.remove('on');
    if (opt.radio) { const s = $('bradio').style, L = radio.level; ['--a', '--b', '--c'].forEach((k, i) => s.setProperty(k, L[[1, 3, 5][i]].toFixed(2))); }
  };
  const nudge = d => { if (pilot) setPace(pace() + d); };
  const man = d => { if (!car.aids.auto) car.shift(car.gear + d); };
  const mapKey = e => { if (e.code === 'Escape' && spot.open) spot.close(); else if (e.code === 'Escape' || e.code === 'KeyM' && !e.repeat) closeMap(); else if (e.key === '+' || e.key === '=') zoomMap(-1); else if (e.key === '-') zoomMap(1); };
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || designer.open) return; if (mode !== 'drive') { if (mode === 'pause' && (e.code === 'KeyP' || e.code === 'Escape')) start(pilot); return; } if (mapOpen) { if (!sure.open) mapKey(e); return; } if (/^(Arrow|Space|Backspace)/.test(e.code)) e.preventDefault(); if (e.code === 'Backspace') { if (!e.repeat) { backing = true; rewind(); } return; } const act = once[e.code]; if (!e.repeat && act) act(); if (!e.repeat) fresh.add(e.code); lifted.delete(e.code); keys.add(e.code); });
  /* A tap that is over before the next picture still counts, for one picture. */
  addEventListener('keyup', e => { if (e.code === 'Backspace') backing = false; if (fresh.has(e.code)) lifted.add(e.code); else keys.delete(e.code); }); addEventListener('blur', () => { backing = false; keys.clear(); fresh.clear(); lifted.clear(); letGo(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  /* Buttons act when the finger lands: browsers drop the click event while another finger is held down. */
  const tap = (id, f) => { $(id).addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); f(); $('view').focus({ preventScroll: true }); }); $(id).addEventListener('click', e => { if (e.detail === 0) f(); }); };
  tap('bcam', nextCamera); tap('bradio', switchRadio); tap('bnext', () => radio.skip()); for (const n of ['pointerup', 'click', 'keydown']) addEventListener(n, () => radio.pressed(), true); tap('breset', () => reset(false)); tap('bback', () => { backing = true; rewind(); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { backing = false; }); $('bback').addEventListener('click', () => { backing = false; }); $('bpause').onclick = pause; $('bpause').addEventListener('pointerup', e => { if (e.pointerType === 'touch') { e.preventDefault(); pause(); } }); tap('tup', () => man(1)); tap('tdown', () => man(-1));
  /* The pace slider keeps its arrow keys to itself: elsewhere they drive the car and take over from the autopilot. */
  $('prange').addEventListener('input', e => setPace(Number(e.target.value) / 100)); $('prange').addEventListener('keydown', e => { if (/^(Arrow|Page|Home|End)/.test(e.code)) e.stopPropagation(); }); $('prange').addEventListener('pointerup', () => $('view').focus({ preventScroll: true }));

  /* Touch. Each finger is followed by its own id, so steering, pedals and handbrake work together. */
  const fingers = (el, f) => { const on = new Map(), go = e => { on.set(e.pointerId, e); f(on); }, end = e => { if (on.delete(e.pointerId)) f(on); }; el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) { } go(e); }); el.addEventListener('pointermove', e => { if (on.has(e.pointerId)) go(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end); return { drop: () => { on.clear(); f(on); }, again: () => f(on) }; };
  /* Steering is measured from where the thumb lands, so there is no need to look down for the middle of the pad. */
  let steerId = -1, origin = 0, centre = 0;
  const freeSteer = fingers($('tsteer'), on => {
    const el = $('tsteer'), first = !on.has(steerId); el.classList.toggle('on', on.size > 0); if (!on.size) { steerId = -1; touch.steer = 0; knob.style.transform = ''; knob.style.setProperty('--r', '0deg'); return; }
    const b = el.getBoundingClientRect(), half = b.width / 2, reach = min(half * 0.84, 84), id = first ? [...on.keys()][0] : steerId, finger = on.get(id); if (!finger) return; if (!first) origin += centre - b.left - half; centre = b.left + half; steerId = id; const x = finger.clientX - b.left - half; if (first) origin = clamp(x, -half * 0.3, half * 0.3);
    const d = clamp((x - origin) / reach, -1, 1); touch.steer = -d; knob.style.transform = `translateX(${clamp(origin + d * reach, -half + 34, half - 34)}px)`; knob.style.setProperty('--r', `${d * 115}deg`);
  });
  /* The ends of the rail turn red where the tyres would have no more grip at this moment. The knob gets a red ring when the thumb asks for more than they can give. */
  let redL = 0, redR = 0, tooFar = false;
  const showRoom = dt => {
    const el = $('tsteer'), half = el.offsetWidth / 2, end = half - 34, reach = min(half * 0.84, 84), at = steerId < 0 ? 0 : origin, [l, r] = pilot ? [1, 1] : hands.room(car, dt), wide = (d, o) => d >= 1 ? 0 : max(0, Math.round(half - 8 - min(o + d * reach, end)));
    const a = wide(l, -at), b = wide(r, at); if (a !== redL) el.style.setProperty('--left', `${redL = a}px`); if (b !== redR) el.style.setProperty('--right', `${redR = b}px`); const t = touch.steer, over = !pilot && (t > 0 ? t > l : -t > r); if (over !== tooFar) el.classList.toggle('past', tooFar = over);
  };
  /* One slider for both pedals: above the middle is gas, below it is brake, with a narrow band between where the car coasts.
     Let go and it springs back to the middle. Two fingers can hold both ends at once, for launch control. */
  const freePedals = fingers($('tpedals'), on => {
    const el = $('tpedals'), b = el.getBoundingClientRect(), mid = b.height * 0.55, dead = b.height * 0.035, end = 18; let gas = 0, br = 0, at = mid;
    for (const e of on.values()) { at = clamp(e.clientY - b.top, end, b.height - end); gas = max(gas, clamp((mid - dead - at) / (mid - dead - end), 0, 1)); br = max(br, clamp((at - mid - dead) / (b.height - end - mid - dead), 0, 1)); }
    touch.gas = gas ** 1.25; touch.brake = br; el.classList.toggle('on', on.size > 0); el.style.setProperty('--y', on.size ? `${at}px` : '55%'); $('tgas').style.setProperty('--f', `${gas}`); $('tbrake').style.setProperty('--f', `${br}`);
  });
  const freeHand = fingers($('thand'), on => { touch.hand = on.size ? 1 : 0; $('thand').classList.toggle('on', on.size > 0); });
  function letGo() { freeSteer.drop(); freePedals.drop(); freeHand.drop(); }
  const showTouch = () => { touch.ui = true; document.body.classList.add('touch'); if (mode === 'drive') $('touch').hidden = false; };
  if (coarse) showTouch(); else addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !touch.ui) showTouch(); }, true);
  for (const n of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart']) for (const id of ['touch', 'view']) $(id).addEventListener(n, e => e.preventDefault(), { passive: false });
  let revT = 0; const held = new Set();
  const gamepad = () => { try { return navigator.getGamepads().find(g => !!g && g.connected); } catch (e) { return null; } };
  function controls(dt) {
    const k = (...c) => c.some(x => keys.has(x)), i = car.in; let st = (k('KeyA', 'ArrowLeft') ? 1 : 0) - (k('KeyD', 'ArrowRight') ? 1 : 0), gas = k('KeyW', 'ArrowUp') ? 1 : 0, br = k('KeyS', 'ArrowDown') ? 1 : 0, hb = max(k('Space') ? 1 : 0, touch.hand), analog = false; fresh.clear(); for (const c of lifted) keys.delete(c); lifted.clear();
    if (touch.steer) { st = Hands.thumb(car, touch.steer); analog = true; } gas = max(gas, touch.gas); br = max(br, touch.brake);
    const gp = gamepad();
    if (gp) { const x = gp.axes[0] || 0, b = n => gp.buttons[n]?.value || 0; if (abs(x) > 0.06) { st = -sign(x) * ((abs(x) - 0.06) / 0.94) ** 1.6; analog = true; } gas = max(gas, b(7)); br = max(br, b(6)); hb = max(hb, b(0)); const press = (n, f) => { if (b(n) <= 0.5) held.delete(n); else if (!held.has(n)) { held.add(n); f(); } }; press(4, () => man(-1)); press(5, () => man(1)); press(3, nextCamera); press(2, rewind); press(1, () => reset(false)); }
    if (opt.black && body.out > 0) { if (!pilot) i.throttle = i.brake = i.steer = i.handbrake = 0; return; }      // nobody is holding the controls
    if (parked) { if (gas || br || st || pilot) parked = false; else { i.throttle = 0; i.brake = 1; return; } }          // arrived: it stands on its brakes until someone drives on
    if (pilot) { if (gas || br || st) { pilot = false; drift.run = drift.total = 0; applyAids(); say('You have control', 1.2); } else return; }
    hands.steer(car, st, dt, analog);
    if (car.aids.auto) { if (car.gear >= 0 && br > 0.4 && gas < 0.1 && car.vb[0] < 0.5) { revT += dt; if (revT > 0.35) car.shift(-1); } else if (car.gear < 0 && gas > 0.2 && br < 0.1 && car.vb[0] > -1) car.shift(1); else revT = 0; if (car.gear < 0 || car.shiftT > 0 && car.nextGear < 0) [gas, br] = [br * 0.6, gas]; }
    i.throttle += clamp(gas - i.throttle, -dt * 9, dt * (analog || gp || touch.gas ? 12 : 5)); i.brake += clamp(br - i.brake, -dt * 12, dt * (gp ? 14 : touch.brake ? 9 : 5.5)); i.handbrake = hb;
  }

  /* one slice of simulated time */
  function advance(dt) {
    controls(dt); helps = opt.level === 'easy' && !pilot; car.extra = opt.level === 'real' || pilot ? 1 : Easy.GRIP; if (!helps) easy.on = false; const free = helps && leaving(); if (winding) { wind(dt); return; } if (still > 0 || backing && tape) { still -= dt; return; } const news = climate.tick(dt, car.p); if (news) say(news, 2.5); forecast(); if (pilot) { const p = driver.towards(pace(), dt); if (p !== null) planning(() => driver.setPace(p)); } const water = car.sea; if (water) water.t = world.U.time.value; acc = min(acc + dt, 0.1); let hit = 0, n = 0, knock = 0; const field = others, r = race, S = sound, things = world.things, all = field ? field.all.map(e => e.car) : [car];
    if (field) { field.player.driver = pilot ? some(driver) : null; field.hit = field.loud = 0; if (!r && !field.going && (pilot || car.speed > 0.8)) field.going = true; }                 // they start when the player does
    while (acc >= 0.001) { if (pilot && n % 5 === 0) atHelm(0.005); if (r && r.held) car.in.brake = 1; if (field) field.touch(0.001); if (things) things.step(0.001, all); car.step(0.001); if (car.rub) { car.scrape = max(car.scrape, car.rub); car.rub = 0; } if (field) field.step(0.001); if (T.net) for (const w of car.w) if (w.g.hole && w.Fz > 0) knock = max(knock, abs(w.cv)); if (n % 2 === 0) { hit = max(hit, T.walls(car)); if (helps) hit = max(hit, easy.field(free)); } body.step(0.001, car.v, car.R); acc -= 0.001; n++; lap.t += 0.001; }
    if (body.out > 0 && !fainted) { if (opt.black) say(body.why === 'hit' ? 'Knocked out by the impact' : 'Blacked out: too much g for too long', 3.5); fainted = true; } else if (body.out <= 0 && fainted) { fainted = false; if (opt.black && !pilot) say('You’re coming round', 1.8); }
    raceTick(dt); { const w = tape; if (w) { w.note({ t: lap.t, on: lap.on, prev: lap.prev }); w.shoot(lap.t); if (S && opt.sound && r && r.phase === 'run') S.record(); } } if (hit > 0.8 && S) S.thump(hit);
    { const b = car.hull.blow; if (b > 1.5 && !struck) { struck = true; if (S) S.thump(min(9, 1.5 + b * 0.35)); } else if (b < 0.2) struck = false; } const swims = car.hull.sub > 0.25;
    if (field && field.loud > 0.4 && S) S.thump(field.loud * 1.5);
    rest -= dt; if (knock > 0.5 && rest <= 0) { rest = 0.13; if (S) S.thump(knock * 1.6); }                 // as loud as the wheel is thrown up or down by the hole
    T.locate(car.p[0], car.p[1], 11, L, car.p[2]); const s = L.s, len = T.length; if (T.def.id === 'drift') scoreDrift(dt);
    /* On its roof or side: it is pushed back onto its wheels where it lies. Only Reset takes a player back to the road. */
    if (car.rescue(dt)) { say('Turning your car upright', 2); lap.valid = false; drift.run = 0; } const turning = car.righting, heaving = !!turning;
    /* the autopilot has no Reset button, so it is taken back when it is stranded on a loop or can't be turned over */
    down = pilot && car.speed < 2 && hypot(car.v[0], car.v[1], car.v[2]) < 2 && T.rib[L.i] || pilot && turning && turning.t > 8 ? down + dt : 0; if (down > 2.2) { reset(true); say('Back on the road', 1.5); }
    /* the autopilot ran into something it can't drive out of, or can't find its way back */
    stuck = pilot && !swims && !heaving && !turning0() && car.speed < 1 && lap.t > 1 && body.out <= 0 ? stuck + dt : 0; astray = pilot && !swims && !heaving && !overland() && abs(L.d) > T.hw[L.i] + 3 ? astray + dt : 0; const hurry = pilot && pace() > Track.WILD; if (!pilot || swims || turning0() || hypot(car.p[0] - post[0], car.p[1] - post[1]) > 30) { post = [...car.p]; idle = 0; } else if (!heaving) idle += dt;      /* rocking at the foot of a loop is no headway */
    if (r && r.held) stuck = astray = idle = 0;
    if (overland() && (stuck > 6 || idle > 14)) { stuck = idle = 0; arrived(true); }
    if (stuck > (hurry ? 2.5 : 4) && !overland() || astray > (hurry ? 7 : 12) || idle > (hurry ? 6 : 10) && !overland()) { stuck = astray = idle = 0; reset(true); say('Back on the road', 1.5); }
    if (T.endless) { journey(s, dt); return; }
    if (lap.prev > len * 0.9 && s < len * 0.1) { if (lap.on) finish(); lap.on = true; newLap(false); } else if (lap.prev < len * 0.1 && s > len * 0.9) { lap.on = false; } lap.prev = s;
    if (pilot) lap.auto = true;
    if (lap.on) { const b = floor(s / len * 200); if (lap.trace[b] === undefined) { lap.trace[b] = lap.t; const best = lap.ref[b] || 0; if (best && b > 1) { const d = lap.t - best; $('delta').textContent = (d >= 0 ? '+' : '−') + abs(d).toFixed(2); $('delta').style.color = d > 0 ? '#ffb39c' : '#a9f0b2'; } } if (lap.valid && car.w.every(w => w.g.surf >= 2)) { lap.valid = false; say('Off track. This lap won’t count.', 2); } }
  }
  /* The endless road has no laps: count the distance, name each new place, and bring the autopilot back when it has gone down in the sea or is far from the road. */
  const trip = { new: 0, at: none(), from: 0, own: 0, far: 0, best: 0, zone: '', saved: 0, wet: 0, sunk: false }, km = m => opt.mph ? (m / 1609).toFixed(1) + ' mi' : (m / 1000).toFixed(1) + ' km';
  function journey(s, dt) {
    if ((unsaved += dt) > 2) remember();
    { const on = abs(L.d) < T.hw[L.i] + 3, [x, y] = car.p, at = trip.at, go = at ? hypot(x - at[0], y - at[1]) : 0; if (!at || go > 60) trip.at = some([x, y]); else if (go > 5) { trip.at = some([x, y]); if (on) { trip.far += go; if (!pilot) trip.own += go; } } } const gone = trip.own; if (gone > trip.best) { trip.best = gone; if (gone - trip.saved > 200) { trip.saved = gone; saveKept('farthest', Math.round(gone)); } }
    const net = T.net; if (!net) return; const z = net.zone(s).name; trip.new = z !== trip.zone ? trip.new + dt : 0; if (!trip.zone || trip.new > 2.5) { if (trip.zone) say(z, 2.2); trip.zone = z; trip.new = 0; }
    const H = car.hull, sea = H.sub > 0.25, sunk = sea && H.under > 0.3; if (pilot && (sunk && trip.wet > 9 || trip.wet > 40 || !sea && !overland() && abs(L.d) > 420)) { reset(true); say(sea ? 'Out of the sea' : 'Back on the road', 1.5); } else if (sunk && !trip.sunk) say('Going down. Press Reset to get back to the road', 4); else if (sea && !trip.wet) say('Afloat, but filling with water', 3); trip.sunk = sunk || sea && trip.sunk; trip.wet = sea ? trip.wet + dt : 0;
  }
  function finish() { const quiet = over(); lap.last = lap.t; $('last').textContent = fmt(lap.t) + (lap.valid ? '' : lap.back ? ' (rewound)' : ' (off track)'); if (lap.valid && !lap.auto && !(lap.t >= lap.best)) { lap.best = lap.t; lap.ref = lap.trace.slice(); saveKept(bestKey(), { t: lap.t, trace: lap.ref }); $('best').textContent = fmt(lap.t); if (!quiet) say('Best lap ' + fmt(lap.t), 3); } else if (!quiet) say(fmt(lap.t), 2.5); }

  /* Drift points: tail angle times speed, while the car slides on the road. Hold the slide to bank it; spin or leave the road and it is lost. */
  let stuck = 0, astray = 0, idle = 0, post = [1e9, 1e9, 0], fell = -1, down = 0, rest = 0, fainted = false, struck = false; const drift = { run: 0, calm: 0, total: 0, best: 0 }, showDrift = () => { const on = T.def.id === 'drift' && !race; $('drift').hidden = !on; if (on) { $('dnow').textContent = Math.round(drift.total + drift.run).toLocaleString('en'); $('dbest').textContent = Math.round(drift.best).toLocaleString('en'); $('drift').classList.toggle('on', drift.run > 0); } };
  function scoreDrift(dt) {
    const a = abs(atan2(car.vb[1], abs(car.vb[0]))) * 57.3, off = car.w.filter(w => w.g.surf >= 2).length > 2, sliding = car.vb[0] > 0 && car.speed > 6 && a > 9;
    if (off || a > 75 && car.speed > 3 || car.vb[0] < -2) { if (drift.run > 150) say(off ? 'Off the road. Points lost' : 'Spun. Points lost', 1.4); drift.run = 0; drift.calm = 0; }
    else if (sliding) { drift.run += dt * a * car.speed * 0.45; drift.calm = 0; }
    else if (drift.run > 0 && (drift.calm += dt) > 0.9) { if (drift.run > 100) say('+' + Math.round(drift.run).toLocaleString('en'), 1.2); drift.total += drift.run; drift.run = 0; if (!pilot && drift.total > drift.best) { drift.best = drift.total; saveKept(driftKey(), drift.best); } }
    showDrift();
  }

  /* draw the car where the physics put it */
  function pose() {
    stand(car, model, false); model.tail.value = car.in.brake > 0.05 ? 3.2 : soaked() ? 0.9 : 0.35; const room = model.room; if (room) room.wheel.rotation.x = -car.steer * car.spec.steerRatio;
    for (const o of views) { o.d = camera.position.distanceTo(o.at); o.at = v3of(o.car.p); T.seat(o.seat); stand(o.car, o.model, o.d > 90); o.model.tail.value = o.car.in.brake > 0.05 ? 3.2 : soaked() ? 0.9 : 0.35; } T.seat(0);
  }
  function stand(car, model, far) {
    const g = model.group, q = car.q; g.position.set(car.p[0], car.p[1], car.p[2]); g.quaternion.set(q[1], q[2], q[3], q[0]); model.under.visible = !far; if (!far) model.shade(car);
    car.w.forEach((w, i) => { const m = model.wheels[i]; m.hub.position.set(w.x, w.y, w.hub + w.c); m.hub.rotation.z = w.delta; m.spin.rotation.y = w.ang; m.dm.emissiveIntensity = Phys.smooth(430, 780, w.disc) * 2.4; });
    model.rev.value = car.gear < 0 ? 2 : 0;
  }
  /* the cars in the menu */
  const cards = () => [...designs.map(specOf), ...CARS].map(spec => ({ spec, colour: spec.look.colour, canvas: $('pic-' + spec.id) })), pictures = Showroom.open(cards(), stand, renderer.toneMappingExposure);
  /* The car designer. The game and its menu rest while it is open. What was kept of a drive in the old shape starts afresh from the same spot */
  const designer = Designer.make({ sharp: SHARP, exposure: renderer.toneMappingExposure, stand, done: (d, id) => { const base = carOf().rest; keepDesign(d, id); pictures.show(cards()); const j = loadKept('journey', none()), own = d ? d.id : id; if (j && j.car === own) { j.car = ''; saveKept('journey', j); } if (d) takeCar(d.id, true); else if (opt.car === id) takeCar(base ? base.id : 'roadster', true); const e = $('car-' + opt.car).parentElement; if (e) e.scrollIntoView({ block: 'nearest' }); } });
  const design = (d, old) => { pictures.drop(); const ok = designer.start(d, old); $('dnote').hidden = ok; if (!ok) $('dnote').textContent = 'There is no graphics memory left for the designer. Close other tabs and try again.'; };
  $('design').onclick = () => { const c = carOf(), names = designs.map(d => d.name); let n = 1, name = 'My car'; while (names.includes(name)) name = `My car ${++n}`; design({ id: 'my-' + Date.now().toString(36), name, of: (c.rest || c).id, p: {}, pulls: [] }, false); };
  $('undesign').onclick = () => { const d = designOf(opt.car); if (d) designer.remove(d); };
  $('redesign').onclick = () => { const d = designOf(opt.car); if (d) design(d, true); };
  const sprayC = k => { const c = climate.p.cover, d = Nature.AIRU.dimA.value; return [[0.80, d.x], [0.83, d.y], [0.85, d.z]].map(([v, s]) => min(1, lerp(v, s * 1.7, c) * k)); }, lerp = (a, b, t) => a + (b - a) * t;
  /* what broke since the last picture: pieces fly, and it is heard */
  function smashes(dt) {
    const D = debris, things = world.things, S = sound; if (!things || !D) return; let n = 0; const p = climate.p; for (const e of things.tell) {
      const x = e.p[0] - car.p[0], y = e.p[1] - car.p[1], d = hypot(x, y); if (d > 160 || n++ > 24) continue; D.on(e, p.snow, p.water); if (!S || !opt.sound) continue; camera.getWorldDirection(ahead); const far = max(0, d - 3), side = clamp((x * -ahead.z + y * -ahead.x) / (d + 2), -1, 1), t = e.t, thick = t.r * 2, own = e.c === car;
      if (e.what === 'break') { S.crash('wood', thick, clamp(0.35 + thick * 2.4, 0.4, 1.3), far, side); if (t.drawn !== 'sign') S.crash('swish', 0.3, 0.5, far, side); if (own) S.thump(clamp(thick * 26, 1.5, 9)); } else if (e.what === 'land') S.crash('fall', thick, clamp(0.25 + thick * 2.2, 0.3, 1.2), far, side); else if (e.what === 'bush') S.crash('swish', t.size * 0.08, clamp(e.hard / 30, 0.15, 0.6), far, side); else if (e.what === 'rock') { S.crash('stone', 0, clamp(e.hard / 9, 0.12, 1.3), far, side); if (own) S.thump(e.hard); } else { if (own) S.thump(e.hard); S.crash('wood', 0.05, clamp(e.hard / 25, 0.05, 0.4), far, side); }
    } things.tell.length = 0; D.tick(dt, climate.wind); world.ruins();
  }
  function effects(dt) { smashes(dt); spray(car, dt, true); for (const o of views) if (o.d < 80) spray(o.car, dt, false); marks.flush(); puffs.tick(dt); }
  function spray(car, dt, own) {
    const R = car.R, H = car.hull; car.w.forEach((w, i) => {
      if (H.sub > 0 && H.S0 > w.g.z + 0.05) { marks.last[i] = null; return; }                  // under water neither dust nor tracks: see dive.js
      const x = car.p[0] + R[0] * w.x + R[1] * w.y, y = car.p[1] + R[3] * w.x + R[4] * w.y, z = w.g.z + 0.012, hard = w.g.surf < 2, a = w.Fz < 100 || w.g.rib ? 0 : white() ? clamp(car.speed / 3, 0, 0.42) : hard ? clamp((w.slip - 0.95) * 0.5, 0, 0.62) * clamp(w.slide / 1.5, 0, 1) * (soaked() ? 0.12 : 1) : clamp(car.speed / 12, 0, 0.45); if (own) marks.add(i, x, y, z, R[0], R[3], w.width * 0.9, a, white() ? [0.20, 0.22, 0.25] : hard ? [0.025, 0.025, 0.027] : [0.13, 0.10, 0.06]);
      const r = Math.random(), rate = dt * 60;
      if (white()) { if (car.speed > 5 && r < clamp(car.speed / 30 + w.slide / 12, 0, 0.8) * rate) puffs.add([x - R[0] * 0.3, y - R[3] * 0.3, z + 0.15], [car.v[0] * 0.4 + (Math.random() - 0.5) * 1.5, car.v[1] * 0.4 + (Math.random() - 0.5) * 1.5, 1.2], 0.9, clamp(car.speed / 160 + w.slide / 40, 0.05, 0.34), sprayC(1.15), 1.1); }
      else if (hard && !soaked() && w.slide > 3.5 && w.Fz > 500 && r < min(0.75, w.slide / 14) * rate) puffs.add([x, y, z + 0.12], [car.v[0] * 0.18 + (Math.random() - 0.5), car.v[1] * 0.18 + (Math.random() - 0.5), 0.5], 0.75, clamp(w.slide / 30, 0.06, 0.36), [0.80, 0.80, 0.80], 1.5);
      else if (!hard && car.speed > 6 && r < 0.4 * rate) puffs.add([x, y, z + 0.1], [car.v[0] * 0.25, car.v[1] * 0.25, 0.9], 0.7, w.g.surf === 3 ? 0.42 : 0.16, w.g.surf === 3 ? [0.62, 0.53, 0.40] : [0.36, 0.32, 0.20], 1.4);
      else if (soaked() && hard && w.slide > 3 && w.Fz > 500 && r < 0.8 * rate) puffs.add([x, y, z + 0.15], [car.v[0] * 0.35 + (Math.random() - 0.5) * 2, car.v[1] * 0.35 + (Math.random() - 0.5) * 2, 1.6], 1.0, clamp(w.slide / 45, 0.05, 0.24), sprayC(1), 1.1);
      else if (soaked() && hard && car.speed > 14 && r < min(0.95, 0.6 + w.water * 0.15) * rate) puffs.add([x - R[0] * 0.4, y - R[3] * 0.4, z + 0.2], [car.v[0] * 0.55, car.v[1] * 0.55, 1.4 + w.water * 0.35], 0.9 + min(0.8, w.water * 0.16), clamp(car.speed / 400 * (1 + w.water * 0.3), 0.03, 0.15), sprayC(0.95), 1.0);
    });
  }

  const lamp = { p: new THREE.Vector3(), d: new THREE.Vector3(), u: new THREE.Vector3() };
  /* where the car stands and which way it points, so that grass under it lies flat */
  const under = new THREE.Vector4(), footprint = () => { const p = v3of(car.p), R = car.R, l = hypot(R[0], R[3]) || 1; return under.set(p.x, p.z, R[0] / l, -R[3] / l); };
  const skyTick = dt => { const R = car.R, p = car.p, n = car.nose - 0.1; lamp.p.copy(v3(p[0] + R[0] * n, p[1] + R[3] * n, p[2] + R[6] * n + 0.12)); lamp.d.set(R[0], R[6], -R[3]); lamp.u.set(R[2], R[8], -R[5]); world.sky.tick(camera, dt, lamp, mode === 'drive' && opt.cam === 1); };

  /* cameras */
  const L2 = Track.spot();
  let camInit = false; const cp = new THREE.Vector3(), ct = new THREE.Vector3(), up = new THREE.Vector3(), head = [0, 0, 0]; let camYaw = 0, tv = -1, ride = 0; let fall = 0, loose = 0; const fallP = new THREE.Vector3(); const rideP = new THREE.Vector3(), rideT = new THREE.Vector3(), rideU = new THREE.Vector3(0, 1, 0), FR = { p: [0, 0, 0], t: [0, 0, 0], n: [0, 0, 0], l: [0, 0, 0] };
  /* Lifts the eye to at least h metres over the ground it is above, for when a crash has left the car's nose or roof in the dirt, or the car stands beside a slope */
  const clear = h => { if (car.w.some(w => w.g.rib)) return; const x = cp.x + T.O[0], y = T.O[1] - cp.z, net = T.net; T.locate(x, y, 10, L2, cp.y); if (!T.rib[L2.i]) cp.y = max(cp.y, (net ? net.surface(x, y) : T.height(L2.i, L2.u, L2.d, true)) + h); };
  function cameraTick(dt) {
    const R = car.R, p = car.p, v = car.speed, pt = (a) => v3(p[0] + R[0] * a[0] + R[1] * a[1] + R[2] * a[2], p[1] + R[3] * a[0] + R[4] * a[1] + R[5] * a[2], p[2] + R[6] * a[0] + R[7] * a[1] + R[8] * a[2]); let fov = 50; const H = car.hull, cam = mode === 'drive' ? opt.cam === 3 && H.under > 0 ? 0 : opt.cam : -1;   /* nobody on the shore can see a sunken car */
    model.inside(cam === 1); document.body.classList.toggle('inside', cam === 1); if (!fall) camera.up.set(0, 1, 0); const portrait = camera.aspect < 1;
    if (cam === -1) { orbit += dt * 0.10; const wide = innerWidth > 760, r = portrait ? 8.6 : 6.9; ct.copy(v3(p[0], p[1], p[2] + 0.1)); cp.copy(v3(p[0] + cos(orbit) * r, p[1] + sin(orbit) * r, p[2] + 1.05)); fov = portrait ? 48 : 40; clear(0.4); camera.position.copy(cp); if (wide) camera.setViewOffset(innerWidth, innerHeight, -$('menu').offsetWidth / 2, 0, innerWidth, innerHeight); else if (portrait) camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.33, innerWidth, innerHeight); camera.lookAt(ct); camInit = false; }
    else {
      camera.clearViewOffset();
      if (cam === 0) {
        const swims = H.sub > 0.2, dir = !swims && v > 4 && car.vb[0] > 0 ? atan2(car.v[1], car.v[0]) : car.yaw; let y = car.yaw, d = atan2(sin(dir - y), cos(dir - y)); y += d * 0.55 * clamp(v / 12, 0, 1); if (swims && abs(R[6]) > 0.7) y = camYaw;   /* on its nose a car points nowhere */ if (!camInit) { camYaw = y; camInit = true; head[0] = 0; camZ = p[2]; dip = 0; } if (swims) { camZ += (p[2] - camZ) * (1 - exp(-dt * (3 + dip * 4))); dip += (Phys.smooth(-0.1, 1.8, H.under) - dip) * (1 - exp(-dt * 2)); } else { camZ += (p[2] - camZ) * (dip > 0.01 || H.sub > 0 ? 1 - exp(-dt * 6) : 1); dip *= exp(-dt * 6); } camYaw += atan2(sin(y - camYaw), cos(y - camYaw)) * (1 - exp(-dt * 7)); head[0] += (car.gs[0] - head[0]) * (1 - exp(-dt * 4));
        const D = 5.5 + head[0] * 0.55 + v * 0.008 + (portrait ? 1.6 : 0) + dip * 1.4; T.locate(p[0] - cos(camYaw) * D, p[1] - sin(camYaw) * D, 10, L2); const net = T.net, gz = net ? net.surface(p[0] - cos(camYaw) * D, p[1] - sin(camYaw) * D) : T.height(L2.i, L2.u, clamp(L2.d, -T.wr[L2.i], T.wl[L2.i])); cp.copy(v3(p[0] - cos(camYaw) * D, p[1] - sin(camYaw) * D, aloft(p[0] - cos(camYaw) * D, p[1] - sin(camYaw) * D, max(camZ + 1.13 - dip * 0.85, gz + 0.7 - dip * 0.2)))); ct.copy(v3(p[0] + cos(camYaw) * 3.2, p[1] + sin(camYaw) * 3.2, camZ + 0.55 + dip * 1.05)); fov = 52 + dip * 10 + v * 0.16 + (portrait ? 12 : 0);
        /* on a loop the camera runs along the road behind the car, and turns over with it */
        if (T.loops.length) {
          T.locate(p[0], p[1], 11, L2, p[2]); const q = (L2.rib || !T.rib[L2.i]) && !fall ? T.loops.find(q => L2.i >= q.a - 3 && L2.i < q.b + 5) : null;
          /* off the road and dropping: cut to a camera standing beside the loop, which watches the car come down */
          loose = car.w.every(w => w.Fz < 1) ? loose + dt : 0; if (loose > 0.18 && car.R[8] < 0.6 && T.rib[L2.i] && !fall && T.loops[T.rib[L2.i] - 1]) { fall = 0.01; const q0 = T.loops[T.rib[L2.i] - 1], g = -sign(q0.shift) * 27, m = q0.mid; if (q0.lean) fallP.copy(v3(m[0] + q0.ec[0] * 40, m[1] + q0.ec[1] * 40, q0.base + 13)); else fallP.copy(v3(m[0] + q0.l[0] * g + q0.t[0] * 9, m[1] + q0.l[1] * g + q0.t[1] * 9, q0.base + 11)); } if (fall && ((fall += dt) > 5 || car.R[8] > 0.8 && loose === 0 && fall > 1)) { fall = 0; camInit = false; ride = 0; }
          ride += ((q ? 1 : 0) - ride) * (1 - exp(-dt * (q ? 6 : 4)));
          const ring = T.ring; if (q && ring) { const s2 = L2.s / T.ds - (D + 0.6) / T.ds, flat = k => ({ p: [T.RB[k].p[0] + q.t[0] * (s2 - k) * T.ds, T.RB[k].p[1] + q.t[1] * (s2 - k) * T.ds, q.base], n: [0, 0, 1], l: [q.l[0], q.l[1], 0], t: q.t }), f = s2 < q.a ? flat(q.a) : s2 >= q.b ? flat(q.b) : ring.frame(floor(s2), s2 % 1, FR), d = clamp(L2.d, -3, 3); rideP.copy(v3(f.p[0] + f.n[0] * 1.75 + f.l[0] * d, f.p[1] + f.n[1] * 1.75 + f.l[1] * d, f.p[2] + f.n[2] * 1.75 + f.l[2] * d)); rideT.copy(pt([2.2, 0, 0.75])); rideU.set(f.n[0] + R[2], f.n[2] + R[8], -f.n[1] - R[5]).normalize(); }
          if (ride > 0.01) { cp.lerp(rideP, ride); ct.lerp(rideT, ride); camera.up.lerp(rideU, ride).normalize(); if (q) camYaw = atan2(q.t[1], q.t[0]); } else ride = 0;
          if (fall) { cp.copy(fallP); ct.copy(v3(p[0], p[1], p[2])); camera.up.set(0, 1, 0); fov = portrait ? 62 : 42; }
        }
      } else if (cam === 3) {
        T.locate(p[0], p[1], 10, L2, p[2]); let n = floor(L2.s / 170 + 0.5); const net = T.net; if (net) { const r = net.runOf(L2.i); if (r) { const k = clamp(Math.round((L2.i - r.i0) / 85) * 85, min(18, r.n >> 1), max(r.n - 19, r.n >> 1)); n = (r.i0 + k) * 2 / 170; } } for (const q of T.loops) if (n * 170 > q.a * T.ds - 30 && n * 170 < q.b * T.ds + 20) n = (q.a * T.ds - 45) / 170; if (n !== tv || !camInit) { tv = n; camInit = true; } const i = Math.round(((n * 170) % T.length) / T.ds) % T.N, side = T.sm[i] < 0 ? 1 : -1, d = side * ((side > 0 ? T.wl[i] : T.wr[i]) + 1.4); cp.copy(v3(T.x[i] - T.ty[i] * d, T.y[i] + T.tx[i] * d, T.height(i, 0, d) + 2.7)); ct.copy(v3(p[0], p[1], p[2] + 0.1)); fov = clamp(2 * atan(5.2 / cp.distanceTo(ct)) * 57.3, 9, 62);
      } else {
        const e = cam === 1 ? model.eye : model.bonnetEye; if (!camInit) { head.fill(0); camInit = true; } const k = 1 - exp(-dt * 9); head[0] += (car.gs[0] - head[0]) * k; head[1] += (car.gs[1] - head[1]) * k; const h = cam === 1 ? 1 : 0.3; cp.copy(pt([e[0] - head[0] * 0.030 * h, e[1] - head[1] * 0.028 * h, e[2]])); const look = cam === 1 ? clamp(car.steer * 0.35, -0.12, 0.12) : 0; ct.copy(pt([e[0] + 10 * cos(look), e[1] + 10 * sin(look), e[2] - (cam === 1 ? 1.05 : 0.75)])); up.set(R[2], R[8], -R[5]); if (!car.w[0].g.rib && !car.w[2].g.rib) up.y += 0.8; camera.up.copy(up.normalize()); fov = cam === 1 ? (portrait ? 84 : 66) : 62;
      }
      if (cam === 1 || cam === 2) clear(0.12); camera.position.copy(cp); camera.lookAt(ct);
    }
    if (abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * (cam === 3 ? min(1, dt * 8) : 1); camera.updateProjectionMatrix(); }
    world.follow(v3of(p));
  }
  /* While the car floats, the chase camera sinks and looks up more the deeper the car goes. It never sits right in the surface: it stays above until the roof is gone, and then drops under. */
  let camZ = 0, dip = 0; const aloft = (x, y, z) => { const sea = dive, net = T.net; if (!sea || !net || car.hull.sub <= 0.02 || z > 4) return z; const s = sea.level(x, y); return car.hull.under < 0.5 ? max(z, s + 0.4) : min(z, max(s - 0.4, net.surface(x, y) + 0.35)); };

  /* instruments */
  const map = pen($('map')), base = document.createElement('canvas'); let mp = (x, y) => [x, y];
  /* On the endless roads the map shows the kilometre around the car, with the way ahead pointing up. The roads are drawn north up on a larger sheet, again whenever the car has gone 90 m, and the sheet is turned. */
  /** type Sheet = {x: Number, y: Number, n: Number} */
  const sheet = document.createElement('canvas'), MK = 0.17, MS = 640; let sheetAt /*: Sheet | Null */ = null;
  /** function drawSheet() => Sheet | Null */
  function drawSheet() {
    const net = T.net, r0 = race; if (!net) return null; const at = { x: car.p[0], y: car.p[1], n: net.runs.size }, o = [at.x, at.y], g = pen(sheet); sheet.width = sheet.height = MS;
    Atlas.roads(g, T, at.x, at.y, MS, MK, [5, 3.4, 2.6], 5, [7, 6]);
    /* the course of a race, or the way to a place */
    const c = r0 && r0.course, w = led(), trace = (l, a, b, colour) => { g.setLineDash([]); g.beginPath(); for (let m = a; m <= b; m++) g.lineTo(MS / 2 + (l.x[m] - o[0]) * MK, MS / 2 - (l.y[m] - o[1]) * MK); g.lineWidth = 5; g.strokeStyle = colour; g.stroke(); }; if (r0 && c) trace(c, r0.index(r0.start), r0.index(r0.end), C('garnet-lit')); else if (w && !w.loop) trace(w.line, 0, w.end, WAY);
    return at;
  }
  function drawRoadMap() {
    const net = T.net, last = sheetAt; if (!net) return; const at = !last || hypot(car.p[0] - last.x, car.p[1] - last.y) > 90 || last.n !== net.runs.size && Math.random() < 0.03 ? drawSheet() : last; if (!at) return; sheetAt = at;
    map.clearRect(0, 0, 280, 280); map.save(); map.beginPath(); map.arc(140, 140, 136, 0, 7); map.fillStyle = Dial.alpha(C('leather-deep'), 0.42); map.fill(); map.clip(); const a = camYaw;
    map.save(); map.translate(140, 185); map.rotate(a - PI / 2); map.drawImage(sheet, -MS / 2 - (car.p[0] - at.x) * MK, -MS / 2 + (car.p[1] - at.y) * MK); map.restore();
    map.translate(140, 185); map.rotate(a - car.yaw); map.beginPath(); map.moveTo(0, -15); map.lineTo(10, 11); map.lineTo(-10, 11); map.closePath(); map.fillStyle = C('garnet-lit'); map.fill(); map.lineWidth = 3; map.strokeStyle = '#fff'; map.stroke(); map.restore();
    for (const o of views) { const dx = (o.car.p[0] - car.p[0]) * MK, dy = -(o.car.p[1] - car.p[1]) * MK, r = a - PI / 2, x = 140 + dx * cos(r) - dy * sin(r), y = 185 + dx * sin(r) + dy * cos(r); if (hypot(x - 140, y - 140) < 128) dot(x, y, 7, C('copper')); }
    const to = aim(); if (to) { const dx = (to.x - car.p[0]) * MK, dy = -(to.y - car.p[1]) * MK, r = a - PI / 2, x = dx * cos(r) - dy * sin(r), y = 45 + dx * sin(r) + dy * cos(r), k = min(1, 122 / (hypot(x, y) || 1)); dot(140 + x * k, 140 + y * k, 9, WAY); }          // at the rim while it is farther than the map reaches
  }
  const dot = (x, y, r, c) => { map.beginPath(); map.arc(x, y, r, 0, 7); map.fillStyle = c; map.fill(); map.lineWidth = 3; map.strokeStyle = '#fff'; map.stroke(); };
  function drawMapBase() { if (T.endless) return; base.width = base.height = 280; const g = pen(base), x0 = T.x.reduce((a, b) => min(a, b), 1e9), x1 = T.x.reduce((a, b) => max(a, b), -1e9), y0 = T.y.reduce((a, b) => min(a, b), 1e9), y1 = T.y.reduce((a, b) => max(a, b), -1e9), k = 244 / max(x1 - x0, y1 - y0), ox = (280 - (x1 - x0) * k) / 2, oy = (280 - (y1 - y0) * k) / 2; mp = (x, y) => [ox + (x - x0) * k, 280 - oy - (y - y0) * k]; const path = () => { g.beginPath(); for (let i = 0; i <= T.N; i += 4) { const [a, b] = mp(T.x[i % T.N], T.y[i % T.N]); g.lineTo(a, b); } g.closePath(); }; g.lineJoin = 'round'; path(); g.strokeStyle = '#0007'; g.lineWidth = 12; g.stroke(); path(); g.strokeStyle = C('ivory'); g.lineWidth = 5; g.stroke(); const [a, b] = mp(T.x[0], T.y[0]); g.fillStyle = C('garnet-lit'); g.fillRect(a - 3, b - 12, 6, 24); }
  const gm = pen($('gmeter')); let peak = 0, peakT = 0, shown = [0, 0, 1], shownLoss = -1;
  function sight(dt) {
    const f = body.feel, k = 1 - exp(-dt * 14); for (let i = 0; i < 3; i++) shown[i] += (f[i] - shown[i]) * k; const z = shown[2]; if (z > peak || (peakT -= dt) < 0) { peak = z; peakT = 3; }
    Dial.gees(gm, 288, { x: shown[1], y: -shown[0], z, all: hypot(shown[0], shown[1], shown[2]), peak, state: body.loss > 0.55 || z > 5 ? 2 : body.loss > 0.02 || z > 4 ? 1 : 0 });
    const l = opt.black && mode === 'drive' ? body.loss : 0; if (abs(l - shownLoss) < 0.004 && l !== 0 && l !== 1 || l === shownLoss) return; shownLoss = l; const g = $('grey'), d = $('dark'); g.hidden = d.hidden = l === 0;
    if (l) { g.style.opacity = `${min(1, l * 1.5)}`; const r = (1 - l) * 105; d.style.background = l === 1 ? '#000' : `radial-gradient(ellipse farthest-corner,#0000 ${r - 12}%,rgb(0 0 0/${min(1, l * 1.8)}) ${r + 34}%)`; }
  }
  const flat = pen($('tach')), round = pen($('dial')), tele = pen($('tele'));
  function gauges() {
    const e = car.spec.engine, n = car.shiftT > 0 ? car.nextGear : car.gear;
    const now = { rpm: car.rpm, max: e.redline, red: e.redline * 0.94, unit: opt.mph ? 'mph' : 'km/h', gear: n < 0 ? 'R' : n === 0 ? 'N' : `${n}`, speed: Math.round(car.speed * (opt.mph ? 2.237 : 3.6)) }; $('gear').textContent = now.gear; $('speed').textContent = `${now.speed}`; if (touch.ui) Dial.scale(flat, 400, now); else if (opt.cam !== 1) Dial.dial(round, 480, now); if (T.endless) { $('now').textContent = km(max(0, trip.far - trip.from)); $('last').textContent = opt.mph ? `${Math.round(car.p[2] * 3.281)} ft` : `${Math.round(car.p[2])} m`; $('best').textContent = km(trip.best); } else $('now').textContent = fmt(lap.on ? lap.t : 0);
    if (touch.ui) {                                                               // a slider turns amber while its tyres are past their best grip, or an aid is holding them there
      const gas = pilot ? car.in.throttle : touch.gas, br = pilot ? car.in.brake : touch.brake, past = d => car.w.some(q => d * q.kap > q.kpk * 1.15), mv = abs(car.vb[0]) > 3;
      $('tbrake').classList.toggle('slip', br > 0 && mv && (car.absOn > 0.5 || past(-1))); $('tgas').classList.toggle('slip', gas > 0 && (car.tcOn > 0.5 || past(1)));
    }
    $('labs').className = car.absOn > 0.5 ? 'on' : ''; $('ltc').className = car.tcOn > 0.5 ? 'on' : ''; $('lesc').className = car.escOn > 0.4 ? 'on' : ''; $('lauto').className = pilot ? 'on' : ''; $('leasy').hidden = opt.level !== 'easy' || pilot; $('leasy').className = easy.push > 0 ? 'on' : '';
    if (T.endless) drawRoadMap(); else { map.clearRect(0, 0, 280, 280); map.drawImage(base, 0, 0); for (const o of views) { const [a, b] = mp(o.car.p[0], o.car.p[1]); dot(a, b, 7, C('copper')); } const w = led(); if (w) { const [a, b] = mp(w.line.x[w.end], w.line.y[w.end]); dot(a, b, 9, WAY); } const [a, b] = mp(car.p[0], car.p[1]); map.beginPath(); map.arc(a, b, 10, 0, 7); map.fillStyle = C('garnet-lit'); map.fill(); map.lineWidth = 4; map.strokeStyle = '#fff'; map.stroke(); }
    if (opt.tele && !document.body.classList.contains('touch')) drawTele();
  }
  const heat = t => t < 60 ? [90 + (t - 20) * 1.2, 150, 215 - (t - 20) * 1.5] : t < 105 ? [120, 200, 120] : [min(255, 150 + (t - 105) * 3), max(50, 190 - (t - 105) * 3), 70];
  function drawTele() {
    const g = tele; g.clearRect(0, 0, 440, 400); g.fillStyle = Dial.alpha(C('leather-deep'), 0.56); g.beginPath(); if ('roundRect' in g) g.roundRect(0, 0, 440, 400, 12); else g.rect(0, 0, 440, 400); g.fill(); g.lineCap = 'round'; const f = Dial.FACE;
    car.w.forEach((w, i) => { const x = i % 2 ? 316 : 124, y = i < 2 ? 92 : 278, r = sqrt(max(0, w.muNow * w.Fz || 0)) * 0.74, c = heat(w.T), cap = max(1, w.muNow * w.Fz * 1.05), use = hypot(w.Fx, w.Fy) / cap; g.save(); g.translate(x, y); g.fillStyle = `rgb(${c.map(Math.round)})`; g.globalAlpha = 0.95; g.save(); g.rotate(-w.delta); g.fillRect(-13, -36, 26, 72); g.restore(); g.globalAlpha = 1; g.beginPath(); g.arc(0, 0, r, 0, 7); g.lineWidth = 4; g.strokeStyle = w.slip > 1.35 ? C('garnet-lit') : '#ffffffb0'; g.stroke(); g.beginPath(); g.moveTo(0, 0); g.lineTo(-w.Fy / cap * r, -w.Fx / cap * r); g.lineWidth = 9; g.strokeStyle = C('leather-deep'); g.stroke(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '400 25px ' + f; g.textAlign = i % 2 ? 'left' : 'right'; g.fillText(`${Math.round(w.T)}°`, i % 2 ? 62 : -62, i < 2 ? -52 : 76); const s = clamp((w.c + 0.05) / 0.13, 0, 1) * 60; g.fillStyle = '#ffffff40'; g.fillRect(i % 2 ? 84 : -92, -30, 8, 60); g.fillStyle = C('copper'); g.fillRect(i % 2 ? 84 : -92, 30 - s, 8, s); g.restore(); });
    g.strokeStyle = '#ffffff50'; g.lineWidth = 3; g.beginPath(); g.arc(220, 185, 46, 0, 7); g.stroke(); g.beginPath(); g.arc(220, 185, 23, 0, 7); g.stroke(); g.fillStyle = C('garnet-lit'); g.beginPath(); g.arc(220 + clamp(car.gs[1] * 38, -60, 60), 185 + clamp(car.gs[0] * 38, -60, 60), 8, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '400 25px ' + f; g.fillText(hypot(car.gs[0], car.gs[1]).toFixed(2) + ' g', 220, 262);
    g.font = '400 22px ' + f; g.fillStyle = '#ffffffd0'; g.fillText('Circle: grip available. Line: grip used.', 220, 384);
  }

  /* The mirrors show the road, the land, the car and its smoke. Grass, crowd, rain and trees in 3D are left out, and the smoke's dots are sized for the small picture. */
  const unseen = () => { const h = puffs.mat.uniforms.h, was = h.value, crowd = people, sea = dive, off = [...world.unseen(), ...(crowd ? [crowd.group] : []), ...(sea ? sea.meshes : [])].filter(o => o.visible); for (const o of off) o.visible = false; world.flat(true); h.value = 200; return () => { for (const o of off) o.visible = true; world.flat(false); h.value = was; }; };
  const ahead = new THREE.Vector3(); let prev = 0, beat = false, gone = none();
  function render(dt) {
    if (designer.open) { designer.tick(dt); return; } if (mode === 'drive') playRadio(dt); if (mapOpen) { mapTick(); return; }
    const S = sound, sea = dive, crowd = people;
    if (T.endless && world.recentre(car.p)) camInit = camInit && opt.cam !== 3;
    if (mode === 'drive') { advance(dt); if (winding) world.ruins(); else effects(dt); } pose(); cameraTick(dt); if (mode !== 'drive') { pictures.tick(dt, orbit); climate.tick(dt, car.p); } skyTick(dt); if (sea) sink(sea, dt);
    if (mode === 'drive') { if (pilot && touch.ui) ghost(); if (led()) leadOn(dt); else if (world.line.visible) { driver.find(true); world.paintLine(driver.m, driver.v, car.speed); } if (!touch.ui) { gauges(); sight(dt); } else { beat = !beat; if (beat) gauges(); else { sight(dt * 2); showRoom(dt * 2); } } showWay(dt); if (msgT > 0 && (msgT -= dt) <= 0) $('msg').classList.remove('on'); if (S) S.update(car, dt, opt.sound, opt.black ? body.loss : 0, opt.cam === 1, sea ? sea.under : 0); if (S && views.length && opt.sound) { camera.getWorldDirection(ahead); S.others(views.map(o => ({ car: o.car, d: o.d, x: clamp(((o.at.z - camera.position.z) * ahead.x - (o.at.x - camera.position.x) * ahead.z) / (o.d + 1) , -1, 1) })).sort((a, b) => a.d - b.d), low ? 1 : 2); } if (S) { const R = roar || new Sky.Voices(S); roar = R; R.update(climate, world.sky, car.speed, opt.cam === 1); } }
    wall.tick(T, easy, car, mode === 'drive' && helps && easy.on, dt); world.tick(camera.position, dt, footprint()); if (crowd) crowd.tick(camera, v3of(car.p), dt); const inner = model.room, room = model.group.visible && inner && inner.group.visible ? inner : null; if (room) { model.group.updateMatrixWorld(true); room.light(renderer, model.group, world.sky.dir || Nature.SUN); Interior.live(room, car, opt.mph, dt, radio); if (mirrors.of !== room.group) mirrors.fit(room); }
    glare.motion.begin({ camera, W: world.W, cars: [{ group: model.group, own: true, spec: car.spec, w: car.w }, ...views.map(o => ({ group: o.model.group, own: false, spec: o.car.spec, w: o.car.w }))], dt, on: opt.blur && mode === 'drive', whole: level < 2, pan: opt.cam === 3 });
    glare.draw(scene, camera, world.sky); if (room) mirrors.draw(scene, model.group, camera, unseen, level);
  }
  /* everything about the sea that depends on where the eye is. Below the surface no rain falls and the sun has no glare, and the headlamps show */
  const sink = (sea, dt) => {
    sea.tick({ camera, car, group: model.group, dt, inside: mode === 'drive' && opt.cam === 1, eyeZ: camera.position.y - car.p[2], climate, lens: glare.lens.value, tall: innerHeight * ratio, moving: mode === 'drive' }); const A = Nature.AIRU;
    if (A.under.value.x > 0.5) { world.sky.rain.visible = false; world.sky.rays = 0; if (car.hull.sub > 0.5) { A.wx.value.w = max(A.wx.value.w, 0.6); A.lampP.value.copy(lamp.p); A.lampD.value.copy(lamp.d); A.lampU.value.copy(lamp.u); } }
  };
  /* A mistake in the game would otherwise only look like a frozen picture. Say what went wrong, in words that fit a screenshot. */
  let fails = 0, told = false;
  const notice = (text, button) => { const note = document.createElement('div'), b = document.createElement('button'); note.id = 'trouble'; note.setAttribute('role', 'alert'); b.textContent = button; b.onclick = () => location.reload(); note.append(document.createTextNode(text), b); document.body.append(note); return note; };
  const trouble = (what, where) => { if (told) return; told = true; dark(false); const at = where.match(/[\w.-]+\.js[^\s:]*:\d+:\d+/); notice(`The game stopped because of an error. Please send a screenshot of this: ${what}${at ? ` (${at[0].replace(/\?[^:]*/, '')})` : ''}`, 'Reload the game'); };
  /* The browser took the graphics memory away and may not give it back. Most do within a moment, so the player is told after GRACE seconds of looking at the page, or at once on trying to drive. */
  const GRACE = 4; let lost0 = 0, blank = none(); const dark = on => { const had = blank; if (!on) { lost0 = 0; if (had) had.remove(); blank = null; } else if (!had && !told) blank = some(notice('The graphics have stopped, probably because this device ran short of graphics memory. ' + (opt.gfx === 'auto' ? 'From now on the game uses the low graphics, which need less.' : opt.gfx === 'low' ? 'Closing other tabs and apps may help.' : 'Closing other tabs and apps may help, or choosing Low graphics under Setup.'), 'Reload the game')); };
  function frame(t) {
    requestAnimationFrame(frame); const raw = (t - prev) / 1000; if (gone && !designer.open) { prev = t; lost0 += min(raw, 0.25); if (lost0 > GRACE) dark(true); return; } const dt = min(0.05, raw); if (raw < 0.0005) return; prev = t; try { render(dt); fails = 0; } catch (e) { if (++fails > 2) { console.error(e); if (e instanceof Error) trouble(e.message, e.stack); else trouble(`${e}`, ''); }; return; }      // the menu runs at the full rate too: its camera never stops turning, and skipped pictures show
    if (mode === 'drive' && !mapOpen && opt.gfx === 'auto' && !tight && smooth.note(raw)) { saveKept('level', smooth.level); applyFx(); }
  }
  /* Where the driver is, and how the car moves there. It is used when a new version of the page reloads it, when the phone took the graphics memory away, and to go on with
     a drive on the endless roads another day. There it is written down every 2 seconds, because a phone can close the page without a word. */
  const seedNow = () => { const net = T.net; return net ? net.seed : 0; };
  const keep = () => ({ track: opt.track, seed: seedNow(), car: car.spec.id, ...car.keep(), sea: car.hull.keep(), land: landAt(), sky: climate.keep(), far: trip.far, own: trip.own, turn: car.in.steer, gas: car.in.throttle, brake: car.in.brake, acc });
  const landAt = () => { const g = { ...car.gg }; T.ground(car.p[0], car.p[1], 11, g, car.p[2]); return g.z; };
  let unsaved = 0; const remember = () => { unsaved = 0; if (T.endless && mode !== 'menu' && !gone && [...car.p, ...car.v, ...car.q, ...car.o].every(Number.isFinite)) saveKept('journey', keep()); };
  addEventListener('pagehide', remember);
  const restore = d => {
    if (!d.p || !d.w || d.track !== opt.track || T.endless && !d.seed) return; const now = T.net; if (now && d.seed !== now.seed) build(d.seed, true); const net = T.net; if (net) net.ensure(d.p[0], d.p[1], 400);
    car.restore(d); car.hull.restore(d.sea); if (!d.gs) car.og = car.shaft(); car.rot(); T.locate(car.p[0], car.p[1], 11, L, car.p[2]);
    /* Another car, or land that a newer version of the game shaped differently: stand on the nearest road, facing the same way. */
    if (d.car !== opt.car || !(abs(landAt() - d.land) < 0.05)) { T.place(car, T.safe(L.s), 0); T.locate(car.p[0], car.p[1], 11, L, car.p[2]); }
    lap.valid = false; lap.prev = L.s; camInit = false; marks.last.fill(null);
    { const same = d.car === opt.car, i = car.in; i.steer = same ? d.turn || 0 : 0; i.throttle = same ? d.gas || 0 : 0; i.brake = same ? d.brake || 0 : 0; acc = same ? d.acc || 0 : 0; } if (T.endless) { trip.far = d.far || 0; trip.own = d.own || 0; if (climate.resume(d.sky, car.p)) world.sky.set(climate); world.recentre(car.p); world.settle(v3of(car.p), low ? 1800 : 2500); } mode = 'pause'; const field = others; if (field) { if (opt.race) setRace(); else field.join(); } invite();
  };
  /* the chosen track, and on the endless roads the drive that was left there */
  function goBack() {
    const d = loadKept('journey', none()); if (!d || !d.seed || d.track !== opt.track) { build(); return; }
    try { build(d.seed, true); restore(d); } catch (e) { lost(e); }
  }
  const lost = e => { console.error(e); saveKept('journey', null); mode = 'menu'; build(); };      // a drive that can't be read must not keep the game from starting

  /* A phone may take the graphics memory away while another app is in front, which is no sign of a shortage. Then everything drawn in advance has to be drawn again. */
  $('view').addEventListener('webglcontextlost', () => { if (!document.hidden && performance.now() - seen > 3000) squeeze(); gone ||= some({ d: mode !== 'menu' ? some(keep()) : none() }); pause(); });
  $('view').addEventListener('webglcontextrestored', () => { const g = gone, d = g ? g.d : null; gone = null; dark(false); Forest.forget(); People.forget(); if (d && d.seed) build(d.seed, true); else build(newSeed(), !!d); if (d) restore(d); else invite(); });
  /* the first start: the track and the car are there already */
  applyFx(); try { begin(!!again); moveIn(!!again); if (again) restore(again); } catch (e) { if (!again) throw e; lost(e); }
  $('drive').disabled = $('watch').disabled = false; invite(); addEventListener('resize', () => { resize(); if (mapOpen) { spot.close(); atlas.fit(); measure(); } }); if (typeof __manual === 'undefined') requestAnimationFrame(frame);
  const sim = { radio, listen: playRadio, get easy() { return easy; }, get wall() { return wall; }, get guide() { return guide; }, nav: dt => { if (led()) leadOn(dt); showWay(dt); }, leadTo, pointAt, atlas, openMap, closeMap, pointOnMap, get mapOpen() { return mapOpen; }, get others() { return others; }, get race() { return race; }, setRace, rewind, get winding() { return winding; }, get still() { return still; }, get views() { return views; }, pictures, designer, get dive() { return dive; }, climate, plan, keep, remember, weather(k) { opt.weather = k; climate.change(k); world.sky.set(climate); forecast(); plan(); }, get driver() { return driver; }, get world() { return world; }, build, restore, render, ghost, get people() { return people; }, count() { const i = renderer.info; i.autoReset = false; i.reset(); glare.draw(scene, camera, world.sky); i.autoReset = true; return [i.render.calls, i.render.triangles]; }, get gl() { return glare; }, get level() { return level; }, get smooth() { return smooth; }, get tight() { return tight; }, get sharp() { return ratio; }, applyFx, get W() { return world.W; }, get sc() { return scene; }, look(...a) { camera.clearViewOffset(); camera.up.set(0, 1, 0); camera.position.copy(v3(a[0], a[1], a[2])); camera.lookAt(v3(a[3], a[4], a[5])); camera.fov = a[6] || 50; camera.updateProjectionMatrix(); world.tick(camera.position, 0, footprint()); const p = people; if (p) p.tick(camera, v3of(car.p), .2); glare.draw(scene, camera, world.sky); }, quick: dt => { advance(dt); effects(dt); cameraTick(dt); }, start, opt, once, keys, loadTrack, soaked, drift, reset, get cam() { return camera; }, get car() { return car; }, get model() { return model; }, get lap() { return lap; }, get T() { return T; }, get mode() { return mode; }, get info() { return renderer.info.render; }, turn(v) { orbit = v; }, pilot(v) { pilot = v; atWheel(); if (v) driver.find(false); }, body, place(s) { body.wake(); T.place(car, s); camInit = false; driver.find(false); } };
  Object.assign(window, { sim }); return { keep: () => mode !== 'menu' ? some(keep()) : none(), restore };
}

/* Waits a moment, so that the page can show its menu before the track is built */
setTimeout(() => {
  const { $, low } = Menu, say = t => { $('drive').textContent = t; }; if (typeof THREE === 'undefined') { say('Could not load the 3D library'); return; }
  /** function open() => Renderer | Null */
  const open = () => { try { return new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { return null; } }, renderer = open(); if (!renderer) { say('This browser has no 3D graphics'); return; }
  renderer.debug.checkShaderErrors = false;                                         // asking after each one makes the phone wait for it
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  const game = play(renderer), hot = typeof claude === 'undefined' ? null : claude.hot; if (!hot) return;
  /* where the page is shown while it is being worked on, a new version takes over from the old one */
  const { snapshot, ready, data } = hot, go = d => { if (d) game.restore(d); }; if (snapshot) snapshot(() => game.keep()); if (ready) ready(go); else go(data);
}, 30);
})();
