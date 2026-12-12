// Derived, read-only views for the UI. Pure functions of state.
// Design rule (v0.3): previews show what a machine itself will do, never which
// upgrade is "best". Players learn the line from status lights and feedback.
import { FAMILIES, PRODUCTS, STAGES, LINE_KINDS, MILESTONES, partName, effRate, TOOL_BONUS } from './factory-config.mjs';
import {
  activeCells, buildCheck, milestoneProgress, countParts, freeCells, canMerge, planBuild, stageRate, nextModule
} from './factory-engine.mjs';

export const fmtRate = r => (Number.isInteger(r) ? String(r) : r < 10 ? r.toFixed(1) : String(Math.round(r)));
export const stageName = (s, lineIdx, stage) => LINE_KINDS[s.lines[lineIdx].kind].names[stage];
export const moduleName = (s, lineIdx, stage, level) => LINE_KINDS[s.lines[lineIdx].kind].moduleNames[stage][level];

export function partRecipe(fam, tier) {
  if (tier === 0) return `Tap ${FAMILIES[fam].short} stock`;
  return `Merge 2 × ${partName(fam, tier - 1)}`;
}
export const toolLabel = tool => tool ? `${partName(tool.fam, tool.tier)} +${TOOL_BONUS[tool.tier]}%` : 'No tool';

export function upgradePreview(s, lineIdx, stage) {
  const chk = buildCheck(s, lineIdx, stage);
  const line = s.lines[lineIdx];
  if (!chk.module) return { ...chk };
  const m = chk.module;
  return {
    ...chk,
    name: moduleName(s, lineIdx, stage, m.level),
    rateBefore: stageRate(line, stage),
    rateAfter: effRate(line.kind, stage, m.level, line.tools[stage])
  };
}

const PLAIN = { idle: 'Empty slot', running: 'Working', starved: 'Needs stock', blocked: 'Output full', paused: 'Paused' };
const STARVED = { goods: 'Needs goods', stock: 'Needs stock', frames: 'Needs frames', feed: 'Needs A goods' };
export function statusText(stage, status, starved = null) {
  if (status === 'starved' && starved) return STARVED[starved];
  if (status === 'idle' && stage !== 'press') return 'Ready';
  return PLAIN[status];
}

function buildGoal(s, lineIdx, stage, tracked) {
  const pv = upgradePreview(s, lineIdx, stage);
  const nm = stageName(s, lineIdx, stage);
  const lvl = pv.module.level;
  const title = lvl === 1 ? `Build the ${nm}` : `${nm} → Lv ${lvl}`;
  const detail = lvl === 1 ? (lineIdx === 0 ? 'Gear + Bolt are all it takes.' : 'Starts Line B.') : `${nm} ${fmtRate(pv.rateBefore)} → ${fmtRate(pv.rateAfter)} per min`;
  return { kind: 'build', line: lineIdx, stage, chk: pv, title, detail, tracked };
}

// The single next goal: what the player chose to track, else the cheapest open
// machine. Milestones take over once their requirements are met.
export function nextGoal(s) {
  if (s.lines[0].slots.press === 0) return buildGoal(s, 0, 'press', false);
  if (s.counters.crates === 0) return { kind: 'wait', title: 'First crate on its way', detail: 'Watch the line: stock → goods → crate.' };
  const b = s.lines.findIndex(l => l.kind === 'B');
  if (b >= 0 && s.lines[b].slots.press === 0) return buildGoal(s, b, 'press', false);
  const ready = MILESTONES.map(m => milestoneProgress(s, m.id)).filter(p => !p.done && p.met);
  if (ready.length > 1) return { kind: 'choice', ids: ready.map(p => p.milestone.id), title: 'Choose your next expansion', detail: ready.map(p => `${p.milestone.name} ${p.milestone.cost} G`).join(' or ') };
  if (ready.length === 1) { const p = ready[0], m = p.milestone; return { kind: 'milestone', id: m.id, title: m.name, p, detail: p.affordable ? m.unlocks.join(' · ') : `Save ${m.cost} G · ${m.unlocks[0]}` }; }
  if (s.target && nextModule(s, s.target.line, s.target.stage)) return buildGoal(s, s.target.line, s.target.stage, true);
  const open = [];
  s.lines.forEach((_, i) => STAGES.forEach(k => { const c = buildCheck(s, i, k); if (c.module && s.gates[c.module.gate] && c.reason !== 'family') open.push({ i, k, cost: c.module.cost }); }));
  if (open.length) { open.sort((a, z) => a.cost - z.cost || a.i - z.i); return buildGoal(s, open[0].i, open[0].k, false); }
  const m = MILESTONES.find(x => !s.gates[x.id]);
  if (m) { const p = milestoneProgress(s, m.id); return { kind: 'milestone', id: m.id, title: m.name, p, detail: p.rows.map(r => `${r.label} ${Math.min(r.have, r.need)}/${r.need}`).join(' · ') }; }
  return { kind: 'done', title: 'Factory complete', detail: 'Every machine is at its top level. Tune tools and products for the best output.' };
}

