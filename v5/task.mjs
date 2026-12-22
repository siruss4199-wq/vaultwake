// Pocket Foundry v0.16: task guidance.
//
// A lesson (coach.mjs) says how a mechanic works. Task guidance helps the player
// finish what they are working on: the next building's contract, a truck order or
// the robot on the Workbench. For every part such an objective needs it can show
//   - the whole chain that makes it: the producer, every level up to the target, and
//     for toys the Toy Press recipe with the level of metal and wood it takes;
//   - which of those parts are on the board right now (and how many);
//   - whether each part is delivered, ready on the board or still missing;
//   - the one next step toward it (make, merge, press, refill, deliver), with its
//     source and destination on the board.
// The step is read from the board every time, never stored, so a player who does
// things in another order is simply guided from where they are.
// Pure functions only: the UI (game.mjs) draws what this module decides.
import * as C from './core.mjs';

const isItem = x => x?.k === 'item';
const GEN_NAME = { toolbox: 'Toolbox', lumber: 'Sawmill', charger: 'Charger' };
export const genName = g => C.machineInfo(g).name || GEN_NAME[g.g];
export const genArt = g => 'gen-' + g.g + (g.lv >= 2 ? Math.min(4, g.lv) : '');
export const name = (c, t) => C.itemName(c, t);
export const plural = w => /s$/.test(w) ? w : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(ch|sh|x)$/.test(w) ? w + 'es' : w + 's';
export const genOf = (s, c) => s.cells.findIndex(x => x?.k === 'gen' && C.GENS[x.g] === c);
export const bonus = s => (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0);
export const count = (s, c, t) => s.cells.reduce((n, x) => n + (isItem(x) && x.c === c && x.t === t ? 1 : 0), 0);
const UNLOCK = { power: 'power', toy: 'toyshop' };
export const unlockName = c => C.PROJECTS.find(p => p.id === UNLOCK[c])?.name || '';

// ---------------------------------------------------------------- objectives
// Everything the player can be working toward, in the order the game puts first:
// the building (the main goal), the robot on the Workbench, then the trucks (optional).
export function objectives(s) {
  const out = [], p = C.nextProject(s);
  // (a district job that only counts something has no parts to list: the goal bar shows its progress)
  if (p && p.needs.length) out.push({ kind: 'site', key: 'site:' + p.id, name: p.name, icon: C.projectIcon(p), needs: C.contract(s).map(n => ({ c: n.c, t: n.t, done: n.done })) });
  const bi = C.bench(s);
  if (bi >= 0) { const bp = C.blueprint(s), load = s.cells[bi].load || []; out.push({ kind: 'bench', key: 'bench:' + s.bp, name: (bp.gold ? 'Golden ' : '') + bp.name, icon: 'bot-' + bp.id, role: bp.role, perk: bp.perk, gold: bp.gold, needs: bp.needs.map((n, k) => ({ c: n.c, t: n.t, done: !!load[k] })) }); }
  for (const o of s.orders) out.push({ kind: 'order', key: 'order:' + o.id, slot: o.slot, name: o.special ? o.name : o.slot === 'truck' ? 'Truck' : o.slot === 'van' ? 'Van' : 'Pickup', icon: o.slot === 'truck' ? 'veh-truck' : 'veh-van', reward: o.reward, special: !!o.special, needs: o.needs.map(n => ({ c: n.c, t: n.t, done: false })) });
  return out;
}
export const objective = (s, key) => objectives(s).find(o => o.key === key) || null;
export const siteKey = s => { const p = C.nextProject(s); return p && p.needs.length ? 'site:' + p.id : null; };
export const benchKey = s => (C.bench(s) >= 0 ? 'bench:' + s.bp : null);
export const orderKey = (s, slot) => { const o = s.orders.find(x => x.slot === slot); return o ? 'order:' + o.id : null; };

