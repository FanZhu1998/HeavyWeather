// Every fight opens the same way: the monster shows itself first, in a city with nobody to stop it. Then there are rotors, and the machine is carried in over the roofs, wakes, is let go and lands.
import * as THREE from 'three';
import { G } from './gfx.js';
import { C } from './rig.js';
import { R, K } from './moves.js';
import { Lift } from './lift.js';
import { arrival } from './arrive.js';
import { SPARK, STEAM } from './fx.js';
import { V3, clamp, lerp, damp, smooth, sat, ease, noise1, TAU } from './util.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), both = (x, y, z) => ({ lhx: x, lhy: y, lhz: z, rhx: x, rhy: y, rhz: z });
const LIMP = { fk: 1, lt: -.1, lk: .3, rt: .1, rk: .2, lts: .07, rts: .07, prx: .05, crx: .2, wrx: .08, hrx: .46, hry: 0, cry: 0, ...both(.3, -.92, .06), lsw: .5, rsw: .5 };
Object.assign(R, {
  hang: { keys: [[.01, 'lin', 6, LIMP], [99, 'lin', 1.3, LIMP]], len: 99, gait: 0 },
  wake: { keys: [[.5, 'io', 2.4, { ...LIMP, crx: .02, wrx: 0, hrx: -.08, ...both(.38, -.86, .16) }], [.95, 'io', 3.4, { ...LIMP, crx: -.06, wrx: -.03, hrx: -.14, lhx: .2, lhy: -.62, lhz: .5, rhx: .2, rhy: -.66, rhz: .46, lt: -.2, lk: .42 }], [99, 'lin', 1.6, { ...LIMP, crx: 0, wrx: 0, hrx: .1, ...both(.36, -.84, .2), lt: -.16, lk: .34 }]], len: 99, gait: 0 },
  drop: { keys: [[.3, 'out2', 3.4, { fk: 1, lt: -.42, lk: .62, rt: -.12, rk: .4, lts: .16, rts: .16, prx: .04, crx: .1, hrx: .34, ...both(.72, -.1, .12), lsw: .95, rsw: .95 }], [99, 'lin', 2.4, { fk: 1, lt: -.5, lk: .74, rt: -.26, rk: .56, lts: .15, rts: .15, prx: .1, crx: .22, hrx: .4, ...both(.66, .06, .16), lsw: .95, rsw: .95 }]], len: 99, gait: 0 },
  // down on one fist, the street caving in under it, then a long slow rise
  land: { keys: [[.1, 'out2', 9, { fk: 0, py: -20, pz: -2, prx: .16, wrx: .34, crx: .5, hrx: -.2, cry: -.3, lhx: .5, lhy: -.3, lhz: .3, rhx: -.12, rhy: -.98, rhz: .5, lsw: .9, rsw: .4 }], [.75, 'lin', 3, { py: -21.5, pz: -2, prx: .18, wrx: .36, crx: .54, hrx: -.24, cry: -.32, lhx: .52, lhy: -.36, lhz: .28, rhx: -.12, rhy: -.99, rhz: .5, lsw: .9, rsw: .4 }], [1.25, 'io', 1.9, { py: -12, prx: .1, wrx: .2, crx: .26, hrx: -.34, cry: -.1, lhx: .2, lhy: -.5, lhz: .5, rhx: .14, rhy: -.7, rhz: .4 }], [2.4, 'io', 1.7, {}]], len: 2.4, gait: 0 }
});

