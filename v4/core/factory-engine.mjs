// Pocket Foundry 2.0 — pure game core. No DOM, no clocks, no randomness.
// Every action returns {ok, state, events, reason}; the input state is never mutated.
import {
  SCHEMA_VERSION, GRID, AREAS, MAX_TIER, FAMILIES, STARTER_FAMILIES, STARTING_PARTS, STOCK_BATCH,
  UNITS_PER_STEP, STEP_MS, MAX_FRAME_MS, STOCK_CAP, GOODS_CAP, INTAKE_CAP, STAGES, MAX_LEVEL, UNITS_PER_MIN,
  PRODUCTS, LINE_KINDS, durationUnits, effRate, moduleFor, MILESTONES, milestoneById,
  COMMISSION, commissionReward, TOOL_GATE, TOOL_GATE_BUILDS, TOOL_BONUS
} from './factory-config.mjs';

const clone = s => structuredClone(s);
export const DEFAULT_SETTINGS = { muted: false, reducedMotion: false, haptics: true, chain: true };
const ok = (state, events = []) => ({ ok: true, state, events, reason: null });
const fail = (state, reason) => ({ ok: false, state, events: [], reason });

// ---------------------------------------------------------------- state
export function createLine(kind, id = kind) {
  return {
    id, kind,
    slots: { press: 0, assembler: 1, packer: 1 },
    tools: { press: null, assembler: null, packer: null },
    recipeId: LINE_KINDS[kind].products[0],
    stock: 0,
    intake: [],        // Line B only: Line A goods waiting for the Kit Bench
    goods: [],
    jobs: { press: null, assembler: null, packer: null },
    clock: 0,
    installedAt: null,
    sales: []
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
    gates: { start: true, firstCrate: false, precision: false, tools: false, workshop: false, exportBay: false, secondLine: false, advancedFloor: false },
    counters: { crates: 0, standard: 0, precision: 0, bracket: 0, kit: 0, merges: 0, stockTaps: 0, builds: 0, scraps: 0, tools: 0, earned: 0, spent: 0, commissions: 0 },
    commission: null,
    commissionAt: 0,
    deck: COMMISSION.deck.map((_, i) => i),
    target: null,
    lastBuild: null,
    tutorial: { skipped: false },
    settings: { ...DEFAULT_SETTINGS }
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
export const stockBatch = s => s.gates.advancedFloor ? STOCK_BATCH.advancedFloor : s.gates.workshop ? STOCK_BATCH.workshop : STOCK_BATCH.base;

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
  for (let n = 0; n < Math.min(stockBatch(s), free); n++) placed.push(place(s, fam, 0));
  s.counters.stockTaps++;
  return ok(s, [{ type: 'stocked', fam, tier: 0, cells: placed }]);
}

export function canMerge(s, a, b) {
  const x = s.board.cells[a], y = s.board.cells[b];
  return a !== b && isActive(s, a) && isActive(s, b) && !!x && !!y && x.fam === y.fam && x.tier === y.tier && x.tier < MAX_TIER;
}

// Orthogonal neighbours of a cell inside the active area, in a fixed order.
export function neighbours(s, i) {
  const r = Math.floor(i / GRID), c = i % GRID;
  return [[r - 1, c], [r, c - 1], [r, c + 1], [r + 1, c]]
    .filter(([y, x]) => y >= 0 && y < GRID && x >= 0 && x < GRID).map(([y, x]) => y * GRID + x).filter(n => isActive(s, n));
}
// Chain merges (v0.4): a merge result fuses with an identical neighbour, and so
// on. Placement becomes the skill; one decisive move replaces several taps.
// `exclude` is the cell the dragged part came from (already empty).
export function chainCells(s, at, fam, tier, exclude = -1) {
  const used = [];
  if (s.settings?.chain === false) return used;
  let t = tier;
  const taken = new Set([at, exclude]);
  while (t < MAX_TIER) {
    const n = neighbours(s, at).find(c => !taken.has(c) && s.board.cells[c]?.fam === fam && s.board.cells[c]?.tier === t);
    if (n === undefined) break;
    used.push(n); taken.add(n); t++;
  }
  return used;
}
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
  let tier = x.tier + 1;
  s.board.cells[to] = { id: s.nextId++, fam: x.fam, tier };
  s.counters.merges++;
  const events = [{ type: 'merged', from, to, fam: x.fam, tier, chain: 0 }];
  const chain = chainCells(s, to, x.fam, tier, from);
  chain.forEach((c, k) => {
    s.board.cells[c] = null;
    tier++;
    s.board.cells[to] = { id: s.nextId++, fam: x.fam, tier };
    s.counters.merges++;
    events.push({ type: 'merged', from: c, to, fam: x.fam, tier, chain: k + 1 });
  });
  return ok(s, events);
}

