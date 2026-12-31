// C. Loop Line. Ten places round a looping belt. Each shift: take one of three machines, put it anywhere, choose where the crate starts, let go.
// The crate walks until its fuel is gone. A machine acts EVERY time the crate meets it. Pay = toys x price.
export const N = 10, SHIFTS = 12, FUEL = 12, HEARTS = 3, CAP = 400;
// w: how often it is offered; the text is what the player reads
export const M = {
  press: { n: 'Press', t: '+3 toys', w: 5 }, paint: { n: 'Painter', t: '+2 price', w: 5 }, twin: { n: 'Doubler', t: 'x2 toys, burns 2 fuel', w: 3, late: 3 }, gold: { n: 'Gilder', t: 'x1.5 price, burns 1 fuel', w: 3, late: 3 },
  spring: { n: 'Bouncer', t: 'Sends the crate back. +2 toys', w: 5 }, fuel: { n: 'Fuel pump', t: '+3 fuel, once a run', w: 3 }, jump: { n: 'Cannon', t: 'Flies over 2 places, +2 price', w: 3 }, echo: { n: 'Copycat', t: 'Does what the last machine did', w: 4 },
  count: { n: 'Counter', t: '+1 toy per machine met so far', w: 3 }, grow: { n: 'Learner', t: '+2 toys, and 1 more every time, for good', w: 4 }, lone: { n: 'Hermit', t: '+5 price if both sides are empty', w: 3 }, pals: { n: 'Team', t: '+2 toys per machine beside it, +4 per Team', w: 3 },
  split: { n: 'Splitter', t: 'Sends a second crate back, once a run', w: 2, late: 2 }, hot: { n: 'Oven', t: '+1 price, and 1 more for every 4 steps walked', w: 3 }
};
export const TARGET = [15, 35, 65, 110, 170, 260, 390, 580, 850, 1200, 1650, 2200];
export const rnd = s => (s.seed = s.seed * 16807 % 2147483647) / 2147483647;
export function newRun(seed = 1) { const s = { seed: (seed * 48271) % 2147483646 + 1, shift: 0, hearts: HEARTS, slots: Array(N).fill(null), offer: [], picked: false, dir: 1, over: false, won: false, total: 0, best: 0, last: 0 }; for (const [i, k] of [[1, 'press'], [4, 'paint']]) s.slots[i] = { k, lv: 0 }; deal(s); return s; }
export function deal(s) { const pool = Object.keys(M).filter(k => (M[k].late || 0) <= s.shift); s.offer = []; while (s.offer.length < 3) { let v = rnd(s) * pool.reduce((a, k) => a + M[k].w, 0), k; for (k of pool) if ((v -= M[k].w) < 0) break; if (!s.offer.includes(k)) s.offer.push(k); } s.picked = false; }
export function place(s, o, i) { if (s.picked || !s.offer[o]) return false; s.slots[i] = { k: s.offer[o], lv: 0 }; s.picked = true; return true; }
export function move(s, i, j) { [s.slots[i], s.slots[j]] = [s.slots[j], s.slots[i]]; }
// the whole run at once, as a list of events for the screen: {c crate, i place, k machine, toys, price, fuel, d direction, act}
export function play(s, start, dir = s.dir, keep = true) {
  const S = keep ? s.slots : s.slots.map(m => m && { ...m }), ev = [], once = new Set(), C = [{ i: start, d: dir, toys: 1, price: 1, fuel: FUEL, burnt: 0, last: null, met: 0 }]; let pay = 0, n = 0;
  for (let c = 0; c < C.length; c++) { const q = C[c]; let first = true;
    while (q.fuel > 0 && n++ < CAP) { if (!first) { q.i = (q.i + q.d + N) % N; q.fuel--; q.burnt++; } first = false; const m = S[q.i], e = { c, i: q.i, k: m?.k || null, act: false, d: q.d }; if (m) act(m.k, m, q, e, true); Object.assign(e, { toys: q.toys, price: q.price, fuel: Math.max(0, q.fuel), d2: q.d }); ev.push(e); }
    const got = Math.round(q.toys * q.price); pay += got; ev.push({ c, end: true, i: q.i, pay: got, toys: q.toys, price: q.price }); }
  function act(k, m, q, e) { const L = S[(q.i + N - 1) % N], R = S[(q.i + 1) % N]; e.act = true; q.met++;
    if (k === 'echo') { if (q.last && q.last.k !== 'echo') { e.as = q.last.k; q.met--; const l = q.last; act(l.k, l.k === 'grow' ? { lv: l.lv } : m, q, e); q.last = l; } else e.act = false; return; }
    if (k === 'press') q.toys += 3; if (k === 'paint') q.price += 2; if (k === 'twin') { q.toys *= 2; q.fuel -= 2; } if (k === 'gold') { q.price = Math.ceil(q.price * 1.5); q.fuel -= 1; }
    if (k === 'spring') { q.d = -q.d; q.toys += 2; } if (k === 'fuel') { if (once.has(q.i)) e.act = false; else { once.add(q.i); q.fuel += 3; } } if (k === 'jump') { q.price += 2; q.i = (q.i + 2 * q.d + 2 * N) % N; e.jump = q.i; }
    if (k === 'count') q.toys += q.met; if (k === 'grow') { q.toys += 2 + m.lv; m.lv = (m.lv || 0) + 1; } if (k === 'lone') { if (!L && !R) q.price += 5; else e.act = false; } if (k === 'pals') { const v = [L, R].reduce((a, x) => a + (x ? x.k === 'pals' ? 4 : 2 : 0), 0); q.toys += v; if (!v) e.act = false; }
    if (k === 'split') { if (once.has(q.i) || C.length > 3) e.act = false; else { once.add(q.i); C.push({ ...q, d: -q.d, fuel: Math.ceil(q.fuel / 2), last: null }); e.split = C.length - 1; } } if (k === 'hot') q.price += 1 + (q.burnt >> 2); q.last = { k, lv: m.lv }; }
  return { ev, pay };
}
export function finish(s, pay) { s.last = pay; s.total += pay; s.best = Math.max(s.best, pay); const ok = pay >= TARGET[s.shift]; if (!ok) s.hearts--; s.shift++; if (s.hearts <= 0) s.over = true; else if (s.shift >= SHIFTS) s.over = s.won = true; else deal(s); return ok; }
