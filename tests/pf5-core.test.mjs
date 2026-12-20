import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v5/core.mjs';
import { simulate } from '../tools/pf5-pacing.mjs';

// most tests start past the first sale (building is locked until then); `blank` is the true first second
const blank = o => C.createState(o);
// (v0.14: `fresh` also clears the handcrafted opening parts, so rule tests start from an empty floor)
const fresh = o => { const s = C.createState(o); s.stats.delivered = 1; s.cells = s.cells.map(x => (x?.k === 'gen' || x?.k === 'bench' ? x : null)); return s; };
const cell = (r, c) => r * C.COLS + c;
const item = (c, t) => ({ k: 'item', c, t });
// v0.13: each building is a contract for parts. `raise` puts the parts it still needs on
// empty cells (from the bottom right) and delivers them in one go.
const lastEmpty = s => { for (let i = C.N - 1; i >= 0; i--) if (!s.cells[i]) return i; return -1; };
const raise = s => { s = structuredClone(s); for (const n of C.contract(s)) if (!n.done) s.cells[lastEmpty(s)] = item(n.c, n.t); const r = C.build(s); assert.ok(r.ok, r.reason); return r; };
const withBuilt = (ids, coins = 0) => { let s = fresh(); for (const id of ids) { assert.equal(C.nextProject(s).id, id); do { s = raise(s).state; s.choice = null; } while (!s.built.includes(id)); } s.coins = coins; return s; }; // v0.25: the Rocket Tower takes its three stages

test('opening (v0.14): both producers, a handcrafted set of parts and sealed crates, building from the first second', () => {
  const s = blank();
  assert.equal(s.cells.length, 63); assert.ok(C.validate(JSON.stringify(s)));
  assert.equal(s.cells[C.START_GEN].g, 'toolbox'); assert.equal(s.cells[C.SAWMILL_AT].g, 'lumber');
  assert.equal(s.cells.filter(x => x?.k === 'item').length, 4); assert.equal(s.cells.filter(x => x?.k === 'box').length, 3);
  assert.deepEqual(C.slotsFor(s), ['truck']); assert.ok(!s.orders.some(o => C.orderCells(s, o)), 'no truck is ready at the start: the first job is the building');
  assert.ok(s.coins > 0, 'a little money for a first paid refill');
  assert.deepEqual(C.contract(s).map(n => n.c + n.t), ['crate2', 'gear3']);
  assert.equal(C.build(s).reason, 'parts', 'no sale needed: only the parts');
  assert.deepEqual(C.nextAction(s).k, 'merge', 'the hint starts with the merge the Workshop needs');
  const [a, b] = C.nextAction(s).pair; assert.equal(s.cells[a].c, 'crate');
});

test('the opening plays out: two Planks frame the Workshop, Twin Gears finish it, a Spinning Top and the Pup follow', () => {
  let s = blank(); const step = r => { assert.ok(r.ok, r.reason); s = r.state; return r; };
  // follow the hint line only: it must lead to the Workshop, the first toy and the first robot without a sale
  const log = []; let t = 0;
  while (t++ < 100 && !s.robots.length) {
    const a = C.nextAction(s); assert.ok(a, 'always a next step');
    if (a.k === 'sell') { log.push('sell'); step(C.deliver(s, s.orders.find(o => o.slot === a.slot).id)); continue; }
    log.push(a.k);
    if (a.k === 'build') { const r = step(C.build(s)); if (r.events.some(e => e.type === 'framed')) log.push('FRAMED'); if (r.events.some(e => e.type === 'built')) log.push('BUILT'); }
    else if (a.k === 'merge') step(C.drop(s, a.pair[0], a.pair[1]));
    else if (a.k === 'bench' || a.k === 'press') step(C.drop(s, a.from, a.at));
    else if (a.k === 'open') step(C.open(s, a.at));
    else if (a.k === 'make') step(C.spawn(s, a.at));
    else step(C.refill(s, a.at));
  }
  assert.deepEqual(log.slice(0, 3), ['merge', 'build', 'FRAMED'], 'the first thing you do is start a building');
  assert.ok(log.indexOf('FRAMED') <= 3 && log.indexOf('BUILT') <= 12, log.join(' '));
  assert.ok(s.robots.length === 1 && s.stats.toys >= 1, 'the first toy and the Pup, no sale required');
  assert.ok(log.slice(0, log.indexOf('BUILT')).filter(k => k === 'sell').length <= 1, 'at most one (spare-part) sale before the Workshop');
  assert.ok(t < 70, `${t} steps (gift crates included)`);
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
  s.cells[5] = item('gear', 3); const b = C.build(s); s = b.state; assert.deepEqual(C.slotsFor(s), ['truck', 'van']);
  const van = s.orders.find(o => o.slot === 'van'); s.cells[1] = item('crate', 2);
  r = C.deliver(s, van.id); s = r.state;
  assert.equal(s.level, 2, 'parts for the site and sales both count');
  const g = [...b.events, ...r.events].find(e => e.type === 'gift' && e.why === 'level'); assert.ok(g, 'level-up gift');
  assert.equal(s.cells[g.at].k, 'gift');
  s.cells[2] = item('gear', 1); assert.equal(C.drop(s, 2, g.at).reason, 'boxed', 'gifts are sealed until tapped');
  const o = C.open(s, g.at); assert.ok(o.ok); assert.equal(o.state.cells[g.at].k, 'item');
  assert.equal(s.orders.length, 2);
  assert.ok(C.validate(JSON.stringify(o.state)));
});

