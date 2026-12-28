// The ground itself. A height field two metres to the step, drawn in patches that get finer only where there is something to see, painted by rule (road, pavement,
// quay, lawn, rock, sand) and layered all the way down, so when it is dug up there is a road bed under the road, earth under that and clay under the earth.
// The water stands on it wherever the ground is lower than the water, in the same surface: harbour, puddle and flooded hole are one thing.
import * as THREE from 'three';
import { G, ATM, patch } from './gfx.js';
import { V3, rng, clamp, lerp, smooth, sat, damp } from './util.js';

export const N = 256, CELL = 2, HALF = N * CELL / 2, P = 32, PN = N * CELL / P; // P: how wide a patch is
const F32 = new Float32Array(1), I32 = new Int32Array(F32.buffer);
const half = v => { F32[0] = v; const x = I32[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112, m = (x >> 13) & 0x3ff; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | (e << 10) | m; };
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v) * 2 - 1; };
export const fbm = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= .5; } return s; };
export const KINDS = { plaza: 0, lawn: 1, quay: 2, yard: 3, rail: 4 };

// ---- how it looks
const GROUND = `
uniform sampler2D tLand,tLandN,tLandC;uniform highp sampler2DArray tGround;uniform vec4 uPad[12];uniform vec4 uPadT[12];uniform int uPadN;uniform float uRoad,uDry;
vec4 landAt(vec2 p){return textureLod(tLand,p/${(N * CELL).toFixed(1)}+.5,0.);}
struct Gd{vec3 c,n;float r,h,ao,d;};
vec4 lay(vec2 q,float s,float k){return texture(tGround,vec3(q/s,k));}
// what lies at q: ld is height, water, how far below the old surface (above it, when negative) and soot; lb which way it leans and how badly it is cracked
Gd ground(vec2 q,vec4 ld,vec4 lb,vec4 lc,float L,float far){
 Gd g;vec3 wn=vec3(lb.x*2.-1.,0.,lb.y*2.-1.);wn.y=sqrt(max(1.-dot(wn.xz,wn.xz),.04));vec2 dn=vec2(0.);float D=ld.z,e=.02+L*.0016;
 vec4 A=texture2D(tAsph,q/6.1),B=texture2D(tAsph,q.yx/23.7+.31);float m=0.,ro=.88,ao=1.;vec3 c;
 int pd=-1;float pe=0.;for(int i=0;i<uPadN;i++){vec2 z=abs(q-uPad[i].xy)-uPad[i].zw;float s=max(z.x,z.y);if(s<0.){pd=i;pe=-s;}}
 vec2 s=abs(fract(q/84.+.5)-.5)*84.;float rd=min(s.x,s.y),kb=rd-10.6,wk=smoothstep(-.06,.06,kb),kind=pd>=0?uPadT[pd].x:-1.;
 if(kind<-.5){ // a street: road, painted lines, gutters, kerb, paving
  m=mix(uRoad-.10*smoothstep(3.,10.,rd),uRoad+.395,wk)+(B.b-.5)*.30+(A.b-.5)*.05;dn=(A.rg*2.-1.)*far;
  vec3 as=vec3(.052,.053,.056)*mix(.55,1.6,A.a)*mix(.65,1.25,B.a);as=mix(as,as*1.7+.012,uDry);float cr=max(s.x,s.y),ln=0.,al=s.x<s.y?q.y:q.x,ac=rd;
  if(cr>17.){ln=(1.-smoothstep(.11,.11+e,abs(ac-.24)))*.9;ln=max(ln,(1.-smoothstep(.08,.08+e,abs(ac-3.6)))*step(.42,fract(al/7.)));ln=max(ln,(1.-smoothstep(.08,.08+e,abs(ac-7.1)))*step(.42,fract(al/7.+.3)));}
  ln=max(ln,step(12.4,cr)*step(cr,15.6)*step(rd,10.)*(1.-smoothstep(.27,.27+e*.6,abs(fract((s.x<s.y?q.x:q.y)/1.25)-.5))));vec3 pc=(cr>17.&&ac<1.)?vec3(.55,.36,.07):vec3(.46,.46,.44);as=mix(as,pc,ln*smoothstep(.30,.62,B.a+A.a*.35)*.8);
  float track=exp(-pow((abs(ac-5.35)-.85)/.42,2.))*step(17.,cr);as*=1.-.22*track*uDry;
  vec2 sl=fract(q/vec2(1.45,1.45)+vec2(.5*floor(q.y/1.45),0.)),si=floor(q/1.45);float jt=(1.-smoothstep(.0,.03+e*.4,min(min(sl.x,1.-sl.x),min(sl.y,1.-sl.y))))*far;vec3 pv=vec3(.098,.094,.088)*mix(.7,1.22,h12(si+3.))*mix(.7,1.2,A.a)*(1.-.6*jt);pv=mix(pv,pv*2.1,uDry);pv=mix(pv,vec3(.17,.165,.155)*(1.+.8*uDry),(1.-smoothstep(.0,.34,abs(kb-.17)))*.8);
  c=mix(as,pv,wk);float gr_=(1.-smoothstep(.30,.36,length(mod(q+vec2(3.,9.),vec2(21.,28.))-vec2(10.5,14.))-.42));c=mix(c,vec3(.03),gr_*(1.-wk)*.8);ro=mix(.86,.80,wk);ao=1.-.35*(1.-smoothstep(.0,.6,abs(kb+.15)))*(1.-wk);
 }else if(kind<.5){vec4 t=lay(q,4.8,6.);dn=(t.rg*2.-1.)*far;m=uRoad+.40+(t.b-.6)*.03;float bd=1.-smoothstep(.45,.5,pe),br=step(abs(fract(q.x/12.)-.5),.045)+step(abs(fract(q.y/12.)-.5),.045);c=mix(vec3(.13,.125,.118),vec3(.165,.15,.13),t.a)*mix(.6,1.15,t.b)*mix(.75,1.2,B.a);c=mix(c,c*.52,min(br,1.));c=mix(c,vec3(.17,.165,.155),bd);c*=1.+.9*uDry;ro=.74;}
 else if(kind<1.5){vec4 t=lay(q,3.7,3.),t2=lay(q.yx,17.,3.);dn=(t.rg*2.-1.)*far*1.2;float bd=1.-smoothstep(.3,.36,pe);m=uRoad+.52+(t.b-.5)*.12;float w=smoothstep(.40,.62,B.b+.35*(t2.b-.5));c=mix(vec3(.036,.062,.018),vec3(.075,.092,.030),t2.a)*mix(.55,1.3,t.b);c=mix(c,vec3(.10,.075,.048)*mix(.7,1.2,t.a),w*.55);c=mix(c,vec3(.17,.165,.155),bd);c*=1.+.5*uDry;ro=.95;m+=bd*.08;}
 else if(kind<2.5){vec4 t=lay(q,10.,5.),t2=lay(q.yx,43.,5.);dn=(t.rg*2.-1.)*far;m=uRoad+.40+(t.b-.7)*.05+(B.b-.5)*.10;c=vec3(.118,.116,.110)*mix(.45,1.25,t.a)*mix(.62,1.22,t2.a);c=mix(c,c*vec3(.42,.40,.38),smoothstep(.62,.78,B.a)*.6);float ed=1.-smoothstep(1.1,1.1+e,pe),yl=step(fract((q.x+q.y)/3.2),.5);c=mix(c,mix(vec3(.05,.045,.035),vec3(.46,.31,.03),yl),ed*uPadT[pd].y*smoothstep(.25,.6,A.a+.25));c*=1.+.75*uDry;ro=.82;}
 else if(kind<3.5){m=uRoad+.38+(B.b-.5)*.16+(A.b-.5)*.04;dn=(A.rg*2.-1.)*far;c=vec3(.060,.060,.061)*mix(.6,1.5,A.a)*mix(.65,1.25,B.a);c*=1.+.7*uDry;vec2 o=q-uPad[pd].xy,k=vec2(6.7,2.9),f=abs(fract(o/k)-.5)*k;float ln=max(1.-smoothstep(.07,.07+e,k.x*.5-f.x),1.-smoothstep(.07,.07+e,k.y*.5-f.y));ln*=step(fract(o.y/29.),.80)*step(fract(o.x/67.+.5),.80);c=mix(c,vec3(.42,.42,.40),ln*smoothstep(.35,.65,B.a+A.a*.3)*.7);ro=.86;}
 else{vec4 t=lay(q,5.,0.);dn=(t.rg*2.-1.)*far*1.3;m=uRoad+.30+(t.b-.5)*.2;c=vec3(.105,.098,.09)*mix(.45,1.35,t.a);float tr=abs(fract((q.y-uPad[pd].y)/9.)-.5)*9.,sl=step(abs(fract(q.x/.7)-.5),.19)*step(tr,1.35);c=mix(c,vec3(.12,.112,.10),sl*.8);float rl=1.-smoothstep(.05,.05+e,abs(tr-.75));c=mix(c,vec3(.17,.12,.085),rl);c*=1.+.6*uDry;ro=.9;}
 // what grows and lies about by itself, wherever the city does not reach: each weighed against the next by how far its own lumps stand up
 float nt=lc.r+lc.g+lc.b;if(nt>.02){vec4 g1=lay(q,3.7,3.),g2=lay(q.yx,21.,3.),s1=lay(q,6.3,4.),k1=lay(q,15.,2.),k2=lay(q.yx,37.,2.);float hg=lc.r+g1.b*.35,hs=lc.g+s1.b*.35,hk=lc.b+k1.b*.35,hb=(1.-min(nt,1.))+B.b*.3,mx=max(max(hg,hs),max(hk,hb))-.16;float wg=max(hg-mx,0.),ws=max(hs-mx,0.),wr=max(hk-mx,0.),wb=max(hb-mx,0.),sm=wg+ws+wr+wb+1e-4;
  vec3 cg=mix(vec3(.030,.050,.016),vec3(.075,.085,.030),g2.a)*mix(.5,1.35,g1.b),cs=mix(vec3(.20,.165,.115),vec3(.29,.25,.18),s1.a)*mix(.75,1.1,s1.b),cr_=mix(vec3(.085,.078,.068),vec3(.18,.165,.145),k1.a)*mix(.55,1.25,k2.b);c=(c*wb+cg*wg*(uDry>.5?1.45:.5)+cs*ws*(1.+.5*uDry)+cr_*wr*(uDry>.5?1.6:.6))/sm;dn=(dn*wb+(g1.rg*2.-1.)*far*wg*1.3+(s1.rg*2.-1.)*far*ws+(k1.rg*2.-1.)*far*wr*1.6)/sm;ro=mix(ro,.94,1.-wb/sm);m=mix(m,uRoad+.45+(g1.b*wg+s1.b*ws+k1.b*wr)/sm*.25,1.-wb/sm);}
 // steep means nobody ever paved it: cast retaining wall in town, bare rock out of it
 float st=smoothstep(.80,.58,wn.y)*(1.-smoothstep(.05,.3,abs(D)));if(st>.01){float ax=step(abs(wn.x),abs(wn.z));vec2 u=vec2(mix(q.y,q.x,ax),ld.x);vec4 w1=lay(u,10.,5.);vec2 f=abs(fract(u/vec2(4.8,2.4))-.5)*vec2(4.8,2.4);float jn=1.-smoothstep(.03,.03+e,min(2.4-f.x,1.2-f.y)),wp=1.-smoothstep(.09,.09+e,length(abs(fract(u/vec2(4.8,2.4)+.5)-.5)*vec2(4.8,2.4)));vec3 cw=vec3(.125,.12,.112)*mix(.5,1.2,w1.a)*(1.-.5*jn)*(1.-.8*wp)*(1.+.6*uDry);float dr=lay(vec2(u.x,u.y*.12),9.,1.).b;cw*=mix(1.,.45,smoothstep(.45,.8,dr));c=mix(c,cw,st);dn=mix(dn,vec2(0.),st);ro=mix(ro,.85,st);}
 // ---- broken
 float ck=lb.z;if(ck>.01||abs(D)>.02){vec4 k=lay(q,13.,7.),k2=lay(q.yx,4.7,7.),n1=lay(q,7.,1.),n0=lay(q,5.,0.);float nz=(B.b-.5)*.7+(n1.b-.5)*.5;
  float w=ck*.085,cl=(1.-smoothstep(w*.4,w+.012,k.b))*step(.06,ck),c2=(1.-smoothstep(w*.35,w*.8+.012,k2.b))*smoothstep(.45,.8,ck);float ti=smoothstep(.25,1.,ck);dn+=(k.rg*2.-1.)*ti*.42*(1.-cl);m+=(k.a-.5)*ti*.34;c*=mix(1.,.72+.5*k.a,ti);c=mix(c,vec3(.020,.018,.016),max(cl,c2*.8));ao*=1.-.6*max(cl,c2*.6);
  float dg=D+nz*.45*smoothstep(.0,.6,D);vec3 gv=mix(vec3(.12,.115,.105),vec3(.20,.19,.175),n0.a)*mix(.35,1.25,n0.b),so=mix(vec3(.058,.040,.026),vec3(.135,.094,.060),n1.a)*mix(.45,1.25,n1.b),cy=mix(vec3(.105,.062,.038),vec3(.150,.105,.072),step(.5,fract(ld.x*.55+n1.b*.35)))*mix(.55,1.2,lay(q.yx,9.,2.).b);
  float t1=smoothstep(.10,.15,dg),t2=smoothstep(.62,.95,dg),t3=smoothstep(2.6,3.4,dg);c=mix(c,mix(vec3(.021,.020,.019),gv,smoothstep(.20,.30,dg)),t1);c=mix(c,so,t2);c=mix(c,cy,t3);dn=mix(dn,(n0.rg*2.-1.)*far*1.6,t1);dn=mix(dn,(n1.rg*2.-1.)*far*1.8,t2);ro=mix(ro,.95,t1);
  float up=smoothstep(.02,.30,-D+nz*.35-.05);vec4 n3=lay(q.yx,2.9,0.);vec3 hp=mix(so,gv*.8,smoothstep(.56,.74,n3.b*.6+B.a*.55));c=mix(c,hp,up);dn=mix(dn,(mix(n1.rg,n3.rg,.35)*2.-1.)*1.5,up*far);ro=mix(ro,.95,up);m=mix(m,uRoad+.4,max(t1,up));m+=((n3.b-.5)*.22+(n1.b-.5)*.6)*max(t1,up);ao*=mix(1.,.55+.45*n1.b,max(t1,up));g.d=max(t1,up);}else g.d=0.;
 float so_=ld.w*smoothstep(.10,.85,ld.w*.8+(B.a-.5)*.7+.25);c*=mix(1.,.20,clamp(so_,0.,1.));ro=mix(ro,.93,clamp(so_,0.,1.));
 g.c=c;g.r=ro;g.h=m;g.ao=ao;g.n=normalize(vec3(wn.x/max(wn.y,.2)+dn.x*.55,1.,wn.z/max(wn.y,.2)+dn.y*.55));return g;}
`;

