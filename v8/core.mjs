// Pocket Foundry: Factory Economy. The rules, with no drawing in them, so whole sessions can be simulated.
//
// 1. A product goes through every stage of its recipe. The line runs exactly as fast as its slowest stage.
//    Faster machines anywhere else change nothing.
// 2. A product needs machines of a certain level at each stage. Lower machines cannot work on it and stand idle.
// 3. A machine has one price, set by what it is and its level. Income, coins, purchases and progress never change it.
// 4. Merging makes one machine that is better but slightly slower than the two it came from. It opens better products and
//    frees a slot; it is not free speed.
// 5. A new factory needs a licence: finished contracts and a line that has shown what it can do. Then it needs building.
export const VERSION = '3.0.0-e1', MAXT = 5;
// work: how much work one piece needs at each stage [shape, finish, parts, wrap]
export const HALLS = [
  { id: 'toys', name: 'Toy Works', fam: ['press', 'paint', 'fit'], scale: 1, work: [1, 1, 1, 0], rule: '' },
  { id: 'plush', name: 'Plush Loft', fam: ['cut', 'dye', 'sew'], scale: 10, work: [1, 1, 3, 1], rule: 'Sewing takes three times as long' },
  { id: 'glass', name: 'Glass Hall', fam: ['blow', 'tint', 'tune'], scale: 100, work: [1, 1, 1, 1], hot: 1, rule: 'Tint and tune beside a furnace, or they work at half speed' },
  { id: 'candy', name: 'Candy Kitchen', fam: ['cook', 'swirl', 'top'], scale: 1000, work: [1, 1, 1, 1], heat: 1, rule: 'A cooker alone is slow. Cookers side by side heat each other' },
  { id: 'show', name: 'Grand Assembly', fam: ['pack', 'light'], scale: 10000, work: [1, 1, 0, 1], sets: 1, rule: 'Every set uses one product from each other hall' }
];
export const COLS = 3, SIZES = [4, 6, 9, 12];
export const slotsOf = size => size === 0 ? [0, 1, 3, 4] : Array.from({ length: SIZES[size] }, (_, i) => i);
const next = i => [i - 3, i + 3, i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1], diag = i => [i % 3 ? i - 4 : -1, i % 3 < 2 ? i - 2 : -1, i % 3 ? i + 2 : -1, i % 3 < 2 ? i + 4 : -1];
export const CAP = [0, .5, .9, 1.65, 3, 5.4], BOOST = [0, .25, .4, .55, .75, 1]; // pieces a second; what a motor adds to each neighbour

