// v0.15 tutorials: the coach picks lessons from the state, learns them from what the
// player does (in any order), saves its progress and starts over with a new game.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v5/core.mjs';
import * as K from '../v5/coach.mjs';

// apply one move the way the UI does: the reducer, then the coach learns from it
const step = (s, r) => { assert.ok(r.ok, r.reason); K.settle(r.state); return r.state; };
// do what a lesson card asks (its real source and destination)
function doLesson(s, c) {
  const f = c.focus;
  if (f.pin) return C.build(s);
  if (f.factory) { const n = structuredClone(s); n.tut.done.lines = 1; return { ok: true, state: n, events: [] }; } // v0.17: opening the Factory sheet
  if (f.slot) return C.deliver(s, s.orders.find(o => o.slot === f.slot).id);
  if (f.from >= 0 && f.at >= 0) return C.drop(s, f.from, f.at);
  const x = s.cells[f.at];
  if (x?.k === 'gift') return C.open(s, f.at);
  if (x?.k === 'tool') return C.useTool(s, f.at);
  if (x?.k === 'gen') return x.n > 0 || x.h > 0 ? C.spawn(s, f.at) : C.refill(s, f.at);
  return null;
}
function doHint(s) {
  const a = C.nextAction(s); if (!a) return null;
  if (a.k === 'build') return C.build(s);
  if (a.k === 'sell') return C.deliver(s, s.orders.find(o => o.slot === a.slot).id);
  if (a.k === 'open') return C.open(s, a.at);
  if (a.k === 'make') return C.spawn(s, a.at);
  if (a.k === 'rescue' || a.k === 'refill') return C.refill(s, a.at);
  if (a.pair) return C.drop(s, a.pair[0], a.pair[1]);
  return C.drop(s, a.from, a.at);
}

test('a new game starts every tutorial over, the Rocket Plan intro included', () => {
  const s = C.createState({ seed: 3 });
  assert.deepEqual(s.tut, { done: {}, shown: {}, met: {}, told: [], off: false, intro: 0 });
  const v = C.validate(JSON.stringify(s)); assert.deepEqual(v.tut, s.tut, 'a v0.15 save keeps its tutorial progress as is');
  s.tut.done.merge = 1; s.tut.intro = 1; s.tut.off = true; s.tut.met.press = 1; s.tut.told.push('toolbox2');
  const back = C.validate(JSON.stringify(s));
  assert.equal(back.tut.done.merge, 1); assert.equal(back.tut.intro, 1); assert.equal(back.tut.off, true); assert.deepEqual(back.tut.told, ['toolbox2']);
  assert.deepEqual(C.createState({ seed: 3 }).tut.done, {}, 'restart = a fresh state: nothing learned, intro unseen');
});

test('a save from before v0.15 keeps playing; what it already did is not taught again', () => {
  // an old save: no tut, the Workshop and Power Station built, a robot, sales done
  let s = C.createState({ seed: 5 }); delete s.tut;
  s.built = ['toyshop', 'power']; s.robots = [{ id: 'pup', g: 0 }]; Object.assign(s.stats, { manual: 9, taps: 30, supplied: 5, delivered: 6, toys: 4, slotted: 2, gifts: 2, refills: 3 });
  const v = C.validate(JSON.stringify(s)); assert.equal(v.tut.mig, 1);
  K.migrate(v);
  assert.equal(v.tut.mig, undefined); assert.equal(v.tut.intro, 1, 'no intro for a factory already under way');
  for (const id of ['merge', 'build', 'make', 'truck', 'press', 'bench', 'gift']) assert.ok(v.tut.done[id], id);
  assert.ok(!v.tut.done.fuel && !v.tut.done.upgrade, 'what it never did is still taught when it comes up');
  const junk = C.validate(JSON.stringify({ ...C.createState(), tut: { done: 'x', told: 5, off: 'yes' } }));
  assert.deepEqual(junk.tut.done, {}); assert.deepEqual(junk.tut.told, []); assert.equal(junk.tut.off, true);
});

