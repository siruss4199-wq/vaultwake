// Pocket Foundry v0.15: the tutorial coach.
//
// Hints and tutorials are different things. A hint (the goal chip, the pointing hand)
// says what to do next. A lesson says how a mechanic works and why it matters, at
// the moment the mechanic first matters, on the real things on the board:
//   - the source and the destination of the action are highlighted;
//   - a small demonstration shows it in pictures (part + part = bigger part);
//   - one short line says what to do, one why, and what you get;
//   - it ends when the player actually does it (with a confirmation), never by a timer.
// Lessons are read from the state, never scripted: one done out of order (or before
// it was ever shown) is marked learned silently, so nobody repeats a routine action
// for the tutorial's sake. Info lessons (things to know, not to do) close on a tap or
// after a few seconds. Everything is saved in state.tut, so a new game starts over.
// Pure functions only: the UI (game.mjs) draws what this module decides.
import * as C from './core.mjs';

const st = (s, k) => s.stats?.[k] || 0;
const gens = s => s.cells.map((x, i) => (x?.k === 'gen' ? i : -1)).filter(i => i >= 0);
const genAt = (s, g) => s.cells.findIndex(x => x?.k === 'gen' && x.g === g);
export const genArt = x => 'gen-' + x.g + (x.lv >= 2 ? Math.min(4, x.lv) : '');
const GEN_NAME = { toolbox: 'Toolbox', lumber: 'Sawmill', charger: 'Charger' };
const genName = x => C.machineInfo(x).name || GEN_NAME[x.g];
const item = x => x.c + x.t;
const name = (c, t) => C.itemName(c, t);
const has = (s, id) => s.built.includes(id);
const empties = s => s.cells.filter(x => !x).length;
const readyOrder = s => s.orders.find(o => C.ready(s, o));
const BOX_ART = { gear: 'box-gear', crate: 'box-crate', power: 'box-power', toy: 'box-toy' };
export const boxArt = x => (x.hp > 1 ? 'mach-ironbox' : BOX_ART[x.c] || 'world-mystery');
const PRESS_SIDE = ['gear', 'crate'];

// the merge the player would most likely want right now (toward the plan first)
function mergePair(s) {
  const a = C.nextAction(s);
  if (a?.k === 'merge') return a.pair;
  return C.hintPair(s);
}
// a part to drop into the press (the lowest one that fits an empty side)
function pressPart(s) {
  const p = C.press(s); if (p < 0) return -1;
  const a = C.nextAction(s); if (a?.k === 'press') return a.from;
  let best = -1;
  s.cells.forEach((x, i) => { if (x?.k === 'item' && PRESS_SIDE.includes(x.c) && !s.cells[p].load[x.c] && !x.g && (best < 0 || x.t < s.cells[best].t)) best = i; });
  return best;
}
// the part a Wild Wrench helps most: one level short of what the plan needs, else the biggest part
function wrenchTarget(s) {
  const w = C.planWants(s);
  let i = s.cells.findIndex(x => x?.k === 'item' && w.some(n => n.c === x.c && n.t === x.t + 1));
  if (i < 0) s.cells.forEach((x, k) => { if (x?.k === 'item' && x.t < C.MAX_TIER && (i < 0 || x.t > s.cells[i].t)) i = k; });
  return i;
}
const emptyGen = (s, paid) => gens(s).find(i => { const g = s.cells[i]; return !(g.n > 0) && !(g.h > 0) && (paid ? !C.rescue(s, i) && s.coins >= C.refillCost(s, i) : C.rescue(s, i)); });