export function surfaceMaterial(u, q) {
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.FrontSide,
    vertexShader: `attribute vec4 iP;uniform sampler2D tLand;uniform vec4 uWv[3];uniform float uTime;varying vec3 vW;varying float vD;
    void main(){vec2 p=iP.xy+position.xz*iP.z;vec4 l=textureLod(tLand,p/${(N * CELL).toFixed(1)}+.5,0.);float y=max(l.x-.12*step(l.y,l.x),l.y);
     if(iP.w>.5)for(int i=0;i<3;i++){float A=uWv[i].w;if(A<.01)continue;float t=uTime-uWv[i].z;if(t<0.||t>2.4)continue;float r=distance(p,uWv[i].xy),R=8.+t*105.,w=7.+R*.10,k=(r-R)/w;y+=A*exp(-k*k)*exp(-t*1.5)*smoothstep(4.,16.,r)*(1.+.35*sin(k*3.));}
     vW=vec3(p.x,y+position.y,p.y);vec4 m=viewMatrix*vec4(vW,1.);vD=-m.z;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `#include <packing>
      varying vec3 vW;varying float vD;${ATM}uniform vec4 uQk[5];
      uniform sampler2D tRefl,tReFx,tSim,tWater,tRings,tSh,tAsph;uniform float uFlood;uniform vec3 uMurk;uniform mat4 uRM,uShM;uniform float uS,uPx,uRain,uShS,uHasSh,uRefl,uStreet,uChop,uMir,uSunK;uniform vec4 uSea;uniform float uLevel;uniform vec3 uDeep;uniform vec4 uPL[3];uniform vec3 uPC[3];
      ${GROUND}
      float cmp(vec2 u,float z){return step(z,unpackRGBAToDepth(texture2D(tSh,u)));}
      float shd(vec3 w){if(uHasSh<.5)return 1.;vec4 c=uShM*vec4(w,1.);c.xyz/=c.w;c.z-=.0016;vec2 e=abs(c.xy-.5);if(max(e.x,e.y)>.49||c.z>1.)return 1.;float a=ign(gl_FragCoord.xy)*6.283;vec2 r=vec2(cos(a),sin(a))*1.7/uShS;
       return (cmp(c.xy+r,c.z)+cmp(c.xy-r,c.z)+cmp(c.xy+r.yx*vec2(-1,1),c.z)+cmp(c.xy+r.yx*vec2(1,-1),c.z))*.25;}
      vec2 ring(vec2 p,float t){vec4 r=texture2D(tRings,p);float ph=fract(t+r.a);float w=(r.b-ph*.62)*30.;return (r.rg*2.-1.)*sin(clamp(w,-6.283,0.))*(1.-ph)*smoothstep(.62,.4,r.b);}
      void main(){vec3 V=cameraPosition-vW;float L=length(V);V/=L;vec2 p=vW.xz;float far=1./(1.+L*L*.000022);
       vec4 ld=landAt(p);float sea=uSea.w*smoothstep(-.4,.4,dot(p,uSea.xy)-uSea.z),deepW=max(sea,smoothstep(1.2,3.,ld.y-ld.x)),wet_=step(-3.,ld.y-ld.x);
       vec2 n=vec2(0.);vec4 s=vec4(0.);float qf=0.,sq=dot(p,uSea.xy)-uSea.z;
       if(ld.y-ld.x>-1.1){
        n=(texture2D(tWater,p*.0135+uTime*vec2(.011,.006)).rg-.5)*1.1+(texture2D(tWater,p*.041-uTime*vec2(.014,-.018)).rg-.5)*.85*far+(texture2D(tWater,p.yx*.13+uTime*vec2(.03,.021)).rg-.5)*.6*far*far;n*=uChop*(1.+1.7*deepW);
        if(deepW>.01){vec2 dd=uSea.w>.5?uSea.xy:vec2(0.,1.),d1=normalize(dd+vec2(.35,0.)),d2=normalize(dd+vec2(-.55,.1)),d3=normalize(dd+vec2(.1,.0));float w1=dot(p,d1)*.085+uTime*.95,w2=dot(p,d2)*.16+uTime*1.35,w3=dot(p,d3)*.31+uTime*2.1+sin(p.x*.05)*2.;n+=deepW*(d1*cos(w1)*.17+d2*cos(w2)*.13+d3*cos(w3)*.10)*far*1.4;}
        vec2 su=p/uS+.5;if(max(abs(su.x-.5),abs(su.y-.5))<.499){s=texture2D(tSim,su);float hx=texture2D(tSim,su+vec2(uPx,0)).r-texture2D(tSim,su-vec2(uPx,0)).r,hy=texture2D(tSim,su+vec2(0,uPx)).r-texture2D(tSim,su-vec2(0,uPx)).r;n+=clamp(vec2(hx,hy)*.95,-1.4,1.4);}
        float rf=uRain*smoothstep(170.,20.,L);if(rf>.01)n+=(ring(p*.024,uTime*1.25)+ring(p*.031+.37,uTime*1.05+.5))*.26*rf;
        for(int i=0;i<5;i++){float A=uQk[i].w;if(A<.05)continue;float t=uTime-uQk[i].z;if(t>2.6)continue;vec2 d=p-uQk[i].xy;float r=length(d)+.01;d/=r;float R=t*92.,e=A*exp(-t*2.1)/(1.+r*.006);float fr=exp(-pow((r-R)/(3.5+R*.10),2.));n+=d*e*(fr*sin((r-R)*.62)*1.5+step(r,R)*exp(-t*2.6)*sin(r*1.35-t*58.)*.30*exp(-r*.011));qf+=e*fr*(.55+.6*A*exp(-R*.02));}}
       // the ground, seen through whatever stands on it
       float dw=ld.y-(ld.x+uRoad);vec2 gp=p;vec4 l2=ld;if(dw>.02&&uStreet>.5){gp=p+n*.5*min(dw,1.)-V.xz/max(V.y,.25)*min(dw,2.5)*.75;if(dw>.6)l2=landAt(gp);}
       vec4 lb=vec4(.5,.5,0.,0.),lc=vec4(0.);vec2 luv=gp/${(N * CELL).toFixed(1)}+.5;if(max(abs(luv.x-.5),abs(luv.y-.5))<.5){lb=texture2D(tLandN,luv);lc=texture2D(tLandC,luv);}
       Gd g;g.c=vec3(.02);g.n=vec3(0.,1.,0.);g.r=.9;g.h=-9.;g.ao=1.;g.d=0.;float dep=20.,dry=0.;if(uStreet>.5){if(dw<14.)g=ground(gp,l2,lb,lc,L,far);dep=max(ld.y-l2.x-g.h,0.);dry=smoothstep(-.015,.075,l2.x+g.h-ld.y);if(uSea.w>.5&&dw>12.)dep=26.;}
       float sh=shd(vec3(p.x,max(vW.y,l2.x),p.y)+vec3(n.x,0.,n.y)*1.5*(1.-dry)+g.n*.35);
       vec3 pl=vec3(0.),plg=vec3(0.);vec3 ps=vec3(0.);
       vec3 N=normalize(vec3(-n.x,1.,-n.y)*vec3(.62,1.,.62));
       for(int i=0;i<3;i++){vec3 l=uPL[i].xyz-vW;float d2=dot(l,l);l*=inversesqrt(d2);float at=1./(1.+d2*.0012);at*=at;vec3 h=normalize(l+V);pl+=uPC[i]*at*max(l.y*.6+.4,0.)*.02;plg+=uPC[i]*at*max(dot(g.n,l)*.8+.2,0.)*.02;ps+=uPC[i]*at*pow(max(dot(N,h),0.),190.)*1.6;}
       float up=g.n.y*.5+.5,ndl=max(dot(g.n,uSunDir),0.);
       vec3 lit=g.c*((uAmb*1.5*mix(.45,1.,up)+uGlowC*.6)*g.ao+uSunCol*sh*mix(ndl,max(uSunDir.y+.05,.1),.25*(1.-uDry))*uSunK*mix(1.,g.ao,.5)+uFlashCol*uFlash*.8*up+plg*2.4);
       vec3 c;
       if(dry>.995&&uWet<.05){ // bone dry: nothing here but the ground and the light on it
        vec3 H=normalize(V+uSunDir);float a=g.r*g.r,nh=max(dot(g.n,H),0.),dd=nh*nh*(a*a-1.)+1.;float nv=max(dot(g.n,V),.05),fr=.04+.5*pow(1.-nv,5.)*(1.-g.r*.7);
        c=lit+uSunCol*sh*ndl*min(a*a/(3.14159*dd*dd),6.)*.02+mix(uFogCol,uFogSun,pow(clamp(dot(reflect(-V,g.n),uSunDir)*.5+.5,0.,1.),uFog.w))*fr*.22*g.ao;
        c+=ps*.02;
       }else{
        // damp ground is darker and has a shine to it
        float film=uWet*(1.-uDry);lit*=mix(1.,.62,film*dry);
        N=normalize(mix(N,g.n,dry*.85));float nv=max(dot(N,V),.02);float F=.03+.97*pow(1.-nv,4.6);F=mix(F,F*.86,smoothstep(60.,500.,L));
        vec4 pr=uRM*vec4(vW,1.);vec2 uv=pr.xy/pr.w+vec2(-n.x,n.y)*vec2(.042,.075)*(.35+22./(L+30.));vec3 re,rr=reflect(-V,N);rr.y=abs(rr.y);vec3 rs=mix(mix(uFogCol,uFogSun,pow(clamp(dot(rr,uSunDir)*.5+.5,0.,1.),uFog.w)),uAmb*.5,smoothstep(0.,.7,rr.y));re=rs;
        #ifdef PLANAR
        float pk=uMir*(1.-smoothstep(.6,2.2,abs(vW.y-uLevel)))*(1.-g.d*dry);if(pk>.01){
         float ch=clamp(length(n)*.55+dry*.8,0.,1.),lod=clamp(.7+log2(1.+L*.006)+ch*1.3+dry*1.6,0.,4.),sr=(.010+.075*ch)*(.45+26./(L+34.)),jt_=ign(gl_FragCoord.xy)-.5,kw=0.;vec3 rp=vec3(0.);
         for(int i=0;i<TAPS;i++){float o=(float(i)+.5+jt_)/float(TAPS)*2.-1.,k=1.-.62*o*o;vec2 q=clamp(uv+vec2(o*sr*.10,o*sr),.002,.998);vec4 a_=textureLod(tRefl,q,lod),b_=textureLod(tReFx,q,max(lod-1.,0.));rp+=min(a_.rgb*(1.-clamp(b_.a,0.,1.))+b_.rgb,vec3(16.))*k;kw+=k;}re=mix(rs,rp/kw,pk);}
        #endif
        vec3 H=normalize(V+uSunDir);float a2=.018;float nh=max(dot(N,H),0.);float DD=a2*a2/(3.14159*pow(nh*nh*(a2*a2-1.)+1.,2.));float sp=min(DD*.05,30.)*max(uSunDir.y*3.,.12);
        vec3 deep=uDeep*(uAmb*1.6+uSunCol*sh*max(uSunDir.y,.06)*1.2+uFlashCol*uFlash*.8);vec3 body=deep+pl*vec3(.35,.45,.45);
        if(uStreet>.5){body=mix(body,lit,exp(-uMurk*dep*(1.+.55/max(V.y,.12)))*(1.-.35*smoothstep(90.,260.,L)*(1.-dry)));F*=mix(1.,.62*film*(1.-g.d*.6),dry);}
        c=mix(body,re*uRefl,F)+uSunCol*sp*sh*(1.-dry*.8)+ps*(1.-dry*.6);
        float lace=texture2D(tWater,p*.052+n*.02).b*.7+texture2D(tWater,p*.17-n*.03).b*.55;float fo=clamp(s.b*1.25-.16+min(qf,.9)*.75,0.,1.);fo=smoothstep(1.02-fo*.9,1.5-fo*.55,lace+fo*.22);fo=max(fo,smoothstep(1.,1.6,s.b)*.45*(.4+lace));{float hl=texture2D(tWater,p*.091+n*.03).b*.6+texture2D(tWater,p.yx*.26-n*.02).b*.55;fo*=mix(1.,smoothstep(.30,.62,hl+fo*.10),.72*far);}fo+=lace*.045*uRain*far;
        if(deepW>.01){float bk=ld.y-ld.x,br=exp(-min(bk*.5,abs(sq)*.16+9.*(1.-uSea.w)))*(.75+.35*sin(p.x*.19+uTime*1.1)+.25*sin(p.x*.07-uTime*.7)),cr=smoothstep(.80,1.05,texture2D(tWater,p*.0125+uTime*vec2(.004,.010)).b*.62+lace*.42)*.55*far;fo=max(fo,deepW*smoothstep(.42,1.05,br*(.55+.75*lace)));fo=max(fo,sea*cr);}fo*=1.-dry*.75;
        vec3 fc=(uAmb*.95+uSunCol*sh*max(uSunDir.y+.12,.12)*1.1+uFlashCol*uFlash)*.62+pl*1.6;c=mix(c,fc*(.46+.62*lace)*.86,clamp(fo,0.,.8)*smoothstep(-.02,.05,dep));}
       gl_FragColor=vec4(fogIt(c,vW),vD);}`
  });
  if (q.mirror) m.defines = { PLANAR: 1, TAPS: q.taps_ || 4 };
  return m;
}

// a square of ground n steps wide with a hem that hangs down out of sight, so patches of different fineness never show a crack between them
const patchGeo = (n, hem = 5) => { const V = [], I = [], id = (i, j) => j * (n + 1) + i; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) V.push(i / n, 0, j / n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) I.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1)); if (hem) { const E = []; for (let i = 0; i < n; i++) E.push([id(i, 0), id(i + 1, 0)], [id(i + 1, n), id(i, n)], [id(0, i + 1), id(0, i)], [id(n, i), id(n, i + 1)]); for (const [a, b] of E) { const k = V.length / 3; V.push(V[a * 3], -hem, V[a * 3 + 2], V[b * 3], -hem, V[b * 3 + 2]); I.push(a, b, k, b, k + 1, k); } } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); return g; };

export class Land {
  // st.land(x, z) gives { h, w, grass, sand, rock } for the battlefield; st.pads its paved places
  constructor(g, water, st) {
    this.g = g; this.water = water; this.st = st; const u = this.u = water.u, n2 = N * N; this.H = new Float32Array(n2); this.B = new Float32Array(n2); this.W = new Float32Array(n2); this.S = new Float32Array(n2); this.K = new Float32Array(n2); this.dA = new Uint16Array(n2 * 4); this.dN = new Uint8Array(n2 * 4); this.dC = new Uint8Array(n2 * 4);
    const f = st && st.land, o = { h: 0, w: 0, grass: 0, sand: 0, rock: 0 }; this.level = st ? st.level ?? 0 : 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = (i + .5) * CELL - HALF, z = (j + .5) * CELL - HALF; o.h = 0; o.w = this.level; o.grass = o.sand = o.rock = 0; if (f) f(x, z, o); this.H[k] = this.B[k] = o.h; this.W[k] = o.w; this.dC[k * 4] = clamp(o.grass, 0, 1) * 255; this.dC[k * 4 + 1] = clamp(o.sand, 0, 1) * 255; this.dC[k * 4 + 2] = clamp(o.rock, 0, 1) * 255; }
    const T = (d, type, lin = THREE.LinearFilter) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, type); t.minFilter = t.magFilter = lin; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.needsUpdate = true; return t; };
    this.tA = T(this.dA, THREE.HalfFloatType); this.tN = T(this.dN, THREE.UnsignedByteType); this.tC = T(this.dC, THREE.UnsignedByteType); 
    this.pads = st && st.pads || [];
    this.group = new THREE.Group(); this.lod = [1, 4, 16].map(n => { const geo = patchGeo(n), a = new Float32Array(PN * PN * 4), at = new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iP', at); geo.instanceCount = 0; const m = new THREE.Mesh(geo, water.mat); m.frustumCulled = false; m.renderOrder = 5; this.group.add(m); return { n, a, at, geo, m, k: 0 }; });
    { const geo = patchGeo(1, 0), R = 4200, a = []; for (const [x0, x1, z0, z1] of [[-R, -HALF, -R, -HALF], [-HALF, HALF, -R, -HALF], [HALF, R, -R, -HALF], [-R, -HALF, -HALF, HALF], [HALF, R, -HALF, HALF], [-R, -HALF, HALF, R], [-HALF, HALF, HALF, R], [HALF, R, HALF, R]]) { const s = Math.min(x1 - x0, z1 - z0), nx = Math.max(1, Math.round((x1 - x0) / s)), nz = Math.max(1, Math.round((z1 - z0) / s)), w = (x1 - x0) / nx, d = (z1 - z0) / nz, t = Math.min(w, d); for (let i = 0; i < Math.round((x1 - x0) / t); i++) for (let j = 0; j < Math.round((z1 - z0) / t); j++) a.push(x0 + i * t, z0 + j * t, t, 0); } geo.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); geo.instanceCount = a.length / 4; const m = new THREE.Mesh(geo, water.mat); m.frustumCulled = false; m.renderOrder = 6; this.group.add(m); this.out = m; }
    this.err = new Float32Array(PN * PN * 2); this.lo = new Float32Array(PN * PN); this.wetP = new Uint8Array(PN * PN); this.hi = new Float32Array(PN * PN); this.dirty = 0; this.wave = 0; this.fr = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._b = new THREE.Box3(); this.refresh(0, 0, N - 1, N - 1);
  }
  get n() { return N; } get cell() { return CELL; } get half() { return HALF; } get road() { return this.u.uRoad.value; }
  bind() { const u = this.u, st = this.st || {}; u.tLand.value = this.tA; u.tLandN.value = this.tN; u.tLandC.value = this.tC; u.uPadN.value = this.pads.length; this.pads.forEach((q, i) => { u.uPad.value[i].set(q.x, q.z, q.w / 2, q.d / 2); u.uPadT.value[i].set(KINDS[q.kind] ?? 0, q.edge ? 1 : 0, 0, 0); }); u.uRoad.value = st.road ?? -.56; u.uDry.value = st.dry || 0; u.uSunK.value = st.sunK ?? 1.5; u.uLevel.value = this.level; for (const w of u.uWv.value) w.set(0, 0, -99, 0); }
  ix(v) { return clamp(Math.floor((v + HALF) / CELL), 0, N - 1); }
  read(A, x, z) { const u = clamp((x + HALF) / CELL - .5, 0, N - 1.001), v = clamp((z + HALF) / CELL - .5, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * N + i; return (A[k] * (1 - f) + A[k + 1] * f) * (1 - g) + (A[k + N] * (1 - f) + A[k + N + 1] * f) * g; }
  // the ground at x, z; and the water there
  at(x, z) { return this.read(this.H, x, z); }
  wet(x, z) { return this.read(this.W, x, z); }
  // the top of whatever you would meet first, coming down
  top(x, z) { return Math.max(this.at(x, z), this.wet(x, z)); }
  // work out again everything that follows from the heights between two corners
  refresh(i0, j0, i1, j1) {
    i0 = Math.max(0, i0 - 1); j0 = Math.max(0, j0 - 1); i1 = Math.min(N - 1, i1 + 1); j1 = Math.min(N - 1, j1 + 1); const { H, B, W, S, K, dA, dN } = this; for (let j = j0; j <= j1; j++) { const jm = Math.max(0, j - 1) * N, jp = Math.min(N - 1, j + 1) * N; for (let i = i0; i <= i1; i++) { const k = j * N + i, h = H[k], im = i ? i - 1 : 0, ip = i < N - 1 ? i + 1 : i; const dx = (H[j * N + ip] - H[j * N + im]) / (2 * CELL), dz = (H[jp + i] - H[jm + i]) / (2 * CELL), l = 1 / Math.sqrt(1 + dx * dx + dz * dz); let q = k * 4; dA[q] = half(h); dA[q + 1] = half(W[k]); dA[q + 2] = half(B[k] - h); dA[q + 3] = half(S[k]); dN[q] = clamp((-dx * l * .5 + .5) * 255 + .5, 0, 255); dN[q + 1] = clamp((-dz * l * .5 + .5) * 255 + .5, 0, 255); dN[q + 2] = clamp(K[k] * 255, 0, 255); dN[q + 3] = 255; } }
    this.tA.needsUpdate = this.tN.needsUpdate = true; const s = P / CELL; for (let b = Math.floor(j0 / s); b <= Math.floor(j1 / s); b++) for (let a = Math.floor(i0 / s); a <= Math.floor(i1 / s); a++) this.gauge(a, b);
  }
  // how wrong a patch would look if it were drawn with fewer steps
  gauge(a, b) {
    const s = P / CELL, k = b * PN + a, H = this.H, W = this.W, at = (i, j) => { const q = Math.min(N - 1, j) * N + Math.min(N - 1, i); return Math.max(H[q], W[q]); }; let lo = 1e9, hi = -1e9, wet = 0; const rd = this.st && this.st.road || 0; for (let j = 0; j <= s; j++) for (let i = 0; i <= s; i++) { const q = Math.min(N - 1, b * s + j) * N + Math.min(N - 1, a * s + i), y = Math.max(H[q], W[q]); if (W[q] > H[q] + rd - .05) wet = 1; if (y < lo) lo = y; if (y > hi) hi = y; } this.wetP[k] = wet; this.lo[k] = lo; this.hi[k] = hi; if (hi - lo < .04) { this.err[k * 2] = this.err[k * 2 + 1] = 0; return; }
    [s, 4].forEach((st, n) => { let e = 0; for (let j = 0; j <= s; j++) for (let i = 0; i <= s; i++) { const i0 = Math.floor(i / st) * st, j0 = Math.floor(j / st) * st, i1 = Math.min(s, i0 + st), j1 = Math.min(s, j0 + st), f = i1 > i0 ? (i - i0) / (i1 - i0) : 0, g = j1 > j0 ? (j - j0) / (j1 - j0) : 0, x = lerp(lerp(at(a * s + i0, b * s + j0), at(a * s + i1, b * s + j0), f), lerp(at(a * s + i0, b * s + j1), at(a * s + i1, b * s + j1), f), g); e = Math.max(e, Math.abs(x - at(a * s + i, b * s + j))); } this.err[k * 2 + n] = e; });
  }
  // which patches to draw this frame, and how finely
  see(cam) {
    const E = cam.matrixWorld.elements, x = E[12], y = E[13], z = E[14], F = this.fr.setFromProjectionMatrix(this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), B = this._b, t = G.uTime.value; let wv = 0; for (const w of this.u.uWv.value) if (w.w > .01 && t - w.z < 2.4) wv = 1; for (const L of this.lod) L.k = 0; let wet = !(this.st && this.st.dry); if (!wet && this.st.sea) { B.min.set(-4200, this.level - 1, -4200); B.max.set(4200, this.level + 1, -HALF); if (F.intersectsBox(B)) wet = true; }
    const px = 2.2 * G.uPix.value; for (let b = 0; b < PN; b++) for (let a = 0; a < PN; a++) { const k = b * PN + a, x0 = a * P - HALF, z0 = b * P - HALF; B.min.set(x0, this.lo[k] - 1, z0); B.max.set(x0 + P, this.hi[k] + 2, z0 + P); if (!F.intersectsBox(B)) continue; if (this.wetP[k]) wet = true; const dx = Math.max(0, x0 - x, x - x0 - P), dy = Math.max(0, this.lo[k] - y, y - this.hi[k]), dz = Math.max(0, z0 - z, z - z0 - P), d = Math.sqrt(dx * dx + dy * dy + dz * dz), tol = Math.max(.03, d * px); const L = this.lod[wv && d < 190 ? 2 : this.err[k * 2] < tol ? 0 : this.err[k * 2 + 1] < tol ? 1 : 2], q = L.k++ * 4; L.a[q] = x0; L.a[q + 1] = z0; L.a[q + 2] = P; L.a[q + 3] = wv; }
    this.wetNow = wet; for (const L of this.lod) { L.geo.instanceCount = L.k; L.m.visible = L.k > 0; if (L.k) { L.at.clearUpdateRanges(); L.at.addUpdateRange(0, L.k * 4); L.at.needsUpdate = true; } }
  }
  // cut a level shelf for something to stand on, or fill one out: the ground round it drops away steeply, and is walled
  shelf(x, z, hx, hz, y) { const i0 = this.ix(x - hx), i1 = this.ix(x + hx), j0 = this.ix(z - hz), j1 = this.ix(z + hz); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * N + i; this.H[k] = this.B[k] = y; this.dC[k * 4] = this.dC[k * 4 + 1] = this.dC[k * 4 + 2] = 0; } this.cut = [Math.min(this.cut ? this.cut[0] : 1e9, i0), Math.min(this.cut ? this.cut[1] : 1e9, j0), Math.max(this.cut ? this.cut[2] : 0, i1), Math.max(this.cut ? this.cut[3] : 0, j1)]; }
  finish() { if (!this.cut) return; this.refresh(...this.cut); this.tC.needsUpdate = true; this.cut = null; }
  // a heavy blow sends one slow wave out through the ground
  heave(x, z, A) { const W = this.u.uWv.value; W[this.wi = ((this.wi || 0) + 1) % 3].set(x, z, G.uTime.value, A); }
  // ---- digging
  // take the ground out: a hole r wide and d deep with a lip thrown up round it. to: the other end, for a trench. Returns how much moved
  dig(x, z, r, d, o = {}) {
    const x1 = o.x1 ?? x, z1 = o.z1 ?? z, R = r * 2.15, i0 = this.ix(Math.min(x, x1) - R), i1 = this.ix(Math.max(x, x1) + R), j0 = this.ix(Math.min(z, z1) - R), j1 = this.ix(Math.max(z, z1) + R), { H, B, W, S, K } = this, X = x1 - x, Z = z1 - z, L2 = X * X + Z * Z, sd = o.seed ?? Math.random() * 90, rim = o.rim ?? .24, max = o.max ?? 9, soot = o.soot || 0, wd = this.level; let moved = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * N + i, px = (i + .5) * CELL - HALF, pz = (j + .5) * CELL - HALF, t = L2 > .01 ? clamp(((px - x) * X + (pz - z) * Z) / L2, 0, 1) : 0, ex = px - x - X * t, ez = pz - z - Z * t, a = Math.atan2(ez, ex), e = Math.hypot(ex, ez), w = 1 + .16 * vn(Math.cos(a) * 1.7 + sd, Math.sin(a) * 1.7) + .10 * vn(px * .21 + sd, pz * .21), q = e / (r * w); if (q > 2.1) continue;
      const dd = d * (L2 > .01 ? lerp(o.d0 ?? 1, o.d1 ?? 1, t) : 1), rough = 1 + .30 * fbm(px * .19 + sd, pz * .19, 3); let h = H[k]; const bowl = q < 1 ? Math.pow(1 - q * q, .85) * dd * rough : 0, lip = rim * dd * Math.exp(-Math.pow((q - 1.10) / (q < 1.1 ? .16 : .34), 2)) * (.75 + .6 * vn(px * .33 + sd, pz * .33 + 5)); // the further down it already is, the harder it gets
      const old = B[k] - h, soft = 1 - smooth(max * .35, max, old); const cut = bowl * soft; h = h - cut + lip * (old > 1 ? .35 : 1); const cap = B[k] + (o.top ?? 2.6); if (h > cap) h = Math.max(H[k], cap); if (B[k] - h > max) h = Math.min(H[k], B[k] - max); if (o.keep && B[k] - W[k] < -1.2 && h > H[k]) h = H[k]; moved += Math.abs(h - H[k]); H[k] = h; K[k] = Math.min(1, Math.max(K[k], (o.crack ?? 1) * smooth(2.1, .9, q) * (.7 + .5 * vn(px * .11, pz * .11 + sd)))); if (soot) S[k] = Math.min(1, Math.max(S[k], soot * smooth(1.9, .6, q)));
      if (cut > .2 && W[k] > h && B[k] > W[k] - 1.2) W[k] = Math.min(W[k], h + Math.min(.55, cut * .12) - .25); // a fresh hole is dry, but for what runs to the bottom of it
    }
    this.refresh(i0, j0, i1, j1); this.holes = this.holes || []; if (d > 1 && wd > -1.5) this.holes.push({ x: (x + x1) / 2, z: (z + z1) / 2, r: R + Math.sqrt(L2) / 2, t: 0 }); if (this.onDig) this.onDig(i0, j0, i1, j1); return moved * CELL * CELL;
  }
  // only cracks and soot, for something that hits hard and does not go in
  scar(x, z, r, k, soot = 0) { const i0 = this.ix(x - r), i1 = this.ix(x + r), j0 = this.ix(z - r), j1 = this.ix(z + r); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * N + i, px = (i + .5) * CELL - HALF, pz = (j + .5) * CELL - HALF, e = Math.hypot(px - x, pz - z) / r; if (e > 1) continue; const f = smooth(1, .2, e + .25 * vn(px * .2, pz * .2)); this.K[q] = Math.min(1, Math.max(this.K[q], k * f)); if (soot) this.S[q] = Math.min(1, Math.max(this.S[q], soot * f)); } this.refresh(i0, j0, i1, j1); }
  // on a wet night the street drains into whatever has been opened up in it
  step(dt) { if (!this.holes || !this.holes.length) return; this.ft = (this.ft || 0) + dt; if (this.ft < .35) return; const d = this.ft; this.ft = 0; const { H, W } = this, lv = this.level, up = this.st && this.st.rain ? .05 + .07 * this.st.rain : 0; for (let n = this.holes.length - 1; n >= 0; n--) { const o = this.holes[n]; o.t += d; if (o.t > 60 || !up) { this.holes.splice(n, 1); continue; } const i0 = this.ix(o.x - o.r), i1 = this.ix(o.x + o.r), j0 = this.ix(o.z - o.r), j1 = this.ix(o.z + o.r); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * N + i; if (W[k] < lv) { W[k] = Math.min(lv, W[k] + up * d * 1.6); this.dA[k * 4 + 1] = half(W[k]); } } this.tA.needsUpdate = true; } }
  dispose() { for (const L of this.lod) L.geo.dispose(); this.out.geometry.dispose(); this.tA.dispose(); this.tN.dispose(); this.tC.dispose(); if (this.group.parent) this.group.parent.remove(this.group); }
}

// the hills beyond the last street: rings of ground that start where the detailed part ends and grow coarser as they go
export class Hills {
  constructor(g, land, st) {
    this.g = g; const F = st.far, S = 40, R = 26, V = [], I = [], C = [], per = S * 4, q = t => { const u = t % per, e = u / S, k = Math.floor(e), f = e - k, a = -1 + 2 * f; return k === 0 ? [a, -1] : k === 1 ? [1, a] : k === 2 ? [-a, 1] : [-1, -a]; }; for (let j = 0; j <= R; j++) { const s = HALF * Math.pow(11, j / R) - (j ? 0 : .5); for (let i = 0; i < per; i++) { const [a, b] = q(i), x = a * s, z = b * s, h = j ? F(x, z) ?? -16 : land.at(x, z), e = 6 + s * .02, hx = (F(x + e, z) ?? -16) - (F(x - e, z) ?? -16), hz = (F(x, z + e) ?? -16) - (F(x, z - e) ?? -16); V.push(x, h, z); C.push(clamp(Math.hypot(hx, hz) / (2 * e), 0, 1.5)); } }
    for (let j = 0; j < R; j++) for (let i = 0; i < per; i++) { const a = j * per + i, b = j * per + (i + 1) % per, c = a + per, d = b + per; I.push(a, b, c, b, d, c); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); geo.setAttribute('aK', new THREE.Float32BufferAttribute(C, 1)); geo.setIndex(I); geo.computeVertexNormals();
    this.mat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, metalness: 0 }), { key: 'hills', uniforms: { uTown: { value: st.town ?? .5 }, uDry: { value: st.dry || 0 } }, vpars: 'attribute float aK;varying float vK;', vbegin: 'vK=aK;', fpars: 'varying float vK;uniform sampler2D tCloud,tGrunge;uniform float uTown,uDry;', fmap: `vec2 p=vWPos.xz;float d=length(vWPos-cameraPosition);vec4 a=texture2D(tCloud,p*.0021),b=texture2D(tCloud,p*.013),c=texture2D(tGrunge,p*.021);float rk=smoothstep(.62,.95,vK+(b.b-.5)*.5),wd=smoothstep(.30,.62,a.b+(b.r-.5)*.6);vec3 gr=mix(vec3(.040,.055,.022),vec3(.085,.085,.035),b.b),tr=mix(vec3(.010,.020,.009),vec3(.030,.045,.018),c.b),ro=mix(vec3(.085,.078,.068),vec3(.17,.155,.135),c.r);diffuseColor.rgb=mix(mix(gr,tr,wd),ro,rk)*(uDry>.5?1.5:.42);xAO=mix(1.,.55+.6*c.a,wd);xRough=.96;
      // houses up the slopes, as far as anybody has built: seen by their windows
      vec2 q=p/7.5,i=floor(q),f=fract(q)-.5;float h=h12(i),z=h12(floor(p/61.)+3.),lo=1.-smoothstep(30.,170.,vWPos.y);float on=step(1.-uTown*.26*lo*step(.30,z)*(1.-rk),h)*(1.-smoothstep(.10,.30,max(abs(f.x),abs(f.y))*max(1.,1.)));float far=smoothstep(500.,1500.,d);on=mix(on,uTown*.03*lo*step(.30,z)*(1.-rk),far);xEmis=mix(vec3(1.,.62,.30),vec3(.85,.93,1.),step(.72,h12(i+9.)))*on*(1.2+3.*h12(i+5.))*uTown;` }); this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; g.scene.add(this.mesh);
  }
  dispose() { this.g.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); }
}
