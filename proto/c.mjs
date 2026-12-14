// Direction C — "Screen-print Poster": a flat, graphic, deliberately un-3D identity.
// Thick ink outlines, a five-colour palette, hard offset shadows and snappy 2D motion.
import { ART, workshop, uri } from './c-art.mjs';
import { createSlice } from './slice.mjs';
import { sfx, unlock } from './sfx.mjs';
import { tween, stepTweens, ease } from './fx3d.mjs';

const $ = id => document.getElementById(id), app = $('app'), grid = $('grid'), dock = $('dock');
const COLS = 6, ROWS = 5, DOCK = ROWS * COLS;
const slice = createSlice({
  cols: COLS, rows: ROWS + 1,
  gens: [{ i: DOCK + 1, kind: 'toolbox' }, { i: DOCK + 4, kind: 'lumber' }], walls: [DOCK, DOCK + 2, DOCK + 3, DOCK + 5],
  items: [{ i: 1 * COLS + 1, c: 'crate', t: 1 }, { i: 2 * COLS + 4, c: 'crate', t: 1 }, { i: 3 * COLS + 1, c: 'gear', t: 1 }, { i: 1 * COLS + 4, c: 'gear', t: 1 }, { i: 0 * COLS + 2, c: 'gear', t: 2 }]
});
const S = slice.S, IMG = k => uri(ART[k]), MAT = { gear: 'metal', crate: 'wood' };
$('coinbox').insertAdjacentHTML('afterbegin', `<img src="${IMG('coin')}">`);
$('cogs').innerHTML = `<img src="${IMG('gear3')}"><img src="${IMG('gear3')}">`;
let stage = 0; const site = $('site'); const drawSite = () => { site.innerHTML = `<img src="${uri(workshop(stage))}">`; }; drawSite();

const cells = [];
for (let i = 0; i < DOCK; i++) { const d = document.createElement('div'); d.className = 'cell'; d.dataset.i = i; grid.appendChild(d); cells.push(d); }
grid.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
const gens = {};
for (const i of [DOCK + 1, DOCK + 4]) { const b = document.createElement('button'); b.className = 'gen'; b.dataset.i = i; b.innerHTML = `<img src="${IMG(S.cells[i].g)}"><span class="pips">${'<i></i>'.repeat(6)}</span>`; dock.appendChild(b); gens[i] = b; }
const drawGen = i => gens[i].querySelectorAll('.pips i').forEach((p, k) => p.classList.toggle('on', k < S.cells[i].n));
const draw = i => { if (i >= DOCK) return drawGen(i); const x = S.cells[i]; cells[i].innerHTML = x?.k === 'item' ? `<img class="pc" src="${IMG(x.c + x.t)}">` : ''; };
for (let i = 0; i < DOCK; i++) draw(i); Object.keys(gens).forEach(i => drawGen(+i));
const rectOf = el => { const r = el.getBoundingClientRect(), a = app.getBoundingClientRect(); return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2, w: r.width }; };
const plaque = document.createElement('div'); plaque.className = 'plaque'; $('world').appendChild(plaque);
const drawPlaque = () => { const g = slice.cur(); if (!g) { plaque.remove(); return; } plaque.innerHTML = `<b>${g.name}</b>` + g.needs.map((n, k) => `<span class="n${g.done[k] ? ' ok' : ''}"><img src="${IMG(n.c + n.t)}"></span>`).join(''); };
drawPlaque();

