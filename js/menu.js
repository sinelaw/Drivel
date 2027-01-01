/* The menu: what the player has chosen (opt), how that is kept, and how the menu shows it. What a choice does to the game is in main.js. */
(function () {
  const { min, max, ceil } = Math, clamp = Phys.clamp;
  /** function none<a>() => a | Null */
  const none = () => null;
  /** function some<a>(x: a) => a | Null */
  const some = x => x;
  const $ = id => { const e = document.getElementById(id); if (!e) throw new Error('the page has no ' + id); return e; };
  /* what is kept in the browser from one visit to the next. d: what stands for it when there is nothing yet */
  /** function loadKept<a>(k: String, d: a) => a */
  const loadKept = (k, d) => { try { const s = localStorage.getItem('drivel.' + k); return s === null || s === 'null' ? d : JSON.parse(s); } catch (e) { return d; } };
  const saveKept = (k, v) => { try { localStorage.setItem('drivel.' + k, JSON.stringify(v)); } catch (e) { } };
  /* The short names that the cars had at first. What was kept under one, such as the chosen car, a drive to go on with or a best lap, moves to the car's present name */
  /** const ONCE: Dict<String> */
  const ONCE = { mx5: 'roadster', ctr: 'hatch', gt3: 'rally', gtr: 'tourer', sup: 'supercar', drf: 'coupe', mus: 'muscle', cin: 'city' };
  try {
    for (const k of ['opt', 'journey']) { const d = loadKept(k, { car: '' }), now = ONCE[d.car]; if (now) { d.car = now; saveKept(k, d); } }
    for (const k of Object.keys(localStorage)) if (/^drivel\.(best|drift)\./.test(k)) { const to = k.split('.').map(w => ONCE[w] || w).join('.'), v = localStorage.getItem(k); if (to !== k && v !== null) { if (localStorage.getItem(to) === null) localStorage.setItem(to, v); localStorage.removeItem(k); } }
  } catch (e) { }
  const coarse = matchMedia('(pointer: coarse)').matches, low = coarse || (navigator.hardwareConcurrency || 8) <= 4;
  /* feel: the keyboard steering sliders. kept: the player's own choice of aids while a drift car has them off. skies: set once the changing weather has been offered. wet: how rain was kept before there was other weather */
  const opt = Object.assign({ car: 'roadster', track: 'forest', auto: true, abs: true, tc: true, esc: true, level: '', line: false, weather: '', sound: true, mph: false, tele: true, cam: 0, fx: true, blur: true, radio: false, speaker: true, volume: 60, gfx: 'auto', black: true, rivals: 0, race: 0, mates: -1, count: 3, size: 2, feel: { ...Hands.USUAL }, kept: none(), sight: none(), skies: 0, wet: false }, loadKept('opt', {}));
  if (!Weather.TYPES[opt.weather]) opt.weather = opt.wet ? 'rain' : 'clear'; opt.wet = false; if (!opt.skies) { opt.skies = 1; if (opt.weather === 'clear') opt.weather = 'mixed'; saveKept('opt', opt); }
  if (!['easy', 'arcade', 'real'].includes(opt.level)) opt.level = loadKept('opt', { easy: false }).easy ? 'easy' : 'real';      // easy: a switch, before there were levels
  if (!['auto', 'high', 'medium', 'low'].includes(opt.gfx)) opt.gfx = 'auto'; if (!Track.TRACKS.some(t => t.id === opt.track)) opt.track = 'forest'; if (!CARS.some(c => c.id === opt.car) && !/^my-/.test(opt.car)) opt.car = 'roadster'; if (![0, 1, 3, 5].includes(opt.rivals)) opt.rivals = 0; if (![1, 2, 3].includes(opt.race) || !opt.rivals) opt.race = 0; if (![1, 3, 5].includes(opt.count)) opt.count = 3; if (![1, 2, 3].includes(opt.size)) opt.size = 2; if (![0, 1, 3, 5].includes(opt.mates)) opt.mates = opt.race ? 0 : opt.rivals; opt.race = 0; opt.rivals = opt.mates;          // a race is only ever by choice: each visit starts roving
  const hands = new Hands(), hex = c => c.toString(16).padStart(6, '0'), label = n => { const e = $(`races-${n}`).nextElementSibling; if (!e) throw new Error('no label'); return e; }, weatherOf = () => Weather.TYPES[opt.weather] || { name: '', note: '' };

  /* each track shows its own outline, drawn from the points it is built from */
  const outline = t => { const P = t.pts, x0 = min(...P.map(p => p[0])), x1 = max(...P.map(p => p[0])), y0 = min(...P.map(p => p[1])), y1 = max(...P.map(p => p[1])), k = 1 / max(x1 - x0, y1 - y0), q = P.map(p => [((p[0] - (x0 + x1) / 2) * k * 44 + 26), (26 - (p[1] - (y0 + y1) / 2) * k * 44)]), n = q.length; let d = ''; q.forEach((b, i) => { if (t.open && i === n - 1) return; const at = k => t.open ? q[clamp(k, 0, n - 1)] : q[(k + n) % n], a = at(i - 1), c = at(i + 1), e = at(i + 2), f = v => v.toFixed(1); d += (i ? '' : `M${f(b[0])} ${f(b[1])}`) + `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`; }); return `<svg viewBox="0 0 52 52" aria-hidden="true"><path d="${d}${t.open ? '' : 'Z'}"/></svg>`; };
  $('tracks').insertAdjacentHTML('beforeend', Track.TRACKS.map(t => `<label class="plate"><input type="radio" name="track" id="track-${t.id}" value="${t.id}">${outline(t)}<b>${t.name}</b><span>${t.len}</span></label>`).join(''));
  $('weathers').insertAdjacentHTML('beforeend', Object.entries(Weather.TYPES).map(([k, w]) => `<label class="plate"><input type="radio" name="weather" id="weather-${k}" value="${k}">${Icons.svg(k)}<b>${w.name}</b><span>${w.note}</span></label>`).join(''));
  /* The grid of cars, oldest first: a section for each decade, under a thin label. A decade with a single car takes half a row, and the next one stands beside it */
  const decades = [...new Set(CARS.map(c => c.era))].sort((a, b) => a - b), decade = n => `${n < 2000 ? n % 100 : n}s`;
  $('cars').insertAdjacentHTML('beforeend', decades.map(n => { const of = CARS.filter(c => c.era === n); return `<div class="era${of.length > 1 ? ' wide' : ''}" role="group" aria-labelledby="era-${n}"><h3 id="era-${n}">${decade(n)}</h3>${of.map(c => `<label class="plate"><input type="radio" name="car" id="car-${c.id}" value="${c.id}"><i class="picture"><canvas id="pic-${c.id}" width="340" height="177" aria-hidden="true"></canvas></i><b>${c.name}</b><span>${c.layout}</span></label>`).join('')}</div>`; }).join(''));
  /** const RESULT: Dict<Number> */
  const RESULT = { roadster: 11.6, hatch: 9.1, rally: 6.4, tourer: 3.2, supercar: 2.9, coupe: 5.9, muscle: 6.6, city: 14.5 };                       // 0-100 km/h as measured in test/validate.js
  /* The player's own cars, newest first: each is kept as a design (shape.js), and its figures are worked out when they are first asked for */
  const designs = (q => Array.isArray(q) ? q : [])(loadKept('designs', [])).map(Shape.tidy).filter(d => d !== null), specs = new Map(), specOf = d => { const had = specs.get(d); if (had) return had; const s = Shape.spec(d); specs.set(d, s); return s; }, designOf = id => designs.find(d => d.id === id) || null;
  if (!CARS.some(c => c.id === opt.car) && !designOf(opt.car)) opt.car = 'roadster';
  /* keeps a design, or with null does away with the one called id */
  const keepDesign = (d, id) => { const i = designs.findIndex(q => q.id === (d ? d.id : id)); if (d) { if (i < 0) designs.unshift(d); else designs[i] = d; } else if (i >= 0) designs.splice(i, 1); saveKept('designs', designs); showDesigns(); };
  const showDesigns = () => { const box = $('designs'), h = document.createElement('h3'); h.id = 'era-yours'; h.textContent = 'Yours'; box.hidden = !designs.length; box.replaceChildren(h, ...designs.map(d => { const l = document.createElement('label'); l.className = 'plate'; l.innerHTML = `<input type="radio" name="car" id="car-${d.id}" value="${d.id}"><i class="picture"><canvas id="pic-${d.id}" width="340" height="177" aria-hidden="true"></canvas></i><b></b><span>${specOf(d).layout}</span>`; const b = l.querySelector('b'); if (b) b.textContent = d.name; return l; })); };
  const carOf = () => { const d = designOf(opt.car); return d ? specOf(d) : CARS.find(c => c.id === opt.car) || CARS[0]; }, trackOf = () => Track.TRACKS.find(t => t.id === opt.track) || Track.TRACKS[0];
  const showSpec = () => { const c = carOf(), d = designOf(opt.car), time = d ? d.t100 || '–' : RESULT[c.id], kw = max(...c.engine.curve.map(([r, t]) => r <= c.engine.redline ? r * t / 9549 : 0)); $('spec').innerHTML = `<p>${d ? `Your own shape, on the engine and the chassis of the ${c.rest.name}. Its weight, size, wheels and height off the ground are those you gave it.` : c.blurb}</p><dl><div><dt>Power</dt><dd>${Math.round(kw * 1.341)} hp</dd></div><div><dt>Weight</dt><dd>${Math.round(c.mass - 80)} kg</dd></div><div><dt>0–100 km/h</dt><dd>${d && d.t100 ? d.t100.toFixed(1) : time} s</dd></div><div><dt>Engine</dt><dd>${c.engineName}</dd></div></dl>`; $('redesign').hidden = $('undesign').hidden = !d; $('design').lastChild.textContent = d ? 'Design another car' : 'Design your own car'; };
  /* Roving, with companions or alone, or racing. mates: how many companions. count, size: how many rivals, and how far. Each is kept while the other mode is on. rivals, race: what holds now */
  const drives = () => opt.race ? 'race' : 'rove';
  const showDrives = () => { const as = drives(), road = opt.track === 'endless'; $('drives-' + as).checked = $(`mates-${opt.mates}`).checked = $(`rivals-${opt.count}`).checked = $(`races-${opt.size}`).checked = $('levels-' + opt.level).checked = true; $('mates').hidden = as === 'race'; $('rivals').hidden = $('races').hidden = as !== 'race';
    for (const n of [1, 2, 3]) { const l = Racing.LAPS[n], k = Racing.KM[n]; label(n).textContent = road ? opt.mph ? (k / 1.609344).toFixed(1) + ' mi' : `${k} km` : l === 1 ? '1 lap' : `${l} laps`; }
    $('prace').textContent = as === 'race' ? 'Racing' : 'Roving'; };
  /* the switches: the name of each, how it stands, and how to set it */
  /* Easy and arcade start with the driver's blackout and knock-out off. They can still be turned on, and the player's own choice returns with real. sight: that choice */
  const setLevel = l => { opt.level = l; const v = l !== 'real', k = opt.sight; if (v && !k) { opt.sight = some({ black: opt.black }); opt.black = false; } else if (!v && k) { opt.black = opt.black || k.black; opt.sight = none(); } };
  if (opt.level !== 'real' && !opt.sight) { setLevel(opt.level); saveKept('opt', opt); }
  const flags = [
    { id: 'oauto', on: () => opt.auto, set: v => { opt.auto = v; } }, { id: 'oabs', on: () => opt.abs, set: v => { opt.abs = v; } }, { id: 'otc', on: () => opt.tc, set: v => { opt.tc = v; } }, { id: 'oesc', on: () => opt.esc, set: v => { opt.esc = v; } },
    { id: 'oline', on: () => opt.line, set: v => { opt.line = v; } }, { id: 'osound', on: () => opt.sound, set: v => { opt.sound = v; } }, { id: 'ospeaker', on: () => opt.speaker, set: v => { opt.speaker = v; } }, { id: 'omph', on: () => opt.mph, set: v => { opt.mph = v; } }, { id: 'oblack', on: () => opt.black, set: v => { opt.black = v; } }, { id: 'ofx', on: () => opt.fx, set: v => { opt.fx = v; } }, { id: 'oblur', on: () => opt.blur, set: v => { opt.blur = v; } }];
  /* The keyboard steering sliders. The middle of each is the usual, and the ends a quarter and four times that. */
  hands.feel = Object.assign({ ...Hands.USUAL }, opt.feel); const feel = hands.feel;
  const feels = [{ id: 'ftap', on: () => feel.tap, set: v => { feel.tap = v; } }, { id: 'fwait', on: () => feel.wait, set: v => { feel.wait = v; } }, { id: 'ffast', on: () => feel.fast, set: v => { feel.fast = v; } }, { id: 'fback', on: () => feel.back, set: v => { feel.back = v; } }];
  const showFeel = () => { for (const { id, on } of feels) { const v = on(), r = $(id), n = Hands.times(v), t = id === 'fwait' ? (n * 0.12).toFixed(2) + ' s' : `${Math.round(n * 100)}%`; r.value = `${v}`; r.style.setProperty('--f', `${v / 100}`); r.setAttribute('aria-valuetext', $(id + 'v').textContent = t); } const U = Hands.USUAL; $('fusual').disabled = feel.tap === U.tap && feel.wait === U.wait && feel.fast === U.fast && feel.back === U.back; }, keepFeel = () => { opt.feel = feel; saveKept('opt', opt); showFeel(); };
  for (const { id, set } of feels) $(id).addEventListener('input', e => { set(+e.target.value); keepFeel(); }); $('fusual').onclick = () => { Object.assign(feel, Hands.USUAL); keepFeel(); }; $('feel').hidden = coarse; showFeel();
  /* The menu shows one section at a time. Each tab names its section and what is picked in it. */
  const showPicks = () => { $('ptrack').textContent = trackOf().name.split(' ')[0]; $('pcar').textContent = carOf().name; $('pweather').textContent = weatherOf().name; };
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; for (const t of $('tabs').children) t.removeAttribute('aria-current'); b.setAttribute('aria-current', 'true'); $('menu').dataset.tab = b.dataset.tab || ''; $('menu').scrollTop = 0; });
  const syncMenu = () => { $('car-' + opt.car).checked = $('track-' + opt.track).checked = $('weather-' + opt.weather).checked = true; showDrives(); for (const f of flags) $(f.id).checked = f.on(); $('unit').textContent = opt.mph ? 'mph' : 'km/h'; showSpec(); showPicks(); $('tnote').textContent = trackOf().blurb; };
  showDesigns(); syncMenu();
  const Menu = { $, coarse, low, opt, hands, hex, carOf, designs, designOf, specOf, keepDesign, flags, setLevel, drives, showDrives, showPicks, showSpec, syncMenu };
  window.Menu = Menu; window.loadKept = loadKept; window.saveKept = saveKept;
})();
