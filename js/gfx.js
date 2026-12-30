// Renderer: HDR pipeline, storm sky, flood water with live ripples and planar reflections, bloom, light shafts, final grade.
import * as THREE from 'three';
import { V3, clamp, lerp } from './util.js';
import { Post } from './post.js';
import { Land, surfaceMaterial } from './land.js';

// Uniforms shared by every material, so one change to the weather reaches the whole scene.
export const G = {
  uTime: { value: 0 }, uSlow: { value: 0 }, uWet: { value: 1 }, uFlash: { value: 0 }, uFlashDir: { value: V3(0, .5, 1) }, uFlashCol: { value: new THREE.Color(.75, .85, 1.1) },
  uSunDir: { value: V3(0, .12, 1).normalize() }, uSunCol: { value: new THREE.Color(1, .6, .3) },
  uFogCol: { value: new THREE.Color(.2, .25, .28) }, uFogSun: { value: new THREE.Color(.9, .5, .25) }, uFog: { value: new THREE.Vector4(.004, .02, .0006, 5) },
  uAmb: { value: new THREE.Color(.3, .35, .4) },
  uKick: { value: new THREE.Color(0, 0, 0) }, tArmour: { value: null }, tWear: { value: null }, tGrunge: { value: null }, tMech: { value: null }, tHide: { value: null }, tCloud: { value: null }, tDrips: { value: null }, tFacade: { value: null }, tWater: { value: null }, tRings: { value: null }, tPuff: { value: null }, tAsph: { value: null }, tGround: { value: null }, tWall: { value: null }, tWallC: { value: null },
  uGlowC: { value: new THREE.Color(0, 0, 0) }, uPix: { value: .0014 },
  uFocus: { value: V3() }, uCut: { value: 0 }, uLow: { value: 0 },
  // ground shocks (x, z, moment, strength), blocks without power (x, z, moment, radius), air blasts (x, y, z, moment) and their size
  uQk: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector4(0, 0, -99, 0)) }, uDk: { value: [0, 1].map(() => new THREE.Vector4(0, 0, -99, 0)) }, uAir: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, -99)) }, uAirS: { value: V3() }
};
let qi = 0, di = 0, ai = 0;
export const quakeAt = (x, z, k) => { const Q = G.uQk.value, t = G.uTime.value; let s = Q[qi % 5]; for (const q of Q) { const a = q.w * Math.exp(-(t - q.z) * 2), b = s.w * Math.exp(-(t - s.z) * 2); if (a < b) s = q; } qi++; s.set(x, z, t, k); return s; };
export const darkAt = (x, z, r) => { G.uDk.value[di++ % 2].set(x, z, G.uTime.value, r); };
export const airAt = (p, k) => { const i = ai++ % 3; G.uAir.value[i].set(p.x, p.y, p.z, G.uTime.value); G.uAirS.value.setComponent(i, k); };
export const calm = () => { for (const q of G.uQk.value) q.set(0, 0, -99, 0); for (const q of G.uDk.value) q.set(0, 0, -99, 0); G.uAirS.value.set(0, 0, 0); };
// how far the ground under p has moved: a hard rattle that dies quickly inside a slow sway that doesn't; tall things swing further
export const QUAKE = `
uniform vec4 uQk[5];
vec4 quake(vec3 p){vec4 o=vec4(0.);for(int i=0;i<5;i++){float A=uQk[i].w;if(A<.02)continue;vec2 d=p.xz-uQk[i].xy;float r=length(d),t=uTime-uQk[i].z-r*.0042;if(t<0.||t>5.)continue;
 vec2 n=(d+.01)/(r+1.);float f=A*exp(-r*.0095),a=f*exp(-t*3.6)*min(t*26.,1.),b=f*exp(-t*1.25)*min(t*7.,1.),h=max(p.y,0.);
 float hi=sin(t*41.)+.6*sin(t*63.+r*.2),lo=sin(t*11.5-.4);o.xz+=n*(a*hi*(.16+h*.017)+b*lo*h*min(h,45.)*.00075)+vec2(-n.y,n.x)*a*sin(t*52.+1.)*(.08+h*.008);o.y+=a*abs(hi)*.3;o.w+=f*exp(-t*1.9)*min(t*20.,1.);}return o;}
`;