function flyImg(src, from, to, dur, { size = 70, h = 120, spin = 0, scale1 = 1 } = {}) {
  const im = document.createElement('img'); im.className = 'fly'; im.src = src; im.style.width = im.style.height = size + 'px'; app.appendChild(im);
  return tween(dur, k => { const e = ease.inOut(k); const x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e - Math.sin(Math.PI * e) * h; im.style.transform = `translate(${x - size / 2}px, ${y - size / 2}px) rotate(${spin * e}deg) scale(${1 + (scale1 - 1) * e})`; }, () => im.remove());
}
const COLS_FX = ['#ffc93c', '#ff5a3c', '#24a59b', '#f6eddc'];
function sparks(p, n = 12) { for (let k = 0; k < n; k++) { const s = document.createElement('i'); s.className = 'spark'; s.style.background = COLS_FX[k % 4]; s.style.borderRadius = k % 2 ? '50%' : '2px'; app.appendChild(s); const a = Math.random() * 6.28, v = 70 + Math.random() * 90, vy = -140 - Math.random() * 100; tween(650, t => { s.style.transform = `translate(${p.x + Math.cos(a) * v * t}px, ${p.y + vy * t + 420 * t * t}px) rotate(${t * 500}deg)`; s.style.opacity = t > 0.8 ? (1 - t) * 5 : 1; }, () => s.remove()); } }
// a comic "pow" star instead of a soft glow
function star(p, size) { const s = document.createElement('div'); s.className = 'burst'; const pts = Array.from({ length: 16 }, (_, k) => { const r = k % 2 ? 0.55 : 1, a = k / 16 * Math.PI * 2; return `${50 + Math.cos(a) * 48 * r},${50 + Math.sin(a) * 48 * r}`; }).join(' ');
  s.innerHTML = `<svg viewBox="0 0 100 100" width="${size}" height="${size}"><polygon points="${pts}" fill="#ffc93c" stroke="#1d2330" stroke-width="4" stroke-linejoin="round"/></svg>`; app.appendChild(s);
  tween(260, k => { s.style.transform = `translate(${p.x - size / 2}px, ${p.y - size / 2}px) scale(${0.4 + k * 0.8}) rotate(${k * 30}deg)`; s.style.opacity = 1 - k * k; }, () => s.remove()); }
const nameAt = (p, t) => { const d = document.createElement('div'); d.className = 'name'; d.textContent = t; d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; app.appendChild(d); setTimeout(() => d.remove(), 1000); };
const toast = (t, sub) => { const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); app.appendChild(d); requestAnimationFrame(() => d.classList.add('show')); setTimeout(() => { d.classList.remove('show'); setTimeout(() => d.remove(), 400); }, 2400); };
const squash = (im, amt = 0.3, dur = 360) => im && tween(dur, k => { const s = Math.sin(k * Math.PI) * amt * (1 - k); im.style.transform = `scale(${1 + s}, ${1 - s})`; }, () => { im.style.transform = ''; });
const jolt = (el, a = 6) => tween(240, k => { el.style.transform = `translate(${(Math.random() - 0.5) * a * (1 - k)}px, ${(Math.random() - 0.5) * a * (1 - k)}px)`; }, () => { el.style.transform = ''; });

slice.on('make', async ({ from, to, item }) => { sfx.make(MAT[item.c]); drawGen(from); gens[from].classList.add('press'); setTimeout(() => gens[from].classList.remove('press'), 110); const a = rectOf(gens[from]), b = rectOf(cells[to]); await flyImg(IMG(item.c + item.t), { x: a.x, y: a.y - 20 }, b, 380, { size: b.w * 1.08, h: 90, spin: 360 }); draw(to); squash(cells[to].querySelector('.pc')); });
slice.on('recharge', ({ i }) => { drawGen(i); sfx.coin(2); });
slice.on('empty', () => sfx.reject());
slice.on('merge', async ({ from, at: to, item }) => { const a = rectOf(cells[from]), b = rectOf(cells[to]); sfx.merge(item.t, MAT[item.c]); draw(from); cells[to].innerHTML = ''; await flyImg(IMG(item.c + (item.t - 1)), a, b, 100, { size: b.w, h: 0 }); star(b, b.w * 2); draw(to); sparks(b, 10 + item.t * 3); jolt($('bench'), 4 + item.t * 2); const im = cells[to].querySelector('.pc'); tween(380, k => { im.style.transform = `scale(${0.3 + 0.7 * ease.elastic(k)}) rotate(${(1 - k) * -20}deg)`; }, () => { im.style.transform = ''; }); nameAt({ x: b.x, y: b.y - b.w * 0.65 }, slice.NAMES[item.c + item.t]); });
slice.on('move', ({ from, to }) => { draw(from); draw(to); sfx.drop(); });
slice.on('swap', ({ a, b }) => { draw(a); draw(b); sfx.drop(); });
slice.on('reject', () => sfx.reject());
slice.on('deliver', async ({ i, goal, item }) => {
  const a = rectOf(cells[i]); draw(i); sfx.whoosh(); drawPlaque(); const b = rectOf(site);
  await flyImg(IMG(item.c + item.t), a, { x: b.x, y: b.y }, 600, { size: a.w, h: 140, spin: 540, scale1: 0.5 });
  if (goal.id === 'toyshop') { stage = goal.done.filter(Boolean).length; for (let k = 0; k < 4; k++) setTimeout(() => { sfx.hammer(k); star({ x: b.x + (Math.random() - 0.5) * b.w * 0.8, y: b.y + (Math.random() - 0.3) * 40 }, 40); }, k * 120); setTimeout(() => { drawSite(); squash(site.querySelector('img'), 0.12, 500); }, 420); }
  else sfx.deliver();
});
slice.on('complete', ({ goal }) => { if (goal.id === 'toyshop') setTimeout(() => { sfx.fanfare(); const b = rectOf(site); for (let k = 0; k < 4; k++) setTimeout(() => sparks({ x: b.x, y: b.y - 30 }, 22), k * 140); jolt($('world'), 10); toast('Toy Workshop built!', 'The Toy Press is ready'); }, 700); else { sfx.coin(0); $('coins').textContent = S.coins; toast('Order shipped!', '+12 coins'); } });

