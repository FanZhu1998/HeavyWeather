// What flies: the heavy lifters that carry a machine out to the storm, and the strike jets that come when she calls. One unit is one metre.
import { Kit, mat, crect, ngon } from './kit.js';
import { TAU, lerp } from './util.js';

const PI = Math.PI, H = PI / 2, one = () => { const k = new Kit({ root: [0, 0, 0] }); k.maxE = 7; k.bone('root'); return k; };
const HULL = mat('#43524c', .15, .5, .72, 0), BELLY = mat('#2c353a', .3, .52, .6, 0), DARK = mat('#191d20', .7, .42, .35, 1), STEEL = mat('#6d7478', 1, .34, .35, 2), GLASS = mat('#070b0f', .3, .06, 0, 2), RED = mat('#a63a24', .1, .48, .7, 0), BONE = mat('#c9c3b2', .05, .5, .7, 0), HAZ = mat('#d9a01c', 0, .5, .7, 5), YEL = mat('#d9a21c', 0, .5, .6, 2);
const glow = (hex, e) => ({ ...mat(hex, 0, .3, 0, 3), e });
// a ring lying across the direction of flight: width, height, corner, how far forward, how far up
const sec = (w, h, c, z, y = 0) => crect(w, h, c, z, 0, -y);

export const CRAFT = {
  // Skyhook: tandem rotors, four turbines, a winch where the cargo bay ought to be
  lifter() {
    const k = one(); k.use(HULL).at(0, 0, 0, H, 0, 0, () => k.loft([sec(2.2, 2.0, .8, 13.6, -1.1), sec(4.3, 4.0, 1.3, 11.6, -.5), sec(5.6, 5.8, 1.5, 7.6), sec(5.8, 6.2, 1.3, 2), sec(5.8, 6.2, 1.3, -8), sec(5.4, 6.0, 1.4, -11.5, .5), sec(3.2, 3.8, 1, -14.6, 1.7)], { c: .35 }));
    k.use(GLASS).at(0, 1.05, 11.5, .5, 0, 0, () => k.box(3.7, 2.7, 1.9, .5)); for (const s of [1, -1]) k.at(s * 2.35, .75, 9.5, 0, s * .16, 0, () => k.box(.7, 2.2, 2.6, .25)); k.at(0, -1.7, 12.2, -.35, 0, 0, () => k.box(2.4, 1.3, 1.2, .35)); k.use(HULL).at(0, 1.2, 11.9, .5, 0, 0, () => k.box(.3, 2.8, 1.9, .1));
    // the two pylons
    k.use(HULL).at(0, 2.6, 6.8, () => k.loft([crect(4.6, 7.4, 1.2, 0), crect(3.6, 5.4, 1.1, 2.0, 0, .2), crect(2.4, 3.2, .9, 3.7, 0, .5)], { c: .3 })); k.use(HULL).at(0, 2.4, -10.2, () => k.loft([crect(5, 8.4, 1.3, 0), crect(4.2, 7.2, 1.3, 3, 0, -.5), crect(3.3, 5.4, 1.1, 5.4, 0, -1), crect(2.4, 3.6, .9, 6.9, 0, -1.1)], { c: .3 }));
    k.use(RED).at(0, 8.1, -11.3, () => k.box(3.5, .9, 5.7, .3)); k.use(BONE).at(0, 7.1, -11.1, () => k.box(3.75, .7, 6.1, .25));
    for (const [y, z] of [[6.3, 7.3], [9.3, -11.3]]) { k.use(DARK).at(0, y + .5, z, () => k.cyl(1.15, 1.5, { seg: 14, c: .2, r2: .85 })); k.use(STEEL).at(0, y + 1.6, z, () => k.cyl(.5, 1.6, { seg: 12 })); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.bar([Math.cos(a) * 1, y + .8, z + Math.sin(a) * 1], [Math.cos(a) * .62, y + 2.2, z + Math.sin(a) * .62], .13, 5); } }
    // turbines
    for (const s of [1, -1]) for (const [y, z, L] of [[5.6, -9.4, 7.6], [3.5, -8.7, 6.8]]) k.at(s * 3.5, y, z, () => { k.use(DARK).at(0, 0, 0, H, 0, 0, () => k.lathe([[0, L * .42], [1.05, L * .44], [1.34, L * .5], [1.42, L * .36], [1.4, -L * .3], [1.12, -L * .48], [.88, -L * .5], [.8, -L * .36], [0, -L * .34]], 16)); k.use(HULL).at(0, 0, 0, H, 0, 0, () => k.lathe([[1.42, L * .3], [1.52, L * .26], [1.52, -L * .1], [1.42, -L * .14]], 16)); k.use(glow('#ff7a2a', 1.6)).at(0, 0, -L * .36, H, 0, 0, () => k.cyl(.68, .1, { seg: 12, c: .02 })); k.use(STEEL).at(-s * .9, -.5, .4, () => k.box(1.4, .5, 1.2, .12)); });
    // sponsons, doors, ribs, steps
    k.use(BELLY); for (const s of [1, -1]) { k.at(s * 3.2, -1.95, -2.6, H, 0, 0, () => k.loft([sec(.8, 1.2, .3, 9.4), sec(1.9, 2.5, .7, 7.4), sec(1.9, 2.5, .7, -6.4), sec(.9, 1.3, .3, -8.6)], { c: .2 })); k.use(HULL).at(s * 2.95, .5, 5.4, () => k.box(.3, 3.6, 2.4, .12)); k.use(GLASS); for (let i = 0; i < 5; i++) k.at(s * 2.92, .95, 2.2 - i * 2.3, 0, 0, H, () => k.cyl(.52, .2, { seg: 12, c: .04 })); k.use(DARK); for (let i = 0; i < 6; i++) k.at(s * 2.92, 0, 3.4 - i * 2.6, () => k.box(.18, 5.6, .3, .06)); k.use(BELLY); }
    k.use(BELLY).at(0, -2.9, -1.4, () => k.box(4.4, .7, 19, .25)); k.use(BONE).at(0, .3, -4.1, () => k.box(5.96, 6.0, 1.1, .3)); k.use(RED).at(0, .3, -5.3, () => k.box(5.94, 6.0, .9, .3));
    // legs and wheels
    for (const s of [1, -1]) for (const z of [7.6, -9]) { k.use(STEEL).bar([s * 2.4, -2.6, z], [s * 3.5, -4.4, z - .3], .26, 7); k.bar([s * 1.6, -2.8, z], [s * 3.3, -4.2, z - .3], .16, 6); k.use(DARK); for (const o of [-.5, .5]) k.at(s * 3.6 + o, -4.6, z - .3, 0, 0, H, () => k.lathe([[0, -.28], [.5, -.3], [.86, -.24], [.95, 0], [.86, .24], [.5, .3], [0, .28]], 14)); }
    // the winch house: drum, sheave, hazard paint, and floodlights that look straight down
    k.use(HAZ).at(0, -3.7, -1.2, () => k.box(4.8, 1.5, 7.4, .3)); k.use(DARK).at(0, -4.7, -1.2, () => k.box(3.4, 1.0, 5.4, .2)); k.use(STEEL).at(0, -4.8, -1.2, 0, 0, H, () => k.cyl(1.15, 2.5, { seg: 16, c: .12 })); for (const s of [1, -1]) k.at(s * 1.35, -4.9, -1.2, 0, 0, H, () => k.cyl(1.75, .26, { seg: 18, c: .06 })); k.use(DARK).at(0, -5.55, -1.2, () => k.box(3.5, .55, 1.7, .14)); for (const s of [1, -1]) k.use(STEEL).at(s, -5.95, -1.2, () => k.lathe([[.40, .35], [.74, .35], [.82, .1], [.70, -.34], [.52, -.42], [.40, -.3]], 14));
    for (const s of [1, -1]) { k.use(DARK).at(s * 1.9, -4.8, 3.6, .5, 0, 0, () => k.box(1.1, .9, 1.3, .2)); k.use(glow('#e8f1ff', 4)).at(s * 1.9, -5.25, 3.9, .5, 0, 0, () => k.box(.8, .12, .9, .04)); } k.use(DARK).at(0, -3.2, 10.6, () => k.box(1.6, 1.1, 1.6, .3)); k.use(glow('#f3f6ff', 5)).at(0, -3.55, 11.3, .7, 0, 0, () => k.box(1.1, .12, .8, .04));
    // small stuff that gives it scale
    k.use(STEEL); k.bar([1.2, 3.3, 3], [1.2, 4.9, 2.4], .06, 4); k.bar([-1.4, 3.3, -2], [-1.4, 5.2, -2.8], .06, 4); k.use(BONE).at(0, 3.35, 0, () => k.box(1.1, .5, 3.4, .2)); k.use(DARK).at(0, 3.4, -4.2, () => k.box(2.4, .6, 2.2, .15)); for (let i = 0; i < 4; i++) k.at(-.9 + i * .6, 3.75, -4.2, () => k.box(.24, .18, 1.9, .05)); k.use(STEEL).at(3.05, -.2, 8.6, () => k.box(.3, .3, 3.2, .08)); k.at(3.05, 1.6, 7.2, () => k.box(.9, .5, .9, .12));
    k.use(glow('#ff2a18', 7)).at(3.35, .1, 6.2, () => k.box(.3, .4, .7, .08)); k.use(glow('#2aff7a', 5)).at(-3.35, .1, 6.2, () => k.box(.3, .4, .7, .08)); return k.geometry();
  },
  rotor() { // four drooping blades and the head that holds them
    const k = one(); k.use(STEEL).at(0, 0, 0, () => k.cyl(.95, .7, { seg: 12, c: .16 })); k.at(0, .5, 0, () => k.cyl(.5, .5, { seg: 10, c: .12 })); for (let i = 0; i < 4; i++) k.at(0, .1, 0, 0, i * H, 0, () => { k.use(STEEL).at(1.5, 0, 0, () => k.box(1.6, .34, .5, .1)); k.use(DARK).at(6.2, .1, .1, .1, 0, -.018, () => k.box(8.8, .17, .92, .05)); k.use(YEL).at(10.9, .02, .1, .1, 0, -.018, () => k.box(.9, .18, .93, .05)); }); return k.geometry();
  },
  // what hangs from the cables. Everything here is measured from the seat of the hook, with y running up the line of pull
  block() { // one great sheave between two weighted cheeks, and the swivel under it
    const k = one(), cheek = [[-.62, -1.9], [.62, -1.9], [1.42, -.9], [1.5, .55], [1.05, 1.5], [-1.05, 1.5], [-1.5, .55], [-1.42, -.9]]; for (const s of [1, -1]) { k.use(HAZ).at(0, 4, s * .62, () => k.slab(cheek, .34, .09)); k.use(DARK).at(0, 3.7, s * .9, () => k.slab([[-.5, -1.3], [.5, -1.3], [.98, -.5], [.98, .5], [-.98, .5], [-.98, -.5]], .3, .09)); k.use(STEEL).at(0, 4, s * 1.02, H, 0, 0, () => k.cyl(.36, .5, { seg: 12, c: .08 })); for (const [x, y] of [[-1.0, 4.9], [1.0, 4.9], [-.8, 2.9], [.8, 2.9]]) k.bolt(x, y, s * .8, .15); }
    k.use(STEEL).at(0, 4, 0, H, 0, 0, () => k.lathe([[.3, .36], [.86, .36], [1.24, .40], [1.27, .30], [1.02, .10], [1.02, -.10], [1.27, -.30], [1.24, -.40], [.86, -.36], [.3, -.36]], 26)); k.use(DARK).at(0, 1.95, 0, () => k.box(1.5, .5, 1.3, .14)); k.use(STEEL).at(0, 1.5, 0, () => k.cyl(.52, .7, { seg: 14, c: .1 })); k.at(0, 1.13, 0, () => k.cyl(.66, .22, { seg: 6, c: .05 })); return k.geometry();
  },
  horn() { // a double hook, forged like an anchor: one horn for each leg of the sling
    const k = one(); k.use(STEEL).at(0, .75, 0, () => k.cyl(.36, 1.4, { seg: 12, c: .06 })); for (const s of [1, -1]) k.tube([[0, .5, 0], [s * .08, -.12, 0], [s * .5, -.62, 0], [s * 1.12, -.66, 0], [s * 1.62, -.22, 0], [s * 1.66, .42, 0]], .33, 9, { n: 12 }); k.use(RED).at(0, -.02, 0, () => k.box(.7, .5, .8, .12)); return k.geometry();
  },
  eye() { // the top of each sling: a loop over the horn, and the sleeve it is pressed into. y runs down the cable
    const k = one(); k.use(STEEL).at(0, .1, 0, 0, 0, H, () => k.torus(.60, .19, { seg: 7, n: 18 })); k.use(DARK).at(0, 1.35, 0, () => k.lathe([[0, -.75], [.44, -.7], [.56, -.5], [.56, .35], [.42, .75], [0, .75]], 12)); return k.geometry();
  },
  shackle() { // the foot of each sling: socket, bow, and a pin that can be blown. y runs up the cable
    const k = one(); k.use(STEEL).at(0, 2.5, 0, () => k.lathe([[0, -.75], [.5, -.7], [.62, -.35], [.42, .75], [0, .75]], 12)); k.tube([[-.62, 0, 0], [-.78, .75, 0], [-.42, 1.55, 0], [0, 1.78, 0], [.42, 1.55, 0], [.78, .75, 0], [.62, 0, 0]], .21, 8, { n: 14 }); k.at(0, 0, 0, 0, 0, H, () => k.cyl(.25, 2.2, { seg: 10, c: .05 })); k.use(RED); for (const s of [1, -1]) k.at(s * .92, 0, 0, 0, 0, H, () => k.cyl(.42, .5, { seg: 8, c: .08 })); return k.geometry();
  },
  lug() { // and what it is made fast to: a plate on the armour that stays when the rest has gone
    const k = one(); k.use(DARK).at(0, -.05, 0, () => k.box(1.5, .5, 2.7, .12)); for (const z of [-1.05, 1.05]) for (const x of [-.5, .5]) k.at(x, .2, z, 0, 0, 0, () => k.cyl(.15, .22, { seg: 6, c: .03 })); k.use(STEEL).at(0, .72, 0, 0, H, 0, () => k.slab([[-1.0, -.6], [1.0, -.6], [.62, .5], [.3, .78], [-.3, .78], [-.62, .5]], .52, .08)); return k.geometry();
  },
  // F-35A, to its own drawings: 15.7 metres long, 10.7 across, one engine, everything it carries kept inside. Nose forward, no maker's name and nobody's number
  jet() {
    const k = one(), S = mat('#4d5459', .28, .46, .42, 0), P = mat('#5d656a', .22, .5, .35, 2), D = mat('#23282c', .5, .5, .4, 2), HOLE = mat('#07090a', .1, .9, 0, 2), GOLD = mat('#5a4216', .95, .07, 0, 2), EYE = mat('#8a6a34', .95, .05, 0, 2), HOT = mat('#8a8078', 1, .36, .3, 2); k.maxE = 2.2;
    // one slice through her: the hard edge down each side, a rounded back above it, a flat belly below
    const cut = (z, hw, yc, top, tw, bot, bw) => { const u = [[hw, yc], [lerp(tw, hw, .72), lerp(yc, top, .52)], [lerp(tw, hw, .22), lerp(yc, top, .9)], [tw * .5, top], [-tw * .5, top], [-lerp(tw, hw, .22), lerp(yc, top, .9)], [-lerp(tw, hw, .72), lerp(yc, top, .52)], [-hw, yc], [-lerp(bw, hw, .5), lerp(yc, bot, .66)], [-bw, bot], [bw, bot], [lerp(bw, hw, .5), lerp(yc, bot, .66)]]; return u.map(p => [p[0], p[1], z]); };
    k.use(S); k.loft([cut(7.85, .07, -.18, -.10, .04, -.26, .04), cut(7.3, .36, -.14, .10, .14, -.42, .14), cut(6.3, .66, -.07, .37, .28, -.70, .30), cut(5.2, .88, 0, .57, .40, -.90, .44), cut(4.0, 1.02, .05, .74, .48, -1.01, .58), cut(3.0, 1.10, .08, .88, .54, -1.05, .68), cut(2.0, 1.32, .10, .99, .62, -1.06, .92), cut(1.0, 1.66, .12, 1.04, .70, -1.06, 1.18), cut(-1.0, 1.82, .12, 1.03, .80, -1.05, 1.24), cut(-3.0, 1.78, .10, .95, .80, -.93, 1.1), cut(-4.8, 1.5, .08, .80, .66, -.74, .8), cut(-6.05, 1.06, .06, .70, .54, -.60, .56)], { round: 1, c: .04, crease: .72 });
    // the seam where the nose cone meets the rest, and the tape that seals every joint
    k.use(P); for (const [z, a, b] of [[5.55, .80, .05], [2.55, 1.2, .06], [-2.1, 1.835, .07], [-4.2, 1.62, .06]]) { const q = z > 5 ? cut(z, .81, -.02, .505, .362, -.836, .395) : z > 2 ? cut(z, 1.205, .09, .928, .574, -1.053, .79) : z > -3 ? cut(z, 1.81, .11, .995, .81, -.99, 1.17) : cut(z, 1.6, .09, .855, .71, -.81, .905), G = 1.006; k.loft([q.map(p => [p[0] * G, p[1] * G, z + b]), q.map(p => [p[0] * G, p[1] * G, z - b])], { round: 1, c: 0, crease: .72 }); }
    // canopy: one piece of gold glass with a single bow across it, and the spine that runs back from it
    const dome = (z, w, h, y0) => [0, .16, .34, .5, .66, .84, 1].map(t => [Math.cos(t * PI) * w, y0 + Math.sin(t * PI) * h, z]).concat([[-w * .5, y0 - .2, z], [w * .5, y0 - .2, z]]);
    k.use(GOLD).loft([dome(5.35, .10, .04, .52), dome(4.9, .36, .34, .55), dome(4.3, .50, .62, .58), dome(3.6, .55, .76, .62), dome(2.9, .53, .72, .70), dome(2.35, .46, .52, .80)], { round: 1, c: .02, crease: .4 }); k.use(D); k.tube([[.52, .60, 4.22], [.44, .98, 4.12], [.24, 1.20, 4.06], [0, 1.27, 4.04], [-.24, 1.20, 4.06], [-.44, .98, 4.12], [-.52, .60, 4.22]], .035, 5, { n: 12 });
    k.use(S).loft([dome(2.5, .50, .60, .80), dome(1.7, .56, .54, .84), dome(.2, .58, .40, .88), dome(-1.6, .52, .24, .88), dome(-3.2, .40, .10, .84)], { round: 1, c: .02, crease: .5 }); k.use(D).at(0, 1.235, .75, () => k.box(.5, .03, 1.1, .01));
    // the eye under the nose, cut like a stone
    k.use(D).at(0, -.84, 5.05, () => k.box(.62, .1, 1.05, .04)); k.use(EYE).loft([[[.30, -.86, 5.5], [-.30, -.86, 5.5], [-.26, -.86, 4.62], [.26, -.86, 4.62]], [[.16, -1.13, 5.26], [-.16, -1.13, 5.26], [-.13, -1.13, 4.86], [.13, -1.13, 4.86]]], { c: 0, crease: .95 });
    k.sym(s => {
      k.bone('root');
      // intake: the lip leans forward, there is a swelling in place of a splitter, and it is black inside
      const lip = (dz, x1, x0, y1, y0) => [[x0, y1 + .02, dz - .1], [x1 - .22, y1, dz - .05], [x1, y1 - .22, dz + .22], [x1 + .06, lerp(y0, y1, .42), dz + .38], [x1 - .12, y0 + .16, dz + .1], [x1 - .42, y0, dz - .12], [x0, y0 + .02, dz - .3]]; k.use(S).loft([lip(2.95, 1.70, .86, .54, -.90), lip(1.9, 1.76, .9, .62, -1.0), lip(.6, 1.80, 1.0, .66, -1.03)], { round: 1, c: 0, crease: .8 }); k.use(P).loft([lip(2.99, 1.72, .84, .56, -.92), lip(2.9, 1.725, .84, .565, -.925)], { round: 1, c: 0, crease: .8 }); k.use(HOLE).loft([lip(3.0, 1.62, .95, .46, -.80), lip(2.8, 1.60, .96, .45, -.79)], { round: 1, c: 0, crease: .8 }); k.use(S).at(.92, -.14, 3.15, 0, .06, 0, () => k.lathe([[0, .5], [.2, .4], [.3, 0], [.2, -.4], [0, -.5]], 10));
      // wing: straight edges, swept thirty-five degrees in front and fourteen the other way behind
      const foil = (x, le, te, y, t) => [[x, y, le], [x, y + t * .62, lerp(le, te, .16)], [x, y + t, lerp(le, te, .42)], [x, y + t * .4, lerp(le, te, .8)], [x, y, te], [x, y - t * .4, lerp(le, te, .8)], [x, y - t * .7, lerp(le, te, .42)], [x, y - t * .45, lerp(le, te, .16)]]; k.use(S).loft([foil(1.5, 1.5, -3.95, .10, .16), foil(3.4, .02, -3.44, .10, .11), foil(5.33, -1.36, -2.94, .10, .05)], { round: 1, c: .015, crease: .6, alt: 0 });
      k.use(S).at(0, .10, 0, H, 0, 0, () => k.slab([[1.05, 3.05], [1.72, 2.35], [1.78, 1.3], [1.05, 1.0]], .16, .05)); k.use(P).at(0, .105, 0, H, 0, 0, () => { k.slab([[1.62, 1.44], [5.30, -1.32], [5.30, -1.52], [1.62, 1.14]], .115, .03); k.slab([[1.9, -3.62], [5.30, -2.72], [5.30, -2.92], [1.9, -3.86]], .06, .02); }); k.use(D).at(0, .11, 0, H, 0, 0, () => k.slab([[1.9, -2.92], [4.7, -2.42], [4.7, -2.47], [1.9, -2.98]], .13, .01));
      // tailplane, all of it moves
      k.use(S).loft([foil(1.28, -4.75, -7.75, .02, .09), foil(3.43, -6.28, -7.38, .02, .035)], { round: 1, c: .01, crease: .6, alt: 0 }); k.use(P).at(0, .02, 0, H, 0, 0, () => { k.slab([[1.5, -4.86], [3.41, -6.22], [3.41, -6.38], [1.5, -5.1]], .07, .02); k.slab([[1.3, -7.5], [3.41, -7.2], [3.41, -7.36], [1.3, -7.72]], .05, .015); }); k.use(S).at(1.2, .0, -5.9, () => k.box(.62, .62, 3.2, .2));
      // two fins, leaning out
      k.at(1.30, .52, 0, 0, 0, -.44, () => { const fin = (y, le, te, t) => [[0, y, le], [t, y, lerp(le, te, .35)], [t * .5, y, lerp(le, te, .8)], [0, y, te], [-t * .5, y, lerp(le, te, .8)], [-t, y, lerp(le, te, .35)]]; k.use(S).loft([fin(0, -2.7, -6.25, .11), fin(2.72, -4.75, -5.98, .035)], { round: 1, c: .01, crease: .6 }); k.use(P); k.at(0, 0, 0, 0, H, 0, () => { k.slab([[2.78, .06], [4.80, 2.70], [5.0, 2.70], [3.06, .06]], .10, .02); k.slab([[5.55, .1], [5.56, 2.6], [5.62, 2.6], [5.62, .1]], .12, .01); }); });
      // what is behind the bay doors
      k.use(HOLE).at(.80, -1.03, -.2, () => k.box(.92, .10, 4.3, .01)); k.use(D).at(.80, -1.06, -.2, () => { k.box(.92, .05, .12, .01); }); k.use(P); k.at(.80, -1.03, 2.02, () => k.box(1.0, .12, .05, .01)); k.at(.80, -1.0, -2.42, () => k.box(1.0, .12, .05, .01));
      k.use(glow(s > 0 ? '#ff2a18' : '#2aff7a', 7)).at(5.31, .10, -1.75, () => k.box(.07, .07, .3, .02));
    });
    k.bone('root');
    // one round nozzle, its edge cut into teeth so that it throws nothing straight back
    k.use(D).at(0, .05, 0, H, 0, 0, () => k.lathe([[.92, -5.7], [.90, -6.1], [.84, -6.35]], 20, { open: 1 })); k.use(HOT).at(0, .05, 0, H, 0, 0, () => k.lathe([[.60, -5.9], [.82, -6.05], [.84, -6.3], [.70, -7.0], [.655, -7.0], [.72, -6.35], [.50, -6.2]], 30)); for (let i = 0; i < 15; i++) { const a = i / 15 * TAU; k.at(Math.cos(a) * .675, .05 + Math.sin(a) * .675, -7.0, 0, 0, a, () => k.at(0, 0, 0, 0, H, 0, () => k.slab([[-.02, -.135], [-.02, .135], [.24, 0]], .05, .012))); } k.use(D).at(0, .05, -6.25, H, 0, 0, () => k.cyl(.62, .1, { seg: 18, c: .02 })); k.use(glow('#ffb27a', 9)).at(0, .05, -6.34, H, 0, 0, () => k.cyl(.5, .06, { seg: 16, c: .02 }));
    k.use(glow('#fff4e0', 5)).at(0, .98, -4.35, () => k.box(.12, .06, .2, .02)); return k.geometry();
  },
  // one of its bay doors, hinged along x = 0 and shut flat: saw-toothed at both ends like everything else on it that has to open
  door() { const k = one(), S = mat('#4d5459', .28, .46, .42, 0), D = mat('#2b3135', .5, .5, .4, 2); const z = 2.12, t = .22; k.use(S).at(0, -.02, -.2, H, 0, 0, () => k.slab([[0, z - .06], [.115, z + t - .06], [.23, z - .06], [.345, z + t - .06], [.46, z - .06], [.46, -z], [.345, -z - t], [.23, -z], [.115, -z - t], [0, -z]], .05, .012)); k.use(D).at(.23, .02, -.2, () => { k.box(.05, .05, 3.9, .01); for (const q of [-1.5, -.5, .5, 1.5]) k.at(0, 0, q, () => k.box(.40, .05, .06, .01)); }); return k.geometry(); },
  missile() { const k = one(), W = mat('#d4d2c8', .1, .4, .3, 2), D = mat('#3a4044', .5, .4, .3, 2); k.use(W).at(0, 0, 0, H, 0, 0, () => k.lathe([[0, 2.7], [.16, 2.4], [.3, 1.8], [.34, 1.2], [.34, -2], [.26, -2.2], [0, -2.2]], 10)); k.use(RED).at(0, 0, .9, H, 0, 0, () => k.lathe([[.35, .2], [.38, .16], [.38, -.16], [.35, -.2]], 10)); k.use(D); for (let i = 0; i < 4; i++) k.at(0, 0, 0, 0, 0, i * H + .78, () => { k.at(.55, 0, -1.7, () => k.box(.6, .06, .8, .02)); k.at(.48, 0, .6, () => k.box(.4, .05, .5, .02)); }); return k.geometry(); }
};
