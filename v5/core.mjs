// Pocket Foundry "Toy Factory": pure board, order and factory rules.
// Every reducer returns { ok, state, events, reason } and never mutates its input.
//
// The loop (v0.10): Merge -> Build -> Automate. Producers work in batches (free
// taps from a hopper); merged parts either sell to a truck for coins or go back
// into a machine for good, giving it a new ability (bigger hopper, bigger parts,
// self-loading). Coins refill hoppers and raise the factory buildings, each of
// which brings a new capability (Toy Press, power, robot arm, self-loading...).
//
// v0.13 "Rocket Plan": the goal from the first second is a factory that builds a
// rocket. Buildings are not bought: each one is a construction contract for
// parts you manufacture (the Rocket Tower takes a Toy Rocket). Coins only buy
// production, and a player who cannot pay always gets a small free batch.
import { UPGRADES, RESPEC, ROBOT_COST, ROBOT_MAX_LV, ROBOT_POWER, LANDMARKS, CHAPTERS, PLACES, JOB_KINDS, MILESTONES, EN_CHAPTERS, EN_KINDS, TWISTS, TWIST_IDS } from './growth.mjs';
import { CASES, caseOf } from './cases.mjs';
export { CASES, caseOf, TWISTS };
const ALL_KINDS = [...new Set([...JOB_KINDS, ...EN_KINDS])];
export { UPGRADES, RESPEC, ROBOT_COST, ROBOT_MAX_LV, LANDMARKS, MILESTONES };
export const COLS = 7, ROWS = 9, N = COLS * ROWS, MAX_TIER = 7;
export const VERSION = '1.1.0-rc.1';
export const SAVE_KEY = 'pocket-foundry-v9';
export const V1_SAVE_KEY = 'pocket-foundry-1'; // 1.0; it imports the newest of the older saves once
export const OLD_SAVE_KEYS = ['pocket-foundry-v8', 'pocket-foundry-v7'];
export const IMPORT_KEYS = ['pocket-foundry-v9-cxr', 'pocket-foundry-v9-cxb', SAVE_KEY, ...OLD_SAVE_KEYS]; // older saves keep playing
// First-robot experiment: 'start' = the Workbench is on the board from the first
// second (the Pup's silhouette is the long goal), 'early' = it arrives with the
// Toy Workshop (building 1, v0.13), 'late' = with the Robot Line (building 3, v0.8).
export const FIRST_BOT = ['start', 'early', 'mid', 'late'];
const BENCH_FROM = { start: null, early: 'toyshop', mid: 'power', late: 'robot' };
// Deeper-engagement experiments (one per save, ?exp=...):
//   assembly: a Workbench turns high-level parts into collectible robots, each with a perk (default)
//   tools:    interactive board items (Wild Wrench, Surprise Capsule) instead of some gift crates
//   focus:    the Machine Shop asks you to pick a line: Toy Line or Parts Line
//   none:     v0.7 rules plus the v0.8 fixes
export const EXPS = ['assembly', 'tools', 'focus', 'none'];
// One producer rule: every tap makes a matching pair (from the hopper since v0.10).
export const SPAWN_MODES = ['pair'];

export const CHAINS = {
  gear: { gen: 'toolbox', names: ['Hex Nut', 'Bolt', 'Brass Gear', 'Twin Gears', 'Gearbox', 'Steam Engine', 'Golden Turbine'] },
  crate: { gen: 'lumber', names: ['Plank', 'Plank Bundle', 'Crate', 'Iron Crate', 'Cargo Crate', 'Container', 'Treasure Chest'] },
  power: { gen: 'charger', names: ['Copper Spool', 'Battery', 'Light Bulb', 'Battery Pack', 'Dynamo', 'Tesla Coil', 'Energy Core'] },
  toy: { gen: null, names: ['Toy Blocks', 'Spinning Top', 'Rubber Duck', 'Wind-up Car', 'Tin Robot', 'Toy Train', 'Toy Rocket'] }
};
export const CHAIN_ORDER = ['gear', 'crate', 'toy', 'power'];
export const GENS = { toolbox: 'gear', lumber: 'crate', charger: 'power' };
export const PRESS_INPUTS = ['gear', 'crate'];
export const LEVEL_XP = [0, 6, 18, 36, 62, 96, 140, 195, 260, 340, 430, 540, 660, 800, 960, 1140, 1340, 1560, 1800, 2060, 2360, 2700, 3080, 3500, 3960, 4460, 5000, 5580, 6200, 6860];

// The factory grows one building at a time. Each one changes how the board plays.
// v0.13: each is a construction contract: the parts it takes (the first part
// raises the frame, the last one finishes it). Parts, not coins.
export const PROJECTS = [
  { id: 'toyshop', name: 'Toy Workshop', needs: [['crate', 2], ['gear', 3]], does: 'A Toy Press and a robot Workbench' },
  { id: 'power', name: 'Power Station', needs: [['toy', 3], ['gear', 3], ['crate', 3]], does: 'A Charger, and a powered press' },
  { id: 'robot', name: 'Robot Line', needs: [['toy', 4], ['power', 3], ['gear', 4], ['crate', 4]], does: 'A robot arm merges stray parts' },
  { id: 'machine', name: 'Machine Shop', needs: [['toy', 5], ['power', 4], ['gear', 5]], does: 'Machines learn a trade: Forge, Packer, Grid' },
  { id: 'warehouse', name: 'Warehouse', needs: [['toy', 5], ['crate', 5], ['power', 5], ['gear', 5]], does: 'A third truck, sealed crates' },
  { id: 'rocket', name: 'Rocket Tower', needs: [['crate', 5], ['gear', 5], ['power', 4]], does: 'Launch the Toy Rocket: the factory is complete',
    // v0.25 (P1): the rocket goes up in three stages on its lot, each one paying out and a factory upgrade to pick
    stages: [
      { name: 'Launch Pad', needs: [['crate', 5], ['gear', 5], ['power', 4]], coins: 100 },
      { name: 'Fuel Tower', needs: [['power', 6], ['toy', 6], ['crate', 5]], coins: 150 },
      { name: 'Rocket', needs: [['toy', 6], ['toy', 6], ['gear', 6], ['crate', 5]] }
    ] }
];
// a Rocket Tower started before v0.25 keeps its old single contract
export const LEGACY_ROCKET = [['toy', 7], ['power', 6]];
export const itemName = (c, t) => CHAINS[c].names[t - 1];
// v0.26 comprehension prototypes (s.cx): 'a' fewer systems, 'b' visible links (UI only), 'c' the building
// site as a tile on the board, 'd' the combined candidate. Saves without cx play as before.
export const CX = ['a', 'b', 'c', 'd', 'r'];
// 1.0: the release rules. Parts build, coins upgrade: no refills, no fuel, no line sliders (see growth.mjs)
export const v1 = s => s?.cx === 'r';
// 1.1 engagement rules, on top of 1.0. s.en is a string of letters (none: plain 1.0):
//   a  the Bench Crew: robots live on the bench and do their trick there
//   b  Awakening: a sleeping robot to wake, a machine to dig up, a choice of robots, visitors
//   c  Chain reactions: where a part stands matters; repair cases; new district jobs
export const EN_ALL = 'abc';
export const en = (s, k) => v1(s) && !!s.en?.includes(k);
export const asleep = s => !!s?.cells?.some(x => x?.k === 'bench' && x.z);
export const upLv = (s, id) => (s.built?.includes(id) ? Math.max(1, s.up?.[id] || 1) : 0); // a building's level (0: not built)
export const specOf = (s, id) => (upLv(s, id) >= 3 ? s.spec?.[id] || 'a' : null);
export const hasMark = (s, id) => !!s.dist?.marks?.includes(id);
export const lean = s => s?.cx === 'a' || s?.cx === 'd'; // machines never run dry, no gift crates, no golden parts, no arm
export const onLot = s => s?.cx === 'c' || s?.cx === 'd'; // the building site is a tile on the board
// Orders never ask for the top tiers (32+ starter parts of work) and never for more
// than one level above the best part of that line you have ever made.
export const ORDER_MAX = 5; // level 6+ parts are robot and collection goals, not truck orders
export const best = (s, c) => { let b = 0; for (let t = 1; t <= MAX_TIER; t++) if (s.seen[c + t]) b = t; return b; };
export const TOY_MAX = 5; // a level 6 toy is 32 parts of work: a robot goal, not a truck order
// the lowest toy the press can still make: perks that stop level 1 parts raise it
// (Precision producers make level 2 parts, so a press fed only by them starts at level 2)
const lowTier = (s, c) => { const g = s.cells.find(x => x?.k === 'gen' && GENS[x.g] === c); return g ? genTier(s, g) : 1; };
export const lowOrder = (s, c) => c === 'toy' ? minToy(s) : Math.max(2, lowTier(s, c)); // the smallest part an order may ask of a line
export const minToy = s => (s.focus === 'parts' ? 2 : Math.min(...PRESS_INPUTS.map(c => lowTier(s, c)))) + (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0);
export const reach = (s, c) => c === 'toy' ? Math.min(TOY_MAX, Math.max(minToy(s), best(s, c) + 1)) : Math.min(ORDER_MAX, Math.max(lowOrder(s, c), best(s, c) + 1));
// can the player still make this? (a toy below the press minimum only if one is already on the board)
const onBoard = (s, n) => s.cells.some(x => x?.k === 'item' && x.c === n.c && x.t === n.t);
export const reachable = (s, n) => n.c === 'toy' ? n.t <= TOY_MAX && (n.t >= minToy(s) || onBoard(s, n)) : n.t <= ORDER_MAX && (n.t >= lowTier(s, n.c) || onBoard(s, n));
// orders that became impossible (a perk or a line choice changed the press) are swapped for fresh ones
function refreshOrders(s, ev) {
  s.orders = s.orders.map(o => o.needs.every(n => reachable(s, n)) ? o : (ev.push({ type: 'newOrder', slot: o.slot }), nextOrder(s, o.slot)));
}
export const value = t => 2 ** (t - 1); // in tier-1 units

// ---------------------------------------------------------------- production (v0.10)
// Producers work in batches. A hopper holds a few pairs and every tap is free;
// an empty hopper refills in one tap for a few coins. Coins support production,
// they are not the game: the real investment is merged parts. Drop a part of a
// producer's own line onto it and the machine learns its next ability:
//   level 2 Big Hopper (a level 2 part): holds twice as many pairs
//   level 3 Precision  (a level 4 part): makes level 2 parts
//   level 4 Self-Loading (a level 5 part, once the Machine Shop stands): refills itself after every sale
// The same part could have been sold. That is the choice the game is about.
export const START_COINS = 15; // v0.14: enough for a first paid refill
// What a truck pays: every level-1 part of value earns RATE coins, plus a premium
// for each level of merging (bigger products are worth more than their parts).
// Toys count double (a metal and a wood part went in). A small flat fee per job.
export const RATE = 3, PREMIUM = 0.5;
export const worth = (c, t) => value(t) * (c === 'toy' ? 2 : 1) * (RATE + PREMIUM * (t - 1));
const payFor = (needs, k = 1, flat = 2) => Math.round(needs.reduce((n, [c, t]) => n + worth(c, t), 0) * k + flat + (needs.some(([c]) => c === 'toy') ? 4 : 0));
// v0.11: every producer grows into its own machine. Level 2 is the same for all
// (a bigger batch), level 3 is its specialty, level 4 (Machine Shop) its trade.
//   Toolbox  -> Tool Cart -> Precision Lathe (makes Bolts)       -> Tool Forge (every batch forges a Wild Wrench)
//   Sawmill  -> Log Rack  -> Crate Saw (one whole Crate per tap)  -> Crate Packer (every batch packs a sealed crate)
//   Charger  -> Capacitor -> Transformer (makes Batteries)       -> Power Grid (spends charge: press toys come out a level higher)
// Nothing refills itself: automation adds things to make, it never removes the coin decision.
export const MACHINES = {
  toolbox: [null,
    { name: 'Toolbox', does: 'A pair of metal parts each tap' },
    { name: 'Tool Cart', does: 'Holds 6 pairs' },
    { name: 'Precision Lathe', does: 'Makes Bolts: half the merging' },
    { name: 'Tool Forge', does: 'Every batch also forges a Wild Wrench' }],
  lumber: [null,
    { name: 'Sawmill', does: 'A pair of wood parts each tap' },
    { name: 'Log Rack', does: 'Holds 6 pairs' },
    { name: 'Crate Saw', does: 'Cuts a whole Crate each tap' },
    { name: 'Crate Packer', does: 'Every batch also packs a sealed crate' }],
  charger: [null,
    { name: 'Charger', does: 'A pair of power parts each tap' },
    { name: 'Capacitor', does: 'Holds 6 pairs' },
    { name: 'Transformer', does: 'Makes Batteries: half the merging' },
    { name: 'Power Grid', does: 'Spends a charge: press toys come out a level higher' }]
};
// 1.0: the same four steps for every machine, said in one line each
const V1_DOES = [null, 'A pair of level 1 parts each tap', 'Every 3rd tap makes a pair a level higher', 'Always makes level 2 parts', 'Level 2 parts, and every 3rd tap a level higher'];
export const machineDoes = (s, g, lv = g.lv || 1) => (v1(s) ? V1_DOES[lv] : MACHINES[g.g][lv].does);
export const machineInfo = g => MACHINES[g?.g]?.[Math.max(1, Math.min(4, g?.lv || 1))] || MACHINES.toolbox[1];
export const MACHINE = MACHINES.toolbox; // older callers
export const HOPPER = [0, 3, 6, 6, 6];      // pairs per batch, by machine level
// A batch costs real money (about a fifth of what it sells for), and investing
// makes every coin go further: per level 1 part a batch costs 2.0 / 1.7 / 1.4 / 1.4.
export const REFILL_COST = [0, 12, 20, 34, 34];
export const UP_TIER = [0, 0, 2, 4, 5];      // the level of part a machine takes to reach each level
export const genMax = s => s.built.includes('machine') ? 4 : 3;
export const outTier = g => (g?.lv >= 3 ? (g.g === 'lumber' ? 3 : 2) : 1);
// 1.0: the level this producer makes now (the Precision Shop adds one), and whether the next tap is a lucky one
export const genTier = (s, g) => (v1(s) ? (g?.lv >= 3 ? 2 : 1) + (specOf(s, 'machine') === 'b' ? 1 : 0) : outTier(g));
export function tapBonus(s, g, q = (g.q || 0) + 1) {
  if (!v1(s)) return 0;
  const every = specOf(s, 'power') === 'a' ? 2 : upLv(s, 'power') >= 2 ? 4 : 0;
  return ((g.lv === 2 || g.lv >= 4) && q % 3 === 0 ? 1 : 0) + (every && q % every === 0 ? 1 : 0);
}
export const perPull = g => (g?.lv >= 3 && g.g === 'lumber' ? 1 : 2); // the Crate Saw cuts one whole Crate per tap
// Power is fuel: a power part dropped on another producer adds pairs to its batch
export const FUEL = t => value(t);
// what this producer takes to learn its next ability (null: none right now)
export function upgradeNeed(s, at) { const g = s.cells[at]; if (g?.k !== 'gen' || (g.lv || 1) >= genMax(s)) return null; return { c: GENS[g.g], t: UP_TIER[(g.lv || 1) + 1], lv: (g.lv || 1) + 1 }; }
export const fitsMachine = (s, x, at) => { const n = upgradeNeed(s, at); return !!n && x?.k === 'item' && x.c === n.c && x.t === n.t; };
export const refillCost = (s, at) => { const g = s.cells[at]; return g?.k === 'gen' ? REFILL_COST[g.lv || 1] : 0; };
// recycling returns about half of what a part is worth in level 1 parts
export const refund = x => x?.k === 'item' ? Math.max(1, Math.floor(value(x.t) / 2)) * (x.g ? 3 : 1) : 0;
const gens = s => s.cells.map((x, i) => (x?.k === 'gen' ? i : -1)).filter(i => i >= 0);
// Never blocked by coins (v0.13): an empty producer you cannot afford to refill
// gives a small free emergency batch, every time, whatever else is on the board.
// A paid batch is bigger, so coins still matter; they are never a wall.
export const RESCUE_PAIRS = 2;
export const rescue = (s, at) => s.cells[at]?.k === 'gen' && !(s.cells[at].n > 0) && !(s.cells[at].h > 0) && s.coins < refillCost(s, at);
// Can the player still make this order with what they have: parts on the board at or
// below each level, what the hoppers hold, the refills their coins pay for (or one free
// emergency batch)? An estimate in level 1 parts, per line; toys through the press.
function supply(s, c, t) {
  let u = 0;
  for (const x of s.cells) if (x?.k === 'item' && x.c === c && x.t <= t) u += value(x.t);
  for (const [k, v] of Object.entries(s.store || {})) { const kc = k.replace(/\d+$/, ''), kt = +k.slice(kc.length); if (kc === c && kt <= t) u += value(kt) * v; }
  if (c === 'toy') {
    const p = press(s); if (p < 0) return u;
    const b = (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0), ti = t - b; if (ti < 1) return u;
    const m = s.cells[p], load = ch => (m.load[ch] && m.load[ch] <= ti ? value(m.load[ch]) : 0);
    return u + Math.min(supply(s, 'gear', ti) + load('gear'), supply(s, 'crate', ti) + load('crate')) * 2 ** b;
  }
  if (v1(s)) return s.cells.some(g => g?.k === 'gen' && GENS[g.g] === c && genTier(s, g) <= t) ? Infinity : u;
  for (const g of s.cells) {
    if (g?.k !== 'gen' || GENS[g.g] !== c) continue;
    const ot = outTier(g); if (ot > t) continue;
    const per = perPull(g) * value(ot), cost = REFILL_COST[g.lv || 1];
    u += (g.n || 0) * per + (g.h || 0) * value(ot);
    u += s.coins >= cost ? Math.floor(s.coins / cost) * HOPPER[g.lv || 1] * per : RESCUE_PAIRS * per;
  }
  return u;
}
export function feasible(s, o) {
  if (orderFill(s, o)) return true;
  const want = {};
  for (const n of o.needs) { const w = want[n.c] ||= { t: 0, u: 0 }; w.t = Math.max(w.t, n.t); w.u += value(n.t); }
  return Object.entries(want).every(([c, w]) => reachable(s, { c, t: w.t }) && supply(s, c, w.t) >= w.u);
}
// economically blocked: no truck wants anything the player can still make
export const blocked = s => s.orders.length > 0 && !s.orders.some(o => feasible(s, o));
export const stuck = blocked; // older callers
// A job the player can do right now: a buyer for a part already on the board, or else
// the biggest part (up to level 3) one line can still make with what it has.
function doableOrder(s, slot, old) {
  const taken = new Set(s.orders.filter(o => o !== old).flatMap(o => o.needs.map(n => n.c + n.t)));
  // parts the building site or the Workbench is waiting for are kept out of it
  const plan = new Set([...contract(s).filter(n => !n.done), ...(bench(s) >= 0 ? blueprint(s).needs.filter((n, k) => !s.cells[bench(s)].load[k]) : [])].map(n => n.c + n.t));
  const score = x => (plan.has(x.c + x.t) ? 0 : 1e6) + worth(x.c, x.t);
  const have = sellable(s).map(i => s.cells[i]).filter(x => !taken.has(x.c + x.t)).sort((a, b) => score(b) - score(a));
  if (have.length) { const x = have[0]; const o = mkOrder(s, slot, [[x.c, x.t]], payFor([[x.c, x.t]]), Math.max(2, Math.round(value(x.t)))); o.buyer = 1; return o; }
  let need = null;
  for (const c of available(s)) for (let t = Math.min(3, c === 'toy' ? TOY_MAX : ORDER_MAX); t >= lowOrder(s, c); t--) {
    if (reachable(s, { c, t }) && supply(s, c, t) >= value(t)) { if (!need || t > need[1]) need = [c, t]; break; }
  }
  if (!need) return null;
  return mkOrder(s, slot, [need], payFor([need]), Math.max(2, Math.round(value(need[1]) * 1.1)));
}
// After every action: if no truck is doable, the least doable plain truck is replaced
// at once by one that is. No waiting for a swap timer, no hidden rule to discover.
function ensureOrder(s, ev) {
  if (!Array.isArray(s.orders) || !blocked(s)) return;
  const old = s.orders.find(o => !o.special) || s.orders[0];
  const o = doableOrder(s, old.slot, old); if (!o) return;
  s.orders = s.orders.map(x => (x === old ? o : x)); s.stats.autoSwapped = (s.stats.autoSwapped || 0) + 1;
  ev.push({ type: 'orderSwapped', slot: old.slot, old: old.id, auto: true });
}
// Parts a truck could buy as they are (a swapped truck becomes a buyer for one)
export const sellable = s => s.cells.map((x, i) => (x?.k === 'item' && available(s).includes(x.c) && x.t <= (x.c === 'toy' ? TOY_MAX : ORDER_MAX) && x.t >= (x.c === 'toy' ? 1 : 2) ? i : -1)).filter(i => i >= 0);