test('the first lesson is the first move: merge two planks, the real pair highlighted', () => {
  const s = C.createState({ seed: 21 });
  const c = K.pick(s);
  assert.equal(c.id, 'merge'); assert.equal(c.kind, 'do'); assert.ok(c.live);
  assert.ok(C.canMerge(s.cells[c.focus.from], s.cells[c.focus.at]), 'source and destination are a real pair');
  assert.deepEqual(c.demo, ['crate1', '+', 'crate1', '=', 'crate2']);
  assert.ok(c.do && c.why && c.get, 'what to do, why, and what you get');
  for (const t of [c.do, c.why, c.get]) assert.ok(t.length <= 50, `short: ${t}`);
});

test('a lesson done before it was shown is learned silently (unexpected order)', () => {
  let s = C.createState({ seed: 21 });
  // the player taps the Toolbox first, before any merge
  s = step(s, C.spawn(s, C.START_GEN));
  assert.ok(s.tut.done.make, 'tapping a machine early counts'); assert.ok(!s.tut.shown.make, 'and was never shown');
  assert.notEqual(K.pick(s)?.id, 'make');
  // and opens a crate with the merge (the merge lesson and the crate lesson in one move)
  const a = C.nextAction(s); s = step(s, C.drop(s, a.pair[0], a.pair[1]));
  assert.ok(s.tut.done.merge);
  // nothing learned is ever picked again
  for (let k = 0; k < 40; k++) { const c = K.pick(s); if (c) assert.ok(!s.tut.done[c.id], c.id); const r = doHint(s); if (!r?.ok) break; s = step(s, r); }
});

test('tutorials can be skipped: one lesson, or all of them', () => {
  const s = C.createState({ seed: 21 });
  K.skip(s, 'merge'); assert.notEqual(K.pick(s)?.id, 'merge');
  s.tut.off = true; assert.equal(K.pick(s), null);
  K.replay(s, 'merge'); assert.equal(s.tut.off, false); assert.equal(K.pick(s).id, 'merge', 'the guide replays a lesson');
});

test('the lesson journey: following the lessons teaches each mechanic at its first use, through the robot, power and the advanced machines', () => {
  for (const seed of [21, 4, 77]) {
    let s = C.createState({ seed }); const order = [], at = {};
    for (let k = 0; k < 4000 && s.built.length < 5; k++) {
      const c = K.pick(s);
      if (c && !order.includes(c.id)) { order.push(c.id); at[c.id] = k; s.tut.shown[c.id] = 1; }
      if (c?.kind === 'info') { K.skip(s, c.id); continue; }
      const r = (c && doLesson(s, c)) || doHint(s);
      if (!r?.ok) { const h = doHint(s); if (!h?.ok) break; s = step(s, h); continue; }
      s = step(s, r);
    }
    assert.ok(s.built.length >= 5, `seed ${seed}: reached the Warehouse (${s.built})`);
    // the opening teaches construction first: merge, then the pin, before any truck
    assert.equal(order[0], 'merge', `seed ${seed}: ${order}`);
    assert.ok(order.indexOf('build') < order.indexOf('truck'), `seed ${seed}: building before selling (${order})`);
    // every core mechanic was taught on the way, each when it first mattered
    for (const id of ['merge', 'build', 'press', 'bench', 'plan', 'power', 'arm', 'trade']) assert.ok(order.includes(id), `seed ${seed}: ${id} taught (${order})`);
    assert.ok(order.includes('bot-pup'), 'the first robot\'s ability is explained');
    assert.ok(order.indexOf('press') > order.indexOf('build') && order.indexOf('bench') > order.indexOf('build'), 'the press and the Workbench are taught when they arrive');
    // and learned: every action lesson that was shown was then done (none is left hanging)
    for (const id of order) assert.ok(s.tut.done[id], `seed ${seed}: ${id} learned`);
  }
});

