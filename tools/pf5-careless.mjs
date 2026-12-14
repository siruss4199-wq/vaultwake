// Careless-player model (v0.13). Plays the real core rules the way a new player
// often does: taps producers it does not need, merges whatever pair it sees
// (wrong merges included), delivers parts to the building site as soon as any
// fit (premature construction), refills whenever it can (spends every coin),
// sells only some of the time and follows the hint line only now and then.
// It reports how often the economy walls the player: refills refused for coins,
// stretches with no truck the player can still fill, and how long those last.
// A model, not player data. node tools/pf5-careless.mjs [minutes] [corePath]
import { COST } from './pf5-pacing.mjs';
import * as NEW from '../v5/core.mjs';

export async function careless({ minutes = 15, seed = 1, core = '../v5/core.mjs', follow = 0.35 } = {}) {
  const C = await import(core);
  let s = C.createState({ seed }), t = 0, rng = seed * 7919 % 2147483647 || 1;
  const r01 = () => (rng = rng * 48271 % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(r01() * a.length)];
  const log = { refused: 0, noDoable: 0, noDoableLongest: 0, rescues: 0, autoSwaps: 0, swaps: 0, builds: {}, firstRobot: null, idle: 0, sold: 0, coinsMin: Infinity };
  let dry = 0; // seconds in a row without a doable truck (measured with the v0.13 estimate)
  const act = (kind, r) => {
    if (!r?.ok) return false;
    const dt = COST[kind] ?? 2; s = r.state; t += dt;
    for (const e of r.events) {
      if (e.type === 'built') log.builds[e.id] = +(t / 60).toFixed(1);
      if (e.type === 'assembled' && log.firstRobot === null) log.firstRobot = +(t / 60).toFixed(1);
      if (e.type === 'refilled' && e.free) log.rescues++;
      if (e.type === 'orderSwapped' && e.auto) log.autoSwaps++;
      if (e.type === 'delivered') log.sold++;
    }
    const doable = s.orders.some(o => NEW.feasible(s, o));
    if (!doable) { log.noDoable += dt; dry += dt; log.noDoableLongest = Math.max(log.noDoableLongest, dry); } else dry = 0;
    log.coinsMin = Math.min(log.coinsMin, s.coins);
    return true;
  };
  const idx = f => s.cells.map((x, i) => (f(x, i) ? i : -1)).filter(i => i >= 0);
  const buildOk = () => C.contract ? C.siteCells(s).length > 0 : s.coins >= C.stepCost(s);
  while (t < minutes * 60) {
    // now and then the player reads the hint line and does what it says
    if (C.nextAction && r01() < follow) {
      const a = C.nextAction(s); let done = false;
      if (a?.k === 'sell') done = act('deliver', C.deliver(s, s.orders.find(o => o.slot === a.slot).id));
      else if (a?.k === 'build') done = act('build', C.build(s));
      else if (a?.k === 'merge') done = act('merge', C.drop(s, a.pair[0], a.pair[1]));
      else if (a?.k === 'bench' || a?.k === 'press') done = act('feed', C.drop(s, a.from, a.at));
      else if (a?.k === 'open') done = act('open', C.open(s, a.at));
      else if (a?.k === 'make') done = act('spawn', C.spawn(s, a.at));
      else if (a?.k === 'rescue' || a?.k === 'refill') done = act('refill', C.refill(s, a.at));
      if (done) continue;
    }
    const roll = r01();
    const gens = idx(x => x?.k === 'gen'), full = gens.filter(i => s.cells[i].n > 0 || s.cells[i].h > 0), empty = gens.filter(i => !full.includes(i));
    const pairs = []; for (let i = 0; i < C.N; i++) for (let j = i + 1; j < C.N; j++) if (C.canMerge(s.cells[i], s.cells[j])) pairs.push([i, j]);
    const ready = s.orders.filter(o => C.orderCells(s, o));
    let done = false;
    if (roll < 0.28 && full.length) done = act('spawn', C.spawn(s, pick(full)));                       // tap whatever has stock
    else if (roll < 0.52 && pairs.length) { const p = pick(pairs); done = act('merge', C.drop(s, p[0], p[1])); } // merge any pair, wanted or not
    else if (roll < 0.62 && ready.length) done = act('deliver', C.deliver(s, pick(ready).id));           // sells only sometimes
    else if (roll < 0.72 && C.nextProject(s) && buildOk()) done = act('build', C.build(s));               // builds as soon as it can
    else if (roll < 0.84 && empty.length) { const g = pick(empty); const r = C.refill(s, g); if (!r.ok && r.reason === 'coins') { log.refused++; t += 3; } else done = act('refill', r); } // spends every coin
    else if (roll < 0.9) { const pi = C.press(s); const its = idx(x => x?.k === 'item' && C.PRESS_INPUTS.includes(x.c)); if (pi >= 0 && its.length) done = act('feed', C.drop(s, pick(its), pi)); }
    else if (roll < 0.94) { const bi = C.bench(s); const its = idx(x => C.benchSlot(s, x) >= 0); if (bi >= 0 && its.length) done = act('feed', C.drop(s, its[0], bi)); }
    else if (roll < 0.97) { const g = idx(x => x?.k === 'gift'); if (g.length) done = act('open', C.open(s, g[0])); }
    else { const its = idx(x => x?.k === 'item'); if (C.N - idx(x => x).length < 6 && its.length) done = act('recycle', C.recycle(s, pick(its))); }
    if (!done) { log.idle++; t += 0.5; }
  }
  log.coinsMin = log.coinsMin === Infinity ? 0 : log.coinsMin;
  log.noDoable = +(log.noDoable / 60).toFixed(2); log.noDoableLongest = Math.round(log.noDoableLongest);
  log.end = { built: s.built.length, coins: s.coins, level: s.level, robots: s.robots.length };
  return log;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const minutes = +(process.argv[2] || 15), core = process.argv[3] || '../v5/core.mjs', C012 = !!process.argv[3];
  const rows = [];
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) { const r = await careless({ minutes, seed, core, follow: core.includes('core012') ? 0 : +(process.env.FOLLOW ?? 0.35) }); rows.push({ seed, toyshop: r.builds.toyshop ?? '-', power: r.builds.power ?? '-', robot1: r.firstRobot ?? '-', refusedRefills: r.refused, rescues: r.rescues, autoSwaps: r.autoSwaps, noDoableMin: C012 ? '-' : r.noDoable, longestNoDoableS: C012 ? '-' : r.noDoableLongest, built: r.end.built, coins: r.end.coins }); }
  console.table(rows);
}