// Undo the last merge (board only; the factory never touches the bench).
// `snap` is {cells, merges} captured by the UI before the merge.
export function undoMerge(state, snap) {
  if (!snap || !Array.isArray(snap.cells) || snap.cells.length !== state.board.cells.length || snap.size !== state.board.size) return fail(state, 'invalid');
  const s = clone(state);
  s.board.cells = snap.cells.map(c => c && { ...c });
  s.counters.merges = snap.merges;
  return ok(s, [{ type: 'undo' }]);
}

export function scrap(state, cell) {
  if (!isActive(state, cell) || !state.board.cells[cell]) return fail(state, 'empty');
  const s = clone(state);
  const part = s.board.cells[cell];
  s.board.cells[cell] = null;
  s.counters.scraps++;
  return ok(s, [{ type: 'scrapped', cell, fam: part.fam, tier: part.tier }]);
}

// ---------------------------------------------------------------- tools
export const toolsUnlocked = s => !!s.gates[TOOL_GATE];
export function fitTool(state, lineIdx, stage, cell) {
  const line = state.lines[lineIdx];
  if (!toolsUnlocked(state)) return fail(state, 'locked');
  if (!line || !STAGES.includes(stage) || line.slots[stage] <= 0) return fail(state, 'no_machine');
  const part = state.board.cells[cell];
  if (!isActive(state, cell) || !part) return fail(state, 'empty');
  if (part.tier < 1) return fail(state, 'tier');
  const s = clone(state);
  const l = s.lines[lineIdx];
  const old = l.tools[stage];
  l.tools[stage] = { fam: part.fam, tier: part.tier };
  // Swap: the previous tool goes back into the same cell, so this never fails for space.
  s.board.cells[cell] = old ? { id: s.nextId++, fam: old.fam, tier: old.tier } : null;
  s.counters.tools++;
  return ok(s, [{ type: 'tool', line: lineIdx, stage, tool: l.tools[stage], returned: old, cell }]);
}
export function removeTool(state, lineIdx, stage) {
  const line = state.lines[lineIdx];
  if (!line?.tools[stage]) return fail(state, 'none');
  if (!freeCells(state).length) return fail(state, 'board_full');
  const s = clone(state);
  const t = s.lines[lineIdx].tools[stage];
  const cell = place(s, t.fam, t.tier);
  s.lines[lineIdx].tools[stage] = null;
  return ok(s, [{ type: 'toolRemoved', line: lineIdx, stage, cell }]);
}

// ---------------------------------------------------------------- building
export function nextModule(s, lineIdx, stage) {
  const line = s.lines[lineIdx];
  if (!line || line.slots[stage] >= MAX_LEVEL) return null;
  return moduleFor(line.kind, stage, line.slots[stage] + 1);
}

// Deterministic choice of exactly which cells a build would consume. Cells in
// `avoid` (parts reserved for another goal) are used only as a last resort.
export function planBuild(s, need, avoid = []) {
  const used = new Set();
  const cells = [];
  const missing = [];
  const avoidSet = new Set(avoid);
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
  if (!m) return { module: null, ready: false, reason: s.lines[lineIdx] ? 'max_level' : 'no_line', plan: { cells: [], missing: [] } };
  const plan = planBuild(s, m.need);
  let reason = null;
  if (!s.gates[m.gate]) reason = 'gate';
  else if (m.need.some(([f]) => !s.families.includes(f))) reason = 'family'; // stock not open yet (Export bay)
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
  const before = factoryOutput(s);
  for (const c of chk.plan.cells) s.board.cells[c] = null;
  s.coins -= m.cost;
  s.counters.spent += m.cost;
  s.counters.builds++;
  const line = s.lines[lineIdx];
  // Replace the module in its fixed slot. A running job keeps its remaining
  // time; the new rate applies to the next job.
  line.slots[stage] = m.level;
  if (line.installedAt === null && STAGES.every(k => line.slots[k] > 0)) line.installedAt = line.clock;
  const after = factoryOutput(s);
  s.lastBuild = { line: lineIdx, stage, level: m.level, beforeIncome: before.income, afterIncome: after.income, beforeRate: before.lines[lineIdx]?.rate ?? 0, afterRate: after.lines[lineIdx].rate };
  if (s.target && s.target.line === lineIdx && s.target.stage === stage) s.target = null;
  const events = [{ type: 'built', line: lineIdx, stage, level: m.level, cost: m.cost, cells: chk.plan.cells, ...s.lastBuild }];
  updateGates(s, events);
  startAll(s);
  return ok(s, events);
}

