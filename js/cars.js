/* Car data. These are invented cars, each of a kind and a decade. Figures marked (S) are published ones of
   a car of that kind and age; the rest are estimates chosen to fall in normal ranges. real is how cars of that kind did in tests, and test/validate.js checks against it.
   era is the decade that the car looks and drives like, and the menu's grid is sorted by it.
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
   *   id: String, name: String, era: Number, layout: "FWD" | "RWD" | "AWD", engineName: String, blurb: String,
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
      /* A small open car of the early sixties. stop100 and skid are estimates. */
      id: 'roadster', name: 'Roadster', era: 1960, layout: 'RWD', engineName: '1.8 L four',
      blurb: 'Light, simple and honest, on thin tyres. It slides early and gently, so it is a good one to learn on.',
      mass: 940 + 80, front: 0.53,
      wheelbase: 2.309, trackF: 1.496, trackR: 1.503,
      cg: 0.48, len: 3.914, wid: 1.735, hgt: 1.235,
      kRoll: 0.50, yawIndex: 0.92,
      CdA: 0.80, ClF: -0.05, ClR: -0.05,                             // lift coefficient x area; negative = lift
      engine: { idle: 800, redline: 6000, inertia: 0.20, drag: [13, 0.0040], turbo: null, cyl: 4,                                  // (S) 95 hp at 5,400 rpm, 149 N.m at 3,000
        curve: [[0, 70], [1000, 118], [2000, 141], [3000, 149], [4000, 145], [4800, 135], [5400, 125], [6000, 106], [6600, 60]],
        /* A long-stroke iron four with two carburettors. Its cast manifold joins the two middle cylinders at the head and gathers all four at once, then one thin pipe with a small silencer */
        sound: { bore: 0.0803, stroke: 0.0889, cr: 8.8, order: [1, 3, 4, 2], valves: [129, 381, 344, 596], boost: 0, runner: 0.20, duct: 0.16, carb: 1,  // (S) bore, stroke, ratio
          pipes: { prim: [0.30, 0.18, 0.18, 0.30], d1: 0.037, groups: [[1, 4], [2, 3]], sec: [0.45, 0.038], banks: [[0, 1]], pipe: [1.9, 0.042], box: [0.45, 0.14, 0.45], tail: [0.55, 0.040] }, pops: 1.5, gain: 0.013, exh: 1, inl: 1, block: 1e-3 } },
      gears: [3.636, 2.214, 1.374, 1.0], reverse: 4.755, final: 3.909, // (S)
      shift: 0.50, Iin: 0.006, shaft: [7000, 75], clutch: 240, launch: 2600, eff: 0.88,
      diffR: { preload: 8, power: 0.05, coast: 0.05 },               // an open one
      tyre: { F: { w: 0.155, R: 0.308, rim: 0.216 }, Rr: { w: 0.155, R: 0.308, rim: 0.216 }, muF: 0.87, muR: 0.90, kpk: 0.125, apkF: 9.8, apkR: 9.0 },
      wheelI: 0.85, unsprung: 40,                                    // wire wheels, and a live axle at the back
      springF: 18000, springR: 18000, arbF: 8000, arbR: 0, bumpF: 1100, rebF: 2100, bumpR: 1100, rebR: 2000,
      rcF: 0.06, rcR: 0.21, anti: 0.08, travel: 0.085,
      brake: { torque: 3400, bias: 0.66, discF: 5.4, discR: 4.0, fade: 450 },    // discs in front, drums behind
      steerLock: 34, steerRatio: 15.5,
      real: { t100: [13.0, 13.7], qm: [18.5, 18.7], top: [167, 171], stop100: [47], skid: [0.74] },
      cabin: { glass: [1.0, 4.5], skin: [2.2, 8, 0], gap: 1.9, soft: 2.2, room: 1.6, mounts: 0.8, roof: null, rake: 32, screen: [1.25, 0.60] },   // the top is down
      look: { hood: 0.60, cabin: 'roadster', colour: 0x6f97b0 }
    },
    {
      /* A light hatchback of the early eighties. The body is drawn about an eighth larger than such cars were. So that it goes as they did, the final drive (3.65) is raised by as much as the wheels are larger, and yawIndex is lowered until the car is as quick to turn as one of the usual size. Some of stop100 and skid are estimates. */
      id: 'hatch', name: 'Hot hatch', era: 1980, layout: 'FWD', engineName: '1.8 L four',
      blurb: 'Hardly heavier than the roadster, and eager. The front wheels pull and steer, so it runs wide if you rush it, and tucks its nose in when you lift off.',
      mass: 840 + 80, front: 0.62,                                   // (S) 840 kg
      wheelbase: 2.736, trackF: 1.626, trackR: 1.613, cg: 0.52, len: 4.595, wid: 1.890, hgt: 1.407,
      kRoll: 0.54, yawIndex: 0.74, CdA: 0.77, ClF: -0.04, ClR: -0.02,
      engine: { idle: 900, redline: 6500, inertia: 0.14, drag: [12, 0.0036], turbo: null, cyl: 4,                                  // (S) 112 hp at 5,800 rpm, 153 N.m at 3,500
        curve: [[0, 75], [1000, 118], [2000, 140], [3000, 151], [3500, 153], [4500, 149], [5200, 143], [5800, 136], [6300, 122], [6500, 114], [7000, 65]],
        /* injection, and a cast manifold with two outlets: the outer pair and the inner pair meet further down */
        sound: { bore: 0.081, stroke: 0.0864, cr: 10, order: [1, 3, 4, 2], valves: [134, 378, 346, 590], boost: 0, runner: 0.32, duct: 0.55,  // (S) bore, stroke, ratio
          pipes: { prim: [0.24, 0.16, 0.16, 0.24], d1: 0.036, groups: [[1, 4], [2, 3]], sec: [0.55, 0.040], banks: [[0, 1]], pipe: [2.2, 0.048], box: [0.45, 0.16, 0.5], tail: [0.35, 0.045] }, pops: 1, gain: 0.012, exh: 1, inl: 1, block: 1e-3 } },
      gears: [3.45, 2.12, 1.44, 1.13, 0.912], reverse: 3.17, final: 3.65 * 0.321 / 0.289,
      shift: 0.38, Iin: 0.005, shaft: [8000, 80], clutch: 260, launch: 2900, eff: 0.90,
      diffF: { preload: 8, power: 0.05, coast: 0.05 },               // an open one
      tyre: { F: { w: 0.185, R: 0.321, rim: 0.241 }, Rr: { w: 0.185, R: 0.321, rim: 0.241 }, muF: 0.93, muR: 0.95, kpk: 0.115, apkF: 9.0, apkR: 8.0 },
      wheelI: 0.90, unsprung: 32,
      springF: 20000, springR: 19000, arbF: 4000, arbR: 15000, bumpF: 1300, rebF: 2400, bumpR: 1200, rebR: 2200,
      rcF: 0.05, rcR: 0.12, anti: 0.10, travel: 0.085,
      brake: { torque: 3500, bias: 0.75, discF: 5.2, discR: 2.8, fade: 440 },    // discs in front, drums behind
      steerLock: 34, steerRatio: 17,
      real: { t100: [9.2, 9.7], qm: [], top: [183, 191], stop100: [43], skid: [0.78] },
      cabin: { glass: [2.9, 4.0], skin: [7.5, 7, 0.8], gap: 0.0020, soft: 4.2, room: 3.1, mounts: 0.7, roof: 'steel', rake: 28, screen: [1.35, 0.85] },
      look: { hood: 0.50, cabin: 'hatch', colour: 0xe0a90c }
    },
    {
      /* A short car of the seventies with its engine behind the seats. The body is drawn about an eighth larger than such cars were. As for the hot hatch, the final drive (3.824) is raised by as much as the rear wheels are larger, and yawIndex is lowered to give it a short car's quickness. stop100 and skid are estimates. */
      id: 'rally', name: 'Rally car', era: 1970, layout: 'RWD', engineName: '2.4 L V6',
      blurb: 'A light wedge with its V6 in the middle, just behind the seats. It turns the moment you ask and spins if you lift off in a bend. Be quick with the wheel.',
      mass: 980 + 80, front: 0.39,                                   // (S) 980 kg
      wheelbase: 2.457, trackF: 1.601, trackR: 1.630, cg: 0.45, len: 4.570, wid: 1.852, hgt: 1.279,
      kRoll: 0.48, yawIndex: 0.74, CdA: 0.77, ClF: -0.02, ClR: 0.06,
      engine: { idle: 950, redline: 7800, inertia: 0.13, drag: [17, 0.0044], turbo: null, cyl: 6,                                  // (S) 190 hp at 7,000 rpm, 226 N.m at 4,000
        curve: [[0, 90], [1000, 150], [2000, 188], [3000, 214], [4000, 226], [5000, 222], [6000, 211], [7000, 193], [7400, 182], [7800, 168], [8300, 100]],
        /* 65 degrees between the banks and crank pins set to match, so it fires evenly. Three twin carburettors stand right behind the seats. Three into one on each side, then a short way to one wide silencer */
        sound: { bore: 0.0925, stroke: 0.060, cr: 9, order: [1, 4, 2, 5, 3, 6], valves: [126, 386, 334, 594], boost: 0, runner: 0.18, duct: 0.12, carb: 1,  // (S) bore, stroke, ratio
          pipes: { prim: [0.45, 0.40, 0.45, 0.45, 0.40, 0.45], d1: 0.038, groups: [[1, 2, 3], [4, 5, 6]], banks: [[0], [1]], pipe: [0.70, 0.050], cross: true, box: [0.36, 0.16, 0.65], tail: [0.28, 0.048] }, pops: 3, gain: 0.0105, exh: 1, inl: 1.6, block: 1e-3 } },
      gears: [3.554, 2.459, 1.781, 1.320, 0.986], reverse: 3.30, final: 3.824 * 0.361 / 0.321,
      shift: 0.34, Iin: 0.006, shaft: [9500, 95], clutch: 380, launch: 3600, eff: 0.89,
      diffR: { preload: 50, power: 0.30, coast: 0.25 },
      tyre: { F: { w: 0.205, R: 0.343, rim: 0.254 }, Rr: { w: 0.225, R: 0.361, rim: 0.267 }, muF: 0.99, muR: 1.02, kpk: 0.115, apkF: 8.4, apkR: 7.6 },
      wheelI: 1.15, unsprung: 34,
      springF: 24000, springR: 36000, arbF: 15000, arbR: 9000, bumpF: 1500, rebF: 2700, bumpR: 2100, rebR: 3700,
      rcF: 0.05, rcR: 0.09, anti: 0.08, travel: 0.080,
      brake: { torque: 4600, bias: 0.55, discF: 6.0, discR: 6.0, fade: 480 },
      steerLock: 33, steerRatio: 14.0,
      real: { t100: [6.3, 7.2], qm: [], top: [210, 233], stop100: [41], skid: [0.86] },
      cabin: { glass: [2.1, 3.5], skin: [6.0, 5.5, 0.1], gap: 0.0040, soft: 2.4, room: 2.0, mounts: 1.4, roof: 'bare', rake: 30, screen: [1.25, 0.75] },   // a thin plastic shell with hardly any lining
      look: { hood: 0.40, cabin: 'fastback', colour: 0xe6e3da }
    },
    {
      id: 'tourer', name: 'Grand tourer', era: 2000, layout: 'AWD', engineName: '3.8 L V6',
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
      look: { hood: 0.56, cabin: 'coupe', colour: 0x5c1220 }
    },
    {
      id: 'supercar', name: 'Supercar', era: 2010, layout: 'RWD', engineName: '6.5 L V12',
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
      look: { hood: 0.30, cabin: 'cab-forward', colour: 0x17427c }
    },
    {
      /* A light coupe of the nineties; the engine (a 5.3 L cross-plane V8, a common swap), tyres, steering and suspension are typical club drift parts, so there are no published figures to match. */
      id: 'coupe', name: 'Drift coupe', era: 1990, layout: 'RWD', engineName: '5.3 L V8', tuned: true, selfSteer: true, aids: { tc: false, esc: false },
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
      look: { hood: 0.52, cabin: 'coupe', colour: 0x1c6e62 }
    },
    {
      /* Published figures for such cars vary a lot between period tests. Power and torque are what the engine gives as fitted, not the gross figures of the advertisements; stop100 is worked out from a test that braked from 80 mph. */
      id: 'muscle', name: 'Muscle car', era: 1970, layout: 'RWD', engineName: '7.4 L V8',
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
      look: { hood: 0.60, cabin: 'coupe', colour: 0x9c4410 }
    },
    {
      /* A tiny car of the sixties with a tuned twin behind the seats. Nobody seems to have published the acceleration of such cars, so stop100 and skid are estimates. */
      id: 'city', name: 'City car', era: 1960, layout: 'RWD', engineName: '0.7 L twin',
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
      look: { hood: 0.30, cabin: 'bubble', colour: 0x7fa596 }
    }
  ];
  root.CARS = CARS;
  if (typeof module !== 'undefined') module.exports = CARS;
})(typeof window !== 'undefined' ? window : globalThis);
