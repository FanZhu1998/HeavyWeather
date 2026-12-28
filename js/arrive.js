// How each monster comes into the fight. Nothing floats up any more: one is already tearing the city down, one digs itself out of the
// ground, one crawls ashore. Every one of them carries its own weight on its hands and feet the whole way.
import * as THREE from 'three';
import { C } from './rig.js';
import { K, THREAT as ROAR } from './moves.js';
import { Earth, MUD } from './earth.js';
import { DUST, SPRAY, MIST, WATER } from './fx.js';
import { V3, clamp, lerp, damp, smooth, sat, ease, noise1, angDiff, TAU } from './util.js';

const HV = .74, rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), both = (x, y, z) => ({ lhx: x, lhy: y, lhz: z, rhx: x, rhy: y, rhz: z }), hold = (p, f = 1.8) => [[.6, 'io', f, p], [99, 'lin', f, p]];
const HAUL = { prx: .16, wrx: .10, crx: .05, hrx: .02, fk: 1, lt: .5, lk: .5, rt: .8, rk: .3, lts: .1, rts: .1, tx: -.1, jw: .3, ...both(.3, .5, .6), lsw: .9, rsw: .9 };
const SWIM = { prx: 1.24, wrx: .05, crx: -.04, hrx: -.92, fk: 1, lt: .16, lk: .3, rt: .26, rk: .2, lts: .1, rts: .1, tx: .05, jw: .02, ...both(.34, -.92, -.12), lsw: .7, rsw: .7 };
Object.assign(K, {
  // belly low, spine level, head up: a body on four limbs
  crawl_cordelia: { keys: hold({ prx: .50, wrx: .10, crx: .02, hrx: -.70, py: -15, pz: -7, tx: -.11, jw: .1, ...both(.3, -.7, .5) }), len: 99, gait: .7 },
  crawl_bertrand: { keys: hold({ prx: .42, wrx: .12, crx: .06, hrx: -.62, py: -16, pz: -5, tx: -.09, jw: .2, ...both(.3, -.7, .5) }), len: 99, gait: .7 },
  // hung by the arms from the edge of a hole
  haul: { keys: [[.01, 'lin', 1.6, { ...HAUL, prx: -.34, crx: -.04 }], [1.75, 'io', 1.5, HAUL], [99, 'lin', 1.5, HAUL]], len: 99, gait: 0 },
  // stretched out along the surface, limbs folded back
  swim: { keys: [[.9, 'lin', 1.6, { ...SWIM, hrx: -.30, prx: 1.32 }], [1.9, 'io', 1.5, { ...SWIM, jw: .3 }], [99, 'lin', 1.5, { ...SWIM, jw: .3 }]], len: 99, gait: 0 },
  // skull first
  ram: { keys: hold({ crx: .30, wrx: .22, prx: .16, hrx: .04, ...both(.14, -.52, .5), py: -8, pz: 4, jw: .15 }, 2.4), len: 99, gait: .9 },
  // both fists through a roof, eyes on whoever is watching
  smash: { keys: [[.85, 'io', 2.2, { crx: -.5, wrx: -.26, hrx: -.1, ...both(.05, .92, .02), lsw: .9, rsw: .9, pz: -6, py: 2, jw: .7 }], [1.05, 'lin', 3, { crx: -.56, wrx: -.28, hrx: -.1, ...both(.05, .97, -.06), lsw: .9, rsw: .9, pz: -7, py: 2.4, jw: .8 }], [1.27, 'in4', 12, { crx: .30, wrx: .22, prx: .10, hrx: -.92, ...both(-.08, -.22, .95), lsw: .8, rsw: .8, pz: 9, py: -9, jw: .95, lwx: -.2, rwx: -.2 }], [1.8, 'lin', 5, { crx: .30, wrx: .22, prx: .10, hrx: -.86, hrz: .10, ...both(-.05, -.26, .92), lsw: .8, rsw: .8, pz: 9, py: -10, jw: .8 }], [2.7, 'io', 1.8, {}]], len: 2.7 },
  toss: { keys: [[.34, 'out3', 4.5, { crx: -.12, wrx: -.06, hrx: -.30, hrz: .26, cry: -.2, lhx: .7, lhy: -.1, lhz: .5, rhx: .62, rhy: -.3, rhz: .4, lsw: 1, rsw: 1, py: -4, jw: .85 }], [1.9, 'io', 1.8, {}]], len: 1.9, gait: .9 },
  // up off the hands, breath in, and let the whole city hear it
  ...Object.fromEntries([['agnes', -.50], ['bertrand', .34], ['cordelia', .40]].map(([id, h]) => ['rear_' + id, { keys: [[.85, 'io', 1.7, { crx: -.16, wrx: -.10, prx: -.03, hrx: h + .42, ...both(.40, -.58, .22), lsw: .9, rsw: .9, py: -2, pz: -7, jw: .3 }], [1.25, 'out3', 4.8, { ...ROAR, hrx: h }], [1.85, 'io', 3.4, { ...ROAR, hrx: h - .05, hry: .15, hrz: -.12, cry: .11, crx: .17, jw: .9 }], [2.5, 'io', 3.2, { ...ROAR, hrx: h, hry: -.13, hrz: .10, cry: -.10, jw: .95 }], [3.3, 'io', 2, {}]], len: 3.3 }]))
});

