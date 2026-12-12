// Pocket Foundry — Toy Factory vertical slice (presentation layer).
// Rules live in core.mjs; this file is input, rendering and feel.
import * as C from './core.mjs';
import { sfx, unlockAudio, setMuted, buzz, setHaptics } from '../v4/factory-audio.mjs';
import { createTelemetry } from '../v4/factory-telemetry.mjs';

const $ = id => document.getElementById(id);
const ART = k => globalThis.PF_ASSETS?.[k] || `assets/${k}.webp`; // the offline build inlines the art
const itemArt = x => x.k === 'gen' ? ART('gen-' + x.g) : x.k === 'box' ? ART('world-mystery') : ART(x.c + x.t);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) document.body.classList.add('reduced');
const debug = new URLSearchParams(location.search).has('debug');
const tel = createTelemetry('pf5-telemetry', C.VERSION);

// ---------------------------------------------------------------- state
let state = load();
let prefs = JSON.parse(localStorage.getItem('pf5-prefs') || '{"muted":false}');
setMuted(prefs.muted); setHaptics(true);
function load() {
  if (new URLSearchParams(location.search).has('reset')) localStorage.removeItem(C.SAVE_KEY);
  return C.validate(localStorage.getItem(C.SAVE_KEY)) || C.createState();
}
function save() { try { localStorage.setItem(C.SAVE_KEY, JSON.stringify(state)); } catch { /* storage full: play on */ } tel.save(); }

// ---------------------------------------------------------------- layout
const grid = $('grid'), app = $('app'), fx = $('fx');
const cells = [];
for (let i = 0; i < C.N; i++) {
  const d = document.createElement('div');
  const [r, c] = C.rc(i);
  d.className = 'cell' + ((r + c) % 2 ? ' alt' : '');
  d.dataset.i = i;
  grid.appendChild(d); cells.push(d);
}
function layout() {
  const H = app.clientHeight, W = app.clientWidth;
  const short = H < 700;
  app.classList.toggle('short', short);
  const worldH = Math.round(Math.min(short ? Math.max(H * 0.25, 128) : Math.max(H * 0.3, 170), W * 0.72));
  app.style.setProperty('--worldH', worldH + 'px');
  const dockH = document.querySelector('.dock').offsetHeight || 58;
  const availH = H - worldH - dockH - 30, availW = W - 16 - 26;
  const cell = Math.floor(Math.min((availW - 6 * 3) / 7, (availH - 8 * 3) / 9));
  grid.style.setProperty('--cell', cell + 'px');
  // keep the dock + road in view: diorama scaled to the world box
  const stageW = Math.min(W * 1.02, worldH * 1.62);
  app.style.setProperty('--stageW', stageW + 'px');
  app.style.setProperty('--stageTop', (worldH - stageW * 809 / 1144) * 0.5 + 6 + 'px');
}
addEventListener('resize', layout); layout();

// ---------------------------------------------------------------- render board
function renderCell(i, cls) {
  const x = state.cells[i], d = cells[i];
  d.classList.toggle('gen', x?.k === 'gen'); d.classList.toggle('box', x?.k === 'box');
  const key = x ? itemArt(x) : '';
  let img = d.querySelector('.pc');
  if (!x) { if (img) img.remove(); d.removeAttribute('aria-label'); return; }
  if (!img) { img = document.createElement('img'); img.className = 'pc'; img.alt = ''; img.draggable = false; d.appendChild(img); }
  if (img.dataset.k !== key) { img.src = key; img.dataset.k = key; }
  d.setAttribute('aria-label', x.k === 'gen' ? 'Generator' : x.k === 'box' ? 'Mystery box' : C.itemName(x.c, x.t));
  if (cls) { img.classList.remove('born', 'land', 'squash'); void img.offsetWidth; img.classList.add(cls); }
}
function renderBoard() { for (let i = 0; i < C.N; i++) renderCell(i); markWants(); }
function markWants() {
  const want = new Set();
  for (const o of state.orders) { const cs = C.orderCells(state, o); if (cs) cs.forEach(i => want.add(i)); }
  cells.forEach((d, i) => d.classList.toggle('want', want.has(i)));
  for (const o of state.orders) { const b = bubbles.get(o.slot); if (b) updateBubble(b, o); }
}

