// The growing factory island. One scene, split into layers that the game stacks:
// base (always), plot-<id> (an empty lot, shown until built) and bld-<id> (the
// finished building). Every layer is rendered with the same camera, so the
// sprites line up exactly. Anchors are named points projected to the image.
import { THREE, M, rbox, box, cyl, sphere, torus, cone, gear, group, at, noiseTex, stripeTex, halo } from './kit.mjs';
import { chains, machines } from './items.mjs';
import * as world from './world.mjs';
import { tree, pine, barrel, pallet, lamp, fence, hall, windows, base } from './world.mjs';

const PI = Math.PI;
export const BUILDS = ['toyshop', 'power', 'robot', 'machine', 'warehouse', 'rocket'];

function anchor(name, x, y, z) { const o = new THREE.Object3D(); o.name = 'A:' + name; o.position.set(x, y, z); return o; }
const chimney = (h, stripe = '#d6453a') => { const c = group(at(cyl(0.26, 0.32, h, M.brick()), 0, h / 2)); for (let i = 0; i < 2; i++) c.add(at(cyl(0.28, 0.28, 0.16, M.paint(i ? '#f2f2f2' : stripe, 0.5)), 0, h - 0.18 - i * 0.16)); return c; };

// An empty lot: dirt, survey stakes with a rope, a blueprint board.
function plot(w, d) {
  const g = group(at(box(w, 0.05, d, M.tex(noiseTex('#b98d5c', 20, 7), 0.95)), 0, 0.03));
  const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  pts.forEach(([x, z]) => g.add(at(box(0.07, 0.42, 0.07, M.paint('#f2c230', 0.5)), x, 0.21, z)));
  for (let i = 0; i < 4; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % 4]; const len = Math.hypot(x1 - x0, z1 - z0); g.add(at(box(len, 0.025, 0.025, M.paint('#e8443a', 0.6)), (x0 + x1) / 2, 0.36, (z0 + z1) / 2, 0, -Math.atan2(z1 - z0, x1 - x0))); }
  g.add(at(box(0.06, 0.7, 0.06, M.wood(3)), -w / 2 + 0.5, 0.35, d / 2 - 0.2), at(rbox(0.7, 0.45, 0.05, 0.03, M.paint('#3d7fe0', 0.5)), -w / 2 + 0.5, 0.75, d / 2 - 0.18));
  g.add(at(rbox(0.5, 0.025, 0.02, 0.01, M.paint('#ffffff', 0.5)), -w / 2 + 0.5, 0.82, d / 2 - 0.15), at(rbox(0.36, 0.025, 0.02, 0.01, M.paint('#ffffff', 0.5)), -w / 2 + 0.45, 0.7, d / 2 - 0.15));
  g.add(at(rbox(0.5, 0.3, 0.4, 0.05, M.wood(5)), w / 2 - 0.5, 0.15, -d / 2 + 0.5), at(rbox(0.35, 0.25, 0.3, 0.05, M.wood(7)), w / 2 - 0.45, 0.42, -d / 2 + 0.52, 0, 0.4));
  return g;
}

