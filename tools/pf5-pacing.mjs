// Pacing simulator for the Toy Factory loop. A simple goal-driven bot plays the
// real core rules; every action costs an assumed number of seconds. This gives
// the build timeline for the first 1/5/10/30 minutes. It is a model, not
// player data: real players will be slower at first and faster later.
// node tools/pf5-pacing.mjs [minutes]
import * as C from '../v5/core.mjs';

// seconds per action, including a moment to look and decide
export const COST = { swap: 2, merge: 2.8, spawn: 1.2, feed: 3.0, deliver: 3.5, build: 6, open: 1.5, recycle: 2.5, discover: 2.0, level: 2.5, refill: 1.5, invest: 3.0, fuel: 3.0 };

// A "moment" is anything with its own celebration: a discovery, an opened gift,
// a frame or building, a special delivery, a level-up, a golden find, a tier 5+ merge.
const MOMENT = new Set(['discovered', 'opened', 'framed', 'built', 'levelUp', 'goldFound', 'assembled', 'chosen', 'wrenched', 'capsule', 'invested']); // light golden finds included
// swapAfter: minutes an order may wait before the bot swaps it (null = never; a player sees the swap button after 90 s)
export function simulate({ minutes = 35, cost = COST, spawnMode = 'pair', seed = 12345, exp = 'assembly', firstBot = 'early', swapAfter = 2, upgrades = 0.2 } = {}) {
  let s = C.createState({ spawnMode, seed, exp, firstBot });
  let t = 0; const log = { builds: {}, frames: {}, levels: {}, at: {}, counts: {}, spawnStreak: 0, stuck: 0, perMin: [], moments: [], ev: {} };
  let streak = 0, turn = 0, uturn = 0, cturn = 0;
  const marks = [1, 5, 10, 20, 30];
  const act = (kind, r) => {
    if (!r.ok) return false;
    const dc = r.state.coins - s.coins; (log.coinsBy ||= {})[kind] = (log.coinsBy[kind] || 0) + dc;
    s = r.state; t += cost[kind]; log.maxDebt = Math.max(log.maxDebt || 0, s.debt || 0); if (r.events.some(e => e.type === 'refilled' && e.free)) (log.rescueAt ||= []).push(+(t / 60).toFixed(1)); for (const e of r.events) if (e.type === 'invested') (log.invested ||= []).push([e.c + e.lv, +(t / 60).toFixed(1)]); log.counts[kind] = (log.counts[kind] || 0) + 1;
    const m = Math.floor(t / 60); (log.perMin[m] ||= {})[kind] = (log.perMin[m][kind] || 0) + 1;
    streak = kind === 'spawn' ? streak + 1 : 0; log.spawnStreak = Math.max(log.spawnStreak, streak);
    for (const e of r.events) { log.ev[e.type] = (log.ev[e.type] || 0) + 1; if (['spawned', 'opened', 'bonusPart', 'fetched'].includes(e.type)) (log.units ||= {})[e.type] = (log.units[e.type] || 0) + C.value(e.t); if (MOMENT.has(e.type) || (e.type === 'merged' && e.t >= 5) || (e.type === 'delivered' && e.order.special)) log.moments.push(t / 60); if (e.type === 'assembled') (log.robots ||= []).push([e.id + (e.g ? '*' : ''), +(t / 60).toFixed(1)]); if (e.type === 'framed') log.frames[e.id] = +(t / 60).toFixed(1); if (e.type === 'discovered') t += cost.discover; if (e.type === 'levelUp') t += cost.level; if (e.type === 'built') log.builds[e.id] = +(t / 60).toFixed(1); if (e.type === 'levelUp') log.levels[e.level] = +(t / 60).toFixed(1); }
    return true;
  };
  const orderUse = () => { const r = new Set(); for (const o of s.orders) (C.orderCells(s, o) || []).forEach(i => r.add(i)); return r; };
  const items = (c, k) => s.cells.map((x, i) => (x?.k === 'item' && x.c === c && x.t === k ? i : -1)).filter(i => i >= 0);
  const genOf = c => s.cells.findIndex(x => x?.k === 'gen' && C.GENS[x.g] === c);
  const reserved = () => { const r = new Set(); for (const n of [...s.orders.flatMap(o => o.needs), ...C.contract(s).filter(n => !n.done)]) s.cells.forEach((x, i) => { if (x?.k === 'item' && x.c === n.c && x.t <= n.t) r.add(i); }); return r; };
  function work(c, k, depth = 0) {
    if (depth > 8) return null;
    const have = items(c, k);
    if (c === 'toy') {
      const p = C.press(s); if (p < 0) return null;
      const pw = (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0), direct = k - pw;
      if (k > 1 && items('toy', k - 1).length >= 2) { const [a, b] = items('toy', k - 1); return () => act('merge', C.drop(s, a, b)); }
      if (direct >= 1 && direct <= 3) {
        const m = s.cells[p];
        for (const ch of C.PRESS_INPUTS) if (!m.load[ch]) {
          // feed the exact level, or the smallest part its machine can make (a Crate Saw has no Planks)
          const floor = Math.max(direct, C.outTier(s.cells[genOf(ch)]));
          for (let k2 = direct; k2 <= floor; k2++) { const it = items(ch, k2); if (it.length) return () => act('feed', C.drop(s, it[0], p)); }
          return work(ch, floor, depth + 1);
        }
      }
      return k > 1 ? work('toy', k - 1, depth + 1) : null;
    }
    const g = genOf(c);
    if (k > 1 && !(g >= 0 && k <= C.outTier(s.cells[g]))) { const lo = items(c, k - 1); if (lo.length >= 2) return () => act('merge', C.drop(s, lo[0], lo[1])); return work(c, k - 1, depth + 1); }
    if (g < 0) return null;
    if (s.cells[g].n > 0 || s.cells[g].h > 0) return () => act('spawn', C.spawn(s, g));
    // out of stock: burn a spare power part as fuel when it beats paying (or coins are short)
    const res = reserved(), pw0 = C.bestFuel(s, g), pw = pw0 >= 0 && !res.has(pw0) ? pw0 : -1;
    if (pw >= 0 && (s.coins < C.refillCost(s, g) || s.cells[pw].t <= 2)) return () => act('fuel', C.drop(s, pw, g));
    return () => act('refill', C.refill(s, g));
  }
  const end = minutes * 60; const born = {}; log.orders = [];
  while (t < end) {
    for (const o of s.orders) if (!(o.id in born)) born[o.id] = t;
    for (const m of marks) if (t >= m * 60 && !log.at[m]) log.at[m] = { level: s.level, built: s.built.length, coins: s.coins };
    // the first lesson: the first part that fits a machine goes into it (the game asks for this before the first sale)
    if (!s.stats.upgrades) { const g = s.cells.findIndex(x => x?.k === 'gen'), i = s.cells.findIndex(x => C.fitsMachine(s, x, g)); if (i >= 0 && act('invest', C.drop(s, i, g))) continue; }
    // v0.13: a part the building site needs goes there before a truck gets it, unless coins are short
    if (C.nextProject(s) && C.siteCells(s).length && s.coins >= 20 && act('build', C.build(s))) continue;
    const ready = s.orders.find(o => C.orderCells(s, o));
    if (ready && act('deliver', C.deliver(s, ready.id))) { log.orders.push({ wait: +((t - born[ready.id]) / 60).toFixed(2), needs: ready.needs.map(n => n.c + n.t).join('+'), special: ready.special || '', at: +(t / 60).toFixed(1) }); continue; }
    // v0.13: a part the building site needs goes to the site (tap the sign)
    if (C.nextProject(s) && C.siteCells(s).length && act('build', C.build(s))) continue;
    // invest: a part that fits a machine's next ability, and no truck is waiting for it, goes into the machine
    if (upgrades) { const use = orderUse(); let done = false; for (const g of s.cells.map((x, i) => (x?.k === 'gen' ? i : -1)).filter(i => i >= 0)) { const i = s.cells.findIndex((x, k) => !use.has(k) && C.fitsMachine(s, x, g)); if (i >= 0 && act('invest', C.drop(s, i, g))) { done = true; break; } } if (done) continue; }
    // a long order: swap the truck (free) for a quicker job
    if (swapAfter != null) { const old = s.orders.find(o => t - born[o.id] > swapAfter * 60); if (old) { log.orders.push({ wait: +((t - born[old.id]) / 60).toFixed(2), needs: old.needs.map(n => n.c + n.t).join('+'), special: old.special || '', at: +(t / 60).toFixed(1), swapped: 1 }); if (act('swap', C.swapOrder(s, old.id))) continue; } }
    const gift = s.cells.findIndex(x => x?.k === 'gift'); if (gift >= 0 && act('open', C.open(s, gift))) continue;
    // out of coins and moves: swap a truck for a buyer of a part already on the board
    if (C.stuck(s) && C.sellable(s).length) { const o = s.orders.find(x => !x.buyer) || s.orders[0]; log.buyers = (log.buyers || 0) + 1; if (act('swap', C.swapOrder(s, o.id))) continue; }
    if (s.choice && act('build', C.choose(s, seed % 2 ? 'toys' : 'parts'))) continue;
    const cap = s.cells.findIndex(x => x?.tool === 'capsule'); if (cap >= 0 && act('open', C.useTool(s, cap))) continue;
    // Workbench: slot a fitting part the trucks do not need right now
    const bi = C.bench(s);
    if (bi >= 0) { const res = orderUse(); const i = s.cells.findIndex((x, k) => !res.has(k) && C.benchSlot(s, x) >= 0); if (i >= 0 && act('feed', C.drop(s, i, bi))) continue; }
    // Wild Wrench: lift a part one level short of what an order wants
    const wr = s.cells.findIndex(x => x?.tool === 'wrench');
    if (wr >= 0) { const want = s.orders.flatMap(o => o.needs); const i = s.cells.findIndex(x => x?.k === 'item' && want.some(n => n.c === x.c && n.t === x.t + 1)); if (i >= 0 && act('merge', C.drop(s, wr, i))) continue;
      const j = s.cells.findIndex(x => x?.k === 'item' && x.t >= 3 && x.t < 6); if (j >= 0 && act('merge', C.drop(s, wr, j))) continue; }
    // what is still missing, counting duplicates (an order can want two of the same)
    const needs = [];
    for (const o of s.orders) { const used = new Set(); for (const n of o.needs) { const i = s.cells.findIndex((x, k) => !used.has(k) && x?.k === 'item' && x.c === n.c && x.t === n.t); if (i >= 0) used.add(i); else needs.push(n); } }
    needs.sort((a, b) => C.value(a.t) - C.value(b.t));
    // the next building's contract is the main goal: every other decision works toward it
    const cn = C.contract(s).filter(n => !n.done);
    if (++cturn % 2 === 0) needs.unshift(...cn); else needs.push(...cn);
    // a player splits their effort: about one decision in three goes to the robot on the Workbench
    if (bi >= 0) { const bp = C.blueprint(s), load = s.cells[bi].load, bn = bp.needs.filter((n, k) => !load[k]); if (++turn % 3 === 0) needs.unshift(...bn); else needs.push(...bn); }
    // machine abilities are goals too: about one decision in three works toward the next one
    if (upgrades) { const un = s.cells.map((x, i) => C.upgradeNeed(s, i)).filter(Boolean); if (++uturn % 3 === 0) needs.unshift(...un); else needs.push(...un); }
    let done = false;
    for (const n of needs) { const f = work(n.c, n.t); if (f && f()) { done = true; break; } }
    if (done) continue;
    // fallback: tidy the board (merge the lowest pair), else recycle the least useful part
    const p = C.hintPair(s); if (p && act('merge', C.drop(s, p[0], p[1]))) continue;
    const res = reserved(); let worst = -1;
    s.cells.forEach((x, i) => { if (x?.k === 'item' && !res.has(i) && (worst < 0 || x.t < s.cells[worst].t)) worst = i; });
    if (worst >= 0 && act('recycle', C.recycle(s, worst))) continue;
    log.stuck++; t += 5; if (log.stuck > 50) break;
  }
  // longest stretch without a celebration, inside the first 30 minutes
  const ms = [0, ...log.moments.filter(x => x <= 30), Math.min(30, minutes)]; log.longestQuiet = +Math.max(...ms.slice(1).map((x, i) => x - ms[i])).toFixed(2);
  log.momentsPerMin = +(log.moments.filter(x => x <= 30).length / Math.min(30, minutes)).toFixed(2);
  // late game (from minute 20): how often something new happens, and how much of it is tapping
  if (minutes > 20) { const lm = [20, ...log.moments.filter(x => x > 20), minutes]; log.lateQuiet = +Math.max(...lm.slice(1).map((x, i) => x - lm[i])).toFixed(2); log.lateMomentsPerMin = +((lm.length - 2) / (minutes - 20)).toFixed(2);
    const late = log.perMin.slice(20); const sum = k => late.reduce((n, m) => n + (m?.[k] || 0), 0); log.lateTapsPerMin = +(sum('spawn') / (minutes - 20)).toFixed(2); log.lateTapShare = +(sum('spawn') / Math.max(1, late.reduce((n, m) => n + Object.values(m || {}).reduce((a, b) => a + b, 0), 0))).toFixed(2); }
  log.openOrders = s.orders.map(o => ({ age: +((t - born[o.id]) / 60).toFixed(2), needs: o.needs.map(n => n.c + n.t).join('+'), special: o.special || '' }));
  log.final = { minutes, level: s.level, built: [...s.built], coins: s.coins, stats: s.stats, seen: Object.keys(s.seen).length };
  return log;
}