// The board cell that answers each need (or -1): exact level; on the Workbench a
// golden part may fit up to two levels early (the same rule as the bench itself).
// v0.17: STORE (-2) when the part is waiting in Storage instead (the site, the Workbench
// and the trucks take it from there directly).
export const STORE = -2;
export function alloc(s, o) {
  const used = new Set(), left = { ...(s.store || {}) };
  const al = o.needs.map((n, k) => {
    if (n.done) return -1;
    const fit = (x, i) => !used.has(i) && (o.kind === 'bench' ? C.fits(x, n, o.gold && k === 0) : isItem(x) && x.c === n.c && x.t === n.t);
    let i = s.cells.findIndex((x, j) => fit(x, j) && (o.kind === 'order' ? x.g : !x.g)); if (i < 0) i = s.cells.findIndex(fit);
    if (i >= 0) used.add(i);
    return i;
  });
  o.needs.forEach((n, k) => { if (n.done || al[k] >= 0 || (o.kind === 'bench' && o.gold && k === 0)) return; if (left[n.c + n.t] > 0) { left[n.c + n.t]--; al[k] = STORE; } });
  return al;
}
// delivered, ready on the board, waiting in Storage, or still to make
export const status = (s, o) => { const al = alloc(s, o); return o.needs.map((n, k) => (n.done ? 'done' : al[k] >= 0 ? 'ready' : al[k] === STORE ? 'stored' : 'missing')); };

// ---------------------------------------------------------------- recipes
// How a part is made, as pictures: for a metal, wood or power part the producer and
// each level from what it makes up to the target; for a toy the press recipe (one
// metal and one wood part of the input level) and the chains of both inputs.
export function chain(s, c, t) {
  const gi = genOf(s, c), g = gi >= 0 ? s.cells[gi] : null, lo = g ? Math.min(t, C.outTier(g)) : 1;
  const parts = [];
  for (let k = lo; k <= t; k++) parts.push({ c, t: k, n: count(s, c, k), target: k === t });
  return { c, t, gen: g ? genArt(g) : 'gen-' + C.CHAINS[c].gen, genName: g ? genName(g) : GEN_NAME[C.CHAINS[c].gen], genAt: gi, locked: gi < 0 ? unlockName(c) || 'later' : null, parts };
}
export function recipe(s, c, t) {
  if (c !== 'toy') return { kind: 'chain', c, t, ...chain(s, c, t) };
  const pi = C.press(s), b = bonus(s), it = t - b;
  return {
    kind: 'press', c, t, press: pi, bonus: b, powered: !!s.powered, inTier: it,
    locked: pi < 0 ? unlockName('toy') : it < 1 ? 'crates' : null,
    toys: count(s, 'toy', t),
    inputs: it >= 1 ? C.PRESS_INPUTS.map(ic => ({ ...chain(s, ic, it), loaded: pi >= 0 && s.cells[pi].load?.[ic] === it })) : []
  };
}
// the board cells that belong to a chain: parts on the way up (below the target) and
// parts at the target level (done: keep them, do not merge them further)
export function chainCells(s, c, t) {
  const up = [], at = [];
  const lines = c === 'toy' ? [['toy', t], ...(t - bonus(s) >= 1 ? C.PRESS_INPUTS.map(ic => [ic, t - bonus(s)]) : [])] : [[c, t]];
  s.cells.forEach((x, i) => {
    if (!isItem(x)) return;
    for (const [lc, lt] of lines) {
      if (x.c !== lc) continue;
      if (x.t === lt && lc === c) at.push(i); else if (x.t <= lt) up.push(i);
    }
  });
  return { up, at };
}