// The frame stage: a poured slab, scaffolding with plank decks, a little crane
// with a hanging beam. Shown between the first and second build payment.
function frame(w, d, h) {
  const g = group(at(box(w, 0.12, d, M.tex(noiseTex('#b9b5ab', 12), 0.9)), 0, 0.06));
  const pole = M.paint('#9aa5ae', 0.35), deck = M.wood(4), xs = [-w / 2 + 0.15, 0, w / 2 - 0.15], zs = [-d / 2 + 0.15, d / 2 - 0.15];
  for (const x of xs) for (const z of zs) g.add(at(cyl(0.04, 0.04, h, pole), x, h / 2, z));
  for (const y of [h * 0.45, h * 0.9]) {
    for (const z of zs) g.add(at(cyl(0.03, 0.03, w - 0.3, pole), 0, y, z, 0, 0, PI / 2));
    for (const x of xs) g.add(at(cyl(0.03, 0.03, d - 0.3, pole), x, y, 0, PI / 2));
    g.add(at(box(w - 0.2, 0.05, 0.42, deck), 0, y + 0.04, d / 2 - 0.15));
  }
  // half-built walls inside the scaffold, so the building is visibly on its way
  g.add(at(rbox(w * 0.78, h * 0.42, d * 0.7, 0.04, M.paint('#e9dcc4', 0.7)), 0, 0.12 + h * 0.21, 0));
  g.add(at(rbox(w * 0.6, 0.05, 0.05, 0.02, M.tex(stripeTex('#e8443a', '#ffffff', 8), 0.5)), 0, 0.5, d / 2 + 0.05));
  g.add(at(rbox(0.45, 0.3, 0.35, 0.04, M.wood(6)), w / 2 - 0.4, 0.27, -d / 2 + 0.4), at(rbox(0.6, 0.12, 0.3, 0.02, M.paint('#d9d2c0', 0.6)), -w / 2 + 0.5, 0.18, -d / 2 + 0.35));
  // crane: a yellow mast, a jib, a hook with a beam
  const ch = h + 1.0, crane = group(at(box(0.18, ch, 0.18, M.paint('#f2c230', 0.4)), 0, ch / 2), at(box(2.0, 0.12, 0.14, M.paint('#f2c230', 0.4)), 0.6, ch, 0), at(box(0.4, 0.3, 0.3, M.paint('#56616c', 0.5)), -0.35, ch - 0.1, 0));
  crane.add(at(cyl(0.012, 0.012, 0.7, M.darkSteel()), 1.4, ch - 0.35, 0), at(box(0.7, 0.08, 0.1, M.paint('#e8443a', 0.5)), 1.4, ch - 0.72, 0));
  g.add(at(crane, -w / 2 + 0.3, 0, -d / 2 + 0.3, 0, 0.5));
  return g;
}

