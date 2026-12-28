// What the fight does to the street. A blow that goes into the ground takes some of it out: a hole with a lip, the road round it cracked and tipped, plates of paving
// thrown up and left lying, earth and water where there was none. This is where the blow is turned into all of that.
import * as THREE from 'three';
import { G, patch } from './gfx.js';
import { slab, paving, clod } from './earth.js';
import { V3, clamp, lerp, smooth, TAU } from './util.js';

// earth in the air: near enough, and it does not swim as it turns
const lumpMat = () => patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, metalness: 0 }), { key: 'lump', vpars: 'varying vec3 vO;', vbegin: 'vO=position;', fpars: 'varying vec3 vO;uniform sampler2D tGrunge;', fmap: 'vec4 g=texture2D(tGrunge,vO.xy*.31+vO.z*.23),g2=texture2D(tGrunge,vO.zx*.9+vO.y*.4);diffuseColor.rgb=mix(vec3(.050,.034,.022),vec3(.135,.095,.062),g.b*.7+g2.r*.4)*mix(.55,1.15,g2.a)*mix(1.,.7,uWet);xRough=.95;' });
const rnd = (a, b) => a + (b - a) * Math.random(), _q = new THREE.Quaternion(), _v = V3(), _w = V3(), _m = new THREE.Matrix4(), _s = V3();
const KIND = [[5.6, 1, 14], [4.2, 2, 18], [2.9, 0, 26], [1.7, 2, 40]]; // how big, what was painted on it, how many of them there can be
export const EARTH = [.135, .105, .078], STONE = [.40, .375, .34];

