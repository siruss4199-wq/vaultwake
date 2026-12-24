// Pocket Foundry 1.0: what coins buy, and what comes after the Rocket. Data only; the rules are in core.mjs.
//
// One sentence explains the economy: parts build, coins upgrade.
//   - every building has three levels; the third is a choice of two (it can be changed later for coins);
//   - every robot has five levels;
//   - after the Rocket Tower the district opens: chapters of three jobs of different kinds, done in any
//     order, then a landmark that changes a rule of the factory. After six landmarks,
//     seasons go on: three jobs, then a Toy Fair.

// up[0]: level 2, up[1]: level 3 (a: one way, b: the other)
export const UPGRADES = {
  toyshop: { cost: [90, 500], l2: 'Toy trucks pay 30% more', a: { name: 'Showroom', does: 'Toy trucks pay 80% more' }, b: { name: 'Assembly Hall', does: 'Every second toy comes out a level higher' } },
  power: { cost: [160, 800], l2: 'Every 4th tap makes parts a level higher', a: { name: 'Overdrive', does: 'Every 2nd tap makes parts a level higher' }, b: { name: 'Robot Grid', does: 'Robots work 50% faster' } },
  robot: { cost: [260, 1200], l2: 'Robots can make parts a level higher', a: { name: 'Night Shift', does: 'Robots work 25% faster, and 4 more hours while you are away' }, b: { name: 'Shipping Hall', does: 'Shipping robots work twice as fast' } },
  machine: { cost: [380, 1600], l2: 'Robots work 25% faster', a: { name: 'Speed Shop', does: 'Robots work 75% faster' }, b: { name: 'Precision Shop', does: 'Your machines make parts a level higher' } },
  warehouse: { cost: [520, 2100], l2: 'Storage holds 6 more of each kind', a: { name: 'Loading Bay', does: 'Every truck pays 25% more' }, b: { name: 'Parts Depot', does: 'Trucks that pay in parts bring two' } },
  rocket: { cost: [900, 3000], l2: 'District jobs pay 50% more', a: { name: 'Mission Control', does: 'District jobs pay double' }, b: { name: 'Star Lab', does: 'Golden parts turn up three times as often' } }
};
export const RESPEC = 300; // changing a level 3 choice
export const ROBOT_COST = [0, 0, 70, 200, 600, 1500]; // coins to reach each robot level
export const ROBOT_MAX_LV = 5;
export const ROBOT_POWER = [0, 1, 1.5, 2.1, 2.8, 3.6];