const I = (c, t, g) => (g ? { k: 'item', c, t, g: 1 } : { k: 'item', c, t });
const BM = (c, t, m) => ({ k: 'box', c, t, m }); // a crate with a machine inside
const B = (c, t, hp = 1) => (hp > 1 ? { k: 'box', c, t, hp } : { k: 'box', c, t });
const G = (g, lv = 1) => ({ k: 'gen', g, lv, n: HOPPER[lv] });

// v0.14 opening: a small workshop already in use. Both producers stand on the floor,
// two Planks wait to be merged (the Workshop's first part, inside 30 seconds), two Hex
// Nuts start the Twin Gears, and three sealed crates open as you merge
// beside them. Building is the goal from the first second; the truck is optional.
const LAYOUT = [
  ['.', '.', '.', '.', '.', '.', '.'],
  ['.', '.', '.', '.', '.', '.', '.'],
  ['.', '.', '.', '.', '.', '.', '.'],
  ['.', 'B:g2', 'c1', '.', 'c1', 'B:c2', '.'],
  ['.', '.', '.', 'Gt', '.', 'Gl', '.'],
  ['.', '.', 'g1', '.', 'g1', '.', '.'],
  ['.', '.', '.', 'B:c1', '.', '.', '.'],
  ['.', '.', '.', '.', '.', '.', '.'],
  ['.', '.', '.', '.', '.', '.', '.']
];
// 1.1 opening: a workshop that has been asleep. One drag runs three parts into a Brass Gear beside the
// Clockwork Pup, the gear is its missing heart, and the Pup digs the Sawmill out of the big crate.
const WAKE = { at: [4, 5], gen: [6, 2], parts: [['gear', 1, 4, 1], ['gear', 1, 4, 3], ['gear', 2, 4, 4]], boxes: [['crate', 1, 6, 4], ['crate', 1, 2, 4], ['gear', 2, 2, 2], ['toy', 2, 0, 3], ['crate', 2, 1, 1], ['gear', 1, 1, 5], ['crate', 1, 3, 6], ['crate', 1, 5, 0], ['gear', 1, 7, 1], ['crate', 1, 8, 5], ['gear', 2, 7, 6]], saw: [7, 3] };
export const START_GEN = 4 * COLS + 3;
export const SAWMILL_AT = 4 * COLS + 5;
function parse(tok) {
  if (tok === '.') return null;
  if (tok === 'Gl') return G('lumber'); if (tok === 'Gt') return G('toolbox');
  const box = tok.startsWith('B:'); const s = box ? tok.slice(2) : tok;
  const c = { g: 'gear', c: 'crate', p: 'power', t: 'toy' }[s[0]], t = +s.slice(1);
  return box ? B(c, t) : I(c, t);
}

const START_BENCH = 4 * COLS + 6; // right edge, middle row: in view, out of the opening pairs' way
export function createState({ spawnMode = 'pair', seed = 12345, exp = 'assembly', firstBot = 'early', cx = null, en: feats = '' } = {}) {
  const s = {
    v: 4, exp: EXPS.includes(exp) ? exp : 'assembly', firstBot: FIRST_BOT.includes(firstBot) ? firstBot : 'early', robots: [], bp: 0, focus: null, choice: null, cells: LAYOUT.flat().map(parse), coins: START_COINS, debt: 0, xp: 0, level: 1, seen: {}, gold: {}, built: [], framed: false, powered: false, robot: false,
    spawnMode: 'pair', orders: [], orderSeq: 0, seed, lines: newLines(), store: {}, perks: {}, launches: 0,
    stats: { merges: 0, manual: 0, spawns: 0, taps: 0, delivered: 0, specials: 0, reveals: 0, recycled: 0, toys: 0, robot: 0, gifts: 0, toyOrders: 0, golds: 0, milestones: 0, assembled: 0, slotted: 0, tools: 0, fetched: 0, swapped: 0 }
  };
  for (const x of s.cells) if (x?.k === 'item') s.seen[x.c + x.t] = true;
  if (s.exp === 'assembly' && s.firstBot === 'start') s.cells[START_BENCH] = { k: 'bench', load: blueprint(s).needs.map(() => null) };
  // One scripted first order: a Bolt sells for 12. The first Bolt can also go into
  // the Toolbox (Big Hopper). The van arrives with the Sawmill and the Workshop frame.
  s.van = false;
  s.orders = [mkOrder(s, 'truck', [['gear', 2]], 12, 3)];
  s.tut = newTut();
  if (cx === 'r' && feats.includes('b')) s.tut.off = true; // 1.1 shows, it does not explain: no cards (they can be switched on in Settings)
  if (CX.includes(cx)) s.cx = cx;
  if (v1(s)) Object.assign(s, { up: {}, spec: {}, miles: {}, dist: null });
  if (v1(s) && feats) { s.en = feats; s.botQ = BLUEPRINTS.map(b => b.id); }
  if (en(s, 'b')) {
    const at = ([r, c]) => r * COLS + c; s.cells = Array(N).fill(null);
    for (const [c, t, r, q] of WAKE.parts) s.cells[at([r, q])] = I(c, t);
    for (const [c, t, r, q] of WAKE.boxes) s.cells[at([r, q])] = B(c, t);
    s.cells[at(WAKE.gen)] = G('toolbox'); s.cells[at(WAKE.saw)] = BM('crate', 1, 'lumber');
    s.cells[at(WAKE.at)] = { k: 'bench', load: [null], z: 1 }; s.seen = { gear1: true, gear2: true }; s.orders = [];
  }
  if (lean(s)) s.firstBot = 'mid'; // the robot Workbench arrives with the Power Station (toys and trucks come first)
  if (lean(s)) { s.cells = s.cells.map(x => (x?.k === 'box' ? null : x)); s.orders = []; }
  ensureLot(s);
  return s;
}
// v0.15: tutorial progress lives in the save, so a new factory starts every lesson
// (and the Rocket Plan intro) from scratch. done: lessons learned or skipped; shown:
// lessons the player has seen; met: things the player has tapped once (contextual
// help); told: machine abilities already explained; off: the player skipped tutorials.
export const newTut = () => ({ done: {}, shown: {}, met: {}, told: [], off: false, intro: 0 });
// v0.25 (P1): a truck that pays partly in a part the plan needs. The part is worth at most MAT_SHARE of the
// order's own work and is usually one level below the needed part (it still takes the player's merge).
export const MAT_P = 0.35, MAT_PAY = 0.55, MAT_SHARE = 0.6;
export function matFor(s, orderUnits) {
  let best = null;
  for (const n of planWants(s)) for (let t = Math.max(1, n.t - 1); t >= 1; t--) {
    const u = value(t) * (n.c === 'toy' ? 2 : 1);
    if (u <= orderUnits * MAT_SHARE) { if (!best || u > best.u) best = { c: n.c, t, u }; break; }
  }
  return best && { c: best.c, t: best.t };
}
function mkOrder(s, slot, needs, reward, xp) { return { id: ++s.orderSeq, slot, needs: needs.map(([c, t]) => ({ c, t })), reward, xp }; }
function rand(s) { s.seed = (s.seed * 16807) % 2147483647; return s.seed / 2147483647; }
export const slotsFor = s => s.built.includes('warehouse') ? ['truck', 'van', 'pickup'] : s.van === false ? ['truck'] : ['truck', 'van'];
// v0.26 (lean): what each building brings, without the mechanics the lean game leaves out
const LEAN_DOES = { toyshop: 'A Toy Press, and trucks that buy what you make', power: 'A Charger, a powered press, and a Workbench to build robots', robot: 'Lines: your robots make parts for you', machine: 'Machines grow to level 4', warehouse: 'A third truck' };
export function nextProject(s) {
  if (lean(s)) { const p = nextProjectAny(s); return p && LEAN_DOES[p.id] ? { ...p, does: LEAN_DOES[p.id] } : p; }
  return nextProjectAny(s);
}
function nextProjectAny(s) {
  if (asleep(s)) return null; // first things first: the robot
  const p = PROJECTS[s.built.length];
  if (v1(s)) { const q = p ? stageProject(s, p) : districtProject(s); return q && { ...q, needs: q.needs.map(n => raise(s, n)) }; }
  if (!p) return s.built.includes('rocket') && s.lines ? launchProject(s) : null;
  return stageProject(s, p);
}
function stageProject(s, p) {
  if (!p.stages) return p;
  const here = s.site?.id === p.id ? s.site : null;
  if (here?.legacy) return { ...p, needs: LEGACY_ROCKET, stage: 2, stageName: p.name };
  const st = Math.max(0, Math.min(p.stages.length - 1, here?.stage | 0));
  return { ...p, needs: p.stages[st].needs, stage: st, stageName: p.stages[st].name };
}
// a machine upgrade can make the smallest parts impossible: a need below that is raised to the smallest one possible
function raise(s, [c, t]) { return [c, Math.max(t, c === 'toy' ? (press(s) >= 0 ? minToy(s) : 1) : lowTier(s, c))]; }
// how far the Rocket Tower is overall (0..1): stages done plus this stage's parts
export function rocketProgress(s) {
  const p = nextProject(s); if (!p?.stages) return s.built.includes('rocket') ? 1 : 0;
  const con = contract(s), k = con.length ? con.filter(n => n.done).length / con.length : 0;
  return p.stages.length ? (p.stage + k) / p.stages.length : k;
}
export const projectIcon = p => p?.icon || 'icon-' + p?.id;
// The next building's contract: each part it takes, and whether it is delivered.
// The first part raises the frame (scaffolding plus a gift), the last finishes it.
export function contract(s) {
  const p = nextProject(s); if (!p) return [];
  const done = s.site?.id === p.id && Array.isArray(s.site.done) ? s.site.done : [];
  return p.needs.map(([c, t], k) => ({ c, t, done: !!done[k] }));
}
// the board cells that would go to the site right now: [need index, cell] pairs (plain parts before golden ones)
export function siteCells(s) {
  const used = new Set(), out = [];
  contract(s).forEach((n, k) => {
    if (n.done) return;
    const fit = (x, i) => !used.has(i) && x?.k === 'item' && x.c === n.c && x.t === n.t;
    let i = s.cells.findIndex((x, j) => fit(x, j) && !x.g); if (i < 0) i = s.cells.findIndex(fit);
    if (i >= 0) { used.add(i); out.push([k, i]); }
  });
  return out;
}
export const stepCost = () => 0; // older callers: buildings no longer cost coins
export const press = s => s.cells.findIndex(x => x?.k === 'mach');
export const bench = s => s.cells.findIndex(x => x?.k === 'bench');
export const hasBot = (s, id) => !!s.robots?.some(r => r.id === id);

const clone = s => structuredClone(s);
const ok = (state, events = []) => { if (v1(state)) grow(state, events); ensureFixtures(state, events); ensureOrder(state, events); return { ok: true, state, events }; };
// v0.15: a building's machines land even when the board was full the moment it finished:
// the Toy Press and the Workbench take the first free cell later (found by a full-board playtest script)
function ensureFixtures(s, ev) {
  if (!Array.isArray(s.cells) || !Array.isArray(s.built)) return;
  if (s.built.includes('toyshop') && !s.cells.some(x => x?.k === 'mach')) { const at = nearestEmpty(s, 31); if (at >= 0) { s.cells[at] = { k: 'mach', m: 'press', load: { gear: 0, crate: 0 } }; ev.push({ type: 'placed', at, x: s.cells[at], late: true }); } }
  if (v1(s) && s.bp >= BLUEPRINTS.length) return; // all six robots are built: the Workbench has left the floor
  const benchFrom = BENCH_FROM[s.firstBot] === undefined ? 'toyshop' : BENCH_FROM[s.firstBot];
  if (s.exp === 'assembly' && benchFrom && s.built.includes(benchFrom) && !s.cells.some(x => x?.k === 'bench')) { const at = nearestEmpty(s, 31); if (at >= 0) { s.cells[at] = { k: 'bench', load: blueprint(s).needs.map(() => null) }; ev.push({ type: 'benchArrived', at, late: true }); } }
}
const fail = (state, reason) => ({ ok: false, state, events: [], reason });
export const rc = i => [Math.floor(i / COLS), i % COLS];
export const neighbours = i => { const [r, c] = rc(i); return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => y >= 0 && y < ROWS && x >= 0 && x < COLS).map(([y, x]) => y * COLS + x); };
export const canMerge = (a, b) => !!a && !!b && a.k === 'item' && b.k === 'item' && a.c === b.c && a.t === b.t && a.t < MAX_TIER;
const sealed = x => x?.k === 'box' || x?.k === 'gift';
const fixed = x => x?.k === 'case' || x?.k === 'bench' || x?.k === 'lot';

// First sight of an item pays a little; every fourth discovery from the 8th drops a gift.
// Golden items are tracked separately (a second, rarer collection).
function see(s, ev, c, t, at, g) {
  if (g) s.stats.golds++;
  // the first golden part of a chain gets the big card; later golden tiers a lighter moment
  if (g && !s.gold[c + t]) { const big = !Object.keys(s.gold).some(k => k.replace(/\d+$/, '') === c); s.gold[c + t] = true; ev.push({ type: 'goldFound', c, t, at, big }); }
  if (s.seen[c + t]) return;
  s.seen[c + t] = true; const coins = 0; // coins only come from selling
  ev.push({ type: 'discovered', c, t, at, coins });
  const n = Object.keys(s.seen).length;
  if (n >= 8 && n % 4 === 0 && !lean(s) && giftRoom(s)) { const gi = nearestEmpty(s, 31); if (gi >= 0) { const gc = pickChain(s); const gt = Math.min(5, 2 + Math.floor(n / 10)); s.cells[gi] = { k: 'gift', c: gc, t: gt }; s.stats.milestones++; ev.push({ type: 'gift', at: gi, c: gc, t: gt, why: 'collection', count: n }); } }
}
const pickChain = s => { const ch = available(s); return ch[Math.floor(rand(s) * ch.length)]; };
// A rare golden part: same merges, pays double on delivery, shimmers.
const GOLD_P = { spawn: 0.008, press: 0.025, gift: 0.1, reveal: 0.04 };
const rollGold = (s, k) => !lean(s) && rand(s) < GOLD_P[k] * (hasBot(s, 'lucky') && !en(s, 'a') ? 2 : 1) * (v1(s) ? (hasMark(s, 'dome') ? 2 : 1) * (specOf(s, 'rocket') === 'b' ? 3 : 1) : 1);
// Merge b into a cell; nearby mystery boxes open, iron-bound ones crack first.
function mergeInto(s, ev, from, to, robot = false) {
  const a = s.cells[from], b = s.cells[to], t = a.t + 1, g = !!(a.g || b.g);
  s.cells[from] = null; s.cells[to] = I(a.c, t, g); s.stats.merges++;
  if (robot) s.stats.robot++;
  else s.stats.manual++;
  ev.push({ type: 'merged', from, to, c: a.c, t, robot, g });
  see(s, ev, a.c, t, to, g);
  openAround(s, ev, to);
}
function openAround(s, ev, to) {
  for (const n of neighbours(to)) {
    const x = s.cells[n]; if (x?.k !== 'box') continue;
    if ((x.hp || 1) > 1) { s.cells[n] = { ...x, hp: x.hp - 1 }; if (s.cells[n].hp === 1) delete s.cells[n].hp; s.stats.cracked = (s.stats.cracked || 0) + 1; ev.push({ type: 'cracked', at: n }); continue; }
    if (x.m) { dig(s, ev, n); continue; }
    const rg = rollGold(s, 'reveal');
    s.cells[n] = I(x.c, x.t, rg); s.stats.reveals++;
    ev.push({ type: 'revealed', at: n, c: x.c, t: x.t, g: rg });
    see(s, ev, x.c, x.t, n, rg);
  }
}

// Drag a piece from one cell to another: merge, feed the press, move or swap.
export function drop(state, from, to) {
  if (from === to) return fail(state, 'same');
  const a = state.cells[from], b = state.cells[to];
  if (b?.k === 'lot') return lotSlot(state, a) >= 0 ? deliverLot(state, from) : fail(state, 'wrong_lot');
  if (!a || sealed(a) || fixed(a) || a.k === 'lot') return fail(state, 'empty');
  if (sealed(b)) return fail(state, 'boxed');
  if (b?.k === 'mach' && a.k === 'item') return feed(state, from, to);
  if (b?.k === 'gen' && a.k === 'item') return a.c === 'power' && GENS[b.g] !== 'power' ? fuel(state, from, to) : invest(state, from, to);
  if (b?.k === 'bench') return a.k === 'item' ? assemble(state, from, to) : fail(state, 'boxed');
  if (a.k === 'tool' && a.tool === 'wrench' && b?.k === 'item') return wrench(state, from, to);
  const s = clone(state), ev = [];
  if (canMerge(a, b)) {
    mergeInto(s, ev, from, to);
    if (en(s, 'c')) cascade(s, ev, to);
    return ok(s, ev);
  }
  if (a.k === 'item' && b?.k === 'item' && a.c === b.c && a.t === b.t) return fail(state, 'max');
  s.cells[to] = a; s.cells[from] = b ?? null;
  ev.push({ type: b ? 'swapped' : 'moved', from, to });
  return ok(s, ev);
}

// ---------------------------------------------------------------- 1.1: chain reactions
// A merged part that lands beside its twin jumps onto it, and on, until it has no twin beside it.
// Only parts the building or the Workbench is waiting for hold still (they carry a mark on the board).
// Three merges in one move turn the last part golden.
export const CHAIN_GOLD = 3;
const holds = (s, x) => { const w = planWants(s).filter(n => n.c === x.c && n.t === x.t).length; return w > 0 && onBoardCount(s, x.c, x.t) - 2 < w; };
// a chain runs on into any of the eight cells around it (straight ones first): touching is touching
const around = at => { const [r, c] = rc(at), o = []; for (const [a, b] of [[-1, 0], [0, 1], [1, 0], [0, -1], [-1, 1], [1, 1], [1, -1], [-1, -1]]) if (r + a >= 0 && r + a < ROWS && c + b >= 0 && c + b < COLS) o.push((r + a) * COLS + c + b); return o; };
export function chainNext(s, at) { const x = s.cells[at]; if (x?.k !== 'item' || x.t >= MAX_TIER || holds(s, x)) return -1; const j = around(at).find(j => canMerge(x, s.cells[j])); return j === undefined ? -1 : j; }
function cascade(s, ev, at, robot = false) {
  let n = 1, cur = at;
  for (let j; (j = chainNext(s, cur)) >= 0; cur = j) { const k = ev.length; mergeInto(s, ev, cur, j, robot); ev[k].chain = ++n; }
  if (n < 2) return;
  const x = s.cells[cur], gold = !robot && n >= (s.dist?.twist === 'gold' ? 2 : CHAIN_GOLD) && !x.g;
  if (!robot) { s.stats.chains = (s.stats.chains || 0) + (n >= CHAIN_GOLD ? 1 : 0); s.stats.chainBest = Math.max(s.stats.chainBest || 0, n); }
  ev.push({ type: 'chain', at: cur, n, c: x.c, t: x.t, gold, robot });
  if (gold) { s.cells[cur] = I(x.c, x.t, 1); see(s, ev, x.c, x.t, cur, true); }
}
// how many merges this drag would make (0: it is not a merge): the board previews it while you drag
export function chainLen(state, from, to) {
  if (!canMerge(state.cells[from], state.cells[to])) return { n: 0, path: [] };
  if (!en(state, 'c')) return { n: 1, path: [to] };
  const s = { ...state, cells: state.cells.slice() }; let cur = to, n = 1; const path = [to];
  const a = s.cells[from]; s.cells[from] = null; s.cells[to] = I(a.c, a.t + 1);
  for (let j; (j = chainNext(s, cur)) >= 0; cur = j) { const x = s.cells[cur]; s.cells[cur] = null; s.cells[j] = I(x.c, x.t + 1); n++; path.push(j); }
  return { n, path };
}

