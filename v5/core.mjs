// Pocket Foundry "Toy Factory": pure board, order and factory rules.
// Every reducer returns { ok, state, events, reason } and never mutates its input.
//
// The loop: merge parts -> feed a metal part + a wood part into the Toy Press ->
// merge toys -> trucks buy parts and toys -> coins build the next factory
// building -> each building changes the board (new machine, new producer,
// automation, upgrades, more trucks, sealed crates to discover).
export const COLS = 7, ROWS = 9, N = COLS * ROWS, MAX_TIER = 7;
export const VERSION = '0.9.4';
export const SAVE_KEY = 'pocket-foundry-v9';
export const OLD_SAVE_KEYS = ['pocket-foundry-v8', 'pocket-foundry-v7']; // older saves keep playing
// First-robot experiment: 'start' = the Workbench is on the board from the first
// second (the Pup's silhouette is the long goal), 'early' = it arrives with the
// Power Station (building 2), 'late' = with the Robot Line (building 3, v0.8).
export const FIRST_BOT = ['start', 'early', 'late'];
// Deeper-engagement experiments (one per save, ?exp=...):
//   assembly: a Workbench turns high-level parts into collectible robots, each with a perk (default)
//   tools:    interactive board items (Wild Wrench, Surprise Capsule) instead of some gift crates
//   focus:    the Machine Shop asks you to pick a line: Toy Line or Parts Line
//   none:     v0.7 rules plus the v0.8 fixes
export const EXPS = ['assembly', 'tools', 'focus', 'none'];
// One producer rule (v0.9.3): every tap buys a matching pair. The old single and
// burst spawn experiments are retired; older saves become pair producers.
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
export const PROJECTS = [
  { id: 'toyshop', name: 'Toy Workshop', cost: 45, does: 'Adds the Toy Press' },
  { id: 'power', name: 'Power Station', cost: 190, does: 'Powers the press: bigger toys' },
  { id: 'robot', name: 'Robot Line', cost: 420, does: 'Stray parts merge themselves' },
  { id: 'machine', name: 'Machine Shop', cost: 950, does: 'Every producer one level up' },
  { id: 'warehouse', name: 'Warehouse', cost: 1550, does: 'A third truck, sealed crates' },
  { id: 'rocket', name: 'Rocket Tower', cost: 2600, does: 'Finish the Toy Factory' }
];
export const itemName = (c, t) => CHAINS[c].names[t - 1];
// Orders never ask for the top tiers (32+ starter parts of work) and never for more
// than one level above the best part of that line you have ever made.
export const ORDER_MAX = 5; // level 6+ parts are robot and collection goals, not truck orders
export const best = (s, c) => { let b = 0; for (let t = 1; t <= MAX_TIER; t++) if (s.seen[c + t]) b = t; return b; };
export const TOY_MAX = 5; // a level 6 toy is 32 parts of work: a robot goal, not a truck order
// the lowest toy the press can still make: perks that stop level 1 parts raise it
export const minToy = s => (s.focus === 'parts' || hasBot(s, 'crane') ? 2 : 1) + (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0);
export const reach = (s, c) => c === 'toy' ? Math.min(TOY_MAX, Math.max(minToy(s), best(s, c) + 1)) : Math.min(ORDER_MAX, Math.max(2, best(s, c) + 1));
// can the player still make this? (a toy below the press minimum only if one is already on the board)
export const reachable = (s, n) => n.c === 'toy' ? n.t <= TOY_MAX && (n.t >= minToy(s) || s.cells.some(x => x?.k === 'item' && x.c === 'toy' && x.t === n.t)) : n.t <= ORDER_MAX;
// orders that became impossible (a perk or a line choice changed the press) are swapped for fresh ones
function refreshOrders(s, ev) {
  s.orders = s.orders.map(o => o.needs.every(n => reachable(s, n)) ? o : (ev.push({ type: 'newOrder', slot: o.slot }), nextOrder(s, o.slot)));
}
export const value = t => 2 ** (t - 1); // in tier-1 units