// ---- hands that carry weight: planted, left behind, lifted, planted again
const X1 = V3(1, 0, 0), Y1 = V3(0, 1, 0), _q = new THREE.Quaternion();
class Paws {
  constructor(a, o = {}) { this.a = a; this.o = { up: 4, ahead: 20, back: 5, out: 4, T: .95, arc: 10, flat: 1.42, ...o }; this.H = {}; a.reach = {}; this.go = 0; this.last = 'R'; for (const [S, s] of [['L', 1], ['R', -1]]) { const h = this.H[S] = { S, s, a: V3(), b: V3(), t: -1, T: 1, w: 0, f: 0, to: 0, on: 0, fix: 0, arc: 9 }; a.reach[S] = { p: V3(), q: new THREE.Quaternion(), w: 0, f: 0, lim: 1.75 }; } }
  gy(p) { return (this.a.gnd ? this.a.gnd(p.x, p.z) : 0) + this.o.up; }
  spot(h, out) { const y = this.a.yaw, s = Math.sin(y), c = Math.cos(y), o = this.o, v = this.a.vel; this.a.wp('up' + h.S, out); out.x += s * o.ahead + c * h.s * o.out + v.x * .3; out.z += c * o.ahead - s * h.s * o.out + v.z * .3; out.y = this.gy(out); return out; }
  // send a hand to a place: p left out, it finds its own
  grab(S, p, T, arc) { const h = this.H[S], R = this.a.reach[S]; h.raw = 0; this.a.wp('ha' + S, h.a); R.p.copy(h.a); h.t = 0; h.T = T || this.o.T; h.arc = arc ?? this.o.arc; h.fix = p ? 1 : 0; if (p) h.b.copy(p); else this.spot(h, h.b); if (!h.to) h.w = 1; h.to = 1; h.on = 0; this.last = S; }
  // straight up, claws spread, nothing under it
  punch(S, p, T) { this.grab(S, p, T, 0); this.H[S].raw = 1; }
  free(S) { for (const q of S ? [S] : ['L', 'R']) { this.H[q].to = 0; this.H[q].on = 0; this.H[q].t = -1; } this.go = 0; }
  set(S, p) { const h = this.H[S]; h.to = h.w = h.f = 1; h.on = 1; h.t = -1; if (p) h.b.copy(p); else this.spot(h, h.b); this.a.reach[S].p.copy(h.b); }
  update(dt) {
    const a = this.a, s = Math.sin(a.yaw), c = Math.cos(a.yaw); let busy = 0, lag = null, worst = -this.o.back; for (const S of ['L', 'R']) {
      const h = this.H[S], R = a.reach[S]; h.w = damp(h.w, h.to, h.to ? 9 : 2.6, dt); h.f = damp(h.f, h.to && !h.raw && (h.on || h.t > .45) ? 1 : 0, 9, dt); if (!h.to && h.w < .004) h.w = 0;
      if (h.t >= 0) { h.t += dt / h.T; const u = Math.min(1, h.t); if (!h.fix && u < .72) this.spot(h, h.b); const k = ease.io(sat(u * 1.04)); R.p.lerpVectors(h.a, h.b, k); R.p.y += Math.sin(Math.PI * Math.pow(u, .82)) * h.arc; if (u >= 1) { h.t = -1; h.on = 1; R.p.copy(h.b); this.hit && !h.raw && this.hit(S, h.b); } else busy = 1; }
      R.w = h.w; R.f = h.f * h.w; _q.setFromAxisAngle(X1, -this.o.flat + (h.t >= 0 ? Math.sin(Math.PI * Math.min(1, h.t)) * .7 : 0)); R.q.setFromAxisAngle(Y1, a.yaw + h.s * .22).multiply(_q);
      if (h.on) { const q = a.wp('up' + S), d = (R.p.x - q.x) * s + (R.p.z - q.z) * c; if (d < worst && (S !== this.last || d < worst - 7)) { worst = d; lag = S; } }
    } if (this.go && !busy && lag && !a.feet.some(f => f.t >= 0 && f.t < .4 && f.s === this.H[lag].s)) this.grab(lag);
  }
}

