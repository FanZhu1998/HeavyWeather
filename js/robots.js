// The forty-foot box: cargo, rubble and ammunition.
import { mat } from './kit.js';
const METAL = {
  F: mat('#30353a', .8, .5, .25, 1), D: mat('#34393d', .9, .42, .3, 2) };
export function container(k, col, seedDecal) { // a true 40-foot box: the best ruler on the whole machine
  const m = mat(col, 0, .5, .75, 2); k.use(m); const L = 12.2, h = 2.6, w = 2.44; k.box(L, h, w, .08, { m }); for (let i = 0; i < 20; i++) { const x = -L / 2 + .55 + i * .585; for (const s of [1, -1]) k.at(x, 0, s * w / 2, () => k.box(.3, h - .34, .14, .05)); } for (let i = 0; i < 20; i++) k.at(-L / 2 + .55 + i * .585, h / 2, 0, () => k.box(.3, .12, w - .3, .04)); k.use(METAL.D); for (const a of [1, -1]) for (const b of [1, -1]) k.at(a * (L / 2 - .1), 0, b * (w / 2 - .06), () => k.box(.26, h + .06, .26, .05));
}
