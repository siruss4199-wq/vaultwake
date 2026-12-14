// Pocket Foundry v0.17: design comparison over simulated play time.
//
// A scripted "engaged player" plays with the game's own task guidance (task.mjs) and
// spends simulated seconds on every action (a tap 2 s, a drag 3 s, a factory
// decision 4 s, each with a moment to look). Production lines run on that clock. This measures pacing, automation
// and congestion of each design. It says nothing about fun: a script does not get bored.
//
//   node tools/pf17-sim.mjs [minutes=60] [seeds=21,4,77]
//
// Designs:
//   A  v0.16 rules: no lines, the game ends at the Rocket Tower
//   B  lines put their parts on the board (automation as more board items)
//   C  lines put their parts in Storage (v0.17), Auto and dispatch from the Smart stage
//   D  as C, but the player never uses Auto or dispatch (fixed levels only)
import * as C from '../v5/core.mjs';
import * as T from '../v5/task.mjs';

const MIN = +(process.argv[2] || 60), SEEDS = (process.argv[3] || '21,4,77').split(',').map(Number);
const CHECK = [1, 3, 5, 10, 20, 30, 60].filter(m => m <= MIN);
const TAP = 2, DRAG = 3, MANAGE = 4; // with a moment to look and decide
const DRAGS = new Set(['merge', 'room', 'press', 'bench', 'fuel', 'bin']);
const REPEAT = new Set(['merge', 'room', 'make', 'press', 'take', 'refill', 'rescue', 'fuel', 'bin', 'open']);
const units = n => C.value(n.t) * (n.c === 'toy' ? 2 : 1);

