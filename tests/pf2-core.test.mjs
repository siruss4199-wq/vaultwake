import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v4/core/factory-config.mjs';
import * as E from '../v4/core/factory-engine.mjs';
import * as P from '../v4/core/factory-presentation.mjs';
import fs from 'node:fs';

const fresh = () => E.createFactoryState();
const run = (s, ms) => { let ev = []; for (let t = 0; t < ms; t += 100) { const r = E.advanceFactory(s, 100); s = r.state; ev = ev.concat(r.events); } return { state: s, events: ev }; };
const put = (s, cell, fam, tier) => { s.board.cells[cell] = { id: s.nextId++, fam, tier }; return s; };
function withPress(level = 1) { const s = fresh(); s.lines[0].slots.press = level; s.lines[0].installedAt = 0; return s; }
function rng(seed) { let x = seed >>> 0; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 2 ** 32; }; }

test('fresh state: 4x4 open area, two blanks and one bolt, nothing outside', () => {
  const s = fresh();
  assert.equal(E.activeCells(4).length, 16);
  assert.equal(E.countParts(s, 'leaf', 0), 2);
  assert.equal(E.countParts(s, 'wood', 1), 1);
  const active = new Set(E.activeCells(4));
  s.board.cells.forEach((c, i) => { if (c) assert.ok(active.has(i)); });
  assert.equal(s.coins, 0);
  assert.ok(E.validateState(s));
});

test('first merge: two blanks become a Gear, consuming exactly two', () => {
  const s = fresh();
  const r = E.act(s, 14, 15);
  assert.ok(r.ok);
  assert.equal(E.countParts(r.state, 'leaf', 0), 0);
  assert.equal(E.countParts(r.state, 'leaf', 1), 1);
  assert.equal(r.state.board.cells[15].tier, 1);
  assert.equal(r.state.counters.merges, 1);
  assert.equal(E.countParts(s, 'leaf', 0), 2, 'input state untouched');
});

test('invalid merges change nothing', () => {
  const s = fresh();
  for (const [a, b] of [[14, 21], [14, 14], [14, 0], [0, 14]]) {
    const r = E.act(s, a, b);
    assert.equal(r.ok, false);
    assert.equal(r.state, s);
  }
  const m = fresh(); put(m, 7, 'leaf', 4); put(m, 8, 'leaf', 4);
  assert.equal(E.act(m, 7, 8).reason, 'max_tier');
});

test('move to empty cell; cannot move outside active area', () => {
  const s = fresh();
  const r = E.act(s, 14, 7);
  assert.ok(r.ok);
  assert.equal(r.state.board.cells[14], null);
  assert.equal(E.act(s, 14, 0).ok, false);
});

test('stock batch: two T0 into first free cells, one if one free, refuse when full', () => {
  let s = fresh();
  let r = E.stock(s, 'wood');
  assert.ok(r.ok);
  assert.equal(E.countParts(r.state, 'wood', 0), 2);
  assert.equal(E.stock(s, 'water').reason, 'locked_family');
  s = fresh();
  for (const c of E.freeCells(s).slice(1)) put(s, c, 'leaf', 3);
  r = E.stock(s, 'leaf');
  assert.equal(r.events[0].cells.length, 1);
  assert.equal(E.stock(r.state, 'leaf').reason, 'board_full');
});

test('full board is always recoverable by scrap (no reward)', () => {
  const s = fresh();
  for (const c of E.freeCells(s)) put(s, c, 'wood', 4);
  assert.equal(E.freeCells(s).length, 0);
  const r = E.scrap(s, 14);
  assert.ok(r.ok);
  assert.equal(r.state.coins, 0);
  assert.equal(E.freeCells(r.state).length, 1);
});

test('Press build: exact parts, atomic failure, no double install', () => {
  const s = fresh();
  assert.equal(E.build(s, 0, 'press').reason, 'parts');
  const m = E.act(s, 14, 15).state;
  const r = E.build(m, 0, 'press');
  assert.ok(r.ok);
  assert.equal(r.state.lines[0].slots.press, 1);
  assert.equal(E.countParts(r.state, 'leaf', 1), 0);
  assert.equal(E.countParts(r.state, 'wood', 1), 0);
  assert.equal(r.state.coins, 0);
  // next module is assembler-gated / L2 press, which is gated on first crate
  assert.equal(E.build(r.state, 0, 'press').reason, 'gate');
});