test('lesson cards are sound in any state: real targets, never an exception (random play)', () => {
  let s = C.createState({ seed: 9 }); let rnd = 7;
  const r01 = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 3000; k++) {
    for (const l of K.LESSONS) {
      const c = K.card(s, l.id, { swap: k % 50 === 0 ? 'truck' : null });
      if (!c?.live) continue;
      const f = c.focus;
      if (f.from >= 0) assert.ok(s.cells[f.from], `${l.id}: a source on the board`);
      if (f.at >= 0) assert.ok(s.cells[f.at], `${l.id}: a destination on the board`);
      if (f.slot) assert.ok(s.orders.some(o => o.slot === f.slot) || l.id === 'swap', `${l.id}: a real truck`);
      assert.ok(c.demo.length && c.do, l.id);
    }
    // a random player: random taps, drags, builds and sales
    const i = Math.floor(r01() * C.N), j = Math.floor(r01() * C.N), m = r01();
    let r = m < 0.3 ? C.spawn(s, i) : m < 0.75 ? C.drop(s, i, j) : m < 0.8 ? C.build(s) : m < 0.85 && s.orders[0] ? C.deliver(s, s.orders[0].id) : m < 0.9 ? C.open(s, i) : C.refill(s, i);
    if (!r.ok && !s.cells.some(x => !x)) r = C.recycle(s, s.cells.findIndex(x => x?.k === 'item'));
    if (r.ok) s = step(s, r);
  }
});

test('contextual help covers every tappable thing, and the guide covers every mechanic', () => {
  for (const k of ['gen-toolbox', 'gen-lumber', 'gen-charger', 'press', 'box', 'iron', 'gift', 'wrench', 'capsule', 'truck', 'pin']) assert.ok(K.HELP[k]?.do && K.HELP[k]?.demo, k);
  assert.equal(K.helpKey(null, { k: 'box', c: 'gear', t: 2, hp: 2 }), 'iron');
  const topics = K.GUIDE.map(g => g.id);
  for (const t of ['merge', 'build', 'make', 'trucks', 'rescue', 'press', 'upgrade', 'robots', 'power', 'crates', 'advanced', 'plan']) assert.ok(topics.includes(t), t);
  // v0.16: "How to make a part" opens the task sheet instead of replaying a lesson
  for (const g of K.GUIDE) assert.ok(K.byId[g.replay] || g.replay === 'task' || g.replay === 'factory', `${g.id} replays a real lesson`);
  const s = C.createState({ seed: 2 });
  assert.ok(!K.unlocked(s, K.GUIDE.find(g => g.id === 'press')), 'the press entry is locked before the Workshop');
  for (const g of K.GUIDE) if (g.replay !== 'task' && g.replay !== 'factory') assert.ok(K.card(s, g.replay), `${g.id}: "Show me" works even when it cannot be done yet (a picture)`);
});

test('a full board never loses the Workbench or the Toy Press: they land on the next free cell', () => {
  let s = C.createState({ seed: 21 });
  s.cells = s.cells.map(x => (x && x.k !== 'lock' ? x : { k: 'item', c: 'gear', t: 1 })); // v0.19: a full hall (no locked floor)
  s.cells[0] = { k: 'item', c: 'crate', t: 2 }; s.cells[1] = { k: 'item', c: 'gear', t: 3 };
  const r = C.build(s); assert.ok(r.ok); s = r.state;
  assert.ok(s.built.includes('toyshop')); assert.ok(!s.cells.some(x => x?.k === 'bench'), 'no room on the full board');
  const r2 = C.recycle(s, s.cells.findIndex(x => x?.k === 'item')); s = r2.state;
  assert.ok(s.cells.some(x => x?.k === 'mach' || x?.k === 'bench'), 'the first free cell takes a missing machine');
  for (let k = 0; k < 2; k++) s = C.recycle(s, s.cells.findIndex(x => x?.k === 'item')).state;
  assert.ok(s.cells.some(x => x?.k === 'mach') && s.cells.some(x => x?.k === 'bench'));
  assert.ok(K.pick(s) !== undefined);
});
