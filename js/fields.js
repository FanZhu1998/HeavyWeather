// The three battlefields: how the ground lies, what it is paved with, how deep the water stands, and what was built on it before tonight.
import { clamp, lerp, smooth, rng } from './util.js';
import { vn, fbm } from './land.js';

// a flat step with a steep face: 0 below a, 1 above b
const step = (a, b, v) => smooth(a, b, v), box = (x, z, cx, cz, hx, hz) => Math.max(Math.abs(x - cx) - hx, Math.abs(z - cz) - hz);

// what stands on an ordinary block of the middle town: four houses, two slabs, or one thing with a tower on it
const block = (c, r, cx, cz, lo, hi) => { const k = r(), H = (a, b) => Math.min(c.gate(cx, cz), r.range(a, b)); if (k < .3) { const a = r() < .5; for (const s of [-1, 1]) c.building(cx + (a ? s * 16 : 0), cz + (a ? 0 : s * 16), a ? r.range(23, 27) : r.range(40, 52), a ? r.range(38, 52) : r.range(23, 27), H(lo, hi)); } else if (k < .62) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { if (r() < .9) c.building(cx + a * 15.5, cz + b * 15.5, r.range(20, 26), r.range(20, 26), H(lo * .6, hi)); } else { const h = Math.min(c.gate(cx, cz), r.range(hi, hi * 1.55)); if (h < 40) c.building(cx, cz, 50, 30, h); else c.tower(cx, cz, r.pick(['podium', 'step', 'cross', 'wedge', 'podium']), 6, Math.round(h / 7.2), 6, { cw: 8.6 }); } };
// and on the blocks behind it, where the money is
const FORMS = ['podium', 'step', 'cross', 'twin', 'wedge', 'crown', 'podium', 'step', 'plain'];
const high = (c, r, cx, cz, lo, hi, tall = 1) => { const g = c.gate(cx, cz); if (g < 60) return block(c, r, cx, cz, 14, g); const n = r() < .34 ? 2 : 1, form = r.pick(FORMS), h = Math.round(r.range(lo, hi) * tall / 7.2); if (n > 1) { const a = r() < .5; for (const s of [-1, 1]) c.tower(cx + (a ? s * 16 : 0), cz + (a ? 0 : s * 16), r.pick(['plain', 'crown', 'wedge', 'plain']), a ? 3 : 6, Math.round(h * r.range(.6, .95)), a ? 6 : 3, { cw: 8.4 }); } else c.tower(cx, cz, form, form === 'twin' ? 6 : 6, h, 6, { cw: r.range(8.0, 8.8), spire: h > 20 && r() < .5 ? r.range(24, 46) : 0 }); };

// how far up out of the bowl a place is, and how high that makes it
const bowl = (x, z) => Math.hypot(x * .98, z) * (1 + .07 * vn(x * .006 + 3, z * .006)) - 196;
const rise = (x, z, d) => { const k = smooth(0, 420, d), s = smooth(0, 60, d); return d <= 0 ? 0 : s * 10 * Math.min(1, d / 60) + k * (150 + 95 * fbm(x * .0021 + 5, z * .0021, 4)) + s * 7 * fbm(x * .011, z * .011, 3) + 60 * smooth(500, 1500, d) * fbm(x * .0011, z * .0011 + 7, 3); };

