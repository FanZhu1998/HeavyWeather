// The moment after. Nobody tells them to do it: each machine has her own way of saying that it is over.
// One holds a fist up to the storm, and the storm answers. One puts her knuckles together hard enough to be heard across the bay.
// One goes down on a knee and leaves her fist in the street. Knuckles meet knuckles and steel meets asphalt exactly, because those hands are
// placed after everything else about her has been, and the heavy moments keep their own time: the lens and the picture only follow.
import * as THREE from 'three';
import { V3, clamp, lerp, damp, smooth, sat, ease, TAU } from './util.js';
import { C } from './rig.js';
import { R } from './moves.js';
import { tr } from './grapple.js';
import { low } from './solid.js';
import { SPARK, STEAM, WATER } from './fx.js';

const PI = Math.PI, UP = V3(0, 1, 0), rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), _a = V3(), _b = V3(), _c = V3(), _x = V3(), _y = V3(), _z = V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const both = (x, y, z) => ({ lhx: x, lhy: y, lhz: z, rhx: x, rhy: y, rhz: z });

// ---- the three of them. Same grammar as any other move: gather, commit, land, carry through; and then, this once, she stays there
{
  const load = { cry: -.52, wry: -.20, pry: -.06, crx: .20, wrx: .13, prx: .06, py: -8, hrx: .10, hry: .36, rhx: .30, rhy: -.60, rhz: .12, rsw: .5, lhx: -.08, lhy: .02, lhz: .74, lsw: .5 };
  const fist = { cry: .16, wry: .06, crx: -.15, wrx: -.07, prx: -.02, crz: -.12, wrz: -.06, py: -3, hrx: -.10, hry: -.08, rhx: .10, rhy: .97, rhz: .20, rsw: 1, lhx: .42, lhy: -.76, lhz: .18, lsw: .5 };
  R.proud = { keys: [[.35, 'io', 2.4, {}], [1.12, 'io', 2.7, load], [1.36, 'lin', 2.7, { ...load, cry: -.60, wry: -.24, py: -10.5, crx: .25, rhy: -.64, rhz: .02 }], [1.86, 'in2', 8, { ...fist, py: 1, crx: -.24, wrx: -.12, crz: -.16, cry: .26 }], [2.1, 'lin', 6, { ...fist, py: .6, crx: -.22, wrx: -.11, crz: -.15, cry: .24 }], [3.2, 'io', 2.2, fist], [999, 'lin', 2, fist]], len: 999, gait: 0 };
  const wide = { cry: 0, hry: 0, ...both(.80, .16, .30), lsw: 1, rsw: 1, crx: -.26, wrx: -.14, prx: -.02, py: -3, hrx: -.06 }, meet = { cry: 0, hry: 0, ...both(-.26, -.06, .80), lsw: 1, rsw: 1, crx: .15, wrx: .11, prx: .08, py: -6, hrx: -.10 }, stand = { ...meet, crx: .03, wrx: .02, prx: .03, py: -3, hrx: -.10 };
  R.clap = { keys: [[.3, 'io', 2.4, {}], [.98, 'io', 2.8, wide], [1.12, 'lin', 3, { ...wide, crx: -.29 }], [1.4, 'in3', 11, meet], [1.48, 'lin', 8, meet], [1.72, 'out2', 4, { ...meet, ...both(.12, -.02, .84), crx: .04, py: -5 }], [2.34, 'io', 2.8, { ...wide, ...both(.76, .26, .10), crx: -.33, wrx: -.18, py: -6, hrx: .02 }], [2.52, 'lin', 3, { ...wide, ...both(.76, .28, .06), crx: -.35, wrx: -.19, py: -6.6, hrx: .02 }], [2.8, 'in4', 13, { ...meet, crx: .20, wrx: .14, prx: .10, py: -8 }], [3.25, 'lin', 5, { ...meet, crx: .20, wrx: .15, prx: .10, py: -8.6 }], [4.4, 'io', 2, stand], [999, 'lin', 2, stand]], len: 999, gait: 0 };
  const high = { cry: .22, wry: .08, crx: -.26, wrx: -.12, prx: -.04, crz: .06, py: 0, hrx: -.10, hry: -.1, lhx: .22, lhy: .95, lhz: .12, lsw: .9, rhx: .84, rhy: -.22, rhz: .26, rsw: .95 };
  const knelt = { cry: 0, wry: 0, prx: .32, wrx: .34, crx: .36, crz: -.17, wrz: -.07, py: -10.4, lhx: .1, lhy: -.8, lhz: .4, lsw: .8 };
  R.kneel = { keys: [[.3, 'io', 2.4, {}], [1.06, 'io', 2.6, high], [1.3, 'lin', 2.6, { ...high, crx: -.30, lhz: .04 }], [1.95, 'in2', 9, { ...knelt, py: -11, hrx: .16, hry: 0, rhx: .84, rhy: .10, rhz: -.30, rsw: .9 }], [2.2, 'lin', 6, { ...knelt, py: -11, crx: .40, hrx: .22, hry: 0, rhx: .86, rhy: .06, rhz: -.34, rsw: .9 }], [2.95, 'lin', 3, { ...knelt, crx: .39, hrx: .20, hry: 0, rhx: .86, rhy: .08, rhz: -.34, rsw: .9 }], [3.8, 'io', 2.2, { ...knelt, hrx: -.62, hry: 0, rhx: .80, rhy: .46, rhz: -.36, rsw: .9 }], [999, 'lin', 2, { ...knelt, hrx: -.62, hry: 0, rhx: .80, rhy: .46, rhz: -.36, rsw: .9 }]], len: 999, gait: 0 };
}

