// v0.16 task guidance: objectives, recipes, the next step, the over-merge guard, first tasks.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v5/core.mjs';
import * as T from '../v5/task.mjs';

const run = (s, st) => {
  if (['merge', 'room', 'press', 'bench', 'fuel'].includes(st.k)) return C.drop(s, st.from, st.at);
  if (st.k === 'make') return C.spawn(s, st.at);
  if (st.k === 'open') return C.open(s, st.at);
  if (st.k === 'rescue' || st.k === 'refill') return C.refill(s, st.at);
  if (st.k === 'site') return C.build(s);
  if (st.k === 'truck') return C.deliver(s, s.orders.find(o => o.slot === st.slot).id);
  if (st.k === 'bin') return C.recycle(s, st.from);
  if (st.k === 'take') return C.takeOut(s, st.key);
  if (st.k === 'benchStore') return C.benchFromStore(s);
  return { ok: false, reason: st.k };
};
// follow the guidance for one objective; every step must be a legal move
function finish(s, key, max = 300) {
  for (let i = 0; i < max; i++) {
    const st = T.nextStep(s, key);
    if (st.k === 'done') return { s, steps: i };
    const r = run(s, st);
    assert.ok(r.ok, `step ${st.k} failed (${r.reason}): ${T.stepText(s, st)}`);
    assert.ok(T.stepText(s, st).length < 48, 'a step is one short line');
    s = r.state;
  }
  assert.fail('objective not finished: ' + key);
}

test('objectives: the building first, then the robot, then the trucks; status per part', () => {
  const s = C.createState({ seed: 21 });
  const os = T.objectives(s);
  assert.equal(os[0].kind, 'site'); assert.equal(os[0].name, 'Toy Workshop');
  assert.deepEqual(T.status(s, os[0]), ['missing', 'missing']);
  const st = T.nextStep(s, os[0].key);
  assert.equal(st.k, 'merge'); assert.equal(T.stepText(s, st), 'Merge two Planks');
  const r = C.drop(s, st.from, st.at);
  assert.deepEqual(T.status(r.state, T.objective(r.state, os[0].key)), ['ready', 'missing']);
  const b = C.build(r.state).state;
  assert.deepEqual(T.status(b, T.objective(b, os[0].key)), ['done', 'missing']);
});

test('recipes: the producer and every level to the goal; toys show the press recipe and input levels', () => {
  const s = C.createState({ seed: 21 });
  const r = T.recipe(s, 'gear', 3);
  assert.equal(r.kind, 'chain'); assert.equal(r.gen, 'gen-toolbox');
  assert.deepEqual(r.parts.map(p => p.t), [1, 2, 3]); assert.ok(r.parts[2].target); assert.equal(r.parts[0].n, 2);
  const toy = T.recipe(s, 'toy', 3);
  assert.equal(toy.locked, 'Toy Workshop', 'no press yet');
  const w = finish(finish(s, T.siteKey(s)).s, 'bench:0').s;
  const toy2 = T.recipe(w, 'toy', 3);
  assert.equal(toy2.kind, 'press'); assert.equal(toy2.inTier, 3); assert.deepEqual(toy2.inputs.map(i => i.c + i.t), ['gear3', 'crate3']);
  const pw = T.recipe({ ...w, powered: true }, 'toy', 3);
  assert.equal(pw.inTier, 2, 'a powered press makes a toy one level above its parts');
  const power = T.recipe(w, 'power', 3);
  assert.equal(power.locked, 'Power Station');
});

test('following the guidance finishes every building to the Rocket Tower, with only legal moves', () => {
  for (const seed of [21, 4, 77, 1234]) {
    let s = C.createState({ seed }), steps = 0;
    while (!s.built.includes('rocket')) {
      const key = T.firstTask(s)?.key || T.siteKey(s);
      const f = finish(s, key, 400); s = f.s; steps += f.steps;
    }
    assert.equal(s.built.length, 6, 'seed ' + seed);
    assert.ok(steps < 700, `seed ${seed}: ${steps} steps`); // v0.25: three Rocket stages by hand (no robot lines in this walk)
  }
});

test('the first three tasks: building, robot, truck from start to finish, once each, skipped when done', () => {
  let s = C.createState({ seed: 21 });
  assert.equal(T.firstTask(s).id, 'task-site');
  s = finish(s, T.firstTask(s).key).s;
  assert.equal(T.firstTask(s).id, 'task-bench');
  s = finish(s, T.firstTask(s).key).s;
  assert.equal(s.robots.length, 1);
  const t = T.firstTask(s); assert.equal(t.id, 'task-truck');
  // the first truck task picks an order that still needs making, so it is taught whole
  const o = T.objective(s, t.key); assert.ok(T.status(s, o).some(x => x === 'missing'), 'the first order still needs a part made');
  const kinds = []; let k = t.key;
  for (let i = 0; i < 40; i++) { const st = T.nextStep(s, k); if (st.k === 'done') break; kinds.push(st.k); s = run(s, st).state; }
  assert.ok(kinds.includes('truck') && kinds.length > 1, kinds.join(','));
  assert.equal(s.stats.delivered, 1);
  assert.equal(T.firstTask(s), null);
  // tutorials off: no task starts by itself
  const off = C.createState({ seed: 21 }); off.tut.off = true; assert.equal(T.firstTask(off), null);
  // done out of order: a player who already sold something never gets the truck task
  const early = C.createState({ seed: 21 }); early.stats.delivered = 1; early.built = ['toyshop']; early.robots = [{ id: 'pup' }];
  T.firstTask(early); assert.ok(early.tut.done['task-truck']);
});

