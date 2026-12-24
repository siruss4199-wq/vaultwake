// Merge items: 3 chains x 7 tiers + 3 generators. Each builder returns a Group
// standing on y = 0. Tiers grow in size, material value and "life" (glow).
import { stages as _stages } from './stages.mjs';
import { THREE, M, rbox, box, cyl, sphere, torus, lathe, cone, gear, hex, thread, group, at, sh, woodTex, stripeTex, noiseTex, halo } from './kit.mjs';

const PI = Math.PI;

// ---------------------------------------------------------------- GEAR chain (metal)
const gearChain = [
  // 1 hex nut
  () => group(at(hex(0.62, 0.42, M.steel(), 0.3), 0, 0.27, 0, 0, 0.3)),
  // 2 bolt with nut
  () => { const s = M.steel(); return at(group(at(hex(0.42, 0.26, s), 0, 1.25), at(thread(0.2, 1.1, s), 0, 0.6), at(hex(0.36, 0.22, M.brass(), 0.15), 0, 0.42)), 0, 0.12, 0, 0, 0, -1.05); },
  // 3 brass gear
  () => group(at(gear(0.95, 0.78, 14, 0.24, M.brass(), 0.3, 5), 0, 0.2), at(cyl(0.26, 0.26, 0.36, M.steel()), 0, 0.22)),
  // 4 twin meshed gears standing on a cast bracket, so they read upright at board size
  () => group(
    at(rbox(2.0, 0.16, 0.9, 0.08, M.skid()), 0.1, 0.08), at(rbox(0.3, 1.1, 0.3, 0.06, M.darkSteel()), -0.4, 0.7, -0.2), at(rbox(0.26, 0.85, 0.26, 0.06, M.darkSteel()), 0.62, 0.58, -0.2),
    at(gear(0.72, 0.58, 14, 0.2, M.brass(), 0.32, 5), -0.4, 1.0, 0.0, PI / 2),
    at(gear(0.48, 0.38, 10, 0.2, M.copper(), 0.32, 4), 0.62, 0.84, 0.0, PI / 2, 0, 0.3),
    at(cyl(0.12, 0.12, 0.42, M.chrome(), 20), -0.4, 1.0, 0.0, PI / 2), at(cyl(0.09, 0.09, 0.42, M.chrome(), 20), 0.62, 0.84, 0.0, PI / 2),
    ...[[-0.75, 0.24, 0.38], [0.95, 0.24, 0.38]].map(p => at(hex(0.07, 0.05, M.steel()), ...p))),
  // 5 gearbox: red painted housing, window with gears, crank
  () => { const red = M.paint('#d6453a'); return group(
    at(rbox(1.8, 1.25, 1.2, 0.16, red), 0, 0.63),
    at(rbox(1.92, 0.16, 1.32, 0.06, M.skid()), 0, 0.08),
    at(gear(0.42, 0.33, 10, 0.12, M.brass(), 0.3), -0.35, 0.75, 0.61, PI / 2),
    at(gear(0.32, 0.25, 8, 0.12, M.copper(), 0.3), 0.27, 0.62, 0.61, PI / 2, 0, 0.3),
    at(torus(0.6, 0.05, M.darkSteel()), -0.05, 0.69, 0.62, 0, 0, 0, 1),
    at(cyl(0.09, 0.09, 0.5, M.steel()), 0.9, 0.85, 0, 0, 0, PI / 2), at(rbox(0.12, 0.55, 0.12, 0.05, M.steel()), 1.12, 0.62, 0),
    at(sphere(0.12, M.paint('#222')), 1.12, 0.36, 0),
    ...[[-0.7, 1.26, 0.42], [0.7, 1.26, 0.42], [-0.7, 1.26, -0.42], [0.7, 1.26, -0.42]].map(p => at(hex(0.08, 0.06, M.steel()), ...p))); },
  // 6 steam engine: boiler + flywheel + chimney + gauge
  () => { const g = M.paint('#2f6e62', 0.35); return group(
    at(rbox(2.4, 0.16, 1.3, 0.08, M.skid()), 0, 0.08),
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
    return group(at(cyl(0.7, 0.85, 0.28, M.skid()), 0, 0.14), at(rbox(0.3, 0.6, 0.3, 0.06, gold), 0, 0.6), at(fan, 0, 1.75, 0, -0.08)); }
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
  // 5 export load (v0.20): two banded crates strapped onto a pallet, a teal stencil board on the front,
  // so the wood chain keeps growing as wood instead of jumping to a flat painted box
  () => { const pal = M.wood(7, '#b98a55', '#6e4520'); const g = group();
    for (const z of [-0.62, 0, 0.62]) g.add(at(rbox(2.2, 0.1, 0.34, 0.03, pal), 0, 0.27, z));
    for (const x of [-0.9, 0, 0.9]) g.add(at(rbox(0.3, 0.2, 1.6, 0.04, pal), x, 0.11, 0));
    g.add(at(crateBox(1.05, '#cf9455', '#7d4a20', true), -0.5, 0.32, 0.02, 0, 0.04));
    g.add(at(crateBox(0.95, '#d39b5c', '#7d4a20', true), 0.55, 0.32, -0.02, 0, -0.06));
    g.add(at(crateBox(0.78, '#c98d52', '#7d4a20'), -0.45, 1.23, 0, 0, 0.15));
    for (const x of [-0.5, 0.55]) g.add(at(rbox(0.08, 0.02, 1.12, 0.01, M.paint('#2f8f86', 0.5)), x, 0.32 + (x < 0 ? 1.06 : 0.97), 0));
    g.add(at(rbox(0.6, 0.3, 0.03, 0.02, M.paint('#2f8f86', 0.5)), 0.55, 0.78, 0.5));
    g.add(at(rbox(0.36, 0.06, 0.035, 0.01, M.paint('#f6efe2', 0.5)), 0.55, 0.8, 0.52));
    return at(g, 0, 0, 0, 0, 0.5); },
  // 6 shipping container: corrugated sides, white roof, cargo doors with lock bars, a stencilled star
  () => { const o = M.paint('#d9662b', 0.5), od = M.paint('#b8521f', 0.55); const g = group(at(rbox(2.4, 1.2, 1.2, 0.06, o), 0, 0.62));
    for (let i = 0; i < 11; i++) for (const z of [-0.61, 0.61]) g.add(at(rbox(0.11, 1.02, 0.04, 0.02, od), -1.0 + i * 0.2, 0.62, z));
    g.add(at(rbox(2.44, 0.08, 1.24, 0.04, M.paint('#efe7d6', 0.6)), 0, 1.24));
    for (const y of [0.04, 1.2]) for (const z of [-0.6, 0.6]) g.add(at(rbox(2.48, 0.12, 0.12, 0.03, M.darkSteel()), 0, y, z));
    for (const x of [-1.2, 1.2]) for (const z of [-0.6, 0.6]) g.add(at(rbox(0.13, 1.26, 0.13, 0.03, M.darkSteel()), x, 0.62, z));
    g.add(at(rbox(0.05, 1.04, 1.04, 0.02, od), 1.21, 0.62, 0)); for (const z of [-0.18, 0.18]) g.add(at(cyl(0.035, 0.035, 1.06, M.steel(), 12), 1.26, 0.62, z));
    g.add(at(rbox(0.04, 0.05, 0.3, 0.01, M.steel()), 1.27, 0.62, 0));
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 + PI / 2, r = i % 2 ? 0.1 : 0.24; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.add(at(sh(new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.02, bevelEnabled: false }), M.paint('#f6efe2', 0.5))), -0.35, 0.66, 0.64));
    return at(g, 0, 0, 0, 0, 0.75); },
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
    at(lathe(new THREE.SplineCurve([[0.26, 0.5], [0.3, 0.7], [0.55, 1.05], [0.62, 1.35], [0.52, 1.7], [0.3, 1.88], [0, 1.92]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40).map(v => [v.x, v.y]), new THREE.MeshPhysicalMaterial({ color: '#ffd968', emissive: '#ffb52e', emissiveIntensity: 0.75, roughness: 0.15, transparent: true, opacity: 0.82, clearcoat: 1 })), 0, 0),
    at(sphere(0.2, M.glow('#ffcf5a', 4)), 0, 1.2, 0), at(torus(0.14, 0.025, M.glow('#fff0b0', 5)), 0, 1.2, 0), at(halo('#ffc93c', 2.0, 0.8), 0, 1.25, 0.2)),
  // 4 battery pack: three cells strapped + terminal box
  () => { const g = group(at(rbox(1.7, 0.14, 0.9, 0.06, M.skid()), 0, 0.07));
    [-0.55, 0, 0.55].forEach(x => { g.add(at(cyl(0.27, 0.27, 1.25, M.plastic('#2c2f36')), x, 0.8)); g.add(at(cyl(0.275, 0.275, 0.42, M.plastic('#4cc26a')), x, 1.18)); g.add(at(cyl(0.1, 0.1, 0.1, M.chrome()), x, 1.47)); });
    g.add(at(rbox(1.78, 0.14, 0.64, 0.05, M.paint('#d6453a')), 0, 0.6)); g.add(at(rbox(0.5, 0.3, 0.3, 0.06, M.paint('#20242a')), 0, 0.6, 0.38));
    g.add(at(sphere(0.07, M.glow('#7cff8a', 3)), 0, 0.62, 0.54)); return at(g, 0, 0, 0, 0, 0.35); },
  // 5 dynamo generator: motor body + copper coil + flywheel
  () => { const b = M.paint('#3b6fb6', 0.35); return at(group(
      at(rbox(2.2, 0.16, 1.1, 0.06, M.skid()), 0, 0.08),
      at(cyl(0.55, 0.55, 1.1, b), -0.3, 0.75, 0, 0, 0, PI / 2),
      ...[-0.75, 0.15].map(x => at(cyl(0.6, 0.6, 0.14, M.darkSteel()), x, 0.75, 0, 0, 0, PI / 2)),
      ...Array.from({ length: 8 }, (_, i) => at(torus(0.5, 0.05, M.copper()), -0.6 + i * 0.085, 0.75, 0, 0, PI / 2)),
      at(cyl(0.08, 0.08, 0.8, M.chrome()), 0.55, 0.75, 0, 0, 0, PI / 2),
      at(gear(0.48, 0.42, 18, 0.12, M.steel(), 0.25, 5), 0.85, 0.75, 0, PI / 2, PI / 2),
      at(rbox(0.4, 0.3, 0.25, 0.05, M.paint('#20242a')), -0.3, 1.38, 0), at(sphere(0.06, M.glow('#ffd34d', 3)), -0.3, 1.45, 0.14)), 0, 0, 0, 0, 0.5); },
  // 6 tesla coil: stepped base, copper coil column, toroid, glowing arcs
  () => { const g = group(at(cyl(0.75, 0.88, 0.26, M.skid()), 0, 0.13), at(cyl(0.55, 0.65, 0.25, M.paint('#20242a')), 0, 0.42));
    g.add(at(cyl(0.26, 0.26, 1.5, M.copper(), 40), 0, 1.3)); for (let i = 0; i < 14; i++) g.add(at(torus(0.27, 0.025, M.copper()), 0, 0.6 + i * 0.1, 0, PI / 2));
    g.add(at(torus(0.5, 0.2, M.chrome()), 0, 2.15, 0, PI / 2)); g.add(at(sphere(0.18, M.chrome()), 0, 2.2));
    const arc = M.glow('#c9a8ff', 6); g.add(at(halo('#a77bff', 2.2, 0.8), 0, 2.35, 0.2));
    [[0.9, 2.4, 0.1, 0.6], [-0.85, 2.3, 0.2, -0.7], [0.3, 2.7, -0.4, 0.2]].forEach(([x, y, z, r]) => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 2.2, 0), new THREE.Vector3(x * 0.4, y + 0.1, z * 0.5), new THREE.Vector3(x * 0.7, y - 0.15, z), new THREE.Vector3(x, y, z)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.045, 6), arc)); });
    return g; },
  // 7 energy core: glowing crystal in a brass cage
  () => { const g = group(at(cyl(0.8, 0.92, 0.26, M.skid()), 0, 0.13), at(torus(0.72, 0.07, M.brass()), 0, 0.33, 0, PI / 2));
    for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + PI / 4; g.add(at(rbox(0.1, 1.8, 0.1, 0.04, M.brass()), Math.cos(a) * 0.68, 1.2, Math.sin(a) * 0.68)); }
    g.add(at(torus(0.72, 0.07, M.brass()), 0, 2.1, 0, PI / 2)); g.add(at(cone(0.35, 0.4, M.brass(), 24), 0, 2.35));
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: '#58f0ff', emissive: '#2cd6ff', emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.2, flatShading: true }));
    cr.scale.set(0.8, 1.35, 0.8); cr.position.y = 1.2; cr.rotation.y = 0.4; g.add(cr);
    g.add(at(halo('#4fe6ff', 2.6, 0.9), 0, 1.2, 0.3)); return g; }
];

