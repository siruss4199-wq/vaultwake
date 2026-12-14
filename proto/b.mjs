// Direction B — "One Floor": the whole screen is one live 3D factory floor.
// The board is the floor; machines, parts and the building site share one space,
// one light and one camera. Every action plays out physically in that space.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { chains, generators } from '../tools/art3d/items.mjs';
import { buildingIcon, vehicle } from '../tools/art3d/factory.mjs';
import { tree, pine, lamp, barrel, pallet } from '../tools/art3d/world.mjs';
import { M, box, rbox, cyl, group, at, noiseTex, halo } from '../tools/art3d/kit.mjs';
import { createSlice } from './slice.mjs';
import { sfx, unlock } from './sfx.mjs';
import { tween, stepTweens, ease, model, Particles, Smoke, ring, site, wait } from './fx3d.mjs';

const app = document.getElementById('app');
const COLS = 5, ROWS = 6, P = 1.0, Z0 = 0.9; // grid centre is pushed toward the camera; the site sits behind it
const slice = createSlice({
  cols: COLS, rows: ROWS,
  gens: [{ i: 5 * COLS + 1, kind: 'toolbox' }, { i: 5 * COLS + 3, kind: 'lumber' }],
  items: [{ i: 2 * COLS + 1, c: 'crate', t: 1 }, { i: 3 * COLS + 3, c: 'crate', t: 1 }, { i: 3 * COLS + 0, c: 'gear', t: 1 }, { i: 2 * COLS + 4, c: 'gear', t: 1 }, { i: 1 * COLS + 2, c: 'gear', t: 2 }]
});
const S = slice.S;

// ------------------------------------------------------------------ renderer + scene
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
app.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#9fc6d8'); scene.fog = new THREE.Fog('#9fc6d8', 18, 34);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const sun = new THREE.DirectionalLight('#fff1dc', 2.4); sun.position.set(-5, 12, 6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 9, bottom: -7, near: 1, far: 40 }); sun.shadow.radius = 4; sun.shadow.bias = -0.0005;
scene.add(sun, new THREE.HemisphereLight('#e8f2ff', '#5a5040', 0.9));
const rim = new THREE.DirectionalLight('#ffd7a8', 0.9); rim.position.set(6, 4, -8); scene.add(rim);

const cellPos = i => { const r = Math.floor(i / COLS), c = i % COLS; return new THREE.Vector3((c - (COLS - 1) / 2) * P, 0, (r - (ROWS - 1) / 2) * P + Z0); };
const gridTop = cellPos(0).z - P / 2;