// ---- what the scenes share
const BODY = ['chest', 'upL', 'upR', 'foL', 'foR', 'haL', 'haR', 'pelvis', 'thL', 'thR', 'head', 'waist', 't1', 't2'];
// running off it: water, or mud
function shed(F, n, k, mud) { const e = F.e.ac, fx = F.fx; for (let i = 0; i < n; i++) { const b = BODY[Math.floor(Math.random() * BODY.length)]; if (!e.B[b]) continue; const p = e.wp(b); p.x += rnd(-7, 7); p.y += rnd(-7, 3); p.z += rnd(-6, 9); if (p.y < 1) continue; if (mud) { fx.streak(p, V3(rnd(-3, 3), rnd(-9, 0), rnd(-3, 4)), { life: rnd(.7, 1.6), w: rnd(.25, .8), len: .02, g: 32, c: MUDS, a: .85 }); if (Math.random() < .25) fx.puffAt(p, V3(rnd(-2, 2), rnd(-6, -1), rnd(-2, 2)), { s0: 1.6, s1: rnd(4, 8) * k, life: rnd(.8, 1.5), a: .42, c: MUD, up: -7, drag: 1, soft: 3 }); } else { fx.streak(p, V3(rnd(-3, 3), rnd(-8, 1), rnd(-3, 5)), { life: rnd(.7, 1.7), w: rnd(.12, .42), len: .055, g: 30, c: WATER, a: .5 }); if (Math.random() < .3 * k) fx.puffAt(p, V3(rnd(-2, 2), rnd(-9, -2), rnd(-1, 4)), { s0: 1.4, s1: rnd(4, 9) * k, life: rnd(.7, 1.3), a: .34, c: SPRAY, up: -12, drag: .8, soft: 3 }); } } }
const MUDS = [.045, .032, .021];
const pick = (x, z) => V3(x, 0, z);
// a slab-handed weight on hard ground
function plant(F, S, p, k = 1, o = {}) { const q = V3(p.x + Math.sin(F.e.ac.yaw) * 5, 0, p.z + Math.cos(F.e.ac.yaw) * 5); if (o.dry) F.fx.dust(q, 9 + 5 * k, 7, 1.1); else F.fx.footfall(q, .7 + .5 * k, 9); F.a.step(clamp(.8 + .4 * k, .5, 1.5), F.pan(q), 0, F.e.id); F.mark(q, .5 + .3 * k, 7); F.quake(q, .45 + .4 * k); F.shake(.14 * k); if (F.earth) F.earth.press(q, 9); }
const tidy = (F, p, d, r) => { F.city.tidy(p, d, r); F.city.dress.away(p, d, r); };
const speak = (F, t, at, N) => { const e = F.e.ac; if (t > at && !N.said) { N.said = 1; F.cry('roar', 1.25, { force: 1, hard: 1, n: 0 }); F.shake(.55); F.quake(e.pos, .8, { t: .6 }); F.g.addShock(e.wp('head'), 170, .016, 1.2); F.on.card && F.on.card(F); } };
// put a body down somewhere, in a pose, with no memory of where it was
function place(a, x, z, yaw, mv, o = {}) { a.pos.set(x, 0, z); a.yaw = a.wantYaw = yaw; a.yawV = 0; a.vel.set(0, 0, 0); a.want.set(0, 0, 0); a.acc.set(0, 0, 0); a.y = o.y || 0; a.down = o.down || 0; a.gnd = o.gnd || null; a.bob = a.bobV = 0; a.dip = 0; a.play(mv); a.act.t = 1; a.act.i = 1; a.keyFrom.set(a.key(mv.keys[0])); a.x.set(a.key(mv.keys[0])); a.v.fill(0); for (const f of a.feet) { a.nominal(f, f.p); f.yaw = yaw + f.s * .16; f.t = -1; f.lift = f.pitch = f.roll = 0; f.g = a.gnd ? a.gnd(f.p.x, f.p.z) : 0; } a.solve(0); }

