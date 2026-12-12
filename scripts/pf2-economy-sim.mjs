// Pocket Foundry 2.0 economy simulator (v0.3). Bot players act through the real
// engine at a fixed action cadence. Output is SIMULATED time, not human playtime.
// Usage: node scripts/pf2-economy-sim.mjs [seconds=1800] [actionMs=3000] [--json]
import * as C from '../v4/core/factory-config.mjs';
import * as E from '../v4/core/factory-engine.mjs';

// Strategy knobs. Every bot builds through the same engine rules.
export const STRATEGIES = {
  smart:        { pick: 'gain' },                        // best income gain per gold (knows the model)
  greedy:       { pick: 'cheap' },                       // cheapest open machine, any line
  lineAOnly:    { pick: 'gain', noLine2: true },         // ignores the second line
  rushLine2:    { pick: 'gain', rush: true, line2First: true }, // only builds what milestones need
  line2First:   { pick: 'gain', line2First: true },      // takes the fork: Second line before Export bay
  exportFirst:  { pick: 'gain', exportFirst: true },     // the other branch: Export bay before Second line
  noTools:      { pick: 'gain', noTools: true },
  noCommission: { pick: 'gain', noCommission: true },
  noChain:      { pick: 'gain', noChain: true },         // chain merges switched off (v0.3 behaviour)
  bracketB:     { pick: 'gain', recipeB: 'bracket' },    // Line B independent of Line A
  precisionA:   { pick: 'gain', precision: true },       // Line A stays on Precision (starves kits)
  random:       { pick: 'random' },
  idle:         { pick: 'none' }                         // builds the press, then only waits
};