// ---------------------------------------------------------------- generators (tap to spawn)
const pedestal = (inner) => group(at(cyl(1.15, 1.25, 0.22, M.darkSteel()), 0, 0.11), at(torus(1.15, 0.06, M.gold()), 0, 0.22, 0, PI / 2), at(cyl(1.05, 1.05, 0.04, M.gold()), 0, 0.23), at(inner, 0, 0.25, 0, 0, 0, 0, 0.92), at(halo('#ffd34d', 2.6, 0.3), 0, 0.3, 0.6));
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

// ---------------------------------------------------------------- TOY chain (products of the Toy Press)
const toyRed = () => M.plastic('#e8443a'), toyBlue = () => M.plastic('#3d7fe0'), toyYel = () => M.plastic('#f7c531'), toyGreen = () => M.plastic('#4cbf5a');
const wheel = (r, w) => group(at(cyl(r, r, w, M.rubber()), 0, 0, 0, PI / 2), at(cyl(r * 0.55, r * 0.55, w * 1.06, M.chrome()), 0, 0, 0, PI / 2));
const windKey = (s = 1) => group(at(cyl(0.05 * s, 0.05 * s, 0.35 * s, M.brass()), 0, 0, 0, 0, 0, PI / 2), at(torus(0.16 * s, 0.05 * s, M.brass()), 0.22 * s, 0.12 * s, 0, 0, PI / 2), at(torus(0.16 * s, 0.05 * s, M.brass()), 0.22 * s, -0.12 * s, 0, 0, PI / 2));
const toyChain = [
  // 1 stacked toy blocks with raised shapes
  () => { const g = group();
    const blk = (m, x, y, z, ry, shape) => { const b = group(at(rbox(0.7, 0.7, 0.7, 0.1, m), 0, 0, 0)); b.add(at(shape, 0, 0, 0.36)); return at(b, x, y, z, 0, ry); };
    const star = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 5), M.plastic('#fff4d6')); star.rotation.x = PI / 2;
    const ring = torus(0.17, 0.05, M.plastic('#fff4d6')); const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 3), M.plastic('#fff4d6')); tri.rotation.x = PI / 2;
    g.add(blk(toyRed(), -0.4, 0.35, 0.1, 0.2, star), blk(toyBlue(), 0.4, 0.35, -0.05, -0.15, ring), blk(toyYel(), 0, 1.05, 0.02, 0.35, tri));
    return g; },
  // 2 spinning top: striped lathe body with a handle
  () => { const g = group(); const prof = [[0, 0], [0.12, 0.08], [0.55, 0.45], [0.78, 0.7], [0.8, 0.82], [0.6, 0.98], [0.2, 1.06], [0, 1.08]];
    const cols = ['#e8443a', '#fff4d6', '#3d7fe0', '#fff4d6', '#f7c531'];
    for (let i = 0; i < prof.length - 1; i++) { const seg = lathe([prof[i], prof[i + 1]], M.plastic(cols[i % cols.length])); g.add(seg); }
    g.add(at(cyl(0.06, 0.08, 0.5, M.wood(4)), 0, 1.3), at(sphere(0.1, M.plastic('#e8443a')), 0, 1.56));
    return at(g, 0, 0, 0, 0.12, 0, 0.12); },
  // 3 rubber duck
  () => { const y = M.plastic('#ffd23a'); const g = group(at(sphere(0.62, y), 0, 0.55, 0), at(sphere(0.42, y), 0.42, 1.18, 0), at(sphere(0.3, y), -0.55, 0.75, 0));
    g.children[0].scale.set(1.1, 0.78, 0.95); g.children[2].scale.set(1, 0.7, 0.8);
    const beak = at(cone(0.16, 0.36, M.plastic('#ff8a2a')), 0.86, 1.1, 0, 0, 0, -PI / 2); beak.scale.set(1, 1, 0.55); g.add(beak);
    for (const z of [-0.2, 0.2]) { g.add(at(sphere(0.085, M.paint('#1d1d22', 0.2)), 0.68, 1.3, z)); g.add(at(sphere(0.03, M.paint('#ffffff', 0.2)), 0.73, 1.33, z * 1.1)); }
    g.add(at(sphere(0.16, M.plastic('#ffb03a')), 0.05, 0.75, 0.5)); g.children.at(-1).scale.set(1.4, 0.6, 0.5);
    return at(g, 0, 0, 0, 0, -0.5); },
  // 4 wind-up car
  () => { const r = M.plastic('#e8443a'); const g = group(at(rbox(1.9, 0.5, 1.0, 0.2, r), 0, 0.5), at(rbox(1.0, 0.5, 0.9, 0.2, r), -0.15, 0.95), at(rbox(0.9, 0.36, 0.92, 0.14, M.glass('#bfe9ff')), -0.15, 0.98));
    for (const x of [-0.6, 0.6]) for (const z of [-0.5, 0.5]) g.add(at(wheel(0.26, 0.18), x, 0.26, z));
    g.add(at(rbox(0.12, 0.12, 0.7, 0.05, M.chrome()), 0.98, 0.42), at(sphere(0.08, M.glow('#fff4c0', 1.5)), 0.96, 0.58, 0.3), at(sphere(0.08, M.glow('#fff4c0', 1.5)), 0.96, 0.58, -0.3));
    g.add(at(windKey(1.1), -1.15, 0.7, 0)); g.add(at(rbox(1.92, 0.08, 1.02, 0.03, M.plastic('#fff4d6')), 0, 0.6));
    return at(g, 0, 0, 0, 0, 0.55); },
  // 5 tin robot
  () => { const b = M.plastic('#3d7fe0'), s = M.steel(); const g = group(
      at(rbox(0.9, 0.95, 0.65, 0.12, b), 0, 0.95), at(rbox(0.7, 0.55, 0.55, 0.14, M.chrome()), 0, 1.72),
      at(rbox(0.5, 0.3, 0.06, 0.06, M.paint('#20242a')), 0, 0.98, 0.33), ...[-0.12, 0, 0.12].map((x, i) => at(sphere(0.045, M.glow(['#ff6b4a', '#ffd34d', '#7cff8a'][i], 2.5)), x, 0.98, 0.37)),
      ...[-0.15, 0.15].map(x => at(sphere(0.09, M.glow('#7ff3ff', 3)), x, 1.78, 0.28)),
      at(cyl(0.025, 0.025, 0.3, s), 0, 2.12), at(sphere(0.08, M.glow('#ff6b4a', 3)), 0, 2.3),
      ...[-0.25, 0.25].map(x => at(rbox(0.26, 0.5, 0.3, 0.08, M.paint('#20242a')), x, 0.3)),
      ...[-1, 1].map(sx => at(rbox(0.2, 0.7, 0.22, 0.08, b), sx * 0.6, 0.98, 0, 0, 0, sx * 0.25)),
      ...[-1, 1].map(sx => at(torus(0.1, 0.04, s), sx * 0.7, 0.58, 0, PI / 2)),
      at(windKey(1), 0, 1.0, -0.45, 0, PI / 2));
    return at(g, 0, 0, 0, 0, -0.35); },
  // 6 toy train: engine + wagon
  () => { const g = group(); const red = M.plastic('#e8443a'), grn = M.plastic('#4cbf5a');
    const eng = group(at(rbox(1.5, 0.25, 0.9, 0.06, M.paint('#20242a')), 0, 0.35), at(cyl(0.38, 0.38, 0.95, red), 0.25, 0.78, 0, 0, 0, PI / 2), at(rbox(0.6, 0.9, 0.86, 0.1, red), -0.45, 0.95), at(rbox(0.75, 0.12, 1.0, 0.05, M.plastic('#2d2f36')), -0.45, 1.45), at(rbox(0.5, 0.35, 0.88, 0.08, M.glass('#bfe9ff')), -0.45, 1.12),
      at(cyl(0.12, 0.16, 0.42, M.paint('#20242a')), 0.5, 1.35), at(cyl(0.2, 0.14, 0.12, M.gold()), 0.5, 1.6), at(sphere(0.12, M.gold()), 0.05, 1.2), at(sphere(0.1, M.glow('#fff4c0', 2)), 0.74, 0.85), at(cone(0.3, 0.3, M.chrome(), 4), 0.82, 0.38, 0, 0, PI / 4, -PI / 2));
    for (const x of [-0.45, 0.05, 0.5]) for (const z of [-0.46, 0.46]) eng.add(at(wheel(x < 0 ? 0.3 : 0.22, 0.12), x, x < 0 ? 0.3 : 0.22, z));
    const wag = group(at(rbox(1.0, 0.25, 0.9, 0.06, M.paint('#20242a')), 0, 0.35), at(rbox(1.0, 0.5, 0.86, 0.08, grn), 0, 0.7), at(rbox(0.45, 0.4, 0.45, 0.08, toyYel()), -0.2, 1.1, 0, 0, 0.3), at(rbox(0.38, 0.38, 0.38, 0.08, toyBlue()), 0.25, 1.08, 0.05, 0, -0.2));
    for (const x of [-0.3, 0.3]) for (const z of [-0.46, 0.46]) wag.add(at(wheel(0.2, 0.12), x, 0.2, z));
    g.add(at(eng, 0.6, 0, 0), at(wag, -1.05, 0, 0), at(cyl(0.04, 0.04, 0.4, M.darkSteel()), -0.35, 0.35, 0, 0, 0, PI / 2));
    return at(g, 0, 0, 0, 0, 0.5); },
  // 7 toy rocket on a launch stand, engines glowing
  () => { const w = M.plastic('#f6f2ea'), r = M.plastic('#e8443a'); const g = group(
      at(cyl(0.85, 1.0, 0.22, M.darkSteel()), 0, 0.11), at(torus(0.9, 0.05, M.gold()), 0, 0.23, 0, PI / 2),
      at(lathe([[0, 0], [0.42, 0], [0.5, 0.3], [0.52, 1.2], [0.46, 1.7], [0.3, 2.1], [0, 2.4]], w), 0, 0.45),
      at(lathe([[0.46, 1.7], [0.3, 2.1], [0, 2.4], [0, 1.7]], r), 0, 0.45),
      at(cyl(0.51, 0.51, 0.12, r, 40), 0, 1.1), at(cyl(0.2, 0.2, 0.06, M.gold()), 0, 1.55, 0.47, PI / 2), at(sphere(0.15, M.glow('#7ff3ff', 2.5)), 0, 1.55, 0.44));
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + 0.5; const f = rbox(0.08, 0.6, 0.45, 0.04, r); g.add(at(f, Math.cos(a) * 0.55, 0.65, Math.sin(a) * 0.55, 0, -a)); }
    g.add(at(cone(0.3, 0.4, M.glow('#ffb347', 3.5)), 0, 0.3, 0, PI), at(halo('#ffa230', 2.0, 0.85), 0, 0.3, 0.3), at(halo('#ffd34d', 3.2, 0.35), 0, 1.4, 0));
    return at(g, 0, 0, 0, 0, 0, 0.12); }
];

