import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v5/core.mjs';

const fresh = () => C.createState();
const cell = (r, c) => r * C.COLS + c;

test('opening board: generators, boxes, and both first orders one merge away', () => {
  const s = fresh();
  assert.equal(s.cells.length, 63);
  assert.ok(C.validate(JSON.stringify(s)));
  for (const o of s.orders) assert.equal(C.orderCells(s, o), null, 'no order is pre-filled');
  const r = C.drop(s, cell(0, 5), cell(1, 5)); // two Hex Nuts
  assert.ok(r.ok); assert.deepEqual(r.state.cells[cell(1, 5)], { k: 'item', c: 'gear', t: 2 });
  assert.ok(C.orderCells(r.state, r.state.orders[0]), 'truck order now ready');
  const v = C.drop(s, cell(1, 1), cell(1, 2));
  assert.ok(C.orderCells(v.state, v.state.orders[1]), 'van order ready after one merge');
});

test('merge reveals adjacent mystery boxes and reports discoveries once', () => {
  const s = fresh();
  const r = C.drop(s, cell(0, 5), cell(1, 5));
  const rev = r.events.filter(e => e.type === 'revealed');
  assert.ok(rev.length >= 1, 'box at (1,4) opens');
  assert.equal(r.state.cells[cell(1, 4)].k, 'item');
  assert.ok(r.events.some(e => e.type === 'discovered' && e.c === 'gear' && e.t === 2));
});

test('move, swap, refuse boxes and max tier', () => {
  let s = fresh();
  assert.equal(C.drop(s, cell(0, 0), cell(0, 2)).events[0].type, 'moved');
  assert.equal(C.drop(s, cell(0, 0), cell(0, 5)).events[0].type, 'swapped');
  assert.equal(C.drop(s, cell(0, 0), cell(0, 3)).reason, 'boxed');
  s.cells[0] = { k: 'item', c: 'gear', t: 7 }; s.cells[1] = { k: 'item', c: 'gear', t: 7 };
  assert.equal(C.drop(s, 0, 1).reason, 'max');
});

test('generator spawns into nearest empty cell; full board refuses', () => {
  const s = fresh(); const g = cell(3, 2);
  const r = C.spawn(s, g); assert.ok(r.ok);
  assert.equal(r.state.cells[r.events[0].to].c, 'gear');
  const full = structuredClone(s); full.cells = full.cells.map(x => x ?? { k: 'item', c: 'crate', t: 1 });
  assert.equal(C.spawn(full, g).reason, 'full');
});

test('deliver pays, levels up, adds the charger and refills the slot', () => {
  let s = fresh();
  s = C.drop(s, cell(0, 5), cell(1, 5)).state;
  s = C.drop(s, cell(1, 1), cell(1, 2)).state;
  let r = C.deliver(s, s.orders[0].id); assert.ok(r.ok); s = r.state;
  assert.equal(s.coins, 6);
  r = C.deliver(s, s.orders.find(o => o.slot === 'van').id); s = r.state;
  assert.equal(s.level, 2); assert.ok(r.events.some(e => e.type === 'levelUp'));
  assert.ok(s.cells.some(x => x?.k === 'gen' && x.g === 'charger'));
  assert.equal(s.orders.length, 2);
  assert.ok(C.validate(JSON.stringify(s)));
});

test('a long random session never corrupts the board', () => {
  let s = fresh(); let seed = 7; const r = n => ((seed = (seed * 16807) % 2147483647) % n);
  for (let i = 0; i < 4000; i++) {
    const k = r(10);
    const x = k < 6 ? C.drop(s, r(63), r(63)) : k < 8 ? C.spawn(s, s.cells.findIndex(c => c?.k === 'gen')) : k < 9 ? C.deliver(s, s.orders[r(s.orders.length)].id) : C.recycle(s, r(63));
    if (x.ok) s = x.state;
    const p = C.hintPair(s); if (p && r(2)) s = C.drop(s, p[0], p[1]).state;
  }
  assert.ok(C.validate(JSON.stringify(s)));
  assert.ok(s.stats.merges > 100 && s.stats.delivered > 5, JSON.stringify(s.stats));
});
