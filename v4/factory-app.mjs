// Pocket Foundry 2.0 — DOM layer. All game rules live in core/factory-*.mjs.
import {
  GAME_VERSION, SAVE_KEY, TELEMETRY_KEY, FAMILIES, STAGES, LINE_KINDS, PRODUCTS, MILESTONES,
  STOCK_CAP, GOODS_CAP, INTAKE_CAP, MAX_TIER, TOOL_BONUS, partName, COMMISSION
} from './core/factory-config.mjs';
import * as E from './core/factory-engine.mjs';
import { upgradePreview, nextGoal, guidance, statusText, fmtRate, partRecipe, buildFeedback, productNote, toolLabel } from './core/factory-presentation.mjs';
import { ART_DEFS, partSVG, machineSVG, tokenSVG, coinSVG, ICONS } from './factory-art.mjs';
import { sfx, unlockAudio, setMuted, setHaptics, buzz } from './factory-audio.mjs';
import { createTelemetry } from './factory-telemetry.mjs';

const VERSION = GAME_VERSION;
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
let viewLine = 0;
let undoSnap = null;      // bench before the last merge (one step, ends on any other bench change)
let undoTimer = 0;
let combo = 0, lastMergeAt = 0;
let shownCoins = null;
const K = i => LINE_KINDS[state.lines[i].kind];
const stName = (i, k) => K(i).names[k];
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
  if (r.state.board !== state.board) undoSnap = null; // any other bench change ends the undo window
  state = r.state;
  handleEvents(r.events);
  save();
  renderUI();
  return true;
}

// ---------------------------------------------------------------- boot
document.body.insertAdjacentHTML('afterbegin', ART_DEFS);
$('coinIcon').innerHTML = coinSVG;
$('verTag').textContent = 'v' + VERSION;
$('dockBuildIcon').innerHTML = ICONS.build;
$('dockMachIcon').innerHTML = ICONS.machines;
$('dockSetIcon').innerHTML = ICONS.settings;
$('drawerClose').innerHTML = ICONS.close;
setMuted(state.settings.muted);
setHaptics(state.settings.haptics);
applyMotion();

const stationEls = Object.fromEntries(STAGES.map(k => [k, document.querySelector(`.pf-station[data-stage="${k}"]`)]));
const bufEls = { stock: document.querySelector('[data-buf=stock]'), goods: document.querySelector('[data-buf=goods]') };
for (const k of STAGES) {
  stationEls[k].innerHTML = `<span class="pf-prog"><i></i></span><span class="pf-mach"></span><span class="pf-tool" hidden></span><span class="pf-cap"><span></span><em></em></span><span class="pf-status"><i></i><span></span></span>`;
  stationEls[k].addEventListener('click', () => { tel.input(); unlockAudio(); stationTap(k); });
}
for (const b of Object.values(bufEls)) b.innerHTML = Array.from({ length: 6 }, () => '<span></span>').join('') + '<b></b><i class="pf-segBelt"></i>';
const beltEls = { press: bufEls.stock.querySelector('.pf-segBelt'), assembler: bufEls.goods.querySelector('.pf-segBelt'), packer: null };
$('line').insertAdjacentHTML('beforeend', '<div class="pf-lineTabs" id="lineTabs" hidden></div>');
// The A→B link is its own conveyor strip under the line, never over the HUD.
$('line').insertAdjacentHTML('afterend', '<div class="pf-feed" id="feed" role="img" hidden></div>');

// Tapping a machine: with a merged part selected, fit it as a tool; otherwise
// make that machine the goal and open its card. The game never picks for you.
function stationTap(k) {
  const line = state.lines[viewLine];
  const part = selected !== null ? state.board.cells[selected] : null;
  if (part && E.toolsUnlocked(state) && line.slots[k] > 0 && part.tier >= 1) { fitTool(k, selected); return; }
  if (part && E.toolsUnlocked(state) && part.tier === 0) toast('Raw parts cannot be tools — merge them first.');
  const r = E.setTarget(state, viewLine, k);
  if (r.ok) { commit(r); tel.log('target', { line: viewLine, stage: k }); }
  openDrawer('build', viewLine + ':' + k);
}
function fitTool(k, cell) {
  const r = E.fitTool(state, viewLine, k, cell);
  if (!r.ok) { sfx('error'); toast(r.reason === 'no_machine' ? 'Build this machine first.' : r.reason === 'tier' ? 'Raw parts cannot be tools — merge them first.' : 'Tools unlock with the Workshop expansion.'); return; }
  selected = null;
  const ev = r.events[0];
  if (commit(r)) {
    sfx('tool'); buzz('tool'); tel.first('tool'); tel.log('tool', { line: viewLine, stage: k, tier: ev.tool.tier });
    renderLine(0); bump(stationEls[k]);
    const te = stationEls[k].querySelector('.pf-tool'); te.classList.remove('snap'); void te.offsetWidth; te.classList.add('snap');
    toast(`${stName(viewLine, k)} fitted with ${toolLabel(ev.tool)}${ev.returned ? ` · ${partName(ev.returned.fam, ev.returned.tier)} returned to the bench` : ''}.`);
  }
}
function bump(el) { el.classList.remove('installed'); void el.offsetWidth; el.classList.add('installed'); }

// ---------------------------------------------------------------- line view (per frame)
const view = { levels: {}, status: {}, buf: {}, coins: -1, spin: { press: 0, assembler: 0, packer: 0 }, stock: 0, goods: 0, income: '', line: -1, tools: {}, tabs: '', feed: '' };

