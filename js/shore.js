// The third storm has a sea front: a wall, a jetty, a few boats left on their moorings, and open water to the horizon.
import * as THREE from 'three';
import { Lite, m, glow } from './dress.js';
import { simpleMaterial } from './city.js';
import { V3, rng, lerp, clamp, TAU } from './util.js';

const STONE = m('#8f8b80', 0, .86, .35), WET = m('#3f423e', 0, .5, .2), CAP = m('#a7a294', 0, .8, .3), IRON = m('#3a332d', .4, .6, .8), TAR = m('#1d1b19', 0, .7, .1), WOOD = m('#6a5642', 0, .85, .3), LAMP = glow('#ffd9a0', 4), RUB = m('#101112', 0, .85, 0), PAL = ['#8d2f22', '#25527a', '#c9c4b4', '#2f6a55', '#c08a2a'];
// four stubby legs of cast concrete, piled by the thousand wherever a sea has to be stopped
const pod = () => { const k = new Lite(), A = [[0, 0, 0], [1.911, 0, 0], [1.911, TAU / 3, 0], [1.911, -TAU / 3, 0]]; for (const [a, b] of A) k.at(0, 0, 0, b, () => k.turn([[1.05, 0], [.86, 1.5], [.62, 2.7], [.44, 2.86], [0, 2.88]], 7, STONE), a); return k.geo(); };
const boat = c => { // a small trawler: hull, wheelhouse, mast and gallows
  const k = new Lite(), H = m(c, .05, .5, .7), W = m('#d8d4c6', 0, .5, .6), D = WOOD, S = [[-9, 1.7, 1.9, .3], [-7.5, 2.4, 1.9, -.7], [-2, 2.8, 1.8, -1.1], [4, 2.5, 2.1, -1.0], [7.5, 1.4, 2.9, -.5], [9.6, .12, 3.8, .6]], R = ([x, w, t, b]) => [[x, t, -w], [x, lerp(b, t, .35), -w * .86], [x, b, -w * .12], [x, b, w * .12], [x, lerp(b, t, .35), w * .86], [x, t, w]];
  for (let i = 0; i < S.length - 1; i++) { const a = R(S[i]), b = R(S[i + 1]); for (let j = 0; j < 5; j++) k.quad(a[j], a[j + 1], b[j + 1], b[j], j === 1 || j === 2 || j === 3 ? RUB : H); k.quad([S[i][0], S[i][2] - .5, -S[i][1]], [S[i][0], S[i][2] - .5, S[i][1]], [S[i + 1][0], S[i + 1][2] - .5, S[i + 1][1]], [S[i + 1][0], S[i + 1][2] - .5, -S[i + 1][1]], D, 1); } { const a = R(S[0]); k.quad(a[5], a[4], a[1], a[0], H, 1); k.quad(a[4], a[3], a[2], a[1], RUB, 1); }
  k.box(-4.6, 3.0, 0, 4.2, 3.0, 3.4, W); k.box(-4.4, 4.7, 0, 4.9, .3, 4.0, H); k.box(-2.46, 3.5, 0, .1, .9, 2.9, TAR); for (const s of [-1, 1]) k.box(-4.6, 3.5, s * 1.72, 3.2, .8, .08, TAR); k.bar([-4.4, 4.8, 0], [-4.4, 9.6, 0], .11, IRON, 5); k.box(-4.4, 9.7, 0, .3, .3, .3, LAMP); k.bar([-8.2, 1.6, -1.6], [-8.2, 5.0, -1.2], .12, IRON); k.bar([-8.2, 1.6, 1.6], [-8.2, 5.0, 1.2], .12, IRON); k.bar([-8.2, 5.0, -1.4], [-8.2, 5.0, 1.4], .13, IRON); k.bar([3, 1.6, 0], [3, 6.6, 0], .13, IRON, 5); k.bar([3, 6.2, 0], [-3, 7.8, 0], .07, IRON); k.box(3.2, 2.1, 0, 2.2, 1.1, 1.8, D); return k.geo(); };