test('upgrade costs coins, refuses when short, never goes negative', () => {
  const s = withPress(); s.gates.firstCrate = true;
  put(s, 7, 'leaf', 1); put(s, 8, 'wood', 1);
  s.coins = 34;
  const r0 = E.build(s, 0, 'assembler');
  assert.equal(r0.reason, 'coins');
  assert.equal(E.countParts(r0.state, 'leaf', 1), 1, 'parts not consumed on failure');
  s.coins = 35;
  const r = E.build(s, 0, 'assembler');
  assert.ok(r.ok);
  assert.equal(r.state.coins, 0);
  assert.equal(r.state.lines[0].slots.assembler, 2);
  assert.equal(r.state.gates.precision, true, 'precision unlocks once with assembler L2');
});

test('first crate arrives ~9 s after install and pays 5 G', () => {
  let s = E.build(E.act(fresh(), 14, 15).state, 0, 'press').state;
  let t = 0;
  while (s.counters.crates === 0 && t < 20000) { s = E.advanceFactory(s, 100).state; t += 100; }
  assert.ok(t >= 8800 && t <= 9000, `first crate at ${t} ms`);
  assert.equal(s.coins, 5);
  assert.equal(s.gates.firstCrate, true);
});

test('steady-state throughput equals the factoryOutput model (Line A)', () => {
  const cases = [
    [{ press: 1, assembler: 1, packer: 1 }, 'standard', 18],
    [{ press: 1, assembler: 2, packer: 1 }, 'standard', 20],
    [{ press: 1, assembler: 2, packer: 2 }, 'standard', 24],
    [{ press: 1, assembler: 2, packer: 1 }, 'precision', 12],
    [{ press: 2, assembler: 1, packer: 1 }, 'precision', 18],
    [{ press: 4, assembler: 4, packer: 4 }, 'standard', 60]
  ];
  for (const [slots, recipe, expect] of cases) {
    let s = withPress(); s.lines[0].slots = { ...slots }; s.lines[0].recipeId = recipe;
    assert.equal(E.factoryOutput(s).lines[0].rate, expect);
    s = run(s, 30000).state; // warm up
    const c0 = s.counters.crates;
    s = run(s, 120000).state;
    const perMin = (s.counters.crates - c0) / 2;
    assert.ok(Math.abs(perMin - expect) <= 0.5, `${JSON.stringify(slots)} ${recipe}: ${perMin}/min vs ${expect}`);
  }
});

test('spec income examples and tool bonus', () => {
  const inc = (slots, recipeId, tools) => { const s = withPress(); return E.factoryOutput(s, [{ line: 0, slots, recipeId, tools }]).income; };
  assert.equal(inc({ press: 1, assembler: 1, packer: 1 }, 'standard'), 90);
  assert.equal(inc({ press: 1, assembler: 2, packer: 1 }, 'standard'), 100);
  assert.equal(inc({ press: 1, assembler: 2, packer: 1 }, 'precision'), 96);
  assert.equal(inc({ press: 2, assembler: 1, packer: 1 }, 'precision'), 144);
  // a T2 tool (+20%) on the 18/min assembler lifts it to 21.6 (press 24, packer 20 -> 20 limit)
  assert.equal(inc({ press: 1, assembler: 1, packer: 1 }, 'standard', { assembler: { fam: 'leaf', tier: 2 } }), 100);
  assert.equal(C.durationUnits('A', 'press', 1, { fam: 'leaf', tier: 4 }), Math.round(C.UNITS_PER_MIN * 100 / (24 * 150)));
});

