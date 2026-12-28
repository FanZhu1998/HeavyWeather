// From light to picture. In order: soft shadow where surfaces meet, light hanging in the air, glow from everything bright, a lens, a film stock.
import * as THREE from 'three';
import { G } from './gfx.js';
import { V3, clamp, lerp } from './util.js';
import { cube } from './grade.js';

const QV = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', HF = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
const IGN = 'float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}', T = v => ({ value: v }), v2 = () => new THREE.Vector2();
export const EMIT = 12; // lamps and fires that light the air around them

export class Post {
  constructor(g) {
    this.g = g; this.q = g.q; const M = (frag, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: 'varying vec2 vUv;' + frag, uniforms, defines: defines || {}, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    // ---- contact shadow: how much of the sky each point is hidden from by what stands next to it
    const nAO = this.nAO = this.q.ao | 0; if (nAO) {
      this.mAO = M(`uniform sampler2D a;uniform vec2 px,pj;uniform float asp;${IGN}
      vec3 vp(vec2 u){float z=textureLod(a,u,0.).a;return vec3((u*2.-1.)*pj*z,-z);}
      void main(){vec3 P=vp(vUv);float z=-P.z;if(z>620.){gl_FragColor=vec4(1.);return;}vec3 a1=vp(vUv+vec2(px.x,0.))-P,a2=P-vp(vUv-vec2(px.x,0.)),b1=vp(vUv+vec2(0.,px.y))-P,b2=P-vp(vUv-vec2(0.,px.y));vec3 N=normalize(cross(abs(a1.z)<abs(a2.z)?a1:a2,abs(b1.z)<abs(b2.z)?b1:b2));
       float R=mix(5.,13.,smoothstep(40.,260.,z)),rad=clamp(R/(2.*z*pj.y),5.*px.y,.16),ph=ign(gl_FragCoord.xy)*6.28318,s=0.;
       for(int i=0;i<${nAO};i++){float f=(float(i)+.5)/${nAO}.,an=ph+float(i)*2.39996;vec2 o=vec2(cos(an),sin(an))*(f*sqrt(f)*rad+px.y);vec3 V=vp(vUv+o*vec2(1./asp,1.))-P;float d2=dot(V,V),vn=dot(V,N)-.0035*z-.02;s+=max(vn,0.)*R/(d2+R*.05)*max(1.-d2/(R*R*1.7),0.);}
       gl_FragColor=vec4(vec3(clamp(1.-s*${(1.15 / nAO).toFixed(4)},0.,1.)),1.);}`, { a: T(null), px: T(v2()), pj: T(v2()), asp: T(1) });
      this.mAOb = M(`uniform sampler2D a,o;uniform vec2 d;void main(){float z=textureLod(a,vUv,0.).a,s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 u=vUv+d*float(i);float q=textureLod(a,u,0.).a,k=exp(-abs(q-z)*22./(z+4.)-float(i*i)*.09);s+=texture2D(o,u).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`, { a: T(null), o: T(null), d: T(v2()) }); }
    // ---- light in the air: walk out along each line of sight and ask, at every step, whether the sun can see this bit of rain
    const nV = this.nV = this.q.vol | 0; if (nV) {
      this.uV = { ...G, a: T(null), tSh: T(null), uShM: T(new THREE.Matrix4()), uHas: T(0), pj: T(v2()), uW: T(new THREE.Matrix4()), uE: T(V3()), uAir: T(new THREE.Vector4(.004, .02, .7, 1)), uAirC: T(new THREE.Color(1, 1, 1)), uHaze: T(new THREE.Color(0, 0, 0)), uGob: T(new THREE.Vector4(.011, .5, .1, 1)), uGDir: T(V3(0, 1, 0)), uN: T(nV), uEm: T(Array.from({ length: EMIT }, () => new THREE.Vector4(0, -999, 0, 1))), uEC: T(Array.from({ length: EMIT }, () => new THREE.Color(0, 0, 0))), uEN: T(0) };
      this.mVol = M(`
      #include <packing>
      uniform sampler2D a,tSh,tCloud;uniform mat4 uShM,uW;uniform vec2 pj;uniform vec3 uE,uSunDir,uSunCol,uAirC,uHaze,uFlashCol,uGDir;uniform vec4 uAir,uGob,uEm[${EMIT}];uniform vec3 uEC[${EMIT}];uniform float uHas,uTime,uFlash;uniform int uN,uEN;
      float b4(vec2 p){ivec2 i=ivec2(p)&3;int v=i.x+i.y*4;const float M[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (M[v]+.5)/16.;}
      float lit(vec3 w){vec4 c=uShM*vec4(w,1.);c.xyz/=c.w;vec2 e=abs(c.xy-.5);float m=max(e.x,e.y);if(m>.5||c.z>1.)return 1.;float s=step(c.z-.002,unpackRGBAToDepth(textureLod(tSh,c.xy,0.)));return mix(s,1.,smoothstep(.42,.5,m));}
      void main(){float z=textureLod(a,vUv,0.).a;vec3 v=vec3((vUv*2.-1.)*pj,-1.);float vl=length(v);vec3 rd=(uW*vec4(v/vl,0.)).xyz;float L=min(z*vl,430.),j=b4(gl_FragCoord.xy);
       float c=dot(rd,uSunDir),g=uAir.z,ph=.28+(1.-g*g)/pow(max(1.+g*g-2.*g*c,.01),1.5)*.22;vec3 S=vec3(0.),K=uSunCol*uAirC*ph*uAir.w;float T=1.,t0=0.;vec2 wd=vec2(uTime*.0065,uTime*.0022);vec3 gx=normalize(cross(uGDir,vec3(.01,1.,.02))),gy=cross(gx,uGDir);
       for(int i=0;i<${nV};i++){if(i>=uN)break;float f=(float(i)+1.)/float(uN),t1=L*f*mix(f,1.,.35),dt=t1-t0,t=t0+dt*j;t0=t1;vec3 p=uE+rd*t;if(p.y<-.5)break;
        float n=textureLod(tCloud,p.xz*.0052+wd,0.).r*.75+textureLod(tCloud,vec2(p.x+p.z,p.y*1.6)*.0078-wd*1.7,0.).b*.65,d=uAir.x*exp(-max(p.y,0.)*uAir.y)*(.12+2.1*n*n);float s=uHas>.5?lit(p):1.,e=exp(-d*dt);if(s>.01&&uGob.w>0.){vec2 gq=vec2(dot(p,gx),dot(p,gy))*uGob.x+wd*.35;float gb=textureLod(tCloud,gq,1.).r*.66+textureLod(tCloud,gq*2.3+.4,1.).g*.34;s*=mix(1.,smoothstep(uGob.y-uGob.z,uGob.y+uGob.z,gb)*1.9,uGob.w);}S+=T*(1.-e)*(K*s+uHaze+uFlashCol*uFlash*(.05+.30*s));T*=e;}
       // a lamp in fog has an exact answer, so it needs no steps
       for(int i=0;i<${EMIT};i++){if(i>=uEN)break;vec3 q=uEm[i].xyz-uE;float b=dot(q,rd),h=sqrt(max(dot(q,q)-b*b,0.)+uEm[i].w);S+=uEC[i]*(atan((L-b)/h)+atan(b/h))/(h*(1.+h*h*.0036));}
       if(any(isnan(S)))S=vec3(0.);gl_FragColor=vec4(min(S,vec3(24.)),z);}`, this.uV);
      // the steps were staggered over blocks of four by four, so averaging one block takes the stagger out again
      this.mVolB = M(`uniform sampler2D a;uniform vec2 px;void main(){float z=texture2D(a,vUv).a,w=0.;vec3 s=vec3(0.);for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec4 q=textureLod(a,vUv+(vec2(x,y)-1.5)*px,0.);float k=1./(1.+abs(q.a-z)*26./(z+3.));s+=q.rgb*k;w+=k;}gl_FragColor=vec4(s/w,z);}`, { a: T(null), px: T(v2()) }); }
    // ---- glow. The brightest single dots are held back so they cannot sparkle, then everything is spread through seven sizes of blur
    this.mBright = M(`uniform sampler2D a,p,y;uniform vec2 px;uniform float th;
     vec4 g(vec2 u){vec4 s=texture2D(a,u),q=texture2D(p,u);vec3 c=s.rgb*(1.-clamp(q.a,0.,1.))+q.rgb;c+=texture2D(y,u).rgb*.6;float l=max(c.r,max(c.g,c.b));if(!(l<1e4))return vec4(0.);c*=min(1.,46./max(l,1e-3));l=min(l,46.);float w=1./(1.+l*.35);return vec4(c*w,w);}
     void main(){vec4 c=g(vUv+px*vec2(-.5,-.5))+g(vUv+px*vec2(.5,-.5))+g(vUv+px*vec2(-.5,.5))+g(vUv+px*vec2(.5,.5));c.rgb/=c.a;float l=max(c.r,max(c.g,c.b)),kn=th*.8,s=clamp(l-th+kn,0.,2.*kn);s=s*s/(4.*kn);gl_FragColor=vec4(c.rgb*(max(s,l-th)/max(l,1e-3)+.012),1.);}`, { a: T(null), p: T(null), y: T(null), px: T(v2()), th: T(1) });
    this.mDown = M(`uniform sampler2D a;uniform vec2 px;void main(){vec3 c=texture2D(a,vUv).rgb*.125;c+=(texture2D(a,vUv+px).rgb+texture2D(a,vUv-px).rgb+texture2D(a,vUv+px*vec2(1,-1)).rgb+texture2D(a,vUv+px*vec2(-1,1)).rgb)*.125;c+=(texture2D(a,vUv+px*vec2(2,0)).rgb+texture2D(a,vUv-px*vec2(2,0)).rgb+texture2D(a,vUv+px*vec2(0,2)).rgb+texture2D(a,vUv-px*vec2(0,2)).rgb)*.0625;c+=(texture2D(a,vUv+px*2.).rgb+texture2D(a,vUv-px*2.).rgb+texture2D(a,vUv+px*vec2(2,-2)).rgb+texture2D(a,vUv+px*vec2(-2,2)).rgb)*.03125;gl_FragColor=vec4(c,1.);}`, { a: T(null), px: T(v2()) });
    this.mUp = M(`uniform sampler2D a,b;uniform vec2 px;uniform vec3 k;void main(){vec3 c=texture2D(a,vUv).rgb*4.;c+=(texture2D(a,vUv+px*vec2(1,0)).rgb+texture2D(a,vUv-px*vec2(1,0)).rgb+texture2D(a,vUv+px*vec2(0,1)).rgb+texture2D(a,vUv-px*vec2(0,1)).rgb)*2.;c+=texture2D(a,vUv+px).rgb+texture2D(a,vUv-px).rgb+texture2D(a,vUv+px*vec2(1,-1)).rgb+texture2D(a,vUv+px*vec2(-1,1)).rgb;gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*k,1.);}`, { a: T(null), b: T(null), px: T(v2()), k: T(V3(1, 1, 1)) });
    // the sideways flare a wide-screen lens gives a hard light
    this.mStreak = M(`uniform sampler2D a;uniform vec2 d;uniform float th;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-abs(float(i))*.34);vec3 c=texture2D(a,vUv+d*float(i)).rgb;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/max(l,1e-3);}s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`, { a: T(null), d: T(v2()), th: T(0) });
    this.mRays = M(`uniform sampler2D a,p;uniform vec2 s;uniform float k,asp;${IGN}
     void main(){vec2 d=(s-vUv);float L=length(d*vec2(asp,1.));vec2 st=d/20.*min(1.,.85/max(L,.001));vec2 u=vUv+st*ign(gl_FragCoord.xy);vec3 c=vec3(0.);float w=1.;for(int i=0;i<20;i++){vec4 q=texture2D(a,u);float sk=step(3000.,q.a)*(1.-clamp(texture2D(p,u).a,0.,1.));c+=min(q.rgb,vec3(6.))*sk*w;w*=.93;u+=st;}gl_FragColor=vec4(c/20.*k*exp(-L*1.5),1.);}`, { a: T(null), p: T(null), s: T(v2()), k: T(1), asp: T(1) });
    // ---- a long lens, wide open: only used while the camera is telling a story
    const nD = this.nD = this.q.dof | 0; if (nD) this.mDof = M(`uniform sampler2D a,p;uniform vec2 px;uniform vec3 f;uniform float asp;${IGN}
     float coc(float z){float d=z-f.x;return clamp((abs(d)-f.x*f.z)*f.y/max(z,1.),0.,1.);}
     void main(){vec4 s0=textureLod(a,vUv,0.);float c0=coc(s0.a),R=.017;vec3 s=vec3(0.);float w=0.,m=0.,ph=ign(gl_FragCoord.xy)*6.28318,nr=s0.a*.97-1.;
      for(int i=0;i<${nD};i++){float r=sqrt((float(i)+.5)/${nD}.),an=ph+float(i)*2.39996;vec2 u=vUv+vec2(cos(an)/asp,sin(an))*r*R;vec4 q=textureLod(a,u,0.),e=texture2D(p,u);float c=coc(q.a);c=q.a>s0.a?min(c,c0*1.1):c;float k=smoothstep(r-.18,r+.02,c)+.0005;vec3 h=q.rgb*(1.-clamp(e.a,0.,1.))+e.rgb;h=min(h,vec3(30.));k*=1.+max(h.r,max(h.g,h.b))*.12;s+=h*k;w+=k;m+=q.a<nr?smoothstep(r-.18,r+.02,c):0.;}
      gl_FragColor=vec4(s/w,m/${nD}.);}` /* how blurred this spot is of itself is asked again at full size, or a cable against the sky would come out as a row of dashes; what is kept here is only what spills over from something nearer */, { a: T(null), p: T(null), px: T(v2()), f: T(V3(60, 0, .1)), asp: T(1) });
    this.mFinal = M(`precision highp sampler3D;uniform sampler2D a,p,b,y,o,v,h_,df,tCloud,tDrips;uniform sampler3D l0,l1;uniform vec2 px,res,vpx;uniform vec4 sh[3];uniform vec2 shs[3];uniform vec4 uRoar,uHeat[2];uniform float uT,uExp,uSat,uCon,uBloom,uRay,uVig,uPunch,uAb,uHurt,uLens,uMix,uAO,uVol,uDof,uHal,uStr,uGrain;uniform vec3 uLift,uGain,uHurtC,uAOc;
     #ifdef DOF
     uniform vec3 uDf;float blurK(vec2 u,float z){return max(smoothstep(.04,.42,clamp((abs(z-uDf.x)-uDf.x*uDf.z)*uDf.y/max(z,1.),0.,1.)),smoothstep(.04,.42,texture2D(df,u).a))*uDof;}
     #endif
     vec3 S(vec2 u){vec4 s=texture2D(a,u);
     #ifdef AO
      {float l=max(s.r,max(s.g,s.b)),k=mix(1.,texture2D(o,u).r,uAO*(1.-smoothstep(.9,3.2,l)));s.rgb*=mix(uAOc,vec3(1.),k)*k*.35+k*.65;}
     #endif
     #ifdef DOF
      if(uDof>.001)s.rgb=mix(s.rgb,texture2D(df,u).rgb,blurK(u,s.a));
     #endif
      vec4 q=texture2D(p,u);vec3 c=s.rgb*(1.-clamp(q.a,0.,1.))+q.rgb;
     #ifdef VOL
      {vec2 g=u/vpx-.5,i=floor(g),f=g-i;vec3 m=vec3(0.);float w=0.;for(int y_=0;y_<2;y_++)for(int x_=0;x_<2;x_++){vec4 e=textureLod(v,(i+vec2(x_,y_)+.5)*vpx,0.);float k=(x_==0?1.-f.x:f.x)*(y_==0?1.-f.y:f.y)*(1./(.02+abs(e.a-s.a)/(s.a+2.)))+1e-4;m+=e.rgb*k;w+=k;}c+=m/w*uVol;}
     #endif
      return c;}
     vec3 fx(vec2 u){vec3 m=S(u);vec3 A=texture2D(a,u+px*vec2(-.5,-.5)).rgb,B=texture2D(a,u+px*vec2(.5,.5)).rgb,C=texture2D(a,u+px*vec2(.5,-.5)).rgb,D=texture2D(a,u+px*vec2(-.5,.5)).rgb;vec3 w=vec3(.3,.59,.11);float a_=dot(A,w),b_=dot(B,w),c_=dot(C,w),d_=dot(D,w);a_/=1.+a_;b_/=1.+b_;c_/=1.+c_;d_/=1.+d_;float mn=min(min(a_,b_),min(c_,d_)),mx=max(max(a_,b_),max(c_,d_));if(mx-mn<.05)return m;vec2 di=vec2(-(a_+c_-d_-b_),(a_+d_-c_-b_));di=di/(min(abs(di.x),abs(di.y))+.02);di=clamp(di,-4.,4.)*px;return .5*(S(u+di*-.1667)+S(u+di*.1667));}
     // two ways of running out of film, half of each: one keeps the hue, the other lets fire go yellow and then white
     vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;v=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
     vec3 tone(vec3 c){vec3 A=aces(c);float m=max(c.r,max(c.g,c.b)),q=clamp(m*(2.51*m+.03)/(m*(2.43*m+.59)+.14),0.,1.);vec3 r=c/max(m,1e-5);r=mix(r,vec3(1.),pow(clamp(m*.11,0.,1.),1.4));return mix(A,r*q,.5);}
     float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
     void main(){vec2 u=vUv;float asp=res.x/res.y;vec2 cc=u-.5;
      for(int i=0;i<3;i++){vec2 d=(u-sh[i].xy)*vec2(asp,1.);float r=length(d);float w=(r-sh[i].z)/max(shs[i].x,.001);float k=exp(-w*w)*sh[i].w;u-=normalize(d+1e-5)*k*vec2(1./asp,1.);}
      // hot air above a fire: what is seen through it swims
      for(int i=0;i<2;i++)if(uHeat[i].w>.0002){vec2 d=(u-uHeat[i].xy)*vec2(asp,1.)*uHeat[i].z;d.y*=d.y<0.?1.3:.72;float q=dot(d,d);if(q<1.){vec2 w=vec2(texture2D(tCloud,vec2(u.x*asp,u.y)*uHeat[i].z*.34-vec2(0.,uT*.23)).b,texture2D(tCloud,vec2(u.x*asp,u.y)*uHeat[i].z*.41+vec2(.37,-uT*.31)).b)-.5;u+=w*uHeat[i].w*(1.-q)*(1.-q);}}
      if(uRoar.z>.001){vec2 d=(u-uRoar.xy)*vec2(asp,1.);float r=length(d)+1e-4;float w=sin(r*74.-uT*62.)*.6+sin(r*41.-uT*39.+2.)*.5;u+=d/r*w*uRoar.z*exp(-r*uRoar.w)*smoothstep(.0,.05,r)*vec2(1./asp,1.);}
      if(uLens>.001){vec4 dr=texture2D(tDrips,vUv*vec2(asp,1.)*.42+vec2(0.,uT*.018));float m=smoothstep(.62,.9,texture2D(tCloud,vUv*.8+3.).r+uLens*.4)*dr.b;u+=(dr.rg-.5)*.016*m*smoothstep(.34,.8,length(cc));}
      vec3 c;
      if(uPunch>.004){c=vec3(0.);for(int i=0;i<6;i++){float k=1.-uPunch*.085*(float(i)+h(gl_FragCoord.xy+uT))/6.;c+=S((u-.5)*k+.5);}c/=6.;}
      else{
      #ifdef FXAA
       c=fx(u);
      #else
       c=S(u);
      #endif
      }
      {vec2 o_=cc*(uAb*dot(cc,cc)*4.+.0011*smoothstep(.18,.6,dot(cc,cc)*2.));if(dot(o_,o_)>1e-8){vec4 m_=texture2D(a,u),p_=texture2D(a,u+o_),n_=texture2D(a,u-o_);float k_=1.; // the fringe belongs to what is sharp: a blurred street has none
      #ifdef DOF
       if(uDof>.001)k_=1.-min(1.,blurK(u,m_.a)*2.);
      #endif
       c.r=max(c.r+(min(p_.r,24.)-min(m_.r,24.))*k_,0.);c.b=max(c.b+(min(n_.b,24.)-min(m_.b,24.))*k_,0.);}}
      vec3 bl=texture2D(b,u).rgb;c+=bl*uBloom+texture2D(y,u).rgb*uRay+texture2D(h_,u).rgb*uStr;
      // light that gets through the film, bounces off the back and comes up red
      c+=vec3(1.,.26,.07)*max(dot(bl,vec3(.45,.45,.1))-.05,0.)*uHal;
      c=c*uGain+uLift*.02;c*=uExp;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);c=max(c,0.);c=pow(c/.18,vec3(uCon))*.18;
      float v_=1.-uVig*smoothstep(.22,1.,length(cc*vec2(mix(1.,asp,.35),1.))*1.25);c*=v_;c=mix(c,c*uHurtC+uHurtC*.05,uHurt*smoothstep(.15,.75,length(cc)));
      c=tone(c*1.65);c=mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
      vec3 q=clamp(c,0.,1.)*(31./32.)+.5/32.;c=texture(l0,q).rgb;if(uMix>.004)c=mix(c,texture(l1,q).rgb,uMix);
      // grain: coarser than a pixel, strongest in the middle tones, never the same twice
      {vec2 g=gl_FragCoord.xy*uGrain;float n=h(floor(g)+fract(uT*7.13)*61.)+h(floor(g*.5+.37)+fract(uT*5.7)*83.)-1.,y_=dot(c,vec3(.3,.59,.11));c+=n*.032*(.35+1.5*y_*(1.-y_));}
      gl_FragColor=vec4(c,1.);}`,
      { a: T(null), p: T(null), b: T(null), y: T(null), o: T(null), v: T(null), h_: T(null), df: T(null), l0: T(null), l1: T(null), tCloud: G.tCloud, tDrips: G.tDrips, px: T(v2()), vpx: T(v2()), res: T(v2()), sh: T([0, 1, 2].map(() => new THREE.Vector4(0, 0, -9, 0))), shs: T([0, 1, 2].map(() => new THREE.Vector2(.01, 0))), uT: G.uTime, uExp: T(1), uSat: T(1), uCon: T(1), uBloom: T(.5), uRay: T(.5), uVig: T(.3), uPunch: T(0), uAb: T(0), uHurt: T(0), uLens: T(0), uRoar: T(new THREE.Vector4(.5, .5, 0, 3)), uHeat: T([0, 1].map(() => new THREE.Vector4(.5, .5, 1, 0))), uLift: T(new THREE.Color()), uGain: T(new THREE.Color(1, 1, 1)), uHurtC: T(new THREE.Color(1, .3, .2)), uMix: T(0), uAO: T(1), uVol: T(1), uDof: T(0), uDf: T(V3(60, 0, .34)), uHal: T(.05), uStr: T(.2), uGrain: T(1), uAOc: T(new THREE.Color(.55, .62, .8)) },
      { ...(this.q.msaa ? {} : { FXAA: 1 }), ...(nAO ? { AO: 1 } : {}), ...(nV ? { VOL: 1 } : {}), ...(nD ? { DOF: 1 } : {}) });
    const k = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); k.needsUpdate = true; this.none = k; const w = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); w.needsUpdate = true; this.full = w; this.look = 'dock'; this.focus = { z: 80, k: 0, to: 0 }; this.em = new Float32Array(260 * 8); this.en = 0; this.top = Array.from({ length: EMIT + 1 }, () => ({ i: 0, w: 0 }));
  }
  size(W, H) {
    this.drop(); this.W = W; this.H = H; const R = (w, h, o) => new THREE.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), { ...HF, ...o }), B8 = { type: THREE.UnsignedByteType };
    this.rays = R(W >> 2, H >> 2); if (this.nAO) this.ao = [R(W >> 1, H >> 1, B8), R(W >> 1, H >> 1, B8)]; if (this.nV) this.vol = [R(W >> 2, H >> 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), R(W >> 2, H >> 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })]; if (this.nD) this.dof = R(W >> 1, H >> 1); this.st = [R(W >> 3, H >> 3), R(W >> 3, H >> 3)];
    this.bl = []; let w = W >> 1, h = H >> 1; for (let i = 0; i < 7 && Math.min(w, h) > 5; i++) { this.bl.push(R(w, h), R(w, h)); w >>= 1; h >>= 1; }
  }
  drop() { for (const t of [this.rays, this.dof, ...(this.ao || []), ...(this.vol || []), ...(this.st || []), ...(this.bl || [])]) t && t.dispose(); }
  // something that lights the air round it, this frame only
  emit(x, y, z, c, i, r = 3) { if (this.en >= 260) return; const k = this.en++ * 8, E = this.em; E[k] = x; E[k + 1] = y; E[k + 2] = z; E[k + 3] = r; E[k + 4] = c[0] * i; E[k + 5] = c[1] * i; E[k + 6] = c[2] * i; E[k + 7] = i * Math.max(c[0], c[1], c[2]); }
  run(dt) {
    const g = this.g, r = g.r, c = g.cam, W = g.W, H = g.H, A = g.pic || g.main.texture, P = g.part.texture, gr = g.grade, lite = g.lite | 0; let u; const ty = Math.tan(c.fov * Math.PI / 360) / (c.zoom || 1), tx = ty * W / H;
    if (this.nAO && !lite) { u = this.mAO.uniforms; u.a.value = A; u.px.value.set(2 / W, 2 / H); u.pj.value.set(tx, ty); u.asp.value = W / H; g.pass(this.mAO, this.ao[0]); u = this.mAOb.uniforms; u.a.value = A; u.o.value = this.ao[0].texture; u.d.value.set(2 / W, 0); g.pass(this.mAOb, this.ao[1]); u.o.value = this.ao[1].texture; u.d.value.set(0, 2 / H); g.pass(this.mAOb, this.ao[0]); }
    if (this.nV) {
      u = this.uV; const sh = g.sun.shadow; u.a.value = A; u.pj.value.set(tx, ty); u.uW.value.copy(c.matrixWorld); u.uE.value.copy(c.position); if (sh.map) { u.tSh.value = sh.map.texture; u.uShM.value.copy(sh.matrix); u.uHas.value = 1; } else u.uHas.value = 0; u.uN.value = lite ? Math.max(6, this.nV >> 1) : this.nV; const air = gr.air || [.004, .02, .7, 1]; u.uAir.value.set(...air); u.uAirC.value.copy(gr.airC || WHITE); u.uHaze.value.copy(gr.haze || BLACK); u.uGob.value.set(...(gr.gobo || [.011, .5, .1, 0])); u.uGDir.value.copy(G.uSunDir.value); u.uGDir.value.y = Math.max(u.uGDir.value.y, gr.slant || .5); u.uGDir.value.normalize();
      // the dozen lamps that matter most from here. The last of them are faded by how nearly they missed the cut, so none ever blinks in or out
      const cp = c.position, E = this.em, T = this.top, fw = c.matrixWorld.elements, k = gr.lamp ?? .05; for (const q of T) q.w = 0; for (let e = 0; e < this.en; e++) { const o = e * 8, dx = E[o] - cp.x, dy = E[o + 1] - cp.y, dz = E[o + 2] - cp.z, d = Math.hypot(dx, dy, dz), f = -(dx * fw[8] + dy * fw[9] + dz * fw[10]) / (d + 1), w = E[o + 7] / (24 + d) * (.25 + .75 * clamp(f * 2.2 + .3, 0, 1)); if (w <= T[EMIT].w) continue; let j = EMIT; while (j > 0 && T[j - 1].w < w) { T[j].i = T[j - 1].i; T[j].w = T[j - 1].w; j--; } T[j].i = o; T[j].w = w; } let n = 0; const cut = T[EMIT].w; for (let i = 0; i < EMIT; i++) { const q = T[i]; if (q.w <= 0) break; const o = q.i, dx = E[o] - cp.x, dy = E[o + 1] - cp.y, dz = E[o + 2] - cp.z, dd = Math.hypot(dx, dy, dz), f = -(dx * fw[8] + dy * fw[9] + dz * fw[10]) / (dd + 1), a = (cut > 0 ? clamp((q.w / cut - 1) * 2.2, 0, 1) : 1) * k * (.12 + .88 * clamp(f * 1.8 + .5, 0, 1)) * (.15 + .85 * clamp(dd / 46 - .12, 0, 1)); u.uEm.value[i].set(E[o], E[o + 1], E[o + 2], E[o + 3] * E[o + 3]); u.uEC.value[i].setRGB(E[o + 4] * a, E[o + 5] * a, E[o + 6] * a); n++; } u.uEN.value = n;
      g.pass(this.mVol, this.vol[0]); u = this.mVolB.uniforms; u.a.value = this.vol[0].texture; u.px.value.set(4 / W, 4 / H); g.pass(this.mVolB, this.vol[1]);
    } this.en = 0;
    const F = this.focus; F.k += (F.to - F.k) * (1 - Math.exp(-dt * (F.to > F.k ? 7 : 4))); const dof = this.nD && !lite && F.k > .02; if (dof) { u = this.mDof.uniforms; u.a.value = A; u.p.value = P; u.px.value.set(2 / W, 2 / H); u.f.value.set(F.z, F.k, F.w || .34); u.asp.value = W / H; g.pass(this.mDof, this.dof); }
    // the sun itself, when it is in the picture
    const v = G.uSunDir.value.clone().multiplyScalar(4000).add(c.position).project(c), front = G.uSunDir.value.dot(c.getWorldDirection(V3())) > 0, on = front && gr.rays > .01 && Math.abs(v.x) < 1.7 && Math.abs(v.y) < 1.7;
    u = this.mRays.uniforms; u.a.value = A; u.p.value = P; u.s.value.set(v.x * .5 + .5, v.y * .5 + .5); u.asp.value = c.aspect; u.k.value = on ? 1 - clamp(Math.max(Math.abs(v.x), Math.abs(v.y)) - 1, 0, .7) / .7 : 0; if (on) g.pass(this.mRays, this.rays);
    const b = this.bl, n = b.length / 2; u = this.mBright.uniforms; u.a.value = A; u.p.value = P; u.y.value = this.nV ? this.vol[1].texture : this.none; u.px.value.set(1 / W, 1 / H); u.th.value = gr.th ?? 1; g.pass(this.mBright, b[0]);
    for (let i = 1; i < n; i++) { u = this.mDown.uniforms; const s = b[(i - 1) * 2]; u.a.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); g.pass(this.mDown, b[i * 2]); }
    { const s = b[Math.min(2, n - 1) * 2]; u = this.mStreak.uniforms; u.a.value = s.texture; u.th.value = 1.1; u.d.value.set(1.6 / s.width, 0); g.pass(this.mStreak, this.st[0]); u.a.value = this.st[0].texture; u.th.value = 0; u.d.value.set(9 / s.width, 0); g.pass(this.mStreak, this.st[1]); }
    // each wider blur counts for a little less, and leans further towards the colour of the air
    const tn = gr.glow || WHITE; let prev = b[(n - 1) * 2]; for (let i = n - 2; i >= 0; i--) { u = this.mUp.uniforms; u.a.value = prev.texture; u.b.value = b[i * 2].texture; u.px.value.set(1 / prev.width, 1 / prev.height); const k = i > 2 ? .84 : .93; u.k.value.set(k * lerp(1, tn.r, .5), k * lerp(1, tn.g, .5), k * lerp(1, tn.b, .5)); g.pass(this.mUp, b[i * 2 + 1]); prev = b[i * 2 + 1]; }
    u = this.mFinal.uniforms; u.a.value = A; u.p.value = P; u.b.value = prev.texture; u.y.value = on ? this.rays.texture : this.none; u.o.value = this.nAO && !lite ? this.ao[0].texture : this.full; u.v.value = this.nV ? this.vol[1].texture : this.none; u.h_.value = this.st[1].texture; u.df.value = dof ? this.dof.texture : this.none; u.uDof.value = dof ? 1 : 0; u.uDf.value.set(F.z, F.k, F.w || .34); u.vpx.value.set(1 / (W >> 2), 1 / (H >> 2)); u.px.value.set(1 / W, 1 / H); u.res.value.set(W, H);
    const sl = g.slow || 0; u.l0.value = cube(this.look); u.l1.value = cube('silver'); u.uMix.value = clamp(.62 * sl + (g.silver || 0), 0, .9); u.uExp.value = gr.exp; u.uSat.value = gr.sat; u.uCon.value = gr.con; u.uBloom.value = gr.bloom / Math.max(1, n * .55); u.uRay.value = gr.rays; u.uVig.value = gr.vig + .26 * sl; u.uLift.value.copy(gr.lift); u.uGain.value.copy(gr.gain); u.uPunch.value = g.punch; u.uAb.value = g.aberr * .55 + .004 * sl; u.uHurt.value = g.hurt; u.uLens.value = Math.min(1.05, (gr.lens || 0) + g.splat); u.uAO.value = gr.ao ?? .85; u.uVol.value = gr.vol ?? 1; u.uHal.value = gr.hal ?? .05; u.uStr.value = gr.str ?? .25; u.uGrain.value = clamp(844 / (H / (g.dpr || 1)), .7, 1.2) / Math.max(1, g.dpr * .75);
    for (let i = 0; i < 2; i++) { const h = g.heat[i], U = u.uHeat.value[i]; h.t += dt; const k = h.t / h.life; if (k < 1 && !lite) { const q = this._hp = (this._hp || V3()).copy(h.p); q.y += h.t * 4; const d = Math.max(20, q.distanceTo(c.position)); q.project(c); U.set(q.x * .5 + .5, q.y * .5 + .5, d * ty * 2 / (h.r * (1 + .5 * k)), q.z < 1 ? h.k * Math.min(1, h.t * 8) * (1 - k) * Math.min(.05, h.r / d * .05) : 0); } else U.w = 0; }
    { const R = g.roar; if (R.k > .01) { const q = this._rp = (this._rp || V3()).copy(R.p).project(c), d = Math.max(20, R.p.distanceTo(c.position)); u.uRoar.value.set(q.x * .5 + .5, q.y * .5 + .5, q.z < 1 ? R.k * .0042 : 0, clamp(d * .034, 1.6, 6)); } else u.uRoar.value.z = 0; }
    for (let i = 0; i < 3; i++) { const s = g.shock[i]; s.t += dt; const k = s.t / s.life; if (k < 1) { const q = s.p.clone().project(c), d = Math.max(20, s.p.distanceTo(c.position)); const rad = s.size * Math.pow(k, .55) / d / Math.tan(c.fov * Math.PI / 360) * .5; u.sh.value[i].set(q.x * .5 + .5, q.y * .5 + .5, rad, s.str * .6 * (1 - k) * (1 - k) * (q.z < 1 ? 1 : 0)); u.shs.value[i].x = .012 + rad * .16; } else u.sh.value[i].w = 0; }
    g.pass(this.mFinal, null);
  }
}
const WHITE = new THREE.Color(1, 1, 1), BLACK = new THREE.Color(0, 0, 0);