// The player chooses which machine to work toward; the game never picks the "best" one.
export function setTarget(state, lineIdx, stage) {
  if (!state.lines[lineIdx] || !STAGES.includes(stage)) return fail(state, 'invalid');
  if (!nextModule(state, lineIdx, stage)) return fail(state, 'max_level');
  if (state.target?.line === lineIdx && state.target?.stage === stage) return fail(state, 'same');
  const s = clone(state);
  s.target = { line: lineIdx, stage };
  return ok(s, [{ type: 'target', line: lineIdx, stage }]);
}

export function setRecipe(state, lineIdx, recipeId) {
  const p = PRODUCTS[recipeId];
  const line = state.lines[lineIdx];
  if (!p || !line || !LINE_KINDS[line.kind].products.includes(recipeId)) return fail(state, 'invalid');
  if (p.gate && !state.gates[p.gate]) return fail(state, 'gate');
  if (line.recipeId === recipeId) return fail(state, 'same');
  const s = clone(state);
  s.lines[lineIdx].recipeId = recipeId; // next job only; tagged work keeps its product
  startAll(s);
  return ok(s, [{ type: 'recipe', line: lineIdx, recipeId }]);
}

// ---------------------------------------------------------------- milestones
export const lineByKind = (s, kind) => s.lines.find(l => l.kind === kind) ?? null;
const countLevels = (line, min) => line ? STAGES.filter(k => line.slots[k] >= min).length : 0;
export function upgradedStageCount(s, minLevel, kind = 'A') { return countLevels(lineByKind(s, kind), minLevel); }

export function milestoneProgress(s, id) {
  const m = milestoneById(id);
  const r = m.reqs, rows = [];
  if (r.upgradedA) rows.push({ label: 'Line A machines at Lv 2+', have: countLevels(lineByKind(s, 'A'), 2), need: r.upgradedA });
  if (r.l3A) rows.push({ label: 'Line A machines at Lv 3+', have: countLevels(lineByKind(s, 'A'), 3), need: r.l3A });
  if (r.precision) rows.push({ label: 'Precision crates shipped', have: s.counters.precision, need: r.precision });
  if (r.upgradedB) rows.push({ label: 'Line B machines at Lv 2+', have: countLevels(lineByKind(s, 'B'), 2), need: r.upgradedB });
  if (r.lineB) rows.push({ label: 'Line B crates shipped', have: s.counters.kit + s.counters.bracket, need: r.lineB });
  if (r.crates) rows.push({ label: 'Crates shipped', have: s.counters.crates, need: r.crates });
  const prior = m.after.every(id => !!s.gates[id]);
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
  if (id === 'exportBay') { s.board.size = 6; for (const f of ['water', 'crystal']) if (!s.families.includes(f)) s.families.push(f); }
  if (id === 'secondLine' && !lineByKind(s, 'B')) s.lines.push(createLine('B'));
  const events = [{ type: 'milestone', id, cost: m.cost }];
  updateGates(s, events);
  return ok(s, events);
}