// Compare the spawn experiments over several seeds (same bot, same costs).
export function compare(minutes = 30, seeds = [12345, 777, 4242, 99, 31337], exp = 'assembly') {
  const rows = {};
  for (const mode of C.SPAWN_MODES) {
    const rs = seeds.map(seed => simulate({ minutes, spawnMode: mode, seed, exp }));
    const avg = f => +(rs.reduce((n, r) => n + f(r), 0) / rs.length).toFixed(2);
    rows[mode] = {
      tapsPerMin: avg(r => r.final.stats.taps / minutes), manualMergesPerMin: avg(r => r.final.stats.manual / minutes), robotMergesPerMin: avg(r => r.final.stats.robot / minutes),
      manualMergesPerTap: avg(r => r.final.stats.manual / Math.max(1, r.final.stats.taps)), built: avg(r => r.final.built.length), level: avg(r => r.final.level),
      toyshop: avg(r => r.builds.toyshop || 99), robot: avg(r => r.builds.robot || 99), rocket: avg(r => r.builds.rocket || 99),
      momentsPerMin: avg(r => r.momentsPerMin), longestQuietMin: avg(r => r.longestQuiet), stuck: avg(r => r.stuck)
    };
  }
  return rows;
}

// Compare the engagement experiments (pair producers, same bot). A model, not players.
export function compareExp(minutes = 45, seeds = [12345, 777, 4242, 99, 31337, 8, 2024, 55]) {
  const rows = {};
  for (const exp of C.EXPS) {
    const rs = seeds.map(seed => simulate({ minutes, seed, exp }));
    const avg = f => +(rs.reduce((n, r) => n + f(r), 0) / rs.length).toFixed(2);
    const waits = rs.flatMap(r => r.orders.map(o => o.wait));
    rows[exp] = {
      rocket: avg(r => r.builds.rocket || 99), level: avg(r => r.final.level), momentsPerMin: avg(r => r.momentsPerMin), lateMomentsPerMin: avg(r => r.lateMomentsPerMin), lateQuiet: avg(r => r.lateQuiet),
      lateTapsPerMin: avg(r => r.lateTapsPerMin), lateTapShare: avg(r => r.lateTapShare), orderWaitP90: +waits.sort((a, b) => a - b)[Math.floor(waits.length * 0.9)].toFixed(2), orderWaitMax: +Math.max(...waits).toFixed(1),
      robots: avg(r => (r.robots || []).length), goldUsed: avg(r => r.final.stats.slotted ? (r.robots || []).filter(x => x[0].endsWith('*')).length : 0), coins: avg(r => r.final.coins)
    };
  }
  return rows;
}

