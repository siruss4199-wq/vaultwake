// Pocket Foundry 2.0 — DOM layer. All game rules live in core/factory-*.mjs.
import {
  SAVE_KEY, TELEMETRY_KEY, FAMILIES, STAGES, STAGE_NAMES, STAGE_ROLE, MODULE_NAMES, PRODUCTS, RATES, MILESTONES,
  STOCK_CAP, GOODS_CAP, MAX_TIER, partName, ASSIST, COMMISSION
} from './core/factory-config.mjs';
import * as E from './core/factory-engine.mjs';
import { upgradePreview, nextGoal, guidance, statusText, fmtRate, partRecipe, bestRecipe } from './core/factory-presentation.mjs';
import { ART_DEFS, partSVG, machineSVG, tokenSVG, coinSVG, ICONS } from './factory-art.mjs';
import { sfx, unlockAudio, setMuted } from './factory-audio.mjs';
import { createTelemetry } from './factory-telemetry.mjs';

const VERSION = 'pf2-slice-1';
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';

// ---------------------------------------------------------------- state & save
let state = load();
let selected = null;
let scrapArmed = false;
let deliverArmed = false;
let drawer = null;
let drawerFocus = null;
let dirty = false;
let lastSave = 0;
const tel = createTelemetry(TELEMETRY_KEY, VERSION);
tel.log('session_start', { returning: state.counters.builds > 0 });

function load() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch { /* storage blocked */ }
  if (!raw) return E.createFactoryState();
  const s = E.restore(raw);
  if (s) return s;
  try { localStorage.setItem(SAVE_KEY + '-corrupt-backup', raw); } catch { /* ignore */ }
  queueMicrotask(() => toast('Save data was unreadable — started a fresh workshop (backup kept).'));
  return E.createFactoryState();
}
function save() {
  try { localStorage.setItem(SAVE_KEY, E.serialize(state)); dirty = false; lastSave = performance.now(); }
  catch { /* quota or private mode: keep playing */ }
  tel.save();
}

// Apply an engine result; on success persist and re-render.
function commit(r, { silentFail = false } = {}) {
  if (!r.ok) { if (!silentFail) tel.invalid(); return false; }
  state = r.state;
  handleEvents(r.events);
  save();
  renderUI();
  return true;
}

// ---------------------------------------------------------------- boot
document.body.insertAdjacentHTML('afterbegin', ART_DEFS);
$('coinIcon').innerHTML = coinSVG;
$('dockBuildIcon').innerHTML = ICONS.build;
$('dockMachIcon').innerHTML = ICONS.machines;
$('dockSetIcon').innerHTML = ICONS.settings;
$('drawerClose').innerHTML = ICONS.close;
setMuted(state.settings.muted);
applyMotion();

const stationEls = Object.fromEntries(STAGES.map(k => [k, document.querySelector(`.pf-station[data-stage="${k}"]`)]));
const bufEls = { stock: document.querySelector('[data-buf=stock]'), goods: document.querySelector('[data-buf=goods]') };
for (const k of STAGES) {
  stationEls[k].innerHTML = `<span class="pf-prog"><i></i></span><span class="pf-mach"></span><span class="pf-cap"><span>${STAGE_NAMES[k]}</span><em></em></span><span class="pf-status"><i></i><span></span></span>`;
  stationEls[k].addEventListener('click', () => { tel.input(); openDrawer('build', k); });
}
for (const b of Object.values(bufEls)) b.innerHTML = Array.from({ length: 6 }, () => '<span></span>').join('') + '<b></b><i class="pf-segBelt"></i>';
const beltEls = { press: bufEls.stock.querySelector('.pf-segBelt'), assembler: bufEls.goods.querySelector('.pf-segBelt'), packer: null };

// ---------------------------------------------------------------- line view (per frame)
const view = { levels: {}, status: {}, buf: {}, coins: -1, spin: { press: 0, assembler: 0, packer: 0 }, stock: 0, goods: 0, income: '' };

