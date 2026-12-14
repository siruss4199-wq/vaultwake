// Shared real-time 3D helpers for the prototypes: tweens, easing, particles, model
// normalisation and a live construction site whose building rises as parts arrive.
import * as THREE from 'three';
import { M, box, rbox, cyl, group, at, halo } from '../tools/art3d/kit.mjs';

export const ease = {
  out: k => 1 - (1 - k) ** 3, in: k => k * k * k, inOut: k => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2),
  back: k => { const s = 2.2; return 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2; },
  elastic: k => (k === 0 || k === 1 ? k : 2 ** (-9 * k) * Math.sin((k * 10 - 0.75) * (2 * Math.PI) / 3) + 1)
};
const tweens = [];
export function tween(dur, fn, done, delay = 0) { const t = { t0: performance.now() + delay, dur, fn, done }; tweens.push(t); return new Promise(r => { t.res = r; }); }
export function stepTweens(now) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const t = tweens[i]; if (now < t.t0) continue; const k = Math.min(1, (now - t.t0) / t.dur); t.fn(k);
    if (k >= 1) { tweens.splice(i, 1); t.done?.(); t.res(); }
  }
}
export const wait = ms => tween(ms, () => {});

// fit a model into a w×w footprint and max height h, centred, resting on y=0
export function normalise(obj, w = 0.8, h = 0.9) {
  const g = new THREE.Group(); g.add(obj); obj.updateMatrixWorld(true);
  const bb = new THREE.Box3(); obj.traverse(o => { if (o.isMesh && !o.userData.noBounds) bb.expandByObject(o); });
  const sz = bb.getSize(new THREE.Vector3()); const s = Math.min(w / Math.max(sz.x, sz.z), h / sz.y);
  obj.scale.multiplyScalar(s); obj.position.set(-(bb.min.x + bb.max.x) / 2 * s, -bb.min.y * s, -(bb.min.z + bb.max.z) / 2 * s);
  return g;
}
const cache = {};
export function model(key, make, w, h) { if (!cache[key]) cache[key] = normalise(make(), w, h); const c = cache[key].clone(true); return c; }

// particles: little boxes / sparks with gravity, rendered as instanced meshes
export class Particles {
  constructor(scene, n = 400) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.p = []; this.n = n; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.c = new THREE.Color();
    this.mesh.count = 0;
  }
  burst(pos, { count = 18, colors = ['#ffd34d', '#ffffff', '#ff8a3d'], speed = 3, up = 4, size = 0.08, life = 0.9, grav = 12, spread = 1 } = {}) {
    for (let i = 0; i < count && this.p.length < this.n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8) * spread;
      this.p.push({ x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: up * (0.5 + Math.random()), life, t: 0, size: size * (0.6 + Math.random() * 0.8), rx: Math.random() * 6, ry: Math.random() * 6, col: colors[i % colors.length], grav });
    }
  }
  update(dt) {
    let k = 0;
    for (let i = this.p.length - 1; i >= 0; i--) {
      const p = this.p[i]; p.t += dt; if (p.t > p.life) { this.p.splice(i, 1); continue; }
      p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; }
      p.rx += dt * 8; p.ry += dt * 6;
    }
    for (const p of this.p) {
      const s = p.size * (1 - (p.t / p.life) ** 3);
      this.e.set(p.rx, p.ry, 0); this.q.setFromEuler(this.e); this.m.compose(new THREE.Vector3(p.x, p.y, p.z), this.q, new THREE.Vector3(s, s, s));
      this.mesh.setMatrixAt(k, this.m); this.mesh.setColorAt(k, this.c.set(p.col)); k++;
    }
    this.mesh.count = k; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// soft smoke puffs (sprites) that rise and fade