export class Shore {
  constructor(g, fx, st) {
    this.g = g; this.fx = fx; const Z = this.z = -st.sea[2], G3 = this.group = new THREE.Group(), r = rng(st.seed + 91), mt = this.mt = simpleMaterial(), k = new Lite(), add = (geo, sh = 1) => { const o = new THREE.Mesh(geo, mt); o.castShadow = !!sh; o.receiveShadow = true; G3.add(o); return o; };
    // the wall, in cast lengths, with its rail and its old tyres
    for (let i = -14; i < 14; i++) { const x = i * 24 + 12; if (Math.abs(x) > 26 && !(x > 62 && x < 108)) { k.box(x, -6.2, Z, 23.7, 12.3, 2.6, STONE); k.box(x, .02, Z - .1, 23.8, .42, 3.0, CAP); k.box(x, -3.4, Z - 1.4, 23.7, 2.6, .3, WET); for (const u of [-8, 0, 8]) { k.at(x + u, .2, Z + .5, 0, () => k.turn([[.55, 0], [.42, .12], [.36, .55], [.62, .72], [.62, .92], [0, .98]], 9, TAR)); k.box(x + u + 4, -1.9, Z - 1.75, 1.7, 2.9, .5, RUB); } } } 
    // the four lengths that will not hold
    const set = (geo, n) => { const o = new THREE.InstancedMesh(geo, mt, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; G3.add(o); return o; }; const one = (im, i) => { const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; o.put = () => { o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.instanceMatrix.needsUpdate = true; }; return o; };
    let len = null; this.gap = [[-18, -21, .12, -.5, .9, -1.5], [-6, -9.5, -.42, -1.5, 5.5, -.9], [6, 9, .50, -1.7, 7, -1.1], [18, 20.5, -.10, -.7, 1.6, -1.45]].map(([x, x1, a, y1, z1, rx], n) => { if (!len) { const q = new Lite(), b = .5; q.box(0, 1.6, 0, 11.9, 4.2, 2.6, STONE); q.box(0, 3.86, -.1, 12, .5, 3.4, CAP); q.box(0, .7, -1.5, 11.9, 3.2, .5, WET); for (const u of [-5.5, 0, 5.5]) { q.bar([u, 4, .9], [u, 5.2, .9], .07, IRON); q.bar([u + b, -.4, 0], [u + b * 2, -2.2, .4], .08, IRON); } for (const y of [4.6, 5.2]) q.bar([-5.9, y, .9], [5.9, y, .9], .045, IRON); len = set(q.geo(), 4); } const o = one(len, n); o.position.set(x, -3.7, Z); o.put(); return { o, x, x1, a, y1, z1, rx, t: -1, w: 1 + r() * .3 }; });
    for (let x = -330; x <= 330; x += 6) if (0) { k.bar([x, 2, Z + .9], [x, 3.2, Z + .9], .07, IRON); if (Math.abs(x + 6) > 28 && x < 330) for (const y of [2.6, 3.2]) k.bar([x, y, Z + .9], [x + 6, y, Z + .9], .045, IRON); if (x % 12 === 0) k.at(x, .3, Z - 1.95, 0, () => k.turn([[.35, 0], [.95, .02], [1.05, .3], [.95, .58], [.35, .6]], 9, RUB), 1.5708); }
    // a jetty on piles, with a lamp at the end that nobody turned off
    const J = 176; for (let i = 0; i < 9; i++) { const z = Z - 5 - i * 9; k.box(J, .6, z, 7, .5, 8.9, WOOD); for (const s of [-1, 1]) { k.bar([J + s * 3, -6, z], [J + s * 3, 2.6, z], .34, TAR, 6); k.bar([J + s * 3.2, 2.6, z - 4.5], [J + s * 3.2, 2.6, z + 4.5], .08, IRON); } } k.bar([J, 1.7, Z - 78], [J, 8.6, Z - 78], .16, IRON, 6); k.box(J, 8.9, Z - 78, .7, .6, .7, LAMP); this.lamp = V3(J, 8.9, Z - 78); add(k.geo());
    // concrete feet heaped along the foot of the wall
    const N = 180, P = this.pods = new THREE.InstancedMesh(pod(), mt, N), o = new THREE.Object3D(); for (let i = 0; i < N; i++) { let x = r.range(-300, 300); if (Math.abs(x) < 30) x += Math.sign(x || 1) * 34; o.position.set(x, r.range(-1.5, 1.8), -190 - r.range(-7, 7)); o.rotation.set(r() * TAU, r() * TAU, r() * TAU); o.scale.setScalar(r.range(1.3, 1.9)); o.updateMatrix(); P.setMatrixAt(i, o.matrix); } P.receiveShadow = true; P.frustumCulled = false; G3.add(P); g.hideInMirror.push(P);
    const hull = [3, 2, 2].map((n, i) => set(boat(PAL[i]), n)); this.boats = [[78, 30, .1], [92, 52, 3.0], [40, -34, -1.2], [104, -52, .8], [-26, -112, 1.9], [30, -70, -.5], [150, -30, 2.9]].map(([x, dz, a], i) => { const o = one(hull[i % 3], i / 3 | 0); o.position.set(x, 0, Z + dz); o.put(); return { o, x, z: Z + dz, a, y: 0, vy: 0, r: 0, vr: 0, p: 0, vp: 0, vx: 0, vz: 0, va: 0, ph: r() * 9 }; });
    g.scene.add(G3);
  }
  // something very large goes by: everything afloat is lifted and thrown aside
  swell(x, z, k, R = 70) { for (const b of this.boats) { const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz) + .1; if (d > R) continue; const f = k * (1 - d / R); b.vy += f * 5; b.vr += f * (Math.random() - .3) * 1.5; b.vp += f * (Math.random() - .5) * 1.1; b.vx += dx / d * f * 5; b.vz += dz / d * f * 5; b.va += (Math.random() - .5) * f * .8; } }
  // something leans on the wall, and the wall goes
  breach(x, all) { for (const q of this.gap) if (q.t < 0 && (all || Math.abs(q.x - x) < 11)) q.t = 0; }
  fell() { for (const q of this.gap) q.t = 9; this.lay(0); }
  lay(dt) { for (const q of this.gap) { if (q.t < 0 || q.done) continue; q.t += dt; const u = Math.min(1, q.t / (.62 * q.w)), k = u * u * (2.2 - 1.2 * u), b = u >= 1 ? 0 : Math.sin(u * Math.PI) * .7; q.o.position.set(lerp(q.x, q.x1, k), lerp(-3.7, q.y1 - 1, k) + b, this.z + q.z1 * k); q.o.rotation.set(-q.rx * k, q.a * k, 0); q.o.put(); if (u >= 1) q.done = 1; } }
  update(dt, t) {
    this.lay(dt);
    for (const b of this.boats) { b.vy += (-b.y * 5 - b.vy * .9) * dt; b.y += b.vy * dt; b.vr += (-b.r * 7 - b.vr * .8) * dt; b.r += b.vr * dt; b.vp += (-b.p * 7 - b.vp * .8) * dt; b.p += b.vp * dt; const q = Math.exp(-dt * .5); b.vx *= q; b.vz *= q; b.va *= q; b.x += b.vx * dt; b.z = b.x > 66 && b.x < 104 ? Math.min(this.z + 62, b.z + b.vz * dt) : Math.min(this.z - 11, b.z + b.vz * dt); if (b.z > this.z - 11) b.x = clamp(b.x, 72, 98); b.a += b.va * dt; b.o.position.set(b.x, b.y + this.g.water.land.level - .35 + Math.sin(t * .9 + b.ph) * .35, b.z); b.o.rotation.set(clamp(b.r, -.7, .7) + Math.sin(t * .8 + b.ph) * .07, b.a, clamp(b.p, -.5, .5) + Math.sin(t * .67 + b.ph * 2) * .05); b.o.put(); }
    this.fx.shine(this.lamp.x, this.lamp.y, this.lamp.z, 4, [1, .8, .5], .8);
  }
  dispose() { this.g.scene.remove(this.group); const h = this.g.hideInMirror, i = h.indexOf(this.pods); if (i >= 0) h.splice(i, 1); this.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); this.mt.dispose(); }
}
