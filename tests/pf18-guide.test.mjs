// v0.18: one guide. Competing objectives, the owner's playtest screenshot, and a whole-game audit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import * as C from '../v5/core.mjs';
import * as K from '../v5/coach.mjs';
import * as T from '../v5/task.mjs';
import * as G from '../v5/guide.mjs';
const SC = createRequire(import.meta.url)('./fixtures/pf18-scenarios.cjs');
const load = name => C.validate(JSON.parse(JSON.stringify(SC[name](C))));
const says = (s, ctx) => { const d = G.decide(s, ctx); return d.by === 'lesson' ? 'lesson:' + d.lesson.id : d.by + ':' + (d.step?.k || ''); };

test('the playtest screenshot: Workshop ready, two trucks ready, an empty machine and coins: finish the Workshop, never refill', () => {
  const s = load('playtest');
  assert.ok(C.siteReady(s), 'the Toy Workshop can be finished');
  assert.equal(s.orders.filter(o => C.ready(s, o)).length, 2, 'two trucks are ready');
  assert.ok(s.coins >= C.refillCost(s, 31) && s.cells[31].n === 0, 'an empty machine and coins for it');
  // v0.17 picked the refill lesson here (the bug): the lesson list alone still would
  assert.equal(K.pick(s)?.id, 'refill');
  // v0.18: the guide asks for the building, and the refill lesson is held back
  const d = G.decide(s);
  assert.equal(d.by, 'build'); assert.equal(d.key, 'site:toyshop'); assert.equal(d.step.k, 'site');
  assert.match(T.stepText(s, d.step), /finish the Toy Workshop/);
  assert.notEqual(G.pickLesson(s)?.id, 'refill');
  assert.equal(G.agrees(s, K.card(s, 'refill')), false);
});

test('the refill lesson comes back once it is the plan\'s own next step (and only then)', () => {
  // after the Workshop: the plan needs metal, the Toolbox is empty, nothing on the board helps, coins in hand
  let s = load('playtest');
  s = C.build(s).state; K.settle(s);
  s.cells = s.cells.map(x => (x?.k === 'item' || x?.k === 'gift' || x?.k === 'tool' ? null : x));
  s.orders = []; s.coins = 60; s.tut.done = { ...s.tut.done, 'task-bench': 1, 'task-truck': 1, bench: 1, press: 1, upgrade: 1, plan: 1 };
  s.cells.forEach((x, i) => { if (x?.k === 'gen') { x.n = 0; x.h = 0; } });
  const plan = G.planStep(s);
  assert.equal(plan.k, 'refill', 'nothing free is left: the plan itself asks for a refill');
  const c = G.pickLesson(s);
  assert.equal(c?.id, 'refill'); assert.equal(c.focus.at, plan.at);
  // a part on the board that the plan can merge: the free step comes first, the refill waits
  const g = C.contract(s).find(n => !n.done && n.c !== 'toy' && n.c !== 'power' && n.t > 1);
  if (g) {
    const t = s.cells.map((x, i) => (!x ? i : -1)).filter(i => i >= 0);
    s.cells[t[0]] = { k: 'item', c: g.c, t: g.t - 1 }; s.cells[t[1]] = { k: 'item', c: g.c, t: g.t - 1 };
    assert.notEqual(G.planStep(s).k, 'refill'); assert.notEqual(G.pickLesson(s)?.id, 'refill');
  }
});

test('a task the player chose comes first, even over a ready building; the building waits on the chip', () => {
  const s = load('playtest');
  const van = T.orderKey(s, 'van');
  const d = G.decide(s, { task: { key: van, explicit: true } });
  assert.equal(d.by, 'task'); assert.equal(d.key, van); assert.equal(d.step.k, 'truck');
  // a walk-through the guide started itself does not hold the building back
  assert.equal(G.decide(s, { task: { key: van, explicit: false } }).by, 'build');
});

