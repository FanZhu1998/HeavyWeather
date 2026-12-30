// The visitors. The weather office names them the way it names storms: Agnes, Bertrand, Cordelia.
// Each was sculpted ahead of time, fold by fold and scale by scale; what the fine sculpt looked like is painted onto a lighter body.
import { shade, inside } from './gfx.js';
import * as THREE from 'three';
import { G, patch, TBN, SOFTEN } from './gfx.js';
import { makeBones } from './body.js';
import { V3 } from './util.js';

export function hideUniforms(c, tex = {}) {
  const C = h => ({ value: new THREE.Color(h) });
  return { tKN: { value: tex.n || null }, tKC: { value: tex.c || null }, tKM: { value: tex.m || null }, uGlow: C(c.glow), uBlood: C(c.blood), uFin: C(c.fin || c.band), uFinB: C(c.back), uChest: { value: V3(0, 48, 0) }, uGI: { value: 1 }, uRip: { value: [new THREE.Vector4(0, 0, 0, -9), new THREE.Vector4(0, 0, 0, -9)] }, uRipK: { value: new THREE.Vector2(0, 0) }, uTile: { value: 1 / 20 }, uGone: { value: new Float32Array(12) }, uHit: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -999, 0, 1)) }, uHeat: { value: new Float32Array(8) }, uBreath: { value: 0 }, uMud: { value: 0 } };
}
export function hideMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, metalness: 0 });
  // aM: how hard the surface is, thin membrane, eye, breakable group. The light copy that stands in the water carries a colour there instead.
  return patch(m, {
    key: 'hide', uniforms: u, vpars: 'attribute vec4 aM;attribute vec2 aU;varying vec4 vM;varying vec2 vUk;varying vec3 vRest,vRN;uniform float uGone[12],uBreath,uTime,uLow;uniform vec4 uRip[2];uniform vec2 uRipK;uniform vec3 uChest;', vbegin: 'vM=aM/255.;vUk=aU;vRest=position;vRN=normal;float hd_=uLow>.5?.4:max(vM.x,max(vM.y,vM.z));{vec3 q_=position-uChest;transformed+=normal*uBreath*(1.-hd_)*exp(-dot(q_,q_)*.0024)*.75;}', vskinned: 'if(uGone[int(aM.a+.5)]>.5)transformed=vec3(0.,-900.,0.);', vend: '{vec3 n_=inverseTransformDirection(transformedNormal,viewMatrix),o_=vec3(0.);float s_=1.-.75*hd_;for(int i=0;i<2;i++){float t=uTime-uRip[i].w,K=uRipK[i];if(K<.02||t<0.||t>1.4)continue;float d=distance(wp_.xyz,uRip[i].xyz);o_+=n_*(sin(d*.36-t*30.)*1.25*exp(-t*4.2)-1.9*exp(-d*d*.012)*exp(-t*9.))*K*exp(-d*.045);}if(dot(o_,o_)>1e-6){wp_.xyz+=o_*s_;vWPos=wp_.xyz;vec4 m_=viewMatrix*wp_;vDep=-m_.z;gl_Position=projectionMatrix*m_;}}',
    fpars: TBN + `varying vec4 vM;varying vec2 vUk;varying vec3 vRest,vRN;uniform sampler2D tKN,tKC,tKM,tGrunge,tDrips;uniform sampler2DArray tHide;uniform vec3 uGlow,uBlood,uFin,uFinB;uniform float uGI,uTile,uMud,uHeat[8];uniform vec4 uHit[8];vec3 xG,xK;float xHaze,xThin,xTr,xTk,xWr;
    vec4 tri(float L,vec3 p,vec3 w,vec3 a,vec3 b,out vec3 g){g=vec3(0.);vec4 r=vec4(0.);
     if(w.x>.0){vec4 s=textureGrad(tHide,vec3(p.zy,L),a.zy,b.zy);g+=w.x*vec3(0.,s.gr*2.-1.);r+=w.x*s;}if(w.y>.0){vec4 s=textureGrad(tHide,vec3(p.xz,L),a.xz,b.xz);vec2 n=s.rg*2.-1.;g+=w.y*vec3(n.x,0.,n.y);r+=w.y*s;}if(w.z>.0){vec4 s=textureGrad(tHide,vec3(p.xy,L),a.xy,b.xy);g+=w.z*vec3(s.rg*2.-1.,0.);r+=w.z*s;}return r;}`,
    fmap: `
    vec3 rn=normalize(vRN);xG=vec3(0.);xK=vec3(0.,0.,1.);xThin=0.;xTr=1.;xTk=0.;xWr=0.;
    if(uLow>.5){diffuseColor.rgb=vM.rgb*vM.rgb;xRough=.45;xAO=.8;}
    else if(vM.y>.1){ // sail and web: spines throw ribs across it, veins fork through it, and its edge is in rags
     float t=clamp((vM.y*255.-60.)/195.,0.,1.);vec4 c1=texture2D(tGrunge,(vRest.zy+vRest.x*vec2(.5,.3))*.047),c0=texture2D(tGrunge,vRest.zy*.019+.3);float ray=.5+.5*sin(vRest.y*2.1+vRest.z*1.3+c0.r*7.),vn=smoothstep(.045,.0,abs(texture2D(tGrunge,vRest.zy*.061+.2).r-.5))+.6*smoothstep(.05,.0,abs(texture2D(tGrunge,vRest.zy*.15).b-.5));
     diffuseColor.rgb=max(mix(uFinB,uFin,.25+.6*t)*mix(.35,1.05,ray)*mix(.5,1.2,c1.b)*(1.-.45*min(vn,1.)),0.);xTr=mix(1.1,.42,t)*mix(.25,1.05,ray*ray)*mix(.4,1.3,c1.r)*(1.-.62*min(vn,1.));xThin=1.;xEmis=uGlow*uGI*(.004+.10*pow(t,6.)+.05*min(vn,1.)*t)*(uGI>1.3?1.6:1.);if(t>.72&&c1.r+(t-.72)*1.7>.80)discard;xRough=.34;xAO=.8;xMetal=0.;}
    else{
     vec4 kn=texture2D(tKN,vUk),km=texture2D(tKM,vUk);vec3 base=texture2D(tKC,vUk).rgb;xK=vec3((kn.rg*255.-127.5)/127.5,0.);xK.z=sqrt(max(.04,1.-dot(xK.xy,xK.xy)));xAO=kn.b;float rg=km.g,gl=max(km.r-.05,0.)*1.05,eye=step(.5,vM.z),far=length(vWPos-cameraPosition),near=smoothstep(230.,70.,far)*(1.-eye);xTk=km.b;
     vec4 c1=texture2D(tGrunge,(vRest.zy+vRest.x*vec2(.5,.3))*.047);
     // from close by: scales, cracked plate, horn or wet flesh, laid on from the two sides it faces most
     if(near>.01){vec3 w=pow(abs(rn),vec3(6.));w=max(w/(w.x+w.y+w.z)-.09,0.);w/=(w.x+w.y+w.z);float hd=vM.x+(c1.r-.5)*.12*step(vM.x,.9),L=km.b>.62?3.:hd<.2?0.:hd<.6?1.:2.;vec3 g,p=vRest*uTile*(L<.5?.85:L<1.5?.40:L<2.5?.55:.8);vec4 s=tri(L,p,w,dFdx(p),dFdy(p),g);float k=near*(1.-.55*step(.9,vM.x));xG=g*k;base*=mix(1.,mix(.40,1.14,s.b),k);rg+=(.56-s.a)*.42*k;xAO*=mix(1.,.55+.45*s.b,k);}
     // rain finds its way down every flank
     {float sd=1.-abs(rn.y),k=uWet*sd*smoothstep(170.,60.,far)*(1.-eye);if(k>.02){vec2 q=vec2(abs(rn.x)>abs(rn.z)?vRest.z:vRest.x,vRest.y);vec4 dr=texture2D(tDrips,q/7.+vec2(c1.r*.2,uTime*.075));xWr=smoothstep(.35,.9,dr.b)*k;xK.xy+=(dr.rg-.5)*xWr*.22;}rg=mix(rg,rg*.76,uWet*.8*(1.-.75*smoothstep(.5,.72,rg)));rg=mix(rg,.17,xWr*.35);base*=mix(1.,.80,uWet*(1.-eye));}
     // wounds: hide split open, wet inside, still hot for a while
     for(int i=0;i<8;i++){vec4 h=uHit[i];float d=length(vRest-h.xyz)/h.w+(c1.r-.5)*1.15+(xAO-.6)*.5;if(d<1.){float s=smoothstep(1.,.25,d),in_=smoothstep(.62,.2,d);base=mix(base,mix(vec3(.018,.012,.012),vec3(.16,.022,.018)*(.5+c1.b),in_),s*.88);rg=mix(rg,.17,s);xTk=mix(xTk,.7,in_);xK.xy+=(c1.ga-.5)*in_*1.1;xEmis+=uBlood*(uHeat[i]*2.2+.16)*smoothstep(.42,-.05,d)*(1.15-xAO)*1.5;}}
     if(uMud>.001){float k=uMud*smoothstep(.30,.62,c1.g*.6+.4*rn.y+.35*(1.-xAO)+.12);base=mix(base,vec3(.050,.040,.031)*(.6+.8*c1.b),k);rg=mix(rg,.62,k*.8);}
     float beat=.62+.38*sin(uTime*2.1-(vRest.z*.15+vRest.y*.10));xEmis+=uGlow*gl*(eye>.5?(.01+.055*uGI*uGI*uGI):(.10+.9*max(uGI-.55,0.))*beat*2.);if(eye>.5)rg=.045;
     diffuseColor.rgb=max(base,0.);rg=max(rg,smoothstep(90.,460.,far)*.34);xRough=rg;xMetal=0.;}`,
    fnormal: `if(uLow<.5&&xThin<.5){normal=normalize(cot(normal,-vViewPosition,vUk)*xK);if(dot(xG,xG)>1e-6){vec3 R1=dFdx(vRest),R2=dFdy(vRest),P1=dFdx(-vViewPosition),P2=dFdy(-vViewPosition);float a=dot(R1,R1),b=dot(R1,R2),c=dot(R2,R2),dt=a*c-b*b,e=dot(xG,R1),f=dot(xG,R2);if(dt>1e-12){vec3 q=((c*e-b*f)*P1+(a*f-b*e)*P2)/dt;float ql=length(q);if(ql>0.&&ql<1e4)normal=normalize(normal+q*min(1.,1.6/ql));}}}`+SOFTEN,
    flight: `{vec3 vd=normalize(vWPos-cameraPosition),Nw=inverseTransformDirection(geometryNormal,viewMatrix);float rim=1.-saturate(dot(nonPerturbedNormal,geometryViewDir));xHaze=pow(rim,2.4)*smoothstep(-.5,.85,inverseTransformDirection(nonPerturbedNormal,viewMatrix).y)*uWet;
     if(xThin>.1)totalEmissiveRadiance+=uSunCol*mix(uFin,uGlow,.18)*pow(saturate(dot(vd,uSunDir)*.5+.5),4.)*.62*xTr;
     else{ // light soaks into skin and gum and comes out redder on the far side
      float back=pow(saturate(dot(vd,normalize(uSunDir+Nw*.25))),5.),soft=saturate((dot(Nw,uSunDir)+.35)/1.35)-saturate(dot(Nw,uSunDir));vec3 fl=mix(diffuseColor.rgb*vec3(1.25,.62,.45)+vec3(.012,.002,.001)*xTk,diffuseColor.rgb*.45,step(.98,vM.x));totalEmissiveRadiance+=uSunCol*fl*xTk*(back*.9+soft*.55)*xAO;
      totalEmissiveRadiance+=uSunCol*diffuseColor.rgb*pow(saturate(dot(vd,uSunDir)),6.)*rim*rim*1.2*xAO;}}`,
    fogAdd: '+(uAmb*1.5+uFlashCol*uFlash*.7+uSunCol*.05)*xHaze*.14'
  });
}