// Each lesson: when it applies (when), when it counts as learned (done: read from
// the stats, so doing it early counts), where it points (focus: a source cell `from`,
// a destination cell `at`, or a place: the build pin, the goal bar, a truck, the bin,
// the Pup), a picture (demo: art keys with + = → between them) and three short lines.
// kind 'do' waits for the action; kind 'info' closes on a tap or after a few seconds.
// past(s): progress that makes an info lesson old news (for saves from before v0.15).
export const LESSONS = [
  {
    id: 'rescue', kind: 'do', topic: 'rescue',
    when: s => emptyGen(s, false) !== undefined,
    done: s => st(s, 'rescues') > 0,
    focus: s => ({ at: emptyGen(s, false) }),
    demo: (s, f) => [genArt(s.cells[f.at]), '=', C.GENS[s.cells[f.at].g] + '1', C.GENS[s.cells[f.at].g] + '1'],
    text: s => ({ do: 'Out of coins? Tap the empty machine', why: 'You can never get stuck: this batch is free', get: `${C.RESCUE_PAIRS} free pairs` }),
    ok: 'Free batch! Trucks pay for full ones'
  },
  {
    id: 'merge', kind: 'do', topic: 'merge',
    when: s => !!mergePair(s),
    done: s => st(s, 'manual') > 0,
    focus: s => { const p = mergePair(s); return p && { from: p[0], at: p[1] }; },
    demo: (s, f) => { const x = s.cells[f.from]; return [item(x), '+', item(x), '=', x.c + (x.t + 1)]; },
    text: (s, f) => { const x = s.cells[f.from]; return { do: 'Drag a part onto its twin', why: 'Two the same make one part a level higher', get: name(x.c, x.t + 1) }; },
    ok: 'Merged! Every part grows up to level 7'
  },
  {
    id: 'build', kind: 'do', topic: 'build',
    when: s => !!C.nextProject(s) && C.siteCells(s).length > 0,
    done: s => st(s, 'supplied') > 0,
    focus: s => ({ from: C.siteCells(s)[0][1], pin: true }),
    demo: (s, f) => [item(s.cells[f.from]), '→', C.projectIcon(C.nextProject(s))],
    text: s => ({ do: C.onLot(s) ? 'Drag it onto the building site' : 'Tap the pin to deliver it', why: 'Every building is made from parts you craft', get: C.nextProject(s).name }),
    ok: s => { const left = C.contract(s).filter(n => !n.done).length; return s.site && left ? `Delivered! ${left} more part${left > 1 ? 's' : ''}: see the top bar` : 'Built! Each building changes the factory'; }
  },
  {
    id: 'gift', kind: 'do', topic: 'crates',
    when: s => s.cells.some(x => x?.k === 'gift'),
    done: s => st(s, 'gifts') > 0,
    focus: s => ({ at: s.cells.findIndex(x => x?.k === 'gift') }),
    demo: (s, f) => ['mach-gift', '→', item(s.cells[f.at])],
    text: (s, f) => ({ do: 'Tap the gift crate', why: 'Gifts hold a free part, sometimes two', get: name(s.cells[f.at].c, s.cells[f.at].t) }),
    ok: 'A free part!'
  },
  {
    id: 'make', kind: 'do', topic: 'make',
    when: s => C.nextAction(s)?.k === 'make',
    done: s => st(s, 'taps') > 0,
    focus: s => ({ at: C.nextAction(s).at }),
    demo: (s, f) => { const g = s.cells[f.at], c = C.GENS[g.g] + C.genTier(s, g); return [genArt(g), '=', c, c]; },
    text: (s, f) => ({ do: `Tap the ${genName(s.cells[f.at])} for parts`, why: C.v1(s) ? 'Every tap makes a pair, free' : 'Each tap makes a pair. The dots are taps left', get: 'A pair to merge' }),
    ok: 'A pair! Now merge them'
  },
  {
    id: 'press', kind: 'do', topic: 'press',
    when: s => C.press(s) >= 0 && pressPart(s) >= 0,
    done: s => st(s, 'toys') > 0,
    focus: s => ({ from: pressPart(s), at: C.press(s) }),
    demo: s => { const b = s.powered ? 1 : 0; return ['gear2', '+', 'crate2', '=', 'toy' + (2 + b)]; },
    text: s => ({ do: 'Drop a metal and a wood part in the press', why: 'Toy level = the lower of the two parts' + (s.powered ? ', +1 powered' : ''), get: 'A toy' }),
    ok: 'A toy! Bigger parts make bigger toys'
  },
  {
    id: 'bench', kind: 'do', topic: 'robots',
    when: s => C.bench(s) >= 0 && !s.robots.length,
    done: s => st(s, 'slotted') > 0 || s.robots.length > 0,
    focus: s => { const bi = C.bench(s), f = s.cells.findIndex(x => C.benchSlot(s, x) >= 0); return f >= 0 ? { from: f, at: bi } : { at: bi, wait: true }; },
    demo: s => { const b = C.blueprint(s); return [...b.needs.flatMap((n, k) => (k ? ['+', n.c + n.t] : [n.c + n.t])), '=', 'bot-' + b.id]; },
    text: (s, f) => { const b = C.blueprint(s); return { do: f.wait ? 'Make these parts for the Workbench' : 'Drop it on the Workbench', why: 'Fill every slot and a robot helper is built', get: `${b.name}, the ${b.role}` }; },
    ok: s => { const bi = C.bench(s); if (bi < 0 || s.robots.length) return 'Robot built!'; const l = s.cells[bi].load; return `${l.filter(Boolean).length}/${l.length} in! Fill the rest`; }
  },
  {
    id: 'refill', kind: 'do', topic: 'make',
    when: s => emptyGen(s, true) !== undefined,
    done: s => st(s, 'refills') - st(s, 'rescues') > 0,
    focus: s => ({ at: emptyGen(s, true) }),
    demo: (s, f) => ['world-coin', '→', genArt(s.cells[f.at])],
    text: (s, f) => ({ do: 'Tap the empty machine to refill it', why: `A full batch costs ${C.refillCost(s, f.at)} coins`, get: `${C.HOPPER[s.cells[f.at].lv || 1]} more pairs` }),
    ok: 'Refilled! Coins come from trucks'
  },
  {
    id: 'fuel', kind: 'do', topic: 'power',
    when: s => has(s, 'power') && gens(s).some(i => { const g = s.cells[i]; return g.g !== 'charger' && !(g.n > 0) && !(g.h > 0) && C.bestFuel(s, i) >= 0; }),
    done: s => st(s, 'fueled') > 0,
    focus: s => { const g = gens(s).find(i => { const x = s.cells[i]; return x.g !== 'charger' && !(x.n > 0) && !(x.h > 0) && C.bestFuel(s, i) >= 0; }); return { from: C.bestFuel(s, g), at: g }; },
    demo: (s, f) => [item(s.cells[f.from]), '→', genArt(s.cells[f.at])],
    text: (s, f) => ({ do: `Drop the power part on the ${genName(s.cells[f.at])}`, why: 'Power is fuel: it refills a metal or wood batch', get: (n => `+${n} pair${n > 1 ? 's' : ''}, no coins`)(Math.min(C.FUEL(s.cells[f.from].t), C.HOPPER[s.cells[f.at].lv || 1])) }),
    ok: 'Refuelled! Power saves coins'
  },
  {
    id: 'upgrade', kind: 'do', topic: 'upgrade', skip: 'Later',
    when: s => s.built.length > 0 && gens(s).some(i => s.cells.some(y => C.fitsMachine(s, y, i))),
    done: s => st(s, 'upgrades') > 0,
    focus: s => { const g = gens(s).find(i => s.cells.some(y => C.fitsMachine(s, y, i))); return { from: s.cells.findIndex(y => C.fitsMachine(s, y, g)), at: g }; },
    demo: (s, f) => { const g = s.cells[f.at]; return [item(s.cells[f.from]), '→', genArt(g), '=', genArt({ ...g, lv: (g.lv || 1) + 1 })]; },
    text: (s, f) => { const g = s.cells[f.at], nx = C.MACHINES[g.g][(g.lv || 1) + 1]; return { do: `Drop it on the ${genName(g)}`, why: `A permanent upgrade: ${C.machineDoes(s, g, (g.lv || 1) + 1).toLowerCase()}`, get: nx.name }; },
    ok: 'Upgraded for good!'
  },
  {
    id: 'truck', kind: 'do', topic: 'trucks',
    when: s => { const o = readyOrder(s); if (!o) return false; return !!C.spareOrder(s) || s.built.length > 0 || gens(s).some(i => !(s.cells[i].n > 0) && !(s.cells[i].h > 0)); },
    done: s => st(s, 'delivered') > 0,
    focus: s => { const o = C.spareOrder(s) || readyOrder(s); return { slot: o.slot, from: (C.orderCells(s, o) || [-1])[0] }; },
    demo: (s, f) => [item(s.cells[f.from]), '→', 'world-coin'],
    text: (s, f) => { const o = s.orders.find(x => x.slot === f.slot); return { do: 'Tap a ready truck to sell', why: C.v1(s) ? 'Coins raise your buildings and robots' : 'Coins pay for refills. Building parts come first', get: `+${o.reward} coins` }; },
    ok: s => (C.v1(s) ? 'Sold! Coins raise your buildings' : 'Sold! Coins buy refills')
  },
  {
    id: 'wrench', kind: 'do', topic: 'crates',
    when: s => s.cells.some(x => x?.k === 'tool' && x.tool === 'wrench') && wrenchTarget(s) >= 0,
    done: s => st(s, 'wrenched') > 0,
    focus: s => ({ from: s.cells.findIndex(x => x?.k === 'tool' && x.tool === 'wrench'), at: wrenchTarget(s) }),
    demo: (s, f) => { const x = s.cells[f.at]; return ['mach-wrench', '→', item(x), '=', x.c + (x.t + 1)]; },
    text: () => ({ do: 'Drop the Wild Wrench on a part', why: 'It raises any part one level', get: 'A free level' }),
    ok: 'Level up, no merge needed!'
  },
  {
    id: 'capsule', kind: 'do', topic: 'crates',
    when: s => s.cells.some(x => x?.k === 'tool' && x.tool === 'capsule'),
    done: s => st(s, 'capsules') > 0,
    focus: s => ({ at: s.cells.findIndex(x => x?.k === 'tool' && x.tool === 'capsule') }),
    demo: () => ['mach-capsule', '=', 'gear2', 'crate1', 'gear1'],
    text: () => ({ do: 'Tap the Surprise Capsule', why: 'Three parts pop out', get: '3 parts' }),
    ok: 'Surprise!'
  },
  {
    id: 'box', kind: 'do', topic: 'crates',
    when: s => (s.built.length > 0 || st(s, 'merges') >= 3) && s.cells.some(x => x?.k === 'box' && !(x.hp > 1)),
    done: s => st(s, 'reveals') > 0,
    focus: s => ({ at: s.cells.findIndex(x => x?.k === 'box' && !(x.hp > 1)) }),
    demo: (s, f) => { const x = s.cells[f.at]; return [boxArt(x), '→', item(x)]; },
    text: (s, f) => ({ do: 'Merge right next to a sealed crate', why: 'The merge breaks it open', get: name(s.cells[f.at].c, s.cells[f.at].t) }),
    ok: 'Opened!'
  },
  {
    id: 'iron', kind: 'info', topic: 'crates',
    when: s => s.cells.some(x => x?.k === 'box' && x.hp > 1),
    done: s => st(s, 'cracked') > 0,
    focus: s => ({ at: s.cells.findIndex(x => x?.k === 'box' && x.hp > 1) }),
    demo: (s, f) => ['mach-ironbox', '→', item(s.cells[f.at])],
    text: (s, f) => ({ do: 'Iron crates take two merges beside them', why: 'The first cracks the lock, the second opens it', get: name(s.cells[f.at].c, s.cells[f.at].t) })
  },
  {
    id: 'special', kind: 'info', topic: 'trucks',
    when: s => s.orders.some(o => o.special),
    done: s => st(s, 'specials') > 0,
    past: s => has(s, 'warehouse'),
    focus: s => ({ slot: s.orders.find(o => o.special).slot }),
    demo: s => { const o = s.orders.find(x => x.special); return [...o.needs.flatMap((n, k) => (k ? ['+', n.c + n.t] : [n.c + n.t])), '→', 'mach-gift']; },
    text: s => { const o = s.orders.find(x => x.special); return { do: `Golden truck: ${o.name}`, why: 'A mix of parts. Pays more, plus a gift crate', get: `${o.reward} coins + gift` }; }
  },
  {
    id: 'power', kind: 'info', topic: 'power',
    when: s => has(s, 'power') && genAt(s, 'charger') >= 0,
    past: s => has(s, 'robot'),
    focus: s => ({ at: genAt(s, 'charger') }),
    demo: () => ['gen-charger', '=', 'power1', 'power1'],
    text: () => ({ do: 'The Charger makes power parts', why: 'Power builds what comes next, and refuels machines', get: 'Power parts' })
  },
  {
    id: 'powered', kind: 'info', topic: 'press',
    when: s => s.powered && C.press(s) >= 0 && !!s.tut?.done?.power,
    past: s => has(s, 'robot'),
    focus: s => ({ at: C.press(s) }),
    demo: () => ['gear2', '+', 'crate2', '=', 'toy3'],
    text: () => ({ do: 'Your Toy Press is powered now', why: 'Every toy comes out one level higher', get: 'Bigger toys' })
  },
  {
    id: 'arm', kind: 'info', topic: 'advanced',
    when: s => has(s, 'robot'),
    done: s => st(s, 'robot') > 0,
    past: s => has(s, 'machine'),
    focus: s => ({ at: gens(s)[0] }),
    demo: () => ['gear1', '+', 'gear1', '=', 'gear2'],
    text: () => ({ do: 'Robot Line: an arm now helps', why: 'New parts merge into a matching level 1 part by themselves', get: 'Less merging' })
  },
  {
    id: 'trade', kind: 'info', topic: 'advanced',
    when: s => has(s, 'machine') && !s.choice,
    done: s => gens(s).some(i => s.cells[i].lv >= 4),
    past: s => has(s, 'warehouse'),
    focus: s => ({ at: gens(s).find(i => s.cells[i].lv >= 3) ?? gens(s)[0] }),
    demo: () => ['gear5', '→', 'gen-toolbox3', '=', 'gen-toolbox4'],
    text: () => ({ do: 'Machines can learn a trade now', why: 'Give a level 3 machine a level 5 part of its line', get: 'Forge, Packer or Grid' })
  },
  {
    id: 'warehouse', kind: 'info', topic: 'advanced',
    when: s => has(s, 'warehouse'),
    past: s => has(s, 'rocket'),
    focus: s => (s.orders.some(o => o.slot === 'pickup') ? { slot: 'pickup' } : {}),
    demo: () => ['icon-warehouse', '=', 'mach-ironbox', '+', 'world-coin'],
    text: () => ({ do: 'Warehouse: a third truck', why: 'More orders at once, and iron crates full of parts', get: 'More coins' })
  },
  // v0.17: the Robot Line opens production lines; robots are workers
  {
    id: 'lines', kind: 'do', topic: 'factory',
    when: s => s.built.includes('robot') && !!s.lines,
    done: s => C.lean(s) || st(s, 'assigned') > 0 || !!s.tut.done.lines, // lean: robots take lines on their own, the street shows it
    focus: () => ({ factory: true }),
    demo: s => ['bot-' + (s.robots[0]?.id || 'pup'), '→', 'gen-toolbox', '=', 'gear3', 'gear3'],
    text: () => ({ do: 'Tap Factory: robots run lines', why: 'A robot on a line makes parts into Storage, even while you are away', get: 'Parts without tapping' }),
    ok: 'Your robots work for you now'
  },
  {
    id: 'plan', kind: 'info', topic: 'plan',
    when: s => s.built.length > 0 && !!C.nextProject(s) && (s.robots.length > 0 || s.built.length > 1),
    past: s => s.built.length > 2,
    focus: () => ({ goal: true }),
    demo: s => [...s.built.slice(-1).map(id => 'icon-' + id), '→', C.projectIcon(C.nextProject(s)), '→', 'icon-rocket'],
    text: s => ({ do: 'Top bar, then Rocket Plan', why: 'Six buildings to a rocket', get: `Next: ${C.nextProject(s).name}` }),
    ok: 'The top bar always has the plan'
  },
  // the Pup's job is seen at a sale: taught at the first sale after it is built
  {
    id: 'bot-pup', kind: 'do', topic: 'robots',
    when: s => C.hasBot(s, 'pup') && !!readyOrder(s),
    done: s => st(s, 'fetched') > 0,
    past: s => s.robots.length > 1,
    focus: s => { const o = C.spareOrder(s) || readyOrder(s); return { slot: o.slot, mascot: true }; },
    demo: () => ['world-coin', '→', 'bot-pup', '=', 'gear1', 'gear1'],
    text: () => ({ do: 'Sell to a truck, then watch your Pup', why: 'After each sale it runs a machine for you', get: 'A free pair' }),
    ok: 'Fetch! A free pair after every sale'
  },
  ...C.BLUEPRINTS.filter(b => b.id !== 'pup').map(b => ({
    id: 'bot-' + b.id, kind: 'info', topic: 'robots',
    when: s => C.hasBot(s, b.id),
    past: s => s.robots.length > 1 + C.BLUEPRINTS.indexOf(b),
    focus: () => ({}),
    demo: () => ['bot-' + b.id],
    text: () => ({ do: `${b.name} is working`, why: b.perk, get: '' })
  })),
  {
    id: 'bin', kind: 'info', topic: 'make',
    when: s => s.built.length > 0 && empties(s) <= 5,
    done: s => st(s, 'recycled') > 0,
    focus: () => ({ bin: true }),
    demo: () => ['gear1', '→', 'world-coin'],
    text: () => ({ do: 'Board full? Drag a spare part to the bin', why: 'It frees a space and pays a coin or two', get: 'Room to work' })
  },
  {
    id: 'swap', kind: 'info', topic: 'trucks',
    when: (s, ui) => !!ui?.swap,
    done: s => st(s, 'swapped') > 0,
    focus: (s, ui) => ({ slot: ui.swap }),
    demo: () => ['veh-truck', '→', 'veh-van'],
    text: () => ({ do: 'Tap ↻ to swap a slow truck', why: 'Free: a quicker job arrives', get: 'A new order' })
  }
];
export const byId = Object.fromEntries(LESSONS.map(l => [l.id, l]));

