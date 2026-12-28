// Shipyard kit: builds hard-surface parts with real bevels, welds them into one skinned mesh per machine,
// bakes ambient occlusion on the GPU and paints lamp light into the plates.
import * as THREE from 'three';
import { TAU, V3, clamp } from './util.js';

export const mat = (hex, metal = 0, rough = .5, wear = .5, kind = 0) => { const c = new THREE.Color(hex); return { c: [c.r, c.g, c.b], metal, rough, wear, kind }; };
// kinds: 0 riveted plate, 1 machinery, 2 smooth, 3 light, 4 window glass, 5 hazard stripe
const _v = new THREE.Vector3();

export const crect = (w, d, c, y = 0, ox = 0, oz = 0) => { const a = w / 2, b = d / 2; return [[a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c], [-a + c, b], [a - c, b]].map(p => [p[0] + ox, y, p[1] + oz]); };
export const ngon = (r, n, y = 0, ph = 0, ox = 0, oz = 0, sx = 1, sz = 1) => Array.from({ length: n }, (_, i) => { const a = ph + i / n * TAU; return [Math.cos(a) * r * sx + ox, y, -Math.sin(a) * r * sz + oz]; });
// cut every corner of a ring of [x,z] points and stand it at height y
export const ring = (pts, c, y, ox = 0, oz = 0) => { const n = pts.length, o = []; for (let i = 0; i < n; i++) { const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; const cut = q => { const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), t = Math.min(c / l, .45); return [p[0] + dx * t + ox, y, p[1] + dz * t + oz]; }; o.push(cut(a), cut(b)); } return o; };

