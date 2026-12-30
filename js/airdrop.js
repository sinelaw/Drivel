/* Setting the car down at a place chosen on the map. The car is only put in the air above it, standing still: gravity, its springs and the ground do the rest, as after any jump. */
(function (root) {
  const { hypot, max, abs, atan2 } = Math;
  const HIGH = 3.5, SLOPE = 0.15, STEEP = 0.45;                                    // metres under the car; slopes from which it is turned to face downhill, and from which it can't be sure to stay put
  const FEEL = { z: 0, nx: 0, ny: 0, nz: 1, mu: 1, crr: 0, surf: 0, rib: false, hole: false, h: 0 }, SPOT = { i: 0, u: 0, s: 0, d: 0, h: 0, tx: 1, ty: 0, rib: false };
  /* Where exactly a car would come down for a place, and how it would stand there. A circuit has solid ground only between its walls, so there it is the nearest good stretch of track.
     kind: 'road', 'land' or 'sea'. slope: how steep it is. short: metres from the place itself. s, d: for a circuit, how far round and across */
  /** type Landing = { x: Number, y: Number, z: Number, yaw: Number, kind: String, slope: Number, short: Number, s: Number, d: Number } */
  const landing = (T, car, to) => {
    const net = T.net;
    if (!net) {
      const r = root.Guide.seek(T, car, to).next().value, l = r.line, i = r.end * 2 % T.N; return { x: l.x[r.end], y: l.y[r.end], z: T.z[i], yaw: atan2(T.ty[i], T.tx[i]), kind: 'road', slope: 0, short: r.short, s: i * T.ds, d: l.off[r.end] };
    }
    const { x, y } = to; net.ensure(x, y, 400); T.ground(x, y, 11, FEEL); const { z, nx, ny, nz } = FEEL, slope = hypot(nx, ny) / nz; T.locate(x, y, 11, SPOT); const on = abs(SPOT.d) < T.hw[SPOT.i] + 1, sea = z < 0; let yaw = car.yaw;
    if (on) yaw = atan2(SPOT.ty, SPOT.tx) + (SPOT.d > 0 ? Math.PI : 0); else if (!sea && slope > SLOPE) yaw = atan2(ny, nx);          // traffic keeps right. Across a slope a car would roll over
    return { x, y, z: max(0, z), yaw, kind: sea ? 'sea' : on ? 'road' : 'land', slope, short: 0, s: 0, d: 0 };
  };
  /* Puts the car in the air there */
  const drop = (T, car, at) => {
    if (!T.net) T.place(car, at.s, at.d); else car.reset(at.x, at.y, at.yaw);
    if (at.kind === 'sea') { car.q = [Math.cos(at.yaw / 2), 0, 0, Math.sin(at.yaw / 2)]; car.rot(); car.p[2] = car.spec.cg; } car.p[2] += HIGH;
    for (const w of car.w) { w.c = -0.11; w.Fz = 0; }                              // nothing holds the wheels up there: they hang as far down as the suspension lets them
  };
  const Airdrop = { landing, drop, HIGH, STEEP };
  root.Airdrop = Airdrop; if (typeof module !== 'undefined') module.exports = Airdrop;
})(typeof window !== 'undefined' ? window : globalThis);
