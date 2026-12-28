// Turns a kit or a sculpt into a posable, skinned figure on a joint tree.
import { shade } from './gfx.js';
import * as THREE from 'three';
import { hullMaterial, hullUniforms, goneDepth, decalMaterial, UNWORN } from './mat.js';
import { V3 } from './util.js';

const PARENT = { root: null, pelvis: 'root', waist: 'pelvis', chest: 'waist', neck: 'chest', head: 'chest', jaw: 'head', upL: 'chest', foL: 'upL', haL: 'foL', upR: 'chest', foR: 'upR', haR: 'foR', thL: 'pelvis', shL: 'thL', ftL: 'shL', toL: 'ftL', thR: 'pelvis', shR: 'thR', ftR: 'shR', toR: 'ftR', paL: 'chest', paR: 'chest', ex1: 'head', c1: 'haR', c2: 'haR', c3: 'haR', t1: 'pelvis', t2: 't1', t3: 't2', t4: 't3', t5: 't4', t6: 't5', l1: 'head', l2: 'l1', l3: 'l2' };

export function makeBones(rig, over = {}) {
  const names = Object.keys(rig), B = {}, list = names.map(n => { const b = new THREE.Bone(); b.name = n; B[n] = b; return b; });
  for (const n of names) { const pn = over[n] || PARENT[n], p = pn && rig[pn] ? pn : (pn ? PARENT[pn] : null); const r = rig[n], q = p ? rig[p] : [0, 0, 0]; B[n].position.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]); B[n].userData.rest = B[n].position.clone(); if (p) B[p].add(B[n]); }
  B[names[0]].updateMatrixWorld(true); return { B, list, names, skeleton: new THREE.Skeleton(list) };
}

