/* The shape of a car that the player has designed. A design starts from one of the game's cars and says how far each control is turned and where the body was pulled by hand:
     { id, name, of: the car it starts from, p: { control: -100 to 100 }, pulls: [{ at: [d, y, z], by: [d, y, z], r, n }] }
   Nothing of the car is drawn again. Every point of it, with its lamps, windows, panel gaps, trim and cabin, is moved by one smooth function of where it was, so all parts stay together, and a car whose model is made
   anew can be designed on at once. What the function needs to know about a car (where its axles, windows, lamps and edges are) is read from its model in cardata.js.
   Shape.spec(design) gives the figures of the new car, in the form of cars.js: the physics drives with the wheelbase, track, wheels, weight, height and frontal area that the shape has.
   d is metres back from the nose, y out from the middle and z up from the ground, as in tools/cars. */
(function (root) {
  const CARS = root.CARS || require('./cars.js'), { min, max, abs, sqrt, exp, hypot, sign, floor, ceil, tanh, sin, cos, asin, PI } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); }, ramp = (a, b, x) => x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a), bell = x => exp(-x * x);

  /* The controls. lo and hi: what the two ends are called. by: how far each end goes, in metres for a middling car (shown in cm), or as a share for those with a %. open: false for what an open car has not got */
  const PARTS = [
    { id: 'whole', name: 'Whole car', note: 'The big proportions come first. They matter more than any detail.', list: [
      { id: 'wheelbase', name: 'Distance between wheels', lo: 'Short', hi: 'Long', by: [-.36, .50] }, { id: 'width', name: 'Width', lo: 'Narrow', hi: 'Wide', by: [-.18, .24] }, { id: 'body', name: 'Body height', lo: 'Slim', hi: 'Deep', by: [-.10, .14] },
      { id: 'ride', name: 'Height off the ground', lo: 'Low', hi: 'High', by: [-.06, .16] }, { id: 'edges', name: 'Edges', lo: 'Crisp', hi: 'Soft', by: [-1, 1], unit: '%' }] },
    { id: 'nose', name: 'Nose', note: 'Everything ahead of the windscreen.', list: [
      { id: 'noseLong', name: 'Nose length', lo: 'Short', hi: 'Long', by: [-.22, .36] }, { id: 'noseHigh', name: 'Nose height', lo: 'Low', hi: 'High', by: [-.12, .16] }, { id: 'bonnet', name: 'Bonnet height', lo: 'Low', hi: 'High', by: [-.08, .12] }, { id: 'bulge', name: 'Bonnet bulge', lo: 'Hollow', hi: 'Bulging', by: [-.04, .10] },
      { id: 'noseSlim', name: 'Nose from above', lo: 'Broad', hi: 'Pointed', by: [-.10, .22] }, { id: 'noseRound', name: 'Front corners', lo: 'Square', hi: 'Round', by: [-.08, .20] }, { id: 'noseLean', name: 'Front face', lo: 'Leans back', hi: 'Leans forward', by: [-.16, .16] }, { id: 'chin', name: 'Chin', lo: 'Deep', hi: 'Raised', by: [-.07, .12] }] },
    { id: 'cabin', name: 'Cabin', note: 'The roof and the windows give a car its character.', list: [
      { id: 'roof', name: 'Roof height', lo: 'Low', hi: 'Tall', by: [-.16, .26] }, { id: 'cabin', name: 'Cabin position', lo: 'Forward', hi: 'Back', by: [-.20, .26] }, { id: 'screen', name: 'Windscreen', lo: 'Upright', hi: 'Sloping', by: [-.30, .30] }, { id: 'back', name: 'Rear window', lo: 'Upright', hi: 'Sloping', by: [-.34, .42], open: false },
      { id: 'sill', name: 'Bottom of the windows', lo: 'Low', hi: 'High', by: [-.08, .11] }, { id: 'lean', name: 'Sides of the cabin', lo: 'Upright', hi: 'Leaning in', by: [-.14, .20], unit: '%' }, { id: 'arc', name: 'Roof line', lo: 'Flat', hi: 'Arched', by: [-.05, .09], open: false }] },
    { id: 'tail', name: 'Tail', note: 'What everyone you overtake will see.', list: [
      { id: 'tailLong', name: 'Tail length', lo: 'Short', hi: 'Long', by: [-.24, .40] }, { id: 'tailHigh', name: 'Tail height', lo: 'Low', hi: 'High', by: [-.12, .18] }, { id: 'lip', name: 'Lip on the edge', lo: 'None', hi: 'Ducktail', by: [-.03, .11] }, { id: 'tailSlim', name: 'Tail from above', lo: 'Broad', hi: 'Narrow', by: [-.10, .22] },
      { id: 'tailRound', name: 'Rear corners', lo: 'Square', hi: 'Round', by: [-.08, .20] }, { id: 'tailLean', name: 'Rear face', lo: 'Leans in', hi: 'Leans out', by: [-.16, .16] }, { id: 'rump', name: 'Bottom of the tail', lo: 'Deep', hi: 'Raised', by: [-.07, .14] }] },
    { id: 'sides', name: 'Sides', note: 'Curves that catch the light.', list: [
      { id: 'flareF', name: 'Front wing flare', lo: 'Flat', hi: 'Flared', by: [-.03, .13] }, { id: 'flareR', name: 'Rear wing flare', lo: 'Flat', hi: 'Flared', by: [-.03, .12] }, { id: 'crownF', name: 'Front wing top', lo: 'Flat', hi: 'Rounded up', by: [-.03, .09] }, { id: 'crownR', name: 'Rear wing top', lo: 'Flat', hi: 'Rounded up', by: [-.03, .10] },
      { id: 'waist', name: 'Waist', lo: 'Full', hi: 'Drawn in', by: [-.05, .11] }, { id: 'belly', name: 'Doors', lo: 'Hollow', hi: 'Rounded', by: [-.05, .07] }, { id: 'skirt', name: 'Bottom of the doors', lo: 'Deep', hi: 'Raised', by: [-.07, .10] }] },
    { id: 'wheels', name: 'Wheels', note: 'Large wheels make a body look lower and lighter.', list: [
      { id: 'wheelF', name: 'Front wheel size', lo: 'Small', hi: 'Large', by: [-.16, .26], unit: '%' }, { id: 'wheelR', name: 'Rear wheel size', lo: 'Small', hi: 'Large', by: [-.16, .26], unit: '%' }, { id: 'tyre', name: 'Tyre width', lo: 'Thin', hi: 'Fat', by: [-.30, .40], unit: '%' }, { id: 'arch', name: 'Gap over the wheels', lo: 'Tight', hi: 'Roomy', by: [-.05, .14], unit: '%' }, { id: 'stance', name: 'Wheels in or out', lo: 'Tucked in', hi: 'Pushed out', by: [-.05, .05] }] },
    { id: 'face', name: 'Lamps and grille', note: 'The eyes and the mouth. Small changes make a new face.', list: [
      { id: 'lampBig', name: 'Headlamp size', lo: 'Small', hi: 'Large', by: [-.40, .55], unit: '%', of: 'lamp' }, { id: 'lampTall', name: 'Headlamp shape', lo: 'Narrow slits', hi: 'Wide open', by: [-.40, .55], unit: '%', of: 'lamp' }, { id: 'lampHigh', name: 'Headlamp height', lo: 'Low', hi: 'High', by: [-.05, .06], of: 'lamp' }, { id: 'lampOut', name: 'Headlamp spacing', lo: 'Close', hi: 'Apart', by: [-.08, .06], of: 'lamp' },
      { id: 'grilleWide', name: 'Grille width', lo: 'Narrow', hi: 'Wide', by: [-.45, .40], unit: '%', of: 'grille' }, { id: 'grilleTall', name: 'Grille opening', lo: 'Thin', hi: 'Gaping', by: [-.50, .80], unit: '%', of: 'grille' }, { id: 'grilleHigh', name: 'Grille height', lo: 'Low', hi: 'High', by: [-.06, .06], of: 'grille' },
      { id: 'tailBig', name: 'Tail lamp size', lo: 'Small', hi: 'Large', by: [-.40, .55], unit: '%', of: 'tail' }, { id: 'tailTall', name: 'Tail lamp shape', lo: 'Thin', hi: 'Tall', by: [-.45, .70], unit: '%', of: 'tail' }, { id: 'tailUp', name: 'Tail lamp height', lo: 'Low', hi: 'High', by: [-.07, .04], of: 'tail' }, { id: 'tailOut', name: 'Tail lamp spacing', lo: 'Close', hi: 'Apart', by: [-.08, .06], of: 'tail' }] }];
  const ALL = PARTS.flatMap(p => p.list), BY = Object.fromEntries(ALL.map(c => [c.id, c])), MOST = 60;      // MOST: pulls by hand in one design
  /* what a control is turned to, in metres or as a share. k: how large the car is beside a middling one */
  const amount = (id, v, k = 1) => { const c = BY[id], t = clamp(v || 0, -100, 100) / 100, [a, b] = c.by; return (t < 0 ? -t * a : t * b) * (c.unit ? 1 : k); };

  /* ---- what has to be known of a car ---- */
  const raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }, points = q => Float32Array.from(new Int16Array(raw(q.p)), x => x / 5000);
  /* How far the body reaches along axis c, over a grid of the axes a and b. way: 1 for the farthest, -1 for the nearest. Gaps are filled from their neighbours, and blur evens it out.
     steep: no slope above this, and a surface without any kink in it. What slides over the body follows such a map, or the grid would show in the sheet */
  function relief(shells, a, b, c, A, B, h, way, blur, steep) {
    const w = ceil((A[1] - A[0]) / h) + 1, n = ceil((B[1] - B[0]) / h) + 1; let M = new Float32Array(w * n).fill(NaN);
    for (const { P, I } of shells) for (let t = 0; t < I.length; t += 3) {
      const i = I[t] * 3, j = I[t + 1] * 3, k = I[t + 2] * 3, x0 = P[i + a], x1 = P[j + a], x2 = P[k + a], y0 = P[i + b], y1 = P[j + b], y2 = P[k + b], det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2); if (abs(det) < 1e-10) continue;
      for (let u = max(0, ceil((min(x0, x1, x2) - A[0]) / h)); u <= min(w - 1, floor((max(x0, x1, x2) - A[0]) / h)); u++) for (let v = max(0, ceil((min(y0, y1, y2) - B[0]) / h)); v <= min(n - 1, floor((max(y0, y1, y2) - B[0]) / h)); v++) {
        const x = A[0] + u * h, y = B[0] + v * h, l = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / det, m = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / det; if (l < -.001 || m < -.001 || l + m > 1.001) continue; const z = l * P[i + c] + m * P[j + c] + (1 - l - m) * P[k + c], o = v * w + u; if (!(z * way <= M[o] * way)) M[o] = z;
      }
    }
    const round = (o, f) => { const u = o % w; if (u) f(o - 1); if (u < w - 1) f(o + 1); if (o >= w) f(o - w); if (o < w * n - w) f(o + w); };
    for (let pass = 0; pass < w + n; pass++) { let left = false; const N = M.slice(); for (let o = 0; o < M.length; o++) if (Number.isNaN(M[o])) { let s = 0, k = 0; round(o, q => { if (!Number.isNaN(M[q])) { s += M[q]; k++; } }); if (k) N[o] = s / k; else left = true; } M = N; if (!left) break; }
    if (steep) for (let pass = 0; pass < w + n; pass++) { let still = true; for (let o = 0; o < M.length; o++) round(o, q => { const z = M[q] - way * steep * h; if (z * way > M[o] * way + 1e-6) { M[o] = z; still = false; } }); if (still) break; }
    for (let pass = 0; pass < blur; pass++) { const N = M.slice(); for (let o = 0; o < M.length; o++) { let s = M[o] * 2, k = 2; round(o, q => { s += M[q]; k++; }); N[o] = s / k; } M = N; }
    if (steep) return (u, v) => {
      const x = clamp((u - A[0]) / h, 0, w - 1), y = clamp((v - B[0]) / h, 0, n - 1), i = Math.round(x), j = Math.round(y), p = x - i, q = y - j, X = [(.5 - p) ** 2 / 2, .75 - p * p, (.5 + p) ** 2 / 2], Y = [(.5 - q) ** 2 / 2, .75 - q * q, (.5 + q) ** 2 / 2]; let s = 0;
      for (let k = -1; k < 2; k++) for (let l = -1; l < 2; l++) s += X[l + 1] * Y[k + 1] * M[clamp(j + k, 0, n - 1) * w + clamp(i + l, 0, w - 1)]; return s;
    };
    return (u, v) => { const x = clamp((u - A[0]) / h, 0, w - 1.001), y = clamp((v - B[0]) / h, 0, n - 1.001), i = floor(x), j = floor(y), fx = x - i, o = j * w + i; return lerp(lerp(M[o], M[o + 1], fx), lerp(M[o + w], M[o + w + 1], fx), y - j); };
  }
  const known = new Map();
  function look(id) {
    const had = known.get(id); if (had) return had; const s = CARS.find(c => c.id === id), D = root.CarData && root.CarData[id]; if (!s || !D) throw new Error(`no car ${id} to start from`);
    const shell = { P: points(D), I: new Uint16Array(raw(D.i)) }, panes = D.pane ? { P: points(D.pane), I: new Uint16Array(raw(D.pane.i)), k: new Uint8Array(raw(D.pane.k)) } : null, shells = panes ? [shell, panes] : [shell], P = shell.P, V = D.view, L = D.L;
    let HW = 0, top = 0; for (let i = 0; i < P.length; i += 3) { HW = max(HW, P[i + 1]); top = max(top, P[i + 2]); } const open = !!D.open, roof = open ? V.roof : top;
    const up = relief(shells, 0, 1, 2, [0, L], [0, HW * .9], .03, 1, 2), along = f => { const a = Float32Array.from({ length: 101 }, (_, i) => f(i / 100 * L)); return d => { const x = clamp(d / L * 100, 0, 99.99), i = floor(x); return lerp(a[i], a[i + 1], x - i); }; }, line = along(d => up(d, HW * .2)), crest = along(d => max(...[.3, .4, .5, .6, .7, .8].map(u => up(d, HW * u))));      // how high the body is along its middle, and along the tops of its wings
    const belt = V.deck - .02; let end = V.top; while (end < L - .06 && line(end) > belt + (roof - belt) * .3) end += .02;
    /* the lamps and the grille, as boxes seen from the front or from behind: middle and half size, and how far along the car they reach */
    const box = (list, half) => { if (!list.length) return null; const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of list) for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], p[k]); hi[k] = max(hi[k], p[k]); } return { y: (lo[1] + hi[1]) / 2, z: (lo[2] + hi[2]) / 2, a: (hi[1] - lo[1]) / 2 + half, b: (hi[2] - lo[2]) / 2 + half, d0: lo[0], d1: hi[0] }; };
    const of = (q, k, kinds) => { const o = []; if (q) for (let i = 0; i < k.length; i++) if (kinds.includes(k[i])) o.push([q[i * 3], q[i * 3 + 1], q[i * 3 + 2]]); return o; }, trimP = points(D.trim), trimK = new Uint8Array(raw(D.trim.k)), pane = k => panes ? of(panes.P, panes.k, [k]) : [];
    const ball = (D.round || []).flatMap(([d, y, z, , , , r]) => [[d, y - r, z - r], [d + .05, y + r, z + r]]), lamp = box(pane(1), .006) || box(ball, .02) || box(of(trimP, trimK, [3, 4]).filter(p => p[0] < L * .3), .03), tail = box(pane(2), .006) || box(of(trimP, trimK, [7]).filter(p => p[0] > L * .7), .015);
    let grille = null, most = 0; for (const a of D.art) if (a.v === 'f' && a.kind === 0 && a.col === '#040505') { const y = a.P.filter((_, i) => i % 2 === 0), z = a.P.filter((_, i) => i % 2), y0 = min(...y) / 1000, y1 = max(...y) / 1000, z0 = min(...z) / 1000, z1 = max(...z) / 1000, size = (y1 - max(y0, 0)) * (z1 - z0); if (y1 > 0 && size > most) { most = size; grille = { y: (y0 + y1) / 2, z: (z0 + z1) / 2, a: (y1 - y0) / 2 + .01, b: (z1 - z0) / 2 + .01, d0: 0, d1: .25 }; } }
    const seen = { s, D, L, HW, roof, belt, end, line, crest, open, lamp, tail, grille, shell, k: clamp(L / 4.4, .68, 1.08), dF: D.over, dR: D.over + s.wheelbase, RF: D.arch[0], RR: D.arch[1], HF: s.tyre.F.R, HR: s.tyre.Rr.R, cowl: V.base, top: V.top, floor: D.floor, front: relief([shell, ...(panes ? [panes] : [])], 1, 2, 0, [0, HW], [.1, roof], .025, -1, 10), rear: relief([shell, ...(panes ? [panes] : [])], 1, 2, 0, [0, HW], [.1, roof], .025, 1, 10) };
    for (const [k, way] of [['overF', -1], ['overR', 1]]) seen[k] = relief(shells, 1, 2, 0, [0, HW], [.1, roof], .025, way, 10, 1.5);
    seen.high = up; known.set(id, seen); return seen;
  }

  /* ---- how a point moves ---- */
  const hermite = (x, x0, x1, y0, y1, m0, m1) => { const h = x1 - x0, t = (x - x0) / h; if (t < 0) return y0 + (x - x0) * m0; if (t > 1) return y1 + (x - x1) * m1; const u = t * t, v = u * t; return (2 * v - 3 * u + 1) * y0 + (v - 2 * u + t) * h * m0 + (3 * u - 2 * v) * y1 + (v - u) * h * m1; };
  /* warp(design): { at(d, y, z, out) writes where a point goes, and the new axles and wheels } */
  function warp(design) {
    const C = look(design.of), { L, HW, roof, belt, end, line, crest, dF, dR, RF, RR, HF, HR, cowl, top, floor: low, k: size } = C, p = design.p, g = id => amount(id, p[id], size), pulls = design.pulls || [];
    const tF = 1 + g('wheelF'), tR = 1 + g('wheelR'), gap = 1 + g('arch'), kF = tF * gap, kR = tR * gap, ride = g('ride'), liftF = HF * (tF - 1) + ride, liftR = HR * (tR - 1) + ride;      // the car stands on its wheels, so larger ones lift it
    const over = dF + g('noseLong'), base = C.s.wheelbase + g('wheelbase'), rest = L - dR + g('tailLong'), zF = min(1.12 * RF, dF * .8), zR = min(1.12 * RR, (L - dR) * .8), a1 = dF - zF, a2 = dF + zF, b1 = dR - zR, b2 = dR + zR, axR = over + base, L1 = axR + rest;
    const nA = max(.05, over - zF * kF), nM = (axR - zR * kR) - (over + zF * kF), nB = max(.05, rest - zR * kR), sA = nA / a1, sB = nB / (L - b2);
    const along = d => d < a1 ? hermite(d, 0, a1, over - zF * kF - nA, over - zF * kF, sA, min(kF, 2.5 * sA)) : d <= a2 ? over + (d - dF) * kF : d < b1 ? hermite(d, a2, b1, over + zF * kF, over + zF * kF + nM, kF, kR) : d <= b2 ? axR + (d - dR) * kR : hermite(d, b2, L, axR + zR * kR, axR + zR * kR + nB, min(kR, 2.5 * sB), sB);
    const body = g('body'), noseHigh = g('noseHigh'), bonnet = g('bonnet'), bulge = g('bulge'), noseSlim = g('noseSlim'), noseRound = g('noseRound'), noseLean = g('noseLean'), chin = g('chin'), roofUp = g('roof'), shift = g('cabin'), screen = g('screen'), back = C.open ? 0 : g('back'), sill = g('sill'), lean = g('lean'), arc = C.open ? 0 : g('arc');
    const tailHigh = g('tailHigh'), lip = g('lip'), tailSlim = g('tailSlim'), tailRound = g('tailRound'), tailLean = g('tailLean'), rump = g('rump'), wide = g('width') / 2, flareF = g('flareF'), flareR = g('flareR'), crownF = g('crownF'), crownR = g('crownR'), waist = g('waist'), belly = g('belly'), skirt = g('skirt');
    const topF = HF + RF * 1.02, topR = HR + RR * 1.02, mid = (dF + dR) / 2, cab = (top + end) / 2, roofK = max(roofUp, -.62 * (roof - belt)), tip = min(end, L - .42), rearCab = max(top + .05, min(end, L - .1));
    const spots = []; for (const [n, b, front, s, t, u, o] of [['lamp', C.lamp, true, 'lampBig', 'lampTall', 'lampHigh', 'lampOut'], ['grille', C.grille, true, '', 'grilleTall', 'grilleHigh', ''], ['tail', C.tail, false, 'tailBig', 'tailTall', 'tailUp', 'tailOut']]) if (b) {
      const big = s ? g(s) : 0, fit = (k, half, far) => 1 + clamp(k - 1, -far / half, far / half), q = { ...b, front, sy: fit(n === 'grille' ? 1 + g('grilleWide') : 1 + big, b.a, .16), sz: fit((1 + big) * (1 + g(t)), b.b, n === 'grille' && b.y > .1 ? .025 : .055), up: g(u), out: o ? g(o) : 0, far: front ? min(a1 + .1, b.d1 + .06) : max(b2 - .1, b.d0 - .06), F: front ? C.overF : C.overR }; if (q.sy !== 1 || q.sz !== 1 || q.up || q.out) spots.push(q);
    }
    const eye = C.lamp && { ...C.lamp, far: C.lamp.d1 };
    const hand = pulls.map(q => ({ d: q.at[0], y: q.at[1], z: q.at[2], a: q.by[0], b: q.by[1], c: q.by[2], r: q.r }));
    const corner = bend(C, design.corners || {}), B = [0, 0, 0], room = (d, H, R) => clamp(min(C.high(d, HW * .1), C.high(d, HW * .5)) - H - R * 1.03 - .02, .03, .13), roomF = room(dF, HF, RF), roomR = room(dR, HR, RR), K = corner ? cage(C).corners : null, free = (n, d, H, R) => clamp(hypot(K[n][0] - d, K[n][2] - H) / R, 1.2, 1.9), farF = K ? free('b0', dF, HF, RF) : 0, farR = K ? free('b3', dR, HR, RR) : 0;      // farF, farR: how far round a wheel the sheet is held back, in radii. On a short nose or tail that ends at the bumper, which has to go along with its corner
    function at(d, y0, z, out) {
      const e = y0 < 0 ? -1 : 1, y = y0 * e, u = y / HW, qF = abs(d - dF) / RF, qR = abs(d - dR) / RR, wF = 1 - ss(1.06, 1.7, qF), wR = 1 - ss(1.06, 1.7, qR);
      let D = along(d), Y = y, Z = z + lerp(liftF, liftR, clamp((d - dF) / (dR - dF), -.35, 1.35));
      /* the part of the body above the wheel openings, which the bonnet, tail and waist line move. foot: where it starts, head: where it is up with them */
      const edge = ss(.34, .70, u), head = max(low + .3, min(C.high(clamp(d, .24, L - .16), min(y, HW * .84)) - .015, belt)), foot = min(head - .08, lerp(lerp(max(low + .1, topF - .24), topF, wF * edge), topR, wR * edge)), under = 1 - ramp(low - .04, .44, z);
      let U = ss(foot, head, z); if (eye && d < eye.far + .2) { const m = hypot(max(0, abs(y - eye.y) - eye.a), max(0, abs(z - eye.z) - eye.b)); if (m < .2) U = lerp(U, 1, (1 - ss(0, .2, m)) * (1 - ss(eye.far - .05, eye.far + .2, d)) * (1 - wF * (1 - ss(topF - .04, topF + .04, z)))); }      // a headlamp keeps its form and goes up with the bonnet
      const nose = d < dF ? 1 - max(d, 0) / dF : 0, rear = d > dR ? (min(d, L) - dR) / (L - dR) : 0, hood = 1 - ss(cowl - .05, cowl + .5, d), deck = ss(rearCab - .25, L - .12, d);
      let up = body + noseHigh * (1 - ss(0, cowl * .75, d)) + bonnet * hood * ss(-.1, cowl * .3, d) + tailHigh * deck;
      if (crownF) up += crownF * bell((d - dF) / (RF * 1.5)) * ss(.38, .78, u); if (crownR) up += crownR * bell((d - dR) / (RR * 1.6)) * ss(.38, .78, u);
      if (bulge) up += bulge * hood * ss(.05, cowl * .35, d) * (1 - ss(0, .60, u)); if (lip) up += lip * ss(L - .36, L - .04, d);
      const most = .6 * (head - foot); if (up < 0) up = -most * (1 - exp(up / most)); Z += up * U;
      /* the wheel openings stay round and grow with the wheels */
      if (wF && kF !== 1) Z += (kF - 1) * wF * edge * (z < topF ? z - HF : (topF - HF) * (1 - ramp(belt, roof, z))); if (wR && kR !== 1) Z += (kR - 1) * wR * edge * (z < topR ? z - HR : (topR - HR) * (1 - ramp(belt, roof, z)));
      if (under) Z += under * (chin * (1 - ss(a1 * .7, a1 + .08, d)) + skirt * (1 - wF) * (1 - wR) * ss(dF, dF + .1, d) * (1 - ss(dR - .1, dR, d)) + rump * ss(b2 - .08, b2 + (L - b2) * .3, d));
      /* the cabin */
      const r = ramp(belt, roof, z); if (r) { Z += roofK * r; if (arc) Z += arc * r * (1 - 1.6 * min(1, ((d - cab) / (end - top) * 1.6) ** 2)); D += screen * r * (1 - ss(top, top + max(.3, (end - top) * .75), d)); if (back) D += back * r * ss(top + .05, tip, d); if (lean) Y *= 1 - lean * r; }
      if (sill && d > cowl - .5) Z += sill * (z < belt ? U : 1 - r) * ss(cowl - .5, cowl + .1, d) * (1 - ss(tip, tip + .4, d));
      if (shift) D += shift * ss(foot - .10, belt, z) * ss(.1, cowl - .05, d) * (1 - ss(rearCab - .1, L - .02, d) * .96);
      /* seen from above */
      let side = wide; if (nose) { side -= noseSlim * nose ** 1.7; if (noseRound) D += noseRound * u * u * u * (1 - ss(0, a1 + .1, d)); if (noseLean) D -= noseLean * clamp((z - .5) / .35, -1, 1) * (1 - ss(0, a1, d)); }
      if (rear) { side -= tailSlim * rear ** 1.7; if (tailRound) D -= tailRound * u * u * u * ss(b2 - .1, L, d); if (tailLean) D += tailLean * clamp((z - .6) / .35, -1, 1) * ss(b2, L, d); }
      if (waist) side -= waist * bell((d - mid) / (.36 * (dR - dF))) * (1 - r); if (belly) { const h = (z - .58) / .36; if (h > -1 && h < 1) side += belly * (1 - h * h) * ss(a2 - .1, a2 + .5, d) * (1 - ss(b1 - .5, b1 + .1, d)); } Y += side * u;
      if (flareF && u > .5) { const q = hypot(d - dF, z - HF) / RF; Y += flareF * (q < 1.08 ? 1 : bell((q - 1.08) / .42)) * ss(.55, .88, u) * ss(-.1, .12, z - .12); } if (flareR && u > .5) { const q = hypot(d - dR, z - HR) / RR; Y += flareR * (q < 1.08 ? 1 : bell((q - 1.08) / .46)) * ss(.55, .88, u) * ss(-.1, .12, z - .12); }
      /* lamps and grille slide over the body: what moves up or out also goes back or forth as the surface does there */
      for (const q of spots) {
        const away = q.front ? 1 - ss(q.far, q.far + .22, d) : ss(q.far - .22, q.far, d); if (!away) continue; const dy = y - q.y, dz = z - q.z, m = hypot(max(0, abs(dy) - q.a), max(0, abs(dz) - q.b)), w = away * (1 - ss(0, .22, m)); if (!w) continue;
        const my = w * (clamp(dy, -q.a, q.a) * (q.sy - 1) + q.out) * (1 - ss(.86, 1.02, u) * .85) * ss(0, .05, q.y > .05 ? y : 1), mz = w * (clamp(dz, -q.b, q.b) * (q.sz - 1) + q.up); Y += my; Z += mz; D += .05 * tanh((q.F(y + my, z + mz) - q.F(y, z)) / .05) * (1 - ss(.80, 1, u));
      }
      for (const q of hand) { const a = d - q.d, b = y - q.y, c = z - q.z, l = (a * a + b * b + c * c) / (q.r * q.r); if (l < 1) { const w = (1 - l) * (1 - l); D += q.a * w; Y += q.b * w * ss(0, q.r * .8, y); Z += q.c * w; } const m = y + q.y; if (m < q.r) { const l = (a * a + m * m + c * c) / (q.r * q.r); if (l < 1) { const w = (1 - l) * (1 - l); D += q.a * w * ss(0, .1, q.y); Z += q.c * w * ss(0, .1, q.y); } } }
      if (corner) {
        /* the wheel openings stay where the wheels are. The bonnet and the wings above them are free to go, except down into the wheels */
        corner(d, z, B); const q0 = hypot(d - dF, z - HF) / RF, q1 = hypot(d - dR, z - HR) / RR, a0 = 1 - ss(HF + RF * 1.03, HF + RF * 1.03 + roomF, z), a1 = 1 - ss(HR + RR * 1.03, HR + RR * 1.03 + roomR, z), far0 = d < dF ? farF : 1.9, far1 = d > dR ? farR : 1.9, near0 = 1 - ss(1.05, min(1.5, far0), q0), near1 = 1 - ss(1.05, min(1.5, far1), q1), down = B[2] < 0;
        D += B[0] * (1 - min(1, (1 - ss(1.05, far0, q0)) * a0 + (1 - ss(1.05, far1, q1)) * a1)); Y *= 1 + B[1]; Z += B[2] * (1 - min(1, near0 * (down ? 1 : a0) + near1 * (down ? 1 : a1)));
      }
      if (Y < 0 || y < 1e-4) Y = 0; out[0] = D; out[1] = Y * e; out[2] = Z; return out;
    }
    const out1 = Math.max(0, flareF) * .85, out2 = Math.max(0, flareR) * .85;
    return { at, C, over, wheelbase: base, L: L1, soft: g('edges'), tF, tR, tW: 1 + g('tyre'), liftF, liftR, trackF: C.s.trackF + wide * 2 + out1 * 2 + g('stance') * 2, trackR: C.s.trackR + wide * 2 + out2 * 2 + g('stance') * 2 };
  }

  /* ---- the figures of the car ----
     Measured on the new shape: length, width, height and how much sheet metal it takes. About a third of a car's weight is in its body, and that part grows with the sheet. The air sees a larger or smaller front. */
  const measure = (P, I, W) => { const Q = new Float32Array(P.length), o = [0, 0, 0], lo = [9, 9, 9], hi = [-9, -9, -9]; let area = 0, high = 0; for (let i = 0; i < P.length; i += 3) { if (W) W.at(P[i], P[i + 1], P[i + 2], o); else { o[0] = P[i]; o[1] = P[i + 1]; o[2] = P[i + 2]; } for (let k = 0; k < 3; k++) { Q[i + k] = o[k]; lo[k] = min(lo[k], o[k]); hi[k] = max(hi[k], o[k]); } }
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x = Q[b] - Q[a], y = Q[b + 1] - Q[a + 1], z = Q[b + 2] - Q[a + 2], u = Q[c] - Q[a], v = Q[c + 1] - Q[a + 1], w = Q[c + 2] - Q[a + 2], s = hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2; area += s; high += s * (Q[a + 2] + Q[b + 2] + Q[c + 2]) / 3; } return { lo, hi, area, high: high / area }; };
  function spec(design) {
    const W = warp(design), { C } = W, s = C.s, { P, I } = C.shell; if (!C.size) C.size = measure(P, I, null); const was = C.size, now = measure(P, I, W), span = (m, k) => m.hi[k] - m.lo[k];
    const len = s.len + span(now, 0) - span(was, 0), wid = s.wid + 2 * (now.hi[1] - was.hi[1]), roof = C.open ? W.at(C.top, 0, C.roof, [0, 0, 0])[2] - C.roof : now.hi[2] - was.hi[2], hgt = s.hgt + roof, mass = s.mass + (s.mass - 80) * .35 * (now.area / was.area - 1), lift = (W.liftF + W.liftR) / 2, cg = s.cg + lift + .45 * (now.high - was.high - lift);
    const tyre = (t, k) => ({ w: t.w * W.tW, R: t.R * k, rim: t.rim * k }), heavy = ((W.tF + W.tR) / 2) ** 2 * W.tW;
    return { ...s, id: design.id, name: design.name, design, rest: s, warp: W, mass, wheelbase: W.wheelbase, trackF: W.trackF, trackR: W.trackR, cg, len, wid, hgt, CdA: s.CdA * wid * hgt / (s.wid * s.hgt), tyre: { ...s.tyre, F: tyre(s.tyre.F, W.tF), Rr: tyre(s.tyre.Rr, W.tR) }, wheelI: s.wheelI * ((W.tF + W.tR) / 2) ** 4 * W.tW, unsprung: s.unsprung * (.5 + .5 * heavy) };
  }

  /* seconds from a stop to 100 km/h, driven by the physics on a flat road with the gas down. NaN: it never gets there */
  function sprint(s) {
    const Phys = root.Phys || require('./physics.js'), c = new Phys.Car(s, (x, y, i, o) => { o.z = o.nx = o.ny = o.surf = o.h = 0; o.nz = o.mu = 1; o.crr = .012; o.rib = o.hole = false; return o; }); c.reset(0, 0, 0); for (let i = 0; i < 600; i++) c.step(.001);
    c.in.throttle = c.in.brake = 1; for (let i = 0; i < 1500; i++) c.step(.001); c.in.brake = 0; for (let i = 1; i < 40000; i++) { c.step(.001); if (c.v[0] > 100 / 3.6) return i / 1000; } return NaN;
  }

  /* ---- crisp and soft edges ----
     For every corner of the shell: how the sheet within a hand's width of it lies, on the whole. On a flat or gently curved panel that is where the corner is, and at an edge it is further in. Going there rounds the edge off, and going the other way sharpens it. */
  const REACH = .13, cell = (d, y, z, h) => floor(d / h) * 4099 + floor(y / h) * 131 + floor(z / h), softs = new Map();
  function softness(id) {
    const had = softs.get(id); if (had) return had; const { shell, D } = look(id), norms = q => Float32Array.from(new Int8Array(raw(q.n)), x => x / 127), skins = [{ P: shell.P, I: shell.I }]; if (D.pane) skins.push({ P: points(D.pane), I: new Uint16Array(raw(D.pane.i)) });
    const grid = new Map(), put = (x, y, z, nx, ny, nz, a) => { const k = cell(x, y, z, REACH), c = grid.get(k); if (c) c.push(x, y, z, nx, ny, nz, a); else grid.set(k, [x, y, z, nx, ny, nz, a]); };
    for (const { P, I } of skins) for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[c + k] - P[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n); if (l < 1e-9) continue; for (let k = 0; k < 3; k++) n[k] /= l;
      const m = min(24, max(1, ceil(max(hypot(...u), hypot(...v), hypot(...u.map((x, k) => x - v[k]))) / .03))), area = l / 2 / (m * m); for (let i = 0; i < m; i++) for (let j = 0; j < m - i; j++) for (const s of j < m - i - 1 ? [1 / 3, 2 / 3] : [1 / 3]) { const f = (i + s) / m, g = (j + s) / m, q = [0, 1, 2].map(k => P[a + k] + u[k] * f + v[k] * g); put(q[0], q[1], q[2], n[0], n[1], n[2], area); if (q[1] < REACH) put(q[0], -q[1], q[2], n[0], -n[1], n[2], area); }
    }
    const w0 = new Int8Array(raw(D.w)), join = (a, b) => { const o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; }, rim = i => i * 3 < w0.length && w0[i * 3] > 0, P = skins.map(q => q.P).reduce(join), N = D.pane ? join(norms(D), norms(D.pane)) : norms(D), count = P.length / 3, move = new Float32Array(count * 3), face = new Float32Array(count * 3), near = new Map();      // rim: the cut edge of a window, which faces sideways
    for (let i = 0; i < count; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], cut = rim(i), nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2]; let s = 0, gx = 0, gy = 0, gz = 0, a = 0, b = 0, c = 0; const turn = [0, 0, 0];
      for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const g = grid.get(cell(x + p * REACH, y + q * REACH, z + r * REACH, REACH)); if (g) for (let k = 0; k < g.length; k += 7) { const dx = g[k] - x, dy = g[k + 1] - y, dz = g[k + 2] - z, l = (dx * dx + dy * dy + dz * dz) / (REACH * REACH); if (l > 1 || !cut && g[k + 3] * nx + g[k + 4] * ny + g[k + 5] * nz < -.1) continue; const w = (1 - l) * g[k + 6]; s += w; gx += w * dx; gy += w * dy; gz += w * dz; a += w * g[k + 3]; b += w * g[k + 4]; c += w * g[k + 5]; } }
      if (s) { const l = hypot(a, b, c) || 1; turn[0] = a / l; turn[1] = b / l; turn[2] = c / l; const go = clamp((gx * turn[0] + gy * turn[1] + gz * turn[2]) / s, -.035, .035); move[i * 3] = turn[0] * go; move[i * 3 + 1] = y < 1e-4 ? 0 : turn[1] * go; move[i * 3 + 2] = turn[2] * go; } for (let k = 0; k < 3; k++) face[i * 3 + k] = turn[k]; const k = cell(x, y, z, .07), o = near.get(k); if (o) o.push(i); else near.set(k, [i]);
    }
    /* what goes for any point near the shell, from the corners round it: how far to go in out[0 to 2], and which way the sheet faces in out[3 to 5] */
    const of = (x, y0, z, out) => { const e = y0 < 0 ? -1 : 1, y = y0 * e; let s = 0; out.fill(0); for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const g = near.get(cell(x + p * .07, y + q * .07, z + r * .07, .07)); if (g) for (const i of g) { const l = (P[i * 3] - x) ** 2 + (P[i * 3 + 1] - y) ** 2 + (P[i * 3 + 2] - z) ** 2; if (l > .0049) continue; const w = (1 - l / .0049) ** 2 / (l + 1e-7); s += w; for (let k = 0; k < 3; k++) { out[k] += w * move[i * 3 + k]; out[k + 3] += w * face[i * 3 + k]; } } } if (s) for (let k = 0; k < 6; k++) out[k] /= s; out[1] *= e; out[4] *= e; return out; };
    softs.set(id, of); return of;
  }

  /* ---- moving a model ----
     Remembers where all points of a model are when it has the shape of the car it started from (take), and puts them where a design has them (move). nose and cg: how far ahead of the centre of gravity the nose is, and how high that is, in the car it started from. In the model x is forward, y left and z up from there */
  const E = .004;
  function home(id, nose, cg) {
    const sets = [], things = []; let W = null, nose1 = nose, cg1 = cg; const o = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], point = q => { if (!W) return q.slice(); W.at(nose - q[0], q[1], q[2] + cg, o); return [nose1 - o[0], o[1], o[2] - cg1]; };
    const add = g => { const p = g.attributes.position, n = g.attributes.normal; if (sets.some(s => s.p === p)) return; sets.push({ g, p, n: n || null, P: Float32Array.from(p.array), N: n ? Float32Array.from(n.array) : null, S: null }); };
    return {
      point, fellow: () => home(id, nose, cg),
      take(group, still, loose = []) { const own = o => o.position.lengthSq() === 0 && o.quaternion.w === 1 && o.scale.x === 1; const walk = g => { for (const q of g.children) { if (still.has(q)) continue; if (!own(q)) things.push({ o: q, p: [q.position.x, q.position.y, q.position.z] }); else if (q.geometry) add(q.geometry); else walk(q); } }; walk(group); for (const g of loose) add(g); },
      /* quick: not exact, for while something is dragged on a slow machine. Only what belongs to lead, the body's own sheet, gets its shading right */
      move(warp, cgNew, lead) {
        W = warp; cg1 = cgNew; nose1 = warp.wheelbase * (1 - warp.C.s.front) + warp.over; const soft = warp.soft, f = soft ? softness(id) : null;
        for (const s of sets) {
          const { P, N, p, n } = s, A = p.array, B = n ? n.array : null; if (f && !s.S) { const S = new Float32Array(P.length * 2), q = [0, 0, 0, 0, 0, 0]; for (let i = 0, k = 0; i < P.length; i += 3, k += 6) { f(nose - P[i], P[i + 1], P[i + 2] + cg, q); for (let j = 0; j < 6; j++) S[k + j] = q[j]; } s.S = S; }
          const { S } = s; for (let i = 0; i < P.length; i += 3) {
            let d = nose - P[i], y = P[i + 1], z = P[i + 2] + cg, nd = 0, ny = 0, nz = 0; if (N) { nd = -N[i]; ny = N[i + 1]; nz = N[i + 2]; }
            if (soft && S) { const k = i * 2, go = soft > 0 ? soft : soft * .55, tip = soft * (soft > 0 ? .85 : .6); d += S[k] * go; y += S[k + 1] * go; z += S[k + 2] * go; if (nd * S[k + 3] + ny * S[k + 4] + nz * S[k + 5] > .2) { nd += (S[k + 3] - nd) * tip; ny += (S[k + 4] - ny) * tip; nz += (S[k + 5] - nz) * tip; } }
            W.at(d, y, z, o); A[i] = nose1 - o[0]; A[i + 1] = o[1]; A[i + 2] = o[2] - cg1; if (!B || lead && s.g !== lead) continue;
            /* the surface turns as its neighbourhood is stretched */
            const e = y < 0 ? -E : E; W.at(d + E, y, z, a); W.at(d, y + e, z, b); W.at(d, y, z + E, c); const s1 = e < 0 ? -1 : 1, a0 = a[0] - o[0], a1 = a[1] - o[1], a2 = a[2] - o[2], b0 = (b[0] - o[0]) * s1, b1 = (b[1] - o[1]) * s1, b2 = (b[2] - o[2]) * s1, c0 = c[0] - o[0], c1 = c[1] - o[1], c2 = c[2] - o[2];
            const x0 = nd * (b1 * c2 - b2 * c1) + ny * (c1 * a2 - c2 * a1) + nz * (a1 * b2 - a2 * b1), x1 = nd * (b2 * c0 - b0 * c2) + ny * (c2 * a0 - c0 * a2) + nz * (a2 * b0 - a0 * b2), x2 = nd * (b0 * c1 - b1 * c0) + ny * (c0 * a1 - c1 * a0) + nz * (a0 * b1 - a1 * b0), l = hypot(x0, x1, x2) || 1; B[i] = -x0 / l; B[i + 1] = x1 / l; B[i + 2] = x2 / l;
          }
          p.needsUpdate = true; if (n) n.needsUpdate = true; s.g.boundingSphere = s.g.boundingBox = null;
        }
        for (const t of things) t.o.position.set(...point(t.p));
      }
    };
  }

  /* ---- ready-made ideas, to start from ---- */
  const IDEAS = [
    { name: 'Low and wide', front: true, p: { roof: -45, ride: -60, width: 60, body: -35, flareF: 30, flareR: 40, wheelF: 25, wheelR: 30, tyre: 45, stance: 60 } },
    { name: 'Long bonnet', p: { wheelbase: 45, noseLong: 30, cabin: 75, roof: -25, screen: 30, tailLong: -35, bonnet: 15, waist: 30, flareR: 25, wheelF: 15, wheelR: 20 } },
    { name: 'Chopped', p: { roof: -85, sill: 30, lean: 35, body: 20, ride: -50, wheelF: 20, wheelR: 35, tyre: 30 } },
    { name: 'Little round one', more: 1.7, p: { wheelbase: -70, noseLong: -40, tailLong: -50, roof: 45, arc: 80, noseRound: 70, tailRound: 70, edges: 80, belly: 60, lampBig: 50, noseHigh: 30, wheelF: -15, wheelR: -15 } },
    { name: 'Wedge', p: { noseHigh: -85, bonnet: -40, tailHigh: 60, lip: 45, screen: 75, roof: -40, cabin: -25, edges: -60, noseSlim: 25, ride: -40 } },
    { name: 'Hot rod', p: { wheelF: -35, wheelR: 90, tyre: 70, roof: -55, flareR: 90, crownR: 70, waist: 55, bulge: 90, ride: -20, tailLong: -25, noseLong: 20 } },
    { name: 'High rider', p: { ride: 100, wheelF: 75, wheelR: 75, tyre: 50, chin: 80, rump: 80, skirt: 50, flareF: 45, flareR: 45, arch: 50, roof: 20, body: 20 } },
    { name: 'Streamliner', p: { tailLong: 90, tailSlim: 80, tailHigh: -30, back: 85, noseSlim: 50, noseRound: 60, roof: -20, arc: 40, edges: 60, arch: -60, skirt: -50, wheelbase: 15 } }];
  /* ---- the corners of the body ----
     Seen from the side a car is a handful of flat panels that meet at corners. When a corner is moved, each panel it belongs to is stretched evenly between its own corners, so straight edges stay straight, flat panels stay flat,
     and nothing beyond the next corners moves. A corner goes right across the car, and how far out it is scales the width there. corners: id, and where each is on the car as it was: [d, y, z]. panels: the corners round each, in order.
     grid: which corners move each place of a fine grid over the side of the car, and by what share. Between the places it is read smoothly, which gives the creases the small radius that bent sheet has */
  const STEP = .03, NAMES = { b0: 'Front bumper, bottom', b1: 'Sill, front', b2: 'Sill, rear', b3: 'Rear bumper, bottom', m0: 'Nose', m1: 'Door, front', m2: 'Door, rear', m3: 'Tail', u0: 'Front of the bonnet', u1: 'Foot of the windscreen', u2: 'Foot of the rear window', u3: 'Edge of the boot', r1: 'Roof, front', r2: 'Roof, rear' };
  function cage(C) {
    if (C.cage) return C.cage; const { L, HW, belt, dF, dR, RF, RR } = C, P = C.shell.P, side = (d, z) => { let m = 0; for (let i = 0; i < P.length; i += 3) if (abs(P[i] - d) < .09 && abs(P[i + 2] - z) < .06) m = max(m, P[i + 1]); return m || HW * .9; };
    const y = HW * .74, low = C.floor + .05, zF = C.high(.12, y), zR = C.high(L - .12, y), hatch = L - C.end < .45, q = {}; let r2 = C.end - .12, lid = L - .08; while (r2 > C.top + .35 && C.line(r2) < C.roof - .09) r2 -= .02; while (lid > L - .4 && C.high(lid, y) < C.high(L - .45, y) - .07) lid -= .01;
    const front = z => [C.front(y, z), y, z], rear = z => [C.rear(y, z), y, z], roof = d => { let w = y; while (w > .3 && C.high(d, w) < C.high(d, .05) - .07) w -= .01; return [d, w, C.high(d, w)]; }, on = (d, z) => [d, side(d, z), z], sF = dF + RF * 1.9, sR = dR - RR * 1.9;
    const foot = (far, top) => { let z = low; while (z < lerp(low, top, .35) && far(z) > far(lerp(low, top, .5)) + .09) z += .01; return z; };      // a bumper's lower corner is where it has come forward, not under the car beside the wheel
    Object.assign(q, { b0: front(foot(z => C.front(y, z), zF)), b1: on(sF, low), b2: on(sR, low), b3: rear(foot(z => L - C.rear(y, z), zR)), m0: front(lerp(low, zF, .5)), m1: on(sF, lerp(low, belt, .55)), m2: on(sR, lerp(low, belt, .55)), m3: rear(lerp(low, zR, .5)), u0: [.10, y, zF], u1: [C.cowl, y, C.high(C.cowl, y)], u2: [C.end, y, C.high(C.end, y)], u3: [lid, y, C.high(lid, y)] });
    if (hatch) { const d = C.rear(HW * .3, belt + .02) - .03; q.u3 = on(d, belt); q.u2 = on(d - .6, belt); } if (C.open) { const d = C.D.open[1] + .06; q.r1 = [C.top, .55, C.roof]; q.u2 = [d, y, C.high(d, y)]; } else { q.r1 = roof(C.top + .04); q.r2 = roof(r2); }
    const ids = Object.keys(q), panels = ['b0 b1 m1 m0', 'b1 b2 m2 m1', 'b2 b3 m3 m2', 'm0 m1 u1 u0', 'm1 m2 u2 u1', 'm2 m3 u3 u2', ...(C.open ? ['u1 u2 r1'] : ['u1 u2 r2', 'u1 r2 r1', ...(hatch ? ['u2 u3 r2'] : [])])].map(s => s.split(' ').map(n => ids.indexOf(n))), at = ids.map(n => [q[n][0], q[n][2]]);
    /* the shares of the corners of a panel at a place in it: straight lines between corners stay straight. Null outside */
    const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), inside = (v, p) => { const s = v.map((i, k) => cross(at[i], at[v[(k + 1) % v.length]], p)); return s.every(x => x >= -1e-9); };
    const share = (v, p) => {
      if (v.length === 3) { const [a, b, c] = v.map(i => at[i]), n = cross(a, b, c); return [cross(b, c, p) / n, cross(c, a, p) / n, cross(a, b, p) / n]; } const [a, b, c, d] = v.map(i => at[i]); let s = .5, w = .5;
      for (let k = 0; k < 8; k++) { const f = [0, 1].map(j => (1 - w) * ((1 - s) * a[j] + s * b[j]) + w * ((1 - s) * d[j] + s * c[j]) - p[j]), S = [0, 1].map(j => (1 - w) * (b[j] - a[j]) + w * (c[j] - d[j])), T = [0, 1].map(j => (1 - s) * (d[j] - a[j]) + s * (c[j] - b[j])), n = S[0] * T[1] - S[1] * T[0] || 1e-9; s = clamp(s - (f[0] * T[1] - f[1] * T[0]) / n, -.2, 1.2); w = clamp(w - (S[0] * f[1] - S[1] * f[0]) / n, -.2, 1.2); } s = clamp(s, 0, 1); w = clamp(w, 0, 1); return [(1 - s) * (1 - w), s * (1 - w), s * w, (1 - s) * w];
    };
    /* outside all panels, as the nearest place on an edge */
    const edge = p => { let best = 9e9, e = null; for (const v of panels) v.forEach((i, k) => { const j = v[(k + 1) % v.length], a = at[i], b = at[j], x = b[0] - a[0], z = b[1] - a[1], f = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z), 0, 1), l = hypot(a[0] + x * f - p[0], a[1] + z * f - p[1]); if (l < best) { best = l; e = [[i, j], [1 - f, f]]; } }); return e; };
    const x0 = -.3, w = ceil((L + .6) / STEP), n = ceil((C.roof + .5) / STEP), grid = []; for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) { const p = [x0 + i * STEP, j * STEP], v = panels.find(v => inside(v, p)); grid.push(v ? [v, share(v, p)] : edge(p)); }
    return C.cage = { sides: sides(C), ids, panels, corners: q, at, grid, x0, w, n };
  }
  /* The two arms of each corner, which bend the edges beside it. An edge is a curve with an arm at either end, a third of the way along it if nobody touched them, and then it is straight.
     In a design a corner is [d, y, z] and maybe more: how round it is, 0 to 1, and how far each arm was dragged from there, three figures each. Round: both arms lie on one line, so the edges flow into each other.
     to: the corner that the arm points at, h: how far it is from a third of the way, never so far that the edge doubles back, a: the same for a corner that is wholly round */
  const LINES = { b0: 'b1 m0', b1: 'b0 b2', b2: 'b1 b3', b3: 'b2 m3', m0: 'b0 u0', m1: 'm0 m2', m2: 'm1 m3', m3: 'b3 u3', u0: 'm0 u1', u1: 'u0 r1', u2: 'r2 u3', u3: 'u2 m3', r1: 'u1 r2', r2: 'r1 u2' };
  const sides = C => { const e = C.L - C.end < .45 && !C.open, over = e ? { u2: 'u1 u3', u3: 'r2 m3', r2: 'r1 u3' } : C.open ? { u2: 'r1 u3', r1: 'u1 u2' } : {}; return n => (over[n] || LINES[n]).split(' '); };
  function arms(C, corners, id) {
    const G = cage(C), P = n => { const b = corners[n], k = G.corners[n]; return b ? [k[0] + b[0], k[1] + b[1], k[2] + b[2]] : k; }, A = P(id), b = corners[id] || [], to = G.sides(id), E = to.map(n => P(n).map((x, k) => x - A[k])), l = E.map(e => hypot(...e) || 1), u = [0, 1, 2].map(k => E[1][k] / l[1] - E[0][k] / l[0]), m = hypot(...u);
    return to.map((n, s) => { const a = [0, 1, 2].map(k => m < .01 ? 0 : (s ? 1 : -1) * u[k] / m * l[s] / 3 - E[s][k] / 3), h = a.map((x, k) => x * (b[3] || 0) + (b[4 + s * 3 + k] || 0)), f = min(1, .4 * l[s] / (hypot(...h) || 1)); return { to: n, h: h.map(x => x * f), a, l: l[s] }; });
  }
  /* how far the corners of a design move a place: [d, share of the width, z] over a grid. Null if none was moved */
  function bend(C, corners) {
    const G = cage(C), by = G.ids.map(n => corners[n] || null); if (!by.some(b => b)) return null; const { grid, x0, w, n } = G, M = new Float32Array(grid.length * 3), m = by.map((b, i) => b ? [b[0], b[1] / G.corners[G.ids[i]][1], b[2]] : null);
    const H = G.ids.map(() => ({})); let curved = false; G.ids.forEach((n, i) => { if (by[i] && by[i].length > 3) { curved = true; for (const a of arms(C, corners, n)) H[i][G.ids.indexOf(a.to)] = [a.h[0], a.h[1] / G.corners[n][1], a.h[2]]; } });
    const bow = (o, i, j, t, s) => { const a = H[i][j], b = H[j][i]; if (!a && !b) return; const p = 3 * (1 - t) * (1 - t) * t * s, q = 3 * (1 - t) * t * t * s; for (let k = 0; k < 3; k++) M[o + k] += (a ? a[k] * p : 0) + (b ? b[k] * q : 0); };
    grid.forEach(([v, s], g) => {
      const o = g * 3; v.forEach((i, k) => { const b = m[i]; if (b) for (let j = 0; j < 3; j++) M[o + j] += b[j] * s[k]; }); if (!curved) return;
      /* each edge of a panel bends it, less and less towards the opposite one */
      if (v.length === 2) bow(o, v[0], v[1], s[1], 1); else if (v.length === 4) { const x = s[1] + s[2], y = s[2] + s[3]; bow(o, v[0], v[1], x, 1 - y); bow(o, v[3], v[2], x, y); bow(o, v[0], v[3], y, 1 - x); bow(o, v[1], v[2], y, x); }
      else for (let k = 0; k < 3; k++) { const i = k, j = (k + 1) % 3, t = s[i] + s[j]; if (t > 1e-6) bow(o, v[i], v[j], s[j] / t, t * t * t); }
    }); const X = [0, 0, 0], Y = [0, 0, 0];
    return (d, z, out) => { const x = clamp((d - x0) / STEP, 1, w - 2), y = clamp(z / STEP, 1, n - 2), i = Math.round(x), j = Math.round(y), p = x - i, q = y - j; X[0] = (.5 - p) ** 2 / 2; X[1] = .75 - p * p; X[2] = (.5 + p) ** 2 / 2; Y[0] = (.5 - q) ** 2 / 2; Y[1] = .75 - q * q; Y[2] = (.5 + q) ** 2 / 2; out[0] = out[1] = out[2] = 0; for (let k = 0; k < 3; k++) for (let l = 0; l < 3; l++) { const s = X[l] * Y[k], o = ((j + k - 1) * w + i + l - 1) * 3; out[0] += s * M[o]; out[1] += s * M[o + 1]; out[2] += s * M[o + 2]; } };
  }
  /* How much room is left round the corners. One of them below 0: a panel is turned over or pressed flat, or a corner is too far in, too low or too close to a wheel. With the other corners held still, each grows evenly as one corner moves, so the places a corner can go to have straight borders */
  const spare = (C, corners) => { const G = cage(C), now = G.ids.map((n, i) => { const b = corners[n]; return b ? [G.at[i][0] + b[0], G.at[i][1] + b[2]] : G.at[i]; }), turn = (A, v, k) => { const a = A[v[k]], b = A[v[(k + 1) % v.length]], c = A[v[(k + 2) % v.length]]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); }, out = G.panels.flatMap(v => v.map((_, k) => turn(now, v, k) - .06 * turn(G.at, v, k))); G.ids.forEach((n, i) => { const b = corners[n] || [0, 0, 0]; out.push(b[1] + G.corners[n][1] - .2, now[i][1] - .08); for (const x of b.slice(0, 3)) out.push(.9 - x, .9 + x); });
    for (const n of ['b0', 'm0']) out.push(.62 * (C.dF - C.RF * 1.05 - G.corners[n][0]) - (corners[n] ? corners[n][0] : 0)); for (const n of ['b3', 'm3']) out.push(.62 * (G.corners[n][0] - C.dR - C.RR * 1.05) + (corners[n] ? corners[n][0] : 0));      // the bumpers stay clear of the wheels
    return out; }, stands = (C, corners) => spare(C, corners).every(x => x > -1e-6);
  /* The place nearest to b where a corner can be, going along two of the directions d, y, z only. At a border it slides along it. Borders are kept to within half a millimetre, or to where the corner is now if that is closer, so there is always a place */
  function fit(C, corners, id, b, axes) {
    const f = (p, q) => { const t = b.slice(); t[axes[0]] += p; t[axes[1]] += q; return spare(C, { ...corners, [id]: t }); }, f0 = f(0, 0), fp = f(1, 0), fq = f(0, 1), E = f0.map((c, i) => [fp[i] - c, fq[i] - c, c]).filter(e => hypot(e[0], e[1]) > 1e-9).map(e => e.map(x => x / hypot(e[0], e[1]))), now = corners[id] || [0, 0, 0], at = axes.map(k => now[k] - b[k]); for (const e of E) e[2] -= min(.0005, e[0] * at[0] + e[1] * at[1] + e[2]); const ok = (p, q) => E.every(e => e[0] * p + e[1] * q + e[2] > -1e-7);
    if (ok(0, 0)) return b; let best = hypot(...at), to = now.slice(); const add = (p, q) => { const l = hypot(p, q); if (l < best && ok(p, q)) { best = l; to = b.slice(); to[axes[0]] += p; to[axes[1]] += q; } };
    E.forEach((e, i) => { add(-e[0] * e[2], -e[1] * e[2]); for (let j = 0; j < i; j++) { const g = E[j], n = e[0] * g[1] - e[1] * g[0]; if (abs(n) > 1e-9) add((e[1] * g[2] - g[1] * e[2]) / n, (g[0] * e[2] - e[0] * g[2]) / n); } }); return to;
  }

  /* Evens out what was done by hand, as heat spreads in a sheet: a pull gets wider and lower and keeps its volume, so small lumps melt into each other and a broad swelling hardly changes. by: how far it spreads, in metres. share(pull): how much of that, 0 to 1 */
  const WIDEST = .8;
  const smooth = (pulls, by, share = () => 1) => { for (const t of pulls) { const r = min(WIDEST, hypot(t.r, by * sqrt(share(t)))), k = (t.r / r) ** 2; if (r > t.r) { t.by = t.by.map(x => x * k); t.r = r; } } return pulls.filter(t => hypot(...t.by) > .001); };

  /* ---- small pictures of a shape ----
     The outline of a design in SVG, in centimetres with the road at 0: body and glass as one path (the glass is a hole in it), line: the same with neither glass nor wheel openings, and the wheels and hubs. From the side with the nose to the left, or from the front. mid: the middle of the picture.
     more: how many times as far from the car it started from as it really goes, which makes a small picture easier to read */
  function picture(design, front, more = 1) {
    const W = warp(design), N0 = warp({ ...design, p: {}, pulls: [] }), { C } = W, far = f => lerp(f(N0), f(W), more), lift = far(w => (w.liftF + w.liftR) / 2), o0 = [0, 0, 0], { L, HW } = C, o = [0, 0, 0], put = (d, y, z) => { W.at(d, y, z, o); N0.at(d, y, z, o0); return o.map((x, k) => lerp(o0[k], x, more)); }, path = a => 'M' + a.map(([x, z]) => `${(x * 100).toFixed(1)} ${(-z * 100).toFixed(1)}`).join('L') + 'Z', span = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * i / n)), rF = C.HF * far(w => w.tF), rR = C.HR * far(w => w.tR), foot = C.floor + .06, tall = (z0, z, belt) => belt + max(z - belt, .44 * (z0 - C.belt));      // tall: however low the roof, there is room for a window under it
    if (front) {
      const N = 30, h = (C.roof - foot) / N, wide = new Float32Array(N + 1), P = C.shell.P; for (let i = 0; i < P.length; i += 3) { const k = Math.round((P[i + 2] - foot) / h); if (k >= 0) wide[min(k, N)] = max(wide[min(k, N)], P[i + 1]); } for (let k = 1; k < N; k++) if (!wide[k]) wide[k] = wide[k - 1];
      const half = Array.from(wide, (y, k) => { const z = foot + k * h, q = put((C.dF + C.top) / 2, y, z); return [q[1], z > C.belt ? tall(z, q[2], put((C.dF + C.top) / 2, y, C.belt)[2]) : q[2]]; }), both = a => [...a, ...a.map(([y, z]) => [-y, z]).reverse()], rim = C.open ? .05 : .10, glass = half.filter((_, k) => foot + k * h > C.belt + .05 && foot + k * h < C.roof - rim * .7).map(([y, z]) => [max(.1, y - rim), z]), y1 = far(w => w.trackF) / 2, w = C.s.tyre.F.w * far(w => w.tW) / 2, top = half[2][1];
      return { mid: 0, line: path(both(half)), body: path(both(half)) + (glass.length > 1 ? path(both(glass)) : ''), wheels: [1, -1].map(e => path([[e * y1 - w, 0], [e * y1 + w, 0], [e * y1 + w, top], [e * y1 - w, top]])).join(''), hubs: '' };
    }
    const high = d => max(C.line(d), C.crest(d)), sillAt = d => put(d, HW * .2, C.belt + .03)[2], roof = d => { const q = put(d, HW * .2, high(d)); if (high(d) > C.belt) q[2] = tall(high(d), q[2], put(d, HW * .2, C.belt)[2]); return q; }, up = span(foot, high(.03) - .03, 6, z => put(C.front(.05, z), .05, z)), down = span(high(L - .03) - .03, foot, 6, z => put(C.rear(.05, z), .05, z)), arch = (x, r) => { const R = r + .05, a = asin(clamp((foot + lift - r) / R, -1, .9)); return span(a, PI - a, 14, t => [x + R * cos(t), 0, r + R * sin(t)]); };
    const xF = far(w => w.over), xR = far(w => w.over + w.wheelbase), glass = C.open ? [] : span(C.cowl + .2, C.end - .04, 24, d => d).filter(d => C.line(d) - .08 > C.belt + .05), edge = glass.map(d => { const q = roof(d); q[2] = max(q[2] - .10, sillAt(d)); return q; }), sill = glass.length > 1 ? [put(glass[glass.length - 1], HW * .2, C.belt + .03), put(glass[0], HW * .2, C.belt + .03)] : [];
    const shell = [...up, ...span(.06, L - .06, 60, roof), ...down], flat = a => a.map(p => [p[0], p[2]]), ring = (x, z, r) => `M${((x - r) * 100).toFixed(1)} ${(-z * 100).toFixed(1)}a${(r * 100).toFixed(1)} ${(r * 100).toFixed(1)} 0 1 0 ${(r * 200).toFixed(1)} 0a${(r * 100).toFixed(1)} ${(r * 100).toFixed(1)} 0 1 0 ${(-r * 200).toFixed(1)} 0z`;
    return { mid: far(w => w.L) * 50, line: path(flat(shell)), body: path(flat([...shell, ...arch(xR, rR), ...arch(xF, rF)])) + (glass.length > 1 ? path(flat([...edge, ...sill])) : '') + (C.open ? path(flat([[C.cowl, 0], [C.top, 0], [C.top + .07, 0], [C.cowl + .09, 0]].map(([d], i) => put(d, HW * .2, i % 3 ? C.roof : C.line(d))))) : ''), wheels: ring(xF, rF, rF) + ring(xR, rR, rR), hubs: ring(xF, rF, rF * .45) + ring(xR, rR, rR * .45) };
  }

  /* a surprise, but a sane one: an idea, mixed with a second, and a little of everything else */
  const surprise = of => { const pick = () => IDEAS[floor(Math.random() * IDEAS.length)].p, a = pick(), b = pick(), C = look(of), p = {}; for (const c of ALL) { if (c.open === false && C.open) continue; const v = (a[c.id] || 0) * .6 + (b[c.id] || 0) * .45 + (Math.random() + Math.random() - 1) * 28; if (abs(v) > 4) p[c.id] = Math.round(clamp(v, -100, 100)); } return p; };
  /* what came out of the browser's store, or from elsewhere, put in order. Null if it is no design */
  const tidy = q => {
    if (!q || typeof q !== 'object' || !CARS.some(c => c.id === q.of) || !/^my-\w+$/.test(q.id)) return null; const p = {}, num = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : 0; for (const c of ALL) { const v = Math.round(num(q.p && q.p[c.id], -100, 100)); if (v) p[c.id] = v; }
    const three = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite), pulls = (Array.isArray(q.pulls) ? q.pulls : []).filter(t => t && three(t.at) && three(t.by) && t.r > 0).slice(0, MOST).map(t => ({ at: t.at.slice(), by: t.by.map(v => num(v, -.3, .3)), r: num(t.r, .05, WIDEST) })), t100 = Number.isFinite(q.t100) ? q.t100 : 0; const corners = {}; for (const n of Object.keys(NAMES)) { const b = q.corners && q.corners[n]; if (Array.isArray(b) && (b.length === 3 || b.length === 10) && b.every(Number.isFinite) && b.some(v => abs(v) > .002)) corners[n] = b.map((v, i) => +clamp(v, i === 3 ? 0 : -.9, i === 3 ? 1 : .9).toFixed(4)); } return { id: q.id, name: String(q.name || 'My car').slice(0, 24), of: q.of, p, pulls, corners, t100 };
  };
  const Shape = { PARTS, ALL, BY, IDEAS, MOST, NAMES, cage, stands, fit, arms, smooth, picture, amount, look, warp, home, spec, sprint, surprise, tidy };
  root.Shape = Shape;
  if (typeof module !== 'undefined') module.exports = Shape;
})(typeof window !== 'undefined' ? window : globalThis);