// ================================================================ Agnes: the city, already coming down
function wreckers(F, N) {
  const a = F.e.ac, fx = F.fx, V0 = a.maxV, T0 = a.stepT, po = () => F.port, foc = V3(), dir = V3(), hp = V3(); let sw = 0, beat = 0;
  const scene = i => {
    N.i = i; if (i === 0) { place(a, 40, -163, -.30, K.ram); a.maxV = 27; a.stepT = .82; a.vel.set(Math.sin(a.yaw) * 24, 0, Math.cos(a.yaw) * 24); F.city.smash(V3(34, 0, -146), 20, V3(-.3, 0, .9), .6, { y0: 0, y1: 70 }); F.city.smash(V3(56, 0, -148), 14, V3(-.3, 0, .9), .6, { y0: 0, y1: 70 }); F.a.fall(.7); }
    if (i === 1) { a.maxV = 16; place(a, -1, -97, -.56, K.ram); a.play(K.smash); N.slam = 0; }
    if (i === 2) { place(a, -9, -85, -.42, K.ram); a.maxV = 15; a.stepT = .9; a.wantYaw = 0; a.play(K.rear_agnes); a.act.t = .1; N.said = 0; }
  };
  const step = (dt, rt) => {
    N.t += dt; const s = Math.sin(a.yaw), c = Math.cos(a.yaw); dir.set(s, 0, c); if (N.i === 0) {
      a.want.set(s * 25, 0, c * 25); a.wantYaw = -.30; sw -= dt; a.wp('head', hp); hp.addScaledVector(dir, 13); if (sw < 0) { sw = .07; for (const q of [1, -1]) { F.city.smash(V3(hp.x + q * 9, 0, hp.z), 11, V3(q * 1.25 + s * .3, .15, .5), 1.25, { y0: 0, y1: 62, force: 1 }); F.city.smash(V3(a.pos.x + s * 18 + q * 12, 0, a.pos.z + c * 18), 15, V3(q, 0, .3), .9, { y0: 0, y1: 62, force: 1 }); } if (hp.z > -112) F.city.smash(V3(hp.x + 1, 0, hp.z + 3), 9, V3(rnd(-1, 1), .5, .6), 1.1, { y0: 0, y1: 62, force: 1 }); }
      beat -= dt; if (beat < 0 && !N.out) { beat = .34; F.quake(V3(hp.x, 0, hp.z), .5, { t: .8 }); F.a.crumble(.7, F.pan(hp)); for (let i = 0; i < 3; i++) fx.puffAt(V3(27 + rnd(-13, 13), rnd(6, 50), -98), V3(rnd(-2, 2), rnd(-3, 2), rnd(4, 12)), { s0: 2, s1: rnd(6, 12), life: rnd(1, 2), a: .5, c: DUST, up: -3 }); }
      if (!N.out && hp.z > -103) { N.out = N.t; a.play(K.toss); F.a.fall(1.5); F.a.glass(1, F.pan(hp)); F.a.open('fro'); F.a.hit(1.7, 2, F.pan(hp)); F.quake(V3(hp.x, 0, hp.z), 1.9, { t: 1.2 }); F.shake(.8); F.g.addShock(hp, 190, .022, 1.1); F.cry('snarl', 1.1, { force: 1, hard: 1 }); fx.dust(V3(20, 8, -99), 30, 16, 1.8); for (let i = 0; i < 26; i++) fx.puffAt(V3(27 + rnd(-13, 13), rnd(2, 52), -98), V3(rnd(-16, 10), rnd(-2, 14), rnd(18, 52)), { s0: rnd(3, 6), s1: rnd(12, 24), life: rnd(1, 2.3), a: .6, c: DUST, drag: 1.5, up: -5, soft: 5 }); for (let i = 0; i < 70; i++) fx.streak(V3(27 + rnd(-13, 13), rnd(4, 54), -97), V3(rnd(-24, 12), rnd(-4, 26), rnd(16, 62)), { life: rnd(.8, 2), w: rnd(.12, .5), len: .02, g: 26, c: i % 3 ? DARK : GLASS, a: i % 3 ? .8 : .25 }); F.city.fires.push({ x: 24, y: 4, z: -101, t: 0, life: 40, s: 1.4, ph: 1 }, { x: 36, y: 5, z: -112, t: 0, life: 40, s: 1.2, ph: 4 }); }
      if (N.out) { F.w.shed && Math.random() < dt * 14 && fx.chunkDust(a.wp(Math.random() < .5 ? 'chest' : 'upL').add(V3(rnd(-8, 8), rnd(4, 14), rnd(-6, 6))), 6); }
    } else if (N.i === 1) { a.want.set(s * 6, 0, c * 6); if (a.act && a.act.t > 1.02 && !N.lunge) { N.lunge = 1; a.lunge(15); } if (a.act && a.act.t > 1.22 && !N.slam) { N.slam = 1; const q = V3(a.pos.x + s * 41, 0, a.pos.z + c * 41); F.wreck(q, 21, V3(s * .6, 0, c * .6), 1.5, { y0: 0, y1: 40, force: 1 }); F.a.open('fro'); F.a.hit(2, 2, 0); F.a.fall(1.4); F.a.glass(.9, 0); F.quake(q, 2, { t: 1.3 }); F.shake(.9); F.g.addShock(q.clone().setY(9), 180, .022, 1.1); fx.dust(q.clone().setY(3), 24, 10, 1.9); for (let i = 0; i < 60; i++) fx.streak(q.clone().add(V3(rnd(-10, 10), rnd(1, 13), rnd(-9, 9))), V3(rnd(-34, 34), rnd(8, 44), rnd(-10, 44)), { life: rnd(.8, 2), w: rnd(.15, .6), len: .02, g: 27, c: i % 4 ? DARK : GLASS, a: i % 4 ? .8 : .25 }); F.city.fires.push({ x: q.x, y: 3, z: q.z, t: 0, life: 40, s: 1.3, ph: 2 }); } }
    else { const D = V3(0, 0, -72).sub(a.pos).setY(0), L = D.length(); a.want.copy(D).multiplyScalar(L > 1 ? Math.min(11, L * 1.4) / L : 0); a.wantYaw = 0; if (Math.random() < dt * 16) fx.chunkDust(a.wp(['upL', 'upR', 'chest', 'head'][Math.floor(rnd(0, 4))]).add(V3(rnd(-7, 7), rnd(2, 10), rnd(-5, 5))), rnd(3, 7)); speak(F, N.s2 = (N.s2 || 0) + rt, 1.42, N); }
  };
  const S = [
    { d: 2.75, f: (t, c) => { if (N.i !== 0) scene(0); const k = t / 2.75, g = N.out ? sat((N.t - N.out) / .9) : 0; c.p.set(lerp(-15, -11, k), lerp(3.6, 5.2, k), lerp(-52, -46, k)); c.t.set(lerp(23, lerp(16, 8, k), g), lerp(po() ? 25 : 20, 36, g), -100); c.fov = po() ? 80 : 60; c.dof = .3; c.part = 40; c.f = foc.set(-10, 0, -60); if (!N.tidy) { N.tidy = 1; tidy(F, c.p, V3(.6, 0, -.8), 60); } } },
    { d: 2.45, f: (t, c) => { if (N.i !== 1) { scene(1); tidy(F, V3(-62, 5, -4), V3(.55, 0, -.83), 70); } const k = ease.io(sat(t / 2.45)); if (po()) c.p.set(lerp(-61, -57, k), lerp(4.6, 6.4, k), lerp(-5, -8, k)); else c.p.set(lerp(-53, -50, k), lerp(4.4, 6.4, k), lerp(-19, -15, k)); c.t.set(lerp(-16, -21, k), lerp(po() ? 40 : 38, po() ? 24 : 22, smooth(.45, .72, t / 2.45)), -74); c.fov = po() ? 70 : 56; c.dof = .3; c.part = 40; c.f = foc.set(-52, 0, -20); } },
    { d: 3.7, f: (t, c) => { if (N.i !== 2) { scene(2); tidy(F, V3(9, 9, 30), V3(0, 0, -1), 60); } const k = ease.io(sat(t / 4)); c.p.set(lerp(13, 7, k), lerp(8, 24, k), lerp(26, 33, k)); c.t.set(lerp(-6, 0, k), lerp(30, 47, smooth(.12, .5, t / 4)), -72); c.fov = po() ? 71 : 51; c.f = foc.copy(a.pos); } }
  ];
  return { S, step, done() { a.maxV = V0; a.stepT = T0; } };
}
const DARK = [.05, .047, .043], GLASS = [.5, .58, .62];

