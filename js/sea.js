/* The sea. Its waves are worked out afresh for every picture in three small square tiles: swell, waves and ripples. Each tile is a sum of
   sine waves that travel at the speed water waves of their length really have, and are pulled together at the crests as real ones are.
   Near the eye the tiles give the shape itself. Further off a pixel covers many waves, and what counts is how steep they are on average: each
   tile also holds the square of its slope, so what the smaller copies of the tile lose in shape comes back as roughness. A rough sea shows
   the sky from higher up, more of its near sides than its far ones, and a wide path of sunlight, after Cox and Munk (1954), LEAN mapping (Olano
   and Baker, 2010) and Bruneton's ocean lighting (2010). So there is no pattern to repeat in the distance. */
(function (root) {
  const { PI, sqrt, sin, cos, exp, log, round, hypot, max, min } = Math;
  /** function none<a>() => a | Null */
  const none = () => null;
  /* size: side of the tile, m. n: longest and shortest wave, as waves per side. s2: how steep, as the mean square slope of a fresh breeze. spread: how far waves stray from the wind.
     The world's origin moves in steps of 1800 m, so every size used below, turned or not, must divide 1800 m, or 360 m if it is turned. */
  const TILES = [{ size: 360, n: [3, 24], s2: .0042, spread: .55, tilt: .6 }, { size: 40, n: [3, 20], s2: .0110, spread: .9, tilt: -.25 }, { size: 9, n: [3, 24], s2: .0080, spread: 1.6, tilt: -.7 }], WIND = .55, G = 9.81;

  /* shared by the drawing of the tiles and of the sea */
  const SAMPLE = `uniform sampler2D w0,w1,w2;uniform float force;
    const mat2 TURN=mat2(.8,-.6,.6,.8);
    /* the slope of a tile seen turned, turned back */
    vec2 back(vec2 s){ return s*TURN; }\n`;

  /* the waves of each tile, N to a tile: x, y in waves per side, a: height, w: how fast it goes round, p: where it starts */
  const spectrum = N => {
    let sd = 41; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    return TILES.map(T => {
      const L = [], used = new Set(); let sum = 0;
      for (let i = 0, tries = 0; i < N && tries < 4000; tries++) {
        const n = T.n[0] * (T.n[1] / T.n[0]) ** ((i + rnd()) / N), a = WIND + (rnd() + rnd() + rnd() - 1.5) * 1.3 * T.spread, x = round(n * cos(a)), y = round(n * sin(a)), id = `${x},${y}`; if ((!x && !y) || used.has(id)) { if (tries % 40 === 39) i++; continue; }
        used.add(id); const k = hypot(x, y) * 2 * PI / T.size, s = (.55 + rnd() * .9) * (hypot(x, y) / T.n[0]) ** T.tilt; sum += s * s / 2; L.push({ x, y, k, s, a: 0, w: sqrt(G * k + 7.3e-5 * k ** 3), p: rnd() * 2 * PI }); i++;
      }
      const f = sqrt(T.s2 / sum); for (const w of L) w.a = w.s * f / w.k; while (L.length < N) L.push({ x: 1, y: 0, k: 1, s: 0, a: 0, w: 0, p: 0 }); return L;
    });
  };
  /* The height of the swell at a place, as the drawing below makes it: the first tile laid over itself in two sizes. x, y: metres east and north. dep: depth of the water, for waves die out near the shore */
  const heave = L => {
    const K = 2 * PI / TILES[0].size * .9, one = (u, v, t) => { let a = 0, b = 0, h = 0; for (const q of L) { const s = q.a * sin(q.x * u + q.y * v + q.p - q.w * t), l = hypot(q.x, q.y); a += q.x / l * s; b += q.y / l * s; } u += a * K; v += b * K; for (const q of L) h += q.a * cos(q.x * u + q.y * v + q.p - q.w * t); return h; };
    return (x, y, dep, t, force) => { let k = min(1, max(0, (dep - .5) / 6.5)); if (!k) return 0; k *= k * (3 - 2 * k); const z = -y, A = 2 * PI / 360, B = 2 * PI / 450, C = .3 * 2 * PI; return (one((.8 * x + .6 * z) * A, (.8 * z - .6 * x) * A, t) + one(x * B + C, z * B + C, t) * 1.25) * .7 * k * force; };
  };

  function make(o) {
    const { renderer, U, low, HEAD, SUNLIT, FOGGED, END, SUN } = o, S = low ? 128 : 256, N = low ? 22 : 32;
    const waves = spectrum(N), swell = heave(waves[0]);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), plane = new THREE.PlaneGeometry(2, 2);
    /* red, green: slope. alpha: slope squared. blue: height of the swell, m, and for the others how tightly a crest is folded */
    const tiles = TILES.map((T, c) => {
      const t = Nature.picture(renderer, S, S, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); t.texture.anisotropy = low ? 2 : 8;
      const w = waves[c].map(() => new THREE.Vector4()), m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { w: { value: w } }, vertexShader: 'varying vec2 u;void main(){u=uv*6.2831853;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `varying vec2 u;uniform vec4 w[${N}];void main(){ vec2 d=vec2(0.),s=vec2(0.); float b=0.; for(int i=0;i<${N};i++){ vec4 q=w[i]; d+=normalize(q.xy)*q.z*sin(dot(q.xy,u)+q.w); }
          vec2 p=u+d*${(2 * PI / T.size * .9).toFixed(6)}; for(int i=0;i<${N};i++){ vec4 q=w[i]; float a=dot(q.xy,p)+q.w; s-=q.xy*q.z*sin(a); b+=q.z*cos(a)${c ? '*length(q.xy)' : ''}; }
          s*=${(2 * PI / T.size).toFixed(6)}; gl_FragColor=vec4(s,b${c ? '*' + (2 * PI / T.size).toFixed(6) : ''},dot(s,s)); }` });
      waves[c].forEach((q, i) => w[i].set(q.x, q.y, q.a, 0)); const quad = new THREE.Mesh(plane, m); quad.frustumCulled = false; return { t, m, w, quad };
    });
    let at = null;
    const X = { w0: { value: tiles[0].t.texture }, w1: { value: tiles[1].t.texture }, w2: { value: tiles[2].t.texture }, force: { value: 1 }, open: { value: new THREE.Vector2(1, 0) }, hull: { value: new THREE.Matrix4() }, dry: { value: new THREE.Vector4(0, 0, 0, 0) }, skirt: { value: new THREE.Vector4(0, 0, 0, 0) }, shape: { value: none() }, span: { value: new THREE.Vector4(0, 1, 0, 1) } };
    /* hull: from the world to the car's own axes. dry: the cabin, from and to, how far it stays inside the bodywork, and how high in the car its air begins (over 50: nowhere). shape: how wide the body is at each place along it and each height, over the stretch that span gives (from and size, along and up). skirt: tail, nose, half the car's width, and how much foam lies round it */
    const mat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, forceSinglePass: true, uniforms: { ...U, ...X },
      vertexShader: SAMPLE + `attribute float dep;varying float vD;varying vec3 vRel,vW;
        void main(){ vec4 w=modelMatrix*vec4(position,1.); vD=dep; vW=w.xyz; float D=length(w.xyz-cameraPosition),k=smoothstep(.5,7.,dep)*(1.-smoothstep(140.,380.,D));
          if(k>0.)w.y+=(textureLod(w0,TURN*w.xz/360.,1.).b+textureLod(w0,w.xz/450.+.3,1.).b*1.25)*.7*k*force; vRel=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: HEAD + SAMPLE + `uniform samplerCube cube;uniform vec2 open;uniform mat4 hull;uniform vec4 dry,skirt,span;uniform sampler2D shape;const float RISE=${(SUN.y / hypot(SUN.x, SUN.z)).toFixed(4)};varying float vD;varying vec3 vW;
        /* The storms and showers on the map, as the water knows them. above: how much of the sun gets past them, and how a storm whips up the water below it. */
        void above(out float lit,out float rough){ lit=1.; rough=1.; vec2 S=normalize(SUN.xz);
          for(int i=0;i<6;i++){ if(float(i)>=lid.y)break; vec4 A=wxA[i],E=wxD[i]; if(E.x<=0.)continue; vec2 o=A.xy-vW.xz; float oo=dot(o,o),RR=A.z*A.z,b=dot(o,S),q=RR*1.1-oo+b*b; if(wxC[i].x<.5)rough+=.5*E.z*smoothstep(1.15,.55,sqrt(oo)/A.z);
            if(q>0.){ float c=sqrt(q); lit*=1.-.94*E.z*smoothstep(0.,400.,min(max(b+c,0.)*RISE,E.y)-max(max(b-c,0.)*RISE,E.x))*smoothstep(0.,.35,q/RR); } } }
        /* What of them is mirrored in the direction R, blurred over w: the rain, the dark underside, and the flank, bright where it faces the sun */
        vec3 mirror(vec3 sky,vec3 R,float w){ float h=max(length(R.xz),.001),g=R.y/h; vec2 r=R.xz/h,S=normalize(SUN.xz);
          for(int i=0;i<6;i++){ if(float(i)>=lid.y)break; vec4 A=wxA[i],E=wxD[i]; if(E.x<=0.)continue; vec2 o=A.xy-vW.xz; float oo=dot(o,o),RR=A.z*A.z,b=dot(o,r),e=sqrt(max(oo-b*b,0.))/A.z,soft=.12+w*max(b,0.)/A.z; if(e>1.08+soft||(b<0.&&oo>RR*1.2))continue;
            float c=A.z*sqrt(max(1.2-e*e,.05)),t0=max(b-c,0.),t1=max(b+c,0.),y0=g*t0,y1=g*t1,k=E.z*smoothstep(1.08+soft,1.08-soft,e),v=.12*E.x+w*max(b,300.),dim=1.-(1.-wxC[i].x)*1.12,side=smoothstep(E.x,mix(E.x,E.y,.6),y0)*(.55-.45*dot(r,S));
            sky=mix(sky,wxB[i].rgb,k*(1.-exp(-wxB[i].a*(t1-t0)*.8))*smoothstep(E.x+v,E.x-v,y0)); sky=mix(sky,mix(vec3(.40,.45,.50)*(dim*.7+.06),vec3(1.15,.90,.68),side),k*smoothstep(E.x-v,E.x+v,y1)*smoothstep(E.y+v,E.y-v,y0)*.95); } return sky; }
        /* From below: through a round window overhead the whole sky, squeezed together (Snell); outside it the surface is a mirror of the deep. The waves tear its edge */
        vec3 below(vec3 v,vec2 s,vec3 sunC,float lit){ vec3 n=normalize(vec3(-s.x,1.,-s.y)),R=reflect(v,-n),c=seaCol(vec3(R.x,-abs(R.y),R.z))*(1.2+2.6*clamp(dot(s,SUN.xz),-.3,.6))+vec3(.02,.10,.10)*under.w*smoothstep(.06,.30,length(s)); vec3 T=refract(v,-n,1.33); if(dot(T,T)<.5)return c; float a=max(dot(v,n),0.),b=max(dot(T,n),0.),p=(1.33*a-b)/(1.33*a+b),q=(a-1.33*b)/(a+1.33*b),F=min(.5*(p*p+q*q),1.); T.y=max(T.y,.03);
          vec3 sky=min(textureLod(cube,T,2.).rgb,vec3(1.6)); if(lid.y>.5)sky=mirror(sky,normalize(T),.1); float g=max(dot(normalize(T),SUN),0.); sky+=sunC*lit*(1.-wet*.8)*(pow(g,260.)*7.+pow(g,24.)*.35); return mix(sky,c,F); }
        void main(){ if(dry.w<50.){ vec3 q=(hull*vec4(vRel+cameraPosition,1.)).xyz; if(q.z>dry.w&&q.x>dry.x&&q.x<dry.y&&abs(q.y)<texture2D(shape,(q.xz-span.xz)/span.yw).r*1.5-dry.z)discard; }
          ${SUNLIT} vec3 v=normalize(vRel); float D=length(vRel),dp=max(vD,0.),H=max(length(v.xz),.001),tn=max(-v.y,.0005)/H; vec2 d=v.xz/H;
          /* the wind is not the same everywhere: smooth lanes and darker, ruffled ones */
          float lit=1.,rough=1.; if(lid.y>.5)above(lit,rough); /* shadows of small clouds drift over the water */ if(open.y>0.)lit*=1.-.75*open.y*smoothstep(.47,.62,texture2D(noi,TURN*vW.xz/1800.*5.-time*.0014).b); sunC*=min(lit*open.x/max(sunK,.03),20.);
          float lane=texture2D(noi,TURN*vW.xz/1440.*4.+time*.0007).r*.6+texture2D(noi,vW.zx/900.-time*.0011).g*.4, amp=force*rough*mix(.62,1.38,smoothstep(.25,.75,lane)), big=force*rough*smoothstep(.3,7.,dp), mid=amp*mix(.35,1.,smoothstep(.2,4.,dp));
          vec4 a=texture2D(w0,TURN*vW.xz/360.),b=texture2D(w0,vW.xz/450.+.3),e=texture2D(w1,TURN*vW.xz/40.),f=${low ? 'e' : 'texture2D(w1,vW.xz/72.+.6)'},g=texture2D(w2,vW.xz*TURN/9.);
          /* small tiles turn into plain roughness before the eye can see that they repeat */
          float k1=1.-smoothstep(450.,1900.,D),k2=1.-smoothstep(15.,80.,D); const vec2 far=vec2(${TILES[1].s2.toFixed(4)},${TILES[2].s2.toFixed(4)});
          vec2 s=(back(a.xy)+b.xy)*.7*big+${low ? 'back(e.xy)' : '(back(e.xy)+f.xy)*.7'}*mid*k1+TURN*g.xy*amp*k2;
          if(under.x>.5){ vec3 c=below(v,s,sunC,lit); float near=1.-smoothstep(60.,240.,D); if(near>0.){ float cr=(e.b+f.b)*.7*mid+(a.b+b.b)*.05*big; c+=(sunC*.25+skyC*.45)*near*smoothstep(.22,.55,cr)*smoothstep(.35,.7,textureLod(noi,vW.xz/22.5*1.25-time*.017,1.).g); }
            ${FOGGED} gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
return; }
          /* what the pixel can't show: the spread of slopes inside it, and the finest ripples */
          float lost=((a.a-dot(a.xy,a.xy))+(b.a-dot(b.xy,b.xy)))*.49*big*big+mix(far.x,(e.a+f.a-(dot(e.xy,e.xy)+dot(f.xy,f.xy))*k1)*${low ? '.5' : '.49'},k1)*mid*mid+(mix(far.y,g.a-dot(g.xy,g.xy)*k2,k2)+.0060)*amp*amp, s2=max(lost,.0008)*.5,sg=sqrt(s2);
          /* the side of a wave that faces the eye fills more of the view than the side that is turned away */
          float m=dot(s,d),q=max((tn+m)/sg,-2.),x=.8*exp(-.85*q-.17*q*q),shown=sg*(q+x)/(1.+exp(-1.7*q)); vec2 t=s+d*sg/(q+x); vec3 n=normalize(vec3(-t.x,1.,-t.y)),R=reflect(v,n); R.y=max(abs(R.y),.02);
          float F=.02+.98*pow(1.-clamp(dot(-v,n),0.,1.),5.),px=float(textureSize(cube,0).x); vec3 sky=min(textureLod(cube,R,clamp(log2(sg*px*.8),0.,log2(px)-4.5)).rgb,vec3(1.8));
          if(lid.y>.5)sky=mirror(sky,R,sg*1.4);
          /* light that went into the water and came back */
          vec3 deep=mix(vec3(.006,.040,.066),vec3(.04,.065,.075),wet),shal=mix(vec3(.045,.27,.27),vec3(.12,.17,.17),wet),body=mix(shal,deep,1.-exp(-dp*.24))*(sunC*.55+skyC*.8); 
          vec3 c=mix(body,sky,F);
          /* the path of the sun */
          vec3 h=normalize(SUN-v); vec2 z=-h.xz/h.y-s; float p=exp(-dot(z,z)/(2.*s2))/(6.2832*s2),hf=1.-dot(h,SUN); c+=sunC*lit*(1.-wet*.6)*min(2.*p*(.02+.98*hf*hf*hf*hf*hf)/(4.*h.y*h.y*h.y*h.y*max(shown,.01)),9.);
          /* foam: breaking crests, and lines of surf that run up the shore */
          float near=1.-smoothstep(250.,1100.,D),crest=(e.b+f.b)*.7*mid+(a.b+b.b)*.05*big,rim=mix(.40,.21,smoothstep(.85,1.4,force*rough)),white=(1.-near)*.10*max(amp-1.05,0.)*smoothstep(3.,9.,dp);
          if(dp<5.||(crest>rim&&near>0.)){ float l=max(log2(D*.4/max(-v.y,.12)/300.),-1.); vec4 A=textureLod(noi,vW.xz/112.5+time*.006,l),B=textureLod(noi,TURN*vW.xz/22.5*1.25-time*.017,l+2.3),C=textureLod(noi,vW.xz/4.5+time*.02,l+4.6);
            float cap=smoothstep(rim,rim+.20,crest)*smoothstep(.30,.68,C.r*.45+B.g*.55)*smoothstep(.42,.66,A.g*.6+B.a*.4)*near,w=fract(dp*2.1+time*.42+A.b*4.2),fo=smoothstep(.70,.97,w)*(1.-smoothstep(.97,1.,w))*exp(-dp*.75)*(1.-smoothstep(3.5,5.,dp))*smoothstep(.30,.62,B.r*.6+C.b*.45),lip=1.-smoothstep(.0,.30+.22*sin(time*1.32+A.b*9.),dp);
            white=max(white,min(fo*1.3+lip*smoothstep(.25,.6,C.b*.6+B.g*.5)+cap,1.)); }
          /* foam and torn water round a car that lies in it */
          if(skirt.w>0.&&D<90.){ vec3 q=(hull*vec4(vRel+cameraPosition,1.)).xyz; vec2 k=max(vec2(max(skirt.x-q.x,q.x-skirt.y),abs(q.y)-skirt.z),0.); float o=length(k); if(o<6.){ float n=texture2D(noi,vW.xz/4.5+time*.03).r*.5+texture2D(noi,vW.zx/11.25-time*.02).g*.5; white=max(white,skirt.w*smoothstep(1.3,.15,o/(.35+3.2*skirt.w)+(n-.5)*2.4)*smoothstep(.34,.60,n)); } }
          c=mix(c,(sunC*.62+skyC*.7)*.80,white*.9);
          float al=clamp(max(max(smoothstep(0.,2.4,dp)*.55+.35+F,smoothstep(2.,6.5,dp)),white),0.,1.)*smoothstep(-.02,.12,vD); ${FOGGED.replace('wetRay(vRel)', 'under.x>.5')} gl_FragColor=vec4(c,al);${END}` });

    /* Works out the tiles for this moment. The phase of each wave is kept small here, so that the waves stay smooth after hours. */
    const tick = t => {
      if (t === at) return; at = t; const was = renderer.getRenderTarget(); for (let c = 0; c < 3; c++) { const T = tiles[c]; waves[c].forEach((q, i) => { T.w[i].w = (q.p - q.w * t) % (2 * PI); }); renderer.setRenderTarget(T.t); renderer.render(T.quad, cam); } renderer.setRenderTarget(was);
    };
    tick(0);   // the sea is drawn once out of sight, to get it ready, even where it is too far away to be kept moving
    /* p: the weather. c: the climate, whose sunK is the sun at the car; the sea works out its own shadows. A light breeze is always left, for no sea is quite still. */
    const blow = (p, c) => { X.open.value.set(c ? c.sunK / (1 - .94 * c.shade) : 1, c ? c.base.broken : 0); X.force.value = min(1.55, max(.5, .82 + (p.wind + p.gust * .5) * .042 - (p.fog > .004 ? .35 : 0))); };
    return { mat, tick, blow, hull: X.hull.value, dry: X.dry.value, skirt: X.skirt.value, shape: X.shape, span: X.span, level: (x, y, dep, t) => swell(x, y, dep, t, X.force.value), dispose() { for (const T of tiles) { T.t.dispose(); T.m.dispose(); } plane.dispose(); mat.dispose(); } };
  }
  const Sea = { make, swell: (N = 32) => heave(spectrum(N)[0]) };
  root.Sea = Sea; if (typeof module !== 'undefined') module.exports = Sea;
})(typeof window !== 'undefined' ? window : globalThis);