// ---------------------------------------------------------------- HUD
let shownCoins = state.coins;
function renderHud(animate) {
  $('lvlNum').textContent = state.level;
  const lo = C.LEVEL_XP[state.level - 1] ?? 0, hi = C.LEVEL_XP[state.level] ?? lo + 100;
  $('xpFill').style.width = Math.min(100, (state.xp - lo) / (hi - lo) * 100) + '%';
  if (!animate) { shownCoins = state.coins; $('coins').textContent = shownCoins; }
  $('mute').classList.toggle('off', prefs.muted);
}
function countCoins() {
  const target = state.coins;
  const step = () => { if (shownCoins === target) return; shownCoins += Math.max(1, Math.ceil((target - shownCoins) / 6)) * Math.sign(target - shownCoins); if (Math.abs(target - shownCoins) < 1) shownCoins = target; $('coins').textContent = shownCoins; requestAnimationFrame(step); };
  step(); const p = $('coinPill'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump');
}

// ---------------------------------------------------------------- world: vehicles, smoke, belt
const SLOTS = {
  // positions in % of the diorama stage; vehicles drive along the road vector
  truck: { x: 44, y: 47, w: 30, art: 'world-truck', bi: 1 },
  van: { x: 9, y: 40, w: 19, art: 'world-van', bi: 0.86 }
};
const ROAD = { dx: 0.936, dy: 0.351 };
const bubbles = new Map(), vehicles = new Map();
function makeVehicle(o, enter) {
  const s = SLOTS[o.slot];
  const v = document.createElement('div'); v.className = 'veh';
  Object.assign(v.style, { left: s.x + '%', top: s.y + '%', width: s.w + '%' });
  v.innerHTML = `<img class="v" src="${ART(s.art)}" alt="" draggable="false">`;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'bubble'; b.dataset.order = o.id; b.dataset.slot = o.slot;
  b.style.setProperty('--bi', Math.round(38 * s.bi * Math.min(1.15, app.clientWidth / 390)) + 'px');
  v.appendChild(b); $('lot').appendChild(v);
  bubbles.set(o.slot, b); vehicles.set(o.slot, v);
  updateBubble(b, o, true);
  b.onclick = () => tryDeliver(o.slot);
  if (enter && !reduced) {
    const dist = 140;
    v.animate([{ transform: `translate(${-ROAD.dx * dist}%, ${-ROAD.dy * dist * 1.4}%)` }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.2,.9,.3,1.05)' });
    b.animate([{ transform: 'translateX(-50%) scale(0)' }, { transform: 'translateX(-50%) scale(0)', offset: 0.7 }, { transform: 'translateX(-50%) scale(1.15)', offset: 0.88 }, { transform: 'translateX(-50%) scale(1)' }], { duration: 1200 });
  }
}
function updateBubble(b, o, build) {
  const cs = C.orderCells(state, o);
  if (build || b.dataset.order !== String(o.id)) {
    b.dataset.order = o.id;
    b.innerHTML = o.needs.map(n => `<span class="need" data-k="${n.c + n.t}"><img src="${ART(n.c + n.t)}" alt="${C.itemName(n.c, n.t)}" draggable="false"></span>`).join('') +
      `<span class="reward"><img src="${ART('world-coin')}" alt="">${o.reward}</span>`;
    b.setAttribute('aria-label', `Order: ${o.needs.map(n => C.itemName(n.c, n.t)).join(' and ')}`);
  }
  // per-need tick: which needs are on the board right now
  const used = new Set();
  b.querySelectorAll('.need').forEach((el, k) => { const n = o.needs[k]; const i = state.cells.findIndex((x, j) => !used.has(j) && x?.k === 'item' && x.c === n.c && x.t === n.t); if (i >= 0) used.add(i); el.classList.toggle('have', i >= 0); });
  const was = b.classList.contains('ready');
  b.classList.toggle('ready', !!cs);
  if (cs && !was && !build) sfx('select');
}
function renderWorld() {
  for (const o of state.orders) if (!vehicles.has(o.slot)) makeVehicle(o, false);
}
// chimney smoke
const CHIMNEYS = [[40.6, 3.0], [47.4, 7.5]];
function puff() {
  if (document.hidden || reduced) return;
  for (const [x, y] of CHIMNEYS) { const p = document.createElement('div'); p.className = 'puff'; p.style.left = x + (Math.random() - 0.5) + '%'; p.style.top = y + '%'; $('smoke').appendChild(p); setTimeout(() => p.remove(), 3300); }
}
setInterval(puff, 900); puff();
// crates riding the conveyor bridge between the hall and the warehouse
(function belt() {
  const el = $('belt');
  for (let k = 0; k < 3; k++) { const b = document.createElement('img'); b.className = 'beltBox'; b.src = ART('crate3'); b.alt = '';
    Object.assign(b.style, { left: '55.5%', top: '31.5%', '--dx': '330%', '--dy': '120%', animationDelay: (-k * 5 / 3) + 's' }); el.appendChild(b); }
})();
// drifting clouds
for (let k = 0; k < 3; k++) { const c = document.createElement('div'); c.className = 'cloud'; Object.assign(c.style, { top: (8 + k * 13) + '%', width: (40 + k * 14) + 'px', animationDuration: (38 + k * 11) + 's', animationDelay: (-k * 13) + 's' }); $('world').insertBefore(c, $('stage')); }

// ---------------------------------------------------------------- effects
const rectOf = el => el.getBoundingClientRect();
const appRect = () => app.getBoundingClientRect();
function centerOf(el) { const r = rectOf(el), a = appRect(); return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2, w: r.width }; }
function add(cls, x, y, style = {}) { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, { left: x + 'px', top: y + 'px' }, style); fx.appendChild(d); return d; }
function burst(i, t) {
  if (reduced) return;
  const cellEl = cells[i];
  const { x, y, w } = centerOf(cellEl);
  const big = 1 + t * 0.12;
  // glow behind the new part (inside the cell, under the sprite)
  const g = document.createElement('div'); g.className = 'glowUnder'; cellEl.insertBefore(g, cellEl.firstChild);
  g.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.25)', offset: 0.25 }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 650, easing: 'ease-out' }).onfinish = () => g.remove();
  cellEl.animate([{ backgroundColor: '#fff2b8' }, { backgroundColor: '' }], { duration: 600 });
  // shockwave rings
  for (const [k, d] of [[0, 0], [1, 90]]) {
    const r = add('ring', x, y, { width: w + 'px', height: w + 'px', borderColor: k ? '#fff' : '#ffd34d' });
    r.animate([{ opacity: 1, transform: 'translate(-50%,-50%) scale(.5)', borderWidth: '7px' }, { opacity: 0, transform: `translate(-50%,-50%) scale(${(2.1 + k * 0.5) * big})`, borderWidth: '1px' }], { duration: 560, delay: d, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'backwards' }).onfinish = () => r.remove();
  }
  // star sparks and light streaks
  const n = 12 + t * 2, cols = ['#fff6c2', '#ffd34d', '#ffffff', ['#ffb347', '#8ee36a', '#7fdcff'][t % 3]];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.4, dist = w * (0.8 + Math.random() * 0.9) * big, sz = 9 + Math.random() * 12;
    const s = add('spark', x, y, { background: cols[k % 4], width: sz + 'px', height: sz + 'px' });
    s.animate([{ transform: 'translate(0,0) scale(.4) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * dist * 0.75}px, ${Math.sin(a) * dist * 0.75}px) scale(1.1) rotate(${Math.random() * 200}deg)`, opacity: 1, offset: 0.45 }, { transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist + 14}px) scale(.1) rotate(${Math.random() * 360}deg)`, opacity: 0 }], { duration: 560 + Math.random() * 300, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => s.remove();
  }
  if (t >= 4) app.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(3px,-2px)' }, { transform: 'translate(-3px,2px)' }, { transform: 'translate(2px,1px)' }, { transform: 'none' }], { duration: 220 });
}
function flyImg(src, from, to, { size = 48, dur = 520, arc = -60, scaleTo = 1, delay = 0 } = {}) {
  return new Promise(res => {
    const im = document.createElement('img'); im.src = src; im.className = 'fly'; im.alt = '';
    Object.assign(im.style, { width: size + 'px', height: size + 'px', left: from.x - size / 2 + 'px', top: from.y - size / 2 + 'px' }); fx.appendChild(im);
    if (reduced) { im.remove(); return res(); }
    const dx = to.x - from.x, dy = to.y - from.y;
    im.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 + arc}px) scale(${(1 + scaleTo) / 2 + 0.15})`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(${scaleTo})` }], { duration: dur, delay, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both' }).onfinish = () => { im.remove(); res(); };
  });
}
function plus(text, at) { if (reduced) return; const p = add('plus', at.x, at.y); p.textContent = text; p.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-220%) scale(1)', opacity: 0 }], { duration: 1000, easing: 'ease-out' }).onfinish = () => p.remove(); }
let toastT;
function toast(html) { const t = $('toast'); t.innerHTML = html; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }

// Discovery: a new item gets a moment of its own (tap anywhere to continue).
const discQueue = [];
function discover(c, t) { discQueue.push([c, t]); if (discQueue.length === 1) showDisc(); }
function showDisc() {
  const [c, t] = discQueue[0];
  if (t <= 1) { discQueue.shift(); if (discQueue.length) showDisc(); return; }
  sfx('milestone'); buzz('milestone'); tel.log('discover', { c, t });
  const d = document.createElement('div'); d.className = 'disc';
  const tiers = Array.from({ length: C.MAX_TIER }, (_, k) => state.seen[c + (k + 1)] ? `<i><img src="${ART(c + (k + 1))}" alt=""></i>` : '<i class="q"></i>').join('');
  d.innerHTML = `<div class="card"><div class="rays"></div><span class="tag">NEW!</span><img src="${ART(c + t)}" alt=""><b>${C.itemName(c, t)}</b><div class="tiers">${tiers}</div></div>`;
  app.appendChild(d);
  const close = () => { if (!d.isConnected) return; d.remove(); discQueue.shift(); if (discQueue.length) setTimeout(showDisc, 120); };
  d.addEventListener('pointerdown', e => { e.stopPropagation(); close(); });
  setTimeout(close, 2200);
}
function levelUp(level) {
  sfx('milestone'); buzz('milestone'); tel.log('level', { level });
  const l = document.createElement('div'); l.className = 'lvlUp'; l.innerHTML = `<b>LEVEL ${level}</b><span>New orders unlocked</span>`; app.appendChild(l);
  if (!reduced) for (let k = 0; k < 40; k++) {
    const c = add('confetti', appRect().width / 2, appRect().height * 0.42, { background: ['#ff5d3a', '#ffd34d', '#6fd650', '#4fb6ff', '#c58bff'][k % 5] });
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 180;
    c.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 260}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 1400 + Math.random() * 600, easing: 'cubic-bezier(.15,.6,.4,1)' }).onfinish = () => c.remove();
  }
  setTimeout(() => l.remove(), 1700);
}

// ---------------------------------------------------------------- actions
let combo = 0, lastMerge = 0;
function apply(r) { state = r.state; save(); }
function doDrop(from, to, viaDrag) {
  const r = C.drop(state, from, to);
  if (!r.ok) { if (r.reason === 'boxed' || r.reason === 'max') { sfx('error'); shake(to); } renderCell(from); return false; }
  apply(r);
  for (const e of r.events) {
    if (e.type === 'merged') {
      const now = performance.now(); combo = now - lastMerge < 1800 ? Math.min(combo + 1, 4) : 0; lastMerge = now;
      renderCell(from); renderCell(to, 'born'); burst(to, e.t);
      sfx('merge', { tier: e.t - 1, chain: 0, combo }); buzz(e.t >= 4 ? 'chain' : 'merge');
      if (combo >= 2) plus(`Combo ×${combo + 1}`, centerOf(cells[to]));
      tel.first('merge'); tel.log('merge', { c: e.c, t: e.t });
    } else if (e.type === 'revealed') reveal(e.at);
    else if (e.type === 'discovered') setTimeout(() => discover(e.c, e.t), 380);
    else if (e.type === 'moved' || e.type === 'swapped') { renderCell(from); renderCell(to, viaDrag ? 'land' : 'land'); sfx('click'); }
  }
  clearHint(); markWants();
  return true;
}
function reveal(i) {
  // the box bursts open, the part jumps out
  const { x, y, w } = centerOf(cells[i]);
  if (!reduced) for (let k = 0; k < 4; k++) {
    const b = add('boxBits', x, y, { width: w * 0.42 + 'px', height: w * 0.42 + 'px', background: k % 2 ? '#c99a5f' : '#b9884c', borderRadius: '4px' });
    const a = -Math.PI / 2 + (k - 1.5) * 0.7;
    b.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * w * 0.9 - w * 0.2}px, ${Math.sin(a) * w * 0.9 + w * 0.6}px) rotate(${(k - 1.5) * 160}deg)`, opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.6,.4,1)' }).onfinish = () => b.remove();
  }
  setTimeout(() => { renderCell(i, 'born'); sfx('tool'); }, 90);
  tel.log('reveal');
}
function shake(i) { const d = cells[i]; d.classList.remove('full'); void d.offsetWidth; d.classList.add('full'); }
function doSpawn(i) {
  const r = C.spawn(state, i);
  const img = cells[i].querySelector('.pc'); if (img) { img.classList.remove('squash'); void img.offsetWidth; img.classList.add('squash'); }
  if (!r.ok) { sfx('error'); buzz('error'); shake(i); toast(`<span style="padding-left:8px">Board full — merge or recycle</span>`); return; }
  apply(r);
  const e = r.events[0];
  sfx('stock'); tel.first('spawn');
  const from = centerOf(cells[i]), to = centerOf(cells[e.to]);
  cells[e.to].querySelector('.pc')?.remove();
  flyImg(ART(e.c + e.t), from, to, { size: from.w, dur: 380, arc: -from.w * 0.9 }).then(() => { renderCell(e.to, 'land'); markWants(); });
  for (const ev of r.events) if (ev.type === 'discovered') setTimeout(() => discover(ev.c, ev.t), 420);
}
let delivering = false;
async function tryDeliver(slot) {
  if (delivering) return;
  const o = state.orders.find(x => x.slot === slot); if (!o) return;
  const b = bubbles.get(slot), v = vehicles.get(slot);
  const r = C.deliver(state, o.id);
  if (!r.ok) { sfx('error'); b.animate([{ transform: 'translateX(-50%) rotate(0)' }, { transform: 'translateX(-50%) rotate(-8deg)' }, { transform: 'translateX(-50%) rotate(8deg)' }, { transform: 'translateX(-50%) rotate(0)' }], { duration: 300 }); flashNeeds(o); return; }
  delivering = true; unlockAudio();
  const ev = r.events.find(e => e.type === 'delivered');
  const target = centerOf(b);
  await Promise.all(ev.cells.map((i, k) => { const from = centerOf(cells[i]); cells[i].querySelector('.pc')?.remove(); cells[i].classList.remove('want'); return flyImg(ART(state.cells[i].c + state.cells[i].t), from, target, { size: from.w, dur: 520, arc: -80, scaleTo: 0.5, delay: k * 90 }); }));
  apply(r); renderBoard();
  sfx('ship'); buzz('build'); tel.first('deliver'); tel.log('deliver', { reward: o.reward });
  plus(`+${o.reward}`, target);
  // coins rain into the wallet
  const pill = centerOf($('coinPill'));
  const n = Math.min(10, 3 + Math.floor(o.reward / 6));
  for (let k = 0; k < n; k++) flyImg(ART('world-coin'), { x: target.x + (Math.random() - 0.5) * 30, y: target.y }, pill, { size: 28, dur: 600, arc: -90 - Math.random() * 60, scaleTo: 0.8, delay: k * 55 }).then(() => { if (k === n - 1) { countCoins(); renderHud(true); } else sfx('select'); });
  // the vehicle leaves along the road, a new one arrives
  b.animate([{ transform: 'translateX(-50%) scale(1)' }, { transform: 'translateX(-50%) scale(0)' }], { duration: 200, fill: 'forwards' });
  const leave = reduced ? null : v.animate([{ transform: 'none' }, { transform: `translate(${ROAD.dx * 160}%, ${ROAD.dy * 160 * 1.4}%)` }], { duration: 800, delay: 150, easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'forwards' });
  await (leave ? leave.finished : Promise.resolve());
  v.remove(); vehicles.delete(slot); bubbles.delete(slot);
  for (const e of r.events) {
    if (e.type === 'levelUp') levelUp(e.level);
    if (e.type === 'newGen') { setTimeout(() => { renderCell(e.at, 'born'); burst(e.at, 3); }, 500); }
  }
  const no = state.orders.find(x => x.slot === slot);
  setTimeout(() => { if (no && !vehicles.has(slot)) makeVehicle(no, true); markWants(); delivering = false; }, 250);
}
function flashNeeds(o) {
  const b = bubbles.get(o.slot);
  b.querySelectorAll('.need:not(.have) img').forEach(im => im.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 320 }));
}
function doRecycle(i) {
  const r = C.recycle(state, i); if (!r.ok) return;
  const from = centerOf(cells[i]), to = centerOf($('bin'));
  const src = itemArt(state.cells[i]); apply(r); renderCell(i);
  flyImg(src, from, to, { size: from.w, dur: 380, arc: -40, scaleTo: 0.3 }).then(() => { sfx('click'); countCoins(); renderHud(true); markWants(); });
}

// ---------------------------------------------------------------- input (pointer: touch + mouse)
let press = null, drag = null, selected = -1;
const cellAt = (x, y) => { const el = document.elementFromPoint(x, y); return el?.closest?.('.cell') ? +el.closest('.cell').dataset.i : -1; };
const targetAt = (x, y) => { const el = document.elementFromPoint(x, y); if (el?.closest?.('#bin')) return { bin: true }; const b = el?.closest?.('.bubble'); if (b) return { slot: b.dataset.slot }; const c = el?.closest?.('.cell'); return c ? { cell: +c.dataset.i } : {}; };
grid.addEventListener('pointerdown', e => {
  const i = cellAt(e.clientX, e.clientY); if (i < 0) return;
  unlockAudio(); tel.input(); idle();
  const x = state.cells[i];
  press = { i, x0: e.clientX, y0: e.clientY, id: e.pointerId, item: x };
  grid.setPointerCapture?.(e.pointerId);
});
addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) return;
  const dx = e.clientX - press.x0, dy = e.clientY - press.y0;
  if (!drag && press.item && press.item.k !== 'box' && Math.hypot(dx, dy) > 7) startDrag(e);
  if (drag) moveDrag(e);
});
addEventListener('pointerup', e => { if (!press || e.pointerId !== press.id) return; if (drag) endDrag(e); else tap(press.i); press = null; });
addEventListener('pointercancel', () => { if (drag) cancelDrag(); press = null; });
function startDrag(e) {
  const i = press.i, d = cells[i];
  clearSel();
  const im = document.createElement('img'); im.src = itemArt(state.cells[i]); im.className = 'drag'; im.alt = '';
  const w = d.getBoundingClientRect().width * 1.1; Object.assign(im.style, { width: w + 'px', height: w + 'px' }); document.body.appendChild(im);
  d.classList.add('lift'); drag = { i, im, over: null };
  sfx('select'); buzz('tool');
  // show every merge partner while lifting
  state.cells.forEach((x, k) => { if (k !== i && C.canMerge(state.cells[i], x)) cells[k].classList.add('pair'); });
  moveDrag(e);
}
function moveDrag(e) {
  drag.im.style.left = e.clientX + 'px'; drag.im.style.top = e.clientY + 'px';
  const t = targetAt(e.clientX, e.clientY), key = JSON.stringify(t);
  if (key === drag.key) return; drag.key = key;
  cells.forEach(c => c.classList.remove('can', 'swap')); $('bin').classList.remove('hot'); bubbles.forEach(b => b.classList.remove('hot'));
  if (t.cell !== undefined && t.cell !== drag.i) { if (C.canMerge(state.cells[drag.i], state.cells[t.cell])) { cells[t.cell].classList.add('can'); buzz('tool'); } else if (state.cells[t.cell]?.k !== 'box') cells[t.cell].classList.add('swap'); }
  if (t.bin && state.cells[drag.i]?.k === 'item') $('bin').classList.add('hot');
  if (t.slot) bubbles.get(t.slot)?.classList.add('hot');
}
function endDrag(e) {
  const t = targetAt(e.clientX, e.clientY), from = drag.i, im = drag.im;
  cells.forEach(c => c.classList.remove('can', 'swap', 'lift', 'pair')); $('bin').classList.remove('hot'); bubbles.forEach(b => b.classList.remove('hot'));
  drag = null;
  if (t.cell !== undefined && t.cell !== from) {
    const merge = C.canMerge(state.cells[from], state.cells[t.cell]);
    if (merge && !reduced) {
      // the dragged part snaps into its partner before they fuse
      const r = rectOf(cells[t.cell]);
      im.animate([{ left: im.style.left, top: im.style.top }, { left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px', transform: 'translate(-50%,-50%) scale(.9)' }], { duration: 90, fill: 'forwards' }).onfinish = () => { im.remove(); doDrop(from, t.cell, true); };
      return;
    }
    im.remove(); doDrop(from, t.cell, true); return;
  }
  im.remove();
  if (t.bin) return doRecycle(from);
  if (t.slot) { renderCell(from); return tryDeliver(t.slot); }
  renderCell(from); // dropped nowhere: snap back
  sfx('click');
}
function cancelDrag() { drag.im.remove(); cells.forEach(c => c.classList.remove('can', 'swap', 'lift', 'pair')); renderCell(drag.i); drag = null; }
function clearSel() { if (selected >= 0) cells[selected].classList.remove('sel'); selected = -1; }
function tap(i) {
  const x = state.cells[i];
  if (x?.k === 'gen') { clearSel(); return doSpawn(i); }
  if (x?.k === 'box') { sfx('error'); shake(i); toast(`<img src="${ART('world-mystery')}" alt=""><span>Merge next to it to open</span>`); return; }
  // tap-tap merge / move, for players who do not drag
  if (selected >= 0 && selected !== i) {
    const from = selected; clearSel();
    if (C.canMerge(state.cells[from], x) || !x) { doDrop(from, i, false); return; }
  }
  clearSel();
  if (x) { selected = i; cells[i].classList.add('sel'); sfx('select'); toast(`<img src="${ART(x.c + x.t)}" alt=""><span><small>LEVEL ${x.t}</small>${C.itemName(x.c, x.t)}</span>`); }
}

// ---------------------------------------------------------------- hints
let idleT, hinted = [], hand = null;
function clearHint() { hinted.forEach(i => cells[i].classList.remove('hint')); hinted = []; if (hand) { hand.remove(); hand = null; } }
function idle() { clearHint(); clearTimeout(idleT); idleT = setTimeout(showHint, state.stats.merges ? 6000 : 1200); }
function showHint() {
  if (drag || document.querySelector('.disc')) return idle();
  // a ready order is the best hint
  const ready = state.orders.find(o => C.orderCells(state, o));
  if (ready && state.stats.delivered < 2) { const b = bubbles.get(ready.slot); if (b) { pointHand(centerOf(b), null); return; } }
  const p = C.hintPair(state);
  if (!p) return;
  hinted = p; p.forEach(i => cells[i].classList.add('hint'));
  if (state.stats.merges < 3) pointHand(centerOf(cells[p[0]]), centerOf(cells[p[1]]));
}
function pointHand(a, b) {
  if (reduced) return;
  hand = document.createElement('div'); hand.className = 'hand';
  hand.innerHTML = '<svg viewBox="0 0 48 48"><path d="M19 4c2 0 3.5 1.5 3.5 3.5V20l1.2-.6c1.6-.8 3.6-.1 4.3 1.6l.3.6 1.3-.5c1.7-.6 3.5.3 4.1 2l.2.5 1-.3c1.8-.5 3.6.6 4 2.4l1.6 7.4c.6 3-.3 6.2-2.5 8.4L34 44H18l-7.4-10.4a3.5 3.5 0 0 1 4.9-4.9l.5.4V7.5C16 5.5 17.3 4 19 4z" fill="#fff" stroke="#3a2a1e" stroke-width="2.4" stroke-linejoin="round"/></svg>';
  Object.assign(hand.style, { left: a.x - 10 + 'px', top: a.y + 'px' }); fx.appendChild(hand);
  const kf = b ? [{ transform: 'translate(0,0) scale(1)' }, { transform: 'translate(0,0) scale(.85)', offset: 0.15 }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(.85)`, offset: 0.65 }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(1)`, opacity: 1, offset: 0.8 }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(1)`, opacity: 0 }]
    : [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-6px) scale(.85)' }, { transform: 'translateY(0) scale(1)' }];
  hand.animate(kf, { duration: b ? 1700 : 800, iterations: Infinity });
}

// ---------------------------------------------------------------- settings
$('mute').onclick = () => { prefs.muted = !prefs.muted; setMuted(prefs.muted); localStorage.setItem('pf5-prefs', JSON.stringify(prefs)); renderHud(); if (!prefs.muted) sfx('select'); };
$('restart').onclick = () => { if (confirm('Start a new workshop? Your current board is lost.')) { localStorage.removeItem(C.SAVE_KEY); location.reload(); } };
document.addEventListener('keydown', e => { if (e.key === 'Escape') { clearSel(); document.querySelector('.disc')?.dispatchEvent(new Event('pointerdown')); } });
addEventListener('visibilitychange', () => { if (document.hidden) save(); });
setInterval(() => tel.tick(1000, !document.hidden), 1000);

// ---------------------------------------------------------------- boot
renderBoard(); renderWorld(); renderHud(); markWants(); idle();
if (debug) window.__pf5 = { get state() { return state; }, C, drop: (a, b) => doDrop(a, b, false), spawn: doSpawn, deliver: tryDeliver, tap, telemetry: () => JSON.parse(tel.export()) };