// v0.9: when the first Workbench arrives, and the free truck swap (bot model, not players).
// mileGap = longest stretch in minutes 10-30 without a robot or a building step.
export function compareV9(minutes = 45, seeds = [12345, 777, 4242, 99, 31337, 8, 2024, 55, 1, 2, 3, 4]) {
  const rows = {};
  const runs = [['late, no swap', { firstBot: 'late', swapAfter: null }], ['early, no swap', { firstBot: 'early', swapAfter: null }], ['start, swap 2m', { firstBot: 'start' }], ['early, swap 3m', { firstBot: 'early', swapAfter: 3 }], ['early, swap 2m (default)', { firstBot: 'early' }], ['late, swap 2m', { firstBot: 'late' }]];
  for (const [name, o] of runs) {
    const R = seeds.map(seed => {
      const r = simulate({ minutes, seed, ...o }), robots = (r.robots || []).map(x => x[1]);
      const miles = [...robots, ...Object.values(r.frames || {}), ...Object.values(r.builds || {})].filter(x => x >= 10 && x <= 30).sort((a, b) => a - b);
      const ms = [10, ...miles, 30], w = r.orders.map(x => x.wait);
      return { firstRobot: robots[0] ?? 99, robots10to30: robots.filter(x => x >= 10 && x <= 30).length, mileGap: Math.max(...ms.slice(1).map((x, i) => x - ms[i])), rocket: r.builds.rocket ?? 99, waitMax: Math.max(...w), over3min: w.filter(x => x > 3).length, swaps: r.final.stats.swapped || 0, lateTapShare: r.lateTapShare };
    });
    rows[name] = Object.fromEntries(Object.keys(R[0]).map(k => [k, +(R.reduce((n, r) => n + r[k], 0) / R.length).toFixed(2)]));
  }
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv[2] === 'v9') { console.table(compareV9(+(process.argv[3] || 45))); process.exit(0); }
  if (process.argv[2] === 'exp') { console.table(compareExp(+(process.argv[3] || 45))); process.exit(0); }
  if (process.argv[2] === 'compare') { console.table(compare(+(process.argv[3] || 30))); process.exit(0); }
  const r = simulate({ minutes: +(process.argv[2] || 35), spawnMode: process.argv[3] || 'pair', exp: process.argv[4] || 'assembly' });
  console.log(JSON.stringify({ robots: r.robots, lateQuiet: r.lateQuiet, lateMomentsPerMin: r.lateMomentsPerMin, lateTapsPerMin: r.lateTapsPerMin, builds: r.builds, frames: r.frames, longestQuiet: r.longestQuiet, momentsPerMin: r.momentsPerMin, levels: r.levels, at: r.at, counts: r.counts, spawnStreak: r.spawnStreak, stuck: r.stuck, final: r.final }, null, 1));
  console.log('per minute (spawn/merge/feed/deliver):', r.perMin.map((m, i) => `${i}:${m?.spawn || 0}/${m?.merge || 0}/${m?.feed || 0}/${m?.deliver || 0}`).join(' '));
}
