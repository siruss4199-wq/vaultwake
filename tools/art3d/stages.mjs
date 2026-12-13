// v0.11 producer stages: every producer grows into a different machine, so an
// upgrade reads as a new object on the board, not a badge. Same kit and lighting
// as the items. Level 1 is the original prop; 2 = bigger batch, 3 = specialty,
// 4 = the trade (Machine Shop).
import { THREE, M, rbox, box, cyl, sphere, torus, cone, gear, hex, group, at, sh, woodTex, stripeTex, halo } from './kit.mjs';

const PI = Math.PI;
const RED = () => M.paint('#c8473b', 0.45), CAST = () => M.paint('#4f5d5a', 0.55), CREAM = () => M.paint('#efe2c6', 0.6);
const tube = (pts, r, mat, seg = 30) => sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 10), mat));
const rivets = (pts, r = 0.045) => pts.map(p => at(sphere(r, M.steel(), 12), ...p));
const caster = (x, z) => group(at(rbox(0.16, 0.08, 0.16, 0.03, M.darkSteel()), x, 0.26, z), at(cyl(0.12, 0.12, 0.08, M.rubber(), 20), x, 0.12, z, PI / 2), at(cyl(0.05, 0.05, 0.1, M.steel(), 12), x, 0.12, z, PI / 2));
const lamp = (col, x, y, z, r = 0.07) => group(at(cyl(r * 1.4, r * 1.4, 0.05, M.darkSteel(), 16), x, y - 0.03, z), at(sphere(r, M.glow(col, 3), 16), x, y + 0.02, z));
const handwheel = (r, mat = M.brass()) => { const g = group(at(torus(r, r * 0.12, mat), 0, 0, 0)); for (let i = 0; i < 3; i++) g.add(at(rbox(r * 1.9, r * 0.14, r * 0.14, r * 0.05, mat), 0, 0, 0, 0, 0, i * PI / 3)); g.add(at(cyl(r * 0.25, r * 0.25, r * 0.4, mat, 16), 0, 0, 0, PI / 2)); return g; };
const logM = () => M.tex(woodTex('#8a5a2b', '#4d2f12', 21, true), 0.9);
const log = (len, r) => group(at(cyl(r, r, len, logM(), 28), 0, 0, 0, 0, 0, PI / 2), ...[-1, 1].map(s => at(cyl(r * 0.97, r * 0.97, 0.02, M.paint('#e2b67a', 0.8), 28), s * len / 2, 0, 0, 0, 0, PI / 2)), ...[-1, 1].map(s => at(torus(r * 0.55, 0.012, M.paint('#b98a52', 0.8)), s * (len / 2 + 0.012), 0, 0, 0, PI / 2)));
const crateMini = (s) => { const w = M.wood(11, '#c98d52', '#7d4a20'), g = group(at(rbox(s, s * 0.86, s, s * 0.05, M.wood(4, '#b47a42', '#6a3d18')), 0, s * 0.43)); for (const z of [-1, 1]) for (const y of [0.15, 0.71]) g.add(at(rbox(s * 1.02, s * 0.13, 0.05, 0.02, w), 0, y * s, z * s * 0.51)); for (const x of [-1, 1]) for (const y of [0.15, 0.71]) g.add(at(rbox(0.05, s * 0.13, s * 1.02, 0.02, w), x * s * 0.51, y * s, 0)); return g; };
const sawBlade = (r, mat = M.chrome()) => { const s = new THREE.Shape(), n = 28; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = (i + 0.6) / n * PI * 2; const p = [[Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9], [Math.cos(b) * r, Math.sin(b) * r]]; p.forEach(([x, y], k) => (i === 0 && k === 0 ? s.moveTo(x, y) : s.lineTo(x, y))); } s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, r * 0.16, 0, PI * 2, true); s.holes.push(h); const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -0.02); return sh(new THREE.Mesh(g, mat)); };
const bricks = () => M.brick();

