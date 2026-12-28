// How a machine gets to work: flown in at dusk under half a dozen heavy lifters, on steel cable, and dropped the last forty metres.
import * as THREE from 'three';
import { G, patch, TBN } from './gfx.js';
import { CRAFT } from './craft.js';
import { bakeAO } from './kit.js';
import { grown } from './build.js';
import { simpleMaterial } from './city.js';
import { STEAM, SPARK } from './fx.js';
import { V3, clamp, lerp, damp, smooth, sat, ease, noise1, TAU } from './util.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), knots = n => Array.from({ length: n }, () => ({ p: V3(), o: V3() }));
const [_a, _t, _x, _y, _p, _v1, _v2, _v3, _v4, _v5, _v6, _v7, _v8] = Array.from({ length: 13 }, () => V3()), _q1 = new THREE.Quaternion();
const cache = {}; // the shapes are cut once and kept
export const craft = (r, k, small) => { if (cache[k]) return cache[k]; const g = CRAFT[k](), a = bakeAO(r, g, small ? { dirs: 18, size: 256, bias: .06 } : { dirs: 28, size: 512, bias: .12 }), A = g.attributes.aA; for (let i = 0; i < a.length; i++) A.array[i * 4] = a[i]; return cache[k] = g; };
// where each lifter flies, seen from the machine it carries: left, up, ahead
const SLOT = [[17, 129, 25], [-17, 129, 25], [33, 140, -3], [-33, 140, -3], [16, 134, -31], [-16, 134, -31]];
// and the pair of lugs its sling is shackled to: a joint, and two places on the armour that belongs to it, picked so that every cable runs clear of masts, lamps, funnels and cranes
const LUGS = {
  halcyon: [['paL', [-.9, 7, 5], [6.1, 9.3, 5]], ['paR', [.9, 7, 5], [-6.1, 9.3, 5]], ['paL', [8.1, 10.2, 3], [8.1, 9.6, -5]], ['paR', [-8.1, 10.2, 3], [-8.1, 9.6, -5]], ['chest', [2, 15.9, -10], [7.6, 12.9, -10]], ['chest', [-2, 15.9, -10], [-7.6, 12.9, -10]]],
  bessemer: [['paL', [-1.1, 9.4, 4.5], [4.9, 9.7, 4.5]], ['paR', [1.1, 9.4, 4.5], [-4.9, 9.7, 4.5]], ['paL', [6.6, 9.8, 3.5], [6.6, 9.8, -4.5]], ['paR', [-6.6, 9.8, 3.5], [-6.6, 9.8, -4.5]], ['chest', [2.4, 16.9, -9.5], [2.4, 16.1, -15.5]], ['chest', [-2.4, 16.9, -9.5], [-2.4, 16.1, -15.5]]],
  stevedore: [['paL', [1.6, 7.8, 5], [6, 7.1, 5]], ['paR', [0, 10, 6], [-6, 9.2, 6]], ['paL', [7, 7.5, 2.5], [7, 7.4, -3.5]], ['paR', [-7.5, 9, 3], [-7.5, 9.1, -4]], ['chest', [3, 16.9, -2], [3, 15.2, -9]], ['chest', [-5, 19.1, -5], [-5, 15.8, -11.5]]]
};
const K = 12, J = 6, RISE = 13.5, SEAT = 1.14, FALL = 4, THROAT = -6.2; // knots in the falls and in each leg; hook above lugs; horn from centre; sheave above seat; where the cable leaves the winch
const R1 = .42, R2 = .37, RND = 8, SUB = 3, A1 = (K - 1) * SUB + 1, A2 = (J - 1) * SUB + 1, PER = (A1 * 2 + A2 * 2) * (RND + 1); // how fat, and how finely drawn