// ---------------------------------------------------------------- the next step
const pairOf = (s, c, t, res) => {
  const xs = s.cells.map((x, i) => (isItem(x) && x.c === c && x.t === t && !res.has(i) ? i : -1)).filter(i => i >= 0);
  if (xs.length < 2) return null;
  xs.sort((a, b) => (s.cells[a].g ? 1 : 0) - (s.cells[b].g ? 1 : 0)); // plain parts first: golden ones pay double
  return [xs[0], xs[1]];
};
const findPart = (s, c, t, res) => { let i = s.cells.findIndex((x, j) => isItem(x) && x.c === c && x.t === t && !x.g && !res.has(j)); if (i < 0) i = s.cells.findIndex((x, j) => isItem(x) && x.c === c && x.t === t && !res.has(j)); return i; };
// a full board: make room first (a merge anywhere, else a spare part to the bin)
function room(s, res) {
  for (let i = 0; i < C.N; i++) for (let j = i + 1; j < C.N; j++) if (!res.has(i) && !res.has(j) && C.canMerge(s.cells[i], s.cells[j])) return { k: 'room', from: i, at: j, c: s.cells[i].c, t: s.cells[i].t };
  let b = -1; s.cells.forEach((x, i) => { if (isItem(x) && !res.has(i) && (b < 0 || x.t < s.cells[b].t)) b = i; });
  return b >= 0 ? { k: 'bin', from: b, bin: true, c: s.cells[b].c, t: s.cells[b].t } : { k: 'stuck' };
}
// One step toward having a part (c, t) on the board. res: cells that must not be used
// (parts already set aside for this objective or the building).
export function makeStep(s, c, t, res = new Set(), depth = 0) {
  if (depth > 3) return { k: 'stuck' };
  if (c === 'toy') {
    // two toys a level lower merge into it: the quickest way when they are there
    const pr = t > 1 && pairOf(s, 'toy', t - 1, res); if (pr) return { k: 'merge', from: pr[0], at: pr[1], c: 'toy', t: t - 1 };
    const pi = C.press(s); if (pi < 0) return { k: 'locked', c, t, why: unlockName('toy') };
    const it = t - bonus(s); if (it < 1) return { k: 'locked', c, t, why: 'crates' };
    const load = s.cells[pi].load || {};
    for (const ic of C.PRESS_INPUTS) { if (load[ic]) continue; const i = findPart(s, ic, it, res); if (i >= 0) return { k: 'press', from: i, at: pi, c: ic, t: it, toy: t }; }
    for (const ic of C.PRESS_INPUTS) if (!load[ic] && C.inStore(s, ic, it) > 0 && C.nearestEmpty(s, 31) >= 0) return { k: 'take', key: ic + it, c: ic, t: it, toy: t, side: ic };
    for (const ic of C.PRESS_INPUTS) if (!load[ic]) { const st = makeStep(s, ic, it, res, depth + 1); return { ...st, toy: t, side: ic }; }
    return { k: 'stuck' };
  }
  const gi = genOf(s, c); if (gi < 0) return { k: 'locked', c, t, why: unlockName(c) || 'later' };
  // merge the highest pair below the target: every such merge is progress, none overshoots
  // (v0.17: or a part of that level waiting in Storage: take it out, the biggest first)
  for (let k = t - 1; k >= 1; k--) {
    const pr = pairOf(s, c, k, res); if (pr) return { k: 'merge', from: pr[0], at: pr[1], c, t: k };
    if (C.inStore(s, c, k) > 0 && C.nearestEmpty(s, 31) >= 0) return { k: 'take', key: c + k, c, t: k };
  }
  const g = s.cells[gi], gift = s.cells.findIndex(x => x?.k === 'gift');
  // a gift crate on the floor is a free part: open it before making more (not in the very
  // first task, which teaches the machine; always once the machine is empty)
  if (gift >= 0 && s.built.length > 0) return { k: 'open', at: gift };
  if (g.n > 0 || g.h > 0) return C.nearestEmpty(s, gi) < 0 ? room(s, res) : { k: 'make', at: gi, c, t: C.genTier(s, g) };
  if (gift >= 0) return { k: 'open', at: gift };
  const f = C.bestFuel(s, gi); if (f >= 0 && !res.has(f)) return { k: 'fuel', from: f, at: gi, c: s.cells[f].c, t: s.cells[f].t };
  if (C.rescue(s, gi)) return { k: 'rescue', at: gi };
  return { k: 'refill', at: gi, cost: C.refillCost(s, gi) };
}
// parts the building and the robot are holding on to (a truck task never spends them)
function planCells(s) {
  const res = new Set();
  for (const o of objectives(s)) if (o.kind !== 'order') alloc(s, o).forEach(i => { if (i >= 0) res.add(i); });
  return res;
}
// The next step toward finishing an objective (key), or { k: 'done' } once it is gone
// (built, sold, assembled). first: the need the player asked about, tried first.
export function nextStep(s, key, first = -1) {
  const o = objective(s, key); if (!o) return { k: 'done' };
  const al = alloc(s, o), st = status(s, o);
  const base = { key, kind: o.kind, name: o.name, total: o.needs.length, left: st.filter(x => x !== 'done').length, ready: st.filter(x => x === 'ready' || x === 'stored').length };
  // what is ready goes in now: the site and the Workbench take parts one by one, a truck takes the whole order
  if (o.kind === 'site') { const k = al.findIndex(i => i >= 0 || i === STORE); if (k >= 0) return { ...base, k: 'site', need: k, from: al[k], pin: true, c: o.needs[k].c, t: o.needs[k].t, store: al[k] === STORE }; }
  if (o.kind === 'site' && C.canPay(s)) return { ...base, k: 'site', need: 0, from: -1, pin: true, c: o.needs[0].c, t: o.needs[0].t };
  if (o.kind === 'bench') { const k = al.findIndex(i => i >= 0); if (k >= 0) return { ...base, k: 'bench', need: k, from: al[k], at: C.bench(s), c: s.cells[al[k]].c, t: s.cells[al[k]].t }; }
  if (o.kind === 'bench') { const k = al.findIndex(i => i === STORE); if (k >= 0) return { ...base, k: 'benchStore', need: k, from: -1, at: C.bench(s), c: o.needs[k].c, t: o.needs[k].t, store: true }; }
  if (o.kind === 'order' && st.every(x => x === 'ready' || x === 'stored')) return { ...base, k: 'truck', slot: o.slot, from: al[0], reward: o.reward, need: 0, c: o.needs[0].c, t: o.needs[0].t };
  const res = new Set([...al.filter(i => i >= 0), ...(o.kind === 'order' ? planCells(s) : [])]);
  const todo = o.needs.map((_, k) => k).filter(k => st[k] === 'missing');
  if (first >= 0 && todo.includes(first)) todo.unshift(...todo.splice(todo.indexOf(first), 1));
  // v0.18: a paid refill only when no other part of this objective can be worked on for free
  let held = null, paid = null;
  for (const k of todo) {
    const n = o.needs[k];
    // a golden edition's first slot takes only a golden part: those turn up by chance, they cannot be made
    if (o.kind === 'bench' && o.gold && k === 0) { held ||= { ...base, k: 'golden', c: n.c, t: n.t, need: k, goal: { c: n.c, t: n.t } }; continue; }
    const step = makeStep(s, n.c, n.t, res);
    const out = { ...base, ...step, need: k, goal: { c: n.c, t: n.t } };
    if (step.k === 'refill' && k !== first) { paid ||= out; continue; }
    if (step.k !== 'locked' && step.k !== 'stuck') return out;
    held ||= out;
  }
  return paid || held || { ...base, k: 'stuck' };
}

