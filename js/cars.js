// What the flood has picked up off the streets: saloons, taxis, vans and the odd bus with its lights still on.
import * as THREE from 'three';
import { Lite, m, glow } from './dress.js';
import { V3, lerp } from './util.js';

const PAINT = m('#ffffff', .22, .26, .14), GLASS = m('#0a0d10', .55, .07, 0), TRIM = m('#17191b', .1, .55, .1), TYRE = m('#0c0d0e', 0, .85, 0), RIM = m('#a4a8aa', .8, .3, .2), PLATE = m('#d9d6c8', 0, .5, .3), HEAD = glow('#fff0d8', 5), TAIL = glow('#ff1408', 3.4), LITIN = glow('#ffd9a0', .9), AMBER = glow('#ff9a1c', 1.6), BOX = m('#e6e4dc', .05, .5, .5);
const V = p => V3(...p);

// a closed hull through a row of cross-sections, smooth where it bends gently and creased where it does not
function skin(k, R, M, cap = 1) {
  const n = R[0].length, F = [], at = R.map(r => r.map(() => [])), mid = R.map(r => r.reduce((s, p) => s.add(V(p)), V3()).divideScalar(n));
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) { const q = [[i, j], [i, (j + 1) % n], [i + 1, (j + 1) % n], [i + 1, j]], P = q.map(([a, b]) => V(R[a][b])), N = P[2].clone().sub(P[0]).cross(P[3].clone().sub(P[1])); const c = P[0].clone().add(P[1]).add(P[2]).add(P[3]).multiplyScalar(.25), o = mid[i].clone().add(mid[i + 1]).multiplyScalar(.5); if (N.lengthSq() < 1e-10) continue; N.normalize(); if (N.dot(c.sub(o)) < 0) { N.negate(); q.reverse(); } const f = { q, N }; F.push(f); for (const [a, b] of q) at[a][b].push(N); }
  for (const f of F) { const id = f.q.map(([a, b]) => { const N = V3(); for (const g of at[a][b]) if (g.dot(f.N) > .62) N.add(g); return k.v(R[a][b], N.normalize().toArray(), [R[a][b][2], R[a][b][1]], M); }); k.I.push(id[0], id[1], id[2], id[0], id[2], id[3]); }
  if (cap) for (const [e, s] of [[0, 1], [R.length - 1, -1]]) { const r = R[e], N = mid[e].clone().sub(mid[e + s]).normalize(), a = V(r[1]).sub(V(r[0])).cross(V(r[2]).sub(V(r[0]))), id = r.map(p => k.v(p, N.toArray(), [p[0], p[1]], M)); for (let i = 1; i < n - 1; i++) a.dot(N) > 0 ? k.I.push(id[0], id[i], id[i + 1]) : k.I.push(id[0], id[i + 1], id[i]); }
}
const sec = (z, w, y0, y1, b = .1) => { const h = y1 - y0, r = [[w * .86, y0], [w, y0 + h * .16], [w * 1.004, y0 + h * .55], [w * .985, y1 - b], [w * .9, y1]]; return [...r, ...r.slice().reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]); };
// a sheet of glass let into a flat face, with the paint left showing round it
const pane = (k, A, B, C, D, M, i = .07, o = .012, u0 = 0, u1 = 1) => { const a = V(A), b = V(B), c = V(C), d = V(D), N = b.clone().sub(a).cross(d.clone().sub(a)).normalize(), at = (u, v) => a.clone().lerp(b, u).lerp(d.clone().lerp(c, u), v).addScaledVector(N, o).toArray(), x = i / a.distanceTo(b), y = i / a.distanceTo(d); k.quad(at(u0 + x, y), at(u1 - x, y), at(u1 - x, 1 - y), at(u0 + x, 1 - y), M); };
function wheel(k, x, y, z, r, w) { const s = Math.sign(x), n = 12; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, P = (q, t, u) => [x + s * u, y + Math.sin(t) * q, z + Math.cos(t) * q]; const Q = (p0, p1, p2, p3, M) => s > 0 ? k.quad(p1, p0, p3, p2, M) : k.quad(p0, p1, p2, p3, M); Q(P(r, a, -w), P(r, b, -w), P(r, b, 0), P(r, a, 0), TYRE); Q(P(r, a, 0), P(r, b, 0), P(r * .66, b, .012), P(r * .66, a, .012), TYRE); Q(P(r * .66, a, -.03), P(r * .66, b, -.03), P(0, b, -.005), P(0, a, -.005), i % 3 ? RIM : TRIM); } }
const arch = (k, x, y, z, r) => { const s = Math.sign(x), n = 9; for (let i = 0; i < n; i++) { const a = -.25 + i / n * 3.64, b = -.25 + (i + 1) / n * 3.64, P = t => [x, y + Math.sin(t) * r, z + Math.cos(t) * r], c = [x, y, z]; s > 0 ? k.quad(P(a), P(a), P(b), c, TRIM) : k.quad(P(b), P(b), P(a), c, TRIM); } };

function saloon(k, taxi) {
  skin(k, [sec(2.33, .72, .38, .62, .05), sec(2.24, .86, .27, .71), sec(1.92, .93, .24, .78), sec(1.2, .955, .24, .85), sec(.76, .96, .24, .92), sec(-.35, .965, .24, .94), sec(-1.5, .96, .24, .96), sec(-2.02, .93, .27, .97), sec(-2.27, .86, .35, .92), sec(-2.36, .74, .46, .8, .05)], PAINT);
  const rg = (y, x, f, b) => [[x, y, f - .1], [x * .9, y, f], [-x * .9, y, f], [-x, y, f - .1], [-x, y, b + .1], [-x * .9, y, b], [x * .9, y, b], [x, y, b + .1]]; skin(k, [rg(.9, .87, .84, -1.62), rg(1.16, .80, .46, -1.40), rg(1.37, .69, .14, -1.10), rg(1.44, .58, -.02, -.94)], PAINT);
  const F0 = .84, F1 = .14, B0 = -1.62, B1 = -1.10, y0 = .92, y1 = 1.36; pane(k, [-.78, y0, F0 + .01], [.78, y0, F0 + .01], [.62, y1, F1 + .03], [-.62, y1, F1 + .03], GLASS, .05, .05); pane(k, [.78, y0, B0], [-.78, y0, B0], [-.62, y1, B1], [.62, y1, B1], GLASS, .06, .04);
  for (const s of [1, -1]) { const A = [s * .865, y0 + .02, F0 - .12], B = [s * .865, y0 + .02, B0 + .16], C = [s * .69, y1 - .01, B1 + .08], D = [s * .69, y1 - .01, F1 - .06]; for (const [u, v] of [[0, .47], [.47, 1]]) s > 0 ? pane(k, A, B, C, D, GLASS, .035, .03, u, v) : pane(k, B, A, D, C, GLASS, .035, .03, 1 - v, 1 - u); k.box(s * 1.0, .99, .56, .17, .11, .09, PAINT); for (const z of [.30, -.62]) k.box(s * .972, .62, z, .008, .56, .018, TRIM); for (const z of [-.42, -1.3]) k.box(s * .978, .80, z, .02, .03, .15, RIM);
    for (const z of [1.40, -1.42]) { arch(k, s * .972, .36, z, .43); wheel(k, s * .985, .33, z, .33, .22); }
    k.box(s * .60, .60, 2.27, .33, .13, .10, HEAD); k.box(s * .60, .60, 2.262, .38, .18, .09, TRIM); k.box(s * .62, .80, -2.29, .34, .14, .08, TAIL); }
  k.box(0, .54, 2.31, .66, .17, .06, TRIM); k.box(0, .33, 2.26, 1.45, .10, .12, TRIM); k.box(0, .36, 2.345, .42, .12, .02, PLATE); k.box(0, .40, -2.33, 1.4, .10, .10, TRIM); k.box(0, .62, -2.38, .42, .12, .02, PLATE);
  if (taxi) { k.box(0, 1.53, -.35, .66, .17, .22, AMBER); k.box(0, 1.445, -.35, .72, .05, .28, TRIM); }
}
function van(k) {
  const r = (z, w, y0, y1) => sec(z, w, y0, y1, .12); skin(k, [r(2.72, .82, .45, .9), r(2.62, .95, .34, 1.15), r(2.25, 1.0, .32, 1.32), r(1.78, 1.02, .32, 2.12), r(1.45, 1.02, .32, 2.2), r(1.3, 1.02, .32, 2.2)], PAINT);
  k.box(0, 1.55, -.95, 2.12, 2.05, 4.4, BOX); k.box(0, .46, -.95, 1.9, .16, 4.3, TRIM); for (const y of [.62, 2.5]) k.box(0, y, -.95, 2.16, .07, 4.44, RIM); for (const s of [1, -1]) { for (const z of [1.24, -3.14]) k.box(s * 1.06, 1.55, z, .05, 2.0, .07, RIM); k.box(s * 1.068, 1.62, -.95, .012, .66, 3.0, PAINT); }
  pane(k, [-.96, 1.30, 2.29], [.96, 1.30, 2.29], [.96, 2.08, 1.81], [-.96, 2.08, 1.81], GLASS, .08, .05); for (const s of [1, -1]) { const A = [s * 1.02, 1.28, 2.2], B = [s * 1.02, 1.28, 1.36], C = [s * 1.02, 2.02, 1.36], D = [s * 1.02, 2.02, 1.80]; s > 0 ? pane(k, A, B, C, D, GLASS, .05, .02) : pane(k, B, A, D, C, GLASS, .05, .02); k.box(s * 1.17, 1.45, 2.06, .12, .32, .16, TRIM); for (const z of [1.95, -1.9]) { arch(k, s * 1.07, .42, z, .5); wheel(k, s * 1.08, .40, z, .40, .26); } k.box(s * .72, .78, 2.68, .3, .18, .10, HEAD); k.box(s * .92, .84, -3.17, .13, .3, .05, TAIL); }
  k.box(0, .82, 2.70, .9, .22, .08, TRIM); k.box(0, .50, 2.66, 1.8, .2, .16, TRIM); k.box(0, .52, 2.75, .46, .13, .02, PLATE); k.box(0, 1.55, -3.17, .03, 1.9, .03, TRIM);
}
function bus(k) {
  const w = 1.27; skin(k, [sec(5.75, 1.12, .45, 2.95, .3), sec(5.6, w, .36, 3.12, .24), sec(-5.5, w, .36, 3.12, .24), sec(-5.68, 1.14, .5, 2.98, .3)], PAINT); k.box(0, .46, 0, 2.5, .24, 11.0, TRIM); k.box(0, 3.2, -1.2, 1.5, .2, 3.4, BOX); k.box(0, 3.2, 3, 1.2, .16, 1.8, BOX);
  for (const s of [1, -1]) { for (let i = 0; i < 8; i++) { const z = 4.1 - i * 1.26, A = [s * w * 1.0, 1.35, z + .58], B = [s * w * 1.0, 1.35, z - .58], C = [s * w * .985, 2.5, z - .58], D = [s * w * .985, 2.5, z + .58], M = (i * 5 + (s > 0 ? 1 : 3)) % 7 ? LITIN : GLASS; s > 0 ? pane(k, A, B, C, D, M, .05, .03) : pane(k, B, A, D, C, M, .05, .03); } k.box(s * 1.285, 1.08, 0, .02, .12, 10.6, TRIM); for (const z of [3.3, -3.0]) { arch(k, s * 1.285, .52, z, .62); wheel(k, s * 1.29, .50, z, .50, .3); } k.box(s * .86, .86, 5.73, .36, .2, .1, HEAD); k.box(s * .98, 1.3, -5.68, .22, .42, .08, TAIL); k.box(s * 1.42, 2.4, 5.7, .16, .5, .2, TRIM); }
  pane(k, [-1.12, 1.28, 5.76], [1.12, 1.28, 5.76], [1.12, 2.5, 5.76], [-1.12, 2.5, 5.76], GLASS, .06, .03); pane(k, [-1.0, 2.58, 5.76], [1.0, 2.58, 5.76], [1.0, 2.84, 5.76], [-1.0, 2.84, 5.76], AMBER, .03, .03); k.box(0, .62, 5.76, 2.3, .3, .1, TRIM); pane(k, [1.0, 1.5, -5.69], [-1.0, 1.5, -5.69], [-1.0, 2.5, -5.69], [1.0, 2.5, -5.69], GLASS, .06, .03);
}
// kind, how many of a hundred, and the paint they come in
export const CARS = [
  { n: 58, build: k => saloon(k, 0), cols: ['#c9c6bd', '#22262a', '#6d1a14', '#1d3a54', '#5b6266', '#dcdad2', '#24403a', '#8b8f91', '#3a2c26'] },
  { n: 20, build: k => saloon(k, 1), cols: ['#d39a12', '#c88f10', '#d8a62a'] },
  { n: 24, build: van, cols: ['#8f3a24', '#2f5a6e', '#4c5a3c', '#b7a98c', '#565d61'] },
  { n: 8, build: bus, cols: ['#8c2219', '#1f4d63', '#3c5a45'], heavy: 1 }
].map(c => ({ ...c, geo() { const k = new Lite(); c.build(k); return k.geo(); } }));
