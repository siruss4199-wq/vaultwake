// v0.17: production lines, Storage, dispatch, rocket launches, factory upgrades.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v5/core.mjs';
import * as T from '../v5/task.mjs';

// a factory with the Robot Line standing: press, charger, Workbench, the Pup
function factory(extra = {}) {
  const s = C.createState({ seed: 5 });
  s.built = ['toyshop', 'power', 'robot']; s.powered = true; s.robot = true;
  s.cells[30] = { k: 'mach', m: 'press', load: { gear: 0, crate: 0 } };
  s.cells[38] = { k: 'gen', g: 'charger', lv: 1, n: 3 };
  s.cells[40] = { k: 'bench', load: [null, null, null] }; s.bp = 1;
  s.robots = [{ id: 'pup', g: 0, job: 'gear' }];
  return Object.assign(s, extra);
}
const board = s => JSON.stringify(s.cells);

test('lines need the Robot Line; a staffed line fills Storage, not the board, at its speed', () => {
  const fresh = C.createState({ seed: 1 });
  assert.ok(fresh.lines && fresh.store); assert.equal(C.tick(fresh, 60).ok, false, 'no lines before the Robot Line');
  const s = factory(); s.lines.gear.target = 2;
  s.haulT = -1e9; // (v0.25: the carts are tested on their own below)
  const r = C.tick(s, 80); // 1 robot, speed 1: one starter part per 8 s -> 10 units -> five Bolts
  assert.ok(r.ok); assert.equal(r.state.store.gear2, 5); assert.equal(board(r.state), board(s), 'the board is untouched');
  assert.ok(r.events.some(e => e.type === 'lineMade'));
  assert.equal(r.state.stats.lineUnits, 10); assert.equal(Math.round(r.state.robots[0].made), 10, 'the robot is credited');
  // Storage caps production: the line waits, nothing is lost or piled up
  const full = C.tick({ ...s, lineOut: 'store', haulT: -1e9 }, 3600).state;
  assert.equal(C.storeCount(full, 'gear'), C.storeCap(full)); assert.equal(full.lines.gear.wait, 'full');
  // the same robot on a faster line makes more
  const fast = factory(); fast.lines.gear.lv = 2; fast.lines.gear.target = 2; fast.haulT = -1e9;
  assert.ok(C.tick(fast, 80).state.store.gear2 > 5);
});

test('robots join lines when the Robot Line opens; jobs, levels and upgrades follow the stage', () => {
  let s = factory(); s.built = ['toyshop', 'power']; s.robot = false; s.robots = [{ id: 'pup', g: 0, job: null }];
  s.site = { id: 'robot', done: [true, true, true, false] }; s.framed = true; s.cells[50] = { k: 'item', c: 'crate', t: 4 };
  const r = C.build(s); assert.ok(r.ok); assert.ok(r.state.built.includes('robot'));
  assert.ok(C.LINE_IDS.includes(r.state.robots[0].job), 'the Pup goes to work at once');
  s = r.state;
  assert.equal(C.setJob(s, 'pup', 'ship').reason, 'locked', 'dispatch needs the Machine Shop');
  assert.ok(C.setJob(s, 'pup', 'toy').ok); assert.ok(C.setJob(s, 'pup', null).ok);
  assert.equal(C.setTarget(s, 'gear', 4).reason, 'locked', 'level 3 at most in the semi-automated stage');
  assert.ok(C.setTarget(s, 'gear', 'auto').ok, 'v0.25: Auto comes with the Robot Line');
  assert.ok(C.setTarget(s, 'gear', 3).ok);
  s.coins = 1000;
  const u = C.upgradeLine(s, 'gear'); assert.ok(u.ok); assert.equal(u.state.coins, 1000 - C.LINE_COST[2]); assert.equal(u.state.lines.gear.lv, 2);
  assert.equal(C.upgradeLine(u.state, 'gear').reason, 'maxed', 'speed 2 is the limit before the Machine Shop');
  assert.equal(C.upgradeLine({ ...s, coins: 10 }, 'gear').reason, 'coins');
  const m = { ...s, built: [...s.built, 'machine'] };
  assert.ok(C.setTarget(m, 'gear', 4).ok); assert.ok(C.setTarget(m, 'gear', 'auto').ok); assert.ok(C.setJob(m, 'pup', 'ship').ok);
});