// ---------------------------------------------------------------- the coin economy (v0.9.3)
// Coins are the only resource. Producers sell you a matching pair of parts;
// merging and the Toy Press turn cheap parts into valuable products; trucks pay
// for them. Profit funds three things: more production, factory buildings, and
// robots (built from parts, so they cost production too).
export const START_COINS = 20; // the first pair (6) plus the first sale (12) leaves one pair after the Toy Workshop frame (20)
// What a truck pays: every level-1 part of value earns RATE coins, plus a premium
// for each level of merging (bigger products are worth more than their parts).
// Toys count double (a metal and a wood part went in). A small flat fee per job.
export const RATE = 3, PREMIUM = 0.5;
export const worth = (c, t) => value(t) * (c === 'toy' ? 2 : 1) * (RATE + PREMIUM * (t - 1));
const payFor = (needs, k = 1, flat = 2) => Math.round(needs.reduce((n, [c, t]) => n + worth(c, t), 0) * k + flat + (needs.some(([c]) => c === 'toy') ? 4 : 0));
// price of one pair, by producer level. A higher level makes bigger parts, so each
// coin buys more: lv1 2.7 coins per level-1 part of value (2.24 per pair),
// lv2 2.4 (3.4 per pair), lv3 1.9 (5.2 per pair). Sorter Bot takes 2 off every pair.
// A level 2 part sells for 9 and costs about 6: every sale shows a profit.
export const PAIR_COST = [0, 6, 8, 10];
// buying a producer level: level 2 any time, level 3 once the Machine Shop stands
export const UPGRADE_COST = [0, 0, 100, 400];
export const genMax = s => s.built.includes('machine') ? 3 : 2;
export const pairCost = (s, at) => { const g = s.cells[at]; return g?.k === 'gen' ? Math.max(1, PAIR_COST[Math.min(3, g.lv || 1)] - (hasBot(s, 'sorter') ? 2 : 0)) : 0; };
export const upgradeCost = (s, at) => { const g = s.cells[at]; return g?.k === 'gen' && (g.lv || 1) < genMax(s) ? UPGRADE_COST[(g.lv || 1) + 1] : 0; };
// recycling returns about half of what a part cost to make (never a profit)
export const refund = x => x?.k === 'item' ? Math.max(1, Math.floor(value(x.t) / 2)) * (x.g ? 3 : 1) : 0;
// Supplier credit: the emergency net. Only when you cannot pay for any pair AND
// nothing can be sold, merged or opened, any producer fronts a kit for the
// cheapest open order: a pair one merge below a part, or the two press inputs for
// a toy. About half its production cost goes on your tab and half of every
// delivery pays it back: never free production, never stuck at zero.
export const CREDIT_PER_UNIT = 2;
export const REPAY_SHARE = 0.5;
const gens = s => s.cells.map((x, i) => (x?.k === 'gen' ? i : -1)).filter(i => i >= 0);
export const cheapestPair = s => Math.min(Infinity, ...gens(s).map(i => pairCost(s, i)));
export function missingNeeds(s) {
  const out = [];
  for (const o of s.orders) { const used = new Set(); for (const n of o.needs) { const i = s.cells.findIndex((x, k) => !used.has(k) && x?.k === 'item' && x.c === n.c && x.t === n.t); if (i >= 0) used.add(i); else out.push(n); } }
  return out;
}
export function stuck(s) {
  if (s.coins >= cheapestPair(s)) return false;
  if (s.orders.some(o => orderCells(s, o))) return false;
  if (s.cells.some(x => x?.k === 'gift' || x?.k === 'tool')) return false;
  return !hintPair(s);
}
// Parts a truck could buy as they are (the recovery before credit: sell what you have)
export const sellable = s => s.cells.map((x, i) => (x?.k === 'item' && available(s).includes(x.c) && x.t <= (x.c === 'toy' ? TOY_MAX : ORDER_MAX) && x.t >= (x.c === 'toy' ? 1 : 2) ? i : -1)).filter(i => i >= 0);
export function creditFor(s, at) {
  const g = s.cells[at]; if (g?.k !== 'gen' || !stuck(s) || sellable(s).length) return null;
  const p = press(s), pw = (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0);
  let best = null;
  for (const n of missingNeeds(s)) {
    let items;
    if (n.c === 'toy') { if (p < 0) continue; const k = Math.max(1, n.t - pw); items = PRESS_INPUTS.filter(c => !s.cells[p].load[c]).map(c => ({ c, t: k })); }
    else items = n.t > 1 ? [{ c: n.c, t: n.t - 1 }, { c: n.c, t: n.t - 1 }] : [{ c: n.c, t: 1 }];
    const units = items.reduce((u, x) => u + value(x.t), 0);
    if (!best || units < best.units) best = { items, units, price: Math.ceil(units * CREDIT_PER_UNIT) };
  }
  return best;
}

