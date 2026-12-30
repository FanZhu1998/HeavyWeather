// Every surface texture in the game is painted here by the GPU at load, at full resolution, so nothing is downloaded.
import * as THREE from 'three';

const LIB = `
precision highp float; precision highp int;
varying vec2 vUv; uniform vec4 uP;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float gr(vec2 i,vec2 f,vec2 o,vec2 per,float s){vec2 g=h22(mod(i+o,per)+s*17.31)-.5;return dot(normalize(g+1e-4),f-o);}
float pn(vec2 p,vec2 per,float s){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(gr(i,f,vec2(0,0),per,s),gr(i,f,vec2(1,0),per,s),u.x),mix(gr(i,f,vec2(0,1),per,s),gr(i,f,vec2(1,1),per,s),u.x),u.y)*1.42;}
float fbm(vec2 p,vec2 per,int o,float s){float v=0.,a=.5;for(int i=0;i<o;i++){v+=a*pn(p,per,s+float(i)*3.7);p*=2.;per*=2.;a*=.5;}return v;}
float ridg(vec2 p,vec2 per,int o,float s){float v=0.,a=.5;for(int i=0;i<o;i++){v+=a*(1.-abs(pn(p,per,s+float(i)*3.7))*2.);p*=2.;per*=2.;a*=.5;}return v;}
vec4 voro(vec2 p,vec2 per,float s,float jit){vec2 i=floor(p),f=p-i;float a=9.,b=9.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec2 c=mod(i+o,per);vec2 r=o+.5+(h22(c+s*7.7)-.5)*jit-f;float d=dot(r,r);if(d<a){b=a;a=d;id=c;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b),id);}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
`;

// Skin on a 16 m tile, set out like a circuit: long flush seams with 45-degree jogs, clipped covers, slanted slots and pairs of hair-fine
// channels ending in a dot, with calm shell left between them.
const ARMOUR = LIB + `
const vec4 SG[27]=vec4[27](vec4(0.,4.2,5.,4.2),vec4(5.,4.2,6.,5.2),vec4(6.,5.2,12.6,5.2),vec4(12.6,5.2,13.6,4.2),vec4(13.6,4.2,16.,4.2),vec4(0.,10.6,8.2,10.6),vec4(8.2,10.6,9.4,11.8),vec4(9.4,11.8,13.,11.8),vec4(13.,11.8,14.2,10.6),vec4(14.2,10.6,16.,10.6),vec4(3.4,4.2,3.4,8.2),vec4(3.4,8.2,2.4,9.2),vec4(2.4,9.2,2.4,10.6),vec4(10.8,5.2,10.8,11.8),vec4(7.,10.6,7.,13.6),vec4(7.,13.6,8.,14.6),vec4(8.,14.6,8.,18.2),vec4(8.,2.2,7.2,3.),vec4(7.2,3.,7.2,5.2),vec4(12.2,11.8,12.2,19.),vec4(12.2,3.,13.2,4.),vec4(13.2,4.,13.2,4.6),vec4(14.6,4.2,14.6,8.6),vec4(-1.4,7.4,3.4,7.4),vec4(10.8,8.6,14.6,8.6),vec4(8.,2.2,12.2,2.2),vec4(0.,13.9,-3.8,13.9));
const float SK[27]=float[27](1.,0.,1.,0.,1.,1.,0.,1.,0.,0.,1.,0.,0.,1.,1.,0.,1.,0.,0.,1.,0.,0.,1.,2.,2.,2.,2.);
const vec4 CV[6]=vec4[6](vec4(5.7,7.6,1.25,0.85),vec4(1.9,12.4,1.1,0.8),vec4(10.1,14.4,1.25,0.7),vec4(4.7,1.9,1.45,0.9),vec4(14.4,1.6,0.85,1.25),vec4(9.,8.2,0.6,0.6));
const vec4 VT[3]=vec4[3](vec4(4.8,13.2,1.15,0.7),vec4(12.7,6.9,1.1,0.7),vec4(10.,3.7,1.,0.5));
const vec4 RB[7]=vec4[7](vec4(1.,5.7,0.09,0.95),vec4(1.45,5.7,0.09,0.95),vec4(1.9,5.7,0.09,0.95),vec4(15.3,12.4,0.09,0.95),vec4(8.9,13.1,0.7,0.08),vec4(14.,9.6,0.8,0.07),vec4(14.,9.95,0.8,0.07));
vec2 near(vec2 d){return d-16.*floor(d/16.+.5);}
float H(vec2 m,out float cav,out float tone){
 float h=0.;cav=1.;tone=.5;
 for(int i=0;i<27;i++){vec2 a=SG[i].xy,b=SG[i].zw,c=(a+b)*.5,d=b-a;float L=length(d);d/=L;vec2 q=near(m-c);float t=dot(q,d),n=q.x*-d.y+q.y*d.x;float o=max(abs(t)-L*.5,0.),r=length(vec2(o,n));
  if(SK[i]>1.5){for(int k=-1;k<=1;k+=2){float z=length(vec2(max(abs(t)-L*.5+.2,0.),n-.085*float(k))),g=1.-smoothstep(.008,.022,z);h=min(h,mix(h,-.018,g));cav=min(cav,1.-g*.6);}vec2 e=vec2(abs(t)-L*.5+.05,n);float z=length(e),g=1.-smoothstep(.07,.09,z);h=mix(h,-.02,g);cav=min(cav,1.-g*.5*smoothstep(.02,.06,z));}
  else{float g=1.-smoothstep(.013,.036,r);h=min(h,mix(h,-.045,g));cav=min(cav,1.-g*.95);cav-=.07*exp(-r*9.);}}
 for(int i=0;i<6;i++){vec2 q=near(m-CV[i].xy),z=CV[i].zw;vec2 k=abs(q);float b=max(max(k.x-z.x,k.y-z.y),(k.x+k.y-(z.x+z.y)+.42)*.7071);float g=1.-smoothstep(.01,.03,abs(b));h=mix(h,-.035,g);cav=min(cav,1.-g*.85);float in_=1.-smoothstep(-.03,-.01,b);tone+=in_*(h11(float(i)*7.7)-.4)*.8;
  vec2 u=k-(z-.26);float w=length(u);float y=1.-smoothstep(.035,.05,w);h-=in_*.02*y;cav-=in_*.55*y;float bar=box(q-vec2(0.,-z.y*.45),vec2(z.x*.42,.03));h-=in_*.03*(1.-smoothstep(-.01,.012,bar));cav-=in_*.7*(1.-smoothstep(-.01,.012,bar));}
 for(int i=0;i<3;i++){vec2 q=near(m-VT[i].xy);q.x-=q.y*.5;float b=box(q,VT[i].zw-.06)-.06;float in_=1.-smoothstep(-.02,.0,b);float y=abs(fract(q.y/.26+.5)-.5);h-=in_*.07*smoothstep(.30,.22,y);cav-=in_*.9*smoothstep(.30,.20,y);}
 for(int i=0;i<7;i++){vec2 q=near(m-RB[i].xy);float b=box(q,RB[i].zw)-.02;float g=1.-smoothstep(-.012,.012,b);h-=.035*g;cav-=.8*g;}
 h+=.006*fbm(m*.3125,vec2(5.),3,2.);return h;}
void main(){vec2 m=vUv*16.;float c,t,c1,t1;float e=16./uP.x*1.05;float h=H(m,c,t),x=H(m+vec2(e,0),c1,t1),y=H(m+vec2(0,e),c1,t1);vec3 n=normalize(vec3(-(x-h)/e,-(y-h)/e,1.));gl_FragColor=vec4(n.xy*.5+.5,clamp(c,0.,1.),clamp(t,0.,1.));}`;