// ---------------------------------------------------------------- machines + special boxes
export const machines = {
  // Toy Press: two hoppers (metal + wood) feed a stamping press; a toy pops out of the chute.
  press: (powered = false) => { const body = M.paint('#e8443a', 0.4), y = M.paint('#f7c531', 0.4); const g = group(
      at(rbox(1.9, 0.2, 1.2, 0.06, M.darkSteel()), 0, 0.1), at(rbox(1.5, 1.0, 1.0, 0.14, body), 0, 0.7),
      at(rbox(1.55, 0.16, 1.05, 0.05, M.tex(stripeTex('#f7c531', '#2a2a2a', 6), 0.5)), 0, 0.28),
      at(rbox(0.7, 0.4, 0.06, 0.08, M.paint('#20242a', 0.3)), 0, 0.85, 0.52), at(sphere(0.08, M.glow(powered ? '#7cff8a' : '#ffb347', powered ? 3 : 1.5)), -0.2, 0.85, 0.56), at(sphere(0.08, M.glow('#ff6b4a', 1.5)), 0.2, 0.85, 0.56),
      at(cyl(0.12, 0.12, 0.7, M.chrome()), 0, 1.45), at(rbox(0.7, 0.18, 0.5, 0.06, y), 0, 1.85));
    // hoppers
    const hop = (m, x) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.16, 0.5, 4, 1, true), m); f.rotation.y = PI / 4; f.material.side = THREE.DoubleSide; sh(f); return at(group(f, at(torus(0.27, 0.04, M.darkSteel()), 0, 0.25, 0, PI / 2)), x, 1.45, -0.1); };
    g.add(hop(M.steel(), -0.55), hop(M.wood(6), 0.55));
    g.add(at(hex(0.13, 0.1, M.steel(), 0.05), -0.55, 1.7, -0.1), at(rbox(0.3, 0.07, 0.12, 0.03, M.wood(3)), 0.55, 1.7, -0.1, 0, 0.4));
    // output chute with a toy block
    g.add(at(rbox(0.5, 0.08, 0.7, 0.04, M.steel()), 0.95, 0.45, 0.25, 0.35, 0, -0.35), at(rbox(0.28, 0.28, 0.28, 0.05, M.plastic('#3d7fe0')), 1.15, 0.35, 0.45, 0, 0.4));
    if (powered) { g.add(at(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.75, 0.6, 0), new THREE.Vector3(-1.1, 0.4, 0.2), new THREE.Vector3(-1.0, 0.12, 0.5)]), 20, 0.05, 8), M.rubber()))); g.add(at(rbox(0.3, 0.3, 0.3, 0.06, M.paint('#f5c518')), -1.0, 0.25, 0.55), at(sphere(0.05, M.glow('#7cff8a', 3)), -1.0, 0.3, 0.71), at(halo('#9dff7a', 2.8, 0.5), 0, 0.9, 0.5));
      g.add(at(rbox(1.56, 0.12, 1.06, 0.05, M.glow('#7cff8a', 2.2)), 0, 0.5), at(rbox(0.5, 0.36, 0.36, 0.08, M.paint('#f5c518')), 0, 2.13), at(rbox(0.16, 0.1, 0.16, 0.03, M.glow('#7cff8a', 3)), 0, 2.35)); }
    return at(g, 0, 0, 0, 0, 0.45); },
  // Iron-bound box: needs two nearby merges to open.
  ironbox: () => { const card = M.tex(noiseTex('#b98a54', 16, 9), 0.85);
    const g = group(at(rbox(1.5, 1.2, 1.5, 0.08, card), 0, 0.6));
    for (const x of [-0.45, 0.45]) g.add(at(rbox(0.16, 1.24, 1.54, 0.03, M.darkSteel()), x, 0.6, 0));
    g.add(at(rbox(1.54, 0.16, 1.54, 0.03, M.darkSteel()), 0, 1.0, 0));
    for (const x of [-0.45, 0.45]) for (const z of [-0.6, 0.6]) g.add(at(sphere(0.05, M.steel()), x, 1.0, z * 1.28));
    const lock = group(at(rbox(0.42, 0.36, 0.14, 0.06, M.gold()), 0, 0, 0), at(torus(0.13, 0.04, M.steel(), PI), 0, 0.17, 0), at(cyl(0.04, 0.04, 0.16, M.paint('#3a2a1e')), 0, -0.02, 0.06, PI / 2));
    g.add(at(lock, 0, 0.6, 0.8));
    return at(g, 0, 0, 0, 0, 0.45); },
  // Gift crate from level-ups: tap to open.
  gift: () => { const g = group(at(rbox(1.3, 1.0, 1.3, 0.1, M.plastic('#4cbf5a')), 0, 0.5), at(rbox(1.4, 0.3, 1.4, 0.1, M.plastic('#3aa64a')), 0, 1.1),
      at(rbox(0.25, 1.32, 1.33, 0.04, M.plastic('#f7c531')), 0, 0.68, 0), at(rbox(1.33, 1.32, 0.25, 0.04, M.plastic('#f7c531')), 0, 0.68, 0));
    for (const s of [-1, 1]) { const l = torus(0.25, 0.08, M.plastic('#f7c531')); l.scale.set(1, 0.6, 1); g.add(at(l, s * 0.24, 1.38, 0, 0, 0, s * 0.5)); }
    g.add(at(sphere(0.12, M.plastic('#f7c531')), 0, 1.33, 0));
    return at(g, 0, 0, 0, 0, 0.5); },
  // Robot arm (the automation helper that flies onto the board)
  arm: () => { const y = M.paint('#f2b330', 0.35); const g = group(at(cyl(0.5, 0.6, 0.25, M.darkSteel()), 0, 0.12), at(cyl(0.32, 0.38, 0.3, y), 0, 0.4), at(sphere(0.2, M.darkSteel()), 0, 0.6));
    const up = group(at(rbox(0.22, 1.1, 0.26, 0.08, y), 0, 0.55), at(sphere(0.17, M.darkSteel()), 0, 1.1));
    const fore = group(at(rbox(0.2, 0.9, 0.22, 0.08, y), 0, 0.45), at(cyl(0.12, 0.12, 0.14, M.darkSteel()), 0, 0.92), at(rbox(0.06, 0.3, 0.16, 0.02, M.steel()), -0.1, 1.1), at(rbox(0.06, 0.3, 0.16, 0.02, M.steel()), 0.1, 1.1));
    fore.position.set(0, 1.1, 0); fore.rotation.z = -1.4; up.add(fore);
    up.position.set(0, 0.6, 0); up.rotation.z = 0.5; g.add(up);
    g.add(at(sphere(0.05, M.glow('#7cff8a', 3)), 0.25, 0.45, 0.3));
    return at(g, 0, 0, 0, 0, 0.3); }
};

