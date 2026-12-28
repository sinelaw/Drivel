"""Puts the weather into a copy of the game. python3 patch.py DIR [names]. Every replacement must match exactly once (or n times)."""
import sys,re,os
D=sys.argv[1]; only=set(sys.argv[2:])
def P(f,reps):
    if only and f not in only: return
    p=os.path.join(D,f); s=open(p,encoding='utf-8').read()
    for r in reps:
        a,b=r[0],r[1]; n=r[2] if len(r)>2 else 1
        c=s.count(a)
        if c!=n: print('MISS',f,c,'of',n,':',a[:110]); continue
        s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
DS='vec3(.20,.22,.24)'; DA='vec3(.42,.47,.52)'
SUN2=lambda sun:(f'sunC=mix(vec3({sun}),{DS},wet)',f'sunC=mix(vec3({sun}),dimS,wet)*sunK')
P('js/nature.js',[
 ("  const AIR = `\n","""  const V0 = (v = new THREE.Vector3()) => { v.clone = () => v; return { value: v }; };                 // shared by every material: three.js copies a material's uniforms, and these must stay one and the same
  const AIRU = { murk: V0(), gapC: V0(), dimS: V0(), dimA: V0(), lampP: V0(), lampD: V0(), lampU: V0(), wx: V0(new THREE.Vector4(0, 0, 1, 0)), lid: V0() };
  /* murk, gapC, fogK, dimS and dimA describe the weather (see weather.js); wet is how much of the clear evening they replace. wx holds fog, snow, how far the sun is out, and the headlamps. beam: the car's dipped headlamps. */
  const AIR = `
    uniform vec3 murk,gapC,dimS,dimA,lampP,lampD,lampU,lid;uniform vec4 wx;
    #define fogK wx.x
    #define snowK wx.y
    #define sunK wx.z
    #define lampK wx.w
"""),
 ("return mix(c,vec3(.47,.52,.56),wet); }","return mix(c,(murk+gapC*s8*s2)*(1.-lid.x*smoothstep(0.,.20,v.y)),wet); }\n    float beam(vec3 r){ if(lampK<=0.)return 0.; vec3 p=r+cameraPosition-lampP; float f=dot(p,lampD); if(f<.2)return 0.; float u=dot(p,lampU)/f,s=dot(p,cross(lampD,lampU))/f; return lampK*smoothstep(.2,2.5,f)*exp(-s*s*6.)*smoothstep(.05,-.015,u)*smoothstep(-.75,-.06,u)*4.5/(1.+f*f*.0014); }"),
 ("*h)); }\n  `;","*h)-fogK*d); }\n  `;"),
 ("  const TONE = K.tonemapping_fragment;","""  for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'points', 'sprite']) if (THREE.ShaderLib[k]) { const u = THREE.ShaderLib[k].uniforms; for (const n in AIRU) u[n] = AIRU[n]; }
  const TONE = K.tonemapping_fragment;"""),
 ("#ifdef USE_FOG\\ngl_FragColor.rgb=mix(","#ifdef USE_FOG\\ngl_FragColor.rgb+=diffuseColor.rgb*beam(vRel)*vec3(1.,.94,.82);gl_FragColor.rgb=mix("),
 ("const FOGGED = 'c=mix(","const FOGGED = 'c*=1.+beam(vRel)*2.2/(.25+dimA.g*2.);c=mix("),
 ("varying vec3 d; uniform float wet; ${AIR}","varying vec3 d; uniform float wet,lo,band,shaft; uniform vec3 zen,cloudD,cloudL; ${AIR}"),
 ("vec3 zen=mix(vec3(.055,.17,.46),vec3(.20,.24,.29),wet), c=mix(airCol(normalize(vec3(v.x,0.,v.z)),wet),zen,1.-pow(1.-y,3.4));","vec3 c=mix(airCol(normalize(vec3(v.x,0.,v.z)),wet),mix(vec3(.055,.17,.46),zen,wet),1.-pow(1.-y,mix(3.4,band,wet)));"),
 ("lo=mix(.50,.22,wet);","lw=mix(.50,lo,wet);"),
 ("float m=smoothstep(lo,lo+.30,a)","float m=smoothstep(lw,lw+.30,a)"),
 ("(1.-smoothstep(lo+.05,lo+.34,a)*.8); cl=mix(cl,vec3(.38,.42,.46)*(.65+.6*lit),wet);","(1.-smoothstep(lw+.05,lw+.34,a)*.8); cl=mix(cl,mix(cloudD,cloudL,lit)+gapC*pow(s,12.)*lit*pow(1.-y,4.)*1.2,wet);"),
 ("*smoothstep(.99955,.99985,dot(v,SUN))*(1.-m*.85);","*smoothstep(.99955,.99985,dot(v,SUN))*(1.-m*.85);\n      float az=atan(v.z,v.x); c*=1.-shaft*wet*.55*smoothstep(.42,.75,n(vec2(az*7.+y*2.,3.))*.7+n(vec2(az*31.+y*9.,1.))*.3)*smoothstep(.30,.02,y);\n      c=mix(c,airCol(v,wet),1.-exp(-fogK*120./(y+.03)));"),
 ("vec3(.10,.12,.09)+wet*.12","mix(vec3(.10,.12,.09),murk*.5,wet)"),
 ("SUNLIT = 'vec3 sunC=mix(vec3(1.50,1.02,.58),vec3(.20,.22,.24),wet),skyC=mix(vec3(.30,.40,.60),vec3(.42,.47,.52),wet);'","SUNLIT = 'vec3 sunC=mix(vec3(1.50,1.02,.58),dimS,wet)*sunK,skyC=mix(vec3(.30,.40,.60),dimA,wet);'"),
 ("U = { wet: { value: 0 }","U = { ...AIRU, wet: { value: 0 }"),
 ("r=mix(r,vec3(.80,.84,.90),snow);","snow=max(snow,snowK*smoothstep(.30,.60,N.y)*(1.-tree*.40)); r=mix(r,vec3(.80,.84,.90),snow);"),
 ("float back=pow(max(dot(normalize(vRel),SUN),0.),4.);\n          vec3 c=g","g=mix(g,vec3(.66,.71,.78),snowK*(.25+.6*vU.y)); float back=pow(max(dot(normalize(vRel),SUN),0.),4.);\n          vec3 c=g"),
 ("draw(scene, camera, wet) {","draw(scene, camera, sky) {"),
 ("if (wet) this.haze.setRGB(0.62, 0.65, 0.67); else this.haze.setRGB(lerp(0.60, 0.84, k), lerp(0.66, 0.80, k), lerp(0.74, 0.75, k));","this.haze.setRGB(lerp(0.60, 0.84, k), lerp(0.66, 0.80, k), lerp(0.74, 0.75, k)); if (sky.haze) this.haze.lerp(sky.haze, sky.mixH);"),
 ("front && !wet ? 1 - smooth(1.0, 1.7, off) : 0","front ? (1 - smooth(1.0, 1.7, off)) * sky.rays : 0"),
 ("window.Nature = { SUN, SKY, AIR,","window.Nature = { SUN, SKY, AIR, AIRU,"),
])
P('js/forest.js',[
 SUN2('1.62,1.08,.60'),(f'skyC=mix(vec3(.30,.40,.58),{DA},wet)','skyC=mix(vec3(.30,.40,.58),dimA,wet)'),
 ("float L=dot(N,SUN),lit=","al=mix(al,vec3(.64,.69,.77),snowK*smoothstep(-.15,.75,N.y)*(.35+.45*up)); float L=dot(N,SUN),lit="),
])
P('js/people.js',[SUN2('1.36,1.04,.70'),(f'skyC=mix(vec3(.30,.40,.60),{DA},wet)','skyC=mix(vec3(.30,.40,.60),dimA,wet)'),
 ("FOGGED = 'c=mix(","FOGGED = 'c*=1.+beam(vRel)*2.2/(.25+dimA.g*2.);c=mix(")])
