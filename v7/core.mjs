// Pocket Foundry: Living Factory. The rules, with no drawing in them, so whole sessions can be simulated.
//
// A hall is a grid of machine slots along one belt. Every family has a job:
//   shape   decides WHICH product rolls off (best machine) and HOW MANY (all shape machines together)
//   finish, parts, wrap   make products worth more, but only as many as those machines can keep up with:
//           the rest roll past unfinished. That is the bottleneck, and you can see it on the belt.
//   motor   makes the machines next to it work faster, so where it stands matters
export const VERSION = '2.0.0-rc.1', MAXT = 5;
export const HALLS = [
  { id: 'toys', name: 'Toy Works', fam: ['press', 'paint', 'fit'], worth: 1 },
  { id: 'plush', name: 'Plush Loft', fam: ['cut', 'dye', 'sew'], worth: 40 },
  { id: 'glass', name: 'Glass Hall', fam: ['blow', 'tint', 'tune'], worth: 1600 },
  { id: 'candy', name: 'Candy Kitchen', fam: ['cook', 'swirl', 'top'], worth: 64000, heat: 1 }, // cookers side by side share their heat
  { id: 'show', name: 'Grand Assembly', fam: ['pack', 'light'], worth: 2.6e6, sets: 1 } // builds sets out of what the other four make
];
export const COLS = 3, SIZES = [4, 6, 9, 12];
export const slotsOf = size => size === 0 ? [0, 1, 3, 4] : Array.from({ length: SIZES[size] }, (_, i) => i);
const next = i => [i - 3, i + 3, i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1], diag = i => [i % 3 ? i - 4 : -1, i % 3 < 2 ? i - 2 : -1, i % 3 ? i + 2 : -1, i % 3 < 2 ? i + 4 : -1];
export const CAP = [0, 1, 2.1, 4.4, 9.2, 19.4], BOOST = [0, .3, .45, .65, .9, 1.25], WORTH = [1, 3, 8, 20, 48, 110], MULT = [.8, .6, .5];