machines.press2 = () => machines.press(true);
const _press = machines.press; machines.press = () => _press(false);
export const chains = { gear: gearChain, crate: crateChain, power: powerChain, toy: toyChain };

// v0.11: each producer grows through four distinct machines (tools/art3d/stages.mjs).
for (const k of ['toolbox', 'lumber', 'charger']) { const st = _stages(() => generators[k]()); for (const lv of [2, 3, 4]) generators[k + lv] = () => st[k + lv](); }

// ---------------------------------------------------------------- v0.8: Workbench, tools, collectible robots
// Workbench: a sturdy table with a vise, a blueprint sheet and a glowing assembly ring.
machines.bench = () => { const top = M.wood(9, '#c98d52', '#7d4a20'); const g = group(
    at(rbox(2.1, 0.22, 1.3, 0.06, top), 0, 1.0),
    ...[[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.5], [0.9, 0.5]].map(([x, z]) => at(rbox(0.16, 0.95, 0.16, 0.04, M.darkSteel()), x, 0.48, z)),
    at(rbox(1.9, 0.1, 1.1, 0.03, M.darkSteel()), 0, 0.3),
    at(rbox(1.0, 0.02, 0.7, 0.01, M.paint('#3d7fe0', 0.7)), -0.3, 1.12, 0.1, 0, 0.12),
    ...[0, 1, 2].map(k => at(rbox(0.7, 0.015, 0.03, 0.005, M.paint('#dfeeff', 0.6)), -0.3, 1.135, -0.12 + k * 0.15, 0, 0.12)),
    at(torus(0.3, 0.05, M.glow('#7ff3ff', 2.2)), 0.55, 1.14, 0.05, PI / 2), at(halo('#7ff3ff', 1.4, 0.5), 0.55, 1.3, 0.1),
    at(rbox(0.35, 0.3, 0.3, 0.05, M.paint('#d6453a')), 0.75, 1.27, -0.4), at(cyl(0.04, 0.04, 0.5, M.steel()), 0.75, 1.32, -0.1, PI / 2),
    at(gear(0.18, 0.14, 8, 0.06, M.brass(), 0.3), -0.75, 1.16, -0.4), at(hex(0.1, 0.07, M.steel(), 0.04), -0.55, 1.15, -0.45));
  return at(g, 0, 0, 0, 0, 0.45); };
