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
export const COLS = 7, ROWS = 9, N = COLS * ROWS, MAX_TIER = 7;
export const VERSION = '0.16.0';
export const SAVE_KEY = 'pocket-foundry-v9';
export const OLD_SAVE_KEYS = ['pocket-foundry-v8', 'pocket-foundry-v7']; // older saves keep playing
// First-robot experiment: 'start' = the Workbench is on the board from the first
// second (the Pup's silhouette is the long goal), 'early' = it arrives with the
// Toy Workshop (building 1, v0.13), 'late' = with the Robot Line (building 3, v0.8).
export const FIRST_BOT = ['start', 'early', 'late'];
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
  { id: 'rocket', name: 'Rocket Tower', needs: [['toy', 7], ['power', 6]], does: 'Launch the Toy Rocket: the factory is complete' }
];
export const itemName = (c, t) => CHAINS[c].names[t - 1];
// Orders never ask for the top tiers (32+ starter parts of work) and never for more
// than one level above the best part of that line you have ever made.
export const ORDER_MAX = 5; // level 6+ parts are robot and collection goals, not truck orders
export const best = (s, c) => { let b = 0; for (let t = 1; t <= MAX_TIER; t++) if (s.seen[c + t]) b = t; return b; };
export const TOY_MAX = 5; // a level 6 toy is 32 parts of work: a robot goal, not a truck order
// the lowest toy the press can still make: perks that stop level 1 parts raise it
// (Precision producers make level 2 parts, so a press fed only by them starts at level 2)
const lowTier = (s, c) => { const g = s.cells.find(x => x?.k === 'gen' && GENS[x.g] === c); return g ? outTier(g) : 1; };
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
export const machineInfo = g => MACHINES[g?.g]?.[Math.max(1, Math.min(4, g?.lv || 1))] || MACHINES.toolbox[1];
export const MACHINE = MACHINES.toolbox; // older callers
export const HOPPER = [0, 3, 6, 6, 6];      // pairs per batch, by machine level
// A batch costs real money (about a fifth of what it sells for), and investing
// makes every coin go further: per level 1 part a batch costs 2.0 / 1.7 / 1.4 / 1.4.
export const REFILL_COST = [0, 12, 20, 34, 34];
export const UP_TIER = [0, 0, 2, 4, 5];      // the level of part a machine takes to reach each level
export const genMax = s => s.built.includes('machine') ? 4 : 3;
export const outTier = g => (g?.lv >= 3 ? (g.g === 'lumber' ? 3 : 2) : 1);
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
  if (c === 'toy') {
    const p = press(s); if (p < 0) return u;
    const b = (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0), ti = t - b; if (ti < 1) return u;
    const m = s.cells[p], load = ch => (m.load[ch] && m.load[ch] <= ti ? value(m.load[ch]) : 0);
    return u + Math.min(supply(s, 'gear', ti) + load('gear'), supply(s, 'crate', ti) + load('crate')) * 2 ** b;
  }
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
  if (orderCells(s, o)) return true;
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
export function createState({ spawnMode = 'pair', seed = 12345, exp = 'assembly', firstBot = 'early' } = {}) {
  const s = {
    v: 4, exp: EXPS.includes(exp) ? exp : 'assembly', firstBot: FIRST_BOT.includes(firstBot) ? firstBot : 'early', robots: [], bp: 0, focus: null, choice: null, cells: LAYOUT.flat().map(parse), coins: START_COINS, debt: 0, xp: 0, level: 1, seen: {}, gold: {}, built: [], framed: false, powered: false, robot: false,
    spawnMode: 'pair', orders: [], orderSeq: 0, seed,
    stats: { merges: 0, manual: 0, spawns: 0, taps: 0, delivered: 0, specials: 0, reveals: 0, recycled: 0, toys: 0, robot: 0, gifts: 0, toyOrders: 0, golds: 0, milestones: 0, assembled: 0, slotted: 0, tools: 0, fetched: 0, swapped: 0 }
  };
  for (const x of s.cells) if (x?.k === 'item') s.seen[x.c + x.t] = true;
  if (s.exp === 'assembly' && s.firstBot === 'start') s.cells[START_BENCH] = { k: 'bench', load: blueprint(s).needs.map(() => null) };
  // One scripted first order: a Bolt sells for 12. The first Bolt can also go into
  // the Toolbox (Big Hopper). The van arrives with the Sawmill and the Workshop frame.
  s.van = false;
  s.orders = [mkOrder(s, 'truck', [['gear', 2]], 12, 3)];
  s.tut = newTut();
  return s;
}
// v0.15: tutorial progress lives in the save, so a new factory starts every lesson
// (and the Rocket Plan intro) from scratch. done: lessons learned or skipped; shown:
// lessons the player has seen; met: things the player has tapped once (contextual
// help); told: machine abilities already explained; off: the player skipped tutorials.
export const newTut = () => ({ done: {}, shown: {}, met: {}, told: [], off: false, intro: 0 });
function mkOrder(s, slot, needs, reward, xp) { return { id: ++s.orderSeq, slot, needs: needs.map(([c, t]) => ({ c, t })), reward, xp }; }
function rand(s) { s.seed = (s.seed * 16807) % 2147483647; return s.seed / 2147483647; }
export const slotsFor = s => s.built.includes('warehouse') ? ['truck', 'van', 'pickup'] : s.van === false ? ['truck'] : ['truck', 'van'];
export const nextProject = s => PROJECTS[s.built.length] || null;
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
const ok = (state, events = []) => { ensureFixtures(state, events); ensureOrder(state, events); return { ok: true, state, events }; };
// v0.15: a building's machines land even when the board was full the moment it finished:
// the Toy Press and the Workbench take the first free cell later (found by a full-board playtest script)
function ensureFixtures(s, ev) {
  if (!Array.isArray(s.cells) || !Array.isArray(s.built)) return;
  if (s.built.includes('toyshop') && !s.cells.some(x => x?.k === 'mach')) { const at = nearestEmpty(s, 31); if (at >= 0) { s.cells[at] = { k: 'mach', m: 'press', load: { gear: 0, crate: 0 } }; ev.push({ type: 'placed', at, x: s.cells[at], late: true }); } }
  const benchFrom = s.firstBot === 'late' ? 'robot' : s.firstBot === 'start' ? null : 'toyshop';
  if (s.exp === 'assembly' && benchFrom && s.built.includes(benchFrom) && !s.cells.some(x => x?.k === 'bench')) { const at = nearestEmpty(s, 31); if (at >= 0) { s.cells[at] = { k: 'bench', load: blueprint(s).needs.map(() => null) }; ev.push({ type: 'benchArrived', at, late: true }); } }
}
const fail = (state, reason) => ({ ok: false, state, events: [], reason });
export const rc = i => [Math.floor(i / COLS), i % COLS];
export const neighbours = i => { const [r, c] = rc(i); return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => y >= 0 && y < ROWS && x >= 0 && x < COLS).map(([y, x]) => y * COLS + x); };
export const canMerge = (a, b) => !!a && !!b && a.k === 'item' && b.k === 'item' && a.c === b.c && a.t === b.t && a.t < MAX_TIER;
const sealed = x => x?.k === 'box' || x?.k === 'gift';
const fixed = x => x?.k === 'bench';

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
  if (n >= 8 && n % 4 === 0) { const gi = nearestEmpty(s, 31); if (gi >= 0) { const gc = pickChain(s); const gt = Math.min(5, 2 + Math.floor(n / 10)); s.cells[gi] = { k: 'gift', c: gc, t: gt }; s.stats.milestones++; ev.push({ type: 'gift', at: gi, c: gc, t: gt, why: 'collection', count: n }); } }
}
const pickChain = s => { const ch = available(s); return ch[Math.floor(rand(s) * ch.length)]; };
// A rare golden part: same merges, pays double on delivery, shimmers.
const GOLD_P = { spawn: 0.008, press: 0.025, gift: 0.1, reveal: 0.04 };
const rollGold = (s, k) => rand(s) < GOLD_P[k] * (hasBot(s, 'lucky') ? 2 : 1);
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
  if (!a || sealed(a) || fixed(a)) return fail(state, 'empty');
  if (sealed(b)) return fail(state, 'boxed');
  if (b?.k === 'mach' && a.k === 'item') return feed(state, from, to);
  if (b?.k === 'gen' && a.k === 'item') return a.c === 'power' && GENS[b.g] !== 'power' ? fuel(state, from, to) : invest(state, from, to);
  if (b?.k === 'bench') return a.k === 'item' ? assemble(state, from, to) : fail(state, 'boxed');
  if (a.k === 'tool' && a.tool === 'wrench' && b?.k === 'item') return wrench(state, from, to);
  const s = clone(state), ev = [];
  if (canMerge(a, b)) {
    mergeInto(s, ev, from, to);
    return ok(s, ev);
  }
  if (a.k === 'item' && b?.k === 'item' && a.c === b.c && a.t === b.t) return fail(state, 'max');
  s.cells[to] = a; s.cells[from] = b ?? null;
  ev.push({ type: b ? 'swapped' : 'moved', from, to });
  return ok(s, ev);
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
    const grid = s.cells.findIndex(x => x?.k === 'gen' && x.g === 'charger' && x.lv >= 4 && x.n > 0);
    if (grid >= 0) { s.cells[grid].n--; ev.push({ type: 'grid', from: grid, at, left: s.cells[grid].n }); }
    const t = Math.min(MAX_TIER, Math.min(p.load.gear, p.load.crate) + (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0) + (grid >= 0 ? 1 : 0));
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
  const p = press(s); if (!hasBot(s, 'crane') || p < 0) return;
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
  const g = s.cells[at], c = GENS[g.g], t = outTier(g), pup = by === 'pup';
  // the Pup winds a machine with its own spring: a pair that does not come out of the batch
  let want = pup ? 2 : g.h > 0 ? g.h : perPull(g);
  if (!pup && !(g.h > 0)) g.n--;
  const placed = [];
  for (let k = 0; want > 0; k++) {
    const to = nearestEmpty(s, at); if (to < 0) break;
    const gold = rollGold(s, 'spawn'); want--;
    s.cells[to] = I(c, t, gold); s.stats.spawns++; placed.push(to);
    ev.push({ type: 'spawned', from: at, to, c, t, g: gold, k, left: g.n, owed: want, by });
    see(s, ev, c, t, to, gold);
  }
  if (pup) want = 0; else if (want > 0) g.h = want; else delete g.h;
  // trades: the last pull of a batch brings a bonus (Tool Forge: a Wild Wrench, Crate Packer: a sealed crate)
  if (!pup && g.lv >= 4 && g.n === 0 && !(g.h > 0)) {
    const to = nearestEmpty(s, at);
    if (to >= 0 && g.g === 'toolbox') { s.cells[to] = { k: 'tool', tool: 'wrench' }; s.stats.tools++; ev.push({ type: 'tool', at: to, tool: 'wrench', why: 'forge', from: at }); }
    if (to >= 0 && g.g === 'lumber') { const ch = parts(s), bc = ch[Math.floor(rand(s) * ch.length)]; s.cells[to] = B(bc, 4); s.stats.packed = (s.stats.packed || 0) + 1; ev.push({ type: 'packed', at: to, from: at, c: bc, t: 4 }); }
  }
  if (s.robot || hasBot(s, 'sorter')) for (const to of placed) robotChain(s, ev, to, placed);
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
  ev.push({ type: 'invested', from, at, c: x.c, t: x.t, g: !!x.g, lv: m.lv, name: info.name, does: info.does, sold: worth(x.c, x.t) });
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
  const cells = orderCells(state, o);
  if (!cells) return fail(state, 'missing');
  const golds = cells.filter(i => state.cells[i].g).length;
  const bonus = golds ? Math.round(o.reward * golds / o.needs.length) : 0; // golden parts pay double
  const s = clone(state), ev = [{ type: 'delivered', order: o, cells, bonus, golds }];
  for (const i of cells) s.cells[i] = null;
  // Courier Bot: every order pays a quarter more; Toy Line: toy orders pay more
  const perk = Math.round((o.reward + bonus) * ((hasBot(s, 'courier') ? 0.25 : 0) + (s.focus === 'toys' && o.needs.some(n => n.c === 'toy') ? 0.3 : 0)));
  ev[0].perk = perk; ev[0].net = o.reward + bonus + perk;
  s.coins += ev[0].net; s.stats.delivered++;
  if (o.special) {
    // a special order also leaves a gift crate behind
    s.stats.specials++; const at = nearestEmpty(s, 31);
    if (at >= 0) { const t = Math.min(5, (o.gift || 3) - 1); const c = pickChain(s); s.cells[at] = { k: 'gift', c, t }; ev.push({ type: 'gift', at, c, t, why: 'special' }); }
  }
  gainXp(s, ev, o.xp);
  s.orders = s.orders.filter(x => x.id !== orderId);
  s.orders.push(nextOrder(s, o.slot));
  // after the sale the Clockwork Pup (the Runner) runs a machine for you: a pair of what the trucks want, no tap
  if (hasBot(s, 'pup') && empties(s) >= 2) {
    const want = new Set(s.orders.flatMap(x => x.needs.map(n => n.c === 'toy' ? 'gear' : n.c)));
    const ready = gens(s), pick = ready.find(i => want.has(GENS[s.cells[i].g])) ?? ready[0];
    if (pick !== undefined) { s.stats.fetched++; produce(s, ev, pick, 'pup'); }
  }
  return ok(s, ev);
}
function gainXp(s, ev, xp) {
  s.xp += xp;
  while (s.level < LEVEL_XP.length && s.xp >= LEVEL_XP[s.level]) {
    s.level++; ev.push({ type: 'levelUp', level: s.level });
    // every level-up drops a gift crate (tools experiment: an interactive tool instead, every other level)
    const at = nearestEmpty(s, 31); if (at < 0) continue;
    if (s.exp === 'tools' && s.level % 2 === 0) { const tool = s.level % 4 === 0 ? 'capsule' : 'wrench'; s.cells[at] = { k: 'tool', tool }; s.stats.tools++; ev.push({ type: 'tool', at, tool, why: 'level' }); continue; }
    const c = pickChain(s); const t = Math.min(4, 1 + Math.floor(s.level / 4)); s.cells[at] = { k: 'gift', c, t }; ev.push({ type: 'gift', at, c, t, why: 'level' });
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
  // every fourth order after the Toy Workshop is special (never two at once)
  if (s.built.includes('toyshop') && s.stats.toyOrders > 0 && s.stats.orderCount % (hasBot(s, 'titan') ? 3 : 4) === 0 && !s.orders.some(o => o.special)) return specialOrder(s, slot);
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
  return mkOrder(s, slot, needs, payFor(needs), Math.max(2, Math.round(units * 1.1)));
}

// Deliver parts to the next building's site: every board part the contract still
// needs goes in at once. The first part raises the frame, the last finishes it.
export function build(state) {
  const p = nextProject(state);
  if (!p) return fail(state, 'done');
  const take = siteCells(state);
  if (!take.length) return fail(state, 'parts');
  const s = clone(state), ev = [];
  if (s.site?.id !== p.id) s.site = { id: p.id, done: p.needs.map(() => false) };
  let units = 0;
  for (const [k, i] of take) { const x = s.cells[i]; s.cells[i] = null; s.site.done[k] = true; units += value(x.t) * (x.c === 'toy' ? 2 : 1); }
  s.stats.supplied = (s.stats.supplied || 0) + take.length;
  ev.push({ type: 'supplied', id: p.id, parts: take.map(([k, i]) => ({ k, at: i, c: state.cells[i].c, t: state.cells[i].t, g: !!state.cells[i].g })), left: s.site.done.filter(d => !d).length });
  gainXp(s, ev, Math.round(units * 0.8) + 2);
  if (!s.framed) {
    // the frame goes up and the crew leaves a gift
    s.framed = true; ev.push({ type: 'framed', id: p.id });
    if (p.id === 'toyshop' && !s.cells.some(x => x?.k === 'gen' && x.g === 'lumber')) {
      // (older saves) the workshop needs wood: the Sawmill arrives
      const at = s.cells[SAWMILL_AT] ? nearestEmpty(s, SAWMILL_AT) : SAWMILL_AT; s.cells[at] = G('lumber'); ev.push({ type: 'placed', at, x: s.cells[at], why: 'sawmill' });
    }
    // the workshop frame brings the delivery van: a second, optional customer
    if (p.id === 'toyshop' && s.van === false) { s.van = true; s.orders.push(mkOrder(s, 'van', [['crate', 2]], 12, 3)); ev.push({ type: 'newOrder', slot: 'van' }); }
    {
      const at = nearestEmpty(s, 31); const c = pickChain(s), t = Math.min(4, 2 + Math.floor(s.built.length / 2));
      if (at >= 0) { s.cells[at] = { k: 'gift', c, t }; ev.push({ type: 'gift', at, c, t, why: 'frame' }); }
    }
  }
  if (s.site.done.some(d => !d)) return ok(s, ev);
  s.site = null;
  s.framed = false; s.built.push(p.id);
  ev.push({ type: 'built', id: p.id });
  const place = (x, near = 31) => { const at = nearestEmpty(s, near); if (at < 0) return -1; s.cells[at] = x; ev.push({ type: 'placed', at, x }); return at; };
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
  // the Workbench lands with the Toy Workshop (v0.13: the first robot within minutes) or the Robot Line (late)
  if (p.id === (s.firstBot === 'late' ? 'robot' : 'toyshop') && s.exp === 'assembly' && bench(s) < 0) { const at = place({ k: 'bench', load: blueprint(s).needs.map(() => null) }); if (at >= 0) ev.push({ type: 'benchArrived', at }); }
  if (p.id === 'robot') s.robot = true;
  if (p.id === 'machine' && s.exp === 'focus') { s.choice = 'machine'; ev.push({ type: 'choose', what: 'machine' }); }
  else if (p.id === 'machine') gens(s).forEach(i => ev.push({ type: 'unlocked', at: i, lv: 4 })); // every machine can now learn its trade
  if (p.id === 'warehouse') {
    s.orders.push(nextOrder(s, 'pickup')); ev.push({ type: 'newOrder', slot: 'pickup' });
    for (const [c, t, near] of [['gear', 4, 56], ['crate', 4, 62], ['toy', 3, 59]]) place(B(c, t, 2), near);
  }
  if (p.id === 'rocket') { for (const [c, t] of [['toy', 5], ['gear', 5], ['crate', 5]]) place({ k: 'gift', c, t }); }
  return ok(s, ev);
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
  const w = [...s.orders.flatMap(o => o.needs), ...contract(s).filter(n => !n.done)];
  const bi = bench(s); if (bi >= 0) { const load = s.cells[bi].load; blueprint(s).needs.forEach((n, k) => { if (!load[k]) w.push(n); }); }
  return w;
}
export function nextAction(s) {
  // v0.14: building comes first; a sale is offered only when nothing for the plan is at hand
  if (nextProject(s) && siteCells(s).length) return { k: 'build' };
  const bi = bench(s), bs = bi >= 0 ? s.cells.findIndex(x => benchSlot(s, x) >= 0) : -1; if (bs >= 0) return { k: 'bench', from: bs, at: bi };
  const bonus = (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0);
  const topOf = w => c => Math.max(0, ...w.filter(n => n.c === c).map(n => n.t), ...(PRESS_INPUTS.includes(c) ? w.filter(n => n.c === 'toy').map(n => n.t - bonus) : []));
  const plan = topOf(planWants(s)), all = topOf(wanted(s));
  const merge = top => { for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (canMerge(s.cells[i], s.cells[j]) && s.cells[i].t < top(s.cells[i].c)) return { k: 'merge', pair: [i, j] }; return null; };
  const pi = press(s);
  const load = (w, top) => { if (pi >= 0 && w.some(n => n.c === 'toy')) for (const c of PRESS_INPUTS) if (!s.cells[pi].load[c]) { const i = s.cells.findIndex(x => x?.k === 'item' && x.c === c && x.t <= top(c)); if (i >= 0) return { k: 'press', from: i, at: pi }; } return null; };
  const m1 = merge(plan); if (m1) return m1;
  const p1 = load(planWants(s), plan); if (p1) return p1;
  // a gift crate on the floor: open it (it is often a part the plan can use)
  const gift = s.cells.findIndex(x => x?.k === 'gift'); if (gift >= 0) return { k: 'open', at: gift };
  // a sale is suggested only for spare parts: never for one the building or the robot still needs
  const spare = spareOrder(s, plan);
  if (spare) return { k: 'sell', slot: spare.slot };
  const m2 = merge(all); if (m2) return m2;
  const p2 = load(wanted(s), all); if (p2) return p2;
  const gs = gens(s).sort((a, b) => plan(GENS[s.cells[b].g]) - plan(GENS[s.cells[a].g]) || all(GENS[s.cells[b].g]) - all(GENS[s.cells[a].g]));
  const full = gs.find(i => s.cells[i].n > 0 || s.cells[i].h > 0); if (full !== undefined && nearestEmpty(s, full) >= 0) return { k: 'make', at: full };
  const dry = gs.find(i => !(s.cells[i].n > 0) && !(s.cells[i].h > 0)); if (dry !== undefined) return { k: rescue(s, dry) ? 'rescue' : 'refill', at: dry };
  const p = hintPair(s); return p ? { k: 'merge', pair: p } : null;
}
// a truck that is ready to go with parts the building and the robot do not need
export function spareOrder(s, plan) {
  if (!plan) { const bonus = (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0), w = planWants(s); plan = c => Math.max(0, ...w.filter(n => n.c === c).map(n => n.t), ...(PRESS_INPUTS.includes(c) ? w.filter(n => n.c === 'toy').map(n => n.t - bonus) : [])); }
  return s.orders.find(o => { const cs = orderCells(s, o); return cs && cs.every(i => s.cells[i].t > plan(s.cells[i].c)); }) || null;
}
// what the plan is waiting for: the next building's parts and the robot on the Workbench
export function planWants(s) {
  const w = contract(s).filter(n => !n.done);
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
    if (s?.stats && s.stats.swapped === undefined) s.stats.swapped = 0;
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
      else if (!((x.k === 'item' || x.k === 'box' || x.k === 'gift') && tierOk(x))) return null;
    }
    if (!s.built.every(id => PROJECTS.some(p => p.id === id))) return null;
    if (!Number.isFinite(s.coins) || !Number.isFinite(s.xp) || !Number.isInteger(s.level)) return null;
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
export function blueprint(s) {
  const n = BLUEPRINTS.length, b = BLUEPRINTS[s.bp % n], gold = s.bp >= n;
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
  const s = clone(state), ev = [], bp = blueprint(s), b = s.cells[at];
  b.load[k] = { t: x.t, g: x.g ? 1 : 0 }; s.cells[from] = null; s.stats.slotted++;
  ev.push({ type: 'slotted', from, at, k, c: x.c, t: x.t, g: !!x.g, n: b.load.filter(Boolean).length, of: b.load.length });
  if (b.load.every(Boolean)) {
    const golden = b.load.some(l => l.g);
    const units = bp.needs.reduce((n, q) => n + value(q.t), 0);
    const coins = Math.round(units * (golden ? 1.5 : 1));
    s.coins += coins; s.stats.assembled++;
    const had = s.robots.find(r => r.id === bp.id);
    if (had) had.g = had.g || (golden ? 1 : 0); else s.robots.push({ id: bp.id, g: golden ? 1 : 0 });
    ev.push({ type: 'assembled', id: bp.id, name: bp.name, role: bp.role, perk: bp.perk, g: golden, at, coins, first: !had, edition: bp.gold });
    s.bp++;
    // golden editions skip robots that are already golden
    while (s.bp >= BLUEPRINTS.length && s.bp < BLUEPRINTS.length * 2 && s.robots.find(r => r.id === BLUEPRINTS[s.bp % BLUEPRINTS.length].id)?.g) s.bp++;
    b.load = blueprint(s).needs.map(() => null);
    refreshOrders(s, ev);
    gainXp(s, ev, Math.round(units * 0.8) + 6);
    const gi = nearestEmpty(s, at); if (gi >= 0) { const c = pickChain(s), t = Math.min(5, 2 + Math.floor(s.bp / 2)); s.cells[gi] = { k: 'gift', c, t }; ev.push({ type: 'gift', at: gi, c, t, why: 'robot' }); }
  }
  return ok(s, ev);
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