export function stages(base) {
  return {
    // ---------------------------------------------------------------- TOOLBOX line (metal)
    // 2 Tool Cart: the toolbox rides a two-shelf workshop cart with a nut hopper
    toolbox2: () => at(group(
      at(rbox(2.1, 0.1, 1.2, 0.04, M.darkSteel()), 0, 0.42), at(rbox(2.1, 0.1, 1.2, 0.04, M.darkSteel()), 0, 1.02),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => at(rbox(0.08, 0.72, 0.08, 0.02, RED()), x * 0.98, 0.7, z * 0.54)),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => caster(x * 0.9, z * 0.46)),
      at(rbox(1.0, 0.12, 0.06, 0.04, M.chrome()), 1.2, 1.02, 0, 0, 0, PI / 2), // push handle
      // lower shelf: a drawer of nuts
      at(rbox(1.5, 0.32, 0.9, 0.06, RED()), -0.15, 0.62), at(rbox(0.5, 0.06, 0.05, 0.03, M.chrome()), -0.15, 0.64, 0.46),
      // the toolbox on top, lid open with spanners
      at(base(), -0.25, 1.07, 0, 0, 0, 0, 0.78),
      // nut hopper: a steel funnel full of hex nuts
      at(cone(0.42, 0.55, M.darkSteel(), 24), 0.68, 1.42, -0.1, PI), at(cyl(0.42, 0.42, 0.06, M.steel(), 24), 0.68, 1.7, -0.1),
      ...[[0.55, 1.72, -0.05], [0.78, 1.74, -0.15], [0.66, 1.79, 0.05], [0.84, 1.71, 0.05]].map(p => at(hex(0.11, 0.08, M.steel(), 0.05), ...p, 0.3, 0.5))), 0, 0, 0, 0, 0.4),
    // 3 Precision Lathe: long cast bed, red headstock, chuck holding a bolt, handwheels, green lamp
    toolbox3: () => at(group(
      at(rbox(2.8, 0.24, 0.9, 0.06, CAST()), 0, 0.62), ...[-1.1, 1.1].map(x => at(rbox(0.5, 0.5, 0.8, 0.06, CAST()), x, 0.25)),
      at(rbox(2.6, 0.06, 0.16, 0.02, M.steel()), 0.1, 0.77, -0.18), at(rbox(2.6, 0.06, 0.16, 0.02, M.steel()), 0.1, 0.77, 0.18),
      at(rbox(0.85, 0.75, 0.85, 0.1, RED()), -0.95, 1.12), at(rbox(0.88, 0.08, 0.88, 0.03, M.darkSteel()), -0.95, 1.5),
      at(cyl(0.34, 0.34, 0.24, M.steel(), 32), -0.42, 1.12, 0, 0, 0, PI / 2), ...[0, 1, 2].map(i => at(rbox(0.1, 0.2, 0.08, 0.02, M.darkSteel()), -0.32, 1.12 + Math.cos(i * 2.1) * 0.26, Math.sin(i * 2.1) * 0.26)),
      at(cyl(0.11, 0.11, 0.9, M.chrome(), 24), 0.1, 1.12, 0, 0, 0, PI / 2), at(hex(0.17, 0.14, M.chrome()), 0.58, 1.12, 0, 0, 0, PI / 2),
      at(rbox(0.5, 0.42, 0.55, 0.06, RED()), 1.02, 1.0), at(cyl(0.07, 0.07, 0.3, M.steel(), 16), 0.72, 1.12, 0, 0, 0, PI / 2),
      at(rbox(0.42, 0.16, 0.42, 0.04, CAST()), 0.3, 0.88), at(rbox(0.16, 0.12, 0.28, 0.03, M.darkSteel()), 0.3, 1.02, 0.12),
      at(handwheel(0.17), 0.3, 0.92, 0.42), at(handwheel(0.15), 1.32, 1.0, 0, 0, PI / 2), at(handwheel(0.15), -0.95, 1.05, 0.45),
      lamp('#7cff8a', -1.2, 1.56, 0.25), at(rbox(0.36, 0.22, 0.04, 0.03, CREAM()), -0.95, 1.18, 0.43),
      ...[0.2, 0.32, 0.44].map((x, i) => at(rbox(0.06, 0.02, 0.02, 0.01, M.darkSteel()), -1.08 + i * 0.12, 1.18, 0.46))), 0, 0, 0, 0, 0.45),
    // 4 Tool Forge: brick forge with a glowing mouth and chimney, anvil, the lathe's red housing, a fresh wrench
    toolbox4: () => at(group(
      at(rbox(2.9, 0.18, 1.5, 0.05, M.darkSteel()), 0, 0.09), ...rivets([[-1.35, 0.19, 0.66], [1.35, 0.19, 0.66], [-1.35, 0.19, -0.66], [1.35, 0.19, -0.66]]),
      at(rbox(1.15, 1.1, 1.1, 0.08, bricks()), -0.78, 0.73), at(rbox(1.25, 0.1, 1.2, 0.04, M.darkSteel()), -0.78, 1.32),
      at(rbox(0.6, 0.42, 0.06, 0.1, M.glow('#ff8a2a', 2.2)), -0.78, 0.7, 0.56), at(halo('#ff9a3c', 1.6, 0.6), -0.78, 0.75, 0.9),
      at(cyl(0.18, 0.22, 1.25, M.darkSteel(), 24), -1.05, 1.95, -0.25), at(cyl(0.24, 0.24, 0.1, M.darkSteel(), 24), -1.05, 2.6, -0.25),
      at(sphere(0.2, M.paint('#c9c2b6', 0.9), 16), -1.0, 2.85, -0.25), at(sphere(0.15, M.paint('#dcd6cc', 0.9), 16), -0.85, 3.05, -0.3),
      // anvil
      at(rbox(0.32, 0.36, 0.3, 0.04, M.darkSteel()), 0.25, 0.36, 0.35), at(rbox(0.72, 0.16, 0.3, 0.05, M.darkSteel()), 0.25, 0.6, 0.35), at(cone(0.12, 0.3, M.darkSteel(), 16), 0.72, 0.6, 0.35, 0, 0, -PI / 2),
      at(rbox(0.06, 0.05, 0.5, 0.02, M.paint('#ffb347', 0.4)), 0.2, 0.7, 0.35, 0, 0.6), // glowing hot bar
      // red machine housing with a press head
      at(rbox(1.0, 1.2, 1.0, 0.1, RED()), 0.88, 0.78, -0.25), at(rbox(1.04, 0.1, 1.04, 0.03, M.darkSteel()), 0.88, 1.4, -0.25),
      at(cyl(0.12, 0.12, 0.5, M.chrome(), 16), 0.88, 1.65, -0.25), at(rbox(0.5, 0.16, 0.5, 0.04, M.darkSteel()), 0.88, 1.92, -0.25),
      at(handwheel(0.2), 0.88, 0.95, 0.27), lamp('#7cff8a', 1.22, 1.48, 0.1), lamp('#ffcf4d', 0.98, 1.48, 0.1),
      at(stripeBand(), 0.88, 0.32, 0.26),
      // the forged Wild Wrench on the anvil
      at(group(at(rbox(0.72, 0.07, 0.12, 0.03, M.paint('#e2a93a', 0.3)), 0, 0, 0), at(torus(0.12, 0.04, M.paint('#e2a93a', 0.3), PI * 1.5), 0.42, 0, 0, PI / 2, 0, PI * 0.25)), 0.2, 0.75, 0.33, 0, -0.5)), 0, 0, 0, 0, 0.4),

    // ---------------------------------------------------------------- SAWMILL line (wood)
    // 2 Log Rack: an A-frame rack of logs with chocks, a bow saw hanging off it
    lumber2: () => { const w = M.wood(13, '#b77a40', '#6a3d18'); const g = group();
      for (const x of [-0.9, 0.9]) { g.add(at(rbox(0.12, 1.2, 0.12, 0.03, w), x, 0.58, 0.38, -0.35)); g.add(at(rbox(0.12, 1.2, 0.12, 0.03, w), x, 0.58, -0.38, 0.35)); g.add(at(rbox(0.1, 0.1, 0.9, 0.03, w), x, 0.25, 0)); }
      g.add(at(rbox(2.2, 0.12, 0.16, 0.03, w), 0, 1.12, 0));
      [[0, 0.52, 0.2], [0, 0.52, -0.2], [0, 0.85, 0]].forEach(([x, y, z], i) => g.add(at(log(2.3 - i * 0.15, 0.2), x, y, z)));
      g.add(at(log(2.1, 0.22), 0.1, 1.38, 0.05));
      g.add(at(rbox(0.16, 0.12, 0.6, 0.04, M.paint('#c8473b', 0.5)), -1.12, 0.36, 0));
      // bow saw
      const saw = group(tube([[-0.45, 0, 0], [-0.3, 0.32, 0], [0.3, 0.32, 0], [0.45, 0, 0]], 0.03, M.paint('#c8473b', 0.4)), at(rbox(0.92, 0.06, 0.012, 0.005, M.chrome()), 0, 0, 0));
      g.add(at(saw, 1.02, 0.75, 0.3, 0, PI / 2, -0.2));
      return at(g, 0, 0, 0, 0, 0.5); },
    // 3 Crate Saw: a green saw table, big blade, a log going in and a crate coming out
    lumber3: () => { const gr = M.paint('#3f7a58', 0.45); return at(group(
      at(rbox(2.4, 0.16, 1.2, 0.05, M.wood(9, '#c98d52', '#7d4a20')), 0, 0.95), at(rbox(2.2, 0.7, 1.0, 0.08, gr), 0, 0.52),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => at(rbox(0.12, 0.2, 0.12, 0.03, M.darkSteel()), x * 1.0, 0.1, z * 0.42)),
      at(sawBlade(0.6), -0.05, 1.18, 0.08), at(cyl(0.1, 0.1, 0.1, M.darkSteel(), 16), -0.05, 1.18, 0.12, PI / 2), at(rbox(0.75, 0.05, 0.3, 0.02, M.paint('#f2c230', 0.45)), -0.05, 1.84, -0.12), at(rbox(0.05, 0.75, 0.05, 0.02, M.darkSteel()), -0.42, 1.45, -0.22),
      at(log(0.9, 0.17), -0.8, 1.2, 0), at(crateMini(0.46), 0.82, 1.03, 0, 0, 0.3),
      at(rbox(0.5, 0.34, 0.06, 0.05, M.paint('#20242a', 0.4)), 0.65, 0.58, 0.53), lamp('#7cff8a', 0.5, 0.62, 0.58, 0.05), lamp('#ff6b4a', 0.75, 0.62, 0.58, 0.05),
      at(tube([[0.9, 0.3, -0.5], [1.4, 0.2, -0.2], [1.3, 0.05, 0.4]], 0.04, M.rubber()), 0, 0, 0),
      at(group(...[0, 1, 2].map(i => at(rbox(0.9, 0.04, 0.2, 0.02, M.wood(i, '#e0ab70', '#8a5527')), 0, i * 0.045, 0))), 0.4, 0.06, 0.75, 0, 0.2)), 0, 0, 0, 0, 0.45); },
    // 4 Crate Packer: a timber shed with a tin roof, saw inside, a conveyor carrying a sealed crate out
    lumber4: () => { const w = M.wood(13, '#b77a40', '#6a3d18'), gr = M.paint('#3f7a58', 0.45); const roof = M.paint('#8c4a32', 0.6); return at(group(
      at(rbox(3.0, 0.16, 1.6, 0.05, M.darkSteel()), 0, 0.08),
      at(rbox(1.5, 1.25, 1.3, 0.04, M.wood(5, '#c48a4e', '#7d4a20')), -0.65, 0.78, -0.05),
      ...[-1.38, 0.08].map(x => at(rbox(0.1, 1.3, 0.1, 0.02, w), x, 0.8, 0.62)),
      at(rbox(1.0, 0.7, 0.04, 0.03, M.paint('#20242a', 0.5)), -0.65, 0.6, 0.61), at(sawBlade(0.32), -0.65, 0.62, 0.66),
      ...[-1, 1].map(s => at(rbox(1.75, 0.07, 0.95, 0.02, roof), -0.65, 1.62, s * 0.38, s * 0.42)), at(rbox(1.8, 0.08, 0.1, 0.03, M.darkSteel()), -0.65, 1.82, 0),
      ...[0, 1, 2, 3].map(i => at(rbox(0.03, 0.08, 0.96, 0.01, M.paint('#6d3826', 0.6)), -1.35 + i * 0.47, 1.66, 0.38, 0.42)),
      at(cyl(0.1, 0.1, 0.6, M.darkSteel(), 16), -0.25, 2.0, -0.3), at(sphere(0.14, M.paint('#d8d2c8', 0.9), 16), -0.2, 2.38, -0.3),
      // conveyor out of the shed
      at(rbox(1.6, 0.12, 0.6, 0.05, M.rubber()), 0.75, 0.52, 0.25), at(rbox(1.66, 0.06, 0.66, 0.02, gr), 0.75, 0.44, 0.25),
      ...[0.05, 0.5, 0.95, 1.4].map(x => at(cyl(0.07, 0.07, 0.66, M.steel(), 16), x, 0.45, 0.25, PI / 2)),
      ...[0.1, 1.4].map(x => at(rbox(0.1, 0.4, 0.5, 0.02, M.darkSteel()), x, 0.22, 0.25)),
      at(crateMini(0.52), 0.95, 0.58, 0.25, 0, 0.15), at(rbox(0.55, 0.08, 0.08, 0.02, M.paint('#f2c230', 0.4)), 0.95, 0.84, 0.52, 0, 0.15),
      at(rbox(0.36, 0.06, 0.38, 0.02, M.paint('#e7d9b5', 0.7)), 0.95, 1.12, 0.25, 0, 0.15),
      lamp('#7cff8a', 0.15, 1.36, 0.6, 0.06)), 0, 0, 0, 0, 0.42); },

    // ---------------------------------------------------------------- CHARGER line (power)
    // 2 Capacitor: the charger with two big capacitor drums wired in
    charger2: () => at(group(
      at(rbox(2.3, 0.14, 1.2, 0.05, M.darkSteel()), 0, 0.07),
      at(base(), -0.35, 0.12, 0, 0, 0, 0, 0.82),
      ...[[0.65, 0.3], [0.95, -0.3]].map(([x, z]) => group(at(cyl(0.3, 0.3, 1.1, M.paint('#3567a8', 0.35), 32), x, 0.7, z), at(cyl(0.31, 0.31, 0.06, M.steel(), 32), x, 1.27, z), at(cyl(0.31, 0.31, 0.06, M.steel(), 32), x, 0.17, z), at(rbox(0.1, 0.7, 0.01, 0.01, M.paint('#e8e2d2', 0.6)), x, 0.75, z + 0.3), at(cyl(0.06, 0.06, 0.14, M.copper(), 12), x - 0.1, 1.36, z), at(cyl(0.06, 0.06, 0.14, M.copper(), 12), x + 0.1, 1.36, z))),
      tube([[0.55, 1.42, 0.3], [0.2, 1.75, 0.2], [-0.2, 1.62, 0.1]], 0.035, M.paint('#c8473b', 0.5)), tube([[1.05, 1.42, -0.3], [0.6, 1.9, -0.2], [0.0, 1.66, -0.1]], 0.035, M.rubber())), 0, 0, 0, 0, 0.35),
    // 3 Transformer: a finned steel tank, three ceramic insulators with copper terminals, a dial
    charger3: () => { const tank = M.paint('#6d8a7a', 0.5); const g = group(
      at(rbox(2.2, 0.16, 1.4, 0.05, M.darkSteel()), 0, 0.08),
      at(rbox(1.5, 1.2, 1.0, 0.1, tank), 0, 0.78), at(rbox(1.6, 0.1, 1.1, 0.04, M.darkSteel()), 0, 1.42));
      for (let i = 0; i < 7; i++) { g.add(at(rbox(0.05, 1.0, 0.3, 0.02, tank), -0.6 + i * 0.2, 0.75, 0.62)); g.add(at(rbox(0.05, 1.0, 0.3, 0.02, tank), -0.6 + i * 0.2, 0.75, -0.62)); }
      [-0.45, 0, 0.45].forEach(x => { for (let k = 0; k < 4; k++) g.add(at(cyl(0.16 - k * 0.012, 0.16 - k * 0.012, 0.08, M.paint('#e9dfcc', 0.25), 24), x, 1.53 + k * 0.12, 0)); g.add(at(cyl(0.05, 0.05, 0.22, M.copper(), 12), x, 2.05, 0)); g.add(at(sphere(0.08, M.copper(), 16), x, 2.18, 0)); });
      g.add(at(cyl(0.2, 0.2, 0.05, M.chrome(), 24), 0.45, 0.95, 0.52, PI / 2), at(cyl(0.17, 0.17, 0.02, CREAM(), 24), 0.45, 0.95, 0.55, PI / 2), at(rbox(0.02, 0.14, 0.01, 0.005, M.paint('#c8473b')), 0.47, 0.99, 0.57, 0, 0, -0.6));
      g.add(at(rbox(0.5, 0.3, 0.03, 0.03, M.paint('#f2c230', 0.4)), -0.35, 0.95, 0.52), at(rbox(0.06, 0.22, 0.01, 0.01, M.paint('#20242a')), -0.35, 0.95, 0.54, 0, 0, 0.5));
      g.add(lamp('#7cff8a', 0.85, 1.5, 0.35), at(halo('#9cf0ff', 1.4, 0.35), 0, 2.2, 0.3));
      return at(g, 0, 0, 0, 0, 0.4); },
    // 4 Power Grid: the transformer feeding a small lattice pylon with lit insulators and a crackle
    charger4: () => { const tank = M.paint('#6d8a7a', 0.5), st = M.darkSteel(); const g = group(
      at(rbox(3.0, 0.16, 1.5, 0.05, M.darkSteel()), 0, 0.08), at(stripeBand(2.8), 0, 0.17, 0.72),
      at(rbox(1.2, 1.0, 0.9, 0.1, tank), -0.75, 0.68), at(rbox(1.3, 0.1, 1.0, 0.04, M.darkSteel()), -0.75, 1.22));
      for (let i = 0; i < 5; i++) g.add(at(rbox(0.05, 0.8, 0.26, 0.02, tank), -1.15 + i * 0.2, 0.65, 0.55));
      [-1.05, -0.45].forEach(x => { for (let k = 0; k < 3; k++) g.add(at(cyl(0.13, 0.13, 0.08, M.paint('#e9dfcc', 0.25), 20), x, 1.33 + k * 0.11, 0)); g.add(at(sphere(0.07, M.copper(), 12), x, 1.7, 0)); });
      // lattice pylon
      const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      legs.forEach(([x, z]) => g.add(tube([[0.75 + x * 0.32, 0.16, z * 0.32], [0.75 + x * 0.06, 2.7, z * 0.06]], 0.035, st, 6)));
      for (let k = 0; k < 5; k++) { const y = 0.5 + k * 0.45, w = 0.32 - (y - 0.16) / 2.54 * 0.26; [[-1, -1, 1, 1], [1, -1, -1, 1]].forEach(([a, b, c, d]) => g.add(tube([[0.75 + a * w, y, b * w], [0.75 + c * w, y + 0.42, d * w]], 0.02, st, 4))); }
      g.add(at(rbox(1.2, 0.07, 0.07, 0.02, st), 0.75, 2.2, 0), at(rbox(0.8, 0.07, 0.07, 0.02, st), 0.75, 2.6, 0));
      [[0.2, 2.15], [1.3, 2.15], [0.4, 2.55], [1.1, 2.55]].forEach(([x, y]) => { g.add(at(cyl(0.05, 0.05, 0.12, M.paint('#e9dfcc', 0.25), 12), x, y - 0.06, 0)); g.add(at(sphere(0.06, M.glow('#9cf0ff', 3), 12), x, y - 0.16, 0)); });
      g.add(tube([[-0.45, 1.72, 0], [-0.1, 1.95, 0.05], [0.2, 2.0, 0]], 0.02, M.copper()), tube([[-1.05, 1.72, 0], [-0.4, 2.3, 0.1], [0.4, 2.4, 0]], 0.02, M.copper()));
      g.add(at(halo('#8fe8ff', 2.0, 0.55), 0.75, 2.4, 0.4), at(sphere(0.1, M.glow('#c9f6ff', 4), 12), 0.75, 2.85, 0));
      g.add(lamp('#7cff8a', -0.3, 1.0, 0.47), lamp('#ffcf4d', -0.3, 0.8, 0.47));
      return at(g, 0, 0, 0, 0, 0.4); }
  };
}
function stripeBand(w = 1.0) { return rbox(w, 0.08, 0.04, 0.02, M.tex(stripeTex('#f2c230', '#2a2a2a', 6), 0.5)); }
