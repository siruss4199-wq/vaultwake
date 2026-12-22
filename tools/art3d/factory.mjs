// The factory street. One scene, split into layers that the game stacks:
// base (the ground, always), front (the starting workshop and street props, always,
// drawn last), plot-<id> (an empty lot), frame-<id> (scaffolding) and bld-<id>
// (the finished building). Every layer is rendered with the same camera, so the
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
  const g = group(at(box(w, 0.05, d, M.tex(noiseTex('#c4ab87', 14, 7), 0.95)), 0, 0.03));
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

// ---------------------------------------------------------------- palette
// One house palette for the whole street: warm plaster, brick, Foundry teal,
// marigold and slate. Muted on purpose, so the toys on the board stay the loudest thing.
const TEAL = '#3f7b74', TEAL_D = '#2e5d58', MARI = '#eeb03e', CORAL = '#d8643f', PLASTER = '#efe3cb', SLATE = '#56626b', CREAM = '#f7efdf';
const pipe = (len, r = 0.07, c = M.steel()) => cyl(r, r, len, c, 16);
const vent = () => group(at(cyl(0.16, 0.16, 0.25, M.paint('#c9ced2', 0.4)), 0, 0.12), at(cone(0.24, 0.16, M.paint('#9aa2a8', 0.4)), 0, 0.32));
const planter = (c = '#5e9a4c') => group(at(rbox(0.7, 0.25, 0.3, 0.04, M.paint(SLATE, 0.6)), 0, 0.12), at(sphere(0.18, M.paint(c, 0.85), 14), -0.15, 0.32), at(sphere(0.2, M.paint(c, 0.85), 14), 0.14, 0.33));
const awning = (w, a = CORAL, b = CREAM) => at(rbox(w, 0.08, 0.6, 0.03, M.tex(stripeTex(a, b, Math.round(w * 3)), 0.6)), 0, 0, 0, 0.42);
// a pitched roof running left to right, with a ridge cap and two skylights
function gable(w, d, h, col, y) {
  const sh = new THREE.Shape(); sh.moveTo(-d / 2 - 0.12, 0); sh.lineTo(d / 2 + 0.12, 0); sh.lineTo(0, h); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: w + 0.2, bevelEnabled: false }); geo.translate(0, 0, -(w + 0.2) / 2); geo.rotateY(PI / 2);
  const m = new THREE.Mesh(geo, M.paint(col, 0.55)); m.castShadow = m.receiveShadow = true; m.position.y = y;
  const g = group(m, at(box(w + 0.24, 0.08, 0.16, M.paint('#3c454c', 0.5)), 0, y + h, 0));
  const tilt = Math.atan2(h, d / 2 + 0.12);
  for (const x of [-w / 4, w / 4]) g.add(at(box(w * 0.3, 0.03, (d / 2) * 0.55, M.paint('#a9d8ee', 0.1)), x, y + h * 0.48, d * 0.26, tilt));
  return g;
}
const crate = (s = 0.45, seed = 6) => rbox(s, s, s, 0.04, M.wood(seed));

