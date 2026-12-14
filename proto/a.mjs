// Direction A — "Living Street + Workbench": the factory street is a live 3D scene
// (smoke, crane, trucks, the building rising part by part); below it a dark walnut
// workbench holds big parts in round wells, and the machines sit in their own dock.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { factory } from '../tools/art3d/factory.mjs';
import { vehicle } from '../tools/art3d/factory.mjs';
import { createSlice } from './slice.mjs';
import { sfx, unlock } from './sfx.mjs';
import { tween, stepTweens, ease, Particles, Smoke, normalise } from './fx3d.mjs';

const $ = id => document.getElementById(id), app = $('app'), worldEl = $('world'), grid = $('grid'), dock = $('dock');
const COLS = 6, ROWS = 5;
// the machines live in a dock row below the bench (row 5); the rest of that row is wall
const DOCK = ROWS * COLS;
const slice = createSlice({
  cols: COLS, rows: ROWS + 1,
  gens: [{ i: DOCK + 1, kind: 'toolbox' }, { i: DOCK + 4, kind: 'lumber' }],
  walls: [DOCK, DOCK + 2, DOCK + 3, DOCK + 5],
  items: [{ i: 1 * COLS + 1, c: 'crate', t: 1 }, { i: 2 * COLS + 4, c: 'crate', t: 1 }, { i: 3 * COLS + 1, c: 'gear', t: 1 }, { i: 1 * COLS + 4, c: 'gear', t: 1 }, { i: 0 * COLS + 2, c: 'gear', t: 2 }]
});
const S = slice.S, ART = k => `/v5/assets/${k}.webp`;
const MAT = { gear: 'metal', crate: 'wood' };

// ------------------------------------------------------------------ live street (three.js)
const LITE = /lite/.test(location.search), NOSH = /nosh/.test(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: !LITE });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = !NOSH; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true; if (LITE) renderer.shadowMap.autoUpdate = false, setInterval(() => { renderer.shadowMap.needsUpdate = true; }, 1000);
worldEl.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe0ee');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.6;
const key = new THREE.DirectionalLight('#fff1dc', 2.3); key.position.set(-6, 14, 8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 }); key.shadow.bias = -0.0005; key.shadow.radius = 4;
scene.add(key, new THREE.HemisphereLight('#f2f6ff', '#6f6a58', 0.7));
const root = factory(); scene.add(root);
const L = id => root.children.find(c => c.userData.layer === id);
for (const c of root.children) if (c.userData.layer) c.visible = /^(base|front|plot-)/.test(c.userData.layer) && c.userData.layer !== 'plot-toyshop';
const frameL = L('frame-toyshop'), bldL = L('bld-toyshop'); frameL.visible = true; bldL.visible = true;
const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.001);
bldL.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.clippingPlanes = [clip]; o.material.clipShadows = true; } });
const bb = new THREE.Box3().setFromObject(bldL), H = bb.max.y, siteC = bb.getCenter(new THREE.Vector3());
let prog = 0, shown = 0;
// the crane on the frame layer swings while building
const crane = frameL.children.find(c => c.children?.length >= 3 && c.position.y === 0 && c.rotation.y === 0.5);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
const focus = new THREE.Vector3(-3.2, 0.6, 0.6);
function fitCam() { const w = worldEl.clientWidth, h = worldEl.clientHeight; renderer.setSize(w, h, false); const half = 4.4, a = h / w; cam.left = -half; cam.right = half; cam.top = half * a; cam.bottom = -half * a; cam.updateProjectionMatrix(); }
const parts = new Particles(scene), smoke = new Smoke(scene);
const truck = new THREE.Group(); truck.add(normalise(vehicle('truck'), 2.2, 1.4)); truck.position.set(-14, 0, 3.05); scene.add(truck);
const project = v => { const p = v.clone().project(cam); return { x: (p.x + 1) / 2 * worldEl.clientWidth, y: (1 - p.y) / 2 * worldEl.clientHeight }; };

