// Pocket Foundry: Toy Factory (presentation layer).
// Rules live in core.mjs. This file is input, the living factory, and feel.
// Every action applies its new state at once, then plays its events in order.
import * as C from './core.mjs';
import { ASPECT, ANCHORS } from './factory-anchors.mjs';
import { sfx, unlockAudio, setMuted, buzz, setHaptics } from './audio.mjs';
import { createTelemetry } from '../v4/factory-telemetry.mjs';

const $ = id => document.getElementById(id);
const ART = k => globalThis.PF_ASSETS?.[k] || `assets/${k}.webp`; // the offline build inlines the art
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) document.body.classList.add('reduced');
const params = new URLSearchParams(location.search);
const debug = params.has('debug');
const tel = createTelemetry('pf6-telemetry', C.VERSION);
const wait = ms => new Promise(r => setTimeout(r, reduced ? Math.min(ms, 40) : ms));
const CHAIN_FX = { gear: ['#fff6c2', '#ffd34d', '#ffffff', '#ffb347'], crate: ['#fff1d6', '#ffb35c', '#ffffff', '#ff8f3a'], power: ['#e9fdff', '#7fe9ff', '#ffffff', '#5fb8ff'], toy: ['#ffe3f1', '#ff7ab8', '#ffffff', '#ffd34d', '#7fe0ff', '#9be86a'] };

// ---------------------------------------------------------------- state
let state = load();
let prefs = JSON.parse(localStorage.getItem('pf6-prefs') || '{"muted":false}');
setMuted(prefs.muted); setHaptics(true);
function load() {
  if (params.has('reset')) localStorage.removeItem(C.SAVE_KEY);
  return C.validate(localStorage.getItem(C.SAVE_KEY)) || C.createState();
}
function save() { try { localStorage.setItem(C.SAVE_KEY, JSON.stringify(state)); } catch { /* storage full: play on */ } tel.save(); }
function apply(r) { state = r.state; save(); }
const artOf = x => !x ? '' : x.k === 'gen' ? ART('gen-' + x.g + (x.lv >= 2 ? '2' : '')) : x.k === 'mach' ? ART(state.powered ? 'mach-press2' : 'mach-press')
  : x.k === 'box' ? ART(x.hp > 1 ? 'mach-ironbox' : 'world-mystery') : x.k === 'gift' ? ART('mach-gift') : ART(x.c + x.t);
const nameOf = x => x.k === 'gen' ? 'Producer' : x.k === 'mach' ? 'Toy Press' : x.k === 'box' ? 'Mystery box' : x.k === 'gift' ? 'Gift' : C.itemName(x.c, x.t);

// ---------------------------------------------------------------- layout
const grid = $('grid'), app = $('app'), fx = $('fx'), stage = $('stage');
const cells = [];
for (let i = 0; i < C.N; i++) {
  const d = document.createElement('div'); const [r, c] = C.rc(i);
  d.className = 'cell' + ((r + c) % 2 ? ' alt' : ''); d.dataset.i = i; grid.appendChild(d); cells.push(d);
}
function layout() {
  const H = app.clientHeight, W = app.clientWidth, short = H < 700;
  app.classList.toggle('short', short);
  const worldH = Math.round(Math.min(Math.max(H * (short ? 0.27 : 0.31), short ? 140 : 190), W * 0.78));
  app.style.setProperty('--worldH', worldH + 'px');
  const dockH = document.querySelector('.dock').offsetHeight || 58;
  const availH = H - worldH - dockH - 30, availW = W - 16 - 26;
  const cell = Math.floor(Math.min((availW - 6 * 3) / 7, (availH - 8 * 3) / 9));
  grid.style.setProperty('--cell', cell + 'px');
  // the island fills the band; its far left/right tips may crop, the road stays in view
  const stageW = Math.min(W * 1.24, (worldH - 4) * ASPECT), stageH = stageW / ASPECT;
  stage.style.width = stageW + 'px'; stage.style.height = stageH + 'px';
  stage.style.top = worldH - stageH - 2 + 'px';
  for (const [slot, v] of vehicles) v.querySelector('.bubble').style.setProperty('--bi', bubbleSize(slot) + 'px');
}

// ---------------------------------------------------------------- board rendering
function setArt(i, key, cls) {
  const d = cells[i]; let img = d.querySelector('.pc');
  if (!key) { if (img) img.remove(); return; }
  if (!img) { img = document.createElement('img'); img.className = 'pc'; img.alt = ''; img.draggable = false; d.appendChild(img); }
  if (img.dataset.k !== key) { img.src = key; img.dataset.k = key; }
  if (cls) { img.classList.remove('born', 'land', 'squash', 'pop'); void img.offsetWidth; img.classList.add(cls); }
}
function renderCell(i, cls) {
  const x = state.cells[i], d = cells[i];
  for (const k of ['gen', 'box', 'mach', 'gift', 'iron']) d.classList.remove(k);
  if (x) { d.classList.add(x.k); if (x.k === 'box' && x.hp > 1) d.classList.add('iron'); }
  setArt(i, artOf(x), cls);
  let slots = d.querySelector('.slots');
  if (x?.k === 'mach') {
    if (!slots) { slots = document.createElement('div'); slots.className = 'slots'; d.appendChild(slots); }
    slots.innerHTML = C.PRESS_INPUTS.map(c => `<i class="${x.load[c] ? 'on' : ''}"><img src="${ART(c + (x.load[c] || 1))}" alt=""></i>`).join('');
  } else if (slots) slots.remove();
  if (x) d.setAttribute('aria-label', nameOf(x)); else d.removeAttribute('aria-label');
}
function renderBoard() { for (let i = 0; i < C.N; i++) renderCell(i); markWants(); }
function markWants() {
  const want = new Set();
  for (const o of state.orders) { const cs = C.orderCells(state, o); if (cs) cs.forEach(i => want.add(i)); }
  cells.forEach((d, i) => d.classList.toggle('want', want.has(i)));
  for (const o of state.orders) { const v = vehicles.get(o.slot); if (v && v.dataset.order === String(o.id)) updateBubble(v.querySelector('.bubble'), o); }
  renderSign();
}

