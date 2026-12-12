import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v4/core/factory-config.mjs';
import * as E from '../v4/core/factory-engine.mjs';
import * as P from '../v4/core/factory-presentation.mjs';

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

test('steady-state throughput equals min(press/stock, assembler, packer)', () => {
  const cases = [
    [{ press: 1, assembler: 1, packer: 1 }, 'standard', 18],
    [{ press: 1, assembler: 2, packer: 1 }, 'standard', 20],
    [{ press: 1, assembler: 2, packer: 2 }, 'standard', 24],
    [{ press: 1, assembler: 2, packer: 1 }, 'precision', 12],
    [{ press: 2, assembler: 1, packer: 1 }, 'precision', 18],
    [{ press: 4, assembler: 4, packer: 4 }, 'standard', 60]
  ];
  for (const [slots, recipe, expect] of cases) {
    assert.equal(E.theoreticalRate(slots, recipe), expect);
    let s = withPress(); s.lines[0].slots = { ...slots }; s.lines[0].recipeId = recipe;
    s = run(s, 30000).state; // warm up
    const c0 = s.counters.crates;
    s = run(s, 120000).state;
    const perMin = (s.counters.crates - c0) / 2;
    assert.ok(Math.abs(perMin - expect) <= 0.5, `${JSON.stringify(slots)} ${recipe}: ${perMin}/min vs ${expect}`);
  }
});

test('spec income examples', () => {
  assert.equal(E.theoreticalIncome({ press: 1, assembler: 1, packer: 1 }, 'standard'), 90);
  assert.equal(E.theoreticalIncome({ press: 1, assembler: 2, packer: 1 }, 'standard'), 100);
  assert.equal(E.theoreticalIncome({ press: 1, assembler: 2, packer: 1 }, 'precision'), 96);
  assert.equal(E.theoreticalIncome({ press: 2, assembler: 1, packer: 1 }, 'precision'), 144);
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
  assert.equal(r.state.lines[0].jobs.press.rem, rem);
  assert.equal(r.state.lines[0].jobs.press.dur, C.durationUnits('press', 1));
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

test('milestones: workshop requires two upgraded stages and 12 crates, expands to 5x5', () => {
  const s = withPress(2); s.lines[0].slots.assembler = 2; s.counters.crates = 11; s.coins = 200;
  assert.equal(E.buyMilestone(s, 'workshop').reason, 'requirements');
  s.counters.crates = 12;
  assert.equal(E.buyMilestone(s, 'exportBay').reason, 'requirements');
  const r = E.buyMilestone(s, 'workshop');
  assert.ok(r.ok);
  assert.equal(r.state.board.size, 5);
  assert.equal(r.state.coins, 90);
  assert.equal(E.buyMilestone(r.state, 'workshop').reason, 'done');
  // old cells all still active after expansion
  for (const c of E.activeCells(4)) assert.ok(E.activeCells(5).includes(c));
  for (const c of E.activeCells(5)) assert.ok(E.activeCells(6).includes(c));
  const a = E.assist(r.state, 'leaf', 't1');
  assert.ok(a.ok); assert.equal(E.countParts(a.state, 'leaf', 1), 1);
  assert.equal(E.assist(s, 'leaf', 't1').reason, 'locked');
});

test('presentation: tutorial guides merge then build; goal follows state', () => {
  const s = fresh();
  assert.deepEqual(P.guidance(s).cells, [14, 15]);
  const m = E.act(s, 14, 15).state;
  assert.equal(P.guidance(m).cta, true);
  assert.equal(P.nextGoal(m).chk.ready, true);
  // deviating: player stocks pins first — guidance still points at the pair
  const d = E.stock(s, 'wood').state;
  assert.deepEqual(P.guidance(d).cells, [14, 15]);
  const pv = P.upgradePreview({ ...withPress(), gates: { ...fresh().gates, firstCrate: true } }, 0, 'assembler');
  assert.equal(pv.before.income, 90); assert.equal(pv.after.income, 100);
  const pk = P.upgradePreview({ ...withPress(), gates: { ...fresh().gates, firstCrate: true } }, 0, 'packer');
  assert.ok(pk.note, 'packer-first shows no-gain explanation');
});

test('deterministic 10k random action fuzz keeps invariants', () => {
  const rand = rng(20261212);
  let s = fresh();
  s.coins = 0;
  for (let i = 0; i < 10000; i++) {
    const cells = E.activeCells(s.board.size);
    const pick = () => cells[Math.floor(rand() * cells.length)];
    const k = rand();
    let r;
    if (k < 0.25) r = E.stock(s, s.families[Math.floor(rand() * s.families.length)]);
    else if (k < 0.55) r = E.act(s, pick(), pick());
    else if (k < 0.6) r = E.scrap(s, pick());
    else if (k < 0.7) r = E.build(s, 0, C.STAGES[Math.floor(rand() * 3)]);
    else if (k < 0.72) r = E.setRecipe(s, 0, rand() < 0.5 ? 'standard' : 'precision');
    else if (k < 0.74) r = E.buyMilestone(s, rand() < 0.5 ? 'workshop' : 'exportBay');
    else if (k < 0.75) r = E.assist(s, 'leaf', rand() < 0.5 ? 't0' : 't1');
    else r = E.advanceFactory(s, Math.floor(rand() * 400));
    s = r.state;
    assert.ok(Number.isSafeInteger(s.coins) && s.coins >= 0);
    if (i % 250 === 0) assert.ok(E.validateState(structuredClone(s)), `invalid at ${i}`);
  }
  assert.ok(E.validateState(s));
  assert.equal(s.counters.earned - s.counters.spent, s.coins);
});

test('commissions: appear with workshop, exact parts, fixed reward, next after 10 crates, free skip', () => {
  let s = withPress(2); s.lines[0].slots.assembler = 2; s.counters.crates = 12; s.coins = 110;
  s = E.buyMilestone(s, 'workshop').state;
  assert.ok(s.commission);
  const need = s.commission.need;
  const value = need.reduce((n, [, t]) => n + C.partValue(t), 0);
  assert.ok(s.commission.reward >= value * 1.1 && s.commission.reward <= value * 1.25, 'reward 10–25% over part value');
  assert.equal(E.deliverCommission(s).reason, 'parts');
  const free = E.freeCells(s);
  need.forEach(([fam, tier], i) => put(s, free[i], fam, tier));
  const coins = s.coins;
  const r = E.deliverCommission(s);
  assert.ok(r.ok);
  assert.equal(r.state.coins, coins + s.commission.reward);
  assert.equal(r.state.commission, null);
  for (const [fam, tier] of need) assert.equal(E.countParts(r.state, fam, tier), E.countParts(s, fam, tier) - need.filter(n => n[0] === fam && n[1] === tier).length);
  // no new one until 10 more crates ship
  let t = r.state;
  t = run(t, 5000).state;
  assert.equal(t.commission, null);
  t = run(t, 60000).state;
  assert.ok(t.commission, 'next commission after 10 crates');
  const sk = E.skipCommission(t);
  assert.ok(sk.ok && sk.state.commission && sk.state.coins === t.coins);
  assert.ok(E.validateState(structuredClone(sk.state)));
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
