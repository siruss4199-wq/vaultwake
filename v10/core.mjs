// Pocket Foundry, the merge game. Rules only: no screen, no clock of its own. Every function changes the state and returns a list of events.
// Two equal parts merge. A merged part that TOUCHES its own twin runs on (a chain). Every merge knocks on the boxes that touch it.
// Metal + wood of one level make a toy. A toy + a power part of its level make an electric toy.
// A robot works for whatever it touches. Prices are fixed and never follow the player's income.
export const W = 7, H = 9, N = W * H, TOP = 7, SAVE = 'pf-merge-1';
export const CH = {
  gear: { n: 'Metal', names: ['Hex Nut', 'Bolt', 'Brass Gear', 'Twin Gears', 'Gearbox', 'Steam Engine', 'Golden Turbine'] },
  crate: { n: 'Wood', names: ['Plank', 'Plank Bundle', 'Crate', 'Iron Crate', 'Cargo Load', 'Container', 'Treasure Chest'] },
  power: { n: 'Power', names: ['Copper Spool', 'Battery', 'Light Bulb', 'Battery Pack', 'Dynamo', 'Tesla Coil', 'Energy Core'] },
  toy: { n: 'Toys', names: ['Toy Blocks', 'Spinning Top', 'Rubber Duck', 'Wind-up Car', 'Tin Robot', 'Toy Train', 'Toy Rocket'] },
  etoy: { n: 'Electric toys', names: ['Light-up Blocks', 'Glowing Top', 'Glowing Duck', 'Racing Car', 'Walking Robot', 'Electric Train', 'Star Rocket'] }
};
export const ORDER = ['gear', 'crate', 'toy', 'power', 'etoy'], GEN = { toolbox: 'gear', lumber: 'crate', charger: 'power' };
// fixed prices: what a customer pays for one piece
const G3 = [2, 5, 12, 28, 64, 146, 330]; export const PRICE = { gear: G3, crate: G3, power: [3, 8, 18, 42, 96, 220, 500], toy: [6, 15, 36, 84, 192, 440, 1000], etoy: [14, 36, 84, 196, 450, 1020, 2300] };
export const SET = [0, 1, 1.25, 1.5, 1.75]; // an order for several different things pays more than the things alone
export const scrap = it => it.k !== 'i' ? 0 : Math.max(1, Math.floor(PRICE[it.c][it.t - 1] * (it.t === TOP ? 1 : it.c === 'toy' || it.c === 'etoy' ? .5 : .25))); // a toy always finds a buyer at half price, parts go for scrap, a level 7 masterpiece at its full price
export const MUP = [0, 0, 90, 360, 1100], DROP = [0, [.8, .2], [.38, .47, .15], [0, .48, .4, .12], [0, .1, .5, .32, .08]]; // machine levels: price, and what comes out
export const SITES = [
  { id: 'toyshop', n: 'Toy Workshop', need: [['crate', 3], ['gear', 4]], coins: 60, does: 'Metal + wood = toys' },
  { id: 'power', n: 'Power Station', need: [['toy', 4], ['gear', 4], ['crate', 4]], coins: 220, does: 'Power parts for electric toys' },
  { id: 'robot', n: 'Robot Line', need: [['toy', 5], ['power', 4], ['crate', 5]], coins: 450, does: 'A robot that merges for you' },
  { id: 'machine', n: 'Machine Shop', need: [['etoy', 4], ['gear', 6], ['power', 5]], coins: 850, does: 'Bigger machines, a second maker robot' },
  { id: 'warehouse', n: 'Warehouse', need: [['toy', 6], ['crate', 6], ['power', 5]], coins: 1300, does: 'A fourth order, iron boxes' },
  { id: 'rocket', n: 'Rocket Tower', need: [['etoy', 5], ['gear', 6], ['crate', 5], ['power', 5]], coins: 2000, does: 'Launch the rocket' }
];
const X = i => i % W, Y = i => i / W | 0; const NB = Array.from({ length: N }, (_, i) => { const a = []; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if (x || y) { const u = X(i) + x, v = Y(i) + y; if (u >= 0 && v >= 0 && u < W && v < H) a.push(v * W + u); } return a; });
export const touch = i => NB[i]; export const rnd = s => (s.seed = s.seed * 16807 % 2147483647) / 2147483647; const pick = (s, a) => a[rnd(s) * a.length | 0];
// ---- the first board: free parts, strapped parts (capitals: merge a twin onto them), boxes (b: one merge beside it, i: two, j: three), machines, a sleeping robot
const MAP = `jw ip2 T3 ic3 C4 ig3 j*
ic2 G3 bt1 C3 bp1 T2 ic3
P2 bg2 C3 bg1 G3 bc2 T1
ig3 G2 c1 .. g1 C2 ic2
@p bc1 g1 @t .. bg1 b*
ic2 C2 .. @s c1 G2 ig2
T2 bg2 G3 bc2 C3 bt1 P1
ig3 C3 bp1 G4 bt1 G3 ic3
j* ic2 P3 ig2 T3 ip2 jw`;
const L = { g: 'gear', c: 'crate', p: 'power', t: 'toy' };
export function newGame(seed = 1) {
  const s = { v: 1, seed: (seed * 48271) % 2147483646 + 1, id: 1, cells: Array(N).fill(null), coins: 0, orders: [], on: 0, built: [], got: [], seen: {}, pity: 0, n: { merge: 0, chain: 0, best: 0, order: 0, tap: 0, sell: 0 }, last: null, done: 0 };
  MAP.split(/\s+/).forEach((q, i) => { if (q === '..') return; const inside = z => z === '*' ? { k: 'gift' } : z === 'w' ? { k: 'wrench' } : { k: 'i', c: L[z[0]], t: +z[1] };
    s.cells[i] = { id: s.id++, ...(q === '@t' ? { k: 'm', g: 'toolbox', lv: 1 } : q === '@s' ? { k: 'm', g: 'lumber', lv: 1 } : q === '@p' ? { k: 'r', r: 'pup', z: 1 } : q[0] === 'b' ? { k: 'b', hp: 1, in: inside(q.slice(1)) } : q[0] === 'i' || q[0] === 'j' ? { k: 'b', hp: q[0] === 'i' ? 2 : 3, in: inside(q.slice(1)) } : { k: 'i', c: L[q[0].toLowerCase()], t: +q[1], ...(q[0] < 'a' ? { s: 1 } : {}) }) }; });
  for (const x of s.cells) if (x?.k === 'i' && !x.s) s.seen[x.c + x.t] = 1;
  for (let i = 0; i < 3; i++) newOrder(s, i); return s;
}
export const WAKE = ['gear', 3]; // the sleeping robot wants this part
export const free = (s, from) => { let b = -1, d = 99; for (let i = 0; i < N; i++) if (!s.cells[i]) { const e = Math.hypot(X(i) - X(from), (Y(i) - Y(from)) * 1.01) + i * 1e-4; if (e < d) d = e, b = i; } return b; };
export const has = (s, id) => s.built.includes(id), site = s => SITES[s.built.length] || null;
const same = (a, b) => a && b && a.k === 'i' && b.k === 'i' && a.c === b.c && a.t === b.t;
export const best = (s, c) => { for (let t = TOP; t; t--) if (s.seen[c + t]) return t; return 0; };
const see = (s, c, t, ev, i) => { if (!s.seen[c + t]) { s.seen[c + t] = 1; ev.push({ e: 'new', c, t, i }); } };
const put = (s, i, o, ev, from, how) => { s.cells[i] = { id: s.id++, ...o }; if (o.k === 'i') see(s, o.c, o.t, ev, i); ev.push({ e: 'spawn', i, from, how }); return s.cells[i]; };
export const pairs = (s, a, b) => { // what part a does to part b
  if (!a || !b || a === b) return null; if (same(a, b)) return a.t < TOP ? { c: a.c, t: a.t + 1, kind: 'merge' } : null;
  if (a.k === 'wrench' && b.k === 'i' && b.t < TOP && !(b.c === 'toy' && !has(s, 'toyshop'))) return { c: b.c, t: b.t + 1, kind: 'wrench' };
  if (a.k === 'i' && b.k === 'i' && a.t === b.t && !b.s) { const k = a.c + '+' + b.c; if (has(s, 'toyshop') && (k === 'gear+crate' || k === 'crate+gear')) return { c: 'toy', t: a.t, kind: 'join' }; if (k === 'toy+power' || k === 'power+toy') return { c: 'etoy', t: a.t, kind: 'join' }; }
  if (b.k === 'r' && b.z && a.k === 'i' && a.c === WAKE[0] && a.t === WAKE[1]) return { kind: 'wake' }; return null; };