// ---------------------------------------------------------------- 1.1: awakening
// a machine comes out of its crate
function dig(s, ev, at, by) { const x = s.cells[at]; s.cells[at] = G(x.m); s.stats.reveals++; ev.push({ type: 'dug', at, g: x.m, by }); }
// the next robot is a choice between two (until its first part is in)
export function botChoice(s) {
  if (!en(s, 'b') || asleep(s)) return null; const b = bench(s); if (b < 0 || s.cells[b].load.some(Boolean)) return null;
  const q = s.botQ || [], ids = q.slice(s.bp, s.bp + 2); return ids.length === 2 && s.picked !== s.bp ? ids : null;
}
export function chooseBot(state, id) {
  const ids = botChoice(state); if (!ids?.includes(id)) return fail(state, 'no_choice');
  const s = clone(state), k = s.botQ.indexOf(id); [s.botQ[s.bp], s.botQ[k]] = [s.botQ[k], s.botQ[s.bp]]; s.picked = s.bp;
  return ok(s, [{ type: 'botPicked', id }]);
}
// a wind-up mouse crosses the bench with a part. Tap it: a part the plan can use. Miss it: the crew gets it, one level lower.
export function catchMouse(state, by = 'you') {
  const s = clone(state), ev = [], at = nearestEmpty(s, 31); if (at < 0 || !en(s, 'b')) return fail(state, 'full');
  const w = [...planWants(s), ...s.orders.flatMap(o => o.needs)].find(n => n.t > 1) || { c: 'gear', t: 3 };
  const t = Math.max(1, Math.min(5, w.t - 1) - (by === 'you' ? 0 : 1)); s.cells[at] = I(w.c, t, by === 'you' && rand(s) < 0.25);
  s.stats.mice = (s.stats.mice || 0) + (by === 'you' ? 1 : 0); ev.push({ type: 'mouse', at, c: w.c, t, by, g: !!s.cells[at].g }); see(s, ev, w.c, t, at, !!s.cells[at].g);
  return ok(s, ev);
}

// ---------------------------------------------------------------- 1.1: repair cases (small chain puzzles)
// A broken toy arrives on the bench. Opening it is optional; solving it leaves a golden toy.
export const CASE_EVERY = 14; // trucks between two cases
const nextCase = s => { const n = s.caseN || 0; s.caseN = n + 1; return n; };
export function solveCase(state, at) {
  const x = state.cells[at]; if (x?.k !== 'case') return fail(state, 'not_case');
  const s = clone(state), ev = [], t = Math.max(minToy(s), Math.min(5, 2 + Math.floor(s.built.length / 2)));
  s.cells[at] = I('toy', t, 1); s.stats.cases = (s.stats.cases || 0) + 1; ev.push({ type: 'caseDone', at, c: 'toy', t }); see(s, ev, 'toy', t, at, true); gainXp(s, ev, 12);
  return ok(s, ev);
}
export const jobCase = s => { const j = s.dist?.jobs[s.dist.cur]; return j && !j.ok && j.k === 'fix' ? (j.base || 0) + j.got : -1; };
export function solveJobCase(state) { if (jobCase(state) < 0) return fail(state, 'no_job'); const s = clone(state); s.dist.jobs[s.dist.cur].got++; s.stats.cases = (s.stats.cases || 0) + 1; return ok(s, [{ type: 'caseSolved' }]); }

// ---------------------------------------------------------------- 1.1: the Bench Crew
// Every robot does one thing, by itself, on the bench, where you can see it. sec: seconds between two goes at level 1.
export const CREW = {
  pup: { sec: 11, does: 'Runs to a machine and fetches a pair you need' },
  sorter: { sec: 7, does: 'Carries matching parts together and merges them' },
  crane: { sec: 9, does: 'Lifts metal and wood into the Toy Press' },
  courier: { sec: 45, does: 'Loads every truck that is ready to go' },
  lucky: { sec: 80, does: 'Polishes a part until it is golden' },
  titan: { sec: 60, does: 'Stomps: every matching pair on the bench merges at once' }
};
export const crewSec = (s, r) => (r.id === 'courier' || r.id === 'lucky' ? CREW[r.id].sec / (1 + 0.15 * ((r.lv || 1) - 1)) : CREW[r.id].sec / (1 + 0.3 * ((r.lv || 1) - 1)) / Math.min(1.6, robotBoost(s))) / (s.dist?.twist === 'crew' ? 2 : 1);
export const sorterTop = r => ((r.lv || 1) >= 5 ? 5 : (r.lv || 1) >= 3 ? 4 : 3); // the biggest part the Sorter makes
export const crewDoes = (s, r) => (r.id === 'sorter' ? `Carries matching parts together, up to level ${sorterTop(r)}` : CREW[r.id].does);
const pairs = (s, top, busy) => { const out = [], used = new Set(busy); for (let i = 0; i < N; i++) { const x = s.cells[i]; if (used.has(i) || x?.k !== 'item' || x.t >= top || x.g) continue; if (holds(s, x)) continue; const j = s.cells.findIndex((y, q) => q !== i && !used.has(q) && canMerge(x, y) && !y.g); if (j < 0) continue; out.push([i, j]); used.add(i); used.add(j); } return out; };
// what this robot would do now, or null (then it rests)
export function crewWork(s, r, busy = []) {
  const free = empties(s), on = new Set(busy);
  if (r.id === 'pup') {
    // it digs a machine out first; the other crates are yours to open (merge beside them): it helps when it has nothing to fetch
    const box = s.cells.findIndex((x, i) => x?.k === 'box' && x.m && !on.has(i)); if (box >= 0) return { k: 'dig', at: box };
    const c = lackingChain(s); if (!c || free < 22) { const b2 = s.cells.findIndex((x, i) => x?.k === 'box' && !on.has(i)); return b2 >= 0 && free > 8 ? { k: 'dig', at: b2 } : null; }
    const own = r.st && r.st !== 'toy' && s.cells.some(x => x?.k === 'gen' && GENS[x.g] === r.st) ? r.st : c;
    if (own !== c && s.cells.filter(x => x?.k === 'item' && x.c === own).length >= 8) return null;
    const at = gens(s).find(i => GENS[s.cells[i].g] === own); return at === undefined ? null : { k: 'fetch', at };
  }
  // (a pair that would run on is left for the player: setting off a chain is yours)
  if (r.id === 'sorter') { const p = pairs(s, sorterTop(r), busy).filter(([a, b]) => !en(s, 'c') || (chainLen(s, a, b).n < 2 && chainLen(s, b, a).n < 2)).sort((a, b) => s.cells[a[0]].t - s.cells[b[0]].t)[0]; return p ? { k: 'merge', from: p[0], at: p[1] } : null; }
  if (r.id === 'crane') {
    const p = press(s); if (p < 0) return null; const w = [...planWants(s), ...s.orders.flatMap(o => o.needs)].filter(n => n.c === 'toy'); if (!w.length) return null;
    const top = Math.max(...w.map(n => n.t)) - pressBonus(s); for (const c of PRESS_INPUTS) if (!s.cells[p].load[c]) { const i = pressPick(s, p, c, top); if (i >= 0 && !on.has(i)) return { k: 'press', from: i, at: p }; } return null;
  }
  if (r.id === 'courier') { const o = spareOrder(s); if (!o) return null; const f = orderFill(s, o); return f && !f.cells.some(i => on.has(i)) ? { k: 'ship', id: o.id, slot: o.slot, at: f.cells[0] ?? -1 } : null; }
  if (r.id === 'lucky') { const want = new Set(s.orders.flatMap(o => o.needs.map(n => n.c + n.t))); let b = -1; s.cells.forEach((x, i) => { if (x?.k === 'item' && !x.g && x.t >= 2 && !on.has(i) && want.has(x.c + x.t) && (b < 0 || x.t > s.cells[b].t)) b = i; }); return b >= 0 ? { k: 'polish', at: b } : null; }
  if (r.id === 'titan') { const job = s.dist?.jobs[s.dist.cur]; if (job?.k === 'chain' && !job.ok) return null; const p = pairs(s, 5, busy); return p.length >= 3 ? { k: 'stomp', pairs: p.slice(0, 8) } : null; }
  return null;
}
// the robot does it (the interface calls this when the robot has arrived)
// is this piece of work still there to do? (the player may have moved a part while the robot was walking)
export function crewOk(s, w) {
  const at = s.cells[w.at], from = s.cells[w.from];
  return { dig: () => at?.k === 'box', fetch: () => at?.k === 'gen' && nearestEmpty(s, w.at) >= 0, merge: () => canMerge(from, at), press: () => from?.k === 'item' && at?.k === 'mach' && PRESS_INPUTS.includes(from.c) && !at.load[from.c],
    ship: () => { const o = s.orders.find(x => x.id === w.id); return !!o && ready(s, o); }, polish: () => at?.k === 'item' && !at.g, stomp: () => w.pairs.some(([a, b]) => canMerge(s.cells[a], s.cells[b])) }[w.k]?.() || false;
}
export function crewDo(state, id, busy = [], work = null) {
  const r0 = state.robots.find(x => x.id === id); if (!en(state, 'a') || !r0) return fail(state, 'no_robot');
  const w = work || crewWork(state, r0, busy); if (!w || !crewOk(state, w)) return fail(state, 'rest');
  const s = clone(state), ev = [], r = s.robots.find(x => x.id === id);
  r.did = (r.did || 0) + 1; s.stats.crew = (s.stats.crew || 0) + 1;
  if (w.k === 'dig') { if (s.cells[w.at].m) dig(s, ev, w.at, id); else { const x = s.cells[w.at]; s.cells[w.at] = I(x.c, x.t); s.stats.reveals++; ev.push({ type: 'revealed', at: w.at, c: x.c, t: x.t }); see(s, ev, x.c, x.t, w.at); } }
  if (w.k === 'fetch') { s.stats.fetched++; produce(s, ev, w.at, 'crew'); }
  if (w.k === 'merge') { mergeInto(s, ev, w.from, w.at, id); if (en(s, 'c')) cascade(s, ev, w.at, id); }
  if (w.k === 'press') pressIn(s, ev, w.from, w.at, id);
  if (w.k === 'ship') { const o = s.orders.find(x => x.id === w.id); sell(s, ev, o, orderFill(s, o)); s.stats.crewShips = (s.stats.crewShips || 0) + 1; }
  if (w.k === 'polish') { const x = s.cells[w.at]; s.cells[w.at] = I(x.c, x.t, 1); ev.push({ type: 'polished', at: w.at, c: x.c, t: x.t }); see(s, ev, x.c, x.t, w.at, true); }
  if (w.k === 'stomp') { ev.push({ type: 'stomp' }); for (const [a, b] of w.pairs) if (canMerge(s.cells[a], s.cells[b])) mergeInto(s, ev, a, b, id); }
  const res = ok(s, ev); res.work = w; return res;
}
// Put a robot beside a machine: from the Robot Line on that is its line; before, the Pup fetches there.
export function station(state, id, c) {
  const r = state.robots.find(x => x.id === id); if (!r) return fail(state, 'no_robot');
  if (state.built.includes('robot') && jobOpen(state, c)) { const q = setJob(state, id, c); if (q.ok) q.state.robots.find(x => x.id === id).st = c; return q; }
  if (id !== 'pup' || !PRESS_INPUTS.concat('power').includes(c)) return fail(state, 'later');
  const s = clone(state); s.robots.find(x => x.id === id).st = c; return ok(s, [{ type: 'stationed', id, c }]);
}

// Automation (Robot Line): a fresh part from a producer is merged straight
// into a matching part on the board, and the result keeps going while it finds
// a partner (starter parts only). Fewer drags for the boring tiers, more cascades.
export const ROBOT_MAX = 2;
export const robotMax = s => hasBot(s, 'sorter') ? 3 : ROBOT_MAX;
// The robot tidies strays: a fresh part merges into an OLDER matching part on the
// board, never into its own twin, so a spawned pair is still the player's to merge.
function robotChain(s, ev, at, fresh = []) {
  let cur = at;
  while (true) {
    const x = s.cells[cur]; if (x?.k !== 'item' || x.t >= robotMax(s)) return;
    const [r0, c0] = rc(cur); let best = -1, bd = Infinity;
    s.cells.forEach((y, i) => { if (i !== cur && !fresh.includes(i) && canMerge(x, y)) { const [r, c] = rc(i); const d = Math.abs(r - r0) + Math.abs(c - c0); if (d < bd) { bd = d; best = i; } } });
    if (best < 0) return;
    mergeInto(s, ev, cur, best, true); cur = best;
  }
}

// Toy Press: takes one metal part (gear chain) and one wood part (crate chain).
// When both are in, a toy pops out: its tier is the lower input tier (+1 when powered).
export function feed(state, from, at) {
  const a = state.cells[from], m = state.cells[at];
  if (a?.k !== 'item' || m?.k !== 'mach') return fail(state, 'not_item');
  if (!PRESS_INPUTS.includes(a.c)) return fail(state, 'wrong');
  if (m.load[a.c]) return fail(state, 'loaded');
  const s = clone(state), ev = [];
  pressIn(s, ev, from, at);
  return ok(s, ev);
}
function pressIn(s, ev, from, at, robot = false) {
  const a = s.cells[from], p = s.cells[at];
  p.load[a.c] = a.t; s.cells[from] = null;
  ev.push({ type: 'fed', from, at, c: a.c, t: a.t, robot });
  if (p.load.gear && p.load.crate) {
    const grid = v1(s) ? -1 : s.cells.findIndex(x => x?.k === 'gen' && x.g === 'charger' && x.lv >= 4 && x.n > 0);
    if (grid >= 0) { s.cells[grid].n--; ev.push({ type: 'grid', from: grid, at, left: s.cells[grid].n }); }
    const t = Math.min(MAX_TIER, Math.min(p.load.gear, p.load.crate) + (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0) + (grid >= 0 ? 1 : 0) + (specOf(s, 'toyshop') === 'b' && s.stats.toys % 2 === 1 ? 1 : 0));
    p.load = { gear: 0, crate: 0 };
    const to = nearestEmpty(s, at); // never -1: the fed cell just emptied
    const g = rollGold(s, 'press') || !!(a.g);
    s.cells[to] = I('toy', t, g); s.stats.toys++;
    ev.push({ type: 'pressed', at, to, c: 'toy', t, g, robot });
    see(s, ev, 'toy', t, to, g);
  }
}
// Crane Bot, the Loader: leftover parts go into the Toy Press. A leftover is a level 1
// or 2 metal or wood part with no twin on the board that no truck is waiting for.
function craneLoad(s, ev) {
  const p = press(s); if (v1(s) || !hasBot(s, 'crane') || p < 0) return;
  const want = new Set(s.orders.flatMap(o => o.needs.map(n => n.c + n.t)));
  const twins = x => s.cells.filter(y => y?.k === 'item' && y.c === x.c && y.t === x.t).length > 1;
  for (const c of PRESS_INPUTS) {
    if (s.cells[p]?.load[c]) continue;
    const i = s.cells.findIndex(x => x?.k === 'item' && x.c === c && x.t <= 2 && !x.g && !want.has(c + x.t) && !twins(x)); if (i < 0) continue;
    pressIn(s, ev, i, p, true); s.stats.loaded = (s.stats.loaded || 0) + 1;
  }
}

// Tap a producer: a matching pair comes out of its hopper (free). Precision
// producers (level 3+) make level 2 parts. An empty hopper does nothing: refill it.
export function spawn(state, at) {
  const g = state.cells[at];
  if (!g || g.k !== 'gen') return fail(state, 'not_gen');
  if (!(g.n > 0) && !(g.h > 0)) return fail(state, 'empty');
  if (nearestEmpty(state, at) < 0) return fail(state, 'full');
  const s = clone(state), ev = [];
  s.stats.taps++; produce(s, ev, at);
  return ok(s, ev);
}
// one pull out of a hopper onto the board (by a tap, or by the Pup): a pair (the
// Twin Saw: two pairs). A pull that does not fit keeps the rest owed (g.h), so a
// nearly full board never eats half a batch: the next tap delivers what is owed first.
function produce(s, ev, at, by) {
  const g = s.cells[at], c = GENS[g.g], pup = by === 'pup' || by === 'crew';
  if (v1(s) && !pup && !(g.h > 0)) { g.q = (g.q || 0) + 1; g.b = tapBonus(s, g, g.q); }
  const t = Math.min(MAX_TIER, v1(s) ? genTier(s, g) + (pup ? 0 : g.b || 0) : outTier(g));
  // the Pup winds a machine with its own spring: a pair that does not come out of the batch
  let want = pup ? 2 : g.h > 0 ? g.h : v1(s) ? 2 : perPull(g);
  if (!pup && !(g.h > 0) && !lean(s) && !v1(s)) g.n--;
  const placed = [];
  for (let k = 0; want > 0; k++) {
    const to = nearestEmpty(s, at); if (to < 0) break;
    const gold = rollGold(s, 'spawn'); want--;
    s.cells[to] = I(c, t, gold); s.stats.spawns++; placed.push(to);
    ev.push({ type: 'spawned', from: at, to, c, t, g: gold, k, left: g.n, owed: want, by, lucky: !pup && g.b || 0 });
    see(s, ev, c, t, to, gold);
  }
  if (pup) want = 0; else if (want > 0) g.h = want; else delete g.h;
  // trades: the last pull of a batch brings a bonus (Tool Forge: a Wild Wrench, Crate Packer: a sealed crate)
  if (!pup && !lean(s) && !v1(s) && g.lv >= 4 && g.n === 0 && !(g.h > 0)) {
    const to = nearestEmpty(s, at);
    if (to >= 0 && g.g === 'toolbox') { s.cells[to] = { k: 'tool', tool: 'wrench' }; s.stats.tools++; ev.push({ type: 'tool', at: to, tool: 'wrench', why: 'forge', from: at }); }
    if (to >= 0 && g.g === 'lumber') { const ch = parts(s), bc = ch[Math.floor(rand(s) * ch.length)]; s.cells[to] = B(bc, 4); s.stats.packed = (s.stats.packed || 0) + 1; ev.push({ type: 'packed', at: to, from: at, c: bc, t: 4 }); }
  }
  if (!en(s, 'a') && (s.robot || hasBot(s, 'sorter'))) for (const to of placed) robotChain(s, ev, to, placed);
  craneLoad(s, ev);
}
// Refill an empty hopper: a full batch for coins, or a small free batch when stuck.
export function refill(state, at) {
  const g = state.cells[at];
  if (g?.k !== 'gen') return fail(state, 'not_gen');
  if (g.n > 0 || g.h > 0) return fail(state, 'not_empty');
  const cost = refillCost(state, at), free = rescue(state, at);
  if (state.coins < cost && !free) return fail(state, 'coins');
  const s = clone(state), m = s.cells[at];
  if (free) { m.n = RESCUE_PAIRS; s.stats.rescues = (s.stats.rescues || 0) + 1; }
  else { s.coins -= cost; m.n = HOPPER[m.lv]; s.stats.spent = (s.stats.spent || 0) + cost; }
  s.stats.refills = (s.stats.refills || 0) + 1;
  return ok(s, [{ type: 'refilled', at, cost: free ? 0 : cost, n: m.n, free }]);
}
// Invest a merged part in its own producer: the machine learns its next ability
// (and its hopper comes back full).
export function invest(state, from, at) {
  const x = state.cells[from], g = state.cells[at];
  if (x?.k !== 'item' || g?.k !== 'gen') return fail(state, 'not_item');
  const need = upgradeNeed(state, at);
  if (!need) return fail(state, (g.lv || 1) >= 4 ? 'maxed' : 'locked');
  if (x.c !== need.c || x.t !== need.t) return fail(state, 'wrong_part');
  const s = clone(state), ev = [], m = s.cells[at];
  s.cells[from] = null; m.lv = need.lv; m.n = HOPPER[m.lv]; s.stats.upgrades = (s.stats.upgrades || 0) + 1;
  const info = machineInfo(m);
  ev.push({ type: 'invested', from, at, c: x.c, t: x.t, g: !!x.g, lv: m.lv, name: info.name, does: machineDoes(s, m), sold: worth(x.c, x.t) });
  refreshOrders(s, ev);
  gainXp(s, ev, value(x.t) + 2);
  return ok(s, ev);
}
// Fuel: a power part dropped on a metal or wood producer adds pairs to its batch
// (a level n part adds 2^(n-1) pairs, up to the full batch). Sell it, invest it, or burn it.
export const canFuel = (s, x, at) => { const g = s.cells[at]; return x?.k === 'item' && x.c === 'power' && g?.k === 'gen' && GENS[g.g] !== 'power' && g.n < HOPPER[g.lv || 1]; };
// the cheapest power part on the board that could refuel this producer (-1: none)
export const bestFuel = (s, at) => { let b = -1; s.cells.forEach((x, i) => { if (canFuel(s, x, at) && !x.g && (b < 0 || x.t < s.cells[b].t)) b = i; }); return b; };
export function fuel(state, from, at) {
  const x = state.cells[from], g = state.cells[at];
  if (x?.k !== 'item' || x.c !== 'power' || g?.k !== 'gen' || GENS[g.g] === 'power') return fail(state, 'not_item');
  if (g.n >= HOPPER[g.lv || 1]) return fail(state, 'full_batch');
  const s = clone(state), m = s.cells[at], add = Math.min(FUEL(x.t) * (x.g ? 2 : 1), HOPPER[m.lv] - m.n);
  s.cells[from] = null; m.n += add; s.stats.fueled = (s.stats.fueled || 0) + 1;
  return ok(s, [{ type: 'fueled', from, at, t: x.t, add, n: m.n }]);
}
export function nearestEmpty(s, at) {
  const [r0, c0] = rc(at); let best = -1, bd = Infinity;
  s.cells.forEach((x, i) => { if (x) return; const [r, c] = rc(i); const d = Math.abs(r - r0) + Math.abs(c - c0) + (r > r0 ? 0.1 : 0); if (d < bd) { bd = d; best = i; } });
  return best;
}
const empties = s => s.cells.reduce((n, x) => n + (x ? 0 : 1), 0);

