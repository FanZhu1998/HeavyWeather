// Wire rope between two things that move: it has weight, it will not stretch, it bends in long curves, and when it comes tight it sings.
import * as THREE from 'three';
import { V3, clamp, lerp, damp, TAU } from './util.js';
import { cableMaterial } from './lift.js';

const RND = 8, SUB = 3, COS = Array.from({ length: RND + 1 }, (_, i) => Math.cos(i / RND * TAU)), SIN = COS.map((_, i) => Math.sin(i / RND * TAU)), D = V3(), T = V3(), X = V3(), Y = V3(), P = V3(), L = V3();

export class Rope {
  constructor(parent, r = .5, n = 18) {
    this.n = n; this.r = r; this.k = Array.from({ length: n }, () => ({ p: V3(), o: V3() })); this.on = 0; this.taut = 0; this.t = 0; this.ring = 0; const R = this.R = (n - 1) * SUB + 1, g = this.g = new THREE.BufferGeometry(), I = []; for (const k of ['position', 'normal', 'aC']) { const a = new THREE.BufferAttribute(new Float32Array(R * (RND + 1) * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    for (let i = 0; i < R - 1; i++) for (let q = 0; q < RND; q++) { const a = i * (RND + 1) + q, c = a + RND + 1; I.push(a, a + 1, c, a + 1, c + 1, c); } g.setIndex(I); const m = this.mesh = new THREE.Mesh(g, cableMaterial()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false; parent.add(m);
  }
  hide() { this.on = 0; this.mesh.visible = false; }
  // a: where it is made fast. b: what hangs or flies on the other end. len: how much has been paid out
  lay(a, b, len, dt) {
    const K = this.k, n = this.n, gap = a.distanceTo(b); if (!this.on) { this.on = 1; this.taut = 0; this.ring = 0; this.mesh.visible = true; K.forEach((q, i) => { q.p.lerpVectors(a, b, i / (n - 1)); q.o.copy(q.p); }); }
    this.t += dt; const was = this.taut; len = Math.max(len, gap * 1.0005); this.taut = clamp(1 - (len / Math.max(gap, .1) - 1) * 18, 0, 1); if (this.taut > .8 && was < .5) this.ring = 1; this.ring *= Math.exp(-dt * 2.6); this.len = len;
    const steps = Math.max(1, Math.min(6, Math.ceil(dt / .009))), h = dt / steps, seg = len / (n - 1); if (dt > 1e-5) for (let s = 0; s < steps; s++) {
      const f = (s + 1) / steps, dr = Math.exp(-h * 1.5); for (let i = 1; i < n - 1; i++) { const q = K[i]; D.subVectors(q.p, q.o).multiplyScalar(dr); const m = D.length(), mx = 260 * h; if (m > mx) D.multiplyScalar(mx / m); q.o.copy(q.p); q.p.add(D); q.p.y -= 30 * h * h; } L.copy(K[0].p); K[0].p.lerp(a, f); L.copy(K[n - 1].p); K[n - 1].p.lerp(b, f);
      for (let it = 0; it < 14; it++) { for (let i = 0; i < n - 1; i++) { const u = K[i], v = K[i + 1]; D.subVectors(v.p, u.p); const d = D.length() || 1e-4; if (d <= seg) continue; D.multiplyScalar((d - seg) / d); if (!i) v.p.sub(D); else if (i === n - 2) u.p.add(D); else { u.p.addScaledVector(D, .5); v.p.addScaledVector(D, -.5); } } for (let i = 1; i < n - 1; i++) { D.addVectors(K[i - 1].p, K[i + 1].p).multiplyScalar(.5).sub(K[i].p); K[i].p.addScaledVector(D, .16); } }
      for (let i = 1; i < n - 1; i++) if (K[i].p.y < .4) { K[i].p.y = .4; K[i].o.x = lerp(K[i].o.x, K[i].p.x, .4); K[i].o.z = lerp(K[i].o.z, K[i].p.z, .4); }
    } K[0].p.copy(a); K[n - 1].p.copy(b); this.draw();
  }
  draw() {
    const K = this.k, n = this.n, R = this.R, A = this.g.attributes, pa = A.position.array, na = A.normal.array, ca = A.aC.array, r = this.r, w = (.05 * this.taut + this.ring * .85), S = V3(); D.subVectors(K[n - 1].p, K[0].p).normalize(); S.set(D.z, 0, -D.x); if (S.lengthSq() < .01) S.set(1, 0, 0); S.normalize(); let b = 0; for (let i = 0; i < R; i++) {
      const s = i / (R - 1), u = s * (n - 1), k = Math.min(n - 2, Math.floor(u)), f = u - k, p0 = K[Math.max(0, k - 1)].p, p1 = K[k].p, p2 = K[k + 1].p, p3 = K[Math.min(n - 1, k + 2)].p, f2 = f * f, f3 = f2 * f, w0 = -.5 * f3 + f2 - .5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1, w2 = -1.5 * f3 + 2 * f2 + .5 * f, w3 = .5 * f3 - .5 * f2, d0 = -1.5 * f2 + 2 * f - .5, d1 = 4.5 * f2 - 5 * f, d2 = -4.5 * f2 + 4 * f + .5, d3 = 1.5 * f2 - f;
      P.set(p0.x * w0 + p1.x * w1 + p2.x * w2 + p3.x * w3, p0.y * w0 + p1.y * w1 + p2.y * w2 + p3.y * w3, p0.z * w0 + p1.z * w1 + p2.z * w2 + p3.z * w3); T.set(p0.x * d0 + p1.x * d1 + p2.x * d2 + p3.x * d3, p0.y * d0 + p1.y * d1 + p2.y * d2 + p3.y * d3, p0.z * d0 + p1.z * d1 + p2.z * d2 + p3.z * d3); if (T.lengthSq() < 1e-8) T.set(0, -1, 0); T.normalize(); if (w > .01) P.addScaledVector(S, w * (Math.sin(s * Math.PI * 2) * Math.sin(this.t * 58) + .7 * Math.sin(s * Math.PI * 3) * Math.sin(this.t * 91 + 1)));
      if (!i) X.set(T.z, T.x, T.y); X.addScaledVector(T, -X.dot(T)); if (X.lengthSq() < 1e-6) X.set(1, .2, .3).addScaledVector(T, -T.x - .2 * T.y - .3 * T.z); X.normalize(); Y.crossVectors(T, X); for (let q = 0; q <= RND; q++, b += 3) { const c = COS[q], z = SIN[q], nx = X.x * c + Y.x * z, ny = X.y * c + Y.y * z, nz = X.z * c + Y.z * z; pa[b] = P.x + nx * r; pa[b + 1] = P.y + ny * r; pa[b + 2] = P.z + nz * r; na[b] = nx; na[b + 1] = ny; na[b + 2] = nz; ca[b] = q / RND; ca[b + 1] = s * this.len; ca[b + 2] = .37; } } for (const k of ['position', 'normal', 'aC']) A[k].needsUpdate = true;
  }
}
