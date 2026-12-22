// 1.0: the later levels of every building, and the six landmarks (plus the Toy Fair) of the district.
// Same kit, palette, camera and light as factory.mjs. Every mesh is kept out of the camera bounds
// (userData.noBounds), so the approved street keeps its exact framing.
import { THREE, M, rbox, box, cyl, sphere, torus, cone, gear, group, at, stripeTex, halo } from './kit.mjs';
import { chains, machines } from './items.mjs';
import { windows, hall, pallet, lamp } from './world.mjs';
import { B, SITES } from './factory.mjs';

const PI = Math.PI, TEAL = '#3f7b74', TEAL_D = '#2e5d58', MARI = '#eeb03e', CORAL = '#d8643f', PLASTER = '#efe3cb', SLATE = '#56626b', CREAM = '#f7efdf', BLUE = '#7590a6', BLUE_D = '#4f667a';
const crate = (s = 0.45, seed = 6) => rbox(s, s, s, 0.04, M.wood(seed));
const pole = (h, c = '#5a666e', r = 0.04) => at(cyl(r, r, h, M.paint(c, 0.45), 12), 0, h / 2);
const flag = (c = CORAL, h = 0.9) => group(pole(h), at(rbox(0.42, 0.26, 0.03, 0.01, M.paint(c, 0.6)), 0.23, h - 0.15));
const bunting = (w, y, z, n = Math.round(w * 2.4)) => { const g = group(at(box(w, 0.015, 0.015, M.darkSteel()), 0, y, z)); for (let i = 0; i < n; i++) g.add(at(cone(0.075, 0.15, M.paint([CORAL, MARI, TEAL, CREAM][i % 4], 0.6), 4), -w / 2 + (i + 0.5) * w / n, y - 0.08, z, PI)); return g; };
const lit = (w, h, c = '#ffe2a0') => rbox(w, h, 0.04, 0.02, M.glow(c, 0.7));
const container = (c, w = 1.1) => { const g = group(rbox(w, 0.46, 0.46, 0.03, M.paint(c, 0.55))); for (let i = 0; i < 6; i++) g.add(at(box(0.025, 0.38, 0.02, M.paint('#2b333a', 0.6)), -w / 2 + 0.13 + i * (w - 0.26) / 5, 0, 0.235)); return g; };
const tank = (h, c = CREAM, band = MARI, r = 0.3) => group(at(cyl(r, r, h, M.paint(c, 0.45)), 0, h / 2), at(sphere(r, M.paint(c, 0.45), 20), 0, h), at(cyl(r + 0.015, r + 0.015, 0.12, M.paint(band, 0.5)), 0, h * 0.7));
const dish = (r = 0.4) => { const g = group(at(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, PI * 2, 0, PI * 0.42), M.paint('#f2efe6', 0.45)), 0, 0, 0, PI), at(cyl(0.02, 0.02, r * 0.9, M.darkSteel()), 0, r * 0.1), at(sphere(0.05, M.paint(CORAL, 0.4), 12), 0, r * 0.4)); g.children[0].material.side = THREE.DoubleSide; g.children[0].castShadow = true; return at(g, 0, 0, 0, 0.75, 0, 0.3); };

