const { Car, G } = require('../js/physics.js'), CARS = require('../js/cars.js');
const flat = (x, y, i, o) => { o.z = 0; o.nx = o.ny = 0; o.nz = 1; o.mu = 1; o.crr = 0.012; };
const s = CARS.find(c => c.id === process.argv[2]); const c = new Car(s, flat); for (let i = 0; i < 1500; i++) c.step(.001);
const d = s.layout === 'FWD' ? 0 : 2;
const pr = () => console.log(c.time.toFixed(2), 'v', (c.v[0]*3.6).toFixed(0), 'g', c.gs[0].toFixed(2), 'rpm', c.rpm.toFixed(0), 'gr', c.gear, 'kap', c.w[d].kap.toFixed(3), 'kF', c.w[0].kap.toFixed(3), 'tc', c.tcCut.toFixed(2), 'te', c.te.toFixed(0), 'Tc', c.tc.toFixed(0), 'mu', c.w[d].muNow.toFixed(2), 'Fz', c.w.map(w=>w.Fz.toFixed(0)).join(' '),'abs',c.w.map(w=>w.absF.toFixed(2)).join(' '),'T',c.w[d].T.toFixed(0));
c.in.throttle = 1; c.in.brake=1; for(let i=0;i<1500;i++)c.step(.001); c.in.brake=0; for (let i = 0; i < 4000; i++) { if (i % (i<1500?150:500) === 0) pr(); c.step(.001); }
c.in.throttle=0;c.in.brake=1;console.log('brake');for(let i=0;i<1500;i++){if(i%100===0)pr();c.step(.001);}