// Which cells would fill an order (lowest-index match per need), or null.
export function orderCells(s, order) {
  const used = new Set(), out = [];
  for (const n of order.needs) {
    // golden matches first: they pay double
    const fit = (x, k) => !used.has(k) && x?.k === 'item' && x.c === n.c && x.t === n.t;
    let i = s.cells.findIndex((x, k) => fit(x, k) && x.g); if (i < 0) i = s.cells.findIndex(fit);
    if (i < 0) return null; used.add(i); out.push(i);
  }
  return out;
}

export function deliver(state, orderId) {
  const o = state.orders.find(x => x.id === orderId);
  if (!o) return fail(state, 'no_order');
  const fill = orderFill(state, o);
  if (!fill) return fail(state, 'missing');
  const s = clone(state), ev = [];
  sell(s, ev, o, fill);
  return ok(s, ev);
}
// A sale: board cells and Storage parts go, coins and xp come in, the next truck arrives.
function sell(s, ev, o, { cells, keys }) {
  const golds = cells.filter(i => s.cells[i].g).length;
  const bonus = golds ? Math.round(o.reward * golds / o.needs.length) : 0; // golden parts pay double
  const d = { type: 'delivered', order: o, cells, keys, bonus, golds }; ev.push(d);
  for (const i of cells) s.cells[i] = null;
  for (const k of keys) { const c = k.replace(/\d+$/, ''); storeAdd(s, c, +k.slice(c.length), -1); }
  // Courier Bot: every order pays a quarter more; Toy Line: toy orders pay more; Better prices (launch upgrade)
  const perk = Math.round((o.reward + bonus) * ((hasBot(s, 'courier') && !en(s, 'a') ? 0.25 : 0) + (s.focus === 'toys' && o.needs.some(n => n.c === 'toy') ? 0.3 : 0) + 0.15 * (s.perks?.pay || 0)));
  if (v1(s)) d.up = Math.round(o.reward * ((o.needs.some(n => n.c === 'toy') ? [0, 0, 0.3, specOf(s, 'toyshop') === 'a' ? 0.8 : 0.3][upLv(s, 'toyshop')] || 0 : 0) + (specOf(s, 'warehouse') === 'a' ? 0.25 : 0) + (hasMark(s, 'airship') ? 0.2 : 0) + 0.05 * (s.dist?.seasons || 0)));
  d.perk = perk + (d.up || 0); d.net = o.reward + bonus + d.perk;
  s.coins += d.net; s.stats.delivered++; s.stats.earned = (s.stats.earned || 0) + d.net;
  if (o.mat) {
    // the part the truck paid with: onto the board, or into Storage when the board is full
    const at = nearestEmpty(s, 31);
    if (at >= 0) s.cells[at] = I(o.mat.c, o.mat.t); else if (s.store) storeAdd(s, o.mat.c, o.mat.t);
    s.stats.matOrders = (s.stats.matOrders || 0) + 1; d.mat = { ...o.mat, at };
    ev.push({ type: 'matReward', c: o.mat.c, t: o.mat.t, at, slot: o.slot });
    if (specOf(s, 'warehouse') === 'b') { const a2 = nearestEmpty(s, 31); if (a2 >= 0) { s.cells[a2] = I(o.mat.c, o.mat.t); ev.push({ type: 'matReward', c: o.mat.c, t: o.mat.t, at: a2, slot: o.slot }); } }
  }
  if (o.special) {
    // a special order also leaves a gift crate behind
    s.stats.specials++; const at = giftRoom(s) ? nearestEmpty(s, 31) : -1;
    if (at >= 0 && !lean(s)) { const t = Math.min(5, (o.gift || 3) - 1); const c = pickChain(s); s.cells[at] = { k: 'gift', c, t }; ev.push({ type: 'gift', at, c, t, why: 'special' }); }
  }
  if (en(s, 'c') && s.built.includes('power') && s.stats.delivered % CASE_EVERY === 0 && !s.cells.some(x => x?.k === 'case')) { const at = nearestEmpty(s, 31); if (at >= 0) { s.cells[at] = { k: 'case', n: nextCase(s) }; ev.push({ type: 'caseArrived', at }); } }
  gainXp(s, ev, o.xp);
  s.orders = s.orders.filter(x => x.id !== o.id);
  s.orders.push(nextOrder(s, o.slot));
  // after the sale the Clockwork Pup (the Runner) runs a machine for you: a pair of what the trucks want, no tap
  if (hasBot(s, 'pup') && !en(s, 'a') && empties(s) >= 2 && !keys.length) {
    const want = new Set(s.orders.flatMap(x => x.needs.map(n => n.c === 'toy' ? 'gear' : n.c)));
    let ready = gens(s), pick = ready.find(i => want.has(GENS[s.cells[i].g])) ?? ready[0];
    // 1.0: it brings only what is missing, and never crowds the bench
    if (v1(s)) { const c = lackingChain(s); pick = c && empties(s) >= 18 ? ready.find(i => GENS[s.cells[i].g] === c) : undefined; }
    if (pick !== undefined) { s.stats.fetched++; produce(s, ev, pick, 'pup'); }
  }
  return d.net;
}
// 1.1: never more than two unopened gifts on the bench (they used to pile up)
const giftRoom = s => !s.en || s.cells.filter(x => x?.k === 'gift').length < 2;
function gainXp(s, ev, xp) {
  s.xp += xp;
  while (s.level < LEVEL_XP.length && s.xp >= LEVEL_XP[s.level]) {
    s.level++; ev.push({ type: 'levelUp', level: s.level });
    // every level-up drops a gift crate (tools experiment: an interactive tool instead, every other level)
    if (lean(s)) {
      // v0.26 (lean): a level-up brings a part toward the building (on the board, no crate to open)
      const w = planWants(s).find(n => !n.done) || (PROJECTS[s.built.length + 1]?.needs || []).map(([c, t]) => ({ c, t }))[0], at = nearestEmpty(s, LOT_AT); if (!w || at < 0) continue;
      const t = Math.max(1, Math.min(w.t - 1, 1 + Math.floor(s.level / 3)));
      s.cells[at] = I(w.c, t); see(s, ev, w.c, t, at, false); ev.push({ type: 'levelPart', at, c: w.c, t, for: w.c + w.t });
      continue;
    }
    const at = giftRoom(s) ? nearestEmpty(s, 31) : -1; if (at < 0) continue;
    if (s.exp === 'tools' && s.level % 2 === 0) { const tool = s.level % 4 === 0 ? 'capsule' : 'wrench'; s.cells[at] = { k: 'tool', tool }; s.stats.tools++; ev.push({ type: 'tool', at, tool, why: 'level' }); continue; }
    const c = pickChain(s); const t = Math.min(4, 1 + Math.floor(s.level / 4));
    if (!v1(s) && s.store && s.built.includes('robot') && storeCount(s, c) < storeCap(s)) { storeAdd(s, c, t); ev.push({ type: 'stored', c, t, why: 'level' }); continue; }
    s.cells[at] = { k: 'gift', c, t }; ev.push({ type: 'gift', at, c, t, why: 'level' });
  }
}
export function open(state, at) {
  const x = state.cells[at];
  if (x?.k !== 'gift') return fail(state, 'not_gift');
  const s = clone(state), ev = [];
  // gifts are a little lucky: sometimes golden, sometimes a bonus second part
  const g = !!x.g || rollGold(s, 'gift');
  s.cells[at] = I(x.c, x.t, g); s.stats.gifts++;
  ev.push({ type: 'opened', at, c: x.c, t: x.t, g }); see(s, ev, x.c, x.t, at, g);
  if (rand(s) < 0.3) { const to = nearestEmpty(s, at); if (to >= 0) { const t2 = Math.max(1, x.t - 1); s.cells[to] = I(x.c, t2); ev.push({ type: 'bonusPart', from: at, to, c: x.c, t: t2 }); see(s, ev, x.c, t2, to); } }
  return ok(s, ev);
}

const parts = s => available(s).filter(c => c !== 'toy');
// a line is on offer once its producer stands on the board (toys once the press does)
const available = s => [...['gear', 'crate', 'power'].filter(c => s.cells.some(x => x?.k === 'gen' && GENS[x.g] === c)), ...(s.built.includes('toyshop') ? ['toy'] : [])];
// Orders follow the level, ask for one to three merges of work, and favour toys
// once the press exists (they pay best).
// Special manufacturing orders: a named combination across chains, in a
// golden truck. They pay more and leave a big gift crate.
export const SPECIALS = [
  { id: 'kit', name: 'Wind-up Kit', needs: t => [['toy', t], ['gear', t]], from: 'toyshop' },
  { id: 'crate', name: 'Toy Crate', needs: t => [['toy', t], ['crate', t + 1]], from: 'toyshop' },
  { id: 'glow', name: 'Glow Toy', needs: t => [['toy', t], ['power', t]], from: 'power' },
  { id: 'set', name: 'Factory Set', needs: t => [['gear', t], ['crate', t], ['power', t]], from: 'power' },
  { id: 'deluxe', name: 'Deluxe Toy', needs: t => [['toy', t], ['toy', t - 1]], from: 'robot' }
];
function specialOrder(s, slot) {
  const pool = SPECIALS.filter(x => s.built.includes(x.from));
  const sp = pool[Math.floor(rand(s) * pool.length)];
  const t = Math.max(2, Math.min(4, 1 + Math.floor(s.level / 3))); // specials are about the combination, not the grind
  const needs = sp.needs(t).map(([c, k]) => [c, Math.max(c === 'toy' ? minToy(s) : lowTier(s, c), Math.min(reach(s, c), k))]);
  const units = needs.reduce((n, [c, k]) => n + value(k) * (c === 'toy' ? 2 : 1), 0);
  const o = mkOrder(s, slot, needs, payFor(needs, SPECIAL_K, 10), Math.round(units * 1.5) + 4);
  o.special = sp.id; o.name = sp.name; o.gift = Math.min(6, t + 1);
  return o;
}
// Swap a truck: free, no penalty. The new truck brings a quicker job, ideally one
// merge away from parts already on the board. Long orders never trap the player.
export const SPECIAL_K = 4 / 3; // special orders pay a third more, plus a bigger flat fee
export function swapOrder(state, orderId) {
  const o = state.orders.find(x => x.id === orderId);
  if (!o) return fail(state, 'no_order');
  const s = clone(state); s.stats.swapped++;
  s.orders = s.orders.map(x => (x.id === orderId ? quickOrder(s, o.slot, o) : x));
  return ok(s, [{ type: 'orderSwapped', slot: o.slot, old: o.id }]);
}
function quickOrder(s, slot, old) {
  const chains = available(s), oldKey = old.needs.map(n => n.c + n.t).join();
  // nothing else doable: the new truck is a job you can do now (a buyer for a part you already have, first)
  if (!s.orders.some(o => o !== old && feasible(s, o))) { const o = doableOrder(s, slot, old); if (o) return o; }
  // a part on the board with a twin: the order wants the merged result
  const cand = [];
  for (const x of s.cells) if (x?.k === 'item' && chains.includes(x.c) && x.t < (x.c === 'toy' ? TOY_MAX : ORDER_MAX) && x.t + 1 >= (x.c === 'toy' ? minToy(s) : 2)) {
    const twins = s.cells.filter(y => y?.k === 'item' && y.c === x.c && y.t === x.t).length;
    if (twins >= 2 && x.c + (x.t + 1) !== oldKey) cand.push([x.c, x.t + 1]);
  }
  let need = cand.length ? cand[Math.floor(rand(s) * cand.length)] : null;
  if (!need) { const ps = parts(s), c = ps[Math.floor(rand(s) * ps.length)]; need = [c, Math.max(lowOrder(s, c), Math.min(reach(s, c), 1 + Math.floor(s.level / 4)))]; }
  const units = value(need[1]) * (need[0] === 'toy' ? 2 : 1);
  const o = mkOrder(s, slot, [need], payFor([need]), Math.max(2, Math.round(units * 1.1)));
  return feasible(s, o) ? o : doableOrder(s, slot, old) || o;
}
export function nextOrder(s, slot) {
  s.stats.orderCount = (s.stats.orderCount || 0) + 1;
  // 1.1: a masterpiece nothing is waiting for brings a collector (level 6 and 7 parts used to lie around for good)
  if (s.en && !s.orders.some(o => o.special) && s.stats.orderCount % 2) {
    const m = s.cells.filter(x => x?.k === 'item' && x.t >= 6 && !planWants(s).some(n => n.c === x.c && n.t === x.t)).sort((a, b) => b.t - a.t)[0];
    if (m) { const o = mkOrder(s, slot, [[m.c, m.t]], Math.round(payFor([[m.c, m.t]]) * 0.4), 20); o.special = 'collector'; o.name = 'Collector'; o.gift = 3; return o; }
  }
  // every fourth order after the Toy Workshop is special (never two at once)
  if (s.built.includes('toyshop') && s.stats.toyOrders > 0 && s.stats.orderCount % (s.dist?.twist === 'vip' ? 2 : (v1(s) ? hasMark(s, 'wheel') : hasBot(s, 'titan')) ? 3 : 4) === 0 && !s.orders.some(o => o.special)) return specialOrder(s, slot);
  const chains = available(s);
  const needs = [];
  if (s.built.includes('toyshop') && s.stats.toyOrders === 0) needs.push(['toy', minToy(s)]); // first toy order: one press away
  else {
    const count = s.level >= 4 && rand(s) < 0.4 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const c = chains.includes('toy') && rand(s) < 0.45 ? 'toy' : chains.filter(x => x !== 'toy')[Math.floor(rand(s) * (chains.length - (chains.includes('toy') ? 1 : 0)))];
      const lo = lowOrder(s, c);
      const top = Math.max(lo, Math.min(reach(s, c), c === 'toy' ? 1 + Math.floor(s.level * 0.45) : 2 + Math.floor(s.level * 0.55)));
      const hi = k ? Math.max(lo, top - 1) : top; // a second item is always a size smaller: two-item orders stay one job, not two
      needs.push([c, lo + Math.floor(rand(s) * (hi - lo + 1))]);
    }
  }
  if (needs.some(([c]) => c === 'toy')) s.stats.toyOrders++;
  const units = needs.reduce((n, [c, t]) => n + value(t) * (c === 'toy' ? 2 : 1), 0);
  const o = mkOrder(s, slot, needs, payFor(needs), Math.max(2, Math.round(units * 1.1)));
  // v0.25 (P1): from the Power Station, about a third of the trucks pay partly in a building part
  if ((lean(s) ? s.built.includes('toyshop') : s.built.includes('power')) && rand(s) < (lean(s) ? 0.5 : MAT_P)) { const m = matFor(s, units); if (m) { o.mat = m; o.reward = Math.max(4, Math.round(o.reward * MAT_PAY)); } }
  return o;
}

// Deliver parts to the next building's site: every board part the contract still
// needs goes in at once. The first part raises the frame, the last finishes it.
export function build(state) {
  const p = nextProject(state);
  if (!p) return fail(state, 'done');
  if (p.kind === 'freight') return loadFreight(state, freightCells(state));
  if (canPay(state)) { const s = clone(state), ev = []; payLandmark(s, ev, p); return ok(s, ev); }
  const take = siteCells(state), fromStore = siteStore(state);
  if (!take.length && !fromStore.length) return fail(state, 'parts');
  const s = clone(state), ev = [];
  supplySite(s, ev, p, take, fromStore, state);
  ensureLot(s, ev);
  return ok(s, ev);
}
// v0.26 (cx c/d): the building site is a tile on the board, in the top row by the street. It shows the
// building and the parts it takes; a part dragged onto it goes in (the same as a delivery from the street).
export const LOT_AT = 3;
export const lotAt = s => s.cells.findIndex(x => x?.k === 'lot');
export function ensureLot(s, ev = []) {
  if (!onLot(s)) return s;
  const i = lotAt(s), p = nextProject(s);
  if (!p && i >= 0) { s.cells[i] = null; return s; }
  if (p && i < 0) {
    let at = s.cells[LOT_AT] ? -1 : LOT_AT;
    if (at < 0 && s.cells[LOT_AT]?.k === 'item') { const to = nearestEmpty(s, LOT_AT); if (to >= 0) { s.cells[to] = s.cells[LOT_AT]; s.cells[LOT_AT] = null; ev.push({ type: 'moved', from: LOT_AT, to }); at = LOT_AT; } }
    if (at < 0) at = nearestEmpty(s, LOT_AT);
    if (at >= 0) { s.cells[at] = { k: 'lot' }; ev.push({ type: 'lotPlaced', at }); }
  }
  return s;
}
// which open site part a board part fills (-1: none)
export const lotSlot = (s, x) => (x?.k === 'item' ? contract(s).findIndex(n => !n.done && n.c === x.c && n.t === x.t) : -1);
export function deliverLot(state, from) {
  const p = nextProject(state); if (!p) return fail(state, 'done');
  const k = lotSlot(state, state.cells[from]); if (k < 0) return fail(state, 'wrong_part');
  const s = clone(state), ev = [];
  supplySite(s, ev, p, [[k, from]], [], state);
  ensureLot(s, ev);
  return ok(s, ev);
}
// put parts into the site (from the board and/or Storage): the frame, the gift, the finish
function supplySite(s, ev, p, take, fromStore, state, by) {
  if (s.site?.id !== p.id) s.site = { id: p.id, done: p.needs.map(() => false), ...(p.stages ? { stage: p.stage } : {}) };
  let units = 0;
  for (const [k, i] of take) { const x = s.cells[i]; s.cells[i] = null; s.site.done[k] = true; units += value(x.t) * (x.c === 'toy' ? 2 : 1); }
  for (const [k, key] of fromStore) { const n = p.needs[k]; storeAdd(s, n[0], n[1], -1); s.site.done[k] = true; units += value(n[1]) * (n[0] === 'toy' ? 2 : 1); }
  s.stats.supplied = (s.stats.supplied || 0) + take.length + fromStore.length;
  ev.push({ type: by === 'haul' ? 'hauled' : 'supplied', to: 'site', id: p.id, parts: [...take.map(([k, i]) => ({ k, at: i, c: state.cells[i].c, t: state.cells[i].t, g: !!state.cells[i].g })), ...fromStore.map(([k]) => ({ k, at: -1, c: p.needs[k][0], t: p.needs[k][1], g: false, store: true }))], left: s.site.done.filter(d => !d).length });
  gainXp(s, ev, Math.round(units * 0.8) + 2);
  if (!s.framed && !p.dist) {
    // the frame goes up and the crew leaves a gift
    s.framed = true; ev.push({ type: 'framed', id: p.id });
    if (p.id === 'toyshop' && !s.cells.some(x => x?.k === 'gen' && x.g === 'lumber')) {
      // (older saves) the workshop needs wood: the Sawmill arrives
      const at = s.cells[SAWMILL_AT] ? nearestEmpty(s, SAWMILL_AT) : SAWMILL_AT; s.cells[at] = G('lumber'); ev.push({ type: 'placed', at, x: s.cells[at], why: 'sawmill' });
    }
    // the workshop frame brings the delivery van: a second, optional customer
    if (p.id === 'toyshop' && s.van === false && !lean(s)) { s.van = true; s.orders.push(mkOrder(s, 'van', [['crate', 2]], 12, 3)); ev.push({ type: 'newOrder', slot: 'van' }); }
    if (!lean(s)) {
      const at = nearestEmpty(s, 31); const c = pickChain(s), t = Math.min(4, 2 + Math.floor(s.built.length / 2));
      if (at >= 0) { s.cells[at] = { k: 'gift', c, t }; ev.push({ type: 'gift', at, c, t, why: 'frame' }); }
    }
  }
  if (s.site.done.some(d => !d)) return;
  if (p.dist) { if (p.kind !== 'landmark') jobDone(s, ev, s.dist.cur); return; } // a landmark waits for its coins
  if (p.stages && !s.site.legacy && p.stage < p.stages.length - 1) {
    // v0.25: a Rocket stage is done: the scaffold stays, a payout and a factory upgrade to pick, the next stage starts
    const st = p.stages[p.stage], nx = p.stages[p.stage + 1];
    s.site = { id: p.id, stage: p.stage + 1, done: nx.needs.map(() => false) };
    s.coins += st.coins || 0; if (!v1(s)) s.choice = 'perk'; s.stats.rocketStages = (s.stats.rocketStages || 0) + 1;
    ev.push({ type: 'rocketStage', stage: p.stage + 1, of: p.stages.length, name: st.name, next: nx.name, coins: st.coins || 0, offer: perkOffer(s) });
    return;
  }
  s.site = null;
  s.framed = false;
  if (p.n) {
    // a rocket launch: coins and a factory upgrade to pick
    const coins = launchReward(p.n); s.launches = p.n; s.coins += coins; s.choice = 'perk';
    ev.push({ type: 'built', id: p.id, launch: p.n, coins, offer: perkOffer(s) });
    return;
  }
  s.built.push(p.id);
  ev.push({ type: 'built', id: p.id });
  const place = (x, near = 31) => { const at = nearestEmpty(s, near); if (at < 0) return -1; s.cells[at] = x; ev.push({ type: 'placed', at, x }); return at; };
  if (p.id === 'toyshop' && lean(s) && !s.orders.length) { s.van = true; for (const sl of ['truck', 'van']) { s.orders.push(nextOrder(s, sl)); ev.push({ type: 'newOrder', slot: sl }); } }
  if (p.id === 'toyshop') {
    const pi = place({ k: 'mach', m: 'press', load: { gear: 0, crate: 0 } });
    // the workshop opens with a Bolt and a Plank Bundle beside the press: the first toy is a Spinning Top, the Pup's part
    if (pi >= 0) { place(I('gear', 2), pi); place(I('crate', 2), pi); }
    // a toy order right away (one press away), on a truck that is not ready to ship
    const k = s.orders.findIndex(o => !orderCells(s, o));
    if (k >= 0) { const o = s.orders[k]; s.orders[k] = nextOrder(s, o.slot); ev.push({ type: 'newOrder', slot: o.slot }); }
  }
  if (p.id === 'power') {
    s.powered = true; const pi = press(s); if (pi >= 0) ev.push({ type: 'powered', at: pi });
    const ci = place(G('charger')); if (ci >= 0) { place(I('power', 1), ci); place(I('power', 1), ci); } // its first pair: one merge from the Battery the new order wants
    // power orders join: refresh one waiting order so it shows up at once
    // a powered press makes Spinning Tops and up, so waiting Toy Blocks orders become power orders
    s.orders = s.orders.map((o, k) => (k === s.orders.length - 1 || o.needs.some(n => n.c === 'toy' && n.t === 1)) ? (ev.push({ type: 'newOrder', slot: o.slot }), mkOrder(s, o.slot, [['power', 2]], payFor([['power', 2]]), 4)) : o);
  }
  // v0.26 (lean): the Robot Line comes with its first robot, already at work on a line (more are built on its Workbench)
  if (p.id === 'robot' && lean(s) && !s.robots.length) { const b0 = BLUEPRINTS[0]; s.robots.push({ id: b0.id, g: 0, job: null }); s.bp = Math.max(s.bp, 1); s.stats.assembled++; ev.push({ type: 'robotArrived', id: b0.id, name: b0.name }); }
  // the Workbench lands with the Toy Workshop (v0.13: the first robot within minutes) or the Robot Line (late)
  if (p.id === (BENCH_FROM[s.firstBot] || 'toyshop') && s.exp === 'assembly' && bench(s) < 0) { const at = place({ k: 'bench', load: blueprint(s).needs.map(() => null) }); if (at >= 0) ev.push({ type: 'benchArrived', at }); }
  if (p.id === 'robot') { if (!lean(s) && !v1(s)) s.robot = true; for (const r of s.robots) if (!r.job) { r.job = freeLine(s); ev.push({ type: 'assigned', id: r.id, job: r.job, auto: true }); } }
  if (p.id === 'machine' && s.exp === 'focus') { s.choice = 'machine'; ev.push({ type: 'choose', what: 'machine' }); }
  else if (p.id === 'machine') gens(s).forEach(i => ev.push({ type: 'unlocked', at: i, lv: 4 })); // every machine can now learn its trade
  if (p.id === 'warehouse') {
    s.orders.push(nextOrder(s, 'pickup')); ev.push({ type: 'newOrder', slot: 'pickup' });
    if (!lean(s) && !v1(s)) for (const [c, t, near] of [['gear', 4, 56], ['crate', 4, 62], ['toy', 3, 59]]) place(B(c, t, 2), near);
  }
  if (p.id === 'rocket' && v1(s)) openChapter(s, ev, 0);
  if (p.id === 'rocket' && !lean(s)) { for (const [c, t] of [['toy', 5], ['gear', 5], ['crate', 5]]) place({ k: 'gift', c, t }); }
  return;
}

