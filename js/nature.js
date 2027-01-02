/* Mountains, forest, mist, lake and the air between them. The heavy work is done once at load:
   the sky and the reflections are drawn into textures. The trees are in forest.js. */
(function () {
  const { sin, cos, PI, min, max, abs, floor, sqrt, hypot } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const SUN = new THREE.Vector3(0.908, 0.285, 0.33).normalize();

  const SUNW = new THREE.Vector3(SUN.x / 1.33, 0, SUN.z / 1.33); SUNW.y = sqrt(1 - SUNW.lengthSq());                // where the sun stands for an eye under water

  /* Air: thin haze everywhere, thicker mist low down, and a glow towards the sun. Every material uses the same function, so far things melt into the sky. */
  const V0 = v => { v.clone = () => v; return { value: v }; }, v3 = () => V0(new THREE.Vector3()), v4 = (x, y, z, w) => V0(new THREE.Vector4(x, y, z, w)), CELLS = 6, places = () => ({ value: Array.from({ length: CELLS }, () => v4(0, 0, 0, 1).value) });                 // shared by every material: three.js copies a material's uniforms, and these must stay one and the same
  const AIRU = { murk: v3(), gapC: v3(), dimS: v3(), dimA: v3(), lampP: v3(), lampD: v3(), lampU: v3(), wx: v4(0, 0, 1, 0), lid: v3(), under: v4(0, 0, 0, 1), wxA: places(), wxB: places(), wxC: places(), wxD: places() };
  /* murk, gapC, fogK, dimS and dimA describe the weather (see weather.js); wet is how much of the clear evening they replace. wx holds fog, snow, how far the sun is out, and the headlamps. beam: the car's dipped headlamps.
     Weather that stands somewhere on the map comes as up to six round places, the furthest first. wxA: middle, radius, top. wxB: colour of the rain or fog, and how thick it is. wxC: light on the land below, snow, streaks,
     and in the first one the light at the car, inverted, in the next two how far away the nearest place and the one after it begin. wxD: foot and top of the cloud, how far it has faded in, anvil. lid.y: how many. lid.z: cover of the air between them.
     lightAt: light on a spot compared with the light at the car. snowAt: snow lying there. veil: what the rain and fog in between do to the view.
     under: is the eye below the sea (1), in the dry cabin of a car that lies in it (.3), or neither, how high the surface is over the eye, the time, and how bright the day is. seaCol, inSea: what sea water does to the view. Red goes first, so everything turns blue-green with distance and depth;
     the light is brightest straight up and towards the sun, which stands higher under water. ripples: the net of light that waves throw on whatever lies below them.
     strand: soft noise that rain is drawn out with, into slanting curtains and fine threads. */
  const AIR = `
    uniform vec3 murk,gapC,dimS,dimA,lampP,lampD,lampU,lid;uniform vec4 wx,under;uniform vec4 wxA[6],wxB[6],wxC[6],wxD[6];
    #define fogK wx.x
    #define snowK snowAt(vRel)
    #define sunK wx.z
    #define lampK wx.w
    const vec3 SUN=vec3(${SUN.toArray().map(v => v.toFixed(5)).join(',')});
    const vec3 SEAK=vec3(.24,.062,.050),SUNW=vec3(${SUNW.toArray().map(v => v.toFixed(5)).join(',')});
    vec3 seaCol(vec3 v){ float dp=max(under.y-cameraPosition.y,0.),s=max(dot(v,SUNW),0.); vec3 c=mix(vec3(.006,.060,.090),vec3(.050,.36,.40),smoothstep(-.75,1.,v.y)); c+=vec3(.14,.34,.30)*(s*s*s*s*.55+pow(s,24.)*.5)*(1.-lid.z*.8); return c*exp(-SEAK*dp*.75)*under.w; }
    float ripples(vec2 p,float t){ p=mod(p*.55,6.2831853)-250.; vec2 i=p; float c=1.; for(int n=0;n<4;n++){ float k=t*(1.-3.5/float(n+1)); i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x)); c+=1./length(vec2(p.x/(sin(i.x+k)*200.),p.y/(cos(i.y+k)*200.))); } c=1.17-pow(c/4.,1.4); return pow(abs(c),8.); }
    /* is this spot seen through sea water? From a dry cabin that is all that lies outside and lower than the surface */
    bool wetRay(vec3 r){ return under.x>.5||under.x>.2&&r.y+cameraPosition.y<under.y&&dot(r,r)>4.8; }
    vec3 inSea(vec3 c,vec3 r){ float D=length(r); vec3 p=r+cameraPosition; float dp=clamp(under.y-p.y,0.,60.); if(D<45.&&dp>.05)c*=1.+(min(ripples(p.xz+SUNW.xz/SUNW.y*dp,under.z*.8),2.2)*1.5-.22)*(1.-lid.z)*wx.z*smoothstep(45.,12.,D)*smoothstep(.05,1.2,dp)*exp(-dp*.05); vec3 T=exp(-SEAK*D); return c*exp(-SEAK*dp*.42)*1.25*T+seaCol(r/max(D,.001))*(1.-T); }
    vec3 airCol(vec3 v,float w){ float wet=lid.z,s=max(dot(v,SUN),0.),s2=s*s,s4=s2*s2,s8=s4*s4; vec3 c=mix(vec3(.40,.53,.72),vec3(1.05,.74,.47),s2*s*.8)+vec3(1.1,.62,.26)*s8*s8*s8*.55; return mix(c,(murk+gapC*s8*s2)*(1.-lid.x*smoothstep(0.,.20,v.y)),wet); }
    float beam(vec3 r){ if(lampK<=0.)return 0.; vec3 p=r+cameraPosition-lampP; float f=dot(p,lampD); if(f<.2)return 0.; float u=dot(p,lampU)/f,s=dot(p,cross(lampD,lampU))/f; return lampK*smoothstep(.2,2.5,f)*exp(-s*s*6.)*smoothstep(.05,-.015,u)*smoothstep(-.75,-.06,u)*4.5/(1.+f*f*.0014); }
    float airAmt(vec3 r,float y,float dens){ float d=length(r),k=clamp(r.y/26.,-4.,80.),h=abs(k)<.01?1.:(1.-exp(-k))/k; return 1.-exp(-dens*d*(.000105+.00100*exp(-max(y,-10.)/26.)*h)-fogK*d); }
    #define gapD wxC[1].w
    #define gapE wxC[2].w
    float inCell(int i,vec2 p){ return smoothstep(1.05,.55,length(p-wxA[i].xy)/wxA[i].z); }
    float lightAt(vec3 r){ if(lid.y<.5)return 1.; float k=wxC[0].w,D=dot(r.xz,r.xz); if(gapD>0.&&D<gapD*gapD)return k; vec2 p=r.xz+cameraPosition.xz; if(gapE>0.&&D<gapE*gapE){ int i=int(lid.y)-1; return k*mix(1.,wxC[i].x,inCell(i,p)); }
      for(int i=0;i<6;i++){ if(float(i)>=lid.y)break; k*=mix(1.,wxC[i].x,inCell(i,p)); } return k; }
    float snowAt(vec3 r){ if(lid.y<.5)return wx.y; float k=0.,D=dot(r.xz,r.xz); if(gapD>0.&&D<gapD*gapD)return k; vec2 p=r.xz+cameraPosition.xz; for(int i=0;i<6;i++){ if(float(i)>=lid.y)break; if(wxC[i].y>0.)k=max(k,wxC[i].y*inCell(i,p)); } return k; }
    float strand(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(0.,1.,57.,58.)+mod(i.x,512.)+mod(i.y,64.)*57.)*4375.85); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
    vec4 veilOf(vec3 r,int i,float top){ vec4 A=wxA[i],B=wxB[i]; float L=max(length(r.xz),.5),g=r.y/L; vec2 d=r.xz/L,o=A.xy-cameraPosition.xz; float b=dot(o,d),q=A.z*A.z-dot(o,o)+b*b; if(q<=0.)return vec4(0.,0.,0.,1.);
      float s=sqrt(q),t0=max(b-s,0.),t1=min(b+s,L),h=top-cameraPosition.y; if(g>1e-4)t1=min(t1,h/g); else if(g<-1e-4)t0=max(t0,h/g); else if(h<0.)return vec4(0.,0.,0.,1.); if(t1<=t0)return vec4(0.,0.,0.,1.);
      float u=t0-b,w=t1-b,m=B.a*sqrt(1.+g*g)*(q*(w-u)-(w*w*w-u*u*u)/3.)/(A.z*A.z),far=smoothstep(0.,700.,t0);
      vec3 rc=B.rgb*(1.12-.30*dot(d,SUN.xz));
      if(wxC[i].z>0.&&far>0.){ float y=cameraPosition.y+g*b,e=o.y*d.x-o.x*d.y,x=e+y*.22+A.z*7.,k=far*wxC[i].z,fine=smoothstep(5200.,1500.,t0);
        float n=.62*strand(vec2(x/520.,y/2600.))+.38*strand(vec2(x/170.,y/1500.+3.)),f=strand(vec2(x/58.,y/700.+7.))-.5; m*=max(.10,1.+k*((n-.5)*2.3+f*.85*fine))*mix(1.,smoothstep(1.,.62,abs(e)/A.z+(n-.5)*.35)*(1.-.75*smoothstep(.45,1.,(cameraPosition.y+g*t0)/(wxD[i].x+60.))),far); rc*=(1.-.24*far*smoothstep(.40,.60,wxC[i].x))*(1.+k*(.52*(1.-wxC[i].x)*smoothstep(700.,0.,y)-.10-(n-.5)*.45-f*.22*fine)); rc=mix(rc,rc*vec3(.86,.97,1.10),k*.8); }
      vec3 a=airCol(vec3(d.x,0.,d.y),0.); float k=exp(-m); return vec4(mix(a,rc,exp(-t0*.00006))*(1.-k),k); }
    vec3 veil1(vec3 c,vec3 r,int i,float top){ vec4 k=veilOf(r,i,top); return mix(min(c,vec3(1.4)),c,pow(k.a,14.))*k.a+k.rgb; }
    vec3 veil(vec3 c,vec3 r){ if(lid.y<.5)return c; float D=dot(r.xz,r.xz); if(gapD>0.&&D<gapD*gapD)return c; if(gapE>0.&&D<gapE*gapE){ int i=int(lid.y)-1; return veil1(c,r,i,wxA[i].w); }
      for(int i=0;i<6;i++){ if(float(i)>=lid.y)break; c=veil1(c,r,i,wxA[i].w); } return c; }
  `;
  /* three.js mixes its fog in after tone mapping. Here it goes in before, so bright haze behaves like light. scene.fog.near holds density and .far holds rain. */
  const K = THREE.ShaderChunk;
  K.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vRel;\n#endif'; K.fog_vertex = '#ifdef USE_FOG\nvRel=mvPosition.xyz*mat3(viewMatrix);\n#endif';
  K.fog_pars_fragment = '#ifdef USE_FOG\nvarying vec3 vRel;uniform vec3 fogColor;uniform float fogNear;uniform float fogFar;\n' + AIR + '\n#endif'; K.fog_fragment = '';
  for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'points', 'sprite'])  { const lib = THREE.ShaderLib[k]; if (lib) Object.assign(lib.uniforms, AIRU); }
  /* Sun shadows: the usual soft edge reads the shadow picture 16 times for every dot of ground. Most dots lie well inside the light or the shade, where six readings already agree, so only the edges get the other ten. */
  K.shadowmap_pars_fragment = (K.shadowmap_pars_fragment || '').replace(/#if defined\( SHADOWMAP_TYPE_PCF \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_VSM \)/, `#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 px=1./shadowMapSize,f=fract(shadowCoord.xy*shadowMapSize+.5),o=shadowCoord.xy-f*px; float z=shadowCoord.z;
      #define SHD(x,y) texture2DCompare(shadowMap,o+vec2(x,y)*px,z)
      float a=SHD(-1.,-1.),b=SHD(2.,-1.),c=SHD(-1.,2.),d=SHD(2.,2.),e=SHD(0.,0.),g=SHD(1.,1.),all=a+b+c+d+e+g;
      if(all<.5)shadow=0.; else if(all<5.5)shadow=(e+g+SHD(1.,0.)+SHD(0.,1.)+mix(SHD(-1.,0.),SHD(2.,0.),f.x)+mix(SHD(-1.,1.),SHD(2.,1.),f.x)+mix(SHD(0.,-1.),SHD(0.,2.),f.y)+mix(SHD(1.,-1.),SHD(1.,2.),f.y)+mix(mix(a,b,f.x),mix(c,d,f.x),f.y))/9.;
    #elif defined( SHADOWMAP_TYPE_VSM )`);
  const TONE = K.tonemapping_fragment; K.tonemapping_fragment = '#ifdef USE_FOG\nif(wetRay(vRel))gl_FragColor.rgb=inSea(gl_FragColor.rgb+diffuseColor.rgb*beam(vRel)*vec3(1.,.94,.82),vRel);else{ gl_FragColor.rgb*=lightAt(vRel);gl_FragColor.rgb+=diffuseColor.rgb*beam(vRel)*vec3(1.,.94,.82);gl_FragColor.rgb=mix(gl_FragColor.rgb,airCol(normalize(vRel),fogFar),airAmt(vRel,cameraPosition.y,fogNear));gl_FragColor.rgb=veil(gl_FragColor.rgb,vRel); }\n#endif\n' + (TONE || '');
  const FOGGED = 'if(wetRay(vRel))c=inSea(c,vRel);else{ c*=lightAt(vRel);c*=1.+beam(vRel)*2.2/(.25+dimA.g*2.);c=mix(c,airCol(normalize(vRel),wet),airAmt(vRel,cameraPosition.y,dens));c=veil(c,vRel); }', END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

  const SKY = `
    varying vec3 d; uniform float wet,lo,band,shaft; uniform vec3 zen,cloudD,cloudL; ${AIR}
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float a=.5,s=0.;mat2 m=mat2(1.62,1.21,-1.21,1.62);for(int i=0;i<7;i++){s+=a*n(p);p=m*p+7.;a*=.5;}return s;}
    float cloud(vec2 q){ return fb(q+vec2(fb(q*1.6),fb(q*1.6+9.))*.75); }
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.),s=max(dot(v,SUN),0.);
      vec3 c=mix(airCol(normalize(vec3(v.x,0.,v.z)),wet),mix(vec3(.055,.17,.46),zen,wet),1.-pow(1.-y,mix(3.4,band,wet)));
      c+=(1.-wet)*(vec3(1.,.62,.30)*pow(s,10.)*.45+vec3(1.,.75,.45)*pow(s,90.)*.9);
      { vec3 pale=mix(vec3(.80,.86,.92),vec3(1.10,.90,.68),s*s); c=mix(c,pale,pow(1.-y,5.)*smoothstep(-.01,.07,y)*.46*max(0.,1.-wet*1.15)); }
      vec2 q=v.xz/(y+.10)*.95+vec2(3.1,1.7), l=normalize(SUN.xz)*.16; float a=cloud(q),b=cloud(q+l),lw=mix(.50,lo,wet);
      float m=smoothstep(lw,lw+.30,a)*smoothstep(.03,.20,y); float lit=clamp(.55+(a-b)*4.2,0.,1.);
      vec3 cl=mix(vec3(.36,.38,.52),vec3(1.45,1.12,.82),lit)+vec3(1.3,.75,.35)*pow(s,7.)*(1.-smoothstep(lw+.05,lw+.34,a)*.8); cl=mix(cl,mix(cloudD,cloudL,lit)+gapC*pow(s,12.)*lit*pow(1.-y,4.)*1.2,wet);
      vec2 w=vec2(q.x*.35+q.y*.12,q.y*1.5)*.8; float ci=smoothstep(.45,.95,fb(w+fb(w)))*smoothstep(.05,.3,y)*(1.-wet); c=mix(c,vec3(1.15,.95,.82),ci*.30);
      /* high ice clouds: long fibres that a wind up there has combed one way and curled, in patches with blue between them */
      { vec2 u=v.xz/(y+.24)*mat2(.80,.60,-.60,.80); u+=(vec2(fb(u*.45+3.),fb(u*.45+31.))-.5)*.9; float patchy=smoothstep(.47,.74,fb(u*.62+17.)),hair=fb(vec2(u.x*.55,u.y*3.4)),fine=fb(vec2(u.x*1.3+5.,u.y*13.+hair*1.2)); float k=patchy*smoothstep(.30,.95,hair*.62+fine*.50)*smoothstep(.02,.16,y)*max(0.,1.-wet*1.2); c=mix(c,mix(vec3(.96,.97,1.0),vec3(1.30,1.08,.84),s*s),k*.85); }
      c=mix(c,cl,m*.92); c+=(1.-wet)*vec3(46.,33.,19.)*smoothstep(.99955,.99985,dot(v,SUN))*(1.-m*.85);
      float az=atan(v.z,v.x); c*=1.-shaft*wet*.55*smoothstep(.42,.75,n(vec2(az*7.+y*2.,3.))*.7+n(vec2(az*31.+y*9.,1.))*.3)*smoothstep(.30,.02,y);
      c=mix(c,airCol(v,wet),1.-exp(-fogK*120./(y+.03)));
      if(v.y<0.) c=mix(c,mix(vec3(.10,.12,.09),murk*.5,wet),smoothstep(0.,-.12,v.y));
      gl_FragColor=vec4(c,1.); }`;

  /* one tileable noise texture, used for rock, mist and water */
  function noiseTex() {
    const S = 256, R = [], val = (o, x, y, p) => { const A = R[o] ||= Float32Array.from({ length: p * p }, rnd), i = floor(x), j = floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), g = (a, b) => A[((b % p + p) % p) * p + (a % p + p) % p]; return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v); };
    const D = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let c = 0; c < 4; c++) { let s = 0, a = 0.5; for (let o = 0; o < 6; o++) { const p = 4 << o; s += a * val(c * 8 + o, x / S * p, y / S * p, p); a *= 0.5; } D[(y * S + x) * 4 + c] = clamp((s - 0.5) * 1.7 + 0.5, 0, 1) * 255; }
    const t = new THREE.DataTexture(D, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }

  const noise = () => ({ value: noiseTex() });

  /* Soft edges through multisampling; the canvas's own alpha must stay at 1 */
  const COVER = { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const quad = (x0, x1, y0, y1) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  /* Instances in square cells, so the parts of the world behind the camera cost nothing. L holds { a: [x, y, z, size], b: [4 numbers] }. Each gets a slot, by which hide() finds it again */
  function cells(W, L, size, shape, mat, depth, tall, order = 0) {
    const by = new Map(), out = []; for (const o of L) { const k = `${floor(o.a[0] / size)},${floor(o.a[1] / size)}`, q = by.get(k); if (q) q.push(o); else by.set(k, [o]); }
    for (const Q of by.values()) {
      const g = shape(), A = new Float32Array(Q.length * 4), B = new Float32Array(Q.length * 4); let c = [0, 0, 0]; for (const o of Q) for (let j = 0; j < 3; j++) c[j] += o.a[j] / Q.length; Q.forEach((o, i) => { A.set([o.a[0] - c[0], o.a[1] - c[1], o.a[2] - c[2], o.a[3]], i * 4); for (let j = 0; j < 4; j++) B[i * 4 + j] = o.b[j]; }); let r = 0; for (const o of Q) r = max(r, hypot(o.a[0] - c[0], o.a[1] - c[1], o.a[2] - c[2]) + o.a[3] * tall);
      const ia = new THREE.InstancedBufferAttribute(A, 4); Q.forEach((o, i) => { o.slot = { ia, i, size: o.a[3] }; }); g.setAttribute('ia', ia); g.setAttribute('ib', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = Q.length; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), r);
      const m = new THREE.Mesh(g, mat); m.position.fromArray(c);   // near cells draw first and hide the pixels of far ones
      if (depth) { m.castShadow = true; Object.assign(m, { customDepthMaterial: depth }); } m.renderOrder = order; m.userData.c = new THREE.Vector3(c[0], c[2], -c[1]); m.userData.r = r; W.add(m); out.push(m);
    }
    return out;
  }

  /* Takes one instance out of the picture, or puts it back */
  const hide = (o, on) => { const s = o.slot; if (!s) return; o.a[3] = on ? 0 : s.size; s.ia.setW(s.i, o.a[3]); s.ia.needsUpdate = true; };

  const LAKE = { x: 415, y: -325, rx: 165, ry: 130, z: 7.6 };
  const setLake = q => Object.assign(LAKE, q ?? { x: 415, y: -325, rx: 165, ry: 130, z: 7.6 });     // each circuit has its own lake
  const lakeD = (x, y, noise) => hypot((x - LAKE.x) / LAKE.rx, (y - LAKE.y) / LAKE.ry) * (0.86 + 0.28 * noise(x / 70 + 9, y / 70));

  /* mountain height, rising out of the country around the circuit */
  const mount = noise => (x, y, oct = 7) => {
    const r = hypot(x - 90, y + 420), e = smooth(1000, 3300, r); if (e <= 0) return 0;
    let a = 0.56, s = 0, w = 1, X = x / 1500 + 4.3, Y = y / 1500 + 1.9; for (let o = 0; o < oct; o++) { let n = 1 - abs(2 * noise(X, Y) - 1); n *= n; s += n * a * w; w = clamp(n * 1.9, 0, 1); a *= 0.5; const t = X * 1.63 - Y * 1.27 + 3.7; Y = X * 1.27 + Y * 1.63 + 1.3; X = t; }
    const az = (x - 90) * SUN.x + -(y + 420) * SUN.z, gap = 1 - 0.52 * smooth(0.86, 0.985, az / (r * hypot(SUN.x, SUN.z)));    // a pass where the sun stands
    return e * (90 + 1230 * s ** 1.25) * gap;
  };

  function build(o) {
    const { W, scene, renderer, T, low, land, noise, wood, noi, plant, off } = o, U = { ...AIRU, wet: { value: 0 }, dens: { value: 1 }, time: { value: 0 }, noi: noi || { value: noiseTex() } };
    const HEAD = `uniform float wet,dens,time;uniform sampler2D noi;varying vec3 vRel;${AIR}\n`;
    const SUNLIT = 'vec3 sunC=mix(vec3(1.50,1.02,.58),dimS,wet)*sunK,skyC=mix(vec3(.30,.40,.60),dimA,wet);';

    /* mountains */
    const A = low ? 560 : 1040, RR = low ? 34 : 60, V = new Float32Array((A + 1) * RR * 3), SH = new Float32Array((A + 1) * RR), mh = o.mount, big = [];
    for (let i = 0; i <= A; i++) for (let j = 0; j < RR; j++) { const a = (i % A) / A * 2 * PI, u = j / (RR - 1), r = 1130 + 5200 * u ** 1.25, x = 90 + cos(a) * r, y = -420 + sin(a) * r, k = i * RR + j, z = land(x, y).z - (r < 2000 ? 5 : 0); V.set([x, y, z], k * 3); let s = 1; for (let q = 1; q < 9; q++) { const d = 45 * q ** 1.55, up = mh(x + SUN.x * d, y - SUN.z * d, 5) - mh(x, y, 5) - d * SUN.y / hypot(SUN.x, SUN.z); s = min(s, 1 - smooth(-12, 26, up)); } SH[k] = s; }
    const all = new THREE.BufferGeometry(), I = []; for (let i = 0; i < A; i++) for (let j = 0; j < RR - 1; j++) { const k = i * RR + j; I.push(k, k + 1, k + RR, k + RR, k + 1, k + RR + 1); }
    all.setAttribute('position', new THREE.BufferAttribute(V, 3)); all.setIndex(I); all.computeVertexNormals(); const n = all.getAttribute('normal'); if (n) for (let j = 0; j < RR; j++) { const b = A * RR + j, v = [0, 1, 2].map(c => n.array[j * 3 + c] + n.array[b * 3 + c]), l = hypot(...v); n.setXYZ(j, v[0] / l, v[1] / l, v[2] / l); n.setXYZ(b, v[0] / l, v[1] / l, v[2] / l); } all.setAttribute('sh', new THREE.BufferAttribute(SH, 1));
    const rock = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: 'attribute float sh;varying vec3 vRel,vW,vN;varying float vS;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vS=sh;vRel=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: HEAD + `varying vec3 vW,vN;varying float vS; void main(){ ${SUNLIT}
        vec4 a=texture2D(noi,vW.xz/900.),b=texture2D(noi,vW.xz/170.+.3),e=texture2D(noi,vec2(vW.x+vW.z,vW.y*2.2)/420.); vec3 N=normalize(normalize(vN)+vec3(a.r+b.r*.8-.9,0.,a.g+b.g*.8-.9)*.62);
        float h=vW.y+(a.b-.5)*210.+(b.b-.5)*70., snow=smoothstep(330.,520.,h)*smoothstep(.40,.66,N.y+(b.a-.5)*.35), tree=(1.-smoothstep(215.,330.,h))*smoothstep(.42,.62,N.y);
        vec3 r=mix(vec3(.13,.125,.13),vec3(.27,.235,.21),e.r*.7+b.g*.3); r=mix(r,vec3(.17,.17,.09),(1.-smoothstep(300.,440.,h))*.6); vec3 f=mix(vec3(.018,.036,.022),vec3(.060,.082,.036),b.r*a.g*1.6); r=mix(r,f,tree); snow=max(snow,snowK*smoothstep(.30,.60,N.y)*(1.-tree*.40)); r=mix(r,vec3(.80,.84,.90),snow);
        float L=max(dot(N,SUN),0.)*vS; vec3 c=r*(sunC*L*1.12+skyC*(.55+.45*N.y)*(.72+.28*b.g)); c+=r*snow*(1.-wet)*vec3(.10,.05,.02)*vS;
        ${FOGGED} gl_FragColor=vec4(c,1.);${END}` });
    const SEC = 10, env = new THREE.Group(); env.rotation.x = -PI / 2; for (let s = 0; s < SEC; s++) { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(all.attributes)) g.setAttribute(k, a); const st = floor(s * A / SEC) * (RR - 1) * 6, en = floor((s + 1) * A / SEC) * (RR - 1) * 6; g.setIndex(I.slice(st, en)); const bb = new THREE.Box3(), v = new THREE.Vector3(); for (let q = st; q < en; q += 3) bb.expandByPoint(v.fromArray(V, I[q] * 3)); const ball = bb.getBoundingSphere(new THREE.Sphere()); ball.radius += 60; g.boundingSphere = ball; const m = new THREE.Mesh(g, rock); m.renderOrder = 0.6; W.add(m); env.add(new THREE.Mesh(g, rock)); }

    /* forest: height of the mountains as drawn, between the corners of their mesh */
    const ridge = (x, y) => { const dx = x - 90, dy = y + 420, r = hypot(dx, dy); if (r < 1130) return -1e9; const a = ((Math.atan2(dy, dx) / (2 * PI) + 1) % 1) * A, j = min(RR - 1.001, ((r - 1130) / 5200) ** 0.8 * (RR - 1)), i0 = floor(a), j0 = floor(j), z = (i, j) => V[(i * RR + j) * 3 + 2]; return lerp(lerp(z(i0, j0), z(i0 + 1, j0), a - i0), lerp(z(i0, j0 + 1), z(i0 + 1, j0 + 1), a - i0), j - j0); };
    const forest = plant({ W, scene, renderer, T, low, land, noise, wood, ridge, U, off }), edges = forest.edges;

    /* lake: reflects the baked sky and mountains */
    /** const cube: { value: Texture | Null } */
    const cube = { value: null }, pond = new THREE.CircleGeometry(1, 72); pond.scale(LAKE.rx * 1.3, LAKE.ry * 1.3, 1); const water = new THREE.ShaderMaterial({ uniforms: { cube, ...U }, vertexShader: 'varying vec3 vRel,vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vRel=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: HEAD + `uniform samplerCube cube;varying vec3 vW; void main(){ vec3 v=normalize(vRel); vec2 a=texture2D(noi,vW.xz/26.+time*.006).rg+texture2D(noi,vW.zx/7.-time*.013).ba-1.; float f0=1.-smoothstep(150.,700.,length(vRel))*.7; vec3 N=normalize(vec3(a.x*.026*f0,1.,a.y*.026*f0)),r=reflect(v,N); r.y=abs(r.y); float f=.03+.97*pow(1.-max(dot(-v,N),0.),4.); vec3 q=textureCube(cube,r).rgb; q=min(q,vec3(9.)); vec3 c=mix(vec3(.012,.045,.052),q,f); c+=(1.-wet)*vec3(9.,5.6,2.8)*pow(max(dot(r,SUN),0.),420.); ${FOGGED} gl_FragColor=vec4(c,1.);${END}` }), lake = new THREE.Mesh(pond, water); lake.position.set(LAKE.x, LAKE.y, LAKE.z); W.add(lake);

    /* banks of mist lying along the forest and over the water, and cloud wrapped round the mountains */
    const M = []; for (let k = 0; k < (low ? 54 : 115) && edges.length; k++) { const e = edges[floor(rnd() * edges.length)], s = 42 + rnd() * 60; M.push({ a: [e[0], e[1], e[2] + s * 0.07, s], b: [0.17 + rnd() * 0.08, rnd(), 0.34 + rnd() * 0.30, 26] }); }
    for (let k = 0; k < (low ? 8 : 16); k++) { const a = rnd() * 7, r = sqrt(rnd()) * 0.85; M.push({ a: [LAKE.x + cos(a) * r * LAKE.rx, LAKE.y + sin(a) * r * LAKE.ry, LAKE.z + 3.5, 60 + rnd() * 55], b: [0.13, rnd(), 0.42, 26] }); }
    for (let k = 0; k < (low ? 26 : 46); k++) { const a = rnd() * 2 * PI, r = 1750 + rnd() * 1500, x = 90 + cos(a) * r, y = -420 + sin(a) * r, s = 650 + rnd() * 850; M.push({ a: [x, y, land(x, y).z + 40 + rnd() * 90, s], b: [0.17 + rnd() * 0.07, rnd(), 0.50 + rnd() * 0.3, 300] }); }
    const haze = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 ia,ib;uniform float time;varying vec2 vU;varying vec3 vRel;varying vec3 vB; void main(){ vec3 b=(modelMatrix*vec4(ia.xyz,1.)).xyz; b.x+=sin(time*.03+ib.y*40.)*ia.w*.10; vec3 f=vec3(cameraPosition.x-b.x,0.,cameraPosition.z-b.z); float D=length(f); f/=D; vec3 p=b+vec3(f.z,0.,-f.x)*position.x*ia.w+vec3(0.,position.y*ia.w*ib.x*2.,0.); vU=position.xy; vB=vec3(ib.y,ib.z*smoothstep(ib.w*.9,ib.w*3.2,D),ib.x); vRel=p-cameraPosition; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(vB.y<.004)gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: HEAD + `varying vec2 vU;varying vec3 vB; void main(){ vec2 q=vU*2.; float e=max(0.,1.-dot(q,q)); vec2 u=vec2(vU.x*.55,vU.y*.22)+vB.x*7.; float n=texture2D(noi,u+vec2(time*.0020,0.)).r*.65+texture2D(noi,u*2.7-vec2(time*.0035,0.)).g*.35; float a=e*smoothstep(.22,.78,n+e*.22)*vB.y; if(a<.004)discard; vec3 v=normalize(vRel),c=airCol(v,wet)*1.04+(1.-wet)*vec3(.16,.13,.11)*(.4+vU.y); ${FOGGED} gl_FragColor=vec4(c,a);${END}` });
    const mist = cells(W, M, 700, () => quad(-0.5, 0.5, -0.5, 0.5), haze, null, 0.8, 2);
    return { U, envGroup: env, forest, water, setExtras: v => { forest.reach(v); for (const m of mist) m.visible = v; }, tick: dt => { U.time.value += dt; } };
  }

  /* Glare draws the frame into its own multisampled buffer and then puts it on the page. The page's canvas has no anti-aliasing of its own: phone
     browsers may merge its samples halfway through a frame, before the sky and sea are drawn, and that leaves a dark, stepped line round everything.
     The clear colour is haze and not black, so a sample that nothing covers is never dark.
     On the way to the page: shrink the frame, spread the bright parts, and streak light away from the sun. Trees and hills block it because they are in the frame. */
  class Glare {
    bufs /*: { w: Number, h: Number, frame: RenderTarget, pick: RenderTarget, across: RenderTarget, glow: RenderTarget, rays: RenderTarget } | Null */ = null;
    constructor(renderer /*: Renderer */, low = false) {
      this.r = renderer; this.on = true; this.motion = new Blur(renderer); const TAPS = Blur.SEEN(low ? 10 : 14), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), page = new THREE.PlaneGeometry(2, 2); this.v = new THREE.Vector3(); this.sz = new THREE.Vector2();
      const none = () => { let value /*: Texture | Null */ = null; return { value }; };
      /* one step: draws the picture src into dst, or onto the page. U holds what the step needs besides the picture and one step of p across it */
      const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mk = (vs, fs, U, solid) => {
        const t = none(), p = { value: new THREE.Vector2() }, m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: solid ? THREE.NoBlending : THREE.NormalBlending, vertexShader: vs, fragmentShader: 'varying vec2 u;uniform sampler2D t;' + fs, uniforms: { t, p, ...U } }), sheet = new THREE.Mesh(page, m), sc = new THREE.Scene(); sheet.frustumCulled = false; sc.add(sheet);
        return { U, run: (src /*: Texture */, dst /*: RenderTarget | Null */, x, y) => { t.value = src; p.value.set(x, y); renderer.setRenderTarget(dst); renderer.render(sc, cam); } };
      };
      this.sun = { value: new THREE.Vector4(0.5, 0.5, 0, 1) }; this.lens = { value: new THREE.Vector4(0, 0, 0, 1) };                 // water before the eye: how much it wavers, a film of it running off, the time, and how wide the picture is
      const BEND = 'uniform vec4 lens;vec2 bend(vec2 u){ if(lens.x+lens.y<=0.)return u; vec2 q=vec2(u.x*lens.w,u.y); float t=lens.z; vec2 o=lens.x*.0014*vec2(sin(q.y*21.+t*1.7)+.6*sin(q.y*47.-t*2.3+q.x*9.),cos(q.x*19.+t*1.4)+.6*sin(q.x*43.+t*2.1+q.y*11.)); if(lens.y>0.){ float s=sin(q.x*37.+2.*sin(q.y*4.+t*1.3))*sin(q.x*13.-1.7),f=sin(q.y*17.+t*11.+s*3.); o+=lens.y*lens.y*vec2(.010*f*cos(q.x*51.+q.y*3.),.022*s*(.7+.3*f)); } return clamp(u+o,.001,.999); }';
      /* the last touch: a little more contrast and colour, cool shadows against warm light, and a grain finer than one step of brightness, so that the sky shows no bands */
      const TOUCH = 'vec3 finish(vec3 c){ float l=dot(c,vec3(.30,.56,.14)); c=mix(vec3(l),c,1.09); c=mix(c,c*c*(3.-2.*c),.30*min(1.,.25+l*2.2)); c+=mix(vec3(-.006,0.,.009)*min(1.,l*7.),vec3(.012,.004,-.012)*min(1.,(1.-l)*5.),smoothstep(.12,.62,l)); return c+(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.; }';
      this.pick = mk(VS, 'uniform vec2 p;uniform vec4 sun;void main(){vec3 c=(texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+vec2(p.x,-p.y)).rgb+texture2D(t,u+vec2(-p.x,p.y)).rgb)*.25;float l=dot(c,vec3(.3,.5,.2));vec2 d=(u-sun.xy)*vec2(sun.w,1.);gl_FragColor=vec4(c*smoothstep(.80,1.,l),smoothstep(.60,.96,l)*exp(-dot(d,d)*5.));}', { sun: this.sun }, false);
      this.blur = mk(VS, 'uniform vec2 p;void main(){vec4 c=texture2D(t,u)*.20;c+=(texture2D(t,u+p*1.4)+texture2D(t,u-p*1.4))*.17;c+=(texture2D(t,u+p*3.3)+texture2D(t,u-p*3.3))*.12;c+=(texture2D(t,u+p*5.6)+texture2D(t,u-p*5.6))*.07;c+=(texture2D(t,u+p*9.)+texture2D(t,u-p*9.))*.04;gl_FragColor=c;}', {}, false);
      this.rays = mk(VS, 'uniform vec4 sun;void main(){vec2 d=(sun.xy-u)*.058,q=u+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5);float s=0.,w=1.;for(int i=0;i<16;i++){s+=texture2D(t,q).a*w;w*=.94;q+=d;}gl_FragColor=vec4(s/11.);}', { sun: this.sun }, false);
      this.mix = mk('varying vec2 u;varying float vis;uniform sampler2D k;uniform vec4 sun;void main(){u=uv;vis=0.;for(int i=0;i<9;i++){vec2 o=vec2(mod(float(i),3.)-1.,floor(float(i)/3.)-1.)*.006;vis+=texture2D(k,sun.xy+o/vec2(sun.w,1.)).a;}vis=smoothstep(.15,.9,vis/9.);gl_Position=vec4(position.xy,0.,1.);}', BEND + TOUCH + TAPS + `uniform sampler2D b,f;uniform vec4 sun;varying float vis;float ring(vec2 q,float r,float w){return smoothstep(w,0.,abs(length(q)-r));}
        void main(){ vec2 e=bend(u),A=vec2(sun.w,1.),d=(u-sun.xy)*A,c=(vec2(.5)-sun.xy)*A,g; float l=length(d); vec3 o=texture2D(t,e).rgb*.62+vec3(1.,.72,.42)*texture2D(b,u).r*.80*sun.z; float v=vis*sun.z;
          o+=v*(vec3(1.,.70,.40)*exp(-l*7.)*.34+vec3(1.,.85,.65)*exp(-l*l*180.)*.5+vec3(1.,.6,.3)*exp(-abs(d.y)*70.)*exp(-abs(d.x)*3.)*.16+vec3(.55,.30,.16)*ring(d,.34,.05)*.05);
          g=d-c*1.35;o+=v*vec3(.10,.22,.16)*smoothstep(.055,.045,length(g))*.14; g=d-c*1.75;o+=v*vec3(.28,.14,.07)*smoothstep(.105,.085,length(g))*.10; g=d-c*2.3;o+=v*vec3(.10,.12,.28)*ring(g,.13,.035)*.10; o=clamp(o,0.,1.); gl_FragColor=vec4(finish(o+seen(f,e)*(1.-o)),1.); }`, { ...Blur.U, lens: this.lens, b: none(), f: none(), k: none(), sun: this.sun }, true);
      this.copy = mk(VS, BEND + TOUCH + TAPS + 'void main(){gl_FragColor=vec4(finish(seen(t,bend(u))),1.);}', { ...Blur.U, lens: this.lens }, true); this.old = new THREE.Color(); this.haze = new THREE.Color(); this.dir = new THREE.Vector3();
    }
    /* the buffers, made anew when the page changes its size */
    size() {
      const s = this.r.getDrawingBufferSize(this.sz), w = s.x, h = s.y, B = this.bufs; if (B && B.w === w && B.h === h) return B; if (B) for (const b of [B.frame, B.pick, B.across, B.glow, B.rays]) b.dispose();
      const frame = new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace }); frame.isXRRenderTarget = true; frame.texture.internalFormat = 'RGBA8'; frame.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);   // the flag makes three.js tone map into it as it does for the page
      const t = n => new THREE.WebGLRenderTarget(max(2, w / n | 0), max(2, h / n | 0), { depthBuffer: false }), N = { w, h, frame, pick: t(4), across: t(8), glow: t(8), rays: t(8) }; this.bufs = N; return N;
    }
    draw(scene, camera, sky) {
      const r = this.r, alpha = r.getClearAlpha(), look = camera.getWorldDirection(this.dir), k = max(0, SUN.dot(look)), B = this.size(), { w, h } = B; this.lens.value.w = w / h;
      r.getClearColor(this.old); this.haze.setRGB(lerp(0.60, 0.84, k), lerp(0.66, 0.80, k), lerp(0.74, 0.75, k)); const air = sky.haze; if (air) this.haze.lerp(air, sky.mixH);
      sky.gather(camera, w, h); r.setClearColor(this.haze, 1); r.setRenderTarget(B.frame); r.render(scene, camera); sky.gather(null, 0, 0); this.motion.end(B.frame, camera); r.setRenderTarget(null); r.setClearColor(this.old, alpha);
      if (!this.on) { this.copy.run(B.frame.texture, null, 0, 0); return; }
      const v = this.v.copy(SUN).multiplyScalar(1000).add(camera.position).project(camera), front = SUN.dot(look) > 0.05, x = v.x / 2 + 0.5, y = v.y / 2 + 0.5, off = max(abs(v.x), abs(v.y)), S = this.sun.value; S.set(x, y, front ? (1 - smooth(1.0, 1.7, off)) * sky.rays : 0, w / h);
      const ac = r.autoClear; r.autoClear = false; this.pick.run(B.frame.texture, B.pick, 1 / w, 1 / h); this.blur.run(B.pick.texture, B.across, 4 / w * 1.6, 0); this.blur.run(B.across.texture, B.glow, 0, 4 / h * 1.6); if (S.z > 0) this.rays.run(B.pick.texture, B.rays, 0, 0);
      const U = this.mix.U; U.b.value = B.rays.texture; U.k.value = B.pick.texture; U.f.value = B.frame.texture; this.mix.run(B.glow.texture, null, 0, 0); r.autoClear = ac;
    }
  }
  /* a sheet to draw a picture on, c, and what draws on it, g */
  const paper = (w, h) => { const c = document.createElement('canvas'), g = c.getContext('2d'); if (!g) throw new Error('no canvas to draw on'); c.width = w; c.height = h; return { c, g }; };
  /* frees all that hangs in a scene: shapes, materials and the pictures on them */
  const clear = scene => scene.traverse(o => { const g = o.geometry, m = o.material; if (g) g.dispose(); if (m) { const { map, normalMap } = m; if (map) map.dispose(); if (normalMap) normalMap.dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); });
  /* A picture that the graphics card draws, with smaller copies of itself for seeing it from far away. three.js would make those copies as soon as it sets the picture up, out of nothing yet, which Firefox warns about. So it is set up without them, and gets them with its first drawing. */
  const picture = (renderer /*: Renderer */, w, h, options) => {
    const t = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearMipmapLinearFilter, ...options }), was = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.setRenderTarget(was); t.texture.generateMipmaps = true; return t;
  };
  /* another size for a picture that is about to be drawn again. It stays the same texture to all who use it */
  const resize = (renderer /*: Renderer */, t, w, h) => { if (t.width === w && t.height === h) return; const was = renderer.getRenderTarget(); t.texture.generateMipmaps = false; t.setSize(w, h); renderer.setRenderTarget(t); renderer.setRenderTarget(was); t.texture.generateMipmaps = true; };
  /* At the lowest graphics the pictures of trees, plants and people are half as wide and high, for a quarter of the memory. Whoever draws such pictures looks at `on`, and has a function in `all` that draws them again */
  const lean = { on: false, all: new Set(), set(on) { if (on === this.on) return; this.on = on; for (const f of [...this.all]) f(); } };
  const Nature = { paper, picture, resize, lean, clear, noise, SUN, SKY, AIR, AIRU, COVER, FOGGED, END, cells, hide, LAKE, setLake, lakeD, mount, build, Glare };
  window.Nature = Nature;
})();
