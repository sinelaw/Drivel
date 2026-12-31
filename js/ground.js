/* The ground close to the eye, in two parts.
   soil(): a surface built from six modelled close-ups (grounddata.js): turf, forest floor, gravel, soil, rock and sand. Three more, of a whole cliff, of a steep bank of earth and of a grassy hillside, shape the land from farther off. Which one shows follows from the land; the broad colours still come from it too.
   field(): real blades of grass, clover, flowers and pebbles round the camera. The land is drawn from above into two small pictures, one of its colour and one of its height
   and what grows there, and every blade reads its place from them on the graphics chip. So nothing has to be placed by hand and nothing is stored. The land may move at any time. */
(function () {
  const { sin, cos, PI, min, max, abs, floor, sqrt, hypot } = Math, TAU = PI * 2, LAYER = 3;
  GroundData[0].tile = 1.2;                                                          // blades at their true size
  const TILE = GroundData.map(g => g.tile);

  /* ---- the close-ups, decoded once ---- */
  /** function none<a>() => a | Null */
  const none = () => null;
  /** const UT: { gC: { value: Texture | Null }, gN: { value: Texture | Null } } */
  const UT = { gC: { value: none() }, gN: { value: none() } }; let loading /*: Promise<Undefined> | Null */ = null, fine = 4;
  const array = (D, S, format) => { const t = new THREE.DataArrayTexture(D, S, S, GroundData.length); t.format = format; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = fine; t.needsUpdate = true; return t; };
  const picture = d => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('a close-up did not load')); i.src = 'data:image/webp;base64,' + d; });
  function load(low) {
    if (loading) return loading; fine = low ? 2 : 6; const n = GroundData.length, S = low ? 512 : 1024;
    { const C = new Uint8Array(n * 4), N = new Uint8Array(n * 4).fill(128); GroundData.forEach((g, i) => C.set([...g.mean.map(v => sqrt(v) * 255), 128], i * 4)); UT.gC.value = array(C, 1, THREE.RGBAFormat); UT.gN.value = array(N, 1, THREE.RGBAFormat); }
    const work = (async () => {
      const c = document.createElement('canvas'), C = new Uint8Array(S * S * 4 * n), N = new Uint8Array(S * S * 2 * n); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); if (!g) return;
      for (let k = 0; k < n; k++) {
        const G = GroundData[k], [a, b] = await Promise.all([picture(G.c), picture(G.h)]), o = k * S * S; g.drawImage(a, 0, 0, S, S); C.set(g.getImageData(0, 0, S, S).data, o * 4); g.drawImage(b, 0, 0, S, S); const h = g.getImageData(0, 0, S, S).data, q = G.range / 255 / (2 * G.tile / S) * 0.25 * 255;
        for (let y = 0; y < S; y++) { const u = (y + S - 1) % S * S, d = (y + 1) % S * S, r = y * S; for (let x = 0; x < S; x++) { const i = r + x; C[(o + i) * 4 + 3] = h[i * 4]; N[(o + i) * 2] = max(0, min(255, 128 + (h[(r + (x + 1) % S) * 4] - h[(r + (x + S - 1) % S) * 4]) * q)); N[(o + i) * 2 + 1] = max(0, min(255, 128 + (h[(d + x) * 4] - h[(u + x) * 4]) * q)); } }
        await new Promise(r => setTimeout(() => r(0), 0));                                       // let the page breathe between pictures
      }
      UT.gC.value = array(C, S, THREE.RGBAFormat); UT.gN.value = array(N, S, THREE.RGFormat);
    })().catch(() => { });
    loading = work; return work;
  }

  /* ---- the surface ----
     mt: rock, snow, sand, and a scale from forest floor (0) through grass (0.5) to gravel (1). far: what shades the land beyond the close-ups, given D, the distance; may change k (brightness), and bump. */
  const TURF = 0, WOOD = 1, GRAVEL = 2, SOIL = 3, ROCK = 4, SAND = 5, OWN = [.30, .50, .30, .50, .12, .10];       // OWN: how much of its own colour a close-up keeps
  /* Steep land is seen from the side, from the nearest of eight directions. Where two are about as near, both are read and blended (facing), so that no seam shows. */
  const CRAG = `float gw=smoothstep(.72,.90,normalize(vG).y)*(1.-vM.x)*(1.-vM.y)*(1.-vM.z)*smoothstep(.97,.80,vM.w)*(1.-smoothstep(700.,1600.,D));
          if(gw>.03){ vec2 m0=vP.xz+(textureLod(noi,vP.xz/160.,4.5).gb-.5)*9.; vec3 p1=vec3(m0/22.,8.),p2=vec3(vec2(m0.x*.6+m0.y*.8,m0.x*.8-m0.y*.6)/83.+.37,8.); vec4 t=textureLod(gC,p1,tel+LS-4.46),t2=textureLod(gC,p2,tel+LS-6.38); vec2 s=(textureLod(gN,p1,tel+LS-4.46).rg-.502)*4.; float g=gw*mix(.45,1.,smoothstep(6.,30.,D)); diffuseColor.rgb*=1.-.30*gw*(1.-smoothstep(20.,65.,D));
            diffuseColor.rgb*=mix(vec3(1.),t.rgb*t.rgb*HM*mix(vec3(1.),t2.rgb*t2.rgb*HM,.7),g); bump-=vec3(s.x,0.,s.y)*g*.9;
            /* paths trodden by people and sheep: the lines where a slow wave over the land is nought, broken off here and there */
            vec2 w=vP.xz+(m0-vP.xz)*.5,q=vec2(w.x/61.+1.3*sin(w.y/97.),w.y/53.+1.7*sin(w.x/83.)),cq=cos(q); float way=abs(sin(q.x)+sin(q.y))/max(.004,length(vec2(cq.x/61.+cq.y*1.7*cos(w.x/83.)/83.,cq.x*1.3*cos(w.y/97.)/97.+cq.y/53.)));
            way=(1.-smoothstep(.35,1.25,way+(t.a-.5)*.9))*smoothstep(.36,.50,textureLod(noi,vP.xz/900.,2.).r)*gw*(1.-smoothstep(250.,600.,D)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.225,.14)*(.7+.6*t2.a),way*.85); }
          /* Mountains far off: the same pictures again at the size of a mountainside, seen from the side. Turf, and bare rock breaking through where it is steep */
          float mo=smoothstep(260.,900.,D)*(1.-smoothstep(.1,.45,vM.z));
          if(mo>.02){ vec4 j=NOI(vP.xz/310.,310.); vec2 wq=(textureLod(noi,vP.xz/900.,3.).gb-.5)*60.; vec3 cR=vec3(0.),cG=vec3(0.),bR=vec3(0.),bG=vec3(0.); float h=0.,w,ny=normalize(vG).y;
            for(int i=0;i<2;i++){ vec2 T0=facing(vG.xz,j.r,i,w); if(w<.02)continue; vec2 e1=vec2(dot(vP.xz,T0),vP.y*1.2)+wq,m1=vec2(-e1.x*.94+e1.y*.34,e1.x*.34+e1.y*.94); vec3 p1=vec3(e1/170.,6.),p2=vec3(m1/470.+.31,7.),p3=vec3(e1/230.+.6,8.);
              vec4 t=textureLod(gC,p1,tel+LS-7.41),t2=textureLod(gC,p2,tel+LS-8.88),t3=textureLod(gC,p3,tel+LS-7.85); vec2 s=(textureLod(gN,p1,tel+LS-7.41).rg-.502)*4.,s2=(textureLod(gN,p2,tel+LS-8.88).rg-.502)*4.;
              cR+=w*t.rgb*t.rgb*CM*mix(vec3(1.),t2.rgb*t2.rgb*BM,.6); cG+=w*mix(vec3(1.),t3.rgb*t3.rgb*HM,.75)*mix(vec3(1.),t2.rgb*t2.rgb*BM,.45); bR+=w*(vec3(T0.x*s.x,s.y,T0.y*s.x)+vec3(-T0.x*s2.x,s2.y,-T0.y*s2.x)*.9); bG+=w*vec3(-T0.x*s2.x,s2.y,-T0.y*s2.x)*.7; h+=w*(t.a*.4+t2.a*.6); }
            float cut=smoothstep(.40,.62,(1.-ny)*1.35+(h-.5)*1.3+(j.g-.5)*.9+(NOI(vP.zx/95.,95.).b-.5)*.35)*(1.-vM.y*.75); vec3 rockC=mix(vec3(.255,.235,.205),vec3(.36,.325,.27),j.b);
            diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*mix(vec3(.80,.86,.74),vec3(1.),vM.y)*mix(cG,vec3(1.),vM.y*.6),rockC*cR,cut),mo); bump-=mix(bG*1.4*(1.-vM.y*.5),bR*1.8,cut)*mo; }
          float eb=smoothstep(.90,.75,normalize(vG).y)*(1.-vM.x)*(1.-vM.y)*(1.-smoothstep(300.,1200.,D)),st=smoothstep(.93,.74,normalize(vG).y)*vM.x*(1.-vM.y)*(1.-smoothstep(900.,1600.,D));
          if(eb>.03||st>.03){ vec4 j=NOI(vP.xz/45.,45.); vec2 wq=(textureLod(noi,vP.xz/160.,4.5).gb-.5)*7.; vec3 cE=vec3(0.),cR=vec3(0.),bE=vec3(0.),bR=vec3(0.); float hR=0.,w; vec3 cG=vec3(0.),bG=vec3(0.);
          /* veil: where turf hangs on over a bank of earth, with a torn edge */
          if(eb>.03){ veil=smoothstep(.30,.62,smoothstep(-.045,.0,vColor.g-vColor.r)+(j.g-.5)*1.1+(textureLod(noi,vP.xz/7.+vP.y/11.,tel+5.2).b-.5)*.7)*(1.-smoothstep(.1,.4,vM.z))*smoothstep(.30,.48,normalize(vG).y); }
          for(int i=0;i<2;i++){ vec2 T0=facing(vG.xz,j.r,i,w); if(w<.02)continue; vec2 e1=vec2(dot(vP.xz,T0),vP.y*1.13)+wq,m1=vec2(-e1.x,e1.y);
            if(eb>.03){ vec3 p1=vec3(e1/10.,7.),p2=vec3(m1/37.+.43,7.); vec4 t=textureLod(gC,p1,tel+LS-3.32),t2=textureLod(gC,p2,tel+LS-5.21); vec2 s=(textureLod(gN,p1,tel+LS-3.32).rg-.502)*4.,s2=(textureLod(gN,p2,tel+LS-5.21).rg-.502)*4.;
              cE+=w*t.rgb*t.rgb*BM*mix(vec3(1.),t2.rgb*t2.rgb*BM,.5); bE+=w*(vec3(T0.x*s.x,s.y,T0.y*s.x)*1.1+vec3(-T0.x*s2.x,s2.y,-T0.y*s2.x)*.7); }
            if(eb*veil>.03){ vec3 p1=vec3(e1/11.+.2,8.),p2=vec3(m1/29.+.7,8.); vec4 t=textureLod(gC,p1,tel+LS-3.46),t2=textureLod(gC,p2,tel+LS-4.86); vec2 s=(textureLod(gN,p1,tel+LS-3.46).rg-.502)*4.; cG+=w*t.rgb*t.rgb*HM*mix(vec3(1.),t2.rgb*t2.rgb*HM,.6); bG+=w*vec3(T0.x*s.x,s.y,T0.y*s.x); }
            if(st>.03){ vec3 p1=vec3(e1/16.,6.),p2=vec3(m1/61.+.31,6.); vec4 t=textureLod(gC,p1,tel+LS-4.),t2=textureLod(gC,p2,tel+LS-5.93); vec2 s=(textureLod(gN,p1,tel+LS-4.).rg-.502)*4.,s2=(textureLod(gN,p2,tel+LS-5.93).rg-.502)*4.;
              cR+=w*t.rgb*t.rgb*CM*mix(vec3(1.),t2.rgb*t2.rgb*CM,.55); bR+=w*(vec3(T0.x*s.x,s.y,T0.y*s.x)*1.1+vec3(-T0.x*s2.x,s2.y,-T0.y*s2.x)*.8); hR+=w*t.a; } }
          if(eb>.03){ vec3 turfC=mix(vec3(.265,.240,.115),vec3(.165,.190,.075),smoothstep(.35,.65,j.b)); diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.),cE,eb),mix(diffuseColor.rgb,turfC,eb*.7)*mix(vec3(1.),cG,eb),veil); bump-=mix(bE,bG,veil)*eb; own=1.-eb; }
          if(st>.03){ diffuseColor.rgb*=mix(vec3(1.),cR,st); bump-=bR*st; float ledge=smoothstep(.62,.88,normalize(normalize(vG)-bR*.5).y+(j.a-.5)*.25)*st; vec3 soilC=mix(vec3(.150,.140,.080),vec3(.47,.36,.23),clamp(vM.z*1.5,0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,soilC*(.7+.6*hR),ledge*.6); } }`;
  const lum = c => c[0] * .3 + c[1] * .55 + c[2] * .15, f = v => v.toFixed(5);
  function soil(mat, U, far = '', snowy = false) {
    const LS = f(Math.log2(fine < 4 ? 512 : 1024)), crag = snowy ? CRAG.replaceAll('LS', LS).replace(/([CBH])M/g, (_, c) => `vec3(${GroundData['CBH'.indexOf(c) + 6].mean.map(v => f(1 / v)).join(',')})`) : '';
    const layer = (i, code) => `if(w[${i}]>.02){ vec4 t; vec2 s; ${code} `, end = i => ` t.rgb*=t.rgb; vec3 r=mix(base*t.rgb*vec3(${GroundData[i].mean.map(v => f(1 / v)).join(',')}),t.rgb*(dot(base,vec3(.3,.55,.15))*${f(1 / lum(GroundData[i].mean))}),${f(OWN[i])}); float e=w[${i}]*(.12+t.a*t.a*1.9); sum+=r*e; n+=vec3(s.x,0.,s.y)*e; all+=e; }`;
    /* flat ground is seen from above. Two copies, turned against each other, take turns so that no pattern repeats in rows */
    /* tel: how coarse a reading may be, from how much land one pixel covers. Worked out once and shared, which is far cheaper on a phone than letting the chip do it for every reading. */
    const lod = i => `tel+${f(Math.log2(fine < 4 ? 512 : 1024) - Math.log2(TILE[i]))}`;
    /* face: where on the close-up a point lies. Banks steeper than about 45 degrees are seen from the side, or the picture would stretch down them; the change-over is ragged so that it leaves no line */
    const LEAN = '(up?vec3(s.x,0.,s.y):vec3(wT.x*s.x,s.y,wT.y*s.x))';
    /* near the eye the picture is averaged along the way the ground moved while the light was gathered: see blur.js. ds: that way, across the close-up */
    const read = i => `t=vec4(0.); s=vec2(0.); for(int j=0;j<dn;j++){ vec3 q=vec3(p+(turnK<.5?ds*${f(1 / TILE[i])}:turn*ds*${f(1 / TILE[i] / 1.25)})*((float(j)+.5)/float(dn)-.5),${i}.); t+=textureLod(gC,q,${lod(i)}); s+=textureLod(gN,q,${lod(i)}).rg; } t/=float(dn); s=(s/float(dn)-.502)*4.;`;
    const flat = i => layer(i, `vec2 p=turnK<.5?face*${f(1 / TILE[i])}:turn*face*${f(1 / TILE[i] / 1.25)}; ${read(i)} if(turnK>.5)s=s*turn;`) + end(i).replace('vec3(s.x,0.,s.y)', LEAN);
    const steep = i => layer(i, `vec2 p=face*${f(1 / TILE[i])}; t=textureLod(gC,vec3(p,${i}.),${lod(i)}); s=(textureLod(gN,vec3(p,${i}.),${lod(i)}).rg-.502)*4.;`) + end(i).replace('vec3(s.x,0.,s.y)', LEAN);
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { gC: UT.gC, gN: UT.gN, noi: U.noi, drift: Blur.DRIFT });
      s.vertexShader = 'attribute vec4 mt;varying vec4 vM;varying vec3 vP;varying vec3 vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=mt;vP=(modelMatrix*vec4(position,1.)).xyz;vG=mat3(modelMatrix)*normal;');
      s.fragmentShader = 'precision highp sampler2DArray;uniform vec4 drift;uniform sampler2DArray gC,gN;uniform sampler2D noi;varying vec4 vM;varying vec3 vP;varying vec3 vG;vec3 bump;vec2 along(vec2 g,float j){ vec2 a=abs(g)+1e-5; float m=.414*(.75+j*.5); vec2 d=a.y<a.x*m?vec2(1.,0.):a.x<a.y*m?vec2(0.,1.):vec2(.7071)*sign(g+1e-6); return vec2(-d.y,d.x); }\nvec2 facing(vec2 g,float j,int i,out float w){ float a=atan(g.y,g.x+1e-6)*1.2732395+(j-.5)*.4,k=floor(a),r=smoothstep(.34,.66,a-k); w=i==0?1.-r:r; a=(k+float(i))*.78539816; return vec2(-sin(a),cos(a)); }\n#define NOI(p,size) textureLod(noi,p,tel+8.-log2(size))\n#define REACH ' + (fine < 4 ? '100.' : '150.') + '\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float D=length(vRel),k=1.; vec3 ta=dFdx(vP),tb=dFdy(vP); float t0=dot(ta,ta),t1=dot(tb,tb),tel=.5*mix(log2(min(t0,t1)+1e-9),log2(max(t0,t1)+1e-9),.5),own=1.,veil=0.; bump=vec3(0.); ${far} diffuseColor.rgb*=k; ${crag}
          vec3 gG=normalize(vG); float show=(1.-smoothstep(REACH*.5,REACH,D))*(.12+.88*own);
          if(show>0.){ vec4 N1=NOI(vP.xz/7.5,7.5),N2=NOI(vP.zx/45.+.37,45.); float rock=vM.x,sand=vM.z,wood=max(0.,1.-vM.w*2.),grav=max(0.,vM.w*2.-1.),grass=1.; vec3 base=diffuseColor.rgb;
            float w[6],bank=smoothstep(.92,.78,gG.y); sand*=1.-bank; rock=smoothstep(.25,.75,rock+(N1.r-.5)*.5); w[${ROCK}]=rock; grass-=rock; w[${SAND}]=grass*smoothstep(.2,.8,sand+(N1.g-.5)*.4); grass-=w[${SAND}]; w[${GRAVEL}]=grass*smoothstep(.2,.8,grav+(N1.b-.5)*.5); grass-=w[${GRAVEL}]; w[${WOOD}]=grass*smoothstep(.2,.8,wood+(N1.a-.5)*.6); grass-=w[${WOOD}];
            float bare=smoothstep(.62,.80,N1.a*.5+N2.r*.5+clamp((vColor.r-vColor.g)*2.5,-.12,.22)); bare=max(bare,bank*(1.-veil)); w[${SOIL}]=grass*bare; w[${TURF}]=grass-w[${SOIL}];
            vec3 A=abs(gG); bool up=A.y*(.85+N1.b*.3)>max(A.x,A.z); vec2 wT=along(gG.xz,N1.a); vec2 face=up?vP.xz:vec2(dot(vP.xz,wT),vP.y*1.15);
            vec2 ds=(up?drift.xz:vec2(dot(drift.xz,wT),drift.y*1.15))*(1.-smoothstep(drift.w*.6,drift.w+.001,D)); int dn=D<drift.w?${fine < 4 ? 5 : 8}:1; const mat2 turn=mat2(.8,.6,-.6,.8); float turnK=step(.5,N1.g+(N2.b-.5)*.4); vec3 sum=vec3(0.),n=vec3(0.); float all=.0001;
            ${flat(TURF)} ${flat(WOOD)} ${flat(GRAVEL)} ${flat(SOIL)} ${steep(ROCK)} ${flat(SAND)}
            ${snowy ? 'show*=1.-vM.y*.85;' : ''} diffuseColor.rgb=mix(base,sum/all,show); bump-=n/all*show*.85; } ${snowy ? `bump*=.2+.8*smoothstep(-.12,.35,dot(normalize(vG),vec3(${Nature.SUN.toArray().map(f).join(',')})));` : ''} }`)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(normal+(viewMatrix*vec4(bump,0.)).xyz);');
    };
    return mat;
  }
  /* surfaces that count when the land is drawn from above */
  const mark = m => { if (m) m.layers.enable(LAYER); return m; };

  const ball = detail => { const p = new THREE.IcosahedronGeometry(1, detail).attributes.position; if (!p) throw new Error('a ball without corners'); return p; };

  /* ---- what grows ----
     Everything is modelled in metres. root: place in a square tile. par: a random number, kind (0 blade, 1 leaf, 2 flower, 3 pebble), height along the plant from 0 to 1, and brightness. */
  /** type Spec = { tufts: Number, per: Number, wide: Number, w: Number, seg: Number, tall: Number, many: Number, leaves?: Number, flowers?: Number, stones?: Number, fine?: Number } */
  /** function plants(size: Number, seed: Number, spec: Spec) => BufferGeometry */
  function plants(size, seed, spec) {
    let sd = seed; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, sp = v => (rnd() - .5) * 2 * v, P = [], N = [], Q = [], A = [], I = [];
    const v = (p, n, r, a) => { P.push(...p); N.push(...n); Q.push(...r); A.push(...a); return P.length / 3 - 1; };
    const blade = (r, H, W, lean, seg, a, kind, foot, id) => {                                    // a blade that narrows and bends over
      const dx = cos(a), dz = sin(a), sx = -dz, sz = dx, br = .78 + rnd() * .44, n0 = [dx * .28 + sx * .1, .95, dz * .28 + sz * .1]; let last /*: Number[] | Null */ = null;
      for (let k = 0; k < seg; k++) { const t = k / seg, y = foot + H * (t - lean * .25 * t * t), o = H * lean * t * t, w = W * (kind === 1 ? sin(PI * min(1, .18 + t * .85)) : 1 - t * t * .75), c = [dx * o, y, dz * o], l = v([c[0] - sx * w, c[1], c[2] - sz * w], [n0[0] - sx * .3, n0[1], n0[2] - sz * .3], r, [id, kind, t, br]), m = v([c[0] + sx * w, c[1], c[2] + sz * w], [n0[0] + sx * .3, n0[1], n0[2] + sz * .3], r, [id, kind, t, br]); const was = last; if (was) I.push(was[0], was[1], l, l, was[1], m); last = [l, m]; }
      const o = H * lean, tip = v([dx * o, foot + H * (1 - lean * .25), dz * o], n0, r, [id, kind, 1, br]); const end = last; if (end) I.push(end[0], end[1], tip);
    };
    for (let c = 0; c < spec.tufts; c++) { const x = rnd() * size, z = rnd() * size, big = .7 + rnd() * .6, a0 = rnd() * TAU, n = spec.per; for (let k = 0; k < n; k++) { const a = a0 + k * 2.4 + sp(.5), d = spec.wide * sqrt(rnd()); blade([x + cos(a) * d, z + sin(a) * d], (.11 + rnd() * .15) * big, spec.w * (.7 + rnd() * .6), .25 + rnd() * .75, spec.seg, a, 0, 0, rnd()); } }
    /* tussocks: tall arching grass standing in clumps, one random number for each clump */
    for (let c = 0; c < (spec.tall || 0); c++) { const x = rnd() * size, z = rnd() * size, id = rnd(), n = spec.many, big = .75 + rnd() * .6; for (let k = 0; k < n; k++) { const a = k * 2.4 + sp(.6), d = .10 * big * sqrt(k / n); blade([x + cos(a) * d, z + sin(a) * d], (.30 + rnd() * .36) * big, spec.w * 1.7 * (.7 + rnd() * .6), .2 + rnd() * .9, spec.seg + 1, a, 4, 0, id); }
      /* stalks with a head of seed, above the rest */
      for (let k = 0; k < n / 9; k++) { const a = rnd() * TAU, H = (.58 + rnd() * .34) * big, l = .10 + rnd() * .35, r = [x + cos(a) * .05, z + sin(a) * .05], w = spec.w * .55; blade(r, H, w, l, spec.seg + 1, a, 5, 0, id); const o = H * l, y = H * (1 - l * .25), q = spec.w * (1.6 + rnd()), h = .09 + rnd() * .07, tx = cos(a), tz = sin(a); for (const [ux, uz] of [[-tz, tx], [tx, tz]]) { const p = [[tx * (o - h * .15), y - h * .5, tz * (o - h * .15)], [tx * o - ux * q, y, tz * o - uz * q], [tx * o + ux * q, y, tz * o + uz * q], [tx * (o + h * .3), y + h * .6, tz * (o + h * .3)]].map(p => v(p, [ux * .2, .9, uz * .2], r, [id, 5, 1, .9 + rnd() * .3])); I.push(p[0], p[1], p[2], p[1], p[3], p[2]); } } }
    for (let c = 0; c < (spec.leaves || 0); c++) { const r = [rnd() * size, rnd() * size], n = 5 + floor(rnd() * 5), b = .8 + rnd() * .7; for (let k = 0; k < n; k++) blade(r, (.045 + rnd() * .055) * b, .010 * b, 1.1 + rnd() * .7, 3, k / n * TAU + sp(.3), 1, .004, rnd()); }                                    // dandelion, plantain
    for (let c = 0; c < (spec.flowers || 0); c++) { const r = [rnd() * size, rnd() * size], H = .16 + rnd() * .16, id = rnd(), a0 = rnd() * TAU, q = .009 + rnd() * .006, top = [cos(a0) * H * .12, H, sin(a0) * H * .12], sw = .0022; const b = [v([-sw, 0, 0], [0, 1, 0], r, [id, 0, .3, .9]), v([sw, 0, 0], [0, 1, 0], r, [id, 0, .3, .9]), v([top[0], top[1], top[2]], [0, 1, 0], r, [id, 0, .7, .9])]; I.push(...b); const mid = v([top[0], top[1] + .002, top[2]], [0, 1, 0], r, [id, 2, .2, 1]); const ring = []; for (let k = 0; k < 10; k++) { const a = a0 + k / 10 * TAU, d = q * (k % 2 ? 1 : .62); ring.push(v([top[0] + cos(a) * d, top[1] + (k % 2 ? .003 : 0), top[2] + sin(a) * d], [cos(a) * .3, .95, sin(a) * .3], r, [id, 2, 1, k % 2 ? 1 : .8])); } ring.forEach((e, k) => I.push(mid, e, ring[(k + 1) % 10])); }
    for (let c = 0; c < (spec.stones || 0); c++) { const r = [rnd() * size, rnd() * size], g = ball(spec.fine || 0), R = .007 + rnd() ** 4 * .045, a = rnd() * TAU, sx = .8 + rnd() * .5, sy = .45 + rnd() * .3, id = rnd(), b = .75 + rnd() * .5, at = new Map(), o = rnd() * 9; for (let i = 0; i < g.count; i++) { const e = [g.getX(i), g.getY(i), g.getZ(i)], key = e.map(q => q.toFixed(3)).join(); const had = at.get(key); if (had !== undefined) { I.push(had); continue; } const k = .86 + .14 * sin(e[0] * 3 + o) * cos(e[2] * 4 + o) + .10 * sin(e[1] * 5 + o * 2), X = e[0] * sx * k * R, Z = e[2] * k * R, there = v([X * cos(a) - Z * sin(a), e[1] * sy * R * k + R * .12, X * sin(a) + Z * cos(a)], [e[0] * cos(a) - e[2] * sin(a), e[1], e[0] * sin(a) + e[2] * cos(a)], r, [id, 3, .5 + .5 * e[1], b]); at.set(key, there); I.push(there); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('root', new THREE.Float32BufferAttribute(Q, 2)); g.setAttribute('par', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); return g;
  }

  function field(o) {
    const { low, U, W, moved } = o, renderer /*: Renderer */ = o.renderer, scene /*: Object3D */ = o.scene;
    load(low); const SPAN = low ? 144 : 176, RES = low ? 512 : 768, STEP = 14, RINGS = low ? [[3, 6], [3, 18], [6, 46]] : [[3, 13], [3, 34], [6, 74]], CAP = low ? [34, 130, 130] : [90, 420, 420];
    const target = type => new THREE.WebGLRenderTarget(RES, RES, { type, generateMipmaps: false, depthBuffer: true }), colT = target(THREE.UnsignedByteType), lieT = target(THREE.HalfFloatType), F = { fCol: { value: colT.texture }, fLie: { value: lieT.texture }, fAt: { value: new THREE.Vector4(0, 0, SPAN, 0) }, fCar: { value: new THREE.Vector4(1e6, 0, 1, 0) }, fTime: U.time, noi: U.noi, fSnow: { value: 0 } };
    const above = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 1, 1500); above.layers.set(LAYER); above.up.set(0, 0, -1); above.matrixAutoUpdate = true;
    const from = d => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { y0: { value: 0 } }, vertexShader: 'attribute vec3 color;attribute vec4 mt;varying vec3 c;varying vec4 m;varying vec2 h;void main(){c=color;m=mt;vec4 w=modelMatrix*vec4(position,1.);h=vec2(w.y,normalize(mat3(modelMatrix)*normal).y);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'uniform float y0;varying vec3 c;varying vec4 m;varying vec2 h;void main(){' + (d ? 'float g=m.w>.99?0.:max(0.,m.w*2.-1.),f=max(0.,1.-m.w*2.);gl_FragColor=vec4(h.x-y0,(1.-m.x)*(1.-smoothstep(.0,.35,g))*step(m.w,.99)*(1.-m.z*.93)*(1.-f*.72)*smoothstep(.36,.58,h.y),max(g,m.x*.5),m.y);' : 'gl_FragColor=vec4(sqrt(c),1.);') + '}' }), colM = from(false), lieM = from(true);
    const seen = m => new THREE.Mesh(new THREE.BufferGeometry(), m).material, passes = [{ t: colT, m: seen(colM) }, { t: lieT, m: seen(lieM) }];
    const last = { x: 1e9, z: 1e9, wx: 0, wz: 0, n: -1, t: 0 }; let on = true, clock = 0;
    const survey = p => {
      const r = renderer, old = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()).clone(), ca = r.getClearAlpha(), sh = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate, hook = scene.onBeforeRender, over = scene.overrideMaterial, ac = r.autoClear;
      const x = Math.round(p.x), z = Math.round(p.z); F.fAt.value.set(x, z, SPAN, p.y); above.position.set(x, p.y + 700, z); above.lookAt(x, p.y, z); above.updateMatrixWorld(true); lieM.uniforms.y0.value = p.y; scene.onBeforeRender = () => { }; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.autoClear = true; r.setClearColor(0, 0);
      try { for (const { t, m } of passes) { scene.overrideMaterial = m; r.setRenderTarget(t); r.render(scene, above); } }
      finally { scene.overrideMaterial = over; scene.onBeforeRender = hook; r.shadowMap.autoUpdate = sh; r.shadowMap.needsUpdate = need; r.autoClear = ac; r.setRenderTarget(old); r.setClearColor(cc, ca); }
      last.x = p.x; last.z = p.z; last.wx = W.position.x; last.wz = W.position.z; last.t = clock;
    };
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, F);
      s.vertexShader = `attribute vec4 tile;attribute vec2 root;attribute vec4 par;uniform sampler2D fCol,fLie,noi;uniform vec4 fAt,fCar;uniform float fTime,fSnow;varying vec3 vTint;varying float vUp;\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `
        vec2 rt=root-tile.w; float qa=tile.z*1.5707963,qc=cos(qa),qs=sin(qa); mat2 Q=mat2(qc,qs,-qs,qc); vec2 at=tile.xy+Q*rt,uv=(at-fAt.xy)/fAt.z*vec2(1.,-1.)+.5; vec4 lie=textureLod(fLie,uv,0.); vec3 land=textureLod(fCol,uv,0.).rgb; land*=land; vec4 nz=textureLod(noi,at/22.5,0.);
        float far=distance(at,cameraPosition.xz),grow=1.-smoothstep(RING.y-RING.y*.16,RING.y,far); if(RING.x>0.)grow*=smoothstep(RING.x*.84,RING.x,far); vec3 q=position,objectNormal=normal; objectNormal.xz=Q*objectNormal.xz; q.xz=Q*q.xz; vUp=par.z;
        float lush=smoothstep(.28,.62,nz.r*.6+nz.g*.4),pick=fract(par.x*7.13+nz.b*3.);
        if(par.y<2.5||par.y>3.5){ bool tus=par.y>3.5; float g=lie.y,tall=mix(mix(.80,2.0,lush)*(.8+.5*nz.b),.50,lie.w); if(!tus&&par.x>g*(par.y>1.5?.25+lush:1.2))grow=0.; if(par.y>1.5&&lie.w>.5)grow=0.; if(tus){ if(par.x>g*(.34+.66*lush))grow=0.; tall=1.; } if(par.y>.5&&par.y<1.5)tall=max(.7,tall*.8);
          vec2 c=at-fCar.xy; float u=abs(dot(c,fCar.zw)),l=abs(dot(c,vec2(-fCar.w,fCar.z))); tall*=1.-.5*fSnow; if(par.x>1.-fSnow*.45&&!tus)grow=0.; float press=(1.-smoothstep(2.1,2.5,u))*(1.-smoothstep(.95,1.2,l)); tall*=mix(1.,.18,press); q*=vec3(mix(1.,tall,.6),tall,mix(1.,tall,.6))*grow; q.xz*=1.+WIDE*far;
          float b=(par.y>1.5&&!tus?.55:par.z*par.z)*tall; if(tus)b*=2.4; q.xz+=vec2(sin(fTime*1.9+at.x*.55+at.y*.23),cos(fTime*1.6+at.y*.5))*b*(.018+.030*nz.a)*grow+vec2(.02,.012)*b*sin(fTime*5.3+par.x*40.)*grow;
          vec3 straw=vec3(.36,.29,.13)*(dot(land,vec3(.3,.55,.15))/.17+.25)*.75; float dry=smoothstep(.80,.97,pick+(land.r-land.g)*1.2); vTint=mix(land*mix(vec3(.74,1.,.80),vec3(1.06,1.10,.90),pick),straw,dry*.85)*par.w*mix(.30,1.62,par.z);
          if(par.y>.5&&par.y<1.5)vTint=land*vec3(.72,1.05,.70)*par.w*mix(.7,1.2,par.z);
          if(tus)vTint=mix(vTint*1.1,straw*par.w*mix(.45,1.35,par.z),par.y>4.5?.9:.08+.75*nz.b*nz.b); else if(par.y>1.5){ float h=fract(par.x*13.7+nz.g*2.); vTint=par.z<.5?vec3(.62,.40,.03):(h<.45?vec3(.78,.77,.72):h<.75?vec3(.72,.52,.03):vec3(.42,.25,.58))*par.w; } }
        else { float g=max(lie.z,(1.-lie.y)*.12); if(par.x>g*1.1+.03)grow=0.; q*=grow; vTint=mix(vec3(.27,.25,.225),land*1.15,.55)*par.w*mix(.55,1.1,par.z); vUp=1.; }
        if(uv.x<.004||uv.y<.004||uv.x>.996||uv.y>.996)grow=0.; if(grow<=.001)q=vec3(0.); q+=vec3(at.x,lie.x+fAt.w-.012,at.y);`)
        .replace('#include <begin_vertex>', 'vec3 transformed=q;');
      s.fragmentShader = 'varying vec3 vTint;varying float vUp;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vTint;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.75,.82),snowK*(.30+.62*vUp));').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
        .replace('#include <opaque_fragment>', 'outgoingLight+=reflectedLight.directDiffuse*vec3(1.1,1.2,.45)*pow(max(dot(normalize(vRel),SUN),0.),5.)*vUp*1.1;\n#include <opaque_fragment>');
    };
    const specs /*: Spec[] */ = low ? [{ tufts: 170, per: 8, wide: .05, w: .0040, seg: 2, leaves: 6, flowers: 3, stones: 34, tall: 7, many: 26 }, { tufts: 84, per: 6, wide: .06, w: .0060, seg: 1, leaves: 1, flowers: 1, stones: 5, tall: 7, many: 14 }, { tufts: 84, per: 5, wide: .10, w: .0115, seg: 1, tall: 13, many: 9 }] : [{ tufts: 420, per: 9, wide: .045, w: .0030, seg: 3, leaves: 14, flowers: 6, stones: 100, fine: 1, tall: 15, many: 46 }, { tufts: 190, per: 7, wide: .055, w: .0044, seg: 2, leaves: 5, flowers: 5, stones: 24, tall: 14, many: 26 }, { tufts: 210, per: 6, wide: .09, w: .0080, seg: 1, flowers: 4, tall: 26, many: 13 }];
    const mats = [], rings = specs.map((sp, k) => {
      const g = plants(RINGS[k][0], 31 + k * 7, sp), m = mat.clone(), b = mat.onBeforeCompile, a = new THREE.InstancedBufferAttribute(new Float32Array(CAP[k] * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('tile', a); g.instanceCount = 0; /** const defines: Dict<String | Number> */
      const defines = { RING: `vec2(${k ? RINGS[k - 1][1].toFixed(1) : '0.'},${RINGS[k][1].toFixed(1)})`, WIDE: ['.0', '.012', '.006'][k] }; m.defines = defines; m.onBeforeCompile = b; m.customProgramCacheKey = () => `blades${k}`; mats.push(m);
      const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = .4; o.matrixAutoUpdate = false; scene.add(o); return { o, g, m, a };
    });
    const dir = new THREE.Vector3();
    const api = {
      mats, F, snow(v) { F.fSnow.value = v; }, get on() { return on; }, set(v) { on = v; for (const { o } of rings) o.visible = v; last.x = 1e9; },
      /* before a frame: draw the land again if the eye has moved on, or if new land has appeared */
      tick(p, dt, car) { clock += dt; if (car) F.fCar.value.copy(car); if (!on) return; const n = moved(); if (hypot(p.x - last.x, p.z - last.z) > STEP || abs(p.y - F.fAt.value.w) > 60 || W.position.x !== last.wx || W.position.z !== last.wz || n !== last.n && (clock - last.t > .5 || dt === 0)) { last.n = n; survey(p); } },
      /* while a frame is drawn: choose the tiles in sight */
      aim(camera) {
        if (!on) return; const p = camera.position; camera.getWorldDirection(dir); const l = hypot(dir.x, dir.z) || 1, half = Math.atan(Math.tan(camera.fov * PI / 360) * hypot(1, camera.aspect) / max(.2, l)) + .04, sn = sin(half), cs = cos(half), wide = l < .6 || half > 1.5;          // looking steeply down, every side is in sight
        rings.forEach(({ o, g, a: A }, k) => { const [size, R] = RINGS[k], r0 = k ? RINGS[k - 1][1] * .84 : 0, D = A.array, h = size / 2, e = h * 1.415; let n = 0; const L /*: { d: Number, x: Number, z: Number, i: Number, j: Number }[] */ = []; for (let i = floor((p.x - R) / size); i <= floor((p.x + R) / size); i++) for (let j = floor((p.z - R) / size); j <= floor((p.z + R) / size); j++) { const x = (i + .5) * size, z = (j + .5) * size, d = hypot(x - p.x, z - p.z); if (d > R + e || d < r0 - e) continue; const f = ((x - p.x) * dir.x + (z - p.z) * dir.z) / l, s = abs((x - p.x) * dir.z - (z - p.z) * dir.x) / l; if (wide || s * cs - f * sn < e && f > -e) L.push({ d, x, z, i, j }); }
          L.sort((a, b) => a.d - b.d); for (const { x, z, i, j } of L) { if (n >= CAP[k]) break; const u = ((i % 600) + 600) % 600, w = ((j % 600) + 600) % 600, q = floor(abs(sin(u * 12.9 + w * 78.2)) * 4000) % 4; D[n * 4] = x; D[n * 4 + 1] = z; D[n * 4 + 2] = q; D[n * 4 + 3] = h; n++; } g.instanceCount = n; o.visible = n > 0; A.clearUpdateRanges(); A.addUpdateRange(0, n * 4); A.needsUpdate = true; });
      },
      rings: rings.map(q => q.o),
      dispose() { for (const { o, g, m } of rings) { o.removeFromParent(); g.dispose(); m.dispose(); } colT.dispose(); lieT.dispose(); colM.dispose(); lieM.dispose(); }
    };
    return api;
  }
  /* ---- stones: their shapes are worked out in stone.js. All of them lie in one small texture and all stones share one mesh, which the vertex shader bends to shape: one draw for all types together. ---- */
  let shapes /*: { detail: Number, geo: BufferGeometry, tex: Texture, rows: Number } | Null */ = null;
  function stones(detail) {
    const old = shapes; if (old && old.detail === detail) return old; if (old) { old.geo.dispose(); old.tex.dispose(); } const ico = ball(detail), at = new Map(), V = [], I = [];
    for (let i = 0; i < ico.count; i++) { const v = [ico.getX(i), ico.getY(i), ico.getZ(i)], key = v.map(q => (q + 0).toFixed(4)).join().replace(/-0\.0000/g, '0.0000'); const had = at.get(key), there = had ?? V.length; if (had === undefined) { at.set(key, there); V.push(v); } I.push(there); }
    const n = V.length, rows = Stone.ROWS, D = new Float32Array(n * rows * 2 * 4), first = [];
    for (const [k, form] of Stone.forms().entries()) {
      const P = V.flatMap(form);
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I); G.computeVertexNormals(); const got = G.attributes.normal; if (!got) continue; const N = got.array; for (let i = 0; i < n; i++) { D.set([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], 0], (k * n + i) * 4); D.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], 0], ((rows + k) * n + i) * 4); } if (!k) first.push(...P);
    }
    const geo = new THREE.BufferGeometry(), M = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { M[i * 4] = 255; M[i * 4 + 3] = 128; } geo.setAttribute('position', new THREE.Float32BufferAttribute(first, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(first, 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); geo.setAttribute('mt', new THREE.BufferAttribute(M, 4, true)); geo.setIndex(I); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.75);
    const tex = new THREE.DataTexture(D, n, rows * 2, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; const made = { detail, geo, tex, rows }; shapes = made; return made;
  }
  /* A stone's row of three spare numbers travels in the bottom row of its matrix: first shape and blend, second shape and moss, bedding and lichen. */
  const ROCKV = rows => `uniform highp sampler2D rockT; mat4 rockM(){ mat4 m=instanceMatrix; m[0].w=m[1].w=m[2].w=0.; return m; }
    vec3 rockAt(float row){ float a=instanceMatrix[0].w,b=instanceMatrix[1].w; return mix(texelFetch(rockT,ivec2(gl_VertexID,int(floor(a)+row)),0).xyz,texelFetch(rockT,ivec2(gl_VertexID,int(floor(b)+row)),0).xyz,fract(a)); }\n    vec3 rockR(){ return vec3(fract(instanceMatrix[1].w),floor(instanceMatrix[2].w)/10.,fract(instanceMatrix[2].w)); }\n#define instanceMatrix rockM()\n`;
  /* The stones' own surface, mat, with what lay() needs to go with it: bare rock with moss and lichen where rain settles. */
  function stone(U, low) {
    const S = stones(low ? 4 : 9), T = { value: S.tex }, m = soil(new THREE.MeshLambertMaterial({ vertexColors: true }), U, `float up=normalize(vG).y,mo=smoothstep(.62,1.05,up*.75+texture2D(noi,vP.xz/4.5).r*.55-.12+(texture2D(noi,vP.xz/45.).g-.5)*.9+(vR.x-.5)*.7); k=.82+.4*texture2D(noi,vec2(vP.x+vP.z,vP.y)/9.).g; k*=mix(.55,1.,smoothstep(-.35,.35,up))*mix(.42,1.,smoothstep(-.05,.40,vR.w));
        k*=mix(1.,.62+.76*texture2D(noi,vec2((vP.x+vP.z)*.012,vP.y*.42+vR.x)).b,vR.y); float li=smoothstep(.60,.70,texture2D(noi,(vP.xz+vP.yy*.7)/1.7+vR.x).a)*smoothstep(-.3,.4,up)*vR.z; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.34,.27),li*.55); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.105,.035),mo*mossK);`), b = m.onBeforeCompile, moss = { value: 1 };
    m.onBeforeCompile = s => { b(s); Object.assign(s.uniforms, { mossK: moss, rockT: T }); s.fragmentShader = 'uniform float mossK;varying vec4 vR;\n' + s.fragmentShader;
      s.vertexShader = 'varying vec4 vR;' + ROCKV(S.rows) + s.vertexShader.replace('#include <beginnormal_vertex>', `vR=vec4(rockR(),0.); vec3 objectNormal=normalize(rockAt(${S.rows}.));`).replace('#include <begin_vertex>', 'vec3 transformed=rockAt(0.);vR.w=transformed.y;')
        .replace('vP=(modelMatrix*vec4(position,1.)).xyz;vG=mat3(modelMatrix)*normal;', 'mat4 rm=instanceMatrix;mat3 r3=mat3(rm); vP=(modelMatrix*rm*vec4(transformed,1.)).xyz;vG=mat3(modelMatrix)*(r3*(objectNormal/vec3(dot(r3[0],r3[0]),dot(r3[1],r3[1]),dot(r3[2],r3[2]))));'); }; m.customProgramCacheKey = () => 'stone';
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => { Object.assign(s.uniforms, { rockT: T }); s.vertexShader = ROCKV(S.rows) + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=rockAt(0.);'); }; d.customProgramCacheKey = () => 'stoneD'; m.addEventListener('dispose', () => d.dispose()); return { mat: m, depth: d };
  }
  /* What stone a region is made of: its colour, and how likely each type is. n: slow noise from 0 to 1, a and b: chance. Neighbours come out alike, with a stray among them now and then. */
  const KINDS = [{ col: [.255, .220, .175], types: ['slab', 'slab', 'block', 'boulder'] }, { col: [.235, .230, .220], types: ['boulder', 'boulder', 'boulder', 'block', 'slab'] }, { col: [.165, .168, .172], types: ['block', 'block', 'fin', 'boulder'] }, { col: [.330, .315, .280], types: ['fin', 'block', 'slab', 'boulder'] }];
  const geology = (n, a, b) => { const g = KINDS[max(0, min(3, floor((n - .5) * 5 + 2 + (a - .5) * .9)))], v = .82 + b * .36; return { type: g.types[floor(b * 7919 % 1 * g.types.length)], col: g.col.map((c, i) => c * v * (1 + (i - 1) * (a * 31 % 1 - .5) * -.10)) }; };
  /* A mesh of stones, look: what stone() made. L: { x, y, z: the ground, size: about its half width in metres, type: a name of TYPES, col, moss: 0 to 1, id: any number from 0 to 1 that belongs to this one } */
  const E = new THREE.Euler(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), PV = new THREE.Vector3(), SV = new THREE.Vector3(), CV = new THREE.Color();
  function lay(L, look, low) {
    const S = stones(low ? 4 : 9), m = new THREE.InstancedMesh(S.geo, look.mat, L.length); m.userData.shared = true; m.customDepthMaterial = look.depth; m.receiveShadow = m.castShadow = true;
    L.forEach((r, i) => { const { type, a, b, at, tilt, scale, mix, grain } = Stone.pose(r);
      M4.compose(PV.set(at[0], at[1], at[2]), Q.setFromEuler(E.set(tilt[0], tilt[1], tilt[2])), SV.set(scale[0], scale[1], scale[2])); const e = M4.elements; e[3] = a + mix; e[7] = b + r.moss * .99; e[11] = [1, 3, 9, 5][type] + grain; m.setMatrixAt(i, M4); m.setColorAt(i, CV.setRGB(r.col[0], r.col[1], r.col[2])); });
    m.boundingSphere = null; m.computeBoundingSphere(); return m;
  }
  const Ground = { lay, geology, stone, load, soil, mark, field };
  window.Ground = Ground;
})();
