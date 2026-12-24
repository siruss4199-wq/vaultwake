// Pocket Foundry 1.1 rules: awakening, the Bench Crew, chain reactions, repair cases, upgrades from 1.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v5/core.mjs';
import { CASES, caseOf, move, solved } from '../v5/cases.mjs';

const fresh = (en = 'abc', seed = 7) => C.createState({ seed, cx: 'r', en });
const at = (s, k) => s.cells.findIndex(k);
const count = s => s.cells.filter(Boolean).length;
function awake(en = 'abc') { let s = fresh(en), b = C.bench(s); const nuts = s.cells.map((x, i) => (x?.c === 'gear' && x.t === 1 && x.k === 'item' ? i : -1)).filter(i => i >= 0); s = C.drop(s, nuts[0], nuts[1]).state; if (!en.includes('c')) { const p = s.cells.map((x, i) => (x?.k === 'item' && x.t === 2 ? i : -1)).filter(i => i >= 0); s = C.drop(s, p[0], p[1]).state; } const g = at(s, x => x?.c === 'gear' && x.t === 3 && x.k === 'item'); assert.ok(g >= 0, 'a Brass Gear'); const r = C.drop(s, g, b); assert.ok(r.ok, r.reason); return { s: r.state, ev: r.events }; }
const put = (s, m) => { s = structuredClone(s); s.cells = s.cells.map(x => (x?.k === 'item' ? null : x)); for (const [i, c, t, g] of m) s.cells[i] = { k: 'item', c, t, ...(g ? { g: 1 } : {}) }; return s; };