test('out of order: the guidance picks up from wherever the player is', () => {
  let s = C.createState({ seed: 21 });
  const key = T.siteKey(s);
  // the player makes a Bolt on their own first (the Brass Gear's chain), before the Plank Bundle
  const nuts = s.cells.map((x, i) => (x?.k === 'item' && x.c === 'gear' && x.t === 1 ? i : -1)).filter(i => i >= 0);
  s = C.drop(s, nuts[0], nuts[1]).state;
  let st = T.nextStep(s, key);
  assert.equal(st.k, 'merge'); assert.equal(st.c, 'crate', 'still the first missing part');
  st = T.nextStep(s, key, 1);
  assert.notEqual(st.c, 'crate', 'asked about the Brass Gear: its chain first');
  // a truck task whose order is swapped away simply ends
  const o = s.orders[0], gone = { ...s, orders: [] };
  assert.equal(T.nextStep(gone, 'order:' + o.id).k, 'done');
});

test('a truck task never spends a part the building is holding', () => {
  let s = C.createState({ seed: 21 });
  s = finish(s, T.siteKey(s)).s; // Workshop built
  // put a Brass Gear on the board: the Power Station needs one; an order for a Brass Gear must not take it
  s.cells[0] = { k: 'item', c: 'gear', t: 3 };
  s.orders = [{ id: 99, slot: 'truck', needs: [{ c: 'gear', t: 3 }], reward: 20, xp: 3 }];
  const st = T.nextStep(s, 'order:99');
  assert.equal(st.k, 'truck', 'the order is complete on the board: the sale is offered');
  // but making toward the order never merges the building's parts away
  s.orders = [{ id: 98, slot: 'truck', needs: [{ c: 'gear', t: 4 }], reward: 30, xp: 3 }];
  s.cells[1] = { k: 'item', c: 'gear', t: 3 };
  const st2 = T.nextStep(s, 'order:98');
  assert.ok(!(st2.k === 'merge' && (st2.from === 0 || st2.at === 0) && st2.t === 3) || T.alloc(s, T.objective(s, T.siteKey(s))).every(i => i !== 0), 'the site part stays put');
});

test('over-merge guard: warns before merging away a needed part into one nothing needs', () => {
  const s = C.createState({ seed: 21 });
  s.cells.fill(null);
  s.cells[0] = { k: 'item', c: 'crate', t: 2 }; s.cells[1] = { k: 'item', c: 'crate', t: 2 };
  s.orders = [];
  const w = T.overMerge(s, 0, 1);
  assert.ok(w, 'two Plank Bundles, the site needs one, nothing needs a Crate');
  assert.equal(w.for, 'the Toy Workshop');
  s.cells[2] = { k: 'item', c: 'crate', t: 2 };
  assert.equal(T.overMerge(s, 0, 1), null, 'one spare left after the merge');
  s.cells[2] = null; s.orders = [{ id: 5, slot: 'van', needs: [{ c: 'crate', t: 3 }], reward: 12 }];
  assert.equal(T.overMerge(s, 0, 1), null, 'the bigger part is wanted too: a good merge');
  s.cells[0] = { k: 'item', c: 'gear', t: 1 }; s.cells[1] = { k: 'item', c: 'gear', t: 1 };
  assert.equal(T.overMerge(s, 0, 1), null, 'nothing needs a Hex Nut: no warning');
});

test('forWhat: a tapped part says what it is on its way to', () => {
  const s = C.createState({ seed: 21 });
  const nut = s.cells.findIndex(x => x?.k === 'item' && x.c === 'gear');
  const f = T.forWhat(s, s.cells[nut]);
  assert.equal(f.o.name, 'Toy Workshop'); assert.equal(f.n.t, 3); assert.equal(f.exact, false);
  const plank = s.cells.findIndex(x => x?.k === 'item' && x.c === 'crate');
  assert.equal(T.forWhat(s, { k: 'item', c: 'crate', t: 2 }).exact, true);
  assert.equal(T.forWhat(s, s.cells[plank]).n.c, 'crate');
});

test('a full board: the step makes room first', () => {
  let s = C.createState({ seed: 21 });
  s = finish(s, T.siteKey(s)).s;
  // fill every empty cell with a different spare part
  const spares = [['toy', 1], ['power', 1]];
  s.cells = s.cells.map((x, i) => x || { k: 'item', c: spares[i % 2][0], t: 1 + (i % 2) });
  const st = T.nextStep(s, T.benchKey(s));
  assert.ok(['room', 'bin', 'merge', 'press', 'bench', 'open'].includes(st.k), st.k);
  assert.ok(run(s, st).ok);
});
