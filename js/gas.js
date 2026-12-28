// Burning gas. Two blasts, one in open air and one against the ground, were worked out beforehand as moving fluid (heat, soot, expansion, lift) and photographed
// from the side in thirty-two steps each: how hot every point looks, how solid it is, how light falls into it from four sides, and which way it is drifting.
// Here those steps are played back on upright or turning cards. Between two steps every point is carried along its own drift, so the cloud rolls on smoothly even
// when time is slowed; and because heat and light are kept apart, the same blast can burn in any colour, or be nothing but dust, and is lit by whatever sun there is.
// (Played pictures blended in between, edges eaten away, colour following age: the ways of Effekseer's sprite nodes, github.com/effekseer/Effekseer, MIT. Written anew.)
import * as THREE from 'three';
import { G, ATM } from './gfx.js';
import { V3, clamp, lerp, TAU } from './util.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), LAST = 31, W0 = .54;
export const FIRE = `vec3 fire(float k,vec3 c){vec3 a=c*c*.34,b=c*2.7,h=mix(c,vec3(1.),.42)*5.2;return a*smoothstep(.04,.34,k)+(b-a)*smoothstep(.32,.74,k)+(h-b)*smoothstep(.78,1.22,k);}`;
const far = (a, b) => a.z - b.z, DUST = [.46, .42, .36], SOOT = [.085, .08, .076];

