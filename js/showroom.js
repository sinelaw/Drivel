/* The pictures of the cars in the menu. They are drawn while the menu is open, from the same models that are driven: on a canvas of their own that is not on the page, all beside
   each other, and copied from there to their places. The cars stand still, each on its own springs as the physics settles it, and it is the camera that walks round them. */
(function () {
  const { cos, sin, min, max, floor, PI } = Math;
  const SHEET = 512, LOOK = 0.62, TALL = 0.52, ACROSS = 2;            // pixels of a car's drawings, the best side of a car for a picture that does not turn, how high a picture is for its width, and how many are drawn beside each other
  const flat = (x, y, slot, o) => { o.z = o.nx = o.ny = o.crr = o.surf = o.h = 0; o.nz = o.mu = 1; o.rib = o.hole = false; return o; };
  /** function none<a>() => a | Null */
  const none = () => null;
  /** function some<a>(x: a) => a | Null */
  const some = x => x;

  /* what the paint reflects: a dark hall with a long lamp overhead, one at each side and a pale floor */
  function hall(renderer) {
    const room = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    const box = (w, h, d, x, y, z, glow, side) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(glow), side })); o.position.set(x, y, z); room.add(o); };
    box(24, 10, 24, 0, 4, 0, 0.12, THREE.BackSide); box(24, 0.1, 24, 0, -0.9, 0, 0.30, THREE.FrontSide); box(9, 0.1, 2.6, 0, 8.4, 0, 7, THREE.FrontSide); for (const s of [1, -1]) { box(9, 2.2, 0.1, 0, 4.6, s * 11, 3.6, THREE.FrontSide); box(0.1, 1.6, 7, s * 11, 4.4, 0, 3.4, THREE.FrontSide); }
    const env = pm.fromScene(room, 0.02); pm.dispose(); return env;
  }
  /* the canvas, the hall and the camera, with room for the cars. Null where the browser has no more graphics to give */
  function studio(exposure) {
    const sheet = document.createElement('canvas');
    try {
      const renderer = new THREE.WebGLRenderer({ canvas: sheet, antialias: true, alpha: true }), scene = new THREE.Scene(), W = new THREE.Group(), camera = new THREE.PerspectiveCamera(11.3, 1 / TALL, 1, 40), sun = new THREE.DirectionalLight(0xfff4e4, 1.0);
      renderer.debug.checkShaderErrors = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = exposure; renderer.setClearColor(0, 0); renderer.setScissorTest(true);
      scene.environment = hall(renderer).texture; W.rotation.x = -PI / 2; sun.position.set(3, 7, 4); scene.add(W, sun); return some({ sheet, renderer, scene, W, camera, wide: 0, high: 0 });
    } catch (e) { console.error(e); return null; }
  }

  /* cards: each car, its colour and the canvas its picture goes on. stand(car, model, far): puts a model where the physics has its car. exposure: as in the game */
  function open(cards, stand, exposure) {
    const still = matchMedia('(prefers-reduced-motion: reduce)'), hang = list => list.map(({ spec, colour, canvas }) => ({ spec, colour, canvas, g: canvas.getContext('2d'), model: none(), ready: false, done: false })); let slots = hang(cards);
    let place = none(), closed = false, busy = false, wait = 0, slow = 0, tired = false, era = 0;      // closed: there are no graphics for it. busy: a car is being made ready. tired: the pictures were too much, so they stand still. era: counts the times all was given back
    const inSight = s => { const r = s.canvas.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
    const only = s => { for (const o of slots) { const m = o.model; if (m) m.group.visible = o === s; } };

    /* One car at a time, and only when its picture is in sight. The browser gets its shaders ready on the side, so the menu's camera does not stop for them. */
    function fetch(s, colour /*: Number */, at) {
      const car = new Phys.Car(s.spec, flat), model = CarModel.build(s.spec, colour, SHEET), now = era; car.reset(0, 0, 0); for (let i = 0; i < 400; i++) car.step(0.001);
      stand(car, model, false); at.W.add(model.group); s.model = some(model); busy = true; only(s);
      const go = () => { if (now === era) { s.ready = true; busy = false; } }; const { renderer, scene, camera } = at;
      if (renderer.extensions.has('KHR_parallel_shader_compile')) renderer.compileAsync(scene, camera).then(go, go); else { renderer.compile(scene, camera); setTimeout(go, 10); }   // Firefox can't say when they are ready, and three.js would complain of that
    }
    /* angle: how far the menu's camera has come round */
    function tick(dt, angle) {
      if (closed) return; const want = slots.filter(inSight); if (!want.length) return;
      if (!place) { const p = studio(exposure); place = p; if (!p) { closed = true; return; } p.sheet.addEventListener('webglcontextlost', () => { if (place === p) drop(); }); } const at = place; if (!at) return;
      const next = want.find(s => !s.model); wait--; if (next && !busy && wait < 0) { fetch(next, next.colour, at); wait = 3; }
      if (!next && !busy && !tired) { slow = min(60, max(0, slow + (dt > 0.024 ? 1 : -0.6))); if (slow === 60) { tired = true; for (const s of slots) s.done = false; } }
      const rest = tired || still.matches, due = []; for (const s of want) if (s.ready && !(rest && s.done)) due.push(s); if (!due.length) return; const a = rest ? LOOK : angle, { renderer, scene, camera, sheet } = at;
      const w = max(8, Math.round(due[0].canvas.clientWidth * min(2, devicePixelRatio || 1))), h = Math.round(w * TALL), wide = w * ACROSS, high = h * Math.ceil(slots.length / ACROSS); if (at.wide !== wide || at.high !== high) { at.wide = wide; at.high = high; renderer.setSize(wide, high, false); }
      camera.position.set(cos(a) * 14.2, 2.75, -sin(a) * 14.2); camera.lookAt(0, 0.60, 0);
      const spot = i => ({ x: i % ACROSS * w, y: floor(i / ACROSS) * h });
      for (const [i, s] of due.entries()) { const { x, y } = spot(i); only(s); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, camera); }
      for (const [i, s] of due.entries()) { const { x, y } = spot(i), c = s.canvas, g = s.g; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } if (g) { g.clearRect(0, 0, w, h); g.drawImage(sheet, -x, y + h - high); } s.done = true; }
    }
    /* gives the models and their graphics memory back. The pictures stay on the page until they are drawn again. */
    function drop() { era++; busy = false; for (const s of slots) { const m = s.model; if (m) m.free(); s.model = null; s.ready = s.done = false; } const at = place; place = null; if (at) { at.renderer.dispose(); at.renderer.forceContextLoss(); } }
    /* other cars to show: the player has designed one, or done away with one */
    const show = cards => { drop(); tired = false; slow = 0; slots = hang(cards); };
    return { tick, drop, show, get state() { return { pictures: slots.filter(s => s.done).length, models: slots.filter(s => s.model !== null).length, still: tired || still.matches }; } };
  }
  const Showroom = { open, studio };
  window.Showroom = Showroom;
})();
