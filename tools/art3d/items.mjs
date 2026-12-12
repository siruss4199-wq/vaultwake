// Merge items: 3 chains x 7 tiers + 3 generators. Each builder returns a Group
// standing on y = 0. Tiers grow in size, material value and "life" (glow).
import { THREE, M, rbox, box, cyl, sphere, torus, lathe, cone, gear, hex, thread, group, at, woodTex, stripeTex, halo } from './kit.mjs';

const PI = Math.PI;

// ---------------------------------------------------------------- GEAR chain (metal)
const gearChain = [
  // 1 hex nut
  () => group(at(hex(0.62, 0.42, M.steel(), 0.3), 0, 0.27, 0, 0, 0.3)),
  // 2 bolt with nut
  () => { const s = M.steel(); return at(group(at(hex(0.42, 0.26, s), 0, 1.25), at(thread(0.2, 1.1, s), 0, 0.6), at(hex(0.36, 0.22, M.brass(), 0.15), 0, 0.42)), 0, 0.12, 0, 0, 0, -1.05); },
  // 3 brass gear
  () => group(at(gear(0.95, 0.78, 14, 0.24, M.brass(), 0.3, 5), 0, 0.2), at(cyl(0.26, 0.26, 0.36, M.steel()), 0, 0.22)),
  // 4 twin meshed gears (brass + copper) on a steel axle plate
  () => group(
    at(rbox(2.2, 0.16, 1.2, 0.08, M.darkSteel()), 0.15, 0.08, 0.05),
    at(gear(0.75, 0.6, 12, 0.22, M.brass(), 0.32, 4), -0.35, 0.36),
    at(gear(0.55, 0.43, 10, 0.22, M.copper(), 0.32, 3), 0.78, 0.36, 0.1, 0, 0.3),
    at(cyl(0.12, 0.12, 0.5, M.steel()), -0.35, 0.42), at(cyl(0.1, 0.1, 0.5, M.steel()), 0.78, 0.42, 0.1)),
  // 5 gearbox: red painted housing, window with gears, crank
  () => { const red = M.paint('#d6453a'); return group(
    at(rbox(1.8, 1.25, 1.2, 0.16, red), 0, 0.63),
    at(rbox(1.92, 0.16, 1.32, 0.06, M.darkSteel()), 0, 0.08),
    at(gear(0.42, 0.33, 10, 0.12, M.brass(), 0.3), -0.35, 0.75, 0.61, PI / 2),
    at(gear(0.32, 0.25, 8, 0.12, M.copper(), 0.3), 0.27, 0.62, 0.61, PI / 2, 0, 0.3),
    at(torus(0.6, 0.05, M.darkSteel()), -0.05, 0.69, 0.62, 0, 0, 0, 1),
    at(cyl(0.09, 0.09, 0.5, M.steel()), 0.9, 0.85, 0, 0, 0, PI / 2), at(rbox(0.12, 0.55, 0.12, 0.05, M.steel()), 1.12, 0.62, 0),
    at(sphere(0.12, M.paint('#222')), 1.12, 0.36, 0),
    ...[[-0.7, 1.26, 0.42], [0.7, 1.26, 0.42], [-0.7, 1.26, -0.42], [0.7, 1.26, -0.42]].map(p => at(hex(0.08, 0.06, M.steel()), ...p))); },
  // 6 steam engine: boiler + flywheel + chimney + gauge
  () => { const g = M.paint('#2f6e62', 0.35); return group(
    at(rbox(2.4, 0.22, 1.3, 0.08, M.darkSteel()), 0, 0.11),
    at(cyl(0.55, 0.55, 1.5, g), -0.25, 0.8, 0, 0, 0, PI / 2),
    ...[-0.85, -0.25, 0.35].map(x => at(torus(0.56, 0.04, M.brass()), x, 0.8, 0, 0, PI / 2)),
    at(cyl(0.16, 0.2, 0.9, M.darkSteel()), -0.7, 1.6), at(torus(0.18, 0.05, M.brass()), -0.7, 2.05, 0, PI / 2),
    at(gear(0.62, 0.55, 22, 0.14, M.steel(), 0.25, 6), 0.9, 0.8, 0.0, PI / 2, PI / 2),
    at(cyl(0.18, 0.18, 0.08, M.chrome()), 0.2, 1.38, 0.4, PI / 2), at(cyl(0.15, 0.15, 0.04, M.paint('#fff8e8')), 0.2, 1.38, 0.45, PI / 2)); },
  // 7 golden turbine: ring + blades + glowing core on a pedestal
  () => { const gold = M.gold(); const blades = new THREE.Group();
    const bm = M.paint('#2f6fc9', 0.3);
    for (let i = 0; i < 8; i++) { const b = rbox(0.34, 0.78, 0.07, 0.04, bm); b.position.set(0, 0.6, 0); const p = new THREE.Group(); p.add(b); b.rotation.y = 0.6; p.rotation.z = i / 8 * PI * 2; blades.add(p); }
    const fan = group(at(torus(1.05, 0.16, gold), 0, 0, 0), blades, at(sphere(0.3, M.glow('#7ff3ff', 3)), 0, 0, 0.08), at(torus(0.34, 0.07, gold), 0, 0, 0.1), at(halo('#6fe9ff', 2.6, 0.7), 0, 0, 0.3));
    return group(at(cyl(0.7, 0.9, 0.35, M.darkSteel()), 0, 0.18), at(rbox(0.3, 0.6, 0.3, 0.06, gold), 0, 0.6), at(fan, 0, 1.75, 0, -0.08)); }
];