test('the Toy line presses metal and wood from Storage, and waits for them', () => {
  const s = factory({ robots: [{ id: 'pup', g: 0, job: 'toy' }] }); s.lines.toy.target = 3; // powered: inputs of level 2
  let r = C.tick(s, 60); assert.equal(r.state.lines.toy.wait, 'inputs'); assert.ok(!r.state.store.toy3);
  s.store = { gear2: 2, crate2: 1 };
  r = C.tick(s, 60); assert.equal(r.state.store.toy3, 1); assert.equal(r.state.store.gear2, 1); assert.ok(!r.state.store.crate2);
  assert.equal(r.state.lines.toy.wait, 'inputs');
});

test('Auto makes what the plan needs (capped, toys and their inputs in step) and rests otherwise', () => {
  const s = factory({ built: ['toyshop', 'power', 'robot', 'machine'] });
  s.lines.gear.target = 'auto'; s.lines.crate.target = 'auto'; s.lines.toy.target = 'auto'; s.orders = [];
  // the Warehouse wants toy5, crate5, power5, gear5: cap 4 before the Warehouse
  assert.equal(C.lineTarget(s, 'toy'), 4);
  assert.equal(C.lineTarget(s, 'gear'), 4, 'v0.25: no robot on the Toy line: metal for the player\'s press (toy 5, powered)');
  const tl = { ...s, robots: [...s.robots, { id: 'sorter', g: 0, job: 'toy' }] };
  assert.equal(C.lineTarget(tl, 'gear'), 3, 'a staffed Toy line: metal for its press level (toy 4, powered)');
  const noToy = { ...s, site: { id: 'warehouse', done: [true, false, false, false] } };
  assert.equal(C.lineTarget(noToy, 'gear'), 4); assert.equal(C.lineTarget(noToy, 'crate'), 4);
  // nothing to do: an Auto line rests instead of filling Storage with spares
  const idle = { ...s, built: [...s.built, 'warehouse', 'rocket'], bp: 99, cells: s.cells.map(x => (x?.k === 'bench' ? null : x)) };
  idle.launches = 0; idle.site = null;
  const all = C.launchProject(idle).needs; idle.store = Object.fromEntries(all.map(([c, t]) => [c + Math.min(6, t), 9]));
  assert.ok(C.lineTarget(idle, 'gear') >= 0);
  const done = { ...s, built: ['toyshop', 'power', 'robot', 'machine'], site: { id: 'warehouse', done: [true, true, true, true] }, cells: s.cells.map(x => (x?.k === 'bench' ? null : x)) };
  assert.equal(C.lineTarget(done, 'gear'), 0); assert.equal(C.tick(done, 60).state.lines.gear.wait, 'idle');
});