// v: coins paid to make this part (production cost), so a sale can show its profit
const I = (c, t, g, v = 0) => { const x = g ? { k: 'item', c, t, g: 1 } : { k: 'item', c, t }; if (v > 0) x.v = v; return x; };
const B = (c, t, hp = 1) => (hp > 1 ? { k: 'box', c, t, hp } : { k: 'box', c, t });
const G = (g, lv = 1) => ({ k: 'gen', g, lv });

// The opening board is calm: one producer and one truck. Everything else arrives
// when it becomes useful (the Sawmill with the Toy Workshop frame, the press with
// the workshop, the charger with power), so each thing is learned on its own.
const LAYOUT = [
  ['.', '.', '.', '.', '.', '.', '.'],
  ['.', '.', '.', '.', '.', '.', '.'],
  ['.', '.', '.', '.', '.', '.', '.'],
  ['.', '.', '.', '.', '.', '.', '.'],
  ['.', '.', '.', 'Gt', '.', '.', '.'],
  ['.', '.', '.', '.', '.', '.', '.'],
  ['.', '.', '.', '.', '.', '.', '.'],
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
  // One scripted first order: one pair (6 coins) merged into a Bolt sells for 12.
  // The van arrives with the Sawmill when the Toy Workshop frame goes up.
  s.van = false;
  s.orders = [mkOrder(s, 'truck', [['gear', 2]], 12, 3)];
  return s;
}
function mkOrder(s, slot, needs, reward, xp) { return { id: ++s.orderSeq, slot, needs: needs.map(([c, t]) => ({ c, t })), reward, xp }; }
function rand(s) { s.seed = (s.seed * 16807) % 2147483647; return s.seed / 2147483647; }
export const slotsFor = s => s.built.includes('warehouse') ? ['truck', 'van', 'pickup'] : s.van === false ? ['truck'] : ['truck', 'van'];
export const nextProject = s => PROJECTS[s.built.length] || null;
// Every building goes up in two steps: the frame (40%, scaffolding on the lot
// plus a gift crate) and the finished building. Smaller, more frequent goals.
export const FRAME_SHARE = 0.4;
export const stepCost = s => { const p = nextProject(s); if (!p) return 0; const f = Math.round(p.cost * FRAME_SHARE / 5) * 5; return s.framed ? p.cost - f : f; };
export const press = s => s.cells.findIndex(x => x?.k === 'mach');
export const bench = s => s.cells.findIndex(x => x?.k === 'bench');
export const hasBot = (s, id) => !!s.robots?.some(r => r.id === id);