// ------------------------------------------------------------------ bench (DOM)
const cells = [];
for (let i = 0; i < ROWS * COLS; i++) { const d = document.createElement('div'); d.className = 'cell'; d.dataset.i = i; grid.appendChild(d); cells.push(d); }
grid.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
const gens = {};
for (const i of [DOCK + 1, DOCK + 4]) { const g = S.cells[i]; const b = document.createElement('button'); b.className = 'gen'; b.dataset.i = i; b.innerHTML = `<span class="plate"></span><img src="${ART('gen-' + g.g)}"><span class="pips">${'<i></i>'.repeat(6)}</span>`; dock.appendChild(b); gens[i] = b; }
function drawGen(i) { const n = S.cells[i].n; gens[i].querySelectorAll('.pips i').forEach((p, k) => p.classList.toggle('on', k < n)); }
function draw(i) { if (i >= DOCK) return drawGen(i); const x = S.cells[i], d = cells[i]; d.innerHTML = x?.k === 'item' ? `<img class="pc" src="${ART(x.c + x.t)}">` : ''; }
for (let i = 0; i < ROWS * COLS; i++) draw(i); Object.keys(gens).forEach(i => drawGen(+i));
const rectOf = el => { const r = el.getBoundingClientRect(), a = app.getBoundingClientRect(); return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2, w: r.width }; };
const elAt = i => (i >= DOCK ? gens[i] : cells[i]);

// plaque over the site
const plaque = document.createElement('div'); plaque.className = 'plaque'; worldEl.appendChild(plaque);
function drawPlaque() { const g = slice.cur(); if (!g) { plaque.remove(); return; } plaque.innerHTML = `<b>${g.name}</b>` + g.needs.map((n, k) => `<span class="n${g.done[k] ? ' ok' : ''}"><img src="${ART(n.c + n.t)}"></span>`).join(''); }
drawPlaque();

// ------------------------------------------------------------------ juice (DOM)
function flyImg(src, from, to, dur, { size = 70, h = 120, spin = 0, scale1 = 1 } = {}) {
  const im = document.createElement('img'); im.className = 'fly'; im.src = src; im.style.width = im.style.height = size + 'px'; app.appendChild(im);
  return tween(dur, k => { const e = ease.inOut(k); const x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e - Math.sin(Math.PI * e) * h; const s = 1 + (scale1 - 1) * e; im.style.transform = `translate(${x - size / 2}px, ${y - size / 2}px) rotate(${spin * e}deg) scale(${s})`; }, () => im.remove());
}
function sparks(p, n = 14, cols = ['#ffd34d', '#ffffff', '#ff9d3d']) {
  for (let k = 0; k < n; k++) { const s = document.createElement('i'); s.className = 'spark'; s.style.background = cols[k % cols.length]; app.appendChild(s); const a = Math.random() * 6.28, v = 60 + Math.random() * 90, vy = -120 - Math.random() * 120;
    tween(700, t => { s.style.transform = `translate(${p.x + Math.cos(a) * v * t}px, ${p.y + vy * t + 380 * t * t}px) rotate(${t * 600}deg)`; s.style.opacity = 1 - t; }, () => s.remove()); }
}
function flash(p, size) { const f = document.createElement('i'); f.className = 'flash'; app.appendChild(f); tween(300, k => { const s = size * (0.6 + k * 1.2); f.style.width = f.style.height = s + 'px'; f.style.transform = `translate(${p.x - s / 2}px, ${p.y - s / 2}px)`; f.style.opacity = 1 - k; }, () => f.remove()); const r = document.createElement('i'); r.className = 'ring'; app.appendChild(r); tween(420, k => { const s = size * (0.5 + ease.out(k) * 1.4); r.style.width = r.style.height = s + 'px'; r.style.transform = `translate(${p.x - s / 2}px, ${p.y - s / 2}px)`; r.style.opacity = 1 - k; }, () => r.remove()); }
function shakeBench(a = 6) { tween(260, k => { $('bench').style.transform = `translate(${(Math.random() - 0.5) * a * (1 - k)}px, ${(Math.random() - 0.5) * a * (1 - k)}px)`; }, () => { $('bench').style.transform = ''; }); }
function nameAt(p, t) { const d = document.createElement('div'); d.className = 'name'; d.textContent = t; d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; app.appendChild(d); setTimeout(() => d.remove(), 1000); }
function toast(t, sub) { const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); app.appendChild(d); requestAnimationFrame(() => d.classList.add('show')); setTimeout(() => { d.classList.remove('show'); setTimeout(() => d.remove(), 400); }, 2400); }
const pop = (el, amt = 0.3, dur = 380) => { const im = el.querySelector('.pc') || el.querySelector('img'); if (!im) return; tween(dur, k => { const s = Math.sin(k * Math.PI) * amt * (1 - k); im.style.transform = `scale(${1 + s}, ${1 - s})`; }, () => { im.style.transform = ''; }); };

