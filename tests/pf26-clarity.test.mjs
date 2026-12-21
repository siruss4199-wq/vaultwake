// v0.26 comprehension prototypes (cx): a fewer systems, c the building site on the board, d both (+ visible links in the UI)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v5/core.mjs';

const item = (c, t) => ({ k: 'item', c, t });
const gen = s => s.cells.findIndex(x => x?.k === 'gen');

test('a save without cx plays the P1 game: sealed crates, the first truck, no site tile', () => {
  const s = C.createState({ seed: 3 });
  assert.equal(s.cx, undefined); assert.ok(s.cells.some(x => x?.k === 'box')); assert.equal(s.orders.length, 1); assert.equal(C.lotAt(s), -1);
  assert.equal(s.firstBot, 'early');
});

test('lean (a, d): no crates, no trucks before the Toy Workshop, machines never run dry, level-ups bring no crate', () => {
  for (const cx of ['a', 'd']) {
    let s = C.createState({ seed: 3, cx });
    assert.ok(C.lean(s)); assert.ok(!s.cells.some(x => x?.k === 'box')); assert.equal(s.orders.length, 0); assert.equal(s.firstBot, 'mid');
    const g = gen(s);
    for (let k = 0; k < 40; k++) { s.cells = s.cells.map((x, i) => (x?.k === 'item' ? null : x)); const r = C.spawn(s, g); assert.ok(r.ok, 'tap ' + k); s = r.state; }
    assert.ok(s.cells[g].n > 0, 'the machine still has pairs');
    assert.ok(!s.cells.some(x => x?.k === 'gift' || (x?.k === 'item' && x.g)), 'no gift crates, no golden parts');
    // a level-up puts a part toward the building on the board (no crate)
    for (const [c, t] of C.nextProject(s).needs) { const at = s.cells.findIndex((x, i) => !x && i > 10); s.cells[at] = item(c, t); }
    s.xp = C.LEVEL_XP[s.level] - 1;
    const r = C.build(s); assert.ok(r.ok); assert.ok(r.events.some(e => e.type === 'levelUp'), 'levels up');
    assert.ok(!r.events.some(e => e.type === 'gift')); const lp = r.events.find(e => e.type === 'levelPart'); assert.ok(lp, 'a level part');
    assert.deepEqual(r.state.cells[lp.at], item(lp.c, lp.t)); assert.ok(C.planWants(r.state).some(n => n.c === lp.c && n.t > lp.t), 'it is on the way to a part the next building needs');
  }
});

test('lean: the Toy Workshop opens the shop: two trucks arrive with it', () => {
  let s = C.createState({ seed: 3, cx: 'a' });
  for (const [c, t] of C.nextProject(s).needs) { const at = s.cells.findIndex((x, i) => !x && i > 10); s.cells[at] = item(c, t); }
  const r = C.build(s); assert.ok(r.ok); assert.ok(r.state.built.includes('toyshop'));
  assert.deepEqual(r.state.orders.map(o => o.slot), ['truck', 'van']);
  assert.ok(!r.state.cells.some(x => x?.k === 'bench'), 'the Workbench comes with the Power Station');
});

test('site tile (c, d): placed at the top, takes only the parts the building needs, never moves, survives a reload', () => {
  for (const cx of ['c', 'd']) {
    let s = C.createState({ seed: 3, cx });
    const li = C.lotAt(s); assert.equal(li, C.LOT_AT);
    const [c0, t0] = C.nextProject(s).needs[0];
    s.cells[20] = item(c0, t0); s.cells[21] = item('power', 7);
    assert.equal(C.drop(s, 21, li).ok, false, 'a part it does not take bounces');
    assert.equal(C.drop(s, li, 22).ok, false, 'the tile cannot be dragged');
    const r = C.drop(s, 20, li); assert.ok(r.ok); assert.equal(r.state.cells[20], null); assert.ok(r.state.site.done[0]);
    assert.equal(C.lotAt(r.state), li);
    const v = C.validate(JSON.stringify(r.state)); assert.equal(C.lotAt(v), li); assert.equal(v.cx, cx);
    // finishing the building keeps the tile for the next one
    s = r.state; C.contract(s).forEach((n, k) => { if (!n.done) { const at = s.cells.findIndex((x, i) => !x && i > 10); s.cells[at] = item(n.c, n.t); } });
    const b = C.build(s); assert.ok(b.ok); assert.ok(b.state.built.includes(C.PROJECTS[0].id)); assert.equal(C.lotAt(b.state), li);
  }
});

test('an unknown cx in a save is dropped (the save plays as P1)', () => {
  const s = C.createState({ seed: 3 }); s.cx = 'zz';
  const v = C.validate(JSON.stringify(s)); assert.equal(v.cx, undefined);
});
