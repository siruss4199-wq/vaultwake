// Shared real-time engine for the three creative directions: renderer, light, camera fitting,
// tweens, picking, baking models into few draw calls, labels tied to the world, saving, filming.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gear as gear0, hex as hex0 } from '../tools/art3d/kit.mjs';
import { sfx as play, unlockAudio, buzz } from '../v5/audio.mjs';
export { THREE, buzz };
export const Q = new URLSearchParams(location.search), FILM = Q.has('film'), PI = Math.PI;
export const sfx = (n, o) => { if (!FILM) play(n, o); };
export const $ = s => document.querySelector(s);
export const el = (cls, html = '', parent = document.body) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; parent?.append(d); return d; };

// ---------------------------------------------------------------- numbers
let seed = +(Q.get('seed') || 7);
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const pickOf = a => a[Math.floor(rnd() * a.length)];
export const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const fmt = n => n < 1000 ? String(Math.floor(n)) : n < 1e6 ? (n / 1e3).toFixed(n < 1e4 ? 2 : 1).replace(/\.?0+$/, '') + 'k' : (n / 1e6).toFixed(2) + 'M';
export const ease = {
  io: k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, out: k => 1 - (1 - k) ** 3, in: k => k * k * k, lin: k => k,
  back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
  spring: k => 1 - Math.exp(-6.5 * k) * Math.cos(13 * k), drop: k => { const n = 7.56, d = 2.75; return k < 1 / d ? n * k * k : k < 2 / d ? n * (k -= 1.5 / d) * k + .75 : k < 2.5 / d ? n * (k -= 2.25 / d) * k + .9375 : n * (k -= 2.625 / d) * k + .984; }
};

// ---------------------------------------------------------------- materials (cached, so models bake together)
const mats = new Map();
const mk = (key, f) => { if (!mats.has(key)) mats.set(key, f()); return mats.get(key); };
const S = (c, r, m, x = {}) => mk(['s', c, r, m, JSON.stringify(x)].join(), () => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, vertexColors: true, ...x }));
export const mat = {
  paint: (c, r = .45) => S(c, r, 0), metal: (c = '#c3ccd2', r = .28) => S(c, r, 1), brass: () => S('#e2a93b', .24, 1), steel: () => S('#c3ccd2', .28, 1), dark: () => S('#39434c', .5, .55), copper: () => S('#dd7f4a', .27, 1), gold: () => S('#ffcf45', .16, 1), rubber: () => S('#23272c', .85, 0),
  gloss: c => mk('g' + c, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: .3, clearcoat: 1, clearcoatRoughness: .08, vertexColors: true })),
  glow: (c, i = 1.6) => mk('l' + c + i, () => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: .5, vertexColors: true })),
  glass: (c = '#bfe6ff', o = .35) => mk('q' + c + o, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: .04, transparent: true, opacity: o, clearcoat: 1, depthWrite: false, vertexColors: true })),
  flat: c => mk('f' + c, () => new THREE.MeshBasicMaterial({ color: c, vertexColors: true })),
  map: (key, tex, r = .7, m = 0, x = {}) => mk('m' + key, () => new THREE.MeshStandardMaterial({ map: tex(), roughness: r, metalness: m, vertexColors: true, ...x }))
};
export function canvasTex(w, h, draw, rx = 1, ry = rx) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; }