// Tutorial hint: cells to highlight and one line of guidance. Follows the current
// state, so deviating never resets anything.
export function guidance(s, selected = null) {
  const line = s.lines[0];
  const cells = activeCells(s.board.size);
  if (s.tutorial.skipped) return { text: null, cells: [] };
  if (line.slots.press === 0) {
    const hasGear = countParts(s, 'leaf', 1) > 0, hasBolt = countParts(s, 'wood', 1) > 0;
    if (hasGear && hasBolt) return { text: 'Tap Build & Install to place your Press.', cells: [], cta: true };
    const want = !hasGear ? 'leaf' : 'wood';
    const pair = findPair(s, want, 0);
    if (pair) {
      if (selected !== null && pair.includes(selected)) return { text: `Now tap the other ${partName(want, 0)}.`, cells: pair.filter(c => c !== selected) };
      return { text: `Merge two ${partName(want, 0)}s into a ${partName(want, 1)}.`, cells: pair };
    }
    return { text: `Tap ${FAMILIES[want].short} stock for parts.`, cells: [], stock: want };
  }
  if (!freeCells(s).length && !cells.some(a => cells.some(c => canMerge(s, a, c)))) {
    return { text: 'Workbench full — select a part and Scrap it, or fit it as a tool.', cells: [] };
  }
  const g = nextGoal(s);
  const early = s.counters.builds < 4 || (g.kind === 'build' && g.chk.module.level === 1);
  if (early && g.kind === 'build' && s.gates[g.chk.module.gate]) {
    if (g.chk.ready) return { text: `Tap Build & Install for the ${stageName(s, g.line, g.stage)}.`, cells: [] };
    const step = nextStep(s, g.chk.module.need);
    if (step) return step;
  }
  return { text: null, cells: [] };
}

export function nextStep(s, need) {
  const plan = planBuild(s, need);
  if (!plan.missing.length) return null;
  const reserved = new Set(plan.cells);
  const [fam, tier] = plan.missing[0];
  for (let t = tier - 1; t >= 0; t--) {
    const cs = activeCells(s.board.size).filter(c => !reserved.has(c) && s.board.cells[c]?.fam === fam && s.board.cells[c]?.tier === t);
    if (cs.length >= 2) return { text: `Merge two ${partName(fam, t)}s → ${partName(fam, t + 1)}.`, cells: [cs[0], cs[1]] };
  }
  return { text: `Tap ${FAMILIES[fam].short} stock — you need a ${partName(fam, tier)}.`, cells: [], stock: fam };
}

export function findPair(s, fam, tier) {
  const cs = activeCells(s.board.size).filter(c => s.board.cells[c]?.fam === fam && s.board.cells[c]?.tier === tier);
  return cs.length >= 2 ? [cs[0], cs[1]] : null;
}

// Plain-language feedback after a build: what the line actually gained.
export function buildFeedback(s, lb, label = null) {
  if (!lb) return null;
  const nm = label ?? `${stageName(s, lb.line, lb.stage)} Lv ${lb.level}`;
  const d = lb.afterIncome - lb.beforeIncome;
  if (lb.level === 1) return `${label ?? stageName(s, lb.line, lb.stage)} installed.`;
  if (d > 0.01) return `${nm}: factory output ${fmtRate(lb.beforeIncome)} → ${fmtRate(lb.afterIncome)} G/min.`;
  return `${nm} is faster, but output is unchanged — another machine is holding the line back.`;
}
export const productNote = id => `${PRODUCTS[id].price} G · ${PRODUCTS[id].note}`;