function renderLine(dt) {
  const line = state.lines[0];
  for (const k of STAGES) {
    const el = stationEls[k];
    const lv = line.slots[k];
    if (view.levels[k] !== lv) {
      const was = view.levels[k];
      view.levels[k] = lv;
      el.querySelector('.pf-mach').innerHTML = machineSVG(k, lv);
      el.querySelector('.pf-cap em').textContent = lv ? `Lv ${lv}` : 'Empty';
      el.setAttribute('aria-label', `${STAGE_NAMES[k]} ${lv ? 'level ' + lv : 'not built'}`);
      if (was !== undefined && lv > was) { el.classList.remove('installed'); void el.offsetWidth; el.classList.add('installed'); }
    }
    const st = E.stageStatus(state, 0, k);
    if (view.status[k] !== st) {
      view.status[k] = st;
      el.dataset.status = st;
      el.querySelector('.pf-status span').textContent = statusText(k, st);
      beltEls[k]?.classList.toggle('run', st === 'running');
    }
    const p = st === 'running' ? E.jobProgress(line, k) : 0;
    const svg = el.querySelector('.pf-mach svg');
    el.querySelector('.pf-prog i').style.setProperty('--p', p.toFixed(3));
    if (svg) {
      if (st === 'running') view.spin[k] = (view.spin[k] + dt * 0.3 * lv) % 360;
      svg.style.setProperty('--spin', view.spin[k].toFixed(1) + 'deg');
      if (k === 'press') { svg.style.setProperty('--ram', (p < .65 ? p / .65 : (1 - p) / .35).toFixed(3)); svg.style.setProperty('--onBed', st === 'running' ? 1 : 0); }
      if (k === 'assembler') svg.style.setProperty('--arm', (0.5 - 0.5 * Math.cos(p * Math.PI * 2)).toFixed(3));
      if (k === 'packer') svg.style.setProperty('--slide', p.toFixed(3));
    }
  }
  // belt speed follows the real line rate
  const rate = E.theoreticalRate(line.slots, line.recipeId);
  const dur = rate > 0 ? Math.max(0.25, 18 / rate) : 2;
  $('line').style.setProperty('--beltDur', dur.toFixed(2) + 's');

  // buffers
  const stockKey = line.stock + '|' + (line.jobs.press ? 1 : 0);
  if (view.buf.stock !== stockKey) {
    view.buf.stock = stockKey;
    const spans = bufEls.stock.querySelectorAll('span');
    spans.forEach((s, i) => { s.className = i < line.stock ? 'on' : ''; s.innerHTML = tokenSVG.stock; });
    bufEls.stock.classList.toggle('full', line.stock >= STOCK_CAP);
    bufEls.stock.querySelector('b').textContent = `${line.stock}/${STOCK_CAP}`;
  }
  const goodsKey = line.goods.join(',');
  if (view.buf.goods !== goodsKey) {
    view.buf.goods = goodsKey;
    const spans = bufEls.goods.querySelectorAll('span');
    spans.forEach((s, i) => { const g = line.goods[i]; s.className = g ? 'on' : ''; s.innerHTML = tokenSVG[g ?? line.recipeId]; });
    bufEls.goods.classList.toggle('full', line.goods.length + (line.jobs.assembler ? 1 : 0) >= GOODS_CAP);
    bufEls.goods.querySelector('b').textContent = `${line.goods.length}/${GOODS_CAP}`;
  }
  // token flights for newly produced stock / goods
  if (line.stock > view.stock) fly('stock', 'press', bufEls.stock);
  if (line.goods.length > view.goods) fly(line.goods[line.goods.length - 1], 'assembler', bufEls.goods);
  view.stock = line.stock; view.goods = line.goods.length;

  if (view.coins !== state.coins) { view.coins = state.coins; $('coins').textContent = state.coins; }
  const inc = line.slots.press ? `${fmtRate(E.theoreticalIncome(line.slots, line.recipeId))} G/min` : '';
  if (view.income !== inc) { view.income = inc; $('income').textContent = inc; }
  $('pausedTag').hidden = !(state.paused || runtimePaused());
}

function fly(token, fromStage, toEl) {
  if (state.settings.reducedMotion || document.hidden) return;
  const fx = $('fx'), host = $('line').getBoundingClientRect();
  const a = stationEls[fromStage].querySelector('.pf-mach').getBoundingClientRect(), b = toEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'pf-fly';
  el.innerHTML = tokenSVG[token] ?? tokenSVG.stock;
  el.style.left = (a.right - host.left - 18) + 'px';
  el.style.top = (a.bottom - host.top - 30) + 'px';
  fx.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = `translate(${b.left + b.width / 2 - a.right + 10}px, ${b.top + b.height / 2 - a.bottom + 24}px)`; el.style.opacity = '.2'; });
  setTimeout(() => el.remove(), 480);
}
function saleFx(ev) {
  const w = document.querySelector('.pf-wallet');
  w.classList.remove('pulse'); void w.offsetWidth; w.classList.add('pulse');
  if (state.settings.reducedMotion || document.hidden) return;
  const g = document.createElement('div');
  g.className = 'pf-gain ' + ev.recipeId;
  g.textContent = `+${ev.price} G`;
  g.style.top = '38%';
  $('fx').appendChild(g);
  setTimeout(() => g.remove(), 1000);
}

// ---------------------------------------------------------------- events
function handleEvents(events) {
  let saleSound = false;
  for (const ev of events) {
    if (ev.type === 'sold') {
      saleFx(ev); saleSound = true;
      tel.first('sale');
      if (state.counters.crates === 1) toast('First crate sold! Income now flows automatically.');
    } else if (ev.type === 'merged') {
      sfx('merge'); tel.first('merge'); tel.log('merge', { fam: ev.fam, tier: ev.tier });
    } else if (ev.type === 'built') {
      sfx('build');
      tel.first(ev.stage === 'press' && ev.level === 1 ? 'install' : 'upgrade');
      tel.log('build', { stage: ev.stage, level: ev.level, cost: ev.cost, coinsAfter: state.coins });
    } else if (ev.type === 'gate') {
      tel.log('gate', { id: ev.id });
      if (ev.id === 'precision') toast('Precision product unlocked — 2 stock → one 8 G crate.');
    } else if (ev.type === 'milestone') {
      sfx('milestone'); tel.log('milestone', { id: ev.id });
      toast(ev.id === 'workshop' ? 'Workshop expanded: 5×5 bench, Level 3 machines, stock assist.' : 'Export bay open: 6×6 bench, Fluid & Electronics stock, Level 4 machines.');
    } else if (ev.type === 'stocked') sfx('click');
    else if (ev.type === 'scrapped') sfx('ratchet');
    else if (ev.type === 'delivered') { sfx('sale'); tel.first('commission'); tel.log('commission', { reward: ev.reward }); toast(`Commission delivered: +${ev.reward} G`); const w = document.querySelector('.pf-wallet'); w.classList.remove('pulse'); void w.offsetWidth; w.classList.add('pulse'); }
    else if (ev.type === 'commission' && !ev.skipped) { tel.log('commission_offer', { reward: ev.reward }); }
    else if (ev.type === 'recipe') { sfx('select'); tel.log('recipe', { id: ev.recipeId }); }
  }
  if (saleSound) sfx('sale');
}

// ---------------------------------------------------------------- workbench
let boardSize = 0;
const cellEls = new Map();
const cellKeys = new Map();

