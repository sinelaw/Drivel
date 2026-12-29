/* What marks a race course on the open road: an arch at the start and one at the finish, flags along both edges, and boards with an arrow before each junction. */
(function () {
  const { hypot, atan2, abs, PI, floor } = Math, RED = '#9e2a27', BOARDS = [45, 14], IVORY = '#f1eee4';
  const board = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (g) paint(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }); };
  /* a flat board standing upright, read by those who drive the way (dx, dy) */
  const upright = (o, x, y, z, dx, dy) => { o.matrixAutoUpdate = false; o.matrix.makeBasis(new THREE.Vector3(dy, -dx, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-dx, -dy, 0)).setPosition(x, y, z); return o; };
  /* net: the roads, see roadgen.js. race: see race.js. c: its course */
  function build(T, net, race, c) {
    const W = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0xb9bdb8, roughness: 0.5, metalness: 0.4 }), posts = [], flags = [[], []], L = Track.spot(), unit = new THREE.CylinderGeometry(1, 1, 1, 8).rotateX(PI / 2), M = () => new THREE.Matrix4();
    /* the road at d metres along the course: its middle, half its width, and the way to go */
    const at = d => { const m = Math.min(race.index(d), c.M - 2), u = (d - c.at[m]) / (c.at[m + 1] - c.at[m] || 1), x = c.x[m] + (c.x[m + 1] - c.x[m]) * u, y = c.y[m] + (c.y[m + 1] - c.y[m]) * u, dx = c.x[m + 1] - c.x[m], dy = c.y[m + 1] - c.y[m], l = hypot(dx, dy) || 1; T.locate(x, y, 11, L); const tx = dx / l, ty = dy / l, w = L.tx * tx + L.ty * ty < 0 ? -1 : 1, off = w * L.d; return { x: x + ty * off, y: y - tx * off, tx, ty, hw: T.hw[L.i], corner: !!net.runOf(L.i)?.kind }; };
    const post = (x, y, z, r, h) => posts.push(M().makeScale(r, r, h).setPosition(x, y, z + h / 2));
    const arch = (d, text, colour, ink) => {
      const p = at(d), e = p.hw + 1.1, ends = [1, -1].map(s => [p.x - p.ty * e * s, p.y + p.tx * e * s]), z = ends.map(([x, y]) => net.surface(x, y)), top = Math.max(...z) + 5; ends.forEach(([x, y], k) => post(x, y, z[k] - 0.3, 0.13, top - z[k] + 1.5));
      const face = board(1024, 112, (g, w, h) => { g.fillStyle = colour; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.font = '600 78px "Jost","Century Gothic",sans-serif'; g.textAlign = 'center'; g.fillText(text, w / 2, 84); if (text === 'FINISH') for (let i = 0; i < 40; i++) { const k = i % 8, r = floor(i / 8); if ((k + r) % 2 === 0) for (const x of [k * 22, w - 176 + k * 22]) g.fillRect(x, r * 22.4, 22, 22.4); } });
      for (const s of [1, -1]) W.add(upright(new THREE.Mesh(new THREE.PlaneGeometry(2 * e, 1.15), face), p.x - p.tx * 0.06 * s, p.y - p.ty * 0.06 * s, top + 0.6, p.tx * s, p.ty * s));
      /* a line across the road */
      const n = 16, P = [], I = [], C = []; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = P.length / 3; for (const [u, v] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) { const s = (u / n * 2 - 1) * p.hw, f = (v - 1) * 0.5, x = p.x - p.ty * s + p.tx * f, y = p.y + p.tx * s + p.ty * f; P.push(x - p.x, y - p.y, net.surface(x, y) + 0.02); const k = (i + j) % 2 ? 0.02 : 0.8; C.push(k, k, k); } I.push(a, a + 1, a + 2, a, a + 2, a + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); o.position.set(p.x, p.y, 0); o.receiveShadow = true; W.add(o);
    };
    arch(race.start, 'START', RED, IVORY); arch(race.end, 'FINISH', IVORY, '#16201b');
    for (let d = race.start + 30, n = 0; d < race.end - 10; d += 25, n++) { const p = at(d); if (p.corner || c.turns.some(q => BOARDS.some(b => abs(c.at[q.m] - b - d) < 16))) continue; for (const s of [1, -1]) { const e = p.hw + 0.95, x = p.x - p.ty * e * s, y = p.y + p.tx * e * s, z = net.surface(x, y); post(x, y, z - 0.2, 0.028, 2.0); flags[(n + (s > 0 ? 1 : 0)) % 2].push(M().makeBasis(new THREE.Vector3(-p.ty * s, p.tx * s, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(p.tx * s, p.ty * s, 0)).setPosition(x, y, z + 1.42)); } }
    /* a pennant, pointing away from the road */
    const pennant = new THREE.BufferGeometry(); pennant.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.34, 0, 0, -0.26, 0, 1.05, 0.04, 0], 3)); pennant.setIndex([0, 1, 2]); pennant.computeVertexNormals();
    const many = (g, m, list, shade) => { const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((q, i) => o.setMatrixAt(i, q)); o.castShadow = shade; o.computeBoundingSphere(); W.add(o); };
    const arrows = [-2, -1, 0, 1, 2].map(k => board(256, 160, (g, w, h) => { g.fillStyle = IVORY; g.fillRect(0, 0, w, h); g.strokeStyle = RED; g.lineWidth = 10; g.strokeRect(9, 9, w - 18, h - 18); g.translate(w / 2, h / 2); g.rotate(-k * PI / 4 - PI / 2); g.lineWidth = 24; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(-54, 0); g.lineTo(34, 0); g.stroke(); g.fillStyle = RED; g.beginPath(); g.moveTo(62, 0); g.lineTo(18, 40); g.lineTo(18, -40); g.closePath(); g.fill(); })), panel = new THREE.PlaneGeometry(1.76, 1.1);
    for (const q of c.turns) { const a = c.at[q.m]; if (a > race.end || a < race.start) continue; const k = Math.max(-2, Math.min(2, Math.round(q.turn / (PI / 4)))); for (const back of BOARDS) { if (a - back < race.start + 5) continue; const p = at(a - back); for (const s of [1, -1]) { const e = p.hw + 1.9, x = p.x - p.ty * e * s, y = p.y + p.tx * e * s, z = net.surface(x, y); W.add(upright(new THREE.Mesh(panel, arrows[k + 2]), x, y, z + 1.65, p.tx, p.ty)); post(x + p.tx * 0.06, y + p.ty * 0.06, z - 0.2, 0.04, 2.3); } } }
    many(unit, steel, posts, true); [RED, IVORY].forEach((q, k) => { if (flags[k].length) many(pennant, new THREE.MeshStandardMaterial({ color: q, roughness: 0.8, side: THREE.DoubleSide }), flags[k], false); });
    W.userData.moves = true; return W;
  }
  const free = W => { W.removeFromParent(); W.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) { const map = m.map; if (map) map.dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); }); };
  const Course = { build, free };
  window.Course = Course;
})();