const learned = (s, l) => !!s.tut?.done?.[l.id] || !!l.done?.(s);
// A lesson ready to show: its card (demo, lines) and its targets on the real board.
export function card(s, id, ui = {}) {
  const l = byId[id]; if (!l) return null;
  let f = null;
  try { f = l.when(s, ui) ? l.focus(s, ui) : null; } catch { f = null; }
  const live = !!f && !Object.entries(f).some(([k, v]) => ['from', 'at'].includes(k) && (v === undefined || v < 0));
  const tf = live ? f : {};
  let demo, text;
  try { demo = l.demo(s, tf); text = l.text(s, tf); } catch { demo = null; text = null; }
  if (!demo || !text) { const g = GUIDE.find(e => e.replay === id); if (!g) return null; demo = g.demo; text = { do: g.title, why: g.text, get: '' }; }
  return { id, kind: l.kind, topic: l.topic, focus: tf, live, demo, ...text, skip: l.skip || (l.kind === 'info' ? 'Got it' : 'Skip') };
}
// The one lesson to show now, or null (tutorials off, or nothing new applies).
// v0.26 B: cards whose message the visible links already carry (unlock icons, making bubble, machine tags)
const B_SHOWN = new Set(['plan', 'power', 'powered', 'lines', 'fuel', 'swap']);
// 1.0: lessons about things that are gone, or that the screen shows by itself
const V1_GONE = new Set(['rescue', 'refill', 'fuel', 'iron', 'arm', 'trade', 'warehouse', 'plan', 'power', 'powered', 'lines', 'swap', 'bot-pup']);
export function pick(s, ui = {}, hold = {}) {
  if (!s.tut || s.tut.off) return null;
  for (const l of LESSONS) {
    if (learned(s, l) || hold[l.id]) continue;
    if (C.lean(s) && l.kind === 'info') continue; // v0.26: the world shows it; no explanation card
    if (C.v1(s) && (V1_GONE.has(l.id) || (l.kind === 'info' && l.id.startsWith('bot-')))) continue;
    if (s.cx === 'b' && (B_SHOWN.has(l.id) || (l.kind === 'info' && l.id.startsWith('bot-')))) continue; // v0.26 B: the links on screen say it
    let ok = false; try { ok = !!l.when(s, ui); } catch { ok = false; }
    if (!ok) continue;
    const c = card(s, l.id, ui);
    if (c?.live) return c;
  }
  return null;
}
// After every move: lessons whose action the player has now done are learned (also when
// done before they were ever shown). Returns the newly learned ids. Mutates s.tut.
export function settle(s) {
  if (!s.tut) return [];
  const out = [];
  for (const l of LESSONS) if (!s.tut.done[l.id] && l.done?.(s)) { s.tut.done[l.id] = 1; out.push(l.id); }
  return out;
}
export function confirmText(s, id) { const v = byId[id]?.ok; return typeof v === 'function' ? v(s) : v || 'Nice!'; }
// A save from before v0.15: what the player has clearly already done is not taught again.
export function migrate(s) {
  if (!s.tut?.mig) return s;
  for (const l of LESSONS) if (l.done?.(s) || l.past?.(s)) s.tut.done[l.id] = 1;
  if (s.stats.taps || s.built.length) s.tut.intro = 1;
  delete s.tut.mig;
  return s;
}
export function skip(s, id) { if (s.tut) s.tut.done[id] = 1; }
export function replay(s, id) { if (s.tut) { delete s.tut.done[id]; delete s.tut.shown[id]; s.tut.off = false; } }