SKYU="uniforms: { ...Nature.AIRU, wet: { value: 0 }, lo: { value: 0 }, band: { value: 3.4 }, shaft: { value: 0 }, zen: { value: new THREE.Vector3() }, cloudD: { value: new THREE.Vector3() }, cloudL: { value: new THREE.Vector3() } }"
def cut(f,start,end,new):
    if only and f not in only: return
    p=os.path.join(D,f); s=open(p,encoding='utf-8').read(); a=s.find(start)
    if a<0 or s.count(start)!=1: print('MISS cut',f,start[:80]); return
    b=s.find(end,a)
    if b<0: print('MISS end',f,end[:80]); return
    open(p,'w',encoding='utf-8').write(s[:a]+new+s[b+len(end):])
cut('js/world.js',"    /* The sky is drawn last,","scene.add(dome);\n","    const dome = Weather.dome(scene);\n")
cut('js/world.js',"    /* rain */\n","    out.dispose = ","""    /* weather: what it does to the ground. Everything else about it is in weather.js */
    const tint = (m, a, b, k, f = 1) => m.color.set(a).lerp(TC.set(b), k).multiplyScalar(f), TC = new THREE.Color(), soak = !!T.def.soaked;
    Weather.ground(out.road, 'road', true); Weather.ground(grassMat, 'grass'); Weather.ground(paint, 'paint', true);
    out.sky = Weather.rig({ renderer, scene, U: nat.U, low, skyMat, dome, pm, sunL, hemi, sunDir, haze: 1, thick: 1, hemi0: 0.75, sun0: 5.2, cams: [[cc, sky], [eCam, eScene]], env: () => eCam.renderTarget.texture, seen: () => { nat.water.uniforms.cube.value = eCam.renderTarget.texture; },
      wet: (p, w) => { const r = out.road, s = soak ? 1 - w : 0; r.roughness = lerp(lerp(0.93, 0.24, w), 0.20, s); tint(r, 0xdde6f4, 0x8f949a, w).lerp(TC.set(0x7d8288), s); r.envMapIntensity = lerp(lerp(0.4, 0.9, w), 0.75, s); tint(grassMat, 0xffffff, 0xb9c0b0, w, 1.35); } });
    out.dispose = """)
