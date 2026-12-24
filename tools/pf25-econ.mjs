// v0.25 economy simulator: plays the REAL game core (merges, press, Workbench robots, trucks,
// buildings, robot production lines through C.tick, Storage, coins, launches) for a fixed time,
// with different player strategies, and measures the whole connected economy.
// It is a model of play, not player data: it says what the rules allow, not what people enjoy.
//
//   node tools/pf25-econ.mjs [--core path] [--seeds 20] [--min 60] [--strat casual,builder,orders,automation] [--json out.json]
//
// Strategies (none is the "best bot"; each plays one plausible way):
//   casual      slower, a fifth of its moves are whatever looks fun (tap a producer, any merge, a ready truck),
//               never opens the Factory sheet (no levels, no upgrades), short attention breaks
//   builder     follows the game's own next step (the guide), ships only spare parts, upgrades lines when rich
//   orders      ships every truck it can fill, swaps trucks it cannot do, then follows the guide
//   automation  sets every line to Auto as soon as it can, buys line upgrades first, keeps a robot on dispatch
import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const CORE = path.resolve(arg('core', 'v5/core.mjs'));
const SEEDS = +arg('seeds', 20), MIN = +arg('min', 60), STRATS = arg('strat', 'casual,builder,orders,automation').split(',');
const C = await import(pathToFileURL(CORE).href);

// seconds per action, a moment to look and decide included (same basis as tools/pf5-pacing.mjs)
const COST = { merge: 2.8, make: 1.2, press: 3.0, bench: 3.0, open: 1.5, sell: 3.5, build: 6, refill: 1.5, rescue: 1.5, swap: 2, recycle: 2.5, take: 2.5, haul: 2, boost: 2, factory: 6, upgrade: 5, pick: 4, perk: 4, choose: 4, think: 3 };
const EN = process.env.ECON_EN ?? (C.EN_ALL || ''); // 1.1 rules: '' is plain 1.0
const STRAT = {
  casual: { slow: 1.45, noise: 0.2, factory: false, sellAll: 0.5, breaks: true, chip: 0.35 },
  builder: { slow: 1, noise: 0, factory: 'rich', sellAll: 0 },
  orders: { slow: 1, noise: 0, factory: 'auto', sellAll: 1, swap: true, chip: 0.6 },
  automation: { slow: 1, noise: 0, factory: 'max', sellAll: 0.3 }
};

// a tiny seeded random for strategy noise (the game keeps its own seed in the state)
function rng(seed) { let x = seed * 9301 + 49297; return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648); }
const value = t => 2 ** (t - 1);
const units = (c, t) => value(t) * (c === 'toy' ? 2 : 1);

