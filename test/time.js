const { Car } = require('../js/physics.js'), CARS = require('../js/cars.js');
const flat = (x, y, i, o) => { o.z = 0; o.nx = o.ny = 0; o.nz = 1; o.mu = 1; o.crr = 0.012; };
const c = new Car(CARS[0], flat); let t=process.hrtime.bigint(); for(let i=0;i<100000;i++)c.step(.001); console.log('sim speed x realtime', 100/(Number(process.hrtime.bigint()-t)/1e9));
// lift-off oversteer and power-on behaviour, aids off, 100 km/h in a curve
for (const s of CARS) for (const mode of ['lift','power','steady','rollover']) { const c = new Car(s, flat); c.aids={auto:true}; c.in.throttle=1; while(c.speed<27.8)c.step(.001);
 c.in.throttle=.3; const st=mode==='rollover'?1:Math.atan(s.wheelbase/95)/(s.steerLock*Math.PI/180)*1.15; let mb=0,mg=0,roll=0; for(let i=0;i<5000;i++){ c.in.steer=st; if(i>1800){c.in.throttle=mode==='lift'?0:mode==='power'?1:.3;} c.step(.001); if(i>1500){mb=Math.max(mb,Math.abs(Math.atan2(c.vb[1],Math.abs(c.vb[0])+1)));} mg=Math.max(mg,Math.abs(c.gs[1])); roll=Math.max(roll,Math.abs(Math.asin(c.R[7])));} console.log(s.id,mode,'max slip angle',(mb*57.3).toFixed(1),'max g',mg.toFixed(2),'roll',(roll*57.3).toFixed(1),'end km/h',(c.speed*3.6).toFixed(0)); }
