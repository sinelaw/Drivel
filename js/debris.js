/* What flies when something is run over or hits a rock: splinters and bark, leaves and needles, chips of stone, dust, and snow shaken off the branches. The pieces are only to be looked at. They fall, bounce and
   flutter by the laws of motion, but push nothing. smash.js says what happened, in things.tell. */
(function () {
  const { sin, cos, PI, min, max, abs, sqrt, hypot, random, floor } = Math, G = 9.81, any = v => (random() - 0.5) * 2 * v, pick = L => L[floor(random() * L.length)];
  const WOOD = [[0.52, 0.36, 0.19], [0.60, 0.43, 0.24], [0.45, 0.30, 0.16]], BARK = [[0.11, 0.085, 0.065], [0.16, 0.125, 0.095]], DEAD = [[0.30, 0.27, 0.23], [0.38, 0.33, 0.27]], STONE = [[0.24, 0.23, 0.21], [0.32, 0.30, 0.28], [0.18, 0.17, 0.16]], PAINT = [[0.72, 0.71, 0.68], [0.60, 0.59, 0.56], [0.50, 0.06, 0.03]], FLESH = [[0.16, 0.27, 0.08], [0.24, 0.36, 0.13], [0.10, 0.17, 0.05]];
  /* the colours of what flutters down, and the length and width of a piece in metres */
  /** type Leaf = { c: Number[][], l: Number, w: Number } */
  /** const LEAVES: Dict<Leaf> */
  const LEAVES = { needle: { c: [[0.055, 0.095, 0.035], [0.08, 0.12, 0.045], [0.035, 0.065, 0.03]], l: 0.17, w: 0.05 }, leaf: { c: [[0.10, 0.15, 0.035], [0.15, 0.18, 0.045], [0.07, 0.11, 0.03]], l: 0.15, w: 0.09 }, gold: { c: [[0.50, 0.25, 0.04], [0.42, 0.17, 0.03], [0.55, 0.34, 0.07]], l: 0.14, w: 0.09 }, palm: { c: [[0.10, 0.16, 0.035], [0.16, 0.19, 0.06], [0.30, 0.21, 0.09]], l: 0.36, w: 0.035 }, dry: { c: [[0.20, 0.17, 0.075], [0.15, 0.15, 0.06]], l: 0.075, w: 0.03 } };

  /* A pool of pieces of one shape. drag: how much the air holds them, for each second. flat: they are leaves, which sail and tumble */
  class Pool {
    constructor(W, geo, n, flat) {
      this.flat = flat; this.n = n; this.k = 0; this.live = 0; this.P = Array.from({ length: n }, () => ({ on: false, p: [0, 0, 0], v: [0, 0, 0], s: [1, 1, 1], q: new THREE.Quaternion(), w: new THREE.Vector3(), t: 0, life: 0, z: 0, own: 0 })); this.mat = new THREE.MeshLambertMaterial({ side: flat ? THREE.DoubleSide : THREE.FrontSide });
      const m = this.mesh = new THREE.InstancedMesh(geo, this.mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.frustumCulled = false; m.castShadow = !flat; m.receiveShadow = true; m.visible = false; m.count = n; const zero = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, zero); W.add(m); this.M = new THREE.Matrix4(); this.Z = zero; this.c = new THREE.Color(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.r = new THREE.Quaternion();
    }
    /* z: height of the ground there */
    add(p, v, s, colour, life, z, spin) {
      const i = this.k, o = this.P[i], g = (this.flat ? 1.1 : 0.8) + random() * 0.6; this.k = (i + 1) % this.n; if (!o.on) this.live++; o.on = true; o.p = p; o.v = v; o.s = s; o.t = 0; o.life = life; o.z = z; o.own = random() * 6; o.q.set(any(1), any(1), any(1), any(1)).normalize(); o.w.set(any(spin), any(spin), any(spin)); this.c.setRGB(min(1, colour[0] * g), min(1, colour[1] * g), min(1, colour[2] * g)); this.mesh.setColorAt(i, this.c); const { instanceColor: C } = this.mesh; if (C) C.needsUpdate = true;
    }
    tick(dt, wind) {
      if (!this.live) { this.mesh.visible = false; return; } this.mesh.visible = true;
      this.P.forEach((o, i) => {
        if (!o.on) return; o.t += dt; if (o.t > o.life) { o.on = false; this.live--; this.mesh.setMatrixAt(i, this.Z); return; } const { p, v, s, q, w } = o, lies = p[2] <= o.z + 0.02 && abs(v[2]) < 0.5;
        if (!lies) { if (this.flat) { const k = min(1, dt * 3.2), a = o.t * 5 + o.own; for (let j = 0; j < 2; j++) v[j] += (wind[j] * 0.6 + (j ? cos(a * 0.8) : sin(a)) * 0.9 - v[j]) * k; v[2] += (-1.3 - 0.5 * sin(a * 1.7) - v[2]) * k; } else { const k = 1 - min(1, dt * 0.35); v[0] *= k; v[1] *= k; v[2] -= G * dt; } const l = w.length(); if (l > 1e-3) q.premultiply(this.r.setFromAxisAngle(this.a.copy(w).divideScalar(l), l * dt)); }
        for (let j = 0; j < 3; j++) p[j] += v[j] * dt; if (p[2] < o.z + 0.015) { p[2] = o.z + 0.015; v[2] = this.flat ? 0 : abs(v[2]) * 0.32; v[0] *= 0.55; v[1] *= 0.55; w.multiplyScalar(this.flat ? 0 : 0.5); if (v[2] < 0.5) { v[0] = v[1] = v[2] = 0; w.set(0, 0, 0); } }
        const e = min(1, (o.life - o.t) / 0.6); this.mesh.setMatrixAt(i, this.M.compose(this.a.set(p[0], p[1], p[2]), q, this.b.set(s[0] * e, s[1] * e, s[2] * e)));
      }); this.mesh.instanceMatrix.needsUpdate = true;
    }
    dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.dispose(); this.mat.dispose(); }
  }

  class Debris {
    /* W: the world's group. ground(x, y): height of the land. puffs: the clouds of dust */
    constructor(W, ground, puffs, low) {
      const chip = new THREE.BufferGeometry(), P = [[1, 0, 0], [-1, 0.15, 0], [-0.1, 0.5, 0.35], [0.1, -0.5, 0.3], [0, 0.05, -0.5]], F = [[0, 2, 3], [1, 3, 2], [0, 4, 2], [0, 3, 4], [1, 2, 4], [1, 4, 3]]; chip.setAttribute('position', new THREE.Float32BufferAttribute(F.flatMap(f => f.flatMap(i => P[i].map(v => v / 2))), 3)); chip.computeVertexNormals();
      const blade = new THREE.BufferGeometry(), Q = [[-0.5, 0, 0], [-0.1, 0.5, 0.18], [0.5, 0, 0.1], [-0.1, -0.5, 0.18]]; blade.setAttribute('position', new THREE.Float32BufferAttribute([0, 2, 1, 0, 3, 2].flatMap(i => Q[i]), 3)); blade.computeVertexNormals();          // a leaf, folded a little along its middle
      this.chips = new Pool(W, chip, low ? 120 : 320, false); this.leaves = new Pool(W, blade, low ? 200 : 640, true); this.ground = ground; this.puffs = puffs; this.few = low ? 0.45 : 1;
    }
    /* n pieces out of a ball of radius r around p, moving along with v */
    chip(n, p, r, v, burst, L, long, wide, life = 5) { for (let i = 0; i < n * this.few; i++) { const x = p[0] + any(r), y = p[1] + any(r), z = p[2] + any(r), k = -0.1 + random() ** 1.4 * 1.4, s = 0.35 + random() ** 1.6 * 1.1, a = random() * 2 * PI, b = burst * sqrt(random()); this.chips.add([x, y, z], [v[0] * k + cos(a) * b, v[1] * k + sin(a) * b, v[2] * 0.4 + random() * burst * 0.9 + 0.5], [long * s, wide * (0.5 + random() * 0.8), wide * (0.4 + random() * 0.6)], pick(L), life * (0.6 + random() * 0.7), this.ground(x, y), 16); } }
    leaf(n, at, v, burst, kind) { const q = LEAVES[kind]; if (!q) return; for (let i = 0; i < n * this.few; i++) { const p = at(), k = 0.15 + random() * 0.75, s = 0.7 + random() * 0.7; this.leaves.add(p, [v[0] * k + any(burst), v[1] * k + any(burst), v[2] * 0.3 + any(burst) + burst * 0.4], [q.l * s, q.w * s, q.w * s], pick(q.c), 3.5 + random() * 4.5, this.ground(p[0], p[1]), 9); } }
    /* e: one of things.tell. snow: how white the land is, 0 to 1 */
    on(e, snow, rain) {
      const t = e.t, of = t.sort, kind = of ? of.leaf : '', v = e.v, hard = min(e.hard, 45), P = this.puffs, wood = kind === 'cactus' ? FLESH : kind === 'bare' ? DEAD : kind === 'post' && t.r < .1 ? PAINT : WOOD, bark = kind === 'cactus' ? FLESH : kind === 'post' ? wood : BARK, size = t.size, r = max(0.03, t.r), dust = (p, s, a, c, w = 0.5) => P.add([...p], [v[0] * 0.18 + any(w), v[1] * 0.18 + any(w), 0.4 + random() * w], s, a, c, 1.1 + random() * 0.8), white = [0.86, 0.89, 0.94];
      const crown = () => { const h = size * (0.25 + 0.7 * random()), w = (of ? of.wide : 0.2) * size * 0.85 * sqrt(random()), a = random() * 2 * PI; return [t.x + cos(a) * w, t.y + sin(a) * w, t.z + h]; };
      if (e.what === 'break') {
        const n = min(1, 0.25 + r * 4); this.chip(70 * n, e.p, r + 0.08, v, 2.5 + hard * 0.14, wood, 0.16 + r * 1.6, 0.03 + r * 0.17, 6); if (kind !== 'cactus' && kind !== 'post') this.chip(26 * n, e.p, r + 0.1, v, 2 + hard * 0.1, BARK, 0.07 + r * 0.5, 0.04 + r * 0.2, 6);
        this.leaf(50 + 190 * n, crown, [v[0] * 0.25, v[1] * 0.25, 0], 1.2, kind); for (let i = 0; i < 5; i++) dust([e.p[0] + any(0.3), e.p[1] + any(0.3), e.p[2] + any(0.3)], 0.5 + r, 0.22, kind === 'cactus' ? [0.42, 0.50, 0.30] : [0.55, 0.46, 0.34]);
        if (snow > 0.3 && kind !== 'post') for (let i = 0; i < 16; i++) dust(crown(), 0.9 + size * 0.05, 0.4 * snow, white, 0.8);
      } else if (e.what === 'land') {
        const q = e.trunk; if (!q) return; const on = () => { const p = q.along(q.cut + q.len * (0.15 + 0.85 * random())), w = (of ? of.wide : 0) * size * 0.6; return [p[0] + any(w), p[1] + any(w), max(p[2], this.ground(p[0], p[1])) + 0.1 + random() * w]; };
        this.leaf(min(120, size * 9), on, [0, 0, 1.5], 1.6, kind); this.chip(min(14, size), e.p, 0.4, [0, 0, 1], 2.2, bark, 0.10 + r * 0.5, 0.03, 4); const n = min(14, 3 + size * 0.7); if (rain < 0.4) for (let i = 0; i < n; i++) dust(on(), 0.8 + size * 0.06, snow > 0.3 ? 0.4 : 0.20, snow > 0.3 ? white : [0.45, 0.38, 0.27], 1.2);
      } else if (e.what === 'bush') {
        const w = size * 0.3, at = () => [t.x + any(w), t.y + any(w), t.z + t.sunk + random() * size * 0.55]; this.leaf(16 + size * 14, at, [v[0] * 0.7, v[1] * 0.7, 1], 1.4, kind); if (of && of.hard) this.chip(4 + size * 2, [t.x, t.y, t.z + t.sunk + 0.25], w, v, 1.5, BARK, 0.16, 0.012, 4); if (snow > 0.3) for (let i = 0; i < 6; i++) dust(at(), 0.7, 0.35, white);
      } else if (e.what === 'rock') {
        if (hard < 1.5) return; const n = min(1, hard / 14); this.chip(26 * n, e.p, 0.12, [v[0] * -0.12, v[1] * -0.12, 0], 1.5 + hard * 0.22, STONE, 0.05 + 0.07 * n, 0.035 + 0.04 * n, 5); for (let i = 0; i < 2 + 5 * n; i++) dust([e.p[0] + any(0.2), e.p[1] + any(0.2), e.p[2] + any(0.2)], 0.4 + 0.5 * n, 0.12 + 0.2 * n, [0.52, 0.48, 0.42], 1);
      } else if (e.what === 'knock' && hard > 1.5) { this.chip(min(12, hard), e.p, 0.1, [v[0] * 0.2, v[1] * 0.2, 0], 2, bark, 0.08, 0.03, 4); if (!t.gone) this.leaf(min(60, hard * 4), crown, [0, 0, 0], 0.5, kind); }          // it shakes
    }
    tick(dt, wind) { this.chips.tick(dt, wind); this.leaves.tick(dt, wind); }
    dispose() { this.chips.dispose(); this.leaves.dispose(); }
  }
  window.Debris = Debris;
})();