function renderLine(dt) {
  if (viewLine >= state.lines.length) viewLine = 0;
  const line = state.lines[viewLine];
  const out = E.factoryOutput(state);
  if (view.line !== viewLine) { view.line = viewLine; view.levels = {}; view.status = {}; view.buf = {}; view.tools = {}; view.stock = line.stock; view.goods = line.goods.length; $('line').dataset.kind = line.kind; }
  for (const k of STAGES) {
    const el = stationEls[k];
    const lv = line.slots[k];
    if (view.levels[k] !== lv) {
      const was = view.levels[k];
      view.levels[k] = lv;
      el.querySelector('.pf-mach').innerHTML = machineSVG(k, lv, line.kind);
      el.querySelector('.pf-cap span').textContent = stName(viewLine, k);
      el.querySelector('.pf-cap em').textContent = lv ? `Lv ${lv}` : 'Empty';
      el.setAttribute('aria-label', `${stName(viewLine, k)} ${lv ? 'level ' + lv : 'not built'}`);
      if (was !== undefined && lv > was) bump(el);
    }
    const tool = line.tools[k];
    const tk = tool ? tool.fam + tool.tier : '';
    if (view.tools[k] !== tk) {
      view.tools[k] = tk;
      const te = el.querySelector('.pf-tool');
      te.hidden = !tool;
      te.innerHTML = tool ? `${partSVG(tool.fam, tool.tier)}<b>+${TOOL_BONUS[tool.tier]}%</b>` : '';
    }
    const st = E.stageStatus(state, viewLine, k);
    const why = st === 'starved' ? E.starvedOn(state, viewLine, k) : null;
    if (view.status[k] !== st + why) {
      view.status[k] = st + why;
      el.dataset.status = st;
      el.querySelector('.pf-status span').textContent = statusText(k, st, why);
      beltEls[k]?.classList.toggle('run', st === 'running');
    }
    const p = st === 'running' ? E.jobProgress(line, k) : 0;
    const svg = el.querySelector('.pf-mach svg');
    el.querySelector('.pf-prog i').style.setProperty('--p', p.toFixed(3));
    if (svg) {
      if (st === 'running') view.spin[k] = (view.spin[k] + dt * 0.3 * lv) % 360;
      svg.style.setProperty('--spin', view.spin[k].toFixed(1) + 'deg');
      svg.style.setProperty('--ram', (p < .65 ? p / .65 : (1 - p) / .35).toFixed(3));
      if (k === 'press') {
        svg.style.setProperty('--onBed', st === 'running' ? 1 : 0);
        const hit = st === 'running' && p > .6 && p < .72; // impact squash as the ram bottoms out
        if (hit !== el.classList.contains('impact')) { el.classList.toggle('impact', hit); if (hit) sfx('press'); }
      }
      if (k === 'assembler') svg.style.setProperty('--arm', (0.5 - 0.5 * Math.cos(p * Math.PI * 2)).toFixed(3));
      if (k === 'packer') svg.style.setProperty('--slide', p.toFixed(3));
    }
  }
  renderTabs(out);
  // belt speed follows the line's real rate
  const rate = out.lines[viewLine].rate;
  const dur = rate > 0 ? Math.max(0.25, 18 / rate) : 2;
  $('line').style.setProperty('--beltDur', dur.toFixed(2) + 's');

  // buffers
  const stockTok = line.kind === 'B' ? 'frame' : 'stock';
  const stockKey = line.stock + '|' + (line.jobs.press ? 1 : 0) + stockTok;
  if (view.buf.stock !== stockKey) {
    view.buf.stock = stockKey;
    const spans = bufEls.stock.querySelectorAll('span');
    spans.forEach((s, i) => { s.className = i < line.stock ? 'on' : ''; s.innerHTML = tokenSVG[stockTok]; });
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
  if (line.stock > view.stock) fly(stockTok, 'press', bufEls.stock);
  if (line.goods.length > view.goods) fly(line.goods[line.goods.length - 1], 'assembler', bufEls.goods);
  view.stock = line.stock; view.goods = line.goods.length;

  // the balance counts up instead of jumping, so income is felt, not just read
  if (shownCoins === null || state.settings.reducedMotion || shownCoins > state.coins) shownCoins = state.coins;
  else if (shownCoins < state.coins) shownCoins = Math.min(state.coins, shownCoins + Math.max(1, Math.ceil((state.coins - shownCoins) * Math.min(1, dt / 120))));
  if (view.coins !== shownCoins) { view.coins = shownCoins; $('coins').textContent = shownCoins; }
  const inc = state.lines[0].slots.press ? `${fmtRate(out.income)} G/min` : '';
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
// Line tabs (only once Line B exists) and the A→B feed indicator.
function renderTabs(out) {
  const tag = state.lines.length > 1 ? `${K(viewLine).title} · ${fmtRate(out.lines[viewLine].rate)}/min` : '';
  if (view.tabs !== tag) { view.tabs = tag; $('lineTabs').hidden = !tag; $('lineTabs').textContent = tag; }
  // The A→B link is drawn as a chute with real tokens: Line A's Standard goods
  // drop into it and the Kit Bench pulls from it. Precision breaks the chain
  // visibly: the chute empties and shows the Precision box crossed out.
  const b = state.lines.findIndex(l => l.kind === 'B');
  let key = '';
  if (b >= 0 && state.lines[b].recipeId === 'kit' && state.lines[b].slots.press > 0) {
    const n = state.lines[b].intake.length, cut = state.lines[0].recipeId !== 'standard';
    key = `${viewLine === b ? 'in' : 'out'}|${n}|${cut}`;
  }
  if (view.feed !== key) {
    view.feed = key;
    const el = $('feed');
    el.hidden = !key;
    if (key) {
      const [dir, n, cut] = key.split('|');
      const slots = Array.from({ length: INTAKE_CAP }, (_, i) => `<i class="${i < +n ? 'on' : ''}">${tokenSVG.standard}</i>`).join('');
      const isCut = cut === 'true';
      const label = dir === 'in' ? (isCut ? 'Line A makes Precision' : 'from Line A') : (isCut ? 'Kits get nothing' : 'to Line B kits');
      const ends = dir === 'in' ? ['Line A', 'Kit Bench'] : ['Standard', 'Line B'];
      el.className = `pf-feed ${dir} ${isCut ? 'cut' : ''}`;
      el.setAttribute('aria-label', `${label}: ${n}/${INTAKE_CAP} Standard goods waiting`);
      el.innerHTML = isCut
        ? `<span class="pf-x">${tokenSVG.precision}</span><b>${dir === 'in' ? 'Line A on Precision' : 'Precision'}</b><span class="pf-feedSlots">${slots}</span><b>${dir === 'in' ? 'No kits' : 'Kits stop'}</b><span class="pf-sr">${label}</span>`
        : `<span class="pf-end">${ends[0]}</span><span class="pf-arrow"></span><span class="pf-feedSlots">${slots}</span><span class="pf-arrow"></span><span class="pf-end">${ends[1]}</span><span class="pf-sr">${label}</span>`;
    }
  }
}
// A Standard good leaving Line A for the Line B chute (shown on Line A).
function feedFx() {
  if (state.settings.reducedMotion || document.hidden || state.lines[viewLine].kind !== 'A' || $('feed').hidden) return;
  const fx = $('fx'), host = $('line').getBoundingClientRect();
  const a = stationEls.assembler.querySelector('.pf-mach').getBoundingClientRect(), t = $('feed').getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'pf-fly';
  el.innerHTML = tokenSVG.standard;
  el.style.left = (a.right - host.left - 20) + 'px';
  el.style.top = (a.top - host.top + 24) + 'px';
  fx.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = `translate(${t.left + t.width / 2 - a.right + 8}px, ${t.bottom - a.top - 30}px) scale(.8)`; el.style.opacity = '.3'; });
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
  // a coin arcs from the packer to the wallet (throttled for busy lines)
  const now = performance.now();
  if (now - (saleFx.last ?? 0) < 260) return;
  saleFx.last = now;
  const a = stationEls.packer.querySelector('.pf-mach').getBoundingClientRect(), w2 = $('coinIcon').getBoundingClientRect();
  const c = document.createElement('div');
  c.className = 'pf-coinFly';
  c.innerHTML = coinSVG;
  const x0 = a.left + a.width * 0.62, y0 = a.top + a.height * 0.45;
  Object.assign(c.style, { left: x0 + 'px', top: y0 + 'px' });
  document.body.appendChild(c);
  const dx = w2.left - x0, dy = w2.top - y0;
  c.animate([{ transform: 'translate(0,0) scale(.7)', opacity: 1 }, { transform: `translate(${dx * 0.45}px, ${dy * 0.35 - 46}px) scale(1.05)`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px, ${dy}px) scale(.8)`, opacity: .9 }],
    { duration: 620, easing: 'cubic-bezier(.35,0,.65,1)' }).onfinish = () => c.remove();
}

// ---------------------------------------------------------------- events
function handleEvents(events) {
  let saleSound = false;
  for (const ev of events) {
    if (ev.type === 'sold') {
      if (ev.line === viewLine) saleFx(ev);
      saleSound = true;
      tel.first('sale');
      if (state.counters.crates === 1) toast('First crate sold! Income now flows automatically.');
    } else if (ev.type === 'merged') {
      const step = ev.chain;
      setTimeout(() => sfx('merge', { tier: ev.tier, chain: step, combo }), step * 130);
      tel.first('merge'); tel.log('merge', { fam: ev.fam, tier: ev.tier, chain: ev.chain });
      if (ev.chain === 1) tel.first('chain');
    } else if (ev.type === 'fed') {
      if (state.lines[viewLine].kind === 'A') { feedFx(); sfx('fed'); }
    } else if (ev.type === 'built') {
      sfx('build'); buzz('build');
      tel.first(ev.stage === 'press' && ev.level === 1 ? 'install' : 'upgrade');
      tel.log('build', { stage: ev.stage, level: ev.level, cost: ev.cost, coinsAfter: state.coins });
    } else if (ev.type === 'gate') {
      tel.log('gate', { id: ev.id });
      if (ev.id === 'precision') toast('Precision product unlocked — 2 stock → one 8 G crate.');
      if (ev.id === 'tools') { toast('Tool sockets open: drag a merged part onto any machine to speed it up.'); for (const k of STAGES) { stationEls[k].classList.remove('beckon'); void stationEls[k].offsetWidth; stationEls[k].classList.add('beckon'); } }
    } else if (ev.type === 'milestone') {
      sfx('milestone'); buzz('milestone'); tel.log('milestone', { id: ev.id });
      toast({ workshop: 'Workshop: 5×5 bench, Level 3 machines, 3 parts per tap, and commissions.',
        exportBay: 'Export bay open: 6×6 bench, Fluid & Electronics stock, Level 4 machines.',
        secondLine: 'Second line delivered! Build the Frame Press to start Line B.',
        advancedFloor: 'Advanced floor: Level 3–4 for Line B, 4 parts per tap.' }[ev.id]);
      if (ev.id === 'secondLine') { viewLine = state.lines.length - 1; tel.first('lineB'); }
    } else if (ev.type === 'stocked') sfx('stock');
    else if (ev.type === 'scrapped') sfx('ratchet');
    else if (ev.type === 'delivered') { sfx('ship'); sfx('milestone'); tel.first('commission'); tel.log('commission', { reward: ev.reward }); toast(`Commission delivered: +${ev.reward} G · ${ev.left} left in the order book`); const w = document.querySelector('.pf-wallet'); w.classList.remove('pulse'); void w.offsetWidth; w.classList.add('pulse'); }
    else if (ev.type === 'commission' && !ev.skipped) { tel.log('commission_offer', { reward: ev.reward }); }
    else if (ev.type === 'recipe') { sfx('select'); tel.log('recipe', { id: ev.recipeId }); }
  }
  if (saleSound) sfx('ship');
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
    const m = !!sel && i !== selected && E.canMerge(state, selected, i);
    el.classList.toggle('match', m);
    // chain preview: how many parts this drop would fuse in one go
    const ch = m ? E.chainCells(state, i, sel.fam, sel.tier + 1, selected).length : 0;
    if (ch) el.dataset.chain = '×' + (ch + 1); else delete el.dataset.chain;
    el.classList.toggle('hint', hint.has(i));
    el.classList.toggle('plan', plan.has(i) && !hint.has(i));
    if (fresh.has(i)) { el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); }
    if (popped.has(i)) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); sparks(el, c?.tier ?? 1); }
  }
}
// Sparks scale with what was made: a Gear is a flick, a Drive shaft is a burst.
function sparks(el, tier = 1) {
  if (state.settings.reducedMotion) return;
  const n = 3 + tier * 2, r = 18 + tier * 5;
  for (let k = 0; k < n; k++) {
    const s = document.createElement('i');
    s.className = 'pf-spark' + (tier >= 3 ? ' hot' : '');
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.6;
    s.style.cssText = `left:50%;top:45%;--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r - 8}px`;
    el.appendChild(s);
    setTimeout(() => s.remove(), 420);
  }
  const ring = document.createElement('b');
  ring.className = 'pf-ring t' + Math.min(4, tier);
  el.appendChild(ring);
  setTimeout(() => ring.remove(), 450);
}
function shake(i) { const el = cellEls.get(i); if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

function select(i) {
  selected = i; scrapArmed = false;
  if (i !== null) sfx('select');
  renderBoard(); renderInfo(); updateBadge();
}
function tryAct(from, to) {
  const target = state.board.cells[to];
  const r = E.act(state, from, to);
  if (!r.ok) {
    if (target) { select(to); return; } // tapping another part just changes selection
    tel.invalid(); shake(from); sfx('error'); return;
  }
  selected = null; scrapArmed = false;
  const merges = r.events.filter(e => e.type === 'merged');
  const before = state;
  const rects = new Map(merges.map(e => [e.from, cellEls.get(e.from)?.getBoundingClientRect()]));
  const now = performance.now();
  if (merges.length) { combo = now - lastMergeAt < 1600 ? Math.min(combo + 1, 3) : 0; lastMergeAt = now; }
  state = r.state; handleEvents(r.events); save();
  renderUI(new Set(), merges.length ? new Set([to]) : new Set());
  if (!merges.length) { sfx('select'); return; }
  buzz(merges.length > 1 ? 'chain' : 'merge');
  undoSnap = { cells: structuredClone(before.board.cells), merges: before.counters.merges, size: before.board.size };
  clearTimeout(undoTimer); undoTimer = setTimeout(() => { undoSnap = null; renderInfo(); }, 6000);
  renderInfo();
  if (merges.length > 1) chainFx(merges, rects, to);
}
// Chain: each fused neighbour slides into the result, one beat at a time.
function chainFx(merges, rects, to) {
  const target = cellEls.get(to);
  if (!target) return;
  tel.log('chain', { length: merges.length, tier: merges.at(-1).tier });
  const tb = target.getBoundingClientRect();
  merges.slice(1).forEach((e, k) => {
    setTimeout(() => {
      const r0 = rects.get(e.from);
      if (r0 && !state.settings.reducedMotion) {
        const g = document.createElement('div');
        g.className = 'pf-flyPart';
        g.innerHTML = partSVG(e.fam, e.tier - 1);
        Object.assign(g.style, { left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', height: r0.height + 'px', transition: 'transform .16s ease-in, opacity .16s' });
        document.body.appendChild(g);
        requestAnimationFrame(() => { g.style.transform = `translate(${tb.left - r0.left}px, ${tb.top - r0.top}px) scale(.8)`; g.style.opacity = '.4'; });
        setTimeout(() => g.remove(), 200);
      }
      target.classList.remove('pop'); void target.offsetWidth; target.classList.add('pop');
      sparks(target, e.tier);
    }, (k + 1) * 130);
  });
  if (!state.settings.reducedMotion) {
    const tag = document.createElement('div');
    tag.className = 'pf-chainTag';
    tag.textContent = `Chain ×${merges.length}`;
    Object.assign(tag.style, { left: tb.left + tb.width / 2 + 'px', top: tb.top + 'px' });
    document.body.appendChild(tag);
    setTimeout(() => tag.remove(), 1100);
  }
}

// Pointer input: tap-select + tap-target, or drag & drop. Works for mouse and touch.
let drag = null;
$('board').addEventListener('pointerdown', e => {
  const el = e.target.closest('.pf-cell'); if (!el) return;
  unlockAudio(); tel.input();
  const i = +el.dataset.cell;
  drag = { i, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId, ghost: null, over: null, station: null, hasPart: !!state.board.cells[i] };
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
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  const over = hit?.closest('.pf-cell');
  const oi = over ? +over.dataset.cell : null;
  if (drag.over !== oi) { if (drag.over !== null) cellEls.get(drag.over)?.classList.remove('drop'); drag.over = oi; if (oi !== null && oi !== drag.i) over.classList.add('drop'); }
  const stn = E.toolsUnlocked(state) ? hit?.closest('.pf-station') : null;
  const sk = stn ? stn.dataset.stage : null;
  if (drag.station !== sk) { if (drag.station) stationEls[drag.station].classList.remove('drop'); drag.station = sk; if (sk) stn.classList.add('drop'); }
});
function endDrag(e, cancelled) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  d.ghost?.remove();
  cellEls.get(d.i)?.classList.remove('drag-src');
  if (d.over !== null) cellEls.get(d.over)?.classList.remove('drop');
  if (d.station) stationEls[d.station].classList.remove('drop');
  if (cancelled) { renderBoard(); return; }
  if (d.moved && d.station) { fitTool(d.station, d.i); return; }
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
  if (e.target.closest('.pf-board, .pf-info, .pf-goal, .pf-drawer, .pf-station, button')) return;
  select(null);
});

// ---------------------------------------------------------------- info bar
function renderInfo() {
  const info = $('info');
  if (selected !== null && state.board.cells[selected]) {
    const c = state.board.cells[selected];
    const next = c.tier < MAX_TIER ? `Merge 2 → ${partName(c.fam, c.tier + 1)}` : 'Top tier';
    const toolTxt = E.toolsUnlocked(state) && c.tier >= 1 ? `Tool +${TOOL_BONUS[c.tier]}%: tap a machine` : '';
    const uses = [usesOf(c.fam, c.tier), toolTxt].filter(Boolean).join(' · ');
    info.className = 'pf-info';
    info.innerHTML = `${partSVG(c.fam, c.tier)}<div><b>${partName(c.fam, c.tier)} <span style="font-weight:600;color:var(--muted)">· ${FAMILIES[c.fam].name} T${c.tier}</span></b><small>${next}${uses ? ' · ' + uses : ''}</small></div>` +
      `<button class="pf-scrap ${scrapArmed ? 'confirm' : ''}" type="button" id="scrapBtn">${ICONS.scrap}${scrapArmed ? 'Confirm scrap' : 'Scrap'}</button>`;
    $('scrapBtn').onclick = () => {
      tel.input();
      if (!scrapArmed) { scrapArmed = true; renderInfo(); return; }
      const i = selected; selected = null; scrapArmed = false;
      commit(E.scrap(state, i));
    };
    return;
  }
  if (undoSnap) {
    info.className = 'pf-info';
    info.innerHTML = `<span class="pf-infoTxt">${state.counters.merges - undoSnap.merges > 1 ? `Chain merge: ${state.counters.merges - undoSnap.merges} parts fused.` : 'Merged.'}</span><button class="pf-btn ghost pf-undo" type="button" id="undoBtn">Undo</button>`;
    $('undoBtn').onclick = () => { tel.input(); const r = E.undoMerge(state, undoSnap); undoSnap = null; if (r.ok) { state = r.state; save(); sfx('undo'); tel.log('undo'); renderUI(); } };
    return;
  }
  const g = guidance(state, null);
  if (g.text) { info.className = 'pf-info tip'; info.textContent = g.text; deliverArmed = false; return; }
  if (state.commission) { renderCommissionInfo(info); return; }
  deliverArmed = false;
  info.className = 'pf-info tip';
  if (E.toolsUnlocked(state) && state.counters.tools === 0) { info.textContent = 'New: drag a merged part onto a machine to fit it as a tool (+10% per tier).'; return; }
  if (state.gates[COMMISSION.gate] && state.deck.length) { info.textContent = `Next commission in ${Math.max(0, state.commissionAt - state.counters.crates)} crates · ${state.deck.length} in the order book.`; return; }
  if (state.counters.crates > 0 && state.counters.builds < 4) info.textContent = 'Tap a machine to inspect it and make it your goal. Status lights show what each one waits for.';
  else info.textContent = state.counters.merges < 3 ? 'Drag or tap two identical parts to merge.' : '';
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
  const names = [];
  state.lines.forEach((l, i) => {
    for (const k of STAGES) {
      const m = E.nextModule(state, i, k);
      if (m && state.gates[m.gate] && m.need.some(([f, t]) => f === fam && t === tier)) names.push(`${stName(i, k)} Lv${m.level}`);
    }
  });
  if (state.commission?.need.some(([f, t]) => f === fam && t === tier)) names.push('Commission');
  return names.length ? 'Used in ' + names.slice(0, 3).join(', ') : '';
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
const REASON = { parts: 'Need parts', coins: 'Need coins', gate: 'Locked', max_level: 'Max level', family: 'Needs new stock' };

function renderGoal() {
  const g = nextGoal(state);
  const btn = $('goalBtn');
  $('goalKicker').textContent = g.kind === 'milestone' || g.kind === 'choice' ? 'EXPANSION' : g.kind === 'wait' ? 'RUNNING' : g.tracked ? 'YOUR GOAL' : g.kind === 'build' && state.lines.length > 1 ? `NEXT · ${K(g.line).title.toUpperCase()}` : 'NEXT GOAL';
  $('goalTitle').textContent = g.title;
  $('goalDetail').textContent = g.detail ?? '';
  btn.hidden = false; btn.className = 'pf-cta'; btn.disabled = false;
  if (g.kind === 'build') {
    const m = g.chk.module;
    $('goalNeeds').innerHTML = needChips(m.need, m.cost);
    btn.textContent = g.chk.ready ? 'Build & Install' : (g.chk.reason === 'coins' ? `${m.cost} G` : REASON[g.chk.reason]);
    btn.disabled = !g.chk.ready;
    btn.classList.toggle('ready', g.chk.ready);
    btn.onclick = () => doBuild(g.line, g.stage);
  } else if (g.kind === 'milestone') {
    const p = g.p;
    $('goalNeeds').innerHTML = p.rows.map(r => `<span class="pf-need txt ${r.have >= r.need ? 'have' : ''}">${r.label} ${Math.min(r.have, r.need)}/${r.need}</span>`).join('') + `<span class="pf-need cost ${state.coins >= p.milestone.cost ? 'have' : ''}"><span class="pf-coinIcon">${coinSVG}</span>${p.milestone.cost} G</span>`;
    btn.textContent = p.ready ? 'Expand' : p.met ? `${p.milestone.cost} G` : 'Locked';
    btn.disabled = !p.ready;
    btn.classList.toggle('ready', p.ready);
    btn.onclick = () => { tel.input(); unlockAudio(); commit(E.buyMilestone(state, g.id)); };
  } else if (g.kind === 'choice') {
    $('goalNeeds').innerHTML = g.ids.map(id => `<span class="pf-need txt have">${E.milestoneProgress(state, id).milestone.name}</span>`).join('');
    btn.textContent = 'Choose'; btn.classList.add('ready');
    btn.onclick = () => { tel.input(); openDrawer('build', 'expansions'); };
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

// Install: the machine drops in, dust kicks up, the line jolts, and the new
// speed counts in over the station.
function installFx(stage, lb) {
  const st = stationEls[stage];
  $('line').classList.remove('jolt'); void $('line').offsetWidth; $('line').classList.add('jolt');
  if (state.settings.reducedMotion) return;
  for (let k = 0; k < 7; k++) {
    const d = document.createElement('i');
    d.className = 'pf-dust';
    d.style.cssText = `left:${20 + k * 10}%;--dx:${(k - 3) * 7}px;animation-delay:${k * 12}ms`;
    st.appendChild(d);
    setTimeout(() => d.remove(), 700);
  }
  const lineRate = E.stageRate(state.lines[lb.line], stage);
  const t = document.createElement('span');
  t.className = 'pf-rateTag';
  t.textContent = `${fmtRate(lineRate)}/min`;
  st.appendChild(t);
  setTimeout(() => t.remove(), 1500);
}
function doBuild(li, stage) {
  tel.input(); unlockAudio();
  const chk = E.buildCheck(state, li, stage);
  if (!chk.ready) { sfx('error'); buzz('error'); toast(chk.reason === 'family' ? 'Needs Fluid or Electronics stock — open the Export bay first.' : chk.reason === 'coins' ? `Need ${chk.module.cost} G.` : chk.reason === 'parts' ? `Missing: ${chk.plan.missing.map(n => partName(...n)).join(', ')}.` : 'Not available yet.'); return; }
  if (viewLine !== li) { viewLine = li; renderLine(0); }
  const target = stationEls[stage].querySelector('.pf-mach').getBoundingClientRect();
  const flights = chk.plan.cells.map(i => ({ i, rect: cellEls.get(i)?.getBoundingClientRect(), html: cellEls.get(i)?.querySelector('.pf-part')?.outerHTML }));
  if (commit(E.build(state, li, stage))) {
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
    const lv = state.lines[li].slots[stage];
    installFx(stage, state.lastBuild);
    toast(lv === 1 ? `${K(li).moduleNames[stage][1]} installed — ${K(li).role[stage].toLowerCase()}.` : buildFeedback(state, state.lastBuild, K(li).moduleNames[stage][lv]));
    tel.log('build_effect', { gain: +(state.lastBuild.afterIncome - state.lastBuild.beforeIncome).toFixed(2) });
    if (drawer) renderDrawer();
  }
}

// ---------------------------------------------------------------- product bar
// Products show price and what they consume, never a computed "best" choice.
function renderProduct() {
  const li = viewLine, line = state.lines[li];
  const el = $('product');
  el.hidden = state.lines.length === 1 && !state.gates.precision;
  if (el.hidden) { el.innerHTML = ''; return; }
  const meas = E.measuredRate(line);
  const lb = state.lines.find(l => l.kind === 'B');
  const kitsWait = line.kind === 'A' && lb?.recipeId === 'kit' && lb.slots.press > 0; // Precision on A starves the Kit Bench
  const tabs = state.lines.length > 1
    ? `<div class="pf-tabs" role="tablist" aria-label="Line">${state.lines.map((l, i) => `<button type="button" role="tab" data-line="${i}" aria-selected="${i === li}">${l.kind}</button>`).join('')}</div>`
    : '<span>Product</span>';
  el.innerHTML = tabs + `<div class="pf-seg">` + K(li).products.map(id => PRODUCTS[id]).map(p => {
    const locked = p.gate && !state.gates[p.gate];
    return `<button type="button" data-recipe="${p.id}" aria-pressed="${line.recipeId === p.id}" ${locked ? 'disabled' : ''} title="${productNote(p.id)}">${tokenSVG[p.id]}${p.name} ${kitsWait && p.id === 'precision' ? '<small class="warn">stops kits</small>' : `<small>${p.price}G · ${p.tag}</small>`}</button>`;
  }).join('') + `</div><span class="pf-meas" title="Measured over the last 30 active seconds">${meas === null ? '' : meas + '/min'}</span>`;
  for (const b of el.querySelectorAll('[data-recipe]')) b.onclick = () => { tel.input(); unlockAudio(); commit(E.setRecipe(state, li, b.dataset.recipe), { silentFail: true }); };
  for (const b of el.querySelectorAll('[data-line]')) b.onclick = () => { tel.input(); unlockAudio(); if (viewLine === +b.dataset.line) return; sfx('select'); viewLine = +b.dataset.line; tel.log('view_line', { line: viewLine }); renderUI(); renderLine(0); };
}

// ---------------------------------------------------------------- stock row
function renderStock() {
  const g = guidance(state, selected);
  const el = $('stock');
  const n = E.stockBatch(state);
  const many = state.families.length > 2;
  const h = state.families.map(f => `<button type="button" class="pf-stockBtn ${g.stock === f ? 'hint' : ''}" data-fam="${f}" aria-label="Get ${n} ${partName(f, 0)}" title="${FAMILIES[f].name} stock">${partSVG(f, 0)}<span>${FAMILIES[f].short}<br><small>+${n}${many ? '' : ' ' + partName(f, 0).toLowerCase()}</small></span></button>`).join('');
  el.classList.toggle('many', many);
  el.innerHTML = h;
  for (const b of el.querySelectorAll('[data-fam]')) b.onclick = () => {
    tel.input(); unlockAudio();
    const r = E.stock(state, b.dataset.fam);
    if (!r.ok) { sfx('error'); toast(r.reason === 'board_full' ? 'Workbench full — merge parts or scrap one.' : 'Locked.'); tel.invalid(); return; }
    const cells = new Set(r.events[0].cells);
    undoSnap = null;
    state = r.state; handleEvents(r.events); save(); renderUI(cells);
  };
  el.style.flexWrap = state.families.length > 2 ? 'wrap' : '';
}

// ---------------------------------------------------------------- drawers
function openDrawer(kind, focus = null) {
  drawer = kind; drawerFocus = focus;
  $('drawer').hidden = false;
  renderDrawer();
  if (focus) $('drawerBody').querySelector(`[data-stage-card="${focus}"]`)?.scrollIntoView({ block: focus === 'expansions' ? 'start' : 'nearest' });
  tel.log('drawer', { kind });
}
function closeDrawer() { drawer = null; $('drawer').hidden = true; }
for (const el of document.querySelectorAll('[data-close]')) el.addEventListener('click', closeDrawer);
for (const el of document.querySelectorAll('[data-drawer]')) el.addEventListener('click', () => { tel.input(); unlockAudio(); openDrawer(el.dataset.drawer); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (drawer) closeDrawer(); else if (selected !== null) select(null); } });

const GATE_TEXT = { firstCrate: 'Ship your first crate', workshop: 'Workshop expansion', exportBay: 'Export bay', secondLine: 'Second line', advancedFloor: 'Advanced floor' };
function toolRow(li, k) {
  if (!E.toolsUnlocked(state) || state.lines[li].slots[k] <= 0) return '';
  const t = state.lines[li].tools[k];
  return `<div class="pf-row pf-toolRow"><span>${t ? `${partSVG(t.fam, t.tier)}Tool: ${toolLabel(t)}` : 'Tool socket empty — drag a merged part onto this machine'}</span>${t ? `<button class="pf-btn ghost" type="button" data-untool="${li}:${k}">Remove</button>` : ''}</div>`;
}
function stageBuildCard(li, k) {
  const pv = upgradePreview(state, li, k);
  const line = state.lines[li];
  const lv = line.slots[k];
  const id = li + ':' + k;
  const isTarget = state.target?.line === li && state.target?.stage === k;
  const cur = lv ? `Now: ${K(li).moduleNames[k][lv]} · ${fmtRate(E.stageRate(line, k))}/min` : 'Empty slot';
  const focusStyle = drawerFocus === id ? 'style="box-shadow:inset 0 0 0 2px var(--brass)"' : '';
  if (!pv.module) return `<div class="pf-card" data-stage-card="${id}" ${focusStyle}><div class="pf-cardHead"><span class="pf-thumb">${machineSVG(k, lv, line.kind)}</span><div><b>${stName(li, k)} · Lv ${lv}</b><small>${cur} — top level</small></div></div>${toolRow(li, k)}</div>`;
  const m = pv.module;
  const gateLocked = !state.gates[m.gate];
  const delta = m.level === 1 ? `<span class="pf-delta">${K(li).role[k]}</span>` : `<span class="pf-delta">Machine speed ${fmtRate(pv.rateBefore)} → ${fmtRate(pv.rateAfter)}/min</span>`;
  const btn = gateLocked ? `<span class="pf-lock">${ICONS.lock}Unlocks with: ${GATE_TEXT[m.gate]}</span>` :
    pv.reason === 'family' ? `<span class="pf-lock">${ICONS.lock}Needs ${m.need.filter(([f]) => !state.families.includes(f)).map(([f]) => FAMILIES[f].name).join(' & ')} stock: Export bay</span>` :
    `<button class="pf-btn ${pv.ready ? 'ready' : ''}" type="button" data-build="${id}" ${pv.ready ? '' : 'disabled'}>${pv.ready ? 'Build & Install' : pv.reason === 'coins' ? `Need ${m.cost} G` : 'Need parts'}</button>`;
  const track = gateLocked ? '' : isTarget ? `<span class="pf-goalTag">${ICONS.check}Goal</span>` : `<button class="pf-btn ghost" type="button" data-target="${id}">Set goal</button>`;
  return `<div class="pf-card" data-stage-card="${id}" ${focusStyle}>
    <div class="pf-cardHead"><span class="pf-thumb">${machineSVG(k, m.level, line.kind)}</span><div><b>${stName(li, k)} → Lv ${m.level} · ${K(li).moduleNames[k][m.level]}</b><small>${cur}</small></div></div>
    <div class="pf-row">${needChips(m.need, m.cost)}</div>
    <div class="pf-row" style="justify-content:space-between">${delta}<span class="pf-row" style="gap:6px;flex-wrap:nowrap">${track}${btn}</span></div>${toolRow(li, k)}</div>`;
}
function milestoneCard(m) {
  const p = E.milestoneProgress(state, m.id);
  if (p.done) return `<div class="pf-card"><div class="pf-row"><b>${m.name}</b><span class="pf-lock" style="color:var(--sageD)">${ICONS.check}Done</span></div><span class="pf-note">${m.unlocks.join(' · ')}</span></div>`;
  return `<div class="pf-card"><div class="pf-row" style="justify-content:space-between"><b>${m.name}</b><span class="pf-need ${state.coins >= m.cost ? 'have' : ''}"><span class="pf-coinIcon">${coinSVG}</span>${m.cost} G</span></div>
    ${p.rows.map(r => `<div class="pf-row" style="justify-content:space-between"><span>${r.label}</span><b>${Math.min(r.have, r.need)}/${r.need}</b></div><div class="pf-progress"><i style="width:${Math.min(100, r.have / r.need * 100)}%"></i></div>`).join('')}
    ${p.prior ? '' : `<span class="pf-note">Requires: ${m.after.map(id => MILESTONES.find(x => x.id === id).name).join(' and ')}.</span>`}${m.id === 'secondLine' && !state.gates.exportBay ? '<span class="pf-note">Before the Export bay, Line B stays at Level 1 (its upgrades need Fluid & Electronics).</span>' : ''}${m.id === 'exportBay' && !state.gates.secondLine ? '<span class="pf-note">Either order works — this one makes Line A faster first.</span>' : ''}
    <span class="pf-note">Unlocks: ${m.unlocks.join(' · ')}</span>
    <button class="pf-btn ${p.ready ? 'ready' : ''}" type="button" data-milestone="${m.id}" ${p.ready ? '' : 'disabled'}>${p.ready ? 'Expand' : p.met ? `Need ${m.cost} G` : 'Not yet'}</button></div>`;
}
function renderDrawer() {
  if (!drawer) return;
  const body = $('drawerBody');
  let title = '', h = '';
  if (drawer === 'build') {
    title = 'Build & upgrade';
    h = `<span class="pf-note">Pick any machine as your goal. Cards show what that machine itself will do — watch the line to see what it changes.</span>` +
      state.lines.map((l, li) => li).sort((x, y) => (y === viewLine) - (x === viewLine)).map((li, n) => `<div class="pf-row" style="justify-content:space-between"><div class="pf-sectionTitle">${K(li).title} machines</div>${n === 0 ? '<button class="pf-btn ghost" style="min-height:34px" type="button" data-goto="machines">Line stats</button>' : ''}</div>` + STAGES.map(k => stageBuildCard(li, k)).join('')).join('') +
      `<div class="pf-sectionTitle" data-stage-card="expansions">Expansions</div>` + MILESTONES.map(milestoneCard).join('');
  } else if (drawer === 'machines') {
    title = 'Machines';
    const out = E.factoryOutput(state);
    h = `<div class="pf-card"><dl class="pf-kv">
      <dt>Factory income (expected)</dt><dd>${fmtRate(out.income)} G/min</dd>
      <dt>Crates shipped</dt><dd>${state.counters.crates}</dd>
      <dt>Tools fitted</dt><dd>${state.lines.reduce((n, l) => n + STAGES.filter(k => l.tools[k]).length, 0)}</dd></dl></div>` +
      state.lines.map((line, li) => {
        const meas = E.measuredRate(line);
        return `<div class="pf-sectionTitle">${K(li).title}</div><div class="pf-card"><dl class="pf-kv">
        <dt>Product</dt><dd>${PRODUCTS[line.recipeId].name} · ${productNote(line.recipeId)}</dd>
        <dt>Line rate (expected)</dt><dd>${fmtRate(out.lines[li].rate)} crates/min</dd>
        <dt>Measured, last 30 s</dt><dd>${meas === null ? 'collecting…' : meas + ' crates/min'}</dd>
        ${line.kind === 'B' ? `<dt>A goods waiting</dt><dd>${line.intake.length}/${INTAKE_CAP}</dd>` : ''}</dl></div>` +
        STAGES.map(k => {
          const lv = line.slots[k], st = E.stageStatus(state, li, k);
          return `<div class="pf-card"><div class="pf-cardHead"><span class="pf-thumb">${machineSVG(k, lv, line.kind)}</span><div><b>${stName(li, k)} · ${lv ? 'Lv ' + lv + ' ' + K(li).moduleNames[k][lv] : 'not built'}</b><small>${K(li).role[k]}</small></div></div>
          <div class="pf-row" style="justify-content:space-between"><span>${lv ? fmtRate(E.stageRate(line, k)) + ' / min' : '—'} · ${statusText(k, st, st === 'starved' ? E.starvedOn(state, li, k) : null)}</span><button class="pf-btn ghost" type="button" data-goto-build="${li}:${k}">Upgrade</button></div>${toolRow(li, k)}</div>`;
        }).join('');
      }).join('') +
      `<div class="pf-card"><div class="pf-toggle"><span>Pause production</span><button type="button" data-toggle="paused" aria-pressed="${state.paused}"></button></div></div>`;
  } else if (drawer === 'settings') {
    title = 'Settings';
    h = `<div class="pf-card">
      <div class="pf-toggle"><span>Sound</span><button type="button" data-toggle="sound" aria-pressed="${!state.settings.muted}"></button></div>
      <div class="pf-toggle"><span>Reduced motion</span><button type="button" data-toggle="reducedMotion" aria-pressed="${state.settings.reducedMotion}"></button></div>
      <div class="pf-toggle"><span>Chain merges <small>identical neighbours fuse</small></span><button type="button" data-toggle="chain" aria-pressed="${state.settings.chain}"></button></div>
      <div class="pf-toggle"><span>Vibration</span><button type="button" data-toggle="haptics" aria-pressed="${state.settings.haptics}"></button></div>
      <div class="pf-toggle"><span>Guidance hints</span><button type="button" data-toggle="hints" aria-pressed="${!state.tutorial.skipped}"></button></div>
      <div class="pf-toggle"><span>Pause production</span><button type="button" data-toggle="paused" aria-pressed="${state.paused}"></button></div></div>
      <button class="pf-btn ghost" type="button" data-goto="machines">Machines &amp; line stats</button>
      <div class="pf-card"><b>Playtest data</b><span class="pf-note">Stored only on this device. Nothing is uploaded.</span>${(() => { const m = tel.summary(); return `<span class="pf-note pf-telSum">Active ${m.activeMin} min · first merge ${m.firstMerge} · first sale ${m.firstSale} · chains ${m.chains} · undos ${m.undos} · pauses &gt;20 s ${m.gapsOver20s}</span>`; })()}<button class="pf-btn ghost" type="button" id="exportLog">Download playtest log</button></div>
      <div class="pf-card"><b>Start over</b><span class="pf-note">Erases this workshop. A backup copy of the save is kept on this device.</span><button class="pf-btn danger" type="button" id="resetBtn">Reset progress</button></div>
      <span class="pf-note" style="text-align:center" id="versionNote">Pocket Foundry v${VERSION}</span>`;
  } else if (drawer === 'contracts') {
    title = 'Commissions';
    const c = state.commission;
    if (c) {
      const chk = E.commissionCheck(state, goalCells());
      h = `<div class="pf-card"><b>Deliver these three parts</b><div class="pf-row">${needChips(c.need, 0)}</div>
        <div class="pf-row" style="justify-content:space-between"><span class="pf-delta">Reward ${c.reward} G</span><span class="pf-note">No time limit</span></div>
        <div class="pf-row"><button class="pf-btn ${chk.ready ? 'ready' : ''}" type="button" id="drawerDeliver" ${chk.ready ? '' : 'disabled'}>${chk.ready ? 'Deliver' : 'Missing parts'}</button><button class="pf-btn ghost" type="button" id="skipComm">Later (to the back)</button></div></div>`;
    } else h = `<div class="pf-card"><b>No commission right now</b><span class="pf-note">${!state.gates[COMMISSION.gate] ? 'Commissions open with the Workshop expansion.' : state.deck.length ? `The next one arrives after ${Math.max(0, state.commissionAt - state.counters.crates)} more crates ship.` : 'Order book complete — every commission delivered.'}</span></div>`;
    h += `<span class="pf-note">Commissions are optional. The order book holds ${state.deck.length} of ${COMMISSION.deck.length} cards; each is delivered once and the wait grows a little after each delivery. "Later" moves a card to the back at no cost.</span>`;
  }
  $('drawerTitle').textContent = title;
  const scroll = body.scrollTop;
  if (body.dataset.html !== h) { body.innerHTML = h; body.dataset.html = h; body.scrollTop = scroll; }
  for (const b of body.querySelectorAll('[data-build]')) b.onclick = () => { const [li, k] = b.dataset.build.split(':'); doBuild(+li, k); };
  for (const b of body.querySelectorAll('[data-target]')) b.onclick = () => { tel.input(); const [li, k] = b.dataset.target.split(':'); drawerFocus = b.dataset.target; commit(E.setTarget(state, +li, k), { silentFail: true }); sfx('select'); };
  for (const b of body.querySelectorAll('[data-untool]')) b.onclick = () => { tel.input(); const [li, k] = b.dataset.untool.split(':'); const r = E.removeTool(state, +li, k); if (!r.ok) { toast('Workbench full — make room first.'); return; } commit(r); sfx('ratchet'); };
  for (const b of body.querySelectorAll('[data-milestone]')) b.onclick = () => { tel.input(); commit(E.buyMilestone(state, b.dataset.milestone)); renderDrawer(); };
  for (const b of body.querySelectorAll('[data-goto]')) b.onclick = () => openDrawer(b.dataset.goto);
  for (const b of body.querySelectorAll('[data-goto-build]')) b.onclick = () => openDrawer('build', b.dataset.gotoBuild);
  for (const b of body.querySelectorAll('[data-recipe]')) b.onclick = () => { const [fam, tier] = b.dataset.recipe.split(':'); toast(`${partName(fam, +tier)}: ${partRecipe(fam, +tier)}.`); };
  for (const b of body.querySelectorAll('[data-toggle]')) b.onclick = () => {
    tel.input();
    const k = b.dataset.toggle;
    if (k === 'paused') commit(E.setPaused(state, !state.paused));
    else if (k === 'sound') { commit(E.setSetting(state, 'muted', !state.settings.muted)); setMuted(state.settings.muted); unlockAudio(); sfx('select'); }
    else if (k === 'reducedMotion') { commit(E.setSetting(state, 'reducedMotion', !state.settings.reducedMotion)); applyMotion(); }
    else if (k === 'chain') { commit(E.setSetting(state, 'chain', !state.settings.chain)); tel.log('setting_chain', { on: state.settings.chain }); }
    else if (k === 'haptics') { commit(E.setSetting(state, 'haptics', !state.settings.haptics)); setHaptics(state.settings.haptics); buzz('tool'); }
    else if (k === 'hints') { const s = structuredClone(state); s.tutorial.skipped = !s.tutorial.skipped; state = s; save(); renderUI(); }
    renderDrawer();
  };
  $('drawerDeliver')?.addEventListener('click', () => { tel.input(); deliverArmed = false; commit(E.deliverCommission(state, goalCells())); closeDrawer(); });
  $('skipComm')?.addEventListener('click', () => { tel.input(); const r = E.skipCommission(state); if (!r.ok) { toast('This is the only open commission.'); return; } commit(r); tel.log('commission_skip'); });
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
    state = E.createFactoryState(); selected = null; viewLine = 0; tel.log('reset'); save(); closeDrawer(); renderUI(); toast('Fresh workshop.');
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
  renderLine(0);
}
function updateBadge() {
  const pv = state.lines.reduce((n, _, i) => n + STAGES.filter(k => E.buildCheck(state, i, k).ready).length, 0) + MILESTONES.filter(m => E.milestoneProgress(state, m.id).ready).length;
  $('buildBadge').hidden = !pv; $('buildBadge').textContent = pv;
  const g = nextGoal(state);
  const part = selected !== null ? state.board.cells[selected] : null;
  for (const k of STAGES) {
    stationEls[k].classList.toggle('hint', g.kind === 'build' && g.line === viewLine && g.stage === k && !!g.chk?.ready);
    stationEls[k].classList.toggle('target', state.target?.line === viewLine && state.target?.stage === k);
    stationEls[k].classList.toggle('toolable', !!part && part.tier >= 1 && E.toolsUnlocked(state) && state.lines[viewLine].slots[k] > 0);
  }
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
      if (drawer) renderDrawer();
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
  grant(coins) { const s = structuredClone(state); s.coins += coins; s.counters.earned += coins; state = s; save(); renderUI(); },
  run(name, ...args) { const r = E[name](state, ...args); if (r.ok) commit(r); return { ok: r.ok, reason: r.reason }; }, // e.g. run('buyMilestone','secondLine')
  patch(fn) { const s = structuredClone(state); fn(s); state = s; save(); renderUI(); },
  get viewLine() { return viewLine; },
  version: VERSION
};