// ---------------------------------------------------------------- buildings
export const B = {
  // Toy Workshop: the plaster hall where the toys are put together
  toyshop: () => {
    const h = hall(4.0, 1.9, 2.6, M.paint(PLASTER, 0.75), TEAL_D); windows(h, 4.0, 1.9, 1.32, 5);
    h.add(at(rbox(4.06, 0.22, 2.66, 0.04, M.paint(TEAL, 0.5)), 0, 1.86, 0));
    h.add(at(awning(3.0), 0.5, 1.5, 1.55));
    h.add(at(rbox(1.0, 1.2, 0.08, 0.04, M.paint(TEAL, 0.45)), -1.35, 0.6, 1.33), at(rbox(1.1, 0.1, 0.12, 0.03, M.paint(MARI, 0.4)), -1.35, 1.25, 1.35));
    const sign = group(at(rbox(1.7, 0.6, 0.12, 0.08, M.paint(MARI, 0.45)), 0, 0, 0), at(chains.toy[0](), -0.5, -0.22, 0.1, 0, 0, 0, 0.32), at(chains.toy[2](), 0.5, -0.27, 0.1, 0, 0.4, 0, 0.3));
    h.add(at(sign, 0.9, 2.95, 0.6), at(box(0.06, 0.5, 0.06, M.darkSteel()), 0.4, 2.55, 0.6), at(box(0.06, 0.5, 0.06, M.darkSteel()), 1.4, 2.55, 0.6));
    h.add(at(chains.toy[4](), -1.2, 2.6, -0.2, 0, 0.3, 0, 0.7));
    h.add(at(planter(), 1.2, 0, 1.6), at(planter('#7fae55'), -0.2, 0, 1.6));
    return group(h, anchor('top', 0, 3.2, 0), anchor('door', -1.35, 0.6, 1.4), anchor('roof', 0.3, 2.4, 0));
  },
  // Power House: a teal steel shed, a cooling stack, transformers and the big coil
  power: () => {
    const g = group(at(rbox(2.5, 1.6, 2.0, 0.06, M.paint(TEAL, 0.5)), -0.5, 0.8), at(rbox(2.6, 0.2, 2.1, 0.05, M.paint(TEAL_D, 0.5)), -0.5, 1.65));
    for (let i = 0; i < 9; i++) g.add(at(box(0.03, 1.4, 0.02, M.paint(TEAL_D, 0.5)), -1.65 + i * 0.29, 0.75, 1.01));
    g.add(at(rbox(1.0, 0.36, 0.06, 0.05, M.tex(stripeTex(MARI, '#2a2a2a', 6), 0.5)), -0.5, 1.3, 1.04));
    for (const x of [-1.15, -0.5, 0.15]) g.add(at(rbox(0.36, 0.5, 0.04, 0.03, M.glow('#a8ecff', 0.7)), x, 0.62, 1.03));
    // cooling stack
    g.add(at(cyl(0.38, 0.5, 2.6, M.paint(CREAM, 0.6)), -1.25, 1.3, -0.4), at(cyl(0.4, 0.4, 0.18, M.paint(MARI, 0.5)), -1.25, 2.3, -0.4), at(cyl(0.4, 0.4, 0.1, M.paint(CORAL, 0.5)), -1.25, 2.55, -0.4));
    // transformers with insulators, and a pipe run into the hall
    for (const [x, z] of [[1.15, -0.55], [1.15, 0.2]]) g.add(at(rbox(0.55, 0.7, 0.5, 0.06, M.paint('#9aa6ae', 0.4)), x, 0.35, z), ...[-0.12, 0.12].map(dx => at(cyl(0.05, 0.05, 0.3, M.paint('#e8e0cc')), x + dx, 0.85, z)));
    g.add(at(pipe(1.2, 0.06, M.copper()), 0.75, 1.1, 0.6, 0, 0, PI / 2));
    g.add(at(chains.power[5](), 1.45, 0, 0.75, 0, 0, 0, 0.78));
    g.add(at(halo('#b48bff', 1.5, 0.28), 1.45, 1.9, 0.9));
    return group(g, anchor('top', 0, 3.0, 0), anchor('tesla', 1.45, 1.8, 0.75), anchor('stack', -1.25, 2.75, -0.4));
  },
  // Robot Line: an open conveyor with two arms and a glass control booth
  robot: () => {
    const g = group(at(rbox(3.6, 0.3, 0.9, 0.08, M.darkSteel()), -0.4, 0.55), at(box(3.4, 0.04, 0.7, M.rubber()), -0.4, 0.72));
    for (const x of [-2.0, -0.4, 1.2]) g.add(at(box(0.1, 0.55, 0.8, M.darkSteel()), x, 0.28, 0));
    for (const z of [-0.47, 0.47]) g.add(at(rbox(3.6, 0.1, 0.08, 0.03, M.tex(stripeTex(MARI, '#222', 20), 0.5)), -0.4, 0.72, z));
    g.add(at(machines.arm(), -1.2, 0, -0.75, 0, 0.6, 0, 0.62), at(machines.arm(), 0.5, 0, 0.75, 0, -2.4, 0, 0.62));
    const booth = group(at(rbox(0.9, 1.1, 1.0, 0.06, M.paint(TEAL, 0.45)), 0, 0.55), at(rbox(0.8, 0.45, 0.05, 0.03, M.glass('#bfe9ff')), 0, 0.75, 0.5), at(rbox(1.0, 0.1, 1.1, 0.03, M.paint(TEAL_D)), 0, 1.15, 0), at(rbox(0.3, 0.14, 0.05, 0.03, M.glow('#7cff8a', 1.4)), 0.2, 0.35, 0.52));
    g.add(at(booth, 1.9, 0, 0));
    return group(g, anchor('top', 0, 1.7, 0), anchor('beltA', -2.1, 0.8, 0), anchor('beltB', 1.2, 0.8, 0));
  },
  // Machine Shop: a tall brick hall with a brass gear on its face and a striped stack
  machine: () => {
    const h = group(at(box(3.0, 1.9, 2.2, M.brick()), 0, 0.95), gable(3.0, 2.2, 0.85, SLATE, 1.9), at(rbox(3.08, 0.14, 2.28, 0.03, M.paint('#e8dcc6', 0.6)), 0, 1.86)); windows(h, 3.0, 1.9, 1.12, 4);
    h.add(at(rbox(1.0, 1.1, 0.06, 0.03, M.tex(stripeTex('#d9dde0', '#9aa2a8', 10), 0.5)), 0.75, 0.55, 1.12));
    h.add(at(gear(0.5, 0.41, 12, 0.14, M.brass(), 0.3, 4), -0.7, 1.45, 1.16, PI / 2));
    const c = chimney(2.2, MARI); h.add(at(c, 1.05, 1.6, -0.65));
    h.add(at(vent(), -0.9, 2.45, -0.6), at(crate(0.4, 3), -1.2, 0.2, 1.4), at(crate(0.32, 9), -0.85, 0.16, 1.45, 0, 0.5));
    return group(h, anchor('top', 0, 3.0, 0), anchor('smoke', 1.05, 3.85, -0.65), anchor('gear', -0.7, 1.45, 1.16));
  },
  // Warehouse: slate corrugated sheds, a roll door, pallets and a forklift
  warehouse: () => {
    const g = group(at(rbox(3.0, 1.8, 2.4, 0.05, M.paint('#7590a6', 0.55)), 0, 0.9), at(rbox(3.15, 0.22, 2.55, 0.05, M.paint('#4f667a', 0.5)), 0, 1.86));
    for (let i = 0; i < 14; i++) g.add(at(box(0.03, 1.7, 0.02, M.paint('#5f7a90', 0.5)), -1.45 + i * 0.22, 0.85, 1.21));
    g.add(at(rbox(1.4, 1.15, 0.06, 0.03, M.tex(stripeTex('#ecebe6', '#b9bec4', 12), 0.5)), -0.45, 0.58, 1.24), at(rbox(1.0, 0.28, 0.06, 0.05, M.paint(MARI)), 0.85, 1.45, 1.25));
    g.add(at(rbox(3.0, 0.3, 0.6, 0.04, M.paint('#a7a49b', 0.8)), 0, 0.15, 1.5));
    g.add(at(vent(), -0.9, 1.97, -0.4), at(vent(), 0.2, 1.97, -0.6), at(rbox(2.4, 0.05, 0.5, 0.02, M.paint('#a9d8ee', 0.1)), 0, 1.99, 0.55));
    g.add(at(pallet(), 0.95, 0.3, 1.5, 0, 0, 0, 0.8), at(crate(0.42, 8), 0.8, 0.62, 1.5), at(crate(0.36, 4), 1.15, 0.6, 1.45, 0, 0.4));
    const lift = group(at(rbox(0.6, 0.4, 0.9, 0.08, M.paint(MARI, 0.4)), 0, 0.35), at(box(0.05, 1.0, 0.05, M.darkSteel()), 0, 0.7, 0.45), at(box(0.4, 0.04, 0.4, M.darkSteel()), 0, 0.12, 0.7), at(rbox(0.5, 0.05, 0.5, 0.02, M.darkSteel()), 0, 1.0, 0));
    for (const x of [-0.25, 0.25]) for (const z of [-0.3, 0.3]) lift.add(at(cyl(0.12, 0.12, 0.1, M.rubber()), x, 0.12, z, 0, 0, PI / 2));
    g.add(at(lift, -1.85, 0, 1.35, 0, 0.6, 0, 0.85));
    return group(g, anchor('top', 0, 2.4, 0), anchor('dock', 0.9, 0.7, 1.5));
  },
  // Launch pad: the gantry and the big rocket, the last thing you build
  rocket: () => {
    const g = group(at(cyl(1.0, 1.15, 0.3, M.paint('#8d969d', 0.6)), 0, 0.15), at(torus(1.02, 0.06, M.brass()), 0, 0.3, 0, PI / 2), at(cyl(0.9, 0.9, 0.05, M.tex(stripeTex(MARI, '#222', 12), 0.5)), 0, 0.32));
    const tower = group(); for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) tower.add(at(box(0.07, 2.8, 0.07, M.paint(CORAL, 0.45)), x, 1.4, z));
    for (let i = 0; i < 6; i++) tower.add(at(box(0.66, 0.05, 0.66, M.paint(CORAL, 0.45)), 0, 0.45 + i * 0.47, 0));
    g.add(at(tower, -1.0, 0, -0.3), at(box(0.6, 0.06, 0.08, M.darkSteel()), -0.55, 2.2, -0.3));
    g.add(at(chains.toy[6](), 0, 0.3, 0, 0, 0.4, 0, 1.15));
    g.add(at(halo('#ffd34d', 3.0, 0.3), 0, 1.6, 0.6));
    return group(g, anchor('top', 0, 3.4, 0), anchor('nozzle', 0, 0.7, 0.3));
  }
};
export const ROT = 0;
// heights of each frame's scaffold
const FRAME_H = { toyshop: 1.9, power: 1.6, robot: 0.9, machine: 1.9, warehouse: 1.8, rocket: 2.4 };
// back row: the tall halls; front row: the robot line and the launch pad
export const SITES = { toyshop: [-2.1, -1.75, 4.0, 2.6], power: [2.4, -1.85, 3.8, 2.2], robot: [-1.6, 0.95, 4.4, 1.2], machine: [-6.5, -2.25, 3.0, 2.2], warehouse: [6.5, -1.75, 3.0, 2.4], rocket: [3.9, 0.75, 2.4, 2.4] };
export const W = 17.6, ROAD_Z = 3.05;

