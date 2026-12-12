import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v5/core.mjs';
import { simulate } from '../tools/pf5-pacing.mjs';

const fresh = () => C.createState();
const cell = (r, c) => r * C.COLS + c;
const item = (c, t) => ({ k: 'item', c, t });
const withBuilt = (ids, coins = 0) => { let s = fresh(); s.coins = 1e6; for (const id of ids) s = C.build(s).state; s.coins = coins; return s; };

test('opening board: producers, boxes, and both first orders one merge away', () => {
  const s = fresh();
  assert.equal(s.cells.length, 63);
  assert.ok(C.validate(JSON.stringify(s)));
  for (const o of s.orders) assert.equal(C.orderCells(s, o), null, 'no order is pre-filled');
  const r = C.drop(s, cell(0, 5), cell(1, 5)); // two Hex Nuts
  assert.ok(r.ok); assert.deepEqual(r.state.cells[cell(1, 5)], item('gear', 2));
  assert.ok(C.orderCells(r.state, r.state.orders[0]), 'truck order now ready');
  const v = C.drop(s, cell(1, 1), cell(1, 2));
  assert.ok(C.orderCells(v.state, v.state.orders[1]), 'van order ready after one merge');
});

test('merge reveals adjacent mystery boxes; a discovery pays once', () => {
  const s = fresh();
  const r = C.drop(s, cell(0, 5), cell(1, 5));
  assert.ok(r.events.some(e => e.type === 'revealed'), 'box at (1,4) opens');
  assert.equal(r.state.cells[cell(1, 4)].k, 'item');
  const d = r.events.find(e => e.type === 'discovered' && e.c === 'gear' && e.t === 2);
  assert.ok(d); assert.equal(d.coins, 2); assert.equal(r.state.coins, 2);
  const again = C.drop(r.state, cell(5, 1), cell(5, 5));
  assert.ok(!again.events.some(e => e.type === 'discovered' && e.c === 'gear' && e.t === 2), 'only the first Bolt is a discovery');
});

test('move, swap, refuse boxes and max tier; producers can be moved', () => {
  let s = fresh();
  assert.equal(C.drop(s, cell(0, 0), cell(0, 2)).events[0].type, 'moved');
  assert.equal(C.drop(s, cell(0, 0), cell(0, 5)).events[0].type, 'swapped');
  assert.equal(C.drop(s, cell(0, 0), cell(0, 3)).reason, 'boxed');
  assert.equal(C.drop(s, cell(3, 2), cell(2, 2)).events[0].type, 'moved');
  s.cells[0] = item('gear', 7); s.cells[1] = item('gear', 7);
  assert.equal(C.drop(s, 0, 1).reason, 'max');
});

test('producer spawns into the nearest empty cell; a full board refuses', () => {
  const s = fresh(); const g = cell(3, 2);
  const r = C.spawn(s, g); assert.ok(r.ok);
  assert.equal(r.state.cells[r.events[0].to].c, 'gear');
  const full = structuredClone(s); full.cells = full.cells.map(x => x ?? item('crate', 1));
  assert.equal(C.spawn(full, g).reason, 'full');
});

test('delivery pays, levels up, drops a gift crate that opens on tap', () => {
  let s = fresh();
  s = C.drop(s, cell(0, 5), cell(1, 5)).state;
  s = C.drop(s, cell(1, 1), cell(1, 2)).state;
  const c0 = s.coins;
  let r = C.deliver(s, s.orders[0].id); assert.ok(r.ok); s = r.state;
  assert.equal(s.coins, c0 + 6);
  r = C.deliver(s, s.orders.find(o => o.slot === 'van').id); s = r.state;
  assert.equal(s.level, 2);
  const g = r.events.find(e => e.type === 'gift'); assert.ok(g, 'level-up gift');
  assert.equal(s.cells[g.at].k, 'gift');
  assert.equal(C.drop(s, cell(0, 0), g.at).reason, 'boxed', 'gifts are sealed until tapped');
  const o = C.open(s, g.at); assert.ok(o.ok); assert.equal(o.state.cells[g.at].k, 'item');
  assert.equal(s.orders.length, 2);
  assert.ok(C.validate(JSON.stringify(o.state)));
});