export const Entry = {
  intro() {
    const p = this.p, e = this.e, a = p.ac, b = e.ac, fx = this.fx, u = p.fig.u, ep = b.pos, home = V3(0, 0, 62), h = V3(Math.sin(a.yaw), 0, Math.cos(a.yaw)), lf = V3(Math.cos(a.yaw), 0, -Math.sin(a.yaw)), po = () => this.port; b.y = -190; b.wantYaw = 0; p.st = 'intro'; u.uPower.value = .03; this.a.music('intro'); this.arr = arrival(this);
    const L = this.lift = new Lift(this), N = this.en = { t: 0, s: -1, z: 420, y: 70, x: 0, vy: 0, free: 0, down: 0, wake: 0, near: 0 }; a.down = 1; a.play(R.hang); a.x.set(a.key(R.hang.keys[0])); a.v.fill(0); this.g.exposeKick = 0;
    const put = (x, y, z) => { L.root.set(x, y, z); a.pos.set(x, 0, z); a.y = y; }; put(0, N.y, N.z); a.solve(0); L.place(L.root, a.yaw);
    // she is still the other side of the city, and so is everything that carries her: out of sight, and until the last moment out of hearing
    const here = v => { p.fig.group.visible = L.group.visible = v; L.wait = !v; for (const q of L.beams) q.on(v); }, clear = (q, x, z, r) => { const v = V3(x, 0, z).normalize(); this.city.tidy(q, v, r); this.city.dress.away(q, v, r); }; here(false); u.uPower.value = 0;
    // the machine hangs a little behind the helicopters that pull it, and swings. N.s: -1 the monster has the city to itself, 0 they are over the far roofs, 1 overhead, 2 stopped, and she wakes, 3 let go
    this.entry = (dt, rt) => {
      N.t += dt; if (N.s < 0) { this.arr.step(dt, rt); if (N.near) this.a.heli(.42 * smooth(0, 1.7, N.near += rt)); return; }
      // it has heard them too
      b.want.set(0, 0, 0); b.wantYaw = 0; b.look = a.wp('head', b.look || V3()); b.lookW = damp(b.lookW, 1, 2, dt);
      if (N.s < 3) { const v = [36, 36, 13][N.s]; N.z -= v * dt; const sx = Math.sin(N.t * .9) * 1.6, by = Math.sin(N.t * 1.3 + 1) * .9; L.vel.set(0, 0, v); L.look = this._lk || (this._lk = V3()); L.look.set(0, 0, N.z - 40); put(sx, N.y + by, N.z); }
      else if (!N.free) { L.vel.set(0, 0, 0); L.look.set(0, 0, home.z); put(Math.sin(N.t * .7) * .8, 38 + Math.sin(N.t * 1.1) * .7, home.z); }
      else if (!N.down) { N.vy -= 20 * dt; a.y = Math.max(0, a.y + N.vy * dt); a.pos.x *= Math.exp(-dt * 2); L.root.y += 7 * dt; if (!N.slow && a.y < -N.vy * .3) { N.slow = 1; this.bullet(.2, .42, { in: .05, out: .12, must: 1, over: 1 }); this.a.brace(1, .7); } if (a.y <= 0) touch(); }
    };
    a.sway = 0; const touch = () => { // the whole weight of it, at once
      N.down = 1; a.y = 0; a.down = 0; a.pos.copy(home); a.vel.set(0, 0, 0); for (const f of a.feet) { a.nominal(f, f.p); f.yaw = a.yaw + f.s * .16; f.t = -1; f.lift = f.pitch = f.roll = 0; } a.play(R.land); this.bs = 1; this.bu = null; L.leave(); const q = home;
      for (const [o, d, r, k] of [[0, -26, 40, 2.6], [27, -8, 26, 1.9], [-27, -8, 26, 1.9], [15, 15, 12, .9], [-15, 15, 12, .9]]) fx.splash(V3(q.x, 0, q.z).addScaledVector(lf, o).addScaledVector(h, d), r, k); for (const f of a.feet) this.dent(V3(f.p.x, 0, f.p.z), 12, 3.1, { n: 9, v: 1.1 }); this.w.land.scar(q.x, q.z, 46, .85); fx.dust(V3(q.x, 4, q.z).addScaledVector(h, -20), 26, 16, 1.6);
      for (let i = 0; i < 26; i++) { const r = i / 26 * TAU, x = Math.cos(r), z = Math.sin(r), n = x * h.x + z * h.z > .55 ? .3 : 1; fx.puffAt(V3(q.x + x * 14, 2, q.z + z * 14), V3(x * rnd(34, 58), rnd(3, 12) * n, z * rnd(34, 58)), { s0: 5, s1: rnd(16, 26) * (.4 + .6 * n), life: rnd(1, 1.9) * n, a: .38, c: [.6, .65, .68], drag: 1.5, up: -4, soft: 6 }); }
      this.g.water.poke(q.x, q.z, 42, 12); this.a.plunge(0); this.a.open('fro'); this.a.hit(2.1, 2, 0); this.quake(q, 2.5, { t: 1.4 }); this.wreck(q, 34, V3(0, 0, 0).addScaledVector(h, -1), 1.1, { y0: 0, y1: 30 }); this.shake(1); this.a.fall(1.7); this.a.splash(1.6); this.a.groan(1.2); this.g.addShock(V3(q.x, 10, q.z), 260, .032, 1.2); this.on.buzz && this.on.buzz(2.6); this.g.punch = .2; this.stop(.05); this.g.splat = .6;
    };
    const at = (n, y, z) => { N.s = n; N.y = y; N.z = z; put(0, y, z); a.solve(0); L.place(L.root, a.yaw); }, K3 = this.arr.S.length - 1;
    // how many roofs stand between one place and another
    const hid = (p, q) => { let n = 0; for (const B of this.city.b) { if (!B.alive || B.h < 12) continue; let a0 = 0, a1 = 1; for (const [o, d, m, r] of [[p.x, q.x - p.x, B.x, B.w / 2 + 3], [p.y, q.y - p.y, (B.y0 || 0) + B.h / 2, B.h / 2 + 3], [p.z, q.z - p.z, B.z, B.d / 2 + 3]]) { if (Math.abs(d) < 1e-4) { if (Math.abs(o - m) > r) a1 = -1; continue; } const u = (m - r - o) / d, w = (m + r - o) / d; a0 = Math.max(a0, Math.min(u, w)); a1 = Math.min(a1, Math.max(u, w)); } if (a1 > a0) n++; } return n; };
    this.makeCine([
      // what she was brought for comes first: see arrive.js. By the end of it there is something else in the air
      ...this.arr.S.map((q, i) => ({ d: q.d, f: (t, c) => { if (!i && !N.alone) { N.alone = 1; b.stop(); } if (i === K3 && t > q.d - 1.5 && !N.near) N.near = .01; q.f(t, c); } })),
      // over its shoulder, up the street: lamps, rotors, and what is hanging under them
      { d: 2.5, f: (t, c) => { if (N.s !== 0) { this.arr.finish(); here(true); u.uPower.value = .03; L.dim = .8; L.hushed = .8; at(0, 96, 214); b.want.set(0, 0, 0); let n = 99; N.side = 1; for (const [x, z] of [[1, -152], [-1, -152], [1, -164], [-1, -164], [1, -142], [-1, -142]]) { const q = V3(55 * x, 28, z); let m = hid(q, V3(0, 150, 190)) * 2 + hid(q, V3(0, 60, -72)) + (x < 0 ? .1 : e.id === 'agnes' ? 1.6 : 0) /* one of them has just come through the block on that side, and it is still coming down */ + (z !== -152 ? .05 : 0); for (const B of this.city.b) if (B.alive && B.h > 9 && Math.max(Math.abs(q.x - B.x) - B.w / 2, Math.abs(q.z - B.z) - B.d / 2) < 7) m += 2; if (m < n) { n = m; N.side = x; N.sz = z + 152; } } clear(V3(54 * N.side, 24, -146 + N.sz), -.26 * N.side, 1, 90); this.city.scoop(56 * N.side, -152 + N.sz, 34 * N.side, -76 + N.sz, 26); this.city.part(V3(54 * N.side, 0, -146 + N.sz), 22); } const k = ease.io(sat(t / 2.5)), v = po(); c.p.set(N.side * lerp(v ? 58 : 52, v ? 53 : 46, k), lerp(27, 32, k), N.sz + lerp(-152, -146, k)); c.t.set(N.side * lerp(v ? 13 : 8, v ? 11 : 6, k), lerp(v ? 82 : 74, v ? 100 : 92, k), 30); c.fov = v ? 64 : 52; c.f = c.f || V3(); c.f.set(0, 0, 40); c.part = 34; } },
      // from the flooded street, straight up, as it comes over
      { d: 2.6, f: (t, c) => { if (N.s !== 1) { L.dim = 1; L.hushed = 1; at(1, 46, 184); e.fig.group.visible = false; } const k = t / 2.6, r = L.root; c.p.set(lerp(-3.4, 2.6, k), lerp(3.2, 4.4, k), 37); c.t.set(r.x * .6, r.y + lerp(62, 80, ease.in2(k)), r.z); c.fov = po() ? lerp(54, 76, ease.in2(k)) : lerp(40, 66, ease.in2(k)); c.f = this._gf || (this._gf = V3()); c.f.set(0, 0, r.z); this.shake(.006 + .024 * k * k); } },
      // hanging there with its lights out; then not
      { d: 2.3, f: (t, c) => { if (N.s !== 2) { L.dim = 0; L.shudder(.35); at(2, 46, 150); N.hy = a.wp('head').y - N.y; } const r = L.root, k = ease.io(sat(t / 2.3)), P = V3().copy(r).addScaledVector(h, po() ? lerp(92, 82, k) : lerp(88, 78, k)).addScaledVector(lf, lerp(21, 13, k)); c.p.set(P.x, r.y + N.hy - lerp(21, 13, k), P.z); c.t.set(r.x + lf.x * 1.5, r.y + N.hy + (po() ? lerp(15, 8, k) : lerp(8, 1, k)), r.z); c.fov = po() ? 45 : 33; c.f = c.f || V3(); c.f.set(0, 0, r.z);
        if (t > .65 && !N.wake) { N.wake = 1; a.play(R.wake); L.hushed = .5; this.a.wake(p.id); } const w = t - .65; u.uPower.value = w < 0 ? .03 : w < .62 ? (Math.random() < .32 + w * .5 ? rnd(.3, .9) : .06) : Math.min(1.35, .6 + (w - .62) * 2.4) - .35 * smooth(1, 1.6, w); if (w > .1 && w < .16) this.a.clank(1); if (w > .6 && !N.lit) { N.lit = 1; this.a.notch(1.2); this.shake(.1); L.shudder(.7); const q = a.wp('head'); fx.flash(q, 17, this.lampC || [1, .8, .5], 3, .3); for (let i = 0; i < 6; i++) fx.steam(a.wp(i % 2 ? 'upL' : 'upR'), V3(rnd(-1, 1), rnd(-.2, 1), rnd(-.4, 1)), 1.3, 1); } } },
      // let go
      { d: 4.5, f: (t, c) => { if (N.s !== 3) { L.shudder(.3); L.dim = .7; L.hushed = 1; at(3, 38, home.z); } u.uPower.value = 1; for (let i = 0; i < L.N; i++) if (t > .4 + i * .075) L.let(i); if (!N.free && t > .46 + L.N * .075) { N.free = 1; N.vy = -1; a.play(R.drop); this.a.plunge(1); this.a.whoosh(1.8); this.shake(.2); }
        const po_ = po(), y = a.y, k = ease.io(sat(t / 4.5)); c.p.copy(home).addScaledVector(lf, lerp(5.5, 2.5, k)).addScaledVector(h, po_ ? lerp(88, 82, k) : lerp(82, 75, k)); c.p.y = lerp(4.6, 6.4, k); N.cy = N.cy === undefined ? y + (po_ ? 58 : 50) : damp(N.cy, y + (N.down ? 34 : po_ ? 50 : 44), N.down ? 5 : 3.4, this.dt0 || .016); c.t.set(home.x, N.cy, home.z); c.fov = po_ ? 70 : 56; c.f = home; if (N.down && Math.random() < .3) { const q = a.wp(['upL', 'upR', 'thL', 'thR', 'shL', 'shR'][Math.floor(Math.random() * 6)]); fx.steam(q, V3(rnd(-1, 1), rnd(-.2, .8), rnd(-1, 1)), 1.2, 1); } if (N.down && !N.horn && a.act && a.act.t > 1.15) { N.horn = 1; this.a.horn(p.id, .9); } } },
      // from the last of the helicopters as it turns for home: the length of a street, and one of them at either end of it
      { d: 1.9, f: (t, c) => { if (!N.face) { N.face = 1; e.fig.group.visible = true; b.play(K['rear_' + e.id], { rate: 1.4 }); b.act.t = .35; let n = 99; for (const x of [44, -44, 34, -34, 54, -54, 22, -22]) { const q = V3(x, 134, 186), m = hid(q, V3(0, 40, 62)) * 2 + hid(q, V3(0, 34, -72)) + Math.abs(Math.abs(x) - 44) * .02; if (m < n - .01) { n = m; N.x = x; } } } u.uPower.value = 1; const k = ease.io(sat(t / 1.9)), v = po(); c.p.set(N.x * lerp(1, .9, k), lerp(136, 124, k), lerp(190, 176, k)); c.t.set(N.x * lerp(-.10, -.06, k), lerp(22, 27, k), lerp(-10, -16, k)); c.fov = v ? 60 : 44; c.f = home; if (t > .5 && !N.reply) { N.reply = 1; this.cry('snarl', 1.15, { force: 1, hard: 1 }); this.shake(.2); } } }
    ], () => this.begin());
  },
  // the bell
  begin() {
    const p = this.p, e = this.e, a = p.ac, N = this.en; this.entry = null; if (N && !N.down) { a.reset(V3(0, 0, 62), Math.PI); a.y = 0; a.down = 0; } a.y = 0; a.down = 0; p.fig.u.uPower.value = 1; if (this.lift) { if (this.lift.wait) this.lift.end(); else this.lift.leave(); } p.fig.group.visible = e.fig.group.visible = true; { const A = this.arr, b = e.ac; if (A) { const ok = A.i === 2 && Math.hypot(b.pos.x, b.pos.z + 72) < 9; A.finish(); if (!ok) { b.reset(V3(0, 0, -72), 0); } b.want.set(0, 0, 0); b.gnd = null; b.reach = null; b.down = 0; b.wantYaw = 0; } } e.ac.y = 0; this.bu = null; this.bs = 1; p.st = 'idle'; e.st = 'idle'; e.cool = this.stage.id === 'bands' ? 4.2 : 2.4; this.a.music('fight', this.stage.id); this.on.go && this.on.go(this); this.camSnap = 1;
  },
  skip() {
    const q = this.cine; if (q && q.fin) { if (q.i === 2) q.t = 99; else if (q.i > 2 && this.tri && (q.i > 3 || q.t > .5)) { const f = q.end; this.cine = null; this.wasCine = 1; f(); } return; } // one touch leaves the body to fall by itself and goes to her; another, and she has made her point
    if (q && q.end && this.p.st === 'intro') { this.e.ac.stop(); this.p.ac.stop(); const f = q.end; this.cine = null; f(); }
  }
};