// ---------------------------------------------------------------- words
// The step as one short instruction, and the part it is for.
export function stepText(s, st) {
  const g = st.at >= 0 && s.cells[st.at]?.k === 'gen' ? s.cells[st.at] : null;
  switch (st.k) {
    case 'merge': return `Merge two ${plural(name(st.c, st.t))}`;
    case 'make': return `Tap the ${genName(g)} for ${plural(name(st.c, st.t))}`;
    case 'press': return `Drop the ${name(st.c, st.t)} in the Toy Press`;
    case 'site': if (C.onLot(s)) return st.ready >= st.left ? `Tap the building site: finish ${/^Rocket Launch/.test(st.name) ? '' : 'the '}${st.name}` : `Put the ${name(st.c, st.t)} on the building site${st.store ? ' (tap it: it comes from Storage)' : ''}`;
      return st.ready >= st.left ? `Tap the pin: finish ${/^Rocket Launch/.test(st.name) ? '' : 'the '}${st.name}` : `Tap the pin: deliver the ${name(st.c, st.t)}${st.store ? ' from Storage' : ''}`;
    case 'benchStore': return `Tap the Workbench: fit the ${name(st.c, st.t)} from Storage`;
    case 'bench': return `Drop the ${name(st.c, st.t)} on the Workbench`;
    case 'truck': return `Tap the ${st.name.toLowerCase()}: sell for ${st.reward} coins`;
    case 'fuel': return `Drop the ${name(st.c, st.t)} on the ${genName(g)}`;
    case 'rescue': return `Tap the empty ${genName(g)}: a free batch`;
    case 'refill': return `Tap the empty ${genName(g)}: refill`;
    case 'room': return `Board full: merge two ${plural(name(st.c, st.t))}`;
    case 'bin': return 'Board full: drag a spare part to the bin';
    case 'open': return 'Tap the gift crate: a free part';
    case 'take': return `Take the ${name(st.c, st.t)} out of Storage`;
    case 'upgrade': return `Drop the ${name(st.c, st.t)} on the ${genName(g)}: a permanent upgrade`;
    case 'golden': return `Needs a golden ${name(st.c, st.t)}: they turn up in merges and gifts`;
    case 'locked': return st.why === 'crates' ? 'Find it in crates and gifts' : `Unlocks with the ${st.why}`;
    default: return 'Keep merging';
  }
}
// what the step gives (the result of the move)
export function stepGets(s, st) {
  switch (st.k) {
    case 'merge': case 'room': return st.c + (st.t + 1);
    case 'make': case 'take': return st.c + st.t;
    case 'open': return 'mach-gift';
    case 'press': return 'toy' + (st.toy || st.t + bonus(s));
    case 'site': return C.projectIcon(C.nextProject(s));
    case 'bench': case 'benchStore': return 'mach-bench';
    case 'truck': return 'world-coin';
    case 'fuel': case 'rescue': case 'refill': { const g = s.cells[st.at]; return g ? C.GENS[g.g] + C.genTier(s, g) : 'world-coin'; }
    default: return null;
  }
}
// The lesson each step teaches the first time (its id in coach.mjs) and the line it adds.
export const TEACH = {
  merge: ['merge', 'Two the same make one part a level higher'],
  room: ['merge', 'Two the same make one part a level higher'],
  make: ['make', 'Each tap makes a pair. The dots are taps left'],
  site: ['build', 'Buildings are made from the parts you craft'],
  press: ['press', 'Metal + wood make a toy. Toy level = the lower part'],
  bench: ['bench', 'Fill every slot and a robot helper is built'],
  benchStore: ['bench', 'Fill every slot and a robot helper is built'],
  truck: ['truck', 'Coins pay for refills. Trucks are optional'],
  rescue: ['rescue', 'You can never get stuck: this batch is free'],
  refill: ['refill', 'Coins buy a full batch'],
  fuel: ['fuel', 'Power is fuel: it refills a metal or wood batch'],
  open: ['gift', 'Gifts hold a free part, sometimes two'],
  bin: ['bin', 'It frees a space and pays a coin or two']
};
// 1.0: machines never run dry and coins raise buildings, so two lines say something else
export const teachOf = (s, k) => (C.v1(s) && k === 'make' ? ['make', 'Every tap makes a pair, free'] : C.v1(s) && k === 'truck' ? ['truck', 'Coins raise your buildings and robots'] : TEACH[k] || []);
// the why: which objective this part is for, and how far along it is
export function purpose(s, st) {
  const o = objective(s, st.key); if (!o) return '';
  const part = st.goal ? name(st.goal.c, st.goal.t) : st.c ? name(st.c, st.t) : '';
  if (o.kind === 'order') return `Optional: pays ${o.reward} coins`;
  return `Goal: ${part} for the ${o.name}`;
}
// A part on the board: what is it on its way to? The first objective (building,
// robot, then trucks) that needs this part or a bigger one of its line (or a toy it
// can be pressed into). exact: it is the needed part itself (keep it).
export function forWhat(s, x) {
  if (!isItem(x)) return null;
  for (const o of objectives(s)) for (const n of o.needs) {
    if (n.done) continue;
    if (n.c === x.c && x.t <= n.t) return { o, n, exact: x.t === n.t };
    if (n.c === 'toy' && C.PRESS_INPUTS.includes(x.c) && x.t <= n.t - bonus(s)) return { o, n, exact: false, press: true };
  }
  return null;
}