// ---------------------------------------------------------------- commissions
function cardFamiliesOpen(s, card) { return COMMISSION.deck[card].every(([f]) => s.families.includes(f)); }
function drawCommission(s, events) {
  if (!s.gates[COMMISSION.gate] || s.commission || !s.deck.length || s.counters.crates < s.commissionAt) return;
  const pos = s.deck.findIndex(c => cardFamiliesOpen(s, c));
  if (pos < 0) return;
  const [card] = s.deck.splice(pos, 1);
  s.deck.unshift(card);
  const need = COMMISSION.deck[card].map(n => [...n]);
  s.commission = { card, need, reward: commissionReward(need) + Math.round(factoryOutput(s).income * COMMISSION.incomeMinutes) };
  events.push({ type: 'commission', reward: s.commission.reward });
}
export function commissionCheck(s, avoid = []) {
  if (!s.commission) return { ready: false, plan: { cells: [], missing: [] } };
  const plan = planBuild(s, s.commission.need, avoid);
  return { ready: !plan.missing.length, plan };
}
export function deliverCommission(state, avoid = []) {
  if (!state.commission) return fail(state, 'none');
  const chk = commissionCheck(state, avoid);
  if (!chk.ready) return fail(state, 'parts');
  const s = clone(state);
  const reward = s.commission.reward;
  for (const c of chk.plan.cells) s.board.cells[c] = null;
  s.coins += reward;
  s.counters.earned += reward;
  s.deck = s.deck.filter(c => c !== s.commission.card);
  s.commission = null;
  s.commissionAt = s.counters.crates + COMMISSION.gap(s.counters.commissions);
  s.counters.commissions++;
  return ok(s, [{ type: 'delivered', reward, cells: chk.plan.cells, left: s.deck.length }]);
}
export function skipCommission(state) {
  if (!state.commission) return fail(state, 'none');
  if (state.deck.filter(c => cardFamiliesOpen(state, c)).length < 2) return fail(state, 'last');
  const s = clone(state);
  if (s.commission.card !== null) s.deck.push(s.deck.shift()); // to the back of the deck, nothing lost
  s.commission = null;
  const events = [];
  drawCommission(s, events);
  return ok(s, events.map(e => ({ ...e, skipped: true })));
}

function updateGates(s, events) {
  const g = s.gates;
  if (!g.firstCrate && s.counters.crates >= 1) { g.firstCrate = true; events.push({ type: 'gate', id: 'firstCrate' }); }
  if (!g.precision && lineByKind(s, 'A').slots.assembler >= 2) { g.precision = true; events.push({ type: 'gate', id: 'precision' }); }
  if (!g.tools && s.counters.builds >= TOOL_GATE_BUILDS) { g.tools = true; events.push({ type: 'gate', id: 'tools' }); }
  drawCommission(s, events);
}

export function setPaused(state, paused) {
  if (state.paused === !!paused) return fail(state, 'same');
  const s = clone(state); s.paused = !!paused; return ok(s, [{ type: 'paused', paused: s.paused }]);
}
export function setSetting(state, key, value) {
  if (!(key in DEFAULT_SETTINGS)) return fail(state, 'invalid');
  const s = clone(state); s.settings[key] = !!value; return ok(s);
}

// ---------------------------------------------------------------- simulation
// One exact event scheduler for all lines inside fixed 100 ms steps.
// At each event instant: complete finished jobs (lines in order; packer ->
// assembler -> press), then start eligible jobs (same order). Output capacity
// is reserved at job start, so a finished job always has room.
// Routing: when Line B makes Kits, Line A's Standard goods go to Line B's intake
// first (if it has room); otherwise they continue to Line A's packer.
function feedLine(s) { const b = lineByKind(s, 'B'); return b && b.recipeId === 'kit' && b.slots.press > 0 ? b : null; }

function canStart(line, stage) {
  if (line.jobs[stage] || line.slots[stage] <= 0) return false;
  if (stage === 'press') return line.stock < STOCK_CAP;
  if (stage === 'assembler') {
    const p = PRODUCTS[line.recipeId];
    return line.stock >= p.stock && line.intake.length >= p.intake && line.goods.length < GOODS_CAP;
  }
  return line.goods.length > 0;
}
function startLine(line) {
  for (const stage of ['packer', 'assembler', 'press']) {
    if (!canStart(line, stage)) continue;
    const dur = durationUnits(line.kind, stage, line.slots[stage], line.tools[stage]);
    const job = { rem: dur, dur };
    if (stage === 'assembler') {
      const p = PRODUCTS[line.recipeId];
      job.recipeId = line.recipeId;
      line.stock -= p.stock;
      if (p.intake) line.intake.splice(0, p.intake);
    }
    if (stage === 'packer') job.recipeId = line.goods.shift();
    line.jobs[stage] = job;
  }
}
const startAll = s => s.lines.forEach(startLine);