// where a merge at cell b would run on to: twins that touch the spot, one after another
export function chain(s, a, b) { const p = pairs(s, s.cells[a], s.cells[b]); if (!p || p.kind === 'wake') return p; let t = p.t; const used = new Set([a, b]), run = []; for (;;) { const j = t < TOP && NB[b].find(j => !used.has(j) && s.cells[j]?.k === 'i' && s.cells[j].c === p.c && s.cells[j].t === t); if (!(j >= 0) || j === false) break; used.add(j); run.push(j); t++; } return { ...p, first: p.t, t, run }; }
export const movable = x => !!x && !x.s && x.k !== 'b' && !x.z;
export function drop(s, a, b) { const A = s.cells[a], B = s.cells[b], ev = []; if (a === b || !movable(A)) return ev; if (!B) { s.cells[b] = A; s.cells[a] = null; ev.push({ e: 'move', from: a, to: b }); return ev; }
  const p = chain(s, a, b); if (!p) { if (!movable(B)) return ev; s.cells[a] = B; s.cells[b] = A; ev.push({ e: 'swap', a, b }); return ev; }
  if (p.kind === 'wake') { s.cells[a] = null; delete B.z; ev.push({ e: 'wake', i: b, from: a }); return ev; }
  s.cells[a] = null; s.cells[b] = { id: s.id++, k: 'i', c: p.c, t: p.first }; s.n.merge++; ev.push({ e: p.kind, from: a, i: b, c: p.c, t: p.first, n: 1 }); see(s, p.c, p.first, ev, b); knock(s, b, ev); let t = p.first, n = 1;
  for (const j of p.run) { t++; n++; s.cells[j] = null; s.cells[b] = { id: s.id++, k: 'i', c: p.c, t }; s.n.merge++; ev.push({ e: 'run', from: j, i: b, c: p.c, t, n }); see(s, p.c, t, ev, b); knock(s, b, ev); }
  if (n > 1) { s.n.chain++; s.n.best = Math.max(s.n.best, n); const pay = n * t; s.coins += pay; ev.push({ e: 'chain', i: b, n, pay }); if (n >= 3) { const i = free(s, b); if (i >= 0) put(s, i, { k: 'gift' }, ev, b, 'gift'); } } return ev; }