function buildBoard() {
  const board = $('board');
  board.innerHTML = '';
  cellEls.clear(); cellKeys.clear();
  boardSize = state.board.size;
  board.style.setProperty('--n', boardSize);
  $('app').classList.remove('n4', 'n5', 'n6'); $('app').classList.add('n' + boardSize);
  for (const i of E.activeCells(boardSize)) {
    const el = document.createElement('div');
    el.className = 'pf-cell';
    el.dataset.cell = i;
    el.setAttribute('role', 'gridcell');
    board.appendChild(el);
    cellEls.set(i, el);
  }
  sizeBoard();
}
function sizeBoard() {
  const bench = $('bench');
  const n = state.board.size;
  const w = bench.clientWidth, h = bench.clientHeight;
  const gap = n >= 6 ? 4 : 5, pad = n >= 6 ? 5 : 7;
  const side = Math.max(0, Math.min(w, h)) - pad * 2;
  const cell = Math.floor((side - (n - 1) * gap) / n);
  const root = document.documentElement.style;
  root.setProperty('--cell', Math.max(24, Math.min(84, cell)) + 'px');
  root.setProperty('--gap', gap + 'px'); root.setProperty('--pad', pad + 'px');
}
function renderBoard(fresh = new Set(), popped = new Set()) {
  if (boardSize !== state.board.size) buildBoard();
  const g = guidance(state, selected);
  const goal = nextGoal(state);
  const plan = deliverArmed ? new Set(E.commissionCheck(state, goalCells()).plan.cells) : goal.chk?.ready ? new Set(goal.chk.plan.cells) : new Set();
  const hint = new Set(g.cells);
  const sel = selected !== null ? state.board.cells[selected] : null;
  for (const [i, el] of cellEls) {
    const c = state.board.cells[i];
    const key = c ? `${c.id}` : '';
    if (cellKeys.get(i) !== key) {
      cellKeys.set(i, key);
      if (c) {
        el.innerHTML = partSVG(c.fam, c.tier) + `<span class="pf-tier">T${c.tier}</span>`;
        el.dataset.fam = c.fam; el.dataset.tier = c.tier;
        el.setAttribute('aria-label', `${partName(c.fam, c.tier)}, ${FAMILIES[c.fam].name} tier ${c.tier}`);
      } else { el.innerHTML = ''; delete el.dataset.fam; delete el.dataset.tier; el.setAttribute('aria-label', 'Empty'); }
    }
    el.classList.toggle('sel', i === selected);
    el.classList.toggle('match', !!sel && i !== selected && E.canMerge(state, selected, i));
    el.classList.toggle('hint', hint.has(i));
    el.classList.toggle('plan', plan.has(i) && !hint.has(i));
    if (fresh.has(i)) { el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); }
    if (popped.has(i)) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); sparks(el); }
  }
}
function sparks(el) {
  if (state.settings.reducedMotion) return;
  for (let k = 0; k < 3; k++) {
    const s = document.createElement('i');
    s.className = 'pf-spark';
    const a = Math.random() * Math.PI * 2;
    s.style.cssText = `left:50%;top:45%;--dx:${Math.cos(a) * 22}px;--dy:${Math.sin(a) * 22 - 8}px`;
    el.appendChild(s);
    setTimeout(() => s.remove(), 360);
  }
}
function shake(i) { const el = cellEls.get(i); if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

function select(i) {
  selected = i; scrapArmed = false;
  if (i !== null) sfx('select');
  renderBoard(); renderInfo();
}
function tryAct(from, to) {
  const target = state.board.cells[to];
  const r = E.act(state, from, to);
  if (!r.ok) {
    if (target) { select(to); return; } // tapping another part just changes selection
    tel.invalid(); shake(from); sfx('error'); return;
  }
  selected = null; scrapArmed = false;
  const merged = r.events.find(e => e.type === 'merged');
  state = r.state; handleEvents(r.events); save();
  renderUI(new Set(), merged ? new Set([to]) : new Set());
  if (!merged) sfx('select');
}

// Pointer input: tap-select + tap-target, or drag & drop. Works for mouse and touch.
let drag = null;
$('board').addEventListener('pointerdown', e => {
  const el = e.target.closest('.pf-cell'); if (!el) return;
  unlockAudio(); tel.input();
  const i = +el.dataset.cell;
  drag = { i, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId, ghost: null, over: null, hasPart: !!state.board.cells[i] };
  try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
});
$('board').addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id || !drag.hasPart) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
  if (!drag.moved) {
    drag.moved = true;
    const c = state.board.cells[drag.i];
    drag.ghost = document.createElement('div');
    drag.ghost.className = 'pf-ghost';
    drag.ghost.innerHTML = partSVG(c.fam, c.tier);
    document.body.appendChild(drag.ghost);
    cellEls.get(drag.i)?.classList.add('drag-src');
    if (selected !== drag.i) { selected = drag.i; renderBoard(); renderInfo(); }
  }
  drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
  const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pf-cell');
  const oi = over ? +over.dataset.cell : null;
  if (drag.over !== oi) { if (drag.over !== null) cellEls.get(drag.over)?.classList.remove('drop'); drag.over = oi; if (oi !== null && oi !== drag.i) over.classList.add('drop'); }
});
function endDrag(e, cancelled) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  d.ghost?.remove();
  cellEls.get(d.i)?.classList.remove('drag-src');
  if (d.over !== null) cellEls.get(d.over)?.classList.remove('drop');
  if (cancelled) { renderBoard(); return; }
  if (d.moved) {
    if (d.over !== null && d.over !== d.i) tryAct(d.i, d.over);
    else { selected = d.i; renderBoard(); renderInfo(); }
    return;
  }
  // tap
  const i = d.i;
  if (selected === null) { if (state.board.cells[i]) select(i); return; }
  if (selected === i) { select(null); return; }
  tryAct(selected, i);
}
$('board').addEventListener('pointerup', e => endDrag(e, false));
$('board').addEventListener('pointercancel', e => endDrag(e, true));
$('board').addEventListener('lostpointercapture', e => { if (drag && e.pointerId === drag.id && !drag.moved) return; });
// Tap outside the board and UI cancels selection.
document.addEventListener('pointerdown', e => {
  if (selected === null) return;
  if (e.target.closest('.pf-board, .pf-info, .pf-goal, .pf-drawer, button')) return;
  select(null);
});

