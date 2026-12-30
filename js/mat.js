// Painted steel, markings and glow: the materials the machines are finished in.
import * as THREE from 'three';
import { G, patch, TBN, SOFTEN } from './gfx.js';
import { V3 } from './util.js';

export const KEEP_A = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

const GONE_V = `uniform float uGone[12];`;
// every vertex rides on exactly one joint, so one matrix is fetched instead of four
const RIGID = s => s.replace('#include <skinbase_vertex>', '#ifdef USE_SKINNING\nmat4 boneMatX=getBoneMatrix(aB.w);\n#endif').replace('#include <skinnormal_vertex>', '#ifdef USE_SKINNING\nobjectNormal=mat3(boneMatX)*objectNormal;\n#endif').replace('#include <skinning_vertex>', '#ifdef USE_SKINNING\ntransformed=(boneMatX*vec4(transformed,1.)).xyz;\n#endif');
// stands in until a machine's own pictures are up: whole paint, flat plate
export const UNWORN = [[0, 0, 128, 255], [128, 128, 255, 255]].map(c => { const t = new THREE.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; return t; });
export function hullUniforms(o = {}, mats = []) {
  const A = [], B = []; for (let i = 0; i < 28; i++) { const m = mats[i] || [0, 0, 0, 0, 0, .5, 0, 0]; A.push(new THREE.Vector4(m[0], m[1], m[2], m[3])); B.push(new THREE.Vector4(m[4], m[5], m[6], m[7])); }
  return { tHW: { value: UNWORN[0] }, tHD: { value: UNWORN[1] }, uMA: { value: A }, uMB: { value: B }, uGone: { value: new Float32Array(12) }, uHit: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -999, 0, 1)) }, uHeat: { value: new Float32Array(8) }, uPower: { value: 1 }, uLampC: { value: new THREE.Color(o.lamp || '#ffd9a0') }, uPrimer: { value: new THREE.Color(o.primer || '#7a2a17') }, uCharge: { value: 0 }, uChargeC: { value: new THREE.Color(o.charge || '#9fd4ff') }, uSoot: { value: o.soot || 0 }, uJet: { value: .02 }, uHot: { value: new THREE.Vector4(0, -999, 0, 0) } };
}
// Kinds: 0 painted plate, 1 cast frame, 2 machined metal, 3 light, 4 windows, 5 hazard paint, 6 rubber, 7 tread plate, 8 composite shell, 9 carbon, 10 hex mesh.
// Two pictures of her own lie over all of it. tHW: R how far to the edge of the paint (over a half is bare), G burnt, B run-off (over a half rust, under it oil).
// tHD: RG which way the beaten plate faces, B how much light and clean rain gets in.
export function hullMaterial(u) { // both sides are drawn: where one looks behind a plate or into a joint there is dark steel, not the city behind her
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, metalness: 0, side: THREE.DoubleSide, shadowSide: THREE.BackSide });
  patch(m, {
    key: 'hull', uniforms: u,
    vpars: `attribute vec4 aA,aB;attribute vec2 aU;varying vec2 vU,vWu;varying vec4 vT,vS,vA;varying vec3 vRest,vON;uniform vec4 uMA[28],uMB[28];uniform float uJet;${GONE_V}`,
    vbegin: 'int mi_=int(aB.x+.5);vT=uMA[mi_];vS=uMB[mi_];if(abs(aB.y-9.)<.5)vS.w*=uJet;vA=aA;vWu=aU;vRest=position;vON=normal;vU=(aB.z<.5?position.zy:aB.z<1.5?position.xz:position.xy)+floor(aA.w*255.+.5)*vec2(.71,.43);',
    vskinned: 'if(uGone[int(aB.y+.5)]>.5)transformed=vec3(0.,-900.,0.);',
    fpars: `${TBN}varying vec2 vU,vWu;varying vec4 vT,vS,vA;varying vec3 vRest,vON;uniform sampler2D tArmour,tWear,tGrunge,tMech,tDrips,tHW,tHD;uniform vec4 uHit[8],uHot;uniform float uHeat[8],uPower,uCharge,uSoot;uniform vec3 uLampC,uPrimer,uChargeC,uKick;vec2 xN;vec3 xD;float xHaze,xBump,xCoat,xCoatR;
    vec3 bump(vec3 p,vec3 n,float h){vec3 a=dFdx(p),b=dFdy(p),r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}`,
    fmap: `
    if(!gl_FrontFacing){gl_FragColor=vec4(clamp(fogIt(uAmb*(.010+.03*vA.x)*(.5+vT.rgb*vT.rgb),vWPos),vec3(0.),vec3(80.)),vDep);return;}
    float kind=floor(vT.a+.5);xN=vec2(0.);xD=vec3(0.,0.,1.);xBump=0.;xCoat=0.;xCoatR=.2;vec3 base=vT.rgb*vT.rgb;float mt=vS.x,rg=vS.y,wear=vS.z,ao=vA.x,cv=vA.y,edge=vA.z,rnd=vA.w;xAO=mix(.1,1.,ao);float upF=vON.y,side=1.-abs(vON.y);
    if(uLow>.5&&(kind<2.5||kind>3.5)){diffuseColor.rgb=base*mix(.45,1.,xAO)*(kind<.5||kind>4.5?.66:1.);xMetal=mt;xRough=mix(rg,.3,uWet*.5);}
    else{
     // what the years did to this very spot
     vec4 W=texture2D(tHW,vWu),D=texture2D(tHD,vWu);float s=(W.r*255.-127.5)/127.5,burn=max(W.g*1.04-.04,0.),st=(W.b*255.-127.5)/127.5,rust=max(st-.05,0.)*1.05,oil=max(-st-.05,0.)*1.05,open_=D.b;
     if(kind>2.5&&kind<3.5){float q=.56+.14*sin(vRest.y*.16-uTime*2.2+vRest.z*.05),dead=smoothstep(.0,.35,s);xEmis=base*vS.w*uPower*q*(1.+uCharge*1.1*step(5.5,vS.w)*(.4+.6*pow(.5+.5*sin(vRest.y*.21-uTime*9.),3.)))*(1.-.97*dead)*(1.-.85*burn);diffuseColor.rgb=mix(base*.2,vec3(.012),dead);xRough=mix(.25,.6,dead);}
     else{
     bool haz=kind>4.5&&kind<5.5,comp=kind>7.5&&kind<8.5,coat=kind<.5||haz||comp;float far=length(vWPos-cameraPosition),near=smoothstep(520.,60.,far);xD=vec3((D.rg*255.-127.5)/127.5,0.);xD.z=sqrt(max(.04,1.-dot(xD.xy,xD.xy)));xAO=mix(.07,1.,open_);
     vec4 g1=texture2D(tGrunge,vU/23.+.31),w1=texture2D(tWear,vU/10.),w2=texture2D(tWear,vU/3.9+.37);float cav=1.,tone=.5,rub=clamp(1.+s,0.,1.);
     if(coat){vec4 p=texture2D(tArmour,vU/16.);xN=(p.rg*2.-1.)*near;cav=mix(1.,p.b,near);tone=p.a;}
     else if(kind<1.5){vec4 p=texture2D(tMech,vU/9.);xN=(p.rg*2.-1.)*.5*near;cav=mix(1.,p.b,.6*near);tone=p.a;}
     else if(kind>6.5&&kind<7.5){vec2 t=vU*1.35,i=floor(t),q=fract(t)-.5;q=mod(i.x+i.y,2.)<.5?vec2(q.x+q.y,q.x-q.y):vec2(q.x-q.y,q.x+q.y);float d=1.-smoothstep(.34,.5,length(q*vec2(1.,3.2)));xBump+=d*.05;base*=.8+.7*d;rg-=d*.12;}
     if(haz){float z=fract((vU.x+vU.y)/2.2);base=mix(vec3(.016,.016,.018),base,smoothstep(.48,.5,z)*(1.-smoothstep(.98,1.,z)));}
     // bare steel: dull and brown-black where it has been bare for years, bright where something lately dragged across it
     float fresh=smoothstep(.30,.78,w1.a*.42+g1.r*.46+edge*.22+w2.g*.25);vec3 steel=mix(vec3(.105,.101,.097),vec3(.40,.39,.375),fresh)*(.80+.40*w2.a);float bare=0.;
     if(coat){
      // the coat itself: no two plates left the paint shop the same, what faces the sky has bleached, and the shine has gone wherever anything rubbed
      base*=mix(.80,1.04,rnd)*mix(.92,1.06,tone)*mix(.66,1.04,smoothstep(.15,.75,g1.b))*(.90+.16*g1.g);float gy=dot(base,vec3(.3,.5,.2));base=mix(base,vec3(gy)*vec3(1.08,1.05,.99),.08+.10*g1.b+.20*max(upF,0.));rg+=(g1.b-.5)*.26+(w2.a-.5)*.12+.10;base/=1.+.52*max(gy-.12,0.);
      float scuff=smoothstep(.30,.95,w1.g*.9+rub*.42+(g1.r-.5)*.5)*near;base=mix(base,base*1.28+.018,scuff*.45);rg+=scuff*.20;
      // it lets go in flakes: a rim of primer, then steel. The picture says where; the grain of the paint says exactly how
      float f=s+((w1.r-.5)*1.25+(w2.r-.5)*.55)*mix(.50,.24,smoothstep(-.1,.7,s)),aa=fwidth(f)*.7+.012,chip=smoothstep(-aa,aa,f),prim=smoothstep(-.09-aa,-.09+aa,f+(g1.r-.5)*.20);bare=chip;
      base=mix(base,uPrimer*uPrimer*(.75+.9*w2.a),prim*(1.-chip));rg=mix(rg,.78,prim*(1.-chip));base=mix(base,steel,chip);mt=mix(mt,.96,chip);rg=mix(rg,.44+.26*w2.a-.15*fresh+.10*(g1.b-.5),chip);xBump-=(prim*.005+chip*.007)*near;xN*=1.-.75*chip;cav=mix(cav,1.,chip*.6);xCoat=(1.-prim)*(1.-.62*scuff)*(.55+.45*smoothstep(.75,.30,g1.b));xCoatR=.15+.22*g1.b+.20*scuff;}
     else if(kind<2.5||(kind>6.5&&kind<7.5)){ // frame, joints, machined parts: tarnished, rubbed bright where they work
      bare=smoothstep(-.30,.25,s+(w1.r-.5)*.62);base*=.92+.58*w1.a;base=mix(base,steel*(1.15+.3*(w2.g-.4)),bare*.72);mt=max(mt,.9*bare);rg+=(w1.a-.5)*.22+(w2.a-.5)*.14+.08-.10*bare;if(kind>1.5&&kind<2.5)rg+=.03*sin(vU.y*46.+w1.a*3.);float gz=smoothstep(.52,.74,g1.b*.6+w1.r*.42)*(1.-bare);base*=1.-.5*gz;rg=mix(rg,.62,gz*.7);}
     // carbon: a twill that turns its light from one thread to the next, scuffed grey where it has been hit
     else if(kind>8.5&&kind<9.5){vec2 t=vU*vec2(2.6),i=floor(t),q=fract(t)-.5;float z=mod(i.x+i.y,4.)<2.?1.:0.;float fine=smoothstep(260.,40.,far);xN=mix(vec2(0.,-q.y),vec2(-q.x,0.),z)*.55*fine;base*=mix(1.,.72+.56*z,fine)*(1.05+.75*w1.a);rg+=(z-.5)*.12*fine+(w2.a-.5)*.1+.06;cav=mix(1.,1.-.5*smoothstep(.40,.5,max(abs(q.x),abs(q.y))),fine);float sc=smoothstep(.22,.66,rub+(w1.g-.5)*.5+(g1.r-.5)*.3);base=mix(base,vec3(.040,.038,.034)*(.6+.8*w2.a),.18+.20*g1.b+.42*sc);rg+=.05+.18*sc;xN*=1.-.5*sc;float fr=smoothstep(-.06,.22,s+(w1.r-.5)*.8+(w2.r-.5)*.3);base=mix(base,vec3(.082,.079,.074)*(.45+w2.a),fr);rg=mix(rg,.84,fr);xN*=1.-fr;xBump-=fr*.007*near;xCoat=.85*(1.-fr)*(1.-.6*sc);xCoatR=.16+.3*sc;}
     else if(kind>9.5){vec2 r=vec2(1.,1.732),t=vU*1.15,a=mod(t,r)-r*.5,b=mod(t-r*.5,r)-r*.5,g=dot(a,a)<dot(b,b)?a:b;g=abs(g);float d=max(dot(g,vec2(.5,.866)),g.x),o=1.-smoothstep(.36,.42,d);base=mix(base*2.2,base*.12,o);rg=mix(rg,.8,o);cav=1.-.8*o;xEmis+=uChargeC*(.05+uCharge*.9)*o*(.4+.6*w2.a)*uPower;}
     else if(kind>5.5&&kind<6.5){ // rubber: greyed by the weather, scuffed pale on every fold, and where it is torn the steel braid shows
      base=mix(base,vec3(.030,.0275,.024),.35+.5*g1.b)*(.80+.72*w1.a);float sc=smoothstep(.26,.74,rub+(w1.g-.5)*.55+(w2.r-.5)*.3);base=mix(base,vec3(.060,.056,.050)*(.6+.75*w2.a),sc*.62);rg+=(w1.a-.5)*.2+.08+.10*sc;xBump+=(w2.r-.5)*.016*near;
      float tf=s+(w1.r-.5)*.55+(w2.r-.5)*.25,torn=smoothstep(-.03,.05,tf),lip=smoothstep(-.34,-.03,tf)*(1.-torn);base=mix(base,vec3(.070,.064,.056),lip*.5);xBump+=lip*.05*near;
      if(torn>.001){vec2 b=vec2(vU.x+vU.y,vU.x-vU.y)*1.7,c=fract(b)-.5;float o=mod(floor(b.x)+floor(b.y),2.),h=o<.5?1.-4.*c.x*c.x:1.-4.*c.y*c.y;h=mix(.6,h,smoothstep(300.,60.,far));xBump+=torn*(h*.05-.06)*near;base=mix(base,steel*(.10+.80*h*h),torn);mt=mix(mt,.92,torn*smoothstep(.1,.5,h));rg=mix(rg,.46,torn);bare=torn*.8;}}
     // rust sits thick where the steel is bare and stains whatever it runs down over
     {float k=smoothstep(.06,.80,rust+(w1.a-.5)*.42*step(.02,rust)),thick=k*mix(.40,.92,bare);vec3 rc=mix(vec3(.052,.026,.014),vec3(.165,.070,.028),clamp(w1.a*.7+g1.b*.55-.1,0.,1.));base*=mix(vec3(1.),vec3(.62,.46,.35),k*.8);base=mix(base,rc,thick*.86);mt*=1.-.92*thick;rg=mix(rg,.90,thick*.9);xBump+=thick*bare*(w1.a-.5)*.03*near;}
     // steel that has been hot keeps the colours of it, straw to violet to blue, and then the soot takes over
     {float t=burn*(.8+.4*g1.b);base*=mix(vec3(1.),mix(vec3(1.02,.82,.56),vec3(.56,.54,.74),smoothstep(.12,.34,t)),bare*smoothstep(.03,.12,t)*(1.-smoothstep(.35,.6,t))*.62);float k=smoothstep(.10,.78,t+(g1.r-.5)*.34*t);base=mix(base,vec3(.0125,.0115,.0108)*(.7+.7*w1.a),k*.94);rg=mix(rg,.93,k*.9);mt*=1.-.94*k;}
     // oil out of the joints
     base*=1.-.70*oil;base=mix(base,vec3(.014,.011,.008),oil*.45);rg=mix(rg,.13,oil*.8);
     // dirt settles wherever nothing scours it out
     float dirt=clamp((1.-smoothstep(.12,.86,open_))*(.55+.75*g1.b)+(1.-cav)*.62,0.,1.);base=mix(base,vec3(.020,.0175,.0145),dirt*.84);rg=mix(rg,.82,dirt*.6);mt*=1.-dirt*.6;xCoat*=(1.-dirt)*(1.-.8*burn);
     float dust=smoothstep(.55,1.,upF)*smoothstep(.35,.75,g1.b+.2*w1.a)*(1.-bare*.5);base=mix(base,vec3(.115,.102,.084),dust*.26);
     float soot=uSoot*smoothstep(.4,.75,g1.b*.8+g1.g*.35)*smoothstep(20.,70.,vRest.y);base*=1.-.6*soot;
     float tide=smoothstep(12.,2.5,vRest.y+(g1.r-.5)*9.);base=mix(base,vec3(.040,.036,.026)*(.55+g1.b),tide*.72);rg=mix(rg,.7,tide*.5);mt*=1.-tide*.6;
     // blows taken in this fight: a graze. A film of soot and three shallow scores that glow for a moment, then cool to bright steel
     for(int i=0;i<8;i++){vec4 h=uHit[i];vec3 dv=vRest-h.xyz;float d0=length(dv)/h.w;if(d0<1.25){
      float n=w1.r-.5,dw=d0+(g1.b-.5)*.4,z=smoothstep(1.,.2,dw+n*.8),an=float(i)*1.9+.6;vec3 t1=normalize(cross(vON,vec3(.02,1.,.03))),t2=cross(vON,t1);vec2 q=vec2(dot(dv,t1),dot(dv,t2));q=vec2(q.x*cos(an)+q.y*sin(an),q.y*cos(an)-q.x*sin(an));q.y+=sin(q.x*.7+float(i))*.22+n*.5;
      float sp=h.w*.30,gd=abs(q.y-sp*clamp(floor(q.y/sp+.5),-1.,1.)),len=smoothstep(h.w*.92,h.w*.30,abs(q.x)),wd=mix(.04,.21,len),cl=smoothstep(wd,wd*.35,gd)*step(.02,len),lip=smoothstep(wd+.20,wd,gd)*len;
      xBump-=smoothstep(1.,.0,d0)*.28;xBump+=(lip*.05-cl*.12)*smoothstep(300.,40.,far);base=mix(base,base*.4+vec3(.007),z*.46);base=mix(base,uPrimer*uPrimer*.8,lip*(1.-cl)*.5);base=mix(base,mix(vec3(.06,.055,.05),vec3(.56,.53,.50),smoothstep(.2,.9,gd/wd+n)),cl);mt=mix(mt*(1.-.3*z),.96,cl);rg=mix(mix(rg,.62,z*.5),.30,cl);xN*=1.-.6*max(cl,z*.3);
      float ht=uHeat[i]*uHeat[i];xEmis+=mix(vec3(2.2,.62,.12),vec3(3.6,1.5,.4),ht)*ht*(cl*(.55+.7*w2.a)+lip*.10+.22*smoothstep(.30,-.15,dw+n*.9));}}
     if(uHot.w>0.){float d=length(vRest-uHot.xyz)/14.;xEmis+=vec3(2.4,.5,.07)*uHot.w*smoothstep(1.,.1,d)*(.35+cv*.5)*(.5+w1.a);}
     // rain: a dark film, pools on what lies flat, droplets and runs on what stands
     float w=uWet*(1.-tide*.3)*smoothstep(.05,.5,open_);base*=mix(1.,.68,w*(1.-mt*.6));float pool=smoothstep(.38,.66,g1.b+upF*.24);rg=mix(rg,mix(rg*mix(.56,.80,bare),mix(.09,.30,bare),pool*.8),w*.84);
     if(uWet>.02){vec4 d1=texture2D(tDrips,vU/4.4+vec2(0.,uTime*.07)),d2=texture2D(tDrips,vU/2.7+vec2(.37,uTime*.045));vec2 dn=((d1.rg-.5)*d1.b+(d2.rg-.5)*d2.b)*.32*w*(.3+side*.7);xN=xN*(1.-.2*w)+dn*near*(1.-.65*bare);rg=mix(rg,.06,clamp(d1.b+d2.b,0.,1.)*w*mix(.7,.22,bare));}
     if(kind>3.5&&kind<4.5){vec2 c=floor(vU/vec2(1.1,3.));float on=step(.25,h12(c+3.));base=vec3(.012,.016,.02);rg=.08;mt=0.;xN*=.3;xEmis+=vec3(1.,.6,.28)*(.25+.9*on*h12(c))*(.6+.4*smoothstep(0.,.5,fract(vU.y/3.)))*uPower*1.3;}
     rg=mix(rg,xCoatR,xCoat*.66);rg=max(rg,smoothstep(60.,420.,far)*.4);diffuseColor.rgb=base;xMetal=mt;xRough=rg;
     // winding up: power runs through the frame and leaks out between the plates
     if(uCharge>.01){float pu=.10+.90*pow(.5+.5*sin(vRest.y*.21+vRest.x*.05-uTime*9.+g1.b*4.),4.);float se=coat?smoothstep(.34,.12,cv)*.5+(1.-cav)*.10*g1.g:kind<2.5?smoothstep(.55,.12,cv)*w1.a*.30:0.;xEmis+=uChargeC*uCharge*pu*se*1.7*smoothstep(6.,38.,vRest.y);}
        }}`,
    fnormal: 'if(uLow<.5){if(xD.z<.9999)normal=normalize(cot(normal,-vViewPosition,vWu)*xD);if(dot(xN,xN)>1e-5)normal=normalize(cot(normal,-vViewPosition,vU)*vec3(xN,1.));normal=bump(-vViewPosition,normal,xBump);}' + SOFTEN,
    // a soft light over the viewer's shoulder, for the machines alone: the player mostly sees their backs
    flight: '{IncidentLight kl;kl.direction=normalize(geometryViewDir+vec3(-.45,.8,0.));kl.color=uKick*mix(.25,1.,xAO);kl.visible=true;RE_Direct(kl,geometryPosition,normal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}xHaze=pow(1.-saturate(dot(nonPerturbedNormal,geometryViewDir)),2.6)*smoothstep(-.5,.85,inverseTransformDirection(nonPerturbedNormal,viewMatrix).y)*uWet;',
    fogAdd: '+(uAmb*1.5+uFlashCol*uFlash*.7+uSunCol*.05)*xHaze*.26'
  });
  const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.vertexShader = RIGID(s.vertexShader); }; return m;
}
export function goneDepth(u) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.uGone = u.uGone; s.vertexShader = RIGID(s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aB;' + GONE_V).replace('#include <project_vertex>', 'if(uGone[int(aB.y+.5)]>.5)transformed=vec3(0.,-900.,0.);\n#include <project_vertex>')); }; m.customProgramCacheKey = () => 'gone'; return m; }

export function decalMaterial(tex, u) {
  const m = new THREE.MeshStandardMaterial({ roughness: .6, metalness: 0, ...KEEP_A, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  patch(m, {
    key: 'decal', uniforms: { ...u, tDec: { value: tex } }, vpars: `attribute vec2 aU,aW,aP;attribute vec3 aC;attribute vec4 aB;varying vec2 vU,vR2,vWu;varying vec3 vC;varying float vWr;${GONE_V}`, vbegin: 'vU=aU;vWu=aP;vC=aC;vWr=aW.x;vR2=position.xy+position.zz*.7;', vskinned: 'if(uGone[int(aW.y+.5)]>.5)transformed=vec3(0.,-900.,0.);',
    fpars: TBN + 'varying vec2 vU,vR2,vWu;varying vec3 vC;varying float vWr;uniform sampler2D tDec,tGrunge,tWear,tHW,tHD;vec3 xD;', fmap: `vec4 d=texture2D(tDec,vU),g=texture2D(tGrunge,vR2/9.),w1=texture2D(tWear,vR2/6.),W=texture2D(tHW,vWu),D=texture2D(tHD,vWu);float s=(W.r*255.-127.5)/127.5,k=smoothstep(.08,.7,W.g);xD=vec3((D.rg*255.-127.5)/127.5,0.);xD.z=sqrt(max(.04,1.-dot(xD.xy,xD.xy)));xAO=mix(.07,1.,D.b);
     float a=d.a*(1.-smoothstep(mix(.98,.56,vWr),mix(1.02,.62,vWr),g.r*.8+g.b*.25))*(1.-smoothstep(-.36,-.20,s+(w1.r-.5)*.9))*(1.-.85*k)*(.72+.22*g.b);if(a<.02)discard;float ru=max((W.b*255.-127.5)/127.5-.05,0.);diffuseColor=vec4(mix(d.rgb*vC*mix(.7,1.,g.b),vec3(.10,.045,.018),ru*.6)*mix(1.,.75,uWet),a);xRough=mix(.7,.26,uWet);`,
    fnormal: 'if(xD.z<.9999)normal=normalize(cot(normal,-vViewPosition,vWu)*xD);'
  });
  const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.vertexShader = RIGID(s.vertexShader); s.fragmentShader = s.fragmentShader.replace('gl_FragColor=vec4(clamp(outgoingLight,vec3(0.),vec3(80.)),vDep);', 'gl_FragColor=vec4(clamp(outgoingLight,vec3(0.),vec3(80.)),diffuseColor.a);'); };
  return m;
}

// One sheet of stencils and signs, drawn once. Cells are looked up by name.
export function decalSheet() {
  const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d'), cells = {}; let X = 0, Y = 0, row = 0;
  const cell = (name, w, h, draw) => { if (X + w > 2048) { X = 0; Y += row + 6; row = 0; } x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.translate(X, Y); draw(w, h); x.restore(); cells[name] = [(X + 1) / 2048, 1 - (Y + h - 1) / 2048, (X + w - 1) / 2048, 1 - (Y + 1) / 2048]; X += w + 6; row = Math.max(row, h); };
  const F = s => `${s}px "Big Shoulders Stencil","Big Shoulders Stencil Display","Stardos Stencil","Arial Narrow",Impact,sans-serif`;
  const text = (name, t, w, h, col = '#fff', wt = 900, k = .86) => cell(name, w, h, () => { x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = h * k * 1.12; x.font = wt + ' ' + F(s); const m = x.measureText(t).width; if (m > w * .94) { s *= w * .94 / m; x.font = wt + ' ' + F(s); } x.fillText(t, w / 2, h * .54); });
  text('n9', '9', 210, 300); text('n3', '3', 210, 300); text('n4', '4', 210, 300); text('n7', '7', 210, 300); text('n2', '2', 210, 300); text('n1', '1', 160, 300);
  text('halcyon', 'HALCYON', 760, 150); text('bessemer', 'BESSEMER', 820, 150); text('stevedore', 'STEVEDORE', 860, 150);
  text('yard', 'KETTLE POINT YARD', 760, 90); text('clear', 'KEEP CLEAR', 420, 84); text('nostep', 'NO STEP', 300, 74); text('danger', 'DANGER', 330, 90); text('lift', 'LIFT HERE', 320, 70); text('hot', 'HOT SURFACE', 420, 74); text('ton', 'SWL 900 T', 360, 84); text('lv', 'LV 9', 330, 150); text('ib', 'IB 4', 330, 150); text('dk', 'DK 7', 330, 150);
  // draught marks: the depth numerals ships carry at the bow
  cell('draft', 130, 900, (w, h) => { x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 ' + F(74); for (let i = 0; i < 10; i++) { x.fillText(String(20 - i * 2), w * .42, h * (i + .5) / 10); x.fillRect(w * .78, h * (i + .5) / 10 - 4, w * .18, 8); } });
  cell('load', 220, 220, () => { x.strokeStyle = '#fff'; x.lineWidth = 15; x.beginPath(); x.arc(110, 110, 66, 0, 7); x.stroke(); x.fillStyle = '#fff'; x.fillRect(10, 102, 200, 16); });
  cell('tri', 200, 180, () => { x.fillStyle = '#f2c230'; x.beginPath(); x.moveTo(100, 6); x.lineTo(194, 172); x.lineTo(6, 172); x.closePath(); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.moveTo(100, 46); x.lineTo(160, 152); x.lineTo(40, 152); x.closePath(); x.fill(); x.fillStyle = '#f2c230'; x.beginPath(); x.moveTo(108, 66); x.lineTo(76, 116); x.lineTo(98, 116); x.lineTo(88, 146); x.lineTo(124, 100); x.lineTo(102, 100); x.closePath(); x.fill(); });
  cell('arrow', 160, 200, () => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(80, 10); x.lineTo(150, 90); x.lineTo(105, 90); x.lineTo(105, 190); x.lineTo(55, 190); x.lineTo(55, 90); x.lineTo(10, 90); x.closePath(); x.fill(); });
  cell('hook', 220, 260, () => { x.strokeStyle = '#fff'; x.lineWidth = 26; x.lineCap = 'round'; x.beginPath(); x.moveTo(110, 20); x.lineTo(110, 110); x.arc(110, 165, 58, -1.3, 2.9); x.stroke(); });
  cell('bird', 300, 220, () => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(10, 60); x.quadraticCurveTo(95, 52, 140, 96); x.quadraticCurveTo(180, 20, 292, 14); x.quadraticCurveTo(232, 60, 206, 118); x.quadraticCurveTo(196, 168, 120, 206); x.quadraticCurveTo(132, 160, 110, 128); x.quadraticCurveTo(80, 92, 10, 60); x.fill(); });
  cell('ice', 240, 240, () => { x.strokeStyle = '#fff'; x.lineWidth = 16; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { x.save(); x.translate(120, 120); x.rotate(i * Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -104); x.moveTo(0, -60); x.lineTo(28, -88); x.moveTo(0, -60); x.lineTo(-28, -88); x.stroke(); x.restore(); } });
  cell('bars', 420, 60, (w, h) => { x.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(i * 48 + 18, 0); x.lineTo(i * 48 + 44, 0); x.lineTo(i * 48 + 26, h); x.lineTo(i * 48, h); x.fill(); } });
  cell('band', 64, 64, (w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); });
  // tally of storms sent back to sea, painted beside the cab
  cell('tally', 360, 130, () => { x.strokeStyle = '#fff'; x.lineWidth = 9; for (let i = 0; i < 6; i++) { x.beginPath(); const cx = 32 + i * 58; for (let a = 0; a < 13; a += .3) { const r = 2 + a * 1.75; x.lineTo(cx + Math.cos(a) * r, 65 + Math.sin(a) * r); } x.stroke(); } x.lineWidth = 11; x.beginPath(); x.moveTo(4, 112); x.lineTo(300, 18); x.stroke(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return { tex: t, cells };
}
