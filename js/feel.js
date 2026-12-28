// What all that weight does to everything round it. One shock goes out from each step, blow and fall, and the camera, the water,
// the glass, the cars, the lamps and the air all answer it. The monsters' voices live here too, because the mouth, the breath and
// the rain have to move with the sound.
import { G, quakeAt, darkAt, airAt, calm } from './gfx.js';
import { DUST } from './fx.js';
import { V3, clamp, damp } from './util.js';

const rnd = (a = 0, b = 1) => a + (b - a) * Math.random();
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? .3 : 1;
const GLINT = [1.5, 1.7, 1.9];

export const Feel = {
  feelStart() { this.sp = { x: 0, y: 0, z: 0, r: 0, vx: 0, vy: 0, vz: 0, vr: 0 }; this.thumps = []; this.rum = 0; this.gl = 0; this.e.mouth = 0; this.e.vo = null; this.e.mutter = 2.5; this.e.taunt = rnd(9, 14); calm(); this.timeStart(); },
  // k: about .4 for a step, 1 for a heavy blow, 2 for a body hitting the ground
  quake(p, k, o = {}) {
    if (k < .06 || !this.sp) return; const c = this.g.cam.position, d = Math.hypot(c.x - p.x, c.y, c.z - p.z); quakeAt(p.x, p.z, k); if (k > 1.5) darkAt(p.x, p.z, 48 + 44 * k);
    this.thumps.push({ t: d / 520, k: k * clamp(1.4 - d / 240, .25, 1.15) }); this.rum = Math.min(1.7, Math.max(this.rum, k * clamp(1.5 - d / 260, .3, 1.1)) + k * .12); if (this.city.tremor) this.city.tremor(p.x, p.z, k * (o.t ?? 1), 62 + 46 * k); if (k > .75 && this.ph) this.ph.hop(p.x, p.z, 46 + 40 * k, 5.2 * k); if (k > .3) this.loosen(p, k); if (k > 1 && d < 190) this.g.splat = Math.min(.7, this.g.splat + .34 * k * (1 - d / 190)); // muddy water reaches the lens
    if (k > 1.15 && this.city.alarm && this.city.alarm(p, 70 + 35 * k)) this.a.carAlarm && this.a.carAlarm(this.pan(p));
  },
  // the lens is shoved the way the blow went, then hauled back
  kick(dir, k) { const s = this.sp; if (!s) return; s.vx += dir.x * k * 46 * still; s.vz += dir.z * k * 46 * still; s.vr += (Math.random() < .5 ? -1 : 1) * k * .5 * still; },
  // hide is not armour: a blow runs through it
  ripple(at, k) { const u = this.e.fig.u; if (!u || !u.uRip) return; const i = this.rip = 1 - (this.rip || 0); u.uRip.value[i].set(at.x, at.y, at.z, G.uTime.value); u.uRipK.value.setComponent(i, Math.min(1.7, k)); },
  // plaster, dust and window glass come off whatever is standing near
  loosen(p, k) {
    const L = this.city.b; if (!L) return; const R = 34 + 46 * k, near = []; for (const B of L) if (B.alive && B.h > 9 && !(B.f > .4)) { const d = Math.hypot(B.x - p.x, B.z - p.z); if (d < R) near.push(B); } let n = Math.min(near.length, Math.round(k * 3.4 + rnd(0, .8)));
    const c = this.g.cam.position; while (n-- > 0) { const B = near[Math.floor(Math.random() * near.length)], onX = Math.random() < .5, sx = c.x > B.x ? 1 : -1, sz = c.z > B.z ? 1 : -1, x = onX ? B.x + sx * (B.w / 2 + .7) : B.x + rnd(-.45, .45) * B.w, z = onX ? B.z + rnd(-.45, .45) * B.d : B.z + sz * (B.d / 2 + .7), y = B.h * rnd(.35, 1), q = V3(x, y, z), nx = onX ? sx : 0, nz = onX ? 0 : sz;
      for (let i = 0; i < 1 + k * 1.6; i++) this.fx.puffAt(V3(x + rnd(-3, 3) * (onX ? 0 : 1), y + rnd(-2, 2), z + rnd(-3, 3) * (onX ? 1 : 0)), V3(nx * rnd(1, 4), rnd(-4, 0), nz * rnd(1, 4)), { s0: 1.4, s1: rnd(5, 9), life: rnd(1.2, 2.6), a: .42, c: DUST, up: -5, drag: .9, soft: 3 });
      if (k > .55) for (let i = 0; i < 3 + 7 * k; i++) this.fx.streak(V3(q.x + rnd(-4, 4) * (onX ? .1 : 1), q.y + rnd(-5, 3), q.z + rnd(-4, 4) * (onX ? 1 : .1)), V3(nx * rnd(2, 9) + rnd(-2, 2), rnd(-3, 5), nz * rnd(2, 9) + rnd(-2, 2)), { life: rnd(.7, 1.9), w: rnd(.08, .2), len: .025, g: 21, c: GLINT, a: .2, drag: .15 }); }
    if (k > .8 && near.length && this.clock - this.gl > .7) { this.gl = this.clock; this.a.glass && this.a.glass(clamp(k * .42, .25, .8), this.pan(near[0])); }
  },
  // run the shocks on their way to the camera, and the springs they set going
  feelStep(dt) {
    const s = this.sp; if (!s) return; for (let i = this.thumps.length - 1; i >= 0; i--) { const q = this.thumps[i]; q.t -= dt; if (q.t <= 0) { this.thumps.splice(i, 1); s.vy += q.k * 58 * still; s.vr += (Math.random() < .5 ? -1 : 1) * q.k * .34 * still; s.vx += rnd(-1, 1) * q.k * 15 * still; this.cam.trauma = Math.min(1, this.cam.trauma + q.k * .17); } }
    const n = Math.max(1, Math.ceil(dt / .009)), h = dt / n; for (let i = 0; i < n; i++) { s.vy += (-900 * s.y - 11 * s.vy) * h; s.y += s.vy * h; s.vx += (-300 * s.x - 13 * s.vx) * h; s.x += s.vx * h; s.vz += (-300 * s.z - 13 * s.vz) * h; s.z += s.vz * h; s.vr += (-620 * s.r - 9 * s.vr) * h; s.r += s.vr * h; }
    this.rum *= Math.exp(-dt * 1.7); this.a.rumble && this.a.rumble(clamp(this.rum, 0, 1.3));
  },

  // ---- the monster's throat: roar, snarl, pain, growl, death. Returns how long the cry lasts
  cry(kind, v = 1, o = {}) {
    const e = this.e, q = e && e.vo; if (!e || !this.sp || !this.a.throat) return 0;
    // a roar is not cut short by every punch: only what truly floors her takes it out of her mouth
    if (q && q.big && kind !== 'death' && !o.hard && q.t < (q.kind === 'roar' ? (o.force && kind === 'pain' ? Math.min(2.4, q.d * .6) : q.d * .8) : o.force ? .5 : q.d * .7)) return 0; const r = this.a.throat(e.id, kind, v, this.pan(e.ac.wp('head')), o); if (!r) return 0; e.vo = { t: -(o.wait || 0), at: r.at, d: r.dur, r: r.rate || 1, env: r.env, k: v, big: kind === 'roar' || kind === 'death' || (kind === 'pain' && v > .9), kind, n: 0, w: 0 }; e.mutter = r.dur + rnd(1.2, 3.4); return r.dur;
  },
  voiceStep(dt0) {
    const e = this.e, q = e.vo, R = this.g.roar; let m = 0; if (q) { if (q.at === undefined || !this.a.now) q.t += dt0; else { const n = this.a.now(); if (q.n0 === undefined) { q.n0 = q.at; q.t = 0; } if (n > q.n0) { q.t += (n - q.n0) * (this.a.pitch || 1); q.n0 = n; } } // the sound's own clock, slowed when the sound is, so mouth and voice can't come apart
      if (q.t >= q.d) e.vo = null; else if (q.t > 0) { const i = q.t * q.r * 20, a = Math.floor(i); m = ((q.env[a] || 0) + ((q.env[a + 1] || 0) - (q.env[a] || 0)) * (i - a)) / 9; } }
    e.mouth = damp(e.mouth || 0, m * (q && q.big ? 1 : .62), m > e.mouth ? 26 : 12, dt0); if (!q || !q.big || m < .16) { R.k = damp(R.k, 0, 14, dt0); return; }
    const a = e.ac, p = a.wp('jaw'), h = a.B.head, d = V3(0, 0, 1).transformDirection(h.matrixWorld), k = m * q.k, f = V3(d.x, 0, d.z).normalize(), near = clamp(1.6 - this.g.cam.position.distanceTo(p) / 170, .3, 1.2); p.addScaledVector(d, 6); R.p.copy(p).addScaledVector(d, 5); R.k = damp(R.k, k * near, 20, dt0); this.cam.trauma = Math.max(this.cam.trauma, .5 * k * near * still); if (Math.random() < dt0 * 46 * this.fx.tk) this.fx.breath(p, d, k, null);
    if (!q.n && k > .5) { q.n = 1; this.loosen({ x: p.x + f.x * 42, z: p.z + f.z * 42 }, .75); }
    q.w -= dt0; if (q.w <= 0) { q.w = .3; airAt(p, .5 * k); quakeAt(p.x + f.x * 26, p.z + f.z * 26, .36 * k); this.rum = Math.max(this.rum, .5 * k); }
    if (Math.random() < dt0 * 26 && a.y > -20) { const r = rnd(16, 74), s = rnd(-.3, .3) * r, x = a.pos.x + f.x * r - f.z * s, z = a.pos.z + f.z * r + f.x * s; this.g.water.poke(x, z, 5, .5 * k); this.fx.puffAt(V3(x, .8, z), V3(f.x * 24 * k, rnd(1, 5), f.z * 24 * k), { s0: 2, s1: rnd(7, 13), life: rnd(.7, 1.4), a: .26, c: [.6, .65, .68], drag: 1.3, soft: 4 }); }
  },
  // mutters between blows, so she is never quite silent
  mutterStep(dt) { const e = this.e; if (this.cine || e.vo || ['dead', 'intro', 'held', 'air'].includes(e.st)) return; e.mutter -= dt; if (e.mutter <= 0) this.cry('growl', e.st === 'stagger' || e.st === 'finish' ? .8 : e.rage ? .85 : .62, { rate: e.st === 'finish' ? .86 : 1 }); }
};