// ------------------------------------------------------------------ the floor
const world = new THREE.Group(); scene.add(world);
// a big ground slab: warm concrete yard, grass beyond
world.add(at(box(40, 0.1, 40, M.tex(noiseTex('#86ad6a', 10, 4), 0.95)), 0, -0.06, 0));
const floor = at(rbox(COLS * P + 0.9, 0.16, ROWS * P + 0.9, 0.08, M.paint('#5f8079', 0.9)), 0, 0.0, Z0); floor.receiveShadow = true; world.add(floor);
const yard = at(box(9, 0.05, 6.5, M.tex(noiseTex('#cfc4ae', 8, 3), 0.95)), 0, 0.0, gridTop - 3.0); world.add(yard);
// hazard edge between the yard and the floor
const hz = document.createElement('canvas'); hz.width = 256; hz.height = 32; { const g = hz.getContext('2d'); g.fillStyle = '#f2b82e'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#2a2a2a'; for (let x = -32; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 0); g.lineTo(x + 32, 0); g.lineTo(x + 16, 32); g.fill(); } }
const hzT = new THREE.CanvasTexture(hz); hzT.colorSpace = THREE.SRGBColorSpace; hzT.wrapS = THREE.RepeatWrapping; hzT.repeat.set(4, 1);
world.add(at(box(COLS * P + 0.9, 0.17, 0.16, M.tex(hzT, 0.6)), 0, 0.0, gridTop - 0.38));
// plates: raised cream tiles, so parts read against the dark floor
const plateM = M.paint('#86a79d', 0.9), padM = M.paint('#f2b82e', 0.5), plateGlow = [];
for (let i = 0; i < COLS * ROWS; i++) { const p = cellPos(i), gen = S.cells[i]?.k === 'gen'; const t = gen ? at(cyl(P * 0.47, P * 0.5, 0.14, padM, 40), p.x, 0.08, p.z) : at(rbox(P * 0.9, 0.04, P * 0.9, 0.02, plateM), p.x, 0.07, p.z); t.receiveShadow = true; world.add(t); }
// the old workshop on the left, trees and lamps: the street the factory grows on
const shed = group(at(box(2.2, 1.3, 1.6, M.brick()), 0, 0.65), at(rbox(2.35, 0.14, 1.75, 0.04, M.paint('#2f6a64', 0.5)), 0, 1.35), at(cyl(0.2, 0.25, 1.6, M.brick()), -0.6, 2.0, -0.3));
shed.add(at(rbox(0.7, 0.9, 0.06, 0.03, M.paint('#2f6a64', 0.45)), 0.4, 0.45, 0.81)); const win = M.glow('#ffd37a', 0.6); shed.add(at(box(0.4, 0.4, 0.04, win), -0.45, 0.8, 0.81));
world.add(at(shed, -3.1, 0, gridTop - 1.5, 0, 0.35));
const chimneyTop = new THREE.Vector3(-3.1 - 0.6 * Math.cos(0.35) - 0.3 * Math.sin(0.35), 2.85, gridTop - 1.5 + 0.6 * Math.sin(0.35) - 0.3 * Math.cos(0.35));
[[-4.2, gridTop - 4.2, 1.1], [3.8, gridTop - 4.5, 1.0], [5.2, gridTop - 2.5, 0.9], [-5.5, gridTop - 2.8, 0.9], [-4.6, 2.5, 0.8], [4.6, 3.0, 0.9]].forEach(([x, z, s], k) => world.add(at(k % 2 ? pine(s) : tree(s, '#5c9a4c'), x, 0, z)));
[[-3.3, gridTop - 0.2], [3.3, gridTop - 0.2]].forEach(([x, z]) => world.add(at(lamp(), x, 0, z)));
world.add(at(barrel('#d9603f'), 2.9, 0, gridTop - 1.0), at(barrel('#4f8fb8'), 3.25, 0, gridTop - 0.7), at(pallet(), -2.6, 0, gridTop - 0.3, 0, 0.3, 0, 0.8));

// the construction site, right behind the floor
const bld = buildingIcon('toyshop'); bld.rotation.y = 0; bld.scale.setScalar(0.9);
const S1 = site(bld, { w: 3.0, d: 2.0 }); S1.root.position.set(0.6, 0, gridTop - 2.1); world.add(S1.root);
const ghost = buildingIcon('toyshop'); ghost.rotation.y = 0; ghost.scale.setScalar(0.9);
ghost.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ color: '#cdeeff', transparent: true, opacity: 0.12, depthWrite: false }); o.castShadow = false; o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), new THREE.LineBasicMaterial({ color: '#e9f7ff', transparent: true, opacity: 0.55 }))); } });
S1.root.add(ghost);
const siteTop = () => S1.root.position.clone().add(new THREE.Vector3(0, S1.H * 0.6, 0));

