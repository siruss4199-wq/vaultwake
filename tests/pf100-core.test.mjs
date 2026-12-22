// Pocket Foundry 1.0 rules: parts build, coins upgrade; the district; imports; nobody gets stuck.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v5/core.mjs';
import * as K from '../v5/coach.mjs';
import * as G from '../v5/guide.mjs';
import * as T from '../v5/task.mjs';

const fresh = (seed = 7) => C.createState({ seed, cx: 'r' });
const step = (s, a) => a.k === 'build' ? C.build(s) : a.k === 'merge' ? C.drop(s, ...a.pair) : ['press', 'bench', 'invest'].includes(a.k) ? C.drop(s, a.from, a.at) : a.k === 'open' ? C.open(s, a.at) : a.k === 'sell' ? C.deliver(s, s.orders.find(o => o.slot === a.slot).id) : a.k === 'make' ? C.spawn(s, a.at) : null;
const bin = s => { const w = new Set(C.wanted(s).map(n => n.c + n.t)); let b = -1; s.cells.forEach((x, i) => { if (x?.k === 'item' && (b < 0 || (!w.has(x.c + x.t) && x.t < s.cells[b].t))) b = i; }); return C.recycle(s, b); };
function play(s, until, max = 6000, spend = true) {
  for (let n = 0; n < max && !until(s); n++) {
    const u = spend && n % 9 === 0 && C.upgradeOffer(s);
    if (u) { const r = u.kind === 'robot' ? C.upgradeRobot(s, u.id) : C.upgradeBuilding(s, u.id, n % 2 ? 'a' : 'b'); if (r.ok) s = r.state; }
    const a = C.nextAction(s), r = a ? step(s, a) : bin(s); assert.ok(r?.ok, `${JSON.stringify(a)} failed: ${r?.reason}`); s = r.state;
    const k = C.tick(s, 2.5); if (k.ok) s = k.state;
  }
  assert.ok(until(s), 'goal reached'); return s;
}
const atRocket = play(fresh(), s => s.built.includes('rocket'));
const rich = (id, lv, spec) => { const s = structuredClone(atRocket); s.coins = 50000; s.up = id ? { [id]: lv } : {}; s.spec = spec ? { [id]: spec } : {}; return s; };

