// Weight and contact, worked out by Jolt Physics (Jorrit Rouwe and others, MIT: github.com/jrouwe/JoltPhysics, in its WebAssembly build, jolt-physics on npm).
// Every hull and hide is in here as the same measured balls the fight collides with, moved by the animation; masonry, cars and whatever else is loose is
// thrown about by them. And a limb can be let go: then it has its own weight, muscles that pull it back toward the pose, and a street to land on.
import * as THREE from 'three';
import { V3, clamp, damp } from './util.js';

let J = null, wait = null;
export const wakePhysics = () => wait || (wait = import('../lib/jolt.js').then(m => m.default({ locateFile: () => new URL('../lib/jolt.wasm', import.meta.url).href })).then(j => (J = j)).catch(e => { console.warn('no physics engine here: falling back to the simple kind', e); return null; }));
export const physicsReady = () => !!J;

const STILL = 0, LOOSE = 1, STEEL = 2, HIDE = 3, LIMB = 4, STREET = 5, LAYERS = 6, PAIRS = [[STILL, LOOSE], [LOOSE, LOOSE], [LOOSE, STEEL], [LOOSE, HIDE], [LOOSE, LIMB], [LIMB, STREET], [LIMB, STEEL], [LIMB, STILL]];
export const GRAV = 16; // a little more than life, or things this size would seem to hang
// how far each joint gives when nothing holds it: bend one way, bend the other, twist
const GIVE = { ne: [.55, .55, .3], he: [.7, .7, .4], ja: [.5, .2, .1], up: [1.5, 1.5, .8], fo: [1.35, 1.35, .5], ha: [.9, .9, .5], th: [1.0, .8, .4], sh: [1.2, .9, .3], ft: [.7, .5, .3], to: [.5, .3, .2], t1: [.45, .45, .2], t: [.6, .6, .25] };
const GROUP = n => /^t\d/.test(n) ? 'tail' : /^(neck|head|jaw)$/.test(n) ? 'head' : /^(up|fo|ha)/.test(n) ? 'arm' + n[2] : /^(th|sh|ft|to)/.test(n) ? 'leg' + n[2] : '';
const LIMIT = 7.5; // radians a second
const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _m = V3(), _s = V3();

export class World {
  constructor(o = {}) {
    const s = new J.JoltSettings(), f = new J.ObjectLayerPairFilterTable(LAYERS), b = new J.BroadPhaseLayerInterfaceTable(LAYERS, 2), l0 = new J.BroadPhaseLayer(0), l1 = new J.BroadPhaseLayer(1); for (const [x, y] of PAIRS) f.EnableCollision(x, y);
    for (let i = 0; i < LAYERS; i++) b.MapObjectToBroadPhaseLayer(i, i === STILL || i === STREET ? l0 : l1); s.mMaxWorkerThreads = 0; s.mMaxBodies = 1600; s.mMaxBodyPairs = 6144; s.mMaxContactConstraints = 3072; s.mObjectLayerPairFilter = f; s.mBroadPhaseLayerInterface = b; s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(b, 2, f, LAYERS);
    this.w = new J.JoltInterface(s); J.destroy(s); J.destroy(l0); J.destroy(l1); this.ps = this.w.GetPhysicsSystem(); this.bi = this.ps.GetBodyInterfaceNoLock(); this.v = new J.Vec3(0, 0, 0); this.u = new J.Vec3(0, 0, 0); this.r = new J.RVec3(0, 0, 0); this.q = new J.Quat(0, 0, 0, 1); this.I = new J.Quat(0, 0, 0, 1);
    this.v.Set(0, -GRAV, 0); this.ps.SetGravity(this.v); { const S = this.ps.GetPhysicsSettings(); S.mNumVelocitySteps = 5; S.mNumPositionSteps = 1; S.mTimeBeforeSleep = .3; S.mPointVelocitySleepThreshold = 1.1; this.ps.SetPhysicsSettings(S); }
    this.shapes = new Map(); this.G = []; this.loose = new Set(); this.max = o.max || 120; this.awake = 0; this.slab(-22, STILL); this.slab(-22, STREET);
  }
  slab(y, layer) { const h = this.v; h.Set(700, 10, 700); this.put(new J.BoxShape(h, .05), 0, y - 10, 0, null, J.EMotionType_Static, layer, { fr: .8 }); }
  put(shape, x, y, z, q, type, layer, o = {}) {
    this.r.Set(x, y, z); if (q) this.q.Set(q.x, q.y, q.z, q.w); const s = new J.BodyCreationSettings(shape, this.r, q ? this.q : this.I, type, layer); s.mFriction = o.fr ?? .7; s.mRestitution = o.re ?? .08; s.mLinearDamping = o.ld ?? .05; s.mAngularDamping = o.ad ?? .25; s.mMaxLinearVelocity = o.top || 160; s.mMaxAngularVelocity = o.kin ? 6 : 14; if (o.kin) s.mAllowDynamicOrKinematic = true; if (o.mass) { s.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = o.mass; } if (o.nosleep) s.mAllowSleeping = false;
    const b = this.bi.CreateBody(s); J.destroy(s); this.bi.AddBody(b.GetID(), o.asleep ? J.EActivation_DontActivate : J.EActivation_Activate); return b;
  }
  crate(w, h, d) { const r = v => Math.max(.3, Math.round(v * 2) / 2), k = [r(w), r(h), r(d)], id = k.join(); let s = this.shapes.get(id); if (!s) { this.v.Set(k[0] / 2, k[1] / 2, k[2] / 2); s = new J.BoxShape(this.v, .05); s.AddRef && s.AddRef(); this.shapes.set(id, s); } return s; }
  drop(b) { const id = b.GetID(); this.loose.delete(b); this.bi.RemoveBody(id); this.bi.DestroyBody(id); }