// ------------------------------------------------------------------ pieces on the floor
const objs = Array(S.N).fill(null);
const ITEM_W = 0.86, ITEM_H = 0.92;
const makeItem = it => { const m = model(it.c + it.t, () => chains[it.c][it.t - 1](), ITEM_W, ITEM_H); m.traverse(o => { if (o.isMesh) { o.castShadow = true; } }); return m; };
const makeGen = g => { const m = model('gen-' + g, () => generators[g](), 0.98, 1.0); return m; };
function place(i) {
  const x = S.cells[i]; if (objs[i]) world.remove(objs[i].root); objs[i] = null; if (!x) return;
  const root = new THREE.Group(); const inner = x.k === 'gen' ? makeGen(x.g) : makeItem(x); root.add(inner);
  root.position.copy(cellPos(i)).setY(0.15); world.add(root);
  objs[i] = { root, inner, key: x.k === 'gen' ? 'gen' : x.c + x.t, phase: Math.random() * 6 };
}
for (let i = 0; i < S.N; i++) place(i);
// generator charge pips: small lamps on the front of the plate
const pips = {};
function drawPips(i) {
  pips[i]?.forEach(p => world.remove(p)); const g = S.cells[i]; pips[i] = [];
  const p0 = cellPos(i); for (let k = 0; k < 6; k++) { const on = k < g.n; const m = at(cyl(0.045, 0.045, 0.03, on ? M.glow('#7cff8a', 1.6) : M.paint('#2a302d', 0.6), 12), p0.x - 0.25 + k * 0.1, 0.17, p0.z + 0.41); world.add(m); pips[i].push(m); }
}
S.cells.forEach((x, i) => x?.k === 'gen' && drawPips(i));

// ------------------------------------------------------------------ DOM overlay: site plaque, coins, toasts
const ART = k => `/v5/assets/${k}.webp`;
const plaque = document.createElement('div'); plaque.className = 'plaque'; app.appendChild(plaque);
function drawPlaque() {
  const g = slice.cur(); if (!g) { plaque.style.opacity = 0; return; }
  plaque.innerHTML = `<b>${g.name}</b>` + g.needs.map((n, k) => `<span class="n${g.done[k] ? ' ok' : ''}"><img src="${ART(n.c + n.t)}"></span>`).join('');
}
drawPlaque();
const project = v => { const p = v.clone().project(cam); const r = renderer.domElement.getBoundingClientRect(); return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height }; };
function floatText(v, text) { const q = project(v); const d = document.createElement('div'); d.className = 'float'; d.textContent = text; d.style.left = q.x + 'px'; d.style.top = q.y + 'px'; app.appendChild(d); setTimeout(() => d.remove(), 1000); }
function toast(t, sub) { const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); app.appendChild(d); requestAnimationFrame(() => d.classList.add('show')); setTimeout(() => { d.classList.remove('show'); setTimeout(() => d.remove(), 400); }, 2400); }

// ------------------------------------------------------------------ effects
const parts = new Particles(scene), smoke = new Smoke(scene);
let shake = 0;
const flash = pos => { const h = halo('#fff4c0', 2.2, 1); h.position.copy(pos).setY(0.6); scene.add(h); return tween(320, k => { h.material.opacity = 1 - k; h.scale.setScalar(1 + k * 1.6); }, () => scene.remove(h)); };
const arc = (obj, from, to, dur, h = 1.6, spin = 0) => tween(dur, k => { const e = ease.inOut(k); obj.position.lerpVectors(from, to, e); obj.position.y = from.y + (to.y - from.y) * e + Math.sin(Math.PI * e) * h; obj.rotation.y = spin * e; });
const squash = (o, amt = 0.25, dur = 380) => tween(dur, k => { const s = Math.sin(k * Math.PI) * amt * (1 - k); o.scale.set(1 + s, 1 - s, 1 + s); });
const MAT = { gear: 'metal', crate: 'wood' };