// ================================================================ Bertrand: up through the street
function digger(F, N) {
  const a = F.e.ac, fx = F.fx, M = V3(0, 0, -108), E = F.earth = F.w.earth = new Earth(F.g, fx, M, 5), P = N.P = new Paws(a, { up: 3.4, ahead: 21, back: 3, out: 3, T: .8, arc: 11, flat: 1.25 }), u = F.e.fig.u, po = () => F.port, foc = V3(), V0 = a.maxV, T0 = a.stepT;
  P.hit = (S, p) => { plant(F, S, p, N.i < 2 ? 1.5 : 1, { dry: p.y > 5 }); fx.dust(V3(p.x, p.y, p.z), 12, 8, 1.2); E.burst(V3(p.x, p.y, p.z), V3(0, 0, .8), 8, 15); if (N.i < 2) { F.a.fall(.9); F.a.crack(1); F.shake(.35); } };
  const pit = (x, z) => { const q = Math.hypot(x - M.x, z - M.z); return q < 14 ? lerp(-17, E.height(x, z), smooth(8, 14.5, q)) : E.height(x, z); };
  if (u.uMud) u.uMud.value = 1;
  const scene = i => { N.i = i;
    if (i === 0) { place(a, M.x - 6, M.z - 12, 0, K.haul, { y: -112, down: 1 }); a.act.i = 0; a.act.t = -3; }
    if (i === 1) { place(a, M.x, M.z - 17, 0, K.haul, { y: -78, down: 1 }); a.act.i = 0; a.act.t = 0; E.raise(1); P.set('L', V3(16, pit(16, -93) + 3.4, -93)); N.h2 = 0; }
    if (i === 2) { place(a, M.x, M.z - 5, 0, K.crawl_bertrand, { gnd: pit }); a.maxV = 17; a.stepT = .82; a.vel.z = 9; P.go = 1; P.set('L', V3(18, 5, -84)); P.set('R', V3(-17, 6, -92)); P.update(1e-4); a.solve(0); N.up = 0; N.said = 0; } };
  const step = (dt, rt) => {
    N.t += dt; E.update(dt); P.update(dt); if (u.uMud) u.uMud.value = lerp(1, .55, sat(N.t / 9));
    if (N.i === 0) { const t = N.q += rt; if (t < 1.35) { E.raise(.16 + .56 * Math.pow(sat(t / 1.3), 1.5)); E.boil = .5 + t; if (Math.random() < dt * 26) E.smoke(.25 + t * .45, 1); N.b = (N.b || 0) - dt; if (N.b < 0) { N.b = .22; F.quake(M, .5 + t * .5, { t: .9 }); F.a.crumble(.5 + .4 * t, 0); F.a.groan(.8); } }
      F.lure = 1; a.y = t < 1.1 ? -112 : Math.min(-74, a.y + 190 * dt); if (t > 1.2 && !N.break) { N.break = 1; P.punch('L', V3(8, 27, M.z + 6), .26); E.raise(.9); F.w.land.scar(M.x, M.z, 52, .9); E.boil = 2; F.a.fall(1.5); F.a.open('fro'); F.a.hit(1.8, 2, 0); F.quake(M, 2, { t: 1.4 }); F.shake(.9); E.burst(V3(M.x, 5, M.z), V3(0, 0, .5), 34, 30, 18); fx.dust(V3(M.x, 5, M.z - 4), 24, 9, 1.7); for (let i = 0; i < 16; i++) fx.puffAt(V3(M.x + rnd(-9, 9), 3, M.z + rnd(-9, 9)), V3(rnd(-14, 14), rnd(16, 46), rnd(-10, 16)), { s0: 4, s1: rnd(12, 22), life: rnd(1, 2), a: .62, c: i % 2 ? MUD : DUST, up: -16, drag: 1.1, soft: 5 }); F.wreck(V3(30, 0, -112), 15, V3(.5, 0, 0), .8, { y0: 0, y1: 40 }); F.city.fires.push({ x: 27, y: 3, z: -110, t: 0, life: 30, s: .8, ph: 3 }); }
      if (N.break && t > 1.74 && !N.h1) { N.h1 = 1; P.grab('L', V3(16, pit(16, -93) + 3.4, -93), .36, 5); } if (N.break && Math.random() < dt * 14) E.smoke(.8, 1); }
    else if (N.i === 1) { const t = N.q += rt; F.lure = 1 - smooth(1, 2.4, t); a.y = lerp(-78, -24, ease.io(sat(t / 2.35))); a.pos.z = lerp(M.z - 17, M.z - 11, sat(t / 2.4)); if (t > .22 && !N.h2) { N.h2 = 1; P.grab('R', V3(-16, pit(-16, -93) + 3.4, -93), .46, 16); } if (Math.random() < dt * 16) E.smoke(.6, 1); shed(F, 3, 1, 1); if (t > .9 && !N.sn) { N.sn = 1; F.cry('snarl', 1, { force: 1, hard: 1 }); } if (Math.random() < dt * 5) E.burst(V3(M.x + rnd(-8, 8), 6, M.z + rnd(-4, 9)), V3(0, 0, .6), 3, 13); }
    else { const t = N.q += rt, D = -72 - a.pos.z; F.lure = 0; a.want.set(0, 0, N.up ? clamp(D * 1.3, 0, 13) : 16); if (!N.up && a.pos.z > -90) { N.up = 1; N.q2 = 0; P.free(); a.play(K.rear_bertrand); a.gnd = pit; } if (N.up) { N.q2 += rt; speak(F, N.q2, 1.55, N); } if (Math.random() < dt * 26) shed(F, 2, 1, 1); if (t < 1.2 && Math.random() < dt * 20) E.smoke(.5, 1); }
  };
  const S = [
    { d: 2.5, f: (t, c) => { if (N.i !== 0) { N.q = 0; scene(0); tidy(F, V3(9, 4, -52), V3(0, 0, -1), 70); } const k = t / 2.5; c.p.set(lerp(11, 9, k), lerp(3.4, 4.4, k), lerp(-54, -50, k)); c.t.set(lerp(1, 7, k), lerp(5, 21, smooth(.40, .64, k)), M.z); c.fov = po() ? 76 : 56; c.dof = .3; c.f = foc.set(4, 0, -66); } },
    { d: 2.6, f: (t, c) => { if (N.i !== 1) { N.q = 0; scene(1); tidy(F, V3(12, 6, -32), V3(-.12, 0, -1), 70); } const k = ease.io(sat(t / 2.6)); c.p.set(lerp(12, 7, k), lerp(7, 5.4, k), lerp(-34, -40, k)); c.t.set(lerp(1, 0, k), lerp(9, 27, k), -100); c.fov = po() ? 74 : 54; c.dof = .3; c.f = foc.set(8, 0, -48); } },
    { d: 4.7, f: (t, c) => { if (N.i !== 2) { N.q = 0; scene(2); tidy(F, V3(9, 9, 30), V3(0, 0, -1), 60); } const k = ease.io(sat(t / 5.2)), j = smooth(.22, .62, t / 5.2); c.p.set(lerp(14, 7, k), lerp(6, 30, k), lerp(4, 34, k)); c.t.set(0, lerp(19, 50, j), lerp(-86, -72, j)); c.fov = po() ? 71 : 51; c.f = foc.copy(a.pos).setZ(Math.max(a.pos.z, -84)); } }
  ];
  return { S, step, done() { a.maxV = V0; a.stepT = T0; E.settle(); a.gnd = null; }, after(dt) { E.update(dt); if (u.uMud && u.uMud.value > .16) u.uMud.value -= dt * .02; } };
}