function rng(seed) { let x = seed >>> 0 || 1; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

export function openBuilds(s) {
  const out = [];
  s.lines.forEach((_, i) => C.STAGES.forEach(k => { const c = E.buildCheck(s, i, k); if (c.module && s.gates[c.module.gate] && c.reason !== 'family') out.push({ line: i, stage: k, m: c.module }); }));
  return out;
}
function gainOf(s, b) {
  const before = E.factoryOutput(s).income;
  const after = E.factoryOutput(s, [{ line: b.line, slots: { [b.stage]: b.m.level } }]).income;
  return after - before;
}
const isLine2Milestone = id => id === 'secondLine' || id === 'advancedFloor';

// Choose the current goal: a milestone, a machine build, or nothing.
function chooseGoal(s, st, mem, rand) {
  if (s.lines[0].slots.press === 0) return { kind: 'build', line: 0, stage: 'press' };
  const b = s.lines.findIndex(l => l.kind === 'B');
  if (b >= 0 && s.lines[b].slots.press === 0) return { kind: 'build', line: b, stage: 'press' };
  if (st.pick === 'none') return null;
  const order = st.line2First ? ['workshop', 'secondLine', 'exportBay', 'advancedFloor'] : C.MILESTONES.map(m => m.id);
  for (const m of order.map(C.milestoneById)) {
    if (st.noLine2 && isLine2Milestone(m.id)) continue;
    if (st.exportFirst && m.id === 'secondLine' && !s.gates.exportBay) continue;
    const p = E.milestoneProgress(s, m.id);
    if (!p.done && p.met) return { kind: 'milestone', id: m.id };
  }
  let opts = openBuilds(s);
  if (!opts.length) return null;
  if (st.rush) {
    const want = opts.filter(o => (o.line === 0 && o.m.level === 2 && !s.gates.workshop) || (o.line === 0 && o.m.level === 3 && !s.gates.exportBay) || (o.line === 1 && o.m.level === 2 && !s.gates.advancedFloor));
    if (want.length) opts = want;
    else if (!C.MILESTONES.every(m => s.gates[m.id])) return null; // save for the milestone
  }
  if (mem.goal && opts.some(o => o.line === mem.goal.line && o.stage === mem.goal.stage)) return mem.goal;
  let pick;
  if (st.pick === 'cheap') pick = opts.sort((a, z) => a.m.cost - z.m.cost)[0];
  else if (st.pick === 'random') pick = opts[Math.floor(rand() * opts.length)];
  else pick = opts.map(o => ({ o, v: (gainOf(s, o) + 0.01) / (o.m.cost + 20) })).sort((a, z) => z.v - a.v)[0].o;
  mem.goal = { kind: 'build', line: pick.line, stage: pick.stage };
  return mem.goal;
}

// One action toward parts `need`; `reserved` cells are not touched.
function workToward(s, need, reserved = new Set()) {
  const plan = E.planBuild(s, need, [...reserved]);
  if (!plan.missing.length) return null;
  const hold = new Set([...plan.cells, ...reserved]);
  const [fam, tier] = plan.missing[0];
  for (let t = tier - 1; t >= 0; t--) {
    const cs = E.activeCells(s.board.size).filter(c => !hold.has(c) && s.board.cells[c]?.fam === fam && s.board.cells[c]?.tier === t);
    if (cs.length >= 2) return { r: E.act(s, cs[0], cs[1]), kind: 'merge' };
  }
  const r = E.stock(s, fam);
  if (r.ok) return { r, kind: 'stock' };
  const junk = E.activeCells(s.board.size).filter(c => !hold.has(c) && s.board.cells[c] && !(s.board.cells[c].fam === fam && s.board.cells[c].tier < tier))
    .sort((a, b) => s.board.cells[a].tier - s.board.cells[b].tier)[0];
  if (junk !== undefined) return { r: E.scrap(s, junk), kind: 'scrap' };
  return null;
}

// Tool goal: raise the weakest tool, limiting machines first, by one tier.
function toolGoal(s) {
  if (!E.toolsUnlocked(s)) return null;
  const out = E.factoryOutput(s);
  let best = null;
  s.lines.forEach((l, i) => C.STAGES.forEach(k => {
    if (l.slots[k] <= 0) return;
    const tier = l.tools[k]?.tier ?? 0;
    if (tier >= C.MAX_TIER) return;
    const score = (out.lines[i].limit.includes(k) ? 0 : 10) + tier;
    if (!best || score < best.score) best = { line: i, stage: k, tier: tier + 1, score };
  }));
  return best;
}

export function simulate(name, seconds = 1800, actionMs = 3000, seed = 7) {
  const st = STRATEGIES[name];
  const rand = rng(seed);
  let s = E.createFactoryState();
  if (st.noChain) s.settings.chain = false;
  const mem = { goal: null };
  const acts = { merge: 0, stock: 0, build: 0, milestone: 0, scrap: 0, tool: 0, deliver: 0, recipe: 0, idle: 0 };
  const timeline = [];
  const marks = [300, 600, 1200, 1800].filter(m => m <= seconds);
  const snaps = {};
  const idleByWindow = {};
  let lastProgressT = 0, worstGap = 0, waitRun = 0, worstWait = 0, exhaustedAt = null, nextAct = 0;
  const progress = (t, ev) => { timeline.push(`${(t / 60).toFixed(1)}m ${ev}`); worstGap = Math.max(worstGap, t - lastProgressT); lastProgressT = t; };

  for (let ms = 0; ms < seconds * 1000; ms += 100) {
    const t = ms / 1000;
    if (ms >= nextAct) {
      nextAct = ms + actionMs;
      let did = null;
      const g = chooseGoal(s, st, mem, rand);
      let reserved = new Set();
      if (g?.kind === 'milestone') {
        const r = E.buyMilestone(s, g.id);
        if (r.ok) { s = r.state; did = 'milestone'; progress(t, g.id); }
      } else if (g?.kind === 'build') {
        const chk = E.buildCheck(s, g.line, g.stage);
        reserved = new Set(chk.plan.cells);
        if (chk.ready) {
          s = E.build(s, g.line, g.stage).state; did = 'build'; mem.goal = null;
          progress(t, `${s.lines[g.line].kind}.${g.stage} L${s.lines[g.line].slots[g.stage]}`);
        } else if (chk.reason === 'parts') {
          const w = workToward(s, chk.module.need);
          if (w?.r.ok) { s = w.r.state; did = w.kind; }
        }
      }
      if (!did) { // recipe policy
        const b = s.lines.findIndex(l => l.kind === 'B');
        const wantB = st.recipeB ?? 'kit';
        if (b >= 0 && s.lines[b].recipeId !== wantB) { const r = E.setRecipe(s, b, wantB); if (r.ok) { s = r.state; did = 'recipe'; } }
        // Precision is needed once (milestone); the precision bot keeps it.
        const wantA = s.gates.precision && (st.precision || (s.counters.precision < 1 && !st.noLine2)) ? 'precision' : 'standard';
        if (!did && s.lines[0].recipeId !== wantA) { const r = E.setRecipe(s, 0, wantA); if (r.ok) { s = r.state; did = 'recipe'; } }
      }
      if (!did && s.commission && !st.noCommission && st.pick !== 'none') {
        const d = E.deliverCommission(s, [...reserved]);
        if (d.ok) { s = d.state; did = 'deliver'; timeline.push(`${(t / 60).toFixed(1)}m commission +${d.events[0].reward}`); }
        else {
          const w = workToward(s, s.commission.need, reserved);
          if (w?.r.ok && w.kind !== 'scrap') { s = w.r.state; did = w.kind; }
        }
      }
      if (!did && !st.noTools && st.pick !== 'none') {
        const tg = toolGoal(s);
        if (tg) {
          const fam = s.families[(tg.line * 3 + C.STAGES.indexOf(tg.stage)) % s.families.length];
          const plan = E.planBuild(s, [[fam, tg.tier]], [...reserved]);
          if (!plan.missing.length && !reserved.has(plan.cells[0])) {
            const r = E.fitTool(s, tg.line, tg.stage, plan.cells[0]);
            if (r.ok) { s = r.state; did = 'tool'; if (r.events[0].returned) s = E.scrap(s, r.events[0].cell).state; }
          } else {
            const w = workToward(s, [[fam, tg.tier]], reserved);
            if (w?.r.ok) { s = w.r.state; did = w.kind; }
          }
        }
      }
      acts[did ?? 'idle']++;
      const win = marks.find(m => t < m) ?? seconds;
      idleByWindow[win] ??= { idle: 0, all: 0 };
      idleByWindow[win].all++;
      if (!did) { idleByWindow[win].idle++; waitRun += actionMs; worstWait = Math.max(worstWait, waitRun); } else waitRun = 0;
    }
    const before = s.counters.crates;
    s = E.advanceFactory(s, 100).state;
    if (before === 0 && s.counters.crates > 0) progress(t, 'first crate');
    if (exhaustedAt === null && s.lines[0].slots.press && !openBuilds(s).length && C.MILESTONES.every(m => s.gates[m.id] || (st.noLine2 && isLine2Milestone(m.id)))) { exhaustedAt = t; timeline.push(`${(t / 60).toFixed(1)}m ALL CONTENT DONE`); }
    const mark = marks.find(m => Math.abs(t + 0.1 - m) < 0.05);
    if (mark) snaps[mark] = { earned: s.counters.earned, income: Math.round(E.factoryOutput(s).income), gates: C.MILESTONES.filter(m => s.gates[m.id]).length, levels: s.lines.map(l => C.STAGES.map(k => l.slots[k]).join('')).join('|'), tools: s.lines.map(l => C.STAGES.map(k => l.tools[k]?.tier ?? 0).join('')).join('|') };
  }
  worstGap = Math.max(worstGap, (exhaustedAt ?? seconds) - lastProgressT);
  if (!E.validateState(structuredClone(s))) throw new Error(`${name}: simulation ended in an invalid state`);
  return { name, merges: s.counters.merges, taps: acts.merge ?? 0, snaps, acts, timeline, worstGapS: Math.round(worstGap), worstWaitS: worstWait / 1000, exhaustedAt, idleByWindow, kits: s.counters.kit, commissions: s.counters.commissions };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const seconds = +(process.argv[2] ?? 1800), actionMs = +(process.argv[3] ?? 3000);
  const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',');
  const rows = Object.keys(STRATEGIES).filter(n => !only || only.includes(n)).map(n => simulate(n, seconds, actionMs));
  if (process.argv.includes('--json')) { console.log(JSON.stringify(rows, null, 1)); process.exit(0); }
  console.log(`Simulated ${seconds}s at one action per ${actionMs}ms. Bot behaviour, not human playtime.`);
  console.log('Cells: earned G / income G·min⁻¹ / milestones bought. idle% = bot actions with nothing useful to do, per window.\n');
  console.log('strategy      | ' + Object.keys(rows[0].snaps).map(m => `${m / 60}m`.padEnd(15)).join(' | ') + ' | idle% windows   | worst gap | all done');
  for (const r of rows) {
    const cells = Object.values(r.snaps).map(v => `${v.earned}/${v.income}/${v.gates}`.padEnd(15)).join(' | ');
    const idle = Object.values(r.idleByWindow).map(w => Math.round(100 * w.idle / w.all)).join('/');
    console.log(`${r.name.padEnd(13)} | ${cells} | ${idle.padEnd(15)} | ${String(r.worstGapS).padStart(7)}s | ${r.exhaustedAt ? (r.exhaustedAt / 60).toFixed(1) + 'm' : '—'}`);
  }
  for (const r of rows) {
    const last = Object.values(r.snaps).at(-1);
    console.log(`\n## ${r.name}  levels ${last?.levels} tools ${last?.tools} kits ${r.kits} commissions ${r.commissions}`);
    console.log(`merges ${r.merges} (${r.taps} merge taps)`);
    console.log(`actions ${JSON.stringify(r.acts)} | longest no-action stretch ${r.worstWaitS}s`);
    console.log('timeline: ' + r.timeline.join(' → '));
  }
  // Sanity gate for CI: a full-length run where the planned bot cannot finish the
  // content, or where random play beats planned play, is a regression.
  const smart = rows.find(r => r.name === 'smart'), random = rows.find(r => r.name === 'random');
  const fails = [];
  if (smart && seconds >= 1800 && actionMs <= 3000 && !smart.exhaustedAt) fails.push('smart bot did not finish all content');
  if (smart && random) {
    const e = r => Object.values(r.snaps).at(-1)?.earned ?? 0;
    if (e(smart) <= e(random)) fails.push('random earned at least as much as smart');
  }
  if (fails.length) { console.error('\nSIM CHECK FAILED: ' + fails.join('; ')); process.exitCode = 1; }
}
