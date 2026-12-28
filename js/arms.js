// The weapons a machine folds away: what slides, what turns, what runs along the blade, and the burner on her elbow.
import * as THREE from 'three';
import { V3, clamp, lerp, sat, smooth, damp } from './util.js';
import { BUILD } from './build.js';

const _a = V3(), _b = V3(), _c = V3(), _n = V3(), _t = V3(), _m = new THREE.Matrix4(), _k = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V3(1, 1, 1), SPACE = [2.05, 3.0, 2.5];
// a frame with y along a tool and z on the side that should look up
const frame = (y, up, m) => { _n.copy(up).addScaledVector(y, -up.dot(y)); if (_n.lengthSq() < 1e-5) _n.set(0, 0, 1).addScaledVector(y, -y.z); _n.normalize(); _t.crossVectors(y, _n); return m.makeBasis(_t, y, _n); };

export class Arms {
  constructor(fig, app) {
    const K = fig.arms, B = fig.B; this.f = fig; this.K = K; this.saw = { k: 0, to: 0, tooth: 0, v: 0, ph: 0, load: 0 }; this.gun = { k: 0, to: 0, spin: 0, turn: 0 }; this.jet = { k: 0, to: 0, heat: 0, burn: 0, n: K.punch.n }; this.elbow = V3();
    this.rest = {}; for (const n of ['sw1', 'sw2', 'sw3', 'cn1', 'cn2', 'nz']) this.rest[n] = B[n].position.clone(); this.sl = [...K.saw.slide, ...K.gun.slide].map(v => V3(...v)); this.hg = V3(...K.gun.hinge[0]).normalize(); this.bore = V3(...K.gun.dir).normalize(); this.pdir = V3(...K.punch.dir).normalize(); this.stow = V3(...K.punch.slide); this.doors = (K.punch.doors || []).map(([n, x, y, z, a]) => ({ b: B[n], ax: V3(x, y, z).normalize(), a }));
    // the chain's track: out along one edge of the blade, round the nose, home along the other, and back through the housing
    const P = K.saw.path.map(p => V3(...p)), n = P.length, ax = P[1].clone().sub(P[0]).normalize(), F = V3(...K.saw.flat).normalize(); P.push(P[n - 1].clone().lerp(P[0], .24).addScaledVector(ax, -2.6), P[n - 1].clone().lerp(P[0], .76).addScaledVector(ax, -2.6)); const L = [0]; for (let i = 0; i < P.length; i++) L.push(L[i] + P[i].distanceTo(P[(i + 1) % P.length])); const tot = this.len = L[P.length], N = 300, at = (s, o) => { s = ((s % tot) + tot) % tot; let i = 0; while (L[i + 1] < s) i++; return o.copy(P[i]).lerp(P[(i + 1) % P.length], (s - L[i]) / (L[i + 1] - L[i])); };
    const mid = P.reduce((a, p) => a.add(p), V3()).divideScalar(P.length); this.track = Array.from({ length: N }, (_, i) => { const s = i / N * tot, p = at(s, V3()), t = at(s + .9, V3()).sub(at(s - .9, _a)).normalize(), o = V3().crossVectors(t, F).normalize(); return { p, t, o }; }); { const q = this.track[20]; if (q.o.dot(_a.copy(q.p).sub(mid)) < 0) for (const w of this.track) w.o.negate(); } this.flat = F;
    const id = ['halcyon', 'bessemer', 'stevedore'].indexOf(fig.spec.id); { const q = BUILD[fig.spec.id] || {}, k = (q[K.saw.arm] || q).fo || q.fo || [1, 1, 1]; this.big = Math.sqrt(k[0] * k[1]); } this.n = Math.round(tot / SPACE[id] / this.big); const T = this.teeth = new THREE.InstancedMesh(app.geo.tooth(id), app.simple(), this.n); T.frustumCulled = false; T.castShadow = T.receiveShadow = true; T.visible = false; B['fo' + K.saw.arm].add(T);
    // where to throw sparks from: a point part way along the blade, and its tip
    let far = this.track[0]; const base = _a.copy(P[0]).lerp(P[n - 1], .5).clone(); for (const q of this.track) if (q.p.distanceTo(base) > far.p.distanceTo(base)) far = q; this.tipL = far.p.clone(); this.rootL = base;
  }
  reset() { this.saw.k = this.saw.to = this.saw.tooth = this.saw.v = this.saw.load = this.gun.k = this.gun.to = this.gun.spin = 0; Object.assign(this.jet, { k: 0, to: 0, heat: 0, burn: 0 }); const B = this.f.B; for (const n in this.rest) B[n].position.copy(this.rest[n]); this.teeth.visible = false; B.nz.position.add(this.stow); for (const d of this.doors) d.b.quaternion.identity(); this.f.show(9, 1); this.f.show(10, 0); this.f.show(11, 0); if (this.f.u.uJet) this.f.u.uJet.value = .02; }
  bone(w) { return this.f.B['fo' + this.K[w].arm]; }
  // points on the drawn blade, in the world: 0 where it leaves the housing, 1 at the nose
  blade(k, out = V3()) { return out.copy(this.rootL).lerp(this.tipL, k).applyMatrix4(this.bone('saw').matrixWorld); }
  // ---- the engine in the back of her elbow. k: 0 shut, 1 doors out and the nozzle up between them. heat: what it still glows with
  run(on) { this.jet.to = on ? 1 : 0; }
  // where the flame comes out, and which way it blows: straight back along the forearm
  nozzle(i, out = V3()) { return this.f.at('burn' + i, out); }
  blast(out = V3()) { return out.copy(this.pdir).negate().transformDirection(this.bone('punch').matrixWorld); }
  // called once the arms are posed: slide the hardware, then let the fist go its own way
  step(dt) {
    const B = this.f.B, S = this.saw, G = this.gun, R = this.rest, u = this.f.u.uGone.value; S.k = S.to > S.k ? Math.min(S.to, S.k + dt / .62) : Math.max(S.to, S.k - dt / .5); G.k = G.to > G.k ? Math.min(G.to, G.k + dt / .5) : Math.max(G.to, G.k - dt / .55); if ((S.k > 0) === (u[11] > 0)) this.f.show(11, S.k > 0); if ((G.k > 0) === (u[10] > 0)) this.f.show(10, G.k > 0);
    if (S.k > 0) { const e = [smooth(0, .42, S.k), smooth(.27, .72, S.k), smooth(.55, 1, S.k)]; for (let i = 0; i < 3; i++) B['sw' + (i + 1)].position.copy(R['sw' + (i + 1)]).addScaledVector(this.sl[i], e[i] - 1); }
    S.tooth = damp(S.tooth, S.k > .97 && S.to ? 1 : 0, S.to ? 9 : 26, dt); S.v = damp(S.v, S.to && S.k > .97 ? 24 + 26 * S.load : 0, 3.4, dt); S.ph = (S.ph + S.v * dt) % this.len; const T = this.teeth; T.visible = S.tooth > .02;
    if (T.visible) { const N = this.track.length, n = this.n; for (let i = 0; i < n; i++) { const x = ((i / n + S.ph / this.len) % 1) * N, a = this.track[Math.floor(x)], b = this.track[(Math.floor(x) + 1) % N], f = x - Math.floor(x); _t.copy(a.t).lerp(b.t, f).normalize(); _n.copy(a.o).lerp(b.o, f).normalize(); _c.crossVectors(_n, _t); _m.makeBasis(_c, _n, _t); _a.copy(a.p).lerp(b.p, f).addScaledVector(_n, (S.tooth - 1) * 1.2); _m.setPosition(_a); { const z = Math.min(1, S.tooth / .99) * this.big; _m.scale(_s.set(z, z, z)); } T.setMatrixAt(i, _m); } T.instanceMatrix.needsUpdate = true; _s.set(1, 1, 1); }
    if (G.k > 0) { const a = smooth(0, .6, G.k), b = smooth(.35, .9, G.k), h = smooth(.5, 1, G.k) * this.K.gun.hinge[1] * (this.K.gun.arm === 'L' ? 1 : -1); B.cn1.position.copy(R.cn1).addScaledVector(this.sl[3], a - 1).addScaledVector(this.bore, -(G.kick || 0) * 2.6); B.cn2.position.copy(R.cn2).addScaledVector(this.sl[4], b - 1).addScaledVector(this.bore, -(G.kick || 0) * 3.4); B.cp1.quaternion.setFromAxisAngle(this.hg, -h); B.cp2.quaternion.setFromAxisAngle(this.hg, h); G.turn += G.spin * dt; B.cn2.quaternion.setFromAxisAngle(this.bore, G.turn); G.kick = damp(G.kick || 0, 0, 8, dt); }
    { const J = this.jet; J.k = J.to > J.k ? Math.min(J.to, J.k + dt / .30) : Math.max(J.to, J.k - dt / .8); const e = smooth(.30, .95, J.k), o = smooth(0, .62, J.k) * 1.10 - .10 * smooth(.62, 1, J.k) + (J.burn > .05 ? Math.sin(performance.now() * .09) * .012 * J.burn : 0); B.nz.position.copy(R.nz).addScaledVector(this.stow, 1 - e); for (const d of this.doors) d.b.quaternion.setFromAxisAngle(d.ax, d.a * o); J.heat = Math.max(J.burn, J.heat * Math.exp(-dt * .75)); if (this.f.u.uJet) this.f.u.uJet.value = .02 + J.k * .10 + J.heat * 1.5 + J.burn * 1.2; }
    this.bone('punch').updateWorldMatrix(true, false); this.elbow.setFromMatrixPosition(this.bone('punch').matrixWorld);
  }
}
