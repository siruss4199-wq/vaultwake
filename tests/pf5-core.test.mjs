import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v5/core.mjs';
import { simulate } from '../tools/pf5-pacing.mjs';

// most tests start past the first sale (building is locked until then); `blank` is the true first second
const blank = o => C.createState(o);
const fresh = o => { const s = C.createState(o); s.stats.delivered = 1; return s; };
const cell = (r, c) => r * C.COLS + c;
const item = (c, t) => ({ k: 'item', c, t });
// each building takes two payments: the frame, then the finished building
const withBuilt = (ids, coins = 0) => { let s = fresh(); s.coins = 1e6; for (const id of ids) s = C.build(C.build(s).state).state; s.coins = coins; return s; };

test('opening: one producer, one truck, nothing else to figure out', () => {
  const s = blank();
  assert.equal(s.cells.length, 63); assert.ok(C.validate(JSON.stringify(s)));
  assert.deepEqual(s.cells.filter(Boolean), [{ k: 'gen', g: 'toolbox', lv: 1 }]); assert.equal(s.cells[C.START_GEN].g, 'toolbox');
  assert.deepEqual(C.slotsFor(s), ['truck']); assert.equal(s.orders.length, 1);
  assert.deepEqual(s.orders[0].needs, [{ c: 'gear', t: 2 }]); assert.equal(s.orders[0].reward, 12);
  assert.equal(s.coins, C.START_COINS); assert.equal(C.build(s).reason, 'sellFirst', 'expanding needs the first sale');
});

test('the first loop: buy a pair, merge it, sell it, see the profit', () => {
  let s = blank(); s.seed = 4;
  assert.equal(C.build(s).reason, 'sellFirst', 'nothing to build before the first sale');
  const r = C.spawn(s, C.START_GEN); assert.ok(r.ok); s = r.state;
  assert.equal(s.coins, C.START_COINS - C.PAIR_COST[1], 'the pair cost 6; discoveries pay nothing');
  const [a, b] = r.events.filter(e => e.type === 'spawned').map(e => e.to);
  assert.equal(s.cells[a].t, 1, 'the very first pair always needs its merge');
  assert.equal(s.cells[a].v, C.PAIR_COST[1] / 2, 'each part remembers what it cost');
  s = C.drop(s, a, b).state; assert.equal(s.cells[b].v, C.PAIR_COST[1], 'a merge adds up the cost');
  const d = C.deliver(s, s.orders[0].id); assert.ok(d.ok);
  const ev = d.events.find(e => e.type === 'delivered');
  assert.equal(ev.cost, 6); assert.equal(ev.profit, 6);
  assert.equal(d.state.coins, s.coins + 12);
  const f = C.build(d.state); assert.ok(f.ok, 'the first sale pays for the first frame');
  assert.ok(f.state.coins >= C.PAIR_COST[1], 'and still leaves a pair to buy');
});

test('move, swap, refuse boxes and max tier; producers can be moved', () => {
  let s = fresh(); s.cells[0] = item('gear', 1); s.cells[5] = item('crate', 1); s.cells[3] = { k: 'box', c: 'gear', t: 1 };
  assert.equal(C.drop(s, 0, 2).events[0].type, 'moved');
  assert.equal(C.drop(s, 0, 5).events[0].type, 'swapped');
  assert.equal(C.drop(s, 0, 3).reason, 'boxed');
  assert.equal(C.drop(s, C.START_GEN, C.START_GEN - C.COLS).events[0].type, 'moved');
  s.cells[0] = item('gear', 7); s.cells[1] = item('gear', 7);
  assert.equal(C.drop(s, 0, 1).reason, 'max');
});

test('producer spawns a matching pair into the nearest empty cells; a full board refuses', () => {
  const s = fresh(); const g = C.START_GEN;
  assert.equal(s.spawnMode, 'pair');
  const r = C.spawn(s, g); assert.ok(r.ok);
  const sp = r.events.filter(e => e.type === 'spawned'); assert.equal(sp.length, 2);
  assert.equal(r.state.cells[sp[0].to].c, 'gear'); assert.equal(sp[0].t, sp[1].t, 'a pair is mergeable at once');
  assert.ok(C.canMerge(r.state.cells[sp[0].to], r.state.cells[sp[1].to]));
  assert.equal(r.state.stats.taps, 1); assert.equal(r.state.stats.spawns, 2);
  const full = structuredClone(s); full.cells = full.cells.map(x => x ?? item('crate', 1));
  assert.equal(C.spawn(full, g).reason, 'full');
});

test('delivery pays, levels up, drops a gift crate that opens on tap', () => {
  let s = fresh(); s.cells[0] = item('gear', 2);
  let r = C.deliver(s, s.orders[0].id); assert.ok(r.ok); s = r.state;
  assert.equal(s.coins, C.START_COINS + 12); assert.equal(s.orders.length, 1, 'still one truck');
  s = C.build(s).state; assert.deepEqual(C.slotsFor(s), ['truck', 'van']);
  const van = s.orders.find(o => o.slot === 'van'); s.cells[1] = item('crate', 2);
  r = C.deliver(s, van.id); s = r.state;
  assert.equal(s.level, 2);
  const g = r.events.find(e => e.type === 'gift'); assert.ok(g, 'level-up gift');
  assert.equal(s.cells[g.at].k, 'gift');
  s.cells[2] = item('gear', 1); assert.equal(C.drop(s, 2, g.at).reason, 'boxed', 'gifts are sealed until tapped');
  const o = C.open(s, g.at); assert.ok(o.ok); assert.equal(o.state.cells[g.at].k, 'item');
  assert.equal(s.orders.length, 2);
  assert.ok(C.validate(JSON.stringify(o.state)));
});