slice.on('make', async ({ from, to, item }) => {
  const g = objs[from]; squash(g.inner, 0.18, 300); sfx.make(MAT[item.c]); drawPips(from);
  place(to); const o = objs[to]; const end = o.root.position.clone(); const start = cellPos(from).setY(0.9);
  o.root.position.copy(start); o.inner.scale.setScalar(0.3);
  tween(260, k => o.inner.scale.setScalar(0.3 + 0.7 * ease.out(k)));
  await arc(o.root, start, end, 420, 1.4, Math.PI * 2);
  squash(o.inner, 0.3, 320); smoke.puff(end.clone().setY(0.2), { size: 0.6, rise: 0.3, life: 0.7, color: '#e8dcc4', opacity: 0.6 }); parts.burst(end.clone().setY(0.2), { count: 6, colors: ['#d8ccb2', '#b8ab90'], speed: 1.2, up: 1.5, size: 0.05, life: 0.5 });
});
slice.on('recharge', ({ i }) => { drawPips(i); squash(objs[i].inner, 0.15, 400); sfx.coin(2); });
slice.on('empty', ({ i }) => { sfx.reject(); tween(300, k => { objs[i].inner.rotation.z = Math.sin(k * 20) * 0.08 * (1 - k); }); });
slice.on('merge', async ({ from, at: to, item }) => {
  const a = objs[from], b = objs[to]; objs[from] = null;
  const target = cellPos(to).setY(0.15);
  sfx.merge(item.t, MAT[item.c]);
  // both parts suck together, spin and vanish; the new one bursts out bigger than life
  await tween(110, k => { a.root.position.lerp(target, k); a.inner.scale.setScalar(1 - k * 0.7); b.inner.scale.setScalar(1 - k * 0.7); a.root.rotation.y += 0.3; b.root.rotation.y -= 0.3; });
  world.remove(a.root); place(to); const o = objs[to]; o.inner.scale.setScalar(0.2);
  flash(target); ring(scene, target, { r1: 1.1 + item.t * 0.15 }); shake = 0.05 + item.t * 0.02;
  parts.burst(target.clone().setY(0.4), { count: 14 + item.t * 4, colors: item.c === 'gear' ? ['#ffd34d', '#ffffff', '#b9c4cc'] : ['#ffd34d', '#ffffff', '#d9a45a'], speed: 2.2, up: 4.5, size: 0.07 });
  // neighbours flinch
  for (let j = 0; j < S.N; j++) if (objs[j] && j !== to) { const d = objs[j].root.position.distanceTo(target); if (d < 1.6) { const dir = objs[j].root.position.clone().sub(target).setY(0).normalize().multiplyScalar(0.08 / d); const base = objs[j].root.position.clone(); tween(300, k => objs[j] && objs[j].root.position.copy(base).addScaledVector(dir, Math.sin(k * Math.PI))); } }
  await tween(420, k => o.inner.scale.setScalar(0.2 + 0.8 * ease.elastic(k)));
  floatText(target.clone().setY(1.0), slice.NAMES[item.c + item.t] || '');
});
slice.on('move', ({ from, to }) => { objs[to] = objs[from]; objs[from] = null; tween(160, k => objs[to].root.position.lerp(cellPos(to).setY(0.15), k)); sfx.drop(); });
slice.on('swap', ({ a, b }) => { const A = objs[a]; objs[a] = objs[b]; objs[b] = A; [a, b].forEach(i => { const o = objs[i], t = cellPos(i).setY(0.15); tween(180, k => o.root.position.lerp(t, k)); }); sfx.drop(); });
slice.on('reject', ({ i }) => { sfx.reject(); const o = objs[i]; tween(320, k => { o.root.rotation.y = Math.sin(k * 18) * 0.25 * (1 - k); }); });
slice.on('deliver', async ({ i, goal }) => {
  const o = objs[i]; objs[i] = null; sfx.whoosh(); drawPlaque();
  const from = o.root.position.clone(), to = goal.id === 'order' ? truckSpot.clone().setY(0.8) : siteTop();
  tween(700, k => o.inner.scale.setScalar(1 - 0.5 * k));
  await arc(o.root, from, to, 700, 2.4, Math.PI * 3); world.remove(o.root);
  if (goal.id === 'toyshop') {
    const done = goal.done.filter(Boolean).length / goal.needs.length; S1.set(done);
    for (let k = 0; k < 6; k++) setTimeout(() => { sfx.hammer(k); parts.burst(S1.root.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.4, S1.shown * S1.H, (Math.random() - 0.5) * 1.6)), { count: 6, colors: ['#ffe27a', '#ffffff'], speed: 1.5, up: 2, size: 0.04, life: 0.5 }); smoke.puff(S1.root.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.6, 0.2, 1.0)), { size: 0.9, rise: 0.25, life: 1.4, color: '#e3d5b8' }); }, k * 130);
  } else { sfx.deliver(); squash(truck, 0.06, 300); }
});
slice.on('complete', async ({ goal }) => {
  if (goal.id === 'toyshop') {
    await wait(900); sfx.fanfare(); shake = 0.25;
    const base = S1.root.position.clone();
    ghost.visible = false; tween(500, k => { S1.scaffold.position.y = -k * 3; S1.crane.position.y = -k * 4; }, () => { S1.scaffold.visible = false; S1.crane.visible = false; });
    for (let k = 0; k < 5; k++) setTimeout(() => parts.burst(base.clone().add(new THREE.Vector3(0, S1.H + 0.4, 0)), { count: 40, colors: ['#f2b82e', '#d9603f', '#2f9e8f', '#ffffff', '#7cc4ff'], speed: 4, up: 7, size: 0.1, life: 2.0, grav: 7 }), k * 160);
    // camera pushes toward the new building, then settles back
    camPush = 1; tween(1800, k => { camPush = Math.sin(Math.PI * k); });
    toast('Toy Workshop built!', 'The Toy Press is ready');
    setTimeout(() => { arriveTruck(); drawPlaque(); }, 2600);
  } else {
    sfx.coin(0); setTimeout(() => sfx.coin(1), 90); setTimeout(() => sfx.coin(2), 180);
    document.getElementById('coins').textContent = S.coins; floatText(truckSpot.clone().setY(1.6), '+12');
    tween(1500, k => { truck.position.x = truckSpot.x + ease.in(k) * 9; }); toast('Order shipped!', '+12 coins');
  }
});