let press = null, lastInput = performance.now(), dragImg = null;
const pick = (x, y) => { const el = document.elementFromPoint(x, y); if (el?.closest?.('#world')) return 'world'; const c = el?.closest?.('.cell, .gen'); return c ? +c.dataset.i : -1; };
app.addEventListener('pointerdown', e => { unlock(); lastInput = performance.now(); const i = pick(e.clientX, e.clientY); if (typeof i !== 'number' || i < 0) return; press = { i, x: e.clientX, y: e.clientY, drag: false, id: e.pointerId }; if (S.cells[i]?.k === 'item') { cells[i].classList.add('lift'); sfx.pick(); } });
addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) return;
  if (!press.drag && S.cells[press.i]?.k === 'item' && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) { press.drag = true; const x = S.cells[press.i], r = cells[press.i].getBoundingClientRect(); dragImg = document.createElement('img'); dragImg.className = 'fly'; dragImg.src = IMG(x.c + x.t); dragImg.style.width = dragImg.style.height = r.width * 1.25 + 'px'; app.appendChild(dragImg); cells[press.i].querySelector('.pc').style.opacity = 0.25; }
  if (press.drag) { const a = app.getBoundingClientRect(), s = parseFloat(dragImg.style.width); dragImg.style.transform = `translate(${e.clientX - a.left - s / 2}px, ${e.clientY - a.top - s * 0.75}px) rotate(-8deg)`; }
});
addEventListener('pointerup', e => {
  if (!press || e.pointerId !== press.id) return; const p = press; press = null; lastInput = performance.now(); cells[p.i]?.classList.remove('lift');
  if (p.drag) { dragImg.remove(); const im = cells[p.i].querySelector('.pc'); if (im) im.style.opacity = ''; const j = pick(e.clientX, e.clientY); if (j === 'world') { slice.deliver(p.i); return; } if (typeof j === 'number' && j >= 0 && j < DOCK) slice.drop(p.i, j); return; }
  const x = S.cells[p.i]; if (x?.k === 'gen') return void slice.make(p.i);
  if (x?.k === 'item') { if (slice.need(x) >= 0) slice.deliver(p.i); else { sfx.tap(); const r = rectOf(cells[p.i]); nameAt({ x: r.x, y: r.y - r.w * 0.65 }, slice.NAMES[x.c + x.t]); } }
});
function frame(now) {
  stepTweens(now);
  document.querySelectorAll('.want').forEach(c => c.classList.remove('want'));
  if (now - lastInput > 3500) { const h = slice.hint(); if (h) (h.k === 'merge' ? [h.a, h.b] : [h.i]).forEach(i => i < DOCK && cells[i].classList.add('want')); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
setInterval(() => { const c = $('chim'); const p = document.createElement('i'); p.className = 'puff'; p.style.left = c.offsetLeft - 2 + 'px'; p.style.top = c.offsetTop - 22 + 'px'; $('world').appendChild(p); setTimeout(() => p.remove(), 2600); }, 900);
window.__proto = { slice, pt: i => { const r = (i >= DOCK ? gens[i] : cells[i]).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sitePt: () => { const r = site.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } };
