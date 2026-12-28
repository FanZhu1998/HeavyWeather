// How she is built. The hulls were first cut with arms too slight for the shoulders that carry them. Here every length of arm is made as thick and as long
// as a heavyweight's would be at her size, joint by joint, before she is ever drawn: plates, bolts, paint, scars, engine and folded weapons all grow together.
// up, fo, ha, pa: across, along and through, for the upper arm, the forearm with everything it carries, the fist and the shoulder plate. out: how far the shoulder itself moves
export const BUILD = {
  halcyon: { deep: .52, out: [2.4, 1.6, 0], up: [1.38, 1.03, 1.38], fo: [1.27, 1.02, 1.27], ha: [1.42, 1.32, 1.42], pa: [.84, .76, .9], pad: [2.6, 3.4, 0] },
  bessemer: { deep: .58, out: [2.4, 1.6, 0], up: [1.34, 1.0, 1.34], fo: [1.2, .95, 1.2], ha: [1.38, 1.16, 1.38], pa: [.86, .8, .92], pad: [2.6, 3.2, 0] },
  stevedore: { deep: .58, out: [2.4, 1.6, 0], up: [1.4, 1.02, 1.4], fo: [1.24, 1, 1.24], ha: [1.44, 1.34, 1.44], pa: [.9, .86, .94], pad: [2.6, 2.8, 0], R: { up: [1.28, .94, 1.28], fo: [1.2, .88, 1.2], ha: [1.24, .88, 1.24], pa: [.84, .8, .9], pad: [1.6, 2.4, 0] } }
};
const SEG = /^(up|fo|ha|pa)([LR])$/;
// for one machine: where every joint of her arms goes, and how much whatever hangs on it grows
const cache = {};
export function frame(id, rig, over = {}) {
  if (cache[id]) return cache[id]; const D = BUILD[id], F = {}; if (!D) return null; const of = (s, k) => (D[s] && D[s][k]) || D[k];
  for (const s of ['L', 'R']) {
    const g = s === 'L' ? 1 : -1, o = of(s, 'out'), p = of(s, 'pad'), put = (n, j, k) => F[n] = { o: rig[n], j, k }, next = (n, m) => { const q = F[m], a = rig[n]; return q.j.map((v, i) => v + (a[i] - q.o[i]) * q.k[i]); };
    put('up' + s, rig['up' + s].map((v, i) => v + o[i] * (i ? 1 : g)), of(s, 'up')); put('fo' + s, next('fo' + s, 'up' + s), of(s, 'fo')); put('ha' + s, next('ha' + s, 'fo' + s), of(s, 'ha')); if (rig['pa' + s]) put('pa' + s, rig['pa' + s].map((v, i) => v + p[i] * (i ? 1 : g)), of(s, 'pa'));
  }
  // whatever rides on a forearm or a hand is carried along by it
  for (const n in rig) { if (F[n]) continue; let p = over[n] || (/^c\d$/.test(n) ? 'haR' : ''); while (p && !SEG.test(p)) p = over[p]; if (p && F[p]) { const q = F[p]; F[n] = { o: rig[n], j: q.j.map((v, i) => v + (rig[n][i] - q.o[i]) * q.k[i]), k: q.k }; } }
  return cache[id] = F;
}
// one place on her, given from the joint it belongs to
export const grown = (id, n, v) => { const q = cache[id] && cache[id][n]; return q ? v.map((x, i) => x * q.k[i % 3]) : v; };
// the same for a string of balls, four numbers each
export const swollen = (id, n, b) => { const q = cache[id] && cache[id][n]; if (!q) return b; const r = Math.pow(q.k[0] * q.k[1] * q.k[2], 1 / 3); return b.map((x, i) => x * (i % 4 < 3 ? q.k[i % 4] : r)); };

function geometry(g, names, F) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, B = g.attributes.aB.array, T = names.map(n => F[n]); for (let i = 0, n = P.length / 3; i < n; i++) {
    const q = T[B[i * 4 + 3]]; if (!q) continue; const a = i * 3, b = i * 4, { o, j, k } = q; for (let c = 0; c < 3; c++) P[a + c] = j[c] + (P[a + c] - o[c]) * k[c];
    const x = N[b] / k[0], y = N[b + 1] / k[1], z = N[b + 2] / k[2], l = 127 / (Math.hypot(x, y, z) || 1); N[b] = Math.round(x * l); N[b + 1] = Math.round(y * l); N[b + 2] = Math.round(z * l);
  }
}
const along = (v, k) => { const o = v.map((x, i) => x * k[i % 3]); return o; }, unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };

export function refit(d) {
  const id = d.spec.id, K = d.kit, rig = { ...d.rig, ...K.rig }, F = frame(id, rig, { ...d.over, ...K.over }); if (!F || d.geo.userData.fit) return d; d.geo.userData.fit = 1; const names = Object.keys(rig);
  for (const g of [d.geo, d.low, K.geo, K.low]) geometry(g, names, F);
  const put = (n, p) => { const q = F[n]; return q ? p.map((v, i) => q.j[i] + (v - q.o[i]) * q.k[i]) : p; };
  for (const D of [d, K]) { for (const n in D.anchors) { const a = D.anchors[n]; D.anchors[n] = [a[0], ...put(a[0], a.slice(1, 4))]; } for (const q of D.decals || []) { const n = names[q.b]; if (!F[n]) continue; for (let i = 0; i < q.v.length; i += 3) { const p = put(n, q.v.slice(i, i + 3)); q.v[i] = p[0]; q.v[i + 1] = p[1]; q.v[i + 2] = p[2]; } } }
  for (const q of d.glows) { const p = put(names[q[0]], q.slice(1, 4)); q[1] = p[0]; q[2] = p[1]; q[3] = p[2]; }
  // how far each piece of a weapon slides, the way it points, and the track its chain runs on
  const s = F['fo' + K.saw.arm].k, g = F['fo' + K.gun.arm].k, e = F['fo' + ((K.punch && K.punch.arm) || 'R')].k; K.saw.slide = K.saw.slide.map(v => along(v, s)); K.saw.path = K.saw.path.map(v => along(v, s)); K.saw.flat = unit(K.saw.flat.map((v, i) => v / s[i])); K.gun.slide = K.gun.slide.map(v => along(v, g)); K.gun.dir = unit(along(K.gun.dir, g)); K.gun.hinge = [unit(along(K.gun.hinge[0], g)), K.gun.hinge[1]]; K.punch.dir = unit(along(K.punch.dir, e)); if (d.engine) d.engine.slide = along(d.engine.slide, e);
  for (const D of [d, K]) for (const n in D.rig) if (F[n]) D.rig[n] = F[n].j; return d;
}
