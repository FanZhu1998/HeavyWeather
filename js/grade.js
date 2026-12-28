// The colourist's desk. Each storm has a look of its own, worked out in a space that matches the eye and baked into a small cube of colour that the last pass looks everything up in.
import * as THREE from 'three';

const N = 32, lin = x => x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4), enc = x => x <= .0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - .055, cl = x => x < 0 ? 0 : x > 1 ? 1 : x, sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
const toLab = (r, g, b) => { const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const toRGB = (L, a, b) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; };
const D = Math.PI / 180, turn = (h, c, w) => { let d = Math.abs(h - c) % 360; if (d > 180) d = 360 - d; return sm(w, 0, d); };

// lo and hi: what the shadows and the lights lean towards, as a hue in degrees and how far. toe and con: how hard the blacks fall and the middle climbs.
// sat: overall; dens: how much a strong colour darkens, the way dye does on film. hue: [centre, width, turn, saturation, lightness] for one family of colours
export const LOOKS = {
  // copper light over petrol-blue shadow
  bands: { lo: [226, .046], hi: [72, .030], con: 1.27, piv: .45, toe: .010, white: .985, sat: 1.05, dens: .16, hue: [[44, 48, 10, 1.14, .010], [165, 42, 10, 1.10, .0], [255, 50, -18, .92, -.006]] },
  // steel moonlight, sodium lamps, one unnatural pink
  wall: { lo: [246, .036], hi: [78, .022], con: 1.36, piv: .41, toe: .004, white: .99, sat: .96, dens: .14, hue: [[350, 38, 4, 1.24, .008], [70, 40, -8, 1.12, .010], [250, 60, -10, .90, -.004]] },
  // milk and honey, with slate underneath
  eye: { lo: [238, .036], hi: [74, .020], con: 1.18, piv: .48, toe: .014, white: .985, sat: 1.03, dens: .18, hue: [[92, 36, -12, 1.04, .006], [236, 46, -6, 1.06, -.012], [140, 50, 22, .66, -.01]] },
  // sodium and wet iron
  dock: { lo: [222, .034], hi: [74, .028], con: 1.14, piv: .44, toe: .016, white: .985, sat: 1.02, dens: .14, hue: [[62, 44, -4, 1.12, .008]] },
  // silver left in the print: for the moments when time slows down
  silver: { lo: [244, .020], hi: [82, .016], con: 1.40, piv: .47, toe: .004, white: 1, sat: .62, dens: .05, hue: [[45, 40, 0, 1.35, 0], [165, 40, 0, 1.3, 0], [350, 40, 0, 1.35, 0]] },
};
const cache = {};
export function cube(name) {
  if (cache[name]) return cache[name]; const k = LOOKS[name] || LOOKS.dock, A = new Uint8Array(N * N * N * 4), P = k.piv; let o = 0; const la = Math.cos(k.lo[0] * D) * k.lo[1], lb = Math.sin(k.lo[0] * D) * k.lo[1], ha = Math.cos(k.hi[0] * D) * k.hi[1], hb = Math.sin(k.hi[0] * D) * k.hi[1];
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let [L, a, b] = toLab(lin(x / (N - 1)), lin(y / (N - 1)), lin(z / (N - 1))); let C = Math.hypot(a, b), h = (Math.atan2(b, a) / D + 360) % 360;
    // the curve: straight through the pivot, eased at both ends so nothing slams shut
    let t = L < P ? P * Math.pow(L / P, k.con) : 1 - (1 - P) * Math.pow((1 - L) / (1 - P), k.con); t = mix(t, L, .25 * sm(.75, 1, L)); L = k.toe + t * (k.white - k.toe);
    const vivid = sm(.02, .12, C); for (const [c, w, tr, s, l] of k.hue) { const q = turn(h, c, w) * vivid; h += tr * q; C *= mix(1, s, q); L += l * q * C * 8; }
    C *= k.sat * (1 - .22 * sm(.12, .03, C) * (1 - k.sat < 0 ? 0 : 1)); L -= k.dens * C * C * sm(.15, .5, L) * 1.6; a = Math.cos(h * D) * C; b = Math.sin(h * D) * C;
    // split tone: the deep end leans one way and the bright end the other, and pure colour is left to be itself
    const calm = 1 - .72 * sm(.05, .2, C), s0 = sm(.62, .12, L) * sm(0, .16, L) * calm, s1 = sm(.45, .85, L) * sm(1, .93, L) * calm; a += la * s0 + ha * s1; b += lb * s0 + hb * s1;
    let q = toRGB(L, a, b); for (let i = 0; i < 6 && (Math.max(...q) > 1.001 || Math.min(...q) < -.001); i++) { a *= .86; b *= .86; q = toRGB(L, a, b); } for (let i = 0; i < 3; i++) A[o++] = Math.round(cl(enc(Math.max(0, q[i]))) * 255); A[o++] = 255;
  }
  const T = new THREE.Data3DTexture(A, N, N, N); T.format = THREE.RGBAFormat; T.type = THREE.UnsignedByteType; T.minFilter = T.magFilter = THREE.LinearFilter; T.wrapS = T.wrapT = T.wrapR = THREE.ClampToEdgeWrapping; T.unpackAlignment = 1; T.colorSpace = THREE.NoColorSpace; T.needsUpdate = true; return cache[name] = T;
}