// ---------------------------------------------------------------- CRATE chain (wood)
const plank = (w, seed, base, dark) => rbox(w, 0.16, 0.42, 0.05, M.wood(seed, base, dark));
const crateBox = (s, base = '#c98d52', dark = '#7d4a20', bands = false) => {
  const g = new THREE.Group(); const w = M.wood(11, base, dark);
  g.add(at(rbox(s, s * 0.86, s, s * 0.05, M.wood(4, '#b47a42', '#6a3d18')), 0, s * 0.43));
  for (const z of [-1, 1]) for (const y of [0.15, 0.71]) g.add(at(rbox(s * 1.02, s * 0.13, 0.06, 0.02, w), 0, y * s, z * s * 0.51));
  for (const x of [-1, 1]) for (const y of [0.15, 0.71]) g.add(at(rbox(0.06, s * 0.13, s * 1.02, 0.02, w), x * s * 0.51, y * s, 0));
  for (const z of [-1, 1]) g.add(at(rbox(s * 1.08, s * 0.13, 0.06, 0.02, w), 0, s * 0.43, z * s * 0.51, 0, 0, 0.72));
  if (bands) for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) g.add(at(rbox(0.12 * s, s * 0.88, 0.12 * s, 0.02, M.darkSteel()), x * s * 1.01, s * 0.43, z * s * 1.01));
  return g;
};
const crateChain = [
  // 1 plank
  () => group(at(plank(1.8, 2), 0, 0.09, 0, 0, 0.95), at(plank(1.5, 5, '#d9a066', '#8a5527'), 0.05, 0.26, 0.05, 0, 0.45, 0.05)),
  // 2 plank bundle tied with rope
  () => { const g = group(); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.add(at(plank(1.8, i * 3 + j), 0, 0.09 + i * 0.17, (j - 0.5) * 0.43)); for (const x of [-0.5, 0.5]) g.add(at(rbox(0.1, 0.6, 0.95, 0.04, M.paint('#c9a060', 0.9)), x, 0.27, 0)); g.rotation.y = 0.5; return g; },
  // 3 small crate
  () => at(crateBox(1.2), 0, 0, 0, 0, 0.45),
  // 4 reinforced crate
  () => at(crateBox(1.45, '#cf9455', '#7d4a20', true), 0, 0, 0, 0, 0.45),
  // 5 painted cargo crate with stencil band and handles
  () => { const s = 1.6; const g = group(at(rbox(s * 1.3, s * 0.85, s, 0.08, M.paint('#3d7a4c', 0.5)), 0, s * 0.425),
      at(rbox(s * 1.32, 0.2, s * 1.02, 0.04, M.tex(stripeTex('#f2c230', '#2a2a2a', 6), 0.5)), 0, s * 0.62),
      ...[-1, 1].map(x => at(rbox(0.12, s * 0.87, s * 1.03, 0.03, M.darkSteel()), x * s * 0.66, s * 0.425, 0)),
      at(rbox(s * 1.25, 0.08, s * 0.95, 0.04, M.paint('#4a8c5a', 0.45)), 0, s * 0.86, 0));
    return at(g, 0, 0, 0, 0, 0.5); },
  // 6 shipping container
  () => { const o = M.paint('#e0702f', 0.45); const g = group(at(rbox(2.6, 1.15, 1.15, 0.05, o), 0, 0.58));
    for (let i = 0; i < 13; i++) g.add(at(rbox(0.07, 1.0, 1.2, 0.02, M.paint('#c85f24', 0.5)), -1.2 + i * 0.2, 0.58, 0));
    for (const y of [0.05, 1.12]) for (const z of [-0.56, 0.56]) g.add(at(rbox(2.66, 0.1, 0.1, 0.03, M.darkSteel()), 0, y, z));
    g.add(at(rbox(0.06, 1.1, 1.1, 0.02, M.darkSteel()), 1.31, 0.58, 0)); for (const z of [-0.2, 0.2]) g.add(at(cyl(0.03, 0.03, 1.0, M.steel()), 1.35, 0.58, z));
    return at(g, 0, 0, 0, 0, 0.55); },
  // 7 treasure chest: wood + gold trim, open lid, glowing coins
  () => { const w = M.wood(9, '#9c5b2c', '#5d3010'), gd = M.gold(); const g = group(
      at(rbox(1.9, 1.0, 1.2, 0.1, w), 0, 0.5),
      ...[-0.75, 0, 0.75].map(x => at(rbox(0.14, 1.04, 1.24, 0.04, gd), x, 0.5, 0)),
      at(rbox(1.94, 0.12, 1.24, 0.04, gd), 0, 0.98, 0),
      at(rbox(0.32, 0.36, 0.1, 0.05, gd), 0, 0.78, 0.63));
    const lid = group(at(cyl(0.6, 0.6, 1.9, w, 32), 0, 0, 0, 0, 0, PI / 2), ...[-0.75, 0, 0.75].map(x => at(cyl(0.62, 0.62, 0.14, gd, 32), x, 0, 0, 0, 0, PI / 2)));
    lid.children.forEach(c => { c.geometry = c.geometry.clone(); });
    g.add(at(lid, 0, 1.12, -0.55, -1.15));
    const coinM = M.gold(); for (let i = 0; i < 16; i++) g.add(at(cyl(0.16, 0.16, 0.05, coinM, 24), -0.7 + (i % 6) * 0.28, 1.02 + Math.floor(i / 6) * 0.06, -0.2 + ((i * 37) % 5) * 0.1, 0.3 * (i % 3), 0, 0.2 * (i % 4)));
    g.add(at(sphere(0.22, M.glow('#fff1a8', 2.2)), 0.1, 1.2, 0), at(halo('#ffd34d', 2.2, 0.75), 0.05, 1.3, 0.2));
    return at(g, 0, 0, 0, 0, 0.4); }
];

