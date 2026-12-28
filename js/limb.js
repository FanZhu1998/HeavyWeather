// How a person's arm goes where it is sent. The machines are built on that plan, so their arms keep to it: an elbow hangs where an elbow hangs,
// a shoulder opens only so far behind her, no hand is ever behind her back at the height of a punch, and a fist goes round the front, never through or over the shoulder.
// Everything here is in the chest's own frame, from the shoulder, with x outward for either arm
import { V3, smooth, clamp } from './util.js';

const _n = V3(), _t = V3(), _d = V3();
// where the elbow is, for an arm that points ahead, behind, up, down, out and across: held in against her, and lifted
const HANG = [[[.15, -1, 0], [1, .2, 0]], [[.5, 1, 0], [1, .5, 0]], [[.35, 0, 1], [1, 0, .25]], [[.25, 0, -1], [1, 0, -.35]], [[0, -1, -.25], [0, -.55, -.8]], [[.2, -1, .3], [.1, .2, 1]]];
export function hang(a, sw, o) {
  const W = [Math.max(0, a.z), Math.max(0, -a.z), Math.max(0, a.y), Math.max(0, -a.y), Math.max(0, a.x), Math.max(0, -a.x)]; let x = 0, y = 0, z = 0; for (let i = 0; i < 6; i++) { const w = W[i] * W[i]; if (!w) continue; const [p, q] = HANG[i]; x += w * (p[0] + (q[0] - p[0]) * sw); y += w * (p[1] + (q[1] - p[1]) * sw); z += w * (p[2] + (q[2] - p[2]) * sw); }
  const k = x * a.x + y * a.y + z * a.z; o.set(x - k * a.x, y - k * a.y, z - k * a.z); const l = o.length(); return l > 1e-3 ? o.divideScalar(l) : o.set(0, -1, 0);
}
// how far back an upper arm goes: a good way while it hangs, hardly at all once it is level. And never in behind her
export function opens(u) {
  for (let i = 0; i < 3; i++) { const m = -(.34 + .48 * smooth(-.05, -.62, u.y)); if (u.z >= m) break; const c = smooth(m, -1, u.z); u.x += .35 * c; u.y -= .3 * c; const s = Math.sqrt(1 - m * m) / (Math.hypot(u.x, u.y) || 1e-6); u.set(u.x * s, u.y * s, m); }
  // and one that is sent across her goes across in front: the further, the more it is ahead of her first
  let m = -.10 - .48 * smooth(0, .5, u.z); if (u.x < m) { u.z += 1.4 * (m - u.x); m = -.10 - .48 * smooth(0, .5, u.z); const s = Math.sqrt(1 - m * m) / (Math.hypot(u.y, u.z) || 1e-6); u.set(m, u.y * s, u.z * s); } return u;
}
// where a hand may be: ahead of the shoulder at the height of a blow, a little behind the hip, a little behind the head, and outside her own breastplate. deep: how far that stands out, in arms
export function front(v, len, deep) {
  const x = v.x / len, y = v.y / len, z = v.z / len, f = Math.max(-.02 - .36 * smooth(-.18, -.72, y) - .22 * smooth(.5, .95, y) - .10 * smooth(.5, .9, x), deep * smooth(.12, -.20, x) * smooth(.62, .40, y) * smooth(-1.05, -.8, y)), d = z - f; if (d > .2) return v; v.z = (f + .5 * (d + Math.sqrt(d * d + .0036))) * len; return v;
}
// from one way of pointing to another, no faster than so much at a time, and always round the side that is not her back
const BACK = V3(-.45, .35, -.82).normalize();
export function round(p, v, mx) {
  const an = Math.acos(clamp(p.dot(v), -1, 1)); if (an <= mx) return v; _n.subVectors(v, p).cross(_t.subVectors(BACK, p)); if (_n.lengthSq() < 1e-6) _n.crossVectors(p, v); _t.crossVectors(_n, p); const l = _t.length(); if (l < 1e-6) return v; _t.divideScalar(l); return v.copy(p).multiplyScalar(Math.cos(mx)).addScaledVector(_t, Math.sin(mx));
}
// the shoulder goes with the arm: forward behind a straight punch, up and in under a raised one
export function shrug(v, len, o) { const l = v.length() || 1, z = v.z / l, y = v.y / l, e = smooth(.5, 1, l / len), f = Math.max(0, z), u = smooth(.1, .95, y); return o.set(-.035 * u - .02 * f * e, .075 * u + .02 * f * e, .085 * f * e - .03 * Math.max(0, -z)).multiplyScalar(len); }