// ---------------------------------------------------------------- the over-merge guard
// How many of each part the plan and the trucks are waiting for (still missing).
export function demand(s) {
  const d = {};
  for (const o of objectives(s)) o.needs.forEach(n => { if (!n.done) d[n.c + n.t] = (d[n.c + n.t] || 0) + 1; });
  return d;
}
// Would merging these two parts use up a part something needs, for a bigger part
// nothing needs? Returns { c, t, for: name } to warn about, or null.
export function overMerge(s, from, to) {
  const a = s.cells[from], b = s.cells[to];
  if (!C.canMerge(a, b)) return null;
  const d = demand(s), have = count(s, a.c, a.t), want = d[a.c + a.t] || 0;
  if (!want || have - 2 >= want) return null;
  // the merge is progress toward a bigger part of this line that something needs: a good merge
  for (let t = a.t + 1; t <= C.MAX_TIER; t++) if ((d[a.c + t] || 0) > count(s, a.c, t)) return null;
  // v0.18: or toward a toy something needs (metal and wood go into the press at the toy level, less the bonus)
  if (C.PRESS_INPUTS.includes(a.c)) for (let t = a.t + 1; t <= C.MAX_TIER; t++) if ((d['toy' + (t + bonus(s))] || 0) > count(s, 'toy', t + bonus(s))) return null;
  const o = objectives(s).find(x => x.needs.some(n => !n.done && n.c === a.c && n.t === a.t));
  return { c: a.c, t: a.t, for: o.kind === 'order' ? `the ${o.name.toLowerCase()}` : `the ${o.name}` };
}