test('Toy Workshop: the frame brings the Sawmill and the van, the workshop brings the press, a starter toy and a toy order', () => {
  const s = fresh();
  assert.equal(C.nextProject(s).id, 'toyshop');
  s.coins = 0; assert.equal(C.build(s).reason, 'coins');
  s.coins = C.PROJECTS[0].cost + 5;
  const f = C.build(s); assert.ok(f.ok);
  assert.ok(f.events.some(e => e.type === 'framed')); assert.ok(f.state.framed); assert.deepEqual(f.state.built, []);
  const saw = f.events.find(e => e.type === 'placed' && e.why === 'sawmill'); assert.equal(f.state.cells[saw.at].g, 'lumber');
  assert.ok(f.state.orders.some(o => o.slot === 'van' && o.needs[0].c === 'crate'), 'a wood order for the new producer');
  assert.equal(C.stepCost(s) + C.stepCost(f.state), C.PROJECTS[0].cost, 'the two steps add up to the price');
  const r = C.build(f.state); assert.ok(r.ok);
  assert.equal(r.state.coins, 5); assert.deepEqual(r.state.built, ['toyshop']); assert.equal(r.state.framed, false);
  const p = C.press(r.state); assert.ok(p >= 0);
  assert.ok(r.state.cells.some(x => x?.k === 'item' && x.c === 'gear' && x.t === 1) && r.state.cells.some(x => x?.k === 'item' && x.c === 'crate' && x.t === 1), 'a nut and a plank beside the press');
  assert.ok(r.state.orders.some(o => o.needs.some(n => n.c === 'toy' && n.t === 1)), 'a Toy Blocks order: one press away');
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
  // the toy that comes out remembers what its parts cost
  let t = withBuilt(['toyshop']); const tp = C.press(t); t.cells[0] = { ...item('gear', 1), v: 3 }; t.cells[1] = { ...item('crate', 1), v: 3 };
  const pr = C.drop(C.drop(t, 0, tp).state, 1, tp); const toy = pr.events.find(e => e.type === 'pressed'); assert.equal(pr.state.cells[toy.to].v, 6);
});

test('Power Station: charger with its first pair, powered press, power orders, no Toy Blocks orders', () => {
  const s = withBuilt(['toyshop', 'power']);
  assert.ok(s.cells.some(x => x?.k === 'gen' && x.g === 'charger'));
  assert.equal(s.cells.filter(x => x?.k === 'item' && x.c === 'power' && x.t === 1).length, 2, 'two Copper Spools: one merge from a Battery');
  assert.ok(!s.cells.some(x => x?.k === 'box'), 'no sealed boxes in the first minutes');
  assert.ok(s.powered); assert.ok(s.orders.some(o => o.needs.some(n => n.c === 'power')));
  let t = structuredClone(s); const p = C.press(t); t.cells[0] = item('gear', 1); t.cells[1] = item('crate', 1);
  t = C.drop(C.drop(t, 0, p).state, 1, p).state;
  assert.ok(t.cells.some(x => x?.k === 'item' && x.c === 'toy' && x.t === 2), 'powered press: +1 tier');
  for (let k = 0; k < 200; k++) { const o = C.nextOrder(t, 'truck'); assert.ok(!o.needs.some(n => n.c === 'toy' && n.t === 1)); }
});

test('Robot Line: a fresh starter part merges itself into a match, never toys', () => {
  let s = withBuilt(['toyshop', 'power', 'robot'], 1e5);
  s.cells = s.cells.map(x => (x?.k === 'item' ? null : x));
  const g = s.cells.findIndex(x => x?.k === 'gen' && x.g === 'toolbox');
  s.cells[0] = item('gear', 1); s.cells[1] = item('toy', 1);
  let seen = 0;
  for (let k = 0; k < 20; k++) {
    const r = C.spawn(s, g); s = r.state;
    if (r.events.some(e => e.type === 'merged' && e.robot)) seen++;
    for (const e of r.events) if (e.type === 'merged') assert.ok(e.t <= C.ROBOT_MAX && e.c !== 'toy');
    // the robot never fuses a fresh pair with itself: that merge is left to the player
    const placed = r.events.filter(e => e.type === 'spawned').map(e => e.to);
    for (const e of r.events) if (e.type === 'merged' && e.robot && placed.includes(e.from)) assert.ok(!placed.includes(e.to));
    s.cells = s.cells.map((x, i) => (i > 1 && x?.k === 'item' && x.t >= 2 ? null : x)); // keep room
  }
  assert.ok(seen > 0, 'robot merged at least once');
  assert.deepEqual(s.cells[1], item('toy', 1));
  assert.ok(s.stats.robot > 0);
});

