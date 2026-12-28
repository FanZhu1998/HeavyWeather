// The one material every building is made of, whole or broken, and the boxes it is drawn on.
import * as THREE from 'three';
import { patch, TBN, QUAKE } from './gfx.js';
import { V3 } from './util.js';

export const FLOOR = 3.6;
export function facadeMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8, metalness: 0 });
  return patch(m, {
    key: 'facade' + (o.meshed ? 'M' : '') + (o.fade ? 'F' : ''), uniforms: o.table ? { tObj: { value: o.table } } : {},
    vpars: (o.meshed ? 'attribute vec4 aN;attribute float aO;uniform highp sampler2D tObj;vec4 q_;vec3 t_;vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}' : 'attribute vec4 iA,iB,iC;attribute vec2 iD;') + 'varying vec3 vL,vLN,vRd;varying vec4 vIA;varying vec3 vIB;varying vec3 vID;varying vec2 vQk;uniform float uTime,uCut;uniform vec4 uDk[2];' + QUAKE,
    vnormal: o.meshed ? '{int r=int(aO+.5);t_=texelFetch(tObj,ivec2(0,r),0).xyz;q_=texelFetch(tObj,ivec2(1,r),0);}objectNormal=rot(q_,aN.xyz);' : '',
    vbegin: o.meshed ? 'int r_=int(aO+.5);vec4 iA=texelFetch(tObj,ivec2(2,r_),0),iB=texelFetch(tObj,ivec2(3,r_),0),iC=texelFetch(tObj,ivec2(4,r_),0),iD=texelFetch(tObj,ivec2(5,r_),0);transformed=rot(q_,position)+t_;vL=position;{vec3 a=abs(aN.xyz);vLN=a.y>.62?vec3(0.,sign(aN.y),0.):a.x>a.z?vec3(sign(aN.x),0.,0.):vec3(0.,0.,sign(aN.z));}vIA=vec4(iA.xyz,aN.w>.5?31.:0.);vIB=vec3(iB.w,iC.w,iB.y);vID=vec3(iD.xy,position.y/max(iB.y,1.));'
      : 'vL=position*iB.xyz+iC.xyz;vLN=normal;vIA=iA;vIB=vec3(iB.w,iC.w,iB.y);vID=vec3(iD,position.y+.5);',
    vend: 'vec3 d_=wp_.xyz-cameraPosition;' + (o.meshed ? 'vRd=rot(vec4(-q_.xyz,q_.w),d_);' : 'vRd=vec3(dot(normalize(instanceMatrix[0].xyz),d_),dot(normalize(instanceMatrix[1].xyz),d_),dot(normalize(instanceMatrix[2].xyz),d_));') + '{vec4 k_=quake(wp_.xyz);if(k_.w>.002){wp_.xyz+=k_.xyz;vWPos=wp_.xyz;vec4 m_=viewMatrix*wp_;vDep=-m_.z;gl_Position=projectionMatrix*m_;}vQk=vec2(k_.w,0.);for(int i=0;i<2;i++){float t=uTime-uDk[i].z,r=distance(wp_.xz,uDk[i].xy),o=2.4+4.6*fract(iA.y*37.3);if(uDk[i].w>r&&t>r*.006&&t<o)vQk.y=max(vQk.y,t<o-.7?1.:step(.45,fract(sin(floor(t*15.)*7.7+iA.y*91.)*437.5)));}}' +
      // what is thinning out is drawn by a twin of this material: only that one ever throws pixels away, so everything else can hide what is behind it before it is painted
      (o.meshed ? '' : '{float th=max(iC.w<0.?1.:0.,uCut>.5&&distance(instanceMatrix[3].xyz,cameraPosition)<24.+.5*length(iB.xyz)?1.:0.);if(' + (o.fade ? 'th<.5' : 'th>.5') + ')gl_Position=vec4(2.,2.,2.,1.);}'),
    fpars: `${TBN}precision highp sampler2DArray;uniform sampler2DArray tFacade,tWall,tWallC;uniform sampler2D tGrunge,tCloud,tDrips;const float WS[8]=float[8](3.2,3.2,6.4,6.4,4.8,4.8,3.2,6.4);uniform vec3 uFocus;uniform float uCut;varying vec3 vL,vLN,vRd;varying vec4 vIA;varying vec3 vIB;varying vec3 vID;varying vec2 vQk;vec2 xN,xM;float xHaze;
    vec3 tint(float t){float i=floor(t*8.);if(i<1.)return vec3(.40,.385,.36);if(i<2.)return vec3(.30,.31,.33);if(i<3.)return vec3(.46,.40,.31);if(i<4.)return vec3(.33,.17,.12);if(i<5.)return vec3(.22,.26,.27);if(i<6.)return vec3(.50,.47,.43);if(i<7.)return vec3(.36,.25,.20);return vec3(.19,.22,.27);}
    vec3 lamp(float h){return h<.46?vec3(1.,.60,.29):h<.74?vec3(1.,.74,.47):h<.90?vec3(1.,.90,.75):vec3(.80,.92,1.);}
    // a room behind the glass: walls, a ceiling with its lights on, things standing about
    vec3 room(vec2 q,vec3 rd,vec2 dim,vec2 id,float lit,float off,vec3 lc,out float dep){vec3 r=normalize(rd);r.z=max(r.z,.02);float D=4.4+4.2*h12(id+9.);vec2 p=q*dim;float tx=((r.x>0.?dim.x:0.)-p.x)/(abs(r.x)<1e-4?1e-4:r.x),ty=((r.y>0.?dim.y:0.)-p.y)/(abs(r.y)<1e-4?1e-4:r.y),tz=D/r.z,t=min(tx,min(ty,tz));vec3 h=vec3(p,0.)+r*t;dep=t;
     float k=h12(id+4.);vec3 wc=mix(vec3(.55,.47,.38),vec3(.40,.44,.47),k);if(k>.86)wc=vec3(.42,.20,.17);vec3 c=wc,g=vec3(0.);vec3 lp=vec3(dim.x*.5,dim.y-.3,D*.45);
     if(t==ty){if(r.y>0.){c=vec3(.62);float pn=mix(1.-smoothstep(.10,.16,length(h.xz-lp.xz)),step(abs(h.x-lp.x),.62)*step(abs(fract(h.z/2.6)-.5),.24),off);g=lc*pn*5.;}else c=vec3(.20,.15,.11)*(.8+.4*step(.5,fract(h.x*2.3)));}
     else if(t==tz){float bx=floor(h.x*1.25),f=step(h.y,.75+1.5*h12(vec2(bx,id.x+id.y)));c=mix(c,c*vec3(.30,.27,.25),f);vec2 fr=abs(fract(h.xy*vec2(.7,.62)+k*7.)-.5);c=mix(c,vec3(.12,.15,.17)+.25*h12(floor(h.xy*vec2(.7,.62)+k*7.)+id),step(max(fr.x-.2,fr.y-.16),0.)*step(1.25,h.y)*step(.45,h12(id+15.)));}
     else c*=.86+.2*step(.9,fract(h.z*.8));
     // desks and the backs of chairs, half way in
     float tm=D*(.32+.3*h12(id+12.))/r.z;if(tm<t){vec3 m=vec3(p,0.)+r*tm;float o=step(m.y,.72+.42*step(.62,h12(vec2(floor(m.x*1.6),id.y+3.))))*step(.34,h12(vec2(floor(m.x*.9),id.x)));if(o>.5){c=vec3(.10,.085,.07);h=m;g=vec3(0.);}}
     float ld=length(h-lp),L=1./(1.+ld*ld*.26);return (c*lc*L*1.25+g*.5)*lit+c*.010;}`,
    fmap: `
    float dist=length(vWPos-cameraPosition);vec2 wq_=abs(vLN.x)>.5?vL.zy:vL.xy,wdx=dFdx(wq_),wdy=dFdy(wq_);
    ${o.fade ? '{float f=max(-vIB.y,0.);if(uCut>.5&&uLow<.5)f=max(f,smoothstep(22.,17.,dist));if(f>ign(gl_FragCoord.xy)*.98+.01)discard;}' : ''}
    int st=int(vIA.x+.5);float seed=vIA.y;vec3 an=abs(vLN);bool wall=an.y<.5;xN=vec2(0.);xM=vL.xz;float bit=vLN.x>.5?1.:vLN.x<-.5?2.:vLN.z>.5?4.:vLN.z<-.5?8.:16.;bool ext=mod(floor((vIA.w+.3)/bit),2.)>.5;vec3 base=tint(vIB.x);float rg=.86,sc=max(vIB.y,0.);
    vec4 g1=texture2D(tGrunge,(wall?vec2(vL.x+vL.z,vL.y):vL.xz)/27.+seed);
    if(st>5){base=st==6?tint(vIB.x)*.9:st==7?vec3(.085,.09,.095):vec3(.30,.075,.05);rg=st==6?.85:.55;xMetal=st==7?.6:0.;base*=mix(.6,1.2,g1.b);if(wall)xM=vec2(vL.x+vL.z,vL.y);
     // what stands and lies on a roof: laid felt with patches and flashing, painted helipads, air-handling units with turning fans, stair heads with a lamp over the door
     vec2 D=vID.xy;float ht=vIB.z,Y=vID.z*ht,sm=min(D.x,D.y),lg=max(D.x,D.y),k7=h12(vec2(seed*91.,7.));if(uLow<.5&&dist<330.){
      if(vLN.y>.5&&sm>7.&&ht<1.3){vec2 q=vL.xz,e=D*.5-abs(q);float ed=min(e.x,e.y)-.7;xMetal=0.;base=(k7<.45?vec3(.10,.105,.113):k7<.75?vec3(.19,.184,.17):vec3(.135,.118,.105))*mix(.7,1.15,g1.b);
       vec2 f=vec2(q.x/1.15,q.y/7.5+.5*floor(q.x/1.15));base*=.80+.38*h12(floor(f)+seed*13.);float jn=max(1.-smoothstep(.03,.08,abs(fract(f.x+.5)-.5)*1.15),1.-smoothstep(.03,.08,abs(fract(f.y+.5)-.5)*7.5));base*=1.-.5*jn;xN.x+=(fract(f.x+.5)-.5)*jn*3.;
       vec2 c=floor(q/5.3+seed*7.),t=(fract(q/5.3+seed*7.)-.5)*5.3;float pt=step(.74,h12(c+3.))*step(max(abs(t.x)-.5-1.2*h12(c+5.),abs(t.y)-.4-1.*h12(c+8.)),0.);base=mix(base,vec3(.05,.052,.056)*mix(.8,1.3,g1.a),pt*.85);
       if(sm>15.&&k7>.3){float r=length(q),ln=max(1.-smoothstep(.16,.24,abs(r-5.)),max(step(abs(abs(q.x)-1.35),.3)*step(abs(q.y),2.1),step(abs(q.x),1.35)*step(abs(q.y),.28)));base=mix(base,vec3(.62,.58,.40),ln*smoothstep(.15,.45,g1.a+.15));}
       base=mix(base,vec3(.30,.31,.32),smoothstep(.42,.36,ed)*step(0.,ed)*.8);base*=mix(.55,1.,smoothstep(-.2,2.2,ed+g1.r));float pud=smoothstep(.45,.6,texture2D(tCloud,q*.043+seed).r);rg=mix(.88,.05,pud*uWet);base*=mix(1.,.5,pud*uWet);}
      else if(st==7&&ht>1.&&ht<3.7&&lg<6.2&&sm>1.){float v=h12(D*vec2(7.3,3.1));base=(v<.5?vec3(.25,.26,.265):v<.8?vec3(.33,.31,.265):vec3(.17,.185,.19))*mix(.65,1.12,g1.b);xMetal=.2;rg=.5;
       if(wall){float wd=an.x>.5?D.y:D.x,u=(an.x>.5?vL.z:vL.x)/wd+.5,n=max(1.,floor(wd/1.6+.5)),bu=fract(u*n),bx=min(min(bu,1.-bu)*wd/n-.13,min(Y-.42,ht-.22-Y)),in_=smoothstep(0.,.03,bx),l=fract(Y/.17);base=mix(base,base*mix(.10,.85,l),in_);xN.y+=in_*(l-.45)*1.3;base*=1.-.55*(1.-smoothstep(.0,.035,abs(bx)));base*=mix(.2,1.,smoothstep(.16,.2,Y));}
       else if(vLN.y>.5){bool lx=D.x>D.y;float n=max(1.,floor(lg/sm+.35)),pl=lg/n;vec2 q=vec2((fract((lx?vL.x:vL.z)/lg*n+.5*n)-.5)*pl,lx?vL.z:vL.x);float R=.41*min(sm,pl),r=length(q),in_=1.-smoothstep(R-.05,R,r),bl=smoothstep(.2,.5,abs(fract((atan(q.y,q.x)+uTime*5.*step(.25,v)+r*.5)*.7958)-.5)*2.);base=mix(base,vec3(.012)+base*.4*bl*step(R*.2,r),in_);base*=1.-.45*in_*step(.82,fract(r/.15));base=mix(base,vec3(.4),1.-smoothstep(.03,.07,abs(r-R)));}}
      else if(st==6&&ht>1.&&ht<3.7&&lg<6.2&&sm>1.){float v=h12(D*vec2(5.1,2.7));base=(v<.34?vec3(.30,.31,.31):v<.6?vec3(.22,.25,.23):v<.82?vec3(.33,.30,.24):vec3(.24,.12,.085))*mix(.6,1.15,g1.b);rg=.6;xMetal=.15; // corrugated cabinets and tank houses
       if(wall){float wd=an.x>.5?D.y:D.x,u=(an.x>.5?vL.z:vL.x),l=fract(u/.36),fr=min(min(u+wd*.5,wd*.5-u),min(Y-.1,ht-.12-Y));float in_=smoothstep(.10,.13,fr);xN.x+=in_*(smoothstep(.3,.45,l)*(1.-smoothstep(.55,.7,l))-.5)*sign(l-.5)*1.1;base*=1.-.45*in_*(1.-smoothstep(.0,.16,abs(l-.08)));base*=1.-.6*(1.-smoothstep(.0,.03,abs(fr-.11)));float hd=max(abs(u-.2)-.62,abs(Y-1.02)-.86);if(wd>2.&&ht>2.05&&bit<4.){base=mix(base,base*.55,1.-step(0.,hd));base*=1.-.6*(1.-smoothstep(.0,.04,abs(hd)));}base=mix(base,vec3(.13,.05,.025),smoothstep(.6,.85,g1.g+.35*(1.-smoothstep(0.,1.,Y)))*.6);}
       else if(vLN.y>.5){vec2 e=D*.5-abs(vL.xz);float ed=min(e.x,e.y);base*=1.-.5*(1.-smoothstep(.02,.05,abs(ed-.22)));float hd=max(abs(vL.x-.3),abs(vL.z))-.5;base*=1.-.6*(1.-smoothstep(.02,.05,abs(hd)));rg=mix(rg,.1,smoothstep(.45,.6,texture2D(tCloud,vL.xz*.09+seed).r)*uWet);}}
      else if(st==6&&ht>3.9&&ht<4.6&&lg<6.){if(vLN.z>.5){float u=abs(vL.x),dr=step(u,.6)*step(Y,2.15);base=mix(base,vec3(.12,.04,.03),dr);base*=1.-.6*(1.-smoothstep(.0,.05,abs(max(u-.6,Y-2.15))));xEmis=vec3(1.,.72,.42)*6.*step(u,.22)*step(abs(Y-2.5),.09);base+=vec3(.5,.34,.18)*exp(-length(vec2(u,Y-2.3))*1.5)*(.6+uWet);}}
      else if(wall&&ht<1.3&&lg>5.){float u=an.x>.5?vL.z:vL.x;base*=1.-.4*(1.-smoothstep(.015,.045,abs(fract(u/2.4)-.5)*2.4));base*=mix(.62,1.,smoothstep(.0,.5,Y+g1.r*.4));}}}
    else if(wall){vec3 ax=vLN.x>.5?vec3(0,0,-1):vLN.x<-.5?vec3(0,0,1):vLN.z>.5?vec3(1,0,0):vec3(-1,0,0);float fw=an.x>.5?vID.y:vID.x;float u=dot(vL,ax);xM=vec2(u,vL.y);float nb=max(1.,floor(fw/3.4+.5)),bw=fw/nb;vec2 g=vec2((u/fw+.5)*nb,vL.y/${FLOOR.toFixed(1)});vec3 rd=vec3(dot(vRd,ax),vRd.y,-dot(vRd,vLN));vec2 id=floor(g)+vec2(floor(seed*97.),bit*13.);
     // who is still up: offices leave whole strips burning, homes light a window here and there, and nobody's lamp is quite like next door's
     float us=fract(seed*53.71),off=step(us,.46),r1=h12(id+.37);vec2 zi=vec2(floor(floor(g.x)/(2.+floor(us*5.)))+bit*7.,floor(g.y)+floor(seed*97.)*3.);float zn=h12(zi),fl_=h12(vec2(floor(g.y)*1.7+bit*3.,seed*77.)),pr=vIA.z;float lit=max(step(1.-pr*mix(.26,.66,off),zn)*step(.20,r1),step(1.-pr*mix(.44,.08,off),r1));lit=max(lit,step(1.-pr*.10*off,fl_));{float lb=mix(h12(id+11.),h12(zi+5.3),off*.85);lit*=mix(.20,1.5,lb*lb);}if(vQk.x>.05)lit*=mix(1.,step(vQk.x*.62,h12(id+floor(uTime*11.+r1*9.)*1.7)),.9);lit*=1.-.97*vQk.y*step(.03,r1);float dp;
     if(ext){vec4 f=texture(tFacade,vec3(g*.25,float(st)));float win=f.r;xN=(f.gb*2.-1.);
      // the wall itself
      int wk=st==3?(fract(seed*41.3)>.64?1:0):st==0?(fract(seed*17.9)>.5?2:3):st==1?5:st==2?(fract(seed*23.1)>.5?4:3):st==4?(fract(seed*29.7)>.62?1:7):6;float wf=1.-smoothstep(110.,230.,dist);vec3 wc=vec3(.86);float bk=0.;
      if(wf>.005&&uLow<.5){float ws=WS[wk];vec3 wu=vec3(xM/ws,float(wk));vec4 wn=textureGrad(tWall,wu,wdx/ws,wdy/ws),c4=textureGrad(tWallC,wu,wdx/ws,wdy/ws);wc=c4.rgb*c4.rgb*1.11;bk=wk==0?1.:clamp((wc.r-wc.b)*3.2,0.,1.);xN+=(wn.rg*2.-1.)*wf*(1.-win)*1.15;rg=mix(rg,wn.a,wf);xAO*=mix(1.,wn.b,wf*(1.-win));xMetal=c4.a*wf;if(wk==0)wc=mix(vec3(.36,.165,.108),wc,wf);}else if(wk==0){wc=vec3(.36,.165,.108);bk=1.;}
      base=mix(base*1.12,mix(vec3(1.),base*3.,.30),bk)*wc*mix(.72,1.14,g1.b)*mix(.55,1.,f.a);if(st==1)base*=.55;
      // weather: soot under every ledge, rust under every fixing, a dark skirt and a green line where the sea has been
      float sk=smoothstep(.5,.95,g1.g);base*=1.-.34*sk*(1.-smoothstep(0.,14.,vIB.z*.5-fract(vL.y/14.)*14.)*.3);base*=mix(.5,1.,smoothstep(1.,9.,vL.y+g1.r*4.));float tl=vL.y+g1.r*2.6-.6,td=smoothstep(3.1,1.5,tl);base=mix(base,base*vec3(.40,.44,.38)+vec3(.004,.008,.004)*smoothstep(1.2,2.2,tl),td*.85);rg=mix(rg,.22,td*.7);
      vec3 rc,hl=lamp(h12(id+1.7)),lc;{float bh=fract(seed*71.31);lc=off>.5?mix(bh<.5?vec3(1.,.89,.73):bh<.76?vec3(.84,.94,1.):vec3(1.,.74,.47),hl,.2):mix(vec3(1.,.64,.34),hl,.55);}float nr=1.-smoothstep(120.,230.,dist);
      // shops along the pavement
      bool shop=vL.y<3.6&&st!=5&&st!=1&&h12(id+31.)<.8;if(shop){vec2 q=vec2(fract(g.x),vL.y);float gl=smoothstep(.04,.055,min(q.x,1.-q.x))*step(.55,q.y)*step(q.y,2.62),fa=step(2.72,q.y)*step(q.y,3.36);win=gl*(1.-step(abs(q.x-.5),.012));float on=step(.42,h12(id+33.))*(1.-vQk.y);vec3 nc=h12(id+35.)<.3?vec3(1.,.32,.22):h12(id+36.)<.35?vec3(.30,.85,1.):h12(id+37.)<.4?vec3(1.,.42,.75):vec3(1.,.74,.36);lit=on*pr*2.1;lc=mix(lc,vec3(1.,.9,.74),.5);base=mix(base,vec3(.05,.052,.055)+nc*.05,fa);float tube=1.-smoothstep(.02,.05,abs(abs(q.y-3.04)-.22));xEmis=nc*on*fa*(tube*3.2+.22*step(.3,h12(floor(vec2(q.x*9.,1.))+id))*step(abs(q.y-3.04),.13))*pr*2.;xN*=1.-gl;}
      if(win>.03){float bl=h12(id+6.),to=fract(g.y);if(nr>.01&&uLow<.5){rc=room(fract(g),rd,vec2(bw,${FLOOR.toFixed(1)}),id,lit,off,lc,dp);float sd=h12(id+7.),cu=bl>.72&&!shop?step(fract(g.x),sd*.5-.06)+step(1.-fract(g.x),.44-sd*.4):0.;rc=mix(rc,vec3(.42,.33,.25)*lc*lit*(.16+.08*sin(xM.x*22.))*mix(.7,1.3,to)+.004,min(cu,1.)*.92);float bd=bl<.26&&!shop?smoothstep(.0,.02,to-(1.-bl*3.3)):0.,sl_=fract(vL.y*8.);rc=mix(rc,lc*lit*(.035+.15*smoothstep(.55,1.,sl_)*(1.-smoothstep(30.,80.,dist))+.03*smoothstep(30.,80.,dist))+.004,bd*.95);}else rc=vec3(0.);
        // too far off to see into: the ceiling burns and the rest is furniture
        if(nr<.99){float tv=rd.y>0.?to:1.-to*.8,hx=h12(vec2(id.x*3.1+floor(fract(g.x)*3.),id.y+7.));vec3 fr=lc*lit*(shop?.34:.045+.52*smoothstep(.40,.95,tv)*mix(.55,1.15,hx)*(rd.y>0.?1.:.6))+.004;if(bl<.26&&!shop)fr*=mix(1.,.3,step(1.-bl*3.3,to));rc=uLow<.5?mix(fr,rc,nr):fr;}
       if(off<.5&&h12(id+21.)>.93)rc*=vec3(.5,.72,1.15)*(.7+.5*h12(id+floor(uTime*6.)));
       xEmis=mix(xEmis,rc*(sc>.4?step(.4,h12(id+floor(uTime*7.*h12(id)))):1.),win);vec3 gb=st==1?vec3(.165,.205,.245):vec3(.075,.092,.108);base=mix(base,gb*mix(.75,1.15,h12(id+17.)),win);xMetal=mix(xMetal,st==1?.86:.72,win);rg=mix(rg,.05+.05*g1.a,win);xN*=1.-win*.86;if(st==1)xN+=(vec2(h12(id+41.),h12(id+42.))-.5)*.035*win;xAO=mix(xAO,1.,win*.6);}
      base=mix(base,base*.2,sc*smoothstep(.35,.75,g1.r));}
     else{vec2 q=fract(g);float sl=1.-smoothstep(.10,.12,q.y),pw=1.-smoothstep(.035,.045,min(q.x,1.-q.x));float solid=max(sl,pw*step(.4,h12(id+2.)));vec3 ra=room(q,rd,vec2(bw,${FLOOR.toFixed(1)}),id,1.,0.,vec3(1.),dp),rc=ra*lamp(h12(id+1.7))*lit*step(.45,h12(id+floor(uTime*9.)))*.8,in_=min(ra,vec3(.6))*.62*exp(-dp*.10)*mix(.55,1.1,g1.b);base=vec3(.30,.285,.265)*mix(.45,1.2,g1.a)*mix(.6,1.1,g1.r);float rb=step(.8,fract(q.x*5.))*sl*step(.5,q.y*9.);base=mix(base,vec3(.12,.05,.03),rb);xEmis=rc*(1.-solid)*.8;base=mix(in_,base,solid);xN=(texture2D(tCloud,g*.6).rg-.5)*1.4*solid;rg=.95;xAO=mix(.55,1.,solid);}}
    else{if(vLN.y>0.&&ext){base=mix(vec3(.13,.13,.135),base*.6,.35)*mix(.6,1.25,g1.b);rg=.85;float pud=smoothstep(.45,.62,texture2D(tCloud,vL.xz*.031+seed).r);rg=mix(rg,.06,pud*uWet);base*=mix(1.,.45,pud*uWet);}
     else{base=vec3(.27,.255,.24)*mix(.4,1.2,g1.a);xN=(texture2D(tCloud,vL.xz*.14).rg-.5)*1.5;rg=.95;}}
    float w=uWet;base*=mix(1.,.62,w*(1.-xMetal));rg=mix(rg,rg*.55,w*.8);if(uLow<.5&&dist<150.&&wall){vec4 dr=texture2D(tDrips,xM/4.6+vec2(0.,uTime*.09));xN+=(dr.rg-.5)*dr.b*w*.4;rg=mix(rg,.1,dr.b*w*.5);}
    xN*=smoothstep(520.,60.,dist);diffuseColor.rgb=base;xRough=max(rg,smoothstep(100.,600.,dist)*.35);`,
    fnormal: 'if(uLow<.5&&dot(xN,xN)>1e-5)normal=normalize(cot(normal,-vViewPosition,xM)*vec3(xN,1.));',
    flight: 'xHaze=pow(1.-saturate(dot(nonPerturbedNormal,geometryViewDir)),3.)*smoothstep(-.2,.9,inverseTransformDirection(nonPerturbedNormal,viewMatrix).y)*uWet;', fogAdd: '+(uAmb*1.4+uFlashCol*uFlash*.5)*xHaze*.3'
  });
}