function knock(s, at, ev) { for (const j of NB[at]) { const x = s.cells[j]; if (x?.k !== 'b') continue; if (--x.hp > 0) { ev.push({ e: 'crack', i: j }); continue; } const o = x.in; s.cells[j] = null; put(s, j, o, ev, j, 'open'); } }
// ---- machines, gifts
export const ODD = { toolbox: 'power', lumber: 'toy', charger: 'gear' }, ODDS = .16; // now and then a machine turns up a part of another line
const roll = (s, lv) => { let r = rnd(s), t = 0; for (const p of DROP[lv]) { t++; if ((r -= p) < 0) return t; } return t; };
export function tap(s, i) { const x = s.cells[i], ev = []; if (x?.k === 'm') { const j = free(s, i); if (j < 0) return [{ e: 'full', i }]; s.n.tap++; if (++s.pity > 9 && (rnd(s) < .05 || s.pity > 32)) { s.pity = 0; put(s, j, { k: 'gift' }, ev, i, 'gift'); } else put(s, j, { k: 'i', c: rnd(s) < ODDS ? ODD[x.g] : GEN[x.g], t: roll(s, x.lv) }, ev, i, 'make'); return ev; }
  if (x?.k === 'gift') { s.cells[i] = null; ev.push({ e: 'gift', i }); const open = ['gear', 'crate', ...(has(s, 'toyshop') ? ['toy'] : []), ...(has(s, 'power') ? ['power'] : [])], n = 2; for (let q = 0; q < n; q++) { const j = q ? free(s, i) : i; if (j < 0) break; const c = pick(s, open); if (q && rnd(s) < .22) put(s, j, { k: 'wrench' }, ev, i, 'gift'); else put(s, j, { k: 'i', c, t: Math.max(2, Math.min(4, best(s, c) - (rnd(s) < .35 ? 1 : 2))) }, ev, i, 'gift'); } } return ev; }