// lightning looking for a way down through her
const crawl = (h, f, k) => { const a = h.a, P = [a.fig.at('fistR'), a.wp('haR'), a.wp('foR'), a.wp('upR'), a.fig.at('towerR')], i = Math.floor(Math.random() * 4), o = () => V3(rnd(-5, 5), rnd(-3, 3), rnd(-5, 5)); f.fx.strike(P[i].add(o()), P[i + 1].add(o()), { w: .5 + .4 * k, life: .12, branch: 0, amp: .2, i: .9 }); };
const ringOf = (f, p, r, n, k) => { for (let i = 0; i < n; i++) { const w = i / n * TAU + rnd(-.2, .2); f.fx.splash(V3(p.x + Math.cos(w) * r, 0, p.z + Math.sin(w) * r), 12, k); } };
// the street takes it: a crown of water stood on end, lumps of road going up through it, and very little smoke, so that the fist can be seen
const pound = (f, q) => {
  const fx = f.fx; for (let i = 0; i < 120; i++) { const w = rnd(0, TAU), s = rnd(4, 27), c = Math.cos(w), z = Math.sin(w); fx.streak(V3(q.x + c * 6.5, .6, q.z + z * 6.5), V3(c * s, rnd(14, 46) * (1 - s / 44), z * s), { life: rnd(.8, 2.1), w: rnd(.12, .34), len: .045, g: 22, c: WATER, a: .55 }); }
  fx.splash(q, 11, .8); fx.ring(V3(q.x, 2.5, q.z), UP, 2.5, [.6, .6, .6]); fx.flash(V3(q.x, 4, q.z), 22, [1, .8, .5], 5, .1); fx.sparks(V3(q.x, 2, q.z), 34, 40, SPARK, UP, .2); f.w.shed(V3(q.x, 2, q.z), UP, 14, '#3c3f42', .5); f.g.water.poke(q.x, q.z, 30, 9);
  f.quake(q, 1.75, { t: 1.3 }); f.shake(.8); f.a.fall(1); f.a.hit(2.3, 1, 0); f.stop(.07); f.kick(V3(0, -1, 0), 1.2); f.g.addShock(V3(q.x, 8, q.z), 200, .022, .9); f.g.punch = .24; f.g.aberr = .012; f.on.buzz && f.on.buzz(3);
};
const cheer = (f, s) => f.later(s, () => { f.a.horn(f.p.id); f.a.music('won'); });