const clone = s => structuredClone(s);
const ok = (state, events = []) => ({ ok: true, state, events });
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
  s.cells[from] = null; s.cells[to] = I(a.c, t, g, (a.v || 0) + (b.v || 0)); s.stats.merges++;
  if (robot) s.stats.robot++;
  else s.stats.manual++;
  ev.push({ type: 'merged', from, to, c: a.c, t, robot, g });
  see(s, ev, a.c, t, to, g);
  openAround(s, ev, to);
}
function openAround(s, ev, to) {
  for (const n of neighbours(to)) {
    const x = s.cells[n]; if (x?.k !== 'box') continue;
    if ((x.hp || 1) > 1) { s.cells[n] = { ...x, hp: x.hp - 1 }; if (s.cells[n].hp === 1) delete s.cells[n].hp; ev.push({ type: 'cracked', at: n }); continue; }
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
  const p = s.cells[at]; p.load[a.c] = a.t; p.v = (p.v || 0) + (a.v || 0); s.cells[from] = null;
  ev.push({ type: 'fed', from, at, c: a.c, t: a.t });
  if (p.load.gear && p.load.crate) {
    const t = Math.min(MAX_TIER, Math.min(p.load.gear, p.load.crate) + (s.powered ? 1 : 0) + (s.focus === 'toys' ? 1 : 0));
    p.load = { gear: 0, crate: 0 }; const v = p.v || 0; delete p.v;
    const to = nearestEmpty(s, at); // never -1: the fed cell just emptied
    const g = rollGold(s, 'press') || !!(a.g);
    s.cells[to] = I('toy', t, g, v); s.stats.toys++;
    ev.push({ type: 'pressed', at, to, c: 'toy', t, g });
    see(s, ev, 'toy', t, to, g);
  }
  return ok(s, ev);
}

// Tap a producer: pay its price, get a matching pair. Upgraded producers often
// skip level 1. When you are stuck and broke, a producer may front the pair an
// order needs on credit (see creditFor).
export function spawn(state, at) {
  const g = state.cells[at];
  if (!g || g.k !== 'gen') return fail(state, 'not_gen');
  if (nearestEmpty(state, at) < 0) return fail(state, 'full');
  const cost = pairCost(state, at), cr = state.coins < cost ? creditFor(state, at) : null;
  if (state.coins < cost && !cr) return fail(state, 'coins');
  if (cr && empties(state) < cr.items.length) return fail(state, 'full');
  const s = clone(state); const c = GENS[g.g], ev = [];
  const r = rand(s);
  const lv = Math.max(s.cells[at].lv, hasBot(s, 'crane') ? 3 : 0); // Crane Bot: no more level 1 parts
  const roll = r => (lv >= 3 ? (r < 0.3 ? 3 : 2) : lv >= 2 ? (r < 0.1 ? 3 : r < 0.5 ? 2 : 1) : (r < 0.12 ? 2 : 1));
  const t = s.stats.taps || s.robots.length ? roll(r) : 1, out = cr ? cr.items : [{ c, t }, { c, t }]; // the very first pair always needs its merge
  if (cr) { s.debt = (s.debt || 0) + cr.price; s.stats.credits = (s.stats.credits || 0) + 1; ev.push({ type: 'credit', at, price: cr.price, debt: s.debt, items: cr.items }); }
  else { s.coins -= cost; s.stats.spent = (s.stats.spent || 0) + cost; ev.push({ type: 'paid', at, cost }); }
  s.stats.taps++;
  const placed = [];
  out.forEach((it, k) => {
    const to = nearestEmpty(s, at); if (to < 0) return;
    const gold = !cr && rollGold(s, 'spawn');
    s.cells[to] = I(it.c, it.t, gold, cr ? cr.price / cr.items.length : cost / 2); s.stats.spawns++; placed.push(to);
    ev.push({ type: 'spawned', from: at, to, c: it.c, t: it.t, g: gold, k });
    see(s, ev, it.c, it.t, to, gold);
  });
  if (s.robot && !cr) for (const to of placed) robotChain(s, ev, to, placed);
  return ok(s, ev);
}
// Buy the next level for one producer: bigger parts for the same kind of tap.
export function upgrade(state, at) {
  const g = state.cells[at];
  if (g?.k !== 'gen') return fail(state, 'not_gen');
  const cost = upgradeCost(state, at);
  if (!cost) return fail(state, 'max');
  if (state.coins < cost) return fail(state, 'coins');
  const s = clone(state); s.coins -= cost; s.cells[at].lv = (s.cells[at].lv || 1) + 1; s.stats.upgrades = (s.stats.upgrades || 0) + 1;
  return ok(s, [{ type: 'upgraded', at, lv: s.cells[at].lv, cost, bought: true }]);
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
  ev[0].perk = perk; ev[0].cost = Math.round(cells.reduce((n, i) => n + (state.cells[i].v || 0), 0));
  const gross = o.reward + bonus + perk, repaid = Math.min(s.debt || 0, Math.ceil(gross * REPAY_SHARE));
  s.debt = (s.debt || 0) - repaid; ev[0].repaid = repaid; ev[0].net = gross - repaid; ev[0].profit = gross - ev[0].cost;
  s.coins += gross - repaid; s.stats.delivered++;
  if (o.special) {
    // a special order also leaves a gift crate behind
    s.stats.specials++; const at = nearestEmpty(s, 31);
    if (at >= 0) { const t = Math.min(5, (o.gift || 3) - 1); const c = pickChain(s); s.cells[at] = { k: 'gift', c, t }; ev.push({ type: 'gift', at, c, t, why: 'special' }); }
  }
  gainXp(s, ev, o.xp);
  s.orders = s.orders.filter(x => x.id !== orderId);
  s.orders.push(nextOrder(s, o.slot));
  // Clockwork Pup fetches a bonus part for what the trucks still want
  if (hasBot(s, 'pup')) {
    const at = nearestEmpty(s, 31);
    if (at >= 0) {
      const want = s.orders.flatMap(x => x.needs).filter(n => n.c !== 'toy'), n = want[Math.floor(rand(s) * want.length)];
      const c = n ? n.c : parts(s)[Math.floor(rand(s) * parts(s).length)], t = Math.max(1, Math.min(2, n ? n.t - 2 : 1));
      s.cells[at] = I(c, t); s.stats.fetched++; ev.push({ type: 'fetched', to: at, c, t }); see(s, ev, c, t, at);
    }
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
const available = s => ['gear', 'crate', ...(s.built.includes('toyshop') ? ['toy'] : []), ...(s.built.includes('power') ? ['power'] : [])];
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
  const needs = sp.needs(t).map(([c, k]) => [c, Math.max(c === 'toy' ? minToy(s) : 1, Math.min(reach(s, c), k))]);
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
  // out of coins and out of moves: the new truck is a buyer for a part you already have
  if (stuck(s)) {
    const have = sellable(s).map(i => s.cells[i]).sort((a, b) => worth(a.c, a.t) - worth(b.c, b.t));
    if (have.length) { const x = have[0]; const o = mkOrder(s, slot, [[x.c, x.t]], payFor([[x.c, x.t]]), Math.max(2, Math.round(value(x.t)))); o.buyer = 1; return o; }
  }
  // a part on the board with a twin: the order wants the merged result
  const cand = [];
  for (const x of s.cells) if (x?.k === 'item' && chains.includes(x.c) && x.t < (x.c === 'toy' ? TOY_MAX : ORDER_MAX) && x.t + 1 >= (x.c === 'toy' ? minToy(s) : 2)) {
    const twins = s.cells.filter(y => y?.k === 'item' && y.c === x.c && y.t === x.t).length;
    if (twins >= 2 && x.c + (x.t + 1) !== oldKey) cand.push([x.c, x.t + 1]);
  }
  let need = cand.length ? cand[Math.floor(rand(s) * cand.length)] : null;
  if (!need) { const ps = parts(s), c = ps[Math.floor(rand(s) * ps.length)]; need = [c, Math.max(2, Math.min(reach(s, c), 1 + Math.floor(s.level / 4)))]; }
  const units = value(need[1]) * (need[0] === 'toy' ? 2 : 1);
  return mkOrder(s, slot, [need], payFor([need]), Math.max(2, Math.round(units * 1.1)));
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
      const lo = c === 'toy' ? minToy(s) : 2;
      const top = Math.max(lo, Math.min(reach(s, c), c === 'toy' ? 1 + Math.floor(s.level * 0.45) : 2 + Math.floor(s.level * 0.55)));
      const hi = k ? Math.max(lo, top - 1) : top; // a second item is always a size smaller: two-item orders stay one job, not two
      needs.push([c, lo + Math.floor(rand(s) * (hi - lo + 1))]);
    }
  }
  if (needs.some(([c]) => c === 'toy')) s.stats.toyOrders++;
  const units = needs.reduce((n, [c, t]) => n + value(t) * (c === 'toy' ? 2 : 1), 0);
  return mkOrder(s, slot, needs, payFor(needs), Math.max(2, Math.round(units * 1.1)));
}