slice.on('make', async ({ from, to, item }) => {
  sfx.make(MAT[item.c]); drawGen(from); gens[from].classList.add('press'); setTimeout(() => gens[from].classList.remove('press'), 120);
  const a = rectOf(gens[from]), b = rectOf(cells[to]);
  await flyImg(ART(item.c + item.t), { x: a.x, y: a.y - 20 }, b, 420, { size: b.w * 1.12, h: 90, spin: 360 });
  draw(to); pop(cells[to], 0.3); sparks(b, 5, ['#c8a67a', '#9c7a52']);
});
slice.on('recharge', ({ i }) => { drawGen(i); sfx.coin(2); });
slice.on('empty', () => sfx.reject());
slice.on('merge', async ({ from, at: to, item }) => {
  const a = rectOf(cells[from]), b = rectOf(cells[to]); sfx.merge(item.t, MAT[item.c]);
  draw(from); cells[to].innerHTML = '';
  await flyImg(ART(item.c + (item.t - 1)), a, b, 110, { size: b.w * 1.1, h: 0 });
  draw(to); const im = cells[to].querySelector('.pc'); flash(b, b.w * 1.6); sparks(b, 12 + item.t * 4); shakeBench(3 + item.t * 2);
  tween(420, k => { im.style.transform = `scale(${0.2 + 0.8 * ease.elastic(k)})`; }, () => { im.style.transform = ''; });
  nameAt({ x: b.x, y: b.y - b.w * 0.6 }, slice.NAMES[item.c + item.t]);
});
slice.on('move', ({ from, to }) => { draw(from); draw(to); sfx.drop(); });
slice.on('swap', ({ a, b }) => { draw(a); draw(b); sfx.drop(); });
slice.on('reject', ({ i }) => { sfx.reject(); const im = cells[i].querySelector('.pc'); tween(300, k => { im.style.transform = `translateX(${Math.sin(k * 20) * 6 * (1 - k)}px)`; }); });
slice.on('deliver', async ({ i, goal, item }) => {
  const a = rectOf(cells[i]); draw(i); sfx.whoosh(); drawPlaque();
  const wr = worldEl.getBoundingClientRect(), ar = app.getBoundingClientRect();
  const tgt3 = goal.id === 'order' ? truck.position.clone().setY(1.2) : siteC.clone().setY(H * 0.7);
  const q = project(tgt3), b = { x: q.x + wr.left - ar.left, y: q.y + wr.top - ar.top };
  await flyImg(ART(item.c + item.t), a, b, 650, { size: a.w * 1.1, h: 160, spin: 540, scale1: 0.4 });
  if (goal.id === 'toyshop') {
    prog = goal.done.filter(Boolean).length / goal.needs.length;
    for (let k = 0; k < 6; k++) setTimeout(() => { sfx.hammer(k); parts.burst(siteC.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, shown * H, (Math.random() - 0.5) * 2)), { count: 6, colors: ['#ffe27a', '#fff'], speed: 1.5, up: 2.5, size: 0.06, life: 0.5 }); smoke.puff(siteC.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0.2, 1.2)), { size: 1.2, rise: 0.3, life: 1.4, color: '#e3d5b8' }); }, k * 130);
  } else sfx.deliver();
});
slice.on('complete', async ({ goal }) => {
  if (goal.id === 'toyshop') {
    setTimeout(() => {
      sfx.fanfare(); frameL.visible = false; zoom = 1;
      for (let k = 0; k < 5; k++) setTimeout(() => parts.burst(siteC.clone().setY(H + 0.5), { count: 40, colors: ['#f2b82e', '#d9603f', '#2f9e8f', '#fff', '#7cc4ff'], speed: 4, up: 7, size: 0.12, life: 2, grav: 7 }), k * 150);
      tween(2200, k => { zoom = 1 + Math.sin(Math.PI * k) * 0.45; });
      toast('Toy Workshop built!', 'The Toy Press is ready');
      setTimeout(() => { sfx.whoosh(); tween(1400, k => { truck.position.x = -14 + (-3.2 + 14) * ease.out(k); }); drawPlaque(); }, 2600);
    }, 900);
  } else {
    sfx.coin(0); setTimeout(() => sfx.coin(1), 90); $('coins').textContent = S.coins; toast('Order shipped!', '+12 coins');
    tween(1500, k => { truck.position.x = -3.2 + ease.in(k) * 14; });
  }
});