// ---------------------------------------------------------------- HUD
let shownCoins = state.coins;
function renderHud(animate) {
  $('lvlNum').textContent = state.level;
  const lo = C.LEVEL_XP[state.level - 1] ?? 0, hi = C.LEVEL_XP[state.level] ?? lo + 300;
  $('xpFill').style.width = Math.min(100, (state.xp - lo) / (hi - lo) * 100) + '%';
  if (!animate) { shownCoins = state.coins; $('coins').textContent = shownCoins; }
  $('mute').classList.toggle('off', prefs.muted);
  renderSign();
}
function countCoins() {
  const target = state.coins;
  const step = () => { if (shownCoins === target) return; shownCoins += Math.max(1, Math.ceil(Math.abs(target - shownCoins) / 6)) * Math.sign(target - shownCoins); $('coins').textContent = shownCoins; requestAnimationFrame(step); };
  step(); bump($('coinPill'));
}
const bump = el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };

// ---------------------------------------------------------------- the factory island
const pos = (el, [x, y]) => { el.style.left = x + '%'; el.style.top = y + '%'; return el; };
function stagePoint(name) { const [x, y] = ANCHORS[name]; const r = stage.getBoundingClientRect(), a = app.getBoundingClientRect(); return { x: r.left - a.left + r.width * x / 100, y: r.top - a.top + r.height * y / 100, w: r.width * 0.08 }; }
const layers = new Map();
function layer(name, on) {
  let im = layers.get(name);
  if (on && !im) { im = document.createElement('img'); im.className = 'layer'; im.alt = ''; im.draggable = false; im.src = ART('layer-' + name); im.dataset.layer = name; $('layers').appendChild(im); layers.set(name, im); sortLayers(); }
  if (!on && im) { im.remove(); layers.delete(name); }
  return im;
}
// later buildings in the list sit in front (the art was drawn back to front)
const ORDER = ['base', ...C.PROJECTS.flatMap(p => ['plot-' + p.id, 'bld-' + p.id])];
function sortLayers() { [...layers.values()].sort((a, b) => ORDER.indexOf(a.dataset.layer) - ORDER.indexOf(b.dataset.layer)).forEach(im => $('layers').appendChild(im)); }
function renderIsland() {
  layer('base', true);
  const next = C.nextProject(state);
  for (const p of C.PROJECTS) { layer('bld-' + p.id, state.built.includes(p.id)); layer('plot-' + p.id, next?.id === p.id); }
  renderLife();
  renderSign();
}
// Build sign floating over the next lot: what it is, what it costs, how close you are.
let signEl = null;
// a few lots sit behind a parked truck: lift their sign clear of the order bubble
const SIGN_NUDGE = { machine: [6, -5], rocket: [9, -12] };
function renderSign() {
  const p = C.nextProject(state);
  if (!p) { signEl?.remove(); signEl = null; return; }
  if (building) { if (signEl) signEl.style.display = 'none'; return; }
  if (!signEl || signEl.dataset.id !== p.id) {
    signEl?.remove();
    signEl = document.createElement('button'); signEl.type = 'button'; signEl.className = 'site'; signEl.dataset.id = p.id;
    signEl.innerHTML = `<img src="${ART('icon-' + p.id)}" alt=""><span class="bar"><i></i></span><span class="cost"><img src="${ART('world-coin')}" alt=""><b></b></span><span class="go">BUILD</span>`;
    signEl.setAttribute('aria-label', `Build ${p.name}: ${p.does}`);
    signEl.onclick = e => { e.stopPropagation(); doBuild(); };
    const [x, y] = ANCHORS['site-' + p.id], [nx, ny] = SIGN_NUDGE[p.id] || [0, 0];
    $('signs').appendChild(pos(signEl, [x + nx, y + ny]));
  }
  signEl.style.display = '';
  const k = Math.min(1, state.coins / p.cost), ready = k >= 1;
  signEl.querySelector('.bar i').style.width = k * 100 + '%';
  signEl.querySelector('.cost b').textContent = ready ? p.cost : `${state.coins}/${p.cost}`;
  if (ready && !signEl.classList.contains('ready')) { signEl.classList.add('ready'); sfx('select'); }
  signEl.classList.toggle('ready', ready);
}
// Life: chimney smoke, crates on the robot line, tesla sparks, the rocket glow, clouds.
function renderLife() {
  const life = $('life'); const has = id => state.built.includes(id);
  const want = new Set(['smoke0', ...(has('machine') ? ['machine-smoke'] : []), ...(has('robot') ? ['belt'] : []), ...(has('power') ? ['tesla'] : []), ...(has('rocket') ? ['rocket'] : [])]);
  for (const el of [...life.children]) if (!want.has(el.dataset.k)) el.remove();
  for (const k of want) {
    if (life.querySelector(`[data-k="${k}"]`)) continue;
    const el = document.createElement('div'); el.dataset.k = k; life.appendChild(el);
    if (k === 'belt') { el.className = 'beltRun'; for (let n = 0; n < 3; n++) { const b = document.createElement('img'); b.src = ART(['toy1', 'crate3', 'toy4'][n]); b.alt = ''; b.className = 'onBelt'; el.appendChild(b); if (!reduced) b.animate([{ left: ANCHORS['robot-beltA'][0] + '%', top: ANCHORS['robot-beltA'][1] + '%' }, { left: ANCHORS['robot-beltB'][0] + '%', top: ANCHORS['robot-beltB'][1] + '%' }], { duration: 4200, iterations: Infinity, delay: -n * 1400 }); else pos(b, ANCHORS['robot-beltA']); } }
    else if (k === 'tesla') { el.className = 'zap'; pos(el, ANCHORS['power-tesla']); el.style.top = ANCHORS['power-tesla'][1] - 5 + '%'; }
    else if (k === 'rocket') { el.className = 'rocketGlow'; pos(el, ANCHORS['rocket-nozzle']); }
    else el.className = 'chimney', pos(el, ANCHORS[k]);
  }
}
function puff() {
  if (document.hidden || reduced) return;
  for (const c of $('life').querySelectorAll('.chimney')) { const p = document.createElement('div'); p.className = 'puff'; p.style.left = c.style.left; p.style.top = c.style.top; $('life').appendChild(p); setTimeout(() => p.remove(), 3300); }
}
setInterval(puff, 1000);
for (let k = 0; k < 3; k++) { const c = document.createElement('div'); c.className = 'cloud'; Object.assign(c.style, { top: (6 + k * 11) + '%', width: (40 + k * 14) + 'px', animationDuration: (38 + k * 11) + 's', animationDelay: (-k * 13) + 's' }); $('world').insertBefore(c, stage); }