// ---------------------------------------------------------------- buildings
const B = {
  toyshop: () => {
    const h = hall(4.0, 1.8, 2.6, M.paint('#f4e3c4', 0.7), '#e8443a'); windows(h, 4.0, 1.8, 1.32, 5);
    h.add(at(rbox(4.1, 0.16, 0.6, 0.04, M.tex(stripeTex('#e8443a', '#fff4d6', 10), 0.5)), 0, 1.5, 1.55, 0.35));
    h.add(at(rbox(1.1, 1.1, 0.08, 0.04, M.paint('#3d7fe0', 0.4)), -1.2, 0.55, 1.33));
    const sign = group(at(rbox(1.6, 0.55, 0.12, 0.08, M.paint('#f7c531', 0.4)), 0, 0, 0), at(chains.toy[0](), -0.45, -0.2, 0.1, 0, 0, 0, 0.32), at(chains.toy[2](), 0.45, -0.25, 0.1, 0, 0.4, 0, 0.3));
    h.add(at(sign, 1.0, 1.95, 1.3));
    h.add(at(chains.toy[4](), -1.2, 2.45, 0.1, 0, 0.3, 0, 0.75));
    return group(h, anchor('top', 0, 2.8, 0), anchor('door', -1.2, 0.6, 1.4), anchor('roof', 0.3, 2.2, 0));
  },
  power: () => {
    const g = group(at(rbox(2.4, 1.5, 2.0, 0.08, M.paint('#4d6f99', 0.5)), -0.4, 0.75), at(rbox(2.5, 0.2, 2.1, 0.05, M.paint('#384f6e', 0.5)), -0.4, 1.55));
    g.add(at(rbox(1.0, 0.5, 0.06, 0.05, M.tex(stripeTex('#f7c531', '#2a2a2a', 6), 0.5)), -0.4, 1.15, 1.02));
    for (const x of [-1.1, -0.4, 0.3]) g.add(at(rbox(0.36, 0.5, 0.04, 0.03, M.glow('#9de6ff', 0.8)), x, 0.6, 1.01));
    g.add(at(chains.power[5](), 1.45, 0, 0.3, 0, 0, 0, 0.85));
    for (const [x, z] of [[0.8, -0.6], [0.8, 0.1]]) g.add(at(rbox(0.5, 0.7, 0.5, 0.06, M.paint('#8a96a3', 0.4)), x, 0.35, z), at(cyl(0.06, 0.06, 0.3, M.paint('#d9d2c0')), x, 0.85, z));
    const pylon = group(at(box(0.08, 2.4, 0.08, M.darkSteel()), 0, 1.2), at(box(0.9, 0.06, 0.06, M.darkSteel()), 0, 2.2), ...[-0.4, 0.4].map(x => at(cyl(0.05, 0.05, 0.15, M.paint('#d9d2c0')), x, 2.3)));
    g.add(at(pylon, -1.9, 0, 0.9));
    g.add(at(halo('#b48bff', 1.8, 0.3), 1.45, 2.1, 0.6));
    return group(g, anchor('top', 0, 2.2, 0), anchor('tesla', 1.45, 1.95, 0.3));
  },
  robot: () => {
    const g = group(at(rbox(4.0, 0.3, 0.9, 0.08, M.darkSteel()), -0.2, 0.55), at(box(3.8, 0.04, 0.7, M.rubber()), -0.2, 0.72));
    for (const x of [-2.0, -0.2, 1.6]) g.add(at(box(0.1, 0.55, 0.8, M.darkSteel()), x, 0.28, 0));
    for (const z of [-0.47, 0.47]) g.add(at(rbox(4.0, 0.12, 0.08, 0.03, M.tex(stripeTex('#f7c531', '#222', 22), 0.5)), -0.2, 0.72, z));
    g.add(at(machines.arm(), -1.0, 0, 0.8, 0, -2.2, 0, 0.7), at(machines.arm(), 0.9, 0, -0.8, 0, 0.9, 0, 0.7));
    g.add(at(rbox(0.8, 1.0, 1.1, 0.1, M.paint('#e8443a', 0.4)), 2.2, 0.5, 0), at(rbox(0.5, 0.3, 0.06, 0.05, M.glow('#7cff8a', 1.6)), 2.2, 0.75, 0.56));
    return group(g, anchor('top', 0, 1.6, 0), anchor('beltA', -2.1, 0.8, 0), anchor('beltB', 1.7, 0.8, 0));
  },
  machine: () => {
    const h = hall(3.0, 1.6, 2.2, M.paint('#9aa5ae', 0.6), '#56616c'); windows(h, 3.0, 1.6, 1.12, 4);
    h.add(at(rbox(1.0, 1.0, 0.06, 0.03, M.tex(stripeTex('#d9dde0', '#9aa2a8', 10), 0.5)), 0.8, 0.5, 1.12));
    h.add(at(gear(0.55, 0.45, 12, 0.14, M.gold(), 0.3, 4), -0.7, 2.0, 1.15, PI / 2));
    const c = chimney(1.6, '#3d7fe0'); h.add(at(c, 1.1, 1.6, -0.6));
    return group(h, anchor('top', 0, 2.4, 0), anchor('smoke', 1.1, 3.25, -0.6), anchor('gear', -0.7, 2.0, 1.15));
  },
  warehouse: () => {
    const g = group(at(rbox(3.0, 1.7, 2.4, 0.06, M.paint('#5d8fb8', 0.55)), 0, 0.85), at(rbox(3.15, 0.25, 2.55, 0.06, M.paint('#43678a', 0.5)), 0, 1.78));
    g.add(at(rbox(1.5, 1.1, 0.06, 0.03, M.tex(stripeTex('#e8e8e8', '#b6bcc2', 12), 0.5)), -0.4, 0.55, 1.21), at(rbox(1.0, 0.3, 0.06, 0.05, M.paint('#f2c230')), 0.8, 1.35, 1.23));
    g.add(at(rbox(3.0, 0.3, 0.7, 0.04, M.paint('#8a8f96', 0.8)), 0, 0.15, 1.55));
    g.add(at(pallet(), 1.0, 0, 1.6), at(rbox(0.5, 0.45, 0.5, 0.04, M.wood(8)), 1.0, 0.42, 1.6), at(chains.crate[5](), -1.7, 0, 1.6, 0, 0.3, 0, 0.45));
    const lift = group(at(rbox(0.6, 0.4, 0.9, 0.08, M.paint('#f2b330', 0.4)), 0, 0.35), at(box(0.05, 1.0, 0.05, M.darkSteel()), 0, 0.7, 0.45), at(box(0.4, 0.04, 0.4, M.darkSteel()), 0, 0.12, 0.7), at(rbox(0.5, 0.05, 0.5, 0.02, M.darkSteel()), 0, 1.0, 0));
    for (const x of [-0.25, 0.25]) for (const z of [-0.3, 0.3]) lift.add(at(cyl(0.12, 0.12, 0.1, M.rubber()), x, 0.12, z, 0, 0, PI / 2));
    g.add(at(lift, 1.9, 0, 0.4, 0, -0.8));
    return group(g, anchor('top', 0, 2.2, 0), anchor('dock', 1.0, 0.7, 1.6));
  },
  rocket: () => {
    const g = group(at(cyl(1.0, 1.15, 0.3, M.darkSteel()), 0, 0.15), at(torus(1.02, 0.06, M.gold()), 0, 0.3, 0, PI / 2), at(cyl(0.9, 0.9, 0.05, M.tex(stripeTex('#f7c531', '#222', 12), 0.5)), 0, 0.32));
    const tower = group(); for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) tower.add(at(box(0.07, 2.6, 0.07, M.paint('#e8443a', 0.4)), x, 1.3, z));
    for (let i = 0; i < 5; i++) tower.add(at(box(0.66, 0.05, 0.66, M.paint('#e8443a', 0.4)), 0, 0.5 + i * 0.5, 0));
    g.add(at(tower, -0.9, 0, -0.2), at(box(0.6, 0.06, 0.08, M.darkSteel()), -0.5, 2.1, -0.2));
    g.add(at(chains.toy[6](), 0, 0.3, 0, 0, 0.4, 0, 1.15));
    g.add(at(halo('#ffd34d', 3.6, 0.35), 0, 1.6, 0.6));
    return group(g, anchor('top', 0, 3.3, 0), anchor('nozzle', 0, 0.7, 0.3));
  }
};
export const ROT = -0.45;
// heights of each frame's scaffold
const FRAME_H = { toyshop: 1.8, power: 1.6, robot: 0.9, machine: 1.6, warehouse: 1.7, rocket: 2.2 };
export const SITES = { toyshop: [-1.0, -2.5, 4.4, 3.0], power: [4.9, -2.6, 4.4, 2.6], robot: [1.6, 0.6, 4.6, 1.4], machine: [-5.7, 0.4, 3.4, 2.4], warehouse: [5.7, 0.6, 3.4, 2.6], rocket: [-2.4, 0.2, 2.6, 2.4] };

