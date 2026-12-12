// Pocket Foundry 2.0 — pure game core. No DOM, no clocks, no randomness.
// Every action returns {ok, state, events, reason}; the input state is never mutated.
import {
  SCHEMA_VERSION, GRID, AREAS, MAX_TIER, FAMILIES, STARTER_FAMILIES, STARTING_PARTS, STOCK_BATCH,
  UNITS_PER_STEP, STEP_MS, MAX_FRAME_MS, STOCK_CAP, GOODS_CAP, STAGES, RATES, MAX_LEVEL,
  durationUnits, PRODUCTS, moduleFor, MILESTONES, milestoneById, ASSIST, UNITS_PER_MIN, COMMISSION, commissionReward
} from './factory-config.mjs';

const clone = s => structuredClone(s);
const ok = (state, events = []) => ({ ok: true, state, events, reason: null });
const fail = (state, reason) => ({ ok: false, state, events: [], reason });

// ---------------------------------------------------------------- state
export function createLine(id, pressLevel = 0) {
  return {
    id,
    slots: { press: pressLevel, assembler: 1, packer: 1 },
    recipeId: 'standard',
    stock: 0,
    goods: [],
    jobs: { press: null, assembler: null, packer: null },
    clock: 0,          // active simulated units since creation
    installedAt: null, // clock value when the line first had all stages
    sales: []          // clock values of recent crate sales (rolling window)
  };
}

export function createFactoryState() {
  const cells = Array(GRID * GRID).fill(null);
  let nextId = 1;
  for (const p of STARTING_PARTS) cells[p.cell] = { id: nextId++, fam: p.fam, tier: p.tier };
  return {
    schemaVersion: SCHEMA_VERSION,
    coins: 0,
    nextId,
    board: { size: 4, cells },
    families: [...STARTER_FAMILIES],
    lines: [createLine('A')],
    accMs: 0,
    paused: false,
    gates: { start: true, firstCrate: false, precision: false, workshop: false, exportBay: false },
    counters: { crates: 0, standard: 0, precision: 0, merges: 0, stockTaps: 0, assists: 0, builds: 0, scraps: 0, earned: 0, spent: 0, commissions: 0, commissionSerial: 0 },
    commission: null,
    commissionAt: 0,
    tutorial: { skipped: false },
    settings: { muted: false, reducedMotion: false }
  };
}

// ---------------------------------------------------------------- board
export function activeCells(size) {
  const a = AREAS[size];
  const out = [];
  for (let r = a.rows[0]; r <= a.rows[1]; r++) for (let c = a.cols[0]; c <= a.cols[1]; c++) out.push(r * GRID + c);
  return out;
}
export const isActive = (s, i) => Number.isInteger(i) && activeCells(s.board.size).includes(i);
export const freeCells = s => activeCells(s.board.size).filter(i => !s.board.cells[i]);
export const countParts = (s, fam, tier) => activeCells(s.board.size).filter(i => s.board.cells[i]?.fam === fam && s.board.cells[i]?.tier === tier).length;

function place(s, fam, tier) {
  const i = freeCells(s)[0];
  if (i === undefined) return null;
  s.board.cells[i] = { id: s.nextId++, fam, tier };
  return i;
}

export function stock(state, fam) {
  if (!state.families.includes(fam)) return fail(state, 'locked_family');
  const free = freeCells(state).length;
  if (!free) return fail(state, 'board_full');
  const s = clone(state);
  const placed = [];
  for (let n = 0; n < Math.min(STOCK_BATCH, free); n++) placed.push(place(s, fam, 0));
  s.counters.stockTaps++;
  return ok(s, [{ type: 'stocked', fam, tier: 0, cells: placed }]);
}

export function assist(state, fam, mode) {
  if (!state.gates[ASSIST.gate]) return fail(state, 'locked');
  if (!state.families.includes(fam)) return fail(state, 'locked_family');
  if (mode !== 't0' && mode !== 't1') return fail(state, 'bad_mode');
  const free = freeCells(state).length;
  if (!free) return fail(state, 'board_full');
  const s = clone(state);
  const placed = [];
  if (mode === 't1') placed.push(place(s, fam, 1));
  else for (let n = 0; n < Math.min(ASSIST.t0, free); n++) placed.push(place(s, fam, 0));
  s.counters.assists++;
  return ok(s, [{ type: 'stocked', fam, tier: mode === 't1' ? 1 : 0, cells: placed }]);
}