test('buffers never overflow, tokens conserved, blocked press does not burst', () => {
  let s = withPress(4); s.lines[0].slots.assembler = 1; s.lines[0].slots.packer = 1;
  let pressDone = 0, prevStock = 0, prevPressJob = null;
  for (let i = 0; i < 3000; i++) {
    s = E.advanceFactory(s, 100).state;
    const l = s.lines[0];
    assert.ok(l.stock + (l.jobs.press ? 1 : 0) <= C.STOCK_CAP);
    assert.ok(l.goods.length + (l.jobs.assembler ? 1 : 0) <= C.GOODS_CAP);
  }
  const l = s.lines[0];
  // Standard recipe: 1 stock -> 1 good -> 1 crate. Every good alive or sold used one stock.
  const goodsMade = s.counters.crates + l.goods.length + (l.jobs.packer ? 1 : 0);
  assert.ok(goodsMade <= s.counters.crates + C.GOODS_CAP + 1);
  assert.ok(Math.abs(s.counters.crates / 5 - 18) <= 1, `assembler-limited at 18/min, got ${s.counters.crates / 5}`);
  assert.equal(E.stageStatus(s, 0, 'press'), 'blocked', 'fast press waits on full stock');
});

test('long blocked period then unblock: no instantaneous burst', () => {
  let s = withPress(4); s.lines[0].slots.packer = 1; s.lines[0].slots.assembler = 4;
  s = run(s, 60000).state;
  const c0 = s.counters.crates;
  s.lines[0].slots.packer = 4; // simulate packer upgrade
  const r = E.advanceFactory(s, 100);
  assert.ok(r.state.counters.crates - c0 <= 1);
});

test('recipe switch: tagged goods keep product, next job uses new recipe, no loss', () => {
  let s = withPress(2); s.gates.precision = true; s.lines[0].slots.packer = 1;
  s = run(s, 20000).state;
  const tagged = s.lines[0].goods.length + (s.lines[0].jobs.packer ? 1 : 0);
  assert.ok(tagged > 0);
  const r = E.setRecipe(s, 0, 'precision');
  assert.ok(r.ok);
  assert.ok(r.state.lines[0].goods.every(g => g === 'standard'));
  if (s.lines[0].jobs.assembler) assert.equal(r.state.lines[0].jobs.assembler.recipeId, 'standard');
  const after = run(r.state, 60000).state;
  assert.ok(after.counters.precision > 0);
  assert.ok(after.counters.standard >= s.counters.standard + tagged - 1);
  assert.equal(E.setRecipe(fresh(), 0, 'precision').reason, 'gate');
});

test('upgrade mid-job keeps remaining time, new rate applies next job', () => {
  let s = withPress(1); s.gates.firstCrate = true;
  s = run(s, 1000).state;
  const rem = s.lines[0].jobs.press.rem;
  put(s, 7, 'leaf', 2); put(s, 8, 'wood', 1); s.coins = 50;
  const r = E.build(s, 0, 'press');
  assert.ok(r.ok);
  assert.equal(r.state.lines[0].jobs.press.rem, rem);
  assert.equal(r.state.lines[0].jobs.press.dur, C.durationUnits('A', 'press', 1, null));
  const next = run(r.state, 3000).state;
  assert.equal(next.lines[0].jobs.press.dur, C.durationUnits('A', 'press', 2, null));
  assert.ok(r.state.lastBuild && r.state.lastBuild.level === 2, 'build feedback recorded');
});

test('pause does not advance; long frames are clamped (no catch-up)', () => {
  let s = withPress();
  const p = E.setPaused(s, true).state;
  assert.equal(E.advanceFactory(p, 5000).state, p);
  const r = E.advanceFactory(s, 60000);
  assert.ok(r.state.lines[0].clock <= C.UNITS_PER_STEP * 3);
  assert.equal(E.stageStatus(p, 0, 'press'), 'paused');
});

test('reload restores exact job progress', () => {
  let s = withPress(); s = run(s, 4300).state;
  const back = E.restore(E.serialize(s));
  assert.deepEqual(back, s);
  const a = run(s, 10000).state, b = run(back, 10000).state;
  assert.deepEqual(a, b);
});

test('corrupt saves are rejected safely', () => {
  for (const bad of ['', '{', 'null', '{"schemaVersion":1}', JSON.stringify({ ...fresh(), coins: -5 }), JSON.stringify({ ...fresh(), coins: 1.5 })]) assert.equal(E.restore(bad), null);
  const s = fresh(); s.board.cells[0] = { id: 99, fam: 'leaf', tier: 0 }; // outside 4x4 area
  assert.equal(E.restore(E.serialize(s)), null);
  const d = fresh(); d.board.cells[7] = { ...d.board.cells[14] }; // duplicate id
  assert.equal(E.restore(E.serialize(d)), null);
  const o = withPress(); o.lines[0].stock = 7;
  assert.equal(E.restore(E.serialize(o)), null);
});