// ---------------------------------------------------------------- info bar
function renderInfo() {
  const info = $('info');
  if (selected !== null && state.board.cells[selected]) {
    const c = state.board.cells[selected];
    const next = c.tier < MAX_TIER ? `Merge 2 → ${partName(c.fam, c.tier + 1)}` : 'Top tier';
    const uses = usesOf(c.fam, c.tier);
    info.className = 'pf-info';
    info.innerHTML = `${partSVG(c.fam, c.tier)}<div><b>${partName(c.fam, c.tier)} <span style="font-weight:600;color:var(--muted)">· ${FAMILIES[c.fam].name} T${c.tier}</span></b><small>${next}${uses ? ' · Used in ' + uses : ''}</small></div>` +
      `<button class="pf-scrap ${scrapArmed ? 'confirm' : ''}" type="button" id="scrapBtn">${ICONS.scrap}${scrapArmed ? 'Confirm scrap' : 'Scrap'}</button>`;
    $('scrapBtn').onclick = () => {
      tel.input();
      if (!scrapArmed) { scrapArmed = true; renderInfo(); return; }
      const i = selected; selected = null; scrapArmed = false;
      commit(E.scrap(state, i));
    };
    return;
  }
  const g = guidance(state, null);
  if (g.text) { info.className = 'pf-info tip'; info.textContent = g.text; deliverArmed = false; return; }
  if (state.commission) { renderCommissionInfo(info); return; }
  deliverArmed = false;
  info.className = 'pf-info tip';
  const line = state.lines[0];
  if (state.gates[COMMISSION.gate]) { info.textContent = `Next commission in ${Math.max(0, state.commissionAt - state.counters.crates)} crates.`; return; }
  if (state.counters.crates > 0 && state.counters.builds < 6) {
    const bn = E.bottleneck(line.slots, line.recipeId).map(k => STAGE_NAMES[k]).join(' & ');
    info.textContent = `Bottleneck: ${bn} — upgrade it for more output.`;
  } else info.textContent = state.counters.merges < 3 ? 'Drag or tap two identical parts to merge.' : '';
}
function goalCells() {
  const g = nextGoal(state);
  return g.kind === 'build' && g.chk?.module ? E.planBuild(state, g.chk.module.need).cells : [];
}
function renderCommissionInfo(info) {
  const c = state.commission;
  const chk = E.commissionCheck(state, goalCells());
  const counts = {};
  const icons = c.need.map(([fam, tier]) => { const k = fam + tier; counts[k] = (counts[k] ?? 0) + 1; const have = E.countParts(state, fam, tier) >= counts[k]; return `<span class="pf-commPart ${have ? 'have' : ''}" title="${partName(fam, tier)}">${partSVG(fam, tier)}</span>`; }).join('');
  info.className = 'pf-info comm';
  info.innerHTML = `<button type="button" class="pf-commOpen" id="commOpen" aria-label="Commission details"><span class="pf-commParts">${icons}</span><span class="pf-commText"><b>Commission +${c.reward} G</b><small>${chk.ready ? (deliverArmed ? 'Highlighted parts will be used' : 'All parts ready') : 'Optional · no time limit'}</small></span></button>` +
    (chk.ready ? `<button class="pf-btn ready pf-deliver" type="button" id="deliverBtn">${deliverArmed ? 'Confirm' : 'Deliver'}</button>` : '');
  $('commOpen').onclick = () => { tel.input(); openDrawer('contracts'); };
  $('deliverBtn')?.addEventListener('click', () => {
    tel.input(); unlockAudio();
    if (!deliverArmed) { deliverArmed = true; renderBoard(); renderInfo(); return; }
    deliverArmed = false;
    commit(E.deliverCommission(state, goalCells()));
  });
}
function usesOf(fam, tier) {
  const line = state.lines[0];
  const names = [];
  for (const k of STAGES) {
    const m = E.nextModule(state, 0, k);
    if (m && m.need.some(([f, t]) => f === fam && t === tier)) names.push(`${STAGE_NAMES[k]} Lv${m.level}`);
  }
  if (state.commission?.need.some(([f, t]) => f === fam && t === tier)) names.push('Commission');
  return names.join(', ');
}

// ---------------------------------------------------------------- goal card
function needChips(need, cost, plan) {
  const counts = {};
  let h = need.map(([fam, tier]) => {
    const k = fam + tier; counts[k] = (counts[k] ?? 0) + 1;
    const have = E.countParts(state, fam, tier) >= counts[k];
    return `<button type="button" class="pf-need ${have ? 'have' : ''}" data-recipe="${fam}:${tier}" aria-label="${partName(fam, tier)} ${have ? 'ready' : 'needed'}">${partSVG(fam, tier)}<span class="nm">${partName(fam, tier)}</span></button>`;
  }).join('');
  if (cost) h += `<span class="pf-need cost ${state.coins >= cost ? 'have' : ''}"><span class="pf-coinIcon">${coinSVG}</span>${cost} G</span>`;
  return h;
}
const REASON = { parts: 'Need parts', coins: 'Need coins', gate: 'Locked', max_level: 'Max level' };