// Every order asks for something the hall can almost make. What it pays is a new ability more often than money.
// need: [shape, finish, parts, wrap] levels; rate: so many a second; clean: hardly anything may roll past unfinished; drive: so many machines sped up by motors; warm: so many cookers sharing heat
const o = (need, give, x) => ({ need, give, ...x });
export const ORDERS = [
  [o([2, 0, 0, 0], 'fam:paint'), o([2, 1, 0, 0], 'room'), o([2, 2, 0, 0], 'fam:fit'), o([3, 2, 0, 0], 'pick'), o([3, 2, 1, 0], 'fam:motor'), o([3, 0, 0, 0], 'drone', { drive: 3 }), o([3, 3, 2, 0], 'pick'), o([3, 0, 0, 0], 'pick', { rate: 5 }), o([3, 3, 3, 0], 'style', { clean: 1 }), o([4, 3, 3, 0], 'pick'), o([4, 4, 3, 0], 'pick'), o([4, 0, 0, 0], 'pick', { rate: 9 }), o([4, 4, 4, 0], 'hall', { clean: 1 }), o([5, 4, 4, 0], 'pick'), o([5, 0, 0, 0], 'pick', { rate: 20 }), o([5, 5, 4, 0], 'pick', { clean: 1 }), o([5, 5, 5, 0], 'both')],
  [o([2, 0, 0, 0], 'fam:dye'), o([2, 2, 0, 0], 'fam:sew'), o([3, 2, 1, 0], 'pick'), o([3, 2, 2, 0], 'foreman'), o([3, 3, 2, 0], 'fam:wrap'), o([3, 3, 2, 1], 'pick', { clean: 1 }), o([3, 0, 0, 0], 'pick', { drive: 5 }), o([4, 3, 3, 1], 'drone'), o([4, 0, 0, 0], 'style', { rate: 9 }), o([4, 3, 3, 2], 'pick'), o([4, 4, 3, 2], 'pick'), o([4, 4, 4, 3], 'pick', { clean: 1 }), o([5, 4, 4, 3], 'hall'), o([5, 0, 0, 0], 'pick', { rate: 18 }), o([5, 4, 4, 4], 'pick'), o([5, 5, 4, 4], 'pick', { clean: 1 }), o([5, 5, 5, 5], 'both')],
  [o([2, 0, 0, 0], 'fam:tint'), o([2, 2, 0, 0], 'fam:tune'), o([3, 2, 1, 0], 'pick'), o([3, 2, 2, 1], 'foreman'), o([3, 0, 0, 0], 'pick', { rate: 6 }), o([3, 3, 2, 1], 'pick', { clean: 1 }), o([3, 3, 3, 2], 'style'), o([4, 3, 3, 2], 'pick'), o([4, 0, 0, 0], 'pick', { drive: 6 }), o([4, 0, 0, 0], 'pick', { rate: 12 }), o([4, 4, 3, 2], 'drone'), o([4, 4, 4, 3], 'pick', { clean: 1 }), o([5, 4, 4, 3], 'pick'), o([5, 5, 4, 4], 'hall'), o([5, 0, 0, 0], 'pick', { rate: 20 }), o([5, 5, 5, 4], 'pick', { clean: 1 }), o([5, 5, 5, 5], 'both')],
  [o([2, 0, 0, 0], 'fam:swirl'), o([3, 2, 0, 0], 'fam:top'), o([3, 0, 0, 0], 'pick', { warm: 2 }), o([3, 2, 1, 1], 'foreman'), o([3, 3, 2, 2], 'pick'), o([3, 0, 0, 0], 'pick', { rate: 8 }), o([3, 3, 3, 2], 'style', { clean: 1 }), o([4, 3, 3, 3], 'pick'), o([4, 0, 0, 0], 'pick', { warm: 4 }), o([4, 4, 3, 3], 'pick'), o([4, 0, 0, 0], 'pick', { rate: 16 }), o([4, 4, 4, 4], 'pick', { clean: 1 }), o([5, 4, 4, 4], 'hall'), o([5, 0, 0, 0], 'pick', { rate: 26 }), o([5, 5, 5, 4], 'pick', { clean: 1 }), o([5, 5, 5, 5], 'both')],
  [o([2, 0, 0, 0], 'fam:light'), o([2, 2, 0, 0], 'foreman'), o([3, 2, 0, 1], 'pick'), o([3, 0, 0, 0], 'pick', { rate: 5 }), o([3, 3, 0, 2], 'pick', { clean: 1 }), o([3, 3, 0, 3], 'style'), o([4, 3, 0, 3], 'pick'), o([4, 0, 0, 0], 'pick', { drive: 6 }), o([4, 4, 0, 3], 'pick'), o([4, 4, 0, 4], 'pick', { clean: 1 }), o([5, 4, 0, 4], 'pick'), o([5, 0, 0, 0], 'pick', { rate: 13 }), o([5, 5, 0, 5], 'finale')]
];
// After the carousel every hall sets two masterpieces. They cannot be bought: the floor has to be laid out for them.
// max: at most so many machines; still: no motors. Targets are 40-70% of the best layout a search finds (tests/v7-core).
const all = [5, 5, 5, 0], set = [5, 5, 0, 0], mp = (x, need = all) => o(need, 'gold', { clean: 1, master: 1, ...x });
export const MASTER = [[mp({ max: 6, rate: 28 }), mp({ still: 1, rate: 38 })], [mp({ rate: 65 }), mp({ max: 6, rate: 25 })], [mp({ still: 1, rate: 38 }), mp({ rate: 85 })], [mp({ still: 1, rate: 28 }), mp({ max: 8, rate: 30 })], [mp({ max: 6, rate: 30 }, set), mp({ rate: 45 }, set)]];
// One lasting choice per hall. Both options are good; they lead to different floors.
export const STYLES = [
  [{ id: 'chute', name: 'Second chute', text: 'Half as many toys again. Needs more painters and fitters.' }, { id: 'double', name: 'Double hands', text: 'Painters and fitters handle twice as many toys. Frees slots.' }],
  [{ id: 'drive', name: 'Long drive', text: 'Motors also reach corner to corner.' }, { id: 'pad', name: 'Golden slot', text: 'The middle slot makes its machine work three times as fast.' }],
  [{ id: 'chute', name: 'Second furnace', text: 'Half as many pieces again. Needs more tinting and tuning.' }, { id: 'double', name: 'Double hands', text: 'Tinters and tuners handle twice as many pieces. Frees slots.' }],
  [{ id: 'heat', name: 'Brick ovens', text: 'Cookers side by side share twice the heat.' }, { id: 'first', name: 'First class', text: 'Every new machine arrives one level higher.' }],
  [{ id: 'double', name: 'Double hands', text: 'Lights and wrapping handle twice as many sets. Frees slots.' }, { id: 'drive', name: 'Long drive', text: 'Motors also reach corner to corner.' }]
];
const hall = open => ({ open, size: 0, u: [], n: {}, fam: [], o: 0, k: 0, gold: 0, want: 0, gift: null, style: [], auto: 0, room: 0, made: 0 });
export function newGame() { const s = { v: 1, coins: 0, t: 0, view: 0, id: 1, halls: [hall(1), hall(0), hall(0), hall(0), hall(0)], drone: 0, seen: {}, done: 0, merges: 0, buys: 0, fest: 0, earned: 0, last: 0 }; begin(s, 0); return s; }
function begin(s, h) { const H = s.halls[h]; H.open = 1; H.fam = [HALLS[h].fam[0]]; if (h) H.fam.push('motor'); if (h > 1) H.fam.push('wrap'); add(s, h, HALLS[h].fam[0], 1, h ? 0 : 3); add(s, h, HALLS[h].fam[0], 1, h ? 1 : 4); order(s, h); }
export const has = (H, x) => (H.style || []).includes(x);
export const roleOf = (h, f) => f === 'wrap' ? 3 : f === 'motor' ? 4 : HALLS[h].fam.indexOf(f);
export const famOf = (h, role) => role === 3 ? 'wrap' : HALLS[h].fam[role];
export const at = (H, i) => H.u.find(u => u.s === i), free = H => slotsOf(H.size).filter(i => !at(H, i)), byId = (H, id) => H.u.find(u => u.id === id);
export const twin = (a, b) => a && b && a !== b && a.f === b.f && a.t === b.t && a.t < MAXT;
export const best = (H, f) => H.u.reduce((a, u) => u.f === f && u.t > a ? u.t : a, 0);

