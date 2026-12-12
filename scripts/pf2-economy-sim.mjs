// Pocket Foundry 2.0 economy simulator. Bot players act through the real engine.
// Output is simulated time, NOT human playtime. Usage: node scripts/pf2-economy-sim.mjs [seconds] [actionMs]
import * as C from '../v4/core/factory-config.mjs';
import * as E from '../v4/core/factory-engine.mjs';
import { nextGoal, bestRecipe } from '../v4/core/factory-presentation.mjs';

const noCommission = new Set(['balancedNoCommission', 'idle']);
const ORDER = {
  balanced: null,
  pressFirst: ['press', 'assembler', 'packer'],
  assemblerFirst: ['assembler', 'packer', 'press'],
  packerFirst: ['packer', 'assembler', 'press']
};

// Which build/milestone the bot is working toward.
function target(s, policy) {
  if (s.lines[0].slots.press === 0) return { kind: 'build', stage: 'press' };
  if (policy === 'idle') return null;
  for (const m of C.MILESTONES) { const p = E.milestoneProgress(s, m.id); if (!p.done && p.met) return { kind: 'milestone', id: m.id }; }
  if (policy === 'balanced' || policy === 'balancedNoCommission') { const g = nextGoal(s); return g.kind === 'build' || g.kind === 'milestone' ? g : null; }
  for (const k of ORDER[policy]) { const m = E.nextModule(s, 0, k); if (m && s.gates[m.gate]) return { kind: 'build', stage: k }; }
  return null;
}

// One player action toward the part a target still needs. Returns {state, kind} or null to wait.
function workToward(s, need, policy, extra = new Set()) {
  const plan = E.planBuild(s, need);
  if (!plan.missing.length) return null;
  const reserved = new Set([...plan.cells, ...extra]);
  const [fam, tier] = plan.missing[0];
  // find the highest tier below `tier` we can merge now
  for (let t = tier - 1; t >= 0; t--) {
    const cells = E.activeCells(s.board.size).filter(c => !reserved.has(c) && s.board.cells[c]?.fam === fam && s.board.cells[c]?.tier === t);
    if (cells.length >= 2) return { r: E.act(s, cells[0], cells[1]), kind: 'merge' };
  }
  if (s.gates.workshop && tier >= 1) { const r = E.assist(s, fam, 't1'); if (r.ok) return { r, kind: 'assist' }; }
  const r = E.stock(s, fam);
  if (r.ok) return { r, kind: 'stock' };
  // board full: scrap a part no current need uses
  const junk = E.activeCells(s.board.size).find(c => !reserved.has(c) && s.board.cells[c] && !(s.board.cells[c].fam === fam && s.board.cells[c].tier < tier));
  if (junk !== undefined) return { r: E.scrap(s, junk), kind: 'scrap' };
  return null;
}

export function simulate(policy, seconds = 600, actionMs = 1500) {
  let s = E.createFactoryState();
  const stats = { policy, actions: { merge: 0, stock: 0, build: 0, milestone: 0, scrap: 0, assist: 0, recipe: 0 }, events: [], status: { running: 0, starved: 0, blocked: 0, idle: 0 }, coinWait: 0, worstCoinWait: 0, idleActions: 0 };
  let nextAction = 0, waitStart = null;
  for (let t = 0; t < seconds * 1000; t += 100) {
    if (t >= nextAction) {
      nextAction = t + actionMs;
      const tg = target(s, policy);
      let acted = false;
      if (tg?.kind === 'build') {
        const chk = E.buildCheck(s, 0, tg.stage);
        if (chk.ready) {
          s = E.build(s, 0, tg.stage).state; stats.actions.build++; acted = true;
          stats.events.push({ t: t / 1000, ev: `${tg.stage} L${s.lines[0].slots[tg.stage]}` });
          if (policy.startsWith('balanced')) { const best = bestRecipe(s, s.lines[0].slots); if (best !== s.lines[0].recipeId) { s = E.setRecipe(s, 0, best).state; stats.actions.recipe++; } }
        } else if (chk.reason !== 'gate') {
          const w = workToward(s, chk.module.need, policy);
          if (w?.r.ok) { s = w.r.state; stats.actions[w.kind]++; acted = true; }
        }
        // waiting purely on coins with all parts in hand = dead time
        if (!acted && chk.reason === 'coins') { if (waitStart === null) waitStart = t; } else if (waitStart !== null) { stats.worstCoinWait = Math.max(stats.worstCoinWait, t - waitStart); waitStart = null; }
      } else if (tg?.kind === 'milestone') {
        const r = E.buyMilestone(s, tg.id);
        if (r.ok) { s = r.state; stats.actions.milestone++; acted = true; stats.events.push({ t: t / 1000, ev: tg.id }); }
        else if (waitStart === null) waitStart = t;
      }
      // Spare action: work on the optional commission (except for policies that ignore it).
      if (!acted && s.commission && !noCommission.has(policy)) {
        const d = E.deliverCommission(s);
        if (d.ok) { s = d.state; stats.actions.deliver = (stats.actions.deliver ?? 0) + 1; acted = true; stats.events.push({ t: t / 1000, ev: `commission +${d.events[0].reward}` }); }
        else {
          const tgNeed = tg?.kind === 'build' ? E.buildCheck(s, 0, tg.stage) : null;
          // never consume parts reserved for the current build target
          const w = workToward(s, s.commission.need, policy, tgNeed?.module ? new Set(E.planBuild(s, tgNeed.module.need).cells) : new Set());
          if (w?.r.ok) { s = w.r.state; stats.actions[w.kind]++; acted = true; }
        }
      }
      if (!acted) stats.idleActions++;
    }
    const before = s.counters.crates;
    s = E.advanceFactory(s, 100).state;
    if (before === 0 && s.counters.crates > 0) stats.events.push({ t: t / 1000, ev: 'first crate' });
    for (const k of C.STAGES) stats.status[E.stageStatus(s, 0, k)]++;
  }
  if (waitStart !== null) stats.worstCoinWait = Math.max(stats.worstCoinWait, seconds * 1000 - waitStart);
  const tot = Object.values(stats.status).reduce((a, b) => a + b, 0);
  return {
    policy, crates: s.counters.crates, earned: s.counters.earned, coins: s.coins,
    slots: { ...s.lines[0].slots }, recipe: s.lines[0].recipeId, gates: Object.keys(s.gates).filter(k => s.gates[k]),
    actions: stats.actions, idleActions: stats.idleActions,
    statusShare: Object.fromEntries(Object.entries(stats.status).map(([k, v]) => [k, +(v / tot).toFixed(3)])),
    worstCoinWaitS: stats.worstCoinWait / 1000,
    timeline: stats.events
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const seconds = +(process.argv[2] ?? 600), actionMs = +(process.argv[3] ?? 1500);
  const rows = ['balanced', 'balancedNoCommission', 'pressFirst', 'assemblerFirst', 'packerFirst', 'idle'].map(p => simulate(p, seconds, actionMs));
  for (const r of rows) {
    console.log(`\n## ${r.policy}: ${r.crates} crates, ${r.earned} G earned, end slots P${r.slots.press}/A${r.slots.assembler}/K${r.slots.packer} ${r.recipe}`);
    console.log(`actions ${JSON.stringify(r.actions)} idle-actions ${r.idleActions} | stage time ${JSON.stringify(r.statusShare)} | worst wait on coins ${r.worstCoinWaitS}s`);
    console.log('timeline: ' + r.timeline.map(e => `${e.t}s ${e.ev}`).join(' → '));
  }
}