// a truck rolls into the yard for the first order
const truck = vehicle('truck'); truck.rotation.y = 0; const truckSpot = new THREE.Vector3(-2.2, 0, gridTop - 0.9);
{ const t = model('truck', () => vehicle('truck'), 2.0, 1.2); truck.clear(); truck.add(t); }
truck.position.set(-12, 0, truckSpot.z); world.add(truck);
function arriveTruck() { sfx.whoosh(); tween(1400, k => { truck.position.x = -12 + (truckSpot.x + 12) * ease.out(k); }); }

// ------------------------------------------------------------------ input: tap machines, drag parts, flick parts into the site
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.15), hit = new THREE.Vector3();
function floorAt(e) { const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam); return ray.ray.intersectPlane(plane, hit) ? hit.clone() : null; }
function cellAt(v) { if (!v) return -1; const c = Math.round(v.x / P + (COLS - 1) / 2), r = Math.round((v.z - Z0) / P + (ROWS - 1) / 2); return c >= 0 && c < COLS && r >= 0 && r < ROWS ? r * COLS + c : -1; }
const inSite = v => v && v.z < gridTop - 0.3 && Math.abs(v.x - 0.6) < 2.6;
const inTruck = v => v && slice.cur()?.id === 'order' && v.distanceTo(new THREE.Vector3(truckSpot.x, 0.15, truckSpot.z)) < 1.6;
let press = null, lastInput = performance.now();
renderer.domElement.addEventListener('pointerdown', e => {
  unlock(); sfx.ambience(true); lastInput = performance.now();
  const v = floorAt(e), i = cellAt(v); press = { x: e.clientX, y: e.clientY, i, drag: false, id: e.pointerId };
  if (i >= 0 && S.cells[i]?.k === 'item') { sfx.pick(); const o = objs[i]; tween(120, k => { o.root.position.y = 0.15 + 0.45 * ease.out(k); o.inner.scale.setScalar(1 + 0.15 * k); }); }
});
addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) return;
  if (!press.drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8 && S.cells[press.i]?.k === 'item') press.drag = true;
  if (press.drag) { const v = floorAt(e); if (v) { const o = objs[press.i]; o.root.position.set(v.x, 0.6, v.z); } }
});
addEventListener('pointerup', e => {
  if (!press || e.pointerId !== press.id) return; const p = press; press = null; lastInput = performance.now();
  const o = objs[p.i];
  if (p.drag) {
    const v = floorAt(e), j = cellAt(v);
    if ((inSite(v) || inTruck(v)) && slice.deliver(p.i) >= 0) return;
    const r = j >= 0 ? slice.drop(p.i, j) : 'none';
    if (r === 'none') { tween(200, k => { o.root.position.lerp(cellPos(p.i).setY(0.15), k); o.inner.scale.setScalar(1.15 - 0.15 * k); }); sfx.drop(); }
    return;
  }
  if (p.i < 0) return;
  const x = S.cells[p.i];
  if (x?.k === 'gen') { slice.make(p.i); return; }
  if (x?.k === 'item') {
    tween(160, k => { o.root.position.y = 0.6 - 0.45 * k; o.inner.scale.setScalar(1.15 - 0.15 * k); });
    if (slice.need(x) >= 0) slice.deliver(p.i); else floatText(cellPos(p.i).setY(1.1), slice.NAMES[x.c + x.t]);
  }
});

