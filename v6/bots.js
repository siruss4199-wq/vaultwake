// Scripted players for filming and pacing. They act only through pointer events on the page, like a finger,
// and know only what is on the screen. They say nothing about fun.
(() => {
  const P = () => window.__pf, cv = () => document.getElementById('gl'); let acts = [], cur = null, x = innerWidth / 2, y = innerHeight * .7, wait = .6;
  const ev = (t, X, Y, e = cv()) => e.dispatchEvent(new PointerEvent(t, { clientX: X, clientY: Y, pointerId: 1, pointerType: 'touch', bubbles: true, isPrimary: true, buttons: t === 'pointerup' ? 0 : 1 }));
  const tg = () => (cur.on ? document.querySelector(cur.on) : cv());
  // press where the object can actually be seen; if it is covered, that is worth knowing
  window.__see = (u, [x, y]) => { const g = P(); for (let r = 0; r < 100; r += 6) for (let k = 0; k < (r ? 12 : 1); k++) { const X = x + Math.cos(k * .5236 - 1.57) * r * .7, Y = y + Math.sin(k * .5236 - 1.57) * r; if (g.at(X, Y) === u) return [X, Y]; } console.error('covered', u.f, u.t, u.i); return [x, y]; };
  const f = document.createElement('div'); f.id = 'finger'; f.style.cssText = 'position:fixed;left:0;top:0;width:38px;height:38px;margin:-19px;border-radius:50%;background:rgba(255,255,255,.32);border:2.5px solid rgba(255,255,255,.95);box-shadow:0 2px 10px rgba(0,0,0,.4);z-index:99;pointer-events:none'; document.body.append(f);
  const drag = (a, b) => ({ a, b, t: 0 }), tap = q => ({ a: () => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, el: q, t: 0 }), poke = a => ({ a, t: 0 });
  window.__bot = { log: [], pace: +(new URLSearchParams(location.search).get('pace') || 1), brain: null,
    step(dt) { if (!cur) { if ((wait -= dt) > 0) return; cur = this.brain?.(P(), { drag, tap, poke }); if (!cur) { wait = .25; return; } cur.t = 0; const s = cur.a(); cur.s = s; cur.f = [x, y]; cur.go = Math.max(.12, Math.min(.42, Math.hypot(s[0] - x, s[1] - y) / 900)) / this.pace; cur.ph = 0; }
      cur.t += dt; const io = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, mv = (a, b, k) => { k = io(Math.min(1, k)); x = a[0] + (b[0] - a[0]) * k; y = a[1] + (b[1] - a[1]) * k; };
      if (cur.ph === 0) { mv(cur.f, cur.s, cur.t / cur.go); if (cur.t >= cur.go) { cur.ph = 1; cur.t = 0; const s = cur.a(); x = s[0]; y = s[1]; if (!cur.el) ev('pointerdown', x, y, tg()); f.style.scale = .78; cur.e = cur.b?.(); cur.s = [x, y]; } }
      else if (cur.ph === 1) { const d = (cur.b ? .5 : .1) / this.pace; if (cur.b) { mv(cur.s, cur.e, cur.t / d); ev('pointermove', x, y, tg()); } if (cur.t >= (cur.hold || d)) { if (cur.b) { ev('pointermove', x, y, tg()); cur.ph = 2; cur.t = 0; } else fin(this); } } else if (cur.t > .08) fin(this);
      f.style.transform = `translate(${x}px,${y}px)`; }
  };
  const fin = b => { if (cur.el) document.querySelector(cur.el)?.click(); else ev('pointerup', x, y, tg()); f.style.scale = 1; b.log.push(cur.name || cur.el || 'drag'); wait = (cur.after ?? .45) / b.pace; cur = null; };
  window.__brains = {
    a(g, { drag, tap }) { const s = g.s, U = [...g.units.values()], xy = i => () => g.xy(i), see = u => () => __see(u, g.xy(u.i));
      if (s.st < 2 && s.coins >= g.STAGE[s.st + 1].cost && U.length) return { ...tap('#grow'), after: 3.2 };
      const free = g.free(), edge = free.filter(i => g.face(i) !== null), mid = free.filter(i => g.face(i) === null), pw = fm => U.filter(u => u.f === fm && u.on).length;
      const idle = U.find(u => u.f !== 'bot' && !u.on); if (idle && edge.length) { const c = edge.sort((a, b) => (g.pos(b).z - g.pos(a).z) || Math.abs(g.pos(a).x) - Math.abs(g.pos(b).x)); return { ...drag(see(idle), xy(c[0])), after: .9 }; }
      for (const a of U) for (const b of U) if (g.twin(a, b) && (a.f === 'bot' || U.filter(u => u.f === a.f).length > 2 || !free.length || s.buys > 9)) return { ...drag(see(a), see(b)), after: 1.1 };
      const bot = U.find(u => u.f === 'bot' && g.face(u.i) !== null); if (bot && mid.length) return drag(see(bot), xy(mid[0]));
      const nx = g.STAGE[s.st + 1]; if (s.next && s.coins >= g.cost() && free.length && !(nx && s.buys > 13 + s.st * 14 && g.cost() > nx.cost * .12)) return { ...tap('#buy'), after: 1.5 }; return null; }
  };
})();
window.__brains.b = (g, { drag, poke }) => { const U = [...g.items.values()].filter(u => !u.wrap && !u.fly), xy = i => () => g.xy(i), see = u => () => __see(u, g.xy(u.i));
  if (g.mode === 'wind') return { ...poke(() => g.kxy()), hold: 1.6, after: .4 }; if (g.mode === 'choose') { const n = document.querySelectorAll('.pick div button'); if (!window.__col) { window.__col = 1; return { a: () => { const r = n[1].getBoundingClientRect(); return [r.x + 27, r.y + 27]; }, el: '.pick div button:nth-child(2)', after: 1.2 }; } window.__col = 0; const r = document.querySelector('.next').getBoundingClientRect(); return { a: () => [r.x + r.width / 2, r.y + 20], el: '.next', after: 2 }; } if (g.mode !== 'build') return null;
  for (const u of U) { const q = g.want(u); if (q) return { ...drag(see(u), () => g.sxy(q)), after: 1.3 }; } let best = null; for (const a of U) for (const b of U) if (g.twin(a, b) && (!best || a.t > best[0].t)) best = [a, b]; if (best) return { ...drag(see(best[0]), see(best[1])), after: document.body.classList.contains('lift') ? 1 : .7 };
  const need = {}; for (const q of g.sock) if (!q.full) need[q.f] = (need[q.f] || 0) + 2 ** q.t; for (const u of U) if (need[u.f]) need[u.f] -= 2 ** u.t; const f = Object.entries(need).sort((a, b) => b[1] - a[1])[0]?.[0]; return f && g.free().length ? { ...poke(() => g.dxy(f)), after: .34 } : null; };
window.__brains.c = (g, { drag }) => { const ask = document.querySelector('.ask button'); if (ask) { const r = ask.getBoundingClientRect(); return { a: () => [r.x + r.width / 2, r.y + r.height / 2], el: `.ask button[data-k="${window.__trade || 'harbour'}"]`, after: 1.5 }; } if (g.choosing()) return null; const U = [...g.units.values()], xy = i => () => g.xy(i), see = u => () => __see(u, g.xy(u.i)), v = g.KEYS.map(g.sum), low = g.KEYS[v.indexOf(Math.min(...v))], free = g.free();
  for (const a of U) for (const b of U) if (g.twin(a, b) && U.filter(u => u.f === a.f).length > 1 && (g.likes(b.f, b.i) || !g.likes(a.f, a.i)) && (free.length < 2 || a.t > 1)) return { ...drag(see(a), see(b)), after: 1 };
  const mv = U.filter(u => !g.likes(u.f, u.i)).sort((a, b) => b.t - a.t).find(u => free.some(i => g.likes(u.f, i))); if (mv) return { ...drag(see(mv), xy(free.find(i => g.likes(mv.f, i)))), after: .7 };
  const can = g.s.cash >= g.price(low); if (can && free.length) { const i = free.find(x => g.likes(low, x)) ?? free.find(x => g.ter(x) === '.') ?? free[0]; const q = `.card.${low}`; return { a: () => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, b: () => g.gxy(i), on: q, after: .9 }; }
  if (g.s.cash >= g.landCost()) { const L = []; for (let i = 0; i < g.N * g.M; i++) if (!g.owned(i) && g.adj(i).some(g.owned)) L.push(i); L.sort((a, b) => (g.ter(b) === { mill: 'f', works: 'r', shop: 'm' }[low]) - (g.ter(a) === { mill: 'f', works: 'r', shop: 'm' }[low])); if (L.length) return { a: xy(L[0]), after: 1 }; }
  if (!free.length) for (const a of U) for (const b of U) if (g.twin(a, b)) return drag(see(a), see(b)); return null; };

// merge-interaction prototypes: one brain for all three, so only the floor differs
window.__brains.m = (g, { drag, tap }) => { const U = [...g.units].filter(u => !u.busy); const go = (a, b, x = 1) => ({ ...drag(() => g.xy(a), () => { const [p, q] = g.base(b); return [p, q + 46]; }), after: x });
  let best = null; for (const a of U) for (const b of U) if (g.twin(a, b) && !a.slot?.fam) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (!best || d < best[0]) best = [d, a, b]; } if (best) return go(best[1], best[2]);
  for (const u of U) { const q = g.station(u); if (q) return { ...drag(() => g.xy(u), () => { const [a, b] = g.slotxy(q); return [a, b + 46]; }), after: 1 }; }
  if (g.s.buys < 28 && g.s.coins >= g.cost() && g.room()) return { ...tap('#buy'), after: .8 }; return null; };