export const WINS = {
  // ---- the lightship: a fist, held up where everyone can see it, and lightning comes down to meet it
  halcyon: {
    mv: 'proud', turn: 1.16, span: 36, room: [28, 40, 0], from: 1.80, last: 4.3, feet: [[10.5, 3], [-10.5, -4]], crop: 30, az: [.44, .42], fov: [50, 60], y: 8,
    start: h => { h.f.p.wSpin = .75; },
    // the head goes down to what is lying there, up after the fist, and in the end straight ahead
    eye(h, t, o) { h.f.e.ac.wp('head', o); const k = smooth(1.3, 1.75, t), q = smooth(3.0, 4.2, t); if (k > 0) o.lerp(h.a.wp('haR', _b).add(_c.set(0, 24, 0)), k); if (q > 0) o.lerp(h.out(10, 74, 160, _b), q); },
    each(h, t, dt, f) {
      const p = f.p, rk = p.fig.rack, u = p.fig.u, fx = f.fx; if (t > 1.0 && t < 1.9) { rk.run(1); if (t > 1.3) f.elbowFire(smooth(1.3, 1.42, t) * (1 - smooth(1.7, 1.86, t)) * 1.1, rk.blast(h.bk || (h.bk = V3()))); } else if (t > 2.2) rk.run(0); if (t > 1.86) { rk.jet.burn = 0; f.a.burn(0); }
      // what the bolt left in her takes a while to go
      const c = h.lit ? Math.exp(-(t - h.lit) * 1.5) : 0; u.uCharge.value = h.lit ? .22 + 1.25 * c + .06 * Math.sin(f.clock * 7) : smooth(1.0, 1.8, t) * .3; h.lamp = h.lit ? 1.35 + 1.5 * c : 1; p.wSpin = h.lit ? 1.1 + 5 * c : .75;
      if (h.lit) { const w = a => a.fig.at('fistR', _a), q = w(h.a); fx.shine(q.x, q.y, q.z, 8 + 9 * c, [.6, .82, 1.3], .45 + .7 * c, 1); if (Math.random() < dt * (3 + 34 * c)) crawl(h, f, c); if (Math.random() < dt * .5) { crawl(h, f, .6); f.a.zap(.35); } if (Math.random() < .3 * fx.tk) fx.steam(h.a.wp(Math.random() < .5 ? 'foR' : 'upR'), V3(rnd(-1, 1), .6, rnd(-1, 1)), 1, 1); }
    },
    events: [
      [.02, (h, f) => { f.a.servo(.8, 0); }],
      [.42, (h, f) => { h.foot(1, 15, 3, .34, .46, 5); f.a.servo(1, 0); }],
      [.86, (h, f) => { h.foot(-1, -15, -1, -.34, .44, 5); f.a.groan(.8); }],
      [1.36, (h, f) => { f.a.jet(1.3); f.a.whoosh(1.7); f.a.servo(1.2, 0); for (let i = 0; i < 6; i++) f.fx.steam(h.a.wp('foR'), V3(rnd(-1, 1), rnd(-.6, .4), rnd(-1, 1)), 1.4, 1); }],
      // it stops dead. The water on it does not
      [1.86, (h, f) => { const q = h.a.fig.at('fistR'); f.a.clank(1.3); f.a.hit(.8, 1, 0); f.shake(.3); f.quake(h.a.pos, .7, { t: .6 }); f.g.water.poke(h.a.pos.x, h.a.pos.z, 26, 4); for (let i = 0; i < 46; i++) { const p = q.clone().lerp(h.a.wp('foR'), Math.random()); f.fx.streak(p, V3(rnd(-11, 11), rnd(16, 40), rnd(-11, 11)), { life: rnd(.7, 1.5), w: rnd(.1, .24), len: .045, g: 24, c: WATER, a: .5 }); } }],
      [1.98, (h, f) => { const q = () => h.a.fig.at('fistR'); f.a.brace(.7, .1); h.lit = h.t; h.color = 1; f.bullet(.09, .8, { in: .03, out: .75, over: 1, must: 1 }); f.bolt(q(), 1.55); f.a.zap(1.2); f.g.addShock(q(), 200, .022, .9); f.g.punch = .2; f.quake(h.a.pos, 1.2, { t: .8 }); f.on.buzz && f.on.buzz(3); f.later(.15, () => f.bolt(q(), 1.1, 0)); f.later(.40, () => f.bolt(q(), 1.7)); cheer(f, 1.35); }]
    ],
    // low on the side the fist is on; up with it as it goes; round in front of her while everything stands still; and then away until there is room for the sky
    lens(h, c, t, po) { const u = ease.io(sat((t + .05) / .9)), k = smooth(1.4, 4.0, t), R0 = po ? 104 : 78, z = lerp(-.46, -.22, u) + .62 * ease.io(sat((t - .72) / 1.7)); h.out(Math.sin(z) * R0, lerp(9, 7, u), Math.cos(z) * R0, c.p); h.out(lerp(-8, -5, u), lerp(po ? 44 : 40, po ? 74 : 71, u), 0, c.t); c.fov = po ? 62 : 54; return k; }
  },
  // ---- the icebreaker: knuckles. Once to hear it, once so that everybody else does
  bessemer: {
    mv: 'clap', turn: .96, span: 38, room: [30, 60, 0], from: 2.12, last: 4.4, feet: [[12, 3], [-12, -4]], crop: 14, az: [-.16, -.12], fov: [48, 58], y: 9,
    eye(h, t, o) { h.f.e.ac.wp('head', o).lerp(h.out(0, lerp(62, 50, smooth(2.6, 2.9, t)), 170, _b), smooth(.6, 1.3, t)); },
    hands(h, t) { h.knuckles(Math.max(ease.in2(sat((t - 1.13) / .265)) * (1 - smooth(1.47, 1.68, t)), ease.in2(sat((t - 2.5) / .295))), lerp(5.5, 8.5, smooth(3.2, 4.4, t)) + .14 * Math.sin(t * 21) * smooth(2.9, 3.1, t) * (1 - smooth(3.4, 4.6, t)), 25.6, .62); },
    each(h, t, dt, f) {
      const p = f.p, u = p.fig.u, fx = f.fx, c = p.fig.at('core'), n = p.fig.dir('core', V3(0, 0, 1)), hot = t < 2.8 ? smooth(1.9, 2.7, t) : Math.exp(-(t - 2.8) * .8); u.uCharge.value = (t < 2.8 ? .14 * smooth(.4, 1.2, t) : .16) + .55 * hot; h.lamp = 1; p.ramOut = -smooth(.3, .9, t); // the ram is drawn back out of the way
      if (t > 1.9) fx.shine(c.x + n.x * 2, c.y, c.z + n.z * 2, 16 + 8 * hot, [1, .44, .12], .3 + .35 * hot); if (h.lit && t < h.lit + .42 && Math.random() < .7) fx.flame(c.clone().addScaledVector(n, 5), n.clone().add(V3(rnd(-.8, .8), rnd(-.9, .1), rnd(-.8, .8))).normalize(), .85);
      const s = h.lit ? .5 + .8 * Math.exp(-(t - h.lit) * .7) : .25 + hot * .5; for (const q of ['stackL', 'stackR']) if (Math.random() < dt * 26 * s) fx.smoke(p.fig.at(q), .6 + .5 * s, hot > .25 ? { e: [2.2 * hot, .8 * hot, .14 * hot] } : {});
      if (h.lit && Math.random() < dt * 16 * Math.exp(-(t - h.lit) * .9)) fx.sparks(h.touch, 3, 20, SPARK, UP, .14);
    },
    events: [
      [.02, (h, f) => { f.a.servo(.8, 0); }],
      [.36, (h, f) => { h.foot(1, 17, 3, .35, .46, 5); f.a.servo(1, 0); }],
      [.80, (h, f) => { h.foot(-1, -17, -1, -.35, .44, 5); f.a.groan(.9); }],
      [1.2, (h, f) => { f.a.whoosh(1.5); }],
      [1.4, (h, f) => { h.clang(1); f.stop(.06); }],
      [1.75, (h, f) => { f.a.servo(1.1, 0); f.a.jet(.8); for (const s of ['stackL', 'stackR']) for (let i = 0; i < 5; i++) f.fx.smoke(f.p.fig.at(s), 1); }],
      [2.05, (h, f) => { f.a.groan(1.1); f.a.rise(.75, .5); }],
      [2.58, (h, f) => { f.a.whoosh(2.1); f.a.brace(1, .3); }],
      [2.8, (h, f) => { h.lit = h.t; h.color = 1; h.clang(2); f.bullet(.075, .95, { in: .02, out: .8, over: 1, must: 1 }); cheer(f, 1.45); }]
    ],
    // square on, and low. It goes in with the fists, and comes back out when the noise has gone past
    lens(h, c, t, po) { const near = .22 * smooth(0, 1.1, t) + .78 * ease.in2(sat((t - 1.12) / .56)), k = smooth(2.5, 4.2, t), R0 = lerp(po ? 158 : 90, po ? 98 : 66, near), z = lerp(.40, .24, near) - .42 * ease.io(sat((t - 1.62) / 1.5)); h.out(Math.sin(z) * R0, lerp(12, 15, near), Math.cos(z) * R0, c.p); h.out(0, lerp(po ? 50 : 52, 46, near), 4, c.t); c.fov = po ? lerp(68, 60, near) : 54; return k; }
  },
  // ---- the crane: down on one knee, and a fist in the street that stays there
  stevedore: {
    mv: 'kneel', turn: .88, span: 46, room: [42, 54, 14], from: 1.72, last: 4.7, feet: [[10, -9], [-10, -6]], crop: -9, az: [-.10, -.10], fov: [48, 58], y: 8, back: -6, mark: [15, 22], pad: .05,
    eye(h, t, o) { h.f.e.ac.wp('head', o); const k = smooth(1.3, 1.7, t), q = smooth(3.0, 3.7, t); o.lerp(h.out(9, 2, 44, _b), k); if (q > 0) o.lerp(h.out(0, 46, 150, _b), q); },
    move(h, t) { h.z = lerp(-6, 0, smooth(1.2, 1.9, t)); },
    hands(h, t) { h.ground(ease.in2(sat((t - 1.36) / .58)), 14.5, 21.8, 11.8, .05); /* still gathering speed when it gets there */ },
    each(h, t, dt, f) {
      const p = f.p, fx = f.fx, a = h.a; p.claw = tr([[0, 0], [1.3, .3], [1.9, 1], [3.5, 1], [3.62, 0, 'in3'], [3.84, 0], [4.02, 1], [4.08, 1], [4.2, 0, 'in3'], [9, 0]], t); p.fig.u.uCharge.value = h.lit ? .55 * Math.exp(-(t - h.lit) * 1.1) : 0; h.lamp = 1;
      if (h.lit) { const q = Math.exp(-(t - h.lit) * .8); if (Math.random() < dt * (3 + 26 * q)) fx.puffAt(V3(h.spot.x + rnd(-9, 9), 1, h.spot.z + rnd(-9, 9)), V3(rnd(-3, 3), rnd(3, 9), rnd(-3, 3)), { s0: 3, s1: rnd(9, 17), life: rnd(1.4, 3), a: .28, c: STEAM, up: 2, drag: 1.2 }); if (Math.random() < dt * 5) fx.steam(a.fig.at(Math.random() < .5 ? 'jetL' : 'jetR'), V3(0, .8, 0), 1.1, 1); }
    },
    events: [
      [.02, (h, f) => { f.a.servo(.8, 0); }],
      [.32, (h, f) => { f.a.servo(1.2, 0); f.a.strain(1, 0); }],
      [.7, (h, f) => { f.a.groan(1); }],
      [1.2, (h, f) => { h.foot(-1, -12, 17, -.16, .66, 7); f.a.servo(1.1, 0); }],
      [1.36, (h, f) => { h.a.feet[0].tip = 1.2; h.kneeling = 1; }],
      [1.5, (h, f) => { f.a.whoosh(2.1); }],
      [1.76, (h, f) => { f.a.brace(1, .22); }],
      [1.94, (h, f) => {
        const q = h.out(14.5, 0, 21.8), k = h.a.wp('shL'); h.lit = h.t; h.color = 1; h.spot = q.clone(); h.a.kick('crx', 1.6); h.a.kick('hrx', 2.4); pound(f, q); f.fx.splash(V3(k.x, 0, k.z), 12, .9); f.g.water.poke(k.x, k.z, 18, 5); f.bullet(.075, .95, { in: .02, out: .8, over: 1, must: 1 }); cheer(f, 1.5);
      }],
      [2.98, (h, f) => { f.a.servo(1.1, 0); f.a.groan(.7); }],
      [3.61, (h, f) => { h.snap(); }],
      [4.19, (h, f) => { h.snap(); }]
    ],
    // on the ground where it is going to land
    lens(h, c, t, po) { const dn = ease.io(sat((t - .05) / .85)), k = smooth(2.4, 4.4, t); h.out(lerp(po ? 20 : 16, po ? 30 : 27, dn), lerp(9, 5.5, dn), lerp(po ? 112 : 90, po ? 90 : 76, dn), c.p); h.out(po ? 4 : 1, lerp(po ? 62 : 58, po ? 30 : 27, dn), 8, c.t); c.fov = po ? 64 : 58; return k; }
  }
};

