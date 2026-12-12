// Pocket Foundry "Toy Factory": pure board, order and factory rules.
// Every reducer returns { ok, state, events, reason } and never mutates its input.
//
// The loop: merge parts -> feed a metal part + a wood part into the Toy Press ->
// merge toys -> trucks buy parts and toys -> coins build the next factory
// building -> each building changes the board (new machine, new producer,
// automation, upgrades, more trucks, sealed crates to discover).
export const COLS = 7, ROWS = 9, N = COLS * ROWS, MAX_TIER = 7;
export const VERSION = '0.6.0';
export const SAVE_KEY = 'pocket-foundry-v6';

export const CHAINS = {
  gear: { gen: 'toolbox', names: ['Hex Nut', 'Bolt', 'Brass Gear', 'Twin Gears', 'Gearbox', 'Steam Engine', 'Golden Turbine'] },
  crate: { gen: 'lumber', names: ['Plank', 'Plank Bundle', 'Crate', 'Iron Crate', 'Cargo Crate', 'Container', 'Treasure Chest'] },
  power: { gen: 'charger', names: ['Copper Spool', 'Battery', 'Light Bulb', 'Battery Pack', 'Dynamo', 'Tesla Coil', 'Energy Core'] },
  toy: { gen: null, names: ['Toy Blocks', 'Spinning Top', 'Rubber Duck', 'Wind-up Car', 'Tin Robot', 'Toy Train', 'Toy Rocket'] }
};
export const CHAIN_ORDER = ['gear', 'crate', 'toy', 'power'];
export const GENS = { toolbox: 'gear', lumber: 'crate', charger: 'power' };
export const PRESS_INPUTS = ['gear', 'crate'];
export const LEVEL_XP = [0, 6, 18, 36, 62, 96, 140, 195, 260, 340, 430, 540, 660, 800, 960, 1140, 1340, 1560, 1800, 2060];

// The factory grows one building at a time. Each one changes how the board plays.
export const PROJECTS = [
  { id: 'toyshop', name: 'Toy Workshop', cost: 45, does: 'Adds the Toy Press' },
  { id: 'power', name: 'Power Station', cost: 140, does: 'Powers the press: bigger toys' },
  { id: 'robot', name: 'Robot Line', cost: 300, does: 'New parts merge themselves' },
  { id: 'machine', name: 'Machine Shop', cost: 540, does: 'Upgrades every producer' },
  { id: 'warehouse', name: 'Warehouse', cost: 820, does: 'A third truck, sealed crates' },
  { id: 'rocket', name: 'Rocket Tower', cost: 1150, does: 'Finish the Toy Factory' }
];
export const itemName = (c, t) => CHAINS[c].names[t - 1];
export const value = t => 2 ** (t - 1); // in tier-1 units

const I = (c, t) => ({ k: 'item', c, t });
const B = (c, t, hp = 1) => (hp > 1 ? { k: 'box', c, t, hp } : { k: 'box', c, t });
const G = (g, lv = 1) => ({ k: 'gen', g, lv });

// The opening board is authored: an obvious first pair next to the first
// order, a second pair one step away, both producers in reach, and mystery
// boxes around the pairs so the first merges already reveal something.
const LAYOUT = [
  ['c1', 'c1', '.', 'B:g1', '.', 'g1', '.'],
  ['Gl', 'c2', 'c2', '.', 'B:p1', 'g1', '.'],
  ['.', 'B:c1', '.', '.', '.', '.', 'c1'],
  ['B:g1', '.', 'Gt', '.', 'c1', '.', 'B:c2'],
  ['c1', '.', '.', 'g3', '.', 'B:c3', '.'],
  ['.', 'g1', '.', 'B:c1', '.', 'g1', '.'],
  ['.', 'B:c2', 'c2', '.', 'B:g3', '.', '.'],
  ['B:c1', '.', '.', 'g1', 'c1', '.', 'B:g2'],
  ['.', 'B:g1', '.', 'B:c3', '.', '.', 'B:c1']
];
function parse(tok) {
  if (tok === '.') return null;
  if (tok === 'Gl') return G('lumber'); if (tok === 'Gt') return G('toolbox');
  const box = tok.startsWith('B:'); const s = box ? tok.slice(2) : tok;
  const c = { g: 'gear', c: 'crate', p: 'power', t: 'toy' }[s[0]], t = +s.slice(1);
  return box ? B(c, t) : I(c, t);
}

