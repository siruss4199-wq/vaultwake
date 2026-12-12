// Pocket Foundry 2.0 — single source of truth for balance data.
// Every number here is a tuning hypothesis (see docs/PF2_DESIGN.md §4.3); the
// engine, the UI previews and the economy simulator all read this object.

export const SCHEMA_VERSION = 1;
export const SAVE_KEY = 'pocket-foundry-v2';
export const TELEMETRY_KEY = 'pocket-foundry-v2-telemetry';

// ---------------------------------------------------------------- workbench
// Backing grid is 6x6; only the active area is rendered and usable.
export const GRID = 6;
export const AREAS = {
  4: { rows: [1, 4], cols: [1, 4] }, // 16 cells, centred
  5: { rows: [1, 5], cols: [1, 5] }, // grows right/down: old cells stay inside
  6: { rows: [0, 5], cols: [0, 5] }
};
export const MAX_TIER = 4;

// Stable family IDs keep compatibility with the legacy catalogue.
export const FAMILIES = {
  leaf: { id: 'leaf', name: 'Metal', short: 'Metal', parts: ['Metal blank', 'Gear', 'Gear pair', 'Gearbox', 'Drive shaft'] },
  wood: { id: 'wood', name: 'Fastener', short: 'Fastener', parts: ['Steel pin', 'Bolt', 'Bearing', 'Coupling', 'Piston'] },
  water: { id: 'water', name: 'Fluid', short: 'Fluid', parts: ['Pipe', 'Elbow', 'Valve', 'Manifold', 'Pump'] },
  crystal: { id: 'crystal', name: 'Electronics', short: 'Circuit', parts: ['Copper pad', 'Terminal', 'Circuit board', 'Relay', 'Controller'] }
};
export const STARTER_FAMILIES = ['leaf', 'wood'];
export const partName = (fam, tier) => FAMILIES[fam]?.parts[tier] ?? '?';
export const rawEquivalent = tier => 2 ** tier;

// Opening board: two metal blanks + one bolt, placed so the pair is adjacent.
export const STARTING_PARTS = [
  { cell: 14, fam: 'leaf', tier: 0 },
  { cell: 15, fam: 'leaf', tier: 0 },
  { cell: 21, fam: 'wood', tier: 1 }
];
export const STOCK_BATCH = 2;

// ---------------------------------------------------------------- simulation
// Integer time base: 1 minute = 3,326,400 units, so every stage duration
// (60s / rate) and the 100 ms fixed step are exact integers. No hidden
// rounding: a 18/min assembler really completes 18 jobs per minute.
export const UNITS_PER_MIN = 3326400;
export const STEP_MS = 100;
export const UNITS_PER_STEP = UNITS_PER_MIN / 600; // 5544
export const MAX_FRAME_MS = 250;
export const STOCK_CAP = 6;
export const GOODS_CAP = 6;
export const STAGES = ['press', 'assembler', 'packer'];
export const STAGE_NAMES = { press: 'Press', assembler: 'Assembler', packer: 'Packer' };
export const STAGE_ROLE = {
  press: 'Stamps raw stock from bar metal',
  assembler: 'Turns stock into goods',
  packer: 'Boxes goods and sells crates'
};
// Units per minute by level (index 0 = not installed).
export const RATES = {
  press: [0, 24, 36, 54, 72],
  assembler: [0, 18, 30, 42, 60],
  packer: [0, 20, 32, 44, 64]
};
export const MAX_LEVEL = 4;
export const durationUnits = (stage, level) => UNITS_PER_MIN / RATES[stage][level];

export const PRODUCTS = {
  standard: { id: 'standard', name: 'Standard', stock: 1, price: 5, gate: null },
  precision: { id: 'precision', name: 'Precision', stock: 2, price: 8, gate: 'precision' }
};