export function factory() {
  const root = new THREE.Group();
  const baseG = group(base(16.5, 9.8, '#7dbd5a'));
  baseG.add(at(box(16, 0.04, 1.8, M.tex(noiseTex('#5d646b', 14), 0.9)), 0, 0.03, 3.75));
  for (let i = 0; i < 11; i++) baseG.add(at(box(0.6, 0.05, 0.1, M.paint('#f6e6a8', 0.6)), -7.2 + i * 1.45, 0.04, 3.75));
  baseG.add(at(box(13.4, 0.03, 0.9, M.tex(noiseTex('#a9a69d', 10), 0.95)), 0, 0.02, 2.4));
  // the starting workshop: a small brick shed with one chimney
  const shed = hall(2.6, 1.4, 2.0, M.brick(), '#56616c'); windows(shed, 2.6, 1.4, 1.02, 3);
  shed.add(at(rbox(0.8, 0.9, 0.06, 0.03, M.tex(stripeTex('#d9dde0', '#9aa2a8', 10), 0.5)), 0.6, 0.45, 1.02));
  shed.add(at(chimney(2.0), -0.8, 1.4, -0.5));
  baseG.add(at(shed, -5.5, 0, -2.6), anchor('smoke0', -6.3, 3.45, -3.1));
  [[-7.6, -4.1, 1.0], [7.6, -4.1, 0.9], [-7.7, 2.3, 0.7], [-3.4, -4.3, 0.75], [1.6, -4.3, 0.8]].forEach(([x, z, s]) => baseG.add(at(tree(s, '#56a447'), x, 0, z)));
  [[7.0, -4.3, 0.9], [7.7, 2.4, 0.7], [-7.7, -1.4, 0.8]].forEach(([x, z, s]) => baseG.add(at(pine(s), x, 0, z)));
  [[-3.6, -1.2, '#d6453a'], [-3.2, -0.95, '#3b6fb6']].forEach(([x, z, c]) => baseG.add(at(barrel(c), x, 0, z)));
  [[-3.2, 2.95], [3.4, 2.95]].forEach(([x, z]) => baseG.add(at(lamp(), x, 0, z)));
  baseG.add(at(fence(20), -7.9, 0, 4.75));
  const wt = group(...[[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].map(([x, z]) => at(cyl(0.05, 0.05, 1.5, M.darkSteel()), x, 0.75, z)), at(cyl(0.55, 0.55, 0.8, M.paint('#d8dde2', 0.4)), 0, 1.85), at(cone(0.6, 0.38, M.paint('#d6453a', 0.5)), 0, 2.45));
  baseG.add(at(wt, 2.5, 0, -4.2));
  const bush = (c = '#4f9a3e') => group(at(sphere(0.3, M.paint(c, 0.85), 16), 0, 0.2), at(sphere(0.22, M.paint(c, 0.85), 16), 0.25, 0.15, 0.05), at(sphere(0.2, M.paint(c, 0.85), 16), -0.22, 0.14, 0.08));
  [[-7.7, 0.6], [-7.6, -2.9], [7.7, -1.4], [7.6, 1.0], [-1.0, -4.5], [4.6, -4.5]].forEach(([x, z]) => baseG.add(at(bush(), x, 0, z)));
  [[-4.0, 1.7, '#ff7a9a'], [-3.6, 1.85, '#ffd34d'], [3.0, 1.8, '#ff7a9a'], [7.2, 2.0, '#c58bff']].forEach(([x, z, c]) => baseG.add(at(sphere(0.12, M.paint(c, 0.6), 12), x, 0.12, z), at(sphere(0.1, M.paint(c, 0.6), 12), x + 0.2, 0.1, z + 0.1)));
  baseG.add(anchor('road0', -5.0, 0, 3.75), anchor('road1', 0.4, 0, 3.75), anchor('road2', 5.4, 0, 3.75), anchor('roadL', -8, 0, 3.75), anchor('roadR', 8, 0, 3.75));
  baseG.userData.layer = 'base'; root.add(baseG);
  for (const id of BUILDS) {
    const [x, z, w, d] = SITES[id];
    const p = at(plot(w, d), x, 0, z); p.add(anchor('site-' + id, 0, 1.2, 0)); p.userData.layer = 'plot-' + id; root.add(p);
    const f = at(frame(w * 0.9, d * 0.9, FRAME_H[id]), x, 0, z); f.add(anchor('frame-' + id, 0, FRAME_H[id] + 0.3, 0)); f.userData.layer = 'frame-' + id; root.add(f);
    const b = at(B[id](), x, 0, z); b.userData.layer = 'bld-' + id; root.add(b);
    b.traverse(o => { if (o.name?.startsWith('A:')) o.name = 'A:' + id + '-' + o.name.slice(2); });
  }
  root.rotation.y = ROT;
  return root;
}
export const buildingIcon = id => { const g = B[id](); g.rotation.y = ROT; return g; };
// the trucks, turned to match this island's road
export const vehicle = kind => { const g = world[kind](); g.rotation.y = ROT; return g; };
