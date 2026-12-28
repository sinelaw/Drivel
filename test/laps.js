/* The autopilot laps a circuit with every car. node test/laps.js [car|all] [circuit] [pace, 0 to 1.5] */
const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js'), { build, Driver } = require('../js/track.js');
let t0=Date.now(); const T = build(process.argv[3] || 'forest'); console.log('build ms', Date.now()-t0, 'length', T.length.toFixed(0), 'z', Math.min(...T.z).toFixed(1), Math.max(...T.z).toFixed(1));
let kmax=0; for(const k of T.k) kmax=Math.max(kmax,Math.abs(k)); console.log('min radius', (1/kmax).toFixed(0));
let worst=1e9, wi; for (let i=0;i<T.N;i+=3) for (let j=i+60;j<T.N;j+=3){ if (T.N-(j-i)<60) continue; const d=Math.hypot(T.x[i]-T.x[j],T.y[i]-T.y[j]) - Math.max(T.wl[i],T.wr[i])-Math.max(T.wl[j],T.wr[j]); if(d<worst){worst=d;wi=[i,j];}} console.log('min gap between track parts', worst.toFixed(0), wi);
let w=0; for(let i=0;i<T.N;i++){w=Math.max(w, Math.max(T.wl[i],T.wr[i])*Math.abs(T.k[i]));} console.log('fold ratio (<1)', w.toFixed(2)); 
/* on the stunt park: how fast each loop was entered, slowest at the top, hardest push, longest time off the road */
let NT = {}; const note = (T, c, L) => { const r = T.rib[L.i], g = c.gs[2]; if (r) { const n = NT['loop' + r] ||= { in: c.speed, min: 99, g: 0, gmin: 9, off: 0 }; n.min = Math.min(n.min, c.speed); n.g = Math.max(n.g, g); if (T.RB[L.i].n[2] < -.5) n.gmin = Math.min(n.gmin, g); n.off = Math.max(n.off, L.rib ? 0 : 1); } const j = T.jn[L.i]; if (j) { const n = NT['jump' + j] ||= { v: 0, air: 0, a: 0, land: 0, up: 1, round: 0 }; if (T.jumps[j - 1].big && Math.abs(L.d) > 6) n.round = 1; if (c.w.every(w => w.Fz < 1)) { if (!n.a) n.v = c.speed; n.a += .001; n.air = Math.max(n.air, n.a); } else n.a = 0; n.land = Math.max(n.land, g); n.up = Math.min(n.up, c.R[8]); } };
const report = () => { const o = Object.entries(NT).sort().map(([k, n]) => k[0] === 'l' ? `\n   ${k}: in at ${(n.in * 3.6).toFixed(0)} km/h, top ${(n.min * 3.6).toFixed(0)} km/h, ${n.gmin.toFixed(1)} to ${n.g.toFixed(1)} g${n.off ? ', LEFT THE ROAD' : ''}` : `\n   ${k}: ${(n.v * 3.6).toFixed(0)} km/h, in the air ${n.air.toFixed(2)} s, landing ${n.land.toFixed(1)} g${n.round ? ', WENT ROUND' : ''}, tilt ${(Math.acos(Math.min(1, n.up)) * 57.3).toFixed(0)} deg`).join(''); NT = {}; return o; };
const sel = process.argv[2] === 'all' ? null : process.argv[2];
for (const s of CARS) { if (sel&&s.id!==sel) continue; for (const grip of T.def.grip ? [T.def.grip] : T.loops.length ? [1] : [1, 0.68]) {
  const c = new Car(s, T.ground); c.grip=grip; T.place(c, T.length-20); const d = new Driver(T, c, 0.93, +(process.argv[4] ?? 1)); d.find(false);
  let laps=[], start=null, prev=T.length-20, off=0, hits=0, vmax=0, L={}, esc=0; 
  for (let i=0;i<900000 && laps.length<2;i++){ if(i%5===0) d.drive(.005); c.step(.001); if (i%2===0) hits=Math.max(hits,T.walls(c)); vmax=Math.max(vmax,c.speed); esc+=c.escOn*.001;
    if (c.w.filter(w=>w.g.surf>=2).length>2) off+=.001; T.locate(c.p[0],c.p[1],10,L,c.p[2]); if (T.loops.length) note(T, c, L); if (prev>T.length-50&&L.s<50){ if(start!==null) laps.push((c.time-start).toFixed(2)); start=c.time; } prev=L.s; 
    if(!isFinite(c.p[0])) {console.log('NaN');break;} }
  console.log(s.id, 'grip', grip, 'laps', laps.join(' '), 'vmax', (vmax*3.6).toFixed(0), 'offroad s', off.toFixed(1), 'wall hit', hits.toFixed(1), 'esc s', esc.toFixed(1), 'tyre', c.w.map(w=>w.T.toFixed(0)).join('/'), 'disc', c.w.map(w=>w.disc.toFixed(0)).join('/'), 'pos', L.s.toFixed(0), T.loops.length ? report() : '');
}}