export function run(strategy, seed, minutes = MIN) {
  const P = STRAT[strategy], R = rng(seed + strategy.length * 7919);
  let s = C.createState({ seed, cx: process.env.ECON_CX === '0' ? null : process.env.ECON_CX || 'r', en: EN });
  const cd = {}; let mouse = 150;
  let t = 0; const T = minutes * 60;
  const m = {
    strategy, seed, milestones: [], acts: {}, coins: { income: 0, earned: 0, refill: 0, lineUp: 0, up: 0 }, orders: { arrived: 0, delivered: 0, shipped: 0, swapped: 0, mat: 0 },
    store: { made: 0, toSite: 0, toBench: 0, toTruck: 0, takenOut: 0 }, site: { board: 0, store: 0, gift: 0 }, line: { work: 0, full: 0, idle: 0, inputs: 0 },
    stuck: 0, maxStreak: 0, streaks: {}, repetitive: 0, manual: 0, perMin: [], bottleneck: [], rocket: null, launches: 0, perks: 0, idleBreak: 0
  };
  let streak = 0, lastKind = '';
  const mark = (kind, label) => m.milestones.push({ t: +(t / 60).toFixed(2), kind, label });
  const seenOrders = new Set(s.orders.map(o => o.id)); m.orders.arrived = s.orders.length;
  // apply a core result: count it, its events and its coins, then let real time pass for the lines
  const act = (kind, r, extra = 0) => {
    if (!r || !r.ok) return false;
    const before = s; s = r.state; if (s.coins > before.coins) m.coins.income += s.coins - before.coins;
    const dt = (COST[kind] || 2) * P.slow + extra;
    m.acts[kind] = (m.acts[kind] || 0) + 1;
    if (!['factory', 'perk', 'choose', 'think'].includes(kind)) { m.manual++; streak = kind === lastKind ? streak + 1 : 1; lastKind = kind; if (streak > m.maxStreak) { m.maxStreak = streak; m.streaks = { kind, t: +(t / 60).toFixed(1), n: streak }; } }
    events(r.events, before);
    pass(dt);
    const mi = Math.floor(t / 60); (m.perMin[mi] ||= { a: 0, rep: 0 }).a++;
    return true;
  };
  const events = (evs, before) => {
    for (const e of evs) {
      if (e.type === 'built') { if (e.launch) { m.launches++; mark('launch', 'launch' + e.launch); } else { mark('building', e.id); if (e.id === 'rocket') m.rocket = +(t / 60).toFixed(2); } }
      if (e.type === 'rocketStage') mark('stage', 'rocket stage ' + e.stage);
      if (e.type === 'assembled') mark('robot', e.id + (e.g ? '*' : ''));
      if (e.type === 'raised') { m.coins.up += e.cost; mark('upgrade', e.id + e.lv + (e.pick || '')); }
      if (e.type === 'tuned') { m.coins.up += e.cost; mark('tune', e.id + e.lv); }
      if (e.type === 'jobDone') { mark('job', e.name); (m.jobs ||= []).push({ t: +(t / 60).toFixed(1), kind: e.kind }); }
      if (e.type === 'landmark') mark('landmark', e.id);
      if (e.type === 'season') mark('season', 'season ' + e.n);
      if (e.type === 'milestone') mark('milestone', e.id);
      if (e.type === 'surplus') m.surplus = (m.surplus || 0) + 1;
      if (e.type === 'perk') { m.perks++; mark('perk', e.id); }
      if (e.type === 'delivered') { m.orders.delivered++; if (e.order?.mat) m.orders.mat++; }
      if (e.type === 'shipped') m.orders.shipped++;
      if (e.type === 'orderSwapped') m.orders.swapped++;
      if (e.type === 'refilled') m.coins.refill += e.cost || 0;
      if (e.type === 'lineUp') m.coins.lineUp += e.cost || 0;
      if (e.type === 'lineMade') for (const [k, n] of Object.entries(e.made)) { const c = k.replace(/\d+$/, ''); m.store.made += n * units(c, +k.slice(c.length)); }
      if (e.type === 'supplied') for (const p of e.parts) { const u = units(p.c, p.t); if (p.store) { m.site.store += u; m.store.toSite += u; } else m.site.board += u; }
      if (e.type === 'hauled') for (const p of e.parts) { const u = units(p.c, p.t); m.site.store += u; m.store.toSite += u; }
      if (e.type === 'slotted' && e.store) m.store.toBench += units(e.c, e.t);
      if (e.type === 'delivered' && e.keys?.length) for (const k of e.keys) { const c = k.replace(/\d+$/, ''); m.store.toTruck += units(c, +k.slice(c.length)); }
      if (e.type === 'takenOut') m.store.takenOut += units(e.c, e.t);
      if (e.type === 'merged' && !e.robot && e.t <= 3) { m.repetitive++; const mi = Math.floor(t / 60); (m.perMin[mi] ||= { a: 0, rep: 0 }).rep++; }
      if (e.type === 'spawned' && e.by !== 'pup' && e.k === 0 && e.from >= 0) { m.repetitive++; const mi = Math.floor(t / 60); (m.perMin[mi] ||= { a: 0, rep: 0 }).rep++; }
    }
    for (const o of s.orders) if (!seenOrders.has(o.id)) { seenOrders.add(o.id); m.orders.arrived++; }
  };
  // real time: robot lines work, dispatchers ship (in 5 s steps, as the game does every few seconds)
  const pass = dt => {
    let left = dt;
    while (left > 0) {
      const step = Math.min(5, left); left -= step; t += step;
      // 1.1: the Bench Crew works in real time; a robot also needs about 1.5 s to walk
      if (C.en?.(s, 'a')) for (const rb of s.robots) { cd[rb.id] = (cd[rb.id] ?? 4) - step; for (let g = 0; g < 3 && cd[rb.id] <= 0; g++) { const b = s, q = C.crewDo(s, rb.id); if (!q.ok) { cd[rb.id] = 2; break; } s = q.state; if (s.coins > b.coins) m.coins.income += s.coins - b.coins; m.crew = (m.crew || 0) + 1; (m.crewBy ||= {})[rb.id] = (m.crewBy[rb.id] || 0) + 1; cd[rb.id] += C.crewSec(s, rb) + 1.5; events(q.events, b); } }
      if (C.en?.(s, 'b') && s.robots.length && (mouse -= step) <= 0) { mouse = 150; const q = C.catchMouse(s, R() < 0.6 ? 'you' : 'crew'); if (q.ok) { const b = s; s = q.state; events(q.events, b); } }
      if (!s.lines || !s.built.includes('robot')) continue;
      for (const c of Object.keys(s.lines)) if (C.workers(s, c).length && C.jobOpen(s, c)) { const w = s.lines[c].wait; m.line[w === 'full' ? 'full' : w === 'idle' ? 'idle' : w === 'inputs' || w === 'low' ? 'inputs' : 'work'] += step; }
      const r = C.tick(s, step); if (r.ok) { const b = s; s = r.state; if (s.coins > b.coins) m.coins.income += s.coins - b.coins; events(r.events, b); }
    }
  };
  // the Factory sheet, the way each strategy uses it (each visit costs time)
  let lastFactory = -999;
  const factory = () => {
    if (!P.factory || !s.built.includes('robot') || !s.lines || t - lastFactory < 45) return false;
    lastFactory = t; let did = false;
    const auto = C.autoOpen(s);
    if (auto) for (const c of C.LINE_IDS) if (s.lines[c].target !== 'auto' && C.workers(s, c).length) { const r = C.setTarget(s, c, 'auto'); if (r.ok) { s = r.state; did = true; } }
    if (P.factory === 'max' && C.jobOpen(s, 'ship') && !C.workers(s, 'ship').length && s.robots.length >= 3) { const r = C.setJob(s, s.robots[s.robots.length - 1].id, 'ship'); if (r.ok) { s = r.state; did = true; } }
    // upgrades: the line that feeds the current plan first
    const want = new Set(C.contract(s).filter(n => !n.done).map(n => n.c));
    const lines = C.LINE_IDS.filter(c => C.workers(s, c).length && C.lineUpCost(s, c)).sort((a, b) => (want.has(b) ? 1 : 0) - (want.has(a) ? 1 : 0));
    for (const c of lines) {
      const cost = C.lineUpCost(s, c), keep = P.factory === 'max' ? 0 : P.factory === 'rich' ? cost : 9e9;
      if (s.coins >= cost + keep) { const b = s, r = C.upgradeLine(s, c); if (r.ok) { s = r.state; events(r.events, b); did = true; } }
    }
    if (did) pass(COST.factory * P.slow), m.acts.factory = (m.acts.factory || 0) + 1;
    return did;
  };
  // 1.0: spending coins. Each strategy has its own habit; every purchase takes time to look and tap
  let lastUp = -99;
  const upgrade = () => {
    if (!C.v1?.(s) || t - lastUp < (P.breaks ? 60 : 20)) return false;
    let list = C.upgradeList(s).filter(u => u.cost <= s.coins); if (!list.length) return false;
    const p = C.nextProject(s); if (p?.kind === 'landmark' && s.coins < p.coins + list[0].cost && strategy !== 'casual') return false; // saving for the landmark
    if (strategy === 'automation') { const b = list.filter(u => u.kind === 'robot' || ['machine', 'power', 'robot'].includes(u.id)); if (b.length) list = b; }
    if (strategy === 'builder') list = list.filter(u => s.coins >= u.cost * 1.3); if (!list.length) return false;
    if (strategy === 'casual' && R() < 0.6) { lastUp = t; return false; }
    const u = list[0]; lastUp = t;
    return u.kind === 'robot' ? act('upgrade', C.upgradeRobot(s, u.id)) : act('upgrade', C.upgradeBuilding(s, u.id, u.lv === 3 ? (strategy === 'automation' ? { power: 'b', machine: 'a', robot: 'b' }[u.id] || 'a' : R() < 0.5 ? 'a' : 'b') : null));
  };
  let pickedCh = '';
  const pickJob = () => {
    if (!s.dist || R() > 0.02) return false; const k = Math.floor(R() * 3), key = s.dist.ch + ':' + k; if (pickedCh === key) return false; pickedCh = key; return act('pick', C.pickJob(s, k));
  };
  const sellReady = () => {
    const o = s.orders.find(x => C.ready ? C.ready(s, x) : C.orderCells(s, x));
    return o ? act('sell', C.deliver(s, o.id)) : false;
  };
  const casualMove = () => {
    const r = R();
    if (r < 0.35) { const gs = s.cells.map((x, i) => (x?.k === 'gen' && (x.n > 0 || x.h > 0) ? i : -1)).filter(i => i >= 0); if (gs.length) return act('make', C.spawn(s, gs[Math.floor(R() * gs.length)])); }
    if (r < 0.75) { const p = C.hintPair(s); if (p) return act('merge', C.drop(s, p[0], p[1])); }
    return sellReady();
  };
  const freeSpace = () => {
    // a full board: recycle the least useful plain part (what a player does when stuck)
    const w = new Set(C.wanted(s).map(n => n.c + n.t));
    let best = -1, bv = 1e9; s.cells.forEach((x, i) => { if (x?.k === 'item' && !x.g && !w.has(x.c + x.t) && value(x.t) < bv) { bv = value(x.t); best = i; } });
    return best >= 0 && act('recycle', C.recycle(s, best));
  };
  const openSwap = {};
  let guard = 0;
  while (t < T && guard++ < 50000) {
    if (P.breaks && R() < 0.012) { const b = 8 + R() * 22; m.idleBreak += b; pass(b); continue; } // a short look away, not a game wait
    if (s.choice === 'perk') { const ids = C.perkOffer(s), k = P.factory === 'max' ? (ids.includes('speed') ? 'speed' : ids[0]) : ids[Math.floor(R() * ids.length)]; if (act('perk', C.pickPerk(s, k))) continue; }
    if (s.choice === 'machine') { if (act('choose', C.choose(s, seed % 2 ? 'toys' : 'parts'))) continue; }
    if (s.choice && C.rocketReward && s.choice === 'stage') { const ids = C.stageOffer(s); if (act('perk', C.pickStage(s, ids[Math.floor(R() * ids.length)]))) continue; }
    if (upgrade()) continue;
    if (P.noise && pickJob()) continue;
    if (!C.v1?.(s) && factory()) continue;
    if (C.v1?.(s) && P.factory === 'max' && C.jobOpen(s, 'ship') && !C.workers(s, 'ship').length && s.robots.length >= 5) { if (act('factory', C.setJob(s, s.robots[4].id, 'ship'))) continue; }
    // the street's speed-up chip (v0.25): seen without opening the Factory sheet; tapped now and then
    if (P.chip && C.boostOffer && R() < P.chip * 0.1) { const o = C.boostOffer(s); if (o && act('boost', C.upgradeLine(s, o.c))) continue; }
    if (P.noise && R() < P.noise && casualMove()) continue;
    if (P.sellAll && R() < P.sellAll && sellReady()) continue;
    if (P.swap) { // swap a truck that has waited 2+ minutes and cannot be done
      for (const o of s.orders) { openSwap[o.id] ??= t; if (t - openSwap[o.id] > 120 && !C.feasible(s, o)) { if (act('swap', C.swapOrder(s, o.id))) break; } }
    }
    if (C.en?.(s, 'b')) { const ids = C.botChoice(s); if (ids && act('choose', C.chooseBot(s, ids[R() < 0.5 ? 0 : 1]))) continue; }
    if (C.en?.(s, 'c')) {
      // repair cases: 35 s of thinking for one (the job); the bench cases are opened half the time
      if (C.jobCase(s) >= 0 && act('fix', C.solveJobCase(s), 35)) continue;
      const cs = s.cells.findIndex(x => x?.k === 'case'); if (cs >= 0 && R() < 0.02 && act('fix', C.solveCase(s, cs), 35)) continue;
      // the chain job: put a twin beside a pair, then merge
      const cj = s.dist?.jobs[s.dist.cur]; if (cj && !cj.ok && cj.k === 'chain') {
        let did = false; const it = s.cells.map((x, i) => (x?.k === 'item' ? i : -1)).filter(i => i >= 0);
        for (const i of it) { for (const j of it) if (i !== j && C.canMerge(s.cells[i], s.cells[j])) { if (C.chainLen(s, i, j).n > 1) { did = act('merge', C.drop(s, i, j)); break; } const u = s.cells[i], tw = it.find(q => s.cells[q]?.c === u.c && s.cells[q].t === u.t + 1), e = C.neighbours(j).find(q => !s.cells[q]); if (tw !== undefined && e !== undefined && C.drop(s, tw, e).ok) { act('take', C.drop(s, tw, e)); act('merge', C.drop(s, i, j)); did = true; break; } } if (did) break; }
        if (did) continue; if (R() < 0.5) { const gs = s.cells.map((x, i) => (x?.k === 'gen' ? i : -1)).filter(i => i >= 0); if (act('make', C.spawn(s, gs[Math.floor(R() * gs.length)]))) continue; }
      }
      if (cj && !cj.ok && cj.k === 'spill') { const p = C.hintPair(s); if (p && act('merge', C.drop(s, p[0], p[1]))) continue; const f = s.cells.filter(x => !x).length; if (f < C.POUR_ROOM && (sellReady() || freeSpace())) continue; }
    }
    const a = C.nextAction(s);
    let done = false;
    if (a) {
      if (a.k === 'build') done = act('build', C.build(s));
      else if (a.k === 'haul') done = act('haul', C.haul(s));
      else if (a.k === 'merge') done = act('merge', C.drop(s, a.pair[0], a.pair[1]));
      else if (a.k === 'press' || a.k === 'bench' || a.k === 'invest') done = act(a.k, C.drop(s, a.from, a.at));
      else if (a.k === 'open') done = act('open', C.open(s, a.at));
      else if (a.k === 'sell') { const o = s.orders.find(x => x.slot === a.slot); done = o ? act('sell', C.deliver(s, o.id)) : false; }
      else if (a.k === 'make') done = act('make', C.spawn(s, a.at));
      else if (a.k === 'refill' || a.k === 'rescue') done = act(a.k, C.refill(s, a.at));
      else if (a.k === 'benchStore') done = act('bench', C.benchFromStore(s));
      else if (a.k === 'take') done = act('take', C.takeOut(s, a.key));
    }
    if (!done && !sellReady() && !freeSpace()) { m.stuck++; pass(3 * P.slow); }
  }
  // summary of this run
  const ms = m.milestones.filter(x => ['building', 'stage', 'launch', 'robot', 'job', 'landmark', 'season', 'upgrade'].includes(x.kind)).map(x => x.t);
  const pts = [0, ...ms, minutes], gaps = pts.slice(1).map((x, k) => +(x - pts[k]).toFixed(2));
  const after = (from, arr) => { const p = [from, ...arr.filter(x => x > from), minutes]; return p.slice(1).map((x, k) => x - p[k]); };
  m.gaps = { max: Math.max(...gaps), median: med(gaps), maxAfter12: Math.max(...after(12, ms)), count: ms.length };
  m.coins.earned = s.stats.earned || 0; m.coins.end = s.coins; m.coins.spent = s.stats.spent || 0;
  m.final = { level: s.level, built: s.built.length, robots: s.robots.length, launches: s.launches || 0, chapter: s.dist?.ch ?? null, marks: s.dist?.marks?.length || 0, seasons: s.dist?.seasons || 0, up: { ...s.up }, robotLv: s.robots.map(r => r.lv || 1), store: Object.values(s.store || {}).reduce((a, b) => a + b, 0) };
  if (process.env.ECON_DUMP) m.endState = s;
  m.chains = s.stats.chains || 0; m.cases = s.stats.cases || 0; m.en = EN;
  m.repPerMin = +(m.repetitive / minutes).toFixed(1); m.actsPerMin = +(m.manual / minutes).toFixed(1);
  m.postRocket = m.rocket != null ? { minutes: +(minutes - m.rocket).toFixed(1), milestones: ms.filter(x => x > m.rocket).length, maxGap: +Math.max(...after(m.rocket, ms)).toFixed(1) } : null;
  return m;
}
const med = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);