export const ATM = `
uniform float uTime,uWet,uFlash,uLow;uniform vec3 uSunDir,uSunCol,uFogCol,uFogSun,uAmb,uFlashDir,uFlashCol,uGlowC;uniform vec4 uFog;
vec3 fogIt(vec3 c,vec3 wp){vec3 d=wp-cameraPosition;float L=max(length(d),.01);vec3 rd=d/L;float k=uFog.y,a=(cameraPosition.y<0.?abs(rd.y):rd.y)*k;
 float fo=uFog.x*exp(-abs(cameraPosition.y)*k)*(abs(a)>1e-5?(1.-exp(-L*a))/a:L)+uFog.z*L;float T=exp(-fo);float s=pow(clamp(dot(rd,uSunDir)*.5+.5,0.,1.),uFog.w);
 return mix(mix(uFogCol,uFogSun,s)*(1.+uFlash*1.4),c,T);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;

// A softer, cheaper shadow lookup than the stock one, fading out at the edge of the lit area.
export function installShadowFilter(taps) {
  const src = THREE.ShaderChunk.shadowmap_pars_fragment;
  const a = src.indexOf('float getShadow('), b = src.indexOf('vec2 cubeToUV(');
  const off = taps > 2 ? ['-.94,-.34', '.34,-.94', '.94,.34', '-.34,.94'] : ['-.6,-.4', '.6,.4'];
  const fn = `
  float shTap(sampler2D m,vec2 uv,float z,vec2 sz){vec2 t=uv*sz-.5,f=fract(t),s=1./sz,b=(floor(t)+.5)*s;
   return mix(mix(texture2DCompare(m,b,z),texture2DCompare(m,b+vec2(s.x,0.),z),f.x),mix(texture2DCompare(m,b+vec2(0.,s.y),z),texture2DCompare(m,b+s,z),f.x),f.y);}
  float getShadow(sampler2D shadowMap,vec2 shadowMapSize,float shadowIntensity,float shadowBias,float shadowRadius,vec4 shadowCoord){
   shadowCoord.xyz/=shadowCoord.w;shadowCoord.z+=shadowBias;vec2 e=abs(shadowCoord.xy-.5);float m=max(e.x,e.y);if(m>.5||shadowCoord.z>1.)return 1.;
   vec2 r=shadowRadius/shadowMapSize;float s=(${off.map(o => `shTap(shadowMap,shadowCoord.xy+vec2(${o})*r,shadowCoord.z,shadowMapSize)`).join('+')})/${off.length}.;
   return mix(1.,mix(s,1.,smoothstep(.44,.5,m)),shadowIntensity);}
  `;
  THREE.ShaderChunk.shadowmap_pars_fragment = src.slice(0, a) + fn + src.slice(b);
}

// Build a PBR material on three's standard one, swapping its surface inputs for ours and writing view depth into alpha for soft particles.
let patchId = 0;
export function patch(mat, o) {
  const id = o.key || ('p' + (patchId++));
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, o.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;varying float vDep;\n' + (o.vpars || ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (o.vnormal || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vbegin || ''))
      .replace('#include <project_vertex>', (o.vskinned || '') + '\n#include <project_vertex>\nvec4 wp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_;\n#endif\nwp_=modelMatrix*wp_;vWPos=wp_.xyz;vDep=-mvPosition.z;\n' + (o.vend || ''));
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;varying float vDep;\n' + ATM + (o.fpars || ''))
      .replace('#include <map_fragment>', 'float xRough=roughness,xMetal=metalness,xAO=1.;vec3 xEmis=emissive;\n' + (o.fmap || ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(xRough,.03,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(xMetal,0.,1.);')
      .replace('#include <normal_fragment_maps>', (o.fnormal || ''))
      .replace('#include <emissivemap_fragment>', (o.femis || '') + '\ntotalEmissiveRadiance=xEmis;')
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse*=xAO;{float nv_=saturate(dot(geometryNormal,geometryViewDir));reflectedLight.indirectSpecular*=clamp(pow(nv_+xAO,exp2(-16.*material.roughness-1.))-1.+xAO,0.,1.);}
        reflectedLight.directDiffuse*=mix(1.,xAO,.45);reflectedLight.directSpecular*=mix(1.,xAO,.7);{float gy_=inverseTransformDirection(geometryNormal,viewMatrix).y;reflectedLight.indirectDiffuse+=uGlowC*diffuseColor.rgb*(.62-.38*gy_)*exp(-max(vWPos.y,0.)*.021)*xAO;}` + (o.flight || ''))
      .replace('#include <opaque_fragment>', `if(any(isnan(outgoingLight))||any(isinf(outgoingLight)))outgoingLight=vec3(0.);outgoingLight=fogIt(outgoingLight${o.fogAdd || ''},vWPos);gl_FragColor=vec4(clamp(outgoingLight,vec3(0.),vec3(80.)),vDep);`)
      .replace('#include <fog_fragment>', '');
  };
  mat.customProgramCacheKey = () => id;
  return mat;
}
// a coarse stand-in that always throws the shadow, but is only painted when it is asked for
export function shade(o) { const g = o.geometry; o.castShadow = true; o.visible = true; o.userData.show = false; o.onBeforeShadow = () => { g.drawRange.count = Infinity; }; o.onBeforeRender = () => { g.drawRange.count = o.userData.show ? Infinity : 0; }; return o; }
// The far wall of a body, drawn last and only where nothing nearer was: should a joint gape or the camera come too close, there is darkness inside and never the city behind.
export function inside(o, geo, bind, gone, decl) {
  const m = new THREE.MeshBasicMaterial({ side: THREE.BackSide }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, { uGone: gone });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + decl[0] + 'varying vec3 vWPos;varying float vDep;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed-=normal*.3;').replace('#include <project_vertex>', `if(uGone[int(${decl[1]}+.5)]>.5)transformed=vec3(0.,-900.,0.);\n#include <project_vertex>\nvWPos=(modelMatrix*vec4(transformed,1.)).xyz;vDep=-mvPosition.z;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;varying float vDep;\n' + ATM).replace('#include <opaque_fragment>', 'gl_FragColor=vec4(clamp(fogIt(uAmb*.012,vWPos),vec3(0.),vec3(80.)),vDep);').replace('#include <fog_fragment>', '');
  }; m.customProgramCacheKey = () => 'inside' + decl[1];
  const x = new THREE.SkinnedMesh(geo, m); x.bind(...bind); x.frustumCulled = false; x.boundingSphere = o.boundingSphere; x.renderOrder = 5; return x;
}
// tangent frame from screen derivatives, for textures placed by projection instead of unwrapped UVs
export const TBN = `mat3 cot(vec3 N,vec3 p,vec2 uv){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 q=cross(b,N),r=cross(N,a);vec3 T=q*c.x+r*d.x,B=q*c.y+r*d.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return mat3(T*m,B*m,N);}`;

// where the relief is finer than the picture can show, its glint is spread out instead of flickering
export const SOFTEN = `{vec3 a_=dFdx(normal),b_=dFdy(normal);float r2_=roughnessFactor*roughnessFactor;roughnessFactor=sqrt(sqrt(min(1.,r2_*r2_+min(.5*(dot(a_,a_)+dot(b_,b_)),.16))));}`;

const QV = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

export const SKY_GLSL = `
uniform sampler2D tCloud;uniform vec3 uZen,uHor,uHorSun,uCLit,uCDark;uniform vec4 uCov;uniform float uEye;
float cl(vec2 p,float t){return texture2D(tCloud,p*.043+vec2(t,t*.3)).r*.56+texture2D(tCloud,p*.107+vec2(-t*.7,t)).b*.34+texture2D(tCloud,p*.33+vec2(t*2.,-t)).g*.17;}
vec3 skyCol(vec3 rd){
 float y=max(rd.y,0.),sd=max(dot(rd,uSunDir),0.),t=uTime*.0035;
 vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.62,y),.62));
 c+=uHorSun*(pow(sd,2.5)*.34*exp(-y*3.2)+pow(sd,28.)*.55+pow(sd,420.)*5.);
 float ang=t*1.6*uCov.w;mat2 ro=mat2(cos(ang),-sin(ang),sin(ang),cos(ang));
 vec2 p=ro*rd.xz/(y+.105);vec2 L=ro*normalize(uSunDir.xz+1e-4)*.55;
 float d=cl(p,t),d2=cl(p+L,t),cov=smoothstep(uCov.x,uCov.y,d);
 float li=clamp((d-d2)*2.9+.42,0.,1.);
 vec3 k=mix(uCDark,uCLit,li*li*1.25);k*=mix(1.,.5,smoothstep(.52,.86,d));k+=uHorSun*pow(sd,3.)*(.1+.75*li)*(1.-.55*smoothstep(.5,.85,d))*exp(-y*1.4);
 vec3 a=mix(c,k,cov*smoothstep(.0,.13,y));
 if(uEye>.01){ // inside the eye: a stadium of cloud around clear sky
  float az=atan(rd.x,rd.z)/6.283185,az_=fract(az);if(fwidth(az)>fwidth(az_)+.002)az=az_; // the join behind us must not show as a line
  float el=asin(clamp(rd.y,-1.,1.));vec2 q=vec2(az*6.+t*1.5,el*.95+.13);
  #define BIL(v) (texture2D(tCloud,(v)*.5).b*.60+texture2D(tCloud,(v)+vec2(.3,.1)).b*.33+texture2D(tCloud,(v)*3.).b*.15+texture2D(tCloud,(v)*vec2(8.,7.)).g*.05)
  float b=BIL(q),b2=BIL(q+vec2(.012,.055)),b3=BIL(q+vec2(.0,.17));
  float top=.30+.50*(b-.56)+.07*sin(az*12.56637+1.3)+.04*sin(az*31.41593);float w=smoothstep(top+.035,top-.03,el);
  float up=clamp(el/max(top,.05),0.,1.);float lit=clamp((b-b2)*2.1+(b-b3)*.95+(b-.56)*.7+.40,0.,1.);
  vec3 wl=mix(uCDark*1.5,uCLit,pow(clamp(lit*.95+.16*up,0.,1.),1.5));wl*=mix(.42,1.08,smoothstep(.0,.85,up));wl+=uHorSun*pow(sd,3.)*(.10+.32*lit)*up;
  vec3 blue=mix(uHor*1.05,uZen,smoothstep(.35,1.1,el));blue+=uHorSun*(pow(sd,8.)*.35+pow(sd,60.)*.6+pow(sd,900.)*14.);
  float ci=smoothstep(.52,.85,texture2D(tCloud,rd.xz/(y+.3)*.12+t).r);blue=mix(blue,uCLit*.9,ci*.35);
  a=mix(a,mix(blue,wl,w),uEye);}
 float fd=max(dot(rd,uFlashDir),0.);a+=uFlashCol*uFlash*(pow(fd,5.)*1.5+pow(fd,40.)*3.+.10)*(.35+1.1*smoothstep(.35,.8,d));
 return a;}