export class Kit {
  constructor(rig) {
    this.rig = rig; this.names = Object.keys(rig); this.P = []; this.N = []; this.U = []; this.T = []; this.S = []; this.A = []; this.B = []; this.I = []; this.n = 0;
    this.m = new THREE.Matrix4(); this.st = []; this.bi = 0; this.grp = 0; this.mt = mat('#888'); this.lamps = []; this.glows = []; this.dec = []; this.side = 1; this.maxE = 3.4; this.uvs = 1; this.seed = 1; this.anchors = {};
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  // stand the cursor on a joint; inside sym() names ending in L swap to R
  bone(name) { const nm = this.side < 0 && name.endsWith('L') ? name.slice(0, -1) + 'R' : name; this.bi = this.names.indexOf(nm); if (this.bi < 0) throw new Error('bone ' + nm); const p = this.rig[nm]; this.st.length = 0; this.m.identity(); if (this.side < 0) this.m.makeScale(-1, 1, 1); this.m.elements[12] = p[0]; this.m.elements[13] = p[1]; this.m.elements[14] = p[2]; return this; }
  sym(fn) { this.side = 1; fn(1); this.side = -1; fn(-1); this.side = 1; }
  at(x, y, z, rx, ry, rz, fn) { if (typeof rx === 'function') { fn = rx; rx = ry = rz = 0; } this.st.push(this.m.clone()); const t = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')); t.setPosition(x, y, z); this.m.multiply(t); fn(); this.m.copy(this.st.pop()); return this; }
  use(m) { this.mt = m; return this; }
  group(g) { this.grp = g; return this; }
  world(x, y, z) { return V3(x, y, z).applyMatrix4(this.m); }
  anchor(name, x = 0, y = 0, z = 0) { const r = this.rig[this.names[this.bi]]; const p = this.world(x, y, z); this.anchors[this.side < 0 ? name.replace(/L$/, 'R') : name] = { bone: this.bi, p: V3(p.x - r[0], p.y - r[1], p.z - r[2]) }; }

  part(polys, o = {}) {
    const e = this.m.elements, F = [], M0 = o.m || this.mt; let cx = 0, cy = 0, cz = 0, cn = 0;
    for (const q of polys) {
      const lv = q.v, v = new Array(lv.length); for (let i = 0; i < lv.length; i++) { const p = lv[i], x = p[0], y = p[1], z = p[2]; v[i] = [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; cx += v[i][0]; cy += v[i][1]; cz += v[i][2]; cn++; }
      F.push({ v, l: lv, b: q.b ? 1 : 0, uv: q.uv, m: q.m || M0, n: null, a: 0, s: q.s });
    }
    cx /= cn; cy /= cn; cz /= cn; let vol = 0; const newell = v => { let x = 0, y = 0, z = 0; for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); } return [x, y, z]; };
    for (const f of F) { const n = newell(f.v), L = Math.hypot(n[0], n[1], n[2]) || 1e-9; f.a = L / 2; f.n = [n[0] / L, n[1] / L, n[2] / L]; vol += (f.v[0][0] - cx) * n[0] + (f.v[0][1] - cy) * n[1] + (f.v[0][2] - cz) * n[2]; }
    const flip = o.open ? this.m.determinant() < 0 !== !!o.flip : vol < 0;
    if (flip) for (const f of F) { f.v.reverse(); f.l = f.l.slice().reverse(); if (f.uv) f.uv = f.uv.slice().reverse(); f.n = f.n.map(x => -x); }
    // weighted normals: big faces stay flat, bevels roll between them and catch the light
    const cr = o.crease ?? .62, V = [], key = new Map();
    for (const f of F) { f.id = f.v.map(p => { const k = Math.round(p[0] * 150) * 73856093 ^ Math.round(p[1] * 150) * 19349663 ^ Math.round(p[2] * 150) * 83492791; let i = key.get(k); if (i === undefined) { i = V.length; V.push([]); key.set(k, i); } V[i].push(f); return i; }); }
    const ox = o.uo ?? this.rnd() * 12, oy = o.vo ?? this.rnd() * 12, us = this.uvs;
    for (const f of F) {
      const nv = f.v.length, cn = f.id.map(i => { let x = 0, y = 0, z = 0; for (const g of V[i]) { const d = g.n[0] * f.n[0] + g.n[1] * f.n[1] + g.n[2] * f.n[2]; if (d > cr) { const w = g.a * (g.b ? .3 : 1); x += g.n[0] * w; y += g.n[1] * w; z += g.n[2] * w; } } const L = Math.hypot(x, y, z) || 1; return [x / L, y / L, z / L]; });
      let uv = f.uv; if (!uv) { const n = newell(f.l), ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]); uv = f.l.map(p => ay > ax && ay > az ? [p[0] * us + ox, p[2] * us + oy] : ax > az ? [p[2] * us + ox, p[1] * us + oy] : [p[0] * us + ox, p[1] * us + oy]); }
      const M = f.m;
      if (nv === 4) {
        const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); const lu = Math.max(d(f.v[0], f.v[1]), d(f.v[3], f.v[2])), lw = Math.max(d(f.v[1], f.v[2]), d(f.v[0], f.v[3])); const E = o.maxE || this.maxE, nu = clamp(Math.ceil(lu / E), 1, 8), nw = clamp(Math.ceil(lw / E), 1, 8), base = this.n;
        const mix = (A, s, t) => A[0].map((_, k) => (A[0][k] * (1 - s) + A[1][k] * s) * (1 - t) + (A[3][k] * (1 - s) + A[2][k] * s) * t);
        for (let j = 0; j <= nw; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nw, edge = i === 0 || j === 0 || i === nu || j === nw; this.vert(mix(f.v, s, t), mix(cn, s, t), mix(uv, s, t), M, f.b ? 1 : edge ? .5 : 0); }
        for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, dd = c + 1; if ((i + j) & 1) this.I.push(a, b, dd, a, dd, c); else this.I.push(a, b, c, b, dd, c); }
      } else {
        const base = this.n; for (let i = 0; i < nv; i++) this.vert(f.v[i], cn[i], uv[i], M, f.b ? 1 : .5);
        if (nv === 3) this.I.push(base, base + 1, base + 2);
        else if (o.concave) { // project on the face plane and ear-clip
          const n = f.n, ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]); const p2 = f.v.map(p => az >= ax && az >= ay ? new THREE.Vector2(p[0] * Math.sign(n[2]), p[1]) : ay >= ax ? new THREE.Vector2(p[2] * Math.sign(n[1]), p[0]) : new THREE.Vector2(p[1] * Math.sign(n[0]), p[2]));
          for (const t of THREE.ShapeUtils.triangulateShape(p2, [])) this.I.push(base + t[0], base + t[1], base + t[2]);
        } else { // centre fan gives the baked shading a middle point
          const av = A => A.reduce((s, p) => s.map((x, k) => x + p[k] / nv), A[0].map(() => 0)); this.vert(av(f.v), f.n, av(uv), M, f.b ? 1 : 0); const c = base + nv; for (let i = 0; i < nv; i++) this.I.push(base + i, base + (i + 1) % nv, c);
        }
      }
    }
    return this;
  }
  vert(p, n, uv, M, edge) { const L = Math.hypot(n[0], n[1], n[2]) || 1; this.P.push(p[0], p[1], p[2]); this.N.push(n[0] / L, n[1] / L, n[2] / L); this.U.push(uv[0], uv[1]); this.T.push(Math.sqrt(M.c[0]) * 255, Math.sqrt(M.c[1]) * 255, Math.sqrt(M.c[2]) * 255, M.kind); this.S.push(M.metal * 255, M.rough * 255, M.wear * 255, this.grp); this.A.push(255, edge * 255, 0, (M.e ?? 1) * 40); this.B.push(this.bi); this.n++; }

  // ---- shapes
  box(w, h, d, c = .25, o) {
    const x = w / 2, y = h / 2, z = d / 2; c = Math.min(c, x * .9, y * .9, z * .9); const X = x - c, Y = y - c, Z = z - c, q = [], S = [1, -1];
    for (const s of S) { q.push({ v: [[s * x, -Y, -Z], [s * x, Y, -Z], [s * x, Y, Z], [s * x, -Y, Z]] }, { v: [[-X, s * y, -Z], [-X, s * y, Z], [X, s * y, Z], [X, s * y, -Z]] }, { v: [[-X, -Y, s * z], [X, -Y, s * z], [X, Y, s * z], [-X, Y, s * z]] }); }
    for (const a of S) for (const b of S) { q.push({ b: 1, v: [[a * X, b * y, -Z], [a * X, b * y, Z], [a * x, b * Y, Z], [a * x, b * Y, -Z]] }, { b: 1, v: [[-X, a * y, b * Z], [X, a * y, b * Z], [X, a * Y, b * z], [-X, a * Y, b * z]] }, { b: 1, v: [[a * X, -Y, b * z], [a * X, Y, b * z], [a * x, Y, b * Z], [a * x, -Y, b * Z]] }); for (const s of S) q.push({ b: 1, v: [[a * X, b * Y, s * z], [a * x, b * Y, s * Z], [a * X, b * y, s * Z]] }); }
    this.orient(q); return this.part(q, o);
  }
  orient(q) { for (const f of q) { const v = f.v; let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0; for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); cx += a[0]; cy += a[1]; cz += a[2]; } if (nx * cx + ny * cy + nz * cz < 0) { v.reverse(); if (f.uv) f.uv.reverse(); } } }
  // stack of rings (same point count, wound counter-clockwise seen from above), bevelled at both ends
  loft(R, o = {}) {
    const n = R[0].length, q = [], c = o.c ?? .3; let S = R.map(r => r.map(p => p.slice())); const cen = r => r.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]);
    const cap = (r0, r1) => { const a = cen(r0), b = cen(r1), L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L]; const inn = r0.map(p => { const d = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], l = Math.hypot(...d) || 1, k = Math.max(0, 1 - c * 1.2 / l); return [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k]; }); const t = Math.min(c / L, .4); const out = r0.map((p, i) => [p[0] + (r1[i][0] - p[0]) * t, p[1] + (r1[i][1] - p[1]) * t, p[2] + (r1[i][2] - p[2]) * t]); return [inn, out]; };
    const bv = new Set(); if (c > 0 && !o.open) { const [i0, o0] = cap(S[0], S[1]), l = S.length, [i1, o1] = cap(S[l - 1], S[l - 2]); S = [i0, o0, ...S.slice(1, l - 1), o1, i1]; bv.add(0); bv.add(S.length - 2); }
    const alt = o.alt ?? (n === 8 && !o.round); // every second side of a chamfered ring is itself a bevel
    let per = null; if (o.round) { per = [0]; const mid = S[S.length >> 1]; for (let j = 0; j < n; j++) { const a = mid[j], b = mid[(j + 1) % n]; per.push(per[j] + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); } }
    for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, f = { b: bv.has(i) || (alt && j % 2 === (o.odd ?? 1)), v: [S[i][j], S[i][k], S[i + 1][k], S[i + 1][j]] }; if (per) { const y0 = cen(S[i]), y1 = cen(S[i + 1]); let h = 0; for (let t = 0; t < i; t++) { const a = cen(S[t]), b = cen(S[t + 1]); h += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); } const h1 = h + Math.hypot(y0[0] - y1[0], y0[1] - y1[1], y0[2] - y1[2]); f.uv = [[per[j], h], [per[j + 1], h], [per[j + 1], h1], [per[j], h1]]; } q.push(f); }
    if (!o.open) { q.push({ v: S[0].slice().reverse(), m: o.capM }, { v: S[S.length - 1].slice(), m: o.capM }); }
    return this.part(q, { crease: o.round ? .5 : .62, ...o });
  }
  tower(w0, d0, w1, d1, h, c = .6, o = {}) { return this.loft([crect(w0, d0, c, 0, o.x0 || 0, o.z0 || 0), crect(w1, d1, c, h, o.x1 || 0, o.z1 || 0)], o); }
  cyl(r, h, o = {}) { const n = o.seg || 20, r2 = o.r2 ?? r; return this.at(0, 0, 0, o.rx || 0, 0, o.rz || 0, () => this.loft([ngon(r, n, -h / 2), ngon(r2, n, h / 2)], { round: 1, c: o.c ?? Math.min(.25, r * .3, h * .3), ...o })); }
  // turned shape: profile of [radius, height], optional arc
  lathe(pr, seg = 24, o = {}) {
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU, full = Math.abs(a1 - a0 - TAU) < 1e-4, q = []; let h = [0]; for (let i = 1; i < pr.length; i++) h.push(h[i - 1] + Math.hypot(pr[i][0] - pr[i - 1][0], pr[i][1] - pr[i - 1][1])); const rm = Math.max(...pr.map(p => p[0]));
    for (let j = 0; j < seg; j++) { const A = a0 + (a1 - a0) * j / seg, B = a0 + (a1 - a0) * (j + 1) / seg, pt = (p, a) => [Math.cos(a) * p[0], p[1], -Math.sin(a) * p[0]]; for (let i = 0; i < pr.length - 1; i++) { const p = pr[i], s = pr[i + 1], m = p[2] || o.m; const uv = [[A * rm, h[i]], [B * rm, h[i]], [B * rm, h[i + 1]], [A * rm, h[i + 1]]]; if (p[0] < 1e-4) q.push({ v: [pt(p, A), pt(s, B), pt(s, A)], uv: [uv[0], uv[2], uv[3]], m }); else if (s[0] < 1e-4) q.push({ v: [pt(p, A), pt(p, B), pt(s, A)], uv: [uv[0], uv[1], uv[3]], m }); else q.push({ v: [pt(p, A), pt(p, B), pt(s, B), pt(s, A)], uv, m, b: h[i + 1] - h[i] < (o.bw ?? .35) }); } }
    return this.part(q, { crease: o.crease ?? .55, open: !full || o.open, ...o });
  }
  // flat plate cut to an outline in x,y with thickness along z and bevelled rims
  slab(pts, t, c = .2, o = {}) {
    let A = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; A += a[0] * b[1] - b[0] * a[1]; } if (A < 0) pts = pts.slice().reverse(); const n = pts.length; c = Math.min(c, t * .48);
    const ins = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; let u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]]; const lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1; u = [-u[1] / lu, u[0] / lu]; v = [-v[1] / lv, v[0] / lv]; const m = [u[0] + v[0], u[1] + v[1]], k = c / Math.max(.35, (1 + u[0] * v[0] + u[1] * v[1])); return [p[0] + m[0] * k, p[1] + m[1] * k]; });
    const z = t / 2, q = [], F = (P, zz) => P.map(p => [p[0], p[1], zz + (o.bow ? o.bow(p[0], p[1]) : 0)]); const f0 = F(ins, z), f1 = F(pts, z - c), b1 = F(pts, -z + c), b0 = F(ins, -z);
    q.push({ v: f0 }, { v: b0.slice().reverse() }); for (let i = 0; i < n; i++) { const j = (i + 1) % n; q.push({ b: 1, v: [f1[i], f1[j], f0[j], f0[i]] }, { v: [b1[i], b1[j], f1[j], f1[i]] }, { b: 1, v: [b0[i], b0[j], b1[j], b1[i]] }); }
    return this.part(q, { concave: o.concave ?? n > 4, ...o });
  }
  // curved plate: a sector of a ring in x,y, w wide along z
  arc(r, t, a0, a1, w, o = {}) {
    const seg = o.seg || Math.max(4, Math.round((a1 - a0) * 5)), c = o.c ?? .22, z = w / 2, q = [], P = (rr, a, zz) => [Math.cos(a) * rr * (o.sx || 1), Math.sin(a) * rr * (o.sy || 1), zz], r1 = r + t; const L = (a1 - a0) * r1 / seg;
    for (let i = 0; i < seg; i++) { const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg, u0 = i * L, u1 = u0 + L; const Q = (ra, za, rb, zb, bev, v0, v1) => q.push({ b: bev, v: [P(ra, a, za), P(rb, a, zb), P(rb, b, zb), P(ra, b, za)], uv: [[v0, -u0], [v1, -u0], [v1, -u1], [v0, -u1]] }); Q(r1, z - c, r1, -z + c, 0, z, -z); Q(r1, -z + c, r1 - c, -z, 1, -z, -z - c); Q(r1 - c, -z, r, -z, 0, -z, -z - t); Q(r, -z, r, z, 0, -z, z); Q(r, z, r1 - c, z, 0, z + t, z); Q(r1 - c, z, r1, z - c, 1, z + c, z); }
    for (const a of [a0, a1]) q.push({ v: [P(r, a, -z), P(r1 - c, a, -z), P(r1, a, -z + c), P(r1, a, z - c), P(r1 - c, a, z), P(r, a, z)] });
    this.orientArc(q, r + t / 2, a0, a1, o); return this.part(q, { crease: .7, ...o });
  }
  orientArc(q, rm, a0, a1, o) { for (const f of q) { const v = f.v; let n = [0, 0, 0], c = [0, 0, 0]; for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); for (let k = 0; k < 3; k++) c[k] += a[k] / v.length; } const an = clamp(Math.atan2(c[1] / (o.sy || 1), c[0] / (o.sx || 1)), a0 + .02, a1 - .02), m = [Math.cos(an) * rm * (o.sx || 1), Math.sin(an) * rm * (o.sy || 1), 0]; if (n[0] * (c[0] - m[0]) + n[1] * (c[1] - m[1]) + n[2] * (c[2] - m[2]) < 0) { v.reverse(); if (f.uv) f.uv.reverse(); } } }
  tube(pts, r, seg = 8, o = {}) {
    const C = new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), !!o.closed), n = o.n || Math.max(4, Math.round(C.getLength() / (o.step || 1.1))), fr = C.computeFrenetFrames(n, !!o.closed), R = []; for (let i = 0; i <= n; i++) { const p = C.getPointAt(i / n), N = fr.normals[i], B = fr.binormals[i]; R.push(Array.from({ length: seg }, (_, j) => { const a = j / seg * TAU, rr = r * (o.rib && i % 2 ? .82 : 1); return [p.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * rr, p.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * rr, p.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * rr]; })); }
    return this.loft(R, { round: 1, c: 0, open: o.closed, crease: .3, ...o });
  }
  torus(r, t, o = {}) { return this.tube(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [Math.cos(a) * r, 0, Math.sin(a) * r]; }), t, o.seg || 8, { closed: 1, n: o.n || 28, ...o }); }
  piston(a, b, r, m1, m2) { // sleeve and bright rod between two points on the same joint
    const A = V3(...a), B = V3(...b), d = B.clone().sub(A), L = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()), 'YXZ'), old = this.mt;
    return this.at(a[0], a[1], a[2], e.x, e.y, e.z, () => { this.use(m1); this.at(0, L * .3, 0, () => this.cyl(r, L * .6, { seg: 12 })); this.at(0, L * .6, 0, () => this.cyl(r * 1.22, L * .07, { seg: 12 })); this.at(0, L * .04, 0, () => this.cyl(r * 1.25, L * .08, { seg: 12 })); this.use(m2); this.at(0, L * .78, 0, () => this.cyl(r * .56, L * .4, { seg: 10 })); this.use(m1); this.at(0, L, 0, () => this.cyl(r * .95, r * 1.5, { seg: 12, rz: Math.PI / 2 })); }).use(old);
  }
  bolt(x, y, z, r = .22, ax = 'z') { return this.at(x, y, z, ax === 'z' ? Math.PI / 2 : 0, 0, ax === 'x' ? Math.PI / 2 : 0, () => this.loft([ngon(r, 6, 0), ngon(r * .85, 6, r * .8)], { c: 0, open: 0, crease: .9 })); }
  bolts(list, r, ax) { for (const p of list) this.bolt(p[0], p[1], p[2], r, ax); return this; }
  vent(w, h, n, d = .9, m1, m2) { const old = this.mt; this.use(m1); this.box(w, h, d * .5, .08); this.use(m2); for (let i = 0; i < n; i++) this.at(0, -h / 2 + (i + .5) * h / n, d * .3, -.62, 0, 0, () => this.box(w * .92, h / n * .72, .14, .04)); this.use(old); for (const s of [1, -1]) { this.at(s * w / 2, 0, d * .25, () => this.box(.4, h + .4, d, .1)); this.at(0, s * h / 2, d * .25, () => this.box(w + .4, .4, d, .1)); } return this; }
  // floodlight: housing, lens, and light thrown on the plates near it (z is the way it points)
  lamp(r, i = 1, m1, col, o = {}) { const old = this.mt; this.use(m1); this.at(0, 0, 0, Math.PI / 2, 0, 0, () => { this.lathe([[0, -r * .9], [r * .75, -r * .8], [r * 1.12, -r * .1], [r * 1.16, r * .42], [r * .98, r * .46], [r * .94, r * .12]], 18, { bw: .2 }); this.use({ c: col, metal: 0, rough: .2, wear: 0, kind: 3, e: o.e ?? 3 }); this.lathe([[r * .95, r * .1], [r * .6, r * .22], [0, r * .27]], 18, { open: 1, bw: 0 }); }); this.use(old); const p = this.world(0, 0, r * .3), n = V3(0, 0, 1).transformDirection(this.m); if (i > 0) this.lamps.push({ p, n, i, r: o.reach || r * 5, spot: o.spot ?? .2, bi: this.bi }); this.glows.push({ p, n, r: (o.g ?? 1) * r * 5.5, col, bone: this.bi }); return this; }
  light(i, reach) { const p = this.world(0, 0, 0), n = V3(0, 0, 1).transformDirection(this.m); this.lamps.push({ p, n, i, r: reach, spot: -1, bi: this.bi }); return this; }
  rail(P, h, m, r = .09) { const old = this.mt; this.use(m); const up = (p, y) => [p[0], p[1] + y, p[2]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); for (const y of [h, h * .55]) this.bar(up(a, y), up(b, y), r); const n = Math.max(1, Math.round(L / 1.7)); for (let k = 0; k <= n; k++) { const t = k / n, p = a.map((x, j) => x + (b[j] - x) * t); this.bar(p, up(p, h), r); } } return this.use(old); }
  bar(a, b, r, seg = 5) { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), L = d.length(); if (L < 1e-3) return this; const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.divideScalar(L)), 'YXZ'); return this.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, e.x, e.y, e.z, () => this.loft([ngon(r, seg, -L / 2), ngon(r, seg, L / 2)], { c: 0, crease: .2, maxE: 9 })); }
  ladder(h, m) { const old = this.mt; this.use(m); for (const s of [-.42, .42]) this.bar([s, 0, 0], [s, h, 0], .08, 4); for (let y = .5; y < h; y += .75) this.bar([-.42, y, 0], [.42, y, 0], .06, 4); return this.use(old); }
  // paint-on marking: size w x h centred here, facing +z; cell names a region of the decal sheet
  decal(cell, w, h, o = {}) { const f = this.m.determinant() < 0 ? -1 : 1; const q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(p => this.world(p[0] * f, p[1], o.z ?? .06)); const n = V3(0, 0, 1).transformDirection(this.m); this.dec.push({ cell, q, n, bone: this.bi, grp: this.grp, wear: o.wear ?? .5, col: o.col || [1, 1, 1] }); return this; }

  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n, f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k), u = (a, k) => new THREE.BufferAttribute(Uint8Array.from(a, x => clamp(Math.round(x), 0, 255)), k);
    this.shine(); g.setAttribute('position', f(this.P, 3)); g.setAttribute('normal', f(this.N, 3)); g.setAttribute('aU', f(this.U, 2)); g.setAttribute('aT', u(this.T, 4)); g.setAttribute('aS', u(this.S, 4)); g.setAttribute('aA', u(this.A, 4));
    const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = this.B[i]; sw[i * 4] = 255; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); return g;
  }
  // light from the machine's own lamps, painted into the vertices once
  shine() { const { P, N, A, n } = this; for (const l of this.lamps) { const R = l.r * 2.6; for (let i = 0; i < n; i++) { const dx = l.p.x - P[i * 3], dy = l.p.y - P[i * 3 + 1], dz = l.p.z - P[i * 3 + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > R * R) continue; const d = Math.sqrt(d2) + .01, nl = (N[i * 3] * dx + N[i * 3 + 1] * dy + N[i * 3 + 2] * dz) / d; if (nl <= 0) continue; const sp = -(l.n.x * dx + l.n.y * dy + l.n.z * dz) / d; const s = l.spot < 0 ? 1 : clamp((sp + .35 - l.spot) * 1.4, 0, 1); if (s <= 0) continue; const w = 1 - d / R; A[i * 4 + 2] += 150 * l.i * nl * s * w * w / (1 + d2 / (l.r * l.r * .35)); } } }
  decalGeometry(cells) {
    const g = new THREE.BufferGeometry(), P = [], N = [], U = [], C = [], W = [], B = [], I = []; this.dec.forEach((d, i) => { const c = cells[d.cell]; if (!c) throw new Error('decal ' + d.cell); const uv = [[c[0], c[1]], [c[2], c[1]], [c[2], c[3]], [c[0], c[3]]]; d.q.forEach((p, k) => { P.push(p.x, p.y, p.z); N.push(d.n.x, d.n.y, d.n.z); U.push(...uv[k]); C.push(...d.col); W.push(d.wear, d.grp); B.push(d.bone, 0, 0, 0); }); I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('aU', f(U, 2)); g.setAttribute('aC', f(C, 3)); g.setAttribute('aW', f(W, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(B), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(B.map((_, i) => i % 4 ? 0 : 255)), 4, true)); g.setIndex(I); return g;
  }
}

// Ambient occlusion on the GPU: the model is drawn as a depth map from many directions and every vertex tests how often it sees out.
export function bakeAO(r, geo, o = {}) {
  const N = o.dirs || 72, pos = geo.attributes.position, n = pos.count, W = Math.ceil(Math.sqrt(n)), H = Math.ceil(n / W), size = o.size || 1024; geo.computeBoundingSphere(); const bs = geo.boundingSphere, R = bs.radius * 1.02;
  const dt = new THREE.DepthTexture(size, size, THREE.UnsignedIntType), drt = new THREE.WebGLRenderTarget(size, size, { depthTexture: dt, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const acc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
  const dm = new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', side: THREE.DoubleSide });
  const pm = new THREE.ShaderMaterial({ uniforms: { d: { value: dt }, vp: { value: new THREE.Matrix4() }, dir: { value: V3() }, w: { value: 1 }, b: { value: o.bias ?? .3 }, dim: { value: new THREE.Vector2(W, H) } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    vertexShader: 'uniform mat4 vp;uniform vec3 dir;uniform float w,b;uniform vec2 dim;varying vec4 c;varying float k;void main(){k=max(dot(normal,dir),0.)*w;vec4 q=vp*vec4(position+normal*b+dir*b*.6,1.);c=vec4(q.xyz*.5+.5,1.);float i=float(gl_VertexID);vec2 p=vec2(mod(i,dim.x),floor(i/dim.x));gl_Position=vec4((p+.5)/dim*2.-1.,0.,1.);gl_PointSize=1.;}',
    fragmentShader: `uniform sampler2D d;varying vec4 c;varying float k;void main(){float s=0.;for(int y=0;y<2;y++)for(int x=0;x<2;x++)s+=step(c.z-.0012,texture2D(d,c.xy+(vec2(x,y)-.5)/${size.toFixed(1)}).r);gl_FragColor=vec4(k*s*.25,k,0.,1.);}` });
  const cam = new THREE.OrthographicCamera(-R, R, R, -R, 0, R * 2), s1 = new THREE.Scene(), s2 = new THREE.Scene(), g2 = new THREE.BufferGeometry(); g2.setAttribute('position', pos); g2.setAttribute('normal', geo.attributes.normal); g2.boundingSphere = bs;
  const g1 = new THREE.BufferGeometry(); g1.setAttribute('position', pos); g1.setIndex(geo.index); g1.boundingSphere = bs; const mesh = new THREE.Mesh(g1, dm), pts = new THREE.Points(g2, pm); mesh.frustumCulled = pts.frustumCulled = false; s1.add(mesh); s2.add(pts);
  const ac = r.autoClear, su = r.shadowMap.needsUpdate; r.autoClear = false; r.setRenderTarget(acc); r.setClearColor(0, 0); r.clear();
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + .5) / N, a = i * 2.399963, q = Math.sqrt(1 - y * y), d = V3(Math.cos(a) * q, y, Math.sin(a) * q); cam.position.copy(bs.center).addScaledVector(d, R); cam.up.set(0, Math.abs(y) > .95 ? 0 : 1, Math.abs(y) > .95 ? 1 : 0); cam.lookAt(bs.center); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    r.setRenderTarget(drt); r.clear(); r.render(s1, cam); pm.uniforms.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); pm.uniforms.dir.value.copy(d); pm.uniforms.w.value = y > 0 ? 1 : (o.floor ?? .5); r.setRenderTarget(acc); r.render(s2, cam);
  }
  const fm = new THREE.ShaderMaterial({ uniforms: { t: { value: acc.texture } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D t;void main(){vec4 c=texture2D(t,v);gl_FragColor=vec4(vec3(c.r/max(c.g,.001)),1.);}', depthTest: false, blending: THREE.NoBlending }), s3 = new THREE.Scene(), fq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fm); fq.frustumCulled = false; s3.add(fq);
  r.setRenderTarget(out); r.render(s3, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); const buf = new Uint8Array(W * H * 4); r.readRenderTargetPixels(out, 0, 0, W, H, buf); r.setRenderTarget(null); r.autoClear = ac; r.shadowMap.needsUpdate = su;
  for (const x of [drt, dt, acc, out, dm, pm, fm]) x.dispose(); const ao = new Uint8Array(n); for (let i = 0; i < n; i++) ao[i] = buf[i * 4]; return ao;
}
