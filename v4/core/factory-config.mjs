// Pocket Foundry 2.0 — single source of truth for balance data.
// Every number is a tuning hypothesis (docs/PF2_DESIGN.md, docs/PF2_EXPERIMENTS.md);
// the engine, the UI previews and the economy simulator all read this file.

export const GAME_VERSION = '0.4.0';
export const SCHEMA_VERSION = 2;
export const SAVE_KEY = 'pocket-foundry-v2';
export const TELEMETRY_KEY = 'pocket-foundry-v2-telemetry';

// ---------------------------------------------------------------- workbench
export const GRID = 6;
export const AREAS = {
  4: { rows: [1, 4], cols: [1, 4] },
  5: { rows: [1, 5], cols: [1, 5] },
  6: { rows: [0, 5], cols: [0, 5] }
};
export const MAX_TIER = 4;
export const FAMILIES = {
  leaf: { id: 'leaf', name: 'Metal', short: 'Metal', parts: ['Metal blank', 'Gear', 'Gear pair', 'Gearbox', 'Drive shaft'] },
  wood: { id: 'wood', name: 'Fastener', short: 'Fastener', parts: ['Steel pin', 'Bolt', 'Bearing', 'Coupling', 'Piston'] },
  water: { id: 'water', name: 'Fluid', short: 'Fluid', parts: ['Pipe', 'Elbow', 'Valve', 'Manifold', 'Pump'] },
  crystal: { id: 'crystal', name: 'Electronics', short: 'Circuit', parts: ['Copper pad', 'Terminal', 'Circuit board', 'Relay', 'Controller'] }
};
export const STARTER_FAMILIES = ['leaf', 'wood'];
export const partName = (fam, tier) => FAMILIES[fam]?.parts[tier] ?? '?';
export const STARTING_PARTS = [
  { cell: 14, fam: 'leaf', tier: 0 },
  { cell: 15, fam: 'leaf', tier: 0 },
  { cell: 21, fam: 'wood', tier: 1 }
];
// Raw parts per stock tap. Expansions raise the batch (less tapping) but never
// hand out merged parts, so every T1+ part is still made by merging.
export const STOCK_BATCH = { base: 2, workshop: 3, advancedFloor: 4 };

// ---------------------------------------------------------------- simulation
// 1 minute = 3,326,400 integer units: every base stage duration and the
// 100 ms step (5,544 units) are exact. Tool bonuses round to the nearest unit.
export const UNITS_PER_MIN = 3326400;
export const STEP_MS = 100;
export const UNITS_PER_STEP = UNITS_PER_MIN / 600;
export const MAX_FRAME_MS = 250;
export const STOCK_CAP = 6;
export const GOODS_CAP = 6;
export const INTAKE_CAP = 6;
export const STAGES = ['press', 'assembler', 'packer'];
export const MAX_LEVEL = 4;

// Tool sockets: any merged part (T1+) fitted into a machine speeds it up.
// Removable and swappable at any time; the part returns to the workbench.
// v0.4: sockets open after the third build (~1 min) so merging has a use while
// saving for the Workshop (E9: that wait was most of the early idle time).
export const TOOL_GATE = 'tools';
export const TOOL_GATE_BUILDS = 3;
export const TOOL_BONUS = [0, 10, 20, 35, 50]; // percent by tier

export const PRODUCTS = {
  standard: { id: 'standard', name: 'Standard', stock: 1, intake: 0, price: 5, gate: null, line: 'A', note: '1 stock', tag: '1 stock' },
  precision: { id: 'precision', name: 'Precision', stock: 2, intake: 0, price: 8, gate: 'precision', line: 'A', note: '2 stock', tag: '2 stock' },
  bracket: { id: 'bracket', name: 'Bracket', stock: 1, intake: 0, price: 6, gate: null, line: 'B', note: '1 frame', tag: '1 frame' },
  kit: { id: 'kit', name: 'Kit', stock: 1, intake: 1, price: 16, gate: null, line: 'B', note: '1 frame + 1 Standard good from Line A', tag: '+ A good' }
};

