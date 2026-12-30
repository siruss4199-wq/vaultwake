// Pacing simulator for the living factory.
//   node scripts/v7-sim.mjs [secondsPerAction=4] [minutes=140]
// A scripted player with hands: every action takes time. It says how the numbers behave, nothing about fun.
import * as C from '../v7/core.mjs';
export function play({ act = 4, min = 140, seed = 5, smart = .85 } = {}) {
  let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, s = C.newGame(), L = [], acts = {}; let wait = 2, idle = 0, h = 0, fin = 0; const idles = [], T = min * 60, seen = {}, per = [];
  const mark = n => { if (!seen[n]) { seen[n] = s.t; L.push([+(s.t / 60).toFixed(1), n]); } }, did = k => { acts[k] = (acts[k] || 0) + 1; per.push([s.t, k, h]); if (idle > 15) idles.push([+(s.t / 60).toFixed(1), Math.round(idle), h]); idle = 0; wait = act * (.5 + rnd()); };
  while (s.t < T && !(fin && s.t > fin + 120)) { for (const e of C.tick(s, .25, h)) if (e.k === 'order') mark(`${e.h}.${s.halls[e.h].o} ${e.give}`); wait -= .25; idle += .25; if (wait > 0) continue;
    // look at the newest hall; go to another when something waits there
    const open = [4, 3, 2, 1, 0].filter(i => s.halls[i].open); h = open[0]; for (const i of open) if (s.halls[i].gift && C.canTake(s, i)) h = i; if (h === open[0] && !s.halls[h].gift) { const q = C.stats(s, h); if (q.from >= 0 && C.orderOf(s, h)?.rate) h = q.from; else if (idle > 8) for (const i of open.slice(1)) if (!s.halls[i].auto && C.orderOf(s, i)) { h = i; break; } }
    const H = s.halls[h]; if (H.gift && C.canTake(s, h)) { const x = C.take(s, h, rnd() < .5 ? 0 : 1); if (x?.finale) { mark('FINALE'); fin = s.t; } did('gift'); continue; }
    const p = H.u.flatMap(a => H.u.filter(b => a.id < b.id && C.twin(a, b)).map(b => [a, b]))[0]; if (p) { C.merge(s, h, p[0].id, p[1].id); did('merge'); continue; }
    const O1 = C.orderOf(s, h), D = (O1?.drive && C.stats(s, h).drive < O1.drive) || (O1?.warm && C.stats(s, h).warm < O1.warm); if (D || s.t > (seen.mv || 0) + 40) { seen.mv = s.t; const val = () => { const q = C.stats(s, h); return D ? O1.warm ? q.warm : q.drive : q.income; }; const v0 = val(); let bst = [v0 * 1.02 + .01]; for (const m of H.u.filter(u => u.f === 'motor' || u.f === 'cook')) for (const i of C.slotsOf(H.size)) if (i !== m.s && C.at(H, i)?.f !== m.f) { const a = m.s; C.move(s, h, m.id, i); const v = val(); if (v > bst[0]) bst = [v, m.id, i]; C.move(s, h, m.id, a); } if (bst[1]) { C.move(s, h, bst[1], bst[2]); did('move'); continue; } }
    const xc = C.expandCost(s, h); if (xc !== null && s.coins >= xc) { C.expand(s, h); mark(`${h} size ${H.size}`); did('expand'); continue; } if (xc !== null && s.coins > xc * .6 && C.free(H).length < 2) continue;
    let g0 = rnd() < smart ? C.advice(s, h) : H.fam[Math.floor(rnd() * H.fam.length)], g = H.fam.includes('motor') && !H.u.some(u => u.f === 'motor') && H.u.length > 5 ? 'motor' : g0, c = C.cost(s, h, g);
    if (!g) continue; if (s.coins >= c && C.roomFor(H, g, C.shopLevel(H, g))) { C.buy(s, h, g); did('buy'); continue; }
    if (!C.free(H).length && !C.roomFor(H, g, C.shopLevel(H, g))) { // full, nothing matches: the least useful machine makes room
      const O = C.orderOf(s, h), q = C.stats(s, h), many = u => H.u.filter(v => v.f === u.f).length > 1, w = H.u.filter(u => u.f !== g && u.f !== 'motor' && many(u)).sort((a, b) => a.t - b.t || (O?.clean ? C.roleOf(h, a.f) - C.roleOf(h, b.f) : 0))[0]; if (w && s.coins > c) { C.sell(s, h, w.id); did('sell'); } } }
  return { s, L, acts, idles, per, end: fin ? fin / 60 : null }; }
if (process.argv[1].endsWith('v7-sim.mjs')) { const a = process.argv.slice(2).filter(x => !x.startsWith('-')), r = play({ act: +(a[0] || 4), min: +(a[1] || 140) });
  console.log(r.L.map(x => x.join(' ')).join(' | ')); console.log(JSON.stringify(r.acts), 'finale', r.end?.toFixed(1), 'min; idle spells >15 s:', r.idles.length, 'longest', Math.max(0, ...r.idles.map(x => x[1])), JSON.stringify(r.idles.filter(x => x[1] > 25).slice(0, 20)));
  console.log(r.s.halls.map((H, h) => H.u.map(u => u.f + u.t).join(' ') + '  bought ' + C.bought(H) + ' rate ' + (H.open ? C.stats(r.s, h).rate.toFixed(1) : '')).join('\n')); }