test('Storage feeds the building site, the trucks and the Workbench directly', () => {
  // site: the Machine Shop takes toy5, power4, gear5
  let s = factory(); s.store = { toy5: 1, power4: 1 }; s.cells[44] = { k: 'item', c: 'gear', t: 5 };
  assert.ok(C.siteReady(s)); assert.deepEqual(C.siteStore(s).map(x => x[1]), ['toy5', 'power4']);
  let r = C.build(s); assert.ok(r.ok); assert.ok(r.state.built.includes('machine')); assert.ok(!r.state.store.toy5 && !r.state.store.power4, 'taken from Storage');
  // a truck: board parts first, Storage for the rest
  s = factory(); s.orders = [{ id: 90, slot: 'truck', needs: [{ c: 'gear', t: 3 }, { c: 'crate', t: 2 }], reward: 30, xp: 3 }];
  assert.equal(C.ready(s, s.orders[0]), false);
  s.store = { gear3: 1 }; s.cells[44] = { k: 'item', c: 'crate', t: 2 };
  assert.ok(C.ready(s, s.orders[0]));
  r = C.deliver(s, 90); assert.ok(r.ok); assert.equal(r.state.coins, s.coins + 30); assert.ok(!r.state.store.gear3); assert.equal(r.state.cells[44], null);
  // the Workbench: the Sorter Bot wants gear5, crate5, power4
  s = factory(); s.store = { gear5: 1, power4: 1 };
  assert.ok(C.benchStoreReady(s));
  r = C.benchFromStore(s); assert.ok(r.ok); assert.deepEqual(r.state.cells[40].load.map(Boolean), [true, false, true]);
  s = r.state; s.store = { crate5: 1 }; r = C.benchFromStore(s);
  assert.ok(r.events.some(e => e.type === 'assembled' && e.id === 'sorter')); assert.ok(C.LINE_IDS.includes(r.state.robots.find(x => x.id === 'sorter').job), 'a new robot starts on a line');
});

test('a dispatch robot ships trucks Storage can fill, on its own clock', () => {
  const s = factory({ built: ['toyshop', 'power', 'robot', 'machine'], robots: [{ id: 'pup', g: 0, job: 'ship' }] });
  s.orders = [{ id: 91, slot: 'truck', needs: [{ c: 'gear', t: 3 }], reward: 20, xp: 3 }, { id: 92, slot: 'van', needs: [{ c: 'crate', t: 4 }], reward: 40, xp: 3 }];
  s.store = { gear3: 1 };
  const r = C.tick(s, 20);
  assert.equal(r.state.coins, s.coins + 20); assert.ok(!r.state.store.gear3);
  assert.ok(r.events.some(e => e.type === 'shipped' && e.slot === 'truck'));
  assert.ok(r.state.orders.some(o => o.id === 92), 'the van waits: Storage cannot fill it');
  assert.ok(!C.tick(s, 5).events.some(e => e.type === 'shipped'), 'not before its 15 seconds');
});

test('spare parts go to Storage by hand; golden parts and a full line stay on the board', () => {
  const s = factory(); s.cells[44] = { k: 'item', c: 'crate', t: 3 }; s.cells[45] = { k: 'item', c: 'crate', t: 3, g: 1 };
  const r = C.stash(s, 44); assert.ok(r.ok); assert.equal(r.state.store.crate3, 1); assert.equal(r.state.cells[44], null);
  assert.equal(C.stash(s, 45).reason, 'golden');
  assert.equal(C.stash({ ...s, store: { crate1: C.storeCap(s) } }, 44).reason, 'full');
  const t = C.takeOut(r.state, 'crate3'); assert.ok(t.ok); assert.ok(!t.state.store.crate3); assert.deepEqual(t.state.cells[t.events[0].to], { k: 'item', c: 'crate', t: 3 });
  assert.equal(C.stash({ ...s, built: ['toyshop'] }, 44).reason, 'locked');
});