export const upCost = (s, x) => x?.k === 'm' && x.lv < (has(s, 'machine') ? 4 : 2) ? MUP[x.lv + 1] : 0;
export function upgrade(s, i) { const x = s.cells[i], c = upCost(s, x); if (!c || s.coins < c) return []; s.coins -= c; x.lv++; return [{ e: 'up', i }]; }
export function sell(s, i) { const x = s.cells[i]; if (x?.k !== 'i' || x.s) return []; const p = scrap(x); s.cells[i] = null; s.coins += p; s.n.sell++; s.last = { x, i, p }; return [{ e: 'sell', i, pay: p }]; }
export function undo(s) { const q = s.last; if (!q || s.coins < q.p) return []; const i = s.cells[q.i] ? free(s, q.i) : q.i; if (i < 0) return []; s.coins -= q.p; s.cells[i] = q.x; s.last = null; return [{ e: 'spawn', i, from: i, how: 'back' }]; }
// ---- orders: fixed prices, asked from what the factory can make
const FIRST = [[['gear', 2]], [['crate', 2]], [['gear', 3]], [['crate', 3]], [['gear', 2], ['crate', 3]]];
const cap = s => Math.min(6, 3 + Math.ceil(s.built.length * .6)); export const orderPay = need => Math.round(need.reduce((a, [c, t]) => a + PRICE[c][t - 1], 0) * SET[need.length]);
function newOrder(s, slot) { const n = s.on++; let need = FIRST[n]; if (!need) { const open = ['gear', 'crate', ...(has(s, 'toyshop') ? ['toy', 'toy'] : []), ...(has(s, 'power') ? ['power', 'etoy', 'etoy'] : [])], others = new Set(s.orders.filter((o, i) => o && i !== slot).flatMap(o => o.need.map(q => q.join(''))));
    let size = Math.min(new Set(open).size, n % 4 === 3 ? 3 : n % 2 ? 2 : rnd(s) < .5 ? 1 : 2); const key = q => q.map(z => z.join('')).sort().join(), twins = s.orders.filter((o, i) => o && i !== slot).map(o => key(o.need)); for (let tries = 0; tries < 90; tries++) { need = []; if (tries > 40) size = 1 + tries % Math.min(3, new Set(open).size); while (need.length < size) { const c = pick(s, open); if (need.some(q => q[0] === c)) continue; const hi = Math.max(2, Math.min(cap(s) - (c === 'etoy' ? 1 : 0), best(s, c) + (size < 3 ? 1 : 0))), lo = Math.max(2, hi - 2); need.push([c, lo + (rnd(s) * (hi - lo + 1) | 0)]); } if (!twins.includes(key(need)) && (tries > 29 || !need.some(q => others.has(q.join(''))))) break; } }
  need = [...need].sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0])); s.orders[slot] = { id: n, need, pay: orderPay(need), gift: n > 5 && need.length > 2 ? 1 : 0, who: n % 4 }; return s.orders[slot]; }