// Drag a part onto the recycler: frees space, returns a little.
export function recycle(state, at) {
  const x = state.cells[at];
  if (!x || x.k !== 'item') return fail(state, 'not_item');
  const coins = refund(x);
  const s = clone(state); s.cells[at] = null; s.coins += coins; s.stats.recycled++;
  return ok(s, [{ type: 'recycled', at, c: x.c, t: x.t, coins }]);
}

// The next useful move, said plainly (v0.13): a ready truck, parts for the site, a part
// for the Workbench, a merge or a press load toward something wanted, a tap, a refill
// (free when coins are short). Never null while a producer stands on the board.
export function wanted(s) {
  const w = [...s.orders.flatMap(o => o.needs), ...contract(s).filter(n => !n.done), ...ahead(s)];
  const bi = bench(s); if (bi >= 0) { const load = s.cells[bi].load; blueprint(s).needs.forEach((n, k) => { if (!load[k]) w.push(n); }); }
  return w;
}
export function nextAction(s) {
  // v0.14: building comes first; a sale is offered only when nothing for the plan is at hand
  if (nextProject(s) && (siteCells(s).length || siteStore(s).length || canPay(s) || freightCells(s).length)) return { k: 'build' };
  const bi = bench(s), bs = bi >= 0 ? s.cells.findIndex(x => benchSlot(s, x) >= 0) : -1; if (bs >= 0) return { k: 'bench', from: bs, at: bi };
  const bonus = (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0);
  const topOf = w => c => Math.max(0, ...w.filter(n => n.c === c).map(n => n.t), ...(PRESS_INPUTS.includes(c) ? w.filter(n => n.c === 'toy').map(n => n.t - bonus) : []));
  const plan = topOf(planWants(s)), all = topOf(wanted(s));
  // v0.25: only a merge whose result is still wanted (no endless pile of one part)
  const merge = top => { for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (canMerge(s.cells[i], s.cells[j]) && s.cells[i].t < top(s.cells[i].c) && needed(s, s.cells[i].c, s.cells[i].t + 1)) return { k: 'merge', pair: [i, j] }; return null; };
  const pi = press(s);
  const load = (w, top) => { if (pi >= 0 && w.some(n => n.c === 'toy')) for (const c of PRESS_INPUTS) if (!s.cells[pi].load[c]) { const i = v1(s) ? pressPick(s, pi, c, top(c)) : s.cells.findIndex(x => x?.k === 'item' && x.c === c && x.t <= top(c)); if (i >= 0) return { k: 'press', from: i, at: pi }; } return null; };
  const cj = s.dist?.jobs[s.dist.cur];
  if (v1(s) && cj?.k === 'craft' && !cj.ok) for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (canMerge(s.cells[i], s.cells[j]) && s.cells[i].t + 1 >= cj.t && s.cells[i].t < 6) return { k: 'merge', pair: [i, j] };
  if (cj?.k === 'chain' && !cj.ok) { const b = bestChain(s); if (b) return { k: 'merge', pair: b.pair }; }
  if (cj?.k === 'spill' && pourLack(s)) { const p = hintPair(s); if (p) return { k: 'merge', pair: p }; }
  const m1 = merge(plan); if (m1) return m1;
  const p1 = load(planWants(s), plan); if (p1) return p1;
  if (v1(s)) { const iv = investMove(s); if (iv) return iv; }
  // a gift crate on the floor: open it (it is often a part the plan can use)
  const gift = s.cells.findIndex(x => x?.k === 'gift'); if (gift >= 0) return { k: 'open', at: gift };
  // a sale is suggested only for spare parts: never for one the building or the robot still needs
  const spare = spareOrder(s, plan);
  if (spare) return { k: 'sell', slot: spare.slot };
  const m2 = merge(all); if (m2) return m2;
  const p2 = load(wanted(s), all); if (p2) return p2;
  const miss = i => (shortfall(s, GENS[s.cells[i].g], 3) ? 1 : 0); // v0.25: tap the producer whose parts are still missing first
  const gs = gens(s).sort((a, b) => miss(b) - miss(a) || plan(GENS[s.cells[b].g]) - plan(GENS[s.cells[a].g]) || all(GENS[s.cells[b].g]) - all(GENS[s.cells[a].g]));
  if (v1(s)) { const n = c => s.cells.filter(x => x?.k === 'item' && x.c === c).length, c = lackingChain(s) || GENS[s.cells[[...gs].sort((a, b) => n(GENS[s.cells[a].g]) - n(GENS[s.cells[b].g]))[0]]?.g], i = gs.find(i => GENS[s.cells[i].g] === c); if (i !== undefined && nearestEmpty(s, i) >= 0) return { k: 'make', at: i }; }
  const full = gs.find(i => s.cells[i].n > 0 || s.cells[i].h > 0); if (full !== undefined && nearestEmpty(s, full) >= 0) return { k: 'make', at: full };
  const dry = gs.find(i => !(s.cells[i].n > 0) && !(s.cells[i].h > 0)); if (dry !== undefined) return { k: rescue(s, dry) ? 'rescue' : 'refill', at: dry };
  const p = hintPair(s); return p ? { k: 'merge', pair: p } : null;
}
// 1.0: the line whose parts are missing most for the first unfinished need (metal or wood for a toy: whichever is shorter)
export function lackingChain(s) {
  const units = (c, t) => { let u = s.cells.reduce((n, x) => n + (x?.k === 'item' && x.c === c && x.t <= t ? value(x.t) : 0), 0); for (let k = 1; k <= t; k++) u += inStore(s, c, k) * value(k); return u; };
  const used = {};
  for (const n of [...planWants(s), ...s.orders.flatMap(o => o.needs)]) {
    if (onBoardCount(s, n.c, n.t) + inStore(s, n.c, n.t) > (used[n.c + n.t] || 0)) { used[n.c + n.t] = (used[n.c + n.t] || 0) + 1; continue; }
    const T = n.c === 'toy' ? n.t - pressBonus(s) : n.t, p = press(s);
    const lack = (n.c === 'toy' ? PRESS_INPUTS : [n.c]).map(c => [c, value(T) - units(c, T) - (n.c === 'toy' && p >= 0 && s.cells[p].load[c] ? value(Math.min(T, s.cells[p].load[c])) : 0)]).sort((a, b) => b[1] - a[1])[0];
    if (lack[1] > 0) return lack[0];
  }
  return null;
}
// 1.0: the part to press next: the biggest one whose toy is still useful, with a partner at hand (no pile of small toys)
function pressPick(s, pi, c, top) {
  const other = c === 'gear' ? 'crate' : 'gear', in2 = s.cells[pi].load[other];
  let best = -1;
  s.cells.forEach((x, i) => {
    if (x?.k !== 'item' || x.c !== c || x.t > top || (best >= 0 && x.t <= s.cells[best].t)) return;
    if (in2 ? false : !onBoardCount(s, other, x.t) && !inStore(s, other, x.t)) return;
    if (needed(s, 'toy', Math.min(in2 || 9, x.t) + pressBonus(s))) best = i;
  });
  return best;
}
// 1.0: a part a machine can learn from, when the building and the robot can spare it
export function investMove(s) {
  const keep = {}; for (const n of planWants(s)) keep[n.c + n.t] = (keep[n.c + n.t] || 0) + 1;
  for (const at of gens(s)) { const n = upgradeNeed(s, at); if (!n || s.built.length < 1 || onBoardCount(s, n.c, n.t) <= (keep[n.c + n.t] || 0)) continue; const from = s.cells.findIndex(x => fitsMachine(s, x, at) && !x.g); if (from >= 0) return { k: 'invest', from, at }; }
  return null;
}
// a truck that is ready to go with parts the building and the robot do not need
export function spareOrder(s, plan) {
  if (v1(s)) {
    // 1.0: any ready truck that does not take a part the building or the robot is waiting for
    if (truckJob(s)) return s.orders.find(o => ready(s, o)) || null;
    const keep = {}; for (const n of planWants(s)) keep[n.c + n.t] = (keep[n.c + n.t] || 0) + 1;
    return s.orders.find(o => { const f = orderFill(s, o); if (!f) return false; const use = {}; for (const n of o.needs) use[n.c + n.t] = (use[n.c + n.t] || 0) + 1; return Object.entries(use).every(([k, q]) => { const c = k.replace(/\d+$/, ''), t = +k.slice(c.length); return !keep[k] || onBoardCount(s, c, t) + inStore(s, c, t) - q >= keep[k]; }); }) || null;
  }
  if (!plan) { const bonus = (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0), w = planWants(s); plan = c => Math.max(0, ...w.filter(n => n.c === c).map(n => n.t), ...(PRESS_INPUTS.includes(c) ? w.filter(n => n.c === 'toy').map(n => n.t - bonus) : [])); }
  return s.orders.find(o => { const cs = orderCells(s, o); return cs && cs.every(i => s.cells[i].t > plan(s.cells[i].c)); }) || null;
}
// what the plan is waiting for: the next building's parts and the robot on the Workbench
const onBoardCount = (s, c, t) => s.cells.filter(x => x?.k === 'item' && x.c === c && x.t === t).length;
export function planWants(s) {
  const w = [...contract(s).filter(n => !n.done), ...ahead(s)];
  const bi = bench(s); if (bi >= 0) { const load = s.cells[bi].load; blueprint(s).needs.forEach((n, k) => { if (!load[k]) w.push(n); }); }
  return w;
}
export function hintPair(s) {
  // prefer a merge that completes something an order wants
  const wanted = new Set(s.orders.flatMap(o => o.needs.map(n => n.c + n.t)));
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (canMerge(s.cells[i], s.cells[j]) && wanted.has(s.cells[i].c + (s.cells[i].t + 1))) return [i, j];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (canMerge(s.cells[i], s.cells[j])) return [i, j];
  return null;
}

export function validate(raw) {
  try {
    const s = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (s && s.v === 3) { // a v0.7 save keeps playing, with the Workbench if the Robot Line is up
      Object.assign(s, { v: 4, exp: 'assembly', robots: [], bp: 0, focus: null, choice: null });
      const at = nearestEmpty(s, 31); if (s.built?.includes('robot') && at >= 0 && Array.isArray(s.cells)) s.cells[at] = { k: 'bench', load: blueprint(s).needs.map(() => null) };
    }
    if (s && s.v === 4 && !s.firstBot) s.firstBot = 'late'; // a v0.8 save keeps its Robot Line Workbench
    // v0.13: buildings are contracts. A save mid-building keeps its frame (no parts delivered yet),
    // and an early-robot save past the Workshop gets its Workbench now.
    if (s && s.v === 4 && Array.isArray(s.cells) && Array.isArray(s.built)) {
      if (s.site && !(typeof s.site.id === 'string' && Array.isArray(s.site.done))) s.site = null;
      if (s.exp === 'assembly' && s.firstBot === 'early' && s.built.includes('toyshop') && !s.robots?.length && !s.cells.some(x => x?.k === 'bench')) { const at = nearestEmpty(s, 31); if (at >= 0) s.cells[at] = { k: 'bench', load: blueprint(s).needs.map(() => null) }; }
    }
    // v0.19.1: the board is always the full 7 x 9 again; a v0.19 preview save's locked cells become open floor
    if (s && Array.isArray(s.cells)) s.cells = s.cells.map(x => (x?.k === 'lock' ? null : x));
    if (s?.stats && s.stats.swapped === undefined) s.stats.swapped = 0;
    // v0.17: production lines, Storage, launch upgrades (an older save starts them empty)
    if (s && s.v === 4) {
      const L = s.lines && typeof s.lines === 'object' ? s.lines : {}, d = newLines();
      s.lines = Object.fromEntries(LINE_IDS.map(c => { const l = L[c] && typeof L[c] === 'object' ? L[c] : {}; return [c, { ...d[c], ...l, lv: Math.max(1, Math.min(5, l.lv | 0 || 1)), p: Number.isFinite(l.p) && l.p >= 0 ? l.p : 0, target: l.target === 'auto' ? 'auto' : Math.max(1, Math.min(MAX_TIER, l.target | 0 || d[c].target)) }]; }));
      s.store = Object.fromEntries(Object.entries(s.store && typeof s.store === 'object' ? s.store : {}).filter(([k, v]) => /^(gear|crate|power|toy)[1-7]$/.test(k) && Number.isInteger(v) && v > 0));
      s.perks = Object.fromEntries(Object.entries(s.perks && typeof s.perks === 'object' ? s.perks : {}).filter(([k, v]) => PERKS[k] && Number.isInteger(v) && v > 0));
      s.launches = Number.isInteger(s.launches) && s.launches > 0 ? s.launches : 0;
      if (Array.isArray(s.robots)) for (const r of s.robots) if (r && !(r.job === null || r.job === undefined || JOBS.includes(r.job))) r.job = null;
      if (s.choice === 'perk' && s.cx === 'r') s.choice = null;
      if (s.choice === 'perk' && !s.built?.includes('rocket') && !(s.site?.id === 'rocket' && s.site.stage > 0)) s.choice = null;
      // v0.25: lines nobody ever set by hand move to Auto; a Rocket Tower begun before v0.25 keeps its contract
      for (const c of LINE_IDS) if (s.lines[c].base === undefined && s.lines[c].target === OLD_DEFAULT[c]) s.lines[c].target = 'auto';
      if (s.site?.id === 'rocket' && !s.site.legacy && s.site.stage === undefined && s.site.done.length === LEGACY_ROCKET.length) s.site.legacy = 1;
      if (s.site?.id === 'rocket' && s.site.stage !== undefined) s.site.stage = Math.max(0, Math.min(2, s.site.stage | 0));
    }
    // v0.15: tutorial progress is part of the save; an older save gets it (marked for migration)
    if (s && typeof s === 'object') {
      const t = s.tut && typeof s.tut === 'object' ? s.tut : { mig: 1 }, obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
      s.tut = { ...newTut(), ...t, done: obj(t.done), shown: obj(t.shown), met: obj(t.met), told: Array.isArray(t.told) ? t.told.filter(k => typeof k === 'string') : [], off: !!t.off, intro: t.intro ? 1 : 0 };
      if (!t.mig) delete s.tut.mig;
    }
    // v0.10: producers work in batches. Older saves keep their coins and machine
    // levels, every hopper starts full, and any supplier tab is forgiven.
    if (s && s.v === 4 && Array.isArray(s.cells)) { s.debt = 0; s.spawnMode = 'pair'; for (const x of s.cells) if (x?.k === 'gen') { delete x.spent; x.lv = Math.max(1, Math.min(4, x.lv || 1)); if (!Number.isInteger(x.n) || x.n < 0 || x.n > HOPPER[x.lv]) x.n = HOPPER[x.lv]; if (x.h !== undefined && !(Number.isInteger(x.h) && x.h > 0 && x.h < 4)) delete x.h; } else if (x?.k === 'item') delete x.v; else if (x?.k === 'mach') delete x.v; }
    if (!s || s.v !== 4 || !EXPS.includes(s.exp) || !Array.isArray(s.robots) || typeof s.gold !== 'object' || !Array.isArray(s.cells) || s.cells.length !== N || !Array.isArray(s.orders) || !Array.isArray(s.built)) return null;
    const tierOk = x => CHAINS[x.c] && Number.isInteger(x.t) && x.t >= 1 && x.t <= MAX_TIER;
    for (const x of s.cells) {
      if (x === null) continue;
      if (x.k === 'gen') { if (!GENS[x.g]) return null; }
      else if (x.k === 'mach') { if (x.m !== 'press' || !x.load) return null; }
      else if (x.k === 'bench') { if (!Array.isArray(x.load)) return null; }
      else if (x.k === 'tool') { if (!TOOLS[x.tool]) return null; }
      else if (x.k === 'case') { if (!en(s, 'c')) return null; }
      else if (x.k === 'lot') { if (!onLot(s)) return null; }
      else if (!((x.k === 'item' || x.k === 'box' || x.k === 'gift') && tierOk(x))) return null;
    }
    if (!s.built.every(id => PROJECTS.some(p => p.id === id))) return null;
    if (!Number.isFinite(s.coins) || !Number.isFinite(s.xp) || !Number.isInteger(s.level)) return null;
    if (s.cx && !CX.includes(s.cx)) delete s.cx;
    if (s.en !== undefined && !(typeof s.en === 'string' && /^[abc]{1,3}$/.test(s.en))) delete s.en;
    if (s.en) { const all = BLUEPRINTS.map(b => b.id), q = Array.isArray(s.botQ) ? s.botQ.filter((id, i, a) => all.includes(id) && a.indexOf(id) === i) : []; s.botQ = [...q, ...all.filter(id => !q.includes(id))]; }
    if (v1(s)) tidyV1(s);
    ensureLot(s);
    return s;
  } catch { return null; }
}

