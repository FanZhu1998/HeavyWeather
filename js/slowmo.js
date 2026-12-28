// Time as a camera operator would run it: ease the whole world down for the moment that matters, hold it there, let it go again.
// A bullet() slows everything, rain and sound included, and can bring a lens of its own that is laid over the ordinary camera and then lifted off.
import { G } from './gfx.js';
import { V3, clamp, lerp, damp, smooth, ease } from './util.js';

const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const side = (d, s = 1) => V3(d.z * s, 0, -d.x * s);

export const Slow = {
  // to: how slow (.1 is a tenth of life). hold: the player's own seconds spent there. o: in, out, cam, at, must, cut, mute, over
  bullet(to, hold, o = {}) {
    if (this.drill) return 0; const q = this.bu; if (q && !o.over && q.t < q.in + q.hold && q.to <= to + .001) return 0; const h = calm ? .5 : 1; let cam = calm ? null : o.cam || null; if (cam && !o.must && this.clock - (this.camAt ?? -9) < 4.5) cam = null; if (cam) this.camAt = this.clock; // a borrowed lens, but not every time
    this.bu = { to, hold: hold * h, in: o.in ?? .1, out: (o.out ?? .5) * h, t: 0, cam, cut: o.cut, at: o.at || null }; if (!o.mute && this.a.sink && hold > .3) this.a.sink(clamp(hold, .4, 1.3), clamp(1.05 - to, .4, 1)); return this.bu;
  },
  bend(dt0) {
    const B = this.bu; let s = 1; if (B) { B.t += dt0; const a = B.in, b = a + B.hold, c = b + B.out; if (B.t >= c) this.bu = null; else { const k = B.t < a ? ease.io(B.t / a) : B.t < b ? 1 : 1 - ease.io((B.t - b) / B.out); s = Math.exp(Math.log(B.to) * k); } }
    this.bs = damp(this.bs ?? 1, s, s < (this.bs ?? 1) ? 34 : 18, dt0); const k = 1 - smooth(.22, .92, this.bs); this.g.slow = k; G.uSlow.value = k; this.a.time && this.a.time(this.bs); return this.bs > .995 ? 1 : this.bs;
  },
  timeStart() { this.elbows = 0; this.bu = null; this.bs = 1; this.cv = null; this.camAt = -9; this.g.slow = 0; G.uSlow.value = 0; this.a.time && this.a.time(1); },
  // how much of the borrowed lens to use this frame
  lens(dt0) {
    const B = this.bu, V = this.cv || (this.cv = { p: V3(), t: V3(), fov: 50, k: 0, to: 0, src: null, at: null }), H = this.ring; if (H) { if (V.src !== H) { V.src = H; V.at = null; V.age = 0; V.k = 1; V.ring = 1; } /* to the ropes and back again is a cut: there are streets full of buildings in between */ V.age += dt0; H(V, B, dt0); V.to = 1; } else if (B && B.cam) { if (V.src !== B) { V.src = B; V.at = B.at; V.age = 0; V.new = V.k < .3; if (B.cut) V.k = 1; } V.age += dt0; B.cam(V, B, dt0); V.new = false; V.to = B.t < B.in + B.hold + B.out * .45 ? 1 : 0; } else { V.to = 0; if (V.ring) { V.ring = 0; V.k = 0; V.src = null; this.cutHome = 1; } }
    if (V.to) V.out = 0; else if (!V.out) { V.out = 1; if (V.k > .3 && this.through(V.p, this.cam.p)) V.k = 0; } // going home through somebody's hull is not a camera move: cut
    V.k = damp(V.k, V.to, V.to ? 12 : 3.1, dt0); if (V.k < .002) V.k = 0; return ease.io(V.k);
  },
  through(A, Z) { const e = this.e; for (const [q, r] of [[this.p.ac.pos, 31], [e.ac.pos, e.st === 'air' || e.st === 'dead' ? 0 : 36]]) { const x = Z.x - A.x, z = Z.z - A.z, k = clamp(((q.x - A.x) * x + (q.z - A.z) * z) / (x * x + z * z || 1), 0, 1); if (k > .02 && k < .98 && Math.hypot(A.x + x * k - q.x, A.z + z * k - q.z) < r) return true; } return false; },
  // which side of a line the player is already watching from, so the picture never flips over
  watch(p, d) { const c = this.g.cam.position; return (c.x - p.x) * d.z - (c.z - p.z) * d.x >= 0 ? 1 : -1; },
  // ---- recipes
  // ride beside something in flight
  chase(get, o = {}) { let s = 0; return (V, B, dt) => { const q = get(); if (!q) return; if (!s) s = this.watch(q.p, q.d); const po = this.port, b = o.back ?? 26, w = (o.side ?? 40) * (po ? 1.2 : 1), k = V.age; V.p.copy(q.p).addScaledVector(q.d, -b + 9 * k).addScaledVector(side(q.d, s), w); V.p.y = Math.max(5, q.p.y + (o.up ?? -7) - 1.5 * k); V.t.copy(q.p).addScaledVector(q.d, (o.look ?? 15) * (po ? .8 : 1.3)); V.t.y = q.p.y + 3; V.fov = (o.fov ?? 52) + (po ? 13 : 0); V.at = q.p; }; },
  // stand off to one side of both of them and follow a shot from one to the other
  across(get, o = {}) { let s = 0; const a = this.p.ac.pos, b = this.e.ac.pos, M = V3(), D = V3(), q0 = V3(); return (V, B, dt) => { if (!s) { D.subVectors(b, a).setY(0); M.addVectors(a, b).multiplyScalar(.5); D.normalize(); s = this.watch(M, D); q0.copy(get() || M); } const q = get(); if (q) q0.lerp(q, 1 - Math.exp(-dt * 9)); const po = this.port, R = (o.r ?? 74) + this.dist * .3; V.p.copy(M).addScaledVector(side(D, s), R * (po ? 1.18 : 1)).addScaledVector(D, -10 + 8 * V.age); V.p.y = o.y ?? 21; V.t.lerpVectors(M, q0, .72); V.t.y = lerp(44, q0.y, .5); V.fov = (o.fov ?? 48) + (po ? 13 : 0) - 2 * V.age; V.at = M; }; },
  // hold on a blow as it goes in, drifting round it
  close(pt, d, o = {}) { const P = pt.clone(), D = V3(d.x, 0, d.z).normalize(), s = this.watch(P, D), S = side(D, s), me = this.p.ac.pos; let g = 0; return (V, B) => {
      const po = this.port, a = (o.a0 ?? .06) + (o.turn ?? .28) * V.age, R = (o.r ?? 76) * (po ? 1.22 : 1) * (1 - .05 * V.age); let x = S.x * Math.cos(a) + D.x * Math.sin(a), z = S.z * Math.cos(a) + D.z * Math.sin(a);
      // it may have been knocked half round, and then the same angle would look at it through her back: keep to one side of her
      const qx = me.x - P.x, qz = me.z - P.z, L = Math.hypot(qx, qz); if (L > 1 && R > L - 42) { const m = Math.asin(Math.min(.95, (R > L ? 56 : 37) / L)), n = Math.atan2(qx * z - qz * x, qx * x + qz * z); g = g || (n < 0 ? -1 : 1); if (Math.abs(n) < m || Math.sign(n) !== g && Math.abs(n) < 1.6) { const c = Math.cos(m) / L, k = g * Math.sin(m) / L; x = qx * c - qz * k; z = qz * c + qx * k; } }
      V.p.set(P.x + x * R, 0, P.z + z * R); V.p.y = Math.max(5, P.y + (o.up ?? -14)); V.t.copy(P).addScaledVector(D, o.ahead ?? 5); V.t.y = P.y + (o.ty ?? 1); V.fov = (o.fov ?? 46) + (po ? 12 : 0) - 2 * V.age; V.at = P; }; },
  // stay low and let something enormous go past
  low(get, d, o = {}) { const D = V3(d.x, 0, d.z).normalize(); let s = 0; const P0 = V3(); return (V, B) => { const q = get(); if (!s) { s = this.watch(q, D); P0.copy(q).addScaledVector(side(D, s), o.side ?? 78).addScaledVector(D, o.ahead ?? 26); P0.y = o.y ?? 9; } V.p.copy(P0).addScaledVector(D, 9 * V.age); V.t.lerpVectors(q, P0, .04); V.t.y = q.y + (o.ty ?? 0); V.fov = (o.fov ?? 54) + (this.port ? 13 : 0); V.at = q; }; }
};