test('Toy Workshop: a contract for parts; the first part raises the frame (and the van), the last brings the press, the Workbench and a toy order', () => {
  const s = fresh();
  assert.equal(C.nextProject(s).id, 'toyshop');
  assert.deepEqual(C.contract(s), [{ c: 'crate', t: 2, done: false }, { c: 'gear', t: 3, done: false }]);
  s.coins = 999; assert.equal(C.build(s).reason, 'parts', 'coins do not raise buildings: parts do');
  s.coins = 5; s.cells[0] = item('gear', 3); s.cells[1] = item('gear', 2);
  const f = C.build(s); assert.ok(f.ok);
  assert.equal(f.state.cells[0], null, 'the Twin Gears went to the site'); assert.deepEqual(f.state.cells[1], item('gear', 2), 'other parts stay');
  assert.ok(f.events.some(e => e.type === 'supplied' && e.left === 1));
  assert.ok(f.events.some(e => e.type === 'framed')); assert.ok(f.state.framed); assert.deepEqual(f.state.built, []);
  assert.deepEqual(C.contract(f.state).map(n => n.done), [false, true]);
  assert.ok(!f.events.some(e => e.why === 'sawmill'), 'the Sawmill is already on the floor (v0.14)');
  assert.ok(f.state.orders.some(o => o.slot === 'van' && o.needs[0].c === 'crate'), 'a wood order for the new producer');
  assert.equal(C.build(f.state).reason, 'parts', 'nothing more to deliver yet');
  const g = structuredClone(f.state); g.cells[2] = item('crate', 2);
  const r = C.build(g); assert.ok(r.ok);
  assert.equal(r.state.coins, 5, 'building costs no coins'); assert.deepEqual(r.state.built, ['toyshop']); assert.equal(r.state.framed, false); assert.equal(r.state.site, null);
  assert.ok(C.bench(r.state) >= 0 && r.events.some(e => e.type === 'benchArrived'), 'the robot Workbench comes with the workshop');
  const p = C.press(r.state); assert.ok(p >= 0);
  assert.ok(r.state.cells.some(x => x?.k === 'item' && x.c === 'gear' && x.t === 2) && r.state.cells.some(x => x?.k === 'item' && x.c === 'crate' && x.t === 2), 'a Bolt and a Plank Bundle beside the press: the first toy fits the Pup');
  // a Toy Blocks order on a truck that is not ready to ship (here both trucks are ready: it comes with the next sale)
  const hasToy = q => q.orders.some(o => o.needs.some(n => n.c === 'toy' && n.t === 1));
  assert.ok(hasToy(r.state) || hasToy(C.deliver(r.state, r.state.orders[0].id).state), 'a Toy Blocks order: one press away');
  assert.equal(C.nextProject(r.state).id, 'power');
  // both parts at once: frame and finish in one go
  const both = fresh(); both.cells[0] = item('gear', 3); both.cells[1] = item('crate', 2);
  const b = C.build(both); assert.ok(b.events.some(e => e.type === 'framed') && b.events.some(e => e.type === 'built'));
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
});

