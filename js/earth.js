// Where the street has been forced up from below: broken paving leaning out from a bank of wet earth, round a hole with something in it.
import * as THREE from 'three';
import { patch } from './gfx.js';
import { Lite, m } from './dress.js';
import { V3, rng, lerp, clamp, damp, smooth, sat, TAU } from './util.js';

const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v) * 2 - 1; };
const fbm = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= .5; } return s; };
export const MUD = [.150, .112, .080], CLOD = [.09, .066, .046];
const ROAD = m('#26282a', 0, .62, .15), BED = m('#8a857a', 0, .9, .35), SUB = m('#5c5146', 0, .95, .2), PAVE = m('#8f8c84', 0, .8, .4), LINE = m('#c9c7ba', 0, .6, .75), BAR = m('#4a2c1c', .5, .6, .9);

const BMP = 'vec3 bmp(vec3 N,vec3 p,float h){vec3 a=dFdx(p),b=dFdy(p),r=cross(b,N),q=cross(N,a);float d=dot(a,r);vec3 g=sign(d)*(dFdx(h)*r+dFdy(h)*q);return normalize(abs(d)*N-g);}float sH,sF;';
// wet clay with stones in it, the relief taken from the shape of the texture itself
export function soil(u) {
  const mt = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8, metalness: 0 });
  return patch(mt, { key: 'soil', uniforms: u, vpars: 'attribute float aO;varying float vO;uniform float uK,uBoil,uTime;', vbegin: 'vO=aO;transformed.y=mix(-1.5,transformed.y,uK);transformed.y+=uBoil*(sin(uTime*23.+position.x*1.7)*sin(uTime*17.+position.z*1.3))*.35;', fpars: 'varying float vO;uniform sampler2D tGrunge;' + BMP, fmap: `
vec4 s1=texture2D(tGrunge,vWPos.xz*.071+vWPos.y*.05),s2=texture2D(tGrunge,vWPos.zx*.23+vWPos.y*.17),s3=texture2D(tGrunge,vWPos.xz*.61+vWPos.y*.4);sF=clamp(30./vDep,.10,1.);sH=s1.r*.95+(s2.g*.42+s3.b*.15*sF)*mix(sF,1.,.3);
float st=smoothstep(.62,.74,s2.r);vec3 c=mix(vec3(.034,.021,.012),vec3(.130,.083,.046),smoothstep(.25,.85,sH/1.5));c=mix(c,vec3(.15,.135,.115),st*.55);float dp=smoothstep(.55,.2,s1.b)*uWet;
diffuseColor.rgb=c*mix(1.,.55,dp)*mix(.25,1.,vO);xRough=mix(.82,.24,dp);xAO=vO;`, fnormal: 'normal=bmp(normal,-vViewPosition,sH*.95*mix(sF,1.,.25));' });
}
export const paving = () => patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7, metalness: 0 }), { key: 'paving', vpars: 'attribute vec4 aT,aS;varying vec3 vO,vC;varying vec2 vQ;varying vec3 vOn;', vbegin: 'vO=position;vOn=normal;vC=aT.rgb/255.;vQ=vec2(aS.x,aS.y)/255.;\n#ifdef USE_INSTANCING\nvO+=vec3(instanceMatrix[3].x,0.,instanceMatrix[3].z);\n#endif\n', fpars: 'varying vec3 vO,vC,vOn;varying vec2 vQ;uniform sampler2D tGrunge;' + BMP, fmap: `
vec3 an=abs(normalize(vOn));vec2 q=an.y>.6?vO.xz:an.x>an.z?vO.zy:vO.xy;vec4 g1=texture2D(tGrunge,q*.083),g2=texture2D(tGrunge,q*.31+.3),g3=texture2D(tGrunge,q*1.3);vec3 c=vC*vC;float tp=smoothstep(.55,.75,normalize(vOn).y),dk=step(c.r,.03);
float grit=g3.g*.6+g2.r*.4,cr=smoothstep(.035,.0,abs(g1.r-.5))*tp;sF=clamp(30./vDep,.06,1.);sH=mix(g2.r*.55+g3.g*.22*sF,g3.g*.085+g2.b*.05,tp)-cr*.10;c*=mix(.62,1.28,grit);c=mix(c,vec3(.085,.062,.043),smoothstep(.50,.78,g1.g+.25*g2.b)*mix(.85,.60,tp));c*=1.-cr*.7;
float pb=smoothstep(.60,.70,g3.r)*(1.-tp)*(1.-dk);c=mix(c,vec3(.24,.225,.20)*mix(.6,1.3,g2.g),pb*.5);float dp=smoothstep(.62,.30,g1.b)*uWet;diffuseColor.rgb=c*mix(1.,.62,uWet*.8);xRough=mix(vQ.y,mix(.52,.16,tp),dp);xMetal=vQ.x;xAO=mix(.55,1.,clamp(vO.y*.6+1.,0.,1.));`, fnormal: 'normal=bmp(normal,-vViewPosition,sH*sF);' });
// a piece of road: tar on top, broken concrete under it, dirt under that, and the bars that held it together
export function slab(seed, R, paint) {
  const r = rng(seed), k = new Lite(), P = [], J = () => r.range(-.34, .34), K = 4 + r.int(0, 2), cn = []; for (let i = 0; i < K; i++) { const a = (i + r.range(-.26, .26)) / K * TAU + r.range(0, .4), q = R * r.range(.72, 1.12); cn.push([Math.cos(a) * q, Math.sin(a) * q * .86]); } const D = R > 3 ? 5 : 3; for (let i = 0; i < K; i++) { const a = cn[i], b = cn[(i + 1) % K], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), bow = r.range(-.09, .07) * l; for (let j = 0; j < D; j++) { const t = (j + (j ? r.range(-.3, .3) : 0)) / D, o = j ? bow * Math.sin(t * Math.PI) + r.range(-.055, .055) * l : 0; P.push([lerp(a[0], b[0], t) + dz / l * o, lerp(a[1], b[1], t) - dx / l * o]); } } const n = P.length; const L = [[0, 1], [-.32, 1.0], [-.34, .97], [-.95, .93], [-1.5, .74]], M = [ROAD, ROAD, BED, SUB], at = (i, l) => [P[i % n][0] * L[l][1] + (l > 1 ? J() : 0), L[l][0] + (l > 2 ? J() * .8 : 0), P[i % n][1] * L[l][1] + (l > 1 ? J() : 0)], G = L.map((_, l) => P.map((_, i) => at(i, l)));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; k.quad([0, 0, 0], G[0][j], G[0][i], G[0][i], paint > 1 ? PAVE : ROAD); for (let l = 0; l < 4; l++) k.quad(G[l + 1][i], G[l][i], G[l][j], G[l + 1][j], M[l]); k.quad([0, -1.7, 0], G[4][i], G[4][j], G[4][j], SUB); if (r() < .3) { const q = P[i], d = Math.hypot(...q), x = q[0] / d, z = q[1] / d, l = r.range(.7, 2.2); k.bar([q[0] * .8, -.66, q[1] * .8], [q[0] + x * l * .5, -.6 + r.range(-.2, .2), q[1] + z * l * .5], .055, BAR); k.bar([q[0] + x * l * .5, -.6, q[1] + z * l * .5], [q[0] + x * l + r.range(-.5, .5), r.range(-1.6, .4), q[1] + z * l], .05, BAR); } }
  if (paint === 1) for (let i = -1; i < 2; i++) k.box(i * R * .5, .015, 0, R * .3, .03, .3, LINE); if (paint === 2) for (const s of [-1, 0, 1]) k.box(0, .012, s * R * .32, R * 1.1, .02, .05, SUB); return k.geo();
}
export const clod = (s, n) => { const g = new THREE.IcosahedronGeometry(1, n), p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .34 * fbm(v.x * 1.5 + s, v.y * 1.5 + v.z * 1.3 - s, 3) + .12 * Math.sign(vn(v.x * 3 + s, v.z * 3)); p.setXYZ(i, v.x * k, v.y * k * .8, v.z * k); } g.computeVertexNormals(); g.setAttribute('aO', new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(1), 1)); return g; };

