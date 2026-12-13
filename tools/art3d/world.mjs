// World pieces: the living miniature factory (concept A), the night-shift belt
// set (concept B), the scrapyard set (concept C), and shared props.
import { THREE, M, rbox, box, cyl, sphere, torus, cone, gear, group, at, woodTex, brickTex, stripeTex, noiseTex, halo } from './kit.mjs';
import { chains } from './items.mjs';

const PI = Math.PI;
export const opts = {
  diorama: { w: 1400, h: 1000, elev: 34, zoom: 1.9, blob: false, shadow: 0.6, exposure: 0.95 },
  dioramaNight: { w: 1400, h: 1000, elev: 34, zoom: 1.9, blob: false, shadow: 0.6, exposure: 0.95 },
  truck: { size: 512, elev: 34, ortho: true, fill: 0.9 },
  van: { size: 512, elev: 34, ortho: true, fill: 0.9 },
  coin: { size: 256, elev: 40, ortho: false },
  mystery: { size: 384, elev: 26, ortho: false, exposure: 0.95 },
  boxGear: { size: 384, elev: 26, ortho: false, exposure: 0.95 },
  boxCrate: { size: 384, elev: 26, ortho: false, exposure: 0.95 },
  boxPower: { size: 384, elev: 26, ortho: false, exposure: 0.95 },
  boxToy: { size: 384, elev: 26, ortho: false, exposure: 0.95 },
  hopper: { size: 512, elev: 30, ortho: false },
  belt: { w: 1400, h: 400, elev: 55, zoom: 1.0, blob: false, shadow: 0.5 },
  junk: { size: 384, elev: 28, ortho: false, exposure: 0.95 },
  crane: { size: 640, elev: 24, ortho: false },
  yard: { w: 1400, h: 1000, elev: 34, zoom: 1.9, blob: false, shadow: 0.6 }
};

export const tree = (s = 1, c = '#4f9d45') => group(at(cyl(0.08 * s, 0.11 * s, 0.6 * s, M.wood(2, '#7a5230', '#4a2f18')), 0, 0.3 * s), at(sphere(0.42 * s, M.paint(c, 0.8), 18), 0, 0.85 * s), at(sphere(0.3 * s, M.paint(c, 0.8), 18), 0.22 * s, 1.15 * s, 0.05 * s), at(sphere(0.28 * s, M.paint(c, 0.8), 18), -0.2 * s, 1.08 * s, -0.08 * s));
export const pine = (s = 1) => group(at(cyl(0.07 * s, 0.09 * s, 0.4 * s, M.wood(2, '#7a5230', '#4a2f18')), 0, 0.2 * s), at(cone(0.45 * s, 0.8 * s, M.paint('#3f8a4f', 0.8), 10), 0, 0.75 * s), at(cone(0.34 * s, 0.6 * s, M.paint('#4b9d5a', 0.8), 10), 0, 1.15 * s));
export const barrel = (c) => group(at(cyl(0.22, 0.22, 0.55, M.paint(c, 0.4)), 0, 0.28), ...[0.1, 0.46].map(y => at(torus(0.225, 0.025, M.darkSteel()), 0, y, 0, PI / 2)));
export const pallet = () => group(...[-0.3, 0, 0.3].map(z => at(box(0.9, 0.08, 0.18, M.wood(5)), 0, 0.17, z)), ...[-0.35, 0, 0.35].map(x => at(box(0.14, 0.12, 0.8, M.wood(6)), x, 0.06, 0)));
export const lamp = () => group(at(cyl(0.04, 0.05, 1.6, M.darkSteel()), 0, 0.8), at(rbox(0.36, 0.08, 0.14, 0.03, M.darkSteel()), 0.14, 1.6, 0), at(sphere(0.06, M.glow('#ffe7a0', 2)), 0.26, 1.55, 0));
export const fence = (n) => { const g = group(); for (let i = 0; i < n; i++) g.add(at(box(0.06, 0.4, 0.06, M.paint('#f4efe4', 0.6)), i * 0.4, 0.2, 0)); g.add(at(box(n * 0.4, 0.05, 0.04, M.paint('#f4efe4', 0.6)), (n - 1) * 0.2, 0.3, 0)); g.add(at(box(n * 0.4, 0.05, 0.04, M.paint('#f4efe4', 0.6)), (n - 1) * 0.2, 0.15, 0)); return g; };