function run(design, seed) {
  let s = C.createState({ seed });
  s.tut.off = true;
  if (design === 'A') s.lines = null;
  if (design === 'B') s.lineOut = 'board';
  let time = 0, nextManage = 0;
  const log = [], counts = {}, mile = [], robotsAt = {}, fill = [];
  let stuck = 0, lastAct = 0, repeat = 0, decisions = 0, manualUnits = 0;
  const act = (r, kind, dt) => {
    if (!r?.ok) return false;
    const before = s; s = r.state; time += dt;
    counts[kind] = (counts[kind] || 0) + 1; if (REPEAT.has(kind)) repeat++;
    for (const e of r.events) {
      if (e.type === 'spawned' && e.by !== 'line') manualUnits += C.value(e.t);
      if (e.type === 'built') mile.push({ t: time, what: e.launch ? 'launch ' + e.launch : e.id });
      if (e.type === 'assembled') { mile.push({ t: time, what: 'robot ' + e.id }); robotsAt[e.id] = { t: time, cost: C.BLUEPRINTS.find(b => b.id === e.id).needs.reduce((n, [c, t]) => n + C.value(t) * (c === 'toy' ? 2 : 1), 0) }; }
      if (e.type === 'lineUp') mile.push({ t: time, what: 'line up ' + e.c + e.lv });
    }
    // the lines work while the player acts
    const tk = C.tick(s, dt); if (tk.ok) { s = tk.state; for (const e of tk.events) if (e.type === 'built') mile.push({ t: time, what: e.id }); }
    lastAct = time; void before; return true;
  };
  const wait = dt => { time += dt; const tk = C.tick(s, dt); if (tk.ok) s = tk.state; };
  const doStep = st => {
    switch (st.k) {
      case 'merge': case 'room': return act(C.drop(s, st.from, st.at), st.k, DRAG);
      case 'press': case 'fuel': case 'bench': return act(C.drop(s, st.from, st.at), st.k, DRAG);
      case 'make': return act(C.spawn(s, st.at), 'make', TAP);
      case 'site': return act(C.build(s), 'site', TAP);
      case 'benchStore': return act(C.benchFromStore(s), 'benchStore', TAP);
      case 'truck': { const o = s.orders.find(x => x.slot === st.slot); return act(C.deliver(s, o.id), 'truck', TAP); }
      case 'rescue': case 'refill': return act(C.refill(s, st.at), st.k, TAP);
      case 'bin': return act(C.recycle(s, st.from), 'bin', DRAG);
      case 'open': return act(C.open(s, st.at), 'open', TAP);
      case 'take': return act(C.takeOut(s, st.key), 'take', TAP);
      default: return false;
    }
  };
  // the factory decisions an engaged player makes about once a minute
  const manage = () => {
    if (design === 'A' || !s.built.includes('robot')) return;
    const free = s.robots.filter(r => !r.job);
    const wantShip = design !== 'D' && C.jobOpen(s, 'ship') && !C.workers(s, 'ship').length && s.robots.length >= 3;
    for (const r of free) { const j = wantShip && !C.workers(s, 'ship').length ? 'ship' : C.freeLine(s); if (j && act(C.setJob(s, r.id, j), 'decide', MANAGE)) decisions++; }
    if (wantShip && !free.length) { const r = s.robots.find(x => x.job === 'power') || s.robots[s.robots.length - 1]; if (act(C.setJob(s, r.id, 'ship'), 'decide', MANAGE)) decisions++; }
    for (const c of C.LINE_IDS) {
      const L = s.lines[c];
      let want;
      if (design !== 'D' && C.autoOpen(s)) want = 'auto';
      else {
        // fixed levels: what the building needs (metal and wood also at the toy recipe level), else level 2
        const b = T.bonus(s), need = C.contract(s).filter(n => !n.done);
        const t = Math.max(0, ...need.filter(n => n.c === c).map(n => n.t), ...(c !== 'toy' && c !== 'power' ? need.filter(n => n.c === 'toy').map(n => n.t - b) : []));
        want = Math.max(1, Math.min(C.targetMax(s), t || (c === 'toy' ? 3 : 2)));
      }
      if (L.target !== want && act(C.setTarget(s, c, want), 'decide', MANAGE)) decisions++;
    }
    // coins: make the busiest line faster, keeping a refill in reserve
    const busy = [...C.LINE_IDS].sort((a, b) => C.workers(s, b).length - C.workers(s, a).length).find(c => C.workers(s, c).length && C.lineUpCost(s, c));
    if (busy && s.coins >= C.lineUpCost(s, busy) + 40 && act(C.upgradeLine(s, busy), 'decide', MANAGE)) decisions++;
  };
  const objective = () => {
    const sk = T.siteKey(s), bk0 = T.benchKey(s);
    // a golden edition needs a golden part to start: only worth working on once one is in hand
    const bk = bk0 && T.objective(s, bk0).gold && T.nextStep(s, bk0).k === 'golden' ? null : bk0;
    if (!bk || !sk) return sk || bk;
    const left = k => { const o = T.objective(s, k), st = T.status(s, o); return o.needs.reduce((n, q, i) => n + (st[i] === 'missing' ? units(q) : 0), 0); };
    // a robot first when it is the cheaper job (once lines exist robots are workers)
    return s.built.includes('robot') && left(bk) <= left(sk) * 1.5 ? bk : sk;
  };
  const nextCheck = [...CHECK];
  while (time < MIN * 60) {
    if (time >= nextManage) { manage(); nextManage = time + 60; }
    if (s.choice === 'perk') { if (act(C.pickPerk(s, C.perkOffer(s)[(s.launches || 0) % 3]), 'decide', MANAGE)) decisions++; continue; }
    fill.push(s.cells.filter(Boolean).length);
    if (C.siteReady(s) && act(C.build(s), 'site', TAP)) continue;
    // a crowded board: spare parts (nothing is waiting for them) go to Storage, one drag each
    // a crowded board: the player tidies up like a person would: any pair merges (unless the guard
    // warns), then (designs with Storage) a part nothing needs exactly goes to Storage
    if (s.cells.filter(Boolean).length >= 46) {
      let pair = null;
      for (let i = 0; i < C.N && !pair; i++) for (let j = i + 1; j < C.N; j++) if (C.canMerge(s.cells[i], s.cells[j]) && !T.overMerge(s, i, j)) { pair = [i, j]; break; }
      if (pair && act(C.drop(s, pair[0], pair[1]), 'room', DRAG)) continue;
      if (design === 'C' || design === 'D') {
        const i = s.cells.findIndex(x => x?.k === 'item' && !x.g && !T.forWhat(s, x)?.exact && C.storeCount(s, x.c) < C.storeCap(s));
        if (i >= 0 && act(C.stash(s, i), 'stash', DRAG)) continue;
      }
    }
    if (C.benchStoreReady(s) && act(C.benchFromStore(s), 'benchStore', TAP)) continue;
    // a truck that only takes spare parts (or Storage parts) goes
    const spare = C.spareOrder(s) || s.orders.find(o => C.storeFill(s, o.needs, true));
    if (spare) { const o = s.orders.find(x => x.slot === spare.slot); if (act(C.deliver(s, o.id), 'truck', TAP)) continue; }
    let st = null;
    const key = objective();
    if (key) st = T.nextStep(s, key);
    // out of coins with an empty machine: an order first
    if (!st || ['locked', 'stuck', 'done'].includes(st.k) || (st.k === 'rescue' && s.orders.length)) {
      const ok = T.easiestOrder(s); const o2 = ok && T.nextStep(s, ok);
      if (o2 && !['locked', 'stuck', 'done'].includes(o2.k)) st = o2;
    }
    if (process.env.TRACE && design === process.env.TRACE && time > +process.env.TFROM) console.error((time/60).toFixed(1), key, st && st.k, st && (st.c + st.t), st && st.goal && (st.goal.c + st.goal.t), JSON.stringify(s.store));
    if (st && doStep(st)) { while (nextCheck.length && time >= nextCheck[0] * 60) log.push(snap(nextCheck.shift())); continue; }
    stuck++; wait(5);
    while (nextCheck.length && time >= nextCheck[0] * 60) log.push(snap(nextCheck.shift()));
  }
  while (nextCheck.length) log.push(snap(nextCheck.shift()));
  function snap(m) {
    const w = log.length ? log[log.length - 1] : { m: 0, repeat: 0, manualUnits: 0, lineUnits: 0, mile: 0 };
    const lineUnits = s.stats.lineUnits || 0, span = m - w.m;
    return {
      m, built: s.built.length, launches: s.launches || 0, robots: s.robots.length, coins: s.coins, level: s.level,
      repeat, manualUnits, lineUnits, mile: mile.filter(x => x.t <= m * 60).length,
      repPerMin: +((repeat - w.repeat) / span).toFixed(1),
      autoShare: +(((lineUnits - w.lineUnits) / Math.max(1, lineUnits - w.lineUnits + manualUnits - w.manualUnits)) * 100).toFixed(0),
      milesInWindow: mile.filter(x => x.t <= m * 60).length - w.mile,
      fill: +(fill.slice(-40).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(40, fill.length))).toFixed(0),
      store: Object.values(s.store || {}).reduce((a, b) => a + b, 0)
    };
  }
  const payback = Object.entries(robotsAt).map(([id, r]) => {
    const bot = s.robots.find(x => x.id === id), made = bot?.made || 0, mins = (time - r.t) / 60;
    return { id, cost: r.cost, made: Math.round(made), minsWorking: +mins.toFixed(1), paybackMin: made > 0 ? +((r.cost / (made / mins))).toFixed(1) : null };
  });
  return { design, seed, log, mile, counts, decisions, stuck, payback, perks: s.perks, lines: s.lines && Object.fromEntries(C.LINE_IDS.map(c => [c, { lv: s.lines[c].lv, target: s.lines[c].target, workers: C.workers(s, c).map(r => r.id) }])), ship: s.robots.filter(r => r.job === 'ship').map(r => r.id), board: s.cells.reduce((o, x) => { const k = !x ? 'empty' : x.k === 'item' ? 'item' + x.t : x.k; o[k] = (o[k] || 0) + 1; return o; }, {}) };
}