// Contextual help: the first tap on something new explains it (the tap still does its job).
export function helpKey(s, x) {
  if (!x) return null;
  if (x.k === 'gen') return 'gen-' + x.g;
  if (x.k === 'mach') return 'press';
  if (x.k === 'box') return x.hp > 1 ? 'iron' : 'box';
  if (x.k === 'gift') return 'gift';
  if (x.k === 'tool') return x.tool;
  return null;
}
export const HELP = {
  'gen-toolbox': { demo: ['gen-toolbox', '=', 'gear1', 'gear1'], do: 'Toolbox: makes metal parts', why: 'One tap, one pair. The dots are taps left in the batch' },
  'gen-lumber': { demo: ['gen-lumber', '=', 'crate1', 'crate1'], do: 'Sawmill: makes wood parts', why: 'One tap, one pair. Empty? Tap it to refill' },
  'gen-charger': { demo: ['gen-charger', '=', 'power1', 'power1'], do: 'Charger: makes power parts', why: 'For buildings, robots, and as fuel for machines' },
  press: { demo: ['gear2', '+', 'crate2', '=', 'toy2'], do: 'Toy Press: metal + wood = a toy', why: 'Toy level = the lower part. Powered: +1 level' },
  box: { demo: ['box-gear', '→', 'gear2'], do: 'Sealed crate', why: 'Merge right next to it to break it open' },
  iron: { demo: ['mach-ironbox', '→', 'gear4'], do: 'Iron crate', why: 'Two merges next to it: crack, then open' },
  gift: { demo: ['mach-gift', '→', 'gear2'], do: 'Gift crate', why: 'Tap to open: a free part inside' },
  wrench: { demo: ['mach-wrench', '→', 'gear3', '=', 'gear4'], do: 'Wild Wrench', why: 'Drop it on any part: one level up' },
  capsule: { demo: ['mach-capsule', '=', 'gear2', 'crate1', 'gear1'], do: 'Surprise Capsule', why: 'Tap it: three parts pop out' },
  truck: { demo: ['gear2', '→', 'world-coin'], do: 'A truck buys the parts on its ticket', why: 'Have them on the board? Tap it to sell. Trucks are optional' },
  pin: { demo: ['crate2', '+', 'gear3', '→', 'icon-toyshop'], do: 'Building site', why: 'Make the parts in the top bar, then tap here to deliver' }
};

