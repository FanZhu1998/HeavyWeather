// What weight does to the fight. Whatever part of a body meets a building goes through it and the building gives; a limb that has been let go falls, drags,
// is knocked about and lands by its own weight; and masonry and cars are kicked, blown and heaped up by everything that happens around them. The sums are Jolt's (phys.js).
import { World, physicsReady } from './phys.js';
import { V3, clamp, sat, smooth } from './util.js';

const ALL = ['armL', 'armR', 'legL', 'legR', 'tail', 'head'], set = (M, list, w, t) => { for (const k of list) { const q = M[k] || (M[k] = [0, 2]); if (w >= q[0]) { q[0] = w; q[1] = t; } } }, _d = V3();

export const Heft = {
  heftStart() {
    this.ph = this.gA = this.gB = null; this.crT = 0; this.e.blow = null; const P = this.g.q.puffs; if (physicsReady()) try { this.ph = new World({ max: P > 400 ? 130 : P > 200 ? 75 : 40 }); this.city.attach(this.ph); this.gA = this.ph.giant(this.sA, this.p.fig, 1); this.gB = this.ph.giant(this.sB, this.e.fig, 0); } catch (e) { console.warn('the physics would not start', e); this.ph = null; this.city.detach(); }
    this.fx.bl.push = (p, r, h) => { const g = this.w.land ? this.street(p) : 0; if (p.y - g < r * 1.25 + 2) this.dent(V3(p.x, 0, p.z), clamp(r * .85, 4, 24), clamp(r * .26, .8, 6) * (1 - .5 * clamp((p.y - g) / (r + 2), 0, 1)), { soot: .95, n: r * .6, v: 1.2, quiet: 1 }); if (this.ph) this.ph.blast(p, r * 3 + 8, (r * 1.3 + 5) * h); };
  },
  heftEnd() { this.fx.bl.push = null; if (!this.ph) return; this.city.detach(); try { this.ph.dispose(); } catch (e) { console.warn(e); } this.ph = this.gA = this.gB = null; },
  // how loosely each limb hangs just now
  slack(dt) {
    if (!this.ph) return; const e = this.e, p = this.p, M = {}, N = {}, a = e.ac.act, t = a ? a.t : 0;
    if (e.blow) { const b = e.blow; b.t += dt; const w = b.k * smooth(0, .03, b.t) * (1 - smooth(.18, .85, b.t)); if (b.t > .9) e.blow = null; else { set(M, ['head'], .75 * w, 2.6); set(M, ['armL', 'armR'], .55 * w, 2.2); set(M, ['tail'], .5 * w, 1.4); } }
    if (e.st === 'dead') set(M, ALL, .94, .8); else if (e.st === 'air') set(M, ALL, .95, 1.1);
    else if (e.st === 'held') { const L = this.th && this.th.loose; if (L) for (const k in L) set(M, [k], L[k][0], L[k][1]); }
    else if (e.st === 'down' && a) { const L = a.mv.len || 5, w = smooth(0, .22, t) * (1 - smooth(L * .46, L * .68, t)); set(M, ALL, .9 * w, 1.2); }
    if (p.st === 'down' || p.st === 'dead') { const q = p.ac.act, L = q && q.mv.len || 3, w = p.st === 'dead' ? .8 : q ? smooth(0, .2, q.t) * (1 - smooth(L * .42, L * .66, q.t)) * .7 : 0; set(N, ['armL', 'armR', 'head'], w, 2.4); set(N, ['legL', 'legR'], w * .8, 2.4); }
    this.ph.mood(this.gB, M); this.ph.mood(this.gA, N);
  },
  // d: which way, k: how hard
  struck(n, at, d, k) { const e = this.e; if (!this.ph) return; e.blow = { t: 0, k: clamp(.35 + k * .45, .4, 1), n, p: at.clone(), v: d.clone().multiplyScalar(11 * k).setY(3 * k), go: 1 }; },
  heft(dt) {
    this.slack(dt); if (this.ph) { this.ph.step(dt); const b = this.e.blow; if (b && b.go && b.t > 0) { b.go = 0; for (const n of b.n === 'chest' ? ['neck', 'upL', 'upR'] : ['head', 'neck']) this.ph.hit(this.gB, n, b.p, b.v); } }
    this.crT -= dt; for (const [f, S] of [[this.p, this.sA], [this.e, this.sB]]) { const a = f.ac; if (!S || !f.fig.group.visible || a.y < -60 || f === this.p && f.st === 'intro') continue; S.place(); const n = this.city.plough(S.P, dt); if (!n) continue;
      if (n > 1 && !a.hold && !['held', 'air', 'dead'].includes(f.st)) { a.vel.multiplyScalar(1 - Math.min(.15, n * .025)); if (a.speed > 4 && n > 3) a.flinch(_d.copy(a.vel).setY(0).normalize().negate(), .14); }
      this.crN = (this.crN || 0) + n; if (this.crT <= 0) { this.crT = .13; const q = this.city.hitAt, k = this.crN; this.crN = 0; this.a.crumble(clamp(k / 9, .25, 1.3), this.pan(q)); this.shake(clamp(k * .012, .02, .22)); if (k > 4) this.quake(q, clamp(k * .03, .15, .7), { t: .5 }); } }
  }
};