// ---------------------------------------------------------------- fixed prices
const BASE = { press: 80, paint: 80, fit: 120, motor: 250, cut: 1500, dye: 1500, sew: 1200, wrap: 2500, blow: 18000, tint: 18000, tune: 24000, cook: 180000, swirl: 180000, top: 240000, pack: 1.8e6, light: 1.8e6 };
export const LEVEL = [0, 1, 2.4, 5.6, 13, 30]; // buying a level ready-made costs more than merging up to it
const nice = v => { if (v < 100) return Math.max(1, Math.round(v)); const p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
export const price = (f, t) => nice(BASE[f] * LEVEL[t]);
export const refund = u => nice(BASE[u.f] * 2 ** (u.t - 1) * .5);
export const ROOM = HALLS.map(H => [400, 2000, 8000].map(v => v * H.scale));
export const LICENCE = [0, 10000, 1.2e5, 1.5e6, 1.5e7];

// ---------------------------------------------------------------- products: levels needed at each stage, and a fixed price
const T3 = [[1], [2], [2, 1], [3, 2], [3, 2, 1], [3, 3, 2], [4, 3, 3], [5, 4, 4]], T4 = [[1], [2, 1], [2, 1, 1], [2, 2, 1, 1], [3, 2, 2, 1], [3, 3, 3, 2], [4, 4, 3, 3], [5, 4, 4, 4]], TS = [[1], [1, 1], [2, 1, 0, 1], [2, 2, 0, 1], [3, 2, 0, 2], [3, 3, 0, 3], [4, 3, 0, 3], [5, 4, 0, 4]];
const PAY = [2, 4, 6, 8, 11, 14, 18, 24], PAYS = [4, 7, 10, 14, 19, 25, 32, 42];
export const SUPPLY = [2, 3, 4, 4, 5, 6, 7, 8]; // SUPPLY: which product the other halls must send
export const RECIPES = HALLS.map((H, h) => (h === 0 ? T3 : H.sets ? TS : T4).map((n, i) => ({ i: i + 1, need: [0, 1, 2, 3].map(r => n[r] || 0), pay: (H.sets ? PAYS : PAY)[i] * H.scale })));

// ---------------------------------------------------------------- contracts
// p: this product or better; rate: pieces a second; busy: share of all machine time in use; with: another hall's part of the deal
// what a contract pays is a new ability and a fixed fee, never a machine
const c = (p, give, x) => ({ p, give, ...x });
export const ORDERS = [
  [c(2, 'fam:paint'), c(3, 'room', { rate: .4 }), c(3, 'fam:fit', { rate: 1.2 }), c(4, 'shop:2', { rate: .9 }), c(5, 'fam:motor', { rate: .9 }), c(5, 'room', { rate: 1.6, busy: .7 }), c(6, 'style', { rate: 2 }), c(6, 'room', { rate: 3.2, busy: .75 }), c(7, 'shop:3', { rate: 3 }), c(8, 'foreman', { rate: 6 })],
  [c(2, 'fam:sew'), c(3, 'room', { rate: .6 }), c(3, 'fam:wrap', { rate: 1 }), c(4, 'shop:2', { rate: 1.2 }), c(5, 'room', { rate: 1.2 }), c(5, 'style', { rate: 1.8, busy: .7 }), c(6, 'room', { rate: 2 }), c(7, 'shop:3', { rate: 2.4 }), c(8, 'foreman', { rate: 4 })],
  [c(2, 'fam:tune'), c(3, 'room', { rate: .8 }), c(4, 'shop:2', { rate: 1.2 }), c(5, 'room', { rate: 1.3 }), c(5, 'style', { rate: 2, busy: .7 }), c(6, 'room', { rate: 2.4 }), c(7, 'shop:3', { rate: 2.6 }), c(8, 'foreman', { rate: 5 })],
  [c(2, 'fam:top'), c(3, 'room', { rate: .8 }), c(4, 'shop:2', { rate: 1.4 }), c(5, 'room', { rate: 1.5 }), c(5, 'style', { rate: 2.4, busy: .7 }), c(6, 'room', { rate: 2.8 }), c(7, 'shop:3', { rate: 3 }), c(8, 'foreman', { rate: 5 })],
  [c(2, 'fam:wrap'), c(3, 'room', { rate: .8 }), c(4, 'shop:2', { rate: 1.4 }), c(5, 'style', { rate: 1.6 }), c(5, 'room', { rate: 2.4, busy: .7 }), c(6, 'room', { rate: 3 }), c(7, 'shop:3', { rate: 3.6 }), c(8, 'finale', { rate: 4.5 })]
];
const FEE = [60, 120, 250, 400, 600, 900, 1400, 2000, 3000, 6000];
// What a new factory asks for. Each line is ticked once and stays ticked. The first is the contract book, the rest are inspections:
// a hall has to run at that level for ten seconds.
export const LICENCES = [null,
  { orders: 9, tests: [{ h: 0, p: 7, rate: 4.5 }, { h: 0, p: 6, busy: .85, n: 9 }] },
  { orders: 8, tests: [{ h: 1, p: 7, rate: 2.8 }, { h: 0, p: 8, rate: 6 }] },
  { orders: 7, tests: [{ h: 2, p: 7, rate: 3.6 }, { h: 2, p: 6, busy: .85, n: 9 }, { h: 1, p: 8, rate: 3.6 }] },
  { orders: 7, tests: [{ h: 3, p: 7, rate: 3.6 }, { h: 2, p: 8, rate: 5 }, { h: 0, p: 8, rate: 8 }] }
];
export const HOLD = 10;
// After the carousel: two masterpieces per hall. max: at most so many machines; still: no motors.
export const MASTER = [[c(8, 'gold', { max: 6, rate: 7 }), c(8, 'gold', { still: 1, rate: 12 })], [c(8, 'gold', { max: 8, rate: 4 }), c(8, 'gold', { busy: .9, rate: 6 })], [c(8, 'gold', { still: 1, rate: 8 }), c(8, 'gold', { max: 9, rate: 8 })], [c(8, 'gold', { still: 1, rate: 8 }), c(8, 'gold', { max: 9, rate: 8 })], [c(8, 'gold', { max: 7, rate: 6 }), c(8, 'gold', { rate: 9 })]];
export const STYLES = [
  [{ id: 'shape', name: 'Fast presses', text: 'Presses work 60% faster.' }, { id: 'hands', name: 'Quick hands', text: 'Paint and parts work 40% faster.' }],
  [{ id: 'drive', name: 'Long drive', text: 'Motors also reach corner to corner.' }, { id: 'pad', name: 'Golden slot', text: 'The middle slot doubles its machine.' }],
  [{ id: 'far', name: 'Heat pipes', text: 'Furnaces also keep the corners hot.' }, { id: 'hands', name: 'Quick hands', text: 'Tint and tune work 40% faster.' }],
  [{ id: 'heat', name: 'Brick ovens', text: 'Cookers heat each other twice as well.' }, { id: 'hands', name: 'Quick hands', text: 'Icing and topping work 40% faster.' }],
  [{ id: 'hands', name: 'Quick hands', text: 'Lights and wrapping work 40% faster.' }, { id: 'drive', name: 'Long drive', text: 'Motors also reach corner to corner.' }]
];

// ---------------------------------------------------------------- state
const hall = open => ({ open, size: 0, u: [], fam: [], shop: 1, o: 0, k: 0, gold: 0, gift: null, style: [], auto: 0, room: 0, make: 0, made: 0, lic: 0, tests: [] });
export function newGame() { const s = { v: 2, coins: 20, t: 0, view: 0, id: 1, halls: [hall(1), hall(0), hall(0), hall(0), hall(0)], seen: {}, done: 0, merges: 0, buys: 0, earned: 0, last: 0 }; begin(s, 0); return s; }
function begin(s, h) { const H = s.halls[h], F = HALLS[h].fam; H.open = 1; H.fam = h ? [F[0], F[1], ...(h > 1 && h < 4 ? ['wrap'] : []), 'motor'] : [F[0]]; add(s, h, F[0], 1, h ? 0 : 3); add(s, h, F[0], 1, h ? 1 : 4); }
export const has = (H, x) => H.style.includes(x);
export const roleOf = (h, f) => f === 'wrap' ? 3 : f === 'motor' ? 4 : HALLS[h].fam.indexOf(f);
export const famOf = (h, role) => role === 3 ? 'wrap' : HALLS[h].fam[role];
export const at = (H, i) => H.u.find(u => u.s === i), free = H => slotsOf(H.size).filter(i => !at(H, i)), byId = (H, id) => H.u.find(u => u.id === id);
export const twin = (a, b) => a && b && a !== b && a.f === b.f && a.t === b.t && a.t < MAXT;
export const best = (H, f) => H.u.reduce((a, u) => u.f === f && u.t > a ? u.t : a, 0);

// ---------------------------------------------------------------- what a line makes
export const PAD = 4;
export const reach = (H, i) => [...next(i), ...(has(H, 'drive') ? diag(i) : [])].filter(j => j >= 0 && slotsOf(H.size).includes(j));
const near = (H, i, f, far) => [...next(i), ...(far ? diag(i) : [])].filter(j => j >= 0 && at(H, j)?.f === f).length;
// which cookers warm this one; whether a finisher stands beside a furnace
export const warmBy = (H, h, u) => HALLS[h].heat && u.f === HALLS[h].fam[0] ? near(H, u.s, u.f) : 0;
export const hotBy = (H, h, u) => HALLS[h].hot && (u.f === HALLS[h].fam[1] || u.f === HALLS[h].fam[2]) ? near(H, u.s, HALLS[h].fam[0], has(H, 'far')) : 1;
export const hotTo = (H, h, u, w) => (w.f === HALLS[h].fam[1] || w.f === HALLS[h].fam[2]) && [...next(u.s), ...(has(H, 'far') ? diag(u.s) : [])].includes(w.s);
export function speed(H, u, h) { let b = 1; for (const j of reach(H, u.s)) { const m = at(H, j); if (m?.f === 'motor') b += BOOST[m.t]; } const r = roleOf(h, u.f); if (!hotBy(H, h, u)) b *= .5; if (HALLS[h].heat && r === 0) b *= .5 + (has(H, 'heat') ? .7 : .35) * Math.min(4, warmBy(H, h, u)); if (has(H, 'pad') && u.s === PAD) b *= 2; if (r === 0 && has(H, 'shape')) b *= 1.6; if (r > 0 && r < 4 && has(H, 'hands')) b *= 1.4; return b; }
export const canMake = (H, h, i) => RECIPES[h][i - 1].need.every((n, r) => !n || best(H, famOf(h, r)) >= n);
// the line running product i: the speed of every stage, and the slowest of them
function run(s, h, i, V, Q4) { const H = s.halls[h], R = RECIPES[h][i - 1], cap = [0, 0, 0, 0]; let all = 0; for (const [u, r, c] of V) { const w = HALLS[h].work[r]; all += c; if (R.need[r] && u.t >= R.need[r]) cap[r] += c / w; }
  let rate = Math.min(...cap.filter((_, r) => R.need[r])), from = -1; const slow0 = cap.findIndex((c, r) => R.need[r] && c === rate); if (H.auto) { cap[slow0] *= 1.2; rate = Math.min(...cap.filter((_, r) => R.need[r])); } if (Q4) { const q = supply(Q4, i); if (q.rate < rate) rate = q.rate, from = q.h; }
  let used = 0; for (let r = 0; r < 4; r++) if (R.need[r]) used += rate * HALLS[h].work[r]; return { make: i, rate, pay: R.pay, cap, low: from >= 0 ? -1 : slow0, from, busy: all ? Math.min(1, used / all) : 0, income: rate * R.pay }; }
const feeders = s => [0, 1, 2, 3].map(g => s.halls[g].open ? stats(s, g) : { make: 0, rate: 0 });
function supply(Q, i) { let m = Infinity, h = 0; for (let g = 0; g < 4; g++) { const q = Q[g], v = q.make >= SUPPLY[i - 1] ? q.rate : 0; if (v < m) m = v, h = g; } return { rate: m, h }; }
export const options = (s, h, Q4 = HALLS[h].sets ? feeders(s) : null) => { const H = s.halls[h], V = H.u.filter(u => u.f !== 'motor').map(u => [u, roleOf(h, u.f), CAP[u.t] * speed(H, u, h)]); return RECIPES[h].filter(R => canMake(H, h, R.i)).map(R => run(s, h, R.i, V, Q4)); };
// unless you chose a product yourself, a line makes what a contract or an inspection is waiting for, and otherwise what earns most
function duty(s, h, L) { const H = s.halls[h], n = H.u.length, mot = H.u.filter(u => u.f === 'motor').length, O = H.gift ? null : orderOf(s, h), nx = nextHall(s), W = [O, ...(nx ? LICENCES[nx].tests.filter((T, i) => T.h === h && (s.halls[nx].tests[i] || 0) < HOLD) : [])]; for (const w of W) if (w) { let b = null; for (const x of L) if (matches(w, { ...x, n, mot }) && (!b || x.income > b.income)) b = x; if (b) return b; } return null; }
export function stats(s, h) { const H = s.halls[h], L = options(s, h), g = 1 + (H.gold || 0); let q = H.make ? L.find(x => x.make === H.make) : null; if (!q) q = duty(s, h, L); if (!q) for (const x of L) if (!q || x.income > q.income * 1.0001) q = x; if (!q) q = { make: 1, rate: 0, pay: RECIPES[h][0].pay, cap: [0, 0, 0, 0], low: 0, from: -1, busy: 0, income: 0 };
  return { ...q, lv: RECIPES[h][q.make - 1].need, n: H.u.length, mot: H.u.filter(u => u.f === 'motor').length, income: q.income * g, top: L.length ? L.at(-1).make : 1 }; }
export const idle = (s, h, u, q = stats(s, h)) => { const r = roleOf(h, u.f); return r < 4 && (!q.lv[r] || u.t < q.lv[r]); }; // too simple for this product, or the product has no such stage
// sets use up what the other halls make, so those pieces are not sold twice
export function incomes(s) { const Q = s.halls.map((H, h) => H.open ? stats(s, h) : null), z = Q[4]?.rate || 0; return Q.map((q, h) => !q ? 0 : h < 4 ? q.income * Math.max(0, 1 - z / (q.rate || 1)) : q.income); }
export const income = s => incomes(s).reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------- buying, merging, moving
export const levels = H => Array.from({ length: H.shop }, (_, i) => i + 1);
function add(s, h, f, t, i) { const H = s.halls[h], u = { id: s.id++, f, t, s: i }; H.u.push(u); return u; }
export function spot(H, f, t) { const F = free(H); if (!F.length) return -1; const tw = H.u.find(u => u.f === f && u.t === t) || H.u.find(u => u.f === f), d = (a, b) => Math.abs(a % 3 - b % 3) + Math.abs((a / 3 | 0) - (b / 3 | 0)) * 1.1; if (f === 'motor' && !tw) return F.sort((a, b) => reach(H, b).filter(j => at(H, j)).length - reach(H, a).filter(j => at(H, j)).length)[0]; return F.sort((a, b) => d(a, tw?.s ?? 4) - d(b, tw?.s ?? 4))[0]; }
export const roomFor = (H, f, t) => free(H).length > 0 || H.u.some(u => u.f === f && u.t === t && t < MAXT);
export function buy(s, h, f, t = 1) { const H = s.halls[h], c = price(f, t); if (!H.fam.includes(f) || t > H.shop || s.coins < c || !roomFor(H, f, t)) return null; s.coins -= c; s.buys++; const i = spot(H, f, t); let r; if (i >= 0) r = { u: add(s, h, f, t, i) }; else { const w = H.u.find(u => u.f === f && u.t === t); w.t++; s.merges++; r = { u: w, onto: true }; } note(s, h); return r; }
export function merge(s, h, a, b) { const H = s.halls[h], A = byId(H, a), B = byId(H, b); if (!twin(A, B)) return null; H.u.splice(H.u.indexOf(A), 1); B.t++; s.merges++; note(s, h); return B; }
export function move(s, h, id, i) { const H = s.halls[h], u = byId(H, id), v = at(H, i); if (!u || u === v || !slotsOf(H.size).includes(i)) return false; if (v) v.s = u.s; u.s = i; return true; }
export const maySell = (s, h, u) => { const H = s.halls[h]; return !(H.u.length < 2 || roleOf(h, u.f) === 0 && !H.u.some(v => v !== u && v.f === u.f)); };
export function sell(s, h, id) { const H = s.halls[h], u = byId(H, id); if (!u || !maySell(s, h, u)) return 0; H.u.splice(H.u.indexOf(u), 1); const v = refund(u); s.coins += v; return v; }
export const expandCost = (s, h) => { const H = s.halls[h]; return H.size < H.room ? ROOM[h][H.size] : null; };
export function expand(s, h) { const c = expandCost(s, h), H = s.halls[h]; if (c === null || s.coins < c) return false; s.coins -= c; H.size++; return true; }
export const choose = (s, h, i) => { const H = s.halls[h]; if (i && !canMake(H, h, i)) return false; H.make = i; return true; };
// what one change does to this hall's income, without doing it
export function tryOut(s, h, f) { const H = s.halls[h], u = H.u, a = stats(s, h); H.u = u.map(x => ({ ...x })); f(H); const b = stats(s, h); H.u = u; return { a, b, gain: a.income ? b.income / a.income - 1 : 0 }; }
function note(s, h) { const H = s.halls[h]; for (const R of RECIPES[h]) { const k = `${h}${R.i}`; if (R.i > 1 && !s.seen[k] && canMake(H, h, R.i)) { s.seen[k] = 1; (s.$new ||= []).push(k); } } }

// ---------------------------------------------------------------- contracts
export const orderOf = (s, h) => ORDERS[h][s.halls[h].o] || (s.done && MASTER[h][s.halls[h].o - ORDERS[h].length]) || null;
// the fastest this hall could make what is asked for, whatever it is making now
export const bestFor = (s, h, O) => { const H = s.halls[h], L = options(s, h).filter(x => x.make >= (O.p || 1)); if (!L.length) return null; return { ...L.reduce((a, b) => b.rate > a.rate || b.rate === a.rate && b.busy > a.busy ? b : a), n: H.u.length, mot: H.u.filter(u => u.f === 'motor').length }; };
export const matches = (O, q) => q.make >= (O.p || 0) && q.rate >= (O.rate || .01) - 1e-9 && q.busy >= (O.busy || 0) && q.n >= (O.n || 0) && (!O.max || q.n <= O.max) && (!O.still || !q.mot);
// the first thing in the way: product, speed, idle machines
export const missing = (O, q) => O.max && q.n > O.max ? 'max' : O.still && q.mot ? 'still' : q.make < O.p ? 'p' : q.n < (O.n || 0) ? 'n' : q.rate < (O.rate || .01) - 1e-9 ? 'rate' : q.busy < (O.busy || 0) ? 'busy' : '';
export const wantOf = O => Math.max(5, Math.round((O.rate || .5) * 12)); // a delivery: twelve seconds of the speed that was promised
export function progress(s, h, q, dt) { const H = s.halls[h], O = orderOf(s, h); if (!O || H.gift || !matches(O, q)) return null; H.k += q.rate * dt; if (H.k < wantOf(O)) return null; H.k = wantOf(O); const [k, x] = O.give.split(':'), fee = O.give === 'gold' ? 0 : FEE[Math.min(9, H.o)] * HALLS[h].scale; H.gift = { k, f: k === 'fam' ? x : undefined, t: k === 'shop' ? +x : undefined, fee }; return { k: 'order', h, give: k }; }
export function take(s, h, i = 0) { const H = s.halls[h], g = H.gift; if (!g) return null; const r = { g }; s.coins += g.fee; s.earned += g.fee;
  if (g.k === 'fam') { if (!H.fam.includes(g.f)) H.fam.push(g.f); } else if (g.k === 'room') H.room++; else if (g.k === 'shop') H.shop = g.t; else if (g.k === 'style') { H.style = [STYLES[h][i].id]; r.style = STYLES[h][i]; } else if (g.k === 'foreman') { H.auto = 1; } else if (g.k === 'finale') { s.done = 1; r.finale = true; } else if (g.k === 'gold') { H.gold++; r.all = s.halls.every(G => G.gold === 2); }
  H.gift = null; H.o++; H.k = 0; return r; }

// what this hall is working towards, and how every stage stands against it. This is what the shop buttons show.
export function aim(s, h) { const O = s.halls[h].gift ? null : orderOf(s, h), nx = nextHall(s), T = nx ? LICENCES[nx].tests.filter((T, i) => T.h === h && (s.halls[nx].tests[i] || 0) < HOLD) : [], enough = nx && h === nx - 1 && s.halls[h].o >= LICENCES[nx].orders; return (enough || !O) && T[0] ? T[0] : O || null; }
export function needs(s, h, G = aim(s, h)) { const H = s.halls[h], q = stats(s, h), p = Math.max(1, G?.p || q.make), R = RECIPES[h][p - 1], goal = !!G && q.make <= p, use = goal ? R : RECIPES[h][q.make - 1], cap = [0, 0, 0, 0]; for (const u of H.u) { const r = roleOf(h, u.f); if (r < 4 && use.need[r] && u.t >= use.need[r]) cap[r] += CAP[u.t] * speed(H, u, h) / HALLS[h].work[r]; }
  const want = G?.rate || q.rate || .5, rows = [0, 1, 2, 3].filter(r => use.need[r]).map(r => ({ r, f: famOf(h, r), lv: use.need[r], cap: cap[r], want, ok: cap[r] >= want - 1e-9 })), low = rows.reduce((a, b) => b.cap < a.cap - 1e-9 ? b : a); return { p: use.i, want, rows, low: low.f }; }

// ---------------------------------------------------------------- the licence for the next factory
export const nextHall = s => { const h = s.halls.findIndex(H => !H.open); return h < 1 ? 0 : h; };
export function licence(s, h = nextHall(s)) { if (!h) return null; const L = LICENCES[h], G = s.halls[h], P = s.halls[h - 1], n = Math.min(L.orders, P.o), rows = [{ k: 'orders', h: h - 1, v: n, of: L.orders, ok: n >= L.orders }, ...L.tests.map((T, i) => ({ k: 'test', ...T, v: Math.min(1, (G.tests[i] || 0) / HOLD), ok: (G.tests[i] || 0) >= HOLD }))]; return { h, rows, ready: rows.every(r => r.ok), cost: LICENCE[h] }; }
function inspect(s, Q, dt) { const h = nextHall(s); if (!h) return null; const G = s.halls[h]; let e = null; LICENCES[h].tests.forEach((T, i) => { const v = G.tests[i] || 0; if (v >= HOLD) return; G.tests[i] = matches(T, Q[T.h]) ? Math.min(HOLD, v + dt) : 0; if (G.tests[i] >= HOLD) e = { k: 'passed', h, i, ready: licence(s, h).ready }; }); return e; }
export function build(s) { const L = licence(s); if (!L || !L.ready || s.coins < L.cost) return 0; s.coins -= L.cost; begin(s, L.h); return L.h; }

// ---------------------------------------------------------------- time
export function tick(s, dt) { const ev = []; s.t += dt; const Q = s.halls.map((H, h) => H.open ? stats(s, h) : null), z = Q[4]?.rate || 0; let inc = 0; for (let h = 0; h < 5; h++) if (Q[h]) { inc += Q[h].income * (h < 4 ? Math.max(0, 1 - z / (Q[h].rate || 1)) : 1); s.halls[h].made += Q[h].rate * dt; const e = progress(s, h, Q[h], dt); if (e) ev.push(e); } inc *= dt; s.coins += inc; s.earned += inc; const e = inspect(s, Q, dt); if (e) ev.push(e); return ev; }
export function away(s, sec) { const v = Math.floor(income(s) * Math.min(sec, 7200) * .25); if (sec < 60 || v < 1) return 0; s.coins += v; s.earned += v; return v; }
export function check(s) { // a save must be whole before it is used
  if (!s || s.v !== 2 || !Array.isArray(s.halls) || s.halls.length !== 5 || !Number.isFinite(s.coins)) return null;
  for (const [h, H] of s.halls.entries()) { if (!H || !Array.isArray(H.u)) return null; for (const [k, v] of Object.entries(hall(0))) if (H[k] === undefined) H[k] = v; if (![0, 1, 2, 3].includes(H.size)) H.size = 0; const used = new Set(), ok = slotsOf(H.size); H.u = H.u.filter(u => u && roleOf(h, u.f) >= 0 && u.t >= 1 && u.t <= MAXT && ok.includes(u.s) && !used.has(u.s) && used.add(u.s)); if (H.open && !H.u.some(u => roleOf(h, u.f) === 0)) { if (!free(H).length) H.u.pop(); s.id = Math.max(s.id | 0, 1); add(s, h, HALLS[h].fam[0], 1, free(H)[0]); } }
  s.coins = Math.max(0, s.coins); s.id = Math.max(s.id | 0, 1, ...s.halls.flatMap(H => H.u.map(u => u.id + 1))); return s; }