test('building costs coins, goes in order, and the Toy Workshop places the press', () => {
  const s = fresh();
  assert.equal(C.nextProject(s).id, 'toyshop');
  assert.equal(C.build(s).reason, 'coins');
  s.coins = C.PROJECTS[0].cost + 5;
  const r = C.build(s); assert.ok(r.ok);
  assert.equal(r.state.coins, 5); assert.deepEqual(r.state.built, ['toyshop']);
  const p = r.events.find(e => e.type === 'placed'); assert.equal(r.state.cells[p.at].k, 'mach');
  assert.equal(C.nextProject(r.state).id, 'power');
  const full = structuredClone(fresh()); full.coins = 999; full.cells = full.cells.map(x => x ?? item('crate', 1));
  assert.equal(C.build(full).reason, 'full');
});

test('Toy Press: one metal part + one wood part make a toy; the first toy order is one press away', () => {
  let s = withBuilt(['toyshop']); const p = C.press(s);
  s.cells[0] = item('gear', 3); s.cells[1] = item('crate', 2); s.cells[2] = item('power', 2); s.cells[3] = item('gear', 1);
  assert.equal(C.drop(s, 2, p).reason, 'wrong', 'power parts do not fit');
  let r = C.drop(s, 0, p); assert.ok(r.ok); assert.equal(r.events[0].type, 'fed'); s = r.state;
  assert.equal(s.cells[p].load.gear, 3);
  assert.equal(C.drop(s, 3, p).reason, 'loaded', 'one metal slot');
  r = C.drop(s, 1, p); s = r.state;
  const out = r.events.find(e => e.type === 'pressed'); assert.ok(out);
  assert.deepEqual(s.cells[out.to], item('toy', 2), 'toy tier = the lower input tier');
  assert.deepEqual(s.cells[p].load, { gear: 0, crate: 0 });
  // the next order after the workshop asks for Toy Blocks
  let t = withBuilt(['toyshop']); t.cells[0] = item('gear', 2); t.cells[1] = item('gear', 2);
  t = C.drop(t, 0, 1).state; t.cells[cell(0, 5)] = item('gear', 2);
  const o = t.orders.find(x => C.orderCells(t, x));
  if (o) { const d = C.deliver(t, o.id).state; assert.ok(d.orders.some(x => x.needs.some(n => n.c === 'toy' && n.t === 1))); }
});

test('Power Station: charger + power boxes, powered press, power orders, no Toy Blocks orders', () => {
  const s = withBuilt(['toyshop', 'power']);
  assert.ok(s.cells.some(x => x?.k === 'gen' && x.g === 'charger'));
  assert.equal(s.cells.filter(x => x?.k === 'box' && x.c === 'power').length >= 2, true);
  assert.ok(s.powered); assert.ok(s.orders.some(o => o.needs.some(n => n.c === 'power')));
  let t = structuredClone(s); const p = C.press(t); t.cells[0] = item('gear', 1); t.cells[1] = item('crate', 1);
  t = C.drop(C.drop(t, 0, p).state, 1, p).state;
  assert.ok(t.cells.some(x => x?.k === 'item' && x.c === 'toy' && x.t === 2), 'powered press: +1 tier');
  for (let k = 0; k < 200; k++) { const o = C.nextOrder(t, 'truck'); assert.ok(!o.needs.some(n => n.c === 'toy' && n.t === 1)); }
});

test('Robot Line: a fresh starter part merges itself into a match, never toys', () => {
  let s = withBuilt(['toyshop', 'power', 'robot']);
  s.cells = s.cells.map(x => (x?.k === 'item' ? null : x));
  const g = s.cells.findIndex(x => x?.k === 'gen' && x.g === 'toolbox');
  s.cells[0] = item('gear', 1); s.cells[1] = item('toy', 1);
  let seen = 0;
  for (let k = 0; k < 20; k++) {
    const r = C.spawn(s, g); s = r.state;
    if (r.events.some(e => e.type === 'merged' && e.robot)) seen++;
    for (const e of r.events) if (e.type === 'merged') assert.ok(e.t <= C.ROBOT_MAX && e.c !== 'toy');
  }
  assert.ok(seen > 0, 'robot merged at least once');
  assert.deepEqual(s.cells[1], item('toy', 1));
  assert.ok(s.stats.robot > 0);
});

test('Machine Shop upgrades producers; upgraded ones often skip tier 1', () => {
  let s = withBuilt(['toyshop', 'power', 'robot', 'machine']);
  s.robot = false; // count raw spawns
  const gens = s.cells.map((x, i) => (x?.k === 'gen' ? i : -1)).filter(i => i >= 0);
  assert.ok(gens.length >= 3 && gens.every(i => s.cells[i].lv === 2));
  const tiers = [];
  for (let k = 0; k < 60; k++) { const r = C.spawn(s, gens[0]); if (!r.ok) { s.cells = s.cells.map(x => (x?.k === 'item' ? null : x)); continue; } tiers.push(r.events[0].t); s = r.state; }
  assert.ok(tiers.filter(t => t >= 2).length > tiers.length * 0.3, tiers.join(''));
});

