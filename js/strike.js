// Air support. One call brings three F-35s in from the sea behind her, low and loud. Their bays come open over her head, a dozen missiles fall out and light, and they are gone; then it is a long wait for the next.
import * as THREE from 'three';
import { craft } from './lift.js';
import { simpleMaterial } from './city.js';
import { SMOKE, SPARK } from './fx.js';
import { K } from './moves.js';
import { V3, clamp, lerp, damp, smooth, sat, ease, noise1, TAU } from './util.js';

export const RECHARGE = 48;
const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(), FIRE = [1, .56, .2], V0 = 178, DROP = 78, LEAD = 2.05; // speed, how far short of the monster they let go, seconds from the call to that
const SPOT = ['chest', 'head', 'waist', 'upL', 'chest', 'upR', 'waist', 'head', 'chest', 'upR', 'upL', 'chest'], RAIL = [.58, -.58, 1.03, -1.03], JS = 1.45, SHUT = LEAD - .19, WIDE = LEAD - .02; // where each one hangs in the bay; how much larger than life they fly; when the doors start to move, and when they are open
const DOORS = [[1.26, 1, -1, 1.75], [.34, 1, 1, 1.5], [1.26, -1, 1, 1.75], [.34, -1, -1, 1.5]]; // hinge, side, which way it lies when shut, how far it swings
const WING = [[0, 0, 152], [-31, 22, 159], [32, 28, 156]]; // left or right, back, up