  // ---- things: masonry, cars. h: the thing itself, with p and maybe q, v, w. dens: tonnes to the cubic metre
  thing(h, w, d, dep, o = {}) { const b = this.put(this.crate(w, d, dep), h.p.x, h.p.y, h.p.z, h.q || null, J.EMotionType_Dynamic, LOOSE, { mass: w * d * dep * (o.dens ?? .3), fr: o.fr ?? .75, re: .04, asleep: o.asleep, ad: .45, ld: .08, top: o.top || 30 }); if (h.v || h.w) { this.v.Set(h.v ? h.v.x : 0, h.v ? h.v.y : 0, h.v ? h.v.z : 0); this.u.Set(h.w ? h.w.x : 0, h.w ? h.w.y : 0, h.w ? h.w.z : 0); this.bi.SetLinearAndAngularVelocity(b.GetID(), this.v, this.u); } this.loose.add(b); return b; }
  // a broken-off lump of building: the tightest skin that goes round these points
  lump(P, p, q, v, w, mass) {
    const s = new J.ConvexHullShapeSettings(), t = this.v; for (let i = 0; i < P.length; i += 3) { t.Set(P[i], P[i + 1], P[i + 2]); s.mPoints.push_back(t); } s.mMaxConvexRadius = .05; s.mHullTolerance = .05; const r = s.Create(); let shape = r.IsValid() ? r.Get() : null; if (!shape) { let x = 1; for (const k of P) x = Math.max(x, Math.abs(k)); t.Set(x * .6, x * .6, x * .6); shape = new J.BoxShape(t, .05); }
    const b = this.put(shape, p.x, p.y, p.z, q, J.EMotionType_Dynamic, LOOSE, { mass, fr: .8, re: .02, ad: .30, ld: .03, top: 60 }); J.destroy(s); this.v.Set(v.x, v.y, v.z); this.u.Set(w.x, w.y, w.z); this.bi.SetLinearAndAngularVelocity(b.GetID(), this.v, this.u); (this.big || (this.big = new Set())).add(b); return b;
  }
  // the ground as it lies, in squares, so that digging a hole only makes one or two of them over again. L: the Land
  ground(L) { this.L = L; this.tiles = []; const n = this.tn = 7, s = 31; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) this.tiles.push({ i: (L.n - n * s >> 1) + a * s, j: (L.n - n * s >> 1) + b * s, b: null }); for (const t of this.tiles) this.tile(t); }
  tile(t) {
    const L = this.L, M = 32, S = new J.HeightFieldShapeSettings(); this.v.Set(0, 0, 0); S.mOffset = this.v; this.v.Set(L.cell, 1, L.cell); S.mScale = this.v; S.mSampleCount = M; S.mBlockSize = 2; S.mBitsPerSample = 8; S.mHeightSamples.resize(M * M); const f = new Float32Array(J.HEAPF32.buffer, J.getPointer(S.mHeightSamples.data()), M * M); let lo = 1e9, hi = -1e9; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const h = L.H[(t.j + j) * L.n + t.i + i]; f[j * M + i] = h; if (h < lo) lo = h; if (h > hi) hi = h; } const r = S.Create(); if (!r.IsValid()) { J.destroy(S); return; } const shape = r.Get(), x = (t.i + .5) * L.cell - L.half, z = (t.j + .5) * L.cell - L.half; if (t.b) for (const b of t.b) this.drop(b); t.b = [this.put(shape, x, L.road - .05, z, null, J.EMotionType_Static, STILL, { fr: .85 }), this.put(shape, x, L.road + .35, z, null, J.EMotionType_Static, STREET, { fr: .8 })]; J.destroy(S);
  }
  redig(i0, j0, i1, j1) { if (!this.tiles) return; for (const t of this.tiles) if (i1 >= t.i && i0 <= t.i + 31 && j1 >= t.j && j0 <= t.j + 31) this.tile(t); }
  moving(b) { return b.IsActive(); }
  still(b) { this.bi.DeactivateBody(b.GetID()); }
  // put something down somewhere else without waking it
  carry(b, p, a) { this.r.Set(p.x, p.y, p.z); this.q.Set(0, Math.sin(a / 2), 0, Math.cos(a / 2)); this.bi.SetPositionAndRotation(b.GetID(), this.r, this.q, J.EActivation_DontActivate); }
  // the street jumps, and everything lying on it
  hop(x, z, r, v) { let n = 0; for (const b of this.loose) { const a = b.GetPosition(), dx = a.GetX() - x, dz = a.GetZ() - z, L = Math.hypot(dx, dz); if (L > r || a.GetY() > 9) continue; const k = v * (1 - L / r) * (.5 + Math.random()); if (k < 1.2) continue; this.shove(b, dx / (L + 4) * k * .5, k, dz / (L + 4) * k * .5, (Math.random() - .5) * k * .35, 0, (Math.random() - .5) * k * .35); if (++n > 26) break; } return n; }
  read(b, p, q) { const a = b.GetPosition(); p.set(a.GetX(), a.GetY(), a.GetZ()); if (q) { const c = b.GetRotation(); q.set(c.GetX(), c.GetY(), c.GetZ(), c.GetW()); } return p; }
  speed(b, v) { const a = this.bi.GetLinearVelocity(b.GetID()); return v.set(a.GetX(), a.GetY(), a.GetZ()); }
  shove(b, x, y, z, wx = 0, wy = 0, wz = 0) { if (!b) return; const id = b.GetID(); this.bi.ActivateBody(id); this.v.Set(x, y, z); this.bi.AddLinearVelocity(id, this.v); if (wx || wy || wz) { this.u.Set(wx, wy, wz); b.SetAngularVelocityClamped(this.u); } }
  // everything loose near a blast goes the way air would push it
  blast(p, r, v) { let n = 0; for (const b of this.loose) { const a = b.GetPosition(), x = a.GetX() - p.x, y = a.GetY() - p.y, z = a.GetZ() - p.z, L = Math.hypot(x, y, z) || 1; if (L > r) continue; const k = v * (1 - L / r) * (.6 + .8 * Math.random()); this.shove(b, x / L * k, (y / L * .5 + .75) * k, z / L * k, (Math.random() - .5) * k * .3, (Math.random() - .5) * k * .2, (Math.random() - .5) * k * .3); if (++n > 40) break; } return n; }
  wall(x, y, z, w, h, d) { return this.put(this.crate(w, h, d), x, y, z, null, J.EMotionType_Static, STILL, { fr: .7 }); }

  // ---- a giant. S: her measured balls, part by part. Everything starts where the drawing board had it, so the joints can be cut there
  giant(S, fig, steel) {
    const G = { S, fig, steel, parts: [], by: {}, mood: {}, off: 1 }, rig = fig.rig; for (const p of S.P) {
      // masonry does not care about every fold of the hide: the few balls that make most of each part will do
      const pick = Array.from({ length: p.k }, (_, i) => i).sort((a, b) => p.b[b * 4 + 3] - p.b[a * 4 + 3]), keep = []; for (const i of pick) { if (keep.length >= (p.k > 20 ? 7 : p.k > 9 ? 5 : 3)) break; if (keep.every(j => Math.hypot(p.b[i * 4] - p.b[j * 4], p.b[i * 4 + 1] - p.b[j * 4 + 1], p.b[i * 4 + 2] - p.b[j * 4 + 2]) > .62 * Math.max(p.b[i * 4 + 3], p.b[j * 4 + 3]))) keep.push(i); }
      const c = new J.StaticCompoundShapeSettings(); for (const i of keep) { this.v.Set(p.b[i * 4], p.b[i * 4 + 1], p.b[i * 4 + 2]); const s = new J.SphereShape(Math.max(.3, p.b[i * 4 + 3])); s.SetDensity(1); c.AddShapeShape(this.v, this.I, s, 0); } const R = c.Create(); if (R.HasError()) { J.destroy(c); continue; } const sh = R.Get(), j = rig[p.n]; sh.AddRef && sh.AddRef();
      const b = this.put(sh, j[0], j[1] - 400, j[2], null, J.EMotionType_Kinematic, steel ? STEEL : HIDE, { kin: 1, fr: .55, ad: .5, ld: .15, nosleep: 1 }); J.destroy(c); const q = { p, n: p.n, b, id: b.GetID(), bone: p.bone, g: GROUP(p.n), at: V3(0, -999, 0), q: new THREE.Quaternion(), w: 0, on: 0 }; G.parts.push(q); G.by[p.n] = q; }
    // a joint wherever something could hang: cut now, and shut off until it is needed
    for (const q of G.parts) { if (!q.g) continue; let P = q.bone.parent; while (P && !G.by[P.name]) P = P.parent; const h = P && G.by[P.name]; if (!h) { q.g = ''; continue; } q.up = h; const j = rig[q.n], c = q.p.c, ax = _m.set(c[0], c[1], c[2]); if (ax.lengthSq() < .01) ax.set(0, -1, 0); ax.normalize(); const pl = _s.set(Math.abs(ax.x) < .9 ? 1 : 0, 0, Math.abs(ax.x) < .9 ? 0 : 1); pl.addScaledVector(ax, -pl.dot(ax)).normalize();
      const s = new J.SwingTwistConstraintSettings(), k = GIVE[q.n.slice(0, 2)] || GIVE.t; s.mSpace = J.EConstraintSpace_WorldSpace; this.r.Set(j[0], j[1] - 400, j[2]); s.mPosition1 = this.r; s.mPosition2 = this.r; this.v.Set(ax.x, ax.y, ax.z); s.mTwistAxis1 = this.v; s.mTwistAxis2 = this.v; this.v.Set(pl.x, pl.y, pl.z); s.mPlaneAxis1 = this.v; s.mPlaneAxis2 = this.v; s.mNormalHalfConeAngle = k[0] + 1.1; s.mPlaneHalfConeAngle = k[1] + 1.1; s.mTwistMinAngle = -k[2] - .9; s.mTwistMaxAngle = k[2] + .9;
      for (const m of [s.mSwingMotorSettings, s.mTwistMotorSettings]) { m.mSpringSettings.mFrequency = 2; m.mSpringSettings.mDamping = 1; } const C = s.Create(h.b, q.b); J.destroy(s); this.ps.AddConstraint(C); q.c = J.castObject(C, J.SwingTwistConstraint); q.c.SetSwingMotorState(J.EMotorState_Position); q.c.SetTwistMotorState(J.EMotorState_Position); q.c.SetEnabled(false); q.tone = 2; }
    G.parts.sort((a, b) => depth(a) - depth(b)); this.G.push(G); return G;
  }
  // which parts hang loose, and how much: mood[group] = [how far it may leave the pose 0..1, how hard it pulls back, in swings a second]
  mood(G, m) { G.mood = m; }
  // a blow lands on a loose part
  hit(G, n, p, v) { const q = G && G.by[n]; if (!q || !q.on) return; this.r.Set(p.x, p.y, p.z); const m = 1 / Math.max(1e-9, q.b.GetMotionProperties().GetInverseMass()); this.v.Set(v.x * m, v.y * m, v.z * m); this.bi.AddImpulse(q.id, this.v, this.r); }
  step(dt) {
    if (dt < 1e-5) return; const bi = this.bi, n = clamp(Math.ceil(dt / .0175), 1, 3);
    for (const G of this.G) { // a body that is nowhere, even for a moment, never gets in here
      let ok = 1; for (const q of G.parts) { const e = q.bone.matrixWorld.elements; if (!isFinite(e[0] + e[5] + e[10] + e[12] + e[13] + e[14])) { ok = 0; break; } } G.lost = !ok; if (!ok) { G.off = 1; continue; }
      for (const q of G.parts) {
        const E = q.bone.matrixWorld; _m.setFromMatrixPosition(E); _q.setFromRotationMatrix(E); const far = G.off || q.at.distanceToSquared(_m) > 200 + 90000 * dt * dt * 4, want = q.g ? G.mood[q.g] : null, on = want && want[0] > .01 && !far && q.up && (q.up.on || !q.up.g || !G.mood[q.up.g] || q.up.g !== q.g || true);
        if (on && !q.on) { q.on = 1; bi.SetMotionType(q.id, J.EMotionType_Dynamic, J.EActivation_Activate); bi.SetObjectLayer(q.id, G.steel ? STEEL : LIMB); q.c.SetEnabled(true); q.c.SetSwingMotorState(J.EMotorState_Position); q.c.SetTwistMotorState(J.EMotorState_Position); }
        q.w = far ? 0 : damp(q.w, want ? want[0] : 0, want && want[0] > q.w ? 14 : 3.6, dt); if (q.on && (far || !want || want[0] <= .01) && q.w < .015) { q.on = 0; q.w = 0; q.c.SetEnabled(false); bi.SetMotionType(q.id, J.EMotionType_Kinematic, J.EActivation_Activate); bi.SetObjectLayer(q.id, G.steel ? STEEL : HIDE); }
        q.m = (q.m || V3()).copy(_m); (q.aq || (q.aq = new THREE.Quaternion())).copy(_q);
        if (!q.on) { this.r.Set(_m.x, _m.y, _m.z); this.q.Set(_q.x, _q.y, _q.z, _q.w); if (far) { bi.SetPositionAndRotation(q.id, this.r, this.q, J.EActivation_Activate); this.v.Set(0, 0, 0); bi.SetLinearAndAngularVelocity(q.id, this.v, this.v); } else bi.MoveKinematic(q.id, this.r, this.q, dt); }
        q.at.copy(_m);
      }
      // the pose, as the muscles see it: where each limb should be against the one it hangs from
      for (const q of G.parts) { if (!q.on) continue; const t = (G.mood[q.g] || [0, 2])[1]; if (Math.abs(t - q.tone) > .02) { q.tone = t; for (const m of [q.c.GetSwingMotorSettings(), q.c.GetTwistMotorSettings()]) m.mSpringSettings.mFrequency = t; } _p.copy(q.up.aq).invert().multiply(q.aq).normalize(); this.q.Set(_p.x, _p.y, _p.z, _p.w); q.c.SetTargetOrientationBS(this.q); }
      G.off = 0;
    }
    this.w.Step(dt, n);
    // what hung loose is drawn where it went
    for (const G of this.G) { if (G.lost) continue; let any = 0; for (const q of G.parts) { q.f = q.f || new THREE.Quaternion(); if (!q.up) { q.f.copy(q.aq); continue; } _p.copy(q.up.aq).invert().multiply(q.aq); if (q.on && q.w > 0) { const c = q.b.GetRotation(); _q.copy(q.up.f).invert().multiply(q.sq = (q.sq || new THREE.Quaternion()).set(c.GetX(), c.GetY(), c.GetZ(), c.GetW())); if (isFinite(_q.x)) _p.slerp(_q, q.w); any = 1; }
      // whatever the sums say, a limb as heavy as a ship is only ever a little further on than it was in the last picture
      if (q.g) { const S = q.sh || (q.sh = new THREE.Quaternion()), loose = q.on && q.w > 0; if (loose || q.late) { if (q.was) { const an = S.angleTo(_p), mx = LIMIT * dt; if (an > mx) { _q.copy(S).slerp(_p, mx / an); _p.copy(_q); q.late = 1; any = 1; } else q.late = 0; } } S.copy(_p); q.was = 1; } q.f.copy(q.up.f).multiply(_p); } if (any) this.dress(G); }
  }
  // hand the result back to the bones. Between a part and the one it hangs from there may be bones with no body of their own; those keep their pose
  dress(G) { let top = null; for (const q of G.parts) { if (!(q.on && q.w > 0) && !q.late) continue; const b = q.bone, P = b.parent; P.updateWorldMatrix(false, false); _q.setFromRotationMatrix(P.matrixWorld).invert().multiply(q.f); b.quaternion.copy(_q); b.updateMatrix(); b.matrixWorld.multiplyMatrices(P.matrixWorld, b.matrix); top = top || []; top.push(b); } if (top) for (const b of top) for (const c of b.children) c.updateMatrixWorld(true); }
  // nobody is where they were: a cut
  jump() { for (const G of this.G) { G.off = 1; for (const q of G.parts) { q.was = 0; q.late = 0; } } }
  dispose() { for (const G of this.G) for (const q of G.parts) if (q.c) this.ps.RemoveConstraint(q.c); for (const x of [this.v, this.u, this.r, this.q, this.I]) J.destroy(x); J.destroy(this.w); this.loose.clear(); this.G.length = 0; }
}
const depth = q => { let n = 0, b = q.bone; while (b.parent) { n++; b = b.parent; } return n; };