// Two line kinds. Line B is not a bigger Line A: its Kit Bench needs a
// Standard good from Line A for every kit, so the lines compete and cooperate.
export const LINE_KINDS = {
  A: {
    title: 'Line A', products: ['standard', 'precision'],
    names: { press: 'Press', assembler: 'Assembler', packer: 'Packer' },
    role: { press: 'Stamps stock from bar metal', assembler: 'Turns stock into goods', packer: 'Boxes goods and sells crates' },
    rates: { press: [0, 24, 36, 54, 72], assembler: [0, 18, 30, 42, 60], packer: [0, 20, 32, 44, 64] },
    modules: { // [need, cost, gate] for levels 1..4
      press: [null, [[['leaf', 1], ['wood', 1]], 0, 'start'], [[['leaf', 2], ['wood', 1]], 50, 'firstCrate'], [[['leaf', 3], ['wood', 2]], 170, 'workshop'], [[['leaf', 4], ['water', 2]], 860, 'exportBay']],
      assembler: [null, null, [[['leaf', 1], ['wood', 1]], 35, 'firstCrate'], [[['leaf', 2], ['wood', 3]], 190, 'workshop'], [[['leaf', 3], ['crystal', 3]], 940, 'exportBay']],
      packer: [null, null, [[['leaf', 1], ['wood', 2]], 45, 'firstCrate'], [[['leaf', 3], ['wood', 1]], 160, 'workshop'], [[['leaf', 2], ['water', 4]], 820, 'exportBay']]
    },
    moduleNames: {
      press: ['—', 'Bench Press', 'Twin-Roller Press', 'Hydraulic Press', 'Drive Press'],
      assembler: ['—', 'Hand Assembler', 'Arm Assembler', 'Twin-Arm Assembler', 'Robot Cell'],
      packer: ['—', 'Crate Packer', 'Belt Packer', 'Stacking Packer', 'Rapid Packer']
    }
  },
  B: {
    title: 'Line B', products: ['bracket', 'kit'],
    names: { press: 'Frame Press', assembler: 'Kit Bench', packer: 'Strapper' },
    role: { press: 'Bends steel frames', assembler: 'Fits a frame (and, for kits, a Line A good)', packer: 'Straps and ships' },
    rates: { press: [0, 12, 20, 30, 45], assembler: [0, 10, 16, 26, 40], packer: [0, 14, 22, 34, 48] },
    modules: {
      press: [null, [[['leaf', 1], ['wood', 1]], 0, 'secondLine'], [[['leaf', 2], ['water', 1]], 280, 'secondLine'], [[['leaf', 3], ['water', 2]], 1140, 'advancedFloor'], [[['leaf', 4], ['water', 3]], 2160, 'advancedFloor']],
      assembler: [null, null, [[['wood', 2], ['crystal', 1]], 320, 'secondLine'], [[['wood', 3], ['crystal', 2]], 1200, 'advancedFloor'], [[['crystal', 4], ['wood', 3]], 2340, 'advancedFloor']],
      packer: [null, null, [[['leaf', 2], ['crystal', 1]], 260, 'secondLine'], [[['water', 3], ['wood', 2]], 1060, 'advancedFloor'], [[['water', 4], ['crystal', 3]], 2040, 'advancedFloor']]
    },
    moduleNames: {
      press: ['—', 'Frame Brake', 'Twin Brake', 'Servo Brake', 'Press Brake Cell'],
      assembler: ['—', 'Kit Bench', 'Rotary Bench', 'Twin Rotary', 'Kitting Cell'],
      packer: ['—', 'Hand Strapper', 'Arch Strapper', 'Twin Strapper', 'Auto Strapper']
    }
  }
};
export const kindOf = line => LINE_KINDS[line.kind];
export function baseRate(kind, stage, level) { return LINE_KINDS[kind].rates[stage][level]; }
export function toolPct(tool) { return tool ? TOOL_BONUS[tool.tier] : 0; }
export const effRate = (kind, stage, level, tool) => baseRate(kind, stage, level) * (100 + toolPct(tool)) / 100;
export const durationUnits = (kind, stage, level, tool) => Math.round(UNITS_PER_MIN * 100 / (baseRate(kind, stage, level) * (100 + toolPct(tool))));
export function moduleFor(kind, stage, level) {
  const m = LINE_KINDS[kind]?.modules[stage]?.[level];
  return m ? { kind, stage, level, need: m[0], cost: m[1], gate: m[2] } : null;
}

// ---------------------------------------------------------------- milestones
// After the Workshop the path forks: Export bay and Second line can be bought
// in either order (a real, recoverable choice). Advanced floor needs both.
export const MILESTONES = [
  { id: 'workshop', name: 'Workshop expansion', cost: 110, after: [], reqs: { upgradedA: 2, crates: 12 },
    unlocks: ['5×5 workbench', 'Level 3 machines', 'Commissions', '3 parts per stock tap'] },
  { id: 'exportBay', name: 'Export bay', cost: 450, after: ['workshop'], reqs: { l3A: 2, crates: 45 },
    unlocks: ['6×6 workbench', 'Fluid & Electronics stock', 'Level 4 machines'] },
  { id: 'secondLine', name: 'Second line', cost: 700, after: ['workshop'], reqs: { precision: 1, crates: 60 },
    unlocks: ['Line B: frames, brackets and kits', 'Kits use Line A goods'] },
  { id: 'advancedFloor', name: 'Advanced floor', cost: 1900, after: ['exportBay', 'secondLine'], reqs: { upgradedB: 2, lineB: 25 },
    unlocks: ['Level 3–4 for Line B', '4 parts per stock tap'] }
];
export const milestoneById = id => MILESTONES.find(m => m.id === id) ?? null;

// ---------------------------------------------------------------- commissions
// A finite, handcrafted deck (no endless repeats). Optional, no expiry, free
// skip (moves the card to the back). The next card arrives after `gap(n)` more
// crates. Reward = 1.25 × Σ 3·2^tier of the parts (spec: 10–25 % over value).
export const partValue = tier => 3 * 2 ** tier;
export const commissionReward = need => Math.round(1.25 * need.reduce((n, [, t]) => n + partValue(t), 0));
export const COMMISSION = {
  gate: 'workshop',
  incomeMinutes: 0.75, // plus 45 s of current factory income, so late cards stay worth it
  gap: n => 12 + 6 * n,
  deck: [
    [['leaf', 2], ['wood', 1], ['leaf', 1]],
    [['wood', 2], ['leaf', 1], ['wood', 1]],
    [['leaf', 3], ['wood', 1], ['wood', 0]],
    [['wood', 3], ['leaf', 2], ['leaf', 0]],
    [['leaf', 3], ['wood', 3], ['leaf', 1]],
    [['water', 2], ['crystal', 1], ['leaf', 2]],
    [['crystal', 2], ['water', 2], ['wood', 2]],
    [['leaf', 4], ['wood', 2], ['water', 1]],
    [['water', 3], ['crystal', 3], ['leaf', 2]],
    [['wood', 4], ['crystal', 2], ['water', 2]],
    [['crystal', 4], ['leaf', 3], ['wood', 3]],
    [['water', 4], ['leaf', 4], ['crystal', 3]]
  ]
};