// Wear on a 10 m tile. R how close the paint is to flaking, G scratches, B run-off streaks, A casting grain.
const WEAR = LIB + `
float scr(vec2 u,float n,float s,float w){float r=0.;vec2 p=u*n,i=floor(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y),q=mod(c,n);if(h21(q+s*3.1)<.42)continue;vec2 k=h22(q+s);float a=(h21(q+s+5.)-.5)*2.6+.5;vec2 d=vec2(cos(a),sin(a));vec2 v=p-c-k;float t=dot(v,d);v+=vec2(-d.y,d.x)*t*t*.12;float L=.3+.7*k.x;float f=abs(v.x*d.y-v.y*d.x);r=max(r,(1.-smoothstep(w*.4,w,f))*smoothstep(L,L*.35,abs(t))*(.35+.65*k.y));}return r;}
float run(vec2 u,float n,float s,float keep){float x=u.x*n+.32*pn(vec2(u.x*n,u.y*7.),vec2(n,7.),s+2.)+.10*pn(vec2(u.x*n,u.y*31.),vec2(n,31.),s+4.),c=floor(x),r=0.;for(int j=-1;j<=1;j++){float q=mod(c+float(j),n);for(int k=0;k<2;k++){float z=s+float(k)*17.;if(h11(q*5.7+z+1.)>keep)continue;float y0=h11(q*3.3+z),L=.06+.42*pow(h11(q*7.1+z),2.);float t=fract(y0-u.y)/L;if(t>1.)continue;float cx=float(j)+.5+(h11(q+z)-.5)*.8;float w=mix(.20,.07,sqrt(t))*(.5+h11(q*1.7+z));r=max(r,exp(-pow((x-c-cx)/w,2.))*pow(1.-t,1.2)*smoothstep(0.,.03,t)*(.35+.65*h11(q*2.3+z)));}}return r;}
void main(){vec2 u=vUv;vec2 w=vec2(fbm(u*9.,vec2(9.),4,2.),fbm(u*9.,vec2(9.),4,5.))*.05;
 float a=fbm(u*5.,vec2(5.),6,1.),b=fbm((u+w)*19.,vec2(19.),5,4.);vec4 v=voro((u+w)*27.,vec2(27.),2.,1.),v2=voro((u+w*.7)*67.,vec2(67.),6.,1.);
 float chip=clamp(.5+.42*a+.22*b+.22*(h21(v.zw+3.)-.5)+.18*(h21(v2.zw+9.)-.5)+.08*(.45-v2.x),0.,1.);
 float s=max(max(scr(u,5.,1.,.012),scr(u,11.,2.,.018)*.8),scr(u,23.,3.,.03)*.55);
 float r=clamp(run(u,13.,1.,.5)+run(u,31.,2.,.42)*.8+run(u,61.,3.,.3)*.55,0.,1.)*smoothstep(.18,.62,.5+.5*fbm(u*vec2(47.,11.),vec2(47.,11.),4,7.));
 float g=clamp(.5+.5*fbm(u*70.,vec2(70.),4,8.)+.22*(h21(floor(u*uP.x))-.5),0.,1.);
 gl_FragColor=vec4(chip,s,r,g);}`;

const GRUNGE = LIB + `
void main(){vec2 u=vUv;
 float a=fbm(u*6.,vec2(6.),6,1.)*.5+.5;float v=voro(u*22.+fbm(u*8.,vec2(8.),3,8.)*1.5,vec2(22.),2.,.95).x;
 float hi=fbm(u*34.,vec2(34.),4,4.)*.5+.5;float chip=clamp(a*.62+hi*.3+(1.-v)*.16,0.,1.);
 float st=pn(vec2(u.x*64.,u.y*2.),vec2(64.,2.),6.)*.55+pn(vec2(u.x*150.,u.y*5.),vec2(150.,5.),7.)*.35+pn(vec2(u.x*20.,u.y*1.),vec2(20.,1.),9.)*.5;
 st=clamp(st*.8+.42,0.,1.);
 float sm=fbm(u*3.+fbm(u*4.,vec2(4.),3,3.)*.6,vec2(3.),6,12.)*.6+.5;
 float fi=h21(floor(u*uP.x))*.25+.75*(fbm(vec2(u.x*90.,u.y*90.),vec2(90.),3,21.)*.6+.5);
 gl_FragColor=vec4(chip,st,clamp(sm,0.,1.),clamp(fi,0.,1.));}`;

// Exposed machinery: stacked housings, pipes, ribs. Used where armour opens and the frame shows.
const MECH = LIB + `
float H(vec2 u,out float cav,out float rnd){
 u=fract(u);float h=0.;cav=1.;rnd=.5;float n=4.;
 for(int i=0;i<3;i++){vec2 g=u*n;vec2 id=floor(g);vec2 f=g-id-.5;float r=h21(id+float(i)*31.7),r2=h21(id*1.7+float(i)*13.1+5.);
  vec2 b=vec2(.44-.22*r2*step(.4,r),.44-.2*r*step(.5,r2));float d=box(f,b)/n;float lv=(.12+.5*r)*(1.-.28*float(i));
  float in_=1.-smoothstep(-.006,.0015,d);float edge=1.-smoothstep(.0,.012,abs(d));
  if(r>.28+.12*float(i)){h=mix(h,max(h,0.)*.35+lv,in_);cav-=edge*.33;rnd=mix(rnd,r2,in_);
   if(r2>.7){float s=abs(fract(f.x*7.)-.5)*2.;h-=in_*smoothstep(.55,.8,s)*.16;cav-=in_*smoothstep(.6,.9,s)*.45;}
   else if(r2<.2){float s=abs(fract(f.y*6.)-.5)*2.;h-=in_*smoothstep(.55,.8,s)*.16;cav-=in_*smoothstep(.6,.9,s)*.45;}
   else{vec2 k=abs(f)-b+.09;float bo=1.-smoothstep(.03,.05,length(k));h+=bo*.1;}}
  n*=2.;}
 float px=u.x*8.;float pid=floor(px);if(h11(pid+77.)>.72){float x=abs(fract(px)-.5)*2.;float r=.55;if(x<r){float hh=.55+.4*sqrt(1.-x*x/(r*r));if(hh>h){h=hh;cav=mix(1.,.45,smoothstep(.6*r,r,x));rnd=.8;float cl=fract(u.y*6.+h11(pid)*3.);if(cl<.12)h+=.08;}}}
 float py=u.y*6.;float qid=floor(py);if(h11(qid+41.)>.8){float x=abs(fract(py)-.5)*2.;float r=.42;if(x<r){float hh=.8+.35*sqrt(1.-x*x/(r*r));if(hh>h){h=hh;cav=mix(1.,.4,smoothstep(.6*r,r,x));rnd=.3;}}}
 cav*=mix(.42,1.,smoothstep(0.,.5,h));return h;}
void main(){float c,r,c1,r1;float e=1./uP.x*1.3;float h=H(vUv,c,r),hx=H(vUv+vec2(e,0),c1,r1),hy=H(vUv+vec2(0,e),c1,r1);
 vec3 n=normalize(vec3(-(hx-h)*.045/e,-(hy-h)*.045/e,1.));gl_FragColor=vec4(n.xy*.5+.5,clamp(c,0.,1.),r);}`;

