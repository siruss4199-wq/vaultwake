// Pocket Foundry art kit: original 3D models rendered to sprites (three.js, PBR).
// Shared materials, procedural textures and geometry helpers.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export { THREE };

// ---------------------------------------------------------------- textures
function canvasTex(w, h, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  return t;
}
function rnd(seed) { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }

export function woodTex(base = '#c98d52', dark = '#8a5527', seed = 7, rot = false) {
  return canvasTex(256, 256, (g, w, h) => {
    const r = rnd(seed);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const y0 = r() * h, amp = 2 + r() * 5, f = 0.01 + r() * 0.03;
      g.strokeStyle = dark; g.globalAlpha = 0.12 + r() * 0.25; g.lineWidth = 0.6 + r() * 2.2;
      g.beginPath();
      for (let x = 0; x <= w; x += 4) { const y = y0 + Math.sin(x * f + i) * amp; rot ? g.lineTo(y, x) : g.lineTo(x, y); }
      g.stroke();
    }
    g.globalAlpha = 0.35;
    for (let k = 0; k < 2; k++) { const x = r() * w, y = r() * h; g.fillStyle = dark; g.beginPath(); g.ellipse(x, y, 7, 3, 0, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  });
}
export function brickTex(base = '#b5533c', mortar = '#e7d7c0', seed = 3) {
  return canvasTex(256, 256, (g, w, h) => {
    const r = rnd(seed);
    g.fillStyle = mortar; g.fillRect(0, 0, w, h);
    const bh = 16, bw = 42;
    for (let y = 0, row = 0; y < h; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < w; x += bw) {
      const l = 0.85 + r() * 0.3; const c = new THREE.Color(base).multiplyScalar(l);
      g.fillStyle = '#' + c.getHexString(); g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
    }
  });
}
export function stripeTex(a = '#f2c230', b = '#222', n = 8) {
  return canvasTex(128, 128, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; for (let i = -n; i < n * 2; i++) { g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n + w / n / 2, 0); g.lineTo(i * w / n + w / n / 2 - w / 2, h); g.lineTo(i * w / n - w / 2, h); g.fill(); } });
}
export function noiseTex(base, var_ = 18, seed = 5) {
  return canvasTex(128, 128, (g, w, h) => {
    const r = rnd(seed); const c = new THREE.Color(base);
    const img = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const d = (r() - 0.5) * var_; img.data[i * 4] = c.r * 255 + d; img.data[i * 4 + 1] = c.g * 255 + d; img.data[i * 4 + 2] = c.b * 255 + d; img.data[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
  }, 2);
}

// ---------------------------------------------------------------- materials
const std = (o) => new THREE.MeshStandardMaterial(o);
export const M = {
  steel: () => std({ color: '#b9c4cc', metalness: 1, roughness: 0.32 }),
  darkSteel: () => std({ color: '#5b6670', metalness: 0.9, roughness: 0.42 }),
  // v0.20: the light painted-steel skid every assembled part stands on (the board frame's steel)
  skid: () => std({ color: '#9aa6a8', metalness: 0.35, roughness: 0.5 }),
  brass: () => std({ color: '#e0a83e', metalness: 1, roughness: 0.28 }),
  copper: () => std({ color: '#d47a45', metalness: 1, roughness: 0.3 }),
  gold: () => std({ color: '#ffd34d', metalness: 1, roughness: 0.18 }),
  chrome: () => std({ color: '#eef3f6', metalness: 1, roughness: 0.12 }),
  paint: (color, rough = 0.42) => std({ color, metalness: 0.05, roughness: rough }),
  plastic: (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
  wood: (seed = 7, base, dark, rot) => std({ map: woodTex(base, dark, seed, rot), roughness: 0.72 }),
  rubber: () => std({ color: '#2b2e33', roughness: 0.85 }),
  glow: (color, i = 2.5) => std({ color, emissive: color, emissiveIntensity: i, roughness: 0.4 }),
  glass: (color = '#cfefff') => new THREE.MeshPhysicalMaterial({ color, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.45, clearcoat: 1 }),
  brick: () => std({ map: brickTex(), roughness: 0.85 }),
  tex: (map, rough = 0.6) => std({ map, roughness: rough })
};

// ---------------------------------------------------------------- geometry
export function rbox(w, h, d, r, mat, seg = 4) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.999), mat); return sh(m); }
export function box(w, h, d, mat) { return sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); }
export function cyl(rt, rb, h, mat, seg = 40) { return sh(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat)); }
export function sphere(r, mat, seg = 32) { return sh(new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), mat)); }
export function torus(r, t, mat, arc = Math.PI * 2) { return sh(new THREE.Mesh(new THREE.TorusGeometry(r, t, 20, 64, arc), mat)); }
export function lathe(pts, mat, seg = 48) { return sh(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat)); }
export function cone(r, h, mat, seg = 32) { return sh(new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat)); }
export function sh(m) { m.castShadow = true; m.receiveShadow = true; return m; }
export function group(...kids) { const g = new THREE.Group(); kids.forEach(k => g.add(k)); return g; }
export function at(o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (s !== 1) o.scale.setScalar(s); return o; }