// 1.1 repair case: an open toolbox-case with a broken tin robot looking out, a plaster on its head
machines.case = () => { const y = M.paint('#3fa79b', 0.45), w = M.plastic('#f6f2ea'), bl = M.paint('#5b8fd6', 0.4); const g = group(
    at(rbox(1.9, 0.8, 1.3, 0.12, y), 0, 0.42), at(rbox(1.7, 0.1, 1.1, 0.04, M.paint('#20342f', 0.8)), 0, 0.8), at(rbox(1.9, 0.9, 0.2, 0.08, y), 0, 1.15, -0.62, -0.28),
    at(cyl(0.3, 0.3, 0.05, w), 0, 0.42, 0.66, PI / 2), at(gear(0.2, 0.15, 8, 0.05, M.brass(), 0.3), 0, 0.42, 0.7, PI / 2),
    at(group(at(rbox(0.8, 0.66, 0.62, 0.14, bl), 0, 0), at(sphere(0.12, M.paint('#20242a', 0.3)), -0.19, 0.04, 0.3), at(sphere(0.12, M.glow('#ffd34d', 1.6)), 0.19, 0.04, 0.3), at(rbox(0.4, 0.14, 0.03, 0.03, M.plastic('#f3c9a0')), 0.18, 0.24, 0.31, 0, 0, -0.5), at(cyl(0.03, 0.03, 0.3, M.steel()), -0.1, 0.45, 0, 0, 0, 0.5), at(sphere(0.07, M.glow('#ff6b4a', 2)), -0.18, 0.59)), 0, 1.12, 0.05, -0.12, 0.1, 0.16),
    at(gear(0.16, 0.12, 8, 0.06, M.brass(), 0.3), 0.68, 0.9, 0.3), at(hex(0.12, 0.08, M.steel(), 0.05), -0.66, 0.88, 0.32));
  return at(g, 0, 0, 0, 0, -0.35); };
