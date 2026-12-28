// Two bodies cannot be in the same place. After both have been posed this finds where hull and hide would share a space, moves the trunks
// apart, stops a fist at the skin, and turns a loose arm aside. It runs in every state there is, the last blow included.
import * as THREE from 'three';
import { BALLS } from './solids.js';
import { swollen } from './build.js';
import { Palm } from './rig.js';
import { V3, clamp, damp, smooth } from './util.js';

const HEAD = { head: 1, jaw: 1, neck: 1 }, LEGS = /^(th|sh|ft|to)/, SEG = { up: 0, fo: 1, ha: 2 }, TOL = .55, _n = V3(), _v = V3(), _s = V3(), _h = V3();

export class Solid {
  constructor(fig) {
    const D = BALLS[fig.spec.id] || {}; this.P = []; for (const n in D) {
      const i = fig.names.indexOf(n), b = swollen(fig.spec.id, n, D[n]), k = b.length / 4; if (i < 0) continue; let x = 0, y = 0, z = 0, R = 0; for (let j = 0; j < k; j++) { x += b[j * 4]; y += b[j * 4 + 1]; z += b[j * 4 + 2]; } x /= k; y /= k; z /= k; for (let j = 0; j < k; j++) R = Math.max(R, Math.hypot(b[j * 4] - x, b[j * 4 + 1] - y, b[j * 4 + 2] - z) + b[j * 4 + 3]);
      const a = SEG[n.slice(0, 2)], S = n.slice(2), claw = fig.kind !== 'kaiju' && /^c\d$/.test(n), arm = claw ? 'R' : a !== undefined && (S === 'L' || S === 'R') ? S : ''; this.P.push({ n, bone: fig.list[i], b, k, w: new Float32Array(k * 3), c: [x, y, z], R, m: V3(), arm, seg: claw ? 2 : a ?? 0, head: !!HEAD[n], leg: LEGS.test(n) }); }
    this.trunk = this.P.filter(p => !p.arm); this.hull = this.trunk.filter(p => !p.head); this.skull = this.trunk.filter(p => p.head); this.meat = this.P.filter(p => !p.head); this.core = this.P.filter(p => /^(chest|waist|pelvis)$/.test(p.n)); this.tail = this.P.filter(p => /^t\d/.test(p.n)); this.mass = this.trunk.filter(p => !/^t\d/.test(p.n) && !p.leg); this.arms = { L: this.P.filter(p => p.arm === 'L').sort((a, b) => b.seg - a.seg), R: this.P.filter(p => p.arm === 'R').sort((a, b) => b.seg - a.seg) }; this.limbs = this.P.filter(p => p.arm || /^c\d/.test(p.n));
  }
  // all of it that much further over, without asking the bones again
  shift(x, y, z) { for (const p of this.P) { p.m.x += x; p.m.y += y; p.m.z += z; const w = p.w; for (let j = 0, q = 0; j < p.k; j++, q += 3) { w[q] += x; w[q + 1] += y; w[q + 2] += z; } } }
  // how big a fist is: the ball that would go round the middle of it
  fist(s) { const q = this.P.find(p => p.n === 'ha' + s); if (!q) return 3; let r = 0; for (let j = 0; j < q.k; j++) r = Math.max(r, q.b[j * 4 + 3]); return clamp(Math.max(r, q.R * .62), 2.4, 8.5); }
  place(L = this.P) { for (const p of L) { const E = p.bone.matrixWorld.elements, b = p.b, w = p.w, c = p.c; p.m.set(E[0] * c[0] + E[4] * c[1] + E[8] * c[2] + E[12], E[1] * c[0] + E[5] * c[1] + E[9] * c[2] + E[13], E[2] * c[0] + E[6] * c[1] + E[10] * c[2] + E[14]); for (let j = 0, q = 0, o = 0; j < p.k; j++, q += 3, o += 4) { const x = b[o], y = b[o + 1], z = b[o + 2]; w[q] = E[0] * x + E[4] * y + E[8] * z + E[12]; w[q + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; w[q + 2] = E[2] * x + E[6] * y + E[10] * z + E[14]; } } }
}
const near = (p, q, m = 0) => { const x = p.m.x - q.m.x, y = p.m.y - q.m.y, z = p.m.z - q.m.z, r = p.R + q.R + m; return x * x + y * y + z * z < r * r; };
// how far A has to be carried along (x, 0, z) before none of it is inside B
export function part(A, B, x, z, tol = TOL) {
  let s = 0; for (const p of A) for (const q of B) { if (!near(p, q)) continue; for (let i = 0; i < p.k; i++) { const a = i * 3, ar = p.b[i * 4 + 3], ax = p.w[a], ay = p.w[a + 1], az = p.w[a + 2]; for (let j = 0; j < q.k; j++) { const o = j * 3, r = ar + q.b[j * 4 + 3] - tol, dx = ax - q.w[o], dy = ay - q.w[o + 1], dz = az - q.w[o + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= r * r) continue; const f = dx * x + dz * z, e = -f + Math.sqrt(Math.max(0, r * r - d2 + f * f)); if (e > s) s = e; } } } return s;
}
// the same in any direction at all
export function part3(A, B, u, tol = TOL) {
  let s = 0; for (const p of A) for (const q of B) { if (!near(p, q)) continue; for (let i = 0; i < p.k; i++) { const a = i * 3, ar = p.b[i * 4 + 3], ax = p.w[a], ay = p.w[a + 1], az = p.w[a + 2]; for (let j = 0; j < q.k; j++) { const o = j * 3, r = ar + q.b[j * 4 + 3] - tol, dx = ax - q.w[o], dy = ay - q.w[o + 1], dz = az - q.w[o + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= r * r) continue; const f = dx * u.x + dy * u.y + dz * u.z, e = -f + Math.sqrt(Math.max(0, r * r - d2 + f * f)); if (e > s) s = e; } } } return s;
}
// the lowest point of these, and where it is
export function low(L, out) { let y = 1e9; for (const p of L) { if (p.m.y - p.R > y) continue; for (let i = 0; i < p.k; i++) { const h = p.w[i * 3 + 1] - p.b[i * 4 + 3]; if (h < y) { y = h; if (out) out.set(p.w[i * 3], h, p.w[i * 3 + 2]); } } } return y; }
// Move a hand of radius r from where it is toward where the arm wants it, at no more than so far this frame. It stops on the skin of whatever it meets (L), goes on along
// it, and is carried out of the way by anything that comes at it. Nothing in here can make it jump
const LIST = [], _w = V3(), _m = V3(), _o = V3();
export function slide(H, tip, L, r, dt, v = 230, top = 900, rest = 0) {
  const want = _w.copy(tip).add(H.off); if (!H.live) { H.p.copy(want); H.q.copy(want); H.live = 1; H.hit = 0; H.vx = H.vy = H.vz = 0; } const x0 = H.p.x, y0 = H.p.y, z0 = H.p.z; _m.subVectors(want, H.p); let l = _m.length(); const mx = Math.min(v * dt + want.distanceTo(H.q), top * dt); if (l > mx) _m.multiplyScalar(mx / l); H.q.copy(want); l = Math.min(l, mx);
  // only what it could possibly meet on the way
  let n = 0; for (const p of L) { const R = p.R + r + l + 2, x = H.p.x - p.m.x, y = H.p.y - p.m.y, z = H.p.z - p.m.z; if (x * x + y * y + z * z > R * R) continue; for (let i = 0; i < p.k; i++) { const q = i * 3, R2 = p.b[i * 4 + 3] + r - TOL, a = H.p.x - p.w[q], b = H.p.y - p.w[q + 1], c = H.p.z - p.w[q + 2], far = R2 + l + 1; if (R2 <= 0 || a * a + b * b + c * c > far * far) continue; const o = LIST[n] || (LIST[n] = [0, 0, 0, 0]); o[0] = p.w[q]; o[1] = p.w[q + 1]; o[2] = p.w[q + 2]; o[3] = R2; n++; } }
  H.hit = 0; if (n) {
    // whatever has moved into it moves it, but does not throw it
    let left = 320 * dt + .6; for (let k = 0; k < 4 && left > .02; k++) { let d = .02, at = null; for (let i = 0; i < n; i++) { const o = LIST[i], x = H.p.x - o[0], y = H.p.y - o[1], z = H.p.z - o[2], e = o[3] - Math.sqrt(x * x + y * y + z * z); if (e > d) { d = e; at = o; } } if (!at) break; _o.set(H.p.x - at[0], H.p.y - at[1], H.p.z - at[2]); const q = _o.length(); if (q < .01) _o.set(0, 1, 0); else _o.divideScalar(q); d = Math.min(d, left); left -= d; H.p.addScaledVector(_o, d + .01); H.hit = 1; const g = _m.dot(_o); if (g < 0) _m.addScaledVector(_o, -g); }
    for (let k = 0; k < 4; k++) { const L2 = _m.lengthSq(); if (L2 < 1e-6) break; let t = 1, at = null; for (let i = 0; i < n; i++) { const o = LIST[i], x = H.p.x - o[0], y = H.p.y - o[1], z = H.p.z - o[2], b = x * _m.x + y * _m.y + z * _m.z; if (b >= 0) continue; const c = x * x + y * y + z * z - o[3] * o[3], D = b * b - L2 * c; if (D < 0) continue; const u = (-b - Math.sqrt(D)) / L2; if (u < t && u > -.05) { t = Math.max(0, u); at = o; } } H.p.addScaledVector(_m, t); if (!at) break; H.hit = 1; _o.set(H.p.x - at[0], H.p.y - at[1], H.p.z - at[2]).normalize(); H.p.addScaledVector(_o, .01); _m.multiplyScalar(1 - t); const g = _m.dot(_o); if (g < 0) _m.addScaledVector(_o, -g); }
  } else H.p.add(_m);
  // wedged between two things it is pushed out of one into the other and back again. A hand that turns round from one frame to the next has most of that taken out of it, and comes to rest
  { let x = H.p.x - x0, y = H.p.y - y0, z = H.p.z - z0; const back = x * H.vx + y * H.vy + z * H.vz < 0; let g = H.g ?? 1; g = !rest || !H.hit ? (back && H.hit ? .2 : 1) : back ? Math.max(.03, g * .35) : Math.min(1, g * 1.4); if (g < 1) { x *= g; y *= g; z *= g; H.p.set(x0 + x, y0 + y, z0 + z); } H.g = rest ? g : 1; H.vx = x; H.vy = y; H.vz = z; }
  H.on = H.hit || H.p.distanceToSquared(tip) > .01 ? 1 : 0; return H;
}
// the forearm behind a hand leans it further out while it is lying in something, and lets it back when it is not
export function lean(H, elbow, r, L, dt) { _v.lerpVectors(elbow, H.p, .55); const d = sunk(_v, r, L, _n); if (d > .6) H.off.addScaledVector(_n, Math.min((d - .6) * 9 * dt, 60 * dt)).clampLength(0, 26); else H.off.multiplyScalar(Math.exp(-dt * (d > 0 ? .4 : 2.6))); if (H.off.lengthSq() < .001) H.off.set(0, 0, 0); }
// how deep the middle of a forearm is in something, and which way is out
export function sunk(p, r, L, out) { let d = 0; for (const q of L) { const x = p.x - q.m.x, y = p.y - q.m.y, z = p.z - q.m.z, R = q.R + r; if (x * x + y * y + z * z > R * R) continue; for (let i = 0; i < q.k; i++) { const a = p.x - q.w[i * 3], b = p.y - q.w[i * 3 + 1], c = p.z - q.w[i * 3 + 2], l = Math.sqrt(a * a + b * b + c * c), e = q.b[i * 4 + 3] + r - l; if (e > d && l > .01) { d = e; out.set(a / l, b / l, c / l); } } } return d; }

// the first of these that a straight line from one place toward another runs into
export function ray(from, to, L, out) { const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z, l = Math.hypot(x, y, z) || 1, u = x / l, v = y / l, w = z / l; let best = 1e9, n = ''; for (const p of L) { const mx = p.m.x - from.x, my = p.m.y - from.y, mz = p.m.z - from.z, f = mx * u + my * v + mz * w; if (f < -p.R || mx * mx + my * my + mz * mz - f * f > p.R * p.R) continue; for (let i = 0; i < p.k; i++) { const ax = p.w[i * 3] - from.x, ay = p.w[i * 3 + 1] - from.y, az = p.w[i * 3 + 2] - from.z, r = p.b[i * 4 + 3], g = ax * u + ay * v + az * w, h = r * r - (ax * ax + ay * ay + az * az - g * g); if (h < 0) continue; const t = g - Math.sqrt(h); if (t > 0 && t < best) { best = t; n = p.n; } } } if (best > 1e8) return null; out.p.set(from.x + u * best, from.y + v * best, from.z + w * best); out.d.set(u, v, w); out.t = best; out.n = n; return out; }
const _o1 = V3(), _t1 = V3(), _qh = new THREE.Quaternion();
const RAY = { p: V3(), d: V3(), t: 0, n: '' }, RAY2 = { p: V3(), d: V3(), t: 0, n: '' }, _a = V3(), _w2 = V3();

export const Touch = {
  // where a blow from one shoulder will meet its hide, and how far out that is
  skin(S, h) { const a = this.p.ac, e = this.e, to = this.target(e, h, a.pos); return ray(a.wp('up' + S, _a), to, this.sB.trunk, RAY); },
  // and where one meets it that comes round from the side, up from below or down from above. w: the way the fist is going, seen from her: in toward her own middle, up, ahead
  flank(S, h, w) { const a = this.p.ac, e = this.e, s = Math.sin(a.yaw), c = Math.cos(a.yaw), g = S === 'L' ? -1 : 1, d = _w2.set(c * g * w[0] + s * w[2], w[1], -s * g * w[0] + c * w[2]).normalize(), to = this.target(e, h, a.pos).addScaledVector(d, 7); return ray(_a.copy(to).addScaledVector(d, -40), to, this.sB.trunk, RAY2); },
  solidStart() { this.sA = new Solid(this.p.fig); this.sB = new Solid(this.e.fig); { const q = this.p.fig.anchorsDef; this.knuck = { L: q.fistL ? q.fistL.p.length() + .6 : 7.5, R: q.fistR ? (this.p.fig.B.c1 ? 14 : Math.min(11, q.fistR.p.length() + .6)) : 7.5 }; } // a fist is not where the wrist is. What has to stop at the skin is the block of it, a hand's length further on
    this.knob = {}; for (const s of ['L', 'R']) { const f = this.p.fig.anchorsDef['fist' + s], P = this.knob[s] = new Palm(); P.v = f ? f.p.clone().multiplyScalar(.56 * Math.min(1, 11 / f.p.length())) : V3(); } this.palmR = { me: { L: this.sA.fist('L'), R: this.sA.fist('R') }, foe: { L: this.sB.fist('L'), R: this.sB.fist('R') } }; this.e.headIn = 0; this.held = null; this.th = null; this.ring = null; },
  // steel on its back lies on the street, not in it
  grounded(dt) { { const e = this.e, b = e.ac; if (e.st !== 'intro' && !b.hold && !this.cine) { const g = e.st === 'down' || e.st === 'dead' ? this.bed(b) : 0, y = damp(b.y || 0, g, g ? 6 : 3.2, dt); b.y = Math.abs(y) < .03 && !g ? 0 : y; } } const p = this.p, a = p.ac, y0 = a.y || 0; if (!this.sA || p.st === 'intro' || a.hold) return; const flat = a.down > .5 || p.st === 'dead' || p.st === 'grab' && this.th && this.th.S.fall && this.th.t > 2.9; if (!flat && !y0) return; this.sA.place(this.sA.core); const gy = flat ? this.bed(a) : 0, l0 = flat ? low(this.sA.core) - y0 : 0, to = flat ? gy < -.3 ? gy - 1 - l0 : Math.max(0, gy - 1 - l0) : 0, y = damp(y0, to, to > y0 ? 24 : 7, dt); if (Math.abs(y - y0) > .004) { a.y = y < .03 && !to ? 0 : y; a.solve(0, 1); } },
  // who gives way: 0 the robot stands like a wall, 1 she does all the moving
  yields() { const p = this.p, e = this.e, m = e.fig.spec.mass / (p.fig.spec.mass + e.fig.spec.mass); if (e.ac.hold) return 1; if (p.st === 'finish' || p.st === 'won') return .1; if (e.st === 'down' || e.st === 'dead') return .9; if (p.st === 'down' || p.st === 'dead') return .1; const act = p.st === 'weapon' || !!p.cur; if (act && e.st !== 'act') return .3; if (e.st === 'act' && !act) return .72; return m; },
  touch(dt) {
    const p = this.p, e = this.e, a = p.ac, b = e.ac, A = this.sA, B = this.sB; if (!A) return;
    if (p.st === 'intro' || e.st === 'intro' || this.held) { e.headIn = 0; if (!this.held) for (const q of [a, b]) { q.fix.L.free(); q.fix.R.free(); } if (!this.held && this.knob) { this.knob.L.free(); this.knob.R.free(); } return; } let x = a.pos.x - b.pos.x, z = a.pos.z - b.pos.z, L = Math.hypot(x, z); if (L > 190) { e.headIn = 0; if (a.fix.L.on + a.fix.R.on + b.fix.L.on + b.fix.R.on) this.palms(dt); return; } if (L < 1) { x = Math.sin(a.yaw + Math.PI); z = Math.cos(a.yaw + Math.PI); L = 1; } x /= L; z /= L;
    const BT = B.hull; let moved = 0; e.headIn = 0; A.place(); B.place();
    // trunks. While it is being worked out only the balls are moved; the bodies themselves follow once, at the end
    for (let it = 0; it < 4; it++) {
      const body = part(A.trunk, BT, x, z), head = part(A.trunk, B.skull, x, z); if (it === 0) e.headIn = head; const s = Math.min(this.th ? 14 * dt : 26, Math.max(body, head)); if (!(s > .05 || this.th && s > .002)) break; // after a throw they come apart as two bodies do, not all at once
      const w = this.yields(); a.pos.x += x * s * w; a.pos.z += z * s * w; b.pos.x -= x * s * (1 - w); b.pos.z -= z * s * (1 - w); const v = (a.vel.x - b.vel.x) * x + (a.vel.z - b.vel.z) * z; if (v < 0) { a.vel.x -= x * v * w; a.vel.z -= z * v * w; b.vel.x += x * v * (1 - w); b.vel.z += z * v * (1 - w); } moved = 1; A.shift(x * s * w, 0, z * s * w); B.shift(-x * s * (1 - w), 0, -z * s * (1 - w)); if (this.th) break;
    }
    if (moved) { a.solve(0, 1); b.solve(0, 1); A.place(); B.place(); } this.palms(dt);
  },
  // her fists stop at its skin; its claws stop at her plates, and go round her. keep: hands that are holding on to something, and are where they are told to be
  palms(dt, keep) {
    const a = this.p.ac, b = this.e.ac, A = this.sA, B = this.sB; for (const [q, S, O, k, Z] of [[a, A, B.trunk, 'me', 230], [b, B, keep ? A.trunk : A.P, 'foe', 200]]) { let go = 0; for (const s of ['L', 'R']) {
        const H = q.fix[s], T = q.tip[s]; if (keep && keep[k] && keep[k].includes(s)) { H.p.copy(T); H.q.copy(T); H.live = 1; H.on = 0; continue; } const r = this.palmR[k][s], was = H.on, G = k === 'me' && this.knob ? this.knob[s] : null; if (G) { /* which way the fist lies from the wrist depends on where the wrist has been put, and where that is depends on the fist: taken a little at a time the two settle, taken at once they shake */ q.B['ha' + s].getWorldQuaternion(_qh); _o1.copy(G.v).applyQuaternion(_qh); if (!H.live || !G.o) { G.live = 0; (G.o || (G.o = V3())).copy(_o1); } else _o1.copy(G.o.lerp(_o1, 1 - Math.exp(-dt * (q.act ? 26 : 7)))); G.off.copy(H.off); slide(G, _t1.copy(T).add(_o1), O, r, dt, Z, 900, !q.act); H.p.copy(G.p).sub(_o1); H.q.copy(H.p); H.live = 1; H.hit = G.hit; H.on = G.on; } else slide(H, T, O, r, dt, Z, 900, !q.act);
        // and the forearm behind it is eased out of anything it is lying in
        lean(H, q.wp('fo' + s, _s), r * .8, O, dt); if (H.on || was) { q.wp('up' + s, _s); const l = q.arm[s][0] + q.arm[s][1], e = _v.subVectors(H.p, _s).length(); const m = l * (G ? 1.04 : .998); if (e > m) { H.p.copy(_s).addScaledVector(_v, m / e); if (G) G.p.copy(H.p).add(_o1); } go = 1; }
      } if (go) { q.rearm(); S.place(S.limbs); } }
  }
};