function renderGoal() {
  const g = nextGoal(state);
  const btn = $('goalBtn');
  $('goalKicker').textContent = g.kind === 'milestone' ? 'EXPANSION' : g.kind === 'wait' ? 'RUNNING' : 'NEXT GOAL';
  $('goalTitle').textContent = g.title;
  $('goalDetail').textContent = g.detail ?? '';
  btn.hidden = false; btn.className = 'pf-cta'; btn.disabled = false;
  if (g.kind === 'build') {
    const m = g.chk.module;
    $('goalNeeds').innerHTML = needChips(m.need, m.cost);
    btn.textContent = g.chk.ready ? 'Build & Install' : (g.chk.reason === 'coins' ? `${m.cost} G` : REASON[g.chk.reason]);
    btn.disabled = !g.chk.ready;
    btn.classList.toggle('ready', g.chk.ready);
    btn.onclick = () => doBuild(g.stage);
  } else if (g.kind === 'milestone') {
    const p = g.p;
    $('goalNeeds').innerHTML = p.rows.map(r => `<span class="pf-need txt ${r.have >= r.need ? 'have' : ''}">${r.label} ${Math.min(r.have, r.need)}/${r.need}</span>`).join('') + `<span class="pf-need cost ${state.coins >= p.milestone.cost ? 'have' : ''}"><span class="pf-coinIcon">${coinSVG}</span>${p.milestone.cost} G</span>`;
    btn.textContent = p.ready ? 'Expand' : p.met ? `${p.milestone.cost} G` : 'Locked';
    btn.disabled = !p.ready;
    btn.classList.toggle('ready', p.ready);
    btn.onclick = () => { tel.input(); unlockAudio(); commit(E.buyMilestone(state, g.id)); };
  } else {
    $('goalNeeds').innerHTML = '';
    btn.hidden = g.kind === 'wait' || g.kind === 'done';
    btn.textContent = 'Machines'; btn.onclick = () => openDrawer('build');
  }
  for (const chip of $('goalNeeds').querySelectorAll('[data-recipe]')) chip.onclick = () => {
    const [fam, tier] = chip.dataset.recipe.split(':');
    toast(`${partName(fam, +tier)}: ${partRecipe(fam, +tier)}.`);
  };
}

function doBuild(stage) {
  tel.input(); unlockAudio();
  const chk = E.buildCheck(state, 0, stage);
  if (!chk.ready) { sfx('error'); toast(chk.reason === 'coins' ? `Need ${chk.module.cost} G.` : chk.reason === 'parts' ? `Missing: ${chk.plan.missing.map(n => partName(...n)).join(', ')}.` : 'Not available yet.'); return; }
  const target = stationEls[stage].querySelector('.pf-mach').getBoundingClientRect();
  const flights = chk.plan.cells.map(i => ({ i, rect: cellEls.get(i)?.getBoundingClientRect(), html: cellEls.get(i)?.querySelector('.pf-part')?.outerHTML }));
  if (commit(E.build(state, 0, stage))) {
    selected = null;
    if (!state.settings.reducedMotion) for (const f of flights) {
      if (!f.rect || !f.html) continue;
      const el = document.createElement('div');
      el.className = 'pf-flyPart';
      el.innerHTML = f.html;
      Object.assign(el.style, { left: f.rect.left + 'px', top: f.rect.top + 'px', width: f.rect.width + 'px', height: f.rect.height + 'px' });
      document.body.appendChild(el);
      requestAnimationFrame(() => { el.style.transform = `translate(${target.left + target.width / 2 - f.rect.left - f.rect.width / 2}px, ${target.top + target.height / 2 - f.rect.top - f.rect.height / 2}px) scale(.35)`; el.style.opacity = '0'; });
      setTimeout(() => el.remove(), 520);
    }
    const lv = state.lines[0].slots[stage];
    toast(`${MODULE_NAMES[stage][lv]} installed${lv > 1 ? ` — ${STAGE_NAMES[stage]} now ${RATES[stage][lv]}/min` : ''}.`);
    if (drawer) renderDrawer();
  }
}

// ---------------------------------------------------------------- product bar
function renderProduct() {
  const line = state.lines[0];
  const el = $('product');
  el.hidden = !state.gates.precision;
  if (el.hidden) { el.innerHTML = ''; return; }
  const meas = E.measuredRate(line);
  el.innerHTML = `<span>Product</span><div class="pf-seg">` + Object.values(PRODUCTS).map(p => {
    const locked = p.gate && !state.gates[p.gate];
    const inc = fmtRate(E.theoreticalIncome(line.slots, p.id));
    return `<button type="button" data-recipe="${p.id}" aria-pressed="${line.recipeId === p.id}" ${locked ? 'disabled' : ''}>${tokenSVG[p.id]}${p.name} <small>${p.price}G · ${inc}/m</small></button>`;
  }).join('') + `</div><span class="pf-meas" title="Measured over the last 30 active seconds">${meas === null ? '' : meas + '/min'}</span>`;
  for (const b of el.querySelectorAll('[data-recipe]')) b.onclick = () => { tel.input(); unlockAudio(); commit(E.setRecipe(state, 0, b.dataset.recipe), { silentFail: true }); };
}

