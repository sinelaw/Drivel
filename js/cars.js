/* Car data. Figures marked (S) come from the maker's spec sheet; the rest are estimates chosen to
   fall in normal ranges and then checked against published performance in test/validate.js.
   Units: SI, except torque curves in [rpm, N.m] and springs in N/m at the wheel.
   engine.sound is only heard, never driven: cylinders in firing order, valves in degrees after the firing top centre [exhaust opens,
   shuts, intake opens, shuts], pops a second after lifting off, and pipes as [length, bore] from the head back. Pipe sizes, boost and valve timing are estimates.
   sound.charge is the squeezed air between the compressors and the throttle: how many turbos, volume (m3), the air flow (kg/s, all turbos) under which the wheels
   stall at target speed, each inlet as [length, bore] and the bore of each relief valve. Estimates too.
   cabin is only heard too, by cabin.js and rain.js: glass as [m2, mm], skin (doors, floor, bulkheads) as [m2, kg/m2, how well it is lined], gap: m2 left open by seals and vents,
   soft: m2 of absorption by seats and carpet, room: m3 of air, mounts: how much of the engine's shake they let through, rake of the windscreen in degrees and its [width, height]. Estimates.
   engine.turbo does drive the car: target boost in bar, shaft speed there in rpm, inertia of its wheels, how many, and the air flow (kg/s) that fills its turbine. */
(function (root) {
  /** type Diff = { preload: Number, power: Number, coast: Number } */
  /** type Tyre = { w: Number, R: Number, rim: Number } */
  /** type Turbo = { boost: Number, shaft: Number, I: Number, n: Number, flow: Number } */
  /** type Pipes = {
   *   prim: Number[], d1: Number, groups: Number[][], sec?: [Number, Number], banks: Number[][], pipe: [Number, Number], box: [Number, Number, Number], tail: [Number, Number],
   *   turbine?: Number, cross?: Boolean, uneven?: Number, cat?: Number, louvre?: Number[],
   * } */
  /** type EngineSound = {
   *   bore: Number, stroke: Number, cr: Number, order: Number[], at?: Number[], valves: [Number, Number, Number, Number], boost: Number, runner: Number, duct: Number,
   *   pipes: Pipes, pops: Number, gain: Number, exh: Number, inl: Number, block: Number,
   *   shaft?: Number, whistle?: Number, charge?: { n: Number, vol: Number, surge: Number, duct: [Number, Number], valve: Number },
   *   retard?: Boolean, carb?: Number, lope?: Number, crank?: Number, wide?: Number, fan?: { d: Number, ratio: Number, slot: Number, k: Number },
   * } */
  /** type Spec = {
   *   id: String, name: String, basis: String, layout: "FWD" | "RWD" | "AWD", engineName: String, swap?: String, blurb: String,
   *   mass: Number, front: Number, wheelbase: Number, trackF: Number, trackR: Number, cg: Number, len: Number, wid: Number, hgt: Number,
   *   kRoll: Number, yawIndex: Number, CdA: Number, ClF: Number, ClR: Number,
   *   engine: { idle: Number, redline: Number, inertia: Number, drag: [Number, Number], turbo: Turbo | Null, cyl: Number, curve: [Number, Number][], sound: EngineSound },
   *   gears: Number[], reverse: Number, final: Number, shift: Number, dct?: Boolean, Iin: Number, shaft: [Number, Number], clutch: Number, launch: Number, eff: Number,
   *   diffF?: Diff, diffR?: Diff, awd?: { base: Number, max: Number },
   *   tyre: { F: Tyre, Rr: Tyre, muF: Number, muR: Number, kpk: Number, apkF: Number, apkR: Number, long?: Number },
   *   wheelI: Number, unsprung: Number, springF: Number, springR: Number, arbF: Number, arbR: Number, bumpF: Number, rebF: Number, bumpR: Number, rebR: Number,
   *   rcF: Number, rcR: Number, anti: Number, travel: Number,
   *   brake: { torque: Number, bias: Number, discF: Number, discR: Number, fade: Number }, steerLock: Number, steerRatio: Number,
   *   real: { t100: Number[], t200?: Number[], qm: Number[], top: Number[], stop100: Number[], skid: Number[] },
   *   cabin: { glass: [Number, Number], skin: [Number, Number, Number], gap: Number, soft: Number, room: Number, mounts: Number, roof: "steel" | "carbon" | "canvas" | "bare" | Null, rake: Number, screen: [Number, Number] },
   *   look: { hood: Number, cabin: String, colour: Number },
   *   tuned?: Boolean, selfSteer?: Boolean, aids?: { tc: Boolean, esc: Boolean },
   * } */
  /** const CARS: Spec[] */
  const CARS = [
    {
      id: 'mx5', name: 'Light roadster', basis: 'Mazda MX-5 ND 2.0', layout: 'RWD', engineName: '2.0 L V4', swap: 'a 2.0 L V4 instead of its own straight four',
      blurb: 'Small, light and balanced. The best one to learn on.',
      mass: 1062 + 80, front: 0.52,                                  // (S) 2,341 lb, 52/48, plus driver
      wheelbase: 2.309, trackF: 1.496, trackR: 1.503,                // (S)
      cg: 0.46, len: 3.914, wid: 1.735, hgt: 1.235,                  // (S) body size
      kRoll: 0.50, yawIndex: 0.90,
      CdA: 0.63, ClF: -0.02, ClR: -0.04,                             // lift coefficient x area; negative = lift
      engine: { idle: 800, redline: 7500, inertia: 0.09, drag: [14, 0.0036], turbo: null, cyl: 4,
        curve: [[0, 90], [1000, 145], [2000, 178], [3000, 196], [4000, 205], [5000, 203], [6000, 197], [7000, 184], [7500, 170], [8200, 120]],
        /* A 90 degree V4 with a 180 degree crank. The banks lean apart, so the pulses come 180, 270, 180 and 90 degrees apart: a loping, uneven beat */
        sound: { bore: 0.090, stroke: 0.078, cr: 13, order: [1, 3, 2, 4], at: [0, 180, 450, 630], valves: [138, 374, 348, 592], boost: 0, runner: 0.34, duct: 0.50,
          pipes: { prim: [0.40, 0.40, 0.36, 0.36], d1: 0.041, groups: [[1, 3], [2, 4]], sec: [0.40, 0.046], banks: [[0, 1]], pipe: [1.9, 0.055], box: [0.40, 0.15, 0.6], tail: [0.35, 0.050] }, pops: 0.5, gain: 0.011, exh: 1, inl: 1, block: 1e-3 } },
      gears: [5.087, 2.991, 2.035, 1.594, 1.286, 1.0], reverse: 4.696, final: 2.866, // (S)
      shift: 0.28, Iin: 0.006, shaft: [9500, 95], clutch: 330, launch: 4200, eff: 0.93,
      diffR: { preload: 40, power: 0.28, coast: 0.18 },
      tyre: { F: { w: 0.205, R: 0.308, rim: 0.216 }, Rr: { w: 0.205, R: 0.308, rim: 0.216 }, muF: 1.16, muR: 1.19, kpk: 0.105, apkF: 8.2, apkR: 7.4 },
      wheelI: 0.95, unsprung: 33,
      springF: 27000, springR: 23000, arbF: 14000, arbR: 5000, bumpF: 1700, rebF: 3100, bumpR: 1500, rebR: 2800,
      rcF: 0.06, rcR: 0.11, anti: 0.10, travel: 0.085,
      brake: { torque: 4500, bias: 0.655, discF: 5.6, discR: 4.4, fade: 480 },
      steerLock: 34, steerRatio: 15.5,
      real: { t100: [6.3, 6.5], qm: [14.4], top: [219, 233], stop100: [35], skid: [0.95] },
      cabin: { glass: [1.0, 4.5], skin: [2.2, 8, 0], gap: 1.9, soft: 2.2, room: 1.6, mounts: 0.5, roof: null, rake: 32, screen: [1.25, 0.60] },   // the top is down
      look: { hood: 0.60, cabin: 'roadster', colour: 0xaab4b9 }
    },
    {
      id: 'ctr', name: 'Hot hatch', basis: 'Honda Civic Type R (FL5)', layout: 'FWD', engineName: '2.0 L four',
      blurb: 'Front-wheel drive. Pulls itself straight, pushes wide if you rush it. Its turbo needs a moment to wake at low revs.',
      mass: 1446 + 80, front: 0.62,                                  // (S) 3,188 lb, 62/38
      wheelbase: 2.736, trackF: 1.626, trackR: 1.613, cg: 0.50, len: 4.595, wid: 1.890, hgt: 1.407, // (S)
      kRoll: 0.54, yawIndex: 0.92, CdA: 0.74, ClF: 0.03, ClR: 0.08,
      engine: { idle: 850, redline: 7000, inertia: 0.12, drag: [16, 0.0045], turbo: { boost: 1.55, shaft: 165000, I: 3.2e-5, n: 1, flow: 0.050 }, cyl: 4,
        curve: [[0, 100], [1000, 185], [2000, 330], [2600, 420], [4000, 420], [5000, 402], [6000, 370], [6500, 345], [7000, 312], [7600, 200]],
        sound: { bore: 0.086, stroke: 0.0859, cr: 9.8, order: [1, 3, 4, 2], valves: [146, 370, 352, 580], boost: 1.55, shaft: 165000, whistle: 1, charge: { n: 1, vol: 0.007, surge: 0.060, duct: [0.8, 0.050], valve: 0.025 }, runner: 0.22, duct: 0.9,  // (S) ratio
        /* the manifold is cast inside the head: very short, straight into one turbine */
        pipes: { prim: [0.13, 0.08, 0.08, 0.13], d1: 0.036, groups: [[1, 2, 3, 4]], banks: [[0]], turbine: 0.8, pipe: [2.9, 0.070], box: [0.45, 0.19, 0.5], tail: [0.30, 0.065] }, pops: 2.5, gain: 0.0115, exh: 1, inl: 1, block: 1e-3 } },
      gears: [3.625, 2.115, 1.529, 1.125, 0.911, 0.734], reverse: 3.757, final: 3.842, // (S)
      shift: 0.27, Iin: 0.008, shaft: [12000, 110], clutch: 700, launch: 3600, eff: 0.92,
      diffF: { preload: 60, power: 0.34, coast: 0.10 },
      tyre: { F: { w: 0.265, R: 0.321, rim: 0.241 }, Rr: { w: 0.265, R: 0.321, rim: 0.241 }, muF: 1.22, muR: 1.22, kpk: 0.10, apkF: 7.6, apkR: 6.8 },
      wheelI: 1.25, unsprung: 42,
      springF: 42000, springR: 46000, arbF: 14000, arbR: 34000, bumpF: 2600, rebF: 4600, bumpR: 2500, rebR: 4400,
      rcF: 0.05, rcR: 0.12, anti: 0.10, travel: 0.080,
      brake: { torque: 7400, bias: 0.72, discF: 9.4, discR: 4.2, fade: 560 },
      steerLock: 34, steerRatio: 11.6,
      real: { t100: [5.4], qm: [13.0], top: [275], stop100: [36.3], skid: [1.04] },
      cabin: { glass: [2.9, 4.0], skin: [7.5, 8, 1], gap: 0.0012, soft: 4.6, room: 3.1, mounts: 0.6, roof: 'steel', rake: 28, screen: [1.35, 0.85] },
      look: { hood: 0.50, cabin: 'hatch', colour: 0xb30d0d }
    },
    {
      id: 'gt3', name: 'Rear-engined GT', basis: 'Porsche 911 GT3 (992.2)', layout: 'RWD', engineName: '4.0 L six',
      blurb: 'Flat six behind the rear axle. Huge traction, but lift off mid-corner and the tail comes round.',
      mass: 1479 + 80, front: 0.395,                                 // (S) 1,479 kg DIN; 60.5% rear as tested
      wheelbase: 2.457, trackF: 1.601, trackR: 1.553, cg: 0.44, len: 4.570, wid: 1.852, hgt: 1.279, // (S)
      kRoll: 0.50, yawIndex: 1.02, CdA: 0.72, ClF: 0.16, ClR: 0.40,  // (S) CdA
      engine: { idle: 950, redline: 9000, inertia: 0.085, drag: [20, 0.0050], turbo: null, cyl: 6,
        curve: [[0, 150], [1000, 250], [2000, 315], [3000, 362], [4000, 392], [5000, 425], [6250, 450], [7000, 444], [8000, 432], [8500, 421], [9000, 398], [9500, 300]],
        sound: { bore: 0.102, stroke: 0.0815, cr: 13.3, order: [1, 6, 2, 4, 3, 5], valves: [126, 384, 336, 606], boost: 0, runner: 0.30, duct: 0.40, retard: true,
        /* three into one on each side, close to equal, then a short crossover: each side fires every 240 degrees */
        pipes: { prim: [0.52, 0.47, 0.44, 0.44, 0.47, 0.52], d1: 0.044, groups: [[1, 2, 3], [4, 5, 6]], banks: [[0], [1]], pipe: [0.75, 0.060], cross: true, box: [0.34, 0.16, 0.7], tail: [0.28, 0.062] }, pops: 1.5, gain: 0.0085, exh: 1, inl: 1.5, block: 1e-3 } },
      gears: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], reverse: 3.42, final: 4.54, // (S)
      shift: 0.08, Iin: 0.006, shaft: [15000, 130], dct: true, clutch: 800, launch: 6500, eff: 0.92,
      diffR: { preload: 80, power: 0.32, coast: 0.38 },
      tyre: { F: { w: 0.255, R: 0.343, rim: 0.254 }, Rr: { w: 0.315, R: 0.361, rim: 0.267 }, muF: 1.31, muR: 1.35, kpk: 0.095, apkF: 6.9, apkR: 6.2 },
      wheelI: 1.45, unsprung: 40,
      springF: 60000, springR: 98000, arbF: 32000, arbR: 16000, bumpF: 3200, rebF: 5600, bumpR: 4800, rebR: 8200,
      rcF: 0.05, rcR: 0.09, anti: 0.10, travel: 0.065,
      brake: { torque: 8800, bias: 0.585, discF: 11.5, discR: 9.5, fade: 700 },
      steerLock: 33, steerRatio: 14.0,
      real: { t100: [3.4], t200: [10.8], qm: [11.0], top: [311], stop100: [31.9], skid: [1.10, 1.11] },
      cabin: { glass: [2.1, 3.5], skin: [6.0, 6.5, 0.6], gap: 0.0016, soft: 3.2, room: 2.3, mounts: 1.3, roof: 'carbon', rake: 30, screen: [1.25, 0.75] },   // (S) thin glass, carbon roof as an option
      look: { hood: 0.40, cabin: 'fastback', colour: 0xd8480a }
    },
    {
      id: 'gtr', name: 'All-wheel-drive GT', basis: 'Nissan GT-R (R35, 2017)', layout: 'AWD', engineName: '3.8 L V6',
      blurb: 'Heavy and very fast. All four wheels pull it out of corners, once its two turbos are up to speed.',
      mass: 1760 + 80, front: 0.54,                                  // (S)
      wheelbase: 2.780, trackF: 1.590, trackR: 1.600, cg: 0.49, len: 4.710, wid: 1.895, hgt: 1.370, // (S)
      kRoll: 0.53, yawIndex: 0.93, CdA: 0.59, ClF: 0.06, ClR: 0.12,
      engine: { idle: 900, redline: 7100, inertia: 0.13, drag: [24, 0.0060], turbo: { boost: 0.95, shaft: 150000, I: 3.4e-5, n: 2, flow: 0.060 }, cyl: 6,
        curve: [[0, 150], [1000, 260], [2000, 420], [3000, 600], [3300, 632], [5800, 632], [6400, 608], [6800, 588], [7100, 550], [7700, 350]],
        sound: { bore: 0.0955, stroke: 0.0884, cr: 9.0, order: [1, 2, 3, 4, 5, 6], valves: [144, 370, 352, 584], boost: 0.95, shaft: 150000, whistle: 0.9, charge: { n: 2, vol: 0.012, surge: 0.090, duct: [0.8, 0.050], valve: 0.025 }, runner: 0.24, duct: 0.8, retard: true,  // (S) bore, stroke, ratio
        /* odd cylinders on one bank, even on the other; short manifolds of unequal length, a turbine each, one shared pipe */
        pipes: { prim: [0.26, 0.26, 0.17, 0.17, 0.09, 0.09], d1: 0.040, groups: [[1, 3, 5], [2, 4, 6]], banks: [[0], [1]], turbine: 0.6, pipe: [1.9, 0.070], cross: true, box: [0.50, 0.20, 0.5], tail: [0.32, 0.075] }, pops: 2, gain: 0.0105, exh: 1, inl: 1, block: 1e-3 } },
      gears: [4.056, 2.301, 1.595, 1.248, 1.001, 0.796], reverse: 3.383, final: 3.70, // (S)
      shift: 0.15, Iin: 0.008, shaft: [17000, 150], dct: true, clutch: 1100, launch: 4300, eff: 0.90,
      diffF: { preload: 20, power: 0.05, coast: 0.05 }, diffR: { preload: 90, power: 0.40, coast: 0.25 }, awd: { base: 60, max: 0.5 },
      tyre: { F: { w: 0.255, R: 0.356, rim: 0.254 }, Rr: { w: 0.285, R: 0.354, rim: 0.254 }, muF: 1.21, muR: 1.24, long: 1.20, kpk: 0.10, apkF: 7.2, apkR: 6.6 },
      wheelI: 1.6, unsprung: 46,
      springF: 68000, springR: 62000, arbF: 26000, arbR: 22000, bumpF: 4000, rebF: 7000, bumpR: 3800, rebR: 6600,
      rcF: 0.05, rcR: 0.10, anti: 0.10, travel: 0.075,
      brake: { torque: 10200, bias: 0.64, discF: 12.0, discR: 10.5, fade: 640 },
      steerLock: 33, steerRatio: 15.0,
      real: { t100: [3.0], t200: [10.5], qm: [10.9], top: [315, 320], stop100: [32], skid: [0.98] },
      cabin: { glass: [2.6, 4.5], skin: [7.0, 9, 1], gap: 0.0010, soft: 4.4, room: 2.8, mounts: 0.7, roof: 'steel', rake: 28, screen: [1.35, 0.80] },
      look: { hood: 0.56, cabin: 'coupe', colour: 0x125a42 }
    },
    {
      id: 'sup', name: 'Supercar', basis: 'McLaren 720S', layout: 'RWD', engineName: '6.5 L V12', swap: 'a 6.5 L V12 instead of its own V8',
      blurb: 'Mid-engined and brutally quick. The weight sits between the axles, so it turns fast and can let go fast.',
      mass: 1419 + 80, front: 0.42,                                  // (S) 1,419 kg DIN; the split is an estimate
      wheelbase: 2.670, trackF: 1.674, trackR: 1.629, cg: 0.42, len: 4.543, wid: 1.930, hgt: 1.196, // (S)
      kRoll: 0.50, yawIndex: 0.88, CdA: 0.80, ClF: 0.14, ClR: 0.26,
      engine: { idle: 950, redline: 8700, inertia: 0.13, drag: [32, 0.0066], turbo: null, cyl: 12,   // a large unblown V12 of the usual kind: about 790 PS at 8,500 and 720 N.m at 6,750 rpm
        curve: [[0, 200], [1000, 420], [2000, 530], [3000, 600], [4000, 645], [5000, 685], [6000, 712], [6750, 720], [7500, 705], [8500, 652], [8700, 635], [9300, 380]],
        /* 60 degrees between the banks, which take turns; three into one twice a side, each trio evenly spaced, then one pipe a side with a crossover */
        sound: { bore: 0.095, stroke: 0.0764, cr: 11.8, order: [1, 12, 5, 8, 3, 10, 6, 7, 2, 11, 4, 9], valves: [128, 384, 336, 604], boost: 0, runner: 0.26, duct: 0.40, retard: true,
          pipes: { prim: [0.46, 0.42, 0.38, 0.38, 0.42, 0.46, 0.46, 0.42, 0.38, 0.38, 0.42, 0.46], d1: 0.041, groups: [[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]], sec: [0.40, 0.052], banks: [[0, 1], [2, 3]], pipe: [0.70, 0.066], cross: true, box: [0.30, 0.15, 0.75], tail: [0.35, 0.068] }, pops: 1.5, gain: 0.0085, exh: 1, inl: 3, block: 1e-3 } },
      gears: [3.98, 2.61, 1.91, 1.48, 1.16, 0.91, 0.69], reverse: 2.80, final: 3.31,
      shift: 0.09, Iin: 0.007, shaft: [16000, 140], dct: true, clutch: 1200, launch: 3000, eff: 0.92,
      diffR: { preload: 50, power: 0.22, coast: 0.18 },
      tyre: { F: { w: 0.245, R: 0.327, rim: 0.241 }, Rr: { w: 0.305, R: 0.3455, rim: 0.254 }, muF: 1.29, muR: 1.36, long: 1.26, kpk: 0.095, apkF: 6.8, apkR: 6.2 }, // (S) sizes
      wheelI: 1.45, unsprung: 38,
      springF: 62000, springR: 74000, arbF: 27000, arbR: 13000, bumpF: 3500, rebF: 6000, bumpR: 4000, rebR: 7000,
      rcF: 0.04, rcR: 0.08, anti: 0.10, travel: 0.065,
      brake: { torque: 9800, bias: 0.60, discF: 11.0, discR: 9.5, fade: 700 },
      steerLock: 32, steerRatio: 13.5,
      real: { t100: [2.6, 2.9], t200: [7.1], qm: [9.9], top: [341, 348], stop100: [29], skid: [1.10] },
      cabin: { glass: [2.6, 4.0], skin: [5.0, 6.5, 0.8], gap: 0.0012, soft: 3.2, room: 2.0, mounts: 1.2, roof: 'carbon', rake: 25, screen: [1.35, 0.95] },
      look: { hood: 0.30, cabin: 'cab-forward', colour: 0xb04a10 }
    },
    {
      /* The shell is a Silvia S15; the engine (a 5.3 L cross-plane V8, a common swap), tyres, steering and suspension are typical club drift parts, so there are no published figures to match. */
      id: 'drf', name: 'Drift coupe', basis: 'Nissan Silvia S15', layout: 'RWD', engineName: '5.3 L V8', tuned: true, swap: 'an American V8 and tuned parts', selfSteer: true, aids: { tc: false, esc: false },
      blurb: 'Set up to slide: a 400 hp V8, a locking diff, extra steering lock and rear tyres that let go gently.',
      mass: 1240 + 80, front: 0.55,
      wheelbase: 2.525, trackF: 1.560, trackR: 1.540, cg: 0.46, len: 4.445, wid: 1.800, hgt: 1.265,  // (S) wheelbase and length
      kRoll: 0.50, yawIndex: 0.95, CdA: 0.70, ClF: 0.02, ClR: 0.10,
      engine: { idle: 850, redline: 7000, inertia: 0.17, drag: [24, 0.0060], turbo: null, cyl: 8,
        curve: [[0, 160], [1000, 290], [2000, 360], [3000, 415], [4000, 460], [4800, 484], [5500, 482], [6000, 470], [6500, 450], [7000, 420], [7400, 300]],
        /* Cross-plane crank: the V8 as a whole fires evenly but neither side does, and each side has its own mismatched manifold and pipe, so the rumble survives */
        sound: { bore: 0.096, stroke: 0.092, cr: 10.5, order: [1, 8, 7, 2, 6, 5, 4, 3], valves: [128, 380, 340, 596], boost: 0, runner: 0.30, duct: 0.35,
          pipes: { prim: [0.72, 0.52, 0.58, 0.40, 0.44, 0.66, 0.34, 0.78], d1: 0.044, groups: [[1, 3, 5, 7], [2, 4, 6, 8]], banks: [[0], [1]], pipe: [2.1, 0.064], uneven: 0.18, cat: 0.95, box: [0.35, 0.14, 0.8], tail: [0.35, 0.066] }, pops: 4, gain: 0.012, exh: 1, inl: 1, block: 1e-3 } },
      gears: [3.626, 2.200, 1.541, 1.213, 1.000, 0.767], reverse: 3.437, final: 4.08,
      shift: 0.20, Iin: 0.006, shaft: [13000, 120], clutch: 800, launch: 4500, eff: 0.92,
      diffR: { preload: 160, power: 0.80, coast: 0.55 },
      tyre: { F: { w: 0.235, R: 0.316, rim: 0.229 }, Rr: { w: 0.255, R: 0.316, rim: 0.229 }, muF: 1.22, muR: 1.05, kpk: 0.12, apkF: 7.6, apkR: 8.6 },
      wheelI: 1.15, unsprung: 36,
      springF: 56000, springR: 40000, arbF: 20000, arbR: 9000, bumpF: 3200, rebF: 5600, bumpR: 2600, rebR: 4600,
      rcF: 0.05, rcR: 0.09, anti: 0.10, travel: 0.075,
      brake: { torque: 6600, bias: 0.62, discF: 8.0, discR: 6.5, fade: 560 },
      steerLock: 52, steerRatio: 9.0,
      real: { t100: [], qm: [], top: [], stop100: [38], skid: [1.00] },       // the last two are estimates, used by the autopilot
      cabin: { glass: [2.4, 4.0], skin: [6.8, 6.5, 0], gap: 0.0035, soft: 2.0, room: 2.7, mounts: 1.6, roof: 'bare', rake: 28, screen: [1.30, 0.75] },   // stripped out, on hard engine mounts
      look: { hood: 0.52, cabin: 'coupe', colour: 0x0c4152 }
    },
    {
      /* Published figures vary a lot between period tests of this car. Power and torque are what the engine gives as fitted, not the advertised gross 450 hp and 678 N.m; stop100 is worked out from Car Life's 80-0 mph in 259 ft for its sister car. */
      id: 'mus', name: 'Muscle car', basis: 'Chevrolet Chevelle SS 454 (1970)', layout: 'RWD', engineName: '7.4 L V8',
      blurb: 'A huge V8 that stumbles and rumbles at idle and pulls from nothing. Fast in a straight line, soft and heavy everywhere else, so brake early.',
      mass: 1769 + 80, front: 0.57,                                  // (S) about 3,900 lb, 57/43
      wheelbase: 2.845, trackF: 1.524, trackR: 1.519, cg: 0.54, len: 5.009, wid: 1.915, hgt: 1.336, // (S)
      kRoll: 0.55, yawIndex: 0.98, CdA: 1.10, ClF: 0.22, ClR: 0.10,
      engine: { idle: 700, redline: 6000, inertia: 0.30, drag: [34, 0.0080], turbo: null, cyl: 8,
        curve: [[0, 270], [700, 410], [1500, 505], [2500, 565], [3600, 595], [4400, 565], [5200, 503], [5600, 465], [6000, 415], [6500, 270]],
        /* The old big-block recipe. Cross-plane crank and the firing order 1-8-4-3-6-5-7-2, so 8 and 4 fire back to back on one side and 5 and 7 on the other. Cast log
           manifolds, where each cylinder is a different distance from the outlet. Two separate pipes with no crossover, packed silencers with louvred tubes ahead of the back axle and tails of the same width that run over it to the bumper: that length is what
           holds up the second beat of the note, near 90 Hz at idle, so it is heard as bass. Neither side smooths the other. A cam with 110 degrees between its lobes and 76 degrees of overlap: lope is the share of burnt gas at which the flame starts to fail,
           and crank the inertia of crankshaft, damper, heavy flywheel and clutch together, which keeps the stumbles from bending the pitch */
        sound: { bore: 0.10798, stroke: 0.1016, cr: 11.25, order: [1, 8, 4, 3, 6, 5, 7, 2], valves: [98, 394, 318, 614], boost: 0, runner: 0.28, duct: 0.22, carb: 1, lope: 0.44, crank: 0.60, wide: 0.55,  // (S) bore, stroke, ratio
          pipes: { prim: [0.90, 0.75, 0.62, 0.50, 0.35, 0.28, 0.12, 0.10], d1: 0.048, groups: [[1, 3, 5, 7], [2, 4, 6, 8]], banks: [[0], [1]], pipe: [2.0, 0.0635], uneven: 0.12, cat: 0.95, box: [0.50, 0.17, 0.25], louvre: [1, 1], tail: [1.8, 0.0635] }, pops: 4, gain: 0.027, exh: 1, inl: 1, block: 1e-3 } },
      gears: [2.20, 1.64, 1.27, 1.0], reverse: 2.26, final: 3.31,    // (S)
      shift: 0.27, Iin: 0.010, shaft: [14000, 130], clutch: 950, launch: 2300, eff: 0.90,
      diffR: { preload: 70, power: 0.35, coast: 0.20 },
      tyre: { F: { w: 0.205, R: 0.335, rim: 0.203 }, Rr: { w: 0.215, R: 0.335, rim: 0.203 }, muF: 0.93, muR: 0.97, kpk: 0.13, apkF: 10.0, apkR: 9.0 },
      wheelI: 1.5, unsprung: 52,
      springF: 31000, springR: 26000, arbF: 17000, arbR: 5000, bumpF: 1900, rebF: 3600, bumpR: 1700, rebR: 3300,
      rcF: 0.04, rcR: 0.24, anti: 0.08, travel: 0.095,
      brake: { torque: 5300, bias: 0.66, discF: 8.0, discR: 5.5, fade: 420 },
      steerLock: 36, steerRatio: 18,
      real: { t100: [6.3], qm: [13.4, 13.8], top: [201], stop100: [47.6], skid: [0.75] },   // the last is an estimate
      cabin: { glass: [2.8, 5.0], skin: [8.0, 9, 0.5], gap: 0.0060, soft: 4.4, room: 3.3, mounts: 0.8, roof: 'steel', rake: 35, screen: [1.45, 0.65] },   // doors without frames, and old seals
      look: { hood: 0.60, cabin: 'coupe', colour: 0xf0b000 }
    },
    {
      /* The quickest road version of the tiny Fiat, tuned by Abarth. Nobody seems to have published its acceleration, so stop100 and skid are estimates. */
      id: 'cin', name: 'Tiny city car', basis: 'Fiat Abarth 695 SS (1965)', layout: 'RWD', engineName: '0.7 L twin',
      blurb: 'Two cylinders, 38 hp and less than half a tonne. Keep your foot down and do not lose speed in the bends, because it takes an age to come back.',
      mass: 470 + 80, front: 0.44,                                   // (S) 470 kg
      wheelbase: 1.840, trackF: 1.121, trackR: 1.135, cg: 0.48, len: 2.970, wid: 1.320, hgt: 1.325, // (S)
      kRoll: 0.48, yawIndex: 0.95, CdA: 0.62, ClF: 0.03, ClR: 0.03,
      engine: { idle: 900, redline: 6000, inertia: 0.055, drag: [3.5, 0.0009], turbo: null, cyl: 2,
        curve: [[0, 25], [1000, 42], [2000, 51], [3000, 56], [3600, 57], [4400, 55], [5200, 51.4], [5600, 48], [6000, 43], [6500, 28]],
        /* Air-cooled twin whose pistons rise and fall together, so it fires once every turn: an even putter through one silencer of eight litres, packed to soak up the edge of each blast, and a thin tail that lets it out slowly. It breathes through a filter box,
           and the fan that cools it fills the gaps between the beats */
        sound: { bore: 0.076, stroke: 0.076, cr: 9.8, order: [1, 2], valves: [124, 382, 338, 596], boost: 0, runner: 0.12, duct: 0.25, carb: 1, crank: 0.075,  // (S) bore, stroke
          pipes: { prim: [0.20, 0.26], d1: 0.032, groups: [[1, 2]], banks: [[0]], pipe: [0.55, 0.036], box: [0.40, 0.16, 0.20], louvre: [0.5, 0.8], tail: [0.35, 0.030] }, fan: { d: 0.22, ratio: 2, slot: 0.03, k: 6e-4 }, pops: 0.3, gain: 0.018, exh: 1, inl: 0.35, block: 1e-3 } },
      gears: [3.70, 2.067, 1.30, 0.875], reverse: 5.14, final: 4.333, // (S) final drive: one of those offered
      shift: 0.30, Iin: 0.002, shaft: [3500, 35], clutch: 110, launch: 3600, eff: 0.92,
      diffR: { preload: 5, power: 0.05, coast: 0.05 },
      tyre: { F: { w: 0.135, R: 0.254, rim: 0.158 }, Rr: { w: 0.135, R: 0.254, rim: 0.158 }, muF: 0.90, muR: 0.95, kpk: 0.12, apkF: 9.5, apkR: 8.5 },
      wheelI: 0.30, unsprung: 17,
      springF: 11500, springR: 15500, arbF: 5000, arbR: 0, bumpF: 520, rebF: 950, bumpR: 680, rebR: 1250,
      rcF: 0.08, rcR: 0.10, anti: 0.08, travel: 0.080,
      brake: { torque: 1500, bias: 0.55, discF: 3.6, discR: 3.0, fade: 420 },
      steerLock: 34, steerRatio: 13,
      real: { t100: [], qm: [], top: [140], stop100: [45], skid: [0.80] },
      cabin: { glass: [1.5, 4.0], skin: [4.5, 6.5, 0], gap: 0.0080, soft: 1.8, room: 1.5, mounts: 1.3, roof: 'canvas', rake: 48, screen: [0.95, 0.42] },
      look: { hood: 0.30, cabin: 'bubble', colour: 0x8fc0b4 }
    }
  ];
  root.CARS = CARS;
  if (typeof module !== 'undefined') module.exports = CARS;
})(typeof window !== 'undefined' ? window : globalThis);