P('js/world.js',[
 ("uniforms: { wet: { value: 0 } }",SKYU),
 ("cube.dispose(); eCam.renderTarget.dispose(); if (out.env) out.env.dispose(); pm.dispose();","out.sky.dispose(); eCam.renderTarget.dispose(); pm.dispose();"),
 ("addScaledVector(sunDir, 160)","addScaledVector(out.sky.dir || sunDir, 160)"),
])
cut('js/country.js',"    const dome = new THREE.Mesh(","scene.add(dome);\n","    const dome = Weather.dome(scene);\n")
cut('js/country.js',"    /* rain, weather and tidying up */\n","    out.boards = ","""    /* weather: what it does to the ground. Everything else about it is in weather.js */
    const TC = new THREE.Color(), tint = (m, a, b, k, f = 1) => m.color.set(a).lerp(TC.set(b), k).multiplyScalar(f); Weather.ground(out.road, 'croad', true); Weather.ground(worn, 'worn', true); Weather.ground(marking, 'marking', true); Weather.ground(earth, 'earth');                    // the stones borrow the earth's changes
    out.sky = Weather.rig({ renderer, scene, U, low, skyMat, dome, pm, sunL, hemi, sunDir: SUN, haze: HAZE, thick: 1.6, hemi0: 1.2, sun0: 5.0, origin: () => O, cams: [[cc, sky]], env: c => c.texture, seen: c => { U.cube.value = c.texture; },
      wet: (p, w) => { const r = out.road; r.roughness = lerp(0.93, 0.24, w); tint(r, 0xdde6f4, 0x8f949a, w); r.envMapIntensity = lerp(0.4, 0.9, w); worn.color.copy(r.color); worn.roughness = lerp(0.93, 0.12, w); worn.envMapIntensity = r.envMapIntensity; worn.normalScale.setScalar(lerp(1, 0.45, w)); for (const m of [earth, rockMat]) tint(m, 0xffffff, 0xb9c0b0, w, 1.35); } });
    out.boards = """)