// The illustrated help guide (the "?" button): one entry per mechanic, in the order
// the game introduces them. An entry is locked until its building stands (a silhouette
// says what unlocks it). "Show me" replays the lesson on the real board.
export const GUIDE = [
  { id: 'merge', title: 'Merge', demo: ['crate1', '+', 'crate1', '=', 'crate2'], text: 'Drag a part onto its twin: one part a level higher. Every line grows to level 7.', replay: 'merge' },
  { id: 'build', title: 'Build', demo: ['crate2', '+', 'gear3', '→', 'icon-toyshop'], text: 'Each building needs certain parts. Make them, then tap the pin over its lot. The top bar shows what is left.', replay: 'build' },
  { id: 'tasks', title: 'How to make a part', demo: ['gen-toolbox', '→', 'gear1', '→', 'gear2', '→', 'gear3'], text: 'Tap the top bar, a truck ticket or the Workbench: every part, how it is made and what is on the board. Guide me shows each step.', replay: 'task' },
  { id: 'make', title: 'Machines and batches', demo: ['gen-toolbox', '=', 'gear1', 'gear1'], text: 'Tap a machine for a pair of parts. The dots are taps left; an empty machine refills for coins.', replay: 'make' },
  { id: 'trucks', title: 'Trucks and coins', demo: ['gear2', '→', 'world-coin'], text: 'Trucks are optional buyers. Tap a ready truck to sell; coins pay for refills. ↻ swaps a slow truck.', replay: 'truck' },
  { id: 'rescue', title: 'Never stuck', demo: ['gen-toolbox', '=', 'gear1', 'gear1'], text: 'Out of coins with an empty machine? Tap it: a small batch is free.', replay: 'rescue' },
  { id: 'press', title: 'Toy Press', demo: ['gear2', '+', 'crate2', '=', 'toy2'], text: 'One metal + one wood part make a toy. Toy level = the lower part. A powered press adds a level.', replay: 'press', unlock: 'toyshop' },
  { id: 'upgrade', title: 'Machine upgrades', demo: ['gear2', '→', 'gen-toolbox', '=', 'gen-toolbox2'], text: 'The badge on a machine shows the part it wants. Drop it on: a permanent upgrade.', replay: 'upgrade', unlock: 'toyshop' },
  { id: 'robots', title: 'Robots', demo: ['gear3', '+', 'toy2', '=', 'bot-pup'], text: 'Fill the Workbench blueprint to build a robot. Each robot takes a job off your hands.', replay: 'bench', unlock: 'toyshop' },
  { id: 'power', title: 'Power and fuel', demo: ['power2', '→', 'gen-toolbox'], text: 'The Charger makes power parts. Drop one on an empty metal or wood machine to refuel it.', replay: 'power', unlock: 'power' },
  { id: 'crates', title: 'Specials, crates and tools', demo: ['box-crate', '→', 'crate2', '+', 'mach-wrench'], text: 'Golden trucks pay more and leave a gift. Merge beside crates to open them. A Wild Wrench lifts any part a level.', replay: 'box' },
  { id: 'advanced', title: 'Advanced factory', demo: ['gen-toolbox3', '=', 'gen-toolbox4', '→', 'mach-wrench'], text: 'Robot Line: an arm merges stray parts. Machine Shop: level 4 trades. Warehouse: a third truck.', replay: 'arm', unlock: 'robot' },
  { id: 'factory', title: 'Factory lines', demo: ['bot-pup', '→', 'gen-toolbox', '=', 'gear3'], text: 'Robots run lines: each makes parts of the level you set into Storage. Storage feeds buildings, the Workbench and trucks. Coins make lines faster. Auto follows your plan (Machine Shop).', replay: 'factory', unlock: 'robot' },
  { id: 'plan', title: 'Rocket Plan', demo: ['icon-toyshop', '→', 'icon-power', '→', 'icon-rocket'], text: 'Six buildings, one rocket. Each building makes the factory better. Top bar, then Rocket Plan.', replay: 'plan' }
];
// 1.0: the same guide in the words of the 1.0 rules (parts build, coins upgrade)
const G1 = Object.fromEntries(GUIDE.map(g => [g.id, g]));
export const GUIDE_V1 = [
  G1.merge,
  { ...G1.build, text: 'Each building is made of certain parts. Make them, then tap Deliver in the top bar. The bar always shows what is left.' },
  { ...G1.tasks },
  { ...G1.make, title: 'Machines', text: 'Tap a machine for a pair of parts. It is always free and never runs out.' },
  { ...G1.trucks, text: 'Tap a ready truck to sell. Coins raise buildings and robots. The round arrow swaps a slow truck for another.' },
  { ...G1.press, text: 'One metal + one wood part make a toy. Toy level = the lower part. The Power Station adds a level.' },
  { ...G1.upgrade, title: 'Better machines', text: 'The badge on a machine shows the part it can learn from. Drop it on: better parts, for good.' },
  { ...G1.robots, text: 'Fill the Workbench to build a robot. There are six, and each one also has a talent.' },
  { id: 'raise', title: 'Raise your buildings', demo: ['world-coin', '→', 'icon-toyshop'], text: 'Tap a building on the street to raise it with coins. At level 3 you choose what it is best at.', unlock: 'toyshop' },
  { id: 'factory', title: 'Robot Line', demo: ['bot-pup', '→', 'gen-toolbox', '=', 'gear3'], text: 'Robots make the parts your plan needs and put them in Storage. Carts bring them to the building site. Coins make each robot faster.', unlock: 'robot' },
  { ...G1.crates },
  { id: 'district', title: 'The district', demo: ['icon-rocket', '→', 'icon-mark-clock', '→', 'icon-mark-wheel'], text: 'After the Rocket Tower: three jobs, in any order, then a landmark that changes a rule of the factory.', unlock: 'rocket' }
];
export const guideFor = s => (C.v1(s) ? GUIDE_V1 : GUIDE);
const HELP_V1 = { 'gen-toolbox': 'One tap, one pair. Always free', 'gen-lumber': 'One tap, one pair. Always free', 'gen-charger': 'Power parts go into buildings, robots and trucks', truck: 'Have them on the board? Tap it to sell. Coins raise your buildings', pin: 'Make the parts in the top bar, then tap here to deliver' };
export const helpFor = (s, k) => (HELP[k] && C.v1(s) && HELP_V1[k] ? { ...HELP[k], why: HELP_V1[k] } : HELP[k]);
export const unlocked = (s, g) => !g.unlock || s.built.includes(g.unlock);