// ---------------------------------------------------------------- trucks and orders
// parking spots along the road (0 = left end, 1 = right end), clear of the build signs
const SLOT = { van: { u: 0.12, art: 'veh-van', w: 13, bi: 0.86 }, truck: { u: 0.38, art: 'veh-truck', w: 19, bi: 1 }, pickup: { u: 0.8, art: 'veh-van', w: 13, bi: 0.86, tint: true } };
const roadAt = u => { const [ax, ay] = ANCHORS.roadL, [bx, by] = ANCHORS.roadR; return [ax + (bx - ax) * u, ay + (by - ay) * u]; };
const vehicles = new Map();
const bubbleSize = slot => Math.round(36 * SLOT[slot].bi * Math.min(1.15, app.clientWidth / 390));
function roadVec(dist) { const [ax, ay] = ANCHORS.roadL, [bx, by] = ANCHORS.roadR; const r = stage.getBoundingClientRect(); const dx = (bx - ax) * r.width / 100, dy = (by - ay) * r.height / 100, l = Math.hypot(dx, dy); return [dx / l * dist, dy / l * dist]; }
function makeVehicle(o, enter) {
  const s = SLOT[o.slot];
  const v = document.createElement('div'); v.className = 'veh' + (s.tint ? ' tint' : ''); v.dataset.order = o.id; v.dataset.slot = o.slot;
  pos(v, roadAt(s.u)); v.style.width = s.w + '%';
  v.innerHTML = `<img class="v" src="${ART(s.art)}" alt="" draggable="false">`;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'bubble'; b.dataset.slot = o.slot;
  b.style.setProperty('--bi', bubbleSize(o.slot) + 'px');
  v.appendChild(b); $('lot').appendChild(v); vehicles.set(o.slot, v);
  updateBubble(b, o, true);
  b.onclick = () => tryDeliver(o.slot);
  if (enter && !reduced) {
    const [dx, dy] = roadVec(-stage.clientWidth * 0.7);
    v.animate([{ transform: `translate(-50%,-78%) translate(${dx}px, ${dy}px)` }, { transform: 'translate(-50%,-78%)' }], { duration: 950, easing: 'cubic-bezier(.2,.9,.3,1.05)' });
    b.animate([{ transform: 'translateX(-50%) scale(0)' }, { transform: 'translateX(-50%) scale(0)', offset: 0.7 }, { transform: 'translateX(-50%) scale(1.15)', offset: 0.88 }, { transform: 'translateX(-50%) scale(1)' }], { duration: 1250 });
    setTimeout(() => sfx('arrive'), 100);
  }
}
async function leave(slot) {
  const v = vehicles.get(slot); if (!v) return; vehicles.delete(slot);
  v.querySelector('.bubble').animate([{ transform: 'translateX(-50%) scale(1)' }, { transform: 'translateX(-50%) scale(0)' }], { duration: 200, fill: 'forwards' });
  if (!reduced) { const [dx, dy] = roadVec(stage.clientWidth * 0.8); await v.animate([{ transform: 'translate(-50%,-78%)' }, { transform: `translate(-50%,-78%) translate(${dx}px, ${dy}px)` }], { duration: 800, delay: 150, easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'forwards' }).finished; }
  v.remove();
}
// Bring the vehicles in line with the orders: stale ones drive off, new ones arrive.
async function syncVehicles(enter = true) {
  const jobs = [];
  for (const [slot, v] of vehicles) { const o = state.orders.find(x => x.slot === slot); if (!o || v.dataset.order !== String(o.id)) jobs.push(leave(slot)); }
  await Promise.all(jobs);
  for (const o of state.orders) if (!vehicles.has(o.slot)) makeVehicle(o, enter);
  markWants();
}
function updateBubble(b, o, build) {
  if (build) {
    b.innerHTML = o.needs.map(n => `<span class="need"><img src="${ART(n.c + n.t)}" alt="${C.itemName(n.c, n.t)}" draggable="false"></span>`).join('') +
      `<span class="reward"><img src="${ART('world-coin')}" alt="">${o.reward}</span>`;
    b.setAttribute('aria-label', `Order: ${o.needs.map(n => C.itemName(n.c, n.t)).join(' and ')}`);
  }
  const used = new Set();
  b.querySelectorAll('.need').forEach((el, k) => { const n = o.needs[k]; const i = state.cells.findIndex((x, j) => !used.has(j) && x?.k === 'item' && x.c === n.c && x.t === n.t); if (i >= 0) used.add(i); el.classList.toggle('have', i >= 0); });
  const ready = !!C.orderCells(state, o), was = b.classList.contains('ready');
  b.classList.toggle('ready', ready);
  if (ready && !was && !build) sfx('select');
}