test('machines never run dry and never cost coins', () => {
  let s = fresh(); const at = C.START_GEN, coins = s.coins;
  for (let n = 0; n < 12; n++) { const r = C.spawn(s, at); assert.ok(r.ok); s = r.state; s.cells = s.cells.map(x => (x?.k === 'item' ? null : x)); }
  assert.equal(s.coins, coins); assert.ok(!C.rescue(s, at));
});
test('machine levels: every 3rd tap at level 2 is a level higher', () => {
  let s = fresh(); s.cells[C.START_GEN].lv = 2; const tiers = [];
  for (let n = 0; n < 6; n++) { const r = C.spawn(s, C.START_GEN); s = r.state; tiers.push(r.events.find(e => e.type === 'spawned').t); }
  assert.deepEqual(tiers, [1, 1, 2, 1, 1, 2]);
});
test('building levels cost coins, level 3 asks for a choice, the choice can be changed', () => {
  let s = rich(), r = C.upgradeBuilding(s, 'toyshop'); assert.ok(r.ok); assert.equal(r.state.coins, 50000 - 90); s = r.state;
  assert.equal(C.upgradeBuilding(s, 'toyshop').reason, 'choose');
  s = C.upgradeBuilding(s, 'toyshop', 'b').state; assert.equal(C.specOf(s, 'toyshop'), 'b'); assert.equal(C.upgradeBuilding(s, 'toyshop', 'a').reason, 'maxed');
  s = C.changeSpec(s, 'toyshop').state; assert.equal(C.specOf(s, 'toyshop'), 'a');
  assert.equal(C.upgradeBuilding({ ...s, coins: 0 }, 'power').reason, 'coins'); assert.equal(C.upgradeBuilding(fresh(), 'power').reason, 'locked');
});
test('every upgrade does what its card says', () => {
  const rate = s => C.lineRate(s, C.LINE_IDS.find(c => C.workers(s, c).length)), base = rate(rich());
  assert.equal(+(rate(rich('machine', 2)) / base).toFixed(2), 1.25); assert.equal(+(rate(rich('machine', 3, 'a')) / base).toFixed(2), 1.75);
  assert.equal(+(rate(rich('power', 3, 'b')) / base).toFixed(2), 1.5);
  assert.equal(C.storeCap(rich('warehouse', 2)) - C.storeCap(rich()), 6);
  const g = { k: 'gen', g: 'toolbox', lv: 3, n: 6 }; assert.equal(C.genTier(rich('machine', 3, 'b'), g), 3); assert.equal(C.genTier(rich(), g), 2);
  assert.equal(C.tapBonus(rich('power', 2), g, 4), 1); assert.equal(C.tapBonus(rich('power', 3, 'a'), g, 2), 1); assert.equal(C.tapBonus(rich(), g, 4), 0);
  assert.equal(C.awayMax(rich('robot', 3, 'a')) - C.awayMax(rich()), 4 * 3600);
  assert.ok(C.jobReward(rich('rocket', 3, 'a')) === 2 * C.jobReward(rich()));
  const toyPay = (id, lv, sp) => { const s = rich(id, lv, sp); s.robots = []; s.orders = [{ id: 999, slot: 'truck', needs: [{ c: 'toy', t: 4 }], reward: 100, xp: 1 }]; s.cells[0] = { k: 'item', c: 'toy', t: 4 }; return C.deliver(s, 999).events.find(e => e.type === 'delivered').net; };
  assert.equal(toyPay(), 100); assert.equal(toyPay('toyshop', 2), 130); assert.equal(toyPay('toyshop', 3, 'a'), 180); assert.equal(toyPay('warehouse', 3, 'a'), 125);
});
test('robots level up to 5 and work faster', () => {
  let s = rich(); const id = s.robots[0].id, lv0 = s.robots[0].lv || 1;
  for (let l = lv0; l < 5; l++) { const r = C.upgradeRobot(s, id); assert.ok(r.ok); s = r.state; }
  assert.equal(C.upgradeRobot(s, id).reason, 'maxed'); assert.equal(s.robots[0].lv, 5);
});
test('the six robots are built once, then the Workbench leaves', () => {
  const s = play(fresh(11), s => s.robots.length === 6); assert.equal(C.bench(s), -1);
  const r = C.drop(s, s.cells.findIndex(x => x?.k === 'gen'), s.cells.findIndex(x => !x)); assert.equal(C.bench(r.state), -1);
});
test('the Rocket opens the district: three different jobs, then a landmark for parts and coins', () => {
  assert.equal(atRocket.dist.ch, 0); assert.equal(new Set(atRocket.dist.jobs.map(j => j.k)).size, 3);
  const s = play(structuredClone(atRocket), s => s.dist.marks.length >= 1); assert.deepEqual(s.dist.marks, ['clock']); assert.equal(s.dist.ch, 1);
});
test('jobs can be done in any order and keep what was delivered', () => {
  let s = structuredClone(atRocket); const set = s.dist.jobs.findIndex(j => j.k === 'set'), other = (set + 1) % 3;
  s = s.dist.cur === set ? s : C.pickJob(s, set).state; s.cells[s.cells.findIndex(x => x?.k === 'item' || !x)] = { k: 'item', c: s.dist.jobs[set].needs[0][0], t: s.dist.jobs[set].needs[0][1] };
  s = C.build(s).state; const got = C.jobGot(s, set); assert.ok(got >= 1);
  s = C.pickJob(s, other).state; assert.equal(C.jobGot(s, set), got); s = C.pickJob(s, set).state; assert.equal(C.contract(s).filter(n => n.done).length, got);
});
test('a freight train takes any part of its line by weight', () => {
  let s = structuredClone(atRocket); const k = s.dist.jobs.findIndex(j => j.k === 'freight'); if (s.dist.cur !== k) s = C.pickJob(s, k).state;
  const c = s.dist.jobs[k].c; s.cells = s.cells.map(x => (x?.k === 'item' ? null : x)); s.cells[0] = { k: 'item', c, t: 5 }; s.cells[1] = { k: 'item', c, t: 1 };
  const g0 = s.dist.jobs[k].got; const r = C.build(s); assert.ok(r.ok); assert.equal(r.state.dist.jobs[k].got - g0, 16); assert.ok(r.state.cells[1], 'small parts stay unless dragged');
  assert.ok(C.loadFreight(r.state, [1]).ok);
});
test('after the six landmarks seasons go on, with other mixes of jobs', () => {
  let s = structuredClone(atRocket); s.coins = 1e6; s = play(s, s => s.dist.seasons >= 2, 9000);
  assert.equal(s.dist.marks.length, 6); assert.equal(C.nextProject(s).dist, 1); assert.ok(s.miles.district);
});
test('storage never blocks a robot that is needed', () => {
  let s = structuredClone(atRocket); const c = 'gear', cap = C.storeCap(s); s.robots[0].job = c; s.store = { gear1: cap };
  s.cells = s.cells.map(x => (x?.k === 'item' ? null : x)); s.orders = [{ id: 1, slot: 'truck', needs: [{ c, t: 5 }], reward: 5, xp: 1 }];
  s = C.tick(s, 120).state; assert.ok(s.stats.surplus > 0); assert.notEqual(s.lines[c].wait, 'full');
});
test('random play for a long time: valid saves, no crash, always a move', () => {
  for (const seed of [1, 2, 3]) {
    let s = fresh(seed), x = seed * 7919; const R = n => (x = (x * 48271) % 2147483647) % n;
    for (let n = 0; n < 2500; n++) {
      const q = R(12); let r;
      if (q < 6) { const a = C.nextAction(s); r = a ? step(s, a) : bin(s); } else if (q < 8) r = C.drop(s, R(63), R(63)); else if (q === 8) { const o = s.orders[R(s.orders.length || 1)]; r = o && (C.deliver(s, o.id).ok ? C.deliver(s, o.id) : C.swapOrder(s, o.id)); }
      else if (q === 9) { const u = C.upgradeList(s)[0]; r = u && (u.kind === 'robot' ? C.upgradeRobot(s, u.id) : C.upgradeBuilding(s, u.id, R(2) ? 'a' : 'b')); } else if (q === 10) r = s.dist ? C.pickJob(s, R(3)) : null; else r = C.tick(s, R(400));
      if (r?.ok) s = r.state;
      assert.ok(Number.isFinite(s.coins) && s.coins >= 0); assert.equal(s.cells.length, 63); assert.equal(s.choice, null);
      if (n % 250 === 0) { const back = C.validate(JSON.stringify(s)); assert.ok(back); assert.equal(back.coins, s.coins); G.decide(s, {}); T.objectives(s); K.pick(s, {}); s = back; }
      assert.ok(s.cells.some(x => !x) || C.nextAction(s) || s.cells.some(x => x?.k === 'item'), 'something can always be done');
    }
  }
});
test('older saves become 1.0 factories: line speeds paid back, nothing lost', () => {
  let s = C.createState({ seed: 5, cx: 'b' });
  for (let n = 0; n < 1400 && !s.built.includes('machine'); n++) { const a = C.nextAction(s); const r = a.k === 'refill' || a.k === 'rescue' ? C.refill(s, a.at) : a.k === 'haul' ? C.haul(s) : step(s, a); if (r?.ok) s = r.state; const k = C.tick(s, 2.5); if (k.ok) s = k.state; }
  s.lines.gear.lv = 3; s.coins = 100; s.cells[62] = { k: 'box', c: 'gear', t: 4, hp: 2 };
  const v = C.toV1(C.validate(JSON.stringify(s))); assert.ok(C.v1(v)); assert.ok(v.coins >= 100 + 90 + 240); assert.deepEqual(v.built, s.built); assert.equal(v.robots.length, s.robots.length); assert.equal(v.cells[62].hp, undefined);
  assert.ok(C.validate(JSON.stringify(v))); play(v, x => x.built.includes('rocket'));
  const old = C.createState({ seed: 9 }); old.built = C.PROJECTS.map(p => p.id); old.launches = 7; const o = C.toV1(C.validate(JSON.stringify(old))); assert.equal(o.dist.ch, 0); play(o, x => x.dist.jobs.some(j => j.ok) || x.dist.ch > 0);
});
test('damaged district data is repaired, not lost', () => {
  const s = structuredClone(atRocket); s.dist = { ch: 'x' }; const v = C.validate(JSON.stringify(s)); assert.ok(v); assert.equal(v.dist.jobs.length, 3); assert.equal(v.coins, s.coins);
});