// What covers a kaiju, seen from close by, on a tile twenty paces wide: 0 scaled skin, 1 plate and old bone, 2 horn, 3 wet flesh.
// RG which way it faces, B how open it lies (dark in seams, cracks and pits), A how smooth.
const HIDE = LIB + `
const float T=20.;
vec4 vor(vec2 p,float n,float s,float j){return voro(p*n/T,vec2(n),s,j);}
vec2 wp(vec2 u,float f,float a,float s){return vec2(fbm(u*f,vec2(f),3,s),fbm(u*f,vec2(f),3,s+31.))*a;}
float crack(vec2 q,float n,float s,float w){vec2 i=q*n/T;vec4 v=voro(i,vec2(n),s,.95);return smoothstep(w,0.,(v.y-v.x)*T/n);}
float H(vec2 u,float L,out float cav,out float gl){
 vec2 p=u*T;float h=0.;cav=1.;gl=.5;
 if(L<.5){ // scales the size of a hand, grains between them, creases where it folds
  vec2 q=p+wp(u,6.,.9,3.)+wp(u,26.,.12,5.);float m=smoothstep(-.12,.10,fbm(u*5.,vec2(5.),3,11.));
  vec4 a=vor(q,30.,3.,.80),b=vor(q,74.,5.,.85),c=vor(p,190.,7.,.9);float r=h21(a.zw+2.),ea=smoothstep(.03,.30,a.y-a.x),eb=smoothstep(.02,.34,b.y-b.x),ec=smoothstep(.0,.4,c.y-c.x);
  float big=ea*(.105+.055*(1.-a.x*a.x*1.6)+.030*exp(-a.x*a.x*26.))*mix(.75,1.15,r)+ea*eb*.010,small=eb*(.050+.036*(1.-b.x*b.x*1.5));
  float cr=crack(q+wp(u,11.,1.1,9.),11.,13.,.15)*smoothstep(-.25,.2,fbm(u*4.,vec2(4.),2,17.)),fo=smoothstep(.50,.86,ridg(vec2(u.x*5.,u.y*11.)+wp(u,5.,.25,19.),vec2(5.,11.),3,23.));
  h=mix(small,big,m)+ec*.007-cr*.075-fo*.060;cav=mix(mix(.42,1.,eb),mix(.30,1.,ea)*mix(.88,1.,eb),m)*(1.-.55*cr)*(1.-.40*fo)*mix(.93,1.,ec);gl=mix(.42+.30*eb*(1.-b.x),.40+.42*ea*(1.-.6*a.x),m)-.25*cr;}
 else if(L<1.5){ // laid down in sheets, flaking at the edges, cracked and pitted
  vec2 q=p+wp(u,5.,1.6,3.)+wp(u,22.,.25,5.);float t=fbm(u*vec2(5.,7.)+wp(u,8.,.10,7.),vec2(5.,7.),4,9.)*5.5+4.,f=fract(t),st=smoothstep(0.,.16,f)*smoothstep(1.,.90,f)*0.+floor(t)+smoothstep(0.,.14,f);
  float edge=smoothstep(.22,.0,f)*smoothstep(-.02,.02,f),k1=crack(q,8.,13.,.085)*smoothstep(-.15,.25,fbm(u*6.,vec2(6.),2,17.)),k2=crack(q+wp(u,30.,.2,2.),23.,29.,.05)*smoothstep(0.,.35,fbm(u*7.,vec2(7.),2,37.));
  vec4 v=vor(p+wp(u,30.,.15,41.),34.,43.,1.);float pr=.05+.24*pow(h21(v.zw+5.),3.),pt=smoothstep(pr,pr*.45,v.x)*step(.45,h21(v.zw+9.));float g=fbm(u*58.,vec2(58.),3,47.);
  h=st*.046+g*.020-k1*.14-k2*.07-pt*.075;cav=(1.-.72*k1)*(1.-.5*k2)*(1.-.55*pt)*mix(1.,.72,edge)*(.90+.22*g);gl=.36+.22*g-.18*edge-.2*pt;}
 else if(L<2.5){ // horn: drawn out in fibres, split along them, stepped across them where it stopped growing
  vec2 w=wp(u,5.,.8,3.);float fi=fbm(vec2(u.x*46.+w.x*1.2,u.y*5.),vec2(46.,5.),4,7.),fb=fbm(vec2(u.x*120.+w.x*3.,u.y*9.),vec2(120.,9.),2,9.),t=u.y*13.+w.y*.55+fbm(u*vec2(9.,4.),vec2(9.,4.),2,15.)*.5,f=fract(t),st=smoothstep(0.,.10,f)*(1.-.75*f);
  float sp=smoothstep(.055,0.,abs(fbm(vec2(u.x*17.+w.x*.7,u.y*2.),vec2(17.,2.),3,21.)))*smoothstep(-.05,.3,fbm(u*vec2(7.,5.),vec2(7.,5.),2,27.)),ch=smoothstep(.16,.34,fbm(u*13.,vec2(13.),4,33.));
  h=fi*.060+fb*.016+st*.030-sp*.080-ch*.045;cav=(.88+.30*fi)*(1.-.62*sp)*(1.-.30*ch)*mix(.80,1.,smoothstep(0.,.13,f))*(.94+.16*fb);gl=.60+.25*fi-.30*ch-.25*sp;}
 else{ // gum, tongue, throat: soft swellings, fine buds, vessels standing out
  vec2 q=p+wp(u,6.,1.2,3.);float a=ridg(u*vec2(7.,5.)+wp(u,6.,.22,5.),vec2(7.,5.),3,7.);vec4 b=vor(q,62.,9.,.9);float v=smoothstep(.07,.0,abs(fbm(u*7.+wp(u,9.,.3,11.),vec2(7.),4,13.)))+.6*smoothstep(.06,0.,abs(fbm(u*15.+wp(u,9.,.3,17.),vec2(15.),3,19.)));
  h=a*.17+smoothstep(0.,.4,b.y-b.x)*.022+v*.030;cav=.62+.42*a;gl=.85-.25*v;}
 cav=clamp(cav,0.,1.);gl=clamp(gl,0.,1.);return h;}
void main(){float c,g,h=clamp((H(vUv,uP.y,c,g)+.5)/1.5,0.,.9999)*255.;gl_FragColor=vec4(floor(h)/255.,fract(h),c,g);}`;
// second step: heights to slopes. Asking four neighbours costs next to nothing, working all five out would cost five times as much
const SLOPE = `
precision highp float; precision highp int; uniform vec4 uP; uniform sampler2D tH;
float h(ivec2 q,int n){vec4 t=texelFetch(tH,(q+n)%n,0);return (floor(t.r*255.+.5)+t.g)/255.*1.5;}
void main(){int n=int(uP.x);ivec2 q=ivec2(gl_FragCoord.xy);vec2 s=vec2(h(q-ivec2(1,0),n)-h(q+ivec2(1,0),n),h(q-ivec2(0,1),n)-h(q+ivec2(0,1),n))*uP.x/(2.*uP.z);s/=sqrt(1.+dot(s,s));vec4 t=texelFetch(tH,q,0);gl_FragColor=vec4(s*.5+.5,t.b,t.a);}`;

// Tileable cloud noise: R broad, G broad (other seed), B billows, A fine.
const CLOUD = LIB + `
float bil(vec2 p,vec2 per,int o,float s){float v=0.,a=.55;for(int i=0;i<o;i++){v+=a*(1.-voro(p,per,s+float(i),1.).x);p*=2.;per*=2.;a*=.5;}return v;}
void main(){vec2 u=vUv;gl_FragColor=vec4(fbm(u*4.,vec2(4.),7,1.)*.72+.5,fbm(u*7.,vec2(7.),7,31.)*.72+.5,clamp(bil(u*6.,vec2(6.),5,3.)*1.05-.12,0.,1.),fbm(u*24.,vec2(24.),5,51.)*.72+.5);}`;

// Wave normals in RG, foam lace in B, rain-ring phase in A.
const WATER = LIB + `
float H(vec2 u){float v=0.;for(int i=0;i<7;i++){float f=float(i);vec2 k=floor((h22(vec2(f,3.))-.5)*(6.+f*5.)+.5);if(dot(k,k)<1.)k=vec2(2.,1.);float ph=h11(f+4.)*6.28;v+=pow(.5+.5*sin(dot(u,k)*6.28318+ph+fbm(u*3.,vec2(3.),3,f)*2.4),1.7)/(1.+length(k)*.55);}return v*.32+fbm(u*14.,vec2(14.),4,9.)*.11;}
void main(){vec2 u=vUv;float e=1./uP.x*1.5;float h=H(u);vec2 g=vec2(H(u+vec2(e,0))-h,H(u+vec2(0,e))-h)/e*.07;
 vec4 a=voro(u*8.+fbm(u*6.,vec2(6.),4,2.)*1.3,vec2(8.),4.,1.),b=voro(u*21.+fbm(u*9.,vec2(9.),3,3.),vec2(21.),5.,1.);
 float lace=(1.-smoothstep(.02,.2,a.y-a.x))*.8+(1.-smoothstep(.02,.22,b.y-b.x))*.55;lace*=.55+.6*(fbm(u*10.,vec2(10.),4,6.)*.7+.5);
 gl_FragColor=vec4(clamp(g*.5+.5,0.,1.),clamp(lace,0.,1.),h21(floor(u*64.)));}`;

// Rain rings: each cell holds one drop; RG gradient direction * ring profile is evaluated at run time from distance (B) and phase (A).
const RINGS = LIB + `
void main(){vec2 u=vUv*14.;vec2 i=floor(u),f=u-i;float best=9.;vec2 dir=vec2(0);float ph=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec2 c=mod(i+o,14.);vec2 r=f-o-.15-h22(c+9.)*.7;float d=length(r);if(d<best){best=d;dir=r/max(d,1e-3);ph=h21(c+4.);}}
 gl_FragColor=vec4(dir*.5+.5,clamp(best,0.,1.),ph);}`;

// Run-off on standing metal: droplets and rivulets, RG normal, B mask, A column speed.
const DRIPS = LIB + `
float H(vec2 u,out float m){vec2 g=u*vec2(34.,9.);float c=floor(g.x);g.y+=h11(c+3.)*9.;vec2 id=vec2(c,mod(floor(g.y),9.));vec2 f=fract(g)-.5;f.x+=.22*sin(g.y*3.+c);
 float r=h21(id+7.);float drop=1.-smoothstep(.05,.3,length(f*vec2(1.,.34)-vec2(0.,(r-.5)*.1)));float tr=(1.-smoothstep(.02,.2,abs(f.x)))*smoothstep(-.5,.3,f.y)*.6;
 vec4 v=voro(u*vec2(60.,60.),vec2(60.),9.,1.);float be=(1.-smoothstep(.1,.36,v.x))*step(.5,h21(v.zw));m=max(drop*step(.35,r),tr*step(.55,r));m=max(m,be*.6);return m;}
void main(){float m,k;float e=1./uP.x*1.5;float h=H(vUv,m),x=H(vUv+vec2(e,0),k),y=H(vUv+vec2(0,e),k);vec2 g=vec2(x-h,y-h)/e*.012;gl_FragColor=vec4(clamp(.5-g,0.,1.),m,h11(floor(vUv.x*34.)));}`;

// Windowed walls: one layer per building style. R glass mask, GB normal, A shade.
const FACADE = LIB + `
float H(vec2 u,out float win,out float sh){ // u in bays x floors (4 x 4 tile)
 int k=int(uP.y+.5);vec2 id=floor(u);vec2 f=u-id;float h=0.;win=0.;sh=1.;
 if(k==0){ // concrete grid, deep punched windows
  float d=box(f-vec2(.5,.54),vec2(.33,.31));win=1.-smoothstep(-.012,.0,d);h=mix(.0,-.5,1.-smoothstep(-.03,.03,d));sh=mix(1.,.55,1.-smoothstep(0.,.12,d));float fr=min(abs(f.x-.5),abs(f.y-.62));float b=(1.-smoothstep(.012,.022,fr))*win;win-=b;h+=b*.2;
  float sl=1.-smoothstep(.02,.05,abs(f.y-.19));h+=sl*.25*step(.12,f.x)*step(f.x,.88);h-=(1.-smoothstep(.0,.03,min(f.y,1.-f.y)))*.2;}
 else if(k==1){ // curtain wall
  float mx=min(f.x,1.-f.x),my=min(f.y,1.-f.y);float fr=min(mx,my*1.1);win=smoothstep(.035,.05,fr);h=mix(.22,-.05,win);float sp=step(f.y,.2);sh=mix(1.,.78,sp);win*=mix(1.,.55,sp);float m2=1.-smoothstep(.01,.02,abs(f.x-.5));win*=1.-m2*.7;h+=m2*.12;}
 else if(k==2){ // ribbon windows between spandrels
  float d=abs(f.y-.58)-.24;win=1.-smoothstep(-.015,.0,d);h=mix(.12,-.3,1.-smoothstep(-.03,.02,d));float m=fract(u.x*2.);m=min(m,1.-m);float b=(1.-smoothstep(.03,.05,m))*win;win-=b;h+=b*.22;sh=mix(1.,.6,1.-smoothstep(0.,.1,d));h+=.12*(1.-smoothstep(.0,.03,abs(f.y-.31)));}
 else if(k==3){ // brick with arched tall windows
  vec2 q=f-vec2(.5,.5);float d=box(q,vec2(.2,.3));float ar=length(q-vec2(0.,.3))-.2;d=min(d,ar);win=1.-smoothstep(-.012,.0,d);h=mix(0.,-.45,1.-smoothstep(-.03,.03,d));float tr=1.-smoothstep(.02,.05,abs(d-.05));h+=tr*.18;float b=(1.-smoothstep(.01,.02,min(abs(q.x),abs(mod(q.y+.5,.2)-.1))))*win;win-=b*.9;h+=b*.2;
  vec2 br=u*vec2(9.,22.);br.x+=.5*mod(floor(br.y),2.);vec2 bf=fract(br);float mo=1.-smoothstep(.0,.12,min(min(bf.x,1.-bf.x)*2.,min(bf.y,1.-bf.y)));h-=mo*.07*(1.-win);sh=(.82+.3*h21(mod(floor(br),vec2(36.,88.))))*(1.-.25*mo);sh*=mix(1.,.55,1.-smoothstep(0.,.1,d));}
 else if(k==4){ // apartment balconies
  float d=box(f-vec2(.5,.56),vec2(.4,.36));win=(1.-smoothstep(-.012,.0,d));h=mix(0.,-.7,1.-smoothstep(-.03,.02,d));float rail=step(f.y,.42)*step(.08,f.x)*step(f.x,.92)*step(.1,f.y);float bars=smoothstep(.25,.4,abs(fract(f.x*14.)-.5));win*=1.-rail*mix(1.,.45,bars);h=mix(h,.35,rail*(1.-bars*.6));h+=.4*(1.-smoothstep(.02,.06,abs(f.y-.08)));sh=mix(1.,.5,smoothstep(.05,-.1,d)*(1.-rail));float m=1.-smoothstep(.01,.022,abs(f.x-.5));win*=1.-m;}
 else { // warehouse cladding: ribbed sheet, few high windows
  float rb=abs(fract(u.x*8.)-.5)*2.;h=smoothstep(.35,.65,rb)*.14;float d=box(f-vec2(.5,.72),vec2(.42,.13));float on=step(.5,h21(id+2.));win=(1.-smoothstep(-.012,.0,d))*on;h=mix(h,-.25,win);float m=fract(f.x*6.);win*=smoothstep(.04,.09,min(m,1.-m));sh=.9+.1*rb;h-=(1.-smoothstep(.0,.02,min(f.y,1.-f.y)))*.2;}
 return h;}
void main(){vec2 u=vUv*4.;float w,s,a,b;float e=4./uP.x*1.4;float h=H(u,w,s),x=H(u+vec2(e,0),a,b),y=H(u+vec2(0,e),a,b);vec3 n=normalize(vec3(-(x-h)*.12/e,-(y-h)*.12/e,1.));gl_FragColor=vec4(clamp(w,0.,1.),n.xy*.5+.5,clamp(s,0.,1.));}`;

// Asphalt on a 6 m tile: stones set in tar, worn wheel tracks, sealed cracks. RG normal, B height, A brightness.
const ASPH = LIB + `
float H(vec2 u,out float al){vec4 a=voro(u*92.,vec2(92.),1.,1.),b=voro(u*46.,vec2(46.),7.,1.);float st=1.-smoothstep(.1,.62,a.x),st2=1.-smoothstep(.12,.5,b.x);float lo=fbm(u*3.,vec2(3.),4,3.),mi=fbm(u*11.,vec2(11.),4,9.);
 vec2 w=vec2(fbm(u*5.,vec2(5.),4,1.),fbm(u*5.,vec2(5.),4,5.))*.22;vec4 c=voro(u*3.+w*2.,vec2(3.),4.,1.);float cr=1.-smoothstep(.0,.022,c.y-c.x);float seal=(1.-smoothstep(.02,.055,c.y-c.x))*step(.45,h21(c.zw+2.));
 float h=st*.30+st2*.16*step(.6,h21(b.zw))+lo*.5+mi*.22;h-=cr*.35*(1.-seal);h=mix(h,.10+lo*.5,seal*.8);al=clamp(.42+st*.34*h21(a.zw+1.)+mi*.28+lo*.18-cr*.3-seal*.34,0.,1.);return h;}
void main(){float a,b;float e=1./uP.x*1.2;float h=H(vUv,a),x=H(vUv+vec2(e,0),b),y=H(vUv+vec2(0,e),b);vec3 n=normalize(vec3(-(x-h)*.010/e,-(y-h)*.010/e,1.));gl_FragColor=vec4(n.xy*.5+.5,clamp(h*.55+.35,0.,1.),a);}`;

// What walls are made of, eight kinds, each baked twice from the same description. First sheet: RG normal, B how sheltered, A roughness. Second: colour, and in A how metallic.
// 0 brick, 1 painted brick, 2 board-marked concrete, 3 precast panels, 4 cut stone, 5 metal cassettes, 6 ribbed sheet, 7 render over brick
export const WALL_M = [3.2, 3.2, 6.4, 6.4, 4.8, 4.8, 3.2, 6.4];
const WALL = LIB + `
struct M{float h,ao,ro,me;vec3 c;};
float ed(vec2 f,vec2 g){vec2 q=min(f,1.-f)*g;return min(q.x,q.y);}
void bricks(vec2 u,vec2 n,out vec2 id,out float e){vec2 b=u*n;b.x+=.5*mod(floor(b.y),2.);id=mod(floor(b),n);vec2 f=b-floor(b);e=ed(f+vec2(0.),vec2(3.,1.));}
M brick(vec2 u){vec2 id;float e;bricks(u+vec2(pn(u*40.,vec2(40.),3.),pn(u*40.,vec2(40.),6.))*.0011,vec2(14.,40.),id,e);float r=h21(id+1.),r2=h21(id+7.),gn=fbm(u*60.,vec2(60.),4,2.),lo=fbm(u*4.,vec2(4.),4,11.);float in_=smoothstep(.06,.16,e-gn*.05);
 M m;m.c=mix(vec3(.30,.112,.070),vec3(.42,.19,.12),r);if(r2>.84)m.c=vec3(.145,.078,.066);if(r2<.10)m.c=vec3(.46,.27,.17);m.c*=.82+.36*gn+.22*lo;vec3 mo=vec3(.30,.285,.26)*(.8+.35*lo+.2*gn);m.c=mix(mo,m.c,in_);m.c=mix(m.c,vec3(.52,.50,.46),smoothstep(.26,.52,lo+gn*.25)*.34);
 m.h=in_*(.72+.20*r)+gn*.12;m.ao=mix(.42,1.,in_);m.ro=mix(.96,.80,in_)-.08*r;m.me=0.;return m;}
M wall(vec2 u,int k){M m;m.me=0.;float gn=fbm(u*64.,vec2(64.),4,2.),lo=fbm(u*3.,vec2(3.),5,11.),mi=fbm(u*13.,vec2(13.),4,17.);
 if(k==0)return brick(u);
 if(k==1){m=brick(u);float pk=smoothstep(-.10,-.02,lo*.9+mi*.55+.17),lip=smoothstep(-.15,-.07,lo*.9+mi*.55+.17)-pk;m.c=mix(m.c*.9,vec3(.86,.85,.82)*(.9+.16*mi),pk);m.h=mix(m.h,m.h*.72+.36,pk)+lip*.12;m.ro=mix(m.ro,.58+.1*gn,pk);m.ao*=1.-.35*lip;return m;}
 if(k==2){float y=u.y*32.,b=floor(y),f=fract(y),r=h11(b+3.);float gr_=pn(vec2(u.x*9.+r*9.,u.y*260.),vec2(9.,260.),4.),kn=0.;float jn=1.-smoothstep(.0,.09,min(f,1.-f));vec2 t=fract(u*vec2(4.,4.)+vec2(.5,.5))-.5;float th=length(t*vec2(1.6,1.6)),hole=1.-smoothstep(.028,.040,th),pan=1.-smoothstep(.0008,.0022,min(abs(fract(u.x*2.)-.5)*.5,abs(fract(u.y*2.)-.5)*.5));
  m.h=.5+(r-.5)*.16+gr_*.10-jn*.16-hole*.9-pan*.6+gn*.06;m.c=vec3(.93,.92,.90)*(.86+.16*r+.16*gr_*.6+.30*lo+.1*mi)*(1.-.5*hole)*(1.-.45*pan);float run=smoothstep(.1,.6,pn(vec2(u.x*26.,u.y*1.),vec2(26.,1.),9.))*smoothstep(.2,.9,.5+lo);m.c*=1.-.34*run;m.ro=.84-.10*run+.06*gn;m.ao=(1.-.45*jn)*(1.-.6*hole)*(1.-.6*pan);return m;}
 if(k==3){vec4 a=voro(u*150.,vec2(150.),2.,1.);float ag=1.-smoothstep(.12,.55,a.x),r=h21(a.zw);vec2 f=fract(u*vec2(2.,2.)),i=floor(u*2.);float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*3.2,j=1.-smoothstep(.022,.034,e),bev=smoothstep(.034,.10,e);
  m.h=.6+ag*.10*r+.10*bev-j*.8;m.c=vec3(.90,.88,.84)*(.80+.30*ag*r+.18*lo)*(.92+.14*h21(i+3.));float dr=smoothstep(.15,.7,pn(vec2(u.x*34.,u.y*2.),vec2(34.,2.),5.))*smoothstep(1.,.35,fract(u.y*2.));m.c*=1.-.30*dr;m.c=mix(m.c,vec3(.10,.10,.105),j);m.ro=.80+.1*r;m.ao=mix(1.,.35,j);return m;}
 if(k==4){vec2 id;float e;vec2 b=u*vec2(3.,8.);b.x+=.5*mod(floor(b.y),2.)+.17*h11(floor(b.y)+2.)*0.;id=mod(floor(b),vec2(3.,8.));vec2 f=b-floor(b);e=min(min(f.x,1.-f.x)*1.6,min(f.y,1.-f.y)*.6);float r=h21(id+5.),pit=smoothstep(.52,.70,pn(u*90.,vec2(90.),8.)*.5+.5)*.6,in_=smoothstep(.006,.030,e+gn*.006);
  m.h=in_*(.62+.10*r)+smoothstep(.03,.10,e)*.12-pit*.16+gn*.10+mi*.06;m.c=mix(vec3(.90,.84,.74),vec3(1.02,.97,.88),r)*(.84+.24*lo+.14*mi-.12*pit);m.c=mix(vec3(.40,.38,.35),m.c,in_);m.c*=1.-.30*smoothstep(.2,.7,pn(vec2(u.x*20.,u.y*1.),vec2(20.,1.),3.)+lo*.4);m.ro=.78+.1*gn;m.ao=mix(.45,1.,in_)*(1.-.3*pit);return m;}
 if(k==5){vec2 g=u*vec2(3.,4.),i=mod(floor(g),vec2(3.,4.)),f=fract(g);float e=min(min(f.x,1.-f.x)*1.6,min(f.y,1.-f.y)*1.2),j=1.-smoothstep(.012,.020,e),r=h21(i+2.);float oil=pn(u*7.+r*3.,vec2(7.),4.)*.5+pn(u*15.,vec2(15.),7.)*.25;
  m.h=.6+oil*.55+smoothstep(.02,.05,e)*.10-j*.9;m.c=vec3(.94,.96,1.)*(.86+.18*r+.10*lo);float st=smoothstep(.25,.75,pn(vec2(u.x*40.,u.y*1.),vec2(40.,1.),6.))*smoothstep(.0,.5,lo+.2);m.c*=1.-.28*st;m.c=mix(m.c,vec3(.04),j);m.ro=.34+.14*st+.10*mi+.06*r;m.ao=mix(1.,.3,j);m.me=.55*(1.-j);return m;}
 if(k==6){float x=u.x*16.,f=abs(fract(x)-.5)*2.,rb=smoothstep(.32,.62,f);float ly=fract(u.y*2.),lap=1.-smoothstep(.004,.010,abs(ly-.5)*.5*3.2*.3);vec2 sc=vec2(fract(x)-.5,(fract(u.y*4.)-.5)*3.2/4.*5.);float sw=1.-smoothstep(.10,.15,length(sc*vec2(.2/.2,1.)));
  m.h=rb*.9-lap*.2+sw*.25*(1.-rb);m.c=vec3(.95)*(.85+.20*lo+.10*h11(floor(u.x*4.)+1.));float ru=smoothstep(.10,.42,lo+mi*.6+.35*lap+.3*sw-.12);m.c=mix(m.c,vec3(.40,.17,.075)*(.7+.6*mi),ru*.85);m.ro=mix(.46,.90,ru)+.05*gn;m.me=.35*(1.-ru);m.ao=mix(.62,1.,rb);return m;}
 M b=brick(u);float fa=smoothstep(.40,.44,lo*.85+mi*.35+.02),rim=smoothstep(.36,.40,lo*.85+mi*.35+.02)-fa;vec2 w=vec2(fbm(u*6.,vec2(6.),4,1.),fbm(u*6.,vec2(6.),4,5.))*.2;vec4 c=voro(u*4.+w*2.,vec2(4.),4.,1.);float cr=(1.-smoothstep(.0,.012,c.y-c.x))*step(.35,h21(c.zw+2.));
 m.h=.8+gn*.16+mi*.05-cr*.35;m.c=vec3(.97,.95,.91)*(.86+.22*lo+.12*gn-.25*cr);m.c*=1.-.32*smoothstep(.2,.7,pn(vec2(u.x*24.,u.y*1.),vec2(24.,1.),3.)+lo*.3);m.ro=.88;m.ao=1.-.4*cr;m.h=mix(m.h,b.h*.5,fa);m.c=mix(m.c,b.c,fa);m.ao*=mix(1.,.8*b.ao,fa);m.ao*=1.-.4*rim;return m;}
void main(){int k=int(uP.y+.5);M m=wall(vUv,k);if(uP.z>.5){gl_FragColor=vec4(sqrt(clamp(m.c*.9,0.,1.)),m.me);return;}float e=1./uP.x*1.1;float x=wall(vUv+vec2(e,0),k).h,y=wall(vUv+vec2(0,e),k).h;float S[8]=float[8](.0040,.0040,.0030,.0022,.0045,.0024,.0110,.0030);vec3 n=normalize(vec3(-(x-m.h)*S[k]/e,-(y-m.h)*S[k]/e,1.));gl_FragColor=vec4(n.xy*.5+.5,clamp(m.ao,0.,1.),clamp(m.ro,0.,1.));}`;