export class Earth {
  constructor(g, fx, M, seed = 5) {
    this.g = g; this.fx = fx; this.M = M; this.k = 0; this.to = 0; this.boil = 0; this.sd = seed; const r = this.r = rng(seed * 13 + 1), G3 = this.group = new THREE.Group(); this.u = { uK: { value: 0 }, uBoil: { value: 0 } }; this.mt = soil(this.u); this.mc = soil({ uK: { value: 1 }, uBoil: { value: 0 } }); this.mc.customProgramCacheKey = () => 'soil'; this.ms = paving();
    // the bank, finer where it is steepest
    const A = 134, B = 50, P = [], O = [], I = []; for (let j = 0; j <= B; j++) { const q = 1.5 + 38 * Math.pow(j / B, 1.1); for (let i = 0; i <= A; i++) { const a = i / A * TAU, x = Math.cos(a) * q, z = Math.sin(a) * q, y = this.shape(x, z, 1); P.push(x, y, z); O.push(clamp(.22 + smooth(6, 14.5, q) * .78 - .14 * fbm(x * .7, z * .7, 2), .08, 1)); } } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('aO', new THREE.Float32BufferAttribute(O, 1)); geo.setIndex(I); geo.computeVertexNormals(); { const n = geo.attributes.normal; for (let j = 0; j <= B; j++) { const a = j * (A + 1), b = a + A; for (let c = 0; c < 3; c++) { const v = (n.array[a * 3 + c] + n.array[b * 3 + c]) / 2; n.array[a * 3 + c] = n.array[b * 3 + c] = v; } } } const bank = this.bank = new THREE.Mesh(geo, this.mt); bank.castShadow = bank.receiveShadow = true; bank.position.copy(M); bank.frustumCulled = false; G3.add(bank);
    // the paving
    // what is too small to throw a shadow worth having, or to be missed from a reflection
    const small = this.small = []; this.S = []; const kinds = [[7.2, 0], [6.2, 1], [5.2, 2], [4.4, 0], [2.4, 0], [1.7, 2]], N = [9, 7, 8, 12, 34, 40]; kinds.forEach(([R, pt], t) => { const im = new THREE.InstancedMesh(slab(seed + t * 7, R, pt), this.ms, N[t]); im.castShadow = t < 4; im.receiveShadow = true; im.frustumCulled = false; G3.add(im); if (t > 3) small.push(im); for (let i = 0; i < N[t]; i++) { const a = (i + r.range(-.35, .35)) / N[t] * TAU + t * 1.3, big = t < 4, q = (big ? r.range(13.5, 19) + (t > 2 ? 4 : 0) : r.range(13, 31)) * this.rad(a), x = Math.cos(a) * q, z = Math.sin(a) * q; this.S.push({ im, i, a, q, x, z, R, t0: clamp((q - 11) / 26, 0, 1) * .5 + r.range(0, .22), tilt: big ? r.range(.42, .95) * (1 - .55 * smooth(17, 25, q)) : r.range(-.9, .9), roll: r.range(-.3, .3) * (big ? 1 : 2), yaw: r.range(-.35, .35), y: big ? r.range(.1, 1.1) : r.range(-.2, .3), k: 0, v: 0, f: 0 }); } });
    // loose earth: some of it lies there, some of it is still in the air
    this.C = []; const nc = this.nc = 150; this.cl = [0, 1].map(s => { const im = new THREE.InstancedMesh(clod(s * 5 + 2, 2 - s), this.mc, nc); im.receiveShadow = true; im.frustumCulled = false; G3.add(im); small.push(im); for (let i = 0; i < nc; i++) { const free = i < 64, a = r() * TAU, q = r.range(11, 33); this.C.push({ im, i, free, on: 0, p: V3(M.x + Math.cos(a) * q, 0, M.z + Math.sin(a) * q), v: V3(), s: free ? r.range(.6, 2.3) : r.range(.35, 1.7) * (1 - .4 * smooth(20, 33, q)), e: new THREE.Euler(r() * 6, r() * 6, r() * 6), w: V3() }); } return im; }); this.fi = 0; this.o = new THREE.Object3D(); G3.visible = false; g.scene.add(G3); g.hideInMirror.push(...small); this.write();
  }
  rad(a) { return 1 + .13 * vn(Math.cos(a) * 1.4 + this.sd, Math.sin(a) * 1.4) + .06 * vn(Math.cos(a) * 3.1, Math.sin(a) * 3.1 + this.sd); }
  // height of the bank, x and z measured from the middle
  shape(x, z, fine = 0) {
    const a = Math.atan2(z, x), q = Math.hypot(x, z) / this.rad(a), front = smooth(.2, .95, Math.sin(a)), H = (6.6 + 1.6 * vn(Math.cos(a) * 2 + 9, Math.sin(a) * 2)) * (1 - .42 * front); let y = q < 14.5 ? lerp(.45, H, smooth(7.5, 14.5, q)) : lerp(H, -.75, Math.pow(sat((q - 14.5) / 17), .72)); if (fine) y += (fbm(x * .23, z * .23, 4) * 2.3 + fbm(x * .8 + 4, z * .8, 3) * .75) * smooth(33, 26, q) * (.35 + .65 * smooth(3, 13, q)); return y;
  }
  height(x, z) { return Math.max(0, this.shape(x - this.M.x, z - this.M.z)) * this.k; }
  // push the whole thing up to k of its full height
  raise(k) { this.to = Math.max(this.to, k); this.group.visible = true; }
  // earth thrown out of the hole
  burst(p, d, n = 20, v = 24, sp = 9) { for (let i = 0; i < n; i++) { const F = this.C.filter(c => c.free), c = F[this.fi++ % F.length]; c.on = 1; c.p.copy(p).add(V3((Math.random() - .5) * sp, Math.random() * 3, (Math.random() - .5) * sp)); c.v.set((Math.random() - .5) * v, v * (.5 + Math.random() * .8), (Math.random() - .5) * v).addScaledVector(d, v * (.3 + Math.random() * .7)); c.w.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4); } }
  // soil and wet dust boiling off the bank
  smoke(k, n = 1) { const M = this.M; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = 4 + Math.random() * 22; this.fx.puffAt(V3(M.x + Math.cos(a) * q, 2 + 5 * k, M.z + Math.sin(a) * q), V3(Math.cos(a) * 7 * k, 5 + Math.random() * 12 * k, Math.sin(a) * 7 * k), { s0: 3, s1: 9 + Math.random() * 10 * k, life: 1.2 + Math.random() * 1.7, a: .5, c: Math.random() < .6 ? MUD : [.27, .24, .21], up: -3, drag: 1.1, soft: 5 }); } }
  // weight comes down on it
  press(p, r) { for (const s of this.S) { const d = Math.hypot(this.M.x + s.x - p.x, this.M.z + s.z - p.z); if (d < r + s.R * .5) { s.f = Math.max(s.f, 1 - .6 * d / (r + s.R)); s.v -= 3; } } }
  update(dt) {
    if (!this.group.visible) return; this.k += (this.to - this.k) * (1 - Math.exp(-dt * 5.5)); this.boil = damp(this.boil, 0, 1.1, dt); this.u.uK.value = this.k; this.u.uBoil.value = this.boil; const near = this.C; let live = this.boil > .02 || Math.abs(this.to - this.k) > .003;
    for (const s of this.S) { const T = this.k > s.t0 ? sat((this.k - s.t0) / Math.max(.2, 1 - s.t0) * 1.25) : 0; s.v += ((T - s.k) * 90 - s.v * 9) * dt; s.k += s.v * dt; if (Math.abs(s.v) > .004) live = true; }
    for (const c of near) { if (c.free && c.on === 1) { live = true; c.v.y -= 30 * dt; c.p.addScaledVector(c.v, dt); c.e.x += c.w.x * dt; c.e.z += c.w.z * dt; const h = this.height(c.p.x, c.p.z); if (c.p.y < h + c.s * .2 && c.v.y < 0) { if (c.v.y < -14 && h > .6) { c.v.y *= -.22; c.v.x *= .5; c.v.z *= .5; c.w.multiplyScalar(.5); } else { c.on = 2; if (h < .2) this.fx.splash(c.p, c.s * 1.2, .35); c.p.y = h + c.s * .15; } } } }
    if (live || this.stale) { this.stale = live; this.write(); }
  }
  write() {
    const o = this.o, M = this.M; o.rotation.order = 'YXZ'; for (const s of this.S) { const k = s.k * (1 - .6 * s.f), h = Math.max(0, this.shape(s.x, s.z)) * this.k; o.position.set(M.x + s.x + Math.cos(s.a) * 1.6 * k, lerp(-1.4, h * .92 + s.y + .5, sat(s.k * 1.2)) - s.f * .5, M.z + s.z + Math.sin(s.a) * 1.6 * k); o.rotation.set(s.tilt * k, Math.PI / 2 - s.a + s.yaw * k, s.roll * k); o.scale.setScalar(s.k > .004 ? 1 : 0); o.updateMatrix(); s.im.setMatrixAt(s.i, o.matrix); }
    for (const c of this.C) { const y = c.free ? c.p.y : this.height(c.p.x, c.p.z) + c.s * .1; o.position.set(c.p.x, y, c.p.z); o.rotation.copy(c.e); o.scale.setScalar(c.free ? (c.on ? c.s : 0) : this.k > .3 ? c.s * smooth(.3, .7, this.k) : 0); o.updateMatrix(); c.im.setMatrixAt(c.i, o.matrix); } for (const im of new Set([...this.S.map(s => s.im), ...this.cl])) im.instanceMatrix.needsUpdate = true;
  }
  // straight to how it ends up
  settle() { this.raise(1); this.k = 1; this.boil = 0; this.u.uK.value = 1; this.u.uBoil.value = 0; for (const s of this.S) { s.k = 1; s.v = 0; } for (const c of this.C) if (c.on === 1) c.on = 0; this.write(); }
  dispose() { this.g.scene.remove(this.group); const h = this.g.hideInMirror; for (const o of this.small) { const i = h.indexOf(o); if (i >= 0) h.splice(i, 1); } this.group.traverse(q => { if (q.isMesh) q.geometry.dispose(); if (q.isInstancedMesh) q.dispose(); }); this.mt.dispose(); this.mc.dispose(); this.ms.dispose(); }
}