export const Strike = {
  skyStart() {
    const g = this.g, N = this.NM = g.q.plain ? 9 : 12, M = (k, n) => { const m = new THREE.InstancedMesh(craft(g.r, k), simpleMaterial({ key: 'l' }), n); m.frustumCulled = false; m.castShadow = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.visible = false; g.scene.add(m); return m; };
    this.air = { t: 0, on: 0, k: 0 }; this.jetM = M('jet', 3); this.doorM = M('door', 12); this.misM = M('missile', N); this.jets = WING.map(w => ({ w, p: V3(), d: V3(0, 0, 1), pitch: 0, yaw: 0, bank: 0, v: V0, n: 0 })); this.mis = Array.from({ length: N }, (_, i) => ({ i, on: 0, p: V3(), v: V3(), last: V3(), t: 0, ph: i * 2.4 })); this._so = new THREE.Object3D(); this._so.rotation.order = 'YXZ'; this._dm = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
  },
  skyEnd() { for (const m of [this.jetM, this.doorM, this.misM]) if (m) { this.g.scene.remove(m); m.material.dispose(); m.dispose(); } this.jetM = this.doorM = this.misM = null; this.air = null; },
  airReady() { const A = this.air; return !!A && A.t <= 0 && !A.on; },
  airFill() { const A = this.air; return A ? A.on ? 1 : 1 - A.t / RECHARGE : 0; },
  callAir() {
    const A = this.air, e = this.e, p = this.p; if (!A || this.over || this.cine || p.st === 'dead') return; if (e.st === 'finish') { this.finish(); return; } if (!this.airReady()) { this.a.ping(.5); this.on.deny && this.on.deny('a'); return; }
    A.t = RECHARGE; A.on = 1; A.k = 0; A.hits = 0; A.left = this.NM; A.c = e.ac.pos.clone(); A.d = V3().subVectors(e.ac.pos, p.ac.pos).setY(0); if (A.d.lengthSq() < 1) A.d.set(0, 0, -1); A.d.normalize(); A.yaw = Math.atan2(A.d.x, A.d.z); A.gone = 0; A.first = 0; A.shot = 0; A.up = 0; A.wing = 0; A.tr = []; for (const j of this.jets) { j.n = 0; j.pitch = j.bank = 0; j.yaw = A.yaw; j.v = V0; j.free = 0; } for (const m of this.mis) { m.on = 0; m.gone = 0; m.h = []; }
    this.rec.air = (this.rec.air || 0) + 1; this.a.radio(); this.a.flyby(); this.on.note && this.on.note('F-35s inbound'); this.on.buzz && this.on.buzz([20, 40, 20]);
  },
  // the last blow, or a lost fight: nothing else in the sky
  airOff() { const A = this.air; if (!A) return; for (const m of this.mis) m.on = 0; A.left = 0; this.misM.visible = false; if (A.k < LEAD) { A.on = 0; this.jetM.visible = this.doorM.visible = false; } },
  skyStep(dt, rt) {
    const A = this.air; if (!A) return; if (A.t > 0 && !this.cine) A.t = Math.max(0, A.t - dt); if (!A.on) return; const e = this.e, fx = this.fx, O = this._so, T = V3(), B = V3(), S = V3(A.d.z, 0, -A.d.x); A.k += dt; const k = A.k; if (k < LEAD) { A.c.x = damp(A.c.x, e.ac.pos.x, 3, dt); A.c.z = damp(A.c.z, e.ac.pos.z, 3, dt); }
    // she marks the target for them
    if (k > .15 && k < LEAD + .5 && this.hot() && !this.cine) { const a = this.p.ac.wp('upL').lerp(this.p.ac.wp('upR'), .5).add(V3(0, 9, 0)), b = this.target(e, 'chest', this.p.ac.pos), i = (.5 + .5 * Math.sin(k * 60)) * smooth(.15, .4, k); fx.ribbon(a, b, .32, .32, [1, .1, .06], .5 + .5 * i, .5 + .5 * i); fx.shine(b.x, b.y, b.z, 3.4, [1, .16, .1], 1 + 1.6 * i, 2); }
    // three of them
    this.jetM.visible = this.doorM.visible = 1; let far = 1; if (!A.wing && k > LEAD - .17 && A.left && !this.cine && this.hot()) { A.wing = 1; this.wingShot(); } if (A.shot && !A.up && k > LEAD + .22) { A.up = 1; this.lookUp(); } this.jets.forEach((j, n) => {
      const [x, back, y] = j.w; if (!j.free) { const s = -DROP - back + V0 * (k - LEAD); j.p.copy(A.c).addScaledVector(A.d, s).addScaledVector(S, x); j.p.y = y + 26 * smooth(-120, -420, s) + noise1(k * 2 + n * 5) * .8; j.bank = noise1(k * 1.4 + n * 9) * .07; j.pitch = -.05; if (s >= -DROP - back * .55) { j.free = 1e-4; } }
      if (j.free) { j.free += dt; const q = j.free, u = smooth(.1, 1.5, q); j.v = lerp(V0, 262, smooth(.1, 1.6, q)); j.pitch = (n ? .5 : .95) * u; j.bank = n ? (n === 1 ? 1 : -1) * 1.15 * smooth(.08, .7, q) : 0; j.yaw = A.yaw + (n ? (n === 1 ? -1 : 1) * .85 * smooth(.25, 1.9, q) : 0); j.d.set(Math.sin(j.yaw) * Math.cos(j.pitch), Math.sin(j.pitch), Math.cos(j.yaw) * Math.cos(j.pitch)); j.p.addScaledVector(j.d, j.v * dt); while (j.n < 4 && q > .02 + j.n * .055 && k - LEAD < 1.5) this.loose(n, j); } else j.d.copy(A.d);
      O.position.copy(j.p); O.rotation.set(-j.pitch, j.yaw, -j.bank); O.scale.setScalar(JS); O.updateMatrix(); this.jetM.setMatrixAt(n, O.matrix); const M = (j.m || (j.m = new THREE.Matrix4())).copy(O.matrix), ab = .55 + .45 * smooth(0, .5, j.free); if (j.p.distanceTo(A.c) < 760) far = 0;
      // bay doors
      j.open = smooth(SHUT, WIDE, k) * (1 - smooth(.42, .95, j.free)); const [D0, D1, D2] = this._dm; for (let i = 0; i < 4; i++) { const [hx, s, way, a] = DOORS[i]; D0.makeTranslation(s * hx, -1.075, 0); D1.makeRotationZ(-way * a * j.open); D0.multiply(D1); if (way < 0) { D2.makeRotationY(Math.PI); D2.elements[14] = -.4; D0.multiply(D2); } this.doorM.setMatrixAt(n * 4 + i, D1.multiplyMatrices(M, D0)); }
      // one flame, with the shock standing in it
      T.set(0, .05, -7.25).applyMatrix4(M); B.copy(T).addScaledVector(j.d, -(10 + 13 * ab) * rnd(.88, 1.1)); fx.ribbon(T, B, 1.25, .16, [1, .58, .28], 1.6 * ab, .05); fx.shine(T.x, T.y, T.z, 7 + 6 * ab, [1, .62, .32], .9 * ab, 0); for (let i = 0; i < 4; i++) { B.copy(T).addScaledVector(j.d, -(1.6 + i * 2.5)); fx.shine(B.x, B.y, B.z, 2.6 - i * .35, [1, .74, .46], (.9 - i * .18) * ab, 0); }
      const pull = smooth(.1, .5, Math.abs(j.bank) * .5 + j.pitch); for (const s of [1, -1]) { T.set(s * 5.3, .1, -2.7).applyMatrix4(M); B.copy(T).addScaledVector(j.d, -44); fx.ribbon(T, B, .7, .7, [.5, .55, .6], .2 * pull + .05, 0); if (pull > .3 && Math.random() < .5) { T.set(s * rnd(1.6, 4), .5, rnd(-2.4, .4)).applyMatrix4(M); fx.puffAt(T, V3(j.d.x * j.v * .8, j.d.y * j.v * .8, j.d.z * j.v * .8), { s0: 3, s1: 8, life: .26, a: .3 * pull, c: [.75, .78, .8], up: 0, drag: .5 }); } }
      if (!j.pass && this.g.cam.position.distanceTo(j.p) < 190) { j.pass = 1; this.shake(.14); } });
    this.jetM.instanceMatrix.needsUpdate = this.doorM.instanceMatrix.needsUpdate = true;
    // and what they brought
    let up = 0; for (let i = A.tr.length - 1; i >= 0; i--) { const q = A.tr[i]; q.t += dt; if (q.t > 1.1) A.tr.splice(i, 1); else this.wake(q.h, 1 - q.t / 1.1, q.t); } for (const m of this.mis) {
      if (m.on && m.h.length > 1) this.wake(m.h, 1, 0);
      // still hanging in the bay
      if (!m.on) { const j = this.jets[m.i >> 2]; if (!m.gone && A.left && j.open > .05 && j.m) { up = 1; O.position.set(RAIL[m.i % 4], -.96, -.15).applyMatrix4(j.m); O.quaternion.setFromRotationMatrix(this._dm[0].extractRotation(j.m)); O.scale.setScalar(1.1); } else O.scale.setScalar(0); O.updateMatrix(); this.misM.setMatrixAt(m.i, O.matrix); continue; } up = 1; m.t += dt; const h = SPOT[m.i % 12], tg = this.target(e, e.st === 'down' && h === 'head' ? 'waist' : h, m.from); tg.addScaledVector(S, m.ox); tg.y += m.oy; const to = T.subVectors(tg, m.p), L = to.length();
      if (m.t < .13) { m.v.y -= 60 * dt; m.p.addScaledVector(m.v, dt); } else {
        if (!m.lit) { m.lit = 1; fx.flash(m.p, 9, FIRE, 4, .1); m.last.copy(m.p); } m.sp = Math.min(236, m.sp + 330 * dt); const w = Math.min(1, L / 70) * .34, a = m.t * 7 + m.ph; B.copy(to).divideScalar(L || 1); B.addScaledVector(S, Math.cos(a) * w); B.y += Math.sin(a) * w * .8; B.normalize().multiplyScalar(m.sp); m.v.lerp(B, 1 - Math.exp(-dt * (lerp(3.4, 9, smooth(.1, .5, m.t)) + 26 * smooth(62, 18, L)))).setLength(m.sp); m.p.addScaledVector(m.v, dt); const d = B.copy(m.v).normalize(), tail = m.p.clone().addScaledVector(d, -2.8); fx.ribbon(tail, tail.clone().addScaledVector(d, -9 * rnd(.8, 1.2)), .8, .1, FIRE, 1.7, .1); fx.shine(tail.x, tail.y, tail.z, 5.5, FIRE, 1.1, 0);
        const st = 15; if (m.h.length < 2 || m.h[1].distanceTo(m.p) > 11) { m.h.unshift(m.p.clone()); if (m.h.length > 10) m.h.pop(); } else m.h[0].copy(m.p); while (m.last.distanceTo(m.p) > st) { m.last.addScaledVector(V3().subVectors(m.p, m.last).normalize(), st); fx.puffAt(m.last, V3(rnd(-1.4, 1.4), rnd(-1, 1.6), rnd(-1.4, 1.4)), { s0: 2, s1: rnd(6, 10), life: rnd(1.2, 2.1), a: .34, c: [.5, .51, .53], up: .6, drag: 1.4, wind: .8, soft: 4 }); } }
      if (L < m.sp * .24 && A.first === 0) { A.first = 1; this.a.brace(1, .26); }
      const near = L < Math.max(6, m.sp * dt * 1.4) || L < 26 && to.dot(m.v) < 0 || m.t > 1.7 && L < 60, dead = m.t > 2.4 || m.p.y < 1; if (near || dead) { m.on = 0; A.tr.push({ h: m.h, t: 0 }); m.h = []; this.strikeHit(m, near ? tg : m.p.clone(), near, h); O.scale.setScalar(0); O.updateMatrix(); this.misM.setMatrixAt(m.i, O.matrix); continue; }
      B.copy(m.p).add(m.v); O.position.copy(m.p); O.scale.setScalar(1.15); O.lookAt(B); O.updateMatrix(); this.misM.setMatrixAt(m.i, O.matrix); }
    this.misM.visible = !!up; this.misM.instanceMatrix.needsUpdate = true; if (k > LEAD + 1 && !up && far || k > 9) { A.on = 0; this.jetM.visible = this.doorM.visible = this.misM.visible = false; for (const j of this.jets) j.pass = 0; }
  },
  // the line of smoke each one leaves, lit from inside by its own motor
  wake(h, k, t) { for (let i = 0; i < h.length - 1; i++) { const a = 1 - i / 9, b = 1 - (i + 1) / 9; this.fx.ribbon(h[i], h[i + 1], 1 + i * .3 + t * 2.4, 1 + (i + 1) * .3 + t * 2.4, i < 1 ? [.8, .55, .36] : [.4, .42, .46], .2 * a * k, .2 * Math.max(0, b) * k); } },
  loose(n, j) { // one out of the bay
    const A = this.air, i = n * 4 + j.n++; const m = this.mis[i]; if (!m || !A.left) return; const M = this._so.matrix.clone(), O = this._so; O.position.copy(j.p); O.rotation.set(-j.pitch, j.yaw, -j.bank); O.scale.setScalar(JS); O.updateMatrix(); M.copy(O.matrix); const x = RAIL[(j.n - 1) % 4]; m.on = m.gone = 1; m.t = 0; m.lit = 0; m.sp = 150; m.p.set(x, -1.05, -.15).applyMatrix4(M); m.from = this.p.ac.pos.clone().lerp(A.c, .1); m.ox = rnd(-7, 7); m.oy = rnd(-6, 7); m.v.copy(j.d).multiplyScalar(150).addScaledVector(V3(A.d.z, 0, -A.d.x), Math.sign(x) * rnd(3, 14)); m.v.y -= 15; m.last.copy(m.p); m.h = []; A.shot = 1; this.a.fox(i, this.pan(m.p));
  },
  // up there with them: one long look at the leader as the doors come open and the first of it drops clear
  wingShot() {
    const A = this.air, j = this.jets[0], D = A.d.clone(), s = this.watch(A.c, D), S = V3(D.z * s, 0, -D.x * s); this.bullet(.21, 1.75, { in: .04, out: .1, must: 1, over: 1, cut: 1, mute: 1, cam: (V, B) => { const po = this.port, u = ease.io(sat(V.age / 1.8)), az = lerp(.55, 1.5, u), el = lerp(.08, -.40, u), R = (po ? 50 : 29) * lerp(1, .92, u), c = Math.cos(el) * R; V.p.copy(j.p).addScaledVector(D, Math.cos(az) * c).addScaledVector(S, Math.sin(az) * c); V.p.y = j.p.y + Math.sin(el) * R; V.t.copy(j.p).addScaledVector(D, po ? lerp(0, 2.5, u) : lerp(-3, -1, u)); V.t.y = j.p.y - lerp(0, 1.4, u); V.fov = po ? 58 : 46; V.at = j.p; } });
  },
  // the player's own view of it: low behind her shoulder, looking up as they go over
  lookUp() {
    const A = this.air, a = this.p.ac.pos, D = A.d.clone(), s = this.watch(A.c, D), S = V3(D.z * s, 0, -D.x * s), P = V3(), c = A.c.clone(), dd = clamp(this.dist, 44, 100); this.bullet(.26, .95, { in: .02, out: .35, must: 1, over: 1, cut: 1, cam: (V, B) => { const po = this.port, k = V.age; P.copy(c).addScaledVector(D, -(dd + (po ? 58 : 50)) + 4 * k).addScaledVector(S, po ? 50 : 56); V.p.copy(P); V.p.y = 7; V.t.copy(c).addScaledVector(D, -dd * .42).addScaledVector(S, po ? 7 : 4); V.t.y = lerp(103, 82, smooth(.1, 1.4, k)); V.fov = (po ? 84 : 68) - 2 * k; V.at = a; } });
  },
  strikeHit(m, at, on, h) {
    const A = this.air, e = this.e, fx = this.fx, dir = V3(m.v.x, 0, m.v.z).normalize(), last = --A.left <= 0, n = A.hits++, big = last || n === 0; fx.explosion(at, big ? 14 : rnd(9, 12), [1, .46, .12], .42); fx.sparks(at, 16, 46, SPARK, dir.clone().negate(), .2); fx.smoke(at.clone().add(V3(0, 4, 0)), 1.1, { c: SMOKE }); this.a.burst(big ? 1.3 : rnd(.95, 1.1), this.pan(at)); if (n % 4 === 0 || last) this.a.boom(n ? .85 : 1.1, this.pan(at)); this.shake(big ? .5 : .2); this.quake(e.ac.pos, big ? 1.1 : .3, { t: .8 }); this.on.buzz && this.on.buzz(big ? 2 : .8); if (at.y < 6) { fx.splash(V3(at.x, 0, at.z), 14, 1.5); this.g.water.poke(at.x, at.z, 14, 5); } this.wreck(at.clone(), 10, dir, 1, { y0: at.y - 10, y1: at.y + 10 });
    if (n === 0) { this.w.flash(.4, V3(dir.x, .3, dir.z)); this.g.punch = .2; if (on) this.bullet(.2, 1.15, { in: .03, out: .7, must: 1, over: 1, at: at.clone(), cam: this.close(e.ac.wp('chest'), A.d, { a0: -.62, turn: .3, r: 112, up: -30, ty: 4, fov: 54, ahead: -13 }) }); }
    if (!on || !this.hot() && e.st !== 'air' && e.st !== 'held') return; let dm = 264 / this.NM; if (e.st === 'air' || e.st === 'held') dm = Math.min(dm, Math.max(0, e.hp - 1)); const cur = e.st; this.chip(dm, at, dir, 1, { stag: 7, gain: .06 }); if (e.st === 'finish' || cur === 'air' || cur === 'held') return; e.fig.mark(h === 'head' ? 'head' : h === 'waist' ? 'waist' : 'chest', at, 7); this.ripple(at, .7); e.ac.flinch(dir, big ? 1.5 : .7); if (cur !== 'down') e.ac.push(dir, big ? 12 : 4); e.burn = Math.max(e.burn || 0, 2.6); e.burnC = [1, .42, .1]; if (n === 0) { this.cry('pain', 1.15, { force: 1, hard: 1 }); if (!['down', 'stagger', 'pinned', 'blind'].includes(cur)) { e.cur = null; e.st = 'hurt'; e.t = 0; this.warn = null; e.ac.play(K.hurt, { rate: .62 }); } }
    if (last && !['down', 'stagger', 'pinned'].includes(e.st)) this.stagger();
  }
};