`;

export class Water {
  constructor(gfx) {
    this.g = gfx; const n = gfx.q.sim; this.n = n; this.size = 420;
    const mk = () => new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    this.a = mk(); this.b = mk(); this.drops = []; this.max = 16;
    this.simMat = new THREE.ShaderMaterial({
      vertexShader: QV, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: { t: { value: null }, px: { value: 1 / n }, uD: { value: Array.from({ length: this.max }, () => new THREE.Vector4()) }, uN: { value: 0 }, dt: { value: .016 }, S: { value: this.size } },
      fragmentShader: `varying vec2 vUv;uniform sampler2D t;uniform float px,dt,S;uniform int uN;uniform vec4 uD[16];
      void main(){vec4 c=texture2D(t,vUv);vec4 l=texture2D(t,vUv-vec2(px,0)),r=texture2D(t,vUv+vec2(px,0)),d=texture2D(t,vUv-vec2(0,px)),u=texture2D(t,vUv+vec2(0,px));
       float lap=(l.r+r.r+d.r+u.r)*.25-c.r;float v=c.g+lap*dt*62.;v*=exp(-dt*.85);float h=(c.r+v*dt*13.)*exp(-dt*.22);
       float f=mix(c.b,(l.b+r.b+d.b+u.b)*.25,.12)*exp(-dt*.42);f+=clamp(abs(lap)*.55-.02,0.,1.)*dt*5.;
       vec2 p=(vUv-.5)*S;for(int i=0;i<16;i++){if(i>=uN)break;vec4 q=uD[i];float e=length(p-q.xy)/max(q.z,.5);float g=exp(-e*e*1.6);v-=g*q.w*(1.-e*e*.9);f+=g*abs(q.w)*.34;}
       float ed=smoothstep(0.,.04,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));gl_FragColor=vec4(clamp(h*ed,-4.,4.),clamp(v*ed,-8.,8.),clamp(f,0.,1.6),1.);}`
    });
    this.u = {
      ...G, tRefl: { value: null }, tReFx: { value: null }, uFlood: { value: 1 }, uMurk: { value: new THREE.Color(1.6, 1.1, 1.15) }, uRM: { value: new THREE.Matrix4() }, tSim: { value: null }, uS: { value: this.size }, uPx: { value: 1 / n }, uDeep: { value: new THREE.Color(.01, .03, .035) }, uRain: { value: 1 },
      tSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uShS: { value: 1024 }, uHasSh: { value: 0 }, uRefl: { value: 1 }, uStreet: { value: 1 }, uChop: { value: 1 }, uSea: { value: new THREE.Vector4(0, 1, 0, 0) },
      uPL: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, -999, 0, 1)) }, uPC: { value: Array.from({ length: 3 }, () => new THREE.Color(0, 0, 0)) }, envMap: { value: null },
      tLand: { value: null }, tLandN: { value: null }, tLandC: { value: null }, uPad: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uPadT: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uPadN: { value: 0 }, uRoad: { value: -.56 }, uDry: { value: 0 }, uMir: { value: 1 }, uLevel: { value: 0 }, uSunK: { value: 1.5 }, uWv: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, -99, 0)) }
    };
    this.mat = surfaceMaterial(this.u, gfx.q); this.mesh = new THREE.Group(); this.flat = new Land(gfx, this, { level: 0, land: (x, z, o) => { o.h = -30; } }); this.lay(this.flat);
    this.acc = 0;
  }
  // which ground is under everything: a battlefield's own, or none (the dock floor is simply flooded)
  lay(land) { const L = land || this.flat; if (this.land === L) return; if (this.land) this.mesh.remove(this.land.group); this.land = L; this.mesh.add(L.group); L.bind(); }
  // press the surface at x,z: negative strength lifts it
  poke(x, z, r, s) { if (this.drops.length < 48) this.drops.push(x, z, r, s); }
  step(dt) {
    if (!this.g.q.sim) return;
    this.acc = Math.min(this.acc + dt, .05);
    while (this.acc > .0165) {
      this.acc -= .0166; const u = this.simMat.uniforms; let k = 0;
      while (this.drops.length && k < this.max) { u.uD.value[k++].fromArray(this.drops.splice(0, 4)); }
      u.uN.value = k; u.t.value = this.a.texture; u.dt.value = .0166; this.g.pass(this.simMat, this.b); const t = this.a; this.a = this.b; this.b = t;
    }
    this.u.tSim.value = this.a.texture;
  }
  clear() { for (const t of [this.a, this.b]) { this.g.r.setRenderTarget(t); this.g.r.setClearColor(0, 0); this.g.r.clear(); } this.g.r.setRenderTarget(null); this.drops.length = 0; this.u.tSim.value = this.a.texture; }
}

export class Gfx {
  constructor(canvas, q) { this.twins = new Set(); this.fxDepth = { value: null }; this.fxRes = { value: new THREE.Vector2(1, 1) }; this.dryFx = [];
    this.q = q;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false, preserveDrawingBuffer: !!q.keep });
    r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    installShadowFilter(q.taps);
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.fsScene = new THREE.Scene(); this.fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fsQuad.frustumCulled = false; this.fsScene.add(this.fsQuad);
    this.scene = new THREE.Scene(); this.fxScene = new THREE.Scene(); this.fxScene.matrixWorldAutoUpdate = true;
    this.cam = new THREE.PerspectiveCamera(50, 1, .5, 6000);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.radius = 1.6; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .32;
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -135; sc.right = sc.top = 135; sc.near = 10; sc.far = 760;
    this.scene.add(this.sun, this.sun.target); this.fill = new THREE.DirectionalLight(0xffffff, .8); this.scene.add(this.fill, this.fill.target);
    this.pl = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 260, 1.6); l.position.set(0, -500, 0); this.scene.add(l); return l; });
    this.skyU = { ...G, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uHorSun: { value: new THREE.Color() }, uCLit: { value: new THREE.Color() }, uCDark: { value: new THREE.Color() }, uCov: { value: new THREE.Vector4(.4, .62, 0, 1) }, uEye: { value: 0 } };
    this.skyMat = new THREE.ShaderMaterial({ uniforms: this.skyU, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vR;void main(){vR=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 vR;${ATM}${SKY_GLSL}void main(){vec3 rd=normalize(vR);vec3 c=skyCol(rd);float s=pow(clamp(dot(rd,uSunDir)*.5+.5,0.,1.),uFog.w);vec3 f=mix(uFogCol,uFogSun,s)*(1.+uFlash*1.4);c=mix(c,f,exp(-max(rd.y,0.)*14.)*.92);gl_FragColor=vec4(c,5200.);}` });
    this.sky = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), this.skyMat); this.sky.frustumCulled = false; this.sky.renderOrder = 20; this.scene.add(this.sky);
    this.water = new Water(this); this.scene.add(this.water.mesh);
    this.mcam = new THREE.PerspectiveCamera(); this.mcam.matrixAutoUpdate = true;
    this.shock = [0, 1, 2].map(() => ({ p: V3(), t: 9, life: 1, str: 0, size: 60 })); this.shockI = 0; this.heat = [0, 1].map(() => ({ p: V3(), t: 9, life: 1, r: 20, k: 0 }));
    this.punch = 0; this.aberr = 0; this.hurt = 0; this.roar = { p: V3(), k: 0 }; this.splat = 0; this.slow = 0;
    this.grade = { exp: 1, sat: 1, con: 1, lift: new THREE.Color(0, 0, 0), gain: new THREE.Color(1, 1, 1), bloom: .5, rays: .5, vig: .32 };
    // four soft taps and a touch of edge: colour is stretched, distance is not blended
    this.mUp = new THREE.ShaderMaterial({ vertexShader: QV, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: null }, s: { value: new THREE.Vector2(1, 1) }, i: { value: new THREE.Vector2(1, 1) } }, fragmentShader: `varying vec2 vUv;uniform sampler2D t;uniform vec2 s,i;void main(){vec2 p=vUv*s,c=clamp(p,vec2(.5),s-.5),q=(c)*i,f=fract(p-.5)-.5;vec3 a=textureLod(t,q,0.).rgb;vec2 o=i*.75;vec3 b=textureLod(t,clamp(c+vec2(.75,.25),vec2(.5),s-.5)*i,0.).rgb+textureLod(t,clamp(c+vec2(-.75,-.25),vec2(.5),s-.5)*i,0.).rgb+textureLod(t,clamp(c+vec2(-.25,.75),vec2(.5),s-.5)*i,0.).rgb+textureLod(t,clamp(c+vec2(.25,-.75),vec2(.5),s-.5)*i,0.).rgb;b*=.25;vec3 d=clamp(a-b,-.35*b,.35*b);gl_FragColor=vec4(max(a+d*.55,0.),texelFetch(t,ivec2(min(p,s-1.)),0).a);}` });
    this.post = new Post(this); this.scale = 1; this.res = 1; this.hideInMirror = [];
  }
  pass(mat, rt) { this.fsQuad.material = mat; this.r.setRenderTarget(rt); this.r.render(this.fsScene, this.fsCam); }
  resize(w, h, dpr) {
    this.cssW = w; this.cssH = h; this.dpr = dpr; const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)); if (W === this.W && H === this.H) return; this.W = W; this.H = H;
    this.r.setPixelRatio(1); this.r.setSize(W, H, false);
    for (const k of ['main', 'part', 'mir', 'mirFx']) this[k] && this[k].dispose();
    const hf = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(W, H, { ...hf, samples: this.q.msaa, depthBuffer: true, stencilBuffer: false });
    if (this.view) this.view.dispose(); this.view = new THREE.WebGLRenderTarget(W, H, { ...hf, depthBuffer: false });
    this.part = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { ...hf, depthBuffer: false });
    if (this.q.mirror) this.mir = new THREE.WebGLRenderTarget(Math.round(W * this.q.mirror), Math.round(H * this.q.mirror), { ...hf, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    if (this.mir) this.mirFx = new THREE.WebGLRenderTarget(Math.max(2, this.mir.width >> 1), Math.max(2, this.mir.height >> 1), { ...hf, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.fresh = 1; this.post.size(W, H);
    this.cam.aspect = W / H; this.cam.updateProjectionMatrix();
  }
  // hot air left over a fire: r how wide, k how fierce
  addHeat(p, r, life, k = 1) { const [a, b] = this.heat, h = a.k * (1 - a.t / a.life) < b.k * (1 - b.t / b.life) ? a : b; h.p.copy(p); h.t = 0; h.r = r; h.life = life; h.k = k; }
  addShock(p, size, str, life = .7) { airAt(p, clamp(str * 46, .15, 1.3)); const s = this.shock[this.shockI++ % 3]; s.p.copy(p); s.t = 0; s.life = life; s.str = str; s.size = size; }
  // storm environment baked into the reflection probe used by all metal
  bakeEnv(extra) {
    const p = this.pmrem || (this.pmrem = new THREE.PMREMGenerator(this.r)); const s = new THREE.Scene(); const sk = new THREE.Mesh(this.sky.geometry, this.skyMat); sk.frustumCulled = false; s.add(sk);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(900, 32), new THREE.MeshBasicMaterial({ color: G.uFogCol.value.clone().multiplyScalar(.55) })); fl.rotation.x = -Math.PI / 2; fl.position.y = -30; s.add(fl);
    if (extra) extra(s);
    const f = G.uFlash.value; G.uFlash.value = 0; const rt = p.fromScene(s, 0, .5, 3000); G.uFlash.value = f; if (this.envRT) this.envRT.dispose(); this.envRT = rt; this.scene.environment = rt.texture;
    s.traverse(o => { if (o.isMesh && o !== sk) { o.geometry.dispose(); o.material.dispose(); } });
  }
  mirror() {
    const c = this.cam, m = this.mcam, h = this.water.land.level; c.updateMatrixWorld(); const e = c.matrixWorld.elements;
    const f = V3(-e[8], -e[9], -e[10]), u = V3(e[4], e[5], e[6]), p = V3(e[12], e[13], e[14]);
    m.position.set(p.x, 2 * h - p.y, p.z); m.up.set(u.x, -u.y, u.z); m.lookAt(m.position.x + f.x, m.position.y - f.y, m.position.z + f.z); m.updateMatrixWorld(); m.matrixWorldInverse.copy(m.matrixWorld).invert();
    m.projectionMatrix.copy(c.projectionMatrix);
    // tilt the near plane onto the water so nothing under it shows
    const pl = new THREE.Plane(V3(0, 1, 0), -h + .05).applyMatrix4(m.matrixWorldInverse), v = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = m.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(v.x) + P[8]) / P[0], (Math.sign(v.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); v.multiplyScalar(2 / v.dot(q)); P[2] = v.x; P[6] = v.y; P[10] = v.z + 1 - .003; P[14] = v.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    this.water.u.uRM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(m.matrixWorldInverse);
    const w = this.water.mesh; w.visible = false; for (const o of this.hideInMirror) { o.userData.v = o.visible; o.visible = false; } G.uLow.value = 1;
    this.r.setRenderTarget(this.mir); this.r.clear(); this.r.render(this.scene, m); G.uLow.value = 0;
    { const F = this.fxScene, d0 = this.fxDepth.value, res = this.fxRes.value, rx = res.x, ry = res.y; this.fxDepth.value = this.mir.texture; res.set(this.mirFx.width, this.mirFx.height); for (const o of this.dryFx) { o.userData.v = o.visible; o.visible = false; } this.r.setRenderTarget(this.mirFx); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(F, m); for (const o of this.dryFx) o.visible = o.userData.v; this.fxDepth.value = d0; res.set(rx, ry); this.water.u.tReFx.value = this.mirFx.texture; } w.visible = true; for (const o of this.hideInMirror) o.visible = o.userData.v; this.water.u.tRefl.value = this.mir.texture;
  }
  render(dt) {
    const r = this.r, c = this.cam; r.info.reset(); c.updateMatrixWorld(); if (this.pre) this.pre(c); G.uPix.value = 2 * Math.tan(c.fov * Math.PI / 360) / (c.zoom || 1) / this.H;
    { const e = c.matrixWorld.elements; this.fill.position.set(e[8] * .55 + e[0] * .75, 1.05, e[10] * .55 + e[2] * .75).multiplyScalar(100).add(c.position); this.fill.target.position.copy(c.position); } // a soft light that always comes over the viewer's shoulder
    this.water.step(dt); this.water.land.step(dt); this.water.land.see(c);
    const sh = this.sun.shadow, lag = this.lag || 0, fr = this.fr = (this.fr || 0) + 1; if (this.q.shadow && (fr % 2 || !sh.map || this.fresh || this.warming)) r.shadowMap.needsUpdate = true; // shadows one frame, reflections the next: each is seen through something that moves far less than sixty times a second
    this.scene.updateMatrixWorld();
    const wu = this.water.u; for (let i = 0; i < 3; i++) { const l = this.pl[i]; wu.uPL.value[i].set(l.position.x, l.position.y, l.position.z, 1); wu.uPC.value[i].copy(l.color).multiplyScalar(l.intensity * .012); }
    // the first pass of a frame also draws the shadow map, so machines stand in with their coarse twin for both
    const mir = this.q.mirror && (this.fresh || this.warming || fr % (2 * Math.max(1, lag)) === 0) && (this.water.land.wetNow || this.warming); if (mir) { for (const t of this.twins) t.swap(true); this.mirror(); for (const t of this.twins) t.swap(false); } this.fresh = 0;
    if (sh.map) { wu.tSh.value = sh.map.texture; wu.uShM.value.copy(sh.matrix); wu.uShS.value = this.q.shadow; wu.uHasSh.value = 1; }
    // when the machine is short of breath the scene is drawn into a corner of the picture and laid out to full size afterwards. Nothing has to be made anew for that, so it can follow the load from one moment to the next
    const M = this.main, k = this.res || 1, w = Math.max(2, Math.round(this.W * k)), h = Math.max(2, Math.round(this.H * k)), sub = k < .985; M.viewport.set(0, 0, w, h); M.scissor.set(0, 0, w, h); M.scissorTest = sub; G.uPix.value *= this.H / h;
    r.setRenderTarget(M); r.clear(); r.render(this.scene, c); this.pic = M.texture; if (sub) { const u = this.mUp.uniforms; u.t.value = M.texture; u.s.value.set(w, h); u.i.value.set(1 / this.W, 1 / this.H); this.pass(this.mUp, this.view); this.pic = this.view.texture; }
    this.fxDepth.value = this.pic;
    r.setRenderTarget(this.part); r.setClearColor(0, 0); r.clear(); r.render(this.fxScene, c);
    this.post.run(dt); this.splat *= Math.exp(-dt * .75);
  }
}