test('two lines run independently', () => {
  let s = withPress(); s.lines.push(E.createLine('B', 0));
  s = run(s, 30000).state;
  assert.ok(s.lines[0].sales.length > 0);
  assert.equal(s.lines[1].stock, 0);
  assert.equal(s.lines[1].goods.length, 0);
});

test('milestones: workshop requires two upgraded stages and 12 crates, expands to 5x5, opens tools and bigger stock', () => {
  const s = withPress(2); s.lines[0].slots.assembler = 2; s.counters.crates = 11; s.coins = 200;
  assert.equal(E.buyMilestone(s, 'workshop').reason, 'requirements');
  s.counters.crates = 12;
  assert.equal(E.buyMilestone(s, 'exportBay').reason, 'requirements');
  const r = E.buyMilestone(s, 'workshop');
  assert.ok(r.ok);
  assert.equal(r.state.board.size, 5);
  assert.equal(r.state.coins, 90);
  assert.equal(E.buyMilestone(r.state, 'workshop').reason, 'done');
  for (const c of E.activeCells(4)) assert.ok(E.activeCells(5).includes(c));
  for (const c of E.activeCells(5)) assert.ok(E.activeCells(6).includes(c));
  const st = E.stock(r.state, 'leaf');
  assert.equal(st.events[0].cells.length, 3, 'three raw parts per tap after the workshop');
  assert.ok(st.events[0].cells.every(c => st.state.board.cells[c].tier === 0), 'stock never hands out merged parts');
});

test('second line: unlock adds Line B; kits pull Standard goods from Line A', () => {
  let s = withPress(1); s.lines[0].slots.assembler = 2; s.lines[0].slots.packer = 2;
  Object.assign(s.gates, { firstCrate: true, precision: true, workshop: true, exportBay: true });
  s.counters.crates = 90; s.counters.precision = 1; s.coins = 800;
  const r = E.buyMilestone(s, 'secondLine');
  assert.ok(r.ok);
  s = r.state;
  assert.equal(s.lines.length, 2);
  assert.equal(s.lines[1].kind, 'B');
  assert.equal(s.lines[1].recipeId, 'bracket');
  assert.equal(E.nextModule(s, 1, 'press').cost, 0);
  put(s, 7, 'leaf', 1); put(s, 8, 'wood', 1);
  s = E.build(s, 1, 'press').state;
  // Brackets: B is independent of A
  let t = run(s, 60000).state;
  assert.ok(t.counters.bracket > 0);
  assert.equal(t.lines[1].intake.length, 0);
  // Kits: A's Standard goods are routed to B's intake
  s = E.setRecipe(s, 1, 'kit').state;
  t = run(s, 90000).state;
  assert.ok(t.counters.kit > 0, 'kits ship');
  assert.ok(t.lines[1].intake.length <= C.INTAKE_CAP);
  // Line A on Precision: no Standard goods, so the Kit Bench waits for A goods
  let p = E.setRecipe(s, 0, 'precision').state;
  p = run(p, 60000).state;
  const k0 = p.counters.kit;
  p = run(p, 60000).state;
  assert.equal(p.counters.kit, k0, 'no kits without Standard goods from A');
  assert.equal(E.stageStatus(p, 1, 'assembler'), 'starved');
  assert.equal(E.starvedOn(p, 1, 'assembler'), 'feed');
  assert.equal(E.factoryOutput(p).lines[1].rate, 0);
  assert.equal(P.statusText('assembler', 'starved', 'feed'), 'Needs A goods');
});