export function canMerge(s, a, b) {
  const x = s.board.cells[a], y = s.board.cells[b];
  return a !== b && isActive(s, a) && isActive(s, b) && !!x && !!y && x.fam === y.fam && x.tier === y.tier && x.tier < MAX_TIER;
}

// Drop part `from` onto cell `to`: merge if identical, move if empty, otherwise nothing.
export function act(state, from, to) {
  if (from === to || !isActive(state, from) || !isActive(state, to)) return fail(state, 'invalid');
  const x = state.board.cells[from], y = state.board.cells[to];
  if (!x) return fail(state, 'empty');
  if (!y) {
    const s = clone(state);
    s.board.cells[to] = s.board.cells[from];
    s.board.cells[from] = null;
    return ok(s, [{ type: 'moved', from, to }]);
  }
  if (!canMerge(state, from, to)) return fail(state, x.fam === y.fam && x.tier === y.tier ? 'max_tier' : 'mismatch');
  const s = clone(state);
  s.board.cells[from] = null;
  s.board.cells[to] = { id: s.nextId++, fam: x.fam, tier: x.tier + 1 };
  s.counters.merges++;
  return ok(s, [{ type: 'merged', from, to, fam: x.fam, tier: x.tier + 1 }]);
}

export function scrap(state, cell) {
  if (!isActive(state, cell) || !state.board.cells[cell]) return fail(state, 'empty');
  const s = clone(state);
  const part = s.board.cells[cell];
  s.board.cells[cell] = null;
  s.counters.scraps++;
  return ok(s, [{ type: 'scrapped', cell, fam: part.fam, tier: part.tier }]);
}

// ---------------------------------------------------------------- building
export function nextModule(s, lineIdx, stage) {
  const line = s.lines[lineIdx];
  if (!line) return null;
  const level = line.slots[stage];
  return level >= MAX_LEVEL ? null : moduleFor(stage, level + 1);
}

// Deterministic choice of exactly which cells a build would consume
// (reading order). The UI highlights these before the player commits.
export function planBuild(s, need, avoid = []) {
  const used = new Set();
  const cells = [];
  const missing = [];
  const avoidSet = new Set(avoid);
  // Cells in `avoid` (e.g. parts reserved for the current build goal) are used only as a last resort.
  const order = activeCells(s.board.size).sort((a, b) => avoidSet.has(a) - avoidSet.has(b));
  for (const [fam, tier] of need) {
    const i = order.find(c => !used.has(c) && s.board.cells[c]?.fam === fam && s.board.cells[c]?.tier === tier);
    if (i === undefined) missing.push([fam, tier]);
    else { used.add(i); cells.push(i); }
  }
  return { cells, missing };
}

export function buildCheck(s, lineIdx, stage) {
  const m = nextModule(s, lineIdx, stage);
  if (!m) return { module: null, ready: false, reason: 'max_level', plan: { cells: [], missing: [] } };
  const plan = planBuild(s, m.need);
  let reason = null;
  if (!s.gates[m.gate]) reason = 'gate';
  else if (plan.missing.length) reason = 'parts';
  else if (s.coins < m.cost) reason = 'coins';
  return { module: m, ready: !reason, reason, plan };
}

export function build(state, lineIdx, stage) {
  if (!STAGES.includes(stage)) return fail(state, 'invalid');
  const chk = buildCheck(state, lineIdx, stage);
  if (!chk.ready) return fail(state, chk.reason);
  const s = clone(state);
  const m = chk.module;
  for (const c of chk.plan.cells) s.board.cells[c] = null;
  s.coins -= m.cost;
  s.counters.spent += m.cost;
  s.counters.builds++;
  const line = s.lines[lineIdx];
  // Replace the module in its fixed slot. A job already running keeps its
  // remaining duration; the new rate applies to the next job.
  line.slots[stage] = m.level;
  if (line.installedAt === null && STAGES.every(k => line.slots[k] > 0)) line.installedAt = line.clock;
  const events = [{ type: 'built', line: lineIdx, stage, level: m.level, cost: m.cost, cells: chk.plan.cells }];
  updateGates(s, events);
  startJobs(s, line);
  return ok(s, events);
}