// ---------------------------------------------------------------- POWER chain (energy)
const powerChain = [
  // 1 copper wire spool
  () => { const g = group(at(cyl(0.55, 0.55, 0.1, M.wood(3)), 0, 0.05), at(cyl(0.55, 0.55, 0.1, M.wood(3)), 0, 0.85));
    for (let i = 0; i < 9; i++) g.add(at(cyl(0.42, 0.42, 0.075, M.copper(), 40), 0, 0.14 + i * 0.075));
    g.add(at(cyl(0.12, 0.12, 0.95, M.wood(5)), 0, 0.47)); return at(g, 0, 0.55, 0, 0, 0, PI / 2 - 0.25); },
  // 2 battery cell
  () => group(at(cyl(0.38, 0.38, 1.5, M.plastic('#2c2f36')), 0, 0.75), at(cyl(0.385, 0.385, 0.55, M.plastic('#f5c518')), 0, 1.2), at(cyl(0.14, 0.14, 0.14, M.chrome()), 0, 1.55), at(cyl(0.3, 0.3, 0.04, M.chrome()), 0, 1.5), at(cyl(0.3, 0.3, 0.04, M.chrome()), 0, 0.01)),
  // 3 light bulb (glowing)
  () => group(
    at(lathe([[0, 0], [0.18, 0], [0.24, 0.06], [0.26, 0.5]], M.brass()), 0, 0),
    ...[0.12, 0.22, 0.32, 0.42].map(y => at(torus(0.265, 0.03, M.brass()), 0, y, 0, PI / 2)),
    at(lathe([[0.26, 0.5], [0.3, 0.7], [0.55, 1.05], [0.62, 1.35], [0.52, 1.7], [0.3, 1.88], [0, 1.92]], M.glass('#fff6cc')), 0, 0),
    at(sphere(0.2, M.glow('#ffcf5a', 4)), 0, 1.2, 0), at(torus(0.14, 0.025, M.glow('#fff0b0', 5)), 0, 1.2, 0), at(halo('#ffc93c', 2.0, 0.8), 0, 1.25, 0.2)),
  // 4 battery pack: three cells strapped + terminal box
  () => { const g = group(at(rbox(1.7, 0.18, 0.9, 0.06, M.darkSteel()), 0, 0.09));
    [-0.55, 0, 0.55].forEach(x => { g.add(at(cyl(0.27, 0.27, 1.25, M.plastic('#2c2f36')), x, 0.8)); g.add(at(cyl(0.275, 0.275, 0.42, M.plastic('#4cc26a')), x, 1.18)); g.add(at(cyl(0.1, 0.1, 0.1, M.chrome()), x, 1.47)); });
    g.add(at(rbox(1.78, 0.14, 0.64, 0.05, M.paint('#d6453a')), 0, 0.6)); g.add(at(rbox(0.5, 0.3, 0.3, 0.06, M.paint('#20242a')), 0, 0.6, 0.38));
    g.add(at(sphere(0.07, M.glow('#7cff8a', 3)), 0, 0.62, 0.54)); return at(g, 0, 0, 0, 0, 0.35); },
  // 5 dynamo generator: motor body + copper coil + flywheel
  () => { const b = M.paint('#3b6fb6', 0.35); return at(group(
      at(rbox(2.2, 0.2, 1.1, 0.06, M.darkSteel()), 0, 0.1),
      at(cyl(0.55, 0.55, 1.1, b), -0.3, 0.75, 0, 0, 0, PI / 2),
      ...[-0.75, 0.15].map(x => at(cyl(0.6, 0.6, 0.14, M.darkSteel()), x, 0.75, 0, 0, 0, PI / 2)),
      ...Array.from({ length: 8 }, (_, i) => at(torus(0.5, 0.05, M.copper()), -0.6 + i * 0.085, 0.75, 0, 0, PI / 2)),
      at(cyl(0.08, 0.08, 0.8, M.chrome()), 0.55, 0.75, 0, 0, 0, PI / 2),
      at(gear(0.48, 0.42, 18, 0.12, M.steel(), 0.25, 5), 0.85, 0.75, 0, PI / 2, PI / 2),
      at(rbox(0.4, 0.3, 0.25, 0.05, M.paint('#20242a')), -0.3, 1.38, 0), at(sphere(0.06, M.glow('#ffd34d', 3)), -0.3, 1.45, 0.14)), 0, 0, 0, 0, 0.5); },
  // 6 tesla coil: stepped base, copper coil column, toroid, glowing arcs
  () => { const g = group(at(cyl(0.75, 0.9, 0.3, M.darkSteel()), 0, 0.15), at(cyl(0.55, 0.65, 0.25, M.paint('#20242a')), 0, 0.42));
    g.add(at(cyl(0.26, 0.26, 1.5, M.copper(), 40), 0, 1.3)); for (let i = 0; i < 14; i++) g.add(at(torus(0.27, 0.025, M.copper()), 0, 0.6 + i * 0.1, 0, PI / 2));
    g.add(at(torus(0.5, 0.2, M.chrome()), 0, 2.15, 0, PI / 2)); g.add(at(sphere(0.18, M.chrome()), 0, 2.2));
    const arc = M.glow('#c9a8ff', 6); g.add(at(halo('#a77bff', 2.2, 0.8), 0, 2.35, 0.2));
    [[0.9, 2.4, 0.1, 0.6], [-0.85, 2.3, 0.2, -0.7], [0.3, 2.7, -0.4, 0.2]].forEach(([x, y, z, r]) => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 2.2, 0), new THREE.Vector3(x * 0.4, y + 0.1, z * 0.5), new THREE.Vector3(x * 0.7, y - 0.15, z), new THREE.Vector3(x, y, z)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.045, 6), arc)); });
    return g; },
  // 7 energy core: glowing crystal in a brass cage
  () => { const g = group(at(cyl(0.8, 0.95, 0.3, M.darkSteel()), 0, 0.15), at(torus(0.72, 0.07, M.brass()), 0, 0.33, 0, PI / 2));
    for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + PI / 4; g.add(at(rbox(0.1, 1.8, 0.1, 0.04, M.brass()), Math.cos(a) * 0.68, 1.2, Math.sin(a) * 0.68)); }
    g.add(at(torus(0.72, 0.07, M.brass()), 0, 2.1, 0, PI / 2)); g.add(at(cone(0.35, 0.4, M.brass(), 24), 0, 2.35));
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: '#58f0ff', emissive: '#2cd6ff', emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.2, flatShading: true }));
    cr.scale.set(0.8, 1.35, 0.8); cr.position.y = 1.2; cr.rotation.y = 0.4; g.add(cr);
    g.add(at(halo('#4fe6ff', 2.6, 0.9), 0, 1.2, 0.3)); return g; }
];