// sawtooth roof hall
export function hall(w, h, d, wall, roofCol = '#4f5b66') {
  const g = group(at(box(w, h, d, wall), 0, h / 2));
  const n = Math.round(w / 1.2), tw = w / n;
  for (let i = 0; i < n; i++) {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(tw, 0); s.lineTo(tw, 0.7); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); geo.translate(-w / 2 + i * tw, h, -d / 2);
    const m = new THREE.Mesh(geo, M.paint(roofCol, 0.5)); m.castShadow = m.receiveShadow = true; g.add(m);
    const gl = box(0.04, 0.62, d * 0.92, M.paint('#9fd3f0', 0.1)); gl.position.set(-w / 2 + (i + 1) * tw - 0.03, h + 0.33, 0); g.add(gl);
  }
  return g;
}
export const windows = (g, w, h, z, n, rows = 1, lit = false) => { for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) g.add(at(box(0.36, 0.42, 0.04, lit ? M.glow('#ffd37a', 1.2) : M.paint('#8fc6e6', 0.15)), -w / 2 + (i + 0.5) * w / n, 0.7 + r * 0.75, z)); };

export function base(w, d, top = '#79b95a') {
  return group(at(rbox(w, 0.9, d, 0.25, M.paint('#9b6b45', 0.9)), 0, -0.45), at(rbox(w + 0.02, 0.18, d + 0.02, 0.1, M.paint(top, 0.85)), 0, -0.06));
}

export function diorama(night = false) {
  const g = base(13, 9.5, night ? '#2e4a3a' : '#7dbd5a');
  // yard + road
  g.add(at(box(12.4, 0.04, 2.0, M.tex(noiseTex('#5d646b', 14), 0.9)), 0, 0.03, 3.4));
  for (let i = 0; i < 9; i++) g.add(at(box(0.6, 0.05, 0.1, M.paint('#f6e6a8', 0.6)), -5.6 + i * 1.4, 0.04, 3.4));
  g.add(at(box(7.6, 0.03, 2.4, M.tex(noiseTex('#a9a69d', 10), 0.95)), 0.6, 0.02, 1.25));
  // main hall
  const h = hall(5.2, 2.0, 3.2, M.brick(), '#56616c'); windows(h, 5.2, 2.0, 1.62, 5, 1, night); h.add(at(rbox(1.3, 1.3, 0.1, 0.04, M.tex(stripeTex('#d9dde0', '#9aa2a8', 10), 0.5)), 1.4, 0.65, 1.62));
  h.add(at(rbox(2.0, 0.5, 0.08, 0.06, M.paint('#d6453a', 0.4)), -1.2, 2.0, 1.66)); h.add(at(gear(0.2, 0.16, 10, 0.06, M.gold(), 0.3), -1.85, 2.0, 1.72, PI / 2));
  g.add(at(h, -1.6, 0, -1.6));
  // chimneys
  for (const [x, z, hh] of [[-3.6, -2.6, 2.8], [-2.6, -2.9, 2.3]]) { const c = group(at(cyl(0.28, 0.34, hh, M.brick()), 0, hh / 2)); for (let i = 0; i < 2; i++) c.add(at(cyl(0.3, 0.3, 0.18, M.paint(i ? '#f2f2f2' : '#d6453a', 0.5)), 0, hh - 0.2 - i * 0.18)); g.add(at(c, x, 2.0, z)); }
  // warehouse
  const wh = group(at(rbox(3.0, 1.7, 2.6, 0.06, M.paint('#5d8fb8', 0.55)), 0, 0.85), at(rbox(3.15, 0.25, 2.75, 0.06, M.paint('#43678a', 0.5)), 0, 1.78), at(rbox(1.6, 1.1, 0.06, 0.03, M.tex(stripeTex('#e8e8e8', '#b6bcc2', 12), 0.5)), -0.4, 0.55, 1.31));
  wh.add(at(rbox(1.0, 0.3, 0.06, 0.05, M.paint('#f2c230')), 0.85, 1.35, 1.33));
  g.add(at(wh, 3.6, 0, -1.7));
  // conveyor bridge with crates
  const cb = group(at(rbox(2.2, 0.16, 0.6, 0.05, M.darkSteel()), 0, 1.3), ...[-0.9, 0.9].map(x => at(cyl(0.05, 0.05, 1.3, M.darkSteel()), x, 0.65, 0)));
  for (let i = 0; i < 3; i++) cb.add(at(rbox(0.34, 0.3, 0.34, 0.04, M.wood(4)), -0.7 + i * 0.7, 1.55, 0));
  g.add(at(cb, 1.4, 0, -1.3));
  // water tower
  const wt = group(...[[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]].map(([x, z]) => at(cyl(0.05, 0.05, 1.6, M.darkSteel()), x, 0.8, z)), at(cyl(0.6, 0.6, 0.9, M.paint('#d8dde2', 0.4)), 0, 2.0), at(cone(0.66, 0.4, M.paint('#d6453a', 0.5)), 0, 2.65));
  g.add(at(wt, 5.3, 0, 0.6));
  // props
  [[-5.6, -3.6, 1.1], [-5.8, -1.2, 0.9], [5.7, -3.7, 1.0], [-5.9, 1.0, 0.8]].forEach(([x, z, s]) => g.add(at(tree(s, night ? '#2f6b3c' : '#56a447'), x, 0, z)));
  [[4.9, -3.9, 1], [-4.6, -3.9, 1.1], [6.0, 2.0, 0.8]].forEach(([x, z, s]) => g.add(at(pine(s), x, 0, z)));
  [[-4.4, 0.3, '#d6453a'], [-4.0, 0.55, '#3b6fb6'], [-4.35, 0.85, '#f2c230']].forEach(([x, z, c]) => g.add(at(barrel(c), x, 0, z)));
  g.add(at(pallet(), 3.0, 0, 0.6)); g.add(at(rbox(0.5, 0.45, 0.5, 0.04, M.wood(8)), 3.0, 0.42, 0.6)); g.add(at(rbox(0.4, 0.35, 0.4, 0.04, M.wood(9)), 3.05, 0.82, 0.55, 0, 0.3));
  [[-2.5, 2.35], [2.5, 2.35]].forEach(([x, z]) => g.add(at(lamp(), x, 0, z)));
  g.add(at(fence(10), -6.2, 0, 4.6));
  if (night) g.add(at(halo('#ffcc66', 6, 0.35), -1.6, 1.2, 0));
  g.rotation.y = -0.62;
  return g;
}
export const dioramaNight = () => diorama(true);

