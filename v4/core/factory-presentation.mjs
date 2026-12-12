// Derived, read-only views for the UI. Pure functions of state.
import { FAMILIES, PRODUCTS, STAGES, STAGE_NAMES, MODULE_NAMES, MILESTONES, partName, MAX_LEVEL } from './factory-config.mjs';
import {
  activeCells, buildCheck, theoreticalRate, theoreticalIncome, bottleneck, milestoneProgress, countParts, freeCells, canMerge, planBuild
} from './factory-engine.mjs';

export const fmtRate = r => (Number.isInteger(r) ? String(r) : r.toFixed(1));
export const needLabel = ([fam, tier]) => `${partName(fam, tier)}`;
export const tierLabel = tier => `T${tier}`;

// How to obtain a part: plain recipe text.
export function partRecipe(fam, tier) {
  if (tier === 0) return `Tap ${FAMILIES[fam].short} stock`;
  return `Merge 2 × ${partName(fam, tier - 1)}`;
}

export function bestRecipe(s, slots) {
  const ids = Object.keys(PRODUCTS).filter(id => !PRODUCTS[id].gate || s.gates[PRODUCTS[id].gate]);
  return ids.reduce((a, b) => (theoreticalIncome(slots, b) > theoreticalIncome(slots, a) ? b : a));
}

export function upgradePreview(s, lineIdx, stage) {
  const line = s.lines[lineIdx];
  const chk = buildCheck(s, lineIdx, stage);
  if (!chk.module) return { ...chk, before: null, after: null };
  const before = { ...line.slots };
  const after = { ...line.slots, [stage]: chk.module.level };
  const recipe = line.recipeId;
  const inc0 = theoreticalIncome(before, recipe), inc1 = theoreticalIncome(after, recipe);
  const rate0 = theoreticalRate(before, recipe), rate1 = theoreticalRate(after, recipe);
  let note = null;
  if (inc1 <= inc0 && STAGES.every(k => after[k] > 0)) {
    const limit = bottleneck(after, recipe).map(k => STAGE_NAMES[k]).join(' & ');
    note = `No gain yet — ${limit} still limits the line. Prepares a later upgrade.`;
  }
  return {
    ...chk, recipe,
    name: MODULE_NAMES[stage][chk.module.level],
    before: { rate: rate0, income: inc0 },
    after: { rate: rate1, income: inc1 },
    note
  };
}

const PLAIN = {
  idle: 'Empty slot',
  running: 'Working',
  starved: 'Needs stock',
  blocked: 'Output full',
  paused: 'Paused'
};
export function statusText(stage, status) {
  if (status === 'starved' && stage === 'packer') return 'Needs goods';
  if (status === 'idle' && stage !== 'press') return 'Ready';
  return PLAIN[status];
}

// The single next goal. Never forces a sequence: any open upgrade is allowed.
export function nextGoal(s) {
  const line = s.lines[0];
  if (line.slots.press === 0) {
    const chk = buildCheck(s, 0, 'press');
    return { kind: 'build', stage: 'press', title: 'Build the Press', chk,
      detail: chk.ready ? 'Gear + Bolt are ready. Install it to start the line.' : 'Needs a Gear and a Bolt.' };
  }
  if (s.counters.crates === 0) return { kind: 'wait', title: 'First crate on its way', detail: 'Watch the line: stock → goods → crate.' };
  for (const m of MILESTONES) {
    const p = milestoneProgress(s, m.id);
    if (!p.done && p.met) return { kind: 'milestone', id: m.id, title: m.name, p, detail: p.affordable ? m.unlocks.join(' · ') : `Save up ${m.cost} G · ${m.unlocks[0]}` };
  }
  // Recommend the bottleneck's next module if its gate is open, else cheapest open module.
  const open = STAGES.map(k => upgradePreview(s, 0, k)).filter(p => p.module && s.gates[p.module.gate]);
  if (open.length) {
    const bn = bottleneck(line.slots, line.recipeId);
    const ranked = [...open].sort((a, b) => (bn.includes(b.module.stage) - bn.includes(a.module.stage)) || ((b.after.income - b.before.income) - (a.after.income - a.before.income)) || a.module.cost - b.module.cost);
    const pick = ranked.find(p => p.ready) ?? ranked[0];
    const stage = pick.module.stage;
    const gain = pick.after.income - pick.before.income;
    return { kind: 'build', stage, chk: pick, title: `${STAGE_NAMES[stage]} → Lv ${pick.module.level}`,
      detail: gain > 0 ? `${fmtRate(pick.before.income)} → ${fmtRate(pick.after.income)} G/min` : (pick.note ?? '') };
  }
  const m = MILESTONES.find(x => !s.gates[x.id]);
  if (m) { const p = milestoneProgress(s, m.id); return { kind: 'milestone', id: m.id, title: m.name, p, detail: p.rows.map(r => `${r.label} ${Math.min(r.have, r.need)}/${r.need}`).join(' · ') }; }
  if (STAGES.every(k => line.slots[k] >= MAX_LEVEL)) return { kind: 'done', title: 'Line fully upgraded', detail: 'Switch products to tune your income. More floors are coming.' };
  return { kind: 'done', title: 'Keep the line running', detail: 'More machines are coming in the next update.' };
}

// Tutorial hint: which cells to highlight and one line of guidance.
// Follows current state, so deviating never resets anything.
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
  if (!freeCells(s).length && !cells.some(a => cells.some(b => canMerge(s, a, b)))) {
    return { text: 'Workbench full — select a part and Scrap it to make room.', cells: [] };
  }
  // Early game: keep pointing at the single next useful action toward the goal.
  if (s.counters.builds < 4) {
    const g = nextGoal(s);
    if (g.kind === 'build' && g.chk?.module && s.gates[g.chk.module.gate]) {
      if (g.chk.ready) return { text: `Tap Build & Install to upgrade the ${STAGE_NAMES[g.stage]}.`, cells: [] };
      const step = nextStep(s, g.chk.module.need);
      if (step) return step;
    }
  }
  return { text: null, cells: [] };
}

// The next merge (or stock tap) that makes progress toward an exact part list.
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