const SALES_WINDOW = UNITS_PER_MIN / 2;
function completeAll(s, events) {
  s.lines.forEach((line, lineIdx) => {
    for (const stage of ['packer', 'assembler', 'press']) {
      const job = line.jobs[stage];
      if (!job || job.rem > 0) continue;
      line.jobs[stage] = null;
      if (stage === 'press') line.stock++;
      else if (stage === 'assembler') {
        const feed = line.kind === 'A' && job.recipeId === 'standard' ? feedLine(s) : null;
        if (feed && feed.intake.length < INTAKE_CAP) { feed.intake.push(job.recipeId); events.push({ type: 'fed', line: lineIdx }); }
        else line.goods.push(job.recipeId);
      } else {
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
  });
}
function stepAll(s, events) {
  let left = UNITS_PER_STEP;
  startAll(s);
  while (left > 0) {
    let next = Infinity;
    for (const l of s.lines) for (const k of STAGES) if (l.jobs[k]) next = Math.min(next, l.jobs[k].rem);
    const d = Math.min(next, left);
    for (const l of s.lines) { l.clock += d; for (const k of STAGES) if (l.jobs[k]) l.jobs[k].rem -= d; }
    left -= d;
    if (next === Infinity) break;
    completeAll(s, events);
    startAll(s);
  }
}

export function advanceFactory(state, dtMs) {
  if (state.paused || !(dtMs > 0)) return ok(state);
  const s = clone(state);
  s.accMs += Math.min(dtMs, MAX_FRAME_MS);
  const events = [];
  while (s.accMs >= STEP_MS) { s.accMs -= STEP_MS; stepAll(s, events); }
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
  if (stage === 'assembler') {
    const p = PRODUCTS[line.recipeId];
    return line.stock < p.stock || line.intake.length < p.intake ? 'starved' : 'blocked';
  }
  return 'starved';
}
// Which input is missing when a stage is starved.
export function starvedOn(s, lineIdx, stage) {
  const line = s.lines[lineIdx];
  if (stage === 'packer') return 'goods';
  if (stage === 'assembler') {
    const p = PRODUCTS[line.recipeId];
    if (line.stock < p.stock) return line.kind === 'B' ? 'frames' : 'stock';
    if (line.intake.length < p.intake) return 'feed';
  }
  return null;
}
export const jobProgress = (line, stage) => line.jobs[stage] ? 1 - line.jobs[stage].rem / line.jobs[stage].dur : 0;
export const stageRate = (line, stage) => line.slots[stage] > 0 ? effRate(line.kind, stage, line.slots[stage], line.tools[stage]) : 0;

// Steady-state model of the whole factory (crates/min and G/min per line).
// `patch` lets previews ask "what if": [{line, slots?, tools?, recipeId?}].
export function factoryOutput(s, patch = []) {
  const lines = s.lines.map((l, i) => {
    const p = patch.find(x => x.line === i) ?? {};
    return { ...l, slots: { ...l.slots, ...p.slots }, tools: { ...l.tools, ...p.tools }, recipeId: p.recipeId ?? l.recipeId };
  });
  const out = lines.map(() => ({ rate: 0, income: 0, limit: [] }));
  const cap = (l, k) => stageRate(l, k);
  const A = lines.findIndex(l => l.kind === 'A'), B = lines.findIndex(l => l.kind === 'B');
  const la = lines[A];
  const pa = PRODUCTS[la.recipeId];
  const pressA = cap(la, 'press') / pa.stock, asmA = cap(la, 'assembler'), packA = cap(la, 'packer');
  const goodsA = Math.min(pressA, asmA);
  let toB = 0, capB = 0;
  if (B >= 0) {
    const lb = lines[B], pb = PRODUCTS[lb.recipeId];
    const pressB = cap(lb, 'press'), asmB = cap(lb, 'assembler'), packB = cap(lb, 'packer');
    capB = Math.min(pressB, asmB, packB);
    let rateB = capB;
    if (pb.intake) {
      const fed = lb.slots.press > 0 && la.recipeId === 'standard';
      toB = fed ? Math.min(goodsA, capB) : 0;
      rateB = toB;
    }
    out[B] = { rate: rateB, income: rateB * pb.price, limit: limits({ press: pressB, assembler: asmB, packer: packB, feed: pb.intake ? (la.recipeId === 'standard' ? goodsA : 0) : Infinity }) };
  }
  const soldA = Math.min(goodsA - toB, packA);
  out[A] = { rate: soldA, income: soldA * pa.price, limit: limits({ press: pressA, assembler: asmA, packer: packA + toB }) };
  return { lines: out, income: out.reduce((n, l) => n + l.income, 0) };
}
function limits(r) { const m = Math.min(...Object.values(r)); return Object.keys(r).filter(k => r[k] === m); }

export function measuredRate(line) {
  if (line.installedAt === null || line.clock - line.installedAt < SALES_WINDOW) return null;
  return line.sales.length * 2;
}

// ---------------------------------------------------------------- persistence
const isInt = (v, lo = 0, hi = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= lo && v <= hi;
const validPart = p => p && typeof p === 'object' && FAMILIES[p.fam] && isInt(p.tier, 0, MAX_TIER);

// v1 (slice 0.1/0.2) -> v2: add line kind, tools, intake, deck, target; drop assist.
export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.schemaVersion === SCHEMA_VERSION) return normalize(raw);
  if (raw.schemaVersion !== 1) return null;
  const s = clone(raw);
  s.schemaVersion = 2;
  s.lines = (s.lines ?? []).map((l, i) => ({ ...l, id: i ? 'B' : 'A', kind: 'A', tools: { press: null, assembler: null, packer: null }, intake: [] })).slice(0, 1);
  s.gates = { ...s.gates, secondLine: false, advancedFloor: false };
  const c = s.counters ?? {};
  s.counters = { crates: c.crates, standard: c.standard, precision: c.precision, bracket: 0, kit: 0, merges: c.merges, stockTaps: c.stockTaps, builds: c.builds, scraps: c.scraps, tools: 0, earned: c.earned, spent: c.spent, commissions: c.commissions ?? 0 };
  s.deck = COMMISSION.deck.map((_, i) => i).slice(Math.min(s.counters.commissions, COMMISSION.deck.length - 1));
  if (s.commission) s.commission = { card: null, need: s.commission.need, reward: s.commission.reward };
  s.target = null;
  s.lastBuild = null;
  return normalize(s);
}
// Fields added inside schema 2 (v0.4): default them so 0.3 saves load.
function normalize(raw) {
  const s = raw;
  if (s.settings && typeof s.settings === 'object') s.settings = { ...DEFAULT_SETTINGS, ...s.settings };
  if (s.gates && typeof s.gates === 'object' && s.counters) {
    if (!('tools' in s.gates)) s.gates.tools = !!s.gates.workshop || (s.counters.builds ?? 0) >= TOOL_GATE_BUILDS;
  }
  return s;
}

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
    if (!active.has(i) || !validPart(c) || !isInt(c.id, 1) || c.id >= s.nextId || ids.has(c.id)) return null;
    ids.add(c.id);
  }
  if (!Array.isArray(s.families) || !s.families.every(f => FAMILIES[f])) return null;
  if (!Array.isArray(s.lines) || s.lines.length < 1 || s.lines.length > 2 || s.lines[0]?.kind !== 'A') return null;
  if (s.lines[1] && s.lines[1].kind !== 'B') return null;
  for (const l of s.lines) {
    const K = LINE_KINDS[l.kind];
    if (!K || !l.slots || !STAGES.every(k => isInt(l.slots[k], 0, MAX_LEVEL))) return null;
    if (!l.tools || !STAGES.every(k => l.tools[k] === null || (validPart(l.tools[k]) && l.tools[k].tier >= 1))) return null;
    if (!K.products.includes(l.recipeId) || !isInt(l.stock, 0, STOCK_CAP)) return null;
    if (!Array.isArray(l.goods) || !l.goods.every(g => PRODUCTS[g]) || !Array.isArray(l.intake) || l.intake.length > INTAKE_CAP || !l.intake.every(g => g === 'standard')) return null;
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
  for (const k of Object.keys(createFactoryState().counters)) if (!isInt(s.counters[k])) return null;
  if (!isInt(s.commissionAt) || !Array.isArray(s.deck) || !s.deck.every(c => isInt(c, 0, COMMISSION.deck.length - 1))) return null;
  if (s.commission !== null) {
    const c = s.commission;
    if (!c || !Array.isArray(c.need) || c.need.length !== 3 || !isInt(c.reward) || !c.need.every(n => Array.isArray(n) && FAMILIES[n[0]] && isInt(n[1], 0, MAX_TIER))) return null;
  }
  if (s.target !== null && (!s.target || !isInt(s.target.line, 0, s.lines.length - 1) || !STAGES.includes(s.target.stage))) return null;
  return s;
}

export const serialize = s => JSON.stringify(s);
export function restore(text) {
  try { return validateState(migrate(JSON.parse(text))); } catch { return null; }
}