// ---------------------------------------------------------------- first tasks
// The tasks the tutorial walks through from start to finish, once each: the first
// building, the first robot, the first truck order. Each is skipped when the player
// has already done it on their own.
export const FIRST = [
  { id: 'task-site', key: s => (!s.built.length ? siteKey(s) : null), done: s => s.built.length > 0 },
  { id: 'task-bench', key: s => (!s.robots.length && s.built.length ? benchKey(s) : null), done: s => s.robots.length > 0 },
  { id: 'task-truck', key: s => { if (!(s.built.length && (s.robots.length || C.bench(s) < 0) && !(s.stats.delivered > 0))) return null; const k = easiestOrder(s), o = k && objective(s, k); return o && !usesPlan(s, o) ? k : null; }, done: s => s.stats.delivered > 0 }
];
// the order that is quickest to finish (fewest starter parts of work still missing);
// one that still needs making comes first, so the first one teaches the whole order
export function easiestOrder(s) {
  let best = null, bw = Infinity;
  for (const o of objectives(s)) {
    if (o.kind !== 'order') continue;
    const st = status(s, o), w = o.needs.reduce((n, q, k) => n + (st[k] === 'missing' ? C.value(q.t) * (q.c === 'toy' ? 2 : 1) : 0), 0) + (o.special ? 4 : 0) + (st.every(x => x !== 'missing') ? 100 : 0) + (usesPlan(s, o) ? 300 : 0);
    if (w < bw) { bw = w; best = o.key; }
  }
  return best;
}
// v0.18: would this truck take a part the building or the robot is counting on (as it is, or on its way up)?
function usesPlan(s, o) {
  const raw = s.orders.find(x => 'order:' + x.id === o.key), cs = raw && C.orderCells(s, raw);
  return !!cs && cs.some(i => { const f = forWhat(s, s.cells[i]); return f && f.o.kind !== 'order'; });
}
export function firstTask(s) {
  if (!s.tut || s.tut.off) return null;
  for (const f of FIRST) {
    if (s.tut.done[f.id]) continue;
    if (f.done(s)) { s.tut.done[f.id] = 1; continue; }
    const key = f.key(s); if (key) return { id: f.id, key };
  }
  return null;
}