// ---- one of them while it is going on, which is until the player has seen enough
class Win {
  constructor(f, d, turn) {
    const a = this.a = f.p.ac, S = this.S = WINS[f.p.id] || WINS.halcyon; this.f = f; this.t = 0; this.i = 0; this.lit = 0; this.lamp = 1; this.color = 0; this.look = 1; this.w8 = 0; this.is = this.want = null; this.touch = V3(); this.d = d.clone(); this.yaw = Math.atan2(d.x, d.z) + (turn ?? S.turn); this.fwd = V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.left = V3(this.fwd.z, 0, -this.fwd.x); this.at = a.pos.clone(); this.z = S.back || 0; this.shin = f.sA ? f.sA.P.filter(p => p.n === 'shL') : [];
    a.plan = 1; a.down = 0; a.hold = null; a.reach = null; a.yaw = a.wantYaw = this.yaw; a.yawV = 0; for (const v of [a.vel, a.want, a.acc]) v.set(0, 0, 0); a.x.set(a.stance); a.v.fill(0); a.dip = 0; a.feet.forEach((q, i) => { const [x, z] = S.feet[i]; this.out(x, 0, z, q.p); q.yaw = this.yaw + q.s * .16; q.t = -1; q.tip = q.lift = q.pitch = q.roll = 0; }); this.place(); a.play(R[S.mv]); S.start && S.start(this); a.look = a.look || V3(); S.eye(this, 0, a.look); a.solve(0);
  }
  // a place measured from where she stands: to her left, up, and ahead of her
  out(x, y, z, o = V3()) { return o.set(this.at.x + this.left.x * x + this.fwd.x * z, y, this.at.z + this.left.z * x + this.fwd.z * z); }
  place() { this.out(0, 0, this.z, this.a.pos); }
  foot(s, x, z, yaw, T, h) { this.a.plant(s, this.at.x + this.left.x * x + this.fwd.x * z, this.at.z + this.left.z * x + this.fwd.z * z, this.yaw + yaw, T, h); }
  step(dt) {
    const f = this.f, a = this.a, S = this.S, t = this.t += dt, E = S.events; if (!f.p) return; for (; this.i < E.length && t >= E[this.i][0]; this.i++) E[this.i][1](this, f); a.vel.set(0, 0, 0); a.want.set(0, 0, 0); a.yaw = a.wantYaw = this.yaw; S.move && S.move(this, t); this.place(); S.eye(this, t, a.look); S.each(this, t, dt, f);
    // whatever is still standing within her reach finds out about it
    if ((this.w8 -= dt) < 0) { this.w8 = .07; const P = this.p0 || (this.p0 = {}); for (const n of ['haL', 'haR', 'foL', 'foR']) { const q = a.wp(n, _a), o = P[n]; if (o && t < 5 && o.distanceTo(q) > .7) f.wreck(q.clone(), 8, _b.subVectors(q, o).normalize().clone(), .7, { y0: q.y - 9, y1: q.y + 9 }); (P[n] = o || V3()).copy(q); } }
  }
  // once she has been posed: the hands that have to be somewhere in particular
  hands(dt) {
    const a = this.a, S = this.S; if (S.hands) { S.hands(this, this.t); a.solve(0, 1); } if (this.kneeling && this.shin.length) { this.f.sA.place(this.shin); const y = low(this.shin); if (y < 0) { a.x[C.py] -= y / a.k; if (a.v[C.py] < 0) a.v[C.py] = 0; a.solve(0, 1); S.hands(this, this.t); a.solve(0, 1); } this.knee = y; }
  }
  // knuckle to knuckle on the middle line of her chest. y, z: where, from the chest joint; tilt: how far the backs of the hands are rolled toward us
  knuckles(w, y, z, tilt) {
    const a = this.a, b = a.B.chest; if (w <= 0) { a.reach = null; return; } b.updateWorldMatrix(true, false); const r = a.reach || (a.reach = {}), L = FISTS[this.f.p.id]; b.getWorldQuaternion(_q); for (const s of ['L', 'R']) { const g = s === 'L' ? 1 : -1, q = r[s] || (r[s] = { p: V3(), q: new THREE.Quaternion(), lim: 1.7 }); q.p.set(g * L, y, z).applyMatrix4(b.matrixWorld); _y.set(g, 0, 0); _x.set(0, Math.cos(tilt) * g, Math.sin(tilt) * g); _z.crossVectors(_x, _y); q.q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)).premultiply(_q); q.w = q.f = w; }
    this.touch.set(0, y, z).applyMatrix4(b.matrixWorld);
  }
  // the left fist, knuckles down, on the street
  ground(w, x, z, y, yaw) { const a = this.a; if (w <= 0) { a.reach = null; return; } const r = a.reach || (a.reach = {}), q = r.L || (r.L = { p: V3(), q: new THREE.Quaternion(), lim: 1.7 }); this.out(x, y, z, q.p); q.q.setFromEuler(_e.set(0, this.yaw + yaw, 0)); q.w = q.f = w; }
  // two hundred tons of forearm meeting two hundred tons of forearm. k: 1 the first time, 2 when she means it
  clang(k) {
    const f = this.f, fx = f.fx, q = this.touch.clone(), a = this.a, big = k > 1; fx.flash(q, 20 + 9 * k, [1, .84, .56], 4 + 1.2 * k, .11); fx.flash(q, 7 + 4 * k, [1, 1, 1], 8, .06); fx.sparks(q, 34 + 50 * k, 34 + 16 * k, SPARK, null, .18 + .05 * k); fx.sparks(q, 12 * k, 52, SPARK, UP, .24); fx.light(q, new THREE.Color(1, .8, .5), 1500 + 900 * k, .3); fx.ring(V3(a.pos.x, 2.5, a.pos.z), UP, 1.5 + .9 * k, [.7, .72, .74]);
    f.a.hit(1.35 + .55 * k, 1, 0); if (big) { f.a.fall(.5); f.a.clank(1.3); } f.shake(.28 + .3 * k); f.kick(this.fwd, .4 * k); f.quake(a.pos, .55 + .6 * k, { t: .5 + .4 * k }); f.g.addShock(q, 100 + 70 * k, .012 + .009 * k, .6 + .2 * k); f.g.punch = .1 * k; f.g.water.poke(a.pos.x, a.pos.z, 24 + 8 * k, 4 * k); ringOf(f, a.pos, 24 + 4 * k, big ? 7 : 5, .75 + .25 * k); f.on.buzz && f.on.buzz(big ? 3 : 1.4); if (big) { f.w.flash(.22, _a.copy(this.fwd).setY(.4).clone()); f.g.aberr = .014; } a.kick('crx', 1.1 * k); a.kick('py', -10 * k); a.kick('hrx', 1.6 * k);
  }
  // the claw, shut on nothing
  snap() { const f = this.f, q = f.p.fig.at('fistR'); f.a.clank(1.5); f.a.hit(.5, 1, 0); f.fx.sparks(q, 16, 24, SPARK); f.fx.flash(q, 12, [1, .9, .7], 4, .09); f.shake(.1); f.on.buzz && f.on.buzz(.6); }
  // stand far enough back, and aim far enough off her, that all of her above a certain height lies inside one part of the picture. V: that part, left, right, top, bottom
  fit(az, y, V, fov, floor, n) {
    const g = this.f.g, T = Math.tan(fov * PI / 360), A = g.W / g.H, q = this.want || (this.want = { D: 140, X: 0, Y: 44 }), s = Math.sin(az), k = Math.cos(az), rx = this.left.x * k - this.fwd.x * s, rz = this.left.z * k - this.fwd.z * s, P = this.f.sA.P, p = _a, f = _b, r = _c, u = _x; this.f.sA.place();
    for (let i = 0; i < n; i++) {
      this.out(s * q.D, y, k * q.D, p); f.set(this.at.x + rx * q.X - p.x, q.Y - p.y, this.at.z + rz * q.X - p.z).normalize(); r.crossVectors(f, UP).normalize(); u.crossVectors(r, f); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const b of P) for (let j = 0; j < b.k; j++) { const R = b.b[j * 4 + 3], wy = b.w[j * 3 + 1]; if (wy + R * .5 < floor) continue; const dx = b.w[j * 3] - p.x, dy = wy - p.y, dz = b.w[j * 3 + 2] - p.z, z = Math.max(20, dx * f.x + dy * f.y + dz * f.z) * T, a = (dx * r.x + dy * r.y + dz * r.z) / (z * A), c = (dx * u.x + dy * u.y + dz * u.z) / z, e = R / z; x0 = Math.min(x0, a - e / A); x1 = Math.max(x1, a + e / A); y0 = Math.min(y0, c - e); y1 = Math.max(y1, c + e); }
      const D = q.D; q.D = clamp(D * Math.max((x1 - x0) / (2 * (V[1] - V[0])), (y1 - y0) / (2 * (V[3] - V[2]))), 62, 260); const m = q.D / D; q.X += (((x0 + x1) / 2 * m) - (V[0] + V[1] - 1)) * q.D * T * A * .9; q.Y += (((y0 + y1) / 2 * m) - (1 - V[2] - V[3])) * q.D * T * .9; } return q;
  }
  // how she is left. The lens never quite settles, and when the result arrives it moves over to make room
  rest(c, t, dt) {
    const f = this.f, S = this.S, po = f.port, m = f.room, i = po ? 1 : 0, az = S.az[i] + .16 * Math.sin(t * .11), fov = S.fov[i], V = !m ? VIEW[i] : po ? [.05, .95, .05, Math.max(.24, m.top - .02)] : [.03, Math.max(.36, m.left - .02), .06, .96], first = !this.is || !dt, q = this.fit(az, S.y, S.pad ? [V[0] + S.pad, V[1], V[2], V[3]] : V, fov, m && po ? S.crop : -9, first ? 12 : 3), k = first ? 1 : 1 - Math.exp(-dt * 2.2), o = this.is || (this.is = { D: 0, X: 0, Y: 0 }); for (const n in o) o[n] += (q[n] - o[n]) * k;
    const s = Math.sin(az), z = Math.cos(az); this.out(s * o.D, S.y, z * o.D, c.p); c.t.set(this.at.x + (this.left.x * z - this.fwd.x * s) * o.X, o.Y, this.at.z + (this.left.z * z - this.fwd.z * s) * o.X); c.fov = fov;
  }
}
const VIEW = [[.05, .95, .11, .93], [.05, .95, .20, .90]], FISTS = { halcyon: 11.4, bessemer: 12.7, stevedore: 12.3 }, tmp = { p: V3(), t: V3(), fov: 50 };

