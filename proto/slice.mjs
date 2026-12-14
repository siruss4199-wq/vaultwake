// Shared gameplay for the three creative-direction prototypes: the first minute of
// Pocket Foundry (make parts, merge, deliver to the Toy Workshop, then a truck order).
// Each direction renders and animates it in its own way; the rules are identical, so
// the comparison is about presentation and feel, not content.
export const NAMES = {
  gear1: 'Hex Nut', gear2: 'Bolt', gear3: 'Brass Gear', gear4: 'Gear Pair',
  crate1: 'Plank', crate2: 'Plank Bundle', crate3: 'Crate', crate4: 'Iron Crate'
};
export const GEN_OF = { toolbox: 'gear', lumber: 'crate' };

export function createSlice({ cols, rows, gens, items, walls = [], charges = 6 }) {
  const N = cols * rows, cells = Array(N).fill(null), subs = {};
  gens.forEach(g => { cells[g.i] = { k: 'gen', g: g.kind, n: charges }; });
  items.forEach(it => { cells[it.i] = { k: 'item', c: it.c, t: it.t }; });
  walls.forEach(i => { cells[i] = { k: 'wall' }; });
  const goals = [
    { id: 'toyshop', name: 'Toy Workshop', needs: [{ c: 'crate', t: 2 }, { c: 'gear', t: 3 }], done: [false, false] },
    { id: 'order', name: 'Truck order', needs: [{ c: 'gear', t: 2 }, { c: 'crate', t: 1 }], done: [false, false], reward: 12 }
  ];
  const S = { cols, rows, N, cells, goal: 0, goals, coins: 15, made: 0, merges: 0 };
  const emit = (e, d) => (subs[e] || []).forEach(f => f(d));
  const rc = i => [Math.floor(i / cols), i % cols];
  const nearestEmpty = from => { const [r0, c0] = rc(from); let best = -1, bd = 1e9; for (let i = 0; i < N; i++) if (!cells[i]) { const [r, c] = rc(i), d = Math.abs(r - r0) + Math.abs(c - c0) + (r < r0 ? 0.1 : 0); if (d < bd) { bd = d; best = i; } } return best; };
  const isItem = i => cells[i]?.k === 'item';
  const canMerge = (a, b) => a !== b && isItem(a) && isItem(b) && cells[a].c === cells[b].c && cells[a].t === cells[b].t && cells[a].t < 7;
  const cur = () => goals[S.goal];
  const need = it => { const g = cur(); if (!g) return -1; return g.needs.findIndex((n, k) => !g.done[k] && n.c === it.c && n.t === it.t); };
  const api = {
    S, on: (e, f) => { (subs[e] ||= []).push(f); }, rc, canMerge, need, cur, NAMES,
    make(i) {
      const g = cells[i]; if (g?.k !== 'gen') return null;
      if (g.n <= 0) { emit('empty', { i }); return null; }
      const to = nearestEmpty(i); if (to < 0) { emit('full', { i }); return null; }
      g.n--; S.made++; cells[to] = { k: 'item', c: GEN_OF[g.g], t: 1 };
      emit('make', { from: i, to, item: cells[to], left: g.n });
      if (g.n === 0) setTimeout(() => { g.n = charges; emit('recharge', { i }); }, 9000);
      return to;
    },
    drop(a, b) {
      if (a === b || !isItem(a)) return 'none';
      if (canMerge(a, b)) { const it = { k: 'item', c: cells[b].c, t: cells[b].t + 1 }; cells[a] = null; cells[b] = it; S.merges++; emit('merge', { from: a, at: b, item: it }); return 'merge'; }
      if (!cells[b]) { cells[b] = cells[a]; cells[a] = null; emit('move', { from: a, to: b }); return 'move'; }
      if (cells[b].k === 'item') { const t = cells[b]; cells[b] = cells[a]; cells[a] = t; emit('swap', { a, b }); return 'swap'; }
      return 'none';
    },
    deliver(i) {
      if (!isItem(i)) return -1; const k = need(cells[i]); if (k < 0) { emit('reject', { i }); return -1; }
      const g = cur(), item = cells[i]; cells[i] = null; g.done[k] = true; emit('deliver', { i, k, item, goal: g });
      if (g.done.every(Boolean)) { if (g.reward) S.coins += g.reward; emit('complete', { goal: g }); S.goal++; if (cur()) emit('goal', { goal: cur() }); }
      return k;
    },
    // what a first-time player should do next (one suggestion, no text)
    hint() {
      const g = cur(); if (!g) return null;
      for (let i = 0; i < N; i++) if (isItem(i) && need(cells[i]) >= 0) return { k: 'deliver', i };
      const want = g.needs.filter((n, k) => !g.done[k]);
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (canMerge(i, j) && want.some(n => n.c === cells[i].c && n.t > cells[i].t)) return { k: 'merge', a: i, b: j };
      for (const n of want) { const gi = cells.findIndex(x => x?.k === 'gen' && GEN_OF[x.g] === n.c && x.n > 0); if (gi >= 0) return { k: 'make', i: gi }; }
      return null;
    }
  };
  return api;
}