// ---------------------------------------------------------------- effects
const appRect = () => app.getBoundingClientRect();
function centerOf(el) { const r = el.getBoundingClientRect(), a = appRect(); return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2, w: r.width }; }
const cellPt = i => centerOf(cells[i]);
function add(cls, x, y, style = {}) { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, { left: x + 'px', top: y + 'px' }, style); fx.appendChild(d); return d; }
function burst(i, t, chain = 'gear', scale = 1) {
  if (reduced) return;
  const cellEl = cells[i], { x, y, w } = cellPt(i), big = (1 + t * 0.13) * scale;
  const g = document.createElement('div'); g.className = 'glowUnder ' + chain; cellEl.insertBefore(g, cellEl.firstChild);
  g.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.3)', offset: 0.25 }, { opacity: 0, transform: 'scale(1.7)' }], { duration: 700, easing: 'ease-out' }).onfinish = () => g.remove();
  const cols = CHAIN_FX[chain] || CHAIN_FX.gear;
  for (const [k, d] of [[0, 0], [1, 90]]) {
    const r = add('ring', x, y, { width: w + 'px', height: w + 'px', borderColor: k ? '#fff' : cols[1] });
    r.animate([{ opacity: 1, transform: 'translate(-50%,-50%) scale(.5)', borderWidth: '8px' }, { opacity: 0, transform: `translate(-50%,-50%) scale(${(2.1 + k * 0.5) * big})`, borderWidth: '1px' }], { duration: 560, delay: d, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'backwards' }).onfinish = () => r.remove();
  }
  const n = Math.round((12 + t * 2.5) * scale);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.4, dist = w * (0.8 + Math.random() * 0.9) * big, sz = 9 + Math.random() * 13;
    const s = add('spark', x, y, { background: cols[k % cols.length], width: sz + 'px', height: sz + 'px' });
    s.animate([{ transform: 'translate(0,0) scale(.4) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * dist * 0.75}px, ${Math.sin(a) * dist * 0.75}px) scale(1.1) rotate(${Math.random() * 200}deg)`, opacity: 1, offset: 0.45 }, { transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist + 16}px) scale(.1) rotate(${Math.random() * 360}deg)`, opacity: 0 }], { duration: 560 + Math.random() * 320, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => s.remove();
  }
  if (t >= 5) shakeScreen(t >= 6 ? 5 : 3);
}
function shakeScreen(p) { if (!reduced) app.animate([{ transform: 'none' }, { transform: `translate(${p}px,${-p * 0.7}px)` }, { transform: `translate(${-p}px,${p * 0.7}px)` }, { transform: `translate(${p * 0.6}px,${p * 0.3}px)` }, { transform: 'none' }], { duration: 240 }); }
function flyImg(src, from, to, { size = 48, dur = 520, arc = -60, scaleTo = 1, delay = 0, spin = 0 } = {}) {
  return new Promise(res => {
    if (reduced) return res();
    const im = document.createElement('img'); im.src = src; im.className = 'fly'; im.alt = '';
    Object.assign(im.style, { width: size + 'px', height: size + 'px', left: from.x - size / 2 + 'px', top: from.y - size / 2 + 'px' }); fx.appendChild(im);
    const dx = to.x - from.x, dy = to.y - from.y;
    im.animate([{ transform: 'translate(0,0) scale(1) rotate(0)' }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 + arc}px) scale(${(1 + scaleTo) / 2 + 0.15}) rotate(${spin / 2}deg)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(${scaleTo}) rotate(${spin}deg)` }], { duration: dur, delay, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both' }).onfinish = () => { im.remove(); res(); };
  });
}
function plus(text, at, cls = '') { if (reduced) return; const p = add('plus ' + cls, at.x, at.y); p.innerHTML = text; p.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-230%) scale(1)', opacity: 0 }], { duration: 1100, easing: 'ease-out' }).onfinish = () => p.remove(); }
let toastT;
function toast(html, ms = 2000) { const t = $('toast'); t.innerHTML = html; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
function coinRain(from, n) {
  const pill = centerOf($('coinPill'));
  return Promise.all(Array.from({ length: n }, (_, k) => flyImg(ART('world-coin'), { x: from.x + (Math.random() - 0.5) * 34, y: from.y }, pill, { size: 28, dur: 620, arc: -90 - Math.random() * 60, scaleTo: 0.8, delay: k * 55 }).then(() => sfx('coin'))))
    .then(() => { countCoins(); renderHud(true); });
}
function confetti(cx, cy, n = 40) {
  if (reduced) return;
  for (let k = 0; k < n; k++) {
    const c = add('confetti', cx, cy, { background: ['#ff5d3a', '#ffd34d', '#6fd650', '#4fb6ff', '#c58bff'][k % 5] });
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 180;
    c.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 260}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 1400 + Math.random() * 600, easing: 'cubic-bezier(.15,.6,.4,1)' }).onfinish = () => c.remove();
  }
}

// Discovery: a new item gets a moment of its own (tap anywhere to continue).
const discQueue = [];
function discover(c, t, coins) { if (t <= 1 && c !== 'toy') return; discQueue.push([c, t, coins]); if (discQueue.length === 1) showDisc(); }
function showDisc() {
  const [c, t, coins] = discQueue[0];
  sfx('discover'); buzz('milestone'); tel.log('discover', { c, t });
  const d = document.createElement('div'); d.className = 'disc';
  const tiers = Array.from({ length: C.MAX_TIER }, (_, k) => `<i class="${state.seen[c + (k + 1)] ? '' : 'q'}${k + 1 === t ? ' cur' : ''}"><img src="${ART(c + (k + 1))}" alt=""></i>`).join('');
  d.innerHTML = `<div class="card"><div class="rays"></div><span class="tag">NEW!</span><img class="hero" src="${ART(c + t)}" alt=""><b>${C.itemName(c, t)}</b>${coins ? `<span class="bonus"><img src="${ART('world-coin')}" alt="">+${coins}</span>` : ''}<div class="tiers">${tiers}</div></div>`;
  app.appendChild(d);
  const close = () => { if (!d.isConnected) return; d.remove(); if (coins) { countCoins(); renderHud(true); } discQueue.shift(); if (discQueue.length) setTimeout(showDisc, 120); };
  d.addEventListener('pointerdown', e => { e.stopPropagation(); close(); });
  setTimeout(close, 2300);
}
function levelUp(level) {
  sfx('level'); buzz('milestone'); tel.log('level', { level });
  const l = document.createElement('div'); l.className = 'lvlUp'; l.innerHTML = `<b>LEVEL ${level}</b><span>A gift crate arrived!</span>`; app.appendChild(l);
  confetti(appRect().width / 2, appRect().height * 0.42);
  setTimeout(() => l.remove(), 1700);
}

// ---------------------------------------------------------------- event playback
let combo = 0, lastMerge = -1e9;
async function play(events, { viaDrag = false } = {}) {
  for (const e of events) {
    switch (e.type) {
      case 'spawned': {
        const from = cellPt(e.from), to = cellPt(e.to);
        setArt(e.to, null); sfx('spawn');
        await flyImg(ART(e.c + e.t), from, to, { size: from.w, dur: 340, arc: -from.w * 0.9 });
        setArt(e.to, ART(e.c + e.t), 'land'); break;
      }
      case 'merged': {
        if (e.robot) {
          await wait(120); const from = cellPt(e.from), to = cellPt(e.to);
          setArt(e.from, null); robotArm(to);
          await flyImg(ART(e.c + (e.t - 1)), from, to, { size: from.w, dur: 260, arc: -from.w * 0.5 });
          setArt(e.to, ART(e.c + e.t), 'born'); burst(e.to, e.t, e.c, 0.7); sfx('robot', { tier: e.t }); buzz('tap'); tel.log('robot');
          break;
        }
        if (!viaDrag) { const from = cellPt(e.from), to = cellPt(e.to); setArt(e.from, null); await flyImg(ART(e.c + (e.t - 1)), from, to, { size: from.w * 1.05, dur: 170, arc: -from.w * 0.4 }); }
        setArt(e.from, null); setArt(e.to, ART(e.c + e.t), 'born'); burst(e.to, e.t, e.c);
        const now = performance.now(); combo = now - lastMerge < 2200 ? combo + 1 : 0; lastMerge = now;
        sfx('merge', { tier: e.t, combo: Math.min(combo, 4) }); buzz(e.t >= 4 ? 'big' : 'merge');
        if (combo >= 1) comboFx(e.to);
        tel.first('merge'); tel.log('merge', { c: e.c, t: e.t });
        break;
      }
      case 'revealed': reveal(e.at, e); break;
      case 'cracked': setArt(e.at, ART('world-mystery'), 'squash'); cells[e.at].classList.remove('iron'); sfx('crack'); chips(e.at, '#5b6670'); break;
      case 'discovered': { const { c, t, coins } = e; setTimeout(() => discover(c, t, coins), 380); break; }
      case 'fed': {
        const from = cellPt(e.from), to = cellPt(e.at); setArt(e.from, null);
        await flyImg(ART(e.c + e.t), from, to, { size: from.w, dur: viaDrag ? 120 : 260, arc: -from.w * 0.6, scaleTo: 0.35 });
        sfx('feed'); buzz('tap'); renderCell(e.at, 'squash'); tel.first('feed'); break;
      }
      case 'pressed': {
        await wait(160); renderCell(e.at, 'squash'); sfx('press', { tier: e.t });
        const from = cellPt(e.at), to = cellPt(e.to); setArt(e.to, null);
        await flyImg(ART('toy' + e.t), from, to, { size: from.w * 1.1, dur: 420, arc: -from.w * 1.3, spin: 360 });
        setArt(e.to, ART('toy' + e.t), 'born'); burst(e.to, e.t + 1, 'toy'); buzz('big'); tel.first('toy'); tel.log('toy', { t: e.t });
        break;
      }
      case 'opened': setArt(e.at, ART(e.c + e.t), 'born'); burst(e.at, e.t + 1, e.c); sfx('gift'); buzz('big'); chips(e.at, '#4cbf5a'); break;
      case 'moved': case 'swapped': renderCell(e.from); renderCell(e.to, 'land'); sfx('click'); break;
    }
  }
  renderBoard();
}
function comboFx(i) {
  const n = combo + 1;
  plus(`Combo ×${n}`, cellPt(i), 'combo c' + Math.min(n, 5)); sfx('combo', { n });
  if (n >= 3) { const r = C.tip(state, n - 2); if (r.ok) { apply(r); const at = cellPt(i); flyImg(ART('world-coin'), at, centerOf($('coinPill')), { size: 30, dur: 600, arc: -80 }).then(() => { sfx('coin'); countCoins(); renderHud(true); }); } }
}
function robotArm(to) {
  if (reduced) return;
  const a = add('arm', to.x, to.y - to.w * 0.55); a.innerHTML = `<img src="${ART('mach-arm')}" alt="">`;
  a.animate([{ opacity: 0, transform: 'translate(-50%,-80%) rotate(-25deg) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-60%) rotate(8deg) scale(1)', offset: 0.35 }, { opacity: 1, transform: 'translate(-50%,-55%) rotate(0) scale(1)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%,-90%) rotate(-10deg) scale(.7)' }], { duration: 620, easing: 'ease-out' }).onfinish = () => a.remove();
}
function chips(i, color) {
  if (reduced) return; const { x, y, w } = cellPt(i);
  for (let k = 0; k < 5; k++) { const b = add('boxBits', x, y, { width: w * 0.34 + 'px', height: w * 0.34 + 'px', background: k % 2 ? color : '#c99a5f', borderRadius: '4px' }); const a = -Math.PI / 2 + (k - 2) * 0.6;
    b.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * w * 0.95 - w * 0.17}px, ${Math.sin(a) * w * 0.9 + w * 0.7}px) rotate(${(k - 2) * 160}deg)`, opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.6,.4,1)' }).onfinish = () => b.remove(); }
}
function reveal(i, e) {
  chips(i, '#b9884c');
  setTimeout(() => { setArt(i, ART(e.c + e.t), 'born'); cells[i].classList.remove('box', 'iron'); burst(i, e.t, e.c, 0.6); sfx('reveal'); }, 90);
  tel.log('reveal');
}

// ---------------------------------------------------------------- actions
function doDrop(from, to, viaDrag) {
  const r = C.drop(state, from, to);
  if (!r.ok) {
    if (r.reason === 'boxed' || r.reason === 'max') { sfx('error'); shake(to); }
    if (r.reason === 'wrong') { sfx('error'); shake(to); pressTip(); }
    if (r.reason === 'loaded') { sfx('error'); shake(to); toast(`<img src="${ART(state.powered ? 'mach-press2' : 'mach-press')}" alt=""><span>Now add the other part</span>`); }
    renderCell(from); return false;
  }
  apply(r); clearHint();
  play(r.events, { viaDrag }).then(() => { idle(); });
  return true;
}
function pressTip() { toast(`<img src="${ART('gear1')}" alt=""><b class="plus">+</b><img src="${ART('crate1')}" alt=""><span>make a toy</span>`, 2400); }
function shake(i) { const d = cells[i]; d.classList.remove('full'); void d.offsetWidth; d.classList.add('full'); }
function doSpawn(i) {
  const r = C.spawn(state, i);
  const img = cells[i].querySelector('.pc'); if (img) { img.classList.remove('squash'); void img.offsetWidth; img.classList.add('squash'); }
  if (!r.ok) { sfx('error'); buzz('error'); shake(i); toast(`<img src="${ART('world-mystery')}" alt=""><span>Board full: merge, deliver or recycle</span>`); return; }
  apply(r); buzz('tap'); tel.first('spawn');
  play(r.events).then(idle);
}
function doOpen(i) { const r = C.open(state, i); if (!r.ok) return; apply(r); play(r.events).then(idle); }
let delivering = false;
async function tryDeliver(slot) {
  if (delivering) return;
  const o = state.orders.find(x => x.slot === slot); if (!o) return;
  const v = vehicles.get(slot), b = v?.querySelector('.bubble'); if (!b) return;
  const r = C.deliver(state, o.id);
  if (!r.ok) { sfx('error'); b.animate([{ transform: 'translateX(-50%) rotate(0)' }, { transform: 'translateX(-50%) rotate(-8deg)' }, { transform: 'translateX(-50%) rotate(8deg)' }, { transform: 'translateX(-50%) rotate(0)' }], { duration: 300 }); b.querySelectorAll('.need:not(.have) img').forEach(im => im.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 320 })); return; }
  delivering = true; unlockAudio(); clearHint();
  const ev = r.events.find(e => e.type === 'delivered'), target = centerOf(b);
  await Promise.all(ev.cells.map((i, k) => { const from = cellPt(i), x = state.cells[i]; setArt(i, null); cells[i].classList.remove('want'); return flyImg(ART(x.c + x.t), from, target, { size: from.w, dur: 520, arc: -80, scaleTo: 0.5, delay: k * 90 }); }));
  apply(r); renderBoard();
  sfx('ship'); buzz('big'); tel.first('deliver'); tel.log('deliver', { reward: o.reward });
  plus(`+${o.reward}`, target);
  coinRain(target, Math.min(10, 3 + Math.floor(o.reward / 8)));
  await leave(slot);
  for (const e of r.events) {
    if (e.type === 'levelUp') levelUp(e.level);
    if (e.type === 'gift') { await wait(500); const to = cellPt(e.at); await flyImg(ART('mach-gift'), { x: to.x, y: -40 }, to, { size: to.w * 1.2, dur: 600, arc: 0 }); renderCell(e.at, 'land'); sfx('click'); }
  }
  renderHud(true);
  setTimeout(() => { syncVehicles(); delivering = false; idle(); }, 200);
}
function doRecycle(i) {
  const x = state.cells[i]; const r = C.recycle(state, i); if (!r.ok) return;
  const from = cellPt(i), to = centerOf($('bin'));
  apply(r); renderCell(i);
  flyImg(artOf(x), from, to, { size: from.w, dur: 380, arc: -40, scaleTo: 0.3 }).then(() => { sfx('coin'); countCoins(); renderHud(true); markWants(); });
}

// Building: hammers, dust, the building drops into place, then its gift lands on the board.
let building = false;
async function doBuild() {
  const p = C.nextProject(state); if (!p || building) return;
  const r = C.build(state);
  if (!r.ok) {
    sfx('error'); if (signEl) { signEl.classList.remove('nope'); void signEl.offsetWidth; signEl.classList.add('nope'); }
    if (r.reason === 'coins') toast(`<img src="${ART('icon-' + p.id)}" alt=""><span><small>${p.name.toUpperCase()}</small>${p.cost - state.coins} more coins</span>`);
    if (r.reason === 'full') toast(`<span style="padding-left:8px">Make some room on the board first</span>`);
    return;
  }
  building = true; unlockAudio(); clearHint();
  apply(r); countCoins(); renderHud(true); signEl?.remove(); signEl = null;
  tel.log('build', { id: p.id }); tel.first('build_' + p.id);
  sfx('build'); buzz('build');
  const site = stagePoint('site-' + p.id), top = stagePoint(p.id + '-top');
  dust(site, 9);
  await wait(500); dust(site, 7); await wait(450);
  layer('plot-' + p.id, false);
  const im = layer('bld-' + p.id, true);
  if (!reduced) { const [ox, oy] = ANCHORS['site-' + p.id]; im.style.transformOrigin = `${ox}% ${oy}%`; im.animate([{ transform: 'translateY(-14%) scale(1, 1.1)', opacity: 0 }, { transform: 'translateY(0) scale(1.06, .9)', opacity: 1, offset: 0.55 }, { transform: 'scale(.97, 1.04)', offset: 0.78 }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.3,0,.4,1)' }); }
  await wait(380); dust(site, 12); shakeScreen(3); confetti(top.x, top.y, 28);
  renderLife();
  banner(p);
  await wait(700);
  for (const e of r.events) {
    if (e.type === 'placed') { const to = cellPt(e.at); await flyImg(artOf(e.x), top, to, { size: to.w * 1.3, dur: 700, arc: -120, scaleTo: 0.8 }); renderCell(e.at, 'land'); burst(e.at, 3, e.x.c || 'gear', 0.8); sfx('click'); await wait(120); }
    if (e.type === 'powered') { renderCell(e.at, 'born'); burst(e.at, 5, 'power'); sfx('upgrade'); await wait(200); }
    if (e.type === 'upgraded') { renderCell(e.at, 'born'); burst(e.at, 4, 'gear'); sfx('upgrade'); await wait(160); }
  }
  renderBoard();
  await syncVehicles();
  building = false;
  if (p.id === 'toyshop') setTimeout(pressTip, 400);
  if (p.id === 'rocket') finale();
  renderIsland(); idle();
}
function dust(at, n) {
  if (reduced) return;
  for (let k = 0; k < n; k++) { const d = add('dust', at.x + (Math.random() - 0.5) * at.w * 3, at.y + (Math.random() - 0.3) * at.w); const s = 0.6 + Math.random();
    d.animate([{ transform: `translate(-50%,-50%) scale(${s * 0.4})`, opacity: 0.9 }, { transform: `translate(calc(-50% + ${(Math.random() - 0.5) * 60}px), calc(-50% - ${20 + Math.random() * 30}px)) scale(${s * 1.6})`, opacity: 0 }], { duration: 900 + Math.random() * 400, easing: 'ease-out' }).onfinish = () => d.remove(); }
}
function banner(p) {
  const b = document.createElement('div'); b.className = 'banner';
  b.innerHTML = `<img src="${ART('icon-' + p.id)}" alt=""><div><b>${p.name}</b><span>${p.does}</span></div>`;
  app.appendChild(b); setTimeout(() => b.remove(), 2600);
}
function finale() {
  sfx('finale'); buzz('milestone'); tel.log('finale');
  const d = document.createElement('div'); d.className = 'disc finale';
  d.innerHTML = `<div class="card"><div class="rays"></div><span class="tag">COMPLETE!</span><img class="hero" src="${ART('icon-rocket')}" alt=""><b>Toy Factory finished</b><span class="sub">Bigger orders keep coming. Collect every toy!</span></div>`;
  app.appendChild(d); for (let k = 0; k < 3; k++) setTimeout(() => confetti(appRect().width * (0.25 + k * 0.25), appRect().height * 0.35, 36), k * 250);
  d.addEventListener('pointerdown', () => d.remove());
}

// Collection book: every chain, every tier; unknown items are silhouettes.
function openBook() {
  sfx('select');
  const total = Object.keys(C.CHAINS).length * C.MAX_TIER, have = Object.keys(state.seen).filter(k => C.CHAINS[k.replace(/\d+$/, '')]).length;
  const d = document.createElement('div'); d.className = 'bookSheet';
  d.innerHTML = `<div class="sheet"><header><b>Collection</b><span>${have}/${total}</span></header>` + C.CHAIN_ORDER.map(c => `<div class="row">${Array.from({ length: C.MAX_TIER }, (_, k) => { const s = state.seen[c + (k + 1)]; return `<i class="${s ? '' : 'q'}" title="${s ? C.itemName(c, k + 1) : '?'}"><img src="${ART(c + (k + 1))}" alt="${s ? C.itemName(c, k + 1) : 'Unknown'}"></i>`; }).join('')}</div>`).join('') + `<footer>Tap to close</footer></div>`;
  app.appendChild(d); d.addEventListener('pointerdown', () => d.remove());
}

// ---------------------------------------------------------------- input (pointer: touch + mouse)
let press = null, drag = null, selected = -1;
const targetAt = (x, y) => { const el = document.elementFromPoint(x, y); if (el?.closest?.('#bin')) return { bin: true }; const b = el?.closest?.('.bubble'); if (b) return { slot: b.dataset.slot }; const c = el?.closest?.('.cell'); return c ? { cell: +c.dataset.i } : {}; };
grid.addEventListener('pointerdown', e => {
  const c = e.target.closest?.('.cell'); if (!c) return;
  unlockAudio(); tel.input(); idle(true);
  const i = +c.dataset.i;
  press = { i, x0: e.clientX, y0: e.clientY, id: e.pointerId, item: state.cells[i], vx: 0, lx: e.clientX, lt: performance.now() };
  grid.setPointerCapture?.(e.pointerId);
});
addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) return;
  const dx = e.clientX - press.x0, dy = e.clientY - press.y0;
  if (!drag && press.item && press.item.k !== 'box' && press.item.k !== 'gift' && Math.hypot(dx, dy) > 7) startDrag(e);
  if (drag) moveDrag(e);
});
addEventListener('pointerup', e => { if (!press || e.pointerId !== press.id) return; if (drag) endDrag(e); else tap(press.i); press = null; });
addEventListener('pointercancel', () => { if (drag) cancelDrag(); press = null; });
const canFeed = (a, b) => a?.k === 'item' && b?.k === 'mach' && C.PRESS_INPUTS.includes(a.c) && !b.load[a.c];
function startDrag(e) {
  const i = press.i, d = cells[i];
  clearSel(); clearHint();
  const im = document.createElement('img'); im.src = artOf(state.cells[i]); im.className = 'drag'; im.alt = '';
  const w = d.getBoundingClientRect().width * 1.15; Object.assign(im.style, { width: w + 'px', height: w + 'px' }); document.body.appendChild(im);
  d.classList.add('lift'); drag = { i, im, key: null, tilt: 0 };
  sfx('select'); buzz('tap');
  const a = state.cells[i];
  state.cells.forEach((x, k) => { if (k !== i && (C.canMerge(a, x) || canFeed(a, x))) cells[k].classList.add('pair'); });
  moveDrag(e);
}
function moveDrag(e) {
  // the lifted part leans into the motion
  const now = performance.now(), vx = (e.clientX - press.lx) / Math.max(8, now - press.lt); press.lx = e.clientX; press.lt = now;
  drag.tilt = drag.tilt * 0.7 + Math.max(-1, Math.min(1, vx)) * 14 * 0.3;
  drag.im.style.left = e.clientX + 'px'; drag.im.style.top = e.clientY + 'px'; drag.im.style.setProperty('--tilt', drag.tilt + 'deg');
  const t = targetAt(e.clientX, e.clientY), key = JSON.stringify(t);
  if (key === drag.key) return; drag.key = key;
  cells.forEach(c => c.classList.remove('can', 'swap')); $('bin').classList.remove('hot'); document.querySelectorAll('.bubble.hot').forEach(b => b.classList.remove('hot'));
  const a = state.cells[drag.i];
  if (t.cell !== undefined && t.cell !== drag.i) { const b = state.cells[t.cell]; if (C.canMerge(a, b) || canFeed(a, b)) { cells[t.cell].classList.add('can'); buzz('tap'); sfx('select'); } else if (b?.k !== 'box' && b?.k !== 'gift') cells[t.cell].classList.add('swap'); }
  if (t.bin && a?.k === 'item') $('bin').classList.add('hot');
  if (t.slot) vehicles.get(t.slot)?.querySelector('.bubble')?.classList.add('hot');
}
function endDrag(e) {
  const t = targetAt(e.clientX, e.clientY), from = drag.i, im = drag.im;
  cells.forEach(c => c.classList.remove('can', 'swap', 'lift', 'pair')); $('bin').classList.remove('hot'); document.querySelectorAll('.bubble.hot').forEach(b => b.classList.remove('hot'));
  drag = null;
  if (t.cell !== undefined && t.cell !== from) {
    const merge = C.canMerge(state.cells[from], state.cells[t.cell]) || canFeed(state.cells[from], state.cells[t.cell]);
    if (merge && !reduced) {
      // the dragged part snaps into its partner before they fuse
      const r = cells[t.cell].getBoundingClientRect();
      im.animate([{ left: im.style.left, top: im.style.top }, { left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px', transform: 'translate(-50%,-50%) scale(.9)' }], { duration: 90, fill: 'forwards' }).onfinish = () => { im.remove(); doDrop(from, t.cell, true); };
      return;
    }
    im.remove(); doDrop(from, t.cell, true); return;
  }
  im.remove();
  if (t.bin) return doRecycle(from);
  if (t.slot) { renderCell(from); return tryDeliver(t.slot); }
  renderCell(from); sfx('click');
}
function cancelDrag() { drag.im.remove(); cells.forEach(c => c.classList.remove('can', 'swap', 'lift', 'pair')); renderCell(drag.i); drag = null; }
function clearSel() { if (selected >= 0) cells[selected].classList.remove('sel'); cells.forEach(c => c.classList.remove('pair')); selected = -1; }
function tap(i) {
  const x = state.cells[i];
  if (x?.k === 'gen') { clearSel(); return doSpawn(i); }
  if (x?.k === 'gift') { clearSel(); return doOpen(i); }
  if (x?.k === 'box') { sfx('error'); shake(i); toast(`<img src="${ART(x.hp > 1 ? 'mach-ironbox' : 'world-mystery')}" alt=""><span>${x.hp > 1 ? 'Merge next to it twice' : 'Merge next to it to open'}</span>`); return; }
  // tap-tap: merge, feed or move, for players who do not drag
  if (selected >= 0 && selected !== i) {
    const from = selected, a = state.cells[from]; clearSel();
    if (C.canMerge(a, x) || canFeed(a, x) || !x) { doDrop(from, i, false); return; }
  }
  clearSel();
  if (x?.k === 'mach') { pressTip(); renderCell(i, 'squash'); return; }
  if (x) {
    selected = i; cells[i].classList.add('sel'); sfx('select');
    state.cells.forEach((y, k) => { if (k !== i && (C.canMerge(x, y) || canFeed(x, y))) cells[k].classList.add('pair'); });
    toast(`<img src="${ART(x.c + x.t)}" alt=""><span><small>LEVEL ${x.t}</small>${C.itemName(x.c, x.t)}</span>`);
  }
}

// ---------------------------------------------------------------- hints
let idleT, hinted = [], hand = null;
function clearHint() { hinted.forEach(i => cells[i].classList.remove('hint')); hinted = []; if (hand) { hand.remove(); hand = null; } }
function idle(soft) { clearHint(); clearTimeout(idleT); idleT = setTimeout(showHint, state.stats.merges ? (soft ? 7000 : 5000) : 1200); }
function showHint() {
  if (drag || building || delivering || document.querySelector('.disc, .bookSheet')) return idle();
  const p = C.nextProject(state);
  if (p && state.coins >= p.cost && state.built.length < 3 && signEl) return pointHand(centerOf(signEl), null);
  const ready = state.orders.find(o => C.orderCells(state, o));
  if (ready && state.stats.delivered < 3) { const b = vehicles.get(ready.slot)?.querySelector('.bubble'); if (b) return pointHand(centerOf(b), null); }
  // the press is new: show a part going in
  const pi = C.press(state);
  if (pi >= 0 && state.stats.toys < 2) {
    const m = state.cells[pi], need = C.PRESS_INPUTS.find(c => !m.load[c]);
    const src = need && state.cells.findIndex(x => x?.k === 'item' && x.c === need);
    if (need && src >= 0) { hinted = [src, pi]; hinted.forEach(i => cells[i].classList.add('hint')); return pointHand(cellPt(src), cellPt(pi)); }
  }
  const pair = C.hintPair(state);
  if (!pair) return;
  hinted = pair; pair.forEach(i => cells[i].classList.add('hint'));
  if (state.stats.merges < 3) pointHand(cellPt(pair[0]), cellPt(pair[1]));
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
$('mute').onclick = () => { prefs.muted = !prefs.muted; setMuted(prefs.muted); localStorage.setItem('pf6-prefs', JSON.stringify(prefs)); renderHud(); if (!prefs.muted) sfx('select'); };
$('book').onclick = () => { unlockAudio(); openBook(); };
$('restart').onclick = () => { if (confirm('Start a new factory? Your current board is lost.')) { localStorage.removeItem(C.SAVE_KEY); location.reload(); } };
document.addEventListener('keydown', e => { if (e.key === 'Escape') { clearSel(); document.querySelector('.disc, .bookSheet')?.dispatchEvent(new Event('pointerdown')); } });
addEventListener('visibilitychange', () => { if (document.hidden) save(); });
setInterval(() => tel.tick(1000, !document.hidden), 1000);
addEventListener('resize', layout);

// ---------------------------------------------------------------- boot
layout(); renderIsland(); renderBoard(); renderHud(); syncVehicles(false); idle();
if (debug) window.__pf5 = {
  get state() { return state; }, C, drop: (a, b) => doDrop(a, b, false), spawn: doSpawn, deliver: tryDeliver, tap, build: doBuild, book: openBook,
  // test helper: set coins / place an item, then redraw
  set(patch) { state = { ...state, ...patch }; save(); renderBoard(); renderHud(); renderIsland(); },
  telemetry: () => JSON.parse(tel.export())
};