test('after the Rocket Tower: launches grow, pay coins and a factory upgrade to pick', () => {
  const s = factory({ built: ['toyshop', 'power', 'robot', 'machine', 'warehouse', 'rocket'] });
  const p1 = C.nextProject(s); assert.equal(p1.id, 'launch1'); assert.equal(p1.needs.length, 4); assert.equal(p1.needs.filter(([, t]) => t === 7).length, 1, 'v0.25: every launch wants a level 7 part (a player merge)');
  const later = C.launchProject({ ...s, launches: 9 }); assert.ok(later.needs.length > 4 && later.needs.filter(([, t]) => t === 7).length > 1, 'later launches take more, and more level 7 parts');
  s.store = Object.fromEntries(p1.needs.filter(([, t]) => t < 7).map(([c, t]) => [c + t, 1]));
  p1.needs.filter(([, t]) => t === 7).forEach(([c, t], k) => { s.cells[50 + k] = { k: 'item', c, t }; });
  const r = C.build(s); assert.ok(r.ok);
  const b = r.events.find(e => e.type === 'built'); assert.equal(b.launch, 1); assert.equal(r.state.coins, s.coins + C.launchReward(1));
  assert.equal(r.state.choice, 'perk'); assert.equal(C.nextProject(r.state).id, 'launch2');
  const offer = C.perkOffer(r.state); assert.equal(offer.length, 3);
  assert.equal(C.pickPerk(r.state, 'nope').reason, 'no_choice');
  const k = offer.includes('speed') ? 'speed' : offer[0], pk = C.pickPerk(r.state, k); assert.ok(pk.ok); assert.equal(pk.state.perks[k], 1); assert.equal(pk.state.choice, null);
  if (k === 'speed') assert.ok(C.lineRate(pk.state, 'gear') > C.lineRate(r.state, 'gear'));
  // Better prices: trucks pay 15% more
  const pay = { ...factory(), perks: { pay: 1 }, orders: [{ id: 93, slot: 'truck', needs: [{ c: 'gear', t: 2 }], reward: 20, xp: 2 }] }; pay.cells[44] = { k: 'item', c: 'gear', t: 2 };
  assert.equal(C.deliver(pay, 93).state.coins, pay.coins + 23);
});

test('older saves gain empty lines and Storage; damaged fields are repaired', () => {
  const old = factory(); delete old.lines; delete old.store; delete old.perks; delete old.launches; old.robots = [{ id: 'pup', g: 0 }];
  const v = C.validate(JSON.stringify(old)); assert.ok(v);
  assert.deepEqual(Object.keys(v.lines), C.LINE_IDS); assert.deepEqual(v.store, {}); assert.equal(v.launches, 0);
  const bad = factory(); bad.store = { gear3: 2, nope9: 4, crate2: -1, toy8: 1 }; bad.robots = [{ id: 'pup', g: 0, job: 'fly' }]; bad.lines.gear.lv = 99; bad.perks = { speed: 2, magic: 1 };
  const w = C.validate(JSON.stringify(bad));
  assert.deepEqual(w.store, { gear3: 2 }); assert.equal(w.robots[0].job, null); assert.equal(w.lines.gear.lv, 5); assert.deepEqual(w.perks, { speed: 2 });
});

test('task guidance knows Storage: stored parts, deliveries from it, taking parts out, golden slots', () => {
  const s = factory(); s.store = { toy5: 1 };
  const key = T.siteKey(s), o = T.objective(s, key);
  assert.deepEqual(T.status(s, o), ['stored', 'missing', 'missing']);
  const st = T.nextStep(s, key); assert.equal(st.k, 'site'); assert.ok(st.store); assert.match(T.stepText(s, st), /from Storage/);
  // a smaller part of the line in Storage: take it out to merge it up
  const t = factory(); t.store = { gear4: 1 }; t.cells[44] = { k: 'item', c: 'gear', t: 4 };
  const ts = T.nextStep(t, T.siteKey(t), 2); assert.equal(ts.k, 'take'); assert.equal(ts.key, 'gear4'); assert.match(T.stepText(t, ts), /out of Storage/);
  // the Workbench takes Storage parts from a tap
  const b = factory(); b.store = { power4: 1 };
  assert.equal(T.nextStep(b, T.benchKey(b)).k, 'benchStore');
  // a golden edition's first slot can only be found, never made
  const g = factory(); g.bp = C.BLUEPRINTS.length; g.cells[40] = { k: 'bench', load: [null, null] };
  const gs = T.nextStep(g, T.benchKey(g)); assert.notEqual(gs.k, 'golden', 'other slots are worked on first');
  g.cells[40].load = [null, { t: 2, g: 0 }];
  assert.equal(T.nextStep(g, T.benchKey(g)).k, 'golden');
});