export class Monster {
  constructor(gfx, d) {
    const { rig, spec } = d; this.kind = 'kaiju'; this.rig = rig; this.spec = spec; this.group = new THREE.Group(); Object.assign(this, makeBones(rig, spec.over || {})); this.group.add(this.B.root); this.tex = d.tex; const u = this.u = hideUniforms(spec.pal, d.tex), mat = hideMaterial(u), I = new THREE.Matrix4(); u.uChest.value.set(...rig.chest);
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = s => { s.uniforms.uGone = u.uGone; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM;uniform float uGone[12];').replace('#include <project_vertex>', 'if(uGone[int(aM.a+.5)]>.5)transformed=vec3(0.,-900.,0.);\n#include <project_vertex>'); }; dm.customProgramCacheKey = () => 'gonek';
    const skin = g => { const o = new THREE.SkinnedMesh(g, mat); o.bind(this.skeleton, I); o.frustumCulled = false; o.boundingSphere = g.boundingSphere; o.receiveShadow = true; o.customDepthMaterial = dm; return o; }; this.geo = d.geo; this.mesh = skin(d.geo); this.low = skin(d.low); shade(this.low); this.gfx = gfx; gfx.twins.add(this); this.dark = inside(this.low, d.low, [this.skeleton, I], u.uGone, ['attribute vec4 aM;uniform float uGone[12];', 'aM.a']); this.group.add(this.mesh, this.low, this.dark);
    this.glows = d.glows.map(e => { const q = rig[this.names[e.bone]]; return { ...e, l: V3(e.p[0] - q[0], e.p[1] - q[1], e.p[2] - q[2]) }; }); this.anch = d.anchors; this.tris = d.n[1]; this.verts = d.n[0]; this.hitN = 0;
  }
  swap(low) { this.mesh.visible = this.dark.visible = !low; this.low.userData.show = low; }
  at(name, out = V3()) { const a = this.anch[name]; if (a) { const q = this.rig[this.names[a.bone]]; return out.set(a.p[0] - q[0], a.p[1] - q[1], a.p[2] - q[2]).applyMatrix4(this.list[a.bone].matrixWorld); } return (this.B[name] || this.B.chest).getWorldPosition(out); }
  mark(boneName, world, r = 6) { const i = this.names.indexOf(boneName), b = this.list[i], p = world.clone().applyMatrix4(b.matrixWorld.clone().invert()), q = this.rig[boneName]; this.u.uHit.value[this.hitN % 8].set(p.x + q[0], p.y + q[1], p.z + q[2], r); this.u.uHeat.value[this.hitN % 8] = 1; this.hitN++; }
  cool(dt) { const h = this.u.uHeat.value; for (let i = 0; i < 8; i++) h[i] *= Math.exp(-dt * .5); }
  reset() { this.u.uGone.value.fill(0); this.u.uHit.value.forEach(v => v.set(0, -999, 0, 1)); this.u.uHeat.value.fill(0); this.u.uGI.value = 1; this.u.uMud.value = 0; this.hitN = 0; }
  dispose() { this.gfx.twins.delete(this); this.mesh.material.dispose(); this.mesh.customDepthMaterial.dispose(); this.dark.material.dispose(); this.skeleton.dispose(); this.geo.dispose(); this.low.geometry.dispose(); if (this.tex) for (const k in this.tex) this.tex[k].dispose(); }
}