// ------------------------------------------------------------------ input
let press = null, lastInput = performance.now(), dragImg = null;
const cellFromPoint = (x, y) => { const el = document.elementFromPoint(x, y); if (el?.closest?.('#world')) return 'world'; const c = el?.closest?.('.cell, .gen'); return c ? +c.dataset.i : -1; };
app.addEventListener('pointerdown', e => {
  unlock(); sfx.ambience(true); lastInput = performance.now();
  const i = cellFromPoint(e.clientX, e.clientY); if (typeof i !== 'number' || i < 0) return;
  press = { i, x: e.clientX, y: e.clientY, drag: false, id: e.pointerId };
  if (S.cells[i]?.k === 'item') { cells[i].classList.add('lift'); sfx.pick(); }
});
addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) return;
  if (!press.drag && S.cells[press.i]?.k === 'item' && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) {
    press.drag = true; const x = S.cells[press.i], r = cells[press.i].getBoundingClientRect();
    dragImg = document.createElement('img'); dragImg.className = 'fly'; dragImg.src = ART(x.c + x.t); dragImg.style.width = dragImg.style.height = r.width * 1.25 + 'px'; app.appendChild(dragImg); cells[press.i].querySelector('.pc').style.opacity = 0.25;
  }
  if (press.drag) { const a = app.getBoundingClientRect(), s = parseFloat(dragImg.style.width); dragImg.style.transform = `translate(${e.clientX - a.left - s / 2}px, ${e.clientY - a.top - s * 0.75}px)`; }
});
addEventListener('pointerup', e => {
  if (!press || e.pointerId !== press.id) return; const p = press; press = null; lastInput = performance.now(); cells[p.i]?.classList.remove('lift');
  if (p.drag) {
    dragImg.remove(); dragImg = null; const im = cells[p.i].querySelector('.pc'); if (im) im.style.opacity = '';
    const j = cellFromPoint(e.clientX, e.clientY);
    if (j === 'world') { if (slice.deliver(p.i) < 0) {} return; }
    if (typeof j === 'number' && j >= 0 && j < DOCK) { if (slice.drop(p.i, j) === 'none') sfx.drop(); } else sfx.drop();
    return;
  }
  const x = S.cells[p.i];
  if (x?.k === 'gen') { slice.make(p.i); return; }
  if (x?.k === 'item') { if (slice.need(x) >= 0) slice.deliver(p.i); else { sfx.tap(); const r = rectOf(cells[p.i]); nameAt({ x: r.x, y: r.y - r.w * 0.6 }, slice.NAMES[x.c + x.t]); } }
});

// ------------------------------------------------------------------ loop
let last = performance.now(), zoom = 1;
const chimney = new THREE.Vector3(-7.7, 3.05, 0.6);
addEventListener('resize', fitCam); fitCam();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
  stepTweens(now); parts.update(dt); smoke.update(dt);
  shown += (prog - shown) * Math.min(1, dt * 2.2); clip.constant = 0.001 + shown * (H + 0.05);
  if (crane && frameL.visible) crane.rotation.y = 0.5 + Math.sin(t * 0.5) * 0.4;
  if (Math.random() < dt * 1.5) smoke.puff(chimney, { size: 0.9, rise: 0.8, life: 2.6 });
  // a van loops along the road all the time: the street is alive
  cam.zoom = zoom; cam.updateProjectionMatrix();
  const f = focus.clone().lerp(siteC, (zoom - 1) * 1.2);
  const el = THREE.MathUtils.degToRad(42); cam.position.set(f.x, f.y + Math.sin(el) * 30, f.z + Math.cos(el) * 30); cam.lookAt(f);
  renderer.render(scene, cam);
  const g = slice.cur(); if (g) { const q = project(g.id === 'order' ? truck.position.clone().setY(1.6) : siteC.clone().setY(H + 0.6)); plaque.style.left = q.x + 'px'; plaque.style.top = q.y + 'px'; }
  // hint: after a pause, the useful part(s) glow (no hand, no text)
  document.querySelectorAll('.want').forEach(c => c.classList.remove('want'));
  if (now - lastInput > 3500) { const h = slice.hint(); if (h) (h.k === 'merge' ? [h.a, h.b] : [h.i]).forEach(i => (i >= DOCK ? null : cells[i].classList.add('want'))); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__proto = { slice, pt: i => { const r = (i >= DOCK ? gens[i] : cells[i]).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sitePt: () => { const r = worldEl.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.4 }; } };