// Delivery truck (faces +x after rotation; flip in CSS for the other way)
export function truck() {
  const c = M.paint('#2f7de1', 0.35);
  const g = group(
    at(rbox(1.6, 1.15, 1.15, 0.12, c), 0.9, 0.95), at(rbox(1.55, 0.5, 1.12, 0.1, M.paint('#9fd3f0', 0.08)), 1.0, 1.3, 0),
    at(rbox(0.1, 0.42, 1.0, 0.05, M.paint('#20242a')), 1.72, 1.32, 0),
    at(rbox(2.9, 1.7, 1.3, 0.1, M.paint('#f4efe4', 0.5)), -1.5, 1.25, 0), at(rbox(2.95, 0.25, 1.35, 0.08, M.paint('#d6453a', 0.4)), -1.5, 0.48, 0),
    at(rbox(4.7, 0.3, 1.1, 0.08, M.darkSteel()), -0.4, 0.42, 0),
    at(rbox(0.12, 0.25, 0.35, 0.05, M.glow('#fff4c0', 1.5)), 1.72, 0.75, 0.38), at(rbox(0.12, 0.25, 0.35, 0.05, M.glow('#fff4c0', 1.5)), 1.72, 0.75, -0.38));
  for (const x of [1.0, -1.0, -2.2]) for (const z of [-0.6, 0.6]) g.add(at(group(at(cyl(0.36, 0.36, 0.28, M.rubber()), 0, 0, 0, PI / 2), at(cyl(0.18, 0.18, 0.3, M.steel()), 0, 0, 0, PI / 2)), x, 0.36, z));
  g.add(at(gear(0.38, 0.3, 10, 0.05, M.paint('#d6453a', 0.4), 0.3), -1.5, 1.35, 0.66, PI / 2));
  g.rotation.y = -0.62;
  return g;
}
export function van() {
  const c = M.paint('#f2c230', 0.35);
  const g = group(at(rbox(2.6, 1.3, 1.2, 0.3, c), 0, 0.95), at(rbox(0.8, 0.5, 1.18, 0.12, M.paint('#9fd3f0', 0.08)), 0.75, 1.35, 0), at(rbox(2.62, 0.22, 1.22, 0.08, M.paint('#20242a')), 0, 0.45, 0));
  for (const x of [0.8, -0.8]) for (const z of [-0.58, 0.58]) g.add(at(group(at(cyl(0.3, 0.3, 0.24, M.rubber()), 0, 0, 0, PI / 2), at(cyl(0.15, 0.15, 0.26, M.steel()), 0, 0, 0, PI / 2)), x, 0.3, z));
  g.rotation.y = -0.62; return g;
}
export function coin() { return group(at(cyl(0.9, 0.9, 0.22, M.gold(), 48), 0, 0.11, 0, 0.0), at(torus(0.78, 0.06, M.gold()), 0, 0.23, 0, PI / 2), at(gear(0.5, 0.4, 10, 0.06, M.paint('#d99a1c', 0.3), 0.35), 0, 0.25)); }
// Mystery box: taped cardboard with a question stencil, revealed by nearby merges.
export function mystery() {
  const card = M.tex(noiseTex('#c99a5f', 16, 9), 0.85);
  const g = group(at(rbox(1.5, 1.2, 1.5, 0.08, card), 0, 0.6), at(rbox(1.52, 0.08, 0.32, 0.02, M.paint('#d9c08a', 0.5)), 0, 1.2, 0), at(rbox(0.32, 0.6, 0.06, 0.02, M.paint('#d9c08a', 0.5)), 0, 0.92, 0.76));
  const q = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 10, 24, PI * 1.4), M.paint('#3a2a1e', 0.6)); q.position.set(0, 0.68, 0.76); q.rotation.z = -0.6; g.add(q);
  g.add(at(sphere(0.07, M.paint('#3a2a1e', 0.6)), 0, 0.3, 0.77));
  return at(g, 0, 0, 0, 0, 0.45);
}
// ---- concept B: night-shift belt + hopper machine
export function belt() {
  const g = group(at(rbox(14, 0.3, 1.8, 0.1, M.darkSteel()), 0, 0.15), at(box(13.6, 0.05, 1.5, M.rubber()), 0, 0.32));
  for (let i = 0; i < 28; i++) g.add(at(box(0.04, 0.02, 1.5, M.paint('#3b4047', 0.7)), -6.8 + i * 0.5, 0.36, 0));
  for (const z of [-0.95, 0.95]) g.add(at(rbox(14, 0.18, 0.12, 0.05, M.tex(stripeTex('#f2c230', '#222', 30), 0.5)), 0, 0.4, z));
  return g;
}
export function hopper() {
  const g = group(at(rbox(1.8, 1.6, 1.4, 0.14, M.paint('#3a4048', 0.4)), 0, 0.8), at(rbox(1.84, 0.2, 1.44, 0.06, M.tex(stripeTex('#f2c230', '#222', 8), 0.5)), 0, 0.15));
  const fun = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.35, 0.8, 4, 1, true), M.steel()); fun.rotation.y = PI / 4; fun.position.y = 2.0; fun.material.side = THREE.DoubleSide; g.add(fun);
  g.add(at(rbox(0.9, 0.35, 0.06, 0.05, M.glow('#36e6ff', 2)), 0, 1.0, 0.71)); g.add(at(halo('#36e6ff', 2.4, 0.5), 0, 1.0, 0.9));
  g.add(at(sphere(0.09, M.glow('#7cff8a', 3)), 0.6, 1.4, 0.71));
  return at(g, 0, 0, 0, 0, 0.4);
}
// ---- concept C: scrapyard junk pile + crane
export function junk() {
  const g = group(); const mats = [M.paint('#8b6a4f', 0.9), M.darkSteel(), M.paint('#a45a3a', 0.8), M.rubber(), M.paint('#6f7b6b', 0.8), M.wood(3)];
  let seed = 3; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.add(at(sphere(0.8, M.paint('#7c5d43', 1), 16), 0, 0.15, 0, 0, 0, 0, 1)); g.children[0].scale.set(1.15, 0.55, 1.05);
  for (let i = 0; i < 16; i++) { const m = mats[i % mats.length]; const k = i % 4; const o = k === 0 ? rbox(0.5 + r() * 0.3, 0.12, 0.25, 0.04, m) : k === 1 ? cyl(0.1, 0.1, 0.7, m) : k === 2 ? torus(0.22, 0.07, m) : rbox(0.3, 0.3, 0.3, 0.05, m); at(o, (r() - 0.5) * 1.3, 0.25 + r() * 0.5, (r() - 0.5) * 1.1, r() * 3, r() * 3, r() * 3); g.add(o); }
  g.add(at(torus(0.3, 0.1, M.rubber()), 0.2, 0.62, 0.1, 1.2, 0.2));
  return g;
}
export function crane() {
  const y = M.paint('#f2b330', 0.4);
  const g = group(at(rbox(1.6, 0.4, 1.6, 0.1, M.darkSteel()), 0, 0.2), at(rbox(0.9, 0.7, 0.9, 0.1, y), 0, 0.75), at(rbox(0.7, 0.5, 0.6, 0.08, M.paint('#9fd3f0', 0.08)), 0.1, 1.3, 0.1));
  const arm = group(at(rbox(4.2, 0.24, 0.24, 0.05, y), 2.0, 0, 0)); for (let i = 0; i < 8; i++) arm.add(at(box(0.04, 0.24, 0.26, M.darkSteel()), 0.2 + i * 0.5, 0, 0));
  g.add(at(arm, 0.2, 1.6, 0, 0, 0, 0.32));
  g.add(at(cyl(0.02, 0.02, 1.2, M.darkSteel()), 4.1, 2.35, 0)); g.add(at(cyl(0.45, 0.45, 0.16, M.paint('#d6453a', 0.4)), 4.1, 1.7, 0));
  return at(g, 0, 0, 0, 0, -0.5);
}
export function yard() {
  const g = base(13, 9.5, '#c9a46b');
  g.add(at(box(12.4, 0.03, 9.0, M.tex(noiseTex('#b99363', 22, 4), 1)), 0, 0.02, 0));
  for (let i = 0; i < 6; i++) g.add(at(junk(), -4.8 + (i % 3) * 4.2, 0, -2.8 + Math.floor(i / 3) * 3.8, 0, i, 0, 1.4));
  g.add(at(crane(), 2.0, 0, -0.3, 0, 0, 0, 0.8));
  const shack = group(at(rbox(2.2, 1.4, 1.6, 0.06, M.paint('#7a8a6a', 0.7)), 0, 0.7), at(rbox(2.4, 0.16, 1.8, 0.05, M.paint('#a45a3a', 0.6)), 0, 1.45, 0, 0, 0, 0.12));
  g.add(at(shack, -4.0, 0, 1.6));
  [[5.7, -3.6], [-5.8, -3.8]].forEach(([x, z]) => g.add(at(tree(1.1, '#6ea548'), x, 0, z)));
  g.add(at(fence(14), -6.2, 0, 4.6));
  g.rotation.y = -0.62; return g;
}