export const FIELDS = {
  // Dusk. Towers shoulder to shoulder round a park and a square, on a river plain, with the old town still standing in the middle of it
  bands: {
    level: -.30, road: -.395, dry: 0,
    pads: [{ x: -42, z: 42, w: 60, d: 60, kind: 'lawn' }, { x: 42, z: -42, w: 60, d: 60, kind: 'plaza' }, { x: 126, z: 42, w: 61, d: 61, kind: 'plaza' }, { x: -126, z: -126, w: 61, d: 61, kind: 'lawn' }],
    land(x, z, o) { const k = box(x, z, -42, 42, 30, 30); if (k < 0) { const d = Math.hypot(x + 46, z - 46); o.h += 2.4 * smooth(26, 8, d) * smooth(0, -5, k) + .5 * smooth(-1, -8, k) * (1 + vn(x * .08, z * .08)); } },
    plan(c, r) {
      for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) {
        const cx = (i + .5) * 84, cz = (j + .5) * 84, R = Math.max(Math.abs(i + .5), Math.abs(j + .5)); if (c.st.pads.some(p => p.x === cx && p.z === cz)) continue;
        if (R < 1) { if (i > 0 === j > 0) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { if (r() < .12) continue; c.building(cx + a * 15 + r.range(-1.5, 1.5), cz + b * 15 + r.range(-1.5, 1.5), r.range(16, 23), r.range(16, 23), r.range(8, 27)); } }
        else if (R < 2) block(c, r, cx, cz, 26, 60);
        else if (R < 3) high(c, r, cx, cz, 105, 205, c.st.tall);
        else high(c, r, cx, cz, 90, 235, c.st.tall);
      }
    }
  },
  // Midnight. A city in a bowl of hills: a canal through the flat part, and towers climbing the slopes on walls of cast concrete
  wall: {
    level: -.30, road: -.395, dry: 0, town: 1,
    pads: [{ x: 42, z: 42, w: 60, d: 60, kind: 'plaza' }, { x: -42, z: 126, w: 61, d: 61, kind: 'lawn' }, { x: 126, z: -126, w: 61, d: 61, kind: 'plaza' }],
    canal: (x, z) => box(x, ((z + 42 + 840) % 84) - 42, -84, 0, 12.4, 29),
    wild: (x, z) => bowl(x, z) > -2,
    land(x, z, o) { const d = bowl(x, z), c = FIELDS.wall.canal(x, z); if (c < 1.4) { o.h = lerp(0, -7.2 + .5 * vn(x * .1, z * .1), smooth(1.2, -.8, c)); o.w = -2.4; } if (d > -14) { o.h += rise(x, z, d); const k = smooth(-8, 3, d); o.grass = k * (.75 + .3 * vn(x * .03, z * .03)); o.rock = k * smooth(.15, .6, fbm(x * .02 + 9, z * .02, 3)); } },
    far: (x, z) => rise(x, z, bowl(x, z)),
    plan(c, r) {
      const L = c.land; for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) {
        const cx = (i + .5) * 84, cz = (j + .5) * 84, R = Math.max(Math.abs(i + .5), Math.abs(j + .5)); if (c.st.pads.some(p => p.x === cx && p.z === cz) || bowl(cx, cz) > -34) continue;
        if (R < 1) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { if (r() < .18) continue; c.building(cx + a * 15 + r.range(-1.5, 1.5), cz + b * 15 + r.range(-1.5, 1.5), r.range(16, 23), r.range(16, 23), r.range(9, 30)); } }
        else if (R < 2) block(c, r, cx, cz, 26, 66); else high(c, r, cx, cz, 95, 190, 1);
      }
      // up the sides: slim towers on shelves cut into the hill, and houses between them
      const at = []; for (let n = 0, k = 0; n < 900 && k < 74; n++) { const x = r.range(-248, 248), z = r.range(-248, 248), d = bowl(x, z); if (d < 9) continue; const big = k < 30, s = big ? r.pick([3, 3, 4]) : r.pick([1, 2]), w = s * (big ? 7.6 : 8.4); if (at.some(q => Math.max(Math.abs(q[0] - x), Math.abs(q[1] - z)) < (q[2] + w) / 2 + (big ? 7 : 4))) continue; const y = L.at(x, z) + (big ? 1 : .5); at.push([x, z, w]); L.shelf(x, z, w / 2 + 2.5, w / 2 + 2.5, y); if (big) c.tower(x, z, r.pick(['plain', 'crown', 'cross', 'plain', 'step']), s, r.int(8, 19), s, { cw: 7.6, y, st: r.pick([4, 4, 2, 0, 1]), lit: 1.25 }); else c.building(x, z, w, s * 8.4, r.pick([7, 7, 14, 21]), { y, lit: 1.3 }); k++; }
    }
  },
  // First light, and dry. A working harbour: quays, a basin, cranes, tanks and boxes, a ship alongside, and the towers standing behind it
  eye: {
    level: -2.6, road: -.30, dry: 1, sunK: 1.0, town: .12,
    far: (x, z) => { const d = z - 420 - 60 * vn(x * .004, 3), e = Math.max(Math.abs(x + 60) - 620 - .5 * Math.max(0, z), -9e3), h = smooth(0, 700, d) * (190 + 150 * fbm(x * .0017 + 2, z * .0017, 4)), k = smooth(0, 260, e) * smooth(-760, -300, z) * (70 + 90 * fbm(x * .003, z * .003 + 4, 4)), q = z < -98 ? -16 : 0; return Math.max(q, q + Math.max(h, k)); },
    pads: [{ x: 0, z: -78, w: 520, d: 45, kind: 'quay', edge: 1 }, { x: -126, z: -36, w: 61, d: 40, kind: 'yard' }, { x: -210, z: -36, w: 61, d: 40, kind: 'yard' }, { x: 133, z: -36, w: 48, d: 40, kind: 'yard' }, { x: -126, z: 42, w: 61, d: 61, kind: 'yard' }, { x: 126, z: 42, w: 61, d: 61, kind: 'quay' }, { x: 210, z: 42, w: 61, d: 61, kind: 'quay' }, { x: 210, z: -36, w: 61, d: 40, kind: 'rail' }, { x: 42, z: 126, w: 60, d: 60, kind: 'lawn' }],
    port: {
      ship: [-138, -117.5, 0], cranes: [[-190, -78, 0, 0], [-146, -78, 0, 0], [-98, -78, 0, 0], [146, -78, 0, 1], [196, -78, 0, 1]],
      yards: [[-126, -37, 4, 10, 4.2], [-210, -37, 4, 10, 4.6], [135, -37, 3, 10, 3.6], [-126, 26, 4, 7, 3.6], [-126, 58, 4, 7, 4.2], [-46, -34, 2, 4, 2.2], [210, -36, 4, 6, 3]],
      tanks: [[110, 26], [142, 26], [110, 58], [142, 58], [200, 34], [226, 60]]
    },
    land(x, z, o) { const e = smooth(-99.6, -101.4, z), b = smooth(1.2, -.8, box(x, z, 85, -66, 19, 37)), n = 2 * vn(x * .02, z * .02); o.h = lerp(o.h, -13.5 + n, Math.max(e, b * .82)); if (z < -178) o.h += 11 * smooth(-178, -188, z) * smooth(-204, -194, z) * smooth(60, 80, Math.abs(x + 20)); },
    plan(c, r) {
      const low = (x, z, nx, nz, ny, o = {}) => c.put(x, z, nx, ny, nz, [[0, nx, 0, ny, 0, nz]], { st: 5, cw: 8.4, bare: 1, quiet: 1, lit: .5, ...o });
      // sheds along the back of the quay, offices, a cold store
      low(-42, 28, 6, 3, 2, { tint: .3 }); low(-42, 58, 6, 3, 2, { tint: .8 }); low(44, -34, 3, 3, 1, { st: 3, tint: .55 }); low(42, 24, 6, 3, 2, { st: 2, tint: .1 }); c.building(30, 58, 22, 22, 22, { st: 0 }); c.building(56, 58, 22, 20, 29, { st: 4 }); low(-20, -36, 2, 2, 2, { st: 2 });
      for (let i = -4; i < 4; i++) for (let j = 0; j < 4; j++) { const cx = (i + .5) * 84, cz = (j + .5) * 84, I = Math.abs(i + .5); if (c.st.pads.some(p => p.x === cx && p.z === cz)) continue; if (j === 0) { if (I > 2.6) block(c, r, cx, cz, 14, 34); } else if (j === 1) I < 2 ? block(c, r, cx, cz, 24, 62) : high(c, r, cx, cz, 80, 150, 1); else high(c, r, cx, cz, 105, 240, c.st.tall); }
    }
  }
};