test('two-line model matches measured throughput', () => {
  const cases = [
    [{ press: 2, assembler: 2, packer: 2 }, { press: 1, assembler: 1, packer: 1 }, 'kit'],
    [{ press: 4, assembler: 4, packer: 2 }, { press: 2, assembler: 2, packer: 2 }, 'kit'],
    [{ press: 3, assembler: 3, packer: 3 }, { press: 2, assembler: 2, packer: 1 }, 'bracket']
  ];
  for (const [a, b, recipe] of cases) {
    let s = withPress(); s.lines[0].slots = { ...a };
    s.lines.push(E.createLine('B')); s.lines[1].slots = { ...b }; s.lines[1].recipeId = recipe; s.lines[1].installedAt = 0;
    const model = E.factoryOutput(s);
    s = run(s, 60000).state;
    const c = [s.counters.standard, s.counters[recipe]];
    s = run(s, 240000).state;
    const got = [(s.counters.standard - c[0]) / 4, (s.counters[recipe] - c[1]) / 4];
    assert.ok(Math.abs(got[0] - model.lines[0].rate) <= 0.75, `A ${got[0]} vs ${model.lines[0].rate}`);
    assert.ok(Math.abs(got[1] - model.lines[1].rate) <= 0.75, `B ${got[1]} vs ${model.lines[1].rate}`);
  }
});

test('tools: need the tools gate and tier 1+, swap back into the same cell, removable', () => {
  let s = withPress(1);
  put(s, 7, 'leaf', 2);
  assert.equal(E.fitTool(s, 0, 'press', 7).reason, 'locked');
  s.gates.tools = true; s.board.size = 5;
  put(s, 8, 'wood', 0);
  assert.equal(E.fitTool(s, 0, 'press', 8).reason, 'tier');
  assert.equal(E.fitTool(s, 0, 'press', 9).reason, 'empty');
  let r = E.fitTool(s, 0, 'press', 7);
  assert.ok(r.ok);
  assert.deepEqual(r.state.lines[0].tools.press, { fam: 'leaf', tier: 2 });
  assert.equal(r.state.board.cells[7], null);
  assert.equal(E.stageRate(r.state.lines[0], 'press'), 28.8);
  put(r.state, 7, 'wood', 3);
  const sw = E.fitTool(r.state, 0, 'press', 7);
  assert.equal(sw.state.lines[0].tools.press.tier, 3);
  assert.deepEqual([sw.state.board.cells[7].fam, sw.state.board.cells[7].tier], ['leaf', 2], 'old tool returned');
  const rm = E.removeTool(sw.state, 0, 'press');
  assert.ok(rm.ok);
  assert.equal(rm.state.lines[0].tools.press, null);
  assert.equal(E.countParts(rm.state, 'wood', 3), 1);
  assert.equal(E.fitTool(s, 0, 'assembler', 7).ok, true, 'any built machine takes a tool');
  assert.ok(E.validateState(structuredClone(rm.state)));
});

test('targets: player picks any machine; build clears it; goal follows the pick', () => {
  let s = withPress(1); s.gates.firstCrate = true; s.counters.crates = 1;
  const g0 = P.nextGoal(s);
  assert.equal(g0.kind, 'build');
  assert.equal(g0.tracked, false);
  const r = E.setTarget(s, 0, 'packer');
  assert.ok(r.ok);
  const g = P.nextGoal(r.state);
  assert.equal(g.stage, 'packer'); assert.equal(g.tracked, true);
  assert.equal(E.setTarget(r.state, 0, 'packer').reason, 'same');
  const pv = P.upgradePreview(r.state, 0, 'packer');
  assert.equal(pv.rateBefore, 20); assert.equal(pv.rateAfter, 32);
  put(r.state, 7, 'leaf', 1); put(r.state, 8, 'wood', 2); r.state.coins = 45;
  const b = E.build(r.state, 0, 'packer');
  assert.ok(b.ok);
  assert.equal(b.state.target, null);
  assert.match(P.buildFeedback(b.state, b.state.lastBuild), /unchanged/, 'no-gain upgrade is explained after the fact');
  let a = withPress(1); a.gates.firstCrate = true; put(a, 7, 'leaf', 1); put(a, 8, 'wood', 1); a.coins = 35;
  const ab = E.build(a, 0, 'assembler');
  assert.match(P.buildFeedback(ab.state, ab.state.lastBuild), /90 → 100 G\/min/);
});