export class Machine { // the drawn robot: one rigid-jointed mesh, a coarse twin for shadows and reflections, one sheet of markings
  constructor(gfx, d, sheet) {
    const { spec, kit } = d, rig = { ...d.rig, ...kit.rig }; this.kind = 'robot'; this.rig = rig; this.arms = { ...kit, punch: { arm: 'R', ...kit.punch, ...(d.engine || {}) } }; this.spec = spec; this.group = new THREE.Group(); Object.assign(this, makeBones(rig, { ...d.over, ...kit.over })); this.group.add(this.B.root); const I = new THREE.Matrix4();
    this.anchorsDef = Object.fromEntries(Object.entries({ ...d.anchors, ...kit.anchors }).map(([k, a]) => [k, { bone: this.names.indexOf(a[0]), p: V3(a[1], a[2], a[3]).sub(V3(...rig[a[0]])) }])); this.glows = d.glows.map(q => ({ bone: q[0], l: V3(q[1], q[2], q[3]).sub(V3(...rig[this.names[q[0]]])), nl: V3(q[4], q[5], q[6]), r: q[7], col: [q[8], q[9], q[10]], k: q[11], g: q[12] | 0 }));
    this.u = hullUniforms({ lamp: spec.lamp, primer: spec.primer, charge: spec.charge, soot: spec.soot }, d.mats); const mat = hullMaterial(this.u), dep = goneDepth(this.u), skin = (g, m) => { const o = new THREE.SkinnedMesh(g, m); o.bind(this.skeleton, I); o.frustumCulled = false; o.boundingSphere = g.boundingSphere || new THREE.Sphere(V3(0, 45, 0), 90); o.receiveShadow = true; o.customDepthMaterial = dep; return o; };
    this.mesh = skin(d.geo, mat); this.low = skin(d.low, mat); this.mesh.castShadow = false; shade(this.low); this.kit = skin(kit.geo, mat); this.kitLow = skin(kit.low, mat); this.kit.castShadow = false; shade(this.kitLow); gfx.twins.add(this); this.gfx = gfx;
    this.dec = skin(markings(d.decals.concat(kit.decals), sheet.cells), decalMaterial(sheet.tex, this.u)); this.dec.customDepthMaterial = undefined; this.dec.renderOrder = 2; this.group.add(this.mesh, this.low, this.dec, this.kit, this.kitLow); this.geo = d.geo; this.big = d.n[4]; this.kitBig = kit.n[4]; if (gfx.q.plain) this.plain();  this.tris = d.geo.index.count / 3; this.verts = d.n[0]; this.reset();
  }
  // on a struggling phone, leave out bolts, vents and rails: they sit last in the list
  plain() { this.geo.setDrawRange(0, this.big * 3); this.kit.geometry.setDrawRange(0, this.kitBig * 3); }
  // reflections and shadows are drawn from the coarse twin
  swap(low) { const k = this.drawn; this.mesh.visible = !low; this.low.userData.show = this.kitLow.userData.show = low; this.dec.visible = !low; this.kit.visible = !low && k; this.kitLow.visible = k; }
  // 9 is the fire inside her elbow, part of the hull; 10 the cannon and 11 the chain sword are only drawn while they are out
  show(g, on) { const u = this.u.uGone.value; u[g] = on ? 0 : 1; this.drawn = u[10] + u[11] < 2; this.kit.visible = this.drawn && this.mesh.visible; this.kitLow.visible = this.drawn; }
  // world position of a named fitting
  at(name, out = V3()) { const a = this.anchorsDef[name]; if (!a) return this.B.chest.getWorldPosition(out); return out.copy(a.p).applyMatrix4(this.list[a.bone].matrixWorld); }
  dir(name, v, out = V3()) { const a = this.anchorsDef[name]; return out.copy(v).transformDirection(this.list[a ? a.bone : 3].matrixWorld); }
  // leave a scorched dent where a world point touches a joint's plating
  mark(boneName, world, r = 5) { const i = this.names.indexOf(boneName), b = this.list[i], p = world.clone().applyMatrix4(b.matrixWorld.clone().invert()), q = this.rig[boneName]; const k = this.hitN % 5, u = this.u.uHit.value[k]; u.set(p.x + q[0], p.y + q[1], p.z + q[2], r); this.u.uHeat.value[k] = 1; this.hitN++; } // no more than five at once: a good pilot does not let it get further than that
  cool(dt) { const h = this.u.uHeat.value; for (let i = 0; i < 8; i++) h[i] *= Math.exp(-dt * 1.15); }
  reset() { // each machine leaves the yard without a mark on it
    this.u.uGone.value.fill(0); this.show(9, 1); this.show(10, 0); this.show(11, 0); this.u.uHit.value.forEach(v => v.set(0, -999, 0, 1)); this.u.uHeat.value.fill(0); this.u.uCharge.value = 0; this.u.uHot.value.w = 0; this.hitN = 0; }
  // the pictures of every fight she has been in: held only while she is the one being looked at
  wear(t) { this.worn = t; const u = this.u; u.tHW.value = t ? t.w : UNWORN[0]; u.tHD.value = t ? t.d : UNWORN[1]; }
  bare() { const t = this.worn; if (!t) return; this.wear(null); for (const k in t) t[k].dispose(); }
  dispose() { this.bare(); this.gfx.twins.delete(this); this.mesh.material.dispose(); this.skeleton.dispose(); this.dec.geometry.dispose(); }
}
function markings(list, cells) { // painted letters and numbers, laid over whatever plate they were placed on
  const P = [], U = [], A = [], C = [], W = [], B = [], I = []; for (const d of list) { const c = cells[d.c]; if (!c) continue; const b = P.length / 3; P.push(...d.v); A.push(...(d.a || d.u.map(() => 0))); for (let i = 0; i < d.u.length; i += 2) { U.push(c[0] + (c[2] - c[0]) * d.u[i], c[1] + (c[3] - c[1]) * d.u[i + 1]); C.push(...d.t); W.push(d.w, d.g); B.push(0, d.g, 0, d.b); } for (const i of d.i) I.push(b + i); }
  const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', P, 3); f('aU', U, 2); f('aP', A, 2); f('aC', C, 3); f('aW', W, 2); g.setAttribute('aB', new THREE.Uint8BufferAttribute(B, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}