// ---------------------------------------------------------------- modules
// need: [family, tier] pairs consumed exactly; cost in coins; gate id.
export const MODULES = [
  { stage: 'press', level: 1, need: [['leaf', 1], ['wood', 1]], cost: 0, gate: 'start' },
  { stage: 'assembler', level: 2, need: [['leaf', 1], ['wood', 1]], cost: 35, gate: 'firstCrate' },
  { stage: 'packer', level: 2, need: [['leaf', 1], ['wood', 2]], cost: 45, gate: 'firstCrate' },
  { stage: 'press', level: 2, need: [['leaf', 2], ['wood', 1]], cost: 50, gate: 'firstCrate' },
  { stage: 'press', level: 3, need: [['leaf', 3], ['wood', 2]], cost: 130, gate: 'workshop' },
  { stage: 'assembler', level: 3, need: [['leaf', 2], ['wood', 3]], cost: 145, gate: 'workshop' },
  { stage: 'packer', level: 3, need: [['leaf', 3], ['wood', 1]], cost: 120, gate: 'workshop' },
  { stage: 'press', level: 4, need: [['leaf', 4], ['water', 2]], cost: 360, gate: 'exportBay' },
  { stage: 'assembler', level: 4, need: [['leaf', 3], ['crystal', 3]], cost: 380, gate: 'exportBay' },
  { stage: 'packer', level: 4, need: [['leaf', 2], ['water', 4]], cost: 340, gate: 'exportBay' }
];
export const moduleFor = (stage, level) => MODULES.find(m => m.stage === stage && m.level === level) ?? null;
export const MODULE_NAMES = {
  press: ['—', 'Bench Press', 'Twin-Roller Press', 'Hydraulic Press', 'Drive Press'],
  assembler: ['—', 'Hand Assembler', 'Arm Assembler', 'Twin-Arm Assembler', 'Robot Cell'],
  packer: ['—', 'Crate Packer', 'Belt Packer', 'Stacking Packer', 'Rapid Packer']
};

// ---------------------------------------------------------------- milestones
export const MILESTONES = [
  {
    id: 'workshop', name: 'Workshop expansion', cost: 110,
    reqs: { upgradedStages: 2, crates: 12 },
    unlocks: ['Workbench grows to 5×5', 'Level 3 machines', 'Choose-a-part stock assist']
  },
  {
    id: 'exportBay', name: 'Export bay', cost: 400,
    reqs: { l3Stages: 2, crates: 40 },
    unlocks: ['Workbench grows to 6×6', 'Fluid and Electronics stock', 'Level 4 machines']
  }
];
export const milestoneById = id => MILESTONES.find(m => m.id === id) ?? null;

// Free convenience after the workshop: two T0 or one T1 of a chosen family.
export const ASSIST = { gate: 'workshop', t0: 2, t1: 1 };

// ---------------------------------------------------------------- commissions
// Optional: deliver three exact parts for a fixed quoted reward. No expiry, no
// penalty for ignoring, free skip. The next one arrives after `every` crates
// ship, so availability follows factory output instead of a timer.
export const partValue = tier => 3 * 2 ** tier;
export const COMMISSION = {
  gate: 'workshop', every: 10, markup: 1.2,
  templates: [
    [['leaf', 2], ['wood', 1], ['leaf', 1]],
    [['wood', 2], ['leaf', 1], ['wood', 0]],
    [['leaf', 3], ['wood', 1], ['wood', 0]],
    [['wood', 2], ['leaf', 2], ['leaf', 0]],
    [['wood', 3], ['leaf', 1], ['leaf', 1]],
    [['leaf', 2], ['wood', 2], ['wood', 1]]
  ],
  exportTemplates: [
    [['water', 2], ['crystal', 1], ['leaf', 2]],
    [['crystal', 2], ['water', 1], ['wood', 3]],
    [['water', 3], ['crystal', 2], ['leaf', 1]],
    [['crystal', 3], ['wood', 2], ['water', 1]]
  ]
};
export const commissionReward = need => Math.round(COMMISSION.markup * need.reduce((n, [, t]) => n + partValue(t), 0));
