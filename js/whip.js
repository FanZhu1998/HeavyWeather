// A tail is most of the length of the animal and none of its bones know what the hips are about to do. When the body is carried, thrown or
// rolled, the tail becomes what it is: a heavy rope of meat that trails, hangs, comes over late and hits the street last.
import * as THREE from 'three';
import { V3, clamp } from './util.js';
const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _r = new THREE.Quaternion(), _d = V3(), _e = V3(), _g = V3(), _w = V3(), I = new THREE.Quaternion();

export class Whip {
  // a: the actor, S: its solid, O: what the tail may not pass through
  constructor(a, S, O) {
    this.a = a; this.O = O; this.B = a.tail.map(n => a.B[n]); const n = this.n = this.B.length; this.d = []; this.L = []; this.r = []; this.P = []; this.Q = []; this.V = []; this.w = 0; this.hit = null;
    for (let i = 0; i <= n; i++) { const q = i < n && S.P.find(p => p.n === a.tail[i]); this.P.push(V3()); this.Q.push(V3()); this.V.push(V3()); let r = 2; if (q) { r = 0; for (let j = 0; j < q.k; j++) r = Math.max(r, q.b[j * 4 + 3]); } this.r.push(r); if (i < n) { const c = i + 1 < n ? this.B[i + 1].position.clone() : this.d[n - 2].clone().multiplyScalar(this.L[n - 2] * 1.05); this.L.push(c.length()); this.d.push(c.normalize()); } } this.r[n] = this.r[n - 1] * .4; this.on = new Uint8Array(n + 1);
  }
  start() { const P = this.P, n = this.n; for (let i = 0; i < n; i++) this.B[i].getWorldPosition(P[i]); this.B[n - 1].getWorldQuaternion(_q); P[n].copy(this.d[n - 1]).applyQuaternion(_q).multiplyScalar(this.L[n - 1]).add(P[n - 1]); for (const v of this.V) v.set(0, 0, 0); this.w = 1; this.last = P[0].clone(); this.on.fill(1); this.off = 0; }
  step(dt) {
    if (this.off) this.w = Math.max(0, this.w - dt * .8); // handed back to the muscles a little at a time
    const P = this.P, n = this.n; this.B[0].getWorldPosition(_w); if (dt > 0) { const N = Math.max(1, Math.ceil(dt / .012)), h = dt / N, from = this.last.clone(); for (let k = 1; k <= N; k++) this.sub(h, _e.lerpVectors(from, _w, k / N)); } else P[0].copy(_w); this.last.copy(_w);
    // turn each joint so the next one lies where the rope says, as far as a spine will let it
    this.a.B.pelvis.getWorldQuaternion(_p); for (let i = 0; i < n; i++) { const b = this.B[i]; _d.subVectors(P[i + 1], P[i]).normalize().applyQuaternion(_r.copy(_p).invert()); _r.setFromUnitVectors(this.d[i], _d); const an = 2 * Math.acos(clamp(_r.w, -1, 1)), mx = i ? .74 : .6; if (an > mx) _r.copy(I).slerp(_q.setFromUnitVectors(this.d[i], _d), mx / an); b.quaternion.slerp(_r, this.w); _p.multiply(b.quaternion); P[i + 1].copy(this.d[i]).applyQuaternion(_p).multiplyScalar(this.L[i]).add(P[i]); }
  }
  sub(h, root) {
    const P = this.P, Q = this.Q, V = this.V, n = this.n, O = this.O; for (let i = 0; i <= n; i++) Q[i].copy(P[i]); P[0].copy(root);
    for (let i = 1; i <= n; i++) { V[i].y -= 52 * h; V[i].multiplyScalar(Math.exp(-h * .55)); P[i].addScaledVector(V[i], h); }
    // stiff at the root, loose at the tip: each length wants to follow the one before it
    this.a.B.pelvis.getWorldQuaternion(_p); _g.copy(this.d[0]).applyQuaternion(_p); for (let i = 1; i <= n; i++) { _e.copy(P[i - 1]).addScaledVector(_g, this.L[i - 1]); P[i].lerp(_e, 1 - Math.exp(-h * (i === 1 ? 14 : 5.5 / i))); _g.subVectors(P[i], P[i - 1]).normalize(); if (i < n) { _r.setFromUnitVectors(this.d[i - 1], this.d[i]); _g.applyQuaternion(_r); } }
    for (let k = 0; k < 3; k++) for (let i = 1; i <= n; i++) {
      const p = P[i], r = this.r[i] * .85; if (p.y < r) { if (!this.on[i] && k === 0) { this.on[i] = 1; const v = -V[i].y; if (v > 16 && this.hit) this.hit(p, v, i); } p.y = r; } else if (p.y > r + 9) this.on[i] = 0;
      if (O && k < 2) for (const q of O.trunk) { const x = p.x - q.m.x, y = p.y - q.m.y, z = p.z - q.m.z, R = q.R + r; if (x * x + y * y + z * z > R * R) continue; for (let j = 0; j < q.k; j++) { const u = p.x - q.w[j * 3], v = p.y - q.w[j * 3 + 1], w = p.z - q.w[j * 3 + 2], s = q.b[j * 4 + 3] + r, d2 = u * u + v * v + w * w; if (d2 < s * s && d2 > .01) { const d = Math.sqrt(d2), f = (s - d) / d; p.x += u * f; p.y += v * f; p.z += w * f; } } }
      _d.subVectors(p, P[i - 1]); const l = _d.length() || 1; p.copy(P[i - 1]).addScaledVector(_d, this.L[i - 1] / l);
    }
    for (let i = 1; i <= n; i++) { V[i].subVectors(P[i], Q[i]).divideScalar(h); if (this.on[i]) { V[i].x *= Math.exp(-h * 5); V[i].z *= Math.exp(-h * 5); } V[i].clampLength(0, 140); }
  }
}