// ---------------------------------------------------------------- generators (tap to spawn)
export const generators = {
  // red toolbox -> gear chain
  toolbox: () => { const r = M.paint('#d6453a', 0.38); return at(group(
      at(rbox(1.9, 0.95, 1.0, 0.12, r), 0, 0.48), at(rbox(1.94, 0.12, 1.04, 0.05, M.darkSteel()), 0, 0.7),
      at(rbox(1.0, 0.1, 0.16, 0.05, M.darkSteel()), 0, 1.35), ...[-0.48, 0.48].map(x => at(rbox(0.1, 0.4, 0.14, 0.04, M.darkSteel()), x, 1.17)),
      at(rbox(0.26, 0.18, 0.06, 0.04, M.chrome()), 0, 0.72, 0.52),
      at(gear(0.32, 0.25, 9, 0.08, M.brass(), 0.3), -0.45, 1.0, 0.1, 0.2), at(hex(0.16, 0.12, M.steel(), 0.08), 0.5, 0.98, -0.1),
      at(rbox(0.9, 0.08, 0.14, 0.04, M.steel()), 0.1, 1.0, 0.25, 0, 0.3, 0.3)), 0, 0, 0, 0, 0.45); },
  // sawhorse with log -> crate chain
  lumber: () => { const g = group(); const w = M.wood(13, '#b77a40', '#6a3d18');
    for (const x of [-0.7, 0.7]) { g.add(at(rbox(0.12, 1.0, 0.12, 0.03, w), x, 0.45, 0.3, -0.3)); g.add(at(rbox(0.12, 1.0, 0.12, 0.03, w), x, 0.45, -0.3, 0.3)); }
    g.add(at(rbox(1.9, 0.14, 0.18, 0.04, w), 0, 0.9, 0));
    const log = group(at(cyl(0.34, 0.34, 2.0, M.tex(woodTex('#8a5a2b', '#4d2f12', 21, true), 0.9)), 0, 0, 0, 0, 0, PI / 2), ...[-1, 1].map(s => at(cyl(0.33, 0.33, 0.02, M.paint('#e2b67a', 0.8)), s * 1.0, 0, 0, 0, 0, PI / 2)));
    g.add(at(log, 0, 1.3, 0)); g.add(at(rbox(0.9, 0.06, 0.24, 0.02, M.steel()), 0.3, 1.66, 0.05, 0, 0, -0.4)); g.add(at(rbox(0.2, 0.2, 0.18, 0.05, M.paint('#d6453a')), 0.75, 1.9, 0.05, 0, 0, -0.4));
    return at(g, 0, 0, 0, 0, 0.5); },
  // charging station -> power chain
  charger: () => { const y = M.paint('#f5c518', 0.38); return at(group(
      at(rbox(1.3, 1.7, 0.9, 0.16, y), 0, 0.85), at(rbox(1.0, 0.7, 0.05, 0.08, M.paint('#20242a', 0.3)), 0, 1.15, 0.45),
      at(rbox(0.8, 0.12, 0.05, 0.04, M.glow('#7cff8a', 2.5)), 0, 1.1, 0.48),
      at(sphere(0.07, M.glow('#7cff8a', 3)), -0.35, 1.38, 0.48), at(rbox(1.36, 0.12, 0.96, 0.05, M.darkSteel()), 0, 0.06),
      at(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.55, 0.6, 0.3), new THREE.Vector3(1.0, 0.4, 0.6), new THREE.Vector3(0.9, 0.12, 0.9), new THREE.Vector3(0.4, 0.1, 0.9)]), 30, 0.06, 8), M.rubber())),
      at(rbox(0.25, 0.2, 0.35, 0.06, M.paint('#20242a')), 0.35, 0.12, 0.9),
      at(rbox(0.5, 0.18, 0.05, 0.05, M.paint('#20242a')), 0, 0.45, 0.46)), 0, 0, 0, 0, 0.35); }
};

export const chains = { gear: gearChain, crate: crateChain, power: powerChain };