test('Machine Shop upgrades producers; upgraded ones often skip tier 1', () => {
  let s = withBuilt(['toyshop', 'power', 'robot', 'machine'], 1e5);
  s.robot = false; // count raw spawns
  const gens = s.cells.map((x, i) => (x?.k === 'gen' ? i : -1)).filter(i => i >= 0);
  assert.ok(gens.length >= 3 && gens.every(i => s.cells[i].lv === 2));
  const tiers = [];
  for (let k = 0; k < 60; k++) { const r = C.spawn(s, gens[0]); if (!r.ok) { s.cells = s.cells.map(x => (x?.k === 'item' ? null : x)); continue; } tiers.push(r.events.find(e => e.type === 'spawned').t); s = r.state; }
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

test('special orders: a named mix of chains in every few orders, paying a big gift', () => {
  let s = withBuilt(['toyshop', 'power', 'robot']); s.stats.toyOrders = 1;
  const os = Array.from({ length: 12 }, () => { const o = C.nextOrder(s, 'truck'); s.orders = [o]; return o; });
  const sp = os.filter(o => o.special); assert.ok(sp.length >= 2 && sp.length <= 4, `${sp.length} specials in 12`);
  for (const o of sp) { assert.ok(o.name); assert.ok(new Set(o.needs.map(n => n.c)).size >= 2 || o.special === 'deluxe', 'mixes chains'); }
  const o = sp[0]; s.orders = [o, ...s.orders.filter(x => x.id !== o.id)];
  s.cells = s.cells.map(x => (x?.k === 'item' ? null : x));
  o.needs.forEach((n, k) => { s.cells[k] = item(n.c, n.t); });
  const r = C.deliver(s, o.id); assert.ok(r.ok);
  const g = r.events.find(e => e.type === 'gift' && e.why === 'special'); assert.ok(g);
  assert.ok(g.t >= 2, 'a bigger gift'); assert.equal(r.state.stats.specials, 1);
});

test('golden parts: merges keep the gold, deliveries pay double, first finds are announced', () => {
  const s = fresh(); s.cells[0] = { ...item('gear', 1), g: 1 }; s.cells[1] = item('gear', 1);
  const r = C.drop(s, 0, 1);
  assert.equal(r.state.cells[1].g, 1);
  assert.ok(r.events.some(e => e.type === 'goldFound' && e.c === 'gear' && e.t === 2));
  const d = C.deliver(r.state, r.state.orders[0].id); assert.ok(d.ok);
  const ev = d.events.find(e => e.type === 'delivered'); assert.equal(ev.golds, 1); assert.equal(ev.bonus, r.state.orders[0].reward);
  assert.equal(d.state.coins, r.state.coins + 2 * r.state.orders[0].reward);
});

test('collection milestones drop gifts; an old burst-mode save becomes a pair producer', () => {
  let s = fresh(); const before = Object.keys(s.seen).length;
  for (const c of ['gear', 'crate']) for (let t = 2; t <= 5; t++) { s.cells[0] = item(c, t - 1); s.cells[1] = item(c, t - 1); s = C.drop(s, 0, 1).state; }
  assert.ok(Object.keys(s.seen).length >= 8 && s.stats.milestones >= 1, `${before} -> ${Object.keys(s.seen).length}`);
  const old = fresh(); old.spawnMode = 'burst'; old.cells[C.START_GEN].spent = 2; delete old.debt;
  const v = C.validate(JSON.stringify(old)); assert.equal(v.spawnMode, 'pair'); assert.equal(v.debt, 0); assert.equal(v.cells[C.START_GEN].spent, undefined);
  const r = C.spawn(v, C.START_GEN); assert.equal(r.events.filter(e => e.type === 'spawned').length, 2);
});

test('combo tip is small and capped', () => {
  const s = fresh();
  assert.equal(C.tip(s, 0).ok, false);
  assert.equal(C.tip(s, 9).state.coins, C.START_COINS + 3);
});

for (const exp of C.EXPS) test(`a long random session with every action never corrupts the board (${exp})`, () => {
  let s = C.createState({ exp }); let seed = 7; const r = n => ((seed = (seed * 16807) % 2147483647) % n);
  for (let i = 0; i < 6000; i++) {
    if (s.choice) s = C.choose(s, r(2) ? 'toys' : 'parts').state;
    if (C.bench(s) >= 0 && r(3) === 0) { const k = s.cells.findIndex(x => C.benchSlot(s, x) >= 0); if (k >= 0) s = C.drop(s, k, C.bench(s)).state; }
    const tl = s.cells.findIndex(x => x?.k === 'tool'); if (tl >= 0 && r(2)) { const u = s.cells[tl].tool === 'capsule' ? C.useTool(s, tl) : C.drop(s, tl, r(63)); if (u.ok) s = u.state; }
    const k = r(14);
    const gen = s.cells.map((x, j) => (x?.k === 'gen' ? j : -1)).filter(j => j >= 0);
    const x = k < 6 ? C.drop(s, r(63), r(63)) : k < 8 ? C.spawn(s, gen[r(gen.length)]) : k < 9 ? C.deliver(s, s.orders[r(s.orders.length)].id)
      : k < 10 ? C.recycle(s, r(63)) : k < 11 ? C.open(s, s.cells.findIndex(c => c?.k === 'gift')) : k < 12 ? (C.press(s) >= 0 ? C.drop(s, r(63), C.press(s)) : C.recycle(s, r(63)))
      : (s.coins += 30, C.build(s));
    if (x.ok) s = x.state;
    const p = C.hintPair(s); if (p && r(2)) s = C.drop(s, p[0], p[1]).state;
    assert.ok(s.orders.length === C.slotsFor(s).length, 'one order per vehicle');
    for (const o of s.orders) for (const n of o.needs) assert.ok(C.reachable(s, n), `order ${n.c}${n.t} can still be made`);
  }
  assert.ok(C.validate(JSON.stringify(s)));
  assert.equal(s.built.length, C.PROJECTS.length);
  assert.ok(s.stats.merges > 100 && s.stats.delivered > 5 && s.stats.toys > 0, JSON.stringify(s.stats));
});

test('pacing model: the factory grows across the first 30 minutes without stalls', () => {
  const r = simulate({ minutes: 32 });
  assert.ok(r.longestQuiet <= 3, `something to celebrate at least every few minutes (${r.longestQuiet})`);
  assert.ok(r.frames.power < r.builds.power && r.frames.rocket < r.builds.rocket, 'frames come first');
  assert.ok(r.final.stats.manual >= r.final.stats.taps * 0.8, 'most of the play is merging, not tapping');
  assert.equal(r.stuck, 0, 'the bot never ran out of useful moves');
  assert.ok(r.builds.toyshop <= 2, `first building in the first two minutes (${r.builds.toyshop})`);
  assert.ok(r.builds.power <= 5, `power by five minutes (${r.builds.power})`);
  assert.ok(r.builds.robot <= 13, `automation by about twelve minutes (${r.builds.robot})`);
  assert.ok(r.builds.rocket && r.builds.rocket <= 34, `factory finished in about half an hour (${r.builds.rocket})`);
  assert.ok(r.builds.machine >= 9, 'not everything arrives at once');
  assert.ok(r.spawnStreak <= 6, `no long runs of tapping only (${r.spawnStreak})`);
});

// ---------------------------------------------------------------- v0.8
test('orders stay reachable: never above level 5 (toys 5), never far above your best part', () => {
  for (const exp of C.EXPS) for (const ids of [['toyshop'], ['toyshop', 'power', 'robot'], C.PROJECTS.map(p => p.id)]) {
    const s = withBuilt(ids); s.level = 30; s.stats.toyOrders = 5;
    for (let k = 0; k < 300; k++) {
      const o = C.nextOrder(s, 'truck');
      for (const n of o.needs) {
        assert.ok(n.t <= (n.c === 'toy' ? C.TOY_MAX : C.ORDER_MAX), `${exp} ${n.c}${n.t} too big`);
        assert.ok(n.t <= Math.max(n.c === 'toy' ? C.minToy(s) : 2, C.best(s, n.c) + 1), `${exp} ${n.c}${n.t} beyond reach (best ${C.best(s, n.c)})`);
        assert.ok(C.reachable(s, n));
      }
    }
  }
});

test('Workbench: the Robot Line places it (assembly only); parts slot in; a robot is assembled with a perk', () => {
  for (const exp of ['tools', 'focus', 'none']) { let s = fresh({ exp }); s.coins = 1e6; for (let k = 0; k < 6; k++) s = C.build(s).state; assert.equal(C.bench(s), -1, exp); }
  let s = withBuilt(['toyshop', 'power', 'robot']); const bi = C.bench(s); assert.ok(bi >= 0);
  assert.equal(C.blueprint(s).id, 'pup');
  s.cells[0] = item('crate', 4); assert.equal(C.drop(s, 0, bi).reason, 'wrong_bench', 'a part the blueprint does not want is refused');
  assert.equal(C.drop(s, bi, 1).reason, 'empty', 'the Workbench stays put');
  s.cells[0] = item('gear', 4); s.cells[1] = item('toy', 3);
  let r = C.drop(s, 0, bi); assert.ok(r.ok); assert.equal(r.events[0].type, 'slotted'); assert.equal(r.events[0].n, 1);
  r = C.drop(r.state, 1, bi); const e = r.events.find(x => x.type === 'assembled');
  assert.ok(e && e.id === 'pup' && !e.g && e.coins > 0 && e.first);
  assert.deepEqual(r.state.robots, [{ id: 'pup', g: 0 }]); assert.ok(C.hasBot(r.state, 'pup'));
  assert.equal(C.blueprint(r.state).id, 'sorter'); assert.ok(r.state.cells[bi].load.every(x => x === null));
  assert.ok(r.events.some(x => x.type === 'gift' && x.why === 'robot'), 'a robot gift lands');
  assert.ok(C.validate(JSON.stringify(r.state)));
});

test('golden parts fit a robot slot up to two levels early and make the robot golden', () => {
  let s = withBuilt(['toyshop', 'power', 'robot']); const bi = C.bench(s);
  s.cells[0] = { k: 'item', c: 'gear', t: 2, g: 1 }; s.cells[2] = item('toy', 3);
  assert.equal(C.benchSlot(s, s.cells[0]), 0, 'golden Bolt fills the Twin Gears slot');
  assert.equal(C.benchSlot(s, { k: 'item', c: 'gear', t: 1, g: 1 }), -1, 'three levels early is too early');
  assert.equal(C.benchSlot(s, item('gear', 3)), -1, 'plain parts must match exactly');
  s = C.drop(s, 0, bi).state; const r = C.drop(s, 2, bi);
  assert.ok(r.events.find(e => e.type === 'assembled').g); assert.deepEqual(r.state.robots, [{ id: 'pup', g: 1 }]);
});

test('robot perks take chores away: Pup fetches, Sorter merges to 3, Crane skips level 1, Courier pays 25% more', () => {
  const s = withBuilt(C.PROJECTS.map(p => p.id)); s.cells = s.cells.map(x => (x?.k === 'item' || x?.k === 'gift' ? null : x));
  const order = { id: 77, slot: 'truck', needs: [{ c: 'gear', t: 3 }], reward: 40, xp: 2 }; s.orders[0] = order; s.cells[0] = item('gear', 3);
  const base = C.deliver(s, 77).state.coins - s.coins;
  const t = structuredClone(s); t.robots = [{ id: 'courier', g: 0 }, { id: 'pup', g: 0 }];
  const r = C.deliver(t, 77); assert.equal(r.state.coins - t.coins, Math.round(base * 1.25));
  assert.ok(r.events.some(e => e.type === 'fetched'), 'the Pup fetches a part');
  const u = structuredClone(s); u.coins = 1e5; u.robots = [{ id: 'crane', g: 0 }]; const g = u.cells.findIndex(x => x?.k === 'gen');
  for (let k = 0; k < 40; k++) { const q = C.spawn(u, g); for (const e of q.events) if (e.type === 'spawned') assert.ok(e.t >= 2); u.cells = u.cells.map(x => (x?.k === 'item' ? null : x)); u.seed = q.state.seed; }
  assert.equal(C.robotMax(u), 2); u.robots.push({ id: 'sorter', g: 0 }); assert.equal(C.robotMax(u), 3);
});

test('a perk that ends level 1 parts swaps out toy orders that became impossible', () => {
  let s = withBuilt(['toyshop', 'power', 'robot']); const bi = C.bench(s);
  s.robots = [{ id: 'pup', g: 0 }, { id: 'sorter', g: 0 }]; s.bp = 2; s.cells[bi].load = [null, null, null];
  s.orders[0] = { id: 90, slot: 'truck', needs: [{ c: 'toy', t: 2 }], reward: 9, xp: 2 };
  s.cells = s.cells.map(x => (x?.k === 'item' && x.c === 'toy' ? null : x));
  s.cells[0] = item('crate', 6); s.cells[1] = item('power', 5); s.cells[2] = item('toy', 4);
  for (const i of [0, 1]) s = C.drop(s, i, bi).state;
  const r = C.drop(s, 2, bi); assert.ok(C.hasBot(r.state, 'crane'));
  assert.ok(r.events.some(e => e.type === 'newOrder'), 'the Toy Blocks-era order is replaced');
  for (const o of r.state.orders) for (const n of o.needs) assert.ok(C.reachable(r.state, n));
});

test('after six robots, golden editions ask for one golden part', () => {
  const s = withBuilt(['toyshop', 'power', 'robot']); s.bp = 6; s.robots = C.BLUEPRINTS.map(b => ({ id: b.id, g: 0 }));
  const bp = C.blueprint(s); assert.ok(bp.gold); assert.equal(bp.id, 'pup');
  assert.equal(C.benchSlot(s, item('gear', 4)), -1, 'the golden slot wants gold');
  assert.equal(C.benchSlot(s, { k: 'item', c: 'gear', t: 4, g: 1 }), 0);
  assert.equal(C.benchSlot(s, item('toy', 3)), 1);
});

test('tools experiment: level-ups bring a Wild Wrench or a Surprise Capsule', () => {
  let s = fresh({ exp: 'tools' }); s.xp = C.LEVEL_XP[3]; s.cells[0] = item('gear', 2); s.orders[0].needs = [{ c: 'gear', t: 2 }];
  const r = C.deliver(s, s.orders[0].id); assert.ok(r.events.some(e => e.type === 'tool'));
  const w = { ...fresh(), cells: fresh().cells.slice() }; w.cells[0] = { k: 'tool', tool: 'wrench' }; w.cells[1] = item('crate', 3);
  const q = C.drop(w, 0, 1); assert.ok(q.ok); assert.deepEqual(q.state.cells[1], item('crate', 4)); assert.equal(q.state.cells[0], null);
  w.cells[0] = { k: 'tool', tool: 'capsule' }; const c = C.useTool(w, 0); assert.equal(c.events.filter(e => e.type === 'bonusPart').length, 3);
  assert.ok(C.validate(JSON.stringify(q.state)));
});

test('focus experiment: the Machine Shop asks for a line; each pick changes the board', () => {
  let s = fresh({ exp: 'focus' }); s.coins = 1e6; for (let k = 0; k < 8; k++) s = C.build(s).state;
  assert.equal(s.choice, 'machine'); assert.ok(s.cells.filter(x => x?.k === 'gen').every(x => x.lv === 1), 'no automatic upgrade');
  const parts = C.choose(s, 'parts').state; assert.ok(parts.cells.filter(x => x?.k === 'gen').every(x => x.lv === 3)); assert.equal(C.minToy(parts), 3);
  const toys = C.choose(s, 'toys').state; const p = C.press(toys); toys.cells[0] = item('gear', 2); toys.cells[1] = item('crate', 2);
  const t = C.drop(C.drop(toys, 0, p).state, 1, p).state; assert.ok(t.cells.some(x => x?.k === 'item' && x.c === 'toy' && x.t === 4), 'Toy Line: +1 on top of power');
  assert.equal(C.choose(t, 'toys').reason, 'no_choice');
});

test('a v0.7 save keeps playing in v0.8 (and gets its Workbench)', () => {
  const old = withBuilt(['toyshop', 'power', 'robot']); old.cells = old.cells.map(x => (x?.k === 'bench' ? null : x));
  Object.assign(old, { v: 3 }); for (const k of ['exp', 'robots', 'bp', 'focus', 'choice']) delete old[k];
  const s = C.validate(JSON.stringify(old)); assert.ok(s); assert.equal(s.v, 4); assert.equal(s.exp, 'assembly'); assert.ok(C.bench(s) >= 0);
});

test('economy model: robots cut late tapping and the factory still finishes in about 30 minutes (bot, not players)', () => {
  const runs = exp => [12345, 777, 4242].map(seed => simulate({ minutes: 45, seed, exp }));
  const avg = (rs, f) => rs.reduce((n, r) => n + f(r), 0) / rs.length;
  const a = runs('assembly'), n = runs('none');
  assert.ok(avg(a, r => r.lateTapShare) < avg(n, r => r.lateTapShare), 'less tapping late');
  assert.ok(avg(a, r => r.builds.rocket || 99) < avg(n, r => r.builds.rocket || 99), 'robots pay for themselves');
  assert.ok(avg(a, r => (r.robots || []).length) >= 5, 'most robots built in 45 minutes');
  for (const r of a) { assert.ok(r.builds.rocket <= 34, `rocket ${r.builds.rocket}`); assert.ok(r.longestQuiet <= 3); assert.equal(r.stuck, 0); }
});
// ---------------------------------------------------------------- v0.9
test('swapping a truck is free and brings a quicker job one merge away', () => {
  let s = withBuilt(['toyshop']); s.cells = s.cells.map(x => (x?.k === 'item' ? null : x));
  s.cells[0] = item('gear', 3); s.cells[1] = item('gear', 3);
  const o = s.orders[0]; o.needs = [{ c: 'toy', t: 5 }];
  const coins = s.coins, xp = s.xp;
  const r = C.swapOrder(s, o.id); assert.ok(r.ok);
  assert.equal(r.state.coins, coins); assert.equal(r.state.xp, xp, 'no penalty');
  assert.equal(r.state.stats.swapped, 1);
  const n = r.state.orders.find(x => x.slot === o.slot);
  assert.notEqual(n.id, o.id); assert.deepEqual(n.needs, [{ c: 'gear', t: 4 }], 'the twin pair on the board makes the job');
  assert.ok(n.reward > 0);
  assert.ok(r.events.some(e => e.type === 'orderSwapped' && e.slot === o.slot));
  assert.equal(C.swapOrder(s, 12345).ok, false);
});

test('a swapped order is always reachable, whatever the board holds', () => {
  for (const ids of [[], ['toyshop'], ['toyshop', 'power', 'robot', 'machine']]) {
    let s = withBuilt(ids); s.cells = s.cells.map(x => (x?.k === 'item' ? null : x));
    for (let k = 0; k < 20; k++) { s = C.swapOrder(s, s.orders[k % s.orders.length].id).state; for (const o of s.orders) for (const n of o.needs) assert.ok(C.reachable(s, n), ids.join() + ' ' + JSON.stringify(n)); }
  }
});

test('first robot: early brings the Workbench with the Power Station, late with the Robot Line, start at once', () => {
  const at = (firstBot, n) => { let s = fresh({ firstBot }); s.coins = 1e6; for (let k = 0; k < n * 2; k++) s = C.build(s).state; return C.bench(s) >= 0; };
  assert.equal(at('early', 1), false); assert.equal(at('early', 2), true);
  assert.equal(at('late', 2), false); assert.equal(at('late', 3), true);
  assert.equal(at('start', 0), true);
  let s = fresh(); assert.equal(s.firstBot, 'early'); s.coins = 1e6; for (let k = 0; k < 3; k++) s = C.build(s).state;
  const r = C.build(s); assert.ok(r.events.some(e => e.type === 'benchArrived'));
  assert.ok(!r.state.built.includes('robot'), 'the Robot Line itself is still a later building');
  s = r.state; s.coins = 1e6; for (let k = 0; k < 2; k++) s = C.build(s).state; assert.ok(s.built.includes('robot')); assert.equal(s.cells.filter(x => x?.k === 'bench').length, 1, 'never two Workbenches');
});

test('v0.8 saves keep their place: late Workbench, no swaps yet', () => {
  let s = fresh({ firstBot: 'late' }); const raw = JSON.parse(JSON.stringify(s)); delete raw.firstBot; delete raw.stats.swapped;
  const v = C.validate(JSON.stringify(raw)); assert.ok(v); assert.equal(v.firstBot, 'late'); assert.equal(v.stats.swapped, 0);
  assert.ok(C.OLD_SAVE_KEYS.includes('pocket-foundry-v8'));
});

// ---------------------------------------------------------------- v0.9.3: the coin economy
const gensOf = s => s.cells.map((x, i) => (x?.k === 'gen' ? i : -1)).filter(i => i >= 0);
test('a pair costs coins: the price is known before the tap, and a broke player with moves left is refused', () => {
  let s = fresh(); const g = C.START_GEN;
  assert.equal(s.coins, C.START_COINS); assert.equal(C.pairCost(s, g), C.PAIR_COST[1]);
  const r = C.spawn(s, g); assert.ok(r.ok);
  const found = r.events.filter(e => e.type === 'discovered').reduce((n, e) => n + e.coins, 0);
  assert.equal(r.state.coins, s.coins - C.PAIR_COST[1] + found); assert.ok(r.events.some(e => e.type === 'paid' && e.cost === C.PAIR_COST[1]));
  s = structuredClone(s); s.coins = C.PAIR_COST[1] - 1; s.cells[0] = item('gear', 1); s.cells[1] = item('gear', 1);
  const no = C.spawn(s, g); assert.equal(no.ok, false); assert.equal(no.reason, 'coins', 'a merge is left, so no credit');
  assert.equal(C.creditFor(s, g), null);
});

test('supplier credit: only when broke and stuck; it fronts what an order needs and half of each delivery repays it', () => {
  let s = fresh(); s.coins = 3; s.van = true; s.cells[C.SAWMILL_AT] = { k: 'gen', g: 'lumber', lv: 1 };
  s.cells = s.cells.map(x => (x?.k === 'gen' ? x : null)); // nothing to merge, sell or open
  s.orders = [{ id: 1, slot: 'truck', needs: [{ c: 'gear', t: 3 }], reward: 18, xp: 3 }, { id: 2, slot: 'van', needs: [{ c: 'crate', t: 2 }], reward: 9, xp: 2 }];
  assert.ok(C.stuck(s));
  const tb = s.cells.findIndex(x => x?.g === 'toolbox'), lb = s.cells.findIndex(x => x?.g === 'lumber');
  // the cheapest open order: two Planks make the Plank Bundle the van wants (any producer offers it)
  const kit = C.creditFor(s, tb); assert.deepEqual(kit.items, [{ c: 'crate', t: 1 }, { c: 'crate', t: 1 }]); assert.equal(kit.price, 2 * C.CREDIT_PER_UNIT);
  assert.deepEqual(C.creditFor(s, lb), kit);
  s.orders = [s.orders[0]];
  assert.deepEqual(C.creditFor(s, tb).items, [{ c: 'gear', t: 2 }, { c: 'gear', t: 2 }], 'one merge away from the Brass Gear');
  const r = C.spawn(s, tb); assert.ok(r.ok);
  assert.equal(r.state.coins, 3 + r.events.filter(e => e.type === 'discovered').reduce((n, e) => n + e.coins, 0), 'credit costs nothing now'); assert.equal(r.state.debt, 4 * C.CREDIT_PER_UNIT);
  assert.deepEqual(r.events.filter(e => e.type === 'spawned').map(e => e.t), [2, 2]);
  assert.equal(C.creditFor(r.state, tb), null, 'not stuck any more: there is a merge');
  const [a, b] = r.events.filter(e => e.type === 'spawned').map(e => e.to);
  const m = C.drop(r.state, a, b).state; const d = C.deliver(m, 1); const ev = d.events.find(e => e.type === 'delivered');
  assert.equal(ev.repaid, Math.min(m.debt, Math.ceil(18 * C.REPAY_SHARE))); assert.equal(d.state.coins, m.coins + 18 - ev.repaid);
  assert.equal(d.state.debt, m.debt - ev.repaid);
  // credit never replaces paying: with coins for a pair there is no credit
  const rich = structuredClone(s); rich.coins = 50; assert.equal(C.creditFor(rich, tb), null);
  // ...nor while an order can be delivered, or a gift opened
  const gift = structuredClone(s); gift.cells[0] = { k: 'gift', c: 'gear', t: 2 }; assert.equal(C.creditFor(gift, tb), null);
});

test('credit for a toy order: the kit is the two press inputs, so one press makes the toy', () => {
  const s = withBuilt(['toyshop', 'power'], 0); s.cells = s.cells.map(x => (x?.k === 'gen' || x?.k === 'mach' ? x : null));
  s.orders = [{ id: 9, slot: 'truck', needs: [{ c: 'toy', t: 3 }], reward: 30, xp: 3 }, { id: 10, slot: 'van', needs: [{ c: 'toy', t: 3 }], reward: 30, xp: 3 }];
  const tb = s.cells.findIndex(x => x?.g === 'toolbox');
  assert.deepEqual(C.creditFor(s, tb).items, [{ c: 'gear', t: 2 }, { c: 'crate', t: 2 }], 'a powered press adds a level');
  let r = C.spawn(s, tb).state;
  const gi = r.cells.findIndex(x => x?.k === 'item' && x.c === 'gear'), ci = r.cells.findIndex(x => x?.k === 'item' && x.c === 'crate');
  r = C.drop(r, gi, C.press(r)).state; const p = C.drop(r, ci, C.press(r));
  assert.ok(p.events.some(e => e.type === 'pressed' && e.t === 3));
  assert.ok(C.deliver(p.state, 9).ok);
});

test('out of coins with parts in hand: a swapped truck buys a part you already have (no credit)', () => {
  const s = fresh(); s.coins = 0; s.cells = s.cells.map(x => (x?.k === 'gen' ? x : null)); s.cells[0] = item('gear', 3); s.cells[1] = item('crate', 4);
  assert.ok(C.stuck(s)); assert.equal(C.creditFor(s, C.START_GEN), null, 'sell first, borrow last');
  const r = C.swapOrder(s, s.orders[0].id); const o = r.state.orders.find(x => x.buyer);
  assert.ok(o); assert.deepEqual(o.needs, [{ c: 'gear', t: 3 }], 'the cheapest part on the board');
  assert.ok(C.deliver(r.state, o.id).state.coins >= C.PAIR_COST[1], 'enough to produce again');
});

test('producer upgrades: bought with coins, level 2 any time, level 3 after the Machine Shop; each level costs less per part', () => {
  let s = fresh(); const g = C.START_GEN;
  assert.equal(C.upgradeCost(s, g), C.UPGRADE_COST[2]);
  assert.equal(C.upgrade(s, g).reason, 'coins');
  s.coins = 1000; const u = C.upgrade(s, g); assert.ok(u.ok); assert.equal(u.state.cells[g].lv, 2); assert.equal(u.state.coins, 1000 - C.UPGRADE_COST[2]);
  assert.equal(C.upgradeCost(u.state, g), 0, 'level 3 waits for the Machine Shop'); assert.equal(C.upgrade(u.state, g).reason, 'max');
  const m = withBuilt(['toyshop', 'power', 'robot', 'machine'], 1000); const mg = gensOf(m)[0];
  assert.equal(m.cells[mg].lv, 2); assert.equal(C.upgradeCost(m, mg), C.UPGRADE_COST[3]);
  // expected level-1 parts of value per pair: lv1 2.24, lv2 3.4, lv3 5.2
  const per = [0, C.PAIR_COST[1] / 2.24, C.PAIR_COST[2] / 3.4, C.PAIR_COST[3] / 5.2];
  assert.ok(per[1] > per[2] && per[2] > per[3], per.join());
  const sorted = structuredClone(m); sorted.robots = [{ id: 'sorter', g: 0 }]; assert.equal(C.pairCost(sorted, mg), C.pairCost(m, mg) - 2);
});

test('the money loop is profitable but recycling never is', () => {
  const cheapest = (C.PAIR_COST[3] - 2) / 5.2; // best price per level-1 part: lv3 with the Sorter
  for (let t = 2; t <= C.MAX_TIER; t++) {
    assert.ok(C.refund({ k: 'item', c: 'gear', t }) < C.value(t) * cheapest, `recycling a level ${t} part loses money`);
    // a truck pays more than the parts cost at level 1 prices, more so for bigger products
    const cost = C.value(t) * C.PAIR_COST[1] / 2.24;
    if (t <= C.ORDER_MAX) assert.ok(C.worth('gear', t) + 2 > cost, `level ${t} part order is profitable`);
    if (t > 2) assert.ok(C.worth('gear', t) / C.value(t) > C.worth('gear', t - 1) / C.value(t - 1), 'merging up adds value');
  }
  assert.equal(C.refund({ k: 'item', c: 'gear', t: 1 }), 1);
});

for (const seed of [3, 11, 29]) test(`careless play never softlocks: there is always a way forward (seed ${seed})`, () => {
  let s = C.createState({ seed }); let rs = seed; const r = n => ((rs = (rs * 16807) % 2147483647) % n);
  let credits = 0;
  for (let i = 0; i < 4000; i++) {
    const gens = gensOf(s), deliverable = s.orders.find(o => C.orderCells(s, o));
    const canPay = gens.some(g => s.coins >= C.pairCost(s, g)), credit = gens.some(g => C.creditFor(s, g));
    const full = s.cells.every(Boolean), buyer = C.stuck(s) && C.sellable(s).length > 0;
    assert.ok(deliverable || C.hintPair(s) || s.cells.some(x => x?.k === 'gift' || x?.k === 'tool') || canPay || credit || buyer || full, `step ${i}: a way forward (coins ${s.coins})`);
    // a careless player: random taps, random merges, wasteful builds, rarely delivers on purpose
    const k = r(10); let x;
    if (k < 3) x = C.spawn(s, gens[r(gens.length)]);
    else if (k < 6) { const p = C.hintPair(s); x = p ? C.drop(s, p[0], p[1]) : C.drop(s, r(63), r(63)); }
    else if (k < 7 && deliverable) x = C.deliver(s, deliverable.id);
    else if (k < 8) x = C.build(s);
    else if (k < 9) x = C.open(s, s.cells.findIndex(c => c?.k === 'gift'));
    else x = full ? C.recycle(s, r(63)) : C.press(s) >= 0 ? C.drop(s, r(63), C.press(s)) : C.drop(s, r(63), r(63));
    if (!x.ok && C.stuck(s)) { const g = gens.find(j => C.creditFor(s, j)); if (g !== undefined) x = C.spawn(s, g); else if (buyer) { x = C.swapOrder(s, s.orders[0].id); assert.ok(x.state.orders.some(o => o.buyer && C.orderCells(x.state, o)), 'the buyer wants a part on the board'); } }
    if (!x.ok && deliverable) x = C.deliver(s, deliverable.id);
    if (x.ok) { if (x.events.some(e => e.type === 'credit')) credits++; s = x.state; }
    assert.ok(s.coins >= 0 && s.debt >= 0, 'never negative');
  }
  // overspending on random pairs keeps a careless factory poor (the consequence), but it keeps shipping
  assert.ok(s.built.length >= 2 && s.stats.delivered >= 50, `the careless factory still ships (${s.built.length} built, ${s.stats.delivered} delivered)`);
  assert.ok(credits < 40 && s.debt < 200, `credit is a net, not a way of life (${credits} credits, tab ${s.debt})`);
});

test('the opening is affordable: no credit in the first two minutes, the Toy Workshop within about a minute and a half (bot)', () => {
  for (const seed of [12345, 777, 4242, 99]) {
    const r = simulate({ minutes: 6, seed });
    assert.ok(!(r.creditAt || []).some(t => t < 2), `credit at ${r.creditAt}`);
    assert.ok(r.builds.toyshop <= 1.5, `toyshop ${r.builds.toyshop}`);
  }
});