// values the shader turns into whole numbers sit mid-step, so rounding on the way there can't flip them
export const snap = (v, n) => (Math.min(n - 1, Math.floor(v * n)) + .5) / n;
const _v = V3();
// instanced boxes sharing the wall shader. What is kept here is the whole city; what is handed to the graphics chip each frame is only what is in the picture, nearest first,
// followed by what is out of the picture but still throws a shadow into it
let KEY = null; const nearFirst = (p, q) => KEY[p] < KEY[q] ? -1 : 1;
export class Boxes {
  constructor(max, mats, geo, o = {}) {
    const g = this.g = geo || new THREE.BoxGeometry(1, 1, 1); this.max = max; this.n = 0; this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4); this.c = new Float32Array(max * 4); this.d = new Float32Array(max * 2); this.m = new Float32Array(max * 16); this.rad = new Float32Array(max); this.k = new Float32Array(max); this.order = new Uint16Array(max); this.free = []; this.o = o;
    const at = (n, k) => { const t = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t); return t; }; this.ta = at('iA', 4); this.tb = at('iB', 4); this.tc = at('iC', 4); this.td = at('iD', 2);
    const M = this.mesh = new THREE.InstancedMesh(g, mats[0], max); M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); M.frustumCulled = false; M.castShadow = !o.flat; M.receiveShadow = !o.flat; M.count = 0; this.see = this.all = 0; M.onBeforeShadow = () => { M.count = this.all; }; M.onBeforeRender = () => { M.count = this.see; };
    this.list = [M]; if (mats[1]) { const F = this.fade = new THREE.InstancedMesh(g, mats[1], 0); F.instanceMatrix = M.instanceMatrix; F.frustumCulled = false; F.castShadow = false; F.receiveShadow = !o.flat; F.visible = false; F.onBeforeRender = () => { F.count = this.see; }; this.list.push(F); } this.M = new THREE.Matrix4(); this.dirty = 1;
  }
  take() { if (this.free.length) return this.free.pop(); return this.n < this.max ? this.n++ : -1; }
  give(i) { this.hide(i); this.free.push(i); }
  get room() { return this.free.length + this.max - this.n; }
  set(i, o) { this.a.set([o.st, o.seed, o.lit, o.mask ?? 31], i * 4); this.b.set([o.w, o.h, o.d, o.tint], i * 4); this.c.set([o.ox || 0, o.oy || 0, o.oz || 0, o.sc || 0], i * 4); this.d.set([o.bw || o.w, o.bd || o.d], i * 2); this.dirty = 1; }
  place(i, x, y, z, w, h, d, q) { if (q) this.M.compose(_v.set(x, y, z), q, Boxes.s.set(w, h, d)); else { this.M.makeScale(w, h, d); this.M.setPosition(x, y, z); } this.M.toArray(this.m, i * 16); this.rad[i] = .5 * Math.sqrt(w * w + h * h + d * d); this.dirty = 1; }
  hide(i) { this.rad[i] = 0; this.dirty = 1; }
  dim(i, f) { this.c[i * 4 + 3] = -f; this.dirty = 1; }
  // F: where the lens is and which way it looks; S: the patch of ground the sun's shadows are drawn for
  arrange(F, S) {
    const { m, rad, k, order } = this, n = this.n; let v = 0, s = this.max, fading = 0; for (let i = 0; i < n; i++) { const r = rad[i]; if (!r) continue; const q = i * 16, x = m[q + 12] - F.x, y = m[q + 13], z = m[q + 14] - F.z, dy = y - F.y, my = y + F.y - 2 * F.lv, h2 = x * x + z * z, e = r * F.is; const d1 = x * F.fx + z * F.fz, a = d1 + dy * F.fy, b = d1 - my * F.fy; if (h2 < F.far * F.far && ((a > -r && h2 + dy * dy - a * a < (Math.max(0, a) * F.t + e) ** 2) || (F.mir && b > -r && h2 + my * my - b * b < (Math.max(0, b) * F.t + e) ** 2))) { k[i] = Math.sqrt(h2 + dy * dy) - r; order[v++] = i; if (this.c[i * 4 + 3] < 0 || F.cut && k[i] < 27) fading = 1; } else if (S) { const u = m[q + 12] - S.x, v2 = y - S.y, w = m[q + 14] - S.z; if (Math.abs(u * S.r.x + v2 * S.r.y + w * S.r.z) < 135 + r && Math.abs(u * S.u.x + v2 * S.u.y + w * S.u.z) < 135 + r) order[--s] = i; } }
    KEY = k; order.subarray(0, v).sort(nearFirst); const mo = this.mesh.instanceMatrix.array, ao = this.ta.array, bo = this.tb.array, co = this.tc.array, dO = this.td.array; let w = 0; const put = i => { const p = i * 16, q = w * 16; for (let j = 0; j < 16; j++) mo[q + j] = m[p + j]; const u = i * 4, t = w * 4; for (let j = 0; j < 4; j++) { ao[t + j] = this.a[u + j]; bo[t + j] = this.b[u + j]; co[t + j] = this.c[u + j]; } dO[w * 2] = this.d[i * 2]; dO[w * 2 + 1] = this.d[i * 2 + 1]; w++; }; for (let i = 0; i < v; i++) put(order[i]); for (let i = s; i < this.max; i++) put(order[i]);
    this.see = v; this.all = w; this.mesh.count = v; this.mesh.visible = w > 0; if (this.fade) this.fade.visible = !!fading && v > 0; if (w) for (const [t, z] of [[this.mesh.instanceMatrix, 16], [this.ta, 4], [this.tb, 4], [this.tc, 4], [this.td, 2]]) { t.clearUpdateRanges(); t.addUpdateRange(0, w * z); t.needsUpdate = true; } this.dirty = 0;
  }
  dispose() { this.g.dispose(); for (const M of this.list) M.dispose(); }
}
Boxes.s = V3();