// ---------------------------------------------------------------- what the hall makes
export const reach = (H, i) => [...next(i), ...(has(H, 'drive') ? diag(i) : [])].filter(j => j >= 0 && slotsOf(H.size).includes(j));
export const PAD = 4;
export const warmBy = (H, h, u) => HALLS[h].heat && u.f === HALLS[h].fam[0] ? next(u.s).filter(j => at(H, j)?.f === u.f).length : 0;
export function speed(H, u, h = 0) { let b = 1 + warmBy(H, h, u) * (has(H, 'heat') ? .7 : .35); for (const j of reach(H, u.s)) { const m = at(H, j); if (m?.f === 'motor') b += BOOST[m.t]; } return b * (has(H, 'pad') && u.s === PAD ? 3 : 1); }
export function stats(s, h) {
  const H = s.halls[h], c = [0, 0, 0, 0], l = [0, 0, 0, 0]; for (const u of H.u) { const r = roleOf(h, u.f); if (r > 3) continue; c[r] += CAP[u.t] * speed(H, u, h); l[r] = Math.max(l[r], u.t); }
  let n = c[0] * (has(H, 'chute') ? 1.5 : 1), from = -1; if (HALLS[h].sets) { const w = [0, 1, 2, 3].map(i => stats(s, i).rate * 2), m = Math.min(...w); if (m < n) { n = m; from = w.indexOf(m); } }
  const hands = has(H, 'double') ? 2 : 1, cov = [1, 0, 0, 0].map((x, r) => r ? (n ? Math.min(1, c[r] * (r < 3 || HALLS[h].sets ? hands : 1) / n) : 0) : 1), rate = .5 * n;
  const each = HALLS[h].worth * WORTH[l[0]] * l.slice(1).reduce((a, t, i) => a * (1 + MULT[i] * t), 1), mean = HALLS[h].worth * WORTH[l[0]] * l.slice(1).reduce((a, t, i) => a * (1 + MULT[i] * t * cov[i + 1]), 1);
  return { rate, n: H.u.length, mot: H.u.filter(u => u.f === 'motor').length, lv: l, cov, each, mean, income: rate * mean * (1 + (H.gold || 0)), cap: c, from, warm: H.u.filter(u => warmBy(H, h, u)).length, drive: H.u.filter(u => u.f !== 'motor' && reach(H, u.s).some(j => at(H, j)?.f === 'motor')).length };
}
export const income = s => s.halls.reduce((a, H, h) => a + (H.open ? stats(s, h).income : 0), 0);
// the family that holds the hall back right now: first what the order asks for, then what cannot keep up
export function advice(s, h) { const H = s.halls[h], q = stats(s, h), O = orderOf(s, h), low = [1, 2, 3].filter(r => H.fam.includes(famOf(h, r))).sort((a, b) => q.cov[a] - q.cov[b])[0];
  if (O) { const miss = O.need.map((n, r) => [n - q.lv[r], r]).filter(([d, r]) => d > 0 && H.fam.includes(famOf(h, r))).sort((a, b) => b[0] - a[0])[0]; if (miss) return famOf(h, miss[1]); if (O.master && (O.max && q.n >= O.max || O.still && q.mot)) return ''; if (O.rate && q.rate < O.rate) return famOf(h, 0); if (O.warm && q.warm < O.warm) return famOf(h, 0); if (O.drive && q.drive < O.drive) return H.u.filter(u => u.f === 'motor').length < 2 ? 'motor' : famOf(h, 0); if (O.clean) return famOf(h, [1, 2].filter(r => O.need[r]).sort((a, b) => q.cov[a] - q.cov[b])[0]); }
  return low && (q.cov[low] < .8 || q.from >= 0) ? famOf(h, low) : famOf(h, 0); }