export function createState() {
  const s = {
    v: 2, cells: LAYOUT.flat().map(parse), coins: 0, xp: 0, level: 1, seen: {}, built: [], powered: false, robot: false,
    orders: [], orderSeq: 0, seed: 12345,
    stats: { merges: 0, spawns: 0, delivered: 0, reveals: 0, recycled: 0, toys: 0, robot: 0, gifts: 0, toyOrders: 0 }
  };
  for (const x of s.cells) if (x?.k === 'item') s.seen[x.c + x.t] = true;
  // Scripted first orders, each exactly one merge away: two Hex Nuts make the
  // Bolt the truck wants; two Plank Bundles make the Crate the van wants.
  s.orders = [mkOrder(s, 'truck', [['gear', 2]], 6, 3), mkOrder(s, 'van', [['crate', 3]], 10, 4)];
  return s;
}
function mkOrder(s, slot, needs, reward, xp) { return { id: ++s.orderSeq, slot, needs: needs.map(([c, t]) => ({ c, t })), reward, xp }; }
function rand(s) { s.seed = (s.seed * 16807) % 2147483647; return s.seed / 2147483647; }
export const slotsFor = s => s.built.includes('warehouse') ? ['truck', 'van', 'pickup'] : ['truck', 'van'];
export const nextProject = s => PROJECTS[s.built.length] || null;
export const press = s => s.cells.findIndex(x => x?.k === 'mach');

const clone = s => structuredClone(s);
const ok = (state, events = []) => ({ ok: true, state, events });
const fail = (state, reason) => ({ ok: false, state, events: [], reason });
export const rc = i => [Math.floor(i / COLS), i % COLS];
export const neighbours = i => { const [r, c] = rc(i); return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => y >= 0 && y < ROWS && x >= 0 && x < COLS).map(([y, x]) => y * COLS + x); };
export const canMerge = (a, b) => !!a && !!b && a.k === 'item' && b.k === 'item' && a.c === b.c && a.t === b.t && a.t < MAX_TIER;
const sealed = x => x?.k === 'box' || x?.k === 'gift';

function see(s, ev, c, t, at) {
  if (s.seen[c + t]) return;
  s.seen[c + t] = true; const coins = t >= 2 ? t : 0; s.coins += coins;
  ev.push({ type: 'discovered', c, t, at, coins });
}
// Merge b into a cell; nearby mystery boxes open, iron-bound ones crack first.
function mergeInto(s, ev, from, to, robot = false) {
  const a = s.cells[from], t = a.t + 1;
  s.cells[from] = null; s.cells[to] = I(a.c, t); s.stats.merges++;
  if (robot) s.stats.robot++;
  ev.push({ type: 'merged', from, to, c: a.c, t, robot });
  see(s, ev, a.c, t, to);
  for (const n of neighbours(to)) {
    const x = s.cells[n]; if (x?.k !== 'box') continue;
    if ((x.hp || 1) > 1) { s.cells[n] = { ...x, hp: x.hp - 1 }; if (s.cells[n].hp === 1) delete s.cells[n].hp; ev.push({ type: 'cracked', at: n }); continue; }
    s.cells[n] = I(x.c, x.t); s.stats.reveals++;
    ev.push({ type: 'revealed', at: n, c: x.c, t: x.t });
    see(s, ev, x.c, x.t, n);
  }
}