test('a robot part ready for the Workbench comes before lessons and hints (when no building is ready)', () => {
  const s = load('robotLine');
  assert.equal(G.decide(s).by, 'build', 'the building first');
  // take the building parts away: the Workbench part is next
  const bi = C.bench(s);
  if (bi >= 0) {
    const bp = C.blueprint(s), n = bp.needs[s.cells[bi].load.findIndex(x => !x)];
    const t = s.cells.map((x, i) => (!x ? i : -1)).filter(i => i >= 0);
    for (const [, i] of C.siteCells(s)) s.cells[i] = null;
    s.store = {};
    s.cells[t[0]] = { k: 'item', c: n.c, t: n.t };
    const d = G.decide(s);
    assert.equal(d.by, 'bench'); assert.equal(d.step.k, 'bench');
  }
});

test('never a sale of a part the plan counts on; never a machine upgrade with one', () => {
  const s = load('playtest');
  // a truck that wants the Twin Gears the Workshop needs
  s.orders = [{ id: 95, slot: 'truck', needs: [{ c: 'gear', t: 3 }], reward: 20, age: 0 }];
  s.tut.done.truck = 0; delete s.tut.done.truck;
  assert.ok(C.ready(s, s.orders[0]));
  const c = K.card(s, 'truck');
  if (c?.live) assert.equal(G.agrees(s, c), false, 'the truck lesson would sell a building part');
  // the first truck walk-through is not offered for such an order
  s.built = ['toyshop']; s.robots = [{ id: 'pup', g: 0 }]; s.tut.done = { ...s.tut.done, 'task-site': 1, 'task-bench': 1 };
  s.cells[11] = null; s.cells[20] = { k: 'item', c: 'toy', t: 2 }; // the next building (Power Station) needs gear3 too
  const k = T.FIRST.find(f => f.id === 'task-truck').key(s);
  if (C.contract(s).some(n => n.c === 'gear' && n.t === 3 && !n.done)) assert.equal(k, null);
  // the upgrade lesson: a part the plan needs is not dropped on a machine
  const u = K.card(s, 'upgrade');
  if (u?.live && u.focus.from >= 0 && T.forWhat(s, s.cells[u.focus.from])?.o.kind !== 'order' && T.forWhat(s, s.cells[u.focus.from])) assert.equal(G.agrees(s, u), false);
});

test('the over-merge guard knows metal and wood go into the press for a needed toy', () => {
  const s = C.createState({ seed: 3 });
  s.built = ['toyshop', 'power', 'robot']; s.powered = true;
  s.cells = s.cells.map(() => null);
  s.cells[30] = { k: 'mach', m: 'press', load: {} };
  s.cells[1] = { k: 'item', c: 'crate', t: 3 }; s.cells[2] = { k: 'item', c: 'crate', t: 3 };
  s.orders = [{ id: 96, slot: 'van', needs: [{ c: 'crate', t: 3 }], reward: 9, age: 0 }];
  // the Machine Shop needs a level 5 toy: powered, that is level 4 metal and wood; two level 3 crates make one
  assert.ok(C.contract(s).some(n => n.c === 'toy' && n.t === 5));
  assert.equal(T.overMerge(s, 1, 2), null, 'progress toward the toy: no warning');
});

test('a whole game (fresh board to post-rocket launches): no instruction conflicts with the plan', () => {
  const out = execFileSync(process.execPath, ['tools/pf18-audit.mjs', '40', '21'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const r = JSON.parse(out);
  assert.ok(r.reached[0].built >= 6, 'the run reaches the Rocket Tower'); assert.ok(r.reached[0].launches >= 1, 'and launches after it');
  assert.deepEqual(r.conflicts.v018, {}, 'v0.18: ' + JSON.stringify(r.examples.v018));
  assert.ok((r.conflicts.v017.readyBuild || 0) > 0, 'the same play under v0.17 rules did have the reported conflict');
  assert.ok(r.silentWithHandStep.every(x => x.n === 0), 'the guide never goes quiet while the plan has a step to take');
});