export const slow = (s, h) => { const H = s.halls[h], q = stats(s, h), r = [1, 2, 3].filter(r => H.fam.includes(famOf(h, r)) && q.cov[r] < .75).sort((a, b) => q.cov[a] - q.cov[b])[0]; return r ? { f: famOf(h, r), cov: q.cov[r] } : null; };

// ---------------------------------------------------------------- buying, merging, moving
// The shop offers the twin of the family's weakest machine, or one two steps behind its best: what you buy nearly always has a
// partner waiting, a full hall can still grow, and nobody merges level 1 machines for an hour.
// When the hall is full it offers the exact twin of the weakest one, for more money: a full floor always has a next move.
const offer = (H, f) => { const L = H.u.filter(u => u.f === f).map(u => u.t), b = Math.max(0, ...L), w = Math.min(9, ...L); return Math.min(MAXT - 1, Math.max(1, Math.min(w, b - 2)) + (has(H, 'first') && b > 2 ? 1 : 0)); };
export const shopLevel = (H, f) => { const a = offer(H, f); if (free(H).length) return a; const w = Math.min(9, ...H.u.filter(u => u.f === f).map(u => u.t)); return w > a && w < MAXT ? w : a; };
const nice = v => { if (v < 100) return Math.max(1, Math.round(v)); const p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
export const bought = H => Object.values(H.n).reduce((a, b) => a + b, 0);
// A machine costs a few seconds of what a hall at this stage usually earns: a fixed formula of the levels reached, not of how many
// you bought. Good play (motors, no unfinished toys, the right style) beats it; clumsy play never builds a wall.
const usual = (h, l) => HALLS[h].worth * WORTH[Math.max(1, l[0])] * l.slice(1).reduce((a, t, i) => a * (1 + MULT[i] * t * .85), 1) * .5 * CAP[Math.max(1, l[0])] * 1.25;
const PRIOR = [0, 1, 2, 3, 4].map(h => h ? usual(h - 1, h > 2 ? [5, h === 3 ? 5 : 4, 4, 4] : [4, 4, 4, h - 1 ? 3 : 0]) * 1.3 : 0); // what the earlier halls bring in when this one opens
export const pace = (h, n) => h ? 7.5 + Math.min(8, n * .25) : [4, 4, 4, 4, 4, 4, 5, 5, 6, 6][n] ?? 6 + Math.min(8, n * .25);
export function cost(s, h, f) { const H = s.halls[h], l = [0, 1, 2, 3].map(r => famOf(h, r) ? best(H, famOf(h, r)) : 0), top = Math.max(...H.fam.map(g => offer(H, g))), t = offer(H, f); return nice((usual(h, l) + PRIOR[h]) * pace(h, bought(H)) * .6 ** (top - t) * 1.8 ** (shopLevel(H, f) - t) * (f === 'motor' ? 1.2 : 1)); }
const ROOM = HALLS.map((_, h) => [[2, 2, 0, 0], [3, 2, 2, 0], [3, 3, 3, h ? 1 : 0]].map((l, i) => nice((usual(h, l) + PRIOR[h]) * [14, 20, 28][i])));
export const expandCost = (s, h) => { const H = s.halls[h]; return H.size < 3 && H.room > H.size ? ROOM[h][H.size] : null; };
function add(s, h, f, t, i) { const H = s.halls[h], u = { id: s.id++, f, t, s: i }; H.u.push(u); return u; }
export function spot(H, f, t) { // beside its twin if there is one, else near its family; a motor goes where most neighbours are
  const F = free(H); if (!F.length) return -1; const tw = H.u.find(u => u.f === f && u.t === t) || H.u.find(u => u.f === f), d = (a, b) => Math.abs(a % 3 - b % 3) + Math.abs((a / 3 | 0) - (b / 3 | 0)) * 1.1;
  if (f === 'motor' && !tw) return F.sort((a, b) => reach(H, b).filter(j => at(H, j)).length - reach(H, a).filter(j => at(H, j)).length)[0]; return F.sort((a, b) => d(a, tw?.s ?? 4) - d(b, tw?.s ?? 4))[0]; }
export const roomFor = (H, f, t) => free(H).length > 0 || H.u.some(u => u.f === f && u.t === t && t < MAXT);
// a machine arrives: into a free slot, or, when the hall is full, straight onto its twin
export function arrive(s, h, f, t) { const H = s.halls[h], i = spot(H, f, t); if (i >= 0) return { u: add(s, h, f, t, i) }; const w = H.u.find(u => u.f === f && u.t === t && t < MAXT); if (!w) return null; w.t++; s.merges++; note(s, h); return { u: w, onto: true }; }
export function buy(s, h, f) { const H = s.halls[h], c = cost(s, h, f), t = shopLevel(H, f); if (!H.fam.includes(f) || s.coins < c || !roomFor(H, f, t)) return null; const r = arrive(s, h, f, t); s.coins -= c; H.n[f] = (H.n[f] || 0) + 1; s.buys++; note(s, h); return r; }
export function merge(s, h, a, b) { const H = s.halls[h], A = byId(H, a), B = byId(H, b); if (!twin(A, B)) return null; H.u.splice(H.u.indexOf(A), 1); B.t++; s.merges++; note(s, h); return B; }
export function move(s, h, id, i) { const H = s.halls[h], u = byId(H, id), v = at(H, i); if (!u || u === v || !slotsOf(H.size).includes(i)) return false; if (v) v.s = u.s; u.s = i; note(s, h); return true; }
export const refund = (s, h, u) => nice(cost(s, h, u.f) * .25 * 1.7 ** (u.t - 1));
export function sell(s, h, id) { const H = s.halls[h], u = byId(H, id); if (!u || H.u.length < 2 || (roleOf(h, u.f) === 0 && !H.u.some(v => v !== u && v.f === u.f))) return 0; const v = refund(s, h, u); H.u.splice(H.u.indexOf(u), 1); s.coins += v; return v; }
export function expand(s, h) { const c = expandCost(s, h), H = s.halls[h]; if (c === null || s.coins < c) return false; s.coins -= c; H.size++; return true; }
// the first time a product is made it goes on the shelf
export const productKey = (h, l) => `${h}${l[0]}${l[1]}${l[2]}`;
function note(s, h) { const q = stats(s, h), k = `${h}${q.lv[0]}`; if (q.lv[0] && !s.seen[k]) { s.seen[k] = 1; (s.$new ||= []).push(k); } }

// ---------------------------------------------------------------- orders
const FEST = [{ clean: 1 }, { rate: 24 }, {}, { rate: 30 }];
export const orderOf = (s, h) => ORDERS[h][s.halls[h].o] || (s.done && MASTER[h][s.halls[h].o - ORDERS[h].length]) || (s.done ? { need: HALLS[h].sets ? [5, 5, 0, 5] : [5, 5, 5, 0], ...FEST[(s.halls[h].o + h) % 4], give: 'coins', fest: 1 } : null);
function order(s, h) { const H = s.halls[h]; H.k = 0; H.want = 0; }
export const matches = (O, q) => O.need.every((n, r) => q.lv[r] >= n) && (!O.rate || q.rate >= O.rate) && (!O.drive || q.drive >= O.drive) && (!O.warm || q.warm >= O.warm) && (!O.max || q.n <= O.max) && (!O.still || !q.mot) && (!O.clean || O.need.every((n, r) => !n || r > 2 || q.cov[r] >= .85));
const share = (O, q) => O.need.reduce((a, n, r) => n && r ? a * q.cov[r] : a, 1);
// the size of an order follows what the hall can make when it first can: about a quarter of a minute's work, never a wait
export function progress(s, h, dt) { const H = s.halls[h], O = orderOf(s, h); if (!O || H.gift) return null; const q = stats(s, h); if (!matches(O, q)) return null; if (!H.want) H.want = nice(Math.max(6, q.rate * (O.fest ? 40 : 14 * Math.sqrt(share(O, q))))); H.k += q.rate * share(O, q) * dt; if (H.k < H.want) return null; H.k = H.want; return deliver(s, h, O); }
function deliver(s, h, O) { const H = s.halls[h], [k, x] = O.give.split(':'), e = { k: 'order', h, give: k }; H.gift = null;
  if (k === 'fam') { for (const [i, G] of s.halls.entries()) if (x === 'wrap' || x === 'motor' ? i <= h : i === h) if (!G.fam.includes(x)) G.fam.push(x); H.gift = { k, f: x, t: 1 }; }
  else if (k === 'pick') { const q = stats(s, h), r = [0, 1, 2, 3].filter(r => H.fam.includes(famOf(h, r))).sort((a, b) => q.lv[a] - q.lv[b] || a - b), t = r => Math.max(1, q.lv[r] - (q.lv[r] > 3 ? 2 : 1)); H.gift = { k, opt: [r[0], r.at(-1)].map(r => ({ f: famOf(h, r), t: t(r) })) }; }
  else if (k === 'style') H.gift = { k }; else if (k === 'coins') H.gift = { k, v: nice(income(s) * 60) }; else H.gift = { k, h: k === 'hall' ? h + 1 : k === 'foreman' ? h - 1 : h };
  H.room = Math.max(H.room, h ? [1, 1, 2, 2, 2, 3][Math.min(5, H.o)] : [0, 1, 1, 2, 2, 2, 3][Math.min(6, H.o)]); e.gift = H.gift; return e; }
// taking the reward; i is the choice where there is one
export function take(s, h, i = 0) { const H = s.halls[h], g = H.gift; if (!g) return null; let r = { g };
  if (g.k === 'fam') { r.put = arrive(s, h, g.f, 1); if (!r.put) return null; } else if (g.k === 'pick') { r.put = arrive(s, h, g.opt[i].f, g.opt[i].t); if (!r.put) return null; r.pick = g.opt[i]; }
  else if (g.k === 'style') { H.style.push(STYLES[h][i].id); r.style = STYLES[h][i]; } else if (g.k === 'drone') s.drone++; else if (g.k === 'hall') begin(s, g.h); else if (g.k === 'foreman') s.halls[g.h].auto = 1; else if (g.k === 'both') { H.style = STYLES[h].map(x => x.id); } else if (g.k === 'finale') { s.done = 1; for (const G of s.halls) G.auto = 1; r.finale = true; } else if (g.k === 'gold') { H.gold = (H.gold || 0) + 1; r.all = s.halls.every(G => G.gold === 2); } else if (g.k === 'room') { H.room = 1; } else if (g.k === 'coins') { s.coins += g.v; s.fest++; }
  H.gift = null; H.o++; order(s, h); note(s, h); return r; }
export const canTake = (s, h, i = 0) => { const H = s.halls[h], g = H.gift; return !!g && (g.k === 'fam' ? roomFor(H, g.f, 1) : g.k === 'pick' ? roomFor(H, g.opt[i].f, g.opt[i].t) : true); };

// ---------------------------------------------------------------- time
const pairs = (H, max) => { for (const a of H.u) if (a.t <= max) for (const b of H.u) if (a.id < b.id && twin(a, b)) return [a, b]; return null; };
export const pairFor = (s, h) => { const H = s.halls[h], m = orderOf(s, h)?.master ? 0 : H.auto ? MAXT : s.drone; return m ? pairs(H, m) : null; };
// hooks.look: the hall on screen; its robots' work is returned as wishes for the screen to act out instead of done unseen
export function tick(s, dt, look = -1) { const ev = []; s.t += dt; const inc = income(s) * dt; s.coins += inc; s.earned += inc;
  for (let h = 0; h < 5; h++) { const H = s.halls[h]; if (!H.open) continue; H.made += stats(s, h).rate * dt; const e = progress(s, h, dt); if (e) ev.push(e); H.c = (H.c || 0) - dt; if (H.c > 0) continue; H.c = 2.4;
    if (h !== look) { const p = pairFor(s, h); if (p) { merge(s, h, p[0].id, p[1].id); ev.push({ k: 'far', h }); continue; } }
    if (H.auto && !orderOf(s, h)?.master) { if (H.gift && H.gift.k !== 'style' && h !== look && canTake(s, h, 0)) { ev.push({ k: 'took', h, r: take(s, h, 0) }); continue; } const x = expandCost(s, h); if (x !== null && s.coins > x * 8 && h !== look) { expand(s, h); ev.push({ k: 'grew', h }); continue; } const f = advice(s, h); if (s.coins > cost(s, h, f) * 12 && roomFor(H, f, shopLevel(H, f)) && !(stats(s, h).lv.every((t, r) => t === 5 || r === 3) && free(H).length < 2)) { const r = buy(s, h, f); if (r) ev.push({ k: 'bought', h, r }); } } }
  return ev; }
// while away: the factory keeps selling for up to two hours, at half speed
export function away(s, sec) { const v = Math.floor(income(s) * Math.min(sec, 7200) * .5); if (sec < 60 || v < 1) return 0; s.coins += v; s.earned += v; return v; }
export function check(s) { // a save must be whole before it is used
  if (!s || s.v !== 1 || !Array.isArray(s.halls) || s.halls.length !== 5 || !Number.isFinite(s.coins)) return null; for (const [h, H] of s.halls.entries()) { if (!Array.isArray(H.u)) return null; const used = new Set(), ok = slotsOf(H.size | 0); H.u = H.u.filter(u => roleOf(h, u.f) >= 0 && u.t >= 1 && u.t <= MAXT && ok.includes(u.s) && !used.has(u.s) && used.add(u.s)); if (H.open && !H.u.some(u => roleOf(h, u.f) === 0)) { const i = free(H)[0]; if (i === undefined) H.u.pop(); s.id = Math.max(s.id | 0, 1); add(s, h, HALLS[h].fam[0], 1, free(H)[0]); } } s.id = Math.max(s.id | 0, 1, ...s.halls.flatMap(H => H.u.map(u => u.id + 1))); return s; }