// Six landmarks, in order. needs: exact parts; coins: paid with the last tap.
export const LANDMARKS = [
  { id: 'clock', name: 'Clock Tower', coins: 600, needs: [['gear', 6], ['crate', 5], ['gear', 5]], does: 'Robots work 4 more hours while you are away' },
  { id: 'wheel', name: 'Ferris Wheel', coins: 1200, needs: [['toy', 6], ['gear', 6], ['power', 5]], does: 'Every third truck is a special order' },
  { id: 'turbine', name: 'Wind Turbine', coins: 2000, needs: [['power', 7], ['gear', 6], ['crate', 6]], does: 'Robots work 25% faster' },
  { id: 'airship', name: 'Airship Mast', coins: 3000, needs: [['crate', 7], ['toy', 6], ['power', 6]], does: 'Every truck pays 20% more' },
  { id: 'dome', name: 'Observatory', coins: 4200, needs: [['gear', 7], ['power', 7], ['crate', 6]], does: 'Golden parts turn up twice as often' },
  { id: 'monument', name: 'Golden Rocket', coins: 6000, needs: [['toy', 7], ['gear', 7], ['crate', 7], ['power', 7]], does: 'District jobs pay 50% more, for good' }
];
// The kinds of job. Each asks for a different way of running the factory:
//   set      a catalogue: one part of every level of a line
//   freight  a train takes any part of a line, counted by weight
//   trucks   fill trucks            special  fill golden trucks
//   craft    merge big parts by hand
//   robots   work made by the robots
//   launch   an exact payload for a destination
export const CHAPTERS = [
  [{ k: 'freight', c: 'crate' }, { k: 'set', c: 'gear' }, { k: 'trucks' }],
  [{ k: 'launch', to: 'the Moon' }, { k: 'craft' }, { k: 'set', c: 'toy' }],
  [{ k: 'freight', c: 'power' }, { k: 'special' }, { k: 'robots' }],
  [{ k: 'launch', to: 'Mars' }, { k: 'set', c: 'crate' }, { k: 'craft' }],
  [{ k: 'freight', c: 'toy' }, { k: 'trucks' }, { k: 'set', c: 'power' }],
  [{ k: 'launch', to: 'Saturn' }, { k: 'special' }, { k: 'freight', c: 'gear' }]
];
// 1.1: the district after the engagement overhaul. No job is a bar that fills by waiting:
//   fix    repair cases: small chain puzzles     chain  chain reactions by hand
//   spill  a container tips its parts onto the bench as fast as you make room
export const EN_CHAPTERS = [
  [{ k: 'fix' }, { k: 'spill' }, { k: 'launch', to: 'the Moon' }],
  [{ k: 'chain' }, { k: 'set', c: 'toy' }, { k: 'trucks' }],
  [{ k: 'launch', to: 'Mars' }, { k: 'fix' }, { k: 'special' }],
  [{ k: 'spill' }, { k: 'craft' }, { k: 'fix' }],
  [{ k: 'launch', to: 'Saturn' }, { k: 'chain' }, { k: 'set', c: 'power' }],
  [{ k: 'fix' }, { k: 'special' }, { k: 'spill' }]
];
export const EN_KINDS = ['fix', 'chain', 'spill', 'set', 'trucks', 'special', 'craft'];
// every season plays by one rule of its own
export const TWISTS = {
  gold: { name: 'Golden Season', does: 'Chain reactions of two already turn golden' },
  mice: { name: 'Mouse Season', does: 'Wind-up mice visit three times as often' },
  crew: { name: 'Robot Season', does: 'Your robots work twice as fast' },
  vip: { name: 'Golden Clients Season', does: 'Every second truck is a golden order' }
};
export const TWIST_IDS = Object.keys(TWISTS);
export const PLACES = ['Jupiter', 'Neptune', 'the Comet', 'Pluto', 'the Star Nursery', 'the Moon', 'Mars', 'Saturn'];
export const JOB_KINDS = ['set', 'freight', 'trucks', 'special', 'craft', 'robots', 'launch'];

// Milestones: long goals, checked from the save; each pays coins once.
const st = (s, k) => s.stats?.[k] || 0;
export const MILESTONES = [
  { id: 'merge100', name: 'Steady Hands', does: 'Merge 100 parts', of: 100, at: s => st(s, 'manual'), coins: 40 },
  { id: 'merge600', name: 'Master Maker', does: 'Merge 600 parts', of: 600, at: s => st(s, 'manual'), coins: 200 },
  { id: 'truck25', name: 'Open for Business', does: 'Fill 25 trucks', of: 25, at: s => st(s, 'delivered'), coins: 80 },
  { id: 'truck120', name: 'Trusted Supplier', does: 'Fill 120 trucks', of: 120, at: s => st(s, 'delivered'), coins: 400 },
  { id: 'special12', name: 'Golden Clients', does: 'Fill 12 special orders', of: 12, at: s => st(s, 'specials'), coins: 150 },
  { id: 'toys50', name: 'Toy Town', does: 'Press 50 toys', of: 50, at: s => st(s, 'toys'), coins: 150 },
  { id: 'crew', name: 'Full Crew', does: 'Build all six robots', of: 6, at: s => s.robots.length, coins: 250 },
  { id: 'expert', name: 'Top Robot', does: 'Raise a robot to level 5', of: 5, at: s => Math.max(0, ...s.robots.map(r => r.lv || 1)), coins: 300 },
  { id: 'found', name: 'Collector', does: 'Find all 28 parts', of: 28, at: s => Object.keys(s.seen).length, coins: 400 },
  { id: 'gold10', name: 'Gold Fever', does: 'Find 10 golden parts', of: 10, at: s => Object.keys(s.gold).length, coins: 200 },
  { id: 'levels', name: 'Built to Last', does: 'Raise all six buildings to level 3', of: 6, at: s => Object.values(s.up || {}).filter(v => v >= 3).length, coins: 800 },
  { id: 'district', name: 'City Founder', does: 'Finish all six landmarks', of: 6, at: s => s.dist?.marks?.length || 0, coins: 1500 }
];