// ---------------------------------------------------------------- stock row
function renderStock() {
  const g = guidance(state, selected);
  const el = $('stock');
  let h = state.families.map(f => `<button type="button" class="pf-stockBtn ${g.stock === f ? 'hint' : ''}" data-fam="${f}" aria-label="Get two ${partName(f, 0)}" title="${FAMILIES[f].name} stock">${partSVG(f, 0)}<span>${FAMILIES[f].short}<br><small>+2 ${partName(f, 0).toLowerCase()}</small></span></button>`).join('');
  if (state.gates[ASSIST.gate]) h += `<button type="button" class="pf-stockBtn assist" id="assistBtn" aria-label="Stock assist">Assist</button>`;
  el.innerHTML = h;
  for (const b of el.querySelectorAll('[data-fam]')) b.onclick = () => {
    tel.input(); unlockAudio();
    const r = E.stock(state, b.dataset.fam);
    if (!r.ok) { sfx('error'); toast(r.reason === 'board_full' ? 'Workbench full — merge parts or scrap one.' : 'Locked.'); tel.invalid(); return; }
    const cells = new Set(r.events[0].cells);
    state = r.state; handleEvents(r.events); save(); renderUI(cells);
  };
  $('assistBtn')?.addEventListener('click', () => { tel.input(); openDrawer('assist'); });
  el.style.flexWrap = state.families.length > 2 ? 'wrap' : '';
}

// ---------------------------------------------------------------- drawers
function openDrawer(kind, focus = null) {
  drawer = kind; drawerFocus = focus;
  $('drawer').hidden = false;
  renderDrawer();
  if (focus) $('drawerBody').querySelector(`[data-stage-card="${focus}"]`)?.scrollIntoView({ block: 'nearest' });
  tel.log('drawer', { kind });
}
function closeDrawer() { drawer = null; $('drawer').hidden = true; }
for (const el of document.querySelectorAll('[data-close]')) el.addEventListener('click', closeDrawer);
for (const el of document.querySelectorAll('[data-drawer]')) el.addEventListener('click', () => { tel.input(); unlockAudio(); openDrawer(el.dataset.drawer); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (drawer) closeDrawer(); else if (selected !== null) select(null); } });