// Smoke puffs lit from three sides (R right, G top, B behind), A density. 4 x 2 variants.
const PUFF = LIB + `
float n3(vec3 p){vec3 i=floor(p),f=p-i,u=f*f*(3.-2.*f);
 #define C(o) dot(h33(i+o)-.5,f-o)
 return 2.*mix(mix(mix(C(vec3(0,0,0)),C(vec3(1,0,0)),u.x),mix(C(vec3(0,1,0)),C(vec3(1,1,0)),u.x),u.y),mix(mix(C(vec3(0,0,1)),C(vec3(1,0,1)),u.x),mix(C(vec3(0,1,1)),C(vec3(1,1,1)),u.x),u.y),u.z);}
float seed;
float D(vec3 p){float r=length(p);if(r>1.)return 0.;vec3 q=p*2.1+seed*13.7;float f=n3(q)*.6+n3(q*2.1)*.34+n3(q*4.3)*.19;return clamp((.82-r)*1.5+f*1.15,0.,1.)*smoothstep(1.,.82,r);}
void main(){vec2 g=vUv*vec2(4.,2.);vec2 id=floor(g);seed=id.x+id.y*4.+1.;vec2 p=(g-id)*2.-1.;float T=1.;vec3 L=vec3(0.);const int N=18;float st=2./float(N);
 for(int i=0;i<N;i++){vec3 q=vec3(p,1.-(float(i)+.5)*st);float d=D(q);if(d>.01){float a=1.-exp(-d*st*4.6);vec3 s=vec3(0.);for(int k=1;k<4;k++){float t=float(k)*.24;s.x+=D(q+vec3(t,0,0));s.y+=D(q+vec3(0,t,0));s.z+=D(q-vec3(0,0,t));}L+=T*a*exp(-s*.62);T*=1.-a;}}
 float A=1.-T;gl_FragColor=vec4(L/max(A,.001),A);}`;