P('js/country.js',[
 ("const U = { wet: { value: 0 }","const U = { ...Nature.AIRU, wet: { value: 0 }"),
 SUN2('1.50,1.02,.58'),(f'skyC=mix(vec3(.30,.40,.60),{DA},wet)','skyC=mix(vec3(.30,.40,.60),dimA,wet)'),
 ("FOGGED = 'c=mix(c,airCol(normalize(vRel),wet),airAmt(vRel,cameraPosition.y,dens));'","FOGGED = Nature.FOGGED"),
 ("uniforms: { wet: U.wet }",SKYU),
 ("sheet.b, cube]) t.dispose()","sheet.b]) t.dispose()"),
 ("if (out.env) out.env.dispose(); pm.dispose();","out.sky.dispose(); pm.dispose();"),
 ("addScaledVector(SUN, 160)","addScaledVector(out.sky.dir || SUN, 160)"),
])
P('js/track.js',[("const e = this.v[q] - c.speed, side","const e = min(this.v[q], this.cap || 99) - c.speed, side")])
P('js/audio.js',[("const wet = car.grip < 0.9 ? 0.25 : 1;","const wet = car.grip < 0.5 ? 0.06 : car.grip < 0.9 ? 0.25 : 1;")])
P('js/physics.js',[
 ("    constructor(spec, ground) {\n      this.spec = spec; this.ground = ground; this.grip = 1;","    constructor(spec, ground) {\n      this.spec = spec; this.ground = ground; this.grip = 1; this.wind = [0, 0]; this.film = null;       // wind: m/s over the ground. film(x, y): millimetres of water on the road"),
 ("v < 9 ? (this.spec.awd ? 0.85 : 0.45) : 0.12, 1);","v < 9 ? (this.spec.awd ? 0.85 : 0.45) * (this.grip < 0.55 ? this.grip * 0.5 : 1) : 0.12, 1);          // on snow it may shut the engine down much further"),
 ("        q.Fz = Fz;\n","        q.Fz = Fz; q.water = this.film && g.surf < 2 && !g.rib && Fz > 1 ? this.film(X, Y) : 0;\n"),
 ("        if (Fz > 1) {\n","""        /* Water: the tread clears a thin film. In deeper water a wedge builds up under the tyre with the square of the speed and lifts it off the road (aquaplaning),
           almost entirely at about 90 km/h in 5 mm and 135 km/h in 1 mm. Wide tyres float sooner. Pushing the water aside also drags on the wheel. */
        let lift = 0, wade = 0; if (q.water > 0.05) { const vc = 38 * q.water ** -0.25 * (0.2 / q.width) ** 0.25; lift = min(0.93, (vx / vc) ** 4 * 0.8); wade = 0.35 * q.water * q.width * vx * avx; }
        q.lift = lift;
        if (Fz > 1) {
"""),
 ("          mu = q.mu * g.mu * wet * temp *","          mu = q.mu * g.mu * wet * temp * (1 - lift) *"),
 ("        const ix = Ftx * fx + Fty * lx + Fz * n0, iy = Ftx * fy + Fty * ly + Fz * n1;","        const ix = (Ftx - wade) * fx + Fty * lx + Fz * n0, iy = (Ftx - wade) * fy + Fty * ly + Fz * n1;"),
 ("""      const V = hypot(vb[0], vb[1], vb[2]), qd = 0.5 * RHO * V;
      const face = max(0, vb[0]) * vb[0] / (V * V + 0.01),""","""      /* Air speed is the car's own less the wind's. A crosswind pushes ahead of the centre of gravity, so it also turns the car off its line. */
      const W = this.wind, w0 = R[0] * W[0] + R[3] * W[1], w1 = R[1] * W[0] + R[4] * W[1], w2 = R[2] * W[0] + R[5] * W[1], va0 = vb[0] - w0, va1 = vb[1] - w1, va2 = vb[2] - w2;
      const V = hypot(va0, va1, va2), qd = 0.5 * RHO * V;
      const face = max(0, va0) * va0 / (V * V + 0.01),"""),
 ("Fx -= qd * s.CdA * vb[0]; Fy -= qd * 3.2 * vb[1]; Fzb -= qd * 4 * vb[2];","Fx -= qd * s.CdA * va0; Fy -= qd * 3.2 * va1; Fzb -= qd * 4 * va2; Mz += qd * 3.2 * w1 * 0.35;"),
])
P('index.html',[
 ('  <fieldset id="cars">','  <fieldset id="weathers"><legend>Weather</legend></fieldset>\n  <fieldset id="cars">'),
 ('    <label class="switch">Wet track<input type="checkbox" id="owet"></label>\n',''),
 ('<script src="js/world.js"></script>','<script src="js/weather.js"></script>\n<script src="js/world.js"></script>'),
 ("with realistic tyre,","with clear, blustery, rainy, foggy, snowy, stormy or changing weather, and realistic tyre,"),
])
P('css/style.css',[
 ("#tracks,#cars{display:grid","#tracks,#cars,#weathers{display:grid"),("#tracks legend,#cars legend{grid-column:1/-1}","#tracks legend,#cars legend,#weathers legend{grid-column:1/-1}"),
 ("#cars{grid-template-columns:1fr 1fr}","#weathers{grid-template-columns:1fr 1fr}#weathers b{font-size:17px}#weathers span{display:block;font-size:14px;line-height:1.25}#weathers .plate:last-child{grid-column:1/-1}\n#cars{grid-template-columns:1fr 1fr}"),
 ("#cars .plate,#tracks .plate{padding","#cars .plate,#tracks .plate,#weathers .plate{padding"),("#cars b,#tracks b{font-size:16px}","#cars b,#tracks b,#weathers b{font-size:16px}"),
])
P('js/main.js',[
 ("line: false, wet: false,","line: false, weather: '',"),
 ("  if (!Track.TRACKS.some(","  if (!Weather.TYPES[opt.weather]) opt.weather = opt.wet ? 'rain' : 'clear'; delete opt.wet; const climate = new Weather.Climate(opt.weather); let roar = null;\n  if (!Track.TRACKS.some("),
 ("const soaked = () => opt.wet || !!(T && T.def.soaked), grip = () => T.def.grip || (opt.wet ? 0.68 : 1), bestKey = () => 'best.' + opt.car + (opt.track === 'forest' ? '' : '.' + opt.track) + (opt.wet && !T.def.soaked ? '.wet' : '');",
  """const soaked = () => climate.p.water > 0.5 || !!(T && T.def.soaked) && !white(), white = () => climate.p.snow > 0.5, grip = () => min(T.def.grip || 1, climate.p.grip), kind = () => opt.weather === 'clear' || opt.weather === 'rain' && T.def.soaked ? '' : '.' + (opt.weather === 'rain' ? 'wet' : opt.weather), bestKey = () => 'best.' + opt.car + (opt.track === 'forest' ? '' : '.' + opt.track) + kind(), driftKey = () => 'drift.' + opt.track + '.' + opt.car + kind();
  /* The autopilot plans for the grip there is, and slows for deep water, gusts and what it can see */
  let planned = 0; const plan = () => { const g = car.grip, c = climate.p; car.grip = g * c.plan; if (!driver || driver.c !== car || driver.t !== T) driver = Track.pilot(T, car, 0.92); else { const m = driver.m; driver = Track.pilot(T, car, 0.92); driver.m = m; if (pilot) driver.find(false); } car.grip = g; driver.cap = c.cap; planned = g * c.plan; };
  const forecast = () => { car.grip = grip(); car.wind = climate.wind; car.film = climate.p.film > 0.02 ? climate.film : null; if (driver) driver.cap = climate.p.cap; if (driver && abs(car.grip * climate.p.plan - planned) > 0.05) plan(); };"""),
 ("  $('cars').insertAdjacentHTML(","  $('weathers').insertAdjacentHTML('beforeend', Object.entries(Weather.TYPES).map(([k, w]) => `<label class=\"plate\"><input type=\"radio\" name=\"weather\" id=\"weather-${k}\" value=\"${k}\"><b>${w.name}</b><span>${w.note}</span></label>`).join(''));\n  $('cars').insertAdjacentHTML("),
 ("oline: 'line', owet: 'wet',","oline: 'line',"),
 ("$('track-' + opt.track).checked = true;","$('track-' + opt.track).checked = $('weather-' + opt.weather).checked = true;"),
 ("  const applyFx = ","  $('weathers').addEventListener('change', e => { opt.weather = e.target.value; store.set('opt', opt); climate.set(opt.weather); if (T) { world.sky.set(climate); forecast(); plan(); newLap(true); loadBest(); marks.last.fill(null); } });\n  const applyFx = "),
 (" if (k === 'owet' && T) { world.weather(opt.wet ? 1 : 0, soaked() ? 1 : 0); car.grip = grip(); driver = Track.pilot(T, car, 0.92); newLap(true); loadBest(); } });"," });"),
 ("store.get('drift.' + opt.track + '.' + opt.car, 0)","store.get(driftKey(), 0)"),("store.set('drift.' + opt.track + '.' + opt.car, drift.best)","store.set(driftKey(), drift.best)"),
 ("car.grip = grip(); applyAids(); model","forecast(); applyAids(); model"),
 ("world.W.add(model.group); driver = Track.pilot(T, car, 0.92);","world.W.add(model.group); plan();"),
 ("if (sound) { sound.dispose(); sound = null; }","if (sound) { sound.dispose(); sound = roar = null; }"),
 ("world.weather(opt.wet ? 1 : 0, soaked() ? 1 : 0);","climate.set(opt.weather); world.sky.set(climate);"),
 ("controls(dt); acc = min(acc + dt, 0.1);","controls(dt); const news = climate.tick(dt); if (news) say({ clear: 'The sky is clearing', blustery: 'The wind is getting up', storm: 'A thunderstorm is coming', rain: 'The storm is easing to rain', fog: 'Fog is rolling in' }[news], 2.5); forecast(); acc = min(acc + dt, 0.1);"),
 ("world.rainTick(camera.position, mode === 'drive' ? { x: car.v[0], z: -car.v[1] } : { x: 0, z: 0 }, dt);","if (mode !== 'drive') climate.tick(dt); skyTick(dt);"),
 ("opt.black ? body.loss : 0); }","opt.black ? body.loss : 0); if (sound) { if (!roar) roar = new Weather.Sound(sound); roar.update(climate, world.sky, car.speed, opt.cam === 1); } }"),
 ("glare.draw(scene, camera, opt.wet)","glare.draw(scene, camera, world.sky)",3),
 ("  /* cameras */\n","""  const lamp = { p: new THREE.Vector3(), d: new THREE.Vector3(), u: new THREE.Vector3() };
  const skyTick = dt => { const R = car.R, p = car.p, n = car.nose - 0.1; lamp.p.copy(v3(p[0] + R[0] * n, p[1] + R[3] * n, p[2] + R[6] * n + 0.12)); lamp.d.set(R[0], R[6], -R[3]); lamp.u.set(R[2], R[8], -R[5]); world.sky.tick(camera, dt, lamp, mode === 'drive' && opt.cam === 1); };

  /* cameras */
"""),
 ("a = w.Fz < 100 || w.g.rib ? 0 : hard ?","a = w.Fz < 100 || w.g.rib ? 0 : white() ? clamp(car.speed / 3, 0, 0.42) : hard ?"),
 ("w.width * 0.9, a, hard ?","w.width * 0.9, a, white() ? [0.20, 0.22, 0.25] : hard ?"),
 ("      if (hard && !soaked() && w.slide > 3.5","      if (white()) { if (car.speed > 5 && r < clamp(car.speed / 30 + w.slide / 12, 0, 0.8) * rate) puffs.add([x - R[0] * 0.3, y - R[3] * 0.3, z + 0.15], [car.v[0] * 0.4 + (Math.random() - 0.5) * 1.5, car.v[1] * 0.4 + (Math.random() - 0.5) * 1.5, 1.2], 0.9, clamp(car.speed / 160 + w.slide / 40, 0.05, 0.34), sprayC(1.15), 1.1); }\n      else if (hard && !soaked() && w.slide > 3.5"),
 ("clamp(w.slide / 45, 0.05, 0.24), [0.80, 0.83, 0.85], 1.1)","clamp(w.slide / 45, 0.05, 0.24), sprayC(1), 1.1)"),
 ("else if (soaked() && hard && car.speed > 14 && r < 0.6 * rate)","else if (soaked() && hard && car.speed > 14 && r < min(0.95, 0.6 + w.water * 0.15) * rate)"),
 ("1.4], 0.9, clamp(car.speed / 400, 0.03, 0.12), [0.74, 0.78, 0.80], 1.0)","1.4 + w.water * 0.35], 0.9 + min(0.8, w.water * 0.16), clamp(car.speed / 400 * (1 + w.water * 0.3), 0.03, 0.15), sprayC(0.95), 1.0)"),
 ("  function effects(dt) {\n","  const sprayC = k => { const c = climate.p.cover, d = Nature.AIRU.dimA.value; return [0.80, 0.83, 0.85].map((v, i) => min(1, lerp(v, d.getComponent(i) * 1.7, c) * k)); }, lerp = (a, b, t) => a + (b - a) * t;\n  function effects(dt) {\n"),
 ("window.sim = { get world()","window.sim = { climate, plan, weather(k) { opt.weather = k; climate.set(k); world.sky.set(climate); forecast(); plan(); }, get driver() { return driver; }, get world()"),
])
