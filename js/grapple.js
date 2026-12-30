// Throws, done the way wrestlers do them: take hold, get under the weight, carry it all the way over, put it on its back, and let go only then.
// For as long as it lasts the two of them are one body. Hers is posed first; the grip says where its neck must be; its hips hang from that;
// and wherever hull and hide would still share a space, it is moved out to where they only touch.
import * as THREE from 'three';
import { V3, clamp, lerp, damp, smooth, sat, angDiff, ease, TAU } from './util.js';
import { C } from './rig.js';
import { R, K } from './moves.js';
import { part, part3, low, slide, lean } from './solid.js';
import { Whip } from './whip.js';

const X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1), PI = Math.PI, _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _a = V3(), _b = V3(), _c = V3(), _u = V3(), _n = V3(), _m1 = new THREE.Quaternion();
// a value that changes along a line of keys: [when, what, how it gets there]
export const tr = (L, t) => { if (t <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (t < L[i][0]) { const a = L[i - 1], b = L[i]; return lerp(a[1], b[1], ease[b[2] || 'io']((t - a[0]) / (b[0] - a[0]))); } return L[L.length - 1][1]; };
const turnTo = (q, yaw, roll, twist, pitch, own) => q.setFromAxisAngle(Y, yaw).multiply(_q.setFromAxisAngle(Z, roll)).multiply(_q.setFromAxisAngle(Y, twist)).multiply(_q.setFromAxisAngle(X, pitch)).multiply(_q.setFromAxisAngle(Y, own));
// how thick its neck is where a hand would go
const NECK = { agnes: 12, bertrand: 9.5, cordelia: 12 }, rnd = (a, b) => a + (b - a) * Math.random();

const tv = (L, t, o) => { if (t <= L[0][0]) return o.set(...L[0][1]); for (let i = 1; i < L.length; i++) if (t < L[i][0]) { const a = L[i - 1], b = L[i], k = ease[b[2] || 'io']((t - a[0]) / (b[0] - a[0])); return o.set(lerp(a[1][0], b[1][0], k), lerp(a[1][1], b[1][1], k), lerp(a[1][2], b[1][2], k)); } return o.set(...L[L.length - 1][1]); };

const S_ = h => h.S;
// how far each of them settles into a flooded street face down
const SINK = { agnes: -1, bertrand: 8.6, cordelia: 8.6 };
// ---- one throw while it is going on
class Hold {
  constructor(f, S, y0, want) {
    const a = this.a = f.p.ac, b = this.b = f.e.ac; a.reach = b.reach = null; /* whatever a hand was on its way to, it has something else to do now */ this.f = f; this.S = S; this.t = 0; this.n = 0; this.i = 0; this.y0 = y0; this.sh = 0; this.id = f.e.fig.spec.id; this.pid = f.p.id; this.neck = NECK[this.id]; this.N = V3(); this.D = V3(); this.Q = new THREE.Quaternion(); this.P = V3(); this.u = V3(0, 0, 1); this.off = V3(); this.w = 0; this.mv = R[S.pose]; this.from = a.pos.clone(); this.fz = Math.sin(y0); this.fx = Math.cos(y0);
    b.hold = { p: V3(), q: new THREE.Quaternion(), w: 0 }; b.whip = b.whip || new Whip(b, f.sB, f.sA); b.whip.hit = (p, v) => f.slap(p, v); this.at = V3().copy(b.pos).addScaledVector(V3(Math.sin(y0), 0, Math.cos(y0)), -this.room()); a.play(this.mv); this.side = S.aim(this, want); S.start && S.start(this); f.ring = f.ringside(this); this.ww = 0;
  }
  // how far off she has to stop: near enough for her hands to get to its neck, and no nearer than its head allows
  room() {
    const { a, b, S, f, y0 } = this, d = V3(Math.sin(y0), 0, Math.cos(y0)), A = f.sA, B = f.sB; let D = 70; b.posed(b.key(K[S.foe].keys[1]), b.pos, y0 + PI, () => { B.place(); const n = b.wp('neck', V3()), nz = n.clone().sub(b.pos).dot(d); a.posed(a.key(this.mv.keys[1]), V3().copy(b.pos).addScaledVector(d, -40), y0, () => { A.place(); const s = a.wp(S.arms > 1 ? 'upL' : 'upR', V3()), sz = s.clone().sub(a.pos).dot(d), L = a.arm.R[0] + a.arm.R[1] + S.palm + this.neck - 2, dy = n.y - s.y, r = Math.sqrt(Math.max(100, L * L - dy * dy)); D = Math.max(40 + part(A.trunk, B.mass, -d.x, -d.z) - 1, -nz + sz + r); }); }); return clamp(D, 48, 112); }
  // how far to turn with it: what the player asked for, unless that would put it out in the bay
  pick(L, want, to, k = 1) { let best = 0, c0 = 1e9; for (const s of L) { const [y, d] = to(this.y0 + s * k), x = this.at.x + Math.sin(y) * d, z = this.at.z + Math.cos(y) * d, c = Math.max(0, Math.hypot(x, z) - 118) + Math.abs(s - want) * 16; if (c < c0) { c0 = c; best = s; } } return best; }
  // where its neck is held relative to its own hips, as it is bent at this moment
  arm() { const B = this.b.B; _m.copy(B.pelvis.matrixWorld).invert(); return B.neck.getWorldPosition(this.off).applyMatrix4(_m); }
  step(dt) {
    const f = this.f, a = this.a, b = this.b, S = this.S, t = this.t += dt; for (const E = S.events; this.i < E.length && t >= E[this.i][0]; this.i++) E[this.i][1](this, f);
    // she comes in to it, and stands where the throw needs her
    const k = ease.io(sat((t - .06) / (S.grip - .06))); if (t < S.grip + .05) { a.pos.lerpVectors(this.from, this.at, k); } a.vel.set(0, 0, 0); a.want.set(0, 0, 0); S.move(this, t, dt); b.want.set(0, 0, 0); b.vel.set(0, 0, 0); a.look = b.wp('head', a.look || V3()); a.lookW = S.look ?? .5; b.lookW = 0;
  }
  // after she is posed and before it is
  carry(dt) {
    const a = this.a, b = this.b, S = this.S, t = this.t, H = b.hold; if (this.n >= 3) return this.lie(dt); const w = this.w = smooth(S.grip, S.grip + S.take, t); S.hold(this, t, dt); this.arm(); this.P.copy(this.N).sub(_a.copy(this.off).applyQuaternion(this.Q)); if (t > S.slam + .25) this.P.y -= this.fall = (this.fall || 0) + dt * 70; H.p.copy(this.P).addScaledVector(this.u, this.sh); H.q.copy(this.Q); H.w = w; if (w > .5 && this.n < 1) { this.n = 1; b.whip.start(); }
    if (w > 0) { const k = smooth(.0, 1, w); b.pos.x = lerp(b.pos.x, this.P.x, k); b.pos.z = lerp(b.pos.z, this.P.z, k); }
  }
  // after both are posed: out of each other, off the ground, hands on
  lock(dt) {
    const f = this.f, a = this.a, b = this.b, S = this.S, t = this.t, A = f.sA, B = f.sB, H = b.hold; A.place(); B.place(); if (this.n >= 3) return this.settle(dt);
    if (H.w > .02) {
      // it leans in toward where the move wants it for as long as there is room, and rests on her where there is not. Both in the same breath, so it neither hovers nor chatters
      S.out(this, t, this.u); const back = this.sh * (1 - Math.exp(-dt * (S.ease ?? 2.4))); let sh = this.sh - back, s = 0; _b.copy(this.P).addScaledVector(this.u, sh).sub(H.p); B.shift(_b.x, _b.y, _b.z); if (H.w > .3) { const cap = Math.min(back + Math.max(.2, 90 * dt) * smooth(.3, 1, H.w), Math.max(0, (S.most ?? 15) - sh)); for (let i = 0; i < 3; i++) { const q = Math.min(part3(B.mass, A.trunk, this.u), cap - s); if (q < .03) break; s += q; B.shift(this.u.x * q, this.u.y * q, this.u.z * q); } } this.sh = sh + s; this.push = s; H.p.copy(this.P).addScaledVector(this.u, this.sh); b.solve(0, 1); B.place();
      const y = low(B.core, _n); this.low = y; if (y < .4) { H.p.y += .4 - y; b.solve(0, 1); B.place(); } if (this.n < 3 && t > S.slam - .12 && (y < 1.2 || t > S.slam + 1.2)) { this.land(_n); }
    }
    if (H.w > .6 && (this.ww -= dt) < 0) { this.ww = .09; for (const n of ['chest', 'pelvis']) { const p = b.wp(n, _b); f.wreck(V3(p.x, 0, p.z), 15, _u.subVectors(p, this.pp || p).setY(0).normalize().clone(), 1, { y0: Math.max(0, p.y - 15), y1: p.y + 15 }); } this.pp = b.wp('chest', V3()); }
    S.hands(this, t, dt);
  }
  // her two hands: where they are holding, unless its body is in the way, and then they lie on it
  grips(dt) { const a = this.a, B = this.f.sB, r = this.f.palmR.me; a.rearm(); let go = 0; for (const s of ['L', 'R']) { const H = a.fix[s], was = H.on; slide(H, a.tip[s], B.trunk, r[s] * .8, dt, 150, 250); lean(H, a.wp('fo' + s, _a), r[s] * .7, B.trunk, dt); if (H.on || was) { a.wp('up' + s, _a); const l = a.arm[s][0] + a.arm[s][1], e = _c.subVectors(H.p, _a).length(); if (e > l * .998) H.p.copy(_a).addScaledVector(_c, l * .998 / e); go = 1; } } if (go) a.rearm(); }
  // with no physics to swing it, its free arm at least stays outside her
  spare(dt) { if (this.f.ph) { this.b.fix.L.free(); return; } const b = this.b, H = b.fix.L, was = H.on; slide(H, b.tip.L, this.f.sA.trunk, this.f.palmR.foe.L, dt, 150, 250); if (H.on || was) b.rearm(); }
  // it lands. Everything within half a mile knows
  land(at) {
    const f = this.f, e = f.e, b = this.b, S = this.S; this.n = 3; this.tl = this.t; const c = b.wp('chest', _b), dir = V3(Math.sin(this.a.yaw), 0, Math.cos(this.a.yaw)); this.rest = { p: b.hold.p.clone(), q: b.hold.q.clone(), v: 0, y: b.hold.p.y }; b.pos.set(c.x, 0, c.z); S.crash && S.crash(this, f); f.crater(V3(c.x, 0, c.z), dir, 1.45); f.bullet(.2, .32, { in: .02, out: .55, over: 1, must: 1 }); e.st = 'down'; f.hurtFoe(210 * f.S.dmg, 0, dir, .6, V3(c.x, 10, c.z), { h: 'chest', push: 0 }); b.vel.set(0, 0, 0); e.st = 'down'; e.t = 0; b.down = 1; b.kick('hrx', -5); b.kick('lt', 3); b.kick('rt', 2.4); b.kick('lhy', -3); b.kick('rhy', -3);
  }
  lie(dt) {
    if (this.S.fall) { this.a.turn = this.turn0; this.herself(dt); } const f = this.f, b = this.b, S = this.S, e = f.e, H = b.hold, r = this.rest, q = this.t - this.tl; if (f.held && q > S.let) { f.held = null; this.a.reach = null; if (!S.fall) this.a.plan = 0; b.reach = null; } if (f.p.st === 'grab' && q > S.free) { f.p.st = 'idle'; f.p.inv = .4; this.a.lookW = 1; this.a.plan = 0; this.a.down = 0; } if (f.ring && q > S.see) { f.ring = null; f.wasCine = 1; f.camSnap = 1; }
    r.q.slerp(this.end || (this.end = S.rest(this)), 1 - Math.exp(-dt * 7)); if (!this.ro && q > (S.over ?? 1.7)) this.rollOver(); if (this.ro) this.ro.step(dt); else { b.pos.x = r.p.x; b.pos.z = r.p.z; } H.q.copy(r.q); H.p.copy(r.p); H.w = this.ro ? 1 - smooth(1.15, 1.6, this.ro.t) : 1;
  }
  // that much weight does not simply stop: the ground throws it back up once, it skids on a little, comes down again, and only then lies still
  settle(dt) {
    const b = this.b, H = b.hold, r = this.rest, f = this.f, B = f.sB, q = this.t - this.tl, u = q / .50, v = (q - .50) / .24, h0 = this.hop || 0, hop = this.hop = this.S.fall ? 0 : u < 1 ? 26 * u * (1 - u) : v < 1 ? 5 * v * (1 - v) : 0; if (q < 1 && !this.S.fall) { const s = dt * 17 * Math.exp(-q * 3.6); r.p.x += Math.sin(this.a.yaw) * s; r.p.z += Math.cos(this.a.yaw) * s; }
    if (u >= 1 && !this.again && !this.S.fall) { this.again = 1; const c = b.wp('chest', _b).clone(); f.quake(c, 1, { t: .7 }); f.shake(.4); f.a.fall(.75); f.a.hit(.7, 2, 0); f.fx.dust(V3(c.x, 5, c.z), 32, 9, 1.4); f.fx.splash(V3(c.x, 0, c.z), 26, 1.2); f.g.water.poke(c.x, c.z, 24, 4); if (f.ph) f.ph.hop(c.x, c.z, 60, 7); b.kick('hrx', 3); b.kick('lhy', 2.4); b.kick('rhy', 2.4); b.kick('lt', -2); b.kick('rt', -1.6); f.on.buzz && f.on.buzz(2); }
    r.gy = damp(r.gy || 0, f.bed(b), 11, dt); const y = low(B.core) - r.gy - h0; if (H.w > .9) { r.p.y -= y + lerp(1.2, SINK[this.id], this.ro ? smooth(.7, 1.15, this.ro.t) : 0); H.p.y = r.p.y + hop; if (this.f.held) { const u = this.u.subVectors(r.p, this.a.pos).setY(0).normalize(), s = part3(B.mass, this.f.sA.trunk, u); if (s > .1) { const k = s * (1 - Math.exp(-dt * 9)); r.p.addScaledVector(u, k); H.p.addScaledVector(u, k); } } b.solve(0, 1); } if (this.f.held) this.S.hands(this, this.t, dt); if (this.me && this.a.hold) { const A = this.f.sA, h = this.a.hold; if (h.w > .5) { const v = low(A.P); this.mr.p.y -= (v + .4) * (1 - Math.exp(-dt * 16)); h.p.y = this.mr.p.y; this.a.solve(0, 1); } else if (h.w <= 0) this.a.hold = null; } if (this.ro && this.ro.t > 1.62 && (!S_(this).fall || !this.a.hold && this.me)) this.done(); }
  // over on to its belly, the long way of the body as the axle, and then it can get its hands under it
  rollOver() { const b = this.b, F = K['down_' + this.id].keys[2][3]; this.ro = new Over(this, b, this.rest, F, 1.3, 13, b.wp('neck', V3()), this.a.pos); b.play({ keys: [[.45, 'io', 2.6, { ...F, fk: 1, lt: -1.5, lk: 1.6, rt: -1.2, rk: 1.7, lhx: .2, lhy: .3, lhz: .5, rhx: .3, rhy: .2, rhz: .4, hrx: -.2, crx: .05, wrx: .05, jw: .5 }], [1.4, 'io', 3, { ...F }], [9, 'lin', 3, { ...F }]], len: 9, gait: 0 }); this.f.a.groan(.6); }
  // she went down with it. Over on to hands and knees, and up, looking at it
  herself(dt) {
    const a = this.a, f = this.f, q = this.t - this.tl; if (!this.me) { if (q < .55) return; const r = this.mr = { p: a.wp('pelvis', V3()), q: a.B.pelvis.getWorldQuaternion(new THREE.Quaternion()) }; a.hold = { p: r.p.clone(), q: r.q.clone(), w: 1 }; a.y = 0; this.me = new Over(this, a, r, R.rise.keys[1][3], 1.0, 15, a.wp('head', V3()), this.b.pos); a.plan = 1; a.down = 1; a.play(R.rise); f.a.servo(1, 0); }
    const o = this.me, r = this.mr; if (!a.hold) return; o.step(dt); a.hold.p.copy(r.p); a.hold.q.copy(r.q); a.hold.w = 1 - smooth(.95, 1.3, o.t); if (o.t > 1.05) a.down = 0;
  }
  // back to the ordinary way of getting up
  done() { const f = this.f, e = f.e, b = this.b; b.hold = null; f.th = null; f.held = null; const A = b.play(K['down_' + this.id], { rate: 1.25 }); A.t = 1.8; A.i = 3; b.keyFrom = b.x.slice(); e.st = 'down'; e.t = 1.8; e.lay0 = 1.8; e.cur = null; b.whip.off = 1; if (f.p.st === 'grab') f.p.st = 'idle'; this.a.plan = 0; this.a.hold = null; }
}

// anything this long gets off its back the same way: round its own spine, along the ground, on to its front
class Over {
  constructor(h, a, r, F, T, rad, head, from) {
    const U = this.U = V3().copy(head).sub(a.wp('pelvis', _a)).setY(0).normalize(), yaw = this.yaw = Math.atan2(U.x, U.z), belly = V3(0, 0, 1).applyQuaternion(r.q); belly.addScaledVector(U, -belly.dot(U)).normalize(); let an = Math.atan2(_c.crossVectors(belly, V3(0, -1, 0)).dot(U), -belly.y); this.side = V3().crossVectors(U, Y); if (Math.abs(an) > 2.4) an = (an < 0 ? an + TAU : an) * (this.side.dot(V3().subVectors(r.p, from).setY(0)) >= 0 ? 1 : 1); if (an > PI) an -= Math.abs(an) > 3.8 ? TAU : 0;
    this.f = h.f; this.a = a; this.r = r; this.F = F; this.T = T; this.rad = rad; this.an = an; this.t = 0; this.k = 0; this.q0 = r.q.clone(); this.q1 = new THREE.Quaternion().setFromAxisAngle(U, -an).multiply(new THREE.Quaternion().setFromAxisAngle(Y, yaw).multiply(_q.setFromEuler(new THREE.Euler(F.prx || 0, F.pry || 0, F.prz || 0, 'YXZ')))); a.yaw = a.wantYaw = yaw; a.yawV = 0;
  }
  step(dt) {
    const a = this.a, r = this.r, F = this.F, f = this.f; this.t += dt; const k = ease.io(sat(this.t / this.T)), d = (k - this.k) * this.an; this.k = k; r.q.copy(this.q0).slerp(this.q1, k).premultiply(_q.setFromAxisAngle(this.U, this.an * k)); r.p.addScaledVector(this.side, d * this.rad);
    // where its feet have to be for its hips to end up where they are
    if (this.t < this.T * .85) { const z = a.pel.z + (F.pz || 0), s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.x = r.p.x - s * z - c * (F.px || 0); this.z = r.p.z - c * z + s * (F.px || 0); a.pos.x = r.p.x; a.pos.z = r.p.z; } else { if (!this.set) { this.set = 1; this.dx = this.x - r.p.x; this.dz = this.z - r.p.z; } a.pos.x = r.p.x + this.dx; a.pos.z = r.p.z + this.dz; for (const q of a.feet) { a.nominal(q, q.p); q.yaw = a.yaw + q.s * .16; q.t = -1; } }
    if (!this.th && k > .6) { this.th = 1; f.quake(r.p, .8, { t: .5 }); f.a.fall(.4); f.fx.splash(V3(r.p.x, 0, r.p.z), 26, 1.5); f.wreck(V3(r.p.x, 0, r.p.z), 28, this.side, 1, { y0: 0, y1: 20 }); }
  }
}

const MINE = ['head', 'upL', 'upR', 'haL', 'haR', 'ftL', 'ftR'], ITS = ['jaw', 'head', 'chest', 'pelvis', 'haL', 'haR', 'ftL', 'ftR', 't2', 't3'];
const NONE = [], FINGERS = V3(0, -1, 0), right = (y, o) => o.set(-Math.cos(y), 0, Math.sin(y)), ahead = (y, o) => o.set(Math.sin(y), 0, Math.cos(y));
// ---- over the shoulder. She takes its right arm, turns her back into it and drops under it; the arm comes down across her chest and its breast on to her
// back. Nothing that weighs this much is ever lifted overhead: she loads it low on her back with bent legs, bows, and goes down on one knee under it, and it rolls
// over her right shoulder, no higher than she stands, lands on its neck, and the rest of it comes over and down. One throw, three ways of doing it.
// pit: how far it has tipped forward, in radians: upright, then along her back, on its neck, on its back. mid: where the middle of its trunk is, seen from her: to her right, up,
// ahead. The first height is where it stood; how thick it is lifts it off her back by so much more or less:
const THICK = { agnes: -1, bertrand: -3, cordelia: 3 };
// and how high the middle of it lies when it is on its back
const BACK = { agnes: 31, bertrand: 19, cordelia: 27 };
const over = o => ({
  grip: .5, take: .3, look: 0, over: 1.35, ease: 3, let: .8, free: 1.4, see: .95, palm: 7, foe: 'haul_over', ...o,
  aim: o.aim || ((h, w) => h.pick([-.6, -.3, 0, .3, .6], w * .6, y => [y + PI, 76])),
  start(h) {
    h.b.play(K.haul_over, { rate: 3.34 / h.S.slam }); h.a.plan = 1; const a = h.a, S = h.S; h.turn = t => PI * smooth(S.piv[0], S.piv[1], t) + h.side * smooth(S.swing[0], S.swing[1], t); h.loose = {}; h.G = V3(); h.way = t => h.y0 + PI + h.side * smooth(S.swing[0], S.swing[1], t); /* which way is forward for the two of them, once she has turned */
    h.foot = (s, x, z, y, T, hh) => { const p = h.at, c = h.fx, n = h.fz; a.plant(s, p.x + c * x + n * z, p.z - n * x + c * z, h.y0 + y, T, hh); };
  },
  move(h, t) {
    const a = h.a, S = h.S, k = smooth(S.piv[0], S.piv[1], t), p = h.at; a.yaw = a.wantYaw = h.y0 + h.turn(t); if (t > S.grip) { const z = S.in * k, x = (S.side0 || -4) * k; a.pos.set(p.x + h.fx * x + h.fz * z, 0, p.z - h.fz * x + h.fx * z); }
    // everything of it that she is not holding hangs, swings and is thrown about by its own weight
    const w = smooth(S.piv[1] + .1, S.top[0], t) * (h.n >= 3 ? 1 - smooth(.5, 1.3, t - h.tl) : 1), L = h.loose; L.legL = L.legR = [.85 * w, .9]; L.armL = [.8 * w, 1]; L.head = [.6 * w, 1.5];
  },
  hold(h, t) {
    const a = h.a, b = h.b, S = h.S, y = h.way(t), F = ahead(y, _u), r = right(y, _n), q = tr(S.pit, t); turnTo(h.Q, y, tr(S.roll || [[0, 0]], t), 0, q, 0); h.arm(); const P = h.P0 || (h.P0 = V3());
    if (h.m0 === undefined) h.m0 = (b.wp('neck', _a).y + b.wp('pelvis', _b).y) / 2; tv(S.mid, t, _a); const k0 = smooth(S.mid[0][0], S.mid[1][0], t), M = S.mid, n = M.length, k1 = smooth(M[n - 3][0], M[n - 2][0], t), y0 = lerp(lerp(h.m0 + 3, _a.y, k0) + THICK[h.id] * k0, BACK[h.id], k1 * k1); P.copy(a.pos).addScaledVector(r, _a.x).addScaledVector(F, _a.z); P.y = y0; P.addScaledVector(_c.copy(h.off).applyQuaternion(h.Q), -.5);
    // until her back is turned it stands where it was; it is drawn in after her
    if (t < S.grip || !h.p1) h.p1 = b.B.pelvis.getWorldPosition(V3()); { const k = smooth(S.piv[0] + .1, S.piv[1] + .06, t); if (k < 1) P.lerpVectors(h.p1, _c.copy(P), k); }
    h.N.copy(h.off).applyQuaternion(h.Q).add(P);
  },
  // which way it gives where there is no room for both of them: out over her right shoulder and a little up while it lies on her back, away in front of her once it is past
  out(h, t, u) { const y = h.way(t), k = smooth(S_(h).go[0], S_(h).go[1], t); return u.copy(right(y, _n)).multiplyScalar(lerp(.80, .35, k)).addScaledVector(ahead(y, _c), lerp(-.10, .92, k)).setY(lerp(.58, .16, k)).normalize(); },
  rest: h => turnTo(new THREE.Quaternion(), h.a.yaw, 0, h.S.lay || .14, 4.80, 0),
  hands(h, t, dt) {
    const a = h.a, b = h.b, S = h.S, r = a.reach || (a.reach = {}), Q = b.reach || (b.reach = {}), w = smooth(S.grip - .16, S.grip, t) * (h.n >= 3 ? 1 - smooth(S.let - .35, S.let, t - h.tl) : 1);
    // its arm: over her shoulder and down across her breast, and it stays there until she opens her hands. She says where it goes; nothing else does, and her hands go where it is
    a.B.chest.getWorldQuaternion(_m1); h.G.set(...(S.pull || [-2, 6, 17])); h.G.z += h.f.palmR.foe.R * .75 + 1; h.G.applyQuaternion(_m1).add(a.wp('chest', _n)); const k = smooth(S.piv[0] - .1, S.piv[1], t), z = Q.R || (Q.R = { p: V3() }), cb = b.B.chest; if (!h.g0) { h.g0 = b.wp('haR', V3()); _m.copy(cb.matrixWorld).invert(); h.g0.applyMatrix4(_m); } _c.copy(h.g0).applyMatrix4(cb.matrixWorld); z.p.lerpVectors(_c, h.G, k); z.w = w * .96 * smooth(S.grip - .05, S.grip + .2, t); { const H = b.fix.R, was = H.on; b.rearm(); slide(H, b.tip.R, NONE, 1, dt, 150, 230); if (H.on || was) b.rearm(); } h.spare(dt);
    // her left has the wrist, her right the elbow, close in to her own shoulder
    const l = r.L || (r.L = { p: V3() }), g = r.R || (r.R = { p: V3() }), ha = b.wp('haR', _a), fo = b.wp('foR', _b); l.p.copy(ha).lerp(fo, .14); l.w = w; g.p.copy(fo).lerp(ha, S.high ?? .3); g.p.y -= 2; if (S.claw) { const d = _u.subVectors(g.p, a.wp('upR', _c)).normalize(); g.p.addScaledVector(d, -S.palm * .6); (g.q || (g.q = new THREE.Quaternion())).setFromUnitVectors(FINGERS, d); g.lim = 1.7; g.f = w * .8; } g.w = w; h.grips(dt);
  }
});
const grab_ = (h, f) => { f.a.hit(.9, 1, 0); f.a.clank(.9); f.shake(.4); f.stop(.07); const n = h.b.wp('foR'); f.fx.sparks(n, 26, 26); f.kick(ahead(h.y0, V3()), .5); f.cry('snarl', 1, { force: 1 }); };
// its neck and shoulders are down, the rest of it is still coming
const neck_ = (h, f) => { const n = h.b.wp('neck'); f.shake(.35); f.quake(V3(n.x, 0, n.z), .7, { t: .5 }); f.fx.dust(V3(n.x, 3, n.z), 26, 9, 1.3); f.fx.splash(V3(n.x, 0, n.z), 20, 1.1); f.a.fall(.55); f.g.water.poke(n.x, n.z, 18, 4); };
export const THROWS = {
  // ---- quick and clean: in, under, over
  halcyon: over({
    pose: 'over_h', piv: [.5, 1.12], swing: [1.5, 2.9], top: [1.7, 2.3], slam: 3.34, in: 17, go: [2.35, 2.75],
    pit: [[0, 0], [.8, .12], [1.2, .44], [1.72, 1.02], [2.15, 1.46], [2.55, 2.16, 'io'], [2.95, 3.16, 'lin'], [3.4, 4.72, 'lin'], [3.7, 4.80]],
    mid: [[1.1, [7, 46, -27]], [1.72, [11, 58, -13]], [2.15, [14, 60, 0]], [2.55, [15, 54, 17]], [2.95, [14, 41, 36], 'lin'], [3.38, [11, 17, 57], 'in2'], [3.7, [11, 16, 58]]],
    events: [
      [.02, (h, f) => { f.a.servo(1, 0); h.foot(-1, -13, 4, .2, .44, 5); }],
      [.5, (h, f) => { grab_(h, f); h.foot(-1, 13, 26, 1.7, .36, 7); }],
      [.84, (h, f) => { h.foot(1, -15, 23, 2.9, .34, 3); }],
      [1.2, (h, f) => { h.foot(-1, 16, 20, 3.0, .26, 3); f.a.groan(1); f.a.servo(1.2, 0); }],
      [1.5, (h, f) => { f.pour(h.b.pos, 1.3); f.a.jet && f.a.jet(.9); }],
      [1.9, (h, f) => { f.bullet(.34, .85, { in: .16, out: .3, over: 1, must: 1 }); f.cry('pain', 1, { force: 1, rate: .92 }); f.a.groan(.8); }],
      [2.1, (h, f) => { h.foot(1, -16, 38, 3.0, .46, 5); }],
      [2.98, (h, f) => neck_(h, f)]
    ]
  }),
  // ---- she lets it lie across her back a moment, on bent knees, as if to say how heavy it is. Then she goes down with it
  bessemer: over({
    pose: 'over_b', grip: .54, piv: [.56, 1.3], swing: [2.3, 3.6], top: [1.9, 2.6], slam: 4.0, in: 18, let: 1.0, free: 1.9, over: 1.6, see: 1.1, pull: [-1, 8, 18], go: [2.95, 3.35],
    aim: (h, w) => h.pick([-.7, -.35, 0, .35, .7], w * .7, y => [y + PI, 80]),
    pit: [[0, 0], [.9, .12], [1.4, .46], [2.0, 1.10], [2.35, 1.20], [2.75, 1.30], [3.15, 2.10, 'io'], [3.58, 3.16, 'lin'], [4.06, 4.72, 'lin'], [4.4, 4.80]],
    mid: [[1.28, [7, 43, -28]], [2.0, [13, 54, -12]], [2.35, [15, 55, -7]], [2.75, [16, 56, 0]], [3.15, [16, 49, 17]], [3.58, [14, 39, 37], 'lin'], [4.04, [11, 17, 59], 'in2'], [4.4, [11, 16, 60]]],
    events: [
      [.06, (h, f) => { f.a.servo(1, 0); h.foot(-1, -14, 5, .2, .46, 5); }],
      [.54, (h, f) => { grab_(h, f); h.foot(-1, 14, 27, 1.7, .42, 7); }],
      [.98, (h, f) => { h.foot(1, -16, 23, 2.9, .38, 3); }],
      [1.4, (h, f) => { h.foot(-1, 18, 20, 3.05, .28, 3); f.a.groan(1.2); f.a.servo(1.3, 0); }],
      [1.75, (h, f) => { f.pour(h.b.pos, 1.5); f.a.jet && f.a.jet(1); }],
      [2.1, (h, f) => { f.a.groan(1); f.shake(.18); f.quake(h.a.pos, .4, { t: .6 }); }],
      [2.4, (h, f) => { f.bullet(.36, .9, { in: .16, out: .3, over: 1, must: 1 }); f.cry('pain', 1, { force: 1, rate: .9 }); }],
      [2.7, (h, f) => { h.foot(1, -17, 39, 3.0, .5, 5); f.a.groan(1); f.a.whoosh(1.1); }],
      [3.6, (h, f) => neck_(h, f)]
    ]
  }),
  // ---- the long arm. She turns with it as it goes over, and puts it down further round than anybody else could
  stevedore: over({
    pose: 'over_s', palm: 12, claw: 1, grip: .54, piv: [.54, 1.2], swing: [1.5, 3.2], top: [1.8, 2.4], slam: 3.5, in: 17, let: .9, free: 1.5, pull: [-4, 6, 19], go: [2.45, 2.85],
    aim: (h, w) => h.pick([-1.25, -.9, .9, 1.25], (w || (Math.random() < .5 ? 1 : -1)) * 1.1, y => [y + PI, 84]),
    pit: [[0, 0], [.85, .12], [1.28, .44], [1.82, 1.04], [2.25, 1.46], [2.66, 2.14, 'io'], [3.08, 3.16, 'lin'], [3.56, 4.72, 'lin'], [3.9, 4.80]],
    mid: [[1.18, [7, 46, -28]], [1.82, [12, 59, -13]], [2.25, [15, 61, 0]], [2.66, [16, 55, 18]], [3.08, [15, 41, 39], 'lin'], [3.54, [11, 17, 62], 'in2'], [3.9, [11, 16, 63]]],
    events: [
      [.04, (h, f) => { f.a.servo(1, 0); f.a.jet && f.a.jet(.6); h.foot(-1, -13, 4, .2, .46, 5); }],
      [.54, (h, f) => { grab_(h, f); h.foot(-1, 13, 26, 1.7, .38, 7); }],
      [.9, (h, f) => { h.foot(1, -15, 23, 2.9, .36, 3); }],
      [1.3, (h, f) => { h.foot(-1, 16, 21, 3.0, .26, 3); f.a.groan(1); f.a.servo(1.2, 0); }],
      [1.65, (h, f) => { f.pour(h.b.pos, 1.3); const s = h.side; h.foot(s > 0 ? 1 : -1, s > 0 ? -20 : 20, 26, PI + s * .6, .46, 6); }],
      [2.0, (h, f) => { f.bullet(.34, .9, { in: .16, out: .3, over: 1, must: 1 }); f.cry('pain', 1, { force: 1, rate: .84 }); }],
      [2.2, (h, f) => { f.a.whoosh(1.2); f.a.groan(1); const s = h.side; h.foot(s > 0 ? -1 : 1, s > 0 ? 9 : -9, 24, PI + s, .46, 6); }],
      [3.1, (h, f) => neck_(h, f)]
    ]
  })
};

export const Grapple = {
  throwFoe() { const p = this.p, e = this.e, d = V3().subVectors(e.ac.pos, p.ac.pos), I = this.input, S = THROWS[p.id] || THROWS.stevedore; p.st = 'grab'; p.t = 0; p.cur = null; e.st = 'held'; e.t = 0; e.cur = null; e.ac.reach = null; this.on.stagger && this.on.stagger(0); this.th = this.held = new Hold(this, S, Math.atan2(d.x, d.z), I.x < -.3 ? 1 : I.x > .3 ? -1 : 0); },
  throwStep(dt) { if (this.th) this.th.step(dt); },
  // whatever was going on, it isn't any more
  letGo() { const h = this.th; this.ring = null; this.held = null; if (!h) return; this.th = null; if (h.turn0) this.p.ac.turn = h.turn0; for (const q of [this.p.ac, this.e.ac]) { q.hold = null; q.reach = null; q.plan = 0; if (q.whip) q.whip.off = 1; } },
  // one camera at the ropes, the whole way through: the move is the show, so nothing cuts across it
  ringside(h) {
    const a = this.p.ac, b = this.e.ac, M = V3(), D = V3(h.fz, 0, h.fx), s = this.watch(V3().addVectors(a.pos, b.pos).multiplyScalar(.5), D), A0 = h.y0 + s * PI / 2; let R0 = 0, first = 1, up = 13, tidy = null; return (V, B, dt) => {
      // whatever is on the end of either of them has to fit: from the lens's own left to right, and from the street to the top
      const po = this.port, asp = this.g.W / this.g.H, an0 = V.an ?? A0, rx = Math.cos(an0), rz = -Math.sin(an0); let x0 = 1e9, x1 = -1e9, y1 = 84, cz = 0, n = 0; for (const [g, L] of [[a, MINE], [b, ITS]]) for (const nm of L) { if (!g.B[nm]) continue; const q = g.wp(nm, _a), x = q.x * rx + q.z * rz; if (x < x0) x0 = x; if (x > x1) x1 = x; if (q.y > y1) y1 = q.y; cz += -q.x * rz + q.z * rx; n++; } cz /= n; const top = y1 + 14, mx = (x0 + x1) / 2, T = Math.tan((po ? 62 : 48) * PI / 360) * .92, want = clamp(Math.max((top * .5 + 3) / T, ((x1 - x0) * .5 + (po ? 13 : 18)) / (T * asp)), 104, 250); _u.set(mx * rx - cz * rz, top * .5, mx * rz + cz * rx); if (first) { M.copy(_u); R0 = want; first = 0; /* everything this shot will ever look past steps aside before it begins */ const w0 = Math.min(0, h.side) - .45, w1 = Math.max(0, h.side) + .45; V.path = []; for (let w = w0; w <= w1 + .01; w += .2) V.path.push(V3(M.x + Math.sin(A0 + w) * 225, 15, M.z + Math.cos(A0 + w) * 225)); } else { M.lerp(_u, 1 - Math.exp(-dt * 4)); R0 = damp(R0, h.t > h.S.slam - .4 ? Math.max(want, R0, po ? 0 : 150) : want, want > R0 ? 5 : 2, dt); } // never closer while it is coming down
      let an = A0 + s * (.34 - .14 * h.t) + h.side * smooth(h.S.swing[0] - .3, h.S.swing[1] - .2, h.t); { const k = smooth(h.S.slam - 1.5, h.S.slam - .1, h.t); if (k > 0) an += angDiff(an, A0 + h.side) * k; if (V.an !== undefined && dt > 0) an = V.an + clamp(angDiff(V.an, an), -1.5 * dt, 1.5 * dt); } V.an = an; /* it comes down across the picture, never behind her back */ up = damp(up, h.t > h.S.slam - .2 ? 21 : 13, 2.4, dt); V.p.set(M.x + Math.sin(an) * R0, up, M.z + Math.cos(an) * R0); if (tidy !== Math.round(an * 7)) { tidy = Math.round(an * 7); const v = _a.subVectors(M, V.p).setY(0).normalize(); this.city.tidy(V.p, v, 46); } V.t.copy(M); V.fov = po ? 62 : 48; V.at = M; };
  },
  // the tail comes down after the rest of it
  slap(p, v) { const k = clamp(v / 60, .3, 1.2); this.fx.splash(V3(p.x, 0, p.z), 9 + 10 * k, .8 + .5 * k); if (k > .45) { this.fx.dust(V3(p.x, 3, p.z), 10 * k, 6, 1); this.quake(p, .35 * k, { t: .4 }); this.a.fall(.25 * k); } this.g.water.poke(p.x, p.z, 10, 2.4 * k); this.wreck(V3(p.x, 0, p.z), 9, V3(0, 0, 1), .8, { y0: 0, y1: 16 }); },
  // water pouring off something that has just left it
  pour(p, k = 1) { for (let i = 0; i < 3; i++) this.fx.splash(V3(p.x + rnd(-14, 14), 0, p.z + rnd(-14, 14)), 12, .9 * k); this.g.water.poke(p.x, p.z, 24, 4 * k); },
  crater(q, dir, k) { this.dent(V3(q.x - dir.x * 8, 0, q.z - dir.z * 8), 18, 4.6 * k, { x1: q.x + dir.x * 14, z1: q.z + dir.z * 14, d0: .8, d1: .7, n: 26, v: 1.35, quiet: this.fx.arid(q) }); this.fx.splash(q, 40, 1.9); for (let i = 0; i < (this.fx.arid(q) ? 2 : 6); i++) { const w = i / 6 * TAU; this.fx.splash(V3(q.x + Math.cos(w) * 34, 0, q.z + Math.sin(w) * 34), 18, 1.5); } this.fx.dust(V3(q.x, 5, q.z), 54, 12, 2); this.g.water.poke(q.x, q.z, 40, 9 * k); this.quake(q, 1.8 * k, { t: 1.3 }); { const c = V3().subVectors(q, this.g.cam.position).setY(0).normalize(); this.wreck(V3().copy(q).addScaledVector(c, 13), 37, dir, 1.4, { y0: 0, y1: 34 }); /* what falls, falls behind it as we see it */ } this.shake(.85 * k); this.a.fall(k); this.stop(.09); this.fx.ring(V3(q.x, 3, q.z), Y, 2.6 * k, [.6, .6, .6]); this.on.buzz && this.on.buzz(3); this.g.addShock(V3(q.x, 12, q.z), 240, .024 * k, 1); this.kick(V3(0, -1, 0), 1.2); }
};