test('presentation: tutorial guides merge then build; goal follows state', () => {
  const s = fresh();
  assert.deepEqual(P.guidance(s).cells, [14, 15]);
  const m = E.act(s, 14, 15).state;
  assert.equal(P.guidance(m).cta, true);
  assert.equal(P.nextGoal(m).chk.ready, true);
  const d = E.stock(s, 'wood').state;
  assert.deepEqual(P.guidance(d).cells, [14, 15]);
  assert.equal(P.statusText('assembler', 'starved', 'frames'), 'Needs frames');
  assert.equal(P.statusText('packer', 'idle'), 'Ready');
});

test('deterministic 10k random action fuzz keeps invariants (two lines, tools, commissions)', () => {
  const rand = rng(20261212);
  let s = fresh();
  const ids = ['workshop', 'exportBay', 'secondLine', 'advancedFloor'];
  for (let i = 0; i < 10000; i++) {
    const cells = E.activeCells(s.board.size);
    const pick = () => cells[Math.floor(rand() * cells.length)];
    const li = Math.floor(rand() * s.lines.length);
    const stg = C.STAGES[Math.floor(rand() * 3)];
    const k = rand();
    let r;
    if (k < 0.22) r = E.stock(s, s.families[Math.floor(rand() * s.families.length)]);
    else if (k < 0.5) r = E.act(s, pick(), pick());
    else if (k < 0.54) r = E.scrap(s, pick());
    else if (k < 0.64) r = E.build(s, li, stg);
    else if (k < 0.66) r = E.setRecipe(s, li, C.LINE_KINDS[s.lines[li].kind].products[Math.floor(rand() * 2)]);
    else if (k < 0.69) r = E.buyMilestone(s, ids[Math.floor(rand() * 4)]);
    else if (k < 0.71) r = E.fitTool(s, li, stg, pick());
    else if (k < 0.72) r = E.removeTool(s, li, stg);
    else if (k < 0.73) r = E.setTarget(s, li, stg);
    else if (k < 0.74) r = rand() < 0.5 ? E.deliverCommission(s) : E.skipCommission(s);
    else r = E.advanceFactory(s, Math.floor(rand() * 400));
    s = r.state;
    if (i % 997 === 0) s.coins += 400; // grant (tracked as earned) so late content is exercised
    if (i % 997 === 0) s.counters.earned += 400;
    assert.ok(Number.isSafeInteger(s.coins) && s.coins >= 0);
    if (i % 250 === 0) assert.ok(E.validateState(structuredClone(s)), `invalid at ${i}`);
  }
  assert.ok(E.validateState(s));
  assert.equal(s.counters.earned - s.counters.spent, s.coins);
  assert.ok(s.lines.length >= 1);
});

test('same inputs give the same factory (determinism, two lines)', () => {
  const play = () => { let s = withPress(2); s.lines.push(E.createLine('B')); s.lines[1].slots.press = 1; s.lines[1].recipeId = 'kit'; return run(s, 45000).state; };
  assert.equal(E.serialize(play()), E.serialize(play()));
});

test('v1 save from 0.2 migrates to v2 with progress kept', () => {
  const raw = fs.readFileSync(new URL('./fixtures/pf2-v1-save.json', import.meta.url), 'utf8');
  const v1 = JSON.parse(raw);
  const s = E.restore(raw);
  assert.ok(s, 'restores');
  assert.equal(s.schemaVersion, 2);
  assert.equal(s.coins, v1.coins);
  assert.equal(s.board.size, v1.board.size);
  assert.equal(s.lines[0].kind, 'A');
  assert.deepEqual(s.lines[0].slots, v1.lines[0].slots);
  assert.equal(s.lines[0].jobs.press.rem, v1.lines[0].jobs.press.rem, 'job progress kept');
  assert.equal(s.counters.crates, v1.counters.crates);
  assert.ok(s.commission, 'pending commission kept');
  const after = run(s, 10000).state;
  assert.ok(E.validateState(structuredClone(after)));
  if (after.commission) assert.ok(E.skipCommission(after).ok || E.skipCommission(after).reason === 'last');
});