// what each level adds to the finished building (local to the building)
const ADD = {
  toyshop: {
    2: () => { const f = hall(2.3, 1.0, 1.5, M.paint(PLASTER, 0.75), TEAL_D); windows(f, 2.3, 1.0, 0.76, 3); f.add(at(rbox(2.36, 0.14, 1.56, 0.03, M.paint(TEAL, 0.5)), 0, 0.98)); return group(at(f, 0.55, 1.95, -0.5), bunting(3.8, 1.78, 1.42), at(flag(MARI, 0.8), 1.5, 3.0, -0.7)); },
    a: () => group(at(lit(1.5, 0.8), 0.75, 0.62, 1.36), at(chains.toy[2](), 0.35, 0.26, 1.42, 0, 0.3, 0, 0.42), at(chains.toy[3](), 1.05, 0.26, 1.42, 0, -0.3, 0, 0.42), at(rbox(1.7, 0.08, 0.1, 0.02, M.paint(MARI, 0.4)), 0.75, 1.06, 1.4), at(chains.toy[2](), 0.55, 3.02, -0.4, 0, 0.35, 0, 1.0), at(rbox(1.0, 0.08, 1.0, 0.03, M.paint(MARI, 0.45)), 0.55, 3.03, -0.4)),
    b: () => group(at(machines.arm(), 0.95, 3.0, -0.35, 0, 0.9, 0, 0.62), at(rbox(1.5, 0.16, 0.5, 0.05, M.darkSteel()), 0.1, 3.08, -0.15), at(box(1.45, 0.03, 0.42, M.rubber()), 0.1, 3.17, -0.15), at(chains.toy[0](), -0.25, 3.18, -0.15, 0, 0.3, 0, 0.3), at(chains.toy[3](), 0.35, 3.18, -0.15, 0, 0.3, 0, 0.3), at(rbox(1.6, 0.9, 0.06, 0.03, M.tex(stripeTex(MARI, '#3a3a3a', 9), 0.5)), 0.75, 0.55, 1.35), at(rbox(1.4, 0.72, 0.06, 0.03, M.paint('#cfd6d9', 0.5)), 0.75, 0.52, 1.38))
  },
  power: {
    2: () => group(at(cyl(0.34, 0.46, 2.2, M.paint(CREAM, 0.6)), -0.3, 1.1, -0.55), at(cyl(0.36, 0.36, 0.16, M.paint(MARI, 0.5)), -0.3, 1.95, -0.55), at(cyl(0.36, 0.36, 0.1, M.paint(TEAL, 0.5)), -0.3, 2.16, -0.55), ...[0, 1, 2].map(i => at(rbox(0.62, 0.04, 0.5, 0.02, M.paint('#31587c', 0.2)), 0.0 - i * 0.68 + 0.4, 1.86, 0.5, 0.35))),
    a: () => group(...[[0.35, 0.2], [-0.95, 0.55]].map(([x, z]) => group(at(cyl(0.12, 0.16, 0.7, M.copper()), 0, 0.35), ...[0.2, 0.36, 0.52].map(y => at(torus(0.16, 0.035, M.brass()), 0, y, 0, PI / 2)), at(sphere(0.2, M.paint('#cfd6da', 0.25), 20), 0, 0.85)).translateX(x).translateY(1.75).translateZ(z)), at(halo('#b48bff', 1.6, 0.3), 0.35, 2.6, 0.6), at(halo('#8fd8ff', 1.3, 0.28), -0.95, 2.6, 0.9)),
    b: () => group(at(group(pole(1.7, CORAL, 0.05), ...[0.5, 0.9, 1.3].map(y => at(box(0.34 - y * 0.12, 0.03, 0.03, M.paint(CORAL, 0.5)), 0, y)), at(sphere(0.07, M.glow('#7cff8a', 0.9), 12), 0, 1.72)), 0.35, 1.75, -0.2), at(dish(0.42), -0.75, 2.15, 0.35), ...[0, 1, 2].map(i => group(rbox(0.3, 0.62, 0.42, 0.05, M.paint('#dfe6e4', 0.45)), at(lit(0.14, 0.34, '#7cff8a'), 0, 0.05, 0.22)).translateX(-1.3 + i * 0.4).translateY(0.33).translateZ(1.25)))
  },
  robot: {
    2: () => { const g = group(at(rbox(3.5, 0.08, 0.75, 0.03, M.paint(TEAL, 0.5)), -0.45, 1.95, -0.5), at(rbox(3.0, 0.03, 0.34, 0.02, M.paint('#a9d8ee', 0.1)), -0.45, 2.0, -0.45)); for (const x of [-2.1, 1.2]) for (const z of [-0.8, -0.2]) g.add(at(cyl(0.045, 0.045, 1.95, M.paint(TEAL_D, 0.45)), x, 0.92, z)); return group(g, at(rbox(3.5, 0.14, 0.04, 0.02, M.tex(stripeTex(MARI, '#333333', 18), 0.5)), -0.45, 1.88, -0.12)); },
    a: () => group(...[-2.35, 1.35].map(x => group(pole(2.5, SLATE, 0.05), at(rbox(0.5, 0.28, 0.12, 0.03, M.paint('#dfe6e4', 0.4)), 0, 2.5, 0.05), at(lit(0.42, 0.2, '#fff3c4'), 0, 2.5, 0.12), at(halo('#ffe9a8', 1.2, 0.3), 0, 2.45, 0.3)).translateX(x).translateZ(-0.6)), at(torus(0.24, 0.07, M.glow('#ffe08a', 0.8)), 1.95, 1.62, 0.05), at(rbox(0.8, 0.1, 0.4, 0.03, M.paint('#31415c', 0.5)), 1.95, 1.27, 0)),
    b: () => group(at(container(CORAL), 1.75, 1.45, -0.15), at(container(BLUE), 1.8, 1.92, -0.2, 0, 0.12), at(rbox(1.3, 0.1, 0.5, 0.03, M.darkSteel()), -2.75, 0.5, 0.1, 0, 0, 0.28), at(crate(0.36, 4), -2.7, 0.75, 0.1, 0, 0, 0.28), at(crate(0.4, 8), -0.9, 2.2, -0.45), at(crate(0.34, 3), -0.4, 2.17, -0.42, 0, 0.4), at(flag(MARI, 0.7), -2.0, 1.9, -0.5))
  },
  machine: {
    2: () => group(at(box(1.15, 1.25, 1.3, M.brick()), 1.75, 0.62, 0.3), at(rbox(1.25, 0.14, 1.4, 0.03, M.paint(TEAL, 0.5)), 1.75, 1.3, 0.3), at(lit(0.5, 0.42, '#ffd9a0'), 1.75, 0.68, 0.97), at(cyl(0.18, 0.22, 0.9, M.paint('#9aa2a8', 0.4)), 1.95, 1.8, 0.0), at(cyl(0.2, 0.2, 0.1, M.paint(MARI, 0.5)), 1.95, 2.2, 0.0)),
    a: () => group(at(gear(0.72, 0.6, 16, 0.18, M.brass(), 0.3, 5), -0.55, 2.9, 0.35, PI / 2), at(gear(0.42, 0.33, 11, 0.16, M.paint(CORAL, 0.4), 0.3, 4), 0.38, 2.72, 0.4, PI / 2), at(rbox(1.5, 0.12, 0.5, 0.03, M.darkSteel()), -0.15, 2.28, 0.4), at(rbox(3.1, 0.12, 0.05, 0.02, M.paint(CORAL, 0.5)), 0, 1.68, 1.14)),
    b: () => { const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 14, 0, PI * 2, 0, PI / 2), M.glass('#bfe9ff')); dome.castShadow = true; return group(at(cyl(0.68, 0.68, 0.3, M.paint('#f2efe6', 0.45)), -0.5, 2.52, 0.3), at(dome, -0.5, 2.66, 0.3), at(chains.gear[2](), -0.5, 2.68, 0.3, 0, 0, 0, 0.42), at(rbox(3.1, 0.12, 0.05, 0.02, M.paint('#f2efe6', 0.5)), 0, 1.68, 1.14), at(cyl(0.05, 0.05, 0.7, M.steel()), 0.4, 2.7, 0.2), at(cyl(0.14, 0.1, 0.4, M.paint(TEAL, 0.4)), 0.4, 3.05, 0.25, 0.9)); }
  },
  warehouse: {
    2: () => group(at(rbox(1.7, 0.95, 1.5, 0.05, M.paint(BLUE, 0.55)), -0.55, 2.42, -0.35), at(rbox(1.82, 0.16, 1.62, 0.04, M.paint(BLUE_D, 0.5)), -0.55, 2.92, -0.35), at(rbox(1.2, 0.3, 0.05, 0.02, M.paint('#a9d8ee', 0.1)), -0.55, 2.52, 0.42), at(container(CORAL, 0.95), 0.9, 2.22, 0.1), at(crate(0.4, 5), 0.6, 0.5, 1.75), at(crate(0.34, 9), 1.3, 0.5, 1.75, 0, 0.3)),
    a: () => group(...[-1.05, -0.2, 0.65].map((x, i) => group(at(rbox(0.7, 0.95, 0.06, 0.03, M.tex(stripeTex('#ecebe6', '#b9bec4', 9), 0.5)), 0, 0.78, 0), at(rbox(0.8, 0.07, 0.45, 0.02, M.paint([CORAL, MARI, TEAL][i], 0.55)), 0, 1.36, 0.18, 0.4)).translateX(x).translateZ(1.3)), at(rbox(1.5, 0.34, 0.08, 0.05, M.paint(MARI, 0.45)), -0.55, 3.2, 0.1), at(flag(CORAL, 0.7), 1.3, 1.97, -0.9)),
    b: () => group(at(tank(1.15, CREAM, TEAL, 0.34), 0.75, 1.97, -0.75), at(tank(1.15, CREAM, CORAL, 0.34), 1.35, 1.97, -0.3), at(container(MARI, 0.9), -0.6, 3.24, -0.35), at(container(TEAL, 0.9), -0.4, 3.7, -0.35, 0, 0.12), at(crate(0.4, 3), -1.3, 0.5, 1.7), at(crate(0.4, 7), -0.85, 0.5, 1.72), at(crate(0.34, 2), -1.08, 0.88, 1.7, 0, 0.3))
  },
  rocket: {
    2: () => group(at(tank(0.95, CREAM, CORAL, 0.26), 1.05, 0, 0.45), at(tank(0.75, CREAM, TEAL, 0.24), 1.12, 0, -0.2), at(box(0.6, 0.05, 0.05, M.copper()), 0.75, 0.55, 0.4), at(box(0.62, 0.05, 0.5, M.paint(CORAL, 0.45)), -0.7, 1.35, -0.2), ...[0.6, 1.5, 2.4].map(y => at(sphere(0.06, M.glow('#ffd34d', 0.9), 10), -0.68, y, 0.05))),
    a: () => group(at(cyl(0.22, 0.3, 1.1, M.paint(PLASTER, 0.6)), 1.85, 0.55, 0.7), at(cyl(0.45, 0.36, 0.42, M.glass('#bfe9ff')), 1.85, 1.28, 0.7), at(cyl(0.5, 0.5, 0.1, M.paint(TEAL_D, 0.5)), 1.85, 1.53, 0.7), at(dish(0.32), 1.85, 1.95, 0.7)),
    b: () => { const dome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 14, 0, PI * 2, 0, PI / 2), M.paint('#dfe6ee', 0.35)); dome.castShadow = true; return group(at(cyl(0.5, 0.54, 0.6, M.paint('#4a5f86', 0.5)), 1.8, 0.3, 0.75), at(dome, 1.8, 0.6, 0.75), at(cyl(0.09, 0.09, 0.6, M.brass()), 1.92, 1.0, 1.0, 0.8, 0, -0.2), at(chains.gear[6](), 1.8, 0.98, 0.5, 0, 0, 0, 0.3)); }
  }
};
export const VARIANTS = ['2', '3a', '3b'];
export function building(id, v) {
  const g = group(B[id](), ADD[id][2](), ...(v === '2' ? [] : [ADD[id][v[1]]()]));
  g.traverse(o => { if (o.name?.startsWith('A:')) o.name = ''; });
  return g;
}

