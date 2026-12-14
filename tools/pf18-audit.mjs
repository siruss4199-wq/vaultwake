// v0.18 guidance audit (a script, not a person).
//
// Plays the whole game on the core rules: from a fresh board, through the first
// buildings and robots, the production lines and the Rocket, into post-rocket launches.
// The "player" mostly does what the guide says (like a tutorial follower), sometimes
// plays on their own (a merge, a machine tap, a sale) and sometimes picks a truck order
// from its ticket and asks to be guided through it (an explicit task).
//
// At every state it asks both the v0.17 logic (the first lesson that applies, the old
// hint) and the v0.18 guide (guide.mjs decide) what the player should do, and counts
// the instructions that conflict with the plan:
//   readyBuild  - a building can be finished now, but the instruction is something else
//   needlessPay - a refill (coins) is asked for while the plan has a free step
//   planSale    - a sale is asked for that uses a part the building or robot needs
//   usesPlan    - a part the plan needs is to be used up (machine upgrade, press)
//   overMerge   - a merge that the over-merge guard would warn about
//   offPlanMake - "tap this machine" when the plan needs nothing from it
//   explicit    - the player's own chosen task is overridden
// It also checks that the guide never goes silent while the plan has a hand step.
//
// Usage: node tools/pf18-audit.mjs [minutes=90] [seeds=21,4,77] [states.json]
//   states.json: checkpoint saves along the way (for the browser check, tests/pf18-browser.cjs)
import * as C from '../v5/core.mjs';
import * as K from '../v5/coach.mjs';
import * as T from '../v5/task.mjs';
import * as G from '../v5/guide.mjs';
import { writeFileSync } from 'node:fs';

const MIN = +(process.argv[2] || 90), SEEDS = (process.argv[3] || '21,4,77').split(',').map(Number), OUT = process.argv[4];
const TAP = 2, DRAG = 3, MANAGE = 4;
const FREE = new Set(['merge', 'room', 'make', 'press', 'take', 'fuel', 'rescue', 'open', 'site', 'bench', 'benchStore', 'truck', 'bin']);

// --- what a recommendation asks for, in one shape: { k, from, at, slot, src }
const fromLesson = c => {
  const f = c.focus || {};
  const k = { refill: 'refill', rescue: 'rescue', make: 'make', fuel: 'fuel', merge: 'merge', press: 'press', upgrade: 'upgrade', truck: 'truck', 'bot-pup': 'truck', build: 'site', bench: 'bench', gift: 'open', capsule: 'open', wrench: 'wrench' }[c.id] || (c.kind === 'info' ? 'info' : c.id);
  return { k, from: f.from, at: f.at, slot: f.slot, src: 'lesson:' + c.id };
};
const fromAction = a => !a ? null : a.k === 'build' ? { k: 'site', src: 'hint' } : a.k === 'sell' ? { k: 'truck', slot: a.slot, src: 'hint' } : a.pair ? { k: 'merge', from: a.pair[0], at: a.pair[1], src: 'hint' } : { k: a.k, from: a.from, at: a.at, src: 'hint' };
const fromStep = (st, src) => !st ? null : { ...st, src };

// v0.17: the first walk-through, else the first lesson that applies, else the old hint
function oldSays(s, task) {
  if (task) return fromStep(T.nextStep(s, task.key), 'task');
  const f = T.firstTask(s); if (f) return fromStep(T.nextStep(s, f.key), 'first');
  const c = K.pick(s, {}, {}); if (c) return fromLesson(c);
  return fromAction(C.nextAction(s));
}
// v0.18: the guide
function newSays(s, task) {
  const d = G.decide(s, { task });
  if (d.by === 'lesson') return { ...fromLesson(d.lesson), by: d.by };
  if (d.by === 'first') return { ...fromStep(T.nextStep(s, d.key), 'first'), by: d.by, obj: d.key };
  if (d.by === 'none') return null;
  return { ...fromStep(d.step, d.by), by: d.by, obj: d.key };
}