const designs = ['A', 'B', 'C', 'D'], all = {};
for (const d of designs) all[d] = SEEDS.map(seed => run(d, seed));
const avg = (rs, m, k) => +(rs.reduce((n, r) => n + (r.log.find(x => x.m === m)?.[k] ?? 0), 0) / rs.length).toFixed(1);
const out = { minutes: MIN, seeds: SEEDS, table: {} };
for (const d of designs) {
  out.table[d] = CHECK.map(m => ({ m, built: avg(all[d], m, 'built'), launches: avg(all[d], m, 'launches'), robots: avg(all[d], m, 'robots'), milestones: avg(all[d], m, 'mile'), newMilestones: avg(all[d], m, 'milesInWindow'), repetitivePerMin: avg(all[d], m, 'repPerMin'), automatedPct: avg(all[d], m, 'autoShare'), boardFill: avg(all[d], m, 'fill'), coins: avg(all[d], m, 'coins'), storage: avg(all[d], m, 'store') }));
}
out.detail = Object.fromEntries(designs.map(d => [d, all[d].map(r => ({ seed: r.seed, decisions: r.decisions, stuckWaits: r.stuck, payback: r.payback, perks: r.perks, lines: r.lines, ship: r.ship, board: r.board, milestones: r.mile.map(x => `${(x.t / 60).toFixed(1)}m ${x.what}`) }))]));
console.log(JSON.stringify(out, null, 1));
