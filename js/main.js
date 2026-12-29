/* Game loop, input, cameras and display. The physics runs in 1 ms steps, whatever the frame rate. */
{
  const $ = id => document.getElementById(id), { sin, cos, PI, min, max, abs, atan, atan2, hypot, floor, sqrt, sign, exp } = Math, clamp = Phys.clamp;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('drivel.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('drivel.' + k, JSON.stringify(v)); } catch (e) { } } };
  const coarse = matchMedia('(pointer: coarse)').matches, low = coarse || (navigator.hardwareConcurrency || 8) <= 4;
  const opt = Object.assign({ car: 'mx5', track: 'forest', auto: true, abs: true, tc: true, esc: true, line: false, weather: '', sound: true, mph: false, tele: true, cam: 0, fx: true, black: true, rivals: 0, race: 0, count: 3, size: 2 }, store.get('opt', {}));
  if (!Weather.TYPES[opt.weather]) opt.weather = opt.wet ? 'rain' : 'clear'; delete opt.wet; if (!opt.skies) { opt.skies = 1; if (opt.weather === 'clear') opt.weather = 'mixed'; store.set('opt', opt); } const climate = Weather.climate(opt.weather); let roar = null;
  if (!Track.TRACKS.some(t => t.id === opt.track)) opt.track = 'forest'; if (!CARS.some(c => c.id === opt.car)) opt.car = 'mx5'; if (![0, 1, 3, 5].includes(opt.rivals)) opt.rivals = 0; if (![1, 2, 3].includes(opt.race) || !opt.rivals) opt.race = 0; if (![1, 3, 5].includes(opt.count)) opt.count = 3; if (![1, 2, 3].includes(opt.size)) opt.size = 2; opt.count = opt.rivals || opt.count; opt.size = opt.race || opt.size; if (opt.race) opt.race = opt.rivals = 0;          // a race is only ever by choice: each visit starts without one
  let renderer, scene, camera, T, world, car, model, driver, marks, puffs, sound, glare, mode = 'menu', pilot = false, acc = 0, orbit = 0.4; const body = new Body();
  let people = null, dive = null;
  /* The other cars: how they drive is in rivals.js, and here is what they look like */
  let others = null, views = [];
  /* The race, when one is chosen: its rules are in race.js, and what marks it on the open road in course.js */
  let race = null, course = null, sorted = 0, shownRace = '';
  const callOff = () => { if (race) race.leave(); race = null; if (course) Course.free(course); course = null; if (sheetAt) sheetAt = null; $('race').hidden = $('result').hidden = $('lights').hidden = true; };
  const setRace = () => {
    callOff(); if (!opt.race || !others) return; if (T.endless) { T.locate(car.p[0], car.p[1], 11, L, car.p[2]); T.place(car, T.safe(L.s), 0); for (let i = 0; i < 300; i++) car.step(0.001); }
    if (pilot) others.player.driver = driver; race = new Racing.Race(T, others, opt.race); driver.v.length = T.endless ? 0 : driver.v.length; driver.find(false); if (race.course) world.W.add(course = Course.build(T, race)); shownRace = ''; lap.valid = false; camInit = false; marks.last.fill(null);
  };
  const nth = n => n + (['', 'st', 'nd', 'rd'][n] || 'th');
  /* the start signal, the player's place and the way still to go, and the table at the end */
  function raceTick(dt) {
    if (!race) return; if (race.phase === 'grid') race.begin(); const n = race.tick(dt);
    if (race.held || race.t < 1) { $('lights').hidden = false; [...$('lights').children].forEach((o, i) => { o.className = race.held ? (i < 6 - Math.ceil(-race.t) ? 'on' : '') : 'go'; }); } else $('lights').hidden = true;
    if (n && sound && opt.sound && n !== 'home') sound.beep(n === 'go'); if (n === 'go') { newLap(true); say('Go!', 1.2); } if (n === 'home') { say(race.place === 1 ? 'You win!' : `You finish ${nth(race.place)}`, 3); $('result').hidden = false; }
    if (race.me.off > 3 && race.phase === 'run' && msgT <= 0) say('Off the course. Go back to the flags, or press Reset', 2.5);
    if ((sorted -= dt) > 0 && !n) return; sorted = 0.25; const o = race.order(), k = o.indexOf(race.me), near = o[k ? k - 1 : 1], gap = near ? abs(near.gone - race.me.gone) / max(5, (k ? race.me : near).e.car.speed) : 0;
    const text = race.phase === 'done' ? '' : `${race.course ? (race.left < 1000 && !opt.mph ? Math.ceil(race.left / 10) * 10 + ' m' : km(race.left)) + ' to go' : `Lap ${race.lap} of ${race.laps}`}|${race.held || !near ? '' : near.time !== null ? '' : k ? `${gap.toFixed(1)} s behind` : `${gap.toFixed(1)} s ahead`}`, all = k + 1 + text;
    $('race').hidden = race.phase === 'done'; if (all !== shownRace) { shownRace = all; $('rplace').textContent = `${k + 1}/${o.length}`; [$('rleft').textContent, $('rgap').textContent] = text.split('|'); }
    if (race.phase === 'done') { const t0 = o[0].time; $('rtitle').textContent = k ? `You finish ${nth(k + 1)}` : 'You win'; $('rlist').replaceChildren(...o.map((q, i) => { const r = document.createElement('li'), a = document.createElement('i'), b = document.createElement('span'), c = document.createElement('span'); a.className = 'chip'; a.style.backgroundColor = '#' + (q.mine ? car.spec.look.colour : q.e.colour).toString(16).padStart(6, '0'); b.textContent = q.mine ? 'You' : q.e.spec.name; c.textContent = q.time === null ? 'On the way' : i ? '+' + (q.time - t0).toFixed(1) + ' s' : fmt(q.time); r.className = q.mine ? 'me' : ''; r.append(a, b, c); return r; })); }
  }
  const sendAway = () => { callOff(); for (const { model } of views) { model.free(); world.W.remove(model.group); model.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } views = []; others = null; if (sound) sound.alone(); if (driver) { driver.aside = 0; driver.hold = 99; } };
  const callUp = () => { sendAway(); if (!opt.rivals) return; others = new Rivals.Field(T, car, opt.rivals); views = others.cars.map(e => { const model = CarModel.build(e.spec, e.colour, true); model.inside(false); model.group.userData.moves = true; world.W.add(model.group); return { car: e.car, model, seat: e.seat, d: 0 }; }); forecast(); };
  const lap = { t: 0, on: false, valid: true, prev: 0, last: null, trace: [], best: null, ref: null }, L = {}, keys = new Set(), fresh = new Set(), lifted = new Set(), hands = new Hands(), touch = { steer: 0, gas: 0, brake: 0, hand: 0, ui: coarse };
  /* soaked: the road is wet, from rain or because the course is watered */
  const soaked = () => climate.p.water > 0.5 || !!(T && T.def.soaked) && !white(), white = () => climate.p.snow > 0.5, grip = () => min(T.def.grip || 1, climate.p.grip), kind = () => opt.weather === 'clear' || opt.weather === 'rain' && T.def.soaked ? '' : '.' + (opt.weather === 'rain' ? 'wet' : opt.weather), bestKey = () => 'best.' + opt.car + (opt.track === 'forest' ? '' : opt.track === 'stunt' ? '.stunt2' : '.' + opt.track) + kind(), driftKey = () => 'drift.' + opt.track + '.' + opt.car + kind();
  /* The autopilot plans for the grip there is, and slows for deep water, gusts and what it can see */
  let planned = 0; const planning = f => { const g = car.grip; car.grip = g * climate.p.plan; f(); car.grip = g; planned = g * climate.p.plan; };
  const plan = () => { planning(() => { const same = driver && driver.c === car && driver.t === T, m = same ? driver.m : 0; driver = Drift.pilot(T, car, 0.92, same ? driver.pace : pace()); driver.m = m; if (same && pilot) driver.find(false); }); driver.cap = climate.p.cap; };
  /* How hard the autopilot drives, 0 to 1 and a little beyond, set by the slider that shows while it does. The endless road and the circuits each keep their own. */
  const paceKey = () => T.endless ? 'pace.tour' : 'pace.lap', pace = () => paces[paceKey()] ??= clamp(+store.get(paceKey(), Track.usual(T)) || 0, 0, Track.TOP), paces = {}, paceWord = p => p > Track.WILD ? 'Insane' : p > 1 ? 'Reckless' : ['Relaxed', 'Easy', 'Brisk', 'Fast', 'Flat out'][min(4, floor(p * 5))];
  const showPace = () => { const p = pace(), r = $('prange'); r.value = Math.round(p * 100); r.style.setProperty('--f', p / Track.TOP); r.classList.toggle('hot', p > 1); r.setAttribute('aria-valuetext', $('pword').textContent = paceWord(p)); };
  const setPace = p => { paces[paceKey()] = p = clamp(Math.round(p * 100) / 100, 0, Track.TOP); store.set(paceKey(), p); applyAids(); };
  const forecast = () => { car.grip = grip(); car.wind = climate.wind; car.film = climate.p.film > 0.02 ? climate.film : null; if (driver) driver.cap = climate.p.cap; if (driver && (pilot || world && world.line.visible) && abs(car.grip * climate.p.plan - planned) > (T.endless ? 0.08 : 0.05)) plan(); if (others) others.weather(car, climate.p.plan, climate.p.cap); };          // a new plan takes a moment, so only for those who look at it
  /* On the endless road the drawing origin (T.O) moves along with the car, so that numbers stay small. */
  const v3 = (x, y, z) => T && T.O ? new THREE.Vector3(x - T.O[0], z, T.O[1] - y) : new THREE.Vector3(x, z, -y);

  /* menu */
  /* each track shows its own outline, drawn from the points it is built from */
  const outline = t => { const P = t.pts, x0 = min(...P.map(p => p[0])), x1 = max(...P.map(p => p[0])), y0 = min(...P.map(p => p[1])), y1 = max(...P.map(p => p[1])), k = 1 / max(x1 - x0, y1 - y0), q = P.map(p => [((p[0] - (x0 + x1) / 2) * k * 44 + 26), (26 - (p[1] - (y0 + y1) / 2) * k * 44)]), n = q.length; let d = ''; q.forEach((b, i) => { if (t.open && i === n - 1) return; const at = k => t.open ? q[clamp(k, 0, n - 1)] : q[(k + n) % n], a = at(i - 1), c = at(i + 1), e = at(i + 2), f = v => v.toFixed(1); d += (i ? '' : `M${f(b[0])} ${f(b[1])}`) + `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`; }); return `<svg viewBox="0 0 52 52" aria-hidden="true"><path d="${d}${t.open ? '' : 'Z'}"/></svg>`; };
  $('tracks').insertAdjacentHTML('beforeend', Track.TRACKS.map(t => `<label class="plate"><input type="radio" name="track" id="track-${t.id}" value="${t.id}">${outline(t)}<b>${t.name}</b><span>${t.len}</span></label>`).join(''));
  $('weathers').insertAdjacentHTML('beforeend', Object.entries(Weather.TYPES).map(([k, w]) => `<label class="plate"><input type="radio" name="weather" id="weather-${k}" value="${k}"><b>${w.name}</b><span>${w.note}</span></label>`).join(''));
  $('cars').insertAdjacentHTML('beforeend', CARS.map(c => `<label class="plate"><input type="radio" name="car" id="car-${c.id}" value="${c.id}"><i class="chip" style="background-color:#${c.look.colour.toString(16).padStart(6, '0')}"></i><b>${c.name}</b><span>${c.layout}</span></label>`).join(''));
  const RESULT = { mx5: 6.6, ctr: 5.9, gt3: 3.5, gtr: 3.2, sup: 2.9, drf: 5.9, mus: 6.6, cin: 14.5 };                       // 0-100 km/h as measured in test/validate.js
  const showSpec = () => { const c = CARS.find(c => c.id === opt.car), kw = max(...c.engine.curve.map(([r, t]) => r <= c.engine.redline ? r * t / 9549 : 0)); $('spec').innerHTML = `<p>${c.blurb} ${c.swap ? 'Based on the ' + c.basis + ', with ' + c.swap + '.' : 'Built from ' + c.basis + ' figures.'}</p><dl><div><dt>Power</dt><dd>${Math.round(kw * 1.341)} hp</dd></div><div><dt>Weight</dt><dd>${c.mass - 80} kg</dd></div><div><dt>0–100 km/h</dt><dd>${RESULT[c.id]} s</dd></div><div><dt>Engine</dt><dd>${c.engineName}</dd></div></dl>`; };
  /* Alone, with others or a race. How many cars and how far are kept for the next time, when they are not in use */
  const drives = () => opt.race ? 'race' : opt.rivals ? 'others' : 'alone';
  $('drives').addEventListener('change', e => { const v = e.target.value, n = e.target.name; if (n === 'rivals') opt.count = +v; if (n === 'races') opt.size = +v; const as = n === 'drives' ? v : drives(); opt.rivals = as === 'alone' ? 0 : opt.count; opt.race = as === 'race' ? opt.size : 0; store.set('opt', opt); syncMenu(); if (T) field(); });
  const showDrives = () => { const as = drives(), road = opt.track === 'endless'; $('drives-' + as).checked = $('rivals-' + opt.count).checked = $('races-' + opt.size).checked = true; $('rivals').hidden = as === 'alone'; $('races').hidden = as !== 'race';
    for (const n of [1, 2, 3]) { const l = Racing.LAPS[n], k = Racing.KM[n]; $('races-' + n).nextElementSibling.textContent = road ? opt.mph ? (k / 1.609344).toFixed(1) + ' mi' : k + ' km' : l === 1 ? '1 lap' : l + ' laps'; }
    $('rnote').textContent = road ? 'It starts where you are. Flags and arrows show the way' : 'From the grid, when the lights go green'; $('prace').textContent = as === 'alone' ? 'Alone' : as === 'others' ? opt.count === 1 ? '1 other' : opt.count + ' others' : $('races-' + opt.size).nextElementSibling.textContent; };
  /* Other cars or another race: on a circuit everyone goes to the grid, on the endless roads it starts from here */
  const field = () => { if (mode === 'pause' && (T.endless || !opt.race)) { callUp(); if (opt.race) setRace(); else if (others) others.join(); } else { spawn(); mode = 'menu'; invite(); } };
  const flags = { oauto: 'auto', oabs: 'abs', otc: 'tc', oesc: 'esc', oline: 'line', osound: 'sound', omph: 'mph', oblack: 'black', ofx: 'fx' };
  /* The keyboard steering sliders. The middle of each is the usual, and the ends a quarter and four times that. */
  hands.feel = Object.assign({ ...Hands.USUAL }, opt.feel);
  const showFeel = () => { for (const k in Hands.USUAL) { const v = hands.feel[k], r = $('f' + k), n = Hands.times(v), t = k === 'wait' ? (n * 0.12).toFixed(2) + ' s' : Math.round(n * 100) + '%'; r.value = v; r.style.setProperty('--f', v / 100); r.setAttribute('aria-valuetext', $('f' + k + 'v').textContent = t); } $('fusual').disabled = Object.keys(Hands.USUAL).every(k => hands.feel[k] === Hands.USUAL[k]); }, setFeel = f => { opt.feel = Object.assign(hands.feel, f); store.set('opt', opt); showFeel(); };
  for (const k in Hands.USUAL) $('f' + k).addEventListener('input', e => setFeel({ [k]: +e.target.value })); $('fusual').onclick = () => setFeel(Hands.USUAL); $('feel').hidden = coarse; showFeel();
  /* On phones the menu shows one section at a time. Each tab names its section and what is picked in it. */
  const showPicks = () => { $('ptrack').textContent = Track.TRACKS.find(t => t.id === opt.track).name.split(' ')[0]; $('pcar').textContent = CARS.find(c => c.id === opt.car).name; $('pweather').textContent = Weather.TYPES[opt.weather].name; };
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; for (const t of $('tabs').children) t.toggleAttribute('aria-current', false); b.setAttribute('aria-current', 'true'); $('menu').dataset.tab = b.dataset.tab; $('menu').scrollTop = 0; });
  const syncMenu = () => { $('car-' + opt.car).checked = $('track-' + opt.track).checked = $('weather-' + opt.weather).checked = true; showDrives(); for (const k in flags) $(k).checked = opt[flags[k]]; $('unit').textContent = opt.mph ? 'mph' : 'km/h'; showSpec(); showPicks(); $('tnote').textContent = Track.TRACKS.find(t => t.id === opt.track).blurb; };
  /* A drift car comes with traction and stability control off. The driver's own choice returns with the next car. */
  const carAids = () => { const a = CARS.find(c => c.id === opt.car).aids; if (a && !opt.kept) { opt.kept = { tc: opt.tc, esc: opt.esc }; Object.assign(opt, a); } else if (!a && opt.kept) { Object.assign(opt, opt.kept); opt.kept = null; } applyAids(); };
  $('tracks').addEventListener('change', e => { opt.track = e.target.value; store.set('opt', opt); syncMenu(); if (renderer) loadTrack(); });
  $('weathers').addEventListener('change', e => { opt.weather = e.target.value; store.set('opt', opt); showPicks(); climate.change(opt.weather); if (T) { world.sky.set(climate); forecast(); plan(); newLap(true); loadBest(); marks.last.fill(null); remember(); } });
  /* What the phone can keep up with. 0 is everything; then glare goes, then mist and grass, then sharpness, a step at a time. It is remembered, and the next visit tries one step better. */
  const full = min(devicePixelRatio || 1, low ? 1.5 : 2), lowest = 2 + Math.ceil(Math.log(0.75 / full) / Math.log(0.82)); let level = clamp((store.get('level', 0) | 0) - 1, 0, lowest);
  const applyFx = () => { if (glare) { glare.on = opt.fx && level < 1; world.nature.setExtras(opt.fx && level < 2); if (people) people.cap = level < 2 ? people.most ??= people.cap : 6; const r = max(min(0.75, full), full * 0.82 ** max(0, level - 2)); if (r !== ratio) { ratio = r; resize(); } } };
  const applyAids = () => { if (car) { car.aids.auto = opt.auto; car.aids.abs = opt.abs; car.aids.tc = opt.tc || pilot; car.aids.esc = pilot ? pace() <= Track.WILD : opt.esc; }  /* at the wildest pace nothing catches a slide */ if (world) world.line.visible = opt.line && mode === 'drive'; if (T) atWheel(); };
  /* While the autopilot drives, the pace slider shows and the steering pad moves over for it. When the player takes over, the controls go back to showing the fingers. */
  const atWheel = () => { $('pace').hidden = !pilot; document.body.classList.toggle('auto', pilot); showPace(); if (!pilot) { $('tsteer').firstElementChild.style.left = ''; for (const f of [freeSteer, freePedals, freeHand]) f.again(); } };
  /* The on-screen controls move as the autopilot works them: each stands where a thumb would have to be to do the same. */
  const ghost = () => {
    const i = car.in, s = clamp(i.steer * car.spec.steerLock * PI / 180 / Hands.most(car), -1, 1), d = -sign(s) * abs(s) ** (1 / 1.35), gas = i.throttle ** (1 / 1.25), br = i.brake, knob = $('tsteer').firstElementChild, P = $('tpedals').style;
    knob.style.transform = ''; knob.style.left = `calc(50% + ${d.toFixed(3)}*min(42%,84px,50% - 34px))`; knob.style.setProperty('--r', `${(d * 115).toFixed(1)}deg`);
    P.setProperty('--y', br > 0.02 ? `calc(58.5% + ${br.toFixed(3)}*(41.5% - 18px))` : gas > 0.02 ? `calc(51.5% - ${gas.toFixed(3)}*(51.5% - 18px))` : '55%'); $('tgas').style.setProperty('--f', gas.toFixed(3)); $('tbrake').style.setProperty('--f', br.toFixed(3)); $('thand').classList.toggle('on', i.handbrake > 0.5);
  };
  $('cars').addEventListener('change', e => { opt.car = e.target.value; carAids(); store.set('opt', opt); syncMenu(); showSpec(); if (T) { const d = T.endless && mode === 'pause' ? keep() : null; spawn(); mode = 'menu'; if (d) { restore(d); remember(); } invite(); } });
  for (const k in flags) $(k).addEventListener('change', e => { opt[flags[k]] = e.target.checked; store.set('opt', opt); $('unit').textContent = opt.mph ? 'mph' : 'km/h'; showDrives(); applyAids(); if (k === 'ofx') { level = 0; store.set('level', 0); applyFx(); } });
  $('ragain').onclick = () => { if (T.endless) setRace(); else { spawn(); mode = 'menu'; start(pilot); } $('view').focus(); }; $('rclose').onclick = () => { callOff(); $('view').focus(); };
  $('drive').onclick = () => start(false); $('anew').onclick = () => loadTrack(true); $('watch').onclick = () => start(true); syncMenu();

  /* set-up */
  const loadBest = () => { if (T.endless) { trip.best = trip.saved = store.get('farthest', 0); lap.best = lap.ref = null; showDrift(); return; } const b = store.get(bestKey(), null); lap.best = b && b.t; lap.ref = b && b.trace; $('best').textContent = fmt(lap.best); drift.best = store.get(driftKey(), 0); drift.total = 0; showDrift(); };
  const fmt = t => t == null ? '–' : `${floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`;
  const newLap = clear => { lap.t = 0; lap.valid = true; lap.auto = false; lap.trace = []; if (clear) { lap.on = false; } $('delta').textContent = ''; };
  function spawn(going) {
    sendAway();
    const spec = CARS.find(c => c.id === opt.car); if (model) { model.free(); world.W.remove(model.group); model.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    car = new Phys.Car(spec, T.ground); car.sea = world.water || null; forecast(); applyAids(); model = CarModel.build(spec, spec.look.colour); world.W.add(model.group); plan();
    if (sound) { sound.dispose(); sound = roar = null; } body.wake(); const [s0, d0] = opt.rivals && !T.endless ? Rivals.Field.grid(T, opt.rivals) : [T.net ? T.net.start : T.length - 14, 0]; T.place(car, s0, d0); lap.prev = s0; trip.from = trip.far = 0; trip.at = null; trip.own = 0; trip.zone = ''; lap.last = null; $('last').textContent = '–'; newLap(true); loadBest(); for (let i = 0; i < 400; i++) car.step(0.001); callUp(); if (others) { if (opt.race && !going) setRace(); else others.line(); } camInit = false; marks.last.fill(null);
  }
  const boot = () => {
    if (!window.THREE) { $('drive').textContent = 'Could not load the 3D library'; return; }
    try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('drive').textContent = 'This browser has no 3D graphics'; return; }
    renderer.debug.checkShaderErrors = false;                                         // asking after each one makes the phone wait for it
    /* A phone may take the graphics memory away while another app is in front. Then everything drawn in advance has to be drawn again. */
    $('view').addEventListener('webglcontextlost', () => { gone ||= { d: car && mode !== 'menu' ? keep() : null }; pause(); });
    $('view').addEventListener('webglcontextrestored', () => { const g = gone; gone = null; Forest.forget(); People.forget(); build(g && g.d && g.d.seed || undefined, !!(g && g.d)); if (g && g.d) restore(g.d); else invite(); });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
    camera = new THREE.PerspectiveCamera(50, 1, 0.15, 9500); glare = new Nature.Glare(renderer); mirrors = new Interior.Mirrors(renderer, low); goBack();
    $('drive').disabled = $('watch').disabled = false; invite();
    addEventListener('resize', resize); if (!window.__manual) requestAnimationFrame(frame);
  };
  /* one circuit with its scenery and crowd. The last one is thrown away first, so a phone never holds two. */
  function build(seed = 1 + floor(Math.random() * 1e6), going) {
    if (world) { people = null; if (dive) dive.dispose(); dive = null; if (model) model.free(); world.dispose(); model = null; } T = Track.build(opt.track, seed, low); scene = new THREE.Scene(); world = (T.endless ? Country : World).make(renderer, scene, T, low); marks = new World.Marks(world.W); puffs = new World.Puffs(world.W); if (world.water) dive = new Dive(world, scene, T, low); glare.lens.value.set(0, 0, 0, 1); climate.set(opt.weather, T, Math.floor(Math.random() * 1e6)); world.sky.set(climate); applyFx(); spawn(going); world.boards(driver.v); settleDown(); drawMapBase(); resize(); applyAids();
    $('klast').textContent = T.endless ? 'Height' : 'Last'; $('kbest').textContent = T.endless ? 'Farthest' : 'Best'; $('watch').textContent = T.endless ? 'Watch the drive' : 'Watch a lap';
    if (T.endless) { if (!going) world.settle(v3(...car.p), low ? 1800 : 2500); return; }                               // no crowd out there
    const mine = scene; setTimeout(() => { if (mine === scene) People.load({ scene, renderer, T, low, land: world.land, U: world.nature.U }).then(p => { if (mine === scene) { people = p; applyFx(); } }); }, 60);
  }
  /* Scenery never moves, so three.js need not work out thousands of positions again for every frame. */
  const settleDown = () => { scene.updateMatrixWorld(true); scene.matrixAutoUpdate = world.W.matrixAutoUpdate = false; for (const o of world.W.children) if (o !== model.group && !o.userData.moves && o !== marks.mesh && o !== puffs.mesh && o !== world.line && !(dive && dive.meshes.includes(o))) o.traverse(q => { q.matrixAutoUpdate = q.matrixWorldAutoUpdate = false; }); };
  let building = 0;
  function loadTrack(anew) { const n = ++building; mode = 'menu'; $('anew').hidden = true; $('drive').disabled = $('watch').disabled = true; $('drive').textContent = 'Preparing the track'; setTimeout(() => { if (n !== building) return; if (anew === true) build(); else goBack(); $('drive').disabled = $('watch').disabled = false; invite(); }, 80); }
  /* what the menu offers: to go on with a drive, or to begin one */
  const invite = () => { $('drive').textContent = mode === 'pause' && !(race && race.phase === 'grid') ? 'Resume' : race ? 'Race' : 'Drive'; $('anew').hidden = !(T.endless && mode === 'pause'); };
  let ratio = 0; const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); puffs.mat.uniforms.h.value = h * ratio; };
  function start(auto) {
    const fresh = mode === 'menu'; keys.clear(); mode = 'drive'; pilot = auto; document.body.classList.remove('menu'); $('hud').hidden = false; $('touch').hidden = !touch.ui; $('tup').hidden = $('tdown').hidden = opt.auto; $('tele').hidden = !opt.tele; car.in.throttle = car.in.brake = 0; if (auto) { opt.cam = opt.cam === 0 ? 0 : opt.cam; driver.find(false); }
    awake(true); frames = slow = 0; applyAids(); if (opt.sound && !sound) try { sound = new Sound(car.spec); } catch (e) { sound = null; } if (sound) sound.ctx.resume(); $('view').focus(); if (race && race.phase === 'grid') say(auto ? 'Autopilot is racing. Take over when you like.' : 'Wait for the lights', 3); else if (fresh) say(auto ? touch.ui ? 'Autopilot is driving. Steer or use the pedals to take over.' : 'Autopilot is driving. Press O to take over.' : touch.ui ? 'Slide your left thumb to steer' : T.endless ? 'W or ↑ to go. The roads never end.' : 'W or ↑ to go. Your lap starts at the line.', 3.5);
  }
  function pause() { if (mode !== 'drive') return; mode = 'pause'; awake(false); $('grey').hidden = $('dark').hidden = true; shownLoss = -1; letGo(); document.body.classList.add('menu'); $('hud').hidden = $('touch').hidden = true; invite(); remember(); if (sound) sound.update(car, 0, false); world.line.visible = false; syncMenu(); $('drive').focus(); }
  /* The back button pauses the drive instead of leaving. From the menu, a first press only warns and the next one leaves.
     It works by keeping two extra steps in the page's history. Browsers only respect steps added after a touch or a key, so they are topped up then. */
  { const depth = () => history.state?.guard | 0; let t;
    const arm = () => { for (let d = depth(); d < 2; d++) history.pushState({ guard: d + 1 }, ''); $('leaving').hidden = true; };
    for (const n of ['click', 'pointerup', 'touchend', 'keydown']) addEventListener(n, arm, true);
    addEventListener('popstate', () => { if (mode === 'drive') { pause(); return; } if (depth()) { history.back(); return; } $('leaving').hidden = false; clearTimeout(t); t = setTimeout(() => { $('leaving').hidden = true; }, 4000); }); }
  /* keep the screen on while driving, where the browser allows it */
  let lock = null; const awake = on => { if (!on) { lock?.then(l => l && l.release()).catch(() => { }); lock = null; } else if (!lock) try { lock = navigator.wakeLock?.request('screen').catch(() => null); } catch (e) { } };
  let msgT = 0; const say = (t, s = 2) => { $('msg').textContent = t; $('msg').classList.add('on'); msgT = s; };
  const reset = auto => { if (race && race.held) return; if (auto === true) body.still(); else body.wake(); T.locate(car.p[0], car.p[1], 11, L, car.p[2]); let at = T.safe(race && race.course && race.phase === 'run' ? others.stand(car, race.home(others.player)) : L.s); const q = auto === true && pilot && T.loops.find(q => abs(q.a * T.ds - 170 - at) < 1); if (q && q === fell) at = q.b * T.ds + 6; fell = q && q !== fell ? q : null; T.place(car, at, 0); for (let n = 0; others && n < 12 && !others.clear(car); n++) T.place(car, at = T.safe(T.endless ? at + 9 : (at - 9 + T.length) % T.length), 0); down = 0; fall = 0; drift.run = 0; lap.valid = false; acc = 0; camInit = false; marks.last.fill(null); if (pilot) driver.find(false); };

  /* input */
  const once = { KeyC: () => { opt.cam = (opt.cam + 1) % 4; store.set('opt', opt); camInit = false; say(['Chase', 'Driver', 'Bonnet', 'Trackside'][opt.cam], 0.9); }, KeyT: () => { opt.tele = !opt.tele; $('tele').hidden = !opt.tele; store.set('opt', opt); }, KeyL: () => { opt.line = !opt.line; applyAids(); store.set('opt', opt); }, KeyO: () => { pilot = !pilot; drift.run = drift.total = 0; applyAids(); if (pilot) driver.find(false); car.in.throttle = car.in.brake = 0; say(pilot ? 'Autopilot on' : 'You have control', 1.2); }, Comma: () => nudge(-0.1), Period: () => nudge(0.1), KeyR: reset, KeyP: pause, Escape: pause, KeyQ: () => man(-1), KeyE: () => man(1) };
  const nudge = d => { if (pilot) setPace(pace() + d); };
  const man = d => { if (!car.aids.auto) car.shift(car.gear + d); };
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (mode !== 'drive') { if (mode === 'pause' && (e.code === 'KeyP' || e.code === 'Escape')) start(pilot); return; } if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!e.repeat && once[e.code]) once[e.code](); if (!e.repeat) fresh.add(e.code); lifted.delete(e.code); keys.add(e.code); });
  /* A tap that is over before the next picture still counts, for one picture. */
  addEventListener('keyup', e => { if (fresh.has(e.code)) lifted.add(e.code); else keys.delete(e.code); }); addEventListener('blur', () => { keys.clear(); fresh.clear(); lifted.clear(); letGo(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  /* Buttons act when the finger lands: browsers drop the click event while another finger is held down. */
  const tap = (id, f) => { $(id).addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); f(); $('view').focus({ preventScroll: true }); }); $(id).addEventListener('click', e => { if (e.detail === 0) f(); }); };
  tap('bcam', once.KeyC); tap('breset', reset); $('bpause').onclick = pause; $('bpause').addEventListener('pointerup', e => { if (e.pointerType === 'touch') { e.preventDefault(); pause(); } }); tap('tup', () => man(1)); tap('tdown', () => man(-1));
  /* The pace slider keeps its arrow keys to itself: elsewhere they drive the car and take over from the autopilot. */
  $('prange').addEventListener('input', e => setPace(e.target.value / 100)); $('prange').addEventListener('keydown', e => { if (/^(Arrow|Page|Home|End)/.test(e.code)) e.stopPropagation(); }); $('prange').addEventListener('pointerup', () => $('view').focus({ preventScroll: true }));

  /* Touch. Each finger is followed by its own id, so steering, pedals and handbrake work together. */
  const fingers = (el, f) => { const on = new Map(), go = e => { on.set(e.pointerId, e); f(on); }, end = e => { if (on.delete(e.pointerId)) f(on); }; el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) { } go(e); }); el.addEventListener('pointermove', e => { if (on.has(e.pointerId)) go(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end); const drop = () => { on.clear(); f(on); }; drop.again = () => f(on); return drop; };
  /* Steering is measured from where the thumb lands, so there is no need to look down for the middle of the pad. */
  let steerId = null, origin = 0, centre = 0;
  const freeSteer = fingers($('tsteer'), on => {
    const el = $('tsteer'), knob = el.firstElementChild; if (!on.has(steerId)) steerId = null; el.classList.toggle('on', on.size > 0); if (!on.size) { touch.steer = 0; knob.style.transform = ''; knob.style.setProperty('--r', '0deg'); return; }
    const b = el.getBoundingClientRect(), half = b.width / 2, reach = min(half * 0.84, 84), first = steerId == null; if (!first) origin += centre - b.left - half; centre = b.left + half; if (first) steerId = on.keys().next().value; const x = on.get(steerId).clientX - b.left - half; if (first) origin = clamp(x, -half * 0.3, half * 0.3);
    const d = clamp((x - origin) / reach, -1, 1); touch.steer = -sign(d) * abs(d) ** 1.35; knob.style.transform = `translateX(${clamp(origin + d * reach, -half + 34, half - 34)}px)`; knob.style.setProperty('--r', `${d * 115}deg`);
  });
  /* One slider for both pedals: above the middle is gas, below it is brake, with a narrow band between where the car coasts.
     Let go and it springs back to the middle. Two fingers can hold both ends at once, for launch control. */
  const freePedals = fingers($('tpedals'), on => {
    const el = $('tpedals'), b = el.getBoundingClientRect(), mid = b.height * 0.55, dead = b.height * 0.035, end = 18; let gas = 0, br = 0, at = mid;
    for (const e of on.values()) { at = clamp(e.clientY - b.top, end, b.height - end); gas = max(gas, clamp((mid - dead - at) / (mid - dead - end), 0, 1)); br = max(br, clamp((at - mid - dead) / (b.height - end - mid - dead), 0, 1)); }
    touch.gas = gas ** 1.25; touch.brake = br; el.classList.toggle('on', on.size > 0); el.style.setProperty('--y', on.size ? `${at}px` : '55%'); $('tgas').style.setProperty('--f', gas); $('tbrake').style.setProperty('--f', br);
  });
  const freeHand = fingers($('thand'), on => { touch.hand = on.size ? 1 : 0; $('thand').classList.toggle('on', on.size > 0); });
  function letGo() { freeSteer(); freePedals(); freeHand(); }
  const showTouch = () => { touch.ui = true; document.body.classList.add('touch'); if (mode === 'drive') $('touch').hidden = false; };
  if (coarse) showTouch(); else addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !touch.ui) showTouch(); }, true);
  for (const n of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart']) for (const id of ['touch', 'view']) $(id).addEventListener(n, e => e.preventDefault(), { passive: false });
  let revT = 0, padPrev = [];
  function controls(dt) {
    const k = (...c) => c.some(x => keys.has(x)), i = car.in; let st = (k('KeyA', 'ArrowLeft') ? 1 : 0) - (k('KeyD', 'ArrowRight') ? 1 : 0), gas = k('KeyW', 'ArrowUp') ? 1 : 0, br = k('KeyS', 'ArrowDown') ? 1 : 0, hb = max(k('Space') ? 1 : 0, touch.hand), analog = false; fresh.clear(); for (const c of lifted) keys.delete(c); lifted.clear();
    if (touch.steer) { st = touch.steer; analog = true; } gas = max(gas, touch.gas); br = max(br, touch.brake);
    let gp = null; try { gp = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected); } catch (e) { }
    if (gp) { const x = gp.axes[0] || 0, b = n => gp.buttons[n]?.value || 0; if (abs(x) > 0.06) { st = -sign(x) * ((abs(x) - 0.06) / 0.94) ** 1.6; analog = true; } gas = max(gas, b(7)); br = max(br, b(6)); hb = max(hb, b(0)); [[4, () => man(-1)], [5, () => man(1)], [3, once.KeyC], [1, reset]].forEach(([n, f]) => { if (b(n) > 0.5 && !padPrev[n]) f(); padPrev[n] = b(n) > 0.5; }); }
    if (opt.black && body.out > 0) { if (!pilot) i.throttle = i.brake = i.steer = i.handbrake = 0; return; }      // nobody is holding the controls
    if (pilot) { if (gas || br || st) { pilot = false; drift.run = drift.total = 0; applyAids(); say('You have control', 1.2); } else return; }
    hands.steer(car, st, dt, analog);
    if (car.aids.auto) { if (car.gear >= 0 && br > 0.4 && gas < 0.1 && car.vb[0] < 0.5) { revT += dt; if (revT > 0.35) car.shift(-1); } else if (car.gear < 0 && gas > 0.2 && br < 0.1 && car.vb[0] > -1) car.shift(1); else revT = 0; if (car.gear < 0 || car.shiftT > 0 && car.nextGear < 0) [gas, br] = [br * 0.6, gas]; }
    i.throttle += clamp(gas - i.throttle, -dt * 9, dt * (analog || gp || touch.gas ? 12 : 5)); i.brake += clamp(br - i.brake, -dt * 12, dt * (gp ? 14 : touch.brake ? 9 : 5.5)); i.handbrake = hb;
  }

  /* one slice of simulated time */
  function advance(dt) {
    controls(dt); const news = climate.tick(dt, car.p); if (news) say(news, 2.5); forecast(); if (pilot) { const p = driver.towards(pace(), dt); if (p !== null) planning(() => driver.setPace(p)); } if (car.sea) car.sea.t = world.nature.U.time.value; acc = min(acc + dt, 0.1); let hit = 0, n = 0, knock = 0;
    if (others) { others.player.driver = pilot ? driver : null; others.hit = others.loud = 0; if (!race && !others.going && (pilot || car.speed > 0.8)) others.going = true; }                 // they start when the player does
    while (acc >= 0.001) { if (pilot && n % 5 === 0) driver.drive(0.005); if (race && race.held) car.in.brake = 1; if (others) others.touch(0.001); car.step(0.001); if (car.rub) { car.scrape = max(car.scrape, car.rub); car.rub = 0; } if (others) others.step(0.001); if (T.net) for (const w of car.w) if (w.g.hole && w.Fz > 0) knock = max(knock, abs(w.cv)); if (n % 2 === 0) hit = max(hit, T.walls(car)); body.step(0.001, car.v, car.R); acc -= 0.001; n++; lap.t += 0.001; }
    if (body.out > 0 && !fainted) { if (opt.black) say(body.why === 'hit' ? 'Knocked out by the impact' : 'Blacked out: too much g for too long', 3.5); fainted = true; } else if (body.out <= 0 && fainted) { fainted = false; if (opt.black && !pilot) say('You’re coming round', 1.8); }
    raceTick(dt); if (hit > 0.8 && sound) sound.thump(hit);
    { const b = car.hull.blow; if (b > 1.5 && !struck) { struck = true; if (sound) sound.thump(min(9, 1.5 + b * 0.35)); } else if (b < 0.2) struck = false; } const swims = car.hull.sub > 0.25;
    if (others && others.loud > 0.4 && sound) sound.thump(others.loud * 1.5);
    rest -= dt; if (knock > 0.5 && rest <= 0) { rest = 0.13; if (sound) sound.thump(knock * 1.6); }                 // as loud as the wheel is thrown up or down by the hole
    T.locate(car.p[0], car.p[1], 11, L, car.p[2]); const s = L.s, len = T.length; if (T.def.id === 'drift') scoreDrift(dt);
    /* On its roof or side: it is pushed back onto its wheels where it lies. Only Reset takes a player back to the road. */
    if (car.rescue(dt)) { say('Turning your car upright', 2); lap.valid = false; drift.run = 0; } const heaving = !!car.righting;
    /* the autopilot has no Reset button, so it is taken back when it is stranded on a loop or can't be turned over */
    down = pilot && car.speed < 2 && hypot(...car.v) < 2 && T.rib[L.i] || pilot && heaving && car.righting.t > 8 ? down + dt : 0; if (down > 2.2) { reset(true); say('Back on the road', 1.5); }
    /* the autopilot ran into something it can't drive out of, or can't find its way back */
    stuck = pilot && !swims && !heaving && car.speed < 1 && lap.t > 1 && body.out <= 0 ? stuck + dt : 0; astray = pilot && !swims && !heaving && abs(L.d) > T.hw[L.i] + 3 ? astray + dt : 0; const hurry = pilot && pace() > Track.WILD; if (!pilot || swims || !post || hypot(car.p[0] - post[0], car.p[1] - post[1]) > 30) { post = [...car.p]; idle = 0; } else if (!heaving) idle += dt;      /* rocking at the foot of a loop is no headway */
    if (race && race.held) stuck = astray = idle = 0;
    if (stuck > (hurry ? 2.5 : 4) || astray > (hurry ? 7 : 12) || idle > (hurry ? 6 : 10)) { stuck = astray = idle = 0; reset(true); say('Back on the road', 1.5); }
    if (T.endless) { journey(s, dt); return; }
    if (lap.prev > len * 0.9 && s < len * 0.1) { if (lap.on) finish(); lap.on = true; newLap(false); } else if (lap.prev < len * 0.1 && s > len * 0.9) { lap.on = false; } lap.prev = s;
    if (pilot) lap.auto = true;
    if (lap.on) { const b = floor(s / len * 200); if (lap.trace[b] == null) { lap.trace[b] = lap.t; if (lap.ref && lap.ref[b] != null && b > 1) { const d = lap.t - lap.ref[b]; $('delta').textContent = (d >= 0 ? '+' : '−') + abs(d).toFixed(2); $('delta').style.color = d > 0 ? '#ffb39c' : '#a9f0b2'; } } if (lap.valid && car.w.every(w => w.g.surf >= 2)) { lap.valid = false; say('Off track. This lap won’t count.', 2); } }
  }
  /* The endless road has no laps: count the distance, name each new place, and bring the autopilot back when it has gone down in the sea or is far from the road. */
  const trip = { new: 0, at: null, from: 0, own: 0, far: 0, best: 0, zone: '', saved: 0, wet: 0, sunk: false }, km = m => opt.mph ? (m / 1609).toFixed(1) + ' mi' : (m / 1000).toFixed(1) + ' km';
  function journey(s, dt) {
    if ((unsaved += dt) > 2) remember();
    { const on = abs(L.d) < T.hw[L.i] + 3, [x, y] = car.p, go = trip.at ? hypot(x - trip.at[0], y - trip.at[1]) : 0; if (!trip.at || go > 60) trip.at = [x, y]; else if (go > 5) { trip.at = [x, y]; if (on) { trip.far += go; if (!pilot) trip.own += go; } } } const gone = trip.own; if (gone > trip.best) { trip.best = gone; if (gone - trip.saved > 200) { trip.saved = gone; store.set('farthest', Math.round(gone)); } }
    const z = T.net.zone(s).name; trip.new = z !== trip.zone ? trip.new + dt : 0; if (!trip.zone || trip.new > 2.5) { if (trip.zone) say(z, 2.2); trip.zone = z; trip.new = 0; }
    const H = car.hull, sea = H.sub > 0.25, sunk = sea && H.under > 0.3; if (pilot && (sunk && trip.wet > 9 || trip.wet > 40 || !sea && abs(L.d) > 420)) { reset(true); say(sea ? 'Out of the sea' : 'Back on the road', 1.5); } else if (sunk && !trip.sunk) say('Going down. Press Reset to get back to the road', 4); else if (sea && !trip.wet) say('Afloat, but filling with water', 3); trip.sunk = sunk || sea && trip.sunk; trip.wet = sea ? trip.wet + dt : 0;
  }
  function finish() { lap.last = lap.t; $('last').textContent = fmt(lap.t) + (lap.valid ? '' : ' (off track)'); if (lap.valid && !lap.auto && (lap.best == null || lap.t < lap.best)) { lap.best = lap.t; lap.ref = lap.trace.slice(); store.set(bestKey(), { t: lap.t, trace: lap.ref }); $('best').textContent = fmt(lap.t); if (!race || race.phase !== 'done') say('Best lap ' + fmt(lap.t), 3); } else if (!race || race.phase !== 'done') say(fmt(lap.t), 2.5); }

  /* Drift points: tail angle times speed, while the car slides on the road. Hold the slide to bank it; spin or leave the road and it is lost. */
  let stuck = 0, astray = 0, idle = 0, post = null, fell = null, down = 0, rest = 0, fainted = false, struck = false; const drift = { run: 0, calm: 0, total: 0, best: 0 }, showDrift = () => { const on = !!T && T.def.id === 'drift' && !race; $('drift').hidden = !on; if (on) { $('dnow').textContent = Math.round(drift.total + drift.run).toLocaleString('en'); $('dbest').textContent = Math.round(drift.best).toLocaleString('en'); $('drift').classList.toggle('on', drift.run > 0); } };
  function scoreDrift(dt) {
    const a = abs(atan2(car.vb[1], abs(car.vb[0]))) * 57.3, off = car.w.filter(w => w.g.surf >= 2).length > 2, sliding = car.vb[0] > 0 && car.speed > 6 && a > 9;
    if (off || a > 75 && car.speed > 3 || car.vb[0] < -2) { if (drift.run > 150) say(off ? 'Off the road. Points lost' : 'Spun. Points lost', 1.4); drift.run = 0; drift.calm = 0; }
    else if (sliding) { drift.run += dt * a * car.speed * 0.45; drift.calm = 0; }
    else if (drift.run > 0 && (drift.calm += dt) > 0.9) { if (drift.run > 100) say('+' + Math.round(drift.run).toLocaleString('en'), 1.2); drift.total += drift.run; drift.run = 0; if (!pilot && drift.total > drift.best) { drift.best = drift.total; store.set(driftKey(), drift.best); } }
    showDrift();
  }

  /* draw the car where the physics put it */
  function pose() {
    stand(car, model); model.tail.emissiveIntensity = car.in.brake > 0.05 ? 3.2 : soaked() ? 0.9 : 0.35; if (model.room) model.room.wheel.rotation.x = -car.steer * car.spec.steerRatio;
    for (const o of views) { o.d = o.at ? camera.position.distanceTo(o.at) : 0; o.at = v3(...o.car.p); T.seat(o.seat); stand(o.car, o.model, o.d > 90); o.model.tail.emissiveIntensity = o.car.in.brake > 0.05 ? 3.2 : soaked() ? 0.9 : 0.35; } T.seat(0);
  }
  function stand(car, model, far) {
    const g = model.group, q = car.q; g.position.set(car.p[0], car.p[1], car.p[2]); g.quaternion.set(q[1], q[2], q[3], q[0]); model.under.visible = !far; if (!far) model.shade(car);
    car.w.forEach((w, i) => { const m = model.wheels[i]; m.hub.position.set(w.x, w.y, w.hub + w.c); m.hub.rotation.z = w.delta; m.spin.rotation.y = w.ang; m.dm.emissiveIntensity = Phys.smooth(430, 780, w.disc) * 2.4; });
    model.rev.emissiveIntensity = car.gear < 0 ? 2 : 0;
  }
  const sprayC = k => { const c = climate.p.cover, d = Nature.AIRU.dimA.value; return [0.80, 0.83, 0.85].map((v, i) => min(1, lerp(v, d.getComponent(i) * 1.7, c) * k)); }, lerp = (a, b, t) => a + (b - a) * t;
  function effects(dt) { spray(car, dt, true); for (const o of views) if (o.d < 80) spray(o.car, dt, false); marks.flush(); puffs.tick(dt); }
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
  const under = new THREE.Vector4(), footprint = () => { const p = v3(...car.p), R = car.R, l = hypot(R[0], R[3]) || 1; return under.set(p.x, p.z, R[0] / l, -R[3] / l); };
  const skyTick = dt => { const R = car.R, p = car.p, n = car.nose - 0.1; lamp.p.copy(v3(p[0] + R[0] * n, p[1] + R[3] * n, p[2] + R[6] * n + 0.12)); lamp.d.set(R[0], R[6], -R[3]); lamp.u.set(R[2], R[8], -R[5]); world.sky.tick(camera, dt, lamp, mode === 'drive' && opt.cam === 1); };

  /* cameras */
  let camInit = false; const cp = new THREE.Vector3(), ct = new THREE.Vector3(), up = new THREE.Vector3(), head = [0, 0, 0]; let camYaw = 0, tv = -1, ride = 0; let fall = 0, loose = 0; const fallP = new THREE.Vector3(); const rideP = new THREE.Vector3(), rideT = new THREE.Vector3(), rideU = new THREE.Vector3(0, 1, 0), FR = { p: [0, 0, 0], t: [0, 0, 0], n: [0, 0, 0], l: [0, 0, 0] };
  function cameraTick(dt) {
    const R = car.R, p = car.p, v = car.speed, pt = (a) => v3(p[0] + R[0] * a[0] + R[1] * a[1] + R[2] * a[2], p[1] + R[3] * a[0] + R[4] * a[1] + R[5] * a[2], p[2] + R[6] * a[0] + R[7] * a[1] + R[8] * a[2]); let fov = 50; const H = car.hull, cam = mode === 'drive' ? opt.cam === 3 && H.under > 0 ? 0 : opt.cam : -1;   /* nobody on the shore can see a sunken car */
    model.inside(cam === 1); document.body.classList.toggle('inside', cam === 1); if (!fall) camera.up.set(0, 1, 0); const portrait = camera.aspect < 1;
    if (cam === -1) { orbit += dt * 0.10; const wide = innerWidth > 760, r = portrait ? 8.6 : 6.9; ct.copy(v3(p[0], p[1], p[2] + 0.1)); cp.copy(v3(p[0] + cos(orbit) * r, p[1] + sin(orbit) * r, p[2] + 1.05)); fov = portrait ? 48 : 40; camera.position.copy(cp); if (wide) camera.setViewOffset(innerWidth, innerHeight, -215, 0, innerWidth, innerHeight); else if (portrait) camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.33, innerWidth, innerHeight); camera.lookAt(ct); camInit = false; }
    else {
      if (camera.view && camera.view.enabled) camera.clearViewOffset();
      if (cam === 0) {
        const swims = H.sub > 0.2, dir = !swims && v > 4 && car.vb[0] > 0 ? atan2(car.v[1], car.v[0]) : car.yaw; let y = car.yaw, d = atan2(sin(dir - y), cos(dir - y)); y += d * 0.55 * clamp(v / 12, 0, 1); if (swims && abs(R[6]) > 0.7) y = camYaw;   /* on its nose a car points nowhere */ if (!camInit) { camYaw = y; camInit = true; head[0] = 0; camZ = p[2]; dip = 0; } if (swims) { camZ += (p[2] - camZ) * (1 - exp(-dt * (3 + dip * 4))); dip += (Phys.smooth(-0.1, 1.8, H.under) - dip) * (1 - exp(-dt * 2)); } else { camZ += (p[2] - camZ) * (dip > 0.01 || H.sub > 0 ? 1 - exp(-dt * 6) : 1); dip *= exp(-dt * 6); } camYaw += atan2(sin(y - camYaw), cos(y - camYaw)) * (1 - exp(-dt * 7)); head[0] += (car.gs[0] - head[0]) * (1 - exp(-dt * 4));
        const D = 5.5 + head[0] * 0.55 + v * 0.008 + (portrait ? 1.6 : 0) + dip * 1.4; T.locate(p[0] - cos(camYaw) * D, p[1] - sin(camYaw) * D, 10, L2); const gz = T.net ? T.net.surface(p[0] - cos(camYaw) * D, p[1] - sin(camYaw) * D) : T.height(L2.i, L2.u, clamp(L2.d, -T.wr[L2.i], T.wl[L2.i])); cp.copy(v3(p[0] - cos(camYaw) * D, p[1] - sin(camYaw) * D, aloft(p[0] - cos(camYaw) * D, p[1] - sin(camYaw) * D, max(camZ + 1.13 - dip * 0.85, gz + 0.7 - dip * 0.2)))); ct.copy(v3(p[0] + cos(camYaw) * 3.2, p[1] + sin(camYaw) * 3.2, camZ + 0.55 + dip * 1.05)); fov = 52 + dip * 10 + v * 0.16 + (portrait ? 12 : 0);
        /* on a loop the camera runs along the road behind the car, and turns over with it */
        if (T.loops.length) {
          T.locate(p[0], p[1], 11, L2, p[2]); const q = T.loops.find(q => L2.i >= q.a - 3 && L2.i < q.b + 5), on = q && (L2.rib || !T.rib[L2.i]) && !fall;
          /* off the road and dropping: cut to a camera standing beside the loop, which watches the car come down */
          loose = car.w.every(w => w.Fz < 1) ? loose + dt : 0; if (loose > 0.18 && car.R[8] < 0.6 && T.rib[L2.i] && !fall && T.loops[T.rib[L2.i] - 1]) { fall = 0.01; const q0 = T.loops[T.rib[L2.i] - 1], g = -sign(q0.shift) * 27, m = q0.mid; if (q0.lean) fallP.copy(v3(m[0] + q0.ec[0] * 40, m[1] + q0.ec[1] * 40, q0.base + 13)); else fallP.copy(v3(m[0] + q0.l[0] * g + q0.t[0] * 9, m[1] + q0.l[1] * g + q0.t[1] * 9, q0.base + 11)); } if (fall && ((fall += dt) > 5 || car.R[8] > 0.8 && loose === 0 && fall > 1)) { fall = 0; camInit = false; ride = 0; }
          ride += ((on ? 1 : 0) - ride) * (1 - exp(-dt * (on ? 6 : 4)));
          if (on) { const s2 = L2.s / T.ds - (D + 0.6) / T.ds, f = s2 < q.a ? { p: [T.RB[q.a].p[0] + q.t[0] * (s2 - q.a) * T.ds, T.RB[q.a].p[1] + q.t[1] * (s2 - q.a) * T.ds, q.base], n: [0, 0, 1], l: [q.l[0], q.l[1], 0] } : s2 >= q.b ? { p: [T.RB[q.b].p[0] + q.t[0] * (s2 - q.b) * T.ds, T.RB[q.b].p[1] + q.t[1] * (s2 - q.b) * T.ds, q.base], n: [0, 0, 1], l: [q.l[0], q.l[1], 0] } : T.ring.frame(floor(s2), s2 % 1, FR), d = clamp(L2.d, -3, 3); rideP.copy(v3(f.p[0] + f.n[0] * 1.75 + f.l[0] * d, f.p[1] + f.n[1] * 1.75 + f.l[1] * d, f.p[2] + f.n[2] * 1.75 + f.l[2] * d)); rideT.copy(pt([2.2, 0, 0.75])); rideU.set(f.n[0] + R[2], f.n[2] + R[8], -f.n[1] - R[5]).normalize(); }
          if (ride > 0.01) { cp.lerp(rideP, ride); ct.lerp(rideT, ride); camera.up.lerp(rideU, ride).normalize(); if (on) camYaw = atan2(q.t[1], q.t[0]); } else ride = 0;
          if (fall) { cp.copy(fallP); ct.copy(v3(p[0], p[1], p[2])); camera.up.set(0, 1, 0); fov = portrait ? 62 : 42; }
        }
      } else if (cam === 3) {
        T.locate(p[0], p[1], 10, L2, p[2]); let n = floor(L2.s / 170 + 0.5); if (T.net) { const r = T.net.runOf(L2.i), k = clamp(Math.round((L2.i - r.i0) / 85) * 85, min(18, r.n >> 1), max(r.n - 19, r.n >> 1)); n = (r.i0 + k) * 2 / 170; } for (const q of T.loops) if (n * 170 > q.a * T.ds - 30 && n * 170 < q.b * T.ds + 20) n = (q.a * T.ds - 45) / 170; if (n !== tv || !camInit) { tv = n; camInit = true; } const i = Math.round(((n * 170) % T.length) / T.ds) % T.N, side = T.sm[i] < 0 ? 1 : -1, d = side * ((side > 0 ? T.wl[i] : T.wr[i]) + 1.4); cp.copy(v3(T.x[i] - T.ty[i] * d, T.y[i] + T.tx[i] * d, T.height(i, 0, d) + 2.7)); ct.copy(v3(p[0], p[1], p[2] + 0.1)); fov = clamp(2 * atan(5.2 / cp.distanceTo(ct)) * 57.3, 9, 62);
      } else {
        const e = cam === 1 ? model.eye : model.bonnetEye; if (!camInit) { head.fill(0); camInit = true; } const k = 1 - exp(-dt * 9); head[0] += (car.gs[0] - head[0]) * k; head[1] += (car.gs[1] - head[1]) * k; const h = cam === 1 ? 1 : 0.3; cp.copy(pt([e[0] - head[0] * 0.030 * h, e[1] - head[1] * 0.028 * h, e[2]])); const look = cam === 1 ? clamp(car.steer * 0.35, -0.12, 0.12) : 0; ct.copy(pt([e[0] + 10 * cos(look), e[1] + 10 * sin(look), e[2] - (cam === 1 ? 1.05 : 0.75)])); up.set(R[2], R[8], -R[5]); if (!car.w[0].g.rib && !car.w[2].g.rib) up.y += 0.8; camera.up.copy(up.normalize()); fov = cam === 1 ? (portrait ? 84 : 66) : 62;
      }
      camera.position.copy(cp); camera.lookAt(ct);
    }
    if (abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * (cam === 3 ? min(1, dt * 8) : 1); camera.updateProjectionMatrix(); }
    world.follow(v3(...p));
  }
  const L2 = {};
  /* While the car floats, the chase camera sinks and looks up more the deeper the car goes. It never sits right in the surface: it stays above until the roof is gone, and then drops under. */
  let camZ = 0, dip = 0; const aloft = (x, y, z) => { if (!dive || car.hull.sub <= 0.02 || z > 4) return z; const s = dive.level(x, y); return car.hull.under < 0.5 ? max(z, s + 0.4) : min(z, max(s - 0.4, T.net.surface(x, y) + 0.35)); };

  /* instruments */
  const map = $('map').getContext('2d'), base = document.createElement('canvas'); let mp;
  /* On the endless roads the map shows the kilometre around the car, with the way ahead pointing up. The roads are drawn north up on a larger sheet, again whenever the car has gone 90 m, and the sheet is turned. */
  const sheet = document.createElement('canvas'), MK = 0.17, MS = 640; let sheetAt = null;
  function drawSheet() {
    const o = sheetAt = [car.p[0], car.p[1]], g = sheet.getContext('2d'), far = MS / 2 / MK; o.T = T; sheet.width = sheet.height = MS; g.lineJoin = g.lineCap = 'round'; const P = [[], [], []];
    for (const r of T.net.runs) { if (r.kind || r.box[0] > o[0] + far || r.box[2] < o[0] - far || r.box[1] > o[1] + far || r.box[3] < o[1] - far) continue; P[r.cls].push(r); } o.n = T.net.runs.size;
    for (const back of [1, 0]) for (const c of [2, 1, 0]) { g.beginPath(); for (const r of P[c]) for (let i = r.i0, first = true; ; i = min(r.i1, i + 6)) { const x = MS / 2 + (T.x[i] - o[0]) * MK, y = MS / 2 - (T.y[i] - o[1]) * MK; first ? g.moveTo(x, y) : g.lineTo(x, y); first = false; if (i === r.i1) break; } g.setLineDash(!back && c === 2 ? [7, 6] : []); g.lineWidth = [5, 3.4, 2.6][c] + (back ? 5 : 0); g.strokeStyle = back ? '#0006' : C(c === 0 ? 'ivory' : c === 1 ? 'sage' : 'copper'); g.stroke(); }
    if (race && race.course) { const c = race.course; g.setLineDash([]); g.beginPath(); for (let m = race.index(race.start); m <= race.index(race.end); m++) g.lineTo(MS / 2 + (c.x[m] - o[0]) * MK, MS / 2 - (c.y[m] - o[1]) * MK); g.lineWidth = 5; g.strokeStyle = C('garnet-lit'); g.stroke(); }
  }
  function drawRoadMap() {
    if (!sheetAt || sheetAt.T !== T || hypot(car.p[0] - sheetAt[0], car.p[1] - sheetAt[1]) > 90 || sheetAt.n !== T.net.runs.size && Math.random() < 0.03) drawSheet();
    map.clearRect(0, 0, 280, 280); map.save(); map.beginPath(); map.arc(140, 140, 136, 0, 7); map.fillStyle = Dial.alpha(C('leather-deep'), 0.42); map.fill(); map.clip(); const a = camYaw;
    map.save(); map.translate(140, 185); map.rotate(a - PI / 2); map.drawImage(sheet, -MS / 2 - (car.p[0] - sheetAt[0]) * MK, -MS / 2 + (car.p[1] - sheetAt[1]) * MK); map.restore();
    map.translate(140, 185); map.rotate(a - car.yaw); map.beginPath(); map.moveTo(0, -15); map.lineTo(10, 11); map.lineTo(-10, 11); map.closePath(); map.fillStyle = C('garnet-lit'); map.fill(); map.lineWidth = 3; map.strokeStyle = '#fff'; map.stroke(); map.restore();
    for (const o of views) { const dx = (o.car.p[0] - car.p[0]) * MK, dy = -(o.car.p[1] - car.p[1]) * MK, r = a - PI / 2, x = 140 + dx * cos(r) - dy * sin(r), y = 185 + dx * sin(r) + dy * cos(r); if (hypot(x - 140, y - 140) < 128) dot(x, y, 7, C('copper')); }
  }
  const dot = (x, y, r, c) => { map.beginPath(); map.arc(x, y, r, 0, 7); map.fillStyle = c; map.fill(); map.lineWidth = 3; map.strokeStyle = '#fff'; map.stroke(); };
  function drawMapBase() { if (T.endless) return; base.width = base.height = 280; const g = base.getContext('2d'), x0 = min(...T.x), x1 = max(...T.x), y0 = min(...T.y), y1 = max(...T.y), k = 244 / max(x1 - x0, y1 - y0), ox = (280 - (x1 - x0) * k) / 2, oy = (280 - (y1 - y0) * k) / 2; mp = (x, y) => [ox + (x - x0) * k, 280 - oy - (y - y0) * k]; const path = () => { g.beginPath(); for (let i = 0; i <= T.N; i += 4) g.lineTo(...mp(T.x[i % T.N], T.y[i % T.N])); g.closePath(); }; g.lineJoin = 'round'; path(); g.strokeStyle = '#0007'; g.lineWidth = 12; g.stroke(); path(); g.strokeStyle = C('ivory'); g.lineWidth = 5; g.stroke(); const [a, b] = mp(T.x[0], T.y[0]); g.fillStyle = C('garnet-lit'); g.fillRect(a - 3, b - 12, 6, 24); }
  const gm = $('gmeter').getContext('2d'); let peak = 0, peakT = 0, shown = [0, 0, 1], shownLoss = -1;
  function sight(dt) {
    const f = body.feel, k = 1 - exp(-dt * 14); for (let i = 0; i < 3; i++) shown[i] += (f[i] - shown[i]) * k; const z = shown[2]; if (z > peak || (peakT -= dt) < 0) { peak = z; peakT = 3; }
    Dial.gees(gm, 288, { x: shown[1], y: -shown[0], z, all: hypot(...shown), peak, state: body.loss > 0.55 || z > 5 ? 2 : body.loss > 0.02 || z > 4 ? 1 : 0 });
    const l = opt.black && mode === 'drive' ? body.loss : 0; if (abs(l - shownLoss) < 0.004 && l !== 0 && l !== 1 || l === shownLoss) return; shownLoss = l; const g = $('grey'), d = $('dark'); g.hidden = d.hidden = l === 0;
    if (l) { g.style.opacity = min(1, l * 1.5); const r = (1 - l) * 105; d.style.background = l === 1 ? '#000' : `radial-gradient(ellipse farthest-corner,#0000 ${r - 12}%,rgb(0 0 0/${min(1, l * 1.8)}) ${r + 34}%)`; }
  }
  const flat = $('tach').getContext('2d'), round = $('dial').getContext('2d'), tele = $('tele').getContext('2d'), C = Dial.col;
  function gauges() {
    const e = car.spec.engine, now = { rpm: car.rpm, max: e.redline, red: e.redline * 0.94, unit: opt.mph ? 'mph' : 'km/h' };
    const n = car.shiftT > 0 ? car.nextGear : car.gear; now.gear = n < 0 ? 'R' : n === 0 ? 'N' : n; now.speed = Math.round(car.speed * (opt.mph ? 2.237 : 3.6)); $('gear').textContent = now.gear; $('speed').textContent = now.speed; if (touch.ui) Dial.scale(flat, 400, now); else if (opt.cam !== 1) Dial.dial(round, 480, now); if (T.endless) { $('now').textContent = km(max(0, trip.far - trip.from)); $('last').textContent = opt.mph ? Math.round(car.p[2] * 3.281) + ' ft' : Math.round(car.p[2]) + ' m'; $('best').textContent = km(trip.best); } else $('now').textContent = fmt(lap.on ? lap.t : 0);
    if (touch.ui) {                                                               // a slider turns amber while its tyres are past their best grip, or an aid is holding them there
      const gas = pilot ? car.in.throttle : touch.gas, br = pilot ? car.in.brake : touch.brake, past = d => car.w.some(q => d * q.kap > q.kpk * 1.15), mv = abs(car.vb[0]) > 3;
      $('tbrake').classList.toggle('slip', br > 0 && mv && (car.absOn > 0.5 || past(-1))); $('tgas').classList.toggle('slip', gas > 0 && (car.tcOn > 0.5 || past(1)));
    }
    $('labs').className = car.absOn > 0.5 ? 'on' : ''; $('ltc').className = car.tcOn > 0.5 ? 'on' : ''; $('lesc').className = car.escOn > 0.4 ? 'on' : ''; $('lauto').className = pilot ? 'on' : '';
    if (T.endless) drawRoadMap(); else { map.clearRect(0, 0, 280, 280); map.drawImage(base, 0, 0); for (const o of views) dot(...mp(o.car.p[0], o.car.p[1]), 7, C('copper')); const [a, b] = mp(car.p[0], car.p[1]); map.beginPath(); map.arc(a, b, 10, 0, 7); map.fillStyle = C('garnet-lit'); map.fill(); map.lineWidth = 4; map.strokeStyle = '#fff'; map.stroke(); }
    if (opt.tele && !document.body.classList.contains('touch')) drawTele();
  }
  const heat = t => t < 60 ? [90 + (t - 20) * 1.2, 150, 215 - (t - 20) * 1.5] : t < 105 ? [120, 200, 120] : [min(255, 150 + (t - 105) * 3), max(50, 190 - (t - 105) * 3), 70];
  function drawTele() {
    const g = tele; g.clearRect(0, 0, 440, 400); g.fillStyle = Dial.alpha(C('leather-deep'), 0.56); g.beginPath(); g.roundRect ? g.roundRect(0, 0, 440, 400, 12) : g.rect(0, 0, 440, 400); g.fill(); g.lineCap = 'round'; const f = Dial.FACE;
    car.w.forEach((w, i) => { const x = i % 2 ? 316 : 124, y = i < 2 ? 92 : 278, r = sqrt(max(0, w.muNow * w.Fz || 0)) * 0.74, c = heat(w.T), cap = max(1, w.muNow * w.Fz * 1.05), use = hypot(w.Fx, w.Fy) / cap; g.save(); g.translate(x, y); g.fillStyle = `rgb(${c.map(Math.round)})`; g.globalAlpha = 0.95; g.save(); g.rotate(-w.delta); g.fillRect(-13, -36, 26, 72); g.restore(); g.globalAlpha = 1; g.beginPath(); g.arc(0, 0, r, 0, 7); g.lineWidth = 4; g.strokeStyle = w.slip > 1.35 ? C('garnet-lit') : '#ffffffb0'; g.stroke(); g.beginPath(); g.moveTo(0, 0); g.lineTo(-w.Fy / cap * r, -w.Fx / cap * r); g.lineWidth = 9; g.strokeStyle = C('leather-deep'); g.stroke(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '400 25px ' + f; g.textAlign = i % 2 ? 'left' : 'right'; g.fillText(Math.round(w.T) + '°', i % 2 ? 62 : -62, i < 2 ? -52 : 76); const s = clamp((w.c + 0.05) / 0.13, 0, 1) * 60; g.fillStyle = '#ffffff40'; g.fillRect(i % 2 ? 84 : -92, -30, 8, 60); g.fillStyle = C('copper'); g.fillRect(i % 2 ? 84 : -92, 30 - s, 8, s); g.restore(); });
    g.strokeStyle = '#ffffff50'; g.lineWidth = 3; g.beginPath(); g.arc(220, 185, 46, 0, 7); g.stroke(); g.beginPath(); g.arc(220, 185, 23, 0, 7); g.stroke(); g.fillStyle = C('garnet-lit'); g.beginPath(); g.arc(220 + clamp(car.gs[1] * 38, -60, 60), 185 + clamp(car.gs[0] * 38, -60, 60), 8, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '400 25px ' + f; g.fillText(hypot(car.gs[0], car.gs[1]).toFixed(2) + ' g', 220, 262);
    g.font = '400 22px ' + f; g.fillStyle = '#ffffffd0'; g.fillText('Circle: grip available. Line: grip used.', 220, 384);
  }

  /* The mirrors show the road, the land, the car and its smoke. Grass, crowd, rain and trees in 3D are left out, and the smoke's dots are sized for the small picture. */
  let mirrors = null; const unseen = (on, was) => { const N = world.nature, h = puffs.mat.uniforms.h; if (!on) { for (const o of was.off) o.visible = true; world.flat(false); h.value = was.h; return; } const off = world.unseen().concat(people ? people.group : [], dive ? dive.meshes : []).filter(o => o && o.visible); for (const o of off) o.visible = false; world.flat(true); const r = { off, h: h.value }; h.value = 200; return r; };
  const ahead = new THREE.Vector3(); let prev = 0, slow = 0, frames = 0, took = 0, first = 0, tried = false, beat = false, gone = null;
  function render(dt) {
    if (T.endless && world.recentre(car.p)) camInit = camInit && opt.cam !== 3;
    if (mode === 'drive') { advance(dt); effects(dt); } pose(); cameraTick(dt); if (mode !== 'drive') climate.tick(dt, car.p); skyTick(dt); if (dive) sink(dt);
    if (mode === 'drive') { if (pilot && touch.ui) ghost(); if (world.line.visible) { driver.find(true); world.paintLine(driver.m, driver.v, car.speed); } if (!touch.ui) { gauges(); sight(dt); } else if (beat = !beat) gauges(); else sight(dt * 2); if (msgT > 0 && (msgT -= dt) <= 0) $('msg').classList.remove('on'); if (sound) sound.update(car, dt, opt.sound, opt.black ? body.loss : 0, opt.cam === 1, dive ? dive.under : 0); if (sound && views.length && opt.sound) { camera.getWorldDirection(ahead); sound.others(views.map(o => ({ car: o.car, d: o.d, x: clamp(((o.at.z - camera.position.z) * ahead.x - (o.at.x - camera.position.x) * ahead.z) / (o.d + 1) , -1, 1) })).sort((a, b) => a.d - b.d), low ? 1 : 2); } if (sound) { if (!roar) roar = new Sky.Voices(sound); roar.update(climate, world.sky, car.speed, opt.cam === 1); } }
    world.tick(camera.position, dt, footprint()); if (people) people.tick(camera, v3(...car.p), dt); const room = model.group.visible && model.room && model.room.group.visible ? model.room : null; if (room) { model.group.updateMatrixWorld(true); room.light(model.group, world.sky.dir || Nature.SUN); Interior.live(room, car, opt.mph, dt); if (mirrors.room !== room) mirrors.fit(room); }
    glare.draw(scene, camera, world.sky); if (room) mirrors.draw(scene, model.group, camera, unseen, level);
  }
  /* everything about the sea that depends on where the eye is. Below the surface no rain falls and the sun has no glare, and the headlamps show */
  const sink = dt => {
    dive.tick({ camera, car, group: model.group, dt, inside: mode === 'drive' && opt.cam === 1, eyeZ: camera.position.y - car.p[2], climate, lens: glare.lens.value, tall: innerHeight * ratio, moving: mode === 'drive' }); const A = Nature.AIRU;
    if (A.under.value.x > 0.5) { world.sky.rain.visible = false; world.sky.rays = 0; if (car.hull.sub > 0.5) { A.wx.value.w = max(A.wx.value.w, 0.6); A.lampP.value.copy(lamp.p); A.lampD.value.copy(lamp.d); A.lampU.value.copy(lamp.u); } }
  };
  /* A mistake in the game would otherwise only look like a frozen picture. Say what went wrong, in words that fit a screenshot. */
  let fails = 0, note = null;
  const trouble = e => { if (note) return; console.error(e); note = document.createElement('div'); note.id = 'trouble'; note.setAttribute('role', 'alert'); const at = String(e && e.stack || '').match(/[\w.-]+\.js[^\s:]*:\d+:\d+/), b = document.createElement('button'); b.textContent = 'Reload the game'; b.onclick = () => location.reload(); note.append('The game stopped because of an error. Please send a screenshot of this: ' + (e && e.message || e) + (at ? ' (' + at[0].replace(/\?[^:]*/, '') + ')' : ''), b); document.body.append(note); };
  function frame(t) {
    requestAnimationFrame(frame); if (gone) return; const raw = (t - prev) / 1000, dt = min(0.05, raw); if (raw < 0.0005) return; prev = t; try { render(dt); fails = 0; } catch (e) { if (++fails > 2) trouble(e); return; }      // the menu runs at the full rate too: its camera never stops turning, and skipped pictures show
    if (mode !== 'drive' || ++frames < 30) return; took += (min(raw, 0.1) - took) * (frames === 30 ? 1 : 0.04); slow = clamp(slow + (raw > 0.024 ? 1 : -0.6), 0, 60); if (slow < 60 || tried) return;
    /* Too slow: give something up. If giving up everything did not help, the picture is not what holds the frames back (a phone saving power stops at 30 a second), so take it all back. */
    slow = frames = 0; if (level === 0) first = took; if (level < lowest) level++; else { tried = true; if (first && took > first * 0.92) level = 0; } store.set('level', level); applyFx();
  }
  /* Where the driver is, and how the car moves there. It is used when a new version of the page reloads it, when the phone took the graphics memory away, and to go on with
     a drive on the endless roads another day. There it is written down every 2 seconds, because a phone can close the page without a word. */
  const KEPT = ['we', 'gear', 'nextGear', 'shiftT', 'shiftHold', 'upHold', 'clutchT', 'cut', 'thr', 'tcCut', 'twist', 'boost', 'spin', 'air', 'idleI', 'steer', 'lock'], WHEEL = ['c', 'cv', 'om', 'ang', 'T', 'Tc', 'disc', 'kap', 'alp', 'Fz', 'Fs', 'absF', 'slip', 'delta'], pick = (o, K) => Object.fromEntries(K.map(k => [k, o[k]]));
  const keep = () => ({ track: opt.track, seed: T.net ? T.net.seed : null, car: car.spec.id, p: car.p, q: car.q, v: car.v, o: car.o, ...pick(car, KEPT), w: car.w.map(w => pick(w, WHEEL)), sea: car.hull.keep(), land: landAt(), sky: climate.keep(), far: trip.far, own: trip.own, turn: car.in.steer }), hot = window.claude?.hot; hot?.snapshot?.(() => car && mode !== 'menu' ? keep() : {});
  const landAt = () => { const g = {}; T.ground(car.p[0], car.p[1], 11, g, car.p[2]); return g.z; };
  let unsaved = 0; const remember = () => { unsaved = 0; if (T && T.endless && mode !== 'menu' && !gone && [...car.p, ...car.v, ...car.q, ...car.o].every(Number.isFinite)) store.set('journey', keep()); };
  addEventListener('pagehide', remember);
  const restore = d => {
    if (!d || !d.p || !d.w || !car || d.track !== opt.track || T.endless && !d.seed) return; if (T.endless) { if (d.seed !== T.net.seed) build(d.seed, true); T.net.ensure(d.p[0], d.p[1], 400); }
    Object.assign(car, { p: [...d.p], q: [...d.q], v: [...d.v], o: [...d.o], ...pick(d, KEPT) }); car.w.forEach((w, i) => Object.assign(w, d.w[i])); car.hull.restore(d.sea); car.og = car.shaft(); car.rot(); T.locate(car.p[0], car.p[1], 11, L, car.p[2]);
    /* Another car, or land that a newer version of the game shaped differently: stand on the nearest road, facing the same way. */
    if (d.car !== opt.car || !(abs(landAt() - d.land) < 0.05)) { T.place(car, T.safe(L.s), 0); T.locate(car.p[0], car.p[1], 11, L, car.p[2]); }
    lap.valid = false; lap.prev = L.s; camInit = false; marks.last.fill(null);
    car.in.steer = d.car === opt.car ? d.turn || 0 : 0; if (T.endless) { trip.far = d.far || 0; trip.own = d.own || 0; if (climate.resume(d.sky, car.p)) world.sky.set(climate); world.recentre(car.p); world.settle(v3(...car.p), low ? 1800 : 2500); } mode = 'pause'; if (others) { if (opt.race) setRace(); else others.join(); } invite();
  };
  /* the chosen track, and on the endless roads the drive that was left there */
  function goBack() {
    const d = store.get('journey', null); if (!d || !d.seed || d.track !== opt.track) { build(); return; }
    try { build(d.seed, true); restore(d); } catch (e) { console.error(e); store.set('journey', null); mode = 'menu'; build(); }      // a drive that can't be read must not keep the game from starting
  }
  window.sim = { get others() { return others; }, get race() { return race; }, setRace, get views() { return views; }, get dive() { return dive; }, climate, plan, keep, remember, weather(k) { opt.weather = k; climate.change(k); world.sky.set(climate); forecast(); plan(); }, get driver() { return driver; }, get world() { return world; }, build, restore, render, ghost, get people() { return people; }, count() { const i = renderer.info; i.autoReset = false; i.reset(); glare.draw(scene, camera, world.sky); i.autoReset = true; return [i.render.calls, i.render.triangles]; }, get gl() { return glare; }, get W() { return world.W; }, get sc() { return scene; }, look(...a) { camera.clearViewOffset(); camera.up.set(0, 1, 0); camera.position.copy(v3(a[0], a[1], a[2])); camera.lookAt(v3(a[3], a[4], a[5])); camera.fov = a[6] || 50; camera.updateProjectionMatrix(); world.tick(camera.position, 0, footprint()); if (people) people.tick(camera, v3(...car.p), .2); glare.draw(scene, camera, world.sky); }, quick: dt => { advance(dt); effects(dt); cameraTick(dt); }, start, opt, once, keys, loadTrack, soaked, drift, reset, get cam() { return camera; }, get car() { return car; }, get model() { return model; }, get lap() { return lap; }, get T() { return T; }, get mode() { return mode; }, get info() { return renderer.info.render; }, set orbit(v) { orbit = v; }, pilot(v) { pilot = v; atWheel(); if (v) driver.find(false); }, body, place(s) { body.wake(); T.place(car, s); camInit = false; driver.find(false); } };
  setTimeout(() => { boot(); if (hot?.ready) hot.ready(restore); else restore(hot?.data); }, 30);
}