export const Tear = {
  tearStart() {
    this.jobs = []; const lo = this.g.q.plain ? .5 : 1, G3 = this.plates = new THREE.Group(), mt = this._pm = paving(), mc = this._cm = lumpMat(); this.pl_ = KIND.map(([R, pt, n], i) => { const N = Math.max(6, Math.round(n * lo)), M = new THREE.InstancedMesh(slab(31 + i * 5, R, pt), mt, N); M.frustumCulled = false; M.castShadow = i < 3; M.receiveShadow = true; M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); _m.makeScale(0, 0, 0); for (let k = 0; k < N; k++) M.setMatrixAt(k, _m); M.visible = false; G3.add(M); if (i > 1) this.g.hideInMirror.push(M); return { M, R, N, n: 0, L: Array.from({ length: N }, () => null) }; });
    { const N = Math.round(90 * lo), M = new THREE.InstancedMesh(clod(4, 1), mc, N); M.frustumCulled = false; M.receiveShadow = true; M.visible = false; M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); _m.makeScale(0, 0, 0); for (let k = 0; k < N; k++) M.setMatrixAt(k, _m); G3.add(M); this.g.hideInMirror.push(M); this.clods = { M, N, n: 0, L: Array.from({ length: N }, () => ({ on: 0, p: V3(), v: V3(), e: new THREE.Euler(), w: V3(), s: 1 })) }; } G3.traverse(o => { if (o.isMesh) o.renderOrder = -5; }); this.g.scene.add(G3);
  },
  tearEnd() { if (!this.plates) return; this.g.scene.remove(this.plates); const h = this.g.hideInMirror; this.plates.traverse(o => { if (o.isInstancedMesh) { const i = h.indexOf(o); if (i >= 0) h.splice(i, 1); o.geometry.dispose(); o.dispose(); } }); this._pm.dispose(); this._cm.dispose(); this.plates = null; this.pl_ = this.clods = null; },
  // what the city and the harbour have to say when they are hit
  tearHooks() {
    const c = this.w.city, P = this.w.port, far = p => clamp(1.35 - this.g.cam.position.distanceTo(p) / 320, .15, 1); c.onFall = (at, H) => { const k = far(at); this.a.groan(1.3); this.a.crumble(1.2 * k, this.pan(at)); this.quake(at, clamp(H / 90, .3, .9), { t: 1.4 }); };
    c.onCrash = (at, n, hit) => { const k = clamp(Math.cbrt(n) / 7, .2, 1.4) * far(at); this.a.fall(.5 + k); this.a.crumble(k, this.pan(at)); this.quake(at, .25 + .9 * k, { t: .8 }); this.shake(.16 + .4 * k); if (n > 30) this.soon(() => this.dent(V3(at.x, 0, at.z), clamp(Math.cbrt(n) * 1.5, 5, 13), clamp(n / 260, .6, 2.4), { n: 4, quiet: 1 })); };
    if (!P) return; P.onSnap = at => { this.a.groan(1.4); this.a.clank(1.5); this.a.crack(1); this.quake(at, .5, { t: .6 }); }; P.onClang = () => this.a.clank(.75); P.onCrash = at => { const k = far(at); this.a.fall(.7 + .4 * k); this.a.clank(1.4); this.quake(at, .95 * k, { t: .8 }); this.shake(.38 * k); this.soon(() => this.dent(V3(at.x, 0, at.z), 9, 1.3, { n: 5, quiet: 1 })); };
    P.onBlast = at => { const e = this.e, a = e.ac, m = this.p.ac, c1 = [1, .46, .12]; this.fx.explosion(at, 27, c1, 1.15, { trails: 1.7 }); this.later(.13, () => this.p && this.fx.explosion(V3(at.x + rnd(-6, 6), at.y + 24, at.z + rnd(-6, 6)), 19, c1, .9)); this.a.boom(1.5, this.pan(at)); this.a.crack(1); this.quake(at, 1.7, { t: 1.1 }); this.shake(.72); this.g.punch = .24; this.wreck(V3(at.x, 8, at.z), 30, V3(rnd(-1, 1), 0, rnd(-1, 1)).normalize(), 1.2); for (const q of [a, m]) { const d = V3(q.pos.x - at.x, 0, q.pos.z - at.z), l = d.length(); if (l > 62 || !this.p || this.over) continue; d.divideScalar(l || 1); if (q === a && !['held', 'air', 'dead', 'intro'].includes(e.st)) this.hurtFoe(190 * (1 - l / 95), 34, d, .9, a.wp('chest'), { h: 'chest', push: 14 }); else if (q === m && !q.hold) q.flinch(d, .5); } };
  },
  // things that can wait a frame or two take turns
  soon(fn) { (this.jobs || (this.jobs = [])).push(fn); },
  // how high the street is just there; and is it under water?
  street(p) { const L = this.w.land; return L.at(p.x, p.z); },
  afloat(p, d = .06) { const L = this.w.land; return L.wet(p.x, p.z) - (L.at(p.x, p.z) + L.road) > d; },
  // the ground gives way. q where, r how wide, d how deep; o as for Land.dig, and n: plates thrown, v: how hard, quiet: no dust
  dent(q, r, d, o = {}) {
    const L = this.w && this.w.land; if (!L || !this.pl_) return 0; if (L.wet(q.x, q.z) - L.at(q.x, q.z) > 1.5) return 0; const had = L.read(L.B, q.x, q.z) - L.at(q.x, q.z), moved = L.dig(q.x, q.z, r, d, o); if (d < .9) return moved; const X = (o.x1 ?? q.x) - q.x, Z = (o.z1 ?? q.z) - q.z, v = o.v ?? 1, fresh = 1 - smooth(1, 5, had), n = Math.round((o.n ?? r * .55) * (.35 + .65 * fresh) * (this.g.q.plain ? .6 : 1));
    for (let i = 0; i < n; i++) { const t = Math.random(), a = Math.random() * TAU, e = r * rnd(.75, 1.25), c = Math.cos(a), s = Math.sin(a), k = Math.min(3, Math.floor(Math.pow(Math.random(), 1.25) * 4 * (r > 9 ? .95 : 1.3))); this.plate(k, q.x + X * t + c * e, q.z + Z * t + s * e, c * rnd(4, 13) * v, rnd(6, 17) * v * (k > 1 ? 1.25 : .8), s * rnd(4, 13) * v); }
    for (let i = 0; i < r * 1.6; i++) { const t = Math.random(), a = Math.random() * TAU, c = Math.cos(a), s = Math.sin(a), e = r * rnd(.1, .8); this.clodAt(q.x + X * t + c * e, q.z + Z * t + s * e, c * rnd(3, 17) * v, rnd(9, 26) * v, s * rnd(3, 17) * v, rnd(.5, 1.9)); }
    if (!o.quiet) this.spout(q, r, clamp(d * .3, .4, 1.6) * v, X, Z); L.heave(q.x + X / 2, q.z + Z / 2, clamp(d * .24, .25, 1.35)); if (this.ph) this.ph.hop(q.x + X / 2, q.z + Z / 2, r * 2.4 + 12, 5 + d * 2.2); return moved;
  },
  // earth and broken road going up
  spout(q, r, k, X = 0, Z = 0) {
    const fx = this.fx, y = this.street(q), n = Math.round((5 + r * .5) * (this.g.q.plain ? .6 : 1)); for (let i = 0; i < n; i++) { const t = Math.random(), a = Math.random() * TAU, c = Math.cos(a), s = Math.sin(a), e = r * rnd(.2, 1.0), up = rnd(10, 34) * k; fx.puffAt(V3(q.x + X * t + c * e, y + rnd(0, 3), q.z + Z * t + s * e), V3(c * rnd(5, 18) * k, up, s * rnd(5, 18) * k), { s0: 2 + r * .10, s1: r * rnd(.55, 1.0) * (.7 + .4 * k), life: rnd(1.1, 2.4), a: .5, c: Math.random() < .6 ? EARTH : STONE, up: -9, drag: 1.2, soft: 5 }); }
    for (let i = 0; i < n * 1.6; i++) { const t = Math.random(), a = Math.random() * TAU, c = Math.cos(a), s = Math.sin(a); fx.streak(V3(q.x + X * t + c * r * .5, y + 1, q.z + Z * t + s * r * .5), V3(c * rnd(6, 26) * k, rnd(18, 52) * k, s * rnd(6, 26) * k), { life: rnd(.9, 2.1), w: rnd(.25, .8), len: .02, g: 34, c: [.05, .04, .032], a: .9 }); }
  },
  plate(k, x, z, vx, vy, vz) {
    const P = this.pl_[k], i = P.n++ % P.N, L = this.w.land, o = P.L[i] || (P.L[i] = { p: V3(), q: new THREE.Quaternion(), v: V3(), w: V3() }), R = P.R; if (o.b && this.ph) this.ph.drop(o.b); o.b = null; o.p.set(x, L.at(x, z) + 1.4, z); o.q.setFromEuler(new THREE.Euler(rnd(-.8, .8), Math.random() * TAU, rnd(-.8, .8))); o.v.set(vx, vy, vz); o.w.set(rnd(-2.6, 2.6), rnd(-1, 1), rnd(-2.6, 2.6)); o.t = 0; o.on = 1; o.h = 0; if (this.ph) o.b = this.ph.thing(o, R * 1.5, 1.35, R * 1.35, { dens: .5, top: 45 }); P.M.visible = true;
  },
  clodAt(x, z, vx, vy, vz, s) { const C = this.clods, c = C.L[C.n++ % C.N]; c.on = 1; c.p.set(x, this.w.land.at(x, z) + .5, z); c.v.set(vx, vy, vz); c.w.set(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4)); c.s = s; C.M.visible = true; },
  tearStep(dt) {
    if (!this.pl_) return; if (this.jobs && this.jobs.length) this.jobs.shift()(); const L = this.w.land; for (const P of this.pl_) { let ch = 0; for (let i = 0; i < P.N; i++) { const o = P.L[i]; if (!o || !o.on) continue; if (o.b && this.ph) { if (!this.ph.moving(o.b) && o.t > .3) continue; this.ph.read(o.b, o.p, o.q); o.t += dt; if (o.t > 9) this.ph.still(o.b); } else { o.t += dt; if (o.h) continue; o.v.y -= 20 * dt; o.p.addScaledVector(o.v, dt); const g = L.at(o.p.x, o.p.z) + .2; const l = o.w.length(); if (l > .01) o.q.premultiply(_q.setFromAxisAngle(_v.copy(o.w).divideScalar(l), l * dt)); if (o.p.y < g) { o.p.y = g; o.v.multiplyScalar(.3); o.w.multiplyScalar(.3); if (o.v.y < 0) o.v.y *= -.5; if (o.v.lengthSq() < 3) o.h = 1; } } if (o.p.y < -30) o.on = 0; _m.compose(o.p, o.q, _s.setScalar(o.on ? 1 : 0)); P.M.setMatrixAt(i, _m); ch = 1; } if (ch) P.M.instanceMatrix.needsUpdate = true; }
    const C = this.clods; let ch = 0; for (let i = 0; i < C.N; i++) { const c = C.L[i]; if (!c.on) continue; ch = 1; c.v.y -= 26 * dt; c.p.addScaledVector(c.v, dt); c.e.x += c.w.x * dt; c.e.y += c.w.y * dt; c.e.z += c.w.z * dt; const g = L.at(c.p.x, c.p.z) + L.road + .3; if (c.p.y < g) { c.p.y = g; c.on = 0; } _m.compose(c.p, _q.setFromEuler(c.e), _s.setScalar(c.s)); C.M.setMatrixAt(i, _m); } if (ch) C.M.instanceMatrix.needsUpdate = true;
  },
  // every step leaves its mark, and a heavy one leaves a hole
  mark(p, k, r) { const L = this.w.land; if (!L || L.wet(p.x, p.z) - L.at(p.x, p.z) > 1.5) return; if (this.clock - (this.trT || 0) < .12) return; this.trT = this.clock; L.dig(p.x, p.z, r, .22 + .34 * k, { rim: .5, crack: .42 + .3 * k, max: 3.4, top: .5 }); if (k > .5) for (let i = 0; i < 3 * k; i++) { const a = Math.random() * TAU; this.clodAt(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, Math.cos(a) * rnd(3, 8), rnd(4, 10), Math.sin(a) * rnd(3, 8), rnd(.3, .9)); } },
  // what a body lying here is lying in
  bed(ac) { const L = this.w && this.w.land; if (!L) return 0; let g = 0; for (const n of ['chest', 'pelvis', 'waist']) { ac.wp(n, _w); g += L.at(_w.x, _w.z); } return clamp(g / 3, -7, 2); },
  // plates out of the way of a lens
  sweepPlates(x0, z0, x1, z1, r) { if (!this.pl_) return; const X = x1 - x0, Z = z1 - z0, L = X * X + Z * Z || 1; for (const P of this.pl_) { let ch = 0; for (let i = 0; i < P.N; i++) { const o = P.L[i]; if (!o || !o.on) continue; const t = clamp(((o.p.x - x0) * X + (o.p.z - z0) * Z) / L, 0, 1); if (Math.hypot(o.p.x - x0 - X * t, o.p.z - z0 - Z * t) > r) continue; o.on = 0; if (o.b && this.ph) this.ph.drop(o.b); o.b = null; _m.makeScale(0, 0, 0); P.M.setMatrixAt(i, _m); ch = 1; } if (ch) P.M.instanceMatrix.needsUpdate = true; } }
};
