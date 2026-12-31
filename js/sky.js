/* The drawing of the weather in weather.js: sky, light, haze, rain and snow, wet and white ground, lightning, the headlamps, and the sound of it all. */
(function () {
  const { sin, cos, PI, min, max, abs, floor, exp, hypot, random, sqrt } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, { smooth, POOL, PN, STEPS } = Weather;
  /** function none<a>() => a | Null */
  const none = () => null;
  /** function some<a>(x: a) => a | Null */
  const some = x => x;
  const A = Nature.AIRU, clock = { value: 0 }, G = { poolT: { value: none() }, org: { value: new THREE.Vector2() }, waterK: { value: 0 }, poolK: { value: 0 }, rainK: { value: 0 }, flashK: { value: 0 }, wxT: clock };
  const poolTex = () => { const t = new THREE.DataTexture(POOL, PN, PN, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };

  /* Teaches a material to lie under snow, and a road to hold puddles that rain falls into. Call it after the material has its own changes. scuffed: painted lines that traffic has worn through in places. */
  const ground = (mat /*: Material */, name, road = false, scuffed = false) => {
    const old = mat.onBeforeCompile; mat.customProgramCacheKey = () => 'wx' + name; if (road && !G.poolT.value) G.poolT.value = poolTex();
    mat.onBeforeCompile = s => {
      old(s); Object.assign(s.uniforms, G);
      s.fragmentShader = 'uniform sampler2D poolT;uniform vec2 org;uniform float waterK,poolK,rainK,flashK,wxT;float wxH(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}\n' + s.fragmentShader
        .replace('#include <normal_fragment_begin>', `float wxP=0.,sk=snowK; vec3 wxW=vRel+cameraPosition; vec2 wxQ=vec2(wxW.x,-wxW.z)+org;
          ${scuffed ? 'diffuseColor.rgb*=1.-.62*smoothstep(.50,.72,texture2D(poolT,wxQ/2.25).r*.62+texture2D(poolT,wxQ.yx/.5625).r*.38);' : ''}
          ${road ? `if(waterK+sk>0.){ float n=texture2D(poolT,wxQ/36.).r*.62+texture2D(poolT,wxQ.yx/9.+.31).r*.38; wxP=smoothstep(.52,.66,n)*poolK; diffuseColor.rgb*=1.-.45*wxP; roughnessFactor=mix(roughnessFactor,.05,wxP);
            float w=sk*(.50+.42*smoothstep(.36,.60,n)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.76,.82),w); roughnessFactor=mix(roughnessFactor,.62,w); }`
          : `if(sk>0.){ float up=dot(normalize(vNormal),(viewMatrix*vec4(0.,1.,0.,0.)).xyz); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88)*(.88+.14*fract(sin(dot(floor(wxQ*6.),vec2(12.9,78.2)))*437.5)),sk*.93*smoothstep(.42,.78,abs(up))); }`}
          #include <normal_fragment_begin>`)
        .replace('#include <emissivemap_fragment>', road ? `if(wxP>0.){ vec3 n=vec3(0.,1.,0.); float D=length(vRel); if(rainK>0.&&D<26.) for(int k=0;k<2;k++){ vec2 g=wxQ*(k==0?3.1:4.3)+float(k)*7.7,c=floor(g),f=fract(g)-.5; float h=wxH(c),t=fract(wxT*1.5+h); f-=(vec2(wxH(c+3.),wxH(c+9.))-.5)*.4; float r=length(f),q=r-t*.42; n.xz+=f/(r+.02)*sin(q*46.)*exp(-abs(q)*22.)*(1.-t)*.55*rainK*(1.-D/26.)*vec2(1.,-1.); }
          normal=normalize(mix(normal,(viewMatrix*vec4(normalize(n),0.)).xyz,wxP)); }\n#include <emissivemap_fragment>` : '#include <emissivemap_fragment>')
        /* A dry road is too rough to mirror anything, so the light from all round does for what it reflects. Looking that up in the sky as well is one of the dearest things a frame does, and the road fills half of it. */
        .replace('#include <lights_fragment_maps>', road ? 'iblIrradiance+=getIBLIrradiance(geometryNormal); if(waterK>0.)radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*(1.+flashK*vec3(1.8,2.2,2.9)); else radiance+=iblIrradiance*RECIPROCAL_PI;' : '#include <lights_fragment_maps>');
    };
  };

  /* Billows: a cube of noise that repeats, made of round lumps of two sizes (Worley noise, inverted), so that whatever it pushes out swells like a cauliflower. */
  let billows /*: Data3DTexture | Null */ = null;
  const puffs = low => {
    const had = billows; if (had) return had; const S = low ? 48 : 64, D = new Uint8Array(S * S * S), V = new Float32Array(S * S * S); let seed = 5; const rn = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [n, part] of [[4, .64], [8, .36]]) {
      const P = Float32Array.from({ length: n * n * n * 3 }, rn), w = S / n; for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / w, v = y / w, t = z / w, i = floor(u), j = floor(v), k = floor(t); let m = 9; for (let c = k - 1; c < k + 2; c++) for (let b = j - 1; b < j + 2; b++) for (let a = i - 1; a < i + 2; a++) { const q = (((c + n) % n * n + (b + n) % n) * n + (a + n) % n) * 3, X = a + P[q] - u, Y = b + P[q + 1] - v, Z = c + P[q + 2] - t, d = X * X + Y * Y + Z * Z; if (d < m) m = d; }
        V[(z * S + y) * S + x] += part * max(0, 1 - sqrt(m)); } }
    for (let i = 0; i < D.length; i++) D[i] = clamp((V[i] - .12) / .72, 0, 1) * 255;
    const t = new THREE.Data3DTexture(D, S, S, S); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; billows = t; return t;
  };

  /* The sky is drawn last, so pixels already covered by trees and road cost nothing. The clouds of the places on the map are drawn over it where they stand:
     side: the flank of a cloud, seen from outside. Seven balls that melt into each other, pushed out and in by billows of three sizes (mass), and found by stepping along the view. What only just misses it is a thin wisp.
     belly: its underside, seen from below, found by stepping along the view until it meets the lumps. anvil: the flat top of a storm, spreading far beyond it, thinner and lower towards its rim. */
  const CLOUDS = `
    uniform highp sampler3D puff; vec4 ball[7]; vec3 fold; float base;
    void lay(inout vec4 c,vec3 k,float a){ c=vec4(mix(c.rgb,k,a),c.a*(1.-a)); }
    float fluff(vec2 p,float l){ return textureLod(noi,p,l).r*.72+textureLod(noi,p*4.+.37,l+2.).g*.28; }
    /* how far p is from the cloud, m: below zero it is inside. p: from the foot of its middle. l: how coarse, for the distance. fold: the billows there */
    float mass(vec3 p,float l){ float d=1e5; for(int k=0;k<7;k++){ vec4 B=ball[k]; float e=length((p-B.xyz)*vec3(1.,.92,1.))-B.w,h=clamp(.5+(d-e)/440.,0.,1.); d=mix(d,e,h)-220.*h*(1.-h); }
      if(d>420.)return d-200.; vec3 q=p+base; fold.x=textureLod(puff,q/2300.,max(l-1.,0.)).r; q+=(fold.x-.4)*vec3(110.,-60.,90.); fold.y=textureLod(puff,q.zxy/790.+.31,l).r; q+=(fold.y-.4)*vec3(-40.,30.,35.); fold.z=textureLod(puff,q.yzx/236.+.67,l+.9).r;
      d-=(fold.x-.42)*450.+(fold.y-.45)*200.+(fold.z-.45)*78.; return max(d,-p.y-90.+fold.y*150.+fold.z*30.); }
    /* how high the underside hangs over a spot: soft lumps, and a ragged rim that lifts towards the flank */
    float belly(vec2 P,float R,vec2 id,float foot,float l){ vec4 n=textureLod(noi,P/1900.+id,l); return foot+130.*smoothstep(.55,1.05,length(P)/R+(n.g-.5)*.4)-150.*smoothstep(.30,.75,n.b); }
    /* what the clouds add to the sky along v, and in .a how much of it they let through */
    vec4 clouds(vec3 v){ vec4 c=vec4(0.,0.,0.,1.); float H=max(length(v.xz),.0005),g=v.y/H,cy=cameraPosition.y; vec2 d=v.xz/H,S=normalize(SUN.xz); vec3 far=airCol(v,0.); float sun=max(dot(v,SUN),0.),sun4=sun*sun*sun*sun,sun8=sun4*sun4,grim=smoothstep(.55,1.,lid.z);
      vec3 sunny3=mix(vec3(1.20,.96,.72),dimS*vec3(.27,.36,.55),grim),shade3=mix(vec3(.20,.235,.30),dimA*.58,grim),rim3=mix(vec3(1.25,.86,.50),gapC*.55,grim);
      for(int i=0;i<6;i++){ if(float(i)>=lid.y)break; vec4 A=wxA[i],E=wxD[i]; { vec2 o=A.xy-cameraPosition.xz; float b=dot(o,d),q=dot(o,o)-b*b,R=A.z*(E.w>0.?2.7:1.5); if(q>R*R||(b<0.&&dot(o,o)>R*R))continue; } if(E.x>0.){ vec2 o=A.xy-cameraPosition.xz; float b=dot(o,d),dark=1.-wxC[i].x; vec2 id=vec2(A.z*.137,A.z*.071);
        if(E.w>0.&&g>.002){ float t=(E.y*.97-cy)/g,R=A.z*2.4,e=1.; vec2 P; for(int k=0;k<3;k++){ P=d*t-o; e=min(length(P-S*A.z*-.35)/R,1.2); t=(E.y*(.97-.13*e*e)-cy)/g; } if(e<1.&&t<26000.){ vec2 rd=P/max(length(P),1.); float l=log2(1.+t/9000.),n=fluff(P/6200.+id,l),str=textureLod(noi,vec2(atan(P.y,P.x)*.955+n*.10,e*.42+id.x),l+1.).g; n=mix(n,str,.45*smoothstep(.15,.6,e));
          float a=smoothstep(1.,.22,e+(n-.5)*1.05); a*=.40+.60*a*n*1.6; lay(c,mix(mix(shade3*1.25,sunny3*.80,clamp(n*1.5-.30+.25*dot(rd,S),0.,1.))+rim3*sun8*.6*(1.-a),far,1.-exp(-t*.00006)),min(a,1.)*.90*E.z*(1.-grim)); } }
        float R=A.z*1.5,x=o.y*d.x-o.x*d.y,T=E.y-E.x,m2=R*R-x*x; if(m2>0.&&dot(o,o)>A.z*A.z*.40){ float s=sqrt(m2),ta=max(b-s,40.),tb=b+s,up=E.y+260.-cy,dn=E.x-110.-cy; if(g>1e-4){ ta=max(ta,dn/g); tb=min(tb,up/g); } else if(g<-1e-4){ ta=max(ta,up/g); tb=min(tb,dn/g); } else if(dn>0.)tb=-1.;
          if(tb>ta){ base=A.z*7.3; for(int k=0;k<7;k++){ float h=float(k)/6.,an=float(k)*2.4+A.z,r=A.z*(.60-.20*h)*min(1.,T/1500.); ball[k]=vec4(cos(an)*A.z*(.54-.30*h),r*.62+h*(T-1.55*r),sin(an)*A.z*(.54-.30*h),r*.90); }
            vec3 O=vec3(-o.x,cy-E.x,-o.y),D=vec3(d.x,g,d.y); float hy=sqrt(1.+g*g),t=ta,l=max(log2(ta/4200.),0.);
            t+=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*(10.+ta*.003); float left=1.,far1=0.; vec3 sum=vec3(0.);
            for(int k=0;k<HOPS;k++){ vec3 p=O+D*t; float f=mass(p,l),go=max(f*.72,24.+t*.0022); if(f<SOFT){ vec3 F=fold; float h=clamp(p.y/T,0.,1.),in1=clamp((SOFT-f)/110.,0.,1.),a=1.-exp(-in1*in1*go*.075*smoothstep(-110.,60.,p.y+F.y*90.));
                float n1=mass(p+SUN*90.,l+.5),n2=mass(p+SUN*330.,l+1.5),sh=clamp((SOFT-n1)/130.,0.,1.5)*1.2+clamp((SOFT-n2)/230.,0.,2.)*1.1,lit=exp(-sh*1.5),crease=smoothstep(.18,.70,F.x*.3+F.y*.42+F.z*.28),up=smoothstep(.02,mix(.55,1.05,dark),h+(F.x-.45)*.45);
                vec3 q=shade3*(.38+.78*crease)*mix(1.-.88*dark,1.15,up)+sunny3*lit*(.35+.65*crease)*(1.+.9*grim*sun4)*mix(1.-1.42*dark,1.,mix(up,up*up,dark))+rim3*((sun4*.35+sun8*.9)*lit*(1.-in1*.7)); sum+=q*a*left; far1+=t*a*left; left*=1.-a; if(left<.04)break; }
              t+=go/hy; if(t>tb)break; }
            if(left<.96){ float a=1.-left,at=far1/a,h=clamp((g*at-(E.x-cy))/T,0.,1.); a=min(a*1.04,1.); lay(c,mix(sum/(1.-left),far,1.-exp(-at*.00005*(1.+grim*1.3)-(.40+.35*grim)*pow(1.-h,3.)*smoothstep(1200.,4200.,at))),a*E.z*(1.-grim*smoothstep(4500.,6000.,at)*(.12+.70*smoothstep(.35,.95,h)))); } } }
        float under1=smoothstep(1.75,1.05,length(o)/A.z); if(under1>0.&&g>.0005&&cy<E.x-40.){ float Q=A.z*1.08,q=Q*Q-dot(o,o)+b*b; if(q>0.){ float s=sqrt(q),ta=max(max(b-s,0.),(E.x-150.-cy)/g),tb=min(b+s,(E.x+131.-cy)/g); if(tb>ta){
          float l=clamp(log2(max(ta,1.)*.0004/max(g,.08)),3.2,5.5),w=1.-dark*1.12,dt=(tb-ta)/9.,t=tb,f0=-1.,top=-1e4,on=0.,in0=0.,W=A.z*mix(.70,.97,min(1.,(E.y-E.x)/1500.));
          for(int k=0;k<10;k++){ float u=ta+dt*float(k),f=cy+g*u-belly(d*u-o,A.z,id,E.x,l); if(k==0)in0=smoothstep(-130.,20.,f); on=max(on,smoothstep(-15.,75.,f)*smoothstep(1.06,.80,length(d*u-o)/W)); if(f>0.&&top<=0.)t=k==0?ta:u-dt*f/max(f-f0,1.); top=max(top,f); f0=f; }
          vec2 P=d*t-o,p=P/1900.+id; float r=length(P)/A.z,y0=belly(P,A.z,id,E.x,l),face=belly(P-d*90.,A.z,id,E.x,l)-y0,sunny=belly(P+S*90.,A.z,id,E.x,l)-y0,n=fluff(p*1.7+.13,max(l-2.2,0.)),thin=smoothstep(.60,1.12,r+(n-.5)*.3);
          vec3 k=mix(vec3(.19,.225,.27)*w*w,vec3(.45,.50,.555)*w,clamp(.36+face*.0030+sunny*.0016+(n-.5)*1.1+.25*thin,0.,1.)); k+=vec3(.85,.50,.22)*thin*sun8*.16; lay(c,mix(k,far,1.-exp(-t*.00004)),clamp(mix(on+(n-.5)*3.*on*(1.-on),smoothstep(-25.,75.,top)*smoothstep(1.06,.80,r*A.z/W+(n-.5)*.3),in0),0.,1.)*E.z*under1); } } }
        } { vec4 k=veilOf(v*1e5,i,E.x>0.?E.x-30.:A.w); c=vec4(c.rgb*k.a+k.rgb,c.a*k.a); } } return c; }`;
  /* dome() puts it in the scene and returns what can be set on it, and gather(). The clouds are soft but dear, so gather() draws them for the picture to come at under half its size, and the sky then only looks them up.
     Of that small picture only a quarter is worked out anew each time, in blocks that take turns. The rest is found in the picture before, where the same bit of cloud stood then: past() goes by how the eye has turned and moved, and about how far off the cloud is.
     Whatever else draws the sky, such as the car's mirrors, is small and works them out itself. */
  /** function noTex() => Texture | Null */
  const noTex = () => null;
  const dome = (renderer, scene, noi, low) => {
    const view = 'varying vec3 d;varying vec2 at;void main(){at=position.xy*.5+.5;d=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.)*mat3(viewMatrix);gl_Position=vec4(position.xy,.9999999,1.);}';
    const HEAD = `varying vec3 d;varying vec2 at;uniform sampler2D noi;${Nature.AIR}${CLOUDS}`, defines = { HOPS: low ? 22 : 34, SOFT: '36.' }, sheet = new THREE.PlaneGeometry(2, 2), puff = { value: puffs(low) }, ready /*: { value: Texture | Null } */ = { value: null }, given = { value: 0 };
    const u = { ...A, noi, puff, ready, given, cube: { value: none() }, flash: { value: 0 }, near: { value: 1 }, bolt: { value: new THREE.Vector3(1, 0, 0) } };
    const m = new THREE.Mesh(sheet, new THREE.ShaderMaterial({ depthWrite: false, uniforms: u, defines, vertexShader: view,
      fragmentShader: `uniform samplerCube cube;uniform sampler2D ready;uniform float flash,near,given;uniform vec3 bolt;${HEAD} void main(){ if(under.x>.5||under.x>.2&&d.y<-.03*length(d)){ gl_FragColor=vec4(seaCol(normalize(d)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\nreturn; } vec3 c=textureCube(cube,d).rgb;
        if(lid.y>.5&&d.y>-.35*length(d)){ vec4 k=given>.5?texture2D(ready,at):clouds(normalize(d)); c=mix(min(c,vec3(1.4)),c,smoothstep(.4,1.,k.a))*k.a+k.rgb; }
        if(flash>0.){ float s=dot(normalize(d),bolt),l=dot(c,vec3(.3,.5,.2)); c+=flash*vec3(.62,.70,1.)*(.10*near+min(l,.6)*3.2)*(.30*near+1.7*exp((s-1.)*mix(70.,5.,near))); }
        gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
    const old = { had: { value: noTex() }, seen: { value: new THREE.Matrix4() }, eye0: { value: new THREE.Vector3() }, turn: { value: -1 } }, still = new THREE.Matrix4();
    const only = new THREE.Mesh(sheet, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { ...A, noi, puff, ...old }, defines, vertexShader: view, fragmentShader: `uniform sampler2D had;uniform mat4 seen;uniform vec3 eye0;uniform float turn;${HEAD}
      vec2 past(vec3 v){ float H=max(length(v.xz),.0005),g=v.y/H,t=9000.; vec2 d=v.xz/H; for(int i=0;i<6;i++){ if(float(i)>=lid.y)break; vec2 o=wxA[i].xy-cameraPosition.xz; float b=dot(o,d),R=wxA[i].z*1.2,q=R*R-dot(o,o)+b*b; if(q>0.&&b+sqrt(q)>0.){ float n=b-sqrt(q)*.8; if(n<100.)n=g>.02?(wxD[i].x-cameraPosition.y)/g:3000.; t=min(t,max(n,100.)); } }
        vec4 p=seen*vec4(vec3(d.x,g,d.y)*t+cameraPosition-eye0,1.); return p.w>0.?p.xy/p.w*.5+.5:vec2(-1.); }
      void main(){ float D=length(d); vec3 v=d/D; if(v.y<-.35){ gl_FragColor=vec4(0.,0.,0.,1.); return; } vec2 b=floor(gl_FragCoord.xy/8.); if(turn>=0.&&mod(b.x+b.y*2.+floor(b.y*.5),4.)!=turn){ vec2 p=past(v); if(p.x>.002&&p.y>.002&&p.x<.998&&p.y<.998){ gl_FragColor=texture2D(had,p); return; } } gl_FragColor=clouds(v); }` })), alone = new THREE.Scene(); only.frustumCulled = false; alone.add(only);
    let bufs /*: RenderTarget[] */ = [], n = 0, fresh = true;
    const drop = () => { for (const b of bufs) b.dispose(); bufs = []; fresh = true; };
    /** function gather(camera: Object3D | Null, w: Number, h: Number) => Unit */
    const gather = (camera, w, h) => {                                          // for a picture of w by h dots. Without a camera: that picture is done
      given.value = 0; if (!camera) return; if (A.lid.value.y < .5 || A.under.value.x > .5) { fresh = true; return; } const k = low ? .42 : .55, W = max(2, floor(w * k)), H = max(2, floor(h * k));
      if (!bufs.length || bufs[0].width !== W || bufs[0].height !== H) { drop(); bufs = [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false })); }
      camera.updateMatrixWorld(); if (camera.position.distanceTo(old.eye0.value) > 60) fresh = true;          // the eye was put elsewhere, or the world moved under it
      n = (n + 1) % 4; old.turn.value = fresh ? -1 : n; const [to, from] = bufs, was = renderer.getRenderTarget(); old.had.value = from.texture; renderer.setRenderTarget(to); renderer.render(alone, camera); renderer.setRenderTarget(was); bufs = [from, to];
      still.copy(camera.matrixWorldInverse).setPosition(0, 0, 0); old.seen.value.multiplyMatrices(camera.projectionMatrix, still); old.eye0.value.copy(camera.position); fresh = false; ready.value = to.texture; given.value = 1;
    };
    return { u, gather, afresh: () => { fresh = true; }, dispose() { drop(); only.material.dispose(); } };
  };

  /* Rain and snow: drops that hang in the world around the eye. The streak is the path a drop takes past the eye in a sixtieth of a second or so. */
  function drops(scene, low) {
    const N = low ? 1500 : 3600, g = new THREE.InstancedBufferGeometry(), S = new Float32Array(N * 4), B = new THREE.Vector3(26, 15, 26); for (let i = 0; i < N * 4; i++) S[i] = random();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('sd', new THREE.InstancedBufferAttribute(S, 4));
    const u = { off: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, mid: { value: new THREE.Vector3() }, box: { value: B }, wide: { value: .003 }, time: { value: 0 }, soft: { value: 0 }, near: { value: 1 }, px: { value: .001 }, col: { value: new THREE.Vector3() }, al: { value: .4 } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 sd;uniform vec3 off,vel,mid,box;uniform float wide,time,soft,near,px;varying vec2 q;varying float a;
      void main(){ vec3 p=mod(sd.xyz*box+off-mid,box)-box*.5+mid; p+=soft*vec3(sin(time*1.3+sd.w*40.),sin(time*.9+sd.w*70.)*.4,cos(time*1.1+sd.w*55.))*.35; vec3 r=p-cameraPosition; float D=length(r),w=max(wide*(.7+.6*sd.w),D*px); vec3 s=vel*(.75+.5*sd.w); float L=length(s); vec3 ax=L>.0001?s/L:vec3(0.,1.,0.); L=max(L,w*2.); vec3 si=cross(ax,r); si/=max(length(si),.001);
        a=smoothstep(near,near+.9,D)*(1.-smoothstep(box.x*.34,box.x*.5,D))*min(1.,wide*1.6/w); q=vec2(position.x,position.y*2.-1.); p+=si*position.x*w+ax*(position.y-.5)*L; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec2 q;varying float a;uniform vec3 col;uniform float al,soft;void main(){ float e=soft>.5?max(0.,1.-dot(q,q)):(1.-q.x*q.x)*(1.-q.y*q.y); gl_FragColor=vec4(col,a*al*e);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m); const W = new THREE.Vector3(), F = new THREE.Vector3(), last = new THREE.Vector3(), cv = new THREE.Vector3(); let seen = false;
    const fall = (cam, c, dt, inside, light) => {
      const p = c.p, n = max(p.rain, p.flakes); m.visible = n > .02; if (!m.visible) { seen = false; return; } const snow = p.flakes > p.rain; g.instanceCount = floor(N * n);
      if (dt > 0) { cv.copy(cam.position).sub(last).divideScalar(dt); if (!seen || cv.length() > 130) cv.set(0, 0, 0); } last.copy(cam.position); seen = true;
      W.set(c.wind[0] * (snow ? .8 : .7), snow ? -1.5 : -8.6, -c.wind[1] * (snow ? .8 : .7)); const o = u.off.value.addScaledVector(W, dt); const wrap = (v, b) => ((v % b) + b) % b; o.set(wrap(o.x, B.x), wrap(o.y, B.y), wrap(o.z, B.z));
      cam.getWorldDirection(F); u.mid.value.copy(cam.position).addScaledVector(F, 6.5); u.vel.value.copy(W).sub(cv).multiplyScalar(snow ? .010 : .021); u.time.value = c.t; u.soft.value = snow ? 1 : 0; u.wide.value = snow ? .017 : .0042; u.near.value = inside ? 1.9 : .5; u.px.value = Math.tan(cam.fov * PI / 360) * 1.1 / innerHeight; u.al.value = snow ? .95 : .5; u.col.value.set(light[0], light[1], light[2]).multiplyScalar(snow ? 1.7 : 2.3);
    }; return { mesh: m, fall };
  }

  /* A bolt: a jagged path from cloud to ground with a few branches, drawn as ribbons that always face the eye */
  function bolts(scene) {
    const CAP = 420, g = new THREE.BufferGeometry(), a = new Float32Array(CAP * 12), b = new Float32Array(CAP * 12), w = new Float32Array(CAP * 12), I = []; for (let i = 0; i < CAP; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    const pa = new THREE.BufferAttribute(a, 3), pb = new THREE.BufferAttribute(b, 3), pw = new THREE.BufferAttribute(w, 3); g.setAttribute('position', pa); g.setAttribute('to', pb); g.setAttribute('w', pw); g.setIndex(I);
    const u = { k: { value: 0 }, asp: { value: 1 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute vec3 to,w;uniform float asp;varying float s,o;void main(){vec4 A=projectionMatrix*viewMatrix*vec4(position,1.),B=projectionMatrix*viewMatrix*vec4(to,1.);s=w.x;o=w.z;vec2 d=(B.xy/B.w-A.xy/A.w)*vec2(asp,1.);d/=max(length(d),1e-5);if(w.y<0.)d=-d;A.xy+=vec2(-d.y/asp,d.x)*w.x*abs(w.y)*A.w;gl_Position=A;if(A.w<1.||B.w<1.)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: 'varying float s,o;uniform float k;void main(){float e=1.-abs(s);gl_FragColor=vec4(vec3(.62,.72,1.)*e*e*o*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 1.2; m.visible = false; scene.add(m);
    const build = (x, z, ground, top, thin) => {
      const L /*: { p: Number[], q: Number[], wide: Number, lum: Number }[] */ = []; const run = (p, q, n, wide, lum, deep) => { let P = [p, q]; for (let s = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * .13; P.length < n; s *= .56) { const O = [P[0]]; for (let i = 1; i < P.length; i++) { const A = P[i - 1], B = P[i]; O.push([(A[0] + B[0]) / 2 + (random() - .5) * 2 * s, (A[1] + B[1]) / 2 + (random() - .5) * s * .7, (A[2] + B[2]) / 2 + (random() - .5) * 2 * s], B); } P = O; }
        for (let i = 1; i < P.length; i++) { const f = deep ? 1 - i / P.length * .8 : 1; L.push({ p: P[i - 1], q: P[i], wide: wide * f, lum: lum * f }); if (deep < 2 && random() < (deep ? .05 : .085)) { const h = P[i], r = (h[1] - ground) * (.25 + random() * .35), an = random() * 6.3; if (r > 25) run(h, [h[0] + cos(an) * r, h[1] - r * (.7 + random() * .5), h[2] + sin(an) * r], 12, wide * .5, lum * .45, deep + 1); } } };
      /* it comes out of the cloud, so its top is lost in it */
      run([x + (random() - .5) * 260, top, z + (random() - .5) * 260], [x, ground, z], 50, .0021 * thin, 9, 0); for (const s of L) s.lum *= .04 + .96 * smooth(top, lerp(ground, top, .55), s.p[1]); let n = 0;
      const put = (s, wide, lum) => { for (const [e, side, far] of [[0, -1, 0], [0, 1, 0], [1, -1, 1], [1, 1, 1]]) { const k = n * 3, p = far ? s.q : s.p, q = far ? s.p : s.q; for (let j = 0; j < 3; j++) { a[k + j] = p[j]; b[k + j] = q[j]; } w[k] = side; w[k + 1] = far ? -wide : wide; w[k + 2] = lum; n++; } };
      for (const s of L.slice(0, CAP - 50)) put(s, s.wide, s.lum); for (let i = 1; i < 50 && n < CAP * 4 - 4; i++) if (i < L.length && L[i].wide > .002 * thin) put(L[i], .016 * thin, .06 * L[i].lum); g.setDrawRange(0, n / 4 * 6); for (const q of [pa, pb, pw]) q.needsUpdate = true;
    };
    return { build, show(k, asp) { m.visible = k > .02; u.k.value = k; u.asp.value = asp; } };
  }

  /* Everything a world needs to wear its weather. o: { renderer, scene, U, low, skyMat, dome, pm, sunL, hemi, sunDir, haze, thick, hemi0, sun0, fog, dome: what dome() returned, soaked, origin(): how far the ground has been moved under the camera,
       cams: [{ eye: CubeCamera, scene }, ...] the first one draws the sky, env(): the cube to light the scene with, seen(cube): told when the sky changes, wet(p, w): colours the ground } */
  const rig = o => {
    const { renderer, scene, U, low, skyMat, dome, pm, sunL, hemi } = o, D = dome.u, SK = skyMat.uniforms, rainfall = drops(scene, low), bolt = bolts(scene), calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .22 : 1;
    const first = o.cams[0].eye, cubeA = first.renderTarget, lights = o.cams.length > 1 ? o.cams.slice(1) : o.cams, V = new THREE.Vector3(), Q = new THREE.Vector3(), hz = new THREE.Color(), thunder = [];
    /* job: the light is being drawn again, for the weather p, and i sides are done. hit: the bolt there is now. t: seconds since it struck, again: when it flares up once more, pow: how bright, g: how near, 0 to 1 */
    const job = { on: false, p: Weather.CLEAR, i: 0 }, hit = { on: false, t: 0, g: 0, dir: new THREE.Vector3(), again: 0, pow: 0 }, out = { rain: rainfall.mesh, rays: 1, haze: none(), mixH: 0, dir: o.sunDir };
    let other /*: RenderTarget | Null */ = null, env /*: RenderTarget | Null */ = null, local = cubeA, c = Weather.climate('clear'), lit0 = c.base, flash = 0, wait = 4, light = [1, 1, 1];
    const NONE = [0, 0, 0], v3 = (u, a, f, t) => u.value.set(a[0] + t[0] * f, a[1] + t[1] * f, a[2] + t[2] * f), as = (u, a) => v3(u, a, 0, NONE);
    const air = (b, p, f, k, n) => { v3(A.murk, b.murk, f, [.16, .19, .27]); as(A.gapC, b.gap); as(A.dimS, p.dimS); v3(A.dimA, p.dimA, f, [.85, 1.0, 1.35]); A.wx.value.set(b.fog, p.snow, k, A.wx.value.w); A.lid.value.set(b.lid, n, b.cover); U.wet.value = p.cover; U.dens.value = o.fog.near = o.haze * (1 + (b.dens - 1) * o.thick); o.fog.far = p.cover; };   // b: the air, p: the light where the car is
    /* In a thunderstorm everywhere, more of it stands round the horizon: towers that are only looked at, so far off that they keep their distance however long you drive. */
    const LOOM = [[1.30, 7600, 2500, 3500], [1.95, 8600, 2900, 4300], [2.75, 7200, 2600, 3300], [-2.75, 8400, 3000, 4200], [-1.95, 7400, 2500, 3500], [-1.05, 8300, 2800, 4100]].map(([a, d, R, top]) => ({ a, d, R, top })), eye = new THREE.Vector3(), storm = Weather.CELL.storm;
    const about = O => c.type !== 'storm' ? c.near : LOOM.map(q => ({ x: eye.x + O[0] + cos(q.a) * q.d, y: O[1] - eye.z - sin(q.a) * q.d, R: q.R, foot: max(storm.foot, eye.y + 420), top: max(0, eye.y) + q.top, C: storm, fade: 1, far: q.d, kind: 'storm' })).sort((a, b) => b.far - a.far);
    const places = O => { let k = 1; const near = about(O); near.forEach((q, i) => { const C = q.C, f = q.fade; A.wxA.value[i].set(q.x - O[0], O[1] - q.y, q.R, q.top); A.wxB.value[i].set(C.murk[0], C.murk[1], C.murk[2], C.thick * f); A.wxC.value[i].set(lerp(1, C.light, f), q.kind === 'snow' ? f : 0, C.streak, 1); A.wxD.value[i].set(q.foot, q.top, f, C.anvil); k *= lerp(1, lerp(1, C.light, f), 1 - smooth(.55, 1.05, q.far / q.R)); }); A.wxC.value[0].w = 1 / k; const E = near.map(q => q.far - q.R * 1.05), n = E.length; A.wxC.value[1].w = min(1e6, ...E); A.wxC.value[2].w = min(1e6, ...E.slice(0, max(0, n - 1))); return near.length; };
    const paint = p => { SK.wet.value = p.cover; as(SK.zen, p.zen); as(SK.cloudD, p.cloudD); as(SK.cloudL, p.cloudL); SK.lo.value = p.lo; SK.band.value = p.band; SK.shaft.value = p.rain; };
    /* One face of one cube at a time, so that a turn in the weather never costs a whole frame */
    const face = (cc, sc, i) => { if (cc.coordinateSystem !== renderer.coordinateSystem) { cc.coordinateSystem = renderer.coordinateSystem; cc.updateCoordinateSystem(); } cc.updateMatrixWorld(true); const t = cc.renderTarget, gm = t.texture.generateMipmaps, tm = renderer.toneMapping, was = renderer.getRenderTarget(); renderer.toneMapping = THREE.NoToneMapping; t.texture.generateMipmaps = gm && i === 5; renderer.setRenderTarget(t, i); renderer.render(sc, cc.children[i]); renderer.setRenderTarget(was); t.texture.generateMipmaps = gm; renderer.toneMapping = tm; };
    const relight = () => { const e = pm.fromCubemap(o.env(local)); scene.environment = e.texture; const had = env; if (had) had.dispose(); env = e; };
    const all = p => { air(p, p, 0, 1, 0); paint(p); for (const { eye, scene } of o.cams) for (let i = 0; i < 6; i++) face(eye, scene, i); };
    const ground = p => { const w = max(p.water, p.snow * .15); G.waterK.value = p.water; G.poolK.value = max(min(1, p.pool / .9), 0); G.rainK.value = p.rain; o.wet(p, w, c); };
    const apart = (a, b) => max(abs(a.cover - b.cover) * 1.2, abs(a.cloudL[1] - b.cloudL[1]) * 2.2, abs(a.murk[1] - b.murk[1]) * 2.2, abs(a.zen[1] - b.zen[1]) * 2.2);
    const turn = () => {                                                       // under a storm the road and the car mirror the storm: draw the light again, one side a frame, whenever it has changed enough
      if (c.type !== 'mixed') return; if (!job.on && apart(lit0, c.p) > 1 / STEPS) { if (o.cams.length === 1 && !other) other = new THREE.WebGLCubeRenderTarget(cubeA.width / 2, { type: THREE.HalfFloatType, generateMipmaps: cubeA.texture.generateMipmaps, minFilter: cubeA.texture.minFilter }); job.on = true; job.p = c.p; job.i = 0; }
      if (!job.on) return; const spare = other, F = lights.length * 6; if (job.i === F) { lit0 = job.p; job.on = false; if (spare) local = spare; relight(); o.seen(local); return; }
      const { eye, scene } = lights[floor(job.i / 6)]; if (spare) first.renderTarget = spare; air(job.p, job.p, 0, 1, 0); paint(job.p); face(eye, scene, job.i % 6); job.i++;
    };
    const go = (x, z, r, a, foot, dir) => { const g = exp(-max(0, r - 2200) / 1500); hit.on = true; hit.t = 0; hit.g = g; hit.dir.set(cos(a), .75, sin(a)).normalize(); hit.again = .13 + random() * .12; hit.pow = lerp(1, clamp(1.25 - r / 4200, .45, 1.1), g); D.near.value = g; D.bolt.value.copy(dir).normalize(); bolt.build(x, z, foot[0], foot[1], clamp(2600 / r, .45, 1)); thunder.push({ made: none(), at: c.t + r / 343, r, side: clamp((sin(a) * V.x - cos(a) * V.z) / max(hypot(V.x, V.z), .01), -1, 1) }); wait = 3.2 + random() ** 1.5 * 9; };
    const strike = cam => {
      cam.getWorldDirection(V); const E = cam.position; if (c.type === 'mixed') { const O = o.origin(), S = c.near.filter(q => q.kind === 'storm' && q.fade > .5 && q.far < 8500); if (!S.length) { wait = 2; return; } let there = none(), most = -1e9;
        for (let i = 0; i < 5; i++) { const q = S[floor(random() * S.length)], h = random() * 6.3, u = q.R * .8 * sqrt(random()), x = q.x - O[0] + cos(h) * u - E.x, z = O[1] - q.y + sin(h) * u - E.z, r = hypot(x, z), s = (x * V.x + z * V.z) / r + random() * .5; if (r > 320 && s > most) { most = s; there = { x, z, r, q }; } }
        const best = there; if (!best) { wait = 1; return; } const { x, z, r, q } = best; go(E.x + x, E.z + z, r, Math.atan2(z, x), [min(E.y, q.foot) - 160, q.foot + 60], new THREE.Vector3(x, r > 2500 ? q.foot + 350 - E.y : r * .22, z)); return; }
      const r = 500 + random() ** 1.4 * 3000, a = Math.atan2(V.z, V.x) + (random() < .72 ? (random() - .5) * 1.3 : (random() - .5) * 6.3); go(E.x + cos(a) * r, E.z + sin(a) * r, r, a, [E.y - 60, E.y + max(620, r * .42) + random() * 260], new THREE.Vector3(cos(a), .22, sin(a)));
    };
    /* cam: the camera, or null. drop: seconds. lamp: { p, d, u } in three.js axes, or null. inside: the eye is in the car */
    const tick = (cam /*: Object3D | Null */, dt, lamp /*: { p: Vector3, d: Vector3, u: Vector3 } | Null */, inside) => {
      const p = c.p, O = o.origin(); clock.value = c.t; if (cam) { if (cam.position.distanceTo(eye) > 60) dome.afresh(); eye.copy(cam.position); } if (dt > 0) turn();
      if (cam && (p.bolts > .5 || c.type === 'mixed') && dt > 0) { wait -= dt; if (wait < 0 && !hit.on) strike(cam); }
      let glow = 0; if (hit.on) { hit.t += dt; const t = hit.t, s = q => q < 0 ? 0 : min(1, q / .018) * exp(-q * 9); glow = (s(t) + .75 * s(t - hit.again)) * hit.pow * calm; flash = glow * hit.g; bolt.show(min(1, (s(t) + s(t - hit.again)) * 1.6) * (calm < 1 ? .5 : 1), cam ? cam.aspect : 1); if (t > 1) { hit.on = false; flash = glow = 0; bolt.show(0, 1); } }
      const n = places(O); air(c.base, p, flash, c.sunK, n); ground(p); D.flash.value = glow; G.flashK.value = flash;                              // standing water mirrors the sky as it lights up
      G.org.value.set(((O[0] % 36) + 36) % 36, ((O[1] % 36) + 36) % 36);
      /* The sun shines on through a flash, with its shadows and its glint in the water: turning that one light to the bolt and back made both jump. The clouds spread a flash over the whole sky, so it comes from all round, and most from the side of the bolt */
      const sky = o.hemi0 * p.hemi, bright = flash * 2.6; sunL.intensity = p.sun * (p.cover ? 1 : o.sun0 / 5.2) * c.sunK; const [sr, sg, sb] = p.sunC; sunL.color.setRGB(sr, sg, sb); hemi.intensity = sky + bright; hemi.position.set(0, 1, 0).lerp(hit.dir, .7 * bright / (sky + bright));
      out.rays = p.rays * lerp(1, c.sunK, .85) * (1 - c.shade); if (p.cover < .05) out.haze = null; else { const f = x => { const y = x * .55, v = (y * (2.51 * y + .03)) / (y * (2.43 * y + .59) + .14); return clamp(v, 0, 1) ** (1 / 2.2); }; out.haze = hz.setRGB(f(p.murk[0]), f(p.murk[1]), f(p.murk[2])); out.mixH = p.cover; }
      const lk = lamp ? p.lamps : 0; A.wx.value.w = lk; if (lamp && lk) { A.lampP.value.copy(lamp.p); A.lampD.value.copy(lamp.d); A.lampU.value.copy(lamp.u); }
      const dim = A.dimA.value; light = [dim.x, dim.y, dim.z].map(v => lerp(.75, v, p.cover)); if (cam) rainfall.fall(cam, c, dt, inside, light);
    };
    /* start afresh in this weather */
    const set = climate => { c = climate; dome.afresh(); job.on = false; first.renderTarget = local = cubeA; all(c.base); relight(); D.cube.value = cubeA.texture; o.seen(cubeA); lit0 = c.base; flash = 0; hit.on = false; bolt.show(0, 1); thunder.length = 0; wait = 3.5; ground(c.p); tick(null, 0, null, false); };
    const dispose = () => { const a = env, b = other; if (a) a.dispose(); cubeA.dispose(); if (b) b.dispose(); dome.dispose(); };
    return Object.assign(out, { thunder, gather: dome.gather, afresh: dome.afresh, set, tick, strike, dispose });
  };

  /* Sound: rain, wind and thunder, played through the car's own output so that pause, volume and blackout treat them alike */
  const LOUD = 1.5;                                                              // thunder is mostly short peaks, which the limiter in audio.js rounds off
  const LOUDRAIN = .35;                                                         // game units for a pascal
  class Voices {
    constructor(s) {
      const X = this.x = s.ctx, { wind, far } = s.ways, sheets = Cabin.sheets(s.spec.cabin), n = X.createBufferSource(), b = X.createBiquadFilter(), g = X.createGain(); this.s = s;
      n.buffer = s.noise; n.loop = true; n.playbackRate.value = .5; b.type = 'bandpass'; b.frequency.value = 260; b.Q.value = 1.6; g.gain.value = 0; n.connect(b); b.connect(g); g.connect(wind.in); n.start(0, random()); s.nodes.push(n); this.wind = { g: g.gain, f: b.frequency };
      const rain = (o, to) => s.model('rain', () => { const m = new Rain(o, X.sampleRate); return (l, r, q) => m.block(l, r, q); }, o, ['rain', 'with'], { rain: .1 }, to); this.skin = X.createGain(); this.skin.gain.value = 0; this.skin.connect(s.out);
      this.ground = rain({ loud: LOUDRAIN, shell: none() }, far.in); this.shell = rain({ loud: LOUDRAIN, shell: some(sheets) }, this.skin); this.open = s.spec.cabin.gap > .1;
    }
    update(c, sky, v, inside) {
      const t = this.x.currentTime, S = (p, q, k = .15) => p.setTargetAtTime(q, t, k), p = c.p, air = max(0, c.gust - 3), mm = 28 * p.rain ** 1.4, s = this.s;   // 12 mm an hour in rain, 28 in a storm. Only what can be heard is worked out: outside the drumming is far off, and under a roof it drowns the ground
      this.ground.set('rain', inside && !this.open ? 0 : mm); this.ground.set('with', min(1, p.pool / .9)); this.shell.set('rain', inside ? mm : 0); this.shell.set('with', v); S(this.skin.gain, inside ? s.settle : 0, .04); S(this.wind.g, clamp(air / 18, 0, 1) * .55, .3); S(this.wind.f, 170 + c.gust * 17, .3);
      for (const q of sky.thunder.splice(0)) { if (q.r >= 7500) continue; const made = q.made ?? Thunder.order(q.r, q.side); q.made = made; Thunder.step(made); const { l, r } = made; if (q.at <= c.t && l && r) this.clap(q.r, l, r); else sky.thunder.push(q); }
    }
    clap(r, l, right) {
      const X = this.x, s = X.createBufferSource(), g = X.createGain(), b = X.createBuffer(2, l.length, Thunder.RATE); b.copyToChannel(l, 0); b.copyToChannel(right, 1);
      s.buffer = b; g.gain.value = LOUD * clamp(1.5 - r / 3600, .4, 1.4) * (1 - smooth(3500, 7500, r)); s.connect(g); g.connect(this.s.ways.far.in); s.start();
    }
  }
  /* The sun's shadows reach 42 m to each side. The sun stands low, so seen from it the ground is foreshortened, and less height covers the same distance along it: the shadows get finer without a bigger picture. */
  const shade = sun => { const s = sun.shadow, c = s.camera; c.left = -42; c.right = 42; c.bottom = -24; c.top = 28; c.near = 10; c.far = 330; s.bias = -0.0004; s.normalBias = 0.05; };
  /* keeps the shadows round p. They move by whole dots of their picture, or their edges would crawl while driving */
  const sx = new THREE.Vector3(), sy = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const follow = (sun, p, dir) => {
    const s = sun.shadow, c = s.camera, w = (c.right - c.left) / s.mapSize.x, h = (c.top - c.bottom) / s.mapSize.y; sx.crossVectors(UP, dir).normalize(); sy.crossVectors(dir, sx); const a = p.dot(sx), b = p.dot(sy);
    sun.target.position.copy(p).addScaledVector(sx, floor(a / w) * w - a).addScaledVector(sy, floor(b / h) * h - b); sun.position.copy(sun.target.position).addScaledVector(dir, 160);
  };
  const Sky = { ground, dome, rig, shade, follow, Voices };
  window.Sky = Sky;
})();