export function setRecipe(state, lineIdx, recipeId) {
  const p = PRODUCTS[recipeId];
  const line = state.lines[lineIdx];
  if (!p || !line) return fail(state, 'invalid');
  if (p.gate && !state.gates[p.gate]) return fail(state, 'gate');
  if (line.recipeId === recipeId) return fail(state, 'same');
  const s = clone(state);
  s.lines[lineIdx].recipeId = recipeId; // affects the next assembler job only
  startJobs(s, s.lines[lineIdx]);
  return ok(s, [{ type: 'recipe', line: lineIdx, recipeId }]);
}

// ---------------------------------------------------------------- milestones
export function upgradedStageCount(s, minLevel) {
  return STAGES.filter(k => s.lines[0].slots[k] >= minLevel).length;
}
export function milestoneProgress(s, id) {
  const m = milestoneById(id);
  const r = m.reqs, rows = [];
  if (r.upgradedStages) rows.push({ label: 'Machines upgraded to Lv 2', have: upgradedStageCount(s, 2), need: r.upgradedStages });
  if (r.l3Stages) rows.push({ label: 'Machines at Lv 3', have: upgradedStageCount(s, 3), need: r.l3Stages });
  if (r.crates) rows.push({ label: 'Crates shipped', have: s.counters.crates, need: r.crates });
  const idx = MILESTONES.indexOf(m);
  const prior = idx === 0 || s.gates[MILESTONES[idx - 1].id];
  const met = prior && rows.every(x => x.have >= x.need);
  return { milestone: m, rows, prior, met, affordable: s.coins >= m.cost, done: !!s.gates[id], ready: met && s.coins >= m.cost && !s.gates[id] };
}

export function buyMilestone(state, id) {
  const m = milestoneById(id);
  if (!m) return fail(state, 'invalid');
  const p = milestoneProgress(state, id);
  if (p.done) return fail(state, 'done');
  if (!p.met) return fail(state, 'requirements');
  if (!p.affordable) return fail(state, 'coins');
  const s = clone(state);
  s.coins -= m.cost;
  s.counters.spent += m.cost;
  s.gates[id] = true;
  if (id === 'workshop') s.board.size = 5;
  const events = [{ type: 'milestone', id, cost: m.cost }];
  if (id === COMMISSION.gate) refreshCommission(s, events);
  if (id === 'exportBay') { s.board.size = 6; for (const f of ['water', 'crystal']) if (!s.families.includes(f)) s.families.push(f); }
  return ok(s, events);
}

// ---------------------------------------------------------------- commissions
function makeCommission(s) {
  const list = s.gates.exportBay ? [...COMMISSION.templates, ...COMMISSION.exportTemplates] : COMMISSION.templates;
  const need = list[s.counters.commissionSerial % list.length].map(n => [...n]);
  s.counters.commissionSerial++;
  return { need, reward: commissionReward(need) };
}
function refreshCommission(s, events) {
  if (!s.gates[COMMISSION.gate] || s.commission || s.counters.crates < s.commissionAt) return;
  s.commission = makeCommission(s);
  events.push({ type: 'commission', reward: s.commission.reward });
}
export function commissionCheck(s, avoid = []) {
  if (!s.commission) return { ready: false, plan: { cells: [], missing: [] } };
  const plan = planBuild(s, s.commission.need, avoid);
  return { ready: !plan.missing.length, plan };
}
export function deliverCommission(state, avoid = []) {
  const chk = commissionCheck(state, avoid);
  if (!state.commission) return fail(state, 'none');
  if (!chk.ready) return fail(state, 'parts');
  const s = clone(state);
  const reward = s.commission.reward;
  for (const c of chk.plan.cells) s.board.cells[c] = null;
  s.coins += reward;
  s.counters.earned += reward;
  s.counters.commissions++;
  s.commission = null;
  s.commissionAt = s.counters.crates + COMMISSION.every;
  return ok(s, [{ type: 'delivered', reward, cells: chk.plan.cells }]);
}
export function skipCommission(state) {
  if (!state.commission) return fail(state, 'none');
  const s = clone(state);
  s.commission = makeCommission(s);
  return ok(s, [{ type: 'commission', reward: s.commission.reward, skipped: true }]);
}

function updateGates(s, events) {
  refreshCommission(s, events);
  const g = s.gates;
  if (!g.firstCrate && s.counters.crates >= 1) { g.firstCrate = true; events.push({ type: 'gate', id: 'firstCrate' }); }
  if (!g.precision && s.lines.some(l => l.slots.assembler >= 2)) { g.precision = true; events.push({ type: 'gate', id: 'precision' }); }
}