// ---- sealed containers (v0.9.2): what a locked cell holds shows in how it is packed.
// Same rules as the mystery box; the wrapping tells you which line the part belongs to.
const pad = () => { const l = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 20, PI), M.darkSteel()); return group(at(rbox(0.3, 0.26, 0.1, 0.04, M.brass()), 0, 0, 0), at(l, 0, 0.13, 0), at(cyl(0.03, 0.03, 0.12, M.paint('#3a2a1e')), 0, -0.01, 0.05, PI / 2)); };
// gears: an olive slatted parts crate with steel corners and a brass gear badge
export function boxGear() {
  const w = M.paint('#7d9a5c', 0.6), g = group(at(rbox(1.36, 1.08, 1.36, 0.04, M.paint('#3c4a30', 0.9)), 0, 0.6));
  for (let i = 0; i < 4; i++) { g.add(at(rbox(1.5, 0.22, 0.08, 0.03, w), 0, 0.2 + i * 0.28, 0.72)); g.add(at(rbox(0.08, 0.22, 1.5, 0.03, w), 0.72, 0.2 + i * 0.28, 0)); }
  g.add(at(rbox(1.5, 0.08, 1.5, 0.03, w), 0, 1.18, 0));
  for (const x of [-0.72, 0.72]) for (const z of [-0.72, 0.72]) g.add(at(rbox(0.16, 1.2, 0.16, 0.04, M.darkSteel()), x, 0.6, z));
  g.add(at(gear(0.3, 0.22, 10, 0.08, M.brass(), 0.3), 0, 0.64, 0.79, PI / 2));
  g.add(at(pad(), 0.38, 0.95, 0.8));
  return at(g, 0, 0, 0, 0, 0.45);
}
// wood: a strapped lumber chest with a plank stencil
export function boxCrate() {
  const w = M.wood(4, '#d6a265', '#94612f'), g = group(at(rbox(1.5, 1.1, 1.5, 0.06, w), 0, 0.55));
  for (const z of [-1, 1]) g.add(at(rbox(1.52, 0.14, 0.08, 0.03, M.wood(8, '#a8743f', '#6e4520')), 0, 0.2, z * 0.73), at(rbox(1.52, 0.14, 0.08, 0.03, M.wood(8, '#a8743f', '#6e4520')), 0, 0.92, z * 0.73));
  const brace = rbox(0.12, 1.25, 0.06, 0.03, M.wood(8, '#a8743f', '#6e4520')); g.add(at(brace, 0, 0.56, 0.77, 0, 0, 0.72));
  for (const x of [-0.42, 0.42]) g.add(at(rbox(0.12, 1.14, 1.56, 0.03, M.paint('#3c3f44', 0.6)), x, 0.56, 0));
  g.add(at(rbox(0.7, 0.16, 0.05, 0.03, M.paint('#5a3a1c', 0.8)), 0, 0.62, 0.8, 0, 0, 0.18));
  g.add(at(pad(), 0, 1.1, 0.78));
  return at(g, 0, 0, 0, 0, 0.45);
}
// power: a sealed canister with a hazard band and a bolt
export function boxPower() {
  const body = M.paint('#3f6fa8', 0.35), g = group(at(cyl(0.68, 0.68, 1.15, body, 48), 0, 0.6));
  g.add(at(cyl(0.7, 0.7, 0.24, M.tex(stripeTex('#f2c230', '#2b2e33', 18), 0.5), 48), 0, 0.62));
  for (const y of [0.06, 1.18]) g.add(at(torus(0.66, 0.05, M.steel()), 0, y, 0, PI / 2));
  g.add(at(cyl(0.5, 0.56, 0.12, M.darkSteel(), 40), 0, 1.24), at(cyl(0.16, 0.16, 0.14, M.steel(), 24), 0, 1.33));
  const sh = new THREE.Shape(); [[0.05, 0.3], [-0.14, 0], [0.0, 0], [-0.06, -0.3], [0.15, 0.06], [0.01, 0.06], [0.1, 0.3]].forEach(([x, y], k) => k ? sh.lineTo(x, y) : sh.moveTo(x, y));
  const bolt = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 }), M.paint('#ffd23f', 0.3)); bolt.castShadow = true;
  g.add(at(bolt, 0, 0.98, 0.64, -0.1)); g.add(at(pad(), 0.0, 0.3, 0.7));
  return at(g, 0, 0, 0, 0, 0.3);
}
// toys: a wrapped toy carton with a ribbon and a star sticker
export function boxToy() {
  const g = group(at(rbox(1.42, 1.1, 1.42, 0.1, M.paint('#ee6a5a', 0.5)), 0, 0.55), at(rbox(1.5, 0.22, 1.5, 0.08, M.paint('#d9554a', 0.5)), 0, 1.12));
  const rib = M.plastic('#ffd23f'); g.add(at(rbox(0.2, 1.26, 1.52, 0.04, rib), 0, 0.62, 0), at(rbox(1.52, 1.26, 0.2, 0.04, rib), 0, 0.62, 0));
  for (const s of [-1, 1]) { const l = torus(0.2, 0.07, rib); l.scale.set(1, 0.6, 1); g.add(at(l, s * 0.2, 1.36, 0, 0, 0, s * 0.5)); }
  g.add(at(sphere(0.1, rib), 0, 1.32, 0));
  const st = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2 + PI / 2, r = k % 2 ? 0.08 : 0.19; (k ? st.lineTo.bind(st) : st.moveTo.bind(st))(Math.cos(a) * r, Math.sin(a) * r); }
  g.add(at(new THREE.Mesh(new THREE.ExtrudeGeometry(st, { depth: 0.03, bevelEnabled: false }), M.paint('#ffffff', 0.4)), 0.42, 0.5, 0.73));
  g.add(at(pad(), -0.38, 0.42, 0.74));
  return at(g, 0, 0, 0, 0, 0.45);
}