// ---------------------------------------------------------------- shapes
const geos = new Map(), G = (k, f) => { if (!geos.has(k)) geos.set(k, f()); return geos.get(k); };
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
export const rb = (w, h, d, r, m) => mesh(G(`r${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) < .3 ? 1 : Math.max(w, h, d) < .9 ? 2 : 3, Math.min(r, w / 2, h / 2, d / 2) * .999)), m);
const fine = (r, n) => r < .05 ? Math.min(n, 8) : r < .1 ? Math.min(n, 12) : r < .2 ? Math.min(n, 18) : r < .35 ? Math.min(n, 24) : n; // small parts need few sides
export const cyl = (a, b, h, m, n0 = 28, n = fine(Math.max(a, b), n0)) => mesh(G(`c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n)), m);
export const sph = (r, m, n0 = 22, n = fine(r, n0)) => mesh(G(`s${r},${n}`, () => new THREE.SphereGeometry(r, n, n * .7 | 0)), m);
export const tor = (r, t, m, arc = PI * 2, n0 = 40, n = fine(r * .7, n0)) => mesh(G(`t${r},${t},${arc},${n}`, () => new THREE.TorusGeometry(r, t, t < .03 ? 6 : t < .06 ? 8 : 10, n, arc)), m);
export const cone = (r, h, m, n = 24) => mesh(G(`k${r},${h},${n}`, () => new THREE.ConeGeometry(r, h, n)), m);
export const lathe = (pts, m, n = 40) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n), m);
export const tube = (pts, r, m, n = 32) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, 10), m);
export const ext = (shape, depth, bevel, m) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 20 }); g.translate(0, 0, -depth / 2); return mesh(g, m); };
export const gear = (ro, ri, n, d, m, hole = .25, spokes = 0) => gear0(ro, ri, n, d, m, hole, spokes);
export const hex = (r, h, m, hole = 0) => hex0(r, h, m, hole);
export const at = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (s !== 1) o.scale.setScalar(s); return o; };
export const grp = (...k) => { const g = new THREE.Group(); k.flat().forEach(o => o && g.add(o)); return g; };
export const live = (name, ...k) => { const g = grp(...k); g.userData.live = name; return g; }; // a part that moves by itself

// Bake: every still mesh of a model becomes one mesh per material, with soft shade painted in towards the floor.
const V = new THREE.Vector3(), MX = new THREE.Matrix4();
export function bake(root, { shade = .38, top = null } = {}) {
  root.updateMatrixWorld(true); const out = new THREE.Group(); out.userData.parts = {};
  const box = new THREE.Box3().setFromObject(root), h = top ?? Math.max(.2, (box.max.y - box.min.y) * .55), y0 = box.min.y;
  const walk = (node, target, inv) => {
    const by = new Map(), kids = [];
    const go = n => { for (const c of n.children) { if (c.userData.live) { kids.push(c); continue; } if (c.isMesh) { const l = by.get(c.material) || []; l.push(c); by.set(c.material, l); } else if (c.isSprite || c.isLight) { MX.multiplyMatrices(inv, c.matrixWorld); const q = c.clone(false); MX.decompose(q.position, q.quaternion, q.scale); target.add(q); } go(c); } };
    go(node);
    for (const [m, list] of by) {
      const gs = list.map(c => {
        let g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) g.deleteAttribute(a); g.morphAttributes = {};
        const p = g.attributes.position, col = new Float32Array(p.count * 3), old = g.attributes.color; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
        for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(c.matrixWorld); const k = clamp((V.y - y0) / h), v = 1 - shade * (1 - k) ** 1.6; col[i * 3] = v; col[i * 3 + 1] = v * (1 - .04 * (1 - k)); col[i * 3 + 2] = v; if (old) for (let q = 0; q < 3; q++) col[i * 3 + q] *= old.array[i * 3 + q]; }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.applyMatrix4(MX.multiplyMatrices(inv, c.matrixWorld)); return g;
      });
      const o = mesh(mergeGeometries(gs), m); o.castShadow = !m.transparent && !m.isMeshBasicMaterial; target.add(o);
    }
    for (const k of kids) { const g = new THREE.Group(); MX.multiplyMatrices(inv, k.matrixWorld).decompose(g.position, g.quaternion, g.scale); g.userData.home = { p: g.position.clone(), r: g.rotation.clone() }; (out.userData.parts[k.userData.live] ||= []).push(g); target.add(g); walk(k, g, k.matrixWorld.clone().invert()); }
  };
  walk(root, out, root.matrixWorld.clone().invert()); return out;
}
const lib = new Map(); // model cache: geometry is shared, moving parts are fresh for every copy
export const libStat = () => { const c = {}; for (const [k, v] of lib) v.traverse(n => { if (n.geometry) { const a = k.replace(/[0-9].*/, ''); c[a] = (c[a] || 0) + 1; } }); return c; };
const KEEP = 60; // product looks kept in graphics memory. An older one still on screen is simply uploaded again.
function recent(key, src) { lib.delete(key); lib.set(key, src); const old = [...lib.keys()].filter(k => k[0] === 'p' && k[1] >= '0' && k[1] <= '9'); if (old.length > KEEP) { lib.get(old[0]).traverse(n => n.geometry?.dispose()); lib.delete(old[0]); } }
export function model(key, make, o) { if (!lib.has(key)) lib.set(key, bake(make(), o)); const src = lib.get(key); if (key[0] === 'p' && key[1] <= '9') recent(key, src); const c = src.clone(true); c.userData = { parts: {} }; const a = [], b = []; src.traverse(n => a.push(n)); c.traverse(n => b.push(n)); a.forEach((n, i) => { for (const [k, l] of Object.entries(src.userData.parts)) if (l.includes(n)) { (c.userData.parts[k] ||= []).push(b[i]); b[i].userData = { home: { p: n.position.clone(), r: n.rotation.clone() } }; } }); return c; }