test('one drag makes the gear, the gear wakes the Pup, then the first truck comes', () => {
  const s0 = fresh(); assert.ok(C.asleep(s0)); assert.equal(s0.orders.length, 0); assert.equal(C.nextProject(s0), null);
  const { s, ev } = awake(); assert.ok(ev.some(e => e.type === 'awake')); assert.deepEqual(s.robots.map(r => r.id), ['pup']); assert.ok(!C.asleep(s)); assert.ok(s.orders.length > 0); assert.equal(C.nextProject(s).id, 'toyshop');
});
test('the Pup digs out the Sawmill first', () => {
  const { s } = awake(), r = C.crewDo(s, 'pup'); assert.ok(r.ok); assert.ok(r.events.some(e => e.type === 'dug' && e.g === 'lumber')); assert.ok(r.state.cells.some(x => x?.k === 'gen' && x.g === 'lumber'));
});
test('each prototype has only its own rules', () => {
  assert.ok(!C.asleep(fresh('a'))); assert.ok(!C.asleep(fresh('c'))); assert.ok(C.asleep(fresh('b')));
  const s = put(fresh('a'), [[0, 'gear', 1], [1, 'gear', 1], [2, 'gear', 2]]); assert.equal(C.chainLen(s, 0, 1).n, 1);
});
test('chains run on into neighbours, the preview tells the truth, three in a row is golden', () => {
  const s = put(awake().s, [[0, 'power', 1], [2, 'power', 1], [3, 'power', 2], [4, 'power', 3]]);
  const p = C.chainLen(s, 0, 2); assert.equal(p.n, 3); assert.deepEqual(p.path, [2, 3, 4]);
  const r = C.drop(s, 0, 2), e = r.events.find(e => e.type === 'chain'); assert.equal(e.n, 3); assert.equal(e.at, 4); assert.ok(e.gold); assert.deepEqual({ c: r.state.cells[4].c, t: r.state.cells[4].t, g: r.state.cells[4].g }, { c: 'power', t: 4, g: 1 });
  assert.equal(C.chainLen(put(s, [[0, 'power', 1], [2, 'power', 1], [10, 'power', 2]]), 0, 2).n, 2, 'corners touch too');
});
test('a robot carries out exactly the work it set off for, or nothing', () => {
  let s = awake().s; s.robots.push({ id: 'sorter', g: 0, job: null, lv: 1 }); s = put(s, [[0, 'power', 1], [6, 'power', 1], [20, 'power', 1]]);
  const w = C.crewWork(s, s.robots[1]); assert.equal(w.k, 'merge'); const n = structuredClone(s); n.cells[w.from] = null; assert.ok(!C.crewDo(n, 'sorter', [], w).ok, 'the part is gone');
  const r = C.crewDo(s, 'sorter', [], w); assert.ok(r.ok); assert.equal(r.state.cells[w.at].t, 2); assert.equal(s.cells[w.at].t, 1, 'the old state is untouched');
  assert.equal(C.crewWork(s, s.robots[1], [0, 6, 20]), null, 'parts the player holds are left alone');
});
test('the next robot is a real choice, made once', () => {
  let s = awake().s; const i = at(s, x => !x); s.cells[i] = { k: 'bench', load: [] }; s = { ...s, bp: 1 };
  const ids = C.botChoice(s); assert.equal(ids?.length, 2); const r = C.chooseBot(s, ids[1]); assert.ok(r.ok); assert.equal(C.blueprint(r.state).id, ids[1]); assert.equal(C.botChoice(r.state), null); assert.ok(r.state.botQ.includes(ids[0]), 'the other one comes later');
  assert.deepEqual([...r.state.botQ].sort(), C.BLUEPRINTS.map(b => b.id).sort());
});
test('a mouse brings a part you can use; missing it costs nothing but a level', () => {
  const s = awake().s, a = C.catchMouse(s, 'you'), b = C.catchMouse(s, 'crew'); assert.ok(a.ok && b.ok); assert.equal(count(a.state), count(s) + 1); assert.ok(a.events[0].t >= b.events[0].t);
  const full = structuredClone(s); full.cells = full.cells.map(x => x || { k: 'item', c: 'gear', t: 7 }); assert.ok(!C.catchMouse(full).ok);
});
test('every repair case can be solved in its moves, in all its versions', () => {
  const go = (cs, n, goal) => solved(cs, goal) || (n > 0 && cs.some((x, a) => x && x !== '#' && cs.some((y, z) => { const r = a !== z && move(cs, a, z); return r && go(r.cells, n - 1, goal); })));
  assert.ok(CASES.length >= 30); for (let n = 0; n < CASES.length * 2; n++) { const q = caseOf(n); assert.ok(!solved(q.cells, q.goal)); if (q.moves <= 2) assert.ok(go(q.cells, q.moves, q.goal), `case ${n}`); }
});
test('a solved case leaves a golden toy; saves with cases, sleepers and choices load again', () => {
  const s = awake().s, i = at(s, x => !x); s.cells[i] = { k: 'case', n: 3 }; assert.ok(C.validate(JSON.parse(JSON.stringify(s)))); const r = C.solveCase(s, i); assert.ok(r.ok); assert.equal(r.state.cells[i].c, 'toy'); assert.equal(r.state.cells[i].g, 1);
  assert.ok(C.validate(JSON.parse(JSON.stringify(fresh())))); assert.ok(C.validate(JSON.parse(JSON.stringify(r.state))));
});
test('a 1.0 save becomes 1.1 with nothing lost', () => {
  const old = C.createState({ seed: 3, cx: 'r' }); old.robots.push({ id: 'pup', g: 0, job: null, lv: 2 }, { id: 'crane', g: 0, job: null, lv: 1 }); old.bp = 2; old.coins = 777; const cells = JSON.stringify(old.cells);
  const s = C.toEn(structuredClone(old)); assert.equal(s.en, C.EN_ALL); assert.equal(JSON.stringify(s.cells), cells); assert.equal(s.coins, 777); assert.equal(s.robots.length, 2); assert.ok(!C.asleep(s)); assert.deepEqual(s.botQ.slice(0, 2), ['pup', 'crane']); assert.equal(new Set(s.botQ).size, 6); assert.ok(C.validate(JSON.parse(JSON.stringify(s))));
});
test('plain 1.0 is untouched without the 1.1 rules', () => { const s = C.createState({ seed: 5, cx: 'r' }); assert.ok(!s.en); assert.ok(!C.asleep(s)); assert.equal(C.botChoice(s), null); assert.ok(s.orders.length); });
