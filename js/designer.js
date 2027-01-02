/* The car designer: where the player shapes a car of their own. It opens from the Car tab of the menu, over everything else, and the game rests meanwhile.
   The car stands in a picture of its own that can be turned and zoomed. Three ways to change it, and all of them only write into the design (see shape.js): dots on the body that are dragged, sliders with the same controls by name,
   and pulling, puffing or pressing the metal by hand. The car can also be cut open at any depth, and shaped along the edge of the cut. Left and right always stay alike. After each change the car stands on its wheels as the physics settles it. */
(function () {
  const { sin, cos, tan, min, max, abs, hypot, sign, exp, round, PI } = Math, clamp = Phys.clamp, { $ } = Menu;
  /** function none<a>() => a | Null */
  const none = () => null;
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, clone = q => JSON.parse(JSON.stringify(q)), still = matchMedia('(prefers-reduced-motion: reduce)');
  const flat = (x, y, slot, o) => { o.z = o.nx = o.ny = o.crr = o.surf = o.h = 0; o.nz = o.mu = 1; o.rib = o.hole = false; return o; };
  const VIEWS = { corner: [.62, .17], front: [.0001, .10], side: [PI / 2, .07], hind: [2.52, .20], back: [PI, .12], top: [PI / 2, 1.45] }, LENS = 20, CLOSE = 26;      // CLOSE: pixels round a dot that count as the dot

  /* The dots. at: where on the car it started from, with what is known of it. out: which way the body faces there, so that dots on the far side are hidden. by: the one or two controls that a dot turns. Dots off the middle are on the side that is seen */
  const top = (C, d, y) => C.high(clamp(d, .05, C.L - .05), y), side = (C, d, z) => { if (!C.side) { const P = C.shell.P; C.side = (d, z) => { let m = 0; for (let i = 0; i < P.length; i += 3) if (abs(P[i] - d) < .09 && abs(P[i + 2] - z) < .07) m = max(m, P[i + 1]); return m || C.HW; }; } return C.side(d, z); };
  const SMALL = ['wheels', 'face'], OUT = { b0: [.8, .5, -.2], b1: [0, 1, -.1], b2: [0, 1, -.1], b3: [-.8, .5, -.2], m0: [.9, .5, 0], m1: [0, 1, 0], m2: [0, 1, 0], m3: [-.9, .5, 0], u0: [.6, .4, .7], u1: [.2, .4, .9], u2: [-.2, .5, .8], u3: [-.6, .4, .7], r1: [.2, .4, .9], r2: [-.2, .4, .9] };
  const DOTS = [
    { id: 'nose', part: 'nose', name: 'Nose', by: ['noseLong', 'noseHigh'], at: C => { const z = lamps(C) + .04; return [C.front(.02, z), 0, z]; }, out: [1, 0, .25] },
    { id: 'corner', part: 'nose', name: 'Front corner', by: ['noseSlim', 'noseRound'], at: C => { const z = .46, y = C.HW * .84; return [C.front(y, z), y, z]; }, out: [.8, .6, 0] },
    { id: 'bonnet', part: 'nose', name: 'Bonnet', by: ['bonnet'], at: C => [C.cowl * .55, 0, top(C, C.cowl * .55, .02)], out: [.35, 0, 1] },
    { id: 'screen', part: 'cabin', name: 'Windscreen', by: ['screen', 'roof'], at: C => [C.top, 0, C.open ? C.roof : top(C, C.top, .02)], out: [.5, .1, 1] },
    { id: 'roof', part: 'cabin', name: 'Cabin', by: ['cabin', 'roof'], open: false, at: C => [(C.top + C.end) / 2, 0, C.roof], out: [0, 0, 1], low: true },
    { id: 'back', part: 'cabin', name: 'Rear window', by: ['back'], open: false, at: C => [C.end, 0, top(C, C.end, .02)], out: [-.45, 0, 1] },
    { id: 'sill', part: 'cabin', name: 'Bottom of the windows', by: ['sill'], at: C => { const d = (C.dF + C.dR) / 2 + .15; return [d, side(C, d, C.belt - .05), C.belt - .03]; }, out: [0, 1, .2] },
    { id: 'tail', part: 'tail', name: 'Tail', by: ['tailLong', 'tailHigh'], at: C => [C.L - .05, 0, top(C, C.L - .1, .02)], out: [-.7, 0, .8] },
    { id: 'haunch', part: 'tail', name: 'Rear corner', by: ['tailSlim', 'tailRound'], at: C => { const z = .52, y = C.HW * .84; return [C.rear(y, z), y, z]; }, out: [-.8, .6, 0] },
    { id: 'wingF', part: 'sides', name: 'Front wing', by: ['flareF', 'crownF'], at: C => { const z = C.HF + C.RF + .07; return [C.dF, side(C, C.dF, z), z]; }, out: [.1, 1, .35] },
    { id: 'wingR', part: 'sides', name: 'Rear wing', by: ['flareR', 'crownR'], at: C => { const z = C.HR + C.RR + .07; return [C.dR, side(C, C.dR, z), z]; }, out: [-.1, 1, .35] },
    { id: 'waist', part: 'sides', name: 'Waist', by: ['waist'], at: C => { const d = (C.dF + C.dR) / 2 - .1; return [d, side(C, d, .55), .55]; }, out: [0, 1, .3] },
    { id: 'skirt', part: 'whole', name: 'Height off the ground', by: ['ride'], at: C => { const d = (C.dF + C.dR) / 2, z = C.floor + .08; return [d, side(C, d, z + .03), z]; }, out: [0, 1, 0] },
    { id: 'hubF', part: 'wheels', name: 'Front wheel', by: ['wheelbase', 'wheelF'], at: C => [C.dF, C.s.trackF / 2 + .1, C.HF * 1.25], out: [0, 1, 0] },
    { id: 'hubR', part: 'wheels', name: 'Rear wheel', by: ['wheelbase', 'wheelR'], at: C => [C.dR, C.s.trackR / 2 + .1, C.HR * 1.25], out: [0, 1, 0] },
    { id: 'lamp', part: 'face', name: 'Headlamp', by: ['lampOut', 'lampHigh'], of: 'lamp', at: C => [C.front(C.lamp.y, C.lamp.z), C.lamp.y, C.lamp.z], out: [1, .25, .1] },
    { id: 'grille', part: 'face', name: 'Grille', by: ['grilleWide', 'grilleTall'], of: 'grille', at: C => { const g = C.grille, y = g.y + g.a * .7, z = g.z + g.b * .7; return [C.front(y, z), y, z]; }, out: [1, 0, 0] },
    { id: 'light', part: 'face', name: 'Tail lamp', by: ['tailOut', 'tailUp'], of: 'tail', at: C => [C.rear(C.tail.y, C.tail.z), C.tail.y, C.tail.z], out: [-1, .1, 0] }], lamps = C => C.lamp ? C.lamp.z : .6;
  /* where the camera goes for a group of controls, and for the few that are at the other end of the car */
  const SHOW = { whole: 'corner', nose: 'corner', cabin: 'side', tail: 'hind', sides: 'side', wheels: 'side', face: 'front' }, ends = { tail: 'back', lamp: 'front', grille: 'front' };
  const TOOLS = [{ id: 'pull', name: 'Pull', note: 'Put your finger on the body and drag it where you want it.' }, { id: 'puff', name: 'Puff out', note: 'Hold or stroke the body, and it swells.' }, { id: 'press', name: 'Press in', note: 'Hold or stroke the body, and it sinks in.' }, { id: 'smooth', name: 'Smooth', note: 'Stroke a lumpy place, and it evens out.' }, { id: 'calm', name: 'Undo spot', note: 'Stroke a place to take away what was done there by hand.' }];
  const NONE = 'Nothing has been shaped by hand yet.';
  const TABS = [{ id: 'ideas', name: 'Ideas' }, ...Shape.PARTS, { id: 'hand', name: 'By hand' }];

  /* sharp: pixels of the car's drawings. exposure: as in the game. stand: puts a model where the physics has its car. done(design): a design was saved, done(null, id): the one of that id was deleted. */
  function make({ sharp, exposure, stand, done }) {
    let on = false, at = none(), model = none(), C = none(), spec = none(), q = none(), first = '', tab = 'ideas', tool = 'pull', brush = .30, spread = .55, stale = false, fine = 0, drawn = 0, slow = false, lost = false, touched = false;      // q: the design. first: as it was when the page opened. fine: seconds until the last, exact pass. slow: this machine needs the quick pass while something is dragged
    let past = [], ahead = [], held = none(), plain = false, busy = false, from = false, hot = none(), idle = 0, wide = 0, high = 0, asked = none();                                     // held: the state before the change that is going on. plain: the car it started from is shown to compare
    const eye = { a: .62, e: .17, zoom: 1, x: 0, y: 0, to: none() }, fingers = new Map(), ray = new THREE.Raycaster(), v = new THREE.Vector3(), stage = $('dstage'), label = $('dlabel'), dots = DOTS.filter(d => SMALL.includes(d.part)).map(d => { const e = document.createElement('i'); $('ddots').append(e); return { ...d, e, x: 0, y: 0, seen: false }; });
    /* The corners of the body, on both sides of the car, and the straight edges between them. out: which way the body faces there */
    const corners = Object.keys(Shape.NAMES).flatMap(id => [1, -1].map(side => { const e = document.createElement('i'); $('ddots').append(e); return { id, side, part: '', name: Shape.NAMES[id], out: [OUT[id][0], OUT[id][1] * side, OUT[id][2]], e, x: 0, y: 0, seen: false }; })), wires = $('dwires');
    const cut = { on: false, axis: 'y', t: .5, side: 1, at: 0, plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 99), line: none(), dots: [], fresh: false, anew: true, seen: '', was: { x: .3, y: .5, z: .5 } }, marks = Array.from({ length: 18 }, () => { const e = document.createElement('i'); e.hidden = true; $('ddots').append(e); return e; });      // axis: which way the cut goes in: y from the side, x along the car, z from the top. t: how deep, 0 to 1. side: which end it comes from. dots: places on its edge that can be dragged
    const pack = () => JSON.stringify({ of: q.of, p: q.p, pulls: q.pulls, corners: q.corners || {} }), dirty = () => pack() + q.name !== first, has = c => !(c.open === false && C.open) && !(c.of && !C[c.of]);

    /* ---- history ---- */
    const begin = () => { if (!held) held = pack(); }, end = () => { if (held && held !== pack()) { past.push(held); if (past.length > 200) past.shift(); ahead = []; } held = null; history(); };
    const history = () => { $('dundo').disabled = !past.length; $('dredo').disabled = !ahead.length; $('dzero').disabled = !Object.keys(q.p).length && !q.pulls.length && !Object.keys(q.corners || {}).length; };
    const go = s => { const was = q.of; Object.assign(q, JSON.parse(s)); if (q.of !== was) fetch(); else changed(); fill(); history(); }, undo = () => { end(); const s = past.pop(); if (s) { ahead.push(pack()); go(s); } }, redo = () => { const s = ahead.pop(); if (s) { past.push(pack()); go(s); } };
    const changed = () => { stale = true; fine = .15; idle = 0; }, put = (id, x) => { const n = round(clamp(x, -100, 100)), w = abs(n) < 4 ? 0 : n; if (w) q.p[id] = w; else delete q.p[id]; changed(); };
    const whole = (p, pulls, corners = {}) => { begin(); q.p = clone(p); q.pulls = pulls; q.corners = clone(corners); end(); changed(); fill(); };

    /* ---- the car ---- */
    /* the whole model anew, as it is another car to start from */
    function fetch() {
      const m = model; if (m) { at.W.remove(m.group); m.free(); } if (cut.line) { at.scene.remove(cut.line); cut.line.geometry.dispose(); cut.line = null; } C = Shape.look(q.of); spec = Shape.spec(q); model = CarModel.build(spec, spec.look.colour, sharp); model.inside(false); at.W.add(model.group); model.paint.side = THREE.DoubleSide; const under = model.under; at.renderer.localClippingEnabled = true; model.group.traverse(o => { if (o.isMesh && o !== under) for (const q of Array.isArray(o.material) ? o.material : [o.material]) { q.clippingPlanes = [cut.plane]; if (q.isMeshBasicMaterial && q.color.r < .02) q.color.setHex(0x34393a); else if (q.isMeshStandardMaterial && !q.metalness && q.roughness > .6 && o !== model.body) q.emissive.setHex(0x141816); } });
      cut.line = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xe2772f, side: THREE.DoubleSide, depthTest: false, toneMapped: false })); cut.line.frustumCulled = false; cut.line.renderOrder = 9; at.scene.add(cut.line); eye.mid = C.s.wheelbase * (1 - C.s.front) + C.dF - C.L / 2; cut.anew = true; changed(); fine = 0;
    }
    function apply(exact) {
      const d = plain ? { ...q, p: {}, pulls: [], corners: {} } : q, t = performance.now(); spec = Shape.spec(d); model.reshape(spec, slow && !exact); if (!slow && performance.now() - t > 30) slow = true;
      const car = new Phys.Car(spec, flat); car.reset(0, 0, 0); for (let i = 0; i < 400; i++) car.step(.001); stand(car, model, false); facts(); stale = false; drawn = 0; cut.fresh = false;
    }
    /* ---- the cut ----
       The side of the car that faces the camera is taken away down to the plane of the cut. Its edge, where the plane goes through the sheet, is drawn as a line, with dots round it. A dot belongs to one place on the body, and dragging it pulls the sheet there, in the plane */
    const AX = { x: [2, 1], y: [0, 2], z: [0, 1] };                                       // of the axes of a design (d, y, z), the two that lie in the plane
    const nose = () => spec.wheelbase * (1 - spec.front) + spec.warp.over, slice = { x: 0, y: 1, z: 2 };
    function cleave() {
      const P = cut.plane, { axis, t } = cut; if (!cut.on || plain) { P.constant = 99; if (cut.line) cut.line.visible = false; cut.dots = []; return; }
      const s = axis === 'y' ? sin(eye.a) < 0 ? -1 : 1 : axis === 'x' ? cos(eye.a) < 0 ? -1 : 1 : 1; if (s === cut.side && cut.fresh) return; if (s !== cut.side) cut.anew = true; cut.side = s; cut.fresh = true; const N = nose(), L = spec.warp.L, W = spec.wid / 2;
      const c = !cut.anew ? cut.at : axis === 'y' ? max(.004, W * (1 - t)) * s : axis === 'x' ? s > 0 ? t * L * .98 + .01 : L - t * L * .98 - .01 : spec.hgt - t * (spec.hgt - .16); cut.at = c; if (axis === 'y') { P.normal.set(0, 0, s); P.constant = c * s; } else if (axis === 'x') { P.normal.set(-s, 0, 0); P.constant = (N - c) * s; } else { P.normal.set(0, -1, 0); P.constant = c; }
      /* where the plane goes through the sheet: from every triangle that it meets, a stroke */
      const k = slice[axis], [u, w] = AX[axis], out = [], ends = [], lift = at.W.children.includes(model.group) ? model.group.position.z - spec.cg : 0; model.group.updateMatrixWorld(true); const sheets = [model.body, ...(model.panes ? [model.panes] : [])];
      for (const m of sheets) {
        const A = m.geometry.getAttribute('position').array, I = m.geometry.index, R = m.geometry.getAttribute('rest'), D = (i, j) => j === 0 ? N - A[i * 3] : j === 1 ? A[i * 3 + 1] : A[i * 3 + 2] + spec.cg + lift, n = I ? I.count : A.length / 3, id = i => I ? I.array[i] : i;
        for (let i = 0; i < n; i += 3) {
          const V = [id(i), id(i + 1), id(i + 2)], h = V.map(j => D(j, k) - c); if (h[0] > 0 === h[1] > 0 && h[1] > 0 === h[2] > 0) continue; const e = []; for (let a = 0; a < 3; a++) { const b = (a + 1) % 3; if (h[a] > 0 === h[b] > 0) continue; const f = h[a] / (h[a] - h[b]), g = j => D(V[a], j) + (D(V[b], j) - D(V[a], j)) * f, r = R ? [C.s.wheelbase * (1 - C.s.front) + C.dF - R.getX(V[a]) * (1 - f) - R.getX(V[b]) * f, R.getY(V[a]) * (1 - f) + R.getY(V[b]) * f, R.getZ(V[a]) * (1 - f) + R.getZ(V[b]) * f + C.s.cg] : null; e.push({ p: [g(0), g(1), g(2)], r }); }
          const A0 = C.D.open, r = e.length === 2 && R && e[0].r; if (e.length === 2 && !(A0 && r && r[2] > .45 && r[2] < A0[4] && abs((r[0] - (A0[0] + A0[1]) / 2) / ((A0[1] - A0[0]) / 2)) ** A0[3] + (abs(r[1]) / A0[2]) ** A0[3] < 1)) ends.push(e);      // an open car has a lid here in the data that is never drawn
        }
      }
      const wide = .007 * eye.zoom ** .7, V3 = p => [N - p[0], p[2], -p[1]]; for (const [a, b] of ends) { const du = b.p[u] - a.p[u], dw = b.p[w] - a.p[w], l = hypot(du, dw); if (l < 1e-5) continue; const off = (p, s) => { const q = p.slice(); q[u] += (-dw * s + 0) / l * wide + (p === b.p ? du : -du) / l * wide * .5; q[w] += du * s / l * wide + (p === b.p ? dw : -dw) / l * wide * .5; return V3(q); }, A = off(a.p, 1), B = off(a.p, -1), C2 = off(b.p, 1), D2 = off(b.p, -1); out.push(...A, ...B, ...C2, ...C2, ...B, ...D2); }
      if (cut.line) { cut.line.geometry.dispose(); cut.line.geometry = new THREE.BufferGeometry(); cut.line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); cut.line.visible = out.length > 0; } if (!cut.anew) return; cut.anew = false;
      /* the dots, chosen once for each cut. After that each stays on its own bit of metal, so that none jumps when one is let go: where rays from the middle of the cut leave it for good. Long cuts are measured as if they were round, so the dots lie evenly */
      cut.dots = []; cut.seen = ''; if (!ends.length) return; const box = j => { const x = ends.flatMap(e => e.map(q => q.p[j])); return [min(...x), max(...x)]; }, [u0, u1] = box(u), [w0, w1] = box(w), cu = (u0 + u1) / 2, cw = (w0 + w1) / 2, hu = (u1 - u0) / 2 || 1, hw = (w1 - w0) / 2 || 1, n = marks.length;
      for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 * PI, x = cos(a), y = sin(a); let far = 0, hit = none(); for (const [p, q] of ends) { const px = (p.p[u] - cu) / hu, py = (p.p[w] - cw) / hw, qx = (q.p[u] - cu) / hu, qy = (q.p[w] - cw) / hw, c0 = x * py - y * px, c1 = x * qy - y * qx; if (c0 > 0 === c1 > 0) continue; const f = c0 / (c0 - c1), l = x * (px + (qx - px) * f) + y * (py + (qy - py) * f); if (l > far) { far = l; const mix = (s, t) => s.map((v, j) => v + (t[j] - v) * f), now = mix(p.p, q.p); hit = p.r && q.r ? mix(p.r, q.r) : back(now); } } if (hit) cut.dots.push({ r: hit, x: 0, y: 0, seen: false }); }
    }
    /* the place on the car it started from that is now at t */
    const back = t => { const r = t.slice(); for (let i = 0; i < 12; i++) { spec.warp.at(r[0], r[1], r[2], O); for (let k = 0; k < 3; k++) r[k] += (t[k] - O[k]) * .8; } return r; };
    /* where the finger is on the plane of the cut, as d, y, z */
    const onCut = (x, y) => { ray.setFromCamera(new THREE.Vector2(x / wide * 2 - 1, 1 - y / high * 2), at.camera); const p = ray.ray.intersectPlane(cut.plane, new THREE.Vector3()); return p ? [nose() - p.x, -p.z, p.y] : null; };
    const reveal = on => { cut.on = on; cut.fresh = false; cut.anew = true; drawn = 0; $('dcut').setAttribute('aria-pressed', `${on}`); $('ddepth').hidden = !on; $('dfacts').hidden = on; if (on) { open('hand', false); depth(); hint('Slide to cut deeper. Drag a dot on the edge to shape the car there. Both sides change together.'); } else { if (tab === 'hand') fill(); hint(''); } };
    const depth = () => { const r = $('dcutr'); r.value = `${round(cut.t * 100)}`; r.style.setProperty('--f', `${cut.t}`); const m = spec ? cut.t * (cut.axis === 'y' ? spec.wid / 2 : cut.axis === 'x' ? spec.len : spec.hgt - .16) : 0; r.setAttribute('aria-valuetext', $('dcutv').textContent = cut.axis === 'y' && cut.t > .99 ? 'The middle' : `${round(m * 100)} cm`); $('dcutn').textContent = { y: 'Cut from the side', x: 'Cut along the car', z: 'Cut from the top' }[cut.axis]; };
    const num = (x, n) => x.toFixed(n), fact = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`; let t100 = 0, filled = '';
    const facts = () => { $('dfacts').innerHTML = fact('Length', num(spec.len, 2) + ' m') + fact('Height', num(spec.hgt, 2) + ' m') + fact('Weight', round(spec.mass - 80) + ' kg') + fact('0–100 km/h', t100 ? num(t100, 1) + ' s' : '…'); };
    /* where a point of the car it started from is on the screen, for a given design */
    const spot = (W, r, o) => { W.at(r[0], r[1], r[2], o); v.set(W.wheelbase * (1 - C.s.front) + W.over - o[0], o[2], -o[1]).project(at.camera); return [(v.x + 1) / 2 * wide, (1 - v.y) / 2 * high]; }, O = [0, 0, 0];
    /* the design without its corners moved, and where a corner is on the screen when it has gone by b from there */
    const plainly = () => Shape.warp({ ...q, corners: {} }), knot = (W, c, b) => { const k = Shape.cage(C).corners[c.id]; W.at(k[0], k[1] * c.side, k[2], O); v.set(W.wheelbase * (1 - C.s.front) + W.over - O[0] - b[0], O[2] + b[2], -O[1] * (1 + b[1] / k[1])).project(at.camera); return [(v.x + 1) / 2 * wide, (1 - v.y) / 2 * high]; };
    const mine = d => { const r = d.at(C); if (r[1] && sin(eye.a) < 0) r[1] *= -1; return r; };

    /* ---- the camera ---- */
    const lens = () => { const t = tan(LENS * PI / 360); return max(2.75 / (t * wide / high), 1.35 / t) * C.k ** .6 * eye.zoom; };
    function aim() {
      const c = at.camera, R = lens(), ca = cos(eye.a), sa = sin(eye.a), ce = cos(eye.e), se = sin(eye.e); c.fov = LENS; c.aspect = wide / high; c.near = .3; c.far = 80; c.updateProjectionMatrix();
      const x = eye.mid - sa * eye.x - ca * se * eye.y, y = .58 + ce * eye.y, z = -ca * eye.x + sa * se * eye.y; c.position.set(x + ca * ce * R, max(.06, y + se * R), z - sa * ce * R); c.lookAt(x, y, z); c.updateMatrixWorld();
    }
    const turn = name => { const axis = name === 'top' ? 'z' : name === 'front' || name === 'back' ? 'x' : 'y'; if (axis !== cut.axis) { cut.was[cut.axis] = cut.t; cut.axis = axis; cut.t = cut.was[axis]; cut.fresh = false; cut.anew = true; depth(); } const [a, e] = VIEWS[name], s = sin(eye.a) < -.01 && name !== 'front' && name !== 'back' ? -1 : 1; let to = a * s; while (to - eye.a > PI) to -= 2 * PI; while (to - eye.a < -PI) to += 2 * PI; eye.to = { a: to, e, zoom: name === 'front' || name === 'back' ? .74 : 1, x: 0, y: 0 }; for (const b of $('dviews').children) if (b.dataset.view) b.setAttribute('aria-pressed', `${b.dataset.view === (name === 'back' ? 'rear' : name)}`); };
    const free = () => { eye.to = null; for (const b of $('dviews').children) if (b.dataset.view) b.setAttribute('aria-pressed', 'false'); };
    function size() { const r = stage.getBoundingClientRect(); wide = max(50, r.width); high = max(50, r.height); at.renderer.setPixelRatio(min(2, devicePixelRatio || 1)); at.renderer.setSize(wide, high, false); drawn = 0; }

    function place() {
      const W = spec.warp, show = tab !== 'hand' && !plain && !cut.on && !busy, taken = [], room = (x, y, r) => { if (taken.some(t => hypot(t[0] - x, t[1] - y) < r)) return false; taken.push([x, y]); return true; }, n = { x: cos(eye.a) * cos(eye.e), y: abs(sin(eye.a)) * cos(eye.e), z: sin(eye.e) };
      for (const d of [...dots].sort((a, b) => (b === hot) - (a === hot) || (b.part === tab) - (a.part === tab))) { const o = d.out, l = hypot(...o); d.seen = show && d.part === tab && has(d) && (d === hot || (o[0] * n.x + o[1] * n.y + o[2] * n.z) / l > (d.low ? -.05 : .16)); d.e.hidden = !d.seen; if (!d.seen) continue; [d.x, d.y] = spot(W, mine(d), O); if (!room(d.x, d.y, 18)) { d.seen = false; d.e.hidden = true; continue; } d.e.style.transform = `translate(${num(d.x, 1)}px,${num(d.y, 1)}px)`; d.e.className = (d.part === tab ? 'own' : '') + (d === hot ? ' hot' : ''); }
      const G = Shape.cage(C), body = !SMALL.includes(tab), bare = show && body ? plainly() : null, at3 = {}; for (const c of corners) { const k = G.corners[c.id], o = c.out, l = hypot(...o); c.seen = show && body && !!k; c.far = (o[0] * cos(eye.a) * cos(eye.e) + o[1] * sin(eye.a) * cos(eye.e) + o[2] * sin(eye.e)) / l < .15; if (c.seen) { [c.x, c.y] = knot(bare, c, (q.corners || {})[c.id] || [0, 0, 0]); at3[c.id + c.side] = c; c.seen = c === hot || !c.far; } }
      /* no corner is hidden because another is close to it: it would come and go as they are dragged past each other */
      for (const c of corners) { c.e.hidden = !c.seen; if (!c.seen) continue; c.e.style.transform = `translate(${num(c.x, 1)}px,${num(c.y, 1)}px)`; c.e.className = (q.corners && q.corners[c.id] ? 'own' : '') + (c === hot ? ' hot' : ''); }
      { const near = [], far = [], line = (a, b) => { if (a && b) (a.far && b.far ? far : near).push(`M${num(a.x, 1)} ${num(a.y, 1)}L${num(b.x, 1)} ${num(b.y, 1)}`); }, done = new Set(); for (const v of G.panels) v.forEach((i, k) => { const j = v[(k + 1) % v.length], n = `${min(i, j)} ${max(i, j)}`; if (done.has(n) || `${[G.ids[i], G.ids[j]].sort()}` === 'r2,u1') return; done.add(n); for (const s of [1, -1]) line(at3[G.ids[i] + s], at3[G.ids[j] + s]); }); for (const n of G.ids) if (!/[bm][12]/.test(n)) line(at3[n + 1], at3[n + '-1']); wires.innerHTML = near.length ? `<path d="${near.join('')}"/>` : ''; }
      const view = [eye.a, eye.e, eye.zoom, wide, high].join(), choose = view !== cut.seen && !fingers.size; if (choose) cut.seen = view;      // which dots there is room for is settled by how the car is looked at, and not by what is done to it
      marks.forEach((e, i) => { const d = cut.dots[i]; if (d) { [d.x, d.y] = spot(W, d.r, O); if (choose) d.seen = room(d.x, d.y, 30); } e.hidden = !d || !d.seen; if (!d) return; e.style.transform = `translate(${num(d.x, 1)}px,${num(d.y, 1)}px)`; e.className = d === hot ? 'own hot' : 'own'; });
      const h = hot; label.hidden = !h || !h.name; if (h && h.name) { label.textContent = h.name; label.style.left = `${clamp(h.x, 80, wide - 80)}px`; label.style.top = `${max(34, h.y - 18)}px`; }
    }

    /* ---- the panel ---- */
    const plus = x => (x > 0 ? '+' : x < 0 ? '−' : '') + abs(x), say = c => { const x = q.p[c.id] || 0; if (!x) return 'Original'; const a = Shape.amount(c.id, x, C.k) * 100; return c.unit ? plus(round(a)) + '%' : plus(abs(a) < 10 ? +a.toFixed(1) : round(a)) + ' cm'; };
    const show = () => { for (const e of $('dbody').querySelectorAll('[data-c]')) { const c = Shape.BY[e.dataset.c], x = q.p[c.id] || 0, i = e.querySelector('input'); i.value = `${x}`; i.style.setProperty('--f', `${(x + 100) / 200}`); i.setAttribute('aria-valuetext', e.querySelector('output').textContent = say(c)); } };
    const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; }, button = (cls, text, f) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = f; return b; };
    const pick = (name, list, now, f) => { const g = el('div', 'dpicks', ''); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', name); for (const o of list) { const l = el('label', 'plate', ''), i = document.createElement('input'); i.type = 'radio'; i.name = 'd' + name.replace(/\W/g, ''); i.value = o.id; i.checked = o.id === now; i.onchange = () => f(o.id); l.append(i, el('b', '', o.name)); g.append(l); } return g; };
    const slide = (name, lo, hi, a, b, x) => { const l = el('label', 'slide', name), o = document.createElement('output'), i = document.createElement('input'), s = el('small', '', ''); i.type = 'range'; i.min = `${a}`; i.max = `${b}`; i.value = `${x}`; s.append(el('span', '', lo), el('span', '', hi)); l.append(o, i, s);
      /* A finger moves the knob by as much as it goes sideways, from wherever it was put down. If it goes up or down it only scrolls the list, and the car stays as it was */
      let f = none(); i.addEventListener('pointerdown', e => { f = e.pointerType === 'touch' ? { x: e.clientX, now: e.clientX, v: +i.value, on: false } : null; }); i.addEventListener('pointermove', e => { if (f) f.now = e.clientX; });
      i.addEventListener('input', e => { if (!f) return; const dx = f.now - f.x; if (!f.on && abs(dx) < 7) { i.value = `${f.v}`; e.stopImmediatePropagation(); return; } f.on = true; i.value = `${clamp(f.v + dx / max(60, i.clientWidth - 22) * (b - a), a, b)}`; }); i.addEventListener('pointercancel', () => { if (f) { const v = f.v, on = f.on; f = null; i.value = `${v}`; if (on) i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); } }); i.addEventListener('pointerup', () => { setTimeout(() => { f = null; }, 0); }); return { l, i, o }; };
    /* A ready-made shape is shown as a small picture of the car that was started from: in that shape and overdone, over the line of the car as it was. Its name comes up under the mouse or the keyboard, and on a touch screen while a finger rests on it, which changes nothing */
    const sketch = s => { const a = Shape.picture({ of: q.of, p: s.p }, s.front, s.more || 2.2), b = Shape.picture({ of: q.of, p: {} }, s.front), w = s.front ? 430 : 600, h = w * .4; return `<svg viewBox="${-w / 2} ${-h * .93} ${w} ${h}" aria-hidden="true"><path class="was" transform="translate(${-b.mid})" d="${b.line}"/><g transform="translate(${-a.mid})"><path d="${a.body}"/><path d="${a.wheels}"/><path class="hub" d="${a.hubs}"/></g></svg>`; };
    const idea = (name, svg, f) => {
      let held = 0, long = false; const b = button('plate', '', e => { if (long) { long = false; return; } f(); hint(name); if (!e.detail) { const n = [...$('dbody').querySelectorAll('.ideas button')].find(n => n.getAttribute('aria-label') === name); if (n) n.focus(); } }), off = () => { clearTimeout(held); b.classList.remove('named'); }; b.innerHTML = svg; b.append(el('span', '', name)); b.setAttribute('aria-label', name);
      b.addEventListener('pointerdown', e => { long = false; if (e.pointerType === 'touch') held = setTimeout(() => { long = true; b.classList.add('named'); }, 350); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, off); b.addEventListener('contextmenu', e => e.preventDefault()); return b;
    };
    const all = () => [button('quiet', 'Smooth all work by hand', () => { if (!q.pulls.length) { hint(NONE); return; } whole(q.p, Shape.smooth(clone(q.pulls), .2), q.corners); hint('Smoother. Press again for more.'); }), button('quiet', 'Take away all work by hand', () => whole(q.p, [], q.corners))];
    function fill() {
      const B = $('dbody'), part = Shape.PARTS.find(p => p.id === tab), out = []; for (const b of $('dparts').children) { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
      if (part) {
        out.push(el('p', '', part.note)); for (const c of tab === 'face' && cos(eye.to ? eye.to.a : eye.a) < -.2 ? [...part.list].sort((a, b) => (b.of === 'tail') - (a.of === 'tail')) : part.list) { if (!has(c)) continue; const { l, i } = slide(c.name, c.lo, c.hi, -100, 100, 0); l.dataset.c = c.id; i.addEventListener('input', () => { begin(); busy = true; put(c.id, +i.value); see(c); show(); }); i.onchange = () => { busy = false; drawn = 0; end(); show(); }; out.push(l); }
        out.push(button('quiet', `Reset ${part.id === 'whole' ? 'these' : part.id === 'face' ? 'lamps and grille' : part.name.toLowerCase()}`, () => { begin(); for (const c of part.list) delete q.p[c.id]; end(); changed(); show(); }));
      } else if (tab === 'hand' && cut.on) {
        const { l, i, o } = slide('How far a change spreads', 'Close by', 'Far', 20, 80, spread * 100), set = () => { spread = +i.value / 100; o.textContent = `${i.value} cm`; i.style.setProperty('--f', `${(+i.value - 20) / 60}`); }; i.oninput = set; set();
        out.push(el('p', '', 'Drag the dots on the edge of the cut. The sheet round them follows in a soft curve. Drag anywhere else to turn the car.'), l, button('quiet', 'Close the cut', () => reveal(false)), ...all());
      } else if (tab === 'hand') {
        out.push(el('p', '', 'Shape the metal with your finger or the mouse. Both sides change together. Drag beside the car to turn it.'), pick('Tool', TOOLS, tool, id => { tool = id; hint(TOOLS.find(t => t.id === id).note); }));
        const { l, i, o } = slide('Size of the spot', 'Small', 'Large', 12, 48, brush * 100), set = () => { brush = +i.value / 100; o.textContent = `${i.value} cm`; i.style.setProperty('--f', `${(+i.value - 12) / 36}`); }; i.oninput = set; set(); out.push(l, ...all());
      } else {
        const g = el('div', 'dpicks ideas', ''); for (const s of Shape.IDEAS) g.append(idea(s.name, sketch(s), () => whole(s.p, []))); g.append(idea('Surprise me', '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="M6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01"/></svg>', () => whole(Shape.surprise(q.of), [])));
        const swap = button('quiet', `Started from: ${C ? C.s.name : ''}. Change`, () => { from = !from; fill(); }), list = el('p', '', 'The car you start from brings its engine, its wheels and its handling.'), cars = pick('Start from', CARS.map(c => ({ id: c.id, name: c.name })), q.of, id => { begin(); q.of = id; from = false; end(); wait(() => { fetch(); show(); }); }); swap.setAttribute('aria-expanded', `${from}`); list.hidden = cars.hidden = !from;
        out.push(swap, list, cars, el('p', '', `Pick a shape to begin with. The thin line is the car as it was. ${matchMedia('(hover: none)').matches ? 'Hold a picture to see its name.' : 'Point at a picture to see its name.'}`), g);
      }
      const y = filled === tab ? B.scrollTop : 0; filled = tab; B.replaceChildren(...out); show(); B.scrollTop = y;
    }
    const open = (id, swing) => { if (cut.on && id !== 'hand') { cut.on = false; cut.fresh = false; $('dcut').setAttribute('aria-pressed', 'false'); $('ddepth').hidden = true; $('dfacts').hidden = false; } const behind = id === 'face' && cos(eye.to ? eye.to.a : eye.a) < -.2; tab = id; if (swing && SHOW[id]) turn(behind ? 'back' : SHOW[id]); fill(); const b = [...$('dparts').children].find(b => b.dataset.tab === id); if (b) { const P = $('dparts'); P.scrollLeft = b.offsetLeft - (P.clientWidth - b.offsetWidth) / 2; } drawn = 0; if (id === 'hand') hint(TOOLS.find(t => t.id === tool).note); else if (!touched) hint('Drag a corner to change the car. Drag anywhere else to look around it.'); else hint(''); };
    /* a slider for what is at the other end of the car turns the camera there */
    const see = c => { const to = c.of ? ends[c.of] : c.id === 'flareR' || c.id === 'crownR' ? 'hind' : ''; if (to && !eye.to && cos(eye.a) * cos(VIEWS[to][0]) < .1) turn(to); };
    const hint = t => { const e = $('dtip'); e.textContent = t; e.hidden = !t; }, wait = f => { hint('Getting the car ready'); setTimeout(() => { if (on) { f(); hint(''); open(tab, false); } }, 40); };
    function ask(title, text, ways) { const d = $('dask'); $('dasks').textContent = title; $('daskp').textContent = text; $('daskb').replaceChildren(...ways.map(([n, f], i) => button(i ? 'quiet' : 'start', n, () => { d.close(); f(); }))); asked = ways[ways.length - 1][1]; d.showModal(); }

    /* ---- hands on the car ---- */
    const where = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    /* what part of the body is at a place on the screen: where it was on the car it started from (d, y, z), where it is now, and which way it faces */
    function touch(x, y) {
      ray.setFromCamera(new THREE.Vector2(x / wide * 2 - 1, 1 - y / high * 2), at.camera); const still = new Set([model.under, ...model.wheels.map(w => w.hub)]), list = []; model.group.updateMatrixWorld(true); for (const o of model.group.children) if (o.visible && !still.has(o)) o.traverse(m => { if (m.isMesh) list.push(m); });
      const h = ray.intersectObjects(list, false).find(h => cut.plane.distanceToPoint(h.point) > -.002); for (const [i, w] of model.wheels.entries()) { const f = ray.intersectObject(w.hub, true).find(h => cut.plane.distanceToPoint(h.point) > 0); if (f && (!h || f.distance < h.distance)) return { wheel: i, r: none(), p: f.point, n: none() }; } if (!h) return null; const W = spec.warp, nose = spec.wheelbase * (1 - spec.front) + W.over, t = [nose - h.point.x, -h.point.z, h.point.y];
      const r = [t[0], t[1], t[2]], rest = h.object === model.body && h.object.geometry.getAttribute('rest');
      if (rest && h.face) { const f = h.face, P = h.object.geometry.getAttribute('position'), T = [f.a, f.b, f.c].map(i => new THREE.Vector3().fromBufferAttribute(P, i)), b = THREE.Triangle.getBarycoord(h.object.worldToLocal(h.point.clone()), ...T, new THREE.Vector3()), n0 = C.s.wheelbase * (1 - C.s.front) + C.dF, w = b ? [b.x, b.y, b.z] : [1, 0, 0]; r.fill(0); [f.a, f.b, f.c].forEach((i, k) => { r[0] += w[k] * (n0 - rest.getX(i)); r[1] += w[k] * rest.getY(i); r[2] += w[k] * (rest.getZ(i) + C.s.cg); }); }
      else back(t).forEach((x, k) => { r[k] = x; });
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0); if (n.dot(ray.ray.direction) > 0) n.negate(); return { wheel: -1, r, p: h.point, n: [-n.x, -n.z, n.y] };
    }
    const partOf = t => { if (t.wheel >= 0) return 'wheels'; const [d, y0, z] = t.r, y = abs(y0), box = b => b && abs(y - b.y) < b.a + .02 && abs(z - b.z) < b.b + .02; if (d < C.dF && (box(C.lamp) && d < C.lamp.d1 + .1 || box(C.grille) && d < .4) || d > C.dR && box(C.tail) && d > C.tail.d0 - .1) return 'face'; return z > C.belt && d > C.cowl - .1 && d < C.end + .3 ? 'cabin' : d < C.dF - C.RF || d < C.cowl && z > C.HF + C.RF + .05 && y < C.HW * .75 ? 'nose' : d > C.dR + C.RR || d > C.end && y < C.HW * .7 ? 'tail' : 'sides'; };
    const near = (x, y) => { let b = none(), l = CLOSE; for (const d of (cut.on ? cut.dots : [...dots, ...corners]).filter(d => d.seen)) { const m = hypot(d.x - x, d.y - y) - (d.part === tab ? 4 : 0); if (m < l) { l = m; b = d; } } return b; };
    /* A dot goes where the finger is: the controls are turned until its place on the screen is the finger's, or as near as they can bring it */
    function drag(g, x, y) {
      const r = mine(g.dot), ids = g.dot.by.filter(id => has(Shape.BY[id])), p = { ...g.p }, P = { ...q, p, pulls: [] }, f = () => spot(Shape.warp(P), r, O), x0 = ids.map(id => p[id] || 0), at0 = f(), to = [at0[0] + x - g.x, at0[1] + y - g.y];
      for (let k = 0; k < 5; k++) {
        const o = f(), e = [to[0] - o[0], to[1] - o[1]], J = ids.map(id => { const was = p[id] || 0, s = was > 90 ? -5 : 5; p[id] = was + s; const a = f(); p[id] = was; return [(a[0] - o[0]) / s, (a[1] - o[1]) / s]; }), L = .012;
        const a = J[0][0] ** 2 + J[0][1] ** 2 + L, u = J[0][0] * e[0] + J[0][1] * e[1]; if (ids.length < 2) p[ids[0]] = clamp((p[ids[0]] || 0) + u / a, -100, 100); else { const b = J[0][0] * J[1][0] + J[0][1] * J[1][1], c = J[1][0] ** 2 + J[1][1] ** 2 + L, w = J[1][0] * e[0] + J[1][1] * e[1], D = a * c - b * b; p[ids[0]] = clamp((p[ids[0]] || 0) + (u * c - w * b) / D, -100, 100); p[ids[1]] = clamp((p[ids[1]] || 0) + (a * w - b * u) / D, -100, 100); }
      }
      ids.forEach((id, i) => { if (abs(p[id] - x0[i]) > .5) put(id, p[id]); else if (x0[i]) q.p[id] = x0[i]; else delete q.p[id]; }); show(); hint(ids.map(id => `${Shape.BY[id].name}: ${say(Shape.BY[id])}`).join(', '));
    }
    /* A corner goes where the finger is. It moves in the two directions that are seen best from here: length and height from the side, width and height from the front, length and width from above. Its twin on the other side goes along.
       The dot is the corner itself: where it is follows from the design alone, and the metal is stretched after it. So nothing has to be searched for, and nothing is left to settle when it is let go */
    function move(g, x, y) {
      const { dot: c, was } = g, n = [abs(cos(eye.a) * cos(eye.e)), abs(sin(eye.a) * cos(eye.e)), abs(sin(eye.e))], most = n.indexOf(max(...n)), axes = [0, 1, 2].filter(k => k !== most), by = was.slice(), to = [g.at[0] + x - g.x, g.at[1] + y - g.y], W = plainly(), f = b => knot(W, c, b);
      for (let k = 0; k < 4; k++) { const o = f(by), e = [to[0] - o[0], to[1] - o[1]], J = axes.map(a => { const b = by.slice(); b[a] += .02; const s = f(b); return [(s[0] - o[0]) / .02, (s[1] - o[1]) / .02]; }), D = J[0][0] * J[1][1] - J[1][0] * J[0][1]; if (abs(D) < 1) break; by[axes[0]] += (e[0] * J[1][1] - e[1] * J[1][0]) / D; by[axes[1]] += (J[0][0] * e[1] - J[0][1] * e[0]) / D; }
      const b = Shape.fit(C, q.corners || {}, c.id, by, axes);
      q.corners = { ...q.corners, [c.id]: b.map(v => +v.toFixed(4)) }; if (b.every(v => abs(v) < .003)) delete q.corners[c.id]; changed(); hint(`${c.name}: ` + axes.map(a => `${['length', 'width', 'height'][a]} ${plus(round(b[a] * (a ? 1 : c.id[1] > '1' || c.id === 'r1' ? 1 : -1) * 100))} cm`).join(', '));
    }
    /* Work by hand. Every pull is a smooth dent or swelling round one place, no deeper than its width allows, so the sheet never folds. Work near an earlier pull goes on with that one */
    const reach = t => { const l = hypot(...t.by), m = .5 * t.r; if (l > m) for (let k = 0; k < 3; k++) t.by[k] *= m / l; };
    const grip = (r, brush) => { const a = [r[0], abs(r[1]), r[2]], had = q.pulls.find(t => abs(t.r - brush) < .02 && hypot(t.at[0] - a[0], t.at[1] - a[1], t.at[2] - a[2]) < t.r * .3); if (had) return had; if (q.pulls.length >= Shape.MOST) { hint('This is as much as one car can take. Undo a spot first, or use a larger size.'); return null; } const t = { at: a.map(x => +x.toFixed(3)), by: [0, 0, 0], r: brush }; q.pulls.push(t); return t; };
    /* how far a place r goes for each metre of a pull beside it */
    const gain = (t, r) => { const f = by => Shape.warp({ ...q, pulls: [{ ...t, by }] }).at(r[0], abs(r[1]), r[2], [0, 0, 0]), o = f([0, 0, 0]); return [0, 1, 2].map(k => { const by = [0, 0, 0]; by[k] = .01; return max(.3, (f(by)[k] - o[k]) / .01); }); };
    function work(g, dt) {
      const t = touch(g.px, g.py); if (!t || !t.r) return; const a = [t.r[0], abs(t.r[1]), t.r[2]];
      if (tool === 'calm') { for (const o of q.pulls) { const l = hypot(o.at[0] - a[0], o.at[1] - a[1], o.at[2] - a[2]) / (.5 * (o.r + brush)); if (l < 1) for (let k = 0; k < 3; k++) o.by[k] *= exp(-5 * dt * (1 - l * l)); } q.pulls = q.pulls.filter(o => hypot(...o.by) > .002); changed(); return; }
      if (tool === 'smooth') { if (!q.pulls.length) { hint(NONE); return; } q.pulls = Shape.smooth(q.pulls, brush * dt ** .5, o => max(0, 1 - (hypot(o.at[0] - a[0], o.at[1] - a[1], o.at[2] - a[2]) / (.5 * (o.r + brush))) ** 2)); changed(); return; }
      const o = grip(t.r, brush); if (!o) return; const k = (tool === 'puff' ? .16 : -.16) * dt * (brush / .3) ** .5, n = t.n; o.by[0] += n[0] * k; o.by[1] += n[1] * (t.r[1] < 0 ? -1 : 1) * k; o.by[2] += n[2] * k; reach(o); changed();
    }
    const down = e => {
      if (plain && !e.target.closest('#dcomp')) compare(false);
      if (!model || e.target.closest('button,input')) return; if (e.pointerType === 'mouse' && e.button === 1) return; stage.setPointerCapture(e.pointerId); const [x, y] = where(e), g = { x, y, px: x, py: y, far: 0, kind: 'turn', dot: none(), p: {}, pull: none(), start: none(), by: [0, 0, 0], from: none(), side: 1 }; const name = $('dname'); if (document.activeElement === name) name.blur();
      for (const o of fingers.values()) if (o.kind !== 'turn') { if (o.far > 14) return; const s = held; o.kind = 'turn'; held = null; hot = null; if (s && s !== pack()) go(s); }      // a second finger right after the first: they mean to zoom
      fingers.set(e.pointerId, g); if (fingers.size > 1) { for (const o of fingers.values()) o.far = 99; return; } if (e.button === 2 || e.shiftKey) { g.kind = 'slip'; return; }
      const edge = cut.on && !plain ? near(x, y) : null; if (edge) { begin(); g.kind = 'edge'; g.pull = grip(edge.r, spread); g.side = edge.r[1] < 0 ? -1 : 1; g.start = onCut(x, y); if (g.pull) { g.by = g.pull.by.slice(); g.gain = gain(g.pull, edge.r); } eye.to = null; hot = edge; drawn = 0; return; }
      const d = tab === 'hand' || plain || cut.on ? null : near(x, y); if (d && d.side) { g.kind = 'corner'; g.dot = d; g.was = ((q.corners || {})[d.id] || [0, 0, 0]).slice(); g.at = [d.x, d.y]; eye.to = null; hot = d; begin(); drawn = 0; return; } if (d) { g.kind = 'dot'; g.dot = d; g.p = { ...q.p }; hot = d; begin(); drawn = 0; return; }
      if (tab === 'hand' && !plain && !cut.on) { const t = touch(x, y); if (!t || !t.r) return; begin(); g.kind = tool === 'pull' ? 'pull' : 'work'; if (g.kind === 'pull') { g.pull = grip(t.r, brush); g.from = t.p.clone(); g.side = t.r[1] < 0 ? -1 : 1; if (g.pull) g.by = g.pull.by.slice(); } }
    };
    const moved = e => {
      const g = fingers.get(e.pointerId), [x, y] = where(e); if (!g) { if (e.pointerType === 'mouse' && model && !fingers.size && e.target === at.sheet) { const d = near(x, y); if (d !== hot) { hot = d; drawn = 0; } stage.style.cursor = d ? 'pointer' : tab === 'hand' ? 'crosshair' : 'grab'; } return; }
      const dx = x - g.px, dy = y - g.py, was = [g.px, g.py]; g.px = x; g.py = y; g.far = max(g.far, hypot(x - g.x, y - g.y)); const px = 2 * lens() * tan(LENS * PI / 360) / high;      // metres to a pixel
      if (fingers.size > 1) { const o = [...fingers.values()].find(o => o !== g), l0 = hypot(was[0] - o.px, was[1] - o.py), l1 = hypot(x - o.px, y - o.py); free(); if (l0 > 20 && l1 > 20) eye.zoom = clamp(eye.zoom * l0 / l1, .22, 1.7); slip(dx / 2 * px, dy / 2 * px); return; }
      if (g.kind === 'slip') { free(); slip(dx * px, dy * px); return; } if (g.far < 4 && g.kind !== 'work') return;
      if (g.kind === 'turn') { free(); eye.a -= dx * .0075; eye.e = clamp(eye.e + dy * .0055, -.03, 1.5); drawn = 0; } else if (g.kind === 'dot') { touched = true; drag(g, x, y); } else if (g.kind === 'corner') { touched = true; move(g, x, y); }
      else if (g.kind === 'edge' && g.pull && g.start) { const p = onCut(x, y), s = g.start, t = g.pull; if (p) { t.by = g.by.map((b, k) => b + (p[k] - s[k]) * (k === 1 ? g.side : 1) / g.gain[k]); reach(t); touched = true; changed(); } }
      else if (g.kind === 'pull' && g.pull) { const c = at.camera, M = c.matrixWorld.elements, s = 2 * c.position.distanceTo(g.from) * tan(LENS * PI / 360) / high, a = (x - g.x) * s, b = (g.y - y) * s, wx = M[0] * a + M[4] * b, wy = M[1] * a + M[5] * b, wz = M[2] * a + M[6] * b, t = g.pull; t.by = [g.by[0] - wx, g.by[1] - wz * g.side, g.by[2] + wy]; reach(t); changed(); }
    }, slip = (x, y) => { eye.x = clamp(eye.x - x, -2.4, 2.4); eye.y = clamp(eye.y + y, -.7, 1); drawn = 0; };
    const up = e => {
      const g = fingers.get(e.pointerId); if (!g) return; fingers.delete(e.pointerId); for (const o of fingers.values()) { o.far = 99; o.x = o.px; o.y = o.py; } if (g.kind === 'corner') { hot = null; end(); drawn = 0; if (g.far >= 4) hint(''); else hint(`${g.dot.name}. Drag it, and the panels beside it follow.`); return; } if (g.kind === 'dot') { hot = null; end(); drawn = 0; if (g.far < 4) open(g.dot.part, false); else { if (tab !== g.dot.part) open(g.dot.part, false); hint(''); } return; }
      if (g.kind === 'pull' || g.kind === 'work' || g.kind === 'edge') { if (g.kind === 'edge') { hot = null; cut.fresh = false; drawn = 0; } q.pulls = q.pulls.filter(t => hypot(...t.by) > .002); end(); touched = true; return; } if (g.far < 4 && g.kind === 'turn' && e.type === 'pointerup' && tab !== 'hand' && !plain) { const t = touch(g.x, g.y); if (t) open(partOf(t), false); }
    };
    stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', moved); for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, up); stage.addEventListener('contextmenu', e => e.preventDefault()); stage.addEventListener('pointerleave', e => { if (!fingers.size && hot) { hot = null; drawn = 0; } });
    stage.addEventListener('wheel', e => { e.preventDefault(); free(); eye.zoom = clamp(eye.zoom * exp(clamp(e.deltaY, -120, 120) * .0016), .22, 1.7); drawn = 0; }, { passive: false });
    const compare = s => { if (plain === s || !model) return; plain = s; $('dcomp').classList.toggle('on', s); changed(); hint(s ? `This is the ${C.s.name} it started from. Tap Compare again to go back.` : ''); }, comp = $('dcomp'); let since = 0; comp.addEventListener('pointerdown', e => { comp.setPointerCapture(e.pointerId); since = plain ? 0 : e.timeStamp; compare(!plain); }); comp.addEventListener('pointerup', e => { if (e.timeStamp - since > 450) compare(false); }); for (const n of ['pointercancel', 'blur', 'keyup']) comp.addEventListener(n, () => compare(false)); comp.addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') compare(true); });
    $('dundo').onclick = undo; $('dredo').onclick = redo; $('dzero').onclick = () => { whole({}, []); hint('Back to the original. Undo brings your work back.'); }; $('dviews').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.view) turn(b.dataset.view === 'rear' ? 'back' : b.dataset.view); }); $('dparts').addEventListener('click', e => { const b = e.target.closest('button'); if (b && model) open(b.dataset.tab, true); });
    $('dcut').onclick = () => { if (model) { reveal(!cut.on); if (cut.on) turn([...$('dviews').children].find(b => b.dataset.view && b.getAttribute('aria-pressed') === 'true')?.dataset.view.replace('rear', 'back') || 'side'); } }; $('dcutr').addEventListener('input', e => { cut.t = +e.target.value / 100; cut.fresh = false; cut.anew = true; drawn = 0; depth(); });
    for (const t of TABS) { const b = button('', t.name, none); b.dataset.tab = t.id; b.onclick = null; $('dparts').append(b); } $('dname').addEventListener('focus', () => { if (/^My car( \d+)?$/.test($('dname').value)) setTimeout(() => $('dname').select(), 0); }); $('dname').addEventListener('input', () => { if (q) q.name = $('dname').value.trim(); }); $('dname').addEventListener('keydown', e => { if (e.code === 'Enter') $('dname').blur(); });
    $('dask').addEventListener('cancel', () => { const f = asked; if (f) f(); });
    addEventListener('keydown', e => { if (!on || $('dask').open) return; const text = document.activeElement === $('dname'); if (e.code === 'Escape') { e.preventDefault(); leave(); } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !text) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY' && !text) { e.preventDefault(); redo(); } });

    /* ---- in and out ---- */
    /* the picture, made when the page opens and again when a phone has taken its memory away */
    const light = () => { const s = Showroom.studio(exposure); if (!s) return false; at = s; s.renderer.setScissorTest(false); s.sheet.addEventListener('webglcontextlost', e => { e.preventDefault(); if (at === s && on) lost = true; }); stage.prepend(s.sheet); lost = false; size(); return true; };
    const dark = () => { const m = model, s = at; model = null; at = null; if (m) m.free(); if (s) { s.sheet.remove(); s.renderer.dispose(); s.renderer.forceContextLoss(); } };
    /* d: the design to go on with. old: it is one of those already kept */
    function start(d, old) {
      if (on) return true; on = true; q = clone(d); past = []; ahead = []; held = null; plain = false; hot = null; fingers.clear(); touched = old; tab = old ? 'whole' : 'ideas'; first = pack() + q.name; t100 = 0; Object.assign(eye, { a: .62, e: .17, zoom: 1, x: 0, y: 0, to: null }); C = Shape.look(q.of); $('dname').value = q.name; $('studio').hidden = false; $('dbody').replaceChildren(); $('dfacts').textContent = '';
      if (!light()) { on = false; $('studio').hidden = true; return false; } history(); cut.axis = 'y'; cut.t = .5; cut.was = { x: .3, y: .5, z: .5 }; reveal(false); for (const b of $('dviews').children) if (b.dataset.view) b.setAttribute('aria-pressed', `${b.dataset.view === 'corner'}`); wait(fetch); return true;
    }
    function close() { on = false; fingers.clear(); hint(''); dark(); $('studio').hidden = true; if ($('dask').open) $('dask').close(); }
    function save() { if (!model) return; end(); plain = false; const s = Shape.spec(q), t = Shape.sprint(s), d = Shape.tidy({ ...q, name: q.name || 'My car', t100: Number.isFinite(t) ? +t.toFixed(2) : 0 }); close(); done(d, ''); }
    function leave() { if (!on) return; if ($('dask').open) { $('dask').close(); return; } end(); if (!dirty() || !model) { close(); return; } ask('Save your changes?', 'You have changed the car since you last saved it.', [['Save changes', save], ['Discard changes', close], ['Keep editing', () => { }]]); }
    $('dsave').onclick = save; $('dleave').onclick = leave;
    /* once for every picture of the screen */
    function tick(dt) {
      if (!on) return; if (lost) { if (document.hidden) return; const m = model; dark(); if (m && light()) fetch(); else close(); return; } if (!at || !model) return; const r = stage.getBoundingClientRect(); if (abs(r.width - wide) > .5 || abs(r.height - high) > .5) size();
      const to = eye.to; if (to) { const k = still.matches ? 1 : 1 - exp(-dt * 7); let far = 0; for (const n of ['a', 'e', 'zoom', 'x', 'y']) { const l = to[n] - eye[n]; eye[n] += l * k; far = max(far, abs(l)); } if (far < .002) eye.to = null; drawn = 0; }
      for (const g of fingers.values()) if (g.kind === 'work' && fingers.size === 1) work(g, dt);
      if (stale) { apply(!slow); t100 = 0; } else if (fine > 0 && !fingers.size) { fine -= dt; if (fine <= 0 && slow) apply(true); } else if (!t100 && !fingers.size && !plain && (idle += dt) > .5) { const t = Shape.sprint(spec); t100 = Number.isFinite(t) ? t : 99; facts(); history(); }
      if (drawn > 2) return; drawn++; aim(); cleave(); place(); at.renderer.render(at.scene, at.camera);
    }
    /* d: one of those kept, to be done away with */
    const remove = d => ask('Delete this car?', `${d.name} will be gone for good.`, [['Delete it', () => done(null, d.id)], ['Keep it', () => { }]]);
    return { start, remove, tick, leave, save, get open() { return on; }, get design() { return q; }, get ready() { return on && !!model && !stale; }, get spec() { return spec; }, cut, edge: () => cut.dots.filter(d => d.seen).map(d => ({ id: cut.dots.indexOf(d), x: d.x, y: d.y, r: d.r })), dots: () => [...dots, ...corners].filter(d => d.seen).map(d => ({ id: d.id, side: d.side || 0, x: d.x, y: d.y })), show: id => open(id, true), eye };
  }
  const Designer = { make };
  window.Designer = Designer;
})();