export function setPaused(state, paused) {
  if (state.paused === !!paused) return fail(state, 'same');
  const s = clone(state); s.paused = !!paused; return ok(s, [{ type: 'paused', paused: s.paused }]);
}
export function setSetting(state, key, value) {
  if (!(key in state.settings)) return fail(state, 'invalid');
  const s = clone(state); s.settings[key] = !!value; return ok(s);
}

// ---------------------------------------------------------------- simulation
// Exact event scheduler inside fixed 100 ms steps.
// Per event instant: complete finished jobs packer -> assembler -> press,
// then start newly eligible jobs packer -> assembler -> press.
// Output capacity is reserved when a job starts, so a finished job can always
// deliver: Press only starts if stock + in-flight < cap, Assembler only if
// goods + in-flight < cap. Inputs are taken atomically at job start.
const inFlight = (line, stage) => (line.jobs[stage] ? 1 : 0);

function canStart(line, stage) {
  if (line.jobs[stage] || line.slots[stage] <= 0) return false;
  if (stage === 'press') return line.stock < STOCK_CAP; // the job's own unit is the reservation
  if (stage === 'assembler') return line.stock >= PRODUCTS[line.recipeId].stock && line.goods.length + inFlight(line, 'assembler') < GOODS_CAP;
  return line.goods.length > 0;
}

function startJobs(s, line) {
  for (const stage of ['packer', 'assembler', 'press']) {
    if (!canStart(line, stage)) continue;
    const dur = durationUnits(stage, line.slots[stage]);
    const job = { rem: dur, dur };
    if (stage === 'assembler') { job.recipeId = line.recipeId; line.stock -= PRODUCTS[line.recipeId].stock; }
    if (stage === 'packer') job.recipeId = line.goods.shift();
    line.jobs[stage] = job;
  }
}

const SALES_WINDOW = UNITS_PER_MIN / 2; // 30 s

function completeJobs(s, line, lineIdx, events) {
  for (const stage of ['packer', 'assembler', 'press']) {
    const job = line.jobs[stage];
    if (!job || job.rem > 0) continue;
    line.jobs[stage] = null;
    if (stage === 'press') line.stock++;
    else if (stage === 'assembler') line.goods.push(job.recipeId);
    else {
      const price = PRODUCTS[job.recipeId].price;
      s.coins += price;
      s.counters.crates++;
      s.counters[job.recipeId]++;
      s.counters.earned += price;
      line.sales.push(line.clock);
      events.push({ type: 'sold', line: lineIdx, recipeId: job.recipeId, price });
    }
  }
  while (line.sales.length && line.sales[0] <= line.clock - SALES_WINDOW) line.sales.shift();
}

function stepLine(s, line, lineIdx, events) {
  let left = UNITS_PER_STEP;
  startJobs(s, line);
  while (left > 0) {
    let next = Infinity;
    for (const k of STAGES) if (line.jobs[k]) next = Math.min(next, line.jobs[k].rem);
    if (next === Infinity) { line.clock += left; break; }
    const d = Math.min(next, left);
    for (const k of STAGES) if (line.jobs[k]) line.jobs[k].rem -= d;
    line.clock += d;
    left -= d;
    completeJobs(s, line, lineIdx, events);
    startJobs(s, line);
  }
}

export function advanceFactory(state, dtMs) {
  if (state.paused || !(dtMs > 0)) return ok(state);
  const s = clone(state);
  s.accMs += Math.min(dtMs, MAX_FRAME_MS);
  const events = [];
  while (s.accMs >= STEP_MS) {
    s.accMs -= STEP_MS;
    s.lines.forEach((line, i) => stepLine(s, line, i, events));
  }
  if (events.length) updateGates(s, events);
  return ok(s, events);
}

// ---------------------------------------------------------------- derived
export function stageStatus(s, lineIdx, stage) {
  const line = s.lines[lineIdx];
  if (line.slots[stage] <= 0) return 'idle';
  if (s.paused) return 'paused';
  if (line.jobs[stage]) return 'running';
  if (stage === 'press') return 'blocked';
  if (stage === 'assembler') return line.stock < PRODUCTS[line.recipeId].stock ? 'starved' : 'blocked';
  return 'starved';
}
export const jobProgress = (line, stage) => line.jobs[stage] ? 1 - line.jobs[stage].rem / line.jobs[stage].dur : 0;