// Combo tip: quick merges in a row pay a small bonus (capped).
export function tip(state, n) {
  const k = Math.max(0, Math.min(3, Math.floor(n)));
  if (!k) return fail(state, 'none');
  const s = clone(state); s.coins += k;
  return ok(s, [{ type: 'tip', coins: k }]);
}

// ---------------------------------------------------------------- experiment A: assembly
// The Workbench (from the Robot Line) holds one blueprint at a time. Drop the
// parts it asks for onto it; when every slot is full a robot is assembled. It
// joins the island, pays out, and adds a perk that takes a chore off your hands.
// Golden parts: they fit a slot of their line up to two levels early, and any
// golden part makes the robot golden. After the six robots, golden editions follow.
export const BLUEPRINTS = [
  // each robot takes a job in the factory (role) and does it on the board, where you can see it
  { id: 'pup', name: 'Clockwork Pup', role: 'Runner', needs: [['gear', 3], ['toy', 2]], perk: 'After every sale, winds a machine: a free pair of what the trucks want' },
  { id: 'sorter', name: 'Sorter Bot', role: 'Sorter', needs: [['gear', 5], ['crate', 5], ['power', 4]], perk: 'Merges stray parts, up to level 3' },
  { id: 'crane', name: 'Crane Bot', role: 'Loader', needs: [['crate', 6], ['power', 5], ['toy', 4]], perk: 'Loads leftover parts into the Toy Press' },
  { id: 'courier', name: 'Courier Bot', role: 'Driver', needs: [['toy', 5], ['gear', 6], ['power', 5]], perk: 'Every order pays 25% more' },
  { id: 'lucky', name: 'Lucky Bot', role: 'Polisher', needs: [['gear', 6], ['crate', 6], ['power', 6], ['toy', 5]], perk: 'Golden parts turn up twice as often' },
  { id: 'titan', name: 'Titan Mech', role: 'Foreman', needs: [['gear', 6], ['crate', 6], ['power', 6], ['toy', 6]], perk: 'Special orders come more often' }
];
// 1.1: the first robot is asleep on the bench and wants one gear; the others keep the old pace
const EN_NEEDS = [[['gear', 3]], [['gear', 4], ['toy', 3]], [['gear', 5], ['crate', 5], ['power', 4]], [['crate', 6], ['power', 5], ['toy', 4]], [['toy', 5], ['gear', 6], ['power', 5]], [['gear', 6], ['crate', 6], ['power', 6], ['toy', 6]]];
// 1.0: what each robot is good at, besides its line
export const V1_PERK = {
  pup: 'After every sale it fetches a free pair', sorter: 'Merges stray parts on the bench, up to level 3', crane: 'Carts run twice as often',
  courier: 'Every truck pays 25% more', lucky: 'Golden parts turn up twice as often', titan: 'Does the work of two robots'
};
export const botPerk = (s, id) => (en(s, 'a') ? crewDoes(s, s.robots.find(r => r.id === id) || { id }) : v1(s) ? V1_PERK[id] : BLUEPRINTS.find(b => b.id === id)?.perk);
export function blueprint(s) {
  const n = BLUEPRINTS.length, b = BLUEPRINTS[s.bp % n], gold = s.bp >= n;
  if (s.en) { // the robots are the player's order; the parts are the step's
    const i = Math.min(s.bp, n - 1), id = s.botQ?.[i] || b.id, me = BLUEPRINTS.find(x => x.id === id), needs = en(s, 'b') && !s.q1 ? EN_NEEDS[i] : BLUEPRINTS[i].needs;
    return { ...me, perk: en(s, 'a') ? CREW[id].does : V1_PERK[id], needs: asleep(s) ? [{ c: 'gear', t: 3 }] : needs.map(n => raise(s, n)).map(([c, t]) => ({ c, t })), gold: false };
  }
  if (v1(s)) return { ...b, perk: V1_PERK[b.id], needs: b.needs.map(n => raise(s, n)).map(([c, t]) => ({ c, t })), gold: false };
  return { ...b, needs: b.needs.map(([c, t]) => ({ c, t })), gold };
}
// does part x fit need n? exact level, or golden and up to two levels early
export const fits = (x, n, goldReq = false) => x?.k === 'item' && x.c === n.c && ((x.t === n.t && (!goldReq || x.g)) || (!!x.g && x.t < n.t && x.t >= n.t - 2));
export function benchSlot(s, x) {
  const bi = bench(s); if (bi < 0) return -1;
  const bp = blueprint(s), load = s.cells[bi].load;
  let best = -1;
  bp.needs.forEach((n, k) => { if (load[k] || best >= 0 && !(bp.gold && k === 0)) return; if (fits(x, n, bp.gold && k === 0)) best = k; });
  return best;
}
export function assemble(state, from, at) {
  const x = state.cells[from];
  if (x?.k !== 'item' || state.cells[at]?.k !== 'bench') return fail(state, 'not_item');
  const k = benchSlot(state, x); if (k < 0) return fail(state, 'wrong_bench');
  const s = clone(state), ev = [], b = s.cells[at];
  b.load[k] = { t: x.t, g: x.g ? 1 : 0 }; s.cells[from] = null; s.stats.slotted++;
  ev.push({ type: 'slotted', from, at, k, c: x.c, t: x.t, g: !!x.g, n: b.load.filter(Boolean).length, of: b.load.length });
  if (b.load.every(Boolean)) benchDone(s, ev, at);
  return ok(s, ev);
}
function benchDone(s, ev, at) {
  const bp = blueprint(s), b = s.cells[at];
  {
    const golden = b.load.some(l => l.g);
    const units = bp.needs.reduce((n, q) => n + value(q.t), 0);
    const coins = Math.round(units * (golden ? 1.5 : 1));
    s.coins += coins; s.stats.assembled++;
    const had = s.robots.find(r => r.id === bp.id);
    if (had) had.g = had.g || (golden ? 1 : 0); else s.robots.push({ id: bp.id, g: golden ? 1 : 0, job: s.built.includes('robot') ? freeLine(s) : null, ...(v1(s) ? { lv: golden ? 2 : 1 } : {}) });
    ev.push({ type: 'assembled', id: bp.id, name: bp.name, role: bp.role, perk: bp.perk, g: golden, at, coins, first: !had, edition: bp.gold });
    s.bp++;
    if (b.z) { // the first robot is awake: its bed is gone, the factory begins
      s.cells[at] = null; ev[ev.length - 1].wake = 1; s.orders = [mkOrder(s, 'truck', [['gear', 2]], 12, 3)]; ev.push({ type: 'awake', at }); gainXp(s, ev, 3); return;
    }
    if (v1(s) && s.bp >= BLUEPRINTS.length) { s.cells[at] = null; ev.push({ type: 'benchLeft', at }); gainXp(s, ev, Math.round(units * 0.8) + 6); return; }
    // golden editions skip robots that are already golden
    while (s.bp >= BLUEPRINTS.length && s.bp < BLUEPRINTS.length * 2 && s.robots.find(r => r.id === BLUEPRINTS[s.bp % BLUEPRINTS.length].id)?.g) s.bp++;
    b.load = blueprint(s).needs.map(() => null);
    refreshOrders(s, ev);
    gainXp(s, ev, Math.round(units * 0.8) + 6);
    const gi = lean(s) ? -1 : nearestEmpty(s, at); if (gi >= 0) { const c = pickChain(s), t = Math.min(5, 2 + Math.floor(s.bp / 2)); s.cells[gi] = { k: 'gift', c, t }; ev.push({ type: 'gift', at: gi, c, t, why: 'robot' }); }
  }
}

// ---------------------------------------------------------------- experiment B: interactive tools
export const TOOLS = { wrench: 'Wild Wrench: drop it on any part to raise it one level', capsule: 'Surprise Capsule: tap it, three parts pop out' };
export function wrench(state, from, to) {
  const w = state.cells[from], x = state.cells[to];
  if (w?.tool !== 'wrench' || x?.k !== 'item') return fail(state, 'not_item');
  if (x.t >= MAX_TIER) return fail(state, 'max');
  const s = clone(state), ev = [], t = x.t + 1, g = !!x.g;
  s.cells[from] = null; s.cells[to] = I(x.c, t, g); s.stats.merges++; s.stats.wrenched = (s.stats.wrenched || 0) + 1;
  ev.push({ type: 'wrenched', from, to, c: x.c, t, g });
  see(s, ev, x.c, t, to, g); openAround(s, ev, to);
  return ok(s, ev);
}
export function useTool(state, at) {
  const x = state.cells[at];
  if (x?.k !== 'tool' || x.tool !== 'capsule') return fail(state, 'not_tool');
  const s = clone(state), ev = [{ type: 'capsule', at }]; s.cells[at] = null; s.stats.capsules = (s.stats.capsules || 0) + 1;
  for (let k = 0; k < 3; k++) {
    const to = nearestEmpty(s, at); if (to < 0) break;
    const ps = parts(s), c = ps[Math.floor(rand(s) * ps.length)], r = rand(s), t = r < 0.15 ? 3 : r < 0.55 ? 2 : 1, g = rollGold(s, 'gift');
    s.cells[to] = I(c, t, g); ev.push({ type: 'bonusPart', from: at, to, c, t, g }); see(s, ev, c, t, to, g);
  }
  return ok(s, ev);
}

// ---------------------------------------------------------------- experiment C: factory focus
export const FOCUS = {
  toys: { name: 'Toy Line', does: 'The press makes toys one level higher, toy orders pay 30% more' },
  parts: { name: 'Parts Line', does: 'Producers upgrade and never make level 1 parts' }
};
export function choose(state, pick) {
  if (state.choice !== 'machine' || !FOCUS[pick]) return fail(state, 'no_choice');
  const s = clone(state), ev = [{ type: 'chosen', pick }];
  s.focus = pick; s.choice = null;
  if (pick === 'parts') s.cells.forEach((x, i) => { if (x?.k === 'gen') { x.lv = 3; ev.push({ type: 'upgraded', at: i }); } });
  refreshOrders(s, ev);
  return ok(s, ev);
}