// wire rope: six strands laid round one another, each of them a bundle of wires. Up close it is all there; further off only the sheen is left
export function cableMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .4, metalness: .8 });
  return patch(m, { key: 'cable', vpars: 'attribute vec3 aC;varying vec3 vC;uniform float uPix;', vbegin: 'vC=aC;transformed+=normalize(normal)*max(0.,-(modelViewMatrix*vec4(position,1.)).z*uPix*.62-.2);' /* far off a cable is still a line, never a row of dashes */, fpars: TBN + 'varying vec3 vC;uniform sampler2D tGrunge;vec2 xN;',
    fmap: `float ph=6.*vC.x-vC.y*1.38,wr=vC.x*66.+ph*1.5,s1=(1.-smoothstep(.22,.75,fwidth(ph)))*(1.-uLow),s2=(1.-smoothstep(.25,.7,fwidth(wr)))*(1.-uLow),f=fract(ph)-.5,gr=smoothstep(.5,.24,abs(f));xN=vec2(.90,-.43)*f*2.1*s1;xN.x+=(fract(wr)-.5)*.85*s2;
    vec4 g=texture2D(tGrunge,vec2(vC.y*.055+vC.z,vC.x*.5+vC.z*3.)),g2=texture2D(tGrunge,vec2(vC.y*.4,vC.x*1.5)+vC.z);vec3 base=mix(vec3(.235,.245,.25),vec3(.13,.137,.14),g.b);float old=smoothstep(.56,.80,g.r*.7+g2.g*.35);base=mix(base,vec3(.085,.056,.040)*(.7+g2.a*.6),old*.5);base*=mix(.46,mix(.16,1.,gr),s1)*mix(1.,mix(.62,1.,smoothstep(.5,.2,abs(fract(wr)-.5))),s2);
    diffuseColor.rgb=base;xMetal=.78*(1.-old*.6);xRough=clamp(mix(.50,.34,uWet)+(g2.b-.5)*.24+old*.22+(1.-s1)*.10,.14,.9);xAO=mix(.50,mix(.35,1.,gr),s1);`,
    fnormal: 'if(uLow<.5&&dot(xN,xN)>1e-5)normal=normalize(cot(normal,-vViewPosition,vec2(vC.x*2.5,vC.y))*vec3(xN,1.));' });
}

const COS = Array.from({ length: RND + 1 }, (_, i) => Math.cos(i / RND * TAU)), SIN = COS.map((_, i) => Math.sin(i / RND * TAU));