export function theoreticalRate(slots, recipeId) {
  const stockPer = PRODUCTS[recipeId].stock;
  return Math.min(RATES.press[slots.press] / stockPer, RATES.assembler[slots.assembler], RATES.packer[slots.packer]);
}
export function bottleneck(slots, recipeId) {
  const stockPer = PRODUCTS[recipeId].stock;
  const r = { press: RATES.press[slots.press] / stockPer, assembler: RATES.assembler[slots.assembler], packer: RATES.packer[slots.packer] };
  const min = Math.min(r.press, r.assembler, r.packer);
  return STAGES.filter(k => r[k] === min);
}
export const theoreticalIncome = (slots, recipeId) => theoreticalRate(slots, recipeId) * PRODUCTS[recipeId].price;

// Measured crates/min over the last 30 active seconds, or null until 30 s of data.
export function measuredRate(line) {
  if (line.installedAt === null || line.clock - line.installedAt < SALES_WINDOW) return null;
  return line.sales.length * 2;
}

// ---------------------------------------------------------------- persistence
const isInt = (v, lo = 0, hi = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= lo && v <= hi;

export function validateState(raw) {
  const s = raw;
  if (!s || typeof s !== 'object' || s.schemaVersion !== SCHEMA_VERSION) return null;
  if (!isInt(s.coins) || !isInt(s.nextId, 1)) return null;
  if (!s.board || ![4, 5, 6].includes(s.board.size) || !Array.isArray(s.board.cells) || s.board.cells.length !== GRID * GRID) return null;
  const active = new Set(activeCells(s.board.size));
  const ids = new Set();
  for (let i = 0; i < s.board.cells.length; i++) {
    const c = s.board.cells[i];
    if (c === null) continue;
    if (!active.has(i) || typeof c !== 'object' || !FAMILIES[c.fam] || !isInt(c.tier, 0, MAX_TIER) || !isInt(c.id, 1) || c.id >= s.nextId || ids.has(c.id)) return null;
    ids.add(c.id);
  }
  if (!Array.isArray(s.families) || !s.families.every(f => FAMILIES[f])) return null;
  if (!Array.isArray(s.lines) || s.lines.length < 1 || s.lines.length > 2) return null;
  for (const l of s.lines) {
    if (!l || !l.slots || !STAGES.every(k => isInt(l.slots[k], 0, MAX_LEVEL))) return null;
    if (!PRODUCTS[l.recipeId] || !isInt(l.stock, 0, STOCK_CAP) || !Array.isArray(l.goods) || !l.goods.every(g => PRODUCTS[g])) return null;
    if (!l.jobs || typeof l.jobs !== 'object') return null;
    for (const k of STAGES) {
      const j = l.jobs[k];
      if (j === null) continue;
      if (!j || !isInt(j.dur, 1) || !isInt(j.rem, 0, j.dur) || l.slots[k] <= 0) return null;
      if (k !== 'press' && !PRODUCTS[j.recipeId]) return null;
    }
    if (l.stock + (l.jobs.press ? 1 : 0) > STOCK_CAP) return null;
    if (l.goods.length + (l.jobs.assembler ? 1 : 0) > GOODS_CAP) return null;
    if (!isInt(l.clock) || !(l.installedAt === null || isInt(l.installedAt)) || !Array.isArray(l.sales) || !l.sales.every(v => isInt(v))) return null;
  }
  if (typeof s.accMs !== 'number' || !(s.accMs >= 0 && s.accMs < STEP_MS)) return null;
  if (!s.gates || !s.counters || !s.settings || !s.tutorial) return null;
  if (!isInt(s.commissionAt)) return null;
  if (s.commission !== null) {
    const c = s.commission;
    if (!c || !Array.isArray(c.need) || c.need.length !== 3 || !isInt(c.reward) || !c.need.every(n => Array.isArray(n) && FAMILIES[n[0]] && isInt(n[1], 0, MAX_TIER))) return null;
  }
  for (const k of Object.keys(createFactoryState().counters)) if (!isInt(s.counters[k])) return null;
  return s;
}

export const serialize = s => JSON.stringify(s);
export function restore(text) {
  try { return validateState(JSON.parse(text)); } catch { return null; }
}