// ---------------------------------------------------------------- v0.17 production lines
// The factory's second half. Robots built at the Workbench are workers: each one can be
// assigned to a production line (metal, wood, power, toys) or to dispatch. A staffed line
// makes parts of the level the player sets and puts them in Storage, not on the board,
// so automation takes repetitive work away without cluttering the floor. Storage feeds
// the building site, the Workbench and the trucks directly; any part can be taken out to
// the board for the finishing merges, which stay the player's job.
//
// Four stages, each a different way to play:
//   Manual Workshop        (start)         every part by hand
//   Semi-Automated Factory (Robot Line)    robots run lines up to level 3; you set the levels
//   Smart Factory          (Machine Shop)  lines on Auto follow the plan; a robot can dispatch trucks
//   Industrial Expansion   (Rocket Tower)  launch contracts, each paying a factory upgrade you choose
// Lines run on real time, also while the game is closed (up to AWAY_MAX), until Storage is
// full: a reason to come back, never a reason to wait.
export const STAGES = [
  { id: 'manual', name: 'Manual Workshop', from: null, does: 'You make, merge and press every part by hand' },
  { id: 'semi', name: 'Semi-Automated Factory', from: 'robot', does: 'Robots make what your plan needs. Carts bring it to the site' },
  { id: 'smart', name: 'Smart Factory', from: 'machine', does: 'Machines learn a trade. Robots can ship trucks' },
  { id: 'industrial', name: 'Industrial Expansion', from: 'rocket', does: 'Rocket launches, each one a factory upgrade you choose' }
];
export const stageOf = s => (s.built.includes('rocket') ? 3 : s.built.includes('machine') ? 2 : s.built.includes('robot') ? 1 : 0);
export const LINES = { gear: 'Metal line', crate: 'Wood line', power: 'Power line', toy: 'Toy line' };
export const LINE_IDS = ['gear', 'crate', 'power', 'toy'];
export const JOBS = [...LINE_IDS, 'ship'];
export const JOB_NAME = { ...LINES, ship: 'Dispatch' };
export const UNIT_SEC = 8;                       // one robot makes one starter part's worth every 8 seconds
export const LINE_SPEED = [0, 1, 1.5, 2, 2.6, 3.2]; // by line level
export const LINE_COST = [0, 0, 90, 240, 520, 1000]; // coins to reach each line level
export const SHIP_SEC = 15;                      // a dispatcher ships a truck from Storage every 15 seconds
export const AWAY_MAX = 4 * 3600;                // lines work up to four hours while the game is closed
// v0.25: lines start on Auto (they make what the plan and the trucks need); a level can still be locked by hand
export const newLines = () => ({ gear: { target: 'auto', lv: 1, p: 0 }, crate: { target: 'auto', lv: 1, p: 0 }, power: { target: 'auto', lv: 1, p: 0 }, toy: { target: 'auto', lv: 1, p: 0 } });
const OLD_DEFAULT = { gear: 2, crate: 2, power: 2, toy: 3 };
export const lineMaxLv = s => (s.built.includes('rocket') ? 5 : s.built.includes('warehouse') ? 4 : s.built.includes('machine') ? 3 : 2);
export const targetMax = s => (v1(s) ? Math.min(6, tMax(s) + (upLv(s, 'robot') >= 2 ? 1 : 0)) : tMax(s));
const tMax = s => (s.built.includes('rocket') ? 6 : s.built.includes('warehouse') ? 5 : s.built.includes('machine') ? 4 : 3);
export const storeCap = s => (s.built.includes('warehouse') ? 10 : 6) + 3 * (s.perks?.store || 0) + (v1(s) && upLv(s, 'warehouse') >= 2 ? 6 : 0); // parts per line
export const autoOpen = s => s.built.includes('robot');
export function jobOpen(s, j) {
  if (!s.built.includes('robot')) return false;
  if (j === 'ship') return s.built.includes('machine');
  if (j === 'toy') return press(s) >= 0;
  return s.cells.some(x => x?.k === 'gen' && GENS[x.g] === j);
}
export const workers = (s, j) => (s.robots || []).filter(r => r.job === j);
const weight = r => (r.lv ? ROBOT_POWER[r.lv] * (r.id === 'titan' ? 2 : 1) : r.g ? 1.5 : 1);
// 1.0: how much faster the buildings and landmarks make every robot
export const robotBoost = s => 1 + 0.2 * (s.perks?.speed || 0) + (v1(s) ? [0, 0, 0.25, specOf(s, 'machine') === 'a' ? 0.75 : 0.25][upLv(s, 'machine')] + (specOf(s, 'power') === 'b' ? 0.5 : 0) + (specOf(s, 'robot') === 'a' ? 0.25 : 0) + (hasMark(s, 'turbine') ? 0.25 : 0) + 0.05 * (s.dist?.seasons || 0) : 0);
export const awayMax = s => AWAY_MAX + 3600 * (v1(s) ? (specOf(s, 'robot') === 'a' ? 4 : 0) + (hasMark(s, 'clock') ? 4 : 0) : 0);
// starter parts per second a line makes
export function lineRate(s, c) {
  const w = workers(s, c).reduce((n, r) => n + weight(r), 0); if (!w || !jobOpen(s, c)) return 0;
  return w * (v1(s) ? 1 : LINE_SPEED[s.lines?.[c]?.lv || 1]) * robotBoost(s) / UNIT_SEC;
}
export const storeCount = (s, c) => Object.entries(s.store || {}).reduce((n, [k, v]) => n + (k.replace(/\d+$/, '') === c ? v : 0), 0);
export const inStore = (s, c, t) => s.store?.[c + t] || 0;
const storeAdd = (s, c, t, n = 1) => { s.store[c + t] = (s.store[c + t] || 0) + n; if (s.store[c + t] <= 0) delete s.store[c + t]; };
// the level a line makes now: the player's setting, or on Auto what is still missing.
// v0.25 (P1): Auto counts the whole job. A need above the line's limit is made of 2^(n.t-t) parts of the
// biggest level the line can make (the player merges the rest); parts already on the board or in Storage,
// big or small, count toward it. Priority: the building site, the Workbench robot, then trucks that pay in
// parts or are special. Nothing needed: the line rests (Storage never fills with spares).
export const pressBonus = s => (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0);
export function lineDemand(s) {
  const bi = bench(s), bp = bi >= 0 ? blueprint(s) : null;
  const site = contract(s).filter(n => !n.done), wb = bp ? bp.needs.filter((n, k) => !s.cells[bi].load[k] && !(bp.gold && k === 0)) : [];
  // trucks that pay in parts or are special count for the robots; plain trucks are the player's own trade
  const ord = [...s.orders].sort((a, b) => (b.mat || b.special ? 1 : 0) - (a.mat || a.special ? 1 : 0)).filter(o => v1(s) || o.mat || o.special).flatMap(o => o.needs);
  return [...freightWants(s), ...site.map(n => ({ ...n, src: 'site' })), ...ahead(s).map(n => ({ ...n, src: 'ahead' })), ...wb.map(n => ({ ...n, src: 'bench' })), ...ord.map(n => ({ ...n, src: 'order' }))];
}
export function lineTarget(s, c) {
  const L = s.lines?.[c]; if (!L) return 0;
  const cap = targetMax(s);
  if (L.target !== 'auto') return Math.max(1, Math.min(cap, L.target | 0));
  return shortfall(s, c, cap, workers(s, 'toy').length > 0 && jobOpen(s, 'toy'));
}
// is one more part of chain c at level t still useful (a need at level t or above not yet covered)?
export function needed(s, c, t) {
  const b = pressBonus(s), pool = {};
  for (const x of s.cells) if (x?.k === 'item' && x.c === c) pool[x.t] = (pool[x.t] || 0) + 1;
  for (let k = 1; k <= MAX_TIER; k++) pool[k] = (pool[k] || 0) + inStore(s, c, k);
  for (const n of lineDemand(s)) {
    const T = n.c === c ? n.t : c !== 'toy' && n.c === 'toy' && PRESS_INPUTS.includes(c) ? n.t - b : 0;
    if (T < t) continue;
    let left = 2 ** (T - t);
    for (let k = T; k >= t && left > 0; k--) { const each = 2 ** (k - t), use = Math.min(pool[k] || 0, Math.ceil(left / each)); pool[k] -= use; left -= use * each; }
    if (left > 0) return true;
  }
  return false;
}
// the first level (up to cap) of chain c still missing for the plan and the trucks, or 0. Board and Storage
// parts, big or small, count toward each need in priority order (also used to pick the producer to tap).
export function shortfall(s, c, cap = MAX_TIER, toyLine = false) {
  const b = pressBonus(s);
  const pool = {};
  for (const x of s.cells) if (x?.k === 'item' && x.c === c) pool[x.t] = (pool[x.t] || 0) + 1;
  for (let t = 1; t <= MAX_TIER; t++) pool[t] = (pool[t] || 0) + inStore(s, c, t);
  for (const n of lineDemand(s)) {
    // the level this chain works toward for this need (metal and wood also go into toys;
    // a staffed Toy line presses toys up to its limit: metal and wood then feed that level, twice per level above)
    let T = 0, mult = 1;
    if (n.c === c) T = n.t;
    else if (c !== 'toy' && n.c === 'toy' && PRESS_INPUTS.includes(c)) { const tl = toyLine && n.t > cap ? cap : n.t; T = tl - b; mult = 2 ** (n.t - tl); }
    if (T < 1 || (n.src === 'order' && T > (c === 'toy' ? TOY_MAX : ORDER_MAX))) continue;
    const t = Math.min(cap, T);
    let left = 2 ** (T - t) * mult; // parts of level t the need is worth
    for (let k = T; k >= t && left > 0; k--) { const each = 2 ** (k - t), use = Math.min(pool[k] || 0, Math.ceil(left / each)); pool[k] -= use; left -= use * each; }
    if (left > 0) return t;
  }
  return 0;
}
// what one part of a line costs in starter parts of work (a toy: the work of assembling it)
const lineCost = (s, c, t) => (c === 'toy' ? value(Math.max(1, t - ((s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0)))) : value(t));
// Real time passes: lines make parts into Storage (or, in the comparison build, onto the
// board), dispatchers ship trucks that Storage can fill. away: the game was closed.
export function tick(state, sec, away = false) {
  if (!state.lines || !state.built.includes('robot') || !(sec > 0)) return fail(state, 'idle');
  const s = clone(state), ev = [], made = {}; sec = Math.min(sec, awayMax(s));
  s.stats.lineSec = (s.stats.lineSec || 0) + sec;
  const b = (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0);
  for (const c of LINE_IDS) {
    const L = s.lines[c], r = lineRate(s, c); L.wait = null;
    if (!r) { L.p = 0; continue; }
    L.p += r * sec;
    for (let guard = 0; guard < 400; guard++) {
      const t = lineTarget(s, c); if (!t) { L.wait = 'idle'; L.p = Math.min(L.p, 2); break; }
      const cost = lineCost(s, c, t);
      const board = s.lineOut === 'board';
      if (v1(s) && storeCount(s, c) >= storeCap(s)) clearShelf(s, ev, c, t);
      if (board ? nearestEmpty(s, 31) < 0 : storeCount(s, c) >= storeCap(s)) { L.wait = 'full'; L.p = Math.min(L.p, cost); break; }
      if (c === 'toy') { const it = t - b; if (it < 1 || !PRESS_INPUTS.every(ic => inStore(s, ic, it))) { L.wait = it >= 1 ? 'inputs' : 'low'; L.p = Math.min(L.p, cost); break; } }
      if (L.p < cost) break;
      L.p -= cost;
      if (c === 'toy') for (const ic of PRESS_INPUTS) storeAdd(s, ic, t - b, -1);
      if (board) { const at = nearestEmpty(s, 31); s.cells[at] = I(c, t); ev.push({ type: 'spawned', from: -1, to: at, c, t, by: 'line' }); }
      else storeAdd(s, c, t);
      made[c + t] = (made[c + t] || 0) + 1;
      const units = value(t) * (c === 'toy' ? 2 : 1);
      s.stats.lineUnits = (s.stats.lineUnits || 0) + (c === 'toy' ? value(t - b) * 2 : units);
      for (const w of workers(s, c)) w.made = (w.made || 0) + units * weight(w) / workers(s, c).reduce((n, x) => n + weight(x), 0);
      see(s, ev, c, t, -1, false);
    }
  }
  haul(s, ev, sec);
  // dispatch: robots on the dock ship any truck Storage can fill on its own
  const ships = workers(s, 'ship').reduce((n, r) => n + weight(r), 0);
  if (ships && jobOpen(s, 'ship')) {
    s.dock = (s.dock || 0) + sec * ships * (s.perks?.rush ? 2 : 1) * (specOf(s, 'robot') === 'b' ? 2 : 1);
    for (let guard = 0; guard < 200 && s.dock >= SHIP_SEC; guard++) {
      const o = s.orders.find(x => !x.buyer && storeFill(s, x.needs, true)); if (!o) { s.dock = Math.min(s.dock, SHIP_SEC); break; }
      s.dock -= SHIP_SEC;
      const r = sell(s, ev, o, { cells: [], keys: storeFill(s, o.needs, true) });
      s.stats.shipped = (s.stats.shipped || 0) + 1; ev.push({ type: 'shipped', slot: o.slot, net: r });
    }
  }
  if (Object.keys(made).length) ev.push({ type: 'lineMade', made, away });
  return ok(s, ev);
}
// v0.25 (P1): the Robot Line's carts. Every HAUL_SEC: Storage parts the building site takes go to the site
// (never the one that would finish it: the finish is the player's tap), parts the Workbench takes go to it
// (not the last one either), and a pair that merges toward a site or Workbench part comes out onto the
// board for the player to merge (only with room to spare). Visible on the street as a cart run.
export const HAUL_SEC = 6;
export const HAUL_ROOM = 8; // empty cells the board keeps before a cart unloads a pair
function haul(s, ev, sec) {
  if (!s.built.includes('robot') || s.lineOut === 'board') return;
  s.haulT = (s.haulT || 0) + sec * (v1(s) && hasBot(s, 'crane') && !en(s, 'a') ? 2 : 1);
  if (s.haulT < HAUL_SEC) return;
  s.haulT = 0;
  const p = nextProject(s);
  if (p?.kind === 'freight') {
    const keys = Object.keys(s.store).filter(k => k.replace(/\d+$/, '') === p.job.c).sort((a, b) => b.localeCompare(a)), parts = [];
    for (const k of keys) while (inStore(s, p.job.c, +k.slice(p.job.c.length)) > 0 && parts.length < 4) { const t = +k.slice(p.job.c.length); storeAdd(s, p.job.c, t, -1); parts.push({ c: p.job.c, t, store: true }); }
    if (parts.length) { s.stats.hauled = (s.stats.hauled || 0) + parts.length; addFreight(s, parts); ev.push({ type: 'hauled', to: 'site', id: p.id, parts }); return; }
  } else if (p) {
    const con = contract(s), left = con.filter(n => !n.done).length;
    let from = siteStore(s);
    if (from.length >= left) from = from.slice(0, left - 1); // the last part waits for the player's Finish
    if (from.length) { s.stats.hauled = (s.stats.hauled || 0) + from.length; supplySite(s, ev, p, [], from, s, 'haul'); return; }
  }
  const bi = bench(s);
  if (bi >= 0) {
    const bp = blueprint(s), load = s.cells[bi].load, open = bp.needs.map((n, k) => (!load[k] && !(bp.gold && k === 0) ? k : -1)).filter(k => k >= 0);
    const k = open.find(k => inStore(s, bp.needs[k].c, bp.needs[k].t) > 0);
    if (k !== undefined && open.length > 1) {
      const n = bp.needs[k]; storeAdd(s, n.c, n.t, -1); s.cells[bi].load[k] = { t: n.t, g: 0 }; s.stats.slotted++; s.stats.hauled = (s.stats.hauled || 0) + 1;
      ev.push({ type: 'hauled', to: 'bench', at: bi, parts: [{ k, c: n.c, t: n.t, store: true }] });
      ev.push({ type: 'slotted', from: -1, at: bi, k, c: n.c, t: n.t, g: false, n: s.cells[bi].load.filter(Boolean).length, of: s.cells[bi].load.length, store: true, by: 'haul' });
      return;
    }
  }
  // a pair for the player's merge: the smallest level below a wanted site/Workbench part that Storage holds twice
  if (empties(s) < HAUL_ROOM) return;
  const wants = v1(s) ? [...planWants(s), ...s.orders.flatMap(o => o.needs)] : planWants(s), b = pressBonus(s);
  for (const n of wants) {
    const chains = n.c === 'toy' ? ['toy', ...PRESS_INPUTS] : [n.c];
    for (const c of chains) {
      const T = c === n.c ? n.t : n.t - b;
      // a press input at the toy's own level comes out alone (the player presses it); below that, pairs to merge
      for (let t = c === n.c ? T - 1 : T; t >= 1; t--) {
        const onBoard = s.cells.filter(x => x?.k === 'item' && x.c === c && x.t === t).length;
        const need = c !== n.c && t === T ? (onBoard ? 0 : 1) : onBoard ? 1 : 2;
        if (!need) continue;
        if (inStore(s, c, t) >= need && (c === n.c || t >= 1)) {
          const parts = [];
          for (let q = 0; q < need; q++) { const at = nearestEmpty(s, 31); if (at < 0) break; storeAdd(s, c, t, -1); s.cells[at] = I(c, t); parts.push({ c, t, at }); }
          if (parts.length) { s.stats.hauled = (s.stats.hauled || 0) + parts.length; ev.push({ type: 'hauled', to: 'board', parts }); return; }
        }
      }
    }
  }
}
// Which Storage parts would fill these needs (keys), skipping needs the board covers (have).
// all: every need must come from Storage. Returns null when Storage cannot cover the rest.
export function storeFill(s, needs, all = false, have = []) {
  const left = { ...(s.store || {}) }, keys = [];
  for (let k = 0; k < needs.length; k++) {
    if (!all && have[k] >= 0) continue;
    const n = needs[k], key = n.c + n.t;
    if (!(left[key] > 0)) return null;
    left[key]--; keys.push(key);
  }
  return keys;
}
// board cells and Storage parts that would fill an order together (board first), or null
export function orderFill(s, o) {
  const board = orderCells(s, o); if (board) return { cells: board, keys: [] };
  const used = new Set(), have = o.needs.map(n => { const i = s.cells.findIndex((x, j) => !used.has(j) && x?.k === 'item' && x.c === n.c && x.t === n.t); if (i >= 0) used.add(i); return i; });
  const keys = storeFill(s, o.needs, false, have); if (!keys) return null;
  return { cells: have.filter(i => i >= 0), keys };
}
export const ready = (s, o) => !!orderFill(s, o);
// the parts the site would take from Storage after the board: [need index, key]
export function siteStore(s) {
  const fromBoard = new Set(siteCells(s).map(([k]) => k)), left = { ...(s.store || {}) }, out = [];
  contract(s).forEach((n, k) => { if (n.done || fromBoard.has(k)) return; const key = n.c + n.t; if (left[key] > 0) { left[key]--; out.push([k, key]); } });
  return out;
}
export const siteReady = s => siteCells(s).length + siteStore(s).length + freightCells(s).length > 0 || canPay(s);
// the open line with the fewest workers (a new robot starts where it helps most)
export const freeLine = s => LINE_IDS.filter(j => jobOpen(s, j)).sort((a, b) => workers(s, a).length - workers(s, b).length)[0] || null;
// Assign a robot to a job (null: it only does its own perk).
export function setJob(state, id, job) {
  const r = state.robots?.find(x => x.id === id); if (!r) return fail(state, 'no_robot');
  if (job !== null && !(JOBS.includes(job) && jobOpen(state, job))) return fail(state, 'locked');
  const s = clone(state); s.robots.find(x => x.id === id).job = job; s.stats.assigned = (s.stats.assigned || 0) + 1;
  return ok(s, [{ type: 'assigned', id, job }]);
}
// Set the level a line makes ('auto' once the Machine Shop stands).
export function setTarget(state, c, t) {
  if (!state.lines?.[c]) return fail(state, 'no_line');
  if (t === 'auto' ? !autoOpen(state) : !(Number.isInteger(t) && t >= 1 && t <= targetMax(state))) return fail(state, 'locked');
  const s = clone(state), L = s.lines[c]; if (t !== 'auto') L.base = t; L.target = t; L.p = Math.min(L.p, lineCost(s, c, t === 'auto' ? lineTarget(s, c) : t));
  return ok(s, [{ type: 'target', c, t }]);
}
// Coins make a line faster.
export const lineUpCost = (s, c) => { const lv = s.lines?.[c]?.lv || 1; return lv < lineMaxLv(s) ? LINE_COST[lv + 1] : 0; };
export function upgradeLine(state, c) {
  const cost = lineUpCost(state, c); if (!cost) return fail(state, 'maxed');
  if (state.coins < cost) return fail(state, 'coins');
  const s = clone(state); s.coins -= cost; s.lines[c].lv++; s.stats.spent = (s.stats.spent || 0) + cost; s.stats.lineUps = (s.stats.lineUps || 0) + 1;
  return ok(s, [{ type: 'lineUp', c, lv: s.lines[c].lv, cost }]);
}
// Take a part out of Storage onto the board (for a merge, the press or a machine).
export function takeOut(state, key) {
  if (!(state.store?.[key] > 0)) return fail(state, 'empty');
  const to = nearestEmpty(state, 31); if (to < 0) return fail(state, 'full');
  const c = key.replace(/\d+$/, ''), t = +key.slice(c.length);
  const s = clone(state); storeAdd(s, c, t, -1); s.cells[to] = I(c, t); s.stats.takenOut = (s.stats.takenOut || 0) + 1;
  return ok(s, [{ type: 'takenOut', to, c, t }]);
}
// Put a spare board part away in Storage (not golden ones: Storage keeps plain parts).
export function stash(state, at) {
  const x = state.cells[at];
  if (x?.k !== 'item') return fail(state, 'not_item');
  if (!state.built.includes('robot')) return fail(state, 'locked');
  if (x.g) return fail(state, 'golden');
  if (storeCount(state, x.c) >= storeCap(state)) return fail(state, 'full');
  const s = clone(state); s.cells[at] = null; storeAdd(s, x.c, x.t); s.stats.stashed = (s.stats.stashed || 0) + 1;
  return ok(s, [{ type: 'stashed', at, c: x.c, t: x.t }]);
}
// Fill the Workbench from Storage: every slot Storage has the exact part for.
export function benchFromStore(state) {
  const at = bench(state); if (at < 0) return fail(state, 'no_bench');
  const bp = blueprint(state), load = state.cells[at].load, left = { ...(state.store || {}) }, put = [];
  bp.needs.forEach((n, k) => { if (load[k] || (bp.gold && k === 0)) return; const key = n.c + n.t; if (left[key] > 0) { left[key]--; put.push([k, n]); } });
  if (!put.length) return fail(state, 'parts');
  const s = clone(state), ev = [], b = s.cells[at];
  for (const [k, n] of put) { storeAdd(s, n.c, n.t, -1); b.load[k] = { t: n.t, g: 0 }; s.stats.slotted++; ev.push({ type: 'slotted', from: -1, at, k, c: n.c, t: n.t, g: false, n: b.load.filter(Boolean).length, of: b.load.length, store: true }); }
  if (b.load.every(Boolean)) benchDone(s, ev, at);
  return ok(s, ev);
}
export const benchStoreReady = s => { const at = bench(s); if (at < 0) return false; const bp = blueprint(s), load = s.cells[at].load; return bp.needs.some((n, k) => !load[k] && !(bp.gold && k === 0) && inStore(s, n.c, n.t) > 0); };

// ---------------------------------------------------------------- v0.17 rocket launches
// After the Rocket Tower the plan goes on: launch contracts for big parts, each one paying
// coins and a permanent factory upgrade the player picks. They grow slowly and never end.
export const PERKS = {
  speed: { name: 'Faster lines', does: 'Every line works 20% faster' },
  store: { name: 'Bigger storage', does: 'Storage holds 3 more parts per line' },
  pay: { name: 'Better prices', does: 'Trucks pay 15% more' },
  rush: { name: 'Express dock', does: 'Dispatch robots ship twice as fast' }
};
// v0.25 (P1): launches are merge projects. Robots can make level 6 at most; every launch also wants level 7
// parts (the player's merges, from pairs the carts bring out) and grows slowly. Modest pay: no coin flood.
export const launchReward = n => 80 + 30 * n;
const LAUNCH_CHAINS = ['toy', 'power', 'gear', 'crate'];
export function launchProject(s) {
  const n = (s.launches || 0) + 1, count = Math.min(8, 4 + Math.floor(n / 2)), sevens = Math.min(count, 1 + Math.floor(n / 2));
  const needs = Array.from({ length: count }, (_, k) => [LAUNCH_CHAINS[(k + n - 1) % 4], k < sevens ? 7 : 6]);
  return { id: 'launch' + n, n, name: `Rocket Launch ${n}`, icon: 'icon-rocket', needs, does: `${launchReward(n)} coins and a factory upgrade of your choice` };
}
// v0.25 (P1): the one speed-up worth buying now: a staffed line that is working on the current building
// or the Workbench robot, with an upgrade the player can afford. Shown on the street, never forced.
export const BOOST_KEEP = 40; // offered only with coins to spare for a refill afterwards
export function boostOffer(s) {
  if (v1(s)) return null;
  if (!s.built?.includes('robot') || !s.lines) return null;
  const plan = new Set(lineDemand(s).filter(n => n.src !== 'order').map(n => n.c));
  for (const c of LINE_IDS) {
    if (!workers(s, c).length || !jobOpen(s, c) || !lineTarget(s, c)) continue;
    const feeds = plan.has(c) || (PRESS_INPUTS.includes(c) && plan.has('toy'));
    const cost = lineUpCost(s, c);
    if (feeds && cost && s.coins >= cost + BOOST_KEEP) return { c, cost, lv: (s.lines[c].lv || 1) + 1 };
  }
  return null;
}
export const PERK_MAX = 5;
export const perkOffer = s => { const ids = Object.keys(PERKS).filter(k => (s.perks?.[k] || 0) < PERK_MAX), n = s.launches || 0; return ids.length <= 3 ? ids : [0, 1, 2].map(k => ids[(n + k) % ids.length]); };
export function pickPerk(state, id) {
  if (state.choice !== 'perk' || !perkOffer(state).includes(id)) return fail(state, 'no_choice');
  if (!perkOffer(state).length) { const s = clone(state); s.choice = null; return ok(s, []); }
  const s = clone(state); s.perks = { ...(s.perks || {}) }; s.perks[id] = (s.perks[id] || 0) + 1; s.choice = null;
  return ok(s, [{ type: 'perk', id }]);
}

// ---------------------------------------------------------------- 1.0: coins upgrade
// Buildings: level 2 for coins, level 3 for coins and a choice (a or b), which can be changed later.
export const buildingCost = (s, id) => { const lv = upLv(s, id); return v1(s) && lv > 0 && lv < 3 ? UPGRADES[id].cost[lv - 1] : 0; };
export function upgradeBuilding(state, id, pick = null) {
  const cost = buildingCost(state, id), lv = upLv(state, id); if (!cost) return fail(state, lv ? 'maxed' : 'locked');
  if (lv === 2 && !UPGRADES[id][pick]?.does) return fail(state, 'choose');
  if (state.coins < cost) return fail(state, 'coins');
  const s = clone(state), ev = [{ type: 'raised', id, lv: lv + 1, pick: lv === 2 ? pick : null, cost }];
  s.coins -= cost; s.stats.spent = (s.stats.spent || 0) + cost; s.up[id] = lv + 1; if (lv === 2) s.spec[id] = pick;
  refreshOrders(s, ev); gainXp(s, ev, 10 * lv);
  return ok(s, ev);
}
export function changeSpec(state, id) {
  if (!specOf(state, id) || !v1(state)) return fail(state, 'locked');
  if (state.coins < RESPEC) return fail(state, 'coins');
  const s = clone(state), pick = specOf(s, id) === 'a' ? 'b' : 'a', ev = [{ type: 'raised', id, lv: 3, pick, cost: RESPEC, change: true }];
  s.coins -= RESPEC; s.stats.spent = (s.stats.spent || 0) + RESPEC; s.spec[id] = pick; refreshOrders(s, ev);
  return ok(s, ev);
}
export const robotCost = (s, id) => { const r = s.robots.find(x => x.id === id), lv = r?.lv || 1; return v1(s) && r && lv < ROBOT_MAX_LV ? ROBOT_COST[lv + 1] : 0; };
export function upgradeRobot(state, id) {
  const cost = robotCost(state, id); if (!cost) return fail(state, 'maxed');
  if (state.coins < cost) return fail(state, 'coins');
  const s = clone(state), r = s.robots.find(x => x.id === id); s.coins -= cost; s.stats.spent = (s.stats.spent || 0) + cost;
  r.lv = (r.lv || 1) + 1; if (r.lv >= ROBOT_MAX_LV) r.g = 1;
  return ok(s, [{ type: 'tuned', id, lv: r.lv, cost }]);
}
// Everything coins can buy now, cheapest first: { kind, id, cost, lv }
export function upgradeList(s) {
  if (!v1(s)) return [];
  return [...s.built.map(id => ({ kind: 'building', id, cost: buildingCost(s, id), lv: upLv(s, id) + 1 })), ...(s.built.includes('robot') ? s.robots.map(r => ({ kind: 'robot', id: r.id, cost: robotCost(s, r.id), lv: (r.lv || 1) + 1 })) : [])].filter(u => u.cost > 0).sort((a, b) => a.cost - b.cost);
}
// the upgrade worth pointing at: the dearest one the player can pay for (nothing while a landmark is being saved for)
export function upgradeOffer(s) { const p = v1(s) && nextProject(s); if (p?.kind === 'landmark' && s.coins < p.coins * 1.2) return null; return upgradeList(s).filter(u => u.cost <= s.coins).pop() || null; }