export class Lift {
  constructor(f) {
    const g = f.g, r = g.r, N = this.N = g.q.plain ? 4 : 6; this.f = f; this.g = g; this.fx = f.fx; this.group = new THREE.Group(); this.o = new THREE.Object3D(); this.t = 0; this.spin = 0; this.v = 1; this.on = 1;
    const M = (geo, n, key) => { const m = new THREE.InstancedMesh(geo, simpleMaterial({ key }), n); m.frustumCulled = false; m.castShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); return m; };
    this.body = M(craft(r, 'lifter'), N, 'l'); this.rot = M(craft(r, 'rotor'), N * 2, 'l'); this.block = M(craft(r, 'block', 1), N, 'l'); this.horn = M(craft(r, 'horn', 1), N, 'l'); this.eye = M(craft(r, 'eye', 1), N * 2, 'l'); this.foot = M(craft(r, 'shackle', 1), N * 2, 'l'); this.lug = M(craft(r, 'lug', 1), N * 2, 'l'); this.rope();
    // the blur a blade leaves
    this.disc = new THREE.InstancedMesh(new THREE.CircleGeometry(11.6, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...G, uS: { value: 0 } }, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=position.xz/11.6;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'varying vec2 u;varying vec3 w;uniform float uS,uFlash;uniform vec3 uAmb,uSunCol,uFlashCol;void main(){float r=length(u),a=atan(u.y,u.x);if(r>1.)discard;float s=.5+.5*cos(a*4.+uS*4.);s=pow(s,5.)*.75+.25;float k=smoothstep(.06,.2,r)*smoothstep(1.,.9,r)*(.55+.45*r);vec3 c=uAmb*.5+uSunCol*.05+uFlashCol*uFlash*.3+vec3(.75,.55,.08)*smoothstep(.93,.955,r)*smoothstep(.995,.97,r)*.5;gl_FragColor=vec4(c,k*s*.42);}' }), N * 2); this.disc.frustumCulled = false; this.group.add(this.disc); g.hideInMirror.push(this.disc);
    g.scene.add(this.group); const p = f.p.ac, H = LUGS[f.p.id].map(([b, q, r]) => [b, grown(f.p.id, b, q), grown(f.p.id, b, r)]); this.L = Array.from({ length: N }, (_, j) => { const i = N < 6 && j > 1 ? j + 2 : j, s = SLOT[i], h = H[i]; return { s, h, n: i, p: V3(), v: V3(), q: new THREE.Quaternion(), bank: 0, pitch: 0, ph: i * 1.9, free: 0, T: V3(), P: V3(), Q: V3(), D: V3(0, 1, 0), X: V3(1, 0, 0), Y: V3(1, 0, 0), foot: [V3(), V3()], main: knots(K + 1), leg: [knots(J), knots(J)], len: 40, ll: [14, 14], seed: i * .37 + .11, out: V3((s[0] > 0 ? 1 : -1) * rnd(.4, 1), rnd(.25, .5), 1) }; });
    this.beams = [0, 1].map(() => f.fx.beam({ c: [.84, .92, 1], i: f.stage.id === 'eye' ? .1 : .26, r: 15, len: 180 })); this.root = V3(); this.yaw = p.yaw; this.set = 1; this.vel = V3(); this.lean = 0; this.jolt = 0;
  }
  // stand the whole party over a point, at once
  place(root, yaw) { this.root.copy(root); this.yaw = yaw; this.set = 1; }
  // where a sling is made fast, wherever the armour has got to
  tie(l, j, out) { const h = l.h[1 + j]; return out.set(h[0], h[1], h[2]).applyMatrix4(this.f.p.ac.B[l.h[0]].matrixWorld); }
  // the whole rig takes a knock: every cable still under load trembles
  shudder(k, still) { this.jolt = Math.min(1.2, Math.max(this.jolt, k)); if (!still) this.f.a.strain(k); }
  let(i) { // two pins blown at once, and everything the load was stretching comes back up
    const l = this.L[i]; if (!l || l.free) return; l.free = 1; const fx = this.fx, h = 1 / 120, up = l.D, side = V3(), v = V3(), back = (n, w) => n.o.copy(n.p).addScaledVector(w, -h);
    for (let j = 0; j < 2; j++) { const q = l.foot[j]; fx.flash(q, 15, [1, .7, .35], 6, .13); fx.sparks(q, 15, 34); for (let k = 0; k < 2; k++) fx.steam(q, V3(rnd(-1, 1), rnd(-.2, .8), rnd(-1, 1)), 1.2, 1); }
    side.set(rnd(-1, 1), 0, rnd(-1, 1)).normalize(); const bow = rnd() < .5 ? -1 : 1; for (let k = 0; k <= K; k++) { const u = Math.min(1, k / (K - 1)); back(l.main[k], v.copy(up).multiplyScalar(15 * u * u).addScaledVector(side, 17 * Math.sin(u * Math.PI)).addScaledVector(l.Y, 9 * bow * Math.sin(u * TAU)).add(l.v)); }
    for (let j = 0; j < 2; j++) { const L = l.leg[j], a = V3().subVectors(l.P, l.foot[j]).normalize(), o = V3().copy(l.Y).multiplyScalar(j ? -1 : 1).negate(); for (let k = 0; k < J; k++) { const u = k / (J - 1); back(L[k], v.copy(a).multiplyScalar(15 + 13 * u * rnd(.8, 1.2)).addScaledVector(o, 14 * u * u * rnd(.6, 1.3)).addScaledVector(side, 6 * u * rnd(-1, 1)).add(l.v)); } }
    this.shudder(.5, 1); this.f.a.unhook(i, this.f.pan(l.P));
  }
  update(dt, rt) {
    if (!this.on || this.wait) return; const f = this.f, fx = this.fx, t = this.t += dt; this.spin += dt * 21; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), O = this.o, T = V3(), A = V3(), B = V3(), gone = this.away; if (gone) this.gt = (this.gt || 0) + dt; let far = 1;
    for (let i = 0; i < this.N; i++) {
      const l = this.L[i], S = l.s; if (!l.free || !gone) { T.set(this.root.x + c * S[0] + s * S[2], this.root.y + S[1], this.root.z - s * S[0] + c * S[2]); T.x += noise1(t * .5 + l.ph) * 2.2; T.y += noise1(t * .42 + l.ph * 3) * 1.7 + (l.free ? 5 * smooth(0, 1.2, this.lt || 0) : 0); T.z += noise1(t * .47 + l.ph * 7) * 2.2; if (this.set) { l.p.copy(T); l.v.set(0, 0, 0); } else { A.subVectors(T, l.p).multiplyScalar(4.2).sub(l.v); l.v.addScaledVector(A, 1 - Math.exp(-dt * 3)); l.p.addScaledVector(l.v, dt); } }
      else { const k = smooth(.2 + i * .12, 3.4, this.gt); A.set(l.out.x * 20 - s * 46, 8 + l.out.y * 16, -c * 46).multiplyScalar(k); l.v.lerp(A, 1 - Math.exp(-dt * .9)); l.p.addScaledVector(l.v, dt); }
      // nose down to go forward, over to one side to turn
      const fz = l.v.x * s + l.v.z * c, fx_ = l.v.x * c - l.v.z * s; l.pitch = damp(l.pitch, clamp((fz + this.vel.length() * (gone ? 0 : 1)) * .0042, -.26, .26), 1.6, dt); l.bank = damp(l.bank, clamp(-fx_ * .012, -.34, .34), 1.6, dt); const yw = this.yaw + (gone ? Math.PI * smooth(.3, 3.2, this.gt) * (S[0] > 0 ? 1 : -1) : noise1(t * .3 + l.ph) * .05); O.position.copy(l.p); O.rotation.set(l.pitch + noise1(t * .8 + l.ph) * .02, yw, l.bank + noise1(t * .7 + l.ph * 2) * .03, 'YXZ'); O.scale.setScalar(1); O.updateMatrix(); this.body.setMatrixAt(i, O.matrix); const m = O.matrix.clone(); l.q.copy(O.quaternion);
      for (const [j, y, z, d] of [[0, 8.2, 7.3, 1], [1, 11.2, -11.3, -1]]) { O.position.set(0, y, z); O.rotation.set(0, this.spin * d + l.ph, 0); O.updateMatrix(); O.matrix.premultiply(m); this.rot.setMatrixAt(i * 2 + j, O.matrix); O.position.set(0, y + .15, z); O.rotation.set(0, 0, 0); O.updateMatrix(); O.matrix.premultiply(m); this.disc.setMatrixAt(i * 2 + j, O.matrix); }
      if (l.p.distanceTo(this.root) < 520) far = 0;
      // lamps
      const E = f.stage.id === 'eye' ? .5 : 1; B.set(0, -3.6, 11.8).applyMatrix4(m); fx.shine(B.x, B.y, B.z, 4.6, [.86, .93, 1], 1.1 * E, 0); for (const q of [1.9, -1.9]) { A.set(q, -5.4, 4).applyMatrix4(m); fx.shine(A.x, A.y, A.z, 2.6, [.86, .93, 1], .8 * E, 0); } A.set(3.5, .1, 6.2).applyMatrix4(m); fx.shine(A.x, A.y, A.z, 3.4, [1, .1, .05], 1.4, 0); A.set(-3.5, .1, 6.2).applyMatrix4(m); fx.shine(A.x, A.y, A.z, 3.4, [.1, 1, .4], 1.1, 0); if (Math.sin(t * 7 + l.ph * 5) > .8) { A.set(0, 9.4, -12.4).applyMatrix4(m); fx.shine(A.x, A.y, A.z, 6, [1, 1, 1], 2.4, 0); }
      if (i < 2) { const b = this.beams[i]; T.subVectors(this.look || this.root, B); T.x += noise1(t * .4 + l.ph) * 14; T.z += noise1(t * .37 + l.ph * 2) * 14; b.set(B, T.normalize()); b.m.material.uniforms.uI.value = b.o.i * (this.dim ?? 1); }
      this.sling(l, i, m, dt);
    }
    this.set = 0; this.jolt *= Math.exp(-dt * 1.8); for (const q of [this.body, this.rot, this.disc, this.block, this.horn, this.eye, this.foot, this.lug]) q.instanceMatrix.needsUpdate = true; for (const k of ['position', 'normal', 'aC']) this.wire.attributes[k].needsUpdate = true; this.disc.material.uniforms.uS.value = this.spin;
    // forty tonnes of air a second has to go somewhere
    const rp = this.root; if (!gone && rp.y < 90 && Math.random() < dt * 40) { const a = rnd(0, TAU), r = rnd(10, 46); this.g.water.poke(rp.x + Math.cos(a) * r, rp.z + Math.sin(a) * r, 7, -.5); fx.puffAt(V3(rp.x + Math.cos(a) * r, 1, rp.z + Math.sin(a) * r), V3(Math.cos(a) * rnd(16, 34), rnd(1, 5), Math.sin(a) * rnd(16, 34)), { s0: 3, s1: rnd(10, 18), life: rnd(.9, 1.8), a: .3, c: [.62, .67, .7], drag: 1.2, soft: 5 }); }
    { const c = this.g.cam.position; let d = 1e9; for (const l of this.L) d = Math.min(d, c.distanceTo(l.p)); this.f.a.heli(Math.min(1.1, Math.pow(112 / d, 1.15)) * (gone ? 1 - smooth(4, 12, this.gt) : 1) * (this.hushed ?? 1)); }
    if (gone && (far || this.gt > 13)) this.end();
  }
  // one skin for all the cables: tubes whose rings are laid out afresh every frame
  rope() {
    const n = this.N * PER, g = this.wire = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }; at('position', 3); at('normal', 3); at('aC', 3); const I = []; let b = 0; for (let i = 0; i < this.N; i++) for (const m of [A1, A1, A2, A2]) { for (let r = 0; r < m - 1; r++) for (let q = 0; q < RND; q++) { const a = b + r * (RND + 1) + q, c = a + RND + 1; I.push(a, a + 1, c, a + 1, c + 1, c); } b += m * (RND + 1); } g.setIndex(I);
    this.skin = new THREE.Mesh(g, cableMaterial()); this.skin.frustumCulled = false; this.skin.castShadow = true; this.skin.receiveShadow = true; this.group.add(this.skin);
  }
  // draw one cable through its knots; X0 and X1 push it sideways at the top and the foot, v0 is how far along its own length it starts
  tube(b, P, n, r, seed, len, X0, X1, off) {
    const W = this.wire.attributes, pa = W.position.array, na = W.normal.array, ca = W.aC.array, R = (n - 1) * SUB + 1, a = _a, t = _t, x = _x, y = _y, p = _p; for (let i = 0; i < R; i++) {
      const u = i / (R - 1) * (n - 1), k = Math.min(n - 2, Math.floor(u)), f = u - k, p0 = P[Math.max(0, k - 1)].p, p1 = P[k].p, p2 = P[k + 1].p, p3 = P[Math.min(n - 1, k + 2)].p, f2 = f * f, f3 = f2 * f, w0 = -.5 * f3 + f2 - .5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1, w2 = -1.5 * f3 + 2 * f2 + .5 * f, w3 = .5 * f3 - .5 * f2, d0 = -1.5 * f2 + 2 * f - .5, d1 = 4.5 * f2 - 5 * f, d2 = -4.5 * f2 + 4 * f + .5, d3 = 1.5 * f2 - f;
      p.set(p0.x * w0 + p1.x * w1 + p2.x * w2 + p3.x * w3, p0.y * w0 + p1.y * w1 + p2.y * w2 + p3.y * w3, p0.z * w0 + p1.z * w1 + p2.z * w2 + p3.z * w3); t.set(p0.x * d0 + p1.x * d1 + p2.x * d2 + p3.x * d3, p0.y * d0 + p1.y * d1 + p2.y * d2 + p3.y * d3, p0.z * d0 + p1.z * d1 + p2.z * d2 + p3.z * d3); if (t.lengthSq() < 1e-8) t.set(0, -1, 0); t.normalize();
      const s = i / (R - 1); if (X0) { a.copy(X0).multiplyScalar(1 - s).addScaledVector(X1, s); a.addScaledVector(t, -a.dot(t)); if (a.lengthSq() > 1e-6) p.addScaledVector(a.normalize(), off); } if (!i) x.set(t.z, t.x, t.y); x.addScaledVector(t, -x.dot(t)); if (x.lengthSq() < 1e-6) x.set(1, .2, .3).addScaledVector(t, -t.x - .2 * t.y - .3 * t.z); x.normalize(); y.crossVectors(t, x);
      for (let q = 0; q <= RND; q++, b++) { const c = COS[q], z = SIN[q], nx = x.x * c + y.x * z, ny = x.y * c + y.y * z, nz = x.z * c + y.z * z, o = b * 3; pa[o] = p.x + nx * r; pa[o + 1] = p.y + ny * r; pa[o + 2] = p.z + nz * r; na[o] = nx; na[o + 1] = ny; na[o + 2] = nz; ca[o] = q / RND; ca[o + 1] = (1 - s) * len; ca[o + 2] = seed; } } return b;
  }
  // from each winch two falls of cable run down to a hook block, and from the hook a sling of two legs goes to the lugs
  sling(l, i, m, dt) {
    const T = l.T.set(0, THROAT, -1.2).applyMatrix4(m), M = l.main, O = this.o, D = l.D, A = this.tie(l, 0, _v1), B = this.tie(l, 1, _v2), hx = l.X.set(1, 0, 0).applyQuaternion(l.q), t = this.t;
    // lugs first: they belong to the machine and stay with it
    { const bq = this.f.p.ac.B[l.h[0]].getWorldQuaternion(_q1), ax = _v3.subVectors(B, A).normalize(), up = _v4.set(0, 1, 0).applyQuaternion(bq); up.addScaledVector(ax, -up.dot(ax)).normalize(); const s = _v5.crossVectors(up, ax); O.matrix.makeBasis(s, up, ax); O.quaternion.setFromRotationMatrix(O.matrix); O.scale.setScalar(1.15); for (let j = 0; j < 2; j++) { O.position.copy(j ? B : A); O.updateMatrix(); this.lug.setMatrixAt(i * 2 + j, O.matrix); (j ? B : A).addScaledVector(up, 1.0); } }
    if (!l.free) { // under load: as straight as a ruled line, and never quite still
      const mid = _v3.addVectors(A, B).multiplyScalar(.5); D.subVectors(T, mid).normalize(); l.P.copy(mid).addScaledVector(D, RISE); l.Q.copy(l.P).addScaledVector(D, FALL); l.Y.subVectors(B, A); l.Y.addScaledVector(D, -l.Y.dot(D)).normalize(); const amp = .035 + this.jolt * .62, S = _v4.crossVectors(D, l.Y); l.len = T.distanceTo(l.Q);
      for (let k = 0; k < K; k++) { const u = k / (K - 1), n = M[k]; n.o.copy(n.p); n.p.lerpVectors(T, l.Q, u).addScaledVector(l.Y, amp * (Math.sin(u * Math.PI) * Math.sin(t * 21 + l.ph) + .45 * Math.sin(u * TAU) * Math.sin(t * 39 + l.ph * 2))).addScaledVector(S, amp * .7 * Math.sin(u * Math.PI) * Math.sin(t * 24 + l.ph * 3)); } M[K].p.copy(l.P);
      for (let j = 0; j < 2; j++) { const F = j ? B : A, L = l.leg[j]; l.foot[j].copy(F); _v5.copy(l.P).addScaledVector(l.Y, (j ? 1 : -1) * SEAT); l.ll[j] = F.distanceTo(_v5); for (let k = 0; k < J; k++) { const u = k / (J - 1); L[k].p.lerpVectors(_v5, F, u).addScaledVector(S, amp * .4 * Math.sin(u * Math.PI) * Math.sin(t * 33 + l.ph + j * 2)); } } }
    else this.swing(l, T, dt);
    // the ironwork
    const Bx = _v3.copy(hx).addScaledVector(D, -hx.dot(D)); if (Bx.lengthSq() < .05) Bx.copy(l.Y); Bx.normalize(); const seat = (q, X, n, s) => { _v5.crossVectors(X, D); O.matrix.makeBasis(X, D, _v5); O.quaternion.setFromRotationMatrix(O.matrix); O.position.copy(l.P); O.scale.setScalar(s); O.updateMatrix(); q.setMatrixAt(n, O.matrix); }; seat(this.block, Bx, i, 1); seat(this.horn, l.Y, i, 1); O.scale.setScalar(1);
    const pt = (q, n, p, to, X, s) => { const d = _v5.subVectors(to, p).normalize(), z = _v6.crossVectors(X, d); if (z.lengthSq() < 1e-4) z.set(0, 0, 1); z.normalize(); const x = _v7.crossVectors(d, z); O.matrix.makeBasis(x, d, z); O.quaternion.setFromRotationMatrix(O.matrix); O.position.copy(p); O.scale.setScalar(s); O.updateMatrix(); q.setMatrixAt(n, O.matrix); }; const Z = _v8.crossVectors(l.Y, D);
    for (let j = 0; j < 2; j++) { const L = l.leg[j]; pt(this.eye, i * 2 + j, L[0].p, L[1].p, l.Y, 1); pt(this.foot, i * 2 + j, L[J - 1].p, L[J - 2].p, Z, 1); }
    let b = i * PER; for (const s of [1, -1]) b = this.tube(b, M, K, R1, l.seed + s * .1, l.len, hx, Bx, s); for (let j = 0; j < 2; j++) b = this.tube(b, l.leg[j], J, R2, l.seed + .5 + j * .2, l.ll[j]);
  }
  // let go: the same knots, now with weight and nothing holding their feet. Steel bends in long curves and will not fold
  swing(l, T, dt) {
    l.len = Math.max(l.cut || 27, l.len - dt * 6.5); const M = l.main, seg = l.len / (K - 1), n = dt > 0 ? 2 : 0, h = dt / Math.max(1, n), D = _v3, pull = (a, b, rest, wa, wb, k = 1) => { D.subVectors(b, a); const L = D.length() || 1, w = wa + wb, e = (L - rest) / L * k / w; a.addScaledVector(D, e * wa); b.addScaledVector(D, -e * wb); }, stiff = (a, b, least, wa, wb) => { D.subVectors(b, a); if (D.lengthSq() < least * least) pull(a, b, least, wa, wb, .35); };
    const steel = (R, n, w, s, f) => { for (let k = 1; k < n - 1; k++) { const a = R[k - 1], b = R[k + 1], c = R[k], wa = w(k - 1), wb = w(k + 1), wc = w(k), q = 1 / (wc + (wa + wb) * .25); D.addVectors(a.p, b.p).multiplyScalar(.5).sub(c.p).multiplyScalar(s * q); c.p.addScaledVector(D, wc); a.p.addScaledVector(D, -.5 * wa); b.p.addScaledVector(D, -.5 * wb);
        D.set(a.p.x - a.o.x + b.p.x - b.o.x, a.p.y - a.o.y + b.p.y - b.o.y, a.p.z - a.o.z + b.p.z - b.o.z).multiplyScalar(.5); D.x -= c.p.x - c.o.x; D.y -= c.p.y - c.o.y; D.z -= c.p.z - c.o.z; D.multiplyScalar(f * q); c.o.addScaledVector(D, -wc); a.o.addScaledVector(D, .5 * wa); b.o.addScaledVector(D, .5 * wb); } };
    const fall = (p, k) => { D.subVectors(p.p, p.o).multiplyScalar(k); p.o.copy(p.p); p.p.add(D); p.p.y -= 26 * h * h; }, w = k => k === 0 ? 0 : k === K ? .10 : k === K - 1 ? .3 : 1, wl = k => k === 0 ? 0 : k === J - 1 ? .5 : 1;
    for (let q = 0; q < n; q++) { const k0 = Math.exp(-h * .45), k1 = Math.exp(-h * .8); for (let k = 1; k <= K; k++) fall(M[k], k0); for (const L of l.leg) for (let k = 1; k < J; k++) fall(L[k], k1); M[0].o.copy(M[0].p); M[0].p.lerp(T, 1 / (n - q)); steel(M, K, w, .035, .10); for (const L of l.leg) steel(L, J, wl, .04, .08);
      for (let it = 0; it < 9; it++) { for (let k = 0; k < K; k++) pull(M[k].p, M[k + 1].p, k === K - 1 ? FALL : seg, w(k), w(k + 1)); for (let k = 0; k < K - 1; k++) stiff(M[k].p, M[k + 2].p, k === K - 2 ? (seg + FALL) * .95 : seg * 1.93, w(k), w(k + 2)); for (let k = 0; k < K - 4; k++) stiff(M[k].p, M[k + 4].p, seg * 3.1, w(k), 1); }
      l.D.subVectors(M[K - 1].p, M[K].p).normalize(); l.P.copy(M[K].p); l.Q.copy(M[K - 1].p); l.Y.addScaledVector(l.D, -l.Y.dot(l.D)); if (l.Y.lengthSq() < 1e-4) l.Y.set(1, .1, .2).addScaledVector(l.D, -l.D.x); l.Y.normalize();
      for (let j = 0; j < 2; j++) { const L = l.leg[j], s = l.ll[j] / (J - 1); L[0].o.copy(L[0].p); L[0].p.copy(l.P).addScaledVector(l.Y, (j ? 1 : -1) * SEAT); for (let it = 0; it < 6; it++) { for (let k = 0; k < J - 1; k++) pull(L[k].p, L[k + 1].p, s, k ? 1 : 0, k === J - 2 ? .5 : 1); for (let k = 0; k < J - 2; k++) stiff(L[k].p, L[k + 2].p, s * 1.9, k ? 1 : 0, k === J - 3 ? .5 : 1); } } }
  }
  leave() { if (this.away) return; for (const l of this.L) if (!l.free) { l.free = 1; for (const R of [l.main, ...l.leg]) for (const n of R) n.o.copy(n.p); } this.away = 1; this.gt = 0; for (const b of this.beams) b.on(false); }
  end() { if (!this.on) return; this.on = 0; this.g.scene.remove(this.group); const h = this.g.hideInMirror, i = h.indexOf(this.disc); if (i >= 0) h.splice(i, 1); for (const m of [this.body, this.rot, this.block, this.horn, this.eye, this.foot, this.lug, this.disc]) { m.material.dispose(); m.dispose(); } this.disc.geometry.dispose(); this.wire.dispose(); this.skin.material.dispose(); for (const b of this.beams) b.on(false); this.f.a.heli(0); if (this.f.lift === this) this.f.lift = null; }
}