// Gear: teeth as a polygon, centre hole, bevelled extrusion lying flat (axis = Y).
export function gear(rOut, rIn, teeth, depth, mat, hole = 0.25, spokes = 0) {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts = [[rIn, a], [rOut, a + step * 0.18], [rOut, a + step * 0.48], [rIn, a + step * 0.66]];
    pts.forEach(([r, t], k) => { const x = Math.cos(t) * r, y = Math.sin(t) * r; (i === 0 && k === 0) ? s.moveTo(x, y) : s.lineTo(x, y); });
  }
  s.closePath();
  const hp = new THREE.Path(); hp.absarc(0, 0, rIn * hole, 0, Math.PI * 2, true); s.holes.push(hp);
  if (spokes) for (let i = 0; i < spokes; i++) {
    const a0 = (i / spokes) * Math.PI * 2 + 0.25, a1 = a0 + (Math.PI * 2 / spokes) - 0.5;
    const p = new THREE.Path(); const r0 = rIn * hole * 1.6, r1 = rIn * 0.78;
    p.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0); p.absarc(0, 0, r1, a0, a1, false); p.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0); p.absarc(0, 0, r0, a1, a0, true);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.18, bevelSize: depth * 0.14, bevelSegments: 3, curveSegments: 24 });
  g.translate(0, 0, -depth / 2); g.rotateX(-Math.PI / 2);
  return sh(new THREE.Mesh(g, mat));
}
// Hexagonal prism with a bevel (nuts, bolt heads), axis = Y.
export function hex(r, h, mat, hole = 0) {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  if (hole) { const p = new THREE.Path(); p.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: h * 0.12, bevelSize: r * 0.08, bevelSegments: 3, curveSegments: 24 });
  g.translate(0, 0, -h / 2); g.rotateX(-Math.PI / 2);
  return sh(new THREE.Mesh(g, mat));
}
// Screw thread look: a stack of thin tori.
export function thread(r, len, mat, n = 9) {
  const g = new THREE.Group();
  g.add(cyl(r * 0.86, r * 0.86, len, mat));
  for (let i = 0; i < n; i++) { const t = torus(r * 0.86, r * 0.16, mat); t.rotation.x = Math.PI / 2 + 0.12; t.position.y = -len / 2 + (i + 0.5) * len / n; g.add(t); }
  return g;
}

// Additive glow halo (fakes bloom in a static sprite).
let _halo = null;
export function halo(color, size, opacity = 0.85) {
  if (!_halo) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); _halo = new THREE.CanvasTexture(c); }
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: _halo, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.scale.set(size, size, 1); m.userData.noBounds = true; return m;
}
