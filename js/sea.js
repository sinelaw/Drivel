/* The sea. Its waves are worked out afresh for every picture in three small square tiles: swell, waves and ripples. Each tile is a sum of
   sine waves that travel at the speed water waves of their length really have, and are pulled together at the crests as real ones are.
   Near the eye the tiles give the shape itself. Further off a pixel covers many waves, and what counts is how steep they are on average: each
   tile also holds the square of its slope, so what the smaller copies of the tile lose in shape comes back as roughness. A rough sea shows
   the sky from higher up, more of its near sides than its far ones, and a wide path of sunlight, after Cox and Munk (1954), LEAN mapping (Olano
   and Baker, 2010) and Bruneton's ocean lighting (2010). So there is no pattern to repeat in the distance. */
(function () {
  const { PI, sqrt, sin, cos, exp, log, round, hypot, max, min } = Math;
  /* size: side of the tile, m. n: longest and shortest wave, as waves per side. s2: how steep, as the mean square slope of a fresh breeze. spread: how far waves stray from the wind.
     The world's origin moves in steps of 1800 m, so every size used below, turned or not, must divide 1800 m, or 360 m if it is turned. */
  const TILES = [{ size: 360, n: [3, 24], s2: .0042, spread: .55, tilt: .6 }, { size: 40, n: [3, 20], s2: .0110, spread: .9, tilt: -.25 }, { size: 9, n: [3, 24], s2: .0080, spread: 1.6, tilt: -.7 }], WIND = .55, G = 9.81;

  /* shared by the drawing of the tiles and of the sea */
  const SAMPLE = `uniform sampler2D w0,w1,w2;uniform float force;
    const mat2 TURN=mat2(.8,-.6,.6,.8);
    /* the slope of a tile seen turned, turned back */
    vec2 back(vec2 s){ return s*TURN; }\n`;

  function make(o) {
    const { renderer, U, low, HEAD, SUNLIT, FOGGED, END } = o, S = low ? 128 : 256, N = low ? 22 : 32;
    let sd = 41; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const waves = TILES.map(T => {
      const L = [], used = new Set(); let sum = 0;
      for (let i = 0, tries = 0; i < N && tries < 4000; tries++) {
        const n = T.n[0] * (T.n[1] / T.n[0]) ** ((i + rnd()) / N), a = WIND + (rnd() + rnd() + rnd() - 1.5) * 1.3 * T.spread, x = round(n * cos(a)), y = round(n * sin(a)), id = x + ',' + y; if ((!x && !y) || used.has(id)) { if (tries % 40 === 39) i++; continue; }
        used.add(id); const k = hypot(x, y) * 2 * PI / T.size, s = (.55 + rnd() * .9) * (hypot(x, y) / T.n[0]) ** T.tilt; sum += s * s / 2; L.push({ x, y, k, s, w: sqrt(G * k + 7.3e-5 * k ** 3), p: rnd() * 2 * PI }); i++;
      }
      const f = sqrt(T.s2 / sum); for (const w of L) w.a = w.s * f / w.k; while (L.length < N) L.push({ x: 1, y: 0, k: 1, a: 0, w: 0, p: 0 }); return L;
    });
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
    /* red, green: slope. alpha: slope squared. blue: height of the swell, m, and for the others how tightly a crest is folded */
    const tiles = TILES.map((T, c) => {
      const t = new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); t.texture.anisotropy = low ? 2 : 8;
      const w = waves[c].map(() => new THREE.Vector4()), m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { w: { value: w } }, vertexShader: 'varying vec2 u;void main(){u=uv*6.2831853;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `varying vec2 u;uniform vec4 w[${N}];void main(){ vec2 d=vec2(0.),s=vec2(0.); float b=0.; for(int i=0;i<${N};i++){ vec4 q=w[i]; d+=normalize(q.xy)*q.z*sin(dot(q.xy,u)+q.w); }
          vec2 p=u+d*${(2 * PI / T.size * .9).toFixed(6)}; for(int i=0;i<${N};i++){ vec4 q=w[i]; float a=dot(q.xy,p)+q.w; s-=q.xy*q.z*sin(a); b+=q.z*cos(a)${c ? '*length(q.xy)' : ''}; }
          s*=${(2 * PI / T.size).toFixed(6)}; gl_FragColor=vec4(s,b${c ? '*' + (2 * PI / T.size).toFixed(6) : ''},dot(s,s)); }` });
      waves[c].forEach((q, i) => w[i].set(q.x, q.y, q.a, 0)); return { t, m, w };
    });
    let at = null;
    const X = { w0: { value: tiles[0].t.texture }, w1: { value: tiles[1].t.texture }, w2: { value: tiles[2].t.texture }, force: { value: 1 } };
    const mat = new THREE.ShaderMaterial({ transparent: true, uniforms: Object.assign({}, U, X),
      vertexShader: SAMPLE + `attribute float dep;varying float vD;varying vec3 vRel,vW;
        void main(){ vec4 w=modelMatrix*vec4(position,1.); vD=dep; vW=w.xyz; float D=length(w.xyz-cameraPosition),k=smoothstep(.5,7.,dep)*(1.-smoothstep(140.,380.,D));
          if(k>0.)w.y+=(textureLod(w0,TURN*w.xz/360.,1.).b+textureLod(w0,w.xz/450.+.3,1.).b*1.25)*.7*k*force; vRel=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: HEAD + SAMPLE + `uniform samplerCube cube;varying float vD;varying vec3 vW;
        void main(){ ${SUNLIT} vec3 v=normalize(vRel); float D=length(vRel),dp=max(vD,0.),H=max(length(v.xz),.001),tn=max(-v.y,.0005)/H; vec2 d=v.xz/H;
          /* the wind is not the same everywhere: smooth lanes and darker, ruffled ones */
          float lane=texture2D(noi,TURN*vW.xz/1440.*4.+time*.0007).r*.6+texture2D(noi,vW.zx/900.-time*.0011).g*.4, amp=force*mix(.62,1.38,smoothstep(.25,.75,lane)), big=force*smoothstep(.3,7.,dp), mid=amp*mix(.35,1.,smoothstep(.2,4.,dp));
          vec4 a=texture2D(w0,TURN*vW.xz/360.),b=texture2D(w0,vW.xz/450.+.3),e=texture2D(w1,TURN*vW.xz/40.),f=${low ? 'e' : 'texture2D(w1,vW.xz/72.+.6)'},g=texture2D(w2,vW.xz*TURN/9.);
          /* small tiles turn into plain roughness before the eye can see that they repeat */
          float k1=1.-smoothstep(450.,1900.,D),k2=1.-smoothstep(15.,80.,D); const vec2 far=vec2(${TILES[1].s2.toFixed(4)},${TILES[2].s2.toFixed(4)});
          vec2 s=(back(a.xy)+b.xy)*.7*big+${low ? 'back(e.xy)' : '(back(e.xy)+f.xy)*.7'}*mid*k1+TURN*g.xy*amp*k2;
          /* what the pixel can't show: the spread of slopes inside it, and the finest ripples */
          float lost=((a.a-dot(a.xy,a.xy))+(b.a-dot(b.xy,b.xy)))*.49*big*big+mix(far.x,(e.a+f.a-(dot(e.xy,e.xy)+dot(f.xy,f.xy))*k1)*${low ? '.5' : '.49'},k1)*mid*mid+(mix(far.y,g.a-dot(g.xy,g.xy)*k2,k2)+.0060)*amp*amp, s2=max(lost,.0008)*.5,sg=sqrt(s2);
          /* the side of a wave that faces the eye fills more of the view than the side that is turned away */
          float m=dot(s,d),q=max((tn+m)/sg,-2.),x=.8*exp(-.85*q-.17*q*q),shown=sg*(q+x)/(1.+exp(-1.7*q)); vec2 t=s+d*sg/(q+x); vec3 n=normalize(vec3(-t.x,1.,-t.y)),R=reflect(v,n); R.y=max(abs(R.y),.02);
          float F=.02+.98*pow(1.-clamp(dot(-v,n),0.,1.),5.),px=float(textureSize(cube,0).x); vec3 sky=min(textureLod(cube,R,clamp(log2(sg*px*.8),0.,log2(px)-4.5)).rgb,vec3(1.8));
          /* light that went into the water and came back */
          vec3 deep=mix(vec3(.006,.040,.066),vec3(.04,.065,.075),wet),shal=mix(vec3(.045,.27,.27),vec3(.12,.17,.17),wet),body=mix(shal,deep,1.-exp(-dp*.24))*(sunC*.55+skyC*.8); 
          vec3 c=mix(body,sky,F);
          /* the path of the sun */
          vec3 h=normalize(SUN-v); vec2 z=-h.xz/h.y-s; float p=exp(-dot(z,z)/(2.*s2))/(6.2832*s2),hf=1.-dot(h,SUN); c+=sunC*(1.-wet*.6)*min(2.*p*(.02+.98*hf*hf*hf*hf*hf)/(4.*h.y*h.y*h.y*h.y*max(shown,.01)),9.);
          /* foam: breaking crests, and lines of surf that run up the shore */
          float near=1.-smoothstep(250.,1100.,D),crest=(e.b+f.b)*.7*mid+(a.b+b.b)*.05*big,rim=mix(.40,.21,smoothstep(.85,1.4,force)),white=(1.-near)*.10*max(amp-1.05,0.)*smoothstep(3.,9.,dp);
          if(dp<5.||(crest>rim&&near>0.)){ float l=max(log2(D*.4/max(-v.y,.12)/300.),-1.); vec4 A=textureLod(noi,vW.xz/112.5+time*.006,l),B=textureLod(noi,TURN*vW.xz/22.5*1.25-time*.017,l+2.3),C=textureLod(noi,vW.xz/4.5+time*.02,l+4.6);
            float cap=smoothstep(rim,rim+.20,crest)*smoothstep(.30,.68,C.r*.45+B.g*.55)*smoothstep(.42,.66,A.g*.6+B.a*.4)*near,w=fract(dp*2.1+time*.42+A.b*4.2),fo=smoothstep(.70,.97,w)*(1.-smoothstep(.97,1.,w))*exp(-dp*.75)*(1.-smoothstep(3.5,5.,dp))*smoothstep(.30,.62,B.r*.6+C.b*.45),lip=1.-smoothstep(.0,.30+.22*sin(time*1.32+A.b*9.),dp);
            white=max(white,min(fo*1.3+lip*smoothstep(.25,.6,C.b*.6+B.g*.5)+cap,1.)); }
          c=mix(c,(sunC*.62+skyC*.7)*.80,white*.9);
          float al=clamp(max(max(smoothstep(0.,2.4,dp)*.55+.35+F,smoothstep(2.,6.5,dp)),white),0.,1.)*smoothstep(-.02,.12,vD); ${FOGGED} gl_FragColor=vec4(c,al);${END}` });

    /* Works out the tiles for this moment. The phase of each wave is kept small here, so that the waves stay smooth after hours. */
    const tick = t => {
      if (t === at) return; at = t; const was = renderer.getRenderTarget(); for (let c = 0; c < 3; c++) { const T = tiles[c]; waves[c].forEach((q, i) => { T.w[i].w = (q.p - q.w * t) % (2 * PI); }); quad.material = T.m; renderer.setRenderTarget(T.t); renderer.render(sc, cam); } renderer.setRenderTarget(was);
    };
    /* p: the weather. A light breeze is always left, for no sea is quite still. */
    const blow = p => { X.force.value = min(1.55, max(.5, .82 + (p.wind + p.gust * .5) * .042 - (p.fog > .004 ? .35 : 0))); };
    return { mat, tick, blow, dispose() { for (const T of tiles) { T.t.dispose(); T.m.dispose(); } quad.geometry.dispose(); mat.dispose(); } };
  }
  window.Sea = { make };
})();