// ================================================================ Cordelia: out of the sea
function wader(F, N) {
  const a = F.e.ac, fx = F.fx, W = F.g.water, H = F.w.shore, Z = H ? H.z : -100, P = N.P = new Paws(a, { up: 4.6, ahead: 22, back: 4, out: 4, T: .95, arc: 12, flat: 1.4 }), po = () => F.port, foc = V3(), V0 = a.maxV, T0 = a.stepT;
  const bed = (x, z) => z > Z + 2 ? 0 : z > Z - 5 ? lerp(-12, 0, smooth(Z - 5, Z + 2, z)) : lerp(-12, -62, sat((Z - 5 - z) / 120));
  P.hit = (S, p) => { plant(F, S, p, N.i === 1 ? 1.5 : 1); if (N.i === 1) { F.dent(V3(p.x, 0, Math.max(-95, p.z + 3)), 12, 2.7, { n: 7, v: 1.1 }); H && H.breach(p.x); F.a.fall(1.1); F.a.crack(1); F.a.splash(1.6); F.shake(.5); F.quake(p, 1.5, { t: 1.2 }); F.g.addShock(V3(p.x, 5, p.z), 120, .016, .9); fx.dust(V3(p.x, 3, p.z), 16, 9, 1.3); fx.splash(V3(p.x, 0, p.z - 5), 17, 2); F.w.shed(V3(p.x, 3, p.z), V3(0, .2, .3), 7, '#a7a294', .5); W.poke(p.x, p.z + 8, 20, 7); } };
  const scene = i => { N.i = i;
    if (i === 0) place(a, -7, -250, 0, K.swim, { y: -60, down: 1 });
    if (i === 1) { place(a, 0, -139, 0, K.crawl_cordelia, { gnd: bed }); a.y = -14; a.maxV = 15; a.stepT = 1; N.h1 = N.h2 = 0; }
    if (i === 2) { place(a, 0, -121, 0, K.crawl_cordelia, { gnd: bed }); a.maxV = 17; a.stepT = .92; a.vel.z = 9; P.go = 1; P.set('L', V3(22, 4.6, -97)); P.set('R', V3(-21, 4.6, -86)); P.update(1e-4); a.solve(0); N.up = 0; N.said = 0; H && H.breach(0, 1); } };
  const step = (dt, rt) => {
    N.t += dt; P.update(dt); const q = N.q += rt, z = a.pos.z;
    if (N.i === 0) { const sp = 29; a.pos.z += sp * rt; a.y = -61 + Math.sin(q * 2.2) * 1.6 + 6 * smooth(.5, 2, q); N.sw = Math.sin(q * 3); const hd = a.wp('head'), ch = a.wp('chest'); W.poke(hd.x, hd.z + 8, 13, -2.6); W.poke(ch.x, ch.z - 14, 20, 1.5); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const o = rnd(0, 44); fx.puffAt(V3(hd.x + s * (7 + o * .42), .6, hd.z + 8 - o), V3(s * rnd(7, 15), rnd(3, 11), rnd(4, 16)), { s0: 2, s1: rnd(7, 13), life: rnd(.7, 1.4), a: .5, c: SPRAY, up: -14, drag: .8, soft: 3 }); } fx.puffAt(V3(hd.x + rnd(-6, 6), 1, hd.z + 12), V3(rnd(-6, 6), rnd(8, 17), rnd(8, 18)), { s0: 2.5, s1: rnd(8, 14), life: rnd(.7, 1.3), a: .55, c: SPRAY, up: -18, drag: .7, soft: 3 }); if (Math.random() < .6) shed(F, 2, .8); if (H) H.swell(hd.x, hd.z, dt * 5, 74); if (Math.random() < rt * 3) F.a.splash(1.1); }
    else if (N.i === 1) { a.want.set(0, 0, 7); a.y = 0; if (q > .1 && !N.h1) { N.h1 = 1; F.a.plunge(.5); P.grab('L', V3(17, 5, Z + 5), .5, 26); W.poke(16, Z - 12, 20, -6); fx.splash(V3(16, 0, Z - 12), 18, 2.2); if (H) H.swell(14, Z - 20, 1.6, 90); } if (q > .98 && !N.h2) { N.h2 = 1; P.grab('R', V3(-16, 5, Z + 11), .55, 24); fx.splash(V3(-16, 0, Z - 9), 16, 2); } shed(F, 7, 1.3); if (Math.random() < .5) { const s = rnd(-1, 1); fx.splash(V3(s * 26, 0, z + rnd(6, 26)), 8, 1.1); W.poke(s * 22, z + rnd(6, 24), 10, rnd(-2, 2)); } if (q > 1.2 && !N.sn) { N.sn = 1; F.cry('snarl', .95, { force: 1, hard: 1 }); } F.shake(.012); }
    else { const D = -72 - z; a.want.set(0, 0, N.up ? clamp(D * 1.2, 0, 12) : 16); if (!N.up && z > -91) { N.up = 1; N.q2 = 0; P.free(); a.play(K.rear_cordelia); } if (N.up) { N.q2 += rt; speak(F, N.q2, 1.55, N); } shed(F, N.up ? 4 : 7, 1.2 - .5 * sat(q / 5)); if (Math.random() < .3 && z < -84) { fx.splash(V3(rnd(-20, 20), 0, Z - rnd(2, 12)), 9, 1.2); } }
  };
  const S = [
    { d: 2.5, f: (t, c) => { if (N.i !== 0) { N.q = 0; scene(0); } const k = t / 2.5; c.p.set(lerp(19, 15, k), lerp(4.2, 6.4, k), lerp(-122, -118, k) + (po() ? 9 : 0)); if (po()) { a.wp('head', c.t); c.t.x += 5; c.t.y = lerp(10, 17, k); c.t.z += 6; } else c.t.set(lerp(-4, -5, k), lerp(9, 12, k), -200); c.fov = lerp(po() ? 54 : 40, po() ? 64 : 47, k); c.dof = .25; c.f = foc.set(8, 0, -132); } },
    { d: 2.6, f: (t, c) => { if (N.i !== 1) { N.q = 0; scene(1); tidy(F, V3(36, 5, -52), V3(-.6, 0, -.8), 60); } const k = ease.io(sat(t / 2.6)); c.p.set(lerp(39, 34, k), lerp(4.8, 6, k), lerp(-55, -50, k)); c.t.set(lerp(9, 2, k) - (po() ? 7 : 0), lerp(10, po() ? 28 : 33, k), lerp(-102, -106, k)); c.fov = po() ? 77 : 55; c.dof = .3; c.f = foc.set(28, 0, -66); } },
    { d: 5.1, f: (t, c) => { if (N.i !== 2) { N.q = 0; scene(2); tidy(F, V3(9, 9, 30), V3(0, 0, -1), 60); } const k = ease.io(sat(t / 5.6)), j = smooth(.24, .66, t / 5.6); c.p.set(lerp(16, 7, k), lerp(6, 35, k), lerp(8, 38, k)); c.t.set(0, lerp(24, 55, j), lerp(-92, -72, j)); c.fov = po() ? 73 : 53; c.f = foc.copy(a.pos).setZ(Math.max(z0(a), -88)); } }
  ];
  return { S, step, done() { a.maxV = V0; a.stepT = T0; a.gnd = null; H && H.fell(); }, over(t) { if (N.i === 0) { const s = Math.sin(N.q * 3); t[C.pry] += s * .10; t[C.cry] += Math.sin(N.q * 3 - .9) * .10; t[C.ty] += Math.sin(N.q * 3 - 1.8) * .34; } } };
}
const z0 = a => a.pos.z;

const eye = V3();
// a cut: wherever she has been put down, whatever was standing there has already given way
const cutIn = F => { F.sB.place(); for (const p of F.sB.P) p.o = null; F.city.plough(F.sB.P, 1 / 60, .5); F.city.flush(); if (F.ph) F.ph.jump(); };
export function arrival(F) { const N = F.arr = { t: 0, q: 0, i: -1 }, q = { agnes: wreckers, bertrand: digger, cordelia: wader }[F.e.id](F, N); for (const s of q.S) { const f = s.f; s.f = (t, c) => { const i = N.i; f(t, c); if (N.i !== i) cutIn(F); }; } N.S = q.S; N.after = q.after; N.over = q.over; N.step = (dt, rt) => { if (N.i < 0 || N.end) return; const a = F.e.ac; a.look = F.p.ac.wp('head', eye); a.lookW = damp(a.lookW, a.act && a.act.mv === K['rear_' + F.e.id] ? 1 : 0, 2.6, dt); q.step(dt * HV, rt); }; F.e.ac.lookW = 0; N.finish = () => { if (N.end) return; N.end = 1; F.e.ac.lookW = 1; q.done(); }; return N; }