export const find = (s, [c, t], not = new Set()) => s.cells.findIndex((x, i) => x?.k === 'i' && !x.s && x.c === c && x.t === t && !not.has(i));
export const match = (s, need) => { const u = new Set(); return need.map(q => { const i = find(s, q, u); if (i >= 0) u.add(i); return i; }); };
export const ready = (s, o) => match(s, s.orders[o].need).every(i => i >= 0);
export function deliver(s, o) { const q = s.orders[o], m = match(s, q.need), ev = []; if (m.some(i => i < 0)) return ev; m.forEach(i => s.cells[i] = null); s.coins += q.pay; s.n.order++; ev.push({ e: 'deliver', o, from: m, pay: q.pay }); if (q.gift) { const i = free(s, 10); if (i >= 0) put(s, i, { k: 'gift' }, ev, -1, 'gift'); } newOrder(s, o); ev.push({ e: 'order', o }); return ev; }
export function skip(s, o) { newOrder(s, o); return [{ e: 'order', o, skip: 1 }]; }
// ---- building: parts one at a time, coins with the last
export function give(s, k) { const P = site(s); if (!P || s.got.includes(k)) return []; const i = find(s, P.need[k]); if (i < 0) return []; s.cells[i] = null; s.got.push(k); return [{ e: 'give', k, from: i }]; }
export const canBuild = s => { const P = site(s); return !!P && s.got.length === P.need.length && s.coins >= P.coins; };
export function build(s) { if (!canBuild(s)) return []; const P = site(s), ev = [{ e: 'build', id: P.id }]; s.coins -= P.coins; s.built.push(P.id); s.got = []; const add = o => (s.wait ||= []).push(o), held = (c, t) => ({ k: 'i', c, t, s: 1 }), box = (c, t, hp = 1) => ({ k: 'b', hp, in: { k: 'i', c, t } });
  if (P.id === 'toyshop') [box('toy', 1), box('toy', 2), held('toy', 2)].forEach(add); if (P.id === 'power') [{ k: 'm', g: 'charger', lv: 1 }, box('power', 1), box('power', 2), held('power', 2), held('etoy', 1), held('toy', 3), held('power', 3), held('gear', 5), held('crate', 5), held('toy', 4)].forEach(add);
  if (P.id === 'robot') [{ k: 'r', r: 'sorter' }, { k: 'gift' }, held('etoy', 2), box('power', 2), held('gear', 4), box('etoy', 1, 2), held('crate', 4), held('toy', 5), held('power', 4), held('gear', 5), held('etoy', 3), held('crate', 6)].forEach(add);
  if (P.id === 'machine') [{ k: 'r', r: 'mouse' }, { k: 'wrench' }, held('etoy', 3), box('power', 3, 2), held('power', 4), held('gear', 5), box('toy', 3, 2), held('crate', 5), { k: 'b', hp: 2, in: { k: 'gift' } }, held('gear', 6), held('etoy', 4), held('toy', 5), held('power', 5), held('toy', 6)].forEach(add);
  if (P.id === 'warehouse') { newOrder(s, 3); ev.push({ e: 'order', o: 3 }); [held('etoy', 4), box('etoy', 2, 2), held('toy', 5), { k: 'b', hp: 2, in: { k: 'wrench' } }, held('power', 5), held('crate', 5), { k: 'b', hp: 2, in: { k: 'gift' } }, held('gear', 6), held('power', 6), held('toy', 6), held('crate', 6), held('etoy', 5)].forEach(add); }
  if (P.id === 'rocket') s.done = 1; return ev; }