// Spend coins on the next building. Each one lands something on the board.
export function build(state) {
  const p = nextProject(state);
  if (!p) return fail(state, 'done');
  if (!state.built.length && !state.framed && !state.stats.delivered) return fail(state, 'sellFirst'); // the first lesson is a sale, the build sign appears after it
  const cost = stepCost(state);
  if (state.coins < cost) return fail(state, 'coins');
  if (empties(state) < 1) return fail(state, 'full');
  const s = clone(state), ev = [];
  s.coins -= cost;
  if (!s.framed) {
    // step one: the frame goes up and the crew leaves a gift
    s.framed = true; ev.push({ type: 'framed', id: p.id });
    if (p.id === 'toyshop' && !s.cells.some(x => x?.k === 'gen' && x.g === 'lumber')) {
      // the workshop needs wood: the Sawmill arrives, and the van with a wood order
      const at = s.cells[SAWMILL_AT] ? nearestEmpty(s, SAWMILL_AT) : SAWMILL_AT; s.cells[at] = G('lumber'); ev.push({ type: 'placed', at, x: s.cells[at], why: 'sawmill' });
      if (s.van === false) { s.van = true; s.orders.push(mkOrder(s, 'van', [['crate', 2]], 12, 3)); ev.push({ type: 'newOrder', slot: 'van' }); }
      return ok(s, ev);
    }
    const at = nearestEmpty(s, 31); const c = pickChain(s), t = Math.min(4, 2 + Math.floor(s.built.length / 2));
    s.cells[at] = { k: 'gift', c, t }; ev.push({ type: 'gift', at, c, t, why: 'frame' });
    return ok(s, ev);
  }
  s.framed = false; s.built.push(p.id);
  ev.push({ type: 'built', id: p.id });
  const place = (x, near = 31) => { const at = nearestEmpty(s, near); if (at < 0) return -1; s.cells[at] = x; ev.push({ type: 'placed', at, x }); return at; };
  if (p.id === 'toyshop') {
    const pi = place({ k: 'mach', m: 'press', load: { gear: 0, crate: 0 } });
    // the workshop opens with one metal and one wood part beside the press: the first toy is on the house
    if (pi >= 0) { place(I('gear', 1), pi); place(I('crate', 1), pi); }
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
  // the Workbench lands with the Power Station (early) or the Robot Line (late)
  if (p.id === (s.firstBot === 'late' ? 'robot' : 'power') && s.exp === 'assembly' && bench(s) < 0) { const at = place({ k: 'bench', load: blueprint(s).needs.map(() => null) }); if (at >= 0) ev.push({ type: 'benchArrived', at }); }
  if (p.id === 'robot') s.robot = true;
  if (p.id === 'machine' && s.exp === 'focus') { s.choice = 'machine'; ev.push({ type: 'choose', what: 'machine' }); }
  else if (p.id === 'machine') s.cells.forEach((x, i) => { if (x?.k === 'gen') { x.lv = Math.min(3, (x.lv || 1) + 1); ev.push({ type: 'upgraded', at: i, lv: x.lv }); } });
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
    if (s?.stats && s.stats.swapped === undefined) s.stats.swapped = 0;
    // v0.9.3: production costs coins. Older saves keep their coins and get an empty tab;
    // every producer becomes a pair producer (the only economy now)
    if (s && s.v === 4 && Array.isArray(s.cells)) { if (!Number.isFinite(s.debt)) s.debt = 0; s.spawnMode = 'pair'; for (const x of s.cells) if (x?.k === 'gen') { delete x.spent; x.lv = Math.max(1, Math.min(3, x.lv || 1)); } }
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
  { id: 'pup', name: 'Clockwork Pup', needs: [['gear', 4], ['toy', 3]], perk: 'Fetches a bonus part after every delivery' },
  { id: 'sorter', name: 'Sorter Bot', needs: [['gear', 5], ['crate', 5], ['power', 4]], perk: 'Every pair costs 2 coins less, strays merge up to level 3' },
  { id: 'crane', name: 'Crane Bot', needs: [['crate', 6], ['power', 5], ['toy', 4]], perk: 'Producers never make level 1 parts' },
  { id: 'courier', name: 'Courier Bot', needs: [['toy', 5], ['gear', 6], ['power', 5]], perk: 'Every order pays 25% more' },
  { id: 'lucky', name: 'Lucky Bot', needs: [['gear', 6], ['crate', 6], ['power', 6], ['toy', 5]], perk: 'Golden parts turn up twice as often' },
  { id: 'titan', name: 'Titan Mech', needs: [['gear', 6], ['crate', 6], ['power', 6], ['toy', 6]], perk: 'Special orders come more often' }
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
    ev.push({ type: 'assembled', id: bp.id, name: bp.name, perk: bp.perk, g: golden, at, coins, first: !had, edition: bp.gold });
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
  s.cells[from] = null; s.cells[to] = I(x.c, t, g); s.stats.merges++;
  ev.push({ type: 'wrenched', from, to, c: x.c, t, g });
  see(s, ev, x.c, t, to, g); openAround(s, ev, to);
  return ok(s, ev);
}
export function useTool(state, at) {
  const x = state.cells[at];
  if (x?.k !== 'tool' || x.tool !== 'capsule') return fail(state, 'not_tool');
  const s = clone(state), ev = [{ type: 'capsule', at }]; s.cells[at] = null;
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