// Drag a piece from one cell to another: merge, feed the press, move or swap.
export function drop(state, from, to) {
  if (from === to) return fail(state, 'same');
  const a = state.cells[from], b = state.cells[to];
  if (!a || sealed(a)) return fail(state, 'empty');
  if (sealed(b)) return fail(state, 'boxed');
  if (b?.k === 'mach' && a.k === 'item') return feed(state, from, to);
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
function robotChain(s, ev, at) {
  let cur = at;
  while (true) {
    const x = s.cells[cur]; if (x?.k !== 'item' || x.t >= ROBOT_MAX) return;
    const [r0, c0] = rc(cur); let best = -1, bd = Infinity;
    s.cells.forEach((y, i) => { if (i !== cur && canMerge(x, y)) { const [r, c] = rc(i); const d = Math.abs(r - r0) + Math.abs(c - c0); if (d < bd) { bd = d; best = i; } } });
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
  const p = s.cells[at]; p.load[a.c] = a.t; s.cells[from] = null;
  ev.push({ type: 'fed', from, at, c: a.c, t: a.t });
  if (p.load.gear && p.load.crate) {
    const t = Math.min(MAX_TIER, Math.min(p.load.gear, p.load.crate) + (s.powered ? 1 : 0));
    p.load = { gear: 0, crate: 0 };
    const to = nearestEmpty(s, at); // never -1: the fed cell just emptied
    s.cells[to] = I('toy', t); s.stats.toys++;
    ev.push({ type: 'pressed', at, to, c: 'toy', t });
    see(s, ev, 'toy', t, to);
  }
  return ok(s, ev);
}

// Tap a producer: a part lands in the nearest empty cell. Upgraded producers
// (Machine Shop) often skip the first tier, so there is less tapping.
export function spawn(state, at) {
  const g = state.cells[at];
  if (!g || g.k !== 'gen') return fail(state, 'not_gen');
  const target = nearestEmpty(state, at);
  if (target < 0) return fail(state, 'full');
  const s = clone(state); const c = GENS[g.g];
  const r = rand(s);
  const t = g.lv >= 2 ? (r < 0.1 ? 3 : r < 0.5 ? 2 : 1) : (r < 0.12 ? 2 : 1);
  s.cells[target] = I(c, t); s.stats.spawns++;
  const ev = [{ type: 'spawned', from: at, to: target, c, t }];
  see(s, ev, c, t, target);
  if (s.robot) robotChain(s, ev, target);
  return ok(s, ev);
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
    const i = s.cells.findIndex((x, k) => !used.has(k) && x?.k === 'item' && x.c === n.c && x.t === n.t);
    if (i < 0) return null; used.add(i); out.push(i);
  }
  return out;
}

export function deliver(state, orderId) {
  const o = state.orders.find(x => x.id === orderId);
  if (!o) return fail(state, 'no_order');
  const cells = orderCells(state, o);
  if (!cells) return fail(state, 'missing');
  const s = clone(state), ev = [{ type: 'delivered', order: o, cells }];
  for (const i of cells) s.cells[i] = null;
  s.coins += o.reward; s.xp += o.xp; s.stats.delivered++;
  while (s.level < LEVEL_XP.length && s.xp >= LEVEL_XP[s.level]) {
    s.level++; ev.push({ type: 'levelUp', level: s.level });
    // every level-up drops a gift crate: tap it to open
    const at = nearestEmpty(s, 31);
    if (at >= 0) { const chains = available(s).filter(c => c !== 'toy' || s.built.includes('toyshop')); const c = chains[Math.floor(rand(s) * chains.length)]; const t = Math.min(5, 2 + Math.floor(s.level / 4)); s.cells[at] = { k: 'gift', c, t }; ev.push({ type: 'gift', at, c, t }); }
  }
  s.orders = s.orders.filter(x => x.id !== orderId);
  s.orders.push(nextOrder(s, o.slot));
  return ok(s, ev);
}
export function open(state, at) {
  const x = state.cells[at];
  if (x?.k !== 'gift') return fail(state, 'not_gift');
  const s = clone(state), ev = [];
  s.cells[at] = I(x.c, x.t); s.stats.gifts++;
  ev.push({ type: 'opened', at, c: x.c, t: x.t }); see(s, ev, x.c, x.t, at);
  return ok(s, ev);
}

const available = s => ['gear', 'crate', ...(s.built.includes('toyshop') ? ['toy'] : []), ...(s.built.includes('power') ? ['power'] : [])];
// Orders follow the level, ask for one to three merges of work, and favour toys
// once the press exists (they pay best).
export function nextOrder(s, slot) {
  const chains = available(s);
  const needs = [];
  if (s.built.includes('toyshop') && s.stats.toyOrders === 0) needs.push(['toy', s.powered ? 2 : 1]); // first toy order: one press away
  else {
    const count = s.level >= 4 && rand(s) < 0.4 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const c = chains.includes('toy') && rand(s) < 0.45 ? 'toy' : chains.filter(x => x !== 'toy')[Math.floor(rand(s) * (chains.length - (chains.includes('toy') ? 1 : 0)))];
      const top = c === 'toy' ? Math.min(MAX_TIER, 1 + Math.floor(s.level * 0.45)) : Math.min(MAX_TIER, 2 + Math.floor(s.level * 0.55));
      const lo = c === 'toy' ? (s.powered ? 2 : 1) : 2;
      needs.push([c, lo + Math.floor(rand(s) * (top - lo + 1))]);
    }
  }
  if (needs.some(([c]) => c === 'toy')) s.stats.toyOrders++;
  const units = needs.reduce((n, [c, t]) => n + value(t) * (c === 'toy' ? 2 : 1), 0);
  const toyBonus = needs.some(([c]) => c === 'toy') ? 4 : 0;
  return mkOrder(s, slot, needs, Math.round(units * 3 + 2 + toyBonus), Math.max(2, Math.round(units * 1.1)));
}