export class Gas {
  constructor(fx, q, ADD, SOFT) {
    this.fx = fx; const n = this.N = [16, 28, 44][q.puffs > 400 ? 2 : q.puffs > 200 ? 1 : 0]; this.ready = 0;
    const g = new THREE.InstancedBufferGeometry(), at = (name, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; this.g = g; this.A = ['iP', 'iQ', 'iC', 'iM', 'iS'].map(k => at(k, 4));
    this.t = { tGasA: { value: null }, tGasB: { value: null }, tGasM: { value: null } };
    // iP: where, half its width at the last step. iQ: step, turn, which blast (sign: mirrored), heat. iC: what colour it burns, how it stands. iM: strength, how far eaten away, how softly it meets things, seed. iS: colour of its smoke, how much the fire lights it
    const m = new THREE.ShaderMaterial({ ...ADD, uniforms: { ...G, tDepth: fx.depth, uRes: fx.res, ...this.t }, vertexShader: `attribute vec4 iP,iQ,iC,iM,iS;varying vec2 vU;varying vec4 vQ,vM,vS;varying vec3 vC,vW,vL;varying float vD;uniform vec3 uSunDir;void main(){
        float w=mix(${W0},1.,iQ.x/${LAST}.),k=step(1.5,abs(iQ.z)),c=cos(iQ.y),s=sin(iQ.y),R=iP.w*w;vec2 q=mat2(c,s,-s,c)*(position.xy*R+vec2(0.,k>.5?R:iP.w*.50*iQ.x/${LAST}.));vec3 X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),Z=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
        if(iC.a>.01){vec3 u=normalize(mix(vec3(0.,1.,0.),Y,.35*smoothstep(.45,.95,abs(Z.y))));X=normalize(cross(u,Z));Y=u;Z=cross(X,Y);q.y*=iC.a;}
        vec3 o=iP.xyz+X*q.x+Y*q.y;
        vW=o;vec4 m=viewMatrix*vec4(o,1.);vD=-m.z;vU=position.xy;vU.x*=sign(iQ.z);vQ=iQ;vC=iC.rgb;vM=iM;vS=iS;vec3 l=vec3(dot(uSunDir,X),dot(uSunDir,Y),dot(uSunDir,Z));vL=vec3(mat2(c,-s,s,c)*l.xy,l.z);vL.x*=sign(iQ.z);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 vU;varying vec4 vQ,vM,vS;varying vec3 vC,vW,vL;varying float vD;uniform sampler2D tGasA,tGasB,tGasM,tCloud;${ATM}${SOFT}${FIRE}
        vec2 cel(float i){return vec2(mod(i,8.),floor(i*.125+.01));}
        vec2 win(float i,float k){float w=mix(${W0},1.,i/${LAST}.);return vec2(w,k>.5?1.-w*.5:.64-.25*i/${LAST}.);} // how much of the box the picture shows at this step, and where its middle is, counted down from the top
        void main(){float k=step(1.5,abs(vQ.z)),K=k*32.,i0=min(floor(vQ.x),${LAST - 1}.),f=clamp(vQ.x-i0,0.,1.),i1=i0+1.;vec2 e=vec2(.5+vU.x*.5,.5-vU.y*.5),n=vec2(texture2D(tCloud,e*1.15+vM.ww).b,texture2D(tCloud,e*2.6-vM.ww*1.7).g);
         vec2 w=win(vQ.x,k),w0=win(i0,k),w1=win(i1,k),P=vec2(.5,w.y)+(e-.5+(n-.5)*.022)*w.x,c0=cel(i0+K),c1=cel(i1+K),u=clamp((P-vec2(.5,w0.y))/w0.x+.5,.01,.99),d=(texture2D(tGasM,(c0+u)*.125).xy-.5)*.16;
         vec2 a0=clamp((P-d*f-vec2(.5,w0.y))/w0.x+.5,.006,.994),a1=clamp((P+d*(1.-f)-vec2(.5,w1.y))/w1.x+.5,.006,.994);a0=(c0+a0)*.125;a1=(c1+a1)*.125;
         vec3 A=mix(texture2D(tGasA,a0).rgb,texture2D(tGasA,a1).rgb,f);float nn=n.x*.6+n.y*.4,al=A.g*(.62+.76*nn),a=smoothstep(vM.y,vM.y+.42,al)*vM.x*soft(vD,vM.z)*smoothstep(5.,26.,vD);if(a<.004)discard;
         vec3 B=mix(texture2D(tGasB,a0).rgb,texture2D(tGasB,a1).rgb,f);float E=A.r*1.25*vQ.w*(.84+.46*nn),L=A.b*max(vL.y,0.)+B.r*max(vL.x,0.)+B.g*max(-vL.x,0.)+B.b*max(vL.z,0.)+max(-vL.z,0.)*(.20+.40*(1.-A.g))+max(-vL.y,0.)*.2,near=vS.a*textureLod(tGasA,a0,4.2).r*vQ.w;
         L*=L*(1.5-.5*L);vec3 sc=mix(uSunCol,vec3(dot(uSunCol,vec3(.30,.45,.25))),.42);vec3 sm=vS.rgb*(sc*L*.66*(.5+.5*A.g)+mix(uAmb,vec3(dot(uAmb,vec3(.333))),.2)*(.12+.95*A.b*A.b)*1.15+uFlashCol*uFlash*(.35+.65*A.b))*(.74+.52*nn)+vC*near*near*(.5+.5*nn);gl_FragColor=vec4((fogIt(sm,vW)*(1.-smoothstep(.5,1.,E)*.8)+fire(E,vC))*a,a*(1.-.35*smoothstep(.25,.9,E)));}` });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 3.6; this.m.visible = false; fx.g.fxScene.add(this.m); this.P = Array.from({ length: n }, () => ({ on: 0, p: V3(), v: V3(), c: [1, .5, .16], a: SOOT })); this.i = 0; this.S = []; this.dusty = this.busy = 0;
  }
  dress(t) { if (!t || !t.a) return; this.t.tGasA.value = t.a; this.t.tGasB.value = t.b; this.t.tGasM.value = t.m; this.ready = 1; }
  // k: 1 in open air, 2 against the ground. s: half its width when it is done. f0, f1: from which step to which
  add(p, v, o) {
    let q = null; for (let j = 0; j < this.N; j++) { const c = this.P[(this.i + j) % this.N]; if (!c.on) { q = c; this.i = (this.i + j + 1) % this.N; break; } if (!q || c.t / c.life > q.t / q.life) q = c; }
    q.on = 1; q.dust = 0; q.t = -(o.wait || 0); q.p.copy(p); if (v) q.v.copy(v); else q.v.set(0, 0, 0); q.k = (o.k || 1) * (o.flip ?? (Math.random() < .5 ? -1 : 1)); q.s = o.s; q.life = o.life; q.c = o.c || q.c; q.al = o.a ?? 1; q.heat = o.heat ?? 1; q.sm = o.smoke || SOOT; q.lit = o.lit ?? .8; q.r = o.r || 0; q.vr = o.vr || 0; q.f0 = o.f0 || 0; q.f1 = o.f1 ?? LAST; q.drag = o.drag ?? 1.6; q.up = o.up || 0; q.stand = o.stand ?? (Math.abs(q.k) > 1.5 ? 1 : 0); q.soft = o.soft ?? o.s * .3; q.seed = Math.random() * 7; q.er = o.er ?? .55; q.wind = o.wind ?? .4; q.pw = o.pw ?? .625; q.g0 = o.g0 ?? 1; q.lift = o.front || 0; return q;
  }
  // nothing burns: a wall of dust or spray thrown up from the ground
  cloud(p, r, k = 1, o = {}) { if (!this.ready) return false; const c = o.c || DUST, n = o.n ?? 1; for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd(0, 1), q = i ? r * rnd(.35, .8) : 0; this.add(_v.set(p.x + Math.cos(a) * q, p.y - r * .06, p.z + Math.sin(a) * q), _w.set(Math.cos(a) * r * (i ? .35 : 0), 0, Math.sin(a) * r * (i ? .35 : 0)), { k: 2, s: r * (i ? rnd(.75, 1.05) : 1.2) * (o.wide || 1), life: (o.life ?? 3) * rnd(.85, 1.15), heat: 0, smoke: c, lit: 0, a: (o.a ?? .8) * k, f0: 7, f1: LAST, wait: i ? rnd(0, .12) : 0, pw: .8, er: .5, wind: .5 }); } return true; }
  // the dust of something falling down: along the ground it rolls outward and climbs, higher up it hangs in the air as one torn cloud
  wall(p, y, r, k, c) { const low = p.y - y < r * .8, n = Math.min(4, Math.round((1 + r * .07) * k)); if (this.dusty > this.N * .6) return; for (let i = 0; i < n; i++) { const a = i * TAU / n + rnd(0, 1.2), q = n > 1 ? r * rnd(.3, .7) : 0, s = r * rnd(.95, 1.3) * (.7 + .3 * k); _v.set(p.x + Math.cos(a) * q, low ? y - s * .05 : p.y + rnd(-.2, .2) * r, p.z + Math.sin(a) * q); _w.set(Math.cos(a) * r * rnd(.5, 1.1) * k, 0, Math.sin(a) * r * rnd(.5, 1.1) * k); this.add(_v, _w, { k: low ? 2 : 1, s, life: rnd(2.6, 3.8) * Math.sqrt(r / 20), heat: 0, lit: 0, smoke: c, a: .60, f0: low ? 6 : 12, pw: .75, drag: 1.5, r: low ? 0 : rnd(0, TAU), stand: low ? rnd(.55, .85) : 0, g0: .35, soft: r * .4, wind: .6 }).dust = 1; } }
  // one tongue of a fire that goes on burning: it rolls up, blackens and is gone. Called at random moments, so many times a second
  tongue(x, y, z, k, c) { if (!this.ready || this.busy > this.N * .7) return false; _v.set(x + rnd(-3, 3) * k, y - 2.4 * k, z + rnd(-3, 3) * k); this.add(_v, _w.set(rnd(-2, 2), rnd(5, 9) * Math.sqrt(k), rnd(-2, 2)), { k: 1, s: rnd(8.5, 13) * k, life: rnd(1.1, 1.8) * Math.sqrt(k), heat: rnd(.95, 1.15), c, smoke: SOOT, a: .85, f0: 4, f1: 27, pw: .9, drag: .5, up: 5, r: rnd(-.7, .7), soft: 5 * k, er: .5, g0: .3, wind: 1.2, lit: .9 }); return true; }
  clear() { for (const q of this.P) q.on = 0; this.g.instanceCount = 0; this.m.visible = false; }
  update(dt, cam) {
    const S = this.S, e = cam.matrixWorldInverse.elements, wd = this.fx.wind; S.length = 0; this.dusty = this.busy = 0; for (const q of this.P) { if (!q.on) continue; this.dusty += q.dust; this.busy++; q.t += dt; if (q.t < 0) continue; if (q.t >= q.life) { q.on = 0; continue; } const d = Math.exp(-q.drag * dt), p = q.p, v = q.v, h = q.t / q.life; v.x *= d; v.y = v.y * d + q.up * dt; v.z *= d; p.x += (v.x + wd.x * q.wind * h) * dt; p.y += v.y * dt; p.z += (v.z + wd.z * q.wind * h) * dt; q.r += q.vr * dt; q.z = e[2] * p.x + e[6] * p.y + e[10] * p.z + q.lift; S.push(q); }
    const n = S.length; this.m.visible = n > 0 && !!this.ready; this.g.instanceCount = n; if (!n) return; if (n > 1) S.sort(far); const [P, Q, C, M, D] = this.A.map(a => a.array);
    for (let i = 0; i < n; i++) { const q = S[i], j = i * 4, k = q.t / q.life, c = q.c, s = q.sm; P[j] = q.p.x; P[j + 1] = q.p.y; P[j + 2] = q.p.z; P[j + 3] = q.s * (1 - (1 - q.g0) * Math.exp(-5 * k)); Q[j] = lerp(q.f0, q.f1, Math.pow(k, q.pw)); Q[j + 1] = q.r; Q[j + 2] = q.k; Q[j + 3] = q.heat; C[j] = c[0]; C[j + 1] = c[1]; C[j + 2] = c[2]; C[j + 3] = q.stand; M[j] = q.al * clamp((1 - k) * 4, 0, 1) * clamp(q.t * 40, 0, 1); M[j + 1] = .02 + q.er * k * k; M[j + 2] = q.soft; M[j + 3] = q.seed; D[j] = s[0]; D[j + 1] = s[1]; D[j + 2] = s[2]; D[j + 3] = q.lit; }
    for (const a of this.A) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}
const _v = V3(), _w = V3();