test('commissions: finite deck, exact parts, income-scaled reward, growing gap, skip to back', () => {
  let s = withPress(2); s.lines[0].slots.assembler = 2; s.counters.crates = 12; s.coins = 110;
  s = E.buyMilestone(s, 'workshop').state;
  assert.ok(s.commission);
  const need = s.commission.need;
  const base = C.commissionReward(need);
  assert.equal(s.commission.reward, base + Math.round(E.factoryOutput(s).income * C.COMMISSION.incomeMinutes));
  assert.equal(E.deliverCommission(s).reason, 'parts');
  const free = E.freeCells(s);
  need.forEach(([fam, tier], i) => put(s, free[i], fam, tier));
  const coins = s.coins;
  const r = E.deliverCommission(s);
  assert.ok(r.ok);
  assert.equal(r.state.coins, coins + s.commission.reward);
  assert.equal(r.state.commission, null);
  assert.equal(r.state.deck.length, C.COMMISSION.deck.length - 1, 'card leaves the deck');
  assert.equal(r.state.commissionAt, r.state.counters.crates + C.COMMISSION.gap(0));
  let t = run(r.state, 5000).state;
  assert.equal(t.commission, null);
  t = run(t, 90000).state;
  assert.ok(t.commission, 'next commission after the gap');
  const card = t.commission.card;
  const sk = E.skipCommission(t);
  assert.ok(sk.ok && sk.state.commission && sk.state.coins === t.coins);
  assert.notEqual(sk.state.commission.card, card);
  assert.equal(sk.state.deck.at(-1), card, 'skipped card goes to the back');
  assert.ok(E.validateState(structuredClone(sk.state)));
  // families not yet open are never drawn
  assert.ok(sk.state.commission.need.every(([f]) => sk.state.families.includes(f)));
});

test('early guidance keeps pointing at the next useful merge or stock tap', () => {
  let s = E.build(E.act(fresh(), 14, 15).state, 0, 'press').state;
  s = run(s, 30000).state; // coins for the first upgrade
  let g = P.guidance(s);
  assert.ok(g.stock, 'empty bench: points at a stock button');
  s = E.stock(s, g.stock).state;
  g = P.guidance(s);
  assert.equal(g.cells.length, 2, 'then highlights a pair');
  for (let i = 0; i < 12 && !P.guidance(s).text?.startsWith('Tap Build'); i++) {
    const h = P.guidance(s);
    s = h.stock ? E.stock(s, h.stock).state : E.act(s, h.cells[0], h.cells[1]).state;
  }
  assert.match(P.guidance(s).text, /Build & Install/);
  assert.ok(E.build(s, 0, P.nextGoal(s).stage).ok, 'following guidance alone reaches an upgrade');
});

test('tool sockets open after the third build (before the Workshop)', () => {
  let s = E.build(E.act(fresh(), 14, 15).state, 0, 'press').state;
  assert.equal(E.toolsUnlocked(s), false);
  s.gates.firstCrate = true; s.coins = 200;
  put(s, 7, 'leaf', 1); put(s, 8, 'wood', 1);
  s = E.build(s, 0, 'assembler').state;
  assert.equal(E.toolsUnlocked(s), false);
  put(s, 7, 'leaf', 1); put(s, 8, 'wood', 2);
  const r = E.build(s, 0, 'packer');
  assert.ok(r.events.some(e => e.type === 'gate' && e.id === 'tools'));
  assert.equal(E.toolsUnlocked(r.state), true);
  assert.equal(r.state.gates.workshop, false);
});