test('Power Station: charger with its first pair, powered press, power orders, no Toy Blocks orders', () => {
  const s = withBuilt(['toyshop', 'power']);
  assert.ok(s.cells.some(x => x?.k === 'gen' && x.g === 'charger'));
  assert.equal(s.cells.filter(x => x?.k === 'item' && x.c === 'power' && x.t === 1).length, 2, 'two Copper Spools: one merge from a Battery');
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

test('specialist machines: one shared size-up, then each producer its own specialty and trade', () => {
  let s = withBuilt(['toyshop', 'power', 'robot']); const g = C.START_GEN; s.robot = false; s.cells = s.cells.map(x => (x?.k === 'item' || x?.k === 'gift' ? null : x));
  assert.equal(C.invest(s, 0, g).reason, 'not_item');
  s.cells[0] = item('gear', 3); assert.equal(C.drop(s, 0, g).reason, 'wrong_part', 'only the part it asks for');
  s.cells[1] = item('crate', 2); assert.equal(C.drop(s, 1, g).reason, 'wrong_part', 'only its own line');
  s.cells[0] = item('gear', 2); let r = C.drop(s, 0, g); s = r.state; assert.equal(s.cells[g].lv, 2);
  assert.equal(r.events.find(e => e.type === 'invested').name, 'Tool Cart'); assert.equal(r.events.find(e => e.type === 'invested').sold, C.worth('gear', 2), 'the event names what the part would have sold for');
  assert.deepEqual(C.upgradeNeed(s, g), { c: 'gear', t: 4, lv: 3 });
  s.cells[0] = item('gear', 4); s = C.drop(s, 0, g).state; assert.equal(s.cells[g].lv, 3);
  const sp = C.spawn(s, g); assert.ok(sp.events.filter(e => e.type === 'spawned').every(e => e.t === 2), 'Precision Lathe: Bolts');
  // Crate Saw: one whole Crate per tap (a single, so the twin comes from the next tap); orders never ask it for Planks again
  const sw = s.cells.findIndex(x => x?.g === 'lumber'); s.cells[sw].lv = 3; s.cells[sw].n = 6;
  const cut = C.spawn(s, sw); assert.equal(cut.events.filter(e => e.type === 'spawned').length, 1); assert.equal(cut.events.find(e => e.type === 'spawned').t, 3); assert.equal(cut.state.cells[sw].n, 5);
  assert.equal(C.machineInfo(s.cells[sw]).name, 'Crate Saw'); assert.equal(C.lowOrder(s, 'crate'), 3);
  for (let k = 0; k < 40; k++) { const o = C.nextOrder(s, 'truck'); for (const n of o.needs) assert.ok(n.c !== 'crate' || n.t >= 3, 'no Plank Bundle orders for a Crate Saw'); }
  // Transformer: Batteries
  const ch = s.cells.findIndex(x => x?.g === 'charger'); s.cells[ch].lv = 3; assert.ok(C.spawn(s, ch).events.filter(e => e.type === 'spawned').every(e => e.t === 2 && e.c === 'power'));
  assert.equal(C.upgradeNeed(s, g), null, 'trades need the Machine Shop'); s.cells[0] = item('gear', 5); assert.equal(C.drop(s, 0, g).reason, 'locked');
  s.cells[0] = null; s.stats.delivered = 5; s = raise(s).state; s.cells[0] = item('gear', 5); assert.ok(s.built.includes('machine'));
  assert.deepEqual(C.upgradeNeed(s, g), { c: 'gear', t: 5, lv: 4 });
  s = C.drop(s, 0, g).state; assert.equal(s.cells[g].lv, 4); assert.equal(C.drop(s, 0, g).reason, 'empty');
  // nothing refills itself any more: a sale leaves the hopper as it was
  s.cells[g].n = 0; s.orders[0] = { id: 501, slot: 'truck', needs: [{ c: 'gear', t: 2 }], reward: 9, xp: 1 }; s.cells[2] = item('gear', 2); s.robots = [];
  const d = C.deliver(s, 501); assert.equal(d.state.cells[g].n, 0); assert.ok(!d.events.some(e => e.type === 'selfLoaded'));
  // Tool Forge: the last pull of a batch also forges a Wild Wrench
  s.cells[g].n = 1; const f = C.spawn(s, g); assert.ok(f.events.some(e => e.type === 'tool' && e.why === 'forge')); assert.ok(f.state.cells.some(x => x?.k === 'tool' && x.tool === 'wrench'));
  // Crate Packer: the last pull also packs a sealed level 4 crate (any line)
  s.cells[sw].lv = 4; s.cells[sw].n = 1; const pk = C.spawn(s, sw); const pe = pk.events.find(e => e.type === 'packed'); assert.ok(pe); assert.equal(pk.state.cells[pe.at].k, 'box'); assert.equal(pk.state.cells[pe.at].t, 4);
  // Power Grid: spends a charge, the toy comes out a level higher
  s.cells[ch].lv = 4; s.cells[ch].n = 2; const pi = C.press(s); s.cells[pi].load = { gear: 2, crate: 0 }; s.cells[3] = item('crate', 2);
  const pr = C.drop(s, 3, pi); const toy = pr.events.find(e => e.type === 'pressed'); assert.equal(toy.t, 2 + 1 + 1, 'powered press +1, grid +1'); assert.equal(pr.state.cells[ch].n, 1);
  s.cells[ch].n = 0; assert.equal(C.drop(s, 3, pi).events.find(e => e.type === 'pressed').t, 3, 'an empty grid does nothing');
});

test('power is fuel: a power part on a metal or wood producer adds pairs (sell, invest or burn)', () => {
  let s = withBuilt(['toyshop', 'power']); const g = C.START_GEN; s.cells = s.cells.map(x => (x?.k === 'item' || x?.k === 'gift' ? null : x));
  s.cells[g].n = 0; s.cells[0] = item('power', 2);
  const r = C.drop(s, 0, g); assert.ok(r.ok); assert.equal(r.state.cells[g].n, 2); assert.equal(r.state.cells[0], null); assert.equal(r.events[0].type, 'fueled');
  s.cells[g].n = C.HOPPER[s.cells[g].lv]; assert.equal(C.drop(s, 0, g).reason, 'full_batch');
  s.cells[g].n = 2; s.cells[0] = item('power', 4); assert.equal(C.drop(s, 0, g).state.cells[g].n, C.HOPPER[s.cells[g].lv], 'never more than a full batch');
  const ch = s.cells.findIndex(x => x?.g === 'charger'); s.cells[0] = item('power', 2); assert.equal(C.drop(s, 0, ch).events[0]?.type, 'invested', 'on the Charger itself a power part is an investment');
});

test('a nearly full board never eats half a pull: the rest stays owed and comes out next', () => {
  let s = fresh(); const g = C.START_GEN; s.cells = s.cells.map((x, i) => x || (i === 0 ? null : item('crate', 7)));
  s.cells[g].n = 3; let r = C.spawn(s, g); assert.equal(r.events.filter(e => e.type === 'spawned').length, 1);
  assert.equal(r.state.cells[g].n, 2); assert.equal(r.state.cells[g].h, 1, 'one part owed');
  s = r.state; assert.equal(C.spawn(s, g).reason, 'full');
  s.cells[5] = null; r = C.spawn(s, g); assert.equal(r.state.cells[g].n, 2, 'the owed part does not use the batch'); assert.equal(r.state.cells[g].h, undefined);
  s = r.state; s.cells[g].n = 0; s.cells[g].h = 1; assert.equal(C.refill(s, g).reason, 'not_empty', 'owed parts come out before a refill');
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

test('v0.25: the Rocket Tower goes up in three stages, each paying out with an upgrade to pick', () => {
  let s = withBuilt(['toyshop', 'power', 'robot', 'machine', 'warehouse']);
  const names = [];
  for (let st = 0; st < 3; st++) {
    const p = C.nextProject(s); assert.equal(p.id, 'rocket'); assert.equal(p.stage, st); names.push(p.stageName);
    s.cells = s.cells.map(x => (x?.k === 'item' || x?.k === 'gift' ? null : x)); s.choice = null;
    p.needs.forEach(([c, t], k) => { s.cells[k] = item(c, t); });
    const before = C.rocketProgress(s), r = C.build(s); assert.ok(r.ok); s = r.state;
    if (st < 2) {
      const e = r.events.find(e => e.type === 'rocketStage'); assert.ok(e, 'a stage reward'); assert.ok(e.coins > 0); assert.equal(s.choice, 'perk');
      assert.ok(!s.built.includes('rocket')); assert.ok(s.framed, 'the scaffold stays'); assert.ok(C.rocketProgress(s) > before);
      assert.ok(C.validate(JSON.stringify(s)), 'a save between stages loads'); assert.equal(C.validate(JSON.stringify(s)).choice, 'perk');
      assert.ok(C.pickPerk(s, C.perkOffer(s)[0]).ok);
    } else assert.ok(s.built.includes('rocket'));
  }
  assert.deepEqual(names, ['Launch Pad', 'Fuel Tower', 'Rocket']);
  // a Rocket Tower begun before v0.25 keeps its old two-part contract
  const old = withBuilt(['toyshop', 'power', 'robot', 'machine', 'warehouse']); old.site = { id: 'rocket', done: [true, false] }; old.framed = true;
  const v = C.validate(JSON.stringify(old)); assert.ok(v.site.legacy); assert.deepEqual(C.nextProject(v).needs, C.LEGACY_ROCKET);
});

test('Rocket Tower finishes the six buildings: gifts land, rocket launches follow (v0.17)', () => {
  const s = withBuilt(C.PROJECTS.map(p => p.id));
  assert.equal(C.nextProject(s).id, 'launch1'); assert.equal(C.build(s).reason, 'parts');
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
    const gg = gen[r(gen.length)];
    const x = k < 6 ? C.drop(s, r(63), r(63)) : k < 8 ? (s.cells[gg].n > 0 ? C.spawn(s, gg) : (s.coins += 10, C.refill(s, gg))) : k < 9 ? C.deliver(s, s.orders[r(s.orders.length)].id)
      : k < 10 ? C.recycle(s, r(63)) : k < 11 ? C.open(s, s.cells.findIndex(c => c?.k === 'gift')) : k < 12 ? (C.press(s) >= 0 ? C.drop(s, r(63), C.press(s)) : C.recycle(s, r(63)))
      : (() => { const n = C.contract(s).find(q => !q.done), e = s.cells.findIndex(c => !c); if (n && e >= 0 && r(2)) s.cells[e] = item(n.c, n.t); return C.build(s); })();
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
  const r = simulate({ minutes: 36 });
  assert.ok(r.longestQuiet <= 3, `something to celebrate at least every few minutes (${r.longestQuiet})`);
  assert.ok(r.frames.power <= r.builds.power && r.frames.rocket <= r.builds.rocket, 'frames come first');
  assert.ok(r.final.stats.manual >= r.final.stats.taps * 0.8, 'most of the play is merging, not tapping');
  assert.equal(r.stuck, 0, 'the bot never ran out of useful moves');
  assert.ok(r.builds.toyshop <= 2, `first building in the first two minutes (${r.builds.toyshop})`);
  assert.ok(r.robots[0][1] <= 5, `the first robot inside five minutes (${r.robots[0]})`);
  assert.ok(r.builds.power <= 8, `power by about eight minutes (${r.builds.power})`);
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

test('Workbench: the Toy Workshop places it (assembly only); parts slot in; a robot is assembled with a perk', () => {
  for (const exp of ['tools', 'focus', 'none']) { let s = fresh({ exp }); for (let k = 0; k < 6; k++) s = raise(s).state; assert.equal(C.bench(s), -1, exp); }
  let s = withBuilt(['toyshop']); const bi = C.bench(s); assert.ok(bi >= 0);
  assert.equal(C.blueprint(s).id, 'pup'); assert.deepEqual(C.blueprint(s).needs, [{ c: 'gear', t: 3 }, { c: 'toy', t: 2 }], 'the first robot is minutes away');
  s.cells[0] = item('crate', 4); assert.equal(C.drop(s, 0, bi).reason, 'wrong_bench', 'a part the blueprint does not want is refused');
  assert.equal(C.drop(s, bi, 1).reason, 'empty', 'the Workbench stays put');
  s.cells[0] = item('gear', 3); s.cells[1] = item('toy', 2);
  let r = C.drop(s, 0, bi); assert.ok(r.ok); assert.equal(r.events[0].type, 'slotted'); assert.equal(r.events[0].n, 1);
  r = C.drop(r.state, 1, bi); const e = r.events.find(x => x.type === 'assembled');
  assert.ok(e && e.id === 'pup' && !e.g && e.coins > 0 && e.first);
  assert.deepEqual(r.state.robots.map(x => ({ id: x.id, g: x.g })), [{ id: 'pup', g: 0 }]); assert.ok(C.hasBot(r.state, 'pup'));
  assert.equal(C.blueprint(r.state).id, 'sorter'); assert.ok(r.state.cells[bi].load.every(x => x === null));
  assert.ok(r.events.some(x => x.type === 'gift' && x.why === 'robot'), 'a robot gift lands');
  assert.ok(C.validate(JSON.stringify(r.state)));
});

test('golden parts fit a robot slot up to two levels early and make the robot golden', () => {
  let s = withBuilt(['toyshop', 'power', 'robot']); const bi = C.bench(s);
  s.cells[0] = { k: 'item', c: 'gear', t: 1, g: 1 }; s.cells[2] = item('toy', 2);
  assert.equal(C.benchSlot(s, s.cells[0]), 0, 'a golden Hex Nut fills the Brass Gear slot');
  assert.equal(C.benchSlot(s, item('gear', 2)), -1, 'plain parts must match exactly');
  s = C.drop(s, 0, bi).state; const r = C.drop(s, 2, bi);
  assert.ok(r.events.find(e => e.type === 'assembled').g); assert.deepEqual(r.state.robots.map(x => ({ id: x.id, g: x.g })), [{ id: 'pup', g: 1 }]);
});

test('robots have jobs in the factory: the Pup runs a machine, the Sorter merges, the Crane loads the press, the Courier pays more', () => {
  const s = withBuilt(C.PROJECTS.map(p => p.id)); s.cells = s.cells.map(x => (x?.k === 'item' || x?.k === 'gift' ? null : x));
  const gs = gensOf(s); for (const g of gs) s.cells[g].n = 3; s.cells[gs[1]].n = 0;
  const order = { id: 77, slot: 'truck', needs: [{ c: 'gear', t: 3 }], reward: 40, xp: 2 }; s.orders[0] = order; s.cells[0] = item('gear', 3);
  const base = C.deliver(s, 77).state.coins - s.coins;
  const t = structuredClone(s); t.robots = [{ id: 'courier', g: 0 }, { id: 'pup', g: 0 }];
  const r = C.deliver(t, 77); assert.equal(r.state.coins - t.coins, Math.round(base * 1.25), 'the Courier drives: +25%');
  const ran = r.events.filter(e => e.type === 'spawned' && e.by === 'pup'); assert.equal(ran.length, 2, 'the Pup runs a machine: a pair, no tap');
  assert.equal(r.state.stats.taps, t.stats.taps, 'not counted as a tap'); assert.equal(r.state.cells[ran[0].from].n, t.cells[ran[0].from].n, 'wound by the Pup: the paid batch is untouched');
  const e = structuredClone(t); for (const g of gensOf(e)) e.cells[g].n = 0; assert.equal(C.deliver(e, 77).events.filter(x => x.by === 'pup').length, 2, 'even an empty machine runs for the Pup');
  // the Crane loads stray level 1 parts into the Toy Press, and the press makes a toy on its own
  const u = structuredClone(s); u.robots = [{ id: 'crane', g: 0 }]; u.robot = false; u.orders = u.orders.map(o => ({ ...o, needs: [{ c: 'power', t: 3 }] }));
  u.cells[1] = item('gear', 1); u.cells[2] = item('crate', 2); for (const g of gensOf(u)) u.cells[g].n = 3;
  let q = C.spawn(u, gensOf(u).find(g => u.cells[g].g === 'charger'));
  assert.ok(q.events.some(e => e.type === 'fed' && e.robot && e.c === 'gear'), 'the Crane loads the leftover Hex Nut');
  assert.ok(q.events.some(e => e.type === 'pressed' && e.robot), 'and the leftover Plank Bundle: a toy comes out');
  const w = structuredClone(u); w.cells[3] = item('gear', 1); assert.ok(!C.spawn(w, gensOf(w).find(g => w.cells[g].g === 'charger')).events.some(e => e.type === 'fed' && e.c === 'gear'), 'a part with a twin is left to merge');
  assert.equal(C.robotMax(u), 2); u.robots.push({ id: 'sorter', g: 0 }); assert.equal(C.robotMax(u), 3);
});

test('Precision on both press producers ends Toy Blocks: waiting toy orders that became impossible are swapped', () => {
  let s = withBuilt(['toyshop']); const tb = s.cells.findIndex(x => x?.k === 'gen' && x.g === 'toolbox'), sw = s.cells.findIndex(x => x?.k === 'gen' && x.g === 'lumber');
  s.cells = s.cells.map(x => (x?.k === 'item' && x.c === 'toy' ? null : x)); s.cells[tb].lv = 2; s.cells[sw].lv = 2;
  s.orders[0] = { id: 90, slot: 'truck', needs: [{ c: 'toy', t: 1 }], reward: 9, xp: 2 };
  s.cells[0] = item('gear', 4); s.cells[1] = item('crate', 4);
  s = C.drop(s, 0, tb).state; assert.equal(C.minToy(s), 1, 'a Plank still makes Toy Blocks');
  const r = C.drop(s, 1, sw); assert.equal(C.minToy(r.state), 2, 'Bolts and Crates: the press makes Spinning Tops and up');
  assert.ok(r.events.some(e => e.type === 'newOrder'), 'the Toy Blocks order is replaced');
  for (const o of r.state.orders) for (const n of o.needs) assert.ok(C.reachable(r.state, n));
});

test('after six robots, golden editions ask for one golden part', () => {
  const s = withBuilt(['toyshop', 'power', 'robot']); s.bp = 6; s.robots = C.BLUEPRINTS.map(b => ({ id: b.id, g: 0 }));
  const bp = C.blueprint(s); assert.ok(bp.gold); assert.equal(bp.id, 'pup');
  assert.equal(C.benchSlot(s, item('gear', 3)), -1, 'the golden slot wants gold');
  assert.equal(C.benchSlot(s, { k: 'item', c: 'gear', t: 3, g: 1 }), 0);
  assert.equal(C.benchSlot(s, item('toy', 2)), 1);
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
  let s = fresh({ exp: 'focus' }); for (let k = 0; k < 4; k++) s = raise(s).state;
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
  // v0.17: this v0.10 model runs no production lines (level gifts go to Storage it never uses); the
  // automation measures live in tools/pf17-sim.mjs. Here robots must at least never add tapping.
  assert.ok(avg(a, r => r.lateTapShare) <= avg(n, r => r.lateTapShare) + 0.02, 'no more tapping late');
  assert.ok(avg(a, r => r.final.stats.taps) < avg(n, r => r.final.stats.taps), 'robots tap and load for you');
  assert.ok(avg(a, r => r.builds.rocket || 99) <= 36, 'robots cost some time (their parts compete with the buildings), the rocket still comes in about half an hour on average');
  // v0.25: the Rocket Tower is three stages of parts; robot lines carry about half of them, and this model runs no lines
  assert.ok(avg(a, r => (r.robots || []).length) >= 3, 'most robots built in 45 minutes (parts also go into machines and the Rocket stages now)');
  for (const r of a) { assert.ok(r.builds.rocket <= 45, `rocket ${r.builds.rocket}`); assert.ok(r.longestQuiet <= 3); assert.equal(r.stuck, 0); }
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

test('first robot: early brings the Workbench with the Toy Workshop, late with the Robot Line, start at once', () => {
  const at = (firstBot, n) => { let s = fresh({ firstBot }); for (let k = 0; k < n; k++) s = raise(s).state; return C.bench(s) >= 0; };
  assert.equal(at('early', 0), false); assert.equal(at('early', 1), true);
  assert.equal(at('late', 2), false); assert.equal(at('late', 3), true);
  assert.equal(at('start', 0), true);
  let s = fresh(); assert.equal(s.firstBot, 'early');
  const r = raise(s); assert.ok(r.events.some(e => e.type === 'benchArrived'));
  assert.ok(!r.state.built.includes('robot'), 'the Robot Line itself is still a later building');
  s = r.state; for (let k = 0; k < 2; k++) s = raise(s).state; assert.ok(s.built.includes('robot')); assert.equal(s.cells.filter(x => x?.k === 'bench').length, 1, 'never two Workbenches');
  // an early-robot save from v0.12 past the workshop, still waiting for the Power Station, gets its Workbench now
  const old = withBuilt(['toyshop']); old.cells = old.cells.map(x => (x?.k === 'bench' ? null : x));
  assert.ok(C.bench(C.validate(JSON.stringify(old))) >= 0);
});

test('v0.8 saves keep their place: late Workbench, no swaps yet', () => {
  let s = fresh({ firstBot: 'late' }); const raw = JSON.parse(JSON.stringify(s)); delete raw.firstBot; delete raw.stats.swapped;
  const v = C.validate(JSON.stringify(raw)); assert.ok(v); assert.equal(v.firstBot, 'late'); assert.equal(v.stats.swapped, 0);
  assert.ok(C.OLD_SAVE_KEYS.includes('pocket-foundry-v8'));
});

// ---------------------------------------------------------------- v0.10: batches, machine abilities, recovery
const gensOf = s => s.cells.map((x, i) => (x?.k === 'gen' ? i : -1)).filter(i => i >= 0);
test('batches: taps are free until the hopper is empty; one tap refills it for coins', () => {
  let s = fresh(); const g = C.START_GEN; s.coins = 0;
  for (let k = 0; k < C.HOPPER[1]; k++) s = C.spawn(s, g).state;
  assert.equal(s.cells[g].n, 0); assert.equal(s.coins, 0, 'no coins spent on taps');
  assert.equal(C.spawn(s, g).reason, 'empty');
  const e = C.refill(s, g); assert.ok(e.ok && e.events[0].free && e.state.cells[g].n === C.RESCUE_PAIRS, 'no coins: a small free emergency batch');
  s.coins = 20; const r = C.refill(s, g); assert.ok(r.ok && !r.events[0].free);
  assert.equal(r.state.coins, 20 - C.refillCost(s, g)); assert.equal(r.state.cells[g].n, C.HOPPER[1]);
  assert.equal(C.refill(r.state, g).reason, 'not_empty', 'only an empty hopper refills');
  // bigger batches cost more coins, but less per part (Precision batches are worth twice as much)
  const per = lv => C.REFILL_COST[lv] / (C.HOPPER[lv] * 2 * (lv >= 3 ? 2 : 1));
  assert.ok(per(1) > per(2) && per(2) > per(3), [1, 2, 3].map(per).join());
});

test('never blocked by coins: an unaffordable refill is a small free batch, whatever else is on the board', () => {
  let s = fresh(); const g = C.START_GEN; s.coins = 3; s.cells[g].n = 0;
  s.cells = s.cells.map(x => (x?.k === 'gen' ? x : null)); s.cells[0] = item('gear', 3); s.cells[1] = item('gear', 1); s.cells[2] = item('gear', 1);
  assert.ok(C.hintPair(s), 'a merge is left (v0.12 refused the rescue here)');
  const r = C.refill(s, g); assert.ok(r.ok); assert.ok(r.events[0].free);
  assert.equal(r.state.cells[g].n, C.RESCUE_PAIRS); assert.equal(r.state.coins, 3, 'free, no debt');
  s.coins = C.REFILL_COST[1]; assert.ok(!C.rescue(s, g), 'with the coins, a full paid batch'); assert.equal(C.refill(s, g).state.cells[g].n, C.HOPPER[1]);
  // another machine with stock does not block the rescue either
  const t = withBuilt(['toyshop', 'power']); t.coins = 4; t.cells = t.cells.map(x => (x?.k === 'gen' ? { ...x } : null));
  const tb = gensOf(t).find(i => t.cells[i].g === 'toolbox'); t.cells[tb].n = 0; t.cells[0] = item('toy', 4);
  assert.ok(gensOf(t).some(i => t.cells[i].n > 0)); assert.ok(C.rescue(t, tb)); assert.ok(C.refill(t, tb).events[0].free);
});

test('there is always a truck you can fill: an undoable set of orders is replaced after the very next action', () => {
  let s = fresh(); const g = C.START_GEN; s.coins = 0; s.cells = s.cells.map(x => (x?.k === 'gen' ? { ...x, n: 0 } : null));
  s.orders = [{ id: 90, slot: 'truck', needs: [{ c: 'gear', t: 5 }], reward: 80, xp: 9 }];
  assert.ok(!C.feasible(s, s.orders[0]), 'a Gearbox is 16 Hex Nuts: out of reach with no coins and nothing on the board');
  assert.ok(C.blocked(s)); assert.deepEqual(C.nextAction(s), { k: 'rescue', at: g }, 'the hint says what to do: the free refill');
  const r = C.refill(s, g); assert.ok(r.ok);
  assert.ok(r.events.some(e => e.type === 'orderSwapped' && e.auto && e.old === 90), 'replaced at once, no timer');
  assert.ok(!C.blocked(r.state) && C.feasible(r.state, r.state.orders[0]));
  // parts in hand: the new truck buys one of them
  const t = structuredClone(s); t.cells[0] = item('gear', 4); t.coins = 1; const q = C.tip(t, 1);
  const o = q.state.orders[0]; assert.ok(o.buyer && o.needs[0].c === 'gear' && o.needs[0].t === 4 && C.orderCells(q.state, o));
  // a doable order is left alone
  const u = fresh(); u.cells[0] = item('gear', 1); const v = C.tip(u, 1); assert.equal(v.state.orders[0].id, u.orders[0].id);
});

test('sell or invest: the same part either pays now or makes a machine better for good', () => {
  const s = fresh(); const g = C.START_GEN; s.cells[0] = item('gear', 2);
  const sold = C.deliver(s, s.orders[0].id), kept = C.drop(s, 0, g);
  assert.equal(sold.state.coins - s.coins, 12); assert.equal(sold.state.cells[g].lv, 1);
  assert.equal(kept.state.coins, s.coins); assert.equal(kept.state.cells[g].lv, 2);
  assert.ok(C.HOPPER[2] > C.HOPPER[1]);
});

test('out of coins with parts in hand: a swapped truck buys a part you already have', () => {
  const s = fresh(); s.coins = 0; s.cells = s.cells.map(x => (x?.k === 'gen' ? { ...x, n: 0 } : null)); s.cells[0] = item('gear', 3); s.cells[1] = item('crate', 4);
  s.orders[0].needs = [{ c: 'gear', t: 5 }]; assert.ok(C.stuck(s), 'nothing doable');
  const r = C.swapOrder(s, s.orders[0].id); const o = r.state.orders.find(x => x.buyer);
  assert.ok(o); assert.deepEqual(o.needs, [{ c: 'crate', t: 4 }], 'a part you hold that the building does not need (the Twin Gears stay for the Workshop)');
  assert.ok(C.deliver(r.state, o.id).state.coins >= C.REFILL_COST[1], 'enough to refill');
});

test('selling is the money loop; recycling never pays better than a truck', () => {
  for (let t = 2; t <= C.MAX_TIER; t++) {
    assert.ok(C.refund({ k: 'item', c: 'gear', t }) < C.worth('gear', t), `recycling a level ${t} part is a loss next to selling it`);
    if (t > 2) assert.ok(C.worth('gear', t) / C.value(t) > C.worth('gear', t - 1) / C.value(t - 1), 'merging up adds value');
  }
  assert.equal(C.refund({ k: 'item', c: 'gear', t: 1 }), 1);
});

for (const seed of [3, 11, 29]) test(`careless play never softlocks: there is always a way forward (seed ${seed})`, () => {
  let s = C.createState({ seed }); let rs = seed; const r = n => ((rs = (rs * 16807) % 2147483647) % n);
  for (let i = 0; i < 4000; i++) {
    const gens = gensOf(s), deliverable = s.orders.find(o => C.orderCells(s, o));
    const canMake = gens.some(g => s.cells[g].n > 0 || s.cells[g].h > 0), canRefill = gens.some(g => C.refill(s, g).ok);
    const canFuel = gens.some(g => s.cells.some(x => C.canFuel(s, x, g)));
    const full = s.cells.every(Boolean);
    assert.ok(deliverable || C.hintPair(s) || s.cells.some(x => x?.k === 'gift' || x?.k === 'tool') || canMake || canRefill || canFuel || full, `step ${i}: a way forward (coins ${s.coins})`);
    if (i && !full) { assert.ok(!C.blocked(s), `step ${i}: a truck the player can still fill`); assert.ok(C.nextAction(s), `step ${i}: the hint line has a next step`); }
    for (const g of gens) if (!(s.cells[g].n > 0) && !(s.cells[g].h > 0)) assert.ok(C.refill(s, g).ok, 'an empty machine is never a dead end, whatever the coins');
    // a careless player: random taps, random merges, wasteful builds and refills, rarely delivers on purpose
    const k = r(10); let x;
    if (k < 3) { const g = gens[r(gens.length)]; x = s.cells[g].n > 0 || s.cells[g].h > 0 ? C.spawn(s, g) : C.refill(s, g); }
    else if (k < 6) { const p = C.hintPair(s); x = p ? C.drop(s, p[0], p[1]) : C.drop(s, r(63), r(63)); }
    else if (k < 7 && deliverable) x = C.deliver(s, deliverable.id);
    else if (k < 8) x = C.build(s);
    else if (k < 9) x = C.open(s, s.cells.findIndex(c => c?.k === 'gift'));
    else x = full ? C.recycle(s, r(63)) : C.press(s) >= 0 ? C.drop(s, r(63), C.press(s)) : C.drop(s, r(63), gens[r(gens.length)]);
    if (!x.ok && deliverable) x = C.deliver(s, deliverable.id);
    if (x.ok) s = x.state;
    assert.ok(s.coins >= 0 && gensOf(s).every(g => s.cells[g].n >= 0 && s.cells[g].n <= C.HOPPER[s.cells[g].lv]), 'never negative, never overfull');
  }
  assert.ok(s.built.length >= 2 && s.stats.delivered >= 20, `the careless factory still ships (${s.built.length} built, ${s.stats.delivered} delivered)`);
});

test('the opening: the first machine ability inside a minute and a half, the Toy Workshop soon after, the first robot inside five minutes, no rescue needed (bot)', () => {
  for (const seed of [12345, 777, 4242, 99]) {
    const r = simulate({ minutes: 6, seed });
    assert.ok(!(r.rescueAt || []).some(t => t < 2), `rescue at ${r.rescueAt}`);
    assert.ok(r.invested?.[0]?.[1] <= 1.5, `first ability at ${r.invested?.[0]?.[1]}`);
    assert.ok(r.builds.toyshop <= 2, `toyshop ${r.builds.toyshop}`);
    assert.ok(r.robots?.[0]?.[1] <= 5, `first robot ${r.robots?.[0]}`);
  }
});


test('a v0.10 save keeps playing: Self-Loading machines keep level 4 and become their trade; a bad owed count is dropped', () => {
  let s = withBuilt(['toyshop', 'power', 'robot', 'machine']); const gs = gensOf(s);
  s.cells[gs[0]].lv = 4; s.cells[gs[0]].n = 6; s.cells[gs[1]].lv = 3; s.cells[gs[1]].n = 2; s.cells[gs[1]].h = 9;
  const v = C.validate(JSON.stringify(s)); assert.ok(v, 'loads');
  assert.equal(v.cells[gs[0]].lv, 4); assert.equal(C.machineInfo(v.cells[gs[0]]).name, C.MACHINES[v.cells[gs[0]].g][4].name);
  assert.equal(v.cells[gs[1]].h, undefined, 'an impossible owed count is dropped');
  assert.ok(C.spawn(v, gs[0]).ok, 'and it still works');
});

// v0.20: the board is the full 7 x 9 from the start; a v0.19 preview save with a locked floor loads fully open
test('v0.20: 63 playable cells from the first second, and v0.19 locked cells reopen on load', () => {
  const s = C.createState({ seed: 5 });
  assert.equal(s.cells.length, 63); assert.ok(!s.cells.some(x => x?.k === 'lock'));
  const old = JSON.parse(JSON.stringify(s)); for (let i = 0; i < 14; i++) if (!old.cells[i]) old.cells[i] = { k: 'lock' };
  const v = C.validate(JSON.stringify(old)); assert.ok(v, 'the save loads');
  assert.ok(!v.cells.some(x => x?.k === 'lock')); assert.equal(v.cells.filter(x => x === null).length, s.cells.filter(x => x === null).length);
});
