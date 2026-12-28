// Fetches and unpacks a machine or a kaiju. The geometry was modelled ahead of time and is stored, without loss, as the pixels of a grey PNG:
// vertex and index streams, split into byte planes and stored as differences so they compress well.
import * as THREE from 'three';
import { refit } from './build.js';

async function inflate(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = new Uint8Array(await r.arrayBuffer()), v = new DataView(b.buffer), parts = []; let p = 8, W = 0;
  while (p < b.length) { const n = v.getUint32(p), t = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]); if (t === 'IHDR') W = v.getUint32(p + 8); if (t === 'IDAT') parts.push(b.subarray(p + 8, p + 8 + n)); p += n + 12; }
  const raw = new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), H = raw.length / (W + 1), out = new Uint8Array(W * H); for (let y = 0; y < H; y++) out.set(raw.subarray(y * (W + 1) + 1, (y + 1) * (W + 1)), y * W); return out;
}
async function viaPicture(url) { // older phones: let the picture decoder do the work and read the pixels back
  const im = new Image(); im.src = url; await im.decode(); const W = im.naturalWidth, H = im.naturalHeight, out = new Uint8Array(W * H), c = document.createElement('canvas'), S = 256; c.width = W; c.height = S; const x = c.getContext('2d', { willReadFrequently: true });
  for (let y = 0; y < H; y += S) { const n = Math.min(S, H - y); x.drawImage(im, 0, y, W, n, 0, 0, W, n); const d = x.getImageData(0, 0, W, n).data; for (let i = 0, o = y * W; i < W * n; i++) out[o + i] = d[i * 4]; } return out;
}
const pixels = url => inflate(url).catch(() => viaPicture(url));
function mesh(d, o, nv, nt) {
  const next = n => { const a = d.subarray(o, o + n); o += n; return a; }, P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), A = new Uint8Array(nv * 4), B = new Uint8Array(nv * 4);
  for (let k = 0; k < 3; k++) { const lo = next(nv), hi = next(nv); let s = 0; for (let i = 0; i < nv; i++) { s = s + lo[i] + hi[i] * 256 & 65535; P[i * 3 + k] = (s << 16 >> 16) / 256; } }
  const run = (T, k, f) => { const a = next(nv); let s = 0; for (let i = 0; i < nv; i++) { s = s + a[i] & 255; T[i * 4 + k] = f ? f(s) : s; } };
  for (let k = 0; k < 3; k++) run(N, k); run(A, 2); run(A, 0); run(A, 1); run(B, 0); run(A, 3); run(B, 3); run(B, 1); for (let i = 0; i < nv; i++) { const g = B[i * 4 + 1]; B[i * 4 + 1] = g & 31; B[i * 4 + 2] = g >> 5; }
  const U = new Uint16Array(nv * 2); for (let k = 0; k < 2; k++) { const lo = next(nv), hi = next(nv); let s = 0; for (let i = 0; i < nv; i++) { s = s + lo[i] + hi[i] * 256 & 65535; U[i * 2 + k] = s; } } // her place on the pictures of what she has been through
  const a = next(nt * 3), b = next(nt * 3), c = next(nt * 3), I = nv > 65535 ? new Uint32Array(nt * 3) : new Uint16Array(nt * 3); let m = 0; for (let i = 0; i < I.length; i++) { const q = m - (a[i] | b[i] << 8 | c[i] << 16); I[i] = q; if (q >= m) m = q + 1; }
  const g = new THREE.BufferGeometry(), at = (T, n, u) => new THREE.BufferAttribute(T, n, u); g.setAttribute('position', at(P, 3)); g.setAttribute('normal', at(N, 4, true)); g.setAttribute('aA', at(A, 4, true)); g.setAttribute('aB', at(B, 4)); g.setAttribute('aU', at(U, 2, true)); g.setIndex(at(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 45, 0), 90); return [g, o];
}
function hide(d, o, nv, nt) { // the same streams for a kaiju: a place on its pictures, and soft weights to four joints
  const next = n => { const a = d.subarray(o, o + n); o += n; return a; }, P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new Uint16Array(nv * 2), T = [0, 1, 2].map(() => new Uint8Array(nv * 4));
  const wide = f => { const lo = next(nv), hi = next(nv); let s = 0; for (let i = 0; i < nv; i++) { s = s + lo[i] + hi[i] * 256 & 65535; f(i, s); } };
  for (let k = 0; k < 3; k++) wide((i, s) => P[i * 3 + k] = (s << 16 >> 16) / 256); const run = (A, k) => { const a = next(nv); let s = 0; for (let i = 0; i < nv; i++) { s = s + a[i] & 255; A[i * 4 + k] = s; } }; for (let k = 0; k < 3; k++) run(N, k); for (let k = 0; k < 2; k++) wide((i, s) => U[i * 2 + k] = s); for (const A of T) for (let k = 0; k < 4; k++) run(A, k);
  const a = next(nt * 3), b = next(nt * 3), c = next(nt * 3), I = nv > 65535 ? new Uint32Array(nt * 3) : new Uint16Array(nt * 3); let m = 0; for (let i = 0; i < I.length; i++) { const q = m - (a[i] | b[i] << 8 | c[i] << 16); I[i] = q; if (q >= m) m = q + 1; }
  const g = new THREE.BufferGeometry(), at = (n, A, k, u) => g.setAttribute(n, new THREE.BufferAttribute(A, k, u)); at('position', P, 3); at('normal', N, 4, true); at('aU', U, 2, true); at('aM', T[0], 4); at('skinIndex', T[1], 4); at('skinWeight', T[2], 4, true); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 45, -20), 130); return [g, o];
}
// a kaiju's hide comes as three pictures: which way every crease faces, its colour, and what glows, shines or lets light through. The files are kept; the pixels are not.
const files = {};
const file = url => files[url] || (files[url] = fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.blob(); }).catch(e => { delete files[url]; throw e; }));
async function picture(b, max) {
  try { const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let im = await createImageBitmap(b, o); if (im.width > max) { try { const s = await createImageBitmap(im, { ...o, resizeWidth: max, resizeHeight: max, resizeQuality: 'high' }); if (s.width === max) { im.close(); im = s; } } catch { } } return im; }
  catch { const u = URL.createObjectURL(b), im = new Image(); im.src = u; await im.decode(); URL.revokeObjectURL(u); if (im.naturalWidth <= max) return im; const c = document.createElement('canvas'); c.width = c.height = max; c.getContext('2d').drawImage(im, 0, 0, max, max); return c; }
}
const kept = (id, L) => L.map(k => file(new URL(`../machines/${id}-${k}.jpg`, import.meta.url).href)), HIDE = ['n', 'c', 'm'], WORN = ['w', 'd'];
async function sheets(id, L, { max = 2048, aniso = 4 } = {}) {
  const t = {}; await Promise.all(L.map(async k => { const im = await picture(await file(new URL(`../machines/${id}-${k}.jpg`, import.meta.url).href), k === 'm' ? max / 2 : max), x = t[k] = new THREE.Texture(im); x.flipY = false; x.premultiplyAlpha = false; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.anisotropy = aniso; if (k === 'c') x.colorSpace = THREE.SRGBColorSpace; x.onUpdate = () => { x.onUpdate = null; if (im.close) im.close(); }; x.needsUpdate = true; })); return t;
}
export const hideOf = (id, o) => sheets(id, HIDE, o);
// a machine's come as two: what is left of her paint, what is burnt and what has run down; and which way the beaten steel faces
export const wearOf = (id, o) => sheets(id, WORN, o);
// the two blasts, step by step
export const gasOf = o => sheets('gas', ['a', 'b', 'm'], o);
const cache = {};
const tries = {}; // a browser may remember a failed module, so a second attempt asks under a new name
const load = (id, f) => cache[id] || (cache[id] = Promise.all([import(`../machines/${id}.js${tries[id] ? '?r=' + tries[id] : ''}`).then(m => m.default), pixels(new URL(`../machines/${id}.png`, import.meta.url).href)]).then(([m, d]) => { const [v, t, lv, lt] = m.n, [geo, o] = f(d, 0, v, t), [low] = f(d, o, lv, lt); return { ...m, geo, low }; }).catch(e => { delete cache[id]; tries[id] = (tries[id] || 0) + 1; throw e; }));
// a machine comes as two files: the hull, and the weapons it folds away
export const loadMachine = id => { kept(id, WORN).forEach(p => p.catch(() => { })); return Promise.all([load(id, mesh), load(id + '-kit', mesh)]).then(([d, kit]) => refit({ ...d, kit })); }, loadBeast = id => Promise.all([load(id, hide), ...kept(id, HIDE)]).then(([d]) => d);
export { inflate, viaPicture };