export class Smoke {
  constructor(scene) { this.scene = scene; this.list = []; this.mat = halo('#ffffff', 1, 0.5).material; }
  puff(pos, { size = 0.5, rise = 0.8, life = 2.4, color = '#f4efe6', opacity = 0.55 } = {}) {
    const s = new THREE.Sprite(this.mat.clone()); s.material.color.set(color); s.material.blending = THREE.NormalBlending; s.material.opacity = opacity;
    s.position.copy(pos); s.scale.setScalar(size * 0.4); this.scene.add(s); this.list.push({ s, t: 0, life, size, rise, o: opacity });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]; p.t += dt; const k = p.t / p.life;
      if (k >= 1) { this.scene.remove(p.s); this.list.splice(i, 1); continue; }
      p.s.position.y += p.rise * dt; p.s.position.x += 0.12 * dt; p.s.scale.setScalar(p.size * (0.4 + k * 1.2)); p.s.material.opacity = p.o * (1 - k);
    }
  }
}

// a flat expanding ring on the floor (impact shockwave)
export function ring(scene, pos, { color = '#fff1b0', r0 = 0.2, r1 = 1.0, dur = 420, opacity = 0.9 } = {}) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.copy(pos); m.position.y += 0.03; scene.add(m);
  return tween(dur, k => { const r = r0 + (r1 - r0) * ease.out(k); m.scale.setScalar(r); m.material.opacity = opacity * (1 - k); }, () => { scene.remove(m); m.geometry.dispose(); });
}

// A construction site: dirt plot, scaffolding and a crane around a building that is
// revealed from the ground up by a clipping plane (progress 0..1).
export function site(building, { w = 2.6, d = 2.0 } = {}) {
  const root = new THREE.Group();
  const plotM = M.paint('#b79c76', 0.95);
  const plot = at(rbox(w + 0.5, 0.06, d + 0.5, 0.03, plotM), 0, 0.03, 0); root.add(plot);
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  building.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.clippingPlanes = [clip]; o.material.clipShadows = true; } });
  root.add(building);
  const bb = new THREE.Box3().setFromObject(building); const H = bb.max.y;
  // scaffolding
  const pole = M.paint('#c2ccd3', 0.35), deck = M.paint('#d9a45a', 0.7), sc = new THREE.Group();
  const xs = [-w / 2, 0, w / 2], zs = [-d / 2, d / 2];
  for (const x of xs) for (const z of zs) sc.add(at(cyl(0.035, 0.035, H + 0.3, pole, 8), x, (H + 0.3) / 2, z));
  for (const y of [H * 0.35, H * 0.7, H + 0.2]) { for (const z of zs) sc.add(at(cyl(0.025, 0.025, w, pole, 8), 0, y, z, 0, 0, Math.PI / 2)); sc.add(at(box(w, 0.04, 0.3, deck), 0, y + 0.03, d / 2 + 0.05)); }
  root.add(sc);
  // tape + stakes
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) root.add(at(box(0.06, 0.4, 0.06, M.paint('#f2c230', 0.5)), x * (w / 2 + 0.2), 0.2, z * (d / 2 + 0.2)));
  // crane
  const crane = new THREE.Group(), ch = H + 1.3, y = M.paint('#f2b82e', 0.45);
  crane.add(at(box(0.16, ch, 0.16, y), 0, ch / 2, 0));
  const jib = new THREE.Group(); jib.position.y = ch; jib.add(at(box(2.4, 0.12, 0.14, y), 0.8, 0, 0), at(box(0.45, 0.32, 0.32, M.paint('#4b565e', 0.5)), -0.45, -0.05, 0));
  const hook = new THREE.Group(); hook.position.set(1.6, 0, 0); hook.add(at(cyl(0.01, 0.01, 0.9, M.darkSteel(), 6), 0, -0.45, 0), at(box(0.5, 0.08, 0.12, M.paint('#d9603f', 0.5)), 0, -0.92, 0)); jib.add(hook);
  crane.add(jib); crane.position.set(-w / 2 - 0.5, 0, -d / 2 - 0.1); root.add(crane);
  let progress = 0, shown = 0;
  const api = {
    root, H, scaffold: sc, crane, jib,
    set(p) { progress = p; },
    update(dt, t) {
      shown += (progress - shown) * Math.min(1, dt * 2.2);
      clip.constant = 0.001 + shown * (H + 0.05);
      jib.rotation.y = Math.sin(t * 0.45) * 0.5 + 0.3; hook.position.x = 1.3 + Math.sin(t * 0.7) * 0.3;
    },
    get shown() { return shown; }
  };
  api.update(0, 0); return api;
}