// Spend coins on the next building. Each one lands something on the board.
export function build(state) {
  const p = nextProject(state);
  if (!p) return fail(state, 'done');
  if (state.coins < p.cost) return fail(state, 'coins');
  if (empties(state) < 1) return fail(state, 'full');
  const s = clone(state), ev = [];
  s.coins -= p.cost; s.built.push(p.id);
  ev.push({ type: 'built', id: p.id });
  const place = (x, near = 31) => { const at = nearestEmpty(s, near); if (at < 0) return -1; s.cells[at] = x; ev.push({ type: 'placed', at, x }); return at; };
  if (p.id === 'toyshop') place({ k: 'mach', m: 'press', load: { gear: 0, crate: 0 } });
  if (p.id === 'power') {
    s.powered = true; const pi = press(s); if (pi >= 0) ev.push({ type: 'powered', at: pi });
    const g = place(G('charger')); if (g >= 0) { place(B('power', 2), g); place(B('power', 3), g); }
    // power orders join: refresh one waiting order so it shows up at once
    // a powered press makes Spinning Tops and up, so waiting Toy Blocks orders become power orders
    s.orders = s.orders.map((o, k) => (k === s.orders.length - 1 || o.needs.some(n => n.c === 'toy' && n.t === 1)) ? (ev.push({ type: 'newOrder', slot: o.slot }), mkOrder(s, o.slot, [['power', 2]], 9, 4)) : o);
  }
  if (p.id === 'robot') s.robot = true;
  if (p.id === 'machine') s.cells.forEach((x, i) => { if (x?.k === 'gen') { x.lv = 2; ev.push({ type: 'upgraded', at: i }); } });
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
  const s = clone(state); s.cells[at] = null; s.coins += x.t; s.stats.recycled++;
  return ok(s, [{ type: 'recycled', at, c: x.c, t: x.t, coins: x.t }]);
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
    if (!s || s.v !== 2 || !Array.isArray(s.cells) || s.cells.length !== N || !Array.isArray(s.orders) || !Array.isArray(s.built)) return null;
    const tierOk = x => CHAINS[x.c] && Number.isInteger(x.t) && x.t >= 1 && x.t <= MAX_TIER;
    for (const x of s.cells) {
      if (x === null) continue;
      if (x.k === 'gen') { if (!GENS[x.g]) return null; }
      else if (x.k === 'mach') { if (x.m !== 'press' || !x.load) return null; }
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