// Wild Wrench: chrome wrench with a rainbow grip and a spark.
machines.wrench = () => { const c = M.chrome(); const head = new THREE.Shape(); head.absarc(0, 0, 0.42, 0.55, PI * 2 - 0.55, false); head.lineTo(0.2, -0.16); head.lineTo(0.2, 0.16); head.closePath();
  const hg = new THREE.ExtrudeGeometry(head, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }); hg.translate(0, 0, -0.07);
  const g = group(at(sh(new THREE.Mesh(hg, c)), 0, 0, 0), at(rbox(1.5, 0.3, 0.2, 0.08, c), -0.95, 0, 0),
    ...['#e8443a', '#f7c531', '#4cbf5a', '#3d7fe0', '#c58bff'].map((col, k) => at(rbox(0.2, 0.4, 0.3, 0.08, M.plastic(col)), -0.55 - k * 0.22, 0, 0)),
    at(halo('#fff3a0', 1.5, 0.7), 0.1, 0, 0.2), at(sphere(0.07, M.glow('#fff3a0', 3)), 0.05, 0.42, 0.1));
  return at(group(at(g, 0, 0, 0, 0.35, 0.2, 0.75)), 0, 0, 0, 0, 0, 0, 1.3); };
// Surprise Capsule: a toy-machine capsule, half clear, parts visible inside.
machines.capsule = () => { const g = group(
    at(sphere(0.75, M.plastic('#e8443a'), 48), 0, 0.75), at(torus(0.75, 0.06, M.plastic('#fff4d6')), 0, 0.75, 0, PI / 2));
  g.children[0].geometry = new THREE.SphereGeometry(0.75, 48, 24, 0, PI * 2, PI / 2, PI / 2); g.children[0].geometry.translate(0, 0, 0);
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.75, 48, 24, 0, PI * 2, 0, PI / 2), M.glass('#d8f4ff')), 0, 0.75));
  g.add(at(hex(0.2, 0.12, M.steel(), 0.07), -0.2, 0.95, 0.1, 0.4), at(rbox(0.36, 0.1, 0.14, 0.03, M.wood(3)), 0.2, 0.92, -0.1, 0, 0.6), at(sphere(0.12, M.glow('#7ff3ff', 2)), 0.05, 1.05, 0.25));
  g.add(at(cyl(0.55, 0.62, 0.12, M.darkSteel()), 0, 0.06));
  return g; };