// ---------------------------------------------------------------- landmarks
const blade = () => { const b = rbox(0.13, 1.05, 0.04, 0.02, M.paint('#f6f3ea', 0.45)); return at(b, 0, 0.58, 0.02, 0, 0.3); };
const turbine = (h, r0 = 0) => { const hub = group(at(sphere(0.11, M.paint(CORAL, 0.4), 16), 0, 0, 0.05)); for (let i = 0; i < 3; i++) hub.add(at(group(blade()), 0, 0, 0, 0, 0, r0 + i * PI * 2 / 3)); return group(at(cyl(0.06, 0.12, h, M.paint('#f2efe6', 0.5)), 0, h / 2), at(rbox(0.18, 0.18, 0.4, 0.05, M.paint('#e4e0d4', 0.5)), 0, h + 0.05, 0), at(hub, 0, h + 0.05, 0.25)); };
export const MARKS = {
  clock: [-4.55, -3.05, () => {
    const g = group(at(box(1.0, 0.5, 1.0, M.brick()), 0, 0.25), at(box(0.8, 2.3, 0.8, M.brick()), 0, 1.5), at(rbox(0.98, 0.95, 0.98, 0.04, M.paint(PLASTER, 0.7)), 0, 2.95), at(rbox(1.1, 0.1, 1.1, 0.03, M.paint(TEAL, 0.5)), 0, 2.47), at(rbox(1.1, 0.1, 1.1, 0.03, M.paint(TEAL, 0.5)), 0, 3.43), at(cone(0.76, 0.75, M.paint(TEAL_D, 0.5), 4), 0, 3.85, 0, 0, PI / 4), at(sphere(0.08, M.brass(), 14), 0, 4.26));
    g.add(at(cyl(0.38, 0.38, 0.05, M.paint('#fffdf5', 0.5), 32), 0, 2.95, 0.5, PI / 2), at(torus(0.38, 0.045, M.brass()), 0, 2.95, 0.52), at(box(0.05, 0.26, 0.03, M.paint('#2b333a', 0.5)), 0.0, 3.06, 0.55), at(box(0.2, 0.05, 0.03, M.paint('#2b333a', 0.5)), 0.09, 2.95, 0.55));
    for (const y of [1.0, 1.75]) g.add(at(lit(0.26, 0.42), 0, y, 0.41)); return g;
  }],
  wheel: [0.25, -3.1, () => {
    const R = 1.3, y = 2.0, rim = group(), cols = [CORAL, MARI, TEAL, '#7fa8c4', CORAL, MARI, TEAL, '#7fa8c4'];
    for (const z of [-0.13, 0.13]) { rim.add(at(torus(R, 0.05, M.paint(CREAM, 0.45)), 0, y, z)); for (let i = 0; i < 4; i++) rim.add(at(cyl(0.022, 0.022, R * 2, M.paint(CREAM, 0.45)), 0, y, z, 0, 0, i * PI / 4)); }
    for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; rim.add(at(group(at(rbox(0.32, 0.26, 0.3, 0.07, M.paint(cols[i], 0.5)), 0, -0.16), at(cyl(0.2, 0.2, 0.05, M.paint(CREAM, 0.5), 16), 0, 0.02)), Math.cos(a) * R, y + Math.sin(a) * R, 0)); }
    const legs = []; for (const z of [-0.3, 0.3]) for (const s of [-1, 1]) legs.push(at(cyl(0.055, 0.055, 2.15, M.paint(TEAL, 0.5)), s * 0.38, 1.0, z, 0, 0, s * 0.37));
    return group(rim, ...legs, at(cyl(0.14, 0.14, 0.75, M.brass(), 20), 0, y, 0, PI / 2), at(rbox(1.5, 0.12, 0.9, 0.04, M.paint(SLATE, 0.6)), 0, 0.06));
  }],
  turbine: [8.0, -3.0, () => group(at(turbine(2.55, 0.25), 0, 0, 0), at(turbine(1.95, 0.85), -0.95, 0, -0.25))],
  airship: [2.55, -3.0, () => {
    const hull = at(sphere(0.62, M.tex(stripeTex(CORAL, CREAM, 5), 0.55), 40), 0, 0, 0, 0, 0, PI / 2); hull.scale.set(1, 2.1, 1);
    const ship = group(hull, at(rbox(0.7, 0.22, 0.32, 0.08, M.paint(TEAL_D, 0.5)), 0, -0.72, 0), ...[0, 1, 2].map(i => at(lit(0.12, 0.1), -0.2 + i * 0.2, -0.7, 0.17)), at(rbox(0.36, 0.7, 0.05, 0.02, M.paint(MARI, 0.5)), -1.15, 0.0, 0), at(rbox(0.36, 0.05, 0.8, 0.02, M.paint(MARI, 0.5)), -1.15, 0, 0));
    const mast = group(...[[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]].map(([x, z]) => at(box(0.05, 2.5, 0.05, M.paint(SLATE, 0.45)), x, 1.25, z)), ...[0.4, 0.95, 1.5, 2.05].map(y => at(box(0.38, 0.04, 0.38, M.paint(SLATE, 0.45)), 0, y, 0)), at(cone(0.18, 0.5, M.paint(MARI, 0.5), 16), 0, 2.72));
    return group(at(mast, 1.35, 0, 0), at(ship, 0.0, 2.95, 0.1, 0, 0, 0.05));
  }],
  dome: [4.75, -3.0, () => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.85, 36, 18, 0, PI * 2, 0, PI / 2), M.paint('#e9edf0', 0.35)); d.castShadow = d.receiveShadow = true;
    return group(at(cyl(0.9, 0.95, 1.3, M.paint(PLASTER, 0.7), 36), 0, 0.65), at(cyl(0.95, 0.95, 0.12, M.paint(TEAL, 0.5), 36), 0, 1.33), at(d, 0, 1.38), at(box(0.3, 0.8, 0.5, M.paint('#2f3a48', 0.6)), 0, 1.75, 0.5, -0.6), at(cyl(0.12, 0.15, 1.0, M.brass()), 0, 2.05, 0.72, 0.85), ...[-0.5, 0, 0.5].map(x => at(lit(0.2, 0.42), x, 0.75, Math.sqrt(0.93 * 0.93 - x * x) + 0.0)));
  }],
  monument: [1.6, 0.25, () => group(at(cyl(0.72, 0.8, 0.22, M.paint('#d9d2c0', 0.7), 32), 0, 0.11), at(cyl(0.5, 0.58, 0.42, M.paint(PLASTER, 0.65), 32), 0, 0.42), at(torus(0.54, 0.04, M.brass()), 0, 0.62, 0, PI / 2), at(goldRocket(), 0, 0.64, 0, 0, 0.35, 0, 0.86), at(halo('#ffd34d', 2.4, 0.32), 0, 1.5, 0.5), ...[-1, 1].map(s => at(group(at(rbox(0.5, 0.2, 0.24, 0.04, M.paint(SLATE, 0.6)), 0, 0.1), at(sphere(0.14, M.paint('#5e9a4c', 0.85), 12), -0.1, 0.27), at(sphere(0.15, M.paint(CORAL, 0.85), 12), 0.1, 0.28)), s * 0.95, 0, 0.35)))],
  fair: [-4.35, 0.75, () => { const roof = at(cone(0.82, 0.6, M.tex(stripeTex(CORAL, CREAM, 12), 0.6), 24), 0, 1.35); return group(at(cyl(0.72, 0.72, 0.1, M.paint(MARI, 0.55), 28), 0, 0.05), at(cyl(0.12, 0.12, 1.1, M.paint(CREAM, 0.5)), 0, 0.6), roof, at(sphere(0.07, M.brass(), 12), 0, 1.68), ...[0, 1, 2, 3, 4].map(i => { const a = i * PI * 2 / 5 + 0.4; return group(at(cyl(0.018, 0.018, 1.0, M.brass()), 0, 0.55), at(chains.toy[[2, 3, 4, 2, 3][i]](), 0, 0.28, 0, 0, -a, 0, 0.26)).translateX(Math.cos(a) * 0.52).translateZ(Math.sin(a) * 0.52); })); }]
};
function goldRocket() { const r = chains.toy[6](); r.traverse(o => { if (o.isMesh) o.material = M.gold ? M.gold() : M.brass(); }); return r; }

// adds the new layers to the street scene
export function addGrowth(root) {
  const put = (g, layer, x, z) => { g.position.set(x, 0, z); g.userData.layer = layer; g.traverse(o => { o.userData.noBounds = true; }); root.add(g); };
  for (const id of Object.keys(ADD)) for (const v of VARIANTS) put(building(id, v), `bld-${id}-${v}`, SITES[id][0], SITES[id][1]);
  for (const [id, [x, z, make]] of Object.entries(MARKS)) { const g = group(make()); const a = new THREE.Object3D(); a.name = 'A:mark-' + id; a.position.set(0, 0.6, 0.3); g.add(a); put(g, 'mark-' + id, x, z); }
}
export const markIcon = id => { const g = group(MARKS[id][2]()); g.rotation.y = -0.35; return g; };