export const Triumph = {
  // something to do after a while of the player's own time
  later(s, fn) { (this.timers || (this.timers = [])).push({ t: s, f: fn, b: 0 }); },
  // where to do it: near enough to what she has beaten, on land, and with as little as possible standing within her reach
  winSpot(d, rt) {
    const p = this.p.ac.pos, b = this.e.ac.pos, D0 = Math.max(118, Math.hypot(b.x - p.x, b.z - p.z)), sea = this.stage.sea, E = this.w.earth, M = E && E.group.visible ? E.M : null, S = WINS[this.p.id] || WINS.halcyon, K = [], side = this.port ? 44 : 63, y0 = Math.atan2(d.x, d.z) + S.turn, W = [0, .16, .32, .5, -.14].map(u => { const y = y0 + u; return [u, this.winEyes({ at: V3(), left: V3(Math.cos(y), 0, -Math.sin(y)), fwd: V3(Math.sin(y), 0, Math.cos(y)), out: Win.prototype.out })]; }); let best = null, c0 = 1e9;
    // the dead one is a hill by now, and a hill can hide her: how far it reaches in front of her, seen from (px, py, pz)
    this.sB.place(); for (const q of this.sB.P) for (let i = 0; i < q.k; i++) K.push([q.w[i * 3], q.w[i * 3 + 2], q.w[i * 3 + 1] + q.b[i * 4 + 3], q.b[i * 4 + 3]]); const hid = (px, py, pz, x, z) => { const X = x - px, Z = z - pz, L = Math.hypot(X, Z); let m = 0; for (const [bx, bz, top, r] of K) { const dx = bx - px, dz = bz - pz, f = (dx * X + dz * Z) / L; if (f < -r - 12 || f > L) continue; if (top > py - 8) m = Math.max(m, r + 12 - Math.hypot(dx, dz)); /* and nobody films from inside it */ const k = clamp(f / L, 0, 1); if (f > -r && top > lerp(py, 24, k)) m = Math.max(m, 4 + 20 * k + r * .8 - Math.abs(dx * Z - dz * X) / L); } return m; };
    for (const k of [0, 10, 20, 32, 46]) for (const s of [0, 12, -12, 24, -24, 38, -38]) {
      const x = b.x - d.x * (D0 + k) + rt.x * s, z = b.z - d.z * (D0 + k) + rt.z * s, h1 = hid(b.x + d.x * 30 + rt.x * side, 25, b.z + d.z * 30 + rt.z * side, x, z), mx = M ? M.x - x : 0, mz = M ? M.z - z : 0, on = M ? 64 - Math.hypot(mx, mz) : 0; let c1 = Math.abs(s) * .35 + k * .4 + Math.max(0, Math.hypot(x, z) - 170) * 3 + (sea ? Math.max(0, -78 - z) * 4 : 0) + (h1 > 0 ? 8 + h1 : 0) + (on > 0 ? 40 + on : 0); if (c1 > c0) continue;
      for (const B of this.city.b) { if (!B.alive || B.h < 7) continue; const q = Math.hypot(Math.max(0, Math.abs(x - B.x) - B.w / 2), Math.max(0, Math.abs(z - B.z) - B.d / 2)); if (q < 27) c1 += (27 - q) * 1.4; if (B.h > 46 && q < 60) c1 += (60 - q) * .5; }
      for (const [u, V] of W) { let c = c1 + Math.abs(u) * 24, bad = on > 0 ? 2 : 0, hb = 0, by = 0; if (c > c0) continue; for (const v of V) { hb = Math.max(hb, hid(x + v.x, v.y, z + v.z, x, z)); if (M) { const t = clamp((mx * v.x + mz * v.z) / (v.x * v.x + v.z * v.z), 0, 1); by = Math.max(by, 37 - Math.hypot(mx - v.x * t, mz - v.z * t)); } } if (hb > 0) c += 40 + hb * 2; if (!bad && by > 0) { bad = 1; c += 26 + by; } if (c < c0) { c0 = c; best = [x, z, bad, S.turn + u]; } }
    } return best;
  },
  // the places she is going to be looked at from, measured from where she stands
  winEyes(h) { const S = WINS[this.p.id] || WINS.halcyon, po = this.port ? 1 : 0, L = [.05, .9, 1.8].map(t => { S.lens(h, tmp, t, po); return tmp.p.clone(); }); for (const D of [90, 115, 140, 170, 205]) L.push(h.out(Math.sin(S.az[po]) * D, 9, Math.cos(S.az[po]) * D)); return L; },
  // how high to stand to look at her over the dead one, from the knee up
  winOver(d, rt) { const b = this.e.ac.pos, a = this.tri.at, s = this.port ? 45 : 64, px = b.x + d.x * 32 + rt.x * s, pz = b.z + d.z * 32 + rt.z * s, X = a.x - px, Z = a.z - pz, L = Math.hypot(X, Z); let y = 22; for (const q of this.sB.P) for (let i = 0; i < q.k; i++) { const dx = q.w[i * 3] - px, dz = q.w[i * 3 + 2] - pz, r = q.b[i * 4 + 3], k = (dx * X + dz * Z) / L / L; if (k < -.03 || k > .7 || Math.abs(dx * Z - dz * X) / L > r + 5 + 16 * k) continue; y = Math.max(y, (q.w[i * 3 + 1] + r + 1.5 - 17 * k) / (1 - k)); } return Math.min(y, 40); },
  // whatever lies or stands in front of a lens goes while nobody is looking
  winClear(p, r, foot) { const w = this.tri, a = w.at, v = V3().subVectors(a, p).setY(0).normalize(), C = this.city, m = w.S.mark; C.open(p, a, w.S.span, foot); C.tidy(p, v, r); C.dress.away(p, v, r * .8); for (const q of [-.62, .62]) { const u = v.clone().applyAxisAngle(UP, q); C.dress.away(p, u, 74); C.tidy(p, u, 60); } C.scoop(p.x, p.z, a.x, a.z, 15); if (m) { const q = w.out(m[0], 0, m[1]); C.scoop(p.x, p.z, q.x, q.z, 17); } },
  winOpen() { const w = this.tri; if (w.open) return; w.open = 1; this.winEyes(w).forEach((p, i, L) => { if (i < 3 || i === L.length - 1) this.winClear(p, i > 2 ? 230 : 150); }); if (w.hole) this.w.earth.group.visible = false; },
  winStart(d, rt) { const a = this.p.ac, [x, z, bad, turn] = this.winSpot(d, rt); if (bad > 1) this.w.earth.group.visible = false; a.pos.set(x, 0, z); a.y = 0; this.p.cur = null; const S = WINS[this.p.id] || WINS.halcyon; this.city.sweep(x + d.x * S.room[2], z + d.z * S.room[2], S.room[0], S.room[1]); this.w.quick = 1; this.room = null; this.tri = new Win(this, d, turn); this.tri.hole = bad; this.tri.over = this.winOver(d, rt); return this.tri; },
  winStep(dt) { if (this.tri) this.tri.step(dt); },
  // the pictures of it. The first is over what is left of the other one; the second goes in close for the moment itself, and then simply stays
  winShots(d, rt, fell) {
    const a = this.p.ac, b = this.e.ac, S = WINS[this.p.id] || WINS.halcyon; let n = 0, m = 0; return [
      { d: S.from, real: 1, f: (t, c) => { if (!this.tri) this.winStart(d, rt); fell(); const po = this.port, k = ease.io(sat(t / (S.from + .4))), D = this.tri.at.distanceTo(b.pos); c.p.copy(b.pos).addScaledVector(d, lerp(34, 26, k)).addScaledVector(rt, po ? lerp(46, 42, k) : lerp(66, 60, k)); c.p.y = this.tri.over + 7 * k; c.t.copy(this.tri.at).setY(lerp(40, 46, k)); c.fov = (po ? 52 : 38) * clamp(150 / (D + 34), .8, 1.1); c.f = a.pos; c.dof = .28; if (!n) { n = 1; this.winClear(c.p, 190, 12); } } },
      { d: S.last, real: 1, f: (t, c) => { fell(); const w = this.tri, po = this.port, k = S.lens(w, c, t, po); if (k > 0) { w.rest(tmp, 0, this.dt0 || .016); c.p.lerp(tmp.p, k); c.t.lerp(tmp.t, k); c.fov = lerp(c.fov, tmp.fov, k); } c.f = a.pos; c.dof = lerp(.5, .34, k); if (!m) { m = 1; this.winOpen(); c.part = 40; } } }
    ];
  },
  // the player has seen it, or has seen enough of it
  winEnd(d, rt) { const p = this.p, w = this.tri || this.winStart(d, rt); this.winOpen(); const late = w.t < 2.4 ? 1.5 : .7; p.st = 'won'; this.camT = 0; this.done = 1; this.later(late, () => this.on.over && this.on.over(this, 1)); },
  winCam(c, dt) { this.tri.rest(c, this.camT += dt, dt); c.dof = .34; c.f = this.p.ac.pos; }
};