test('chain merges: result fuses with identical neighbours, in a fixed order, and can be switched off', () => {
  // row 1: cells 7 8 9 ; 13 below 7
  let s = fresh(); s.board.cells = s.board.cells.map(() => null);
  put(s, 7, 'leaf', 0); put(s, 8, 'leaf', 0); put(s, 9, 'leaf', 1); put(s, 10, 'leaf', 2); put(s, 14, 'wood', 1);
  const r = E.act(s, 7, 8); // blank+blank -> Gear at 8, fuses Gear at 9 -> Gear pair, then? 9 is now empty, 8 neighbours: 2(out),7(empty),9(empty),14 wood
  assert.ok(r.ok);
  assert.equal(r.state.board.cells[8].tier, 2);
  assert.equal(r.state.board.cells[9], null);
  assert.equal(r.state.board.cells[10].tier, 2, 'not adjacent to 8, untouched');
  assert.equal(r.events.length, 2);
  assert.deepEqual(r.events.map(e => e.chain), [0, 1]);
  assert.equal(r.state.counters.merges, 2);
  assert.equal(E.countParts(r.state, 'wood', 1), 1, 'other families never chain');
  // longer chain: 8 has Gear pair neighbour after the first fuse
  let t = fresh(); t.board.cells = t.board.cells.map(() => null);
  put(t, 7, 'leaf', 0); put(t, 8, 'leaf', 0); put(t, 9, 'leaf', 1); put(t, 14, 'leaf', 2);
  const c = E.chainCells(t, 8, 'leaf', 1, 7);
  assert.deepEqual(c, [9, 14], 'Gear(8)+Gear(9) -> pair, + pair(14) -> Gearbox');
  const off = structuredClone(t); off.settings.chain = false;
  assert.deepEqual(E.chainCells(off, 8, 'leaf', 1, 7), []);
  const r2 = E.act(off, 7, 8);
  assert.equal(r2.state.board.cells[8].tier, 1);
  // part count is conserved in value: 2^tier sums
  const value = st => st.board.cells.filter(Boolean).filter(p => p.fam === 'leaf').reduce((n, p) => n + 2 ** p.tier, 0);
  assert.equal(value(E.act(t, 7, 8).state), value(t));
});

test('undo restores the bench exactly and only the bench', () => {
  let s = withPress(1);
  s.board.cells = s.board.cells.map(() => null);
  put(s, 7, 'leaf', 0); put(s, 8, 'leaf', 0); put(s, 9, 'leaf', 1);
  const snap = { cells: structuredClone(s.board.cells), merges: s.counters.merges, size: s.board.size };
  const m = E.act(s, 7, 8).state;
  const later = run(m, 3000).state;
  const u = E.undoMerge(later, snap);
  assert.ok(u.ok);
  assert.deepEqual(u.state.board.cells, s.board.cells);
  assert.equal(u.state.counters.merges, s.counters.merges);
  assert.equal(u.state.lines[0].clock, later.lines[0].clock, 'factory time is not rewound');
  assert.equal(E.undoMerge(later, { ...snap, size: 5 }).ok, false);
  assert.ok(E.validateState(structuredClone(u.state)));
});

test('milestone fork: Export bay and Second line in either order; Advanced floor needs both', () => {
  const s = withPress(3); s.lines[0].slots.assembler = 3; s.lines[0].slots.packer = 2;
  Object.assign(s.gates, { firstCrate: true, precision: true, workshop: true });
  s.counters.crates = 100; s.counters.precision = 1; s.coins = 5000;
  assert.ok(E.milestoneProgress(s, 'exportBay').met);
  assert.ok(E.milestoneProgress(s, 'secondLine').met);
  const b = E.buyMilestone(s, 'secondLine');
  assert.ok(b.ok, 'Second line first is allowed');
  assert.equal(E.milestoneProgress(b.state, 'advancedFloor').prior, false, 'needs the Export bay too');
  // Line B Lv 2 needs Electronics parts, which only the Export bay opens
  assert.equal(E.buildCheck(b.state, 1, 'assembler').reason, 'family');
  assert.equal(b.state.families.includes('crystal'), false);
  const g = P.nextGoal(s);
  assert.equal(g.kind, 'choice', 'two ready expansions are offered as a choice, not ranked');
});

test('0.3 saves (schema 2 without new settings/gates) load with defaults', () => {
  const s = withPress(2); s.lines[0].slots.assembler = 2; s.counters.builds = 3; s.gates.workshop = true;
  delete s.gates.tools; s.settings = { muted: true, reducedMotion: false };
  const r = E.restore(JSON.stringify(s));
  assert.ok(r);
  assert.equal(r.settings.muted, true);
  assert.equal(r.settings.chain, true);
  assert.equal(r.settings.haptics, true);
  assert.equal(r.gates.tools, true);
  assert.ok(E.setSetting(r, 'chain', false).ok);
});