// --- the checks
const planUses = (s, i) => { const x = s.cells[i]; if (x?.k !== 'item') return false; const f = T.forWhat(s, x); return !!f && f.o.kind !== 'order'; };
// a free step for any part the building or the robot still needs
function planHasFree(s) {
  for (const key of [T.siteKey(s), T.benchKey(s)].filter(Boolean)) {
    const o = T.objective(s, key), st = T.status(s, o);
    if (st.some(x => x === 'ready' || x === 'stored')) return true;
    for (const [k, n] of o.needs.entries()) { if (st[k] !== 'missing' || (o.kind === 'bench' && o.gold && k === 0)) continue; const m = T.makeStep(s, n.c, n.t); if (FREE.has(m.k)) return true; }
  }
  return false;
}
function conflicts(s, r, task) {
  const out = [];
  if (!r || r.k === 'info') return out;
  const explicit = task?.explicit;
  if (explicit && r.src !== 'task') out.push('explicit');
  if (explicit) return out; // the player's own choice: whatever it takes is fine
  if (C.siteReady(s) && r.k !== 'site') out.push('readyBuild');
  if (r.k === 'refill' && planHasFree(s)) out.push('needlessPay');
  if (r.k === 'truck') { const o = s.orders.find(x => x.slot === r.slot), cs = o && C.orderCells(s, o); if (cs && cs.some(i => planUses(s, i))) out.push('planSale'); }
  // a part the plan needs as it is (not one on its way into a needed toy) used up on a machine or in the press
  if ((r.k === 'upgrade' || r.k === 'press') && r.from >= 0) { const f = T.forWhat(s, s.cells[r.from]); if (f && f.o.kind !== 'order' && (r.k === 'upgrade' ? true : f.exact && !f.press)) out.push('usesPlan'); }
  if (r.k === 'merge' && r.from >= 0 && T.overMerge(s, r.from, r.at)) out.push('overMerge');
  if (r.k === 'make' && r.at >= 0) { const c = C.GENS[s.cells[r.at]?.g]; const w = C.planWants(s), b = T.bonus(s); if (w.length && !w.some(n => n.c === c || (n.c === 'toy' && C.PRESS_INPUTS.includes(c) && n.t - b >= 1))) out.push('offPlanMake'); }
  return out;
}