function stageBuildCard(k) {
  const pv = upgradePreview(state, 0, k);
  const lv = state.lines[0].slots[k];
  const cur = lv ? `Now: ${MODULE_NAMES[k][lv]} · ${RATES[k][lv]}/min` : 'Empty slot';
  if (!pv.module) return `<div class="pf-card" data-stage-card="${k}"><div class="pf-cardHead"><span class="pf-thumb">${machineSVG(k, lv)}</span><div><b>${STAGE_NAMES[k]} · Lv ${lv}</b><small>${cur} — max level</small></div></div></div>`;
  const m = pv.module;
  const gateLocked = !state.gates[m.gate];
  const gateText = { firstCrate: 'Ship your first crate', workshop: 'Workshop expansion', exportBay: 'Export bay' }[m.gate];
  const gain = pv.after.income - pv.before.income;
  const delta = !STAGES.every(s => (s === k ? m.level : state.lines[0].slots[s]) > 0) ? '' :
    gain > 0 ? `<span class="pf-delta">Income ${fmtRate(pv.before.income)} → ${fmtRate(pv.after.income)} G/min</span>` : `<span class="pf-delta none">${pv.note ?? 'No change'}</span>`;
  const btn = gateLocked ? `<span class="pf-lock">${ICONS.lock}Unlocks with: ${gateText}</span>` :
    `<button class="pf-btn ${pv.ready ? 'ready' : ''}" type="button" data-build="${k}" ${pv.ready ? '' : 'disabled'}>${pv.ready ? 'Build & Install' : pv.reason === 'coins' ? `Need ${m.cost} G` : 'Need parts'}</button>`;
  return `<div class="pf-card" data-stage-card="${k}" ${drawerFocus === k ? 'style="box-shadow:inset 0 0 0 2px var(--brass)"' : ''}>
    <div class="pf-cardHead"><span class="pf-thumb">${machineSVG(k, m.level)}</span><div><b>${STAGE_NAMES[k]} → Lv ${m.level} · ${MODULE_NAMES[k][m.level]}</b><small>${cur} → ${RATES[k][m.level]}/min</small></div></div>
    <div class="pf-row">${needChips(m.need, m.cost)}</div>
    <div class="pf-row" style="justify-content:space-between">${delta}${btn}</div></div>`;
}
function milestoneCard(m) {
  const p = E.milestoneProgress(state, m.id);
  if (p.done) return `<div class="pf-card"><div class="pf-row"><b>${m.name}</b><span class="pf-lock" style="color:var(--sageD)">${ICONS.check}Done</span></div><span class="pf-note">${m.unlocks.join(' · ')}</span></div>`;
  return `<div class="pf-card"><div class="pf-row" style="justify-content:space-between"><b>${m.name}</b><span class="pf-need ${state.coins >= m.cost ? 'have' : ''}"><span class="pf-coinIcon">${coinSVG}</span>${m.cost} G</span></div>
    ${p.rows.map(r => `<div class="pf-row" style="justify-content:space-between"><span>${r.label}</span><b>${Math.min(r.have, r.need)}/${r.need}</b></div><div class="pf-progress"><i style="width:${Math.min(100, r.have / r.need * 100)}%"></i></div>`).join('')}
    ${p.prior ? '' : '<span class="pf-note">Requires the previous expansion.</span>'}
    <span class="pf-note">Unlocks: ${m.unlocks.join(' · ')}</span>
    <button class="pf-btn ${p.ready ? 'ready' : ''}" type="button" data-milestone="${m.id}" ${p.ready ? '' : 'disabled'}>${p.ready ? 'Expand' : p.met ? `Need ${m.cost} G` : 'Not yet'}</button></div>`;
}
function renderDrawer() {
  if (!drawer) return;
  const body = $('drawerBody');
  const line = state.lines[0];
  let title = '', h = '';
  if (drawer === 'build') {
    title = 'Build & upgrade';
    h = `<div class="pf-row" style="justify-content:space-between"><div class="pf-sectionTitle">Line A machines</div><button class="pf-btn ghost" style="min-height:34px" type="button" data-goto="machines">Line stats</button></div>` + STAGES.map(stageBuildCard).join('') +
      `<div class="pf-sectionTitle">Expansions</div>` + MILESTONES.map(milestoneCard).join('');
  } else if (drawer === 'machines') {
    title = 'Machines';
    const rate = E.theoreticalRate(line.slots, line.recipeId), meas = E.measuredRate(line);
    const bn = line.slots.press ? E.bottleneck(line.slots, line.recipeId).map(k => STAGE_NAMES[k]).join(' & ') : '—';
    h = `<div class="pf-card"><dl class="pf-kv">
      <dt>Product</dt><dd>${PRODUCTS[line.recipeId].name} · ${PRODUCTS[line.recipeId].price} G per crate</dd>
      <dt>Line rate (theoretical)</dt><dd>${fmtRate(rate)} crates/min</dd>
      <dt>Income (theoretical)</dt><dd>${fmtRate(rate * PRODUCTS[line.recipeId].price)} G/min</dd>
      <dt>Measured, last 30 s</dt><dd>${meas === null ? 'collecting…' : meas + ' crates/min'}</dd>
      <dt>Bottleneck</dt><dd>${bn}</dd>
      <dt>Best product for this build</dt><dd>${line.slots.press ? PRODUCTS[bestRecipe(state, line.slots)].name : '—'}</dd>
      <dt>Crates shipped</dt><dd>${state.counters.crates}</dd></dl></div>` +
      STAGES.map(k => {
        const lv = line.slots[k], st = E.stageStatus(state, 0, k);
        return `<div class="pf-card"><div class="pf-cardHead"><span class="pf-thumb">${machineSVG(k, lv)}</span><div><b>${STAGE_NAMES[k]} · ${lv ? 'Lv ' + lv + ' ' + MODULE_NAMES[k][lv] : 'not built'}</b><small>${STAGE_ROLE[k]}</small></div></div>
        <div class="pf-row" style="justify-content:space-between"><span>${lv ? RATES[k][lv] + ' / min' : '—'} · ${statusText(k, st)}</span><button class="pf-btn ghost" type="button" data-goto-build="${k}">Upgrade</button></div></div>`;
      }).join('') +
      `<div class="pf-card"><div class="pf-toggle"><span>Pause production</span><button type="button" data-toggle="paused" aria-pressed="${state.paused}"></button></div></div>`;
  } else if (drawer === 'settings') {
    title = 'Settings';
    h = `<div class="pf-card">
      <div class="pf-toggle"><span>Sound</span><button type="button" data-toggle="sound" aria-pressed="${!state.settings.muted}"></button></div>
      <div class="pf-toggle"><span>Reduced motion</span><button type="button" data-toggle="reducedMotion" aria-pressed="${state.settings.reducedMotion}"></button></div>
      <div class="pf-toggle"><span>Guidance hints</span><button type="button" data-toggle="hints" aria-pressed="${!state.tutorial.skipped}"></button></div>
      <div class="pf-toggle"><span>Pause production</span><button type="button" data-toggle="paused" aria-pressed="${state.paused}"></button></div></div>
      <button class="pf-btn ghost" type="button" data-goto="machines">Machines &amp; line stats</button>
      <div class="pf-card"><b>Playtest data</b><span class="pf-note">Stored only on this device. Nothing is uploaded.</span><button class="pf-btn ghost" type="button" id="exportLog">Download playtest log</button></div>
      <div class="pf-card"><b>Start over</b><span class="pf-note">Erases this workshop. A backup copy of the save is kept on this device.</span><button class="pf-btn danger" type="button" id="resetBtn">Reset progress</button></div>
      <span class="pf-note" style="text-align:center">Pocket Foundry · ${VERSION}</span>`;
  } else if (drawer === 'contracts') {
    title = 'Commissions';
    const c = state.commission;
    if (c) {
      const chk = E.commissionCheck(state, goalCells());
      h = `<div class="pf-card"><b>Deliver these three parts</b><div class="pf-row">${needChips(c.need, 0)}</div>
        <div class="pf-row" style="justify-content:space-between"><span class="pf-delta">Reward ${c.reward} G</span><span class="pf-note">Fixed price · no time limit</span></div>
        <div class="pf-row"><button class="pf-btn ${chk.ready ? 'ready' : ''}" type="button" id="drawerDeliver" ${chk.ready ? '' : 'disabled'}>${chk.ready ? 'Deliver' : 'Missing parts'}</button><button class="pf-btn ghost" type="button" id="skipComm">Show another</button></div></div>`;
    } else h = `<div class="pf-card"><b>No commission right now</b><span class="pf-note">${state.gates[COMMISSION.gate] ? `The next one arrives after ${Math.max(0, state.commissionAt - state.counters.crates)} more crates ship.` : 'Commissions open with the Workshop expansion.'}</span></div>`;
    h += `<span class="pf-note">Commissions are optional extra income. Ignoring or skipping one never costs anything; a new one arrives every ${COMMISSION.every} crates shipped.</span>`;
  } else if (drawer === 'assist') {
    title = 'Stock assist';
    h = `<span class="pf-note">Free, no timer: pick exactly what you need.</span><div class="pf-assistGrid">` +
      state.families.flatMap(f => [
        `<button type="button" data-assist="${f}:t0">${partSVG(f, 0)}<span>2 × ${partName(f, 0)}</span></button>`,
        `<button type="button" data-assist="${f}:t1">${partSVG(f, 1)}<span>1 × ${partName(f, 1)}</span></button>`
      ]).join('') + '</div>';
  }
  $('drawerTitle').textContent = title;
  const scroll = body.scrollTop;
  if (body.dataset.html !== h) { body.innerHTML = h; body.dataset.html = h; body.scrollTop = scroll; }
  for (const b of body.querySelectorAll('[data-build]')) b.onclick = () => doBuild(b.dataset.build);
  for (const b of body.querySelectorAll('[data-milestone]')) b.onclick = () => { tel.input(); commit(E.buyMilestone(state, b.dataset.milestone)); renderDrawer(); };
  for (const b of body.querySelectorAll('[data-goto]')) b.onclick = () => openDrawer(b.dataset.goto);
  for (const b of body.querySelectorAll('[data-goto-build]')) b.onclick = () => openDrawer('build', b.dataset.gotoBuild);
  for (const b of body.querySelectorAll('[data-recipe]')) b.onclick = () => { const [fam, tier] = b.dataset.recipe.split(':'); toast(`${partName(fam, +tier)}: ${partRecipe(fam, +tier)}.`); };
  for (const b of body.querySelectorAll('[data-assist]')) b.onclick = () => {
    tel.input();
    const [fam, mode] = b.dataset.assist.split(':');
    const r = E.assist(state, fam, mode);
    if (!r.ok) { toast(r.reason === 'board_full' ? 'Workbench full.' : 'Not available.'); return; }
    const cells = new Set(r.events[0].cells);
    state = r.state; handleEvents(r.events); save(); renderUI(cells); closeDrawer();
  };
  for (const b of body.querySelectorAll('[data-toggle]')) b.onclick = () => {
    tel.input();
    const k = b.dataset.toggle;
    if (k === 'paused') commit(E.setPaused(state, !state.paused));
    else if (k === 'sound') { commit(E.setSetting(state, 'muted', !state.settings.muted)); setMuted(state.settings.muted); unlockAudio(); sfx('select'); }
    else if (k === 'reducedMotion') { commit(E.setSetting(state, 'reducedMotion', !state.settings.reducedMotion)); applyMotion(); }
    else if (k === 'hints') { const s = structuredClone(state); s.tutorial.skipped = !s.tutorial.skipped; state = s; save(); renderUI(); }
    renderDrawer();
  };
  $('drawerDeliver')?.addEventListener('click', () => { tel.input(); deliverArmed = false; commit(E.deliverCommission(state, goalCells())); closeDrawer(); });
  $('skipComm')?.addEventListener('click', () => { tel.input(); commit(E.skipCommission(state)); tel.log('commission_skip'); });
  $('exportLog')?.addEventListener('click', () => {
    tel.save();
    const blob = new Blob([tel.export()], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pocket-foundry-playtest.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('resetBtn')?.addEventListener('click', e => {
    const b = e.currentTarget;
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again to erase'; return; }
    try { localStorage.setItem(SAVE_KEY + '-backup', E.serialize(state)); } catch { /* ignore */ }
    state = E.createFactoryState(); selected = null; tel.log('reset'); save(); closeDrawer(); renderUI(); toast('Fresh workshop.');
  });
}

function applyMotion() {
  document.body.classList.toggle('reduced', !!state.settings.reducedMotion);
}

// ---------------------------------------------------------------- top-level render
function renderUI(fresh, popped) {
  renderBoard(fresh, popped);
  renderGoal();
  renderProduct();
  renderStock();
  renderInfo();
  updateBadge();
  $('pauseBtn').innerHTML = state.paused ? ICONS.play : ICONS.pause;
  $('pauseBtn').setAttribute('aria-label', state.paused ? 'Resume production' : 'Pause production');
  if (drawer) renderDrawer();
}
function updateBadge() {
  const pv = STAGES.map(k => E.buildCheck(state, 0, k)).filter(c => c.ready).length + MILESTONES.filter(m => E.milestoneProgress(state, m.id).ready).length;
  $('buildBadge').hidden = !pv; $('buildBadge').textContent = pv;
  const g = nextGoal(state);
  for (const k of STAGES) stationEls[k].classList.toggle('hint', g.kind === 'build' && g.stage === k && !!g.chk?.ready);
}
$('pauseBtn').addEventListener('click', () => { tel.input(); commit(E.setPaused(state, !state.paused)); });

let toastTimer = 0;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---------------------------------------------------------------- main loop
let blurred = false;
const runtimePaused = () => document.hidden || blurred;
let last = performance.now();
let uiTick = 0;
function frame(now) {
  const dt = Math.min(250, Math.max(0, now - last));
  last = now;
  tel.tick(dt, !document.hidden);
  if (!runtimePaused()) {
    const r = E.advanceFactory(state, dt);
    if (r.state !== state) { state = r.state; dirty = true; }
    if (r.events.length) {
      handleEvents(r.events);
      renderGoal(); renderProduct(); renderBoard(); renderInfo();
      updateBadge();
      if (drawer && drawer !== 'assist') renderDrawer();
    }
  }
  renderLine(dt);
  if ((uiTick += dt) > 1000) { uiTick = 0; if (drawer === 'machines') renderDrawer(); }
  if (dirty && now - lastSave > 3000) save();
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden) { save(); tel.log('hidden'); } else tel.log('visible'); });
addEventListener('pagehide', save);
addEventListener('blur', () => { blurred = true; });
addEventListener('focus', () => { blurred = false; last = performance.now(); });
addEventListener('pointerdown', () => { if (blurred) { blurred = false; last = performance.now(); } }, true);
addEventListener('resize', () => { sizeBoard(); });
if ('ResizeObserver' in window) new ResizeObserver(() => sizeBoard()).observe($('bench'));

buildBoard();
renderUI();
renderLine(0);
requestAnimationFrame(frame);

// Test hook (debug builds only): fast-forward simulated time deterministically.
if (DEBUG) window.__pf = {
  get state() { return state; },
  advance(ms) { for (let t = 0; t < ms; t += 100) { const r = E.advanceFactory(state, 100); state = r.state; handleEvents(r.events); } save(); renderUI(); },
  grant(coins) { const s = structuredClone(state); s.coins += coins; s.counters.earned += coins; state = s; save(); renderUI(); }
};