// The starting workshop: a small brick shed with a teal roll door and a striped stack.
function shed() {
  const s = group(at(box(2.5, 1.15, 1.7, M.brick()), 0, 0.575), at(rbox(2.62, 0.16, 1.82, 0.04, M.paint(TEAL, 0.5)), 0, 1.2), at(box(2.4, 0.05, 1.6, M.paint(SLATE, 0.6)), 0, 1.26));
  windows(s, 2.5, 1.15, 0.86, 3); s.children.slice(-3).forEach(w => { w.position.y = 0.62; });
  s.children.slice(-3)[2].visible = false; s.children.slice(-3)[1].visible = false;
  s.add(at(rbox(0.85, 0.9, 0.06, 0.03, M.paint(TEAL, 0.45)), 0.6, 0.45, 0.87));
  for (let i = 0; i < 5; i++) s.add(at(box(0.8, 0.02, 0.02, M.paint(TEAL_D)), 0.6, 0.13 + i * 0.16, 0.9));
  s.add(at(chimney(1.7, CORAL), -0.8, 1.25, -0.4), at(vent(), 0.5, 1.28, -0.3));
  s.add(at(gear(0.28, 0.22, 10, 0.08, M.brass(), 0.3, 3), -0.35, 0.72, 0.88, PI / 2));
  s.add(at(rbox(0.9, 0.32, 0.5, 0.04, M.wood(4)), -1.85, 0.32, 0.5), at(crate(0.36, 2), -1.85, 0.66, 0.45), at(barrel(CORAL), -1.7, 0, -0.35));
  return s;
}

