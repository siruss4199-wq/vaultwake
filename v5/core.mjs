// Pocket Foundry "Toy Factory" vertical slice: pure board + order rules.
// Every function returns { ok, state, events, reason } and never mutates input.
export const COLS = 7, ROWS = 9, N = COLS * ROWS, MAX_TIER = 7;
export const VERSION = '0.5.0-slice';
export const SAVE_KEY = 'pocket-foundry-v3';

export const CHAINS = {
  gear: { gen: 'toolbox', names: ['Hex Nut', 'Bolt', 'Brass Gear', 'Twin Gears', 'Gearbox', 'Steam Engine', 'Golden Turbine'] },
  crate: { gen: 'lumber', names: ['Plank', 'Plank Bundle', 'Crate', 'Iron Crate', 'Cargo Crate', 'Container', 'Treasure Chest'] },
  power: { gen: 'charger', names: ['Copper Spool', 'Battery', 'Light Bulb', 'Battery Pack', 'Dynamo', 'Tesla Coil', 'Energy Core'] }
};
export const GENS = { toolbox: 'gear', lumber: 'crate', charger: 'power' };
export const LEVEL_XP = [0, 6, 16, 30, 50, 76, 110, 150, 200, 260];
export const itemName = (c, t) => CHAINS[c].names[t - 1];
export const value = t => 2 ** (t - 1); // in tier-1 units

const I = (c, t) => ({ k: 'item', c, t });
const B = (c, t) => ({ k: 'box', c, t });
const G = g => ({ k: 'gen', g });

// The opening board is authored, not random: an obvious first pair next to the
// first order, a second pair one step away, generators in reach, and mystery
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
  if (tok === 'Gl') return G('lumber'); if (tok === 'Gt') return G('toolbox'); if (tok === 'Gc') return G('charger');
  const box = tok.startsWith('B:'); const s = box ? tok.slice(2) : tok;
  const c = { g: 'gear', c: 'crate', p: 'power' }[s[0]], t = +s.slice(1);
  return box ? B(c, t) : I(c, t);
}

export function createState() {
  const s = {
    v: 1, cells: LAYOUT.flat().map(parse), coins: 0, xp: 0, level: 1,
    seen: {},
    orders: [], orderSeq: 0, seed: 12345, stats: { merges: 0, spawns: 0, delivered: 0, reveals: 0, recycled: 0 }
  };
  for (const x of s.cells) if (x?.k === 'item') s.seen[x.c + x.t] = true;
  // Scripted first orders, each exactly one merge away: two Hex Nuts make the
  // Bolt the truck wants; two Plank Bundles make the Crate the van wants.
  s.orders = [mkOrder(s, 'truck', [['gear', 2]], 6, 3), mkOrder(s, 'van', [['crate', 3]], 10, 4)];
  return s;
}
function mkOrder(s, slot, needs, reward, xp) { return { id: ++s.orderSeq, slot, needs: needs.map(([c, t]) => ({ c, t })), reward, xp }; }
function rand(s) { s.seed = (s.seed * 16807) % 2147483647; return s.seed / 2147483647; }

const clone = s => structuredClone(s);
const ok = (state, events = []) => ({ ok: true, state, events });
const fail = (state, reason) => ({ ok: false, state, events: [], reason });
export const rc = i => [Math.floor(i / COLS), i % COLS];
export const neighbours = i => { const [r, c] = rc(i); return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => y >= 0 && y < ROWS && x >= 0 && x < COLS).map(([y, x]) => y * COLS + x); };
export const canMerge = (a, b) => !!a && !!b && a.k === 'item' && b.k === 'item' && a.c === b.c && a.t === b.t && a.t < MAX_TIER;