// soft round contact shadow
let blobT; export const blob = (w, d = w, o = .5) => { blobT ||= canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.9)'); r.addColorStop(.5, 'rgba(0,0,0,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); const m = new THREE.Mesh(G(`blob${w},${d}`, () => new THREE.PlaneGeometry(w, d)), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = .012; m.renderOrder = 1; return m; };
let haloT; export const halo = (c, s, o = .6) => { haloT ||= canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloT, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.setScalar(s); return m; };

// ---------------------------------------------------------------- the stage
export function stage({ sky = '#cfe6ea', fog = null, env = {}, sun = {}, exposure = 1, hemi = ['#ffffff', '#8c8478', .5] } = {}) {
  const canvas = document.createElement('canvas'); canvas.id = 'gl'; document.body.prepend(canvas);
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: FILM });
  R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = exposure; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(sky); if (fog) scene.fog = new THREE.Fog(...fog);
  // a small photo studio, only seen in reflections
  { const s = new THREE.Scene(), e = { room: '#6d6f73', key: 9, keyC: '#fff3dc', fill: 3, fillC: '#cfe2ff', ...env }; s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: e.room, side: THREE.BackSide })));
    const pan = (x, y, z, w, h, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    pan(-6, 10, 4, 9, 6, e.keyC, e.key); pan(9, 5, 3, 3, 9, e.fillC, e.fill); pan(2, 5, -10, 12, 3, e.keyC, e.key * .7); pan(0, -10, 0, 20, 20, e.floor || '#6b5a48', .5);
    const g = new THREE.PMREMGenerator(R); scene.environment = g.fromScene(s, .03).texture; scene.environmentIntensity = e.i ?? .75; }
  const key = new THREE.DirectionalLight(sun.c || '#fff1da', sun.i ?? 2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0005; key.shadow.normalBias = .025; key.shadow.radius = 4; scene.add(key, key.target); scene.add(new THREE.HemisphereLight(...hemi));
  const cam = new THREE.PerspectiveCamera(26, 1, .5, 400);
  const E = { THREE, scene, cam, R, key, t: 0, speed: 1, drag: null, W: 1, H: 1, wide: false, ticks: new Set(), slow: 0 };

  // sun follows the framed area, so shadows stay sharp
  E.sun = (c, r, dir = sun.d || [-5, 11, 6]) => { key.target.position.copy(c); key.position.copy(c).add(new THREE.Vector3(...dir).normalize().multiplyScalar(r * 3)); Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: .1, far: r * 6 }); key.shadow.camera.updateProjectionMatrix(); };

  // ---- camera: fit a set of points into the free part of the screen
  const view = { c: new THREE.Vector3(), d: 20, yaw: 0, pitch: .9, ox: 0, oy: 0 };
  const place = v => { cam.position.set(v.c.x + Math.sin(v.yaw) * Math.cos(v.pitch) * v.d, v.c.y + Math.sin(v.pitch) * v.d, v.c.z + Math.cos(v.yaw) * Math.cos(v.pitch) * v.d); cam.lookAt(v.c); cam.setViewOffset(E.W, E.H, v.ox, v.oy, E.W, E.H); cam.updateMatrixWorld(); };
  const solve = (pts, o) => { const i = { t: 0, b: 0, l: 0, r: 0, ...o.inset }, v = { yaw: o.yaw ?? 0, pitch: o.pitch ?? .9, c: new THREE.Vector3(), d: 20, ox: -(i.l - i.r) / 2, oy: -(i.t - i.b) / 2 }; pts.forEach(p => v.c.add(p)); v.c.divideScalar(pts.length);
    const hw = (E.W - i.l - i.r) / E.W, hh = (E.H - i.t - i.b) / E.H, sv = { ox: v.ox, oy: v.oy }; v.ox = v.oy = 0;
    for (let k = 0; k < 14; k++) { place(v); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { V.copy(p).project(cam); x0 = Math.min(x0, V.x); x1 = Math.max(x1, V.x); y0 = Math.min(y0, V.y); y1 = Math.max(y1, V.y); }
      const s = Math.max((x1 - x0) / 2 / hw, (y1 - y0) / 2 / hh), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, hF = Math.tan(cam.fov * PI / 360) * v.d; const rt = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1); v.c.addScaledVector(rt, mx * hF * cam.aspect).addScaledVector(up, my * hF); v.d *= s; }
    return Object.assign(v, sv); };
  let last = null, vt = null;
  E.frame = (pts, o = {}, dur = 0) => { last = [pts, o]; const b = solve(typeof pts === 'function' ? pts() : pts, typeof o === 'function' ? o() : o); if (!dur) { Object.assign(view, b); place(view); return Promise.resolve(); } const a = { ...view, c: view.c.clone() }; vt?.stop?.(); vt = tw(dur, k => { for (const q of ['d', 'yaw', 'pitch', 'ox', 'oy']) view[q] = lerp(a[q], b[q], k); view.c.lerpVectors(a.c, b.c, k); }, { ease: o.ease || ease.io }); return vt; };
  E.view = view; let shakeA = 0; E.bump = (a = .05) => { shakeA = Math.max(shakeA, a); };

  // ---- size and quality
  let dpr = Math.min(devicePixelRatio || 1, 2); const onSize = [];
  E.onSize = f => onSize.push(f);
  E.size = () => { E.W = innerWidth; E.H = innerHeight; E.wide = E.W > E.H * 1.05; E.small = 0; R.setPixelRatio(dpr); R.setSize(E.W, E.H); cam.aspect = E.W / E.H; cam.updateProjectionMatrix(); document.documentElement.classList.toggle('wide', E.wide); onSize.forEach(f => f()); if (last) E.frame(...last); };
  addEventListener('resize', E.size);

  // ---- tweens on the game's own clock
  const tws = new Set();
  function tw(dur, fn, { ease: e = ease.out, delay = 0 } = {}) { let done; const p = new Promise(r => done = r), w = { t: -delay, dur, fn, e, done }; tws.add(w); if (!delay) fn(e(0), 0); p.stop = () => { tws.delete(w); done(); }; return p; }
  E.tw = tw; E.wait = s => tw(s, () => {}); E.to = (v, x, dur = .3, o) => { const a = {}; for (const k in x) a[k] = v[k]; return tw(dur, k => { for (const q in x) v[q] = lerp(a[q], x[q], k); }, o); };
  E.pop = (o, a = .25, dur = .5, base = 1) => tw(dur, k => { const s = Math.sin(k * PI * 3) * (1 - k) * a; o.scale.set(base * (1 + s), base * (1 - s), base * (1 + s)); }, { ease: ease.lin }).then(() => o.scale.setScalar(base));
  // hop from one place to another
  E.hop = (o, b, h = 1, dur = .4, opt) => { const a = o.position.clone(); return tw(dur, k => { o.position.lerpVectors(a, b, k); o.position.y += Math.sin(k * PI) * h; }, { ease: ease.io, ...opt }); };

  // ---- a few solid bits thrown by a hit (never a cloud of particles)
  const bits = []; E.bits = (p, col, n = 6, pow = 2.4, size = .07) => { for (let i = 0; i < n; i++) { const m = rb(1, 1, 1, .2, mat.paint(Array.isArray(col) ? pickOf(col) : col, .5)); if (!m.geometry.attributes.color) m.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 3).fill(1), 3)); m.receiveShadow = m.castShadow = false; m.scale.setScalar(size * (.6 + rnd() * .8)); m.position.copy(p); const a = rnd() * PI * 2; bits.push({ m, v: new THREE.Vector3(Math.cos(a) * pow * (.4 + rnd() * .6), pow * (.9 + rnd() * .8), Math.sin(a) * pow * (.4 + rnd() * .6)), l: .7, y: Math.max(0, p.y - .6) }); scene.add(m); } };
  const puffs = []; E.puff = (p, c = '#ffffff', s = .3, n = 1, up = .8, o = .55) => { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(G('puff', () => new THREE.IcosahedronGeometry(1, 2)), new THREE.MeshStandardMaterial({ color: c, roughness: 1, transparent: true, opacity: o, depthWrite: false })); m.position.copy(p).add(V.set((rnd() - .5) * s, 0, (rnd() - .5) * s)); puffs.push({ m, l: 0, s: s * (.7 + rnd() * .6), up, dx: (rnd() - .5) * .3, o }); scene.add(m); } };

  // ---- labels that stay on things in the world
  const toScreen = p => { V.copy(p).project(cam); return [(V.x + 1) / 2 * E.W, (1 - V.y) / 2 * E.H]; }; E.screen = toScreen;
  const tags = new Set(); E.tag = (e, p, dy = 0) => { const q = { e, p, dy, on: true }; tags.add(q); { const [x, y] = toScreen(p); e.style.transform = `translate(${x}px,${y + dy}px) translate(-50%,-50%)`; } q.off = () => { tags.delete(q); e.remove(); }; return q; };
  E.float = (p, html, cls = '') => { const e = el('float ' + cls, html), a = p.clone(); tw(1.25, k => { const [x, y] = toScreen(a); e.style.transform = `translate(${x}px,${y - 46 * ease.out(k)}px) translate(-50%,-50%) scale(${k < .15 ? .6 + k * 3 : 1.05 - Math.min(.05, k - .15)})`; e.style.opacity = k > .7 ? (1 - k) / .3 : 1; }, { ease: ease.lin }).then(() => e.remove()); };

  // ---- pointer
  const ray = new THREE.Raycaster(), P2 = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  E.ground = (cx, cy, y = 0) => { P2.set(cx / E.W * 2 - 1, 1 - cy / E.H * 2); ray.setFromCamera(P2, cam); plane.constant = -y; const o = new THREE.Vector3(); return ray.ray.intersectPlane(plane, o) ? o : null; };
  // where a dragged object would go: a twin you can see under the finger wins over the ground behind it
  E.aim = (x, y, all, u, twin, ground) => { const L = [...all].filter(q => twin(u, q)), h = L.length ? E.hit(x, y, L.map(q => q.o)) : null; return h ? h.i : ground; };
  E.hit = (cx, cy, list) => { P2.set(cx / E.W * 2 - 1, 1 - cy / E.H * 2); ray.setFromCamera(P2, cam); for (const h of ray.intersectObjects(list, true)) { let n = h.object; while (n && !n.userData.pick) n = n.parent; if (n) return n.userData.pick; } return null; };
  E.input = ({ down, move, up }) => { let id = null; canvas.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { canvas.setPointerCapture(id); } catch { /* synthetic */ } unlockAudio(); down?.(e.clientX, e.clientY, e.pointerType); }); canvas.addEventListener('pointermove', e => { if (id === null || e.pointerId === id) move?.(e.clientX, e.clientY, id !== null, e.pointerType); }); const u = e => { if (e.pointerId !== id) return; id = null; up?.(e.clientX, e.clientY); }; canvas.addEventListener('pointerup', u); canvas.addEventListener('pointercancel', u); addEventListener('contextmenu', e => e.preventDefault()); };

  // ---- the clock
  E.step = dt => { E.t += dt; for (const f of E.ticks) f(dt, E.t);
    for (const w of [...tws]) { if (!tws.has(w)) continue; w.t += dt; if (w.t < 0) continue; const k = clamp(w.t / w.dur); w.fn(w.e(k), k); if (k >= 1) { tws.delete(w); w.done(); } }
    for (let i = bits.length; i--;) { const b = bits[i]; b.l -= dt; b.v.y -= 9 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 9; if (b.m.position.y < b.y) { b.m.position.y = b.y; b.v.multiplyScalar(.5); b.v.y = Math.abs(b.v.y); } if (b.l < .2) b.m.scale.multiplyScalar(.8); if (b.l <= 0) { scene.remove(b.m); bits.splice(i, 1); } }
    for (let i = puffs.length; i--;) { const b = puffs[i]; b.l += dt / 1.3; b.m.position.y += b.up * dt * (1 - b.l * .6); b.m.position.x += b.dx * dt; b.m.scale.setScalar(b.s * (.35 + ease.out(Math.min(1, b.l)) * .9)); b.m.material.opacity = b.o * (1 - b.l); if (b.l >= 1) { scene.remove(b.m); b.m.material.dispose(); puffs.splice(i, 1); } }
    if (shakeA > .001) { shakeA *= Math.exp(-9 * dt); } place(view); if (shakeA > .001) cam.position.y += Math.sin(E.t * 60) * shakeA;
    for (const q of tags) { const [x, y] = toScreen(q.p); q.e.style.transform = `translate(${x.toFixed(1)}px,${(y + q.dy).toFixed(1)}px) translate(-50%,-50%)`; q.e.style.visibility = q.on ? '' : 'hidden'; } };
  E.draw = () => { if (E.small) { R.setPixelRatio(E.small); R.setSize(E.W, E.H); E.small = 0; } R.render(scene, cam); }; // E.small: the canvas is on loan for small pictures
  E.run = () => { E.size(); let l = performance.now(), n = 0, sum = 0; document.documentElement.classList.add('ready');
    if (FILM) { window.__step = (dt = 1 / 30, draw = true) => { E.step(dt); if (draw) E.draw(); else scene.updateMatrixWorld(); }; E.step(1 / 60); E.draw(); return; }
    const loop = now => { const ms = now - l; l = now; requestAnimationFrame(loop); if (document.hidden) return; E.step(Math.max(0, Math.min(.1, ms / 1000))); E.draw(); if (ms < 200) { sum += ms; n++; } if (n === 60) { E.ms = sum / n; if (E.ms > 27 && dpr > 1) { dpr = Math.max(1, dpr - .5); E.size(); } else if (E.ms > 27 && key.shadow.mapSize.x > 1024) { key.shadow.mapSize.set(1024, 1024); key.shadow.map?.dispose(); key.shadow.map = null; } n = sum = 0; } };
    requestAnimationFrame(loop); };
  return E;
}
// ---------------------------------------------------------------- saving (each direction on its own key, never the live game's)
export const store = key => ({ load() { if (window.__state) return window.__state; if (Q.has('reset') || FILM) return null; try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }, save(v) { if (FILM) return; try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private window */ } } });