test('Warehouse: a third order, iron-bound crates need two nearby merges', () => {
  let s = withBuilt(['toyshop', 'power', 'robot', 'machine', 'warehouse']);
  assert.equal(s.orders.length, 3); assert.ok(s.orders.some(o => o.slot === 'pickup'));
  const irons = s.cells.map((x, i) => (x?.k === 'box' && x.hp === 2 ? i : -1)).filter(i => i >= 0); assert.equal(irons.length, 3);
  const iron = irons.find(i => C.neighbours(i).some(j => !s.cells[j] || s.cells[j].k === 'item'));
  const n = C.neighbours(iron).find(i => !s.cells[i] || s.cells[i].k === 'item');
  const far = C.N - 1 === iron ? 0 : s.cells.findIndex((x, i) => !x && !C.neighbours(iron).includes(i) && i !== iron);
  s.cells[n] = item('crate', 1); s.cells[far] = item('crate', 1);
  let r = C.drop(s, far, n); assert.ok(r.events.some(e => e.type === 'cracked' && e.at === iron));
  s = r.state; assert.equal(s.cells[iron].k, 'box'); assert.equal(s.cells[iron].hp, undefined);
  s.cells[far] = item('crate', 2);
  r = C.drop(s, far, n); assert.ok(r.events.some(e => e.type === 'revealed' && e.at === iron));
});

test('Rocket Tower finishes the factory: gifts land, nothing left to build', () => {
  const s = withBuilt(C.PROJECTS.map(p => p.id));
  assert.equal(C.nextProject(s), null); assert.equal(C.build(s).reason, 'done');
  assert.ok(s.cells.filter(x => x?.k === 'gift').length >= 1);
  assert.ok(C.validate(JSON.stringify(s)));
});

test('combo tip is small and capped', () => {
  const s = fresh();
  assert.equal(C.tip(s, 0).ok, false);
  assert.equal(C.tip(s, 9).state.coins, 3);
});

test('a long random session with every action never corrupts the board', () => {
  let s = fresh(); let seed = 7; const r = n => ((seed = (seed * 16807) % 2147483647) % n);
  for (let i = 0; i < 6000; i++) {
    const k = r(14);
    const gen = s.cells.map((x, j) => (x?.k === 'gen' ? j : -1)).filter(j => j >= 0);
    const x = k < 6 ? C.drop(s, r(63), r(63)) : k < 8 ? C.spawn(s, gen[r(gen.length)]) : k < 9 ? C.deliver(s, s.orders[r(s.orders.length)].id)
      : k < 10 ? C.recycle(s, r(63)) : k < 11 ? C.open(s, s.cells.findIndex(c => c?.k === 'gift')) : k < 12 ? (C.press(s) >= 0 ? C.drop(s, r(63), C.press(s)) : C.recycle(s, r(63)))
      : (s.coins += 30, C.build(s));
    if (x.ok) s = x.state;
    const p = C.hintPair(s); if (p && r(2)) s = C.drop(s, p[0], p[1]).state;
    assert.ok(s.orders.length === C.slotsFor(s).length, 'one order per vehicle');
  }
  assert.ok(C.validate(JSON.stringify(s)));
  assert.equal(s.built.length, C.PROJECTS.length);
  assert.ok(s.stats.merges > 100 && s.stats.delivered > 5 && s.stats.toys > 0, JSON.stringify(s.stats));
});

test('pacing model: the factory grows across the first 30 minutes without stalls', () => {
  const r = simulate({ minutes: 32 });
  assert.equal(r.stuck, 0, 'the bot never ran out of useful moves');
  assert.ok(r.builds.toyshop <= 2, `first building in the first two minutes (${r.builds.toyshop})`);
  assert.ok(r.builds.power <= 5, `power by five minutes (${r.builds.power})`);
  assert.ok(r.builds.robot <= 10, `automation by ten minutes (${r.builds.robot})`);
  assert.ok(r.builds.rocket && r.builds.rocket <= 31, `factory finished in about half an hour (${r.builds.rocket})`);
  assert.ok(r.builds.machine >= 9, 'not everything arrives at once');
  assert.ok(r.spawnStreak <= 12, `no long runs of tapping only (${r.spawnStreak})`);
});