// Drag a piece from one cell to another: merge, move or swap.
export function drop(state, from, to) {
  if (from === to) return fail(state, 'same');
  const a = state.cells[from], b = state.cells[to];
  if (!a || a.k === 'box') return fail(state, 'empty');
  if (b?.k === 'box') return fail(state, 'boxed');
  const s = clone(state), ev = [];
  if (canMerge(a, b)) {
    const t = a.t + 1;
    s.cells[from] = null; s.cells[to] = I(a.c, t); s.stats.merges++;
    ev.push({ type: 'merged', from, to, c: a.c, t });
    const key = a.c + t;
    if (!s.seen[key]) { s.seen[key] = true; ev.push({ type: 'discovered', c: a.c, t, at: to }); }
    // Merging next to a mystery box opens it.
    for (const n of neighbours(to)) if (s.cells[n]?.k === 'box') {
      const x = s.cells[n]; s.cells[n] = I(x.c, x.t); s.stats.reveals++;
      ev.push({ type: 'revealed', at: n, c: x.c, t: x.t });
      if (!s.seen[x.c + x.t]) { s.seen[x.c + x.t] = true; ev.push({ type: 'discovered', c: x.c, t: x.t, at: n }); }
    }
    return ok(s, ev);
  }
  if (a.k === 'item' && b?.k === 'item' && a.c === b.c && a.t === b.t) return fail(state, 'max');
  s.cells[to] = a; s.cells[from] = b ?? null;
  ev.push({ type: b ? 'swapped' : 'moved', from, to });
  return ok(s, ev);
}

// Tap a generator: a tier-1 part (sometimes tier 2) lands in the nearest empty cell.
export function spawn(state, at) {
  const g = state.cells[at];
  if (!g || g.k !== 'gen') return fail(state, 'not_gen');
  const target = nearestEmpty(state, at);
  if (target < 0) return fail(state, 'full');
  const s = clone(state); const c = GENS[g.g];
  const t = rand(s) < 0.12 ? 2 : 1;
  s.cells[target] = I(c, t); s.stats.spawns++;
  const ev = [{ type: 'spawned', from: at, to: target, c, t }];
  if (!s.seen[c + t]) { s.seen[c + t] = true; ev.push({ type: 'discovered', c, t, at: target }); }
  return ok(s, ev);
}
export function nearestEmpty(s, at) {
  const [r0, c0] = rc(at); let best = -1, bd = Infinity;
  s.cells.forEach((x, i) => { if (x) return; const [r, c] = rc(i); const d = Math.abs(r - r0) + Math.abs(c - c0) + (r > r0 ? 0.1 : 0); if (d < bd) { bd = d; best = i; } });
  return best;
}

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
    if (s.level === 2) { const at = nearestEmpty(s, 31); if (at >= 0) { s.cells[at] = G('charger'); ev.push({ type: 'newGen', g: 'charger', at }); } }
  }
  s.orders = s.orders.filter(x => x.id !== orderId);
  s.orders.push(nextOrder(s, o.slot));
  return ok(s, ev);
}

// Orders follow the player's level and stay one or two merges ahead of what exists.
export function nextOrder(s, slot) {
  const chains = s.level >= 2 ? ['gear', 'crate', 'power'] : ['gear', 'crate'];
  const top = Math.min(MAX_TIER, 2 + Math.floor(s.level * 0.7));
  const count = s.level >= 3 && rand(s) < 0.45 ? 2 : 1;
  const needs = [];
  for (let k = 0; k < count; k++) { const c = chains[Math.floor(rand(s) * chains.length)]; const t = 2 + Math.floor(rand(s) * (top - 1)); needs.push([c, Math.min(t, top)]); }
  const units = needs.reduce((n, [, t]) => n + value(t), 0);
  return mkOrder(s, slot, needs, Math.round(units * 3 + 2), Math.max(2, Math.round(units * 1.2)));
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
    if (!s || s.v !== 1 || !Array.isArray(s.cells) || s.cells.length !== N || !Array.isArray(s.orders)) return null;
    for (const x of s.cells) {
      if (x === null) continue;
      if (x.k === 'gen' ? !GENS[x.g] : !(CHAINS[x.c] && Number.isInteger(x.t) && x.t >= 1 && x.t <= MAX_TIER && (x.k === 'item' || x.k === 'box'))) return null;
    }
    if (!Number.isFinite(s.coins) || !Number.isFinite(s.xp) || !Number.isInteger(s.level)) return null;
    return s;
  } catch { return null; }
}