export function factory() {
  const root = new THREE.Group();
  // ---- the ground: one flat piece, edge to edge, so the street fills the screen
  const D = 8.6, z0 = -4.3, Wh = W / 2;
  const baseG = group(at(box(W, 0.04, D, M.tex(noiseTex('#97b77b', 10, 3), 0.95)), 0, 0.0, z0 + D / 2));
  // the yard: warm concrete with painted bay lines
  baseG.add(at(box(W, 0.03, 5.2, M.tex(noiseTex('#d8cfbc', 9, 4), 0.95)), 0, 0.025, -0.6));
  for (let i = 0; i < 12; i++) baseG.add(at(box(0.05, 0.035, 0.9, M.paint('#f3ead6', 0.7)), -Wh + 0.9 + i * 1.5, 0.03, 1.55));
  baseG.add(at(box(W, 0.035, 0.05, M.paint(MARI, 0.6)), 0, 0.03, 1.98));
  // curb, road, far curb
  baseG.add(at(box(W, 0.1, 0.3, M.paint('#ece3d0', 0.7)), 0, 0.05, 2.15));
  baseG.add(at(box(W, 0.04, 1.5, M.tex(noiseTex('#56606a', 10, 5), 0.9)), 0, 0.02, ROAD_Z));
  for (let i = 0; i < 13; i++) baseG.add(at(box(0.6, 0.045, 0.08, M.paint('#f3e6bd', 0.6)), -Wh + 0.6 + i * 1.4, 0.03, ROAD_Z));
  baseG.add(at(box(W, 0.12, 0.5, M.paint('#e6dcc7', 0.7)), 0, 0.06, 4.05));
  // flat yard markings: a zebra walkway, manholes, a painted loading lane
  for (let i = 0; i < 5; i++) baseG.add(at(box(0.16, 0.034, 1.0, M.paint('#f6efdf', 0.7)), -4.95 + i * 0.3, 0.03, 1.4));
  [[-4.4, -0.2], [1.7, 0.2], [6.9, 0.6]].forEach(([x, z]) => baseG.add(at(cyl(0.22, 0.22, 0.04, M.paint('#9b9282', 0.6), 20), x, 0.03, z)));
  // the back: a hedge line of trees, a water tower and power poles, so the street has a horizon
  [[-8.2, -3.9, 0.85], [-7.0, -4.05, 0.7], [-4.5, -3.95, 0.8], [-0.2, -4.0, 0.75], [4.4, -4.05, 0.85], [8.3, -3.9, 0.8], [8.4, -0.1, 0.6], [-8.4, 0.2, 0.6]].forEach(([x, z, s]) => baseG.add(at(tree(s, '#5c9a4c'), x, 0, z)));
  [[-5.6, -4.1, 0.85], [0.9, -4.1, 0.8], [7.4, -4.1, 0.9], [-3.3, -4.15, 0.7]].forEach(([x, z, s]) => baseG.add(at(pine(s), x, 0, z)));
  const wt = group(...[[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].map(([x, z]) => at(cyl(0.05, 0.05, 1.8, M.darkSteel()), x, 0.9, z)), at(cyl(0.55, 0.55, 0.8, M.paint(CREAM, 0.4)), 0, 2.15), at(rbox(1.12, 0.12, 1.12, 0.05, M.paint(TEAL, 0.5)), 0, 1.85, 0), at(cone(0.6, 0.38, M.paint(TEAL_D, 0.5)), 0, 2.75));
  baseG.add(at(wt, 5.2, 0, -3.8));
  baseG.add(anchor('roadL', -Wh, 0, ROAD_Z), anchor('roadR', Wh, 0, ROAD_Z), anchor('road0', -5, 0, ROAD_Z), anchor('road1', 0, 0, ROAD_Z), anchor('road2', 5, 0, ROAD_Z), anchor('curb', 0, 0, 4.3));
  baseG.userData.layer = 'base'; root.add(baseG);
  // ---- always in front: the starting workshop and the street props
  const cone_ = () => group(at(cone(0.13, 0.36, M.paint(CORAL, 0.5), 16), 0, 0.2), at(cyl(0.1, 0.1, 0.05, M.paint('#ffffff', 0.5), 16), 0, 0.22), at(box(0.3, 0.03, 0.3, M.paint(CORAL, 0.5)), 0, 0.015));
  const hydrant = () => group(at(cyl(0.1, 0.12, 0.42, M.paint(CORAL, 0.45), 16), 0, 0.21), at(sphere(0.1, M.paint(CORAL, 0.45), 16), 0, 0.42), at(cyl(0.04, 0.04, 0.3, M.paint(CORAL, 0.45), 10), 0, 0.28, 0, 0, 0, PI / 2));
  const bench = () => group(at(box(0.9, 0.06, 0.3, M.wood(5)), 0, 0.3), at(box(0.9, 0.24, 0.05, M.wood(6)), 0, 0.5, -0.13), ...[-0.38, 0.38].map(x => at(box(0.05, 0.3, 0.28, M.darkSteel()), x, 0.15)));
  const spool = () => group(at(cyl(0.3, 0.3, 0.08, M.wood(3), 24), 0, 0.3, -0.18, PI / 2), at(cyl(0.3, 0.3, 0.08, M.wood(3), 24), 0, 0.3, 0.18, PI / 2), at(cyl(0.2, 0.2, 0.32, M.copper(), 20), 0, 0.3, 0, PI / 2));
  const front = group(at(shed(), -6.9, 0, 1.0));
  [[-4.3, 2.0], [0.6, 2.0], [5.6, 2.0]].forEach(([x, z]) => front.add(at(lamp(), x, 0, z)));
  front.add(at(bench(), -4.6, 0, 0.5), at(hydrant(), -3.95, 0, 1.75), at(cone_(), 2.35, 0, 1.75), at(cone_(), 2.6, 0, 1.45), at(crate(0.42, 5), 1.55, 0.36, 1.55), at(crate(0.34, 11), 1.7, 0.75, 1.5, 0, 0.3), at(spool(), 7.1, 0, 0.9, 0, 0.4), at(rbox(0.6, 0.5, 0.45, 0.05, M.paint('#5a7a90', 0.5)), 6.0, 0.25, 1.55));
  front.add(at(planter(), -8.2, 0, 1.75), at(planter('#7fae55'), 8.1, 0, 1.75), at(barrel('#4f8fb8'), 8.0, 0, 1.0), at(pallet(), 1.6, 0, 1.6, 0, 0.2, 0, 0.8));
  front.add(anchor('smoke0', -7.7, 3.05, 0.6));
  front.userData.layer = 'front'; root.add(front);
  for (const id of BUILDS) {
    const [x, z, w, d] = SITES[id];
    const p = at(plot(w, d), x, 0, z); p.add(anchor('site-' + id, 0, 0.5, d * 0.25)); p.userData.layer = 'plot-' + id; root.add(p);
    const f = at(frame(w * 0.9, d * 0.9, FRAME_H[id]), x, 0, z); f.add(anchor('frame-' + id, 0, 0.6, d * 0.45)); f.userData.layer = 'frame-' + id; root.add(f);
    const b = at(B[id](), x, 0, z); b.userData.layer = 'bld-' + id; root.add(b);
    b.traverse(o => { if (o.name?.startsWith('A:')) o.name = 'A:' + id + '-' + o.name.slice(2); });
  }
  root.rotation.y = ROT;
  return root;
}
export const buildingIcon = id => { const g = B[id](); g.rotation.y = -0.45; return g; };
// the trucks, side-on with a hint of their front, driving left to right along the street
export const vehicle = kind => { const g = world[kind](); g.rotation.y = 0.34; return g; };