// ------------------------------------------------------------------ frame loop
let last = performance.now(), camPush = 0, hintRing = null;
function resize() { const w = app.clientWidth, h = app.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
  stepTweens(now); parts.update(dt); smoke.update(dt); S1.update(dt, t);
  // camera: fit the floor width to the screen; the site and yard fill the top
  const halfW = (COLS * P + 1.1) / 2, tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.aspect;
  const dist = halfW / tanH * 1.04 * (1 - camPush * 0.12), el = THREE.MathUtils.degToRad(47);
  const target = new THREE.Vector3(0.1 * camPush, 0, Z0 - 2.4 - camPush * 1.0);
  cam.position.set(target.x, Math.sin(el) * dist, target.z + Math.cos(el) * dist);
  if (shake > 0.001) { cam.position.x += (Math.random() - 0.5) * shake; cam.position.y += (Math.random() - 0.5) * shake; shake *= 0.86; }
  cam.lookAt(target);
  // living world: machines breathe, smoke rises, the hinted move glows after a pause
  for (let i = 0; i < S.N; i++) { const o = objs[i]; if (!o || (press && press.i === i)) continue; if (S.cells[i]?.k === 'gen') o.inner.scale.y = 1 + Math.sin(t * 3 + o.phase) * 0.015; }
  if (Math.random() < dt * 1.6) smoke.puff(chimneyTop, { size: 0.7, rise: 0.7, life: 2.6 });
  const idle = now - lastInput > 3500, h = idle ? slice.hint() : null;
  const hi = h ? (h.k === 'merge' ? [h.a, h.b] : [h.i]) : [];
  if (hi.length) {
    if (!hintRing) { hintRing = hi.map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.47, 40), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; }); }
    hintRing.forEach((m, k) => { const i = hi[k] ?? hi[0]; m.position.copy(cellPos(i)).setY(0.17); m.material.opacity = 0.5 + 0.4 * Math.sin(t * 5); m.scale.setScalar(1 + 0.06 * Math.sin(t * 5)); if (objs[i] && S.cells[i]?.k === 'item') objs[i].root.position.y = 0.15 + Math.abs(Math.sin(t * 4)) * 0.12; });
  } else if (hintRing) { hintRing.forEach(m => scene.remove(m)); hintRing = null; }
  renderer.render(scene, cam);
  // plaque above the site (or the truck)
  const g = slice.cur(); if (g) { const q = project(g.id === 'order' ? truck.position.clone().setY(1.6) : S1.root.position.clone().setY(S1.H + 0.9)); plaque.style.left = q.x + 'px'; plaque.style.top = q.y + 'px'; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__proto = { slice, pt: i => { const q = project(cellPos(i).setY(0.15)), r = renderer.domElement.getBoundingClientRect(); return { x: q.x + r.left, y: q.y + r.top }; }, sitePt: () => { const q = project(S1.root.position.clone().setY(0.4)), r = renderer.domElement.getBoundingClientRect(); return { x: q.x + r.left, y: q.y + r.top }; } };