// What lies on and under the ground, eight kinds, each on its own tile. RG normal, B how high it stands, A how bright.
// 0 crushed stone and broken concrete, 1 wet earth in clods, 2 rock in beds, 3 turf, 4 wind-rippled sand, 5 cast slabs of a quay, 6 stone setts, 7 how a road breaks: RG which way each piece leans, B how far to the nearest crack, A each piece's own number
const GROUND = LIB + `
float ed2(vec2 f){vec2 q=min(f,1.-f);return min(q.x,q.y);}
float H(vec2 u,out float al){int k=int(uP.y+.5);float h=0.;al=.5;
 if(k==0){for(int i=0;i<3;i++){float n=9.*pow(2.1,float(i));n=floor(n+.5);vec4 v=voro(u*n,vec2(n),3.+float(i),1.);float r=h21(v.zw+float(i)*3.),t=(1.-smoothstep(.16,.62,v.x))*step(.34,r)*(1.-.24*float(i));float z=t*(.45+.55*r);if(z>h){h=z;al=.25+.75*h21(v.zw+7.);}}h=h*.85+.12*fbm(u*24.,vec2(24.),3,2.);return h;}
 if(k==1){vec2 w=vec2(fbm(u*6.,vec2(6.),3,2.),fbm(u*6.,vec2(6.),3,6.))*.35;float a=0.,b=.55;for(int i=0;i<3;i++){float n=7.*pow(2.,float(i));vec4 v=voro(u*n+w*float(i+1),vec2(n),5.+float(i),1.);a+=b*sqrt(max(1.-v.x*1.45,0.))*(.55+.45*h21(v.zw));b*=.55;}h=a*.8+.25*fbm(u*9.,vec2(9.),5,1.)+.15;vec4 st=voro(u*23.,vec2(23.),9.,1.);float s2=(1.-smoothstep(.10,.16+.3*h21(st.zw),st.x))*step(.72,h21(st.zw+1.));h+=s2*.22;al=clamp(.42+.5*fbm(u*5.,vec2(5.),4,8.)+s2*.55,0.,1.);return h;}
 if(k==2){vec2 w=vec2(0.,fbm(u*vec2(3.,2.),vec2(3.,2.),4,2.)*.11);float y=(u.y+w.y)*11.,b=floor(y),f=y-b,r=h11(mod(b,11.)*3.1+2.);h=mix(r,h11(mod(b+1.,11.)*3.1+2.),smoothstep(.72,.98,f))*.5;h-=.16*(1.-smoothstep(.0,.10,min(f,1.-f)));float n=5.+floor(r*4.);vec4 v=voro(vec2(u.x*n+r*7.,y*.5),vec2(n,5.5),2.,1.);h-=.16*(1.-smoothstep(.0,.08,v.y-v.x));h+=.30*ridg(u*vec2(9.,14.),vec2(9.,14.),4,3.)*.5+.08*fbm(u*40.,vec2(40.),3,4.);al=clamp(.35+.35*r+.35*fbm(u*7.,vec2(7.),4,9.),0.,1.);return h;}
 if(k==3){float a=fbm(u*7.,vec2(7.),4,1.),b=0.;for(int i=0;i<4;i++){float s=float(i)*3.7;vec2 g=vec2(64.+16.*float(i),17.);float an=.4*float(i)-.6;vec2 q=u*g+vec2(pn(u*23.,vec2(23.),s)*2.2,0.);b=max(b,(1.-abs(pn(q,g,s+1.))*3.2)*(.7+.3*pn(u*11.,vec2(11.),s)));}h=.34+.32*a+.42*max(b,0.);al=clamp(.45+.4*fbm(u*13.,vec2(13.),4,5.)+.25*b,0.,1.);return h;}
 if(k==4){float w=fbm(u*4.,vec2(4.),4,2.);float y=(u.y+u.x)*17.+w*2.6,r=abs(fract(y)-.5)*2.;h=.36+.26*pow(r,1.4)*(.55+.45*fbm(u*6.,vec2(6.),3,7.))+.22*w+.10*fbm(u*90.,vec2(90.),2,8.);al=clamp(.5+.35*w+.25*(h21(floor(u*uP.x))-.5),0.,1.);return h;}
 if(k==5){vec2 g=u*2.,i=floor(g),f=g-i;float e=ed2(f)*5.;float jn=1.-smoothstep(.02,.075,e);float r=h21(i+3.);h=.72+.05*(r-.5)-.42*jn+.07*fbm(u*8.,vec2(8.),5,2.)+.03*fbm(u*70.,vec2(70.),2,4.);float br=fbm(u*vec2(150.,5.),vec2(150.,5.),2,3.)*.5+.5;h+=.018*br;vec4 v=voro(u*3.+fbm(u*7.,vec2(7.),3,1.)*.5,vec2(3.),6.,1.);float cr=(1.-smoothstep(.0,.016,v.y-v.x))*step(.55,h21(v.zw+1.));h-=.22*cr;float oil=smoothstep(.22,.55,fbm(u*3.,vec2(3.),5,11.));al=clamp(.60+.16*(r-.5)+.22*fbm(u*5.,vec2(5.),5,7.)+.06*br-.30*jn-.30*cr-.34*oil,0.,1.);return h;}
 if(k==6){vec2 g=u*vec2(12.,24.);g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g),f=g-i;vec2 q=min(f,1.-f)/vec2(12.,24.)*48.;float e=min(q.x,q.y),r=h21(mod(i,vec2(12.,24.))+5.);h=mix(.18,.62+.16*r+.10*fbm(u*24.,vec2(24.),3,3.),smoothstep(.05,.34,e));al=clamp(.35+.5*r+.2*fbm(u*40.,vec2(40.),3,2.),0.,1.)*mix(.55,1.,smoothstep(.05,.3,e));return h;}
 return 0.;}
void main(){if(uP.y>6.5){vec2 w=vec2(fbm(vUv*6.,vec2(6.),4,2.),fbm(vUv*6.,vec2(6.),4,7.))*.42+vec2(fbm(vUv*31.,vec2(31.),3,4.),fbm(vUv*31.,vec2(31.),3,9.))*.10;vec4 v=voro(vUv*6.+w,vec2(6.),3.,1.),v2=voro(vUv*13.+w*1.6,vec2(13.),8.,1.);float d=(v.y-v.x)*1.05,d2=(v2.y-v2.x)*.5+.10*step(h21(v.zw+4.),.55)+.02;vec2 t=h22(v.zw+2.)*2.-1.;gl_FragColor=vec4(t*.5*.6+.5,clamp(min(d,d2),0.,1.),h21(v.zw+9.));return;}
 float a,b;float e=1./uP.x*1.3;float h=H(vUv,a),x=H(vUv+vec2(e,0),b),y=H(vUv+vec2(0,e),b);float k=uP.y<.5?.016:uP.y<1.5?.026:uP.y<2.5?.030:uP.y<3.5?.012:uP.y<4.5?.010:uP.y<5.5?.006:.011;vec3 n=normalize(vec3(-(x-h)*k/e,-(y-h)*k/e,1.));gl_FragColor=vec4(n.xy*.5+.5,clamp(h,0.,1.),a);}`;

export class Textures {
  constructor(renderer, q) {
    this.r = renderer; this.q = q;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.aniso = Math.min(q.aniso, renderer.capabilities.getMaxAnisotropy());
  }
  mat(frag) { return new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: frag, uniforms: { uP: { value: new THREE.Vector4() } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); }
  bake(frag, size, opt = {}) {
    const w = size, h = opt.h || size;
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: opt.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping, wrapT: opt.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping, anisotropy: opt.aniso || this.aniso, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace });
    const m = this.mat(frag); m.uniforms.uP.value.set(w, 0, 0, 0); this.quad.material = m;
    this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); m.dispose();
    return rt.texture;
  }
  bakeArray(frag, size, layers, z = 0, slope = 0) { // slope: how many paces the tile is wide, when the first step only gives heights
    const rt = new THREE.WebGLArrayRenderTarget(size, size, layers);
    Object.assign(rt.texture, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: this.aniso, type: THREE.UnsignedByteType, format: THREE.RGBAFormat });
    rt.depthBuffer = false;
    const m = this.mat(frag), h = slope && new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.UnsignedByteType, format: THREE.RGBAFormat }), k = slope && this.mat(SLOPE); if (k) { k.uniforms.tH = { value: h.texture }; k.uniforms.uP.value.set(size, 0, slope, 0); }
    for (let i = 0; i < layers; i++) { m.uniforms.uP.value.set(size, i, z, 0); this.quad.material = m; if (h) { this.r.setRenderTarget(h); this.r.render(this.scene, this.cam); this.quad.material = k; } this.r.setRenderTarget(rt, i); this.r.render(this.scene, this.cam); }
    this.r.setRenderTarget(null); m.dispose(); if (h) { h.dispose(); k.dispose(); }
    return rt.texture;
  }
  *all() { // a generator so the loading bar can move between textures
    const s = this.q.tex;
    yield ['armour', this.armour = this.bake(ARMOUR, Math.max(s, 1024))];
    yield ['wear', this.wear = this.bake(WEAR, Math.max(s, 1024))];
    yield ['grunge', this.grunge = this.bake(GRUNGE, s)];
    yield ['mech', this.mech = this.bake(MECH, s)];
    yield ['hide', this.hide = this.bakeArray(HIDE, s, 4, 0, 20)];
    yield ['cloud', this.cloud = this.bake(CLOUD, 512)];
    yield ['water', this.water = this.bake(WATER, 512)];
    yield ['rings', this.rings = this.bake(RINGS, 512)];
    yield ['drips', this.drips = this.bake(DRIPS, 512)];
    yield ['facade', this.facade = this.bakeArray(FACADE, 512, 6)];
    yield ['wall', this.wall = this.bakeArray(WALL, 512, 8)];
    yield ['wallC', this.wallC = this.bakeArray(WALL, 512, 8, 1)];
    yield ['asph', this.asph = this.bake(ASPH, 512)];
    yield ['ground', this.ground = this.bakeArray(GROUND, 512, 8)];
    yield ['puff', this.puff = this.bake(PUFF, 512, { h: 256, clamp: true })];
  }
}