// things that found no room come when there is room
const ROOM = 15; // sealed things never take the last free places
export function waiting(s) { const ev = []; while (s.wait?.length) { const f = []; let w = s.wait.findIndex(o => !o.s && o.k !== 'b'); const shut = w < 0; if (shut) w = 0; const o = s.wait[w]; for (let i = 0; i < N; i++) if (!s.cells[i]) f.push(i); if (!f.length || shut && f.length <= ROOM) break; const d = i => Math.hypot(X(i) - 3, (Y(i) - 4) * .8) * (shut ? -1 : 1); f.sort((a, b) => d(a) - d(b) || a - b); s.wait.splice(w, 1); put(s, f[0], o, ev, -1, 'site'); } return ev; }
// ---- robots: one piece of work for the robot at i. A maker runs the machines it touches; metal and wood together become toys. A sorter merges twins it touches.
export const wanted = (s, c, t) => { const P = site(s); return s.orders.some(o => o.need.some(q => q[0] === c && q[1] === t)) || !!P && P.need.some((q, k) => !s.got.includes(k) && q[0] === c && q[1] === t); };
export const jobOf = (s, i) => { const x = s.cells[i]; if (x?.k !== 'r' || x.z) return null; if (x.r === 'sorter') { const L = NB[i].filter(j => s.cells[j]?.k === 'i'); for (const a of L) for (const b of L) if (a !== b && same(s.cells[a], s.cells[b]) && !s.cells[a].s && s.cells[a].t < 5) { const A = s.cells[a]; if (wanted(s, A.c, A.t) && L.filter(j => same(s.cells[j], A)).length < 3) continue; return { kind: 'sort', a, b, time: 2.2 }; } return { idle: 1 }; }
  const M = NB[i].filter(j => s.cells[j]?.k === 'm'); if (!M.length) return { idle: 1, lost: 1 }; const to = NB[i].find(j => !s.cells[j]); if (to === undefined) return { idle: 1, full: 1 }; const g = k => M.find(j => s.cells[j].g === k), tb = g('toolbox'), lb = g('lumber'); if (has(s, 'toyshop') && tb >= 0 && lb >= 0) return { kind: 'make', at: [tb, lb], to, c: 'toy', t: Math.min(3, Math.min(s.cells[tb].lv, s.cells[lb].lv)), time: 9 };
  const j = M[(x.turn || 0) % M.length]; return { kind: 'make', at: [j], to, c: GEN[s.cells[j].g], t: Math.min(3, 1 + s.cells[j].lv), time: 5.5 }; };
export function work(s, i) { const q = jobOf(s, i), ev = []; if (!q || q.idle) return ev; const x = s.cells[i]; if (q.kind === 'make') { x.turn = (x.turn || 0) + 1; ev.push({ e: 'work', i, at: q.at }); put(s, q.to, { k: 'i', c: q.c, t: q.t }, ev, i, 'robot'); } else { const A = s.cells[q.a]; s.cells[q.a] = null; s.cells[q.b] = { id: s.id++, k: 'i', c: A.c, t: A.t + 1 }; ev.push({ e: 'sort', i, from: q.a, to: q.b, c: A.c, t: A.t + 1 }); see(s, A.c, A.t + 1, ev, q.b); } return ev; }
// ---- help for the eye: a pair to merge, and whether anything is left to do
export function hint(s) { let b = null, v = -1; for (let a = 0; a < N; a++) if (s.cells[a]?.k === 'i' && !s.cells[a].s) for (let c = 0; c < N; c++) if (a !== c && same(s.cells[a], s.cells[c]) && s.cells[a].t < TOP) { const q = chain(s, a, c).run.length * 10 - Math.hypot(X(a) - X(c), Y(a) - Y(c)); if (q > v || !b) v = q, b = [a, c]; } return b; }
export function check(s) { if (!s || s.v !== 1 || !Array.isArray(s.cells) || s.cells.length !== N || !(s.coins >= 0) || !Array.isArray(s.orders)) return null; for (const x of s.cells) if (x && !(x.k === 'i' ? CH[x.c] && x.t >= 1 && x.t <= TOP : x.k === 'm' ? GEN[x.g] && DROP[x.lv] : x.k === 'b' ? x.in && x.hp > 0 : ['r', 'gift', 'wrench'].includes(x.k))) return null; return s; }
