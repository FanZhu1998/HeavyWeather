// Small maths helpers shared by every module.
import * as THREE from 'three';
export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export function rng(seed) {
  let s = seed >>> 0;
  const f = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.sign = () => f() < .5 ? -1 : 1;
  return f;
}
export const R = rng(90210);

// Damped spring, implicit step: stays stable at any frame rate and gives the settle after every heavy move.
export class Spring {
  constructor(x = 0) { this.x = x; this.v = 0; }
  step(target, freq, zeta, dt) {
    const w = TAU * freq, f = 1 + 2 * dt * zeta * w, oo = w * w, hoo = dt * oo, det = 1 / (f + dt * hoo);
    const x = (f * this.x + dt * this.v + dt * hoo * target) * det;
    this.v = (this.v + hoo * (target - this.x)) * det; this.x = x; return x;
  }
  kick(v) { this.v += v; }
  set(x) { this.x = x; this.v = 0; }
}
export class Spring3 {
  constructor(x = 0, y = 0, z = 0) { this.a = new Spring(x); this.b = new Spring(y); this.c = new Spring(z); this.p = new THREE.Vector3(x, y, z); }
  step(t, freq, zeta, dt) { this.p.set(this.a.step(t.x, freq, zeta, dt), this.b.step(t.y, freq, zeta, dt), this.c.step(t.z, freq, zeta, dt)); return this.p; }
  kick(x, y, z) { this.a.v += x; this.b.v += y; this.c.v += z; }
  set(v) { this.a.set(v.x); this.b.set(v.y); this.c.set(v.z); this.p.copy(v); }
}
export const ease = {
  lin: t => t,
  io: t => t * t * (3 - 2 * t),
  io5: t => t * t * t * (t * (t * 6 - 15) + 10),
  in2: t => t * t, in3: t => t * t * t, in4: t => t * t * t * t,
  out2: t => 1 - (1 - t) * (1 - t), out3: t => 1 - Math.pow(1 - t, 3), out5: t => 1 - Math.pow(1 - t, 5),
  back: t => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  slam: t => t < .72 ? .5 * Math.pow(t / .72, 1.6) : .5 + .5 * Math.pow((t - .72) / .28, 1.35)
};
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const srgb = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }; // three stores linear values
// smooth value noise for shake and idle sway
export function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), h = n => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }; return h(i) * (1 - u) + h(i + 1) * u; }