export function summarize(runs) {
  const by = {};
  for (const r of runs) (by[r.strategy] ||= []).push(r);
  const rows = [];
  for (const [k, rs] of Object.entries(by)) {
    const M = f => med(rs.map(f)), by1 = r => r.milestones.filter(x => x.kind === 'robot')[1]?.t ?? null, lineT = r => r.line.work + r.line.full + r.line.idle + r.line.inputs;
    rows.push({
      strategy: k, runs: rs.length,
      maxGap: M(r => r.gaps.max), medGap: M(r => r.gaps.median), maxGapAfter12: M(r => r.gaps.maxAfter12), milestones: M(r => r.gaps.count),
      upCoins: M(r => r.coins.up), marks: M(r => r.final.marks), seasons: M(r => r.final.seasons), jobs: M(r => r.jobs?.length || 0), miles: M(r => r.milestones.filter(x => x.kind === 'milestone').length),
      rocketMin: M(r => r.rocket ?? 99), rocketDone: rs.filter(r => r.rocket != null).length, launches: M(r => r.launches),
      income: M(r => r.coins.income), spentPct: M(r => pct(r.coins.spent, r.coins.income + 15)), lineUpCoins: M(r => r.coins.lineUp), coinsEnd: M(r => r.coins.end),
      lineFullPct: M(r => pct(r.line.full, lineT(r))), lineIdlePct: M(r => pct(r.line.idle, lineT(r))), lineWorkPct: M(r => pct(r.line.work, lineT(r))),
      robotSitePct: M(r => pct(r.site.store, r.site.store + r.site.board)), storeUsedPct: M(r => pct(r.store.toSite + r.store.toBench + r.store.toTruck + r.store.takenOut, r.store.made)),
      ordersDone: M(r => r.orders.delivered), shipped: M(r => r.orders.shipped), ordersArrived: M(r => r.orders.arrived), matOrders: M(r => r.orders.mat),
      crew: M(r => r.crew || 0), chains: M(r => r.chains || 0), cases: M(r => r.cases || 0), bot2: M(r => by1(r) ?? 99),
      actsPerMin: M(r => r.actsPerMin), repPerMin: M(r => r.repPerMin), maxStreak: M(r => r.maxStreak), stuck: M(r => r.stuck),
      postRocketMilestones: M(r => r.postRocket?.milestones ?? 0), postRocketMaxGap: M(r => r.postRocket?.maxGap ?? null)
    });
  }
  return rows;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runs = [];
  for (const st of STRATS) for (let k = 0; k < SEEDS; k++) runs.push(run(st, 1000 + k * 37));
  const rows = summarize(runs);
  console.log(`core ${path.relative(process.cwd(), CORE)} (VERSION ${C.VERSION}), ${SEEDS} seeds x ${MIN} min, medians per strategy`);
  console.table(Object.fromEntries(Object.keys(rows[0]).filter(k => k !== 'strategy').map(k => [k, Object.fromEntries(rows.map(r => [r.strategy, r[k]]))])));
  const out = arg('json'); if (out) fs.writeFileSync(out, JSON.stringify({ core: C.VERSION, seeds: SEEDS, minutes: MIN, rows, runs }, null, 1));
}