const eyes = (x, y, z, col = '#7ff3ff', r = 0.09, gap = 0.17) => [-1, 1].map(s => at(sphere(r, M.glow(col, 3)), x + s * gap, y, z));
export const robots = {
  // 1.1: the Pup asleep: curled down on the bench, eyes dark, a gear-shaped gap in its side
  pupsleep: () => { const b = M.brass(), red = M.plastic('#d8483e'), dk = M.paint('#20242a', 0.5); const g = group(
      at(rbox(1.3, 0.62, 0.74, 0.2, red), 0, 0.42), at(rbox(1.34, 0.1, 0.78, 0.04, M.gold()), 0, 0.64),
      at(group(at(rbox(0.7, 0.56, 0.62, 0.18, b), 0, 0), at(rbox(0.36, 0.26, 0.42, 0.1, b), 0.42, -0.1), at(sphere(0.07, dk), 0.61, -0.04, 0),
        ...[-1, 1].map(s => at(rbox(0.05, 0.035, 0.16, 0.015, dk), 0.35, 0.09, s * 0.2)), ...[-1, 1].map(s => at(rbox(0.12, 0.36, 0.26, 0.05, M.darkSteel()), -0.18, 0.2, s * 0.36, s * 0.9, 0, 0.5))), 0.98, 0.3, 0.12, 0, -0.25, -0.12),
      ...[-0.42, 0.42].map(x => at(cyl(0.1, 0.1, 0.5, M.steel()), x, 0.11, 0.5, 0, 0, PI / 2)), ...[-0.42, 0.42].map(x => at(sphere(0.12, M.darkSteel()), x + 0.26, 0.11, 0.5)),
      at(cyl(0.27, 0.27, 0.05, dk), -0.12, 0.42, 0.38, PI / 2), at(torus(0.28, 0.035, M.gold()), -0.12, 0.42, 0.4),
      at(windKey(0.95), -0.1, 0.86, -0.05, 0, 0, PI / 2 + 0.35),
      ...Array.from({ length: 5 }, (_, k) => at(torus(0.09, 0.03, M.steel()), -0.72 - k * 0.07, 0.45 - k * 0.05, 0, 0, PI / 2)));
    return at(g, 0, 0, 0, 0, -0.35); },
  // a wind-up mouse: grey tin, pink ears, a key and a wire tail
  mouse: () => { const t = M.plastic('#9fb0bd'), pk = M.plastic('#ff9ab8'); const body = sphere(0.6, t, 40); body.scale.set(1.35, 0.9, 0.95); const g = group(at(body, 0, 0.55),
      ...[-1, 1].map(s => at(cyl(0.27, 0.27, 0.07, t), 0.42, 1.08, s * 0.34, PI / 2, 0, 0)), ...[-1, 1].map(s => at(cyl(0.18, 0.18, 0.09, pk), 0.43, 1.08, s * 0.35, PI / 2)),
      at(sphere(0.1, pk), 0.86, 0.55), ...[-1, 1].map(s => at(sphere(0.075, M.paint('#20242a', 0.2)), 0.66, 0.75, s * 0.24)),
      ...[[-0.4, 1], [-0.4, -1], [0.4, 1], [0.4, -1]].map(([x, s]) => at(cyl(0.16, 0.16, 0.1, M.rubber()), x, 0.16, s * 0.4, PI / 2)),
      at(windKey(1), -0.15, 1.05, 0, 0, 0, PI / 2), at(torus(0.45, 0.035, M.steel(), PI * 0.9), -1.05, 0.42, 0, 0, 0, PI * 0.95));
    return at(g, 0, 0, 0, 0, -0.5); },
  // Clockwork Pup: brass dog with a wind-up key and a spring tail
  pup: () => { const b = M.brass(), red = M.plastic('#e8443a'); const g = group(
      at(rbox(1.3, 0.62, 0.7, 0.2, red), 0, 0.75), at(rbox(0.7, 0.6, 0.62, 0.18, b), 0.75, 1.2), at(rbox(0.36, 0.26, 0.42, 0.1, b), 1.18, 1.08),
      at(sphere(0.07, M.paint('#20242a', 0.2)), 1.37, 1.13, 0), ...[-1, 1].map(s => at(sphere(0.07, M.glow('#7ff3ff', 3)), 0.98, 1.33, s * 0.2)),
      ...[-1, 1].map(s => at(rbox(0.12, 0.42, 0.26, 0.05, M.darkSteel()), 0.62, 1.48, s * 0.28, s * 0.25, 0, 0.3)),
      ...[[-0.45, -0.25], [-0.45, 0.25], [0.45, -0.25], [0.45, 0.25]].map(([x, z]) => at(cyl(0.11, 0.11, 0.48, M.steel()), x, 0.26, z)),
      ...[[-0.45, -0.25], [-0.45, 0.25], [0.45, -0.25], [0.45, 0.25]].map(([x, z]) => at(sphere(0.13, M.darkSteel()), x, 0.05, z)),
      at(rbox(1.34, 0.1, 0.74, 0.04, M.gold()), 0, 0.98), at(windKey(1.1), 0, 1.25, 0, 0, 0, PI / 2),
      ...Array.from({ length: 5 }, (_, k) => at(torus(0.09, 0.03, M.steel()), -0.72 - k * 0.06, 0.95 + k * 0.09, 0, 0, PI / 2)));
    return at(g, 0, 0, 0, 0, -0.55); },
  // Sorter Bot: teal body, funnel head, two arms holding bins
  sorter: () => { const t = M.plastic('#2bb3a3'); const fun = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.22, 0.5, 32, 1, true), M.chrome()); fun.material.side = THREE.DoubleSide; sh(fun);
    const g = group(at(rbox(1.1, 1.1, 0.8, 0.2, t), 0, 0.95), at(rbox(0.8, 0.45, 0.06, 0.08, M.paint('#20242a', 0.3)), 0, 1.05, 0.41), ...eyes(0, 1.05, 0.45, '#9dff7a', 0.08, 0.2),
      at(fun, 0, 1.78), at(torus(0.55, 0.05, M.gold()), 0, 2.03, 0, PI / 2), at(hex(0.12, 0.08, M.steel(), 0.05), 0.1, 1.85, 0.05), at(rbox(0.25, 0.06, 0.1, 0.02, M.wood(3)), -0.15, 1.9, 0, 0, 0.5),
      at(cyl(0.45, 0.5, 0.2, M.darkSteel()), 0, 0.3), ...[-1, 1].map(s => at(group(at(cyl(0.22, 0.22, 0.14, M.rubber()), 0, 0, 0, PI / 2), at(cyl(0.1, 0.1, 0.16, M.chrome()), 0, 0, 0, PI / 2)), 0, 0.22, s * 0.48, PI / 2)),
      ...[-1, 1].map(s => at(rbox(0.16, 0.6, 0.16, 0.06, M.steel()), s * 0.68, 1.0, 0.1, 0.5, 0, s * 0.3)),
      ...[-1, 1].map((s, k) => at(rbox(0.42, 0.3, 0.36, 0.05, M.plastic(k ? '#f7c531' : '#e8443a')), s * 0.88, 0.75, 0.35)));
    return at(g, 0, 0, 0, 0, -0.3); },
  // Crane Bot: yellow tracked base, boom and a hook carrying a crate
  crane: () => { const y = M.paint('#f2b330', 0.35); const g = group(
      ...[-1, 1].map(s => at(rbox(1.5, 0.36, 0.34, 0.16, M.rubber()), 0, 0.18, s * 0.42)), at(rbox(1.1, 0.4, 0.7, 0.1, y), 0, 0.55),
      at(rbox(0.7, 0.7, 0.66, 0.12, y), -0.15, 1.05), at(rbox(0.5, 0.36, 0.05, 0.06, M.glass('#bfe9ff')), -0.1, 1.15, 0.34), ...eyes(-0.1, 1.15, 0.38, '#7ff3ff', 0.07, 0.12),
      at(rbox(0.16, 1.6, 0.16, 0.05, y), 0.45, 1.6, 0, 0, 0, -0.55), at(rbox(0.12, 0.12, 0.12, 0.03, M.darkSteel()), 0.88, 2.25),
      at(cyl(0.015, 0.015, 0.7, M.darkSteel()), 0.9, 1.88), at(torus(0.09, 0.03, M.steel(), PI * 1.4), 0.9, 1.48, 0, 0, 0, 2.2),
      at(crateBox(0.45), 0.9, 1.0, 0, 0, 0.3), at(sphere(0.07, M.glow('#ff6b4a', 3)), -0.15, 1.48));
    return at(g, 0, 0, 0, 0, -0.4); },
  // Courier Bot: red and white with a propeller cap, carrying a parcel
  courier: () => { const r = M.plastic('#e8443a'), w = M.plastic('#f6f2ea'); const blades = group(...[0, 1, 2].map(k => at(rbox(0.9, 0.04, 0.16, 0.02, M.plastic(['#f7c531', '#3d7fe0', '#4cbf5a'][k])), 0, 0, 0, 0, k * PI / 1.5)));
    const g = group(at(cyl(0.5, 0.45, 0.85, w), 0, 0.75), at(cyl(0.51, 0.51, 0.18, r), 0, 0.75), at(sphere(0.45, r), 0, 1.4), at(rbox(0.6, 0.22, 0.1, 0.08, M.paint('#20242a', 0.3)), 0, 1.42, 0.38), ...eyes(0, 1.42, 0.44, '#7ff3ff', 0.07, 0.15),
      at(cyl(0.04, 0.04, 0.3, M.steel()), 0, 1.95), at(blades, 0, 2.1), at(sphere(0.07, M.gold()), 0, 2.13),
      at(cyl(0.3, 0.38, 0.22, M.darkSteel()), 0, 0.15), at(rbox(0.7, 0.5, 0.5, 0.06, M.tex(noiseTex('#c99a5f', 14, 4), 0.8)), 0, 0.85, 0.62), at(rbox(0.72, 0.08, 0.52, 0.02, M.plastic('#e8443a')), 0, 0.9, 0.62),
      ...[-1, 1].map(s => at(rbox(0.14, 0.5, 0.14, 0.05, w), s * 0.42, 0.95, 0.4, 1.1, 0, 0)));
    return at(g, 0, 0, 0, 0, -0.35); },
  // Lucky Bot: round green bot with a clover antenna and a coin belly
  lucky: () => { const gr = M.plastic('#4cbf5a'); const g = group(at(sphere(0.72, gr), 0, 0.85), at(cyl(0.34, 0.34, 0.08, M.gold()), 0, 0.75, 0.66, PI / 2), at(torus(0.34, 0.04, M.brass()), 0, 0.75, 0.68),
      at(rbox(0.7, 0.24, 0.1, 0.08, M.paint('#20242a', 0.3)), 0, 1.15, 0.6, -0.2), ...eyes(0, 1.17, 0.66, '#fff3a0', 0.07, 0.16),
      at(cyl(0.03, 0.03, 0.4, M.steel()), 0, 1.72), ...[0, 1, 2, 3].map(k => at(sphere(0.12, M.glow('#7cff8a', 1.2)), Math.cos(k * PI / 2) * 0.12, 1.98 + Math.sin(k * PI / 2) * 0.12, 0)),
      ...[-1, 1].map(s => at(sphere(0.2, M.gold()), s * 0.75, 0.75, 0)), ...[-1, 1].map(s => at(rbox(0.3, 0.2, 0.42, 0.08, M.darkSteel()), s * 0.3, 0.12, 0.05)),
      at(halo('#ffd34d', 2.4, 0.3), 0, 0.9, 0.4));
    return at(g, 0, 0, 0, 0, -0.25); },
  // Titan Mech: big blue mech with orange shoulders and a glowing core
  titan: () => { const bl = M.paint('#2f6fc9', 0.35), or = M.paint('#f28a2e', 0.35); const g = group(
      ...[-1, 1].map(s => at(rbox(0.42, 0.9, 0.5, 0.1, M.darkSteel()), s * 0.38, 0.45, 0)), ...[-1, 1].map(s => at(rbox(0.55, 0.2, 0.7, 0.06, M.rubber()), s * 0.38, 0.1, 0.06)),
      at(rbox(1.4, 1.0, 0.9, 0.18, bl), 0, 1.4), at(cyl(0.22, 0.22, 0.06, M.glow('#7ff3ff', 3)), 0, 1.45, 0.46, PI / 2), at(halo('#7ff3ff', 1.6, 0.6), 0, 1.45, 0.6),
      ...[-1, 1].map(s => at(rbox(0.6, 0.38, 0.8, 0.14, or), s * 0.92, 1.85, 0)), ...[-1, 1].map(s => at(rbox(0.32, 0.9, 0.32, 0.1, bl), s * 0.95, 1.25, 0.05)),
      ...[-1, 1].map(s => at(rbox(0.4, 0.32, 0.4, 0.1, M.darkSteel()), s * 0.95, 0.72, 0.05)),
      at(rbox(0.66, 0.5, 0.6, 0.12, bl), 0, 2.15), at(rbox(0.52, 0.18, 0.06, 0.06, M.glow('#ffd34d', 2.4)), 0, 2.18, 0.31), at(cyl(0.03, 0.03, 0.35, M.steel()), 0.2, 2.55), at(sphere(0.06, M.glow('#ff6b4a', 3)), 0.2, 2.73));
    return at(g, 0, 0, 0, 0, -0.3); }
};
