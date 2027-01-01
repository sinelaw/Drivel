/* A spectator's body: how its proportions are set, how its joints move, and the movements it knows. people.js puts the crowd at the track with it, and tools/people/studio.js draws it, tries changes and writes them back here.
   All angles are of real joints, in degrees, and stay within what a joint can do. */
(function () {
  const { sin, cos, PI, min, max, abs, hypot, atan2, sqrt, acos, exp } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, RAD = PI / 180;
  /* 0 hips, 1 spine, 2 chest, 3 neck, 4 head. Then an arm of eleven: collar bone, upper arm (upper, lower), forearm (upper, lower), hand, index finger (two parts), the other fingers (two parts), thumb. Then a leg of three: thigh, shin, foot. Last a phone. */
  const NB = 34, ARM = [5, 16], LEG = [27, 30], PHONE = 33, PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 8, 9, 10, 11, 10, 13, 10, 2, 16, 17, 18, 19, 20, 21, 22, 21, 24, 21, 0, 27, 28, 0, 30, 31, 2], DOWN = [0, -1, 0];

  /* small matrix helpers, row major 3x3 */
  const mul = (a, b) => [a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8], a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8], a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8]];
  const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]], back = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], far = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const unit = v => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, level = (v, u) => unit(plus(v, u, -dot(v, u)));       // level: the part of v square to u
  const turn = (u, a) => { const c = cos(a), s = sin(a), t = 1 - c, [x, y, z] = u; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
  const euler = (p, y, r) => mul(turn([0, 1, 0], y), mul(turn([1, 0, 0], p), turn([0, 0, 1], r)));
  const aim = (a, b) => { const x = cross(a, b), s = hypot(x[0], x[1], x[2]), c = dot(a, b); return s < 1e-5 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : turn([x[0] / s, x[1] / s, x[2] / s], atan2(s, c)); };
  /* the turn that brings direction a to b, and p, which is square to a, to q */
  const fit = (a, p, b, q) => { const r = cross(a, p), s = cross(b, q); return [b[0] * a[0] + q[0] * p[0] + s[0] * r[0], b[0] * a[1] + q[0] * p[1] + s[0] * r[1], b[0] * a[2] + q[0] * p[2] + s[0] * r[2], b[1] * a[0] + q[1] * p[0] + s[1] * r[0], b[1] * a[1] + q[1] * p[1] + s[1] * r[1], b[1] * a[2] + q[1] * p[2] + s[1] * r[2], b[2] * a[0] + q[2] * p[0] + s[2] * r[0], b[2] * a[1] + q[2] * p[1] + s[2] * r[1], b[2] * a[2] + q[2] * p[2] + s[2] * r[2]]; };
  const swing = (u, a, b) => atan2(dot(cross(a, b), u), dot(a, b));                                    // the angle from a to b, seen along u

  /* ---- proportions ----
     Each is a share of the body as it was modelled. sex: only for one of the two */
  const FEATURES = [
    { id: 'height', name: 'Height', lo: 90, hi: 108, sex: '' }, { id: 'head', name: 'Head', lo: 88, hi: 115, sex: '' }, { id: 'neck', name: 'Neck', lo: 75, hi: 135, sex: '' }, { id: 'shoulders', name: 'Shoulders', lo: 85, hi: 118, sex: '' },
    { id: 'chest', name: 'Chest', lo: 85, hi: 125, sex: 'm' }, { id: 'belly', name: 'Belly', lo: 70, hi: 180, sex: 'm' }, { id: 'waist', name: 'Waist', lo: 82, hi: 130, sex: 'f' }, { id: 'hips', name: 'Hips', lo: 88, hi: 120, sex: 'f' },
    { id: 'upper', name: 'Upper arms', lo: 80, hi: 120, sex: '' }, { id: 'fore', name: 'Forearms', lo: 80, hi: 120, sex: '' }, { id: 'hands', name: 'Hands', lo: 80, hi: 125, sex: '' }, { id: 'legs', name: 'Legs', lo: 88, hi: 112, sex: '' }, { id: 'armwide', name: 'Arm width', lo: 80, hi: 130, sex: '' }, { id: 'legwide', name: 'Leg width', lo: 80, hi: 130, sex: '' }];
  /* What each spectator was tuned to. The model's upper arms are a sixth too short beside measured people, and its arms an eighth too thin. */
  /** const TUNED: Dict<Dict<Number>> */
  const TUNED = {
    m1: { shoulders: 91, upper: 115, armwide: 110 },
    f1: { upper: 113, armwide: 114, fore: 104, hands: 106 },
    m2: { height: 96, shoulders: 91, upper: 114, armwide: 114, fore: 97 },
    f2: { upper: 114, armwide: 112, fore: 104, hands: 107 },
    m3: { shoulders: 90, upper: 112, armwide: 110, fore: 98 },
    f3: { height: 103, upper: 113, armwide: 115, fore: 104, hands: 106 },
    m4: { shoulders: 91, belly: 112, upper: 119, armwide: 114, fore: 106 },
    f4: { upper: 115, armwide: 112, fore: 103, hands: 103 },
    m5: { shoulders: 91, neck: 106, belly: 115, upper: 117, armwide: 109 },
    f5: { upper: 113, armwide: 115, fore: 104, hands: 105 },
    m6: { shoulders: 91, neck: 108, upper: 116, armwide: 112, fore: 102 },
    m7: { shoulders: 91, upper: 116, armwide: 114, legs: 98 } };

  /* One body with its proportions set. c: a person from the data, with the points of the body as they come. trial: shares to try, by feature, in place of the tuned ones */
  function shape(c, body, trial) {
    const { P: P0, bi, bw } = body, J0 = c.J, n = P0.length / 3, own = { ...TUNED[c.id], ...trial }, k = id => (own[id] ?? 100) / 100, P = new Float32Array(P0.length), J = [], A /*: Number[][] */ = [], H0 = c.H, one = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    const along = (a, b, s, g) => { const u = unit(sub(J0[b], J0[a])), t = s - g; return [g + t * u[0] * u[0], t * u[0] * u[1], t * u[0] * u[2], t * u[0] * u[1], g + t * u[1] * u[1], t * u[1] * u[2], t * u[0] * u[2], t * u[1] * u[2], g + t * u[2] * u[2]]; }, wide = (x, y, z) => [x, 0, 0, 0, y, 0, 0, 0, z];
    for (let i = 0; i < NB; i++) A.push(one);
    const sh = k('shoulders'), hip = k('hips'), g = k('armwide'), gl = k('legwide'), hd = k('hands'); A[0] = wide(hip, 1, 1 + (hip - 1) * .7); A[2] = wide(1 + (sh - 1) * .6 + (k('chest') - 1) * .35, 1, k('chest')); A[3] = along(3, 4, k('neck'), 1); A[4] = wide(k('head'), k('head'), k('head'));
    for (const a of ARM) { A[a] = wide(sh, 1, 1); A[a + 1] = along(a + 1, a + 3, k('upper'), 1 + (g - 1) * .3); A[a + 2] = along(a + 1, a + 3, k('upper'), g); A[a + 3] = A[a + 4] = along(a + 3, a + 5, k('fore'), g); for (let i = 5; i < 11; i++) A[a + i] = wide(hd, hd, hd); }
    for (const a of LEG) { A[a] = along(a, a + 1, k('legs'), gl); A[a + 1] = along(a + 1, a + 2, k('legs'), gl); }
    for (let i = 0; i < NB; i++) { const p = PAR[i]; J.push(i && i < PHONE ? plus(J[p], app(A[p], sub(J0[i], J0[p]))) : J0[i].slice()); }
    /* the middle of the body: a belly grows forwards, a waist all round */
    const belly = k('belly') - 1, waist = k('waist') - 1, mid = J0[1][1] + .035 * H0, zb = J0[1][2];
    const place = (i, o) => { let x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2], t = 0; for (let j = 0; j < 4; j++) if (bi[i * 4 + j] < 3) t += bw[i * 4 + j]; if (t > 0 && (belly || waist)) { const a = exp(-(((y - mid) / (.07 * H0)) ** 2)) * t, front = clamp((z - zb) / (.05 * H0) * .5 + .5, 0, 1); x *= 1 + a * (waist + belly * .16); z += (z - zb) * a * waist + a * belly * front * .085 * H0; }
      o[0] = o[1] = o[2] = 0; for (let j = 0; j < 4; j++) { const w = bw[i * 4 + j], b = bi[i * 4 + j]; if (!w) continue; const m = A[b], q = J0[b], r = J[b], dx = x - q[0], dy = y - q[1], dz = z - q[2]; o[0] += w * (r[0] + m[0] * dx + m[1] * dy + m[2] * dz); o[1] += w * (r[1] + m[3] * dx + m[4] * dy + m[5] * dz); o[2] += w * (r[2] + m[6] * dx + m[7] * dy + m[8] * dz); } };
    const o = [0, 0, 0], phone = i => bi[i * 4] === PHONE; let floor = 9; for (let i = 0; i < n; i++) { if (phone(i)) { P.set(P0.subarray(i * 3, i * 3 + 3), i * 3); continue; } place(i, o); P.set(o, i * 3); floor = min(floor, o[1]); }
    const s = k('height'); let H = 0, side = 0, lap = 0; for (let i = 0; i < n; i++) if (!phone(i)) { P[i * 3] *= s; P[i * 3 + 1] = (P[i * 3 + 1] - floor) * s; P[i * 3 + 2] *= s; H = max(H, P[i * 3 + 1]); } for (let i = 0; i < PHONE; i++) J[i] = [J[i][0] * s, (J[i][1] - floor) * s, J[i][2] * s];
    /* where a hand can rest: how far the hips stand out, and how thick the thighs are */
    for (let i = 0; i < n; i++) { const b = bi[i * 4], y = P[i * 3 + 1]; if (b < 2 && abs(y - J[0][1] - .02 * H) < .03 * H) side = max(side, abs(P[i * 3])); if (b === 27 && abs(y - lerp(J[27][1], J[28][1], .6)) < .03 * H) lap = max(lap, P[i * 3 + 2] - lerp(J[27][2], J[28][2], .6)); }
    const grown = (b, p) => plus(J[b], app(A[b], sub(p, J0[b])), s), tips = { hdL: grown(14, c.tips.hdL), hdR: grown(25, c.tips.hdR), ftL: grown(29, c.tips.ftL), ftR: grown(32, c.tips.ftR) };
    return { id: c.id, sex: c.sex, P, J, H, side, lap, tips, limbs: ARM.map(a => { const F = unit(sub(plus(J[a + 6], J[a + 8]), plus(J[a + 5], J[a + 5]))), m = a === ARM[0] ? 1 : -1, d1 = unit(sub(J[a + 3], J[a + 1])), d2 = unit(sub(J[a + 5], J[a + 3])), n = level(cross(sub(J[a + 6], J[a + 5]), sub(J[a + 8], J[a + 5])).map(v => v * -m), F);
      return { d1, d2, h: unit(cross(d1, d2)), F, n, curl: unit(cross(F, n)), L1: far(J[a + 1], J[a + 3]), L2: far(J[a + 3], J[a + 5]), palm: far(J[a + 5], J[a + 8]) }; }) };
  }

  /* ---- movements ----
     A pose is a list of angles, and two poses make a movement. For an arm: raise, from hanging to straight up; front, where it is raised to, 0 the side and 90 forwards; bend of the elbow; roll of the upper arm, inwards;
     palm, from thumb up to palm down; wrist, bent towards the palm; and how far the index and the other fingers close beyond a hand at rest. */
  const ARMS = [{ id: 'raise', name: 'Raise', lo: 0, hi: 170, d: 6 }, { id: 'front', name: 'Side to front', lo: -40, hi: 120, d: 20 }, { id: 'bend', name: 'Elbow', lo: 0, hi: 145, d: 14 }, { id: 'roll', name: 'Turn in', lo: -85, hi: 85, d: 20 }, { id: 'palm', name: 'Palm down', lo: -80, hi: 85, d: 10 }, { id: 'wrist', name: 'Wrist', lo: -65, hi: 70, d: 0 }, { id: 'index', name: 'Index finger', lo: -25, hi: 75, d: 0 }, { id: 'grip', name: 'Fingers', lo: -25, hi: 75, d: 0 }];
  const LEGS = [{ id: 'hip', name: 'Thigh forward', lo: -20, hi: 110, d: 1 }, { id: 'apart', name: 'Legs apart', lo: -5, hi: 30, d: 3 }, { id: 'knee', name: 'Knee', lo: 0, hi: 130, d: 3 }];
  const TRUNK = [{ id: 'lean', name: 'Lean forward', lo: -15, hi: 60, d: 0 }, { id: 'twist', name: 'Twist', lo: -35, hi: 35, d: 0 }, { id: 'tilt', name: 'Lean sideways', lo: -20, hi: 20, d: 0 }, { id: 'nod', name: 'Head down', lo: -35, hi: 35, d: 0 }, { id: 'pelvis', name: 'Turn of the hips', lo: -20, hi: 20, d: 0 }, { id: 'shift', name: 'Hip to one side', lo: -8, hi: 8, d: 0 }];
  /* every angle in its place in the list: id is part.angle, with the parts body, armL, armR, legL and legR */
  const parted = (part, L) => L.map(q => ({ ...q, id: `${part}.${q.id}`, part })), ANGLES = [...parted('body', TRUNK), ...parted('armL', ARMS), ...parted('armR', ARMS), ...parted('legL', LEGS), ...parted('legR', LEGS)], AT = { L: 6, R: 14, l: 22, r: 25 };
  const SEAT = { hip: 86, apart: 9, knee: 84 }, HANG = { raise: 8, front: 15, bend: 14, roll: 12, palm: 8 }, LOW = { raise: 6, front: 0, bend: 19, roll: 16, palm: 10 };
  /* touch: what both hands stay on, however long the arms are. '' nothing, meet: each other, hips, lap, knees: together between the knees, phone: a phone held up between them. gap: how far apart the hands are when they meet, in cm.
     The right side does as the left unless told otherwise. w: how fast */
  /** const MOVES: Dict<{ name: String, sit: Boolean, touch: String, w: Number, gap: Number[], a: Any, b: Any }> */
  const MOVES = {
    cheer: { name: 'Cheer', sit: false, touch: '', w: 9, gap: [0, 0], a: { body: { nod: -8 }, arm: { raise: 152, front: 35, bend: 22, roll: -40, palm: 20, grip: -12, index: -12 } }, b: { body: { nod: -4 }, arm: { raise: 128, front: 35, bend: 48, roll: -50, palm: 15, grip: -5 }, leg: { hip: 14, knee: 26 } } },
    clap: { name: 'Clap', sit: false, touch: 'meet', w: 17, gap: [0, 11], a: { arm: { raise: 30, front: 65, bend: 98, roll: 38, grip: -14, index: -14 } }, b: { arm: { raise: 32, front: 60, bend: 96, roll: 20, grip: -14, index: -14 } } },
    wave: { name: 'Wave', sit: false, touch: '', w: 8, gap: [0, 0], a: { body: { tilt: 3 }, arm: HANG, armR: { raise: 112, front: 30, bend: 72, roll: -62, palm: 60, grip: -14, index: -14 } }, b: { body: { tilt: -2 }, arm: HANG, armR: { raise: 116, front: 25, bend: 40, roll: -62, palm: 60, grip: -14, index: -14 } } },
    fist: { name: 'Raise a fist', sit: false, touch: '', w: 7, gap: [0, 0], a: { body: { nod: -5 }, arm: { raise: 18, front: 30, bend: 88, roll: 25, palm: 10, grip: 60, index: 60 }, armR: { raise: 148, front: 40, bend: 24, roll: -40, palm: 20, grip: 70, index: 70 } }, b: { arm: { raise: 20, front: 20, bend: 78, roll: 18, palm: 10, grip: 60, index: 60 }, armR: { raise: 82, front: 50, bend: 96, roll: -20, palm: 20, grip: 70, index: 70 }, leg: { hip: 9, knee: 16 } } },
    hips: { name: 'Hands on hips', sit: false, touch: 'hips', w: .9, gap: [0, 0], a: { body: { pelvis: 5, shift: 3 }, arm: { raise: 42, front: -18, bend: 85, roll: 45, grip: 6 }, leg: { apart: 6 }, legR: { apart: 3 } }, b: { body: { pelvis: -3, shift: -1, lean: 2, twist: 3 }, arm: { raise: 42, front: -16, bend: 85, roll: 45, grip: 6 }, leg: { apart: 5 }, legR: { apart: 4 } } },
    film: { name: 'Film', sit: false, touch: 'phone', w: 1.1, gap: [0, 0], a: { arm: { raise: 60, front: 74, bend: 104, roll: 16, grip: 22, index: 8 } }, b: { body: { pelvis: 3, shift: 1 }, arm: { raise: 63, front: 74, bend: 102, roll: 16, grip: 22, index: 8 } } },
    stand: { name: 'Stand', sit: false, touch: '', w: .8, gap: [0, 0], a: { body: { pelvis: 4, shift: 2 }, arm: HANG, leg: { apart: 4 } }, b: { body: { pelvis: -4, shift: -2, lean: 2 }, arm: LOW } },
    point: { name: 'Point', sit: false, touch: '', w: 1.6, gap: [0, 0], a: { body: { lean: 2, twist: -7 }, arm: HANG, armR: { raise: 84, front: 68, bend: 14, roll: 10, palm: 70, index: -20, grip: 68 } }, b: { body: { lean: 2, twist: 5 }, arm: LOW, armR: { raise: 87, front: 76, bend: 10, roll: 10, palm: 70, index: -20, grip: 68 } } },
    rest: { name: 'Sit', sit: true, touch: 'lap', w: .8, gap: [0, 0], a: { body: { lean: 6 }, arm: { raise: 26, front: 65, bend: 55, roll: 10, grip: 8, index: 4 }, leg: SEAT }, b: { body: { lean: 10, twist: 3 }, arm: { raise: 26, front: 65, bend: 55, roll: 10, grip: 8, index: 4 }, leg: SEAT } },
    lean: { name: 'Sit and lean', sit: true, touch: 'knees', w: .7, gap: [0, 0], a: { body: { lean: 34, nod: -22 }, arm: { raise: 40, front: 60, bend: 70, roll: 30, grip: 18, index: 14 }, leg: { ...SEAT, apart: 13 } }, b: { body: { lean: 30, twist: 3, nod: -19 }, arm: { raise: 40, front: 60, bend: 70, roll: 30, grip: 18, index: 14 }, leg: { ...SEAT, apart: 13 } } },
    sitclap: { name: 'Sit and clap', sit: true, touch: 'meet', w: 16, gap: [0, 10], a: { body: { lean: 6 }, arm: { raise: 32, front: 65, bend: 98, roll: 38, grip: -14, index: -14 }, leg: SEAT }, b: { body: { lean: 6 }, arm: { raise: 34, front: 60, bend: 96, roll: 20, grip: -14, index: -14 }, leg: SEAT } },
    sitcheer: { name: 'Sit and cheer', sit: true, touch: '', w: 8, gap: [0, 0], a: { body: { nod: -6 }, arm: { raise: 148, front: 35, bend: 24, roll: -40, palm: 20, grip: -12, index: -12 }, leg: SEAT }, b: { body: { lean: 6 }, arm: { raise: 122, front: 35, bend: 52, roll: -50, palm: 15, grip: -5 }, leg: SEAT } },
  };
  const laid = p => { const arm = p.arm || {}, leg = p.leg || {}, of = { body: p.body || {}, armL: arm, armR: p.armR || arm, legL: leg, legR: p.legR || leg }; return ANGLES.map(q => of[q.part][q.id.split('.')[1]] ?? q.d); };
  /* a movement ready for use, with angles to try, if any, in place of the usual ones. trial: { a, b: angles by id, w: how many times as fast } */
  const act = (k, trial) => { const q = MOVES[k]; if (!q) throw new Error(`nobody knows how to ${k}`); const own = (p, m) => laid(p).map((v, i) => clamp(m[ANGLES[i].id] ?? v, ANGLES[i].lo, ANGLES[i].hi)), { a = {}, b = {}, w = 1 } = trial || {}; return { a: own(q.a, a), b: own(q.b, b), w: q.w * w, touch: q.touch, gap: q.gap, sit: q.sit }; };

  /* Turn the pose at t, 0 to 1, of a movement into the bones of one body, each written as a dual quaternion: a turn and a shift that blend without pinching the joint between two bones, two texels a bone.
     look is [turn, tilt] of the head beyond the pose. Gives back where a point of the body goes: (bone, point) => place */
  function rig(c, move, t, look, out, at) {
    const q = move.a.map((v, i) => lerp(v, move.b[i], t) * RAD), J = c.J, R /*: Number[][] */ = [], P /*: Number[][] */ = [], [lean, twist, tilt, nod, pelvis, shift] = q, size = c.H / 1.75;
    const join = i => { const p = PAR[i]; P[i] = plus(P[p], app(R[p], sub(J[i], J[p]))); };
    R[0] = euler(lean * .15, pelvis, shift); R[1] = mul(R[0], euler(lean * .45, twist * .5 - pelvis * .5 + look[0] * .10, tilt * .5 - shift * .6)); R[2] = mul(R[1], euler(lean * .40, twist * .5 - pelvis * .4 + look[0] * .15, tilt * .5 - shift * .4)); R[3] = mul(R[2], euler(nod * .4 + look[1] * .4, look[0] * .30, 0)); R[4] = mul(R[3], euler(nod * .6 + look[1] * .6, look[0] * .45, 0));
    P[0] = [0, J[0][1], J[0][2]]; for (let i = 1; i < 5; i++) join(i);
    LEG.forEach((g, s) => {
      const o = s ? AT.r : AT.l, m = s ? -1 : 1, [hip, apart, knee] = [q[o], q[o + 1], q[o + 2]], out = turn([0, 1, 0], m * apart * sin(hip)), tip = turn([0, 0, 1], m * apart * cos(hip)), bent = (a, i) => mul(out, mul(turn([1, 0, 0], -a), mul(tip, aim(unit(sub(J[g + i + 1], J[g + i])), DOWN)))); const R0 = move.sit ? R[0] : euler(0, pelvis * .6, 0);
      R[g] = mul(R0, bent(hip, 0)); R[g + 1] = mul(R0, bent(hip - knee, 1)); R[g + 2] = euler(0, pelvis * .4 + m * (.10 + apart * sin(hip) * .7), 0); join(g); join(g + 1); join(g + 2);
    });
    const palms /*: Number[][] */ = [], C = R[2], toChest = p => plus(J[2], back(C, sub(p, P[2]))), { touch } = move, gap = touch === 'phone' ? .076 : lerp(move.gap[0], move.gap[1], t) / 100;
    ARM.forEach((a, s) => {
      const o = s ? AT.R : AT.L, m = s ? -1 : 1, { d1, d2, h, F, n, curl, L1, L2, palm } = c.limbs[s], [raise, front, bend, roll, flat, wrist, index, grip] = q.slice(o, o + 8);
      /* The shoulder blade does its share: the collar bone lifts as the arm goes up, and comes forward with it. The bodies are modelled with their arms half raised, so for a hanging arm the shoulder comes down, though by less than it goes up: in photos of people standing it stays nearly level. */
      const lift = (raise - acos(-d1[1])) * (raise < acos(-d1[1]) ? .12 : .27), out = [sin(raise) * cos(front) * m, -cos(raise), sin(raise) * sin(front)]; const K = euler(0, -m * .16 * max(0, out[2]), m * lift), S = plus(J[a], app(K, sub(J[a + 1], J[a])));
      let t1 = out, flex = app(turn(out, m * roll), level(app(aim(DOWN, out), [0, 0, 1]), out)), t2 = plus(t1.map(v => v * cos(bend)), flex, sin(bend)), side = unit(cross(t1, flex)), E = plus(S, t1, L1), W = plus(E, t2, L2);
      const straight = m > 0 ? side : side.map(v => -v); let N = app(turn(t2, m * flat), straight), G = t2;                       // the way the palm faces, and the fingers point
      if (touch) {                                                                                                  // the hands have a place to be, and the elbow follows
        const thick = .016 * size, inward = [-m, 0, 0]; let to = W; N = inward;
        if (touch === 'meet' || touch === 'phone') { G = level(touch === 'phone' ? [0, 1, .35] : [0, t2[1], t2[2]], inward); to = [m * (gap + thick), W[1], W[2]]; if (touch === 'phone') to = plus(to, G, -palm * .8); }
        else if (touch === 'hips') { N = unit(back(C, app(R[0], [-m, .12, 0]))); G = level(back(C, app(R[0], [0, -.55, .85])), N); to = toChest(plus(P[0], app(R[0], [m * (c.side + thick * .8), .055 * c.H, .012 * c.H]))); }
        else if (touch === 'lap') { const g = LEG[s], thigh = unit(sub(P[g + 1], P[g])), up = level([0, 1, 0], thigh); N = back(C, up.map(v => -v)); G = level(back(C, plus(thigh, [-m, 0, 0], .28)), N); to = toChest(plus(plus(P[g], sub(P[g + 1], P[g]), .60), up, c.lap + thick)); }
        else { const k = plus(P[28], P[31]).map(v => v / 2); G = level(back(C, [0, -.45, .9]), N); to = toChest([k[0] + app(C, [m, 0, 0])[0] * (thick + .004), k[1] + .10 * size, k[2] - .13 * size]); }
        const D = sub(to, S), d = clamp(hypot(D[0], D[1], D[2]), abs(L1 - L2) + .02, (L1 + L2) * .995), u = unit(D), out2 = level(sub(E, S), u), x = clamp((L1 * L1 + d * d - L2 * L2) / (2 * d), -L1, L1), y = sqrt(max(0, L1 * L1 - x * x));
        E = plus(plus(S, u, x), out2, y); W = plus(S, u, d); t1 = unit(sub(E, S)); t2 = unit(sub(W, E)); side = unit(cross(t1, t2));
      }
      else if (wrist) { G = plus(t2.map(v => v * cos(wrist)), N, sin(wrist)); N = plus(N.map(v => v * cos(wrist)), t2, -sin(wrist)); }
      const near = aim(d1, t1), spin = swing(t1, app(near, h), side), elbow = fit(d2, h, t2, side), hand = fit(F, n, G, N), v0 = level(n, d2), wind = swing(t2, app(elbow, v0), level(app(hand, v0), t2)), local = [K, mul(turn(t1, spin * .4), near), fit(d1, h, t1, side), mul(turn(t2, wind * .12), elbow), mul(turn(t2, wind * .6), elbow), hand, mul(hand, turn(curl, index)), mul(hand, turn(curl, index * 2)), mul(hand, turn(curl, grip)), mul(hand, turn(curl, grip * 2)), mul(hand, turn(F, m * max(0, grip) * 1.25))];
      local.forEach((r, i) => { R[a + i] = mul(C, r); }); for (let i = 0; i < 11; i++) join(a + i); palms.push(plus(plus(P[a + 5], app(C, G), palm * .8), app(C, N), .016 * size));
    });
    /* the phone goes where the hands hold it, or out of sight below the ground */
    R[PHONE] = C; P[PHONE] = touch === 'phone' ? plus(palms[0], palms[1]).map(v => v / 2) : [0, -60, 0];
    const drop = min(P[29][1] - J[29][1], P[32][1] - J[32][1]), fz = move.sit ? 0 : (P[29][2] + P[32][2]) / 2, fx = move.sit ? 0 : (P[29][0] + P[32][0]) / 2, shiftBy = [-fx, -drop, -fz];       // stand on the lower foot
    for (let i = 0; i < NB; i++) {
      const r = R[i], T = plus(sub(P[i], app(r, J[i])), shiftBy), w = r[0] + r[4] + r[8], o = at + i * 8; let x = 0, y = 0, z = 0, k = 0;
      if (w > 0) { const s = .5 / sqrt(w + 1); k = .25 / s; x = (r[7] - r[5]) * s; y = (r[2] - r[6]) * s; z = (r[3] - r[1]) * s; } else if (r[0] > r[4] && r[0] > r[8]) { const s = 2 * sqrt(1 + r[0] - r[4] - r[8]); k = (r[7] - r[5]) / s; x = s / 4; y = (r[1] + r[3]) / s; z = (r[2] + r[6]) / s; } else if (r[4] > r[8]) { const s = 2 * sqrt(1 + r[4] - r[0] - r[8]); k = (r[2] - r[6]) / s; x = (r[1] + r[3]) / s; y = s / 4; z = (r[5] + r[7]) / s; } else { const s = 2 * sqrt(1 + r[8] - r[0] - r[4]); k = (r[3] - r[1]) / s; x = (r[2] + r[6]) / s; y = (r[5] + r[7]) / s; z = s / 4; }
      out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = k; out[o + 4] = (T[0] * k + T[1] * z - T[2] * y) / 2; out[o + 5] = (T[1] * k + T[2] * x - T[0] * z) / 2; out[o + 6] = (T[2] * k + T[0] * y - T[1] * x) / 2; out[o + 7] = -(T[0] * x + T[1] * y + T[2] * z) / 2;
    }
    return (b, p) => plus(plus(P[b], app(R[b], sub(p, J[b]))), shiftBy);
  }

  /* The joints blend by turning, which keeps an elbow or a knee as thick as it is. Under a raised arm that would leave a wing of cloth, so there most of the blend is a straight one: mild is how much. */
  const SKIN = `attribute vec4 bi;attribute vec3 bw;attribute float slot;uniform sampler2D bones;
    vec3 spun(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); } vec3 moved(vec4 q,vec4 d,vec3 v){ return spun(q,v)+2.*(q.w*d.xyz-d.w*q.xyz+cross(q.xyz,d.xyz)); }
    void rigged(out vec3 p,out vec3 n){ vec4 w=vec4(bw,max(0.,1.-bw.x-bw.y-bw.z)),r=vec4(0.),d=vec4(0.),first=vec4(0.); vec3 flat3=vec3(0.); float body=0.; int y=int(slot+.5);
      for(int k=0;k<4;k++){ int b=int(bi[k]+.5); vec4 a=texelFetch(bones,ivec2(b*2,y),0),e=texelFetch(bones,ivec2(b*2+1,y),0); if(k==0)first=a; float s=dot(a,first)<0.?-w[k]:w[k]; r+=a*s; d+=e*s; flat3+=w[k]*moved(a,e,position); if(b==1||b==2||b==5||b==16)body+=w[k]; }
      float l=length(r); r/=l; d/=l; float mild=min(1.,6.*body*(1.-body)); p=mix(moved(r,d,position),flat3,mild); n=spun(r,normal); }`;
  /* Suits and dresses are stored as grey cloth and take their colour from the wearer; the texture marks them with a lower alpha. SHADES: the colours to choose from, as many for the men as for the women */
  const SHADES = {
    m: [[.018, .030, .078], [.040, .042, .050], [.15, .155, .17], [.40, .26, .13], [.075, .042, .026], [.020, .052, .036],
      [.64, .58, .46], [.085, .13, .21], [.11, .018, .028], [.32, .32, .32], [.17, .145, .085], [.028, .045, .12]],
    f: [[.020, .034, .10], [.13, .016, .028], [.016, .13, .080], [.66, .61, .51], [.36, .165, .17], [.075, .028, .065],
      [.018, .14, .16], [.42, .28, .15], [.15, .22, .33], [.34, .33, .33], [.035, .035, .042], [.28, .225, .31]] };
  const CLOTH = 'vec2 lu=fract(vU*vec2(4.,3.));float cl=lu.x<.5625&&lu.y<.625?1.-smoothstep(.86,.94,t.a):0.;vec3 al=mix(t.rgb,t.rgb*1.7*vT,cl);';

  /* the points of one person as they come in the data: 20 bytes each */
  function unpack(D, raw, c) {
    const n = c.v[1], dv = new DataView(raw, c.v[0], n * 20), P = new Float32Array(n * 3), uv = new Float32Array(n * 2), N = new Float32Array(n * 3), bi = new Uint8Array(n * 4), bw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const o = i * 20; let left = 1; for (let k = 0; k < 3; k++) { P[i * 3 + k] = dv.getInt16(o + k * 2, true) / 10000; N[i * 3 + k] = dv.getInt8(o + 10 + k) / 127; const w = dv.getUint8(o + 17 + k) / 255; bw[i * 4 + k] = w; left -= w; } bw[i * 4 + 3] = left < .002 ? 0 : left; for (let k = 0; k < 4; k++) bi[i * 4 + k] = dv.getUint8(o + 13 + k); for (let k = 0; k < 2; k++) uv[i * 2 + k] = dv.getUint16(o + 6 + k * 2, true) / 65535; }
    return { P, uv, N, bi, bw, index: new Uint16Array(raw, c.i[0], c.i[1]) };
  }
  /* a geometry for it, whose points can be set again when its proportions change */
  function geometry(body) {
    const g = new THREE.InstancedBufferGeometry(), w3 = new Float32Array(body.bw.length / 4 * 3); for (let i = 0; i < w3.length / 3; i++) for (let k = 0; k < 3; k++) w3[i * 3 + k] = body.bw[i * 4 + k];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(body.P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(body.uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(body.N, 3)); g.setAttribute('bi', new THREE.BufferAttribute(new Float32Array(body.bi), 4)); g.setAttribute('bw', new THREE.BufferAttribute(w3, 3)); g.setIndex(new THREE.BufferAttribute(body.index, 1)); return g;
  }
  const Figure = { NB, WIDE: NB * 2, FEATURES, TUNED, ANGLES, MOVES, shape, act, rig, unpack, geometry, SKIN, CLOTH, SHADES };
  window.Figure = Figure;
})();