// --- one playthrough
function run(seed) {
  let s = C.createState({ seed }); s.tut.intro = 1;
  let time = 0, nextManage = 0, rng = seed * 7919 % 2147483647, task = null, taskMoves = 0, moves = 0;
  const rand = () => (rng = rng * 16807 % 2147483647) / 2147483647;
  const tally = { old: {}, neu: {} }, examples = { old: {}, neu: {} }, silent = { n: 0, ex: null }, by = {}, states = [], mile = [];
  let samples = 0;
  const note = (which, list, r) => { for (const k of list) { tally[which][k] = (tally[which][k] || 0) + 1; examples[which][k] ||= { t: +(time / 60).toFixed(1), built: s.built.join(','), says: r.src + ' ' + r.k, ready: C.siteReady(s), part: r.from >= 0 ? s.cells[r.from]?.c + s.cells[r.from]?.t : null, goal: r.goal ? r.goal.c + r.goal.t : null, obj: r.obj || null, om: r.k === 'merge' && r.from >= 0 ? T.overMerge(s, r.from, r.at) : null, demand: k === 'overMerge' ? T.demand(s) : undefined, store: k === 'overMerge' ? s.store : undefined }; } };
  const act = (r, dt) => {
    if (!r?.ok) return false;
    s = r.state; time += dt; moves++;
    for (const e of r.events) if (e.type === 'built') mile.push((time / 60).toFixed(1) + 'm ' + (e.launch ? 'launch ' + e.launch : e.id));
    K.settle(s);
    const tk = C.tick(s, dt); if (tk.ok) s = tk.state;
    return true;
  };
  const doStep = st => {
    if (!st) return false;
    switch (st.k) {
      case 'merge': case 'room': case 'press': case 'fuel': case 'bench': case 'upgrade': case 'wrench': return act(C.drop(s, st.from, st.at), DRAG);
      case 'make': return act(C.spawn(s, st.at), TAP);
      case 'site': return act(C.build(s), TAP);
      case 'benchStore': return act(C.benchFromStore(s), TAP);
      case 'truck': { const o = s.orders.find(x => x.slot === st.slot); return !!o && act(C.deliver(s, o.id), TAP); }
      case 'rescue': case 'refill': return act(C.refill(s, st.at), TAP);
      case 'bin': return act(C.recycle(s, st.from), DRAG);
      case 'open': return act(C.open(s, st.at), TAP);
      case 'take': return act(C.takeOut(s, st.key), TAP);
      default: return false;
    }
  };
  // the player's own move: a merge, a machine tap or a ready truck
  const own = () => {
    const r = rand();
    if (r < 0.5) { for (let i = 0; i < C.N; i++) for (let j = i + 1; j < C.N; j++) if (C.canMerge(s.cells[i], s.cells[j]) && !T.overMerge(s, i, j)) return act(C.drop(s, i, j), DRAG); }
    if (r < 0.8) { const g = s.cells.findIndex(x => x?.k === 'gen' && (x.n > 0 || x.h > 0)); if (g >= 0 && C.nearestEmpty(s, g) >= 0) return act(C.spawn(s, g), TAP); }
    const o = s.orders.find(x => C.ready(s, x)); return !!o && act(C.deliver(s, o.id), TAP);
  };
  const manage = () => {
    if (!s.lines || !s.built.includes('robot')) return;
    for (const r of s.robots.filter(x => !x.job)) { const j = C.freeLine(s); if (j) act(C.setJob(s, r.id, j), MANAGE); }
    if (C.autoOpen(s)) for (const c of C.LINE_IDS) if (s.lines[c].target !== 'auto') act(C.setTarget(s, c, 'auto'), MANAGE);
    const busy = [...C.LINE_IDS].find(c => C.workers(s, c).length && C.lineUpCost(s, c) && s.coins >= C.lineUpCost(s, c) + 40);
    if (busy) act(C.upgradeLine(s, busy), MANAGE);
  };
  let nextSnap = 0, idle = 0; const stall = {};
  while (time < MIN * 60) {
    if (time >= nextManage) { manage(); nextManage = time + 60; }
    if (s.choice === 'perk') { act(C.pickPerk(s, C.perkOffer(s)[0]), MANAGE); continue; }
    if (s.choice) { const r = C.choose ? C.choose(s, 0) : null; if (!act(r, TAP)) s.choice = null; continue; }
    // the explicit task ends when it is done or after a while
    if (task && (!T.objective(s, task.key) || taskMoves > 40)) task = null;
    // sometimes the player taps a truck ticket and asks to be guided through that order
    if (!task && rand() < 0.03) { const o = s.orders[Math.floor(rand() * s.orders.length)]; if (o) { task = { key: T.orderKey(s, o.slot), explicit: true }; taskMoves = 0; } }
    // judge what both versions would say right now
    samples++;
    const ro = oldSays(s, task && { key: task.key }), rn = newSays(s, task);
    note('old', conflicts(s, ro, task), ro || {}); note('neu', conflicts(s, rn, task), rn || {});
    by[rn?.by || 'none'] = (by[rn?.by || 'none'] || 0) + 1;
    const plan = G.planStep(s);
    if (!rn && plan && FREE.has(plan.k)) { silent.n++; silent.ex ||= { t: +(time / 60).toFixed(1), plan: plan.k }; }
    if (OUT && time >= nextSnap) { states.push({ seed, t: +(time / 60).toFixed(1), built: s.built.length, launches: s.launches || 0, state: JSON.parse(JSON.stringify(s)) }); nextSnap = time + 150; }
    // play: mostly what the guide says, sometimes on their own
    let ok = false;
    if (task) { ok = doStep(T.nextStep(s, task.key)); taskMoves++; }
    else if (rand() < 0.15) ok = own();
    else if (rn?.k === 'info') { K.skip(s, rn.src.split(':')[1]); ok = true; }
    else if (rn) ok = doStep(rn);
    if (!ok && rn?.src?.startsWith('lesson:')) { K.skip(s, rn.src.split(':')[1]); ok = true; }
    if (!ok) ok = own();
    if (!ok) { stall[(rn?.by || 'none') + ':' + (rn?.k || '-')] = (stall[(rn?.by || 'none') + ':' + (rn?.k || '-')] || 0) + 1; idle++; time += 5; const tk = C.tick(s, 5); if (tk.ok) s = tk.state; }
  }
  return { seed, samples, moves, built: s.built, launches: s.launches || 0, robots: s.robots.length, mile, tally, examples, silent, by, idle, stall, states };
}

const runs = SEEDS.map(run);
const sum = which => runs.reduce((o, r) => { for (const [k, v] of Object.entries(r.tally[which])) o[k] = (o[k] || 0) + v; return o; }, {});
const report = {
  minutes: MIN, seeds: SEEDS, samples: runs.reduce((n, r) => n + r.samples, 0),
  reached: runs.map(r => ({ seed: r.seed, built: r.built.length, launches: r.launches, robots: r.robots, moves: r.moves, idleWaits: r.idle, stall: r.stall, miles: r.mile.slice(0, 12) })),
  conflicts: { v017: sum('old'), v018: sum('neu') },
  examples: { v017: runs[0].examples.old, v018: runs.map(r => r.examples.neu) },
  silentWithHandStep: runs.map(r => r.silent),
  decisions: runs.map(r => r.by)
};
console.log(JSON.stringify(report, null, 1));
if (OUT) writeFileSync(OUT, JSON.stringify(runs.flatMap(r => r.states)));