// ---------------------------------------------------------------- 1.0: the district
// s.dist: { ch: chapter, jobs: [{ k, c?, to?, needs?, need, got, ok, site? }], cur, marks, seasons }
export const partUnits = (c, t) => value(t) * (c === 'toy' ? 2 : 1);
const LINE_WORD = { gear: 'metal', crate: 'wood', power: 'power', toy: 'toys' };
function makeJob(s, spec, ch) {
  const j = { ...spec, got: 0, ok: false }, k = Math.min(ch, 6);
  if (j.k === 'set') { j.needs = (k < 2 ? [2, 3, 4, 5] : [2, 3, 4, 5, 6]).map(t => [j.c, t]); }
  if (j.k === 'launch') j.needs = k < 3 ? [['toy', 6], ['power', 5], ['crate', 5]] : k < 5 ? [['toy', 6], ['power', 6], ['gear', 6], ['crate', 6]] : [['toy', 7], ['power', 6], ['gear', 7], ['crate', 6]];
  if (j.needs) { const lo = {}; j.needs = j.needs.map(n => raise(s, n)).map(([c, t]) => { const x = Math.max(t, (lo[c] || 0) + (j.k === 'set' ? 1 : 0)); lo[c] = x; return [c, Math.min(MAX_TIER, x)]; }); j.need = j.needs.length; }
  if (j.k === 'freight') j.need = 90 + 70 * k;
  if (j.k === 'trucks') j.need = 5 + Math.floor(k / 2);
  if (j.k === 'special') j.need = 3 + Math.floor(k / 5);
  if (j.k === 'craft') { j.t = k < 3 ? 4 : 5; j.need = 8; }
  if (j.k === 'robots') j.need = 200 + 100 * k;
  if (j.k === 'fix') { j.need = k < 2 ? 2 : 3; j.base = s.caseN || 0; s.caseN = j.base + j.need; }
  if (j.k === 'chain') j.need = 5 + Math.floor(k / 2);
  if (j.k === 'spill') j.need = 24 + 6 * Math.ceil(k / 2);
  return j;
}
function openChapter(s, ev, ch) {
  const E = en(s, 'c'); let specs = (E ? EN_CHAPTERS : CHAPTERS)[ch];
  if (!specs) {
    // seasons: three different kinds, never the same mix twice running
    const pool = (E ? EN_KINDS : JOB_KINDS).filter(k => k !== 'launch'), last = s.dist?.last || [], pick = [{ k: 'launch', to: PLACES[(ch - CHAPTERS.length) % PLACES.length] }];
    while (pick.length < 3) { const fresh = pool.filter(k => !pick.some(p => p.k === k) && !last.includes(k)), from = fresh.length ? fresh : pool.filter(k => !pick.some(p => p.k === k)), k = from[Math.floor(rand(s) * from.length)]; pick.push({ k, ...(k === 'set' || k === 'freight' ? { c: LINE_IDS[Math.floor(rand(s) * 4)] } : {}) }); }
    specs = pick;
  }
  s.dist = { ch, jobs: specs.map(x => makeJob(s, x, ch)), cur: 0, marks: s.dist?.marks || [], seasons: s.dist?.seasons || 0, last: specs.map(x => x.k), ...(E && ch >= CHAPTERS.length ? { twist: TWIST_IDS[(ch - CHAPTERS.length) % TWIST_IDS.length] } : {}) };
  s.site = null; ev.push({ type: 'chapter', ch });
}
export const jobReward = (s, ch = s.dist?.ch || 0) => Math.round((120 + 60 * Math.min(ch, 7)) * ([1, 1, 1.5, specOf(s, 'rocket') === 'a' ? 2 : 1.5][upLv(s, 'rocket')] || 1) * (hasMark(s, 'monument') ? 1.5 : 1));
export const jobName = j => ({ set: `${{ gear: 'Metal', crate: 'Wood', power: 'Power', toy: 'Toy' }[j.c]} Catalogue`, freight: `Freight Train: ${LINE_WORD[j.c]}`, trucks: 'Busy Day', special: 'Golden Clients', craft: 'Master Class', robots: 'Robot Shift', launch: `Launch to ${j.to}`, fix: 'Toy Hospital', chain: 'Domino Day', spill: 'Lost Container' })[j.k];
export const jobHow = j => ({ set: 'One part of every level', freight: `Any ${LINE_WORD[j.c]} counts, by weight`, trucks: `Fill ${j.need} trucks`, special: `Fill ${j.need} golden trucks`, craft: `Merge ${j.need} parts of level ${j.t} or higher yourself`, robots: `Your robots make ${j.need} parts' worth`, launch: 'Pack exactly this cargo', fix: `Repair ${j.need} broken toys`, chain: `Set off ${j.need} chain reactions`, spill: 'Make room, and it tips more parts out' })[j.k];
export const JOB_ICON = { set: 'icon-toyshop', freight: 'icon-warehouse', trucks: 'veh-truck', special: 'veh-van', craft: 'mach-bench', robots: 'icon-robot', launch: 'icon-rocket', fix: 'toy5', chain: 'gear3', spill: 'crate6' };
export const landmark = s => (v1(s) && s.dist ? LANDMARKS[s.dist.ch] || festival(s.dist.seasons + 1) : null);
// after the six landmarks every season ends with a Toy Fair: a big order of parts and coins for a small lasting gain
const FAIR = [['toy', 7], ['power', 7], ['gear', 7], ['crate', 7]];
export const festival = n => ({ id: 'fair', name: `Toy Fair ${n}`, coins: Math.min(24000, 6000 + 1500 * n), needs: [FAIR[n % 4], FAIR[(n + 1) % 4], ['toy', 6]], does: 'Robots work 5% faster and trucks pay 5% more, for good' });
function districtProject(s) {
  const d = s.dist; if (!d) return null;
  const j = d.jobs[d.cur];
  if (j && !j.ok) return { id: `d${d.ch}-${d.cur}`, dist: 1, kind: j.k, job: j, name: jobName(j), icon: JOB_ICON[j.k], needs: j.needs || [], does: jobHow(j) };
  const m = LANDMARKS[d.ch] || festival(d.seasons + 1);
  return { id: 'mark-' + m.id, dist: 1, kind: 'landmark', mark: m.id, name: m.name, icon: 'icon-mark-' + m.id, needs: m.needs, coins: m.coins, does: m.does };
}
// all the parts are in and the coins are there: the last tap raises the landmark
export const canPay = s => { if (!v1(s) || !s.dist) return false; const p = nextProject(s); return p?.kind === 'landmark' && s.coins >= p.coins && contract(s).every(n => n.done); };
function payLandmark(s, ev, p) {
  s.coins -= p.coins; s.stats.spent = (s.stats.spent || 0) + p.coins; if (p.mark === 'fair') { s.dist.seasons++; ev.push({ type: 'season', n: s.dist.seasons }); } else s.dist.marks.push(p.mark); s.site = null;
  ev.push({ type: 'landmark', id: p.mark, name: p.name, does: p.does }); gainXp(s, ev, 60);
  openChapter(s, ev, s.dist.ch + 1);
}
function jobDone(s, ev, k) {
  const d = s.dist, j = d.jobs[k]; if (j.ok) return;
  j.ok = true; j.got = j.need; const coins = jobReward(s); s.coins += coins; s.stats.earned = (s.stats.earned || 0) + coins; s.stats.jobs = (s.stats.jobs || 0) + 1;
  if (j.k === 'launch') s.launches = (s.launches || 0) + 1;
  ev.push({ type: 'jobDone', k, kind: j.k, name: jobName(j), coins, left: d.jobs.filter(x => !x.ok).length }); gainXp(s, ev, 30);
  if (k === d.cur) { s.site = null; const n = d.jobs.findIndex(x => !x.ok); d.cur = n; if (n >= 0) s.site = d.jobs[n].site || null; }
  delete j.site;
}
// Work on another open job of this chapter (what is already delivered stays delivered).
export function pickJob(state, k) {
  const d = state.dist; if (!v1(state) || !d?.jobs[k] || d.jobs[k].ok || d.cur === k) return fail(state, 'no_job');
  const s = clone(state); if (s.dist.jobs[s.dist.cur]) s.dist.jobs[s.dist.cur].site = s.site; s.site = s.dist.jobs[k].site || null; s.dist.cur = k;
  return ok(s, [{ type: 'jobPicked', k }]);
}
// progress of a job: parts delivered, or the count
export const jobGot = (s, k) => { const j = s.dist.jobs[k]; if (j.ok) return j.need; if (!j.needs) return Math.min(j.got, j.need); const site = k === s.dist.cur ? s.site : j.site; return site?.done?.filter(Boolean).length || 0; };
// parts of the train's line on the board that are worth loading
export function freightCells(s) { if (!v1(s) || !s.dist) return []; const p = nextProject(s); return p?.kind === 'freight' ? s.cells.map((x, i) => (x?.k === 'item' && x.c === p.job.c && x.t >= 3 && !x.g ? i : -1)).filter(i => i >= 0) : []; }
const addFreight = (s, parts) => { s.dist.jobs[s.dist.cur].got += parts.reduce((n, p) => n + partUnits(p.c, p.t), 0); };
export function loadFreight(state, cells) {
  const p = nextProject(state); if (p?.kind !== 'freight') return fail(state, 'no_job');
  const take = cells.filter(i => state.cells[i]?.k === 'item' && state.cells[i].c === p.job.c); if (!take.length) return fail(state, 'parts');
  const s = clone(state), parts = take.map((i, k) => ({ k, at: i, c: s.cells[i].c, t: s.cells[i].t, g: !!s.cells[i].g }));
  for (const i of take) s.cells[i] = null;
  addFreight(s, parts);
  return ok(s, [{ type: 'supplied', to: 'site', id: p.id, parts, freight: true }]);
}
const truckJob = s => { const j = s.dist?.jobs[s.dist.cur]; return !!j && !j.ok && (j.k === 'trucks' || j.k === 'special'); };
const jobLeft = j => Math.max(0, j.need - j.got);
function freightWants(s) {
  if (!v1(s) || !s.dist) return []; const j = s.dist.jobs[s.dist.cur]; if (!j || j.ok || j.k !== 'freight') return [];
  const t = targetMax(s); return Array.from({ length: Math.min(4, Math.ceil(jobLeft(j) / partUnits(j.c, t))) }, () => ({ c: j.c, t, src: 'freight' }));
}
// While the current job only counts something (trucks, merges, robot work) or is a train, the factory already works on what comes next.
function ahead(s) {
  if (!v1(s) || !s.dist) return [];
  const d = s.dist, j = d.jobs[d.cur]; if (!j || j.ok || j.needs) return [];
  if (j.k === 'freight') return [{ c: j.c, t: Math.min(5, targetMax(s)) }];
  // a hand-merging job: one more big part than there is, line by line
  if (j.k === 'craft') { const c = ['gear', 'crate', 'power'][j.got % 3]; return Array.from({ length: onBoardCount(s, c, j.t) + inStore(s, c, j.t) + 1 }, () => ({ c, t: j.t })); }
  // a truck job: the trucks are the plan (golden ones first)
  if (truckJob(s)) { const gold = j.k === 'special' ? s.orders.filter(o => o.special) : []; return (gold.length ? gold : s.orders).flatMap(o => o.needs.map(n => ({ ...n }))); }
  for (const x of d.jobs) if (!x.ok && x.needs) { const done = x.site?.done || []; const w = x.needs.filter((n, k) => !done[k]).map(([c, t]) => ({ c, t })); if (w.length) return w; }
  return landmark(s).needs.map(([c, t]) => ({ c, t }));
}
// a full shelf never stops a robot that is needed: the least useful spare goes to a passing buyer
function clearShelf(s, ev, c, want) {
  const ts = Object.keys(s.store).filter(k => k.replace(/\d+$/, '') === c).map(k => +k.slice(c.length)).sort((a, b) => a - b);
  const t = ts.find(t => t !== want && !lineDemand(s).some(n => n.c === c && n.t === t)); if (!t) return;
  storeAdd(s, c, t, -1); const coins = Math.max(1, Math.round(worth(c, t) / 2)); s.coins += coins; s.stats.earned = (s.stats.earned || 0) + coins; s.stats.surplus = (s.stats.surplus || 0) + 1;
  ev.push({ type: 'surplus', c, t, coins });
}
// after every action: the open jobs count what happened, milestones are checked
function grow(s, ev) {
  const d = s.dist;
  if (d) {
    const add = (k, n) => { for (const j of d.jobs) if (!j.ok && j.k === k) j.got += n; };
    for (const e of [...ev]) {
      if (e.type === 'delivered') { add('trucks', 1); if (e.order.special) add('special', 1); }
      if (e.type === 'merged' && !e.robot) for (const j of d.jobs) if (!j.ok && j.k === 'craft' && e.t >= j.t) j.got++;
      if (e.type === 'chain' && !e.robot) add('chain', 1);
      if (e.type === 'caseSolved') continue;
      if (e.type === 'lineMade') add('robots', Object.entries(e.made).reduce((n, [k, q]) => { const c = k.replace(/\d+$/, ''); return n + q * partUnits(c, +k.slice(c.length)); }, 0));
    }
    pour(s, ev); layRun(s, ev);
    d.jobs.forEach((j, k) => { if (s.dist === d && !j.ok && !j.needs && j.got >= j.need) jobDone(s, ev, k); });
  }
  checkMilestones(s, ev);
}
// the Lost Container: while the bench has room, six small parts tumble out
export const POUR_ROOM = 24; // free cells it needs (the goal bar counts them down)
export const pourLack = s => { const j = s.dist?.jobs[s.dist.cur]; return j && !j.ok && j.k === 'spill' ? Math.max(0, POUR_ROOM - empties(s)) : 0; };
function pour(s, ev) {
  const j = s.dist?.jobs[s.dist.cur]; if (!j || j.ok || j.k !== 'spill' || j.got >= j.need || empties(s) < POUR_ROOM) return;
  const list = [], c = LINE_IDS[Math.floor(rand(s) * 4)]; // mostly one line: something to chain with
  for (let q = 0; q < 6 && j.got < j.need; q++) { const at = nearestEmpty(s, 3 + Math.floor(rand(s) * 5) * COLS); if (at < 0) break; const cc = rand(s) < 0.7 ? c : LINE_IDS[Math.floor(rand(s) * 4)], t = 1 + Math.floor(rand(s) * 3), lo = Math.max(t, cc === 'toy' ? 2 : 1); s.cells[at] = I(cc, lo); j.got++; list.push({ at, c: cc, t: lo }); }
  if (list.length) ev.push({ type: 'spill', list, left: j.need - j.got });
}
// Domino Day: when no chain is on the bench a run is laid out: one line, each part a level up, and a loose twin to start it
export function bestChain(s, min = 2) { let b = null, m = min - 1; for (let i = 0; i < N; i++) if (s.cells[i]?.k === 'item') for (let j = 0; j < N; j++) if (i !== j && canMerge(s.cells[i], s.cells[j])) { const { n } = chainLen(s, i, j); if (n > m) { m = n; b = [i, j]; } } return b && { pair: b, n: m }; }
function layRun(s, ev) {
  const j = s.dist?.jobs[s.dist.cur]; if (!j || j.ok || j.k !== 'chain' || j.got >= j.need || empties(s) < 22 || bestChain(s)) return;
  const len = 3 + (j.got % 3 === 2 ? 1 : 0) + (s.dist.ch > 3 ? 1 : 0), off = Math.floor(rand(s) * 4), lone = (i, not) => around(i).every(k => not.has(k) || s.cells[k]?.k !== 'item');
  for (let q = 0; q < 24; q++) {
    const c = LINE_IDS[(off + q) % 4], lo = c === 'toy' ? minToy(s) : 1, path = []; let at = Math.floor(rand(s) * N);
    for (let n = 0; n < len && at >= 0; n++) { path.push(at); const o = around(at).filter(k => !s.cells[k] && !path.includes(k)); at = o.length ? o[Math.floor(rand(s) * o.length)] : -1; }
    if (path.length < len || s.cells[path[0]]) continue;
    const free = s.cells.map((x, i) => (!x && !path.includes(i) && !around(i).some(k => path.includes(k)) ? i : -1)).filter(i => i >= 0); if (!free.length) continue;
    const loose = free[Math.floor(rand(s) * free.length)], t = { ...s, cells: s.cells.slice() };
    path.forEach((i, n) => { t.cells[i] = I(c, lo + n); }); t.cells[loose] = I(c, lo);
    if (chainLen(t, loose, path[0]).n < Math.min(len, 7 - lo)) continue;
    const list = [...path, loose].map(i => ({ at: i, c, t: t.cells[i].t })); for (const x of list) { s.cells[x.at] = I(x.c, x.t); see(s, ev, x.c, x.t, x.at, false); }
    ev.push({ type: 'spill', list, run: 1 }); return;
  }
}
function checkMilestones(s, ev) {
  for (const m of MILESTONES) if (!s.miles[m.id] && m.at(s) >= m.of) { s.miles[m.id] = 1; s.coins += m.coins; s.stats.earned = (s.stats.earned || 0) + m.coins; ev.push({ type: 'milestone', id: m.id, name: m.name, does: m.does, coins: m.coins }); }
}
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
function tidyV1(s) {
  s.up = Object.fromEntries(Object.entries(obj(s.up)).filter(([k, v]) => UPGRADES[k] && Number.isInteger(v)).map(([k, v]) => [k, Math.max(1, Math.min(3, v))]));
  s.spec = Object.fromEntries(Object.entries(obj(s.spec)).filter(([k, v]) => UPGRADES[k] && (v === 'a' || v === 'b')));
  s.miles = obj(s.miles); s.choice = null; s.robot = false;
  for (const r of s.robots) r.lv = Math.max(1, Math.min(ROBOT_MAX_LV, r.lv | 0 || (r.g ? 3 : 1)));
  for (const c of LINE_IDS) { s.lines[c].target = 'auto'; s.lines[c].lv = 1; }
  for (const x of s.cells) { if (x?.k === 'box') { delete x.hp; if (x.m && !GENS[x.m]) delete x.m; } if (x?.k === 'gen') { x.n = HOPPER[x.lv || 1]; if (x.q !== undefined && !(Number.isInteger(x.q) && x.q >= 0)) delete x.q; } }
  const d = s.dist, good = d && Number.isInteger(d.ch) && d.ch >= 0 && Array.isArray(d.jobs) && d.jobs.length === 3 && Array.isArray(d.marks) && Number.isInteger(d.seasons) && d.jobs.every(j => j && ALL_KINDS.includes(j.k) && Number.isFinite(j.need) && Number.isFinite(j.got) && (!j.needs || j.needs.every(n => CHAINS[n[0]] && n[1] >= 1 && n[1] <= MAX_TIER)));
  if (s.built.includes('rocket')) { if (!good) { s.dist = null; openChapter(s, [], 0); } else if (!d.jobs[d.cur] || d.jobs[d.cur].ok) d.cur = d.jobs.findIndex(j => !j.ok); } else s.dist = null;
}
// A save from any earlier version becomes a 1.0 factory: nothing is lost, line speeds are paid back in coins.
export function toV1(s) {
  if (!s || v1(s)) return s;
  let back = 0; for (const c of LINE_IDS) for (let l = 2; l <= (s.lines?.[c]?.lv || 1); l++) back += LINE_COST[l];
  s.coins += back; s.cx = 'r';
  if (s.site && !PROJECTS.some(p => p.id === s.site.id)) s.site = null;
  if (s.built.includes('rocket')) { s.framed = false; s.site = null; }
  s.cells = s.cells.map(x => (x?.k === 'lot' ? null : x)); if (s.van === false && s.built.length) s.van = true;
  if (s.built.length && s.orders.length < slotsFor(s).length) for (const sl of slotsFor(s)) if (!s.orders.some(o => o.slot === sl)) s.orders.push(nextOrder(s, sl));
  tidyV1(s);
  if (s.robots.length >= BLUEPRINTS.length) { const b = bench(s); if (b >= 0) s.cells[b] = null; s.bp = Math.max(s.bp, BLUEPRINTS.length); } else s.bp = s.robots.length;
  const bi = bench(s); if (bi >= 0 && s.cells[bi].load.length !== blueprint(s).needs.length) s.cells[bi].load = blueprint(s).needs.map(() => null);
  checkMilestones(s, []); s.imported = back || 1;
  return s;
}

// A 1.0 factory plays on with the 1.1 rules: nothing is lost, the robot on the Workbench stays the one it was.
export function toEn(s, feats = EN_ALL) {
  if (!v1(s) || s.en === feats) return s;
  if (!s.en) { const have = s.robots.map(r => r.id); s.q1 = 1; s.botQ = [...have, ...BLUEPRINTS.map(b => b.id).filter(id => !have.includes(id))]; }
  s.en = feats; if (feats.includes('b')) s.tut.off = true;
  // counting jobs nobody has started yet become the new kinds (a started one keeps its progress)
  if (en(s, 'c') && s.dist) { const kinds = ['fix', 'spill', 'chain'].filter(k => !s.dist.jobs.some(j => j.k === k)); s.dist.jobs = s.dist.jobs.map(j => (!j.ok && !j.got && ['freight', 'robots'].includes(j.k) && kinds.length ? makeJob(s, { k: kinds.shift() }, s.dist.ch) : j)); }
  return s;
}
