// Pocket Foundry 1.1: the Bench Crew. Robots that live on the workbench and do their work where the player looks.
// The rules are in core.mjs (crewWork: what a robot would do now, crewDo: it does it). This file is the acting:
// walking, carrying, idling, being picked up. A robot only shows work it really does; with nothing to do it rests.
import * as C from './core.mjs';
const WALK = { pup: 5.2, sorter: 3.2, crane: 2.5, courier: 4.4, lucky: 3, titan: 2 }; // cells a second
const SIZE = { pup: 1.2, sorter: 1.12, crane: 1.25, courier: 1.12, lucky: 1.05, titan: 1.45 };
const MINE = { pup: 'toolbox', sorter: null, crane: 'press', courier: 'top', lucky: null, titan: 'edge' };

export function mountCrew(x) {
  const { cells, grid, ART, sfx, buzz, wait, reduced, get, el: mk } = x;
  const layer = document.createElement('div'); layer.className = 'crew'; grid.appendChild(layer);
  const bots = new Map(), hold = new Map(), hidden = new Set();
  const now = () => performance.now(), box = { w: 0, t: -1e9 };
  // (reading a size makes the browser lay the page out: never once a frame)
  const W = () => { const t = now(); if (!box.w || t - box.t > 1500) { box.w = cells[0].offsetWidth || 40; box.t = t; } return box.w; };
  addEventListener('resize', () => { box.w = 0; });
  // a place in the layer: the middle of a cell, or a loose [row, col]
  const at = i => { const c = cells[i]; return { x: c.offsetLeft + c.offsetWidth / 2, y: c.offsetTop + c.offsetHeight * 0.86 }; };
  const spot = (r, c) => { const a = cells[0], z = cells[C.COLS + 1], dx = z.offsetLeft - a.offsetLeft, dy = z.offsetTop - a.offsetTop; return { x: a.offsetLeft + a.offsetWidth / 2 + dx * c, y: a.offsetTop + a.offsetHeight * 0.86 + dy * r }; };
  const put = b => { b.el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`; b.el.style.zIndex = 10 + Math.round(b.y); };
  function cellUnder(b) { let k = -1, d = 1e9; for (let i = 0; i < C.N; i++) { const p = at(i), q = Math.hypot(p.x - b.x, p.y - b.y); if (q < d) { d = q; k = i; } } return d < W() * 0.6 ? k : -1; }

  function make(r, p) {
    const el = document.createElement('div'); el.className = `cbot c-${r.id}${r.g ? ' gold' : ''}`; el.dataset.id = r.id;
    el.innerHTML = `<i class="csh"></i><span class="face"><span class="cbody"><img src="${ART('bot-' + r.id)}" alt=""></span></span><img class="load" alt="" hidden><b class="zz">z</b>`;
    el.style.setProperty('--sz', SIZE[r.id]); layer.appendChild(el);
    const b = { id: r.id, el, face: el.querySelector('.face'), body: el.querySelector('.cbody'), load: el.querySelector('.load'), x: p.x, y: p.y, dir: 1, busy: false, cd: 2.5, idle: now(), seq: 0, home: null };
    bots.set(r.id, b); put(b); return b;
  }
  const rob = id => get.state().robots.find(r => r.id === id);
  // where a robot waits: beside the machine it works at, else in the open; never on a part
  function homeOf(b) {
    const s = get.state(), r = rob(b.id), want = r?.st || (s.built.includes('robot') && r?.job) || null; let near = 31;
    const m = want === 'toy' || (!want && MINE[b.id] === 'press') ? C.press(s) : want === 'ship' || (!want && MINE[b.id] === 'top') ? 3 : s.cells.findIndex(c => c?.k === 'gen' && (want ? C.GENS[c.g] === want : c.g === MINE[b.id]));
    if (m >= 0) near = m; else if (MINE[b.id] === 'edge') near = 48;
    const taken = new Set([...bots.values()].filter(o => o !== b && o.home != null).map(o => o.home));
    const [r0, c0] = C.rc(near); let best = -1, bd = 1e9;
    s.cells.forEach((c, i) => { if (c || taken.has(i)) return; const [q, w] = C.rc(i), d = Math.abs(q - r0) * 1.05 + Math.abs(w - c0); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  const homePt = b => { const h = homeOf(b); b.home = h >= 0 ? h : null; return h >= 0 ? at(h) : spot(C.ROWS - 0.45, 1 + [...bots.keys()].indexOf(b.id)); };

  // ---- moves
  async function walk(b, p, { fast = 1 } = {}) {
    const d = Math.hypot(p.x - b.x, p.y - b.y); if (d < 2) return true;
    const seq = ++b.seq; b.el.classList.remove('nap', 'work');
    if (Math.abs(p.x - b.x) > 3) face(b, p.x > b.x ? 1 : -1);
    const ms = reduced ? 0 : Math.max(140, d / W() / (WALK[b.id] * fast) * 1000), x0 = b.x, y0 = b.y, t0 = now();
    b.el.classList.add('walk');
    await new Promise(done => {
      const step = () => { if (seq !== b.seq) return done(); const k = ms ? Math.min(1, (now() - t0) / ms) : 1, e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k); b.x = x0 + (p.x - x0) * (d > W() * 2 ? k : e); b.y = y0 + (p.y - y0) * (d > W() * 2 ? k : e); put(b); k < 1 ? requestAnimationFrame(step) : done(); };
      step();
      if (document.hidden) { b.x = p.x; b.y = p.y; put(b); done(); }
    });
    if (seq !== b.seq) return false;
    b.el.classList.remove('walk'); return true;
  }
  function face(b, d) { b.dir = d; b.face.style.transform = `scaleX(${d})`; }
  const hop = (b, h = 0.35, ms = 320) => (reduced ? null : b.body.animate([{ transform: 'scale(1.12,.84)' }, { transform: `translateY(${-h * 100}%) scale(.94,1.1)`, offset: 0.45 }, { transform: 'scale(1.14,.84)', offset: 0.85 }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.3,.6,.4,1)' }));
  const shake = (b, n = 3, ms = 420) => (reduced ? null : b.body.animate(Array.from({ length: n * 2 + 1 }, (_, k) => ({ transform: k === n * 2 ? 'none' : `rotate(${k % 2 ? 9 : -9}deg) translateY(${k % 2 ? 4 : 0}%)` })), { duration: ms }));
  function lift(b, i) { const c = get.state().cells[i]; if (c?.k !== 'item') return null; hidden.add(i); x.setArt(i, null); b.load.src = ART(c.c + c.t); b.load.hidden = false; hop(b, 0.12, 200); return c; }
  function lay(b, i) { b.load.hidden = true; if (i >= 0) hidden.delete(i); }
  const beside = (i, b) => { const p = at(i), left = (i % C.COLS === 0) || (b.x > p.x && i % C.COLS < C.COLS - 1); return { x: p.x + (left ? 1 : -1) * W() * 0.72, y: p.y + W() * 0.06 }; };

  // ---- what the player is touching (or has just put down) is theirs
  const free = () => { const t = now(), o = []; for (const [i, u] of hold) u > t ? o.push(i) : hold.delete(i); const d = get.touch(); for (const i of d) o.push(i); for (const b of bots.values()) if (b.res) o.push(...b.res); return o; };
  const same = (i, c) => { const y = get.state().cells[i]; return !!y && !!c && y.k === 'item' && y.c === c.c && y.t === c.t; };

  // the bench holds still while the player holds a part: what the preview promises is what happens
  const hand = async () => { for (let k = 0; k < 80 && get.dragging(); k++) await wait(100); };

  async function run(b, w) {
    b.busy = true; b.home = null; b.el.classList.remove('nap', 'work'); b.res = [w.from, w.at, ...(w.pairs || []).flat()].filter(i => i >= 0);
    const done = () => C.crewDo(get.state(), b.id, [], w);
    let took = -1, part = null;
    try {
      if (w.k === 'fetch') { if (!await walk(b, beside(w.at, b))) return; face(b, at(w.at).x > b.x ? 1 : -1); hop(b); await wait(150); sfx('servo'); x.renderCell(w.at, 'squash'); await hand(); const r = done(); if (r.ok) await x.act(r); return; }
      if (w.k === 'dig') { if (!await walk(b, beside(w.at, b), { fast: 1.2 })) return; face(b, at(w.at).x > b.x ? 1 : -1); for (let k = 0; k < 3; k++) { shake(b, 2, 260); x.jolt(w.at); sfx('crack'); await wait(250); } await hand(); const r = done(); if (r.ok) await x.act(r); hop(b, 0.5); return; }
      if (w.k === 'merge' || w.k === 'press') {
        if (!await walk(b, at(w.from))) return; await hand(); if (!C.crewOk(get.state(), w) || get.touch().includes(w.from)) return;
        part = lift(b, w.from); took = w.from; if (!await walk(b, w.k === 'press' ? beside(w.at, b) : at(w.at))) return; await hand();
        if (get.touch().includes(w.at) || !same(w.from, part)) return; const r = done(); lay(b, w.from); took = -1; if (!r.ok) return x.renderCell(w.from);
        hop(b, 0.22, 260); await x.act(r); return;
      }
      if (w.k === 'ship') {
        if (w.at >= 0) { if (!await walk(b, at(w.at))) return; if (!C.crewOk(get.state(), w)) return; part = lift(b, w.at); took = w.at; }
        const s = get.state(), n = s.orders.findIndex(o => o.id === w.id); if (n < 0 || !await walk(b, spot(-0.35, { van: 1, truck: 3, pickup: 5 }[w.slot] ?? 3))) return;
        lay(b, took); took = -1; hop(b, 0.4); await x.ship(w.slot, w.id); return;
      }
      if (w.k === 'polish') { if (!await walk(b, beside(w.at, b))) return; face(b, at(w.at).x > b.x ? 1 : -1); for (let k = 0; k < 3; k++) { shake(b, 1, 240); sfx('click'); await wait(240); } await hand(); const r = done(); if (r.ok) { hop(b, 0.3); await x.act(r); } return; }
      if (w.k === 'stomp') { if (!await walk(b, spot(4.4, 3))) return; hop(b, 1.1, 620); await wait(reduced ? 0 : 520); await hand(); const r = done(); if (r.ok) await x.act(r); return; }
    } finally {
      if (took >= 0) { lay(b, took); x.renderCell(took); } b.load.hidden = true;
      b.res = null; b.busy = false; b.idle = now();
    }
  }

  // ---- the clock
  let last = now(), hidPup = false;
  function tick() {
    const t = now(), dt = Math.min(1, (t - last) / 1000); last = t;
    if (document.hidden) return;
    sync(); if (get.blocked() || get.dragging()) return;
    for (const b of bots.values()) {
      if (b.busy || b.held) continue; const r = rob(b.id); if (!r) continue; b.cd -= dt;
      if (b.cd <= 0) { const w = C.crewWork(get.state(), r, free()); if (w) { b.cd = C.crewSec(get.state(), r); run(b, w).catch(() => { b.busy = false; }); continue; } b.cd = 1; }
      rest(b, t, r);
    }
  }
  function rest(b, t, r) {
    const c = b.home != null ? get.state().cells[b.home] : 1, still = t - b.idle;
    // a part landed under it, or it is standing in the way: step aside
    if ((c || b.home == null) && still > 350 && t > (b.stay || 0)) { b.busy = true; walk(b, homePt(b)).finally(() => { b.busy = false; b.idle = now(); }); return; }
    // on its line in the factory: hammering while that line really makes something
    const s = get.state(), L = r.job && s.built.includes('robot') ? (r.job === 'ship' ? null : s.lines[r.job]) : null, works = !!L && !L.wait && C.lineTarget(s, r.job) > 0;
    b.el.classList.toggle('work', works && still > 500);
    if (works) { b.el.classList.remove('nap'); return; }
    if (still > 14000) b.el.classList.add('nap');
    else if (!reduced && still > 1500 && Math.random() < 0.02) { Math.random() < 0.5 ? face(b, -b.dir) : hop(b, 0.12, 260); }
  }
  // robots that joined (or left with a new save)
  function sync() {
    const s = get.state(); for (const [id, b] of bots) if (!rob(id)) { b.el.remove(); bots.delete(id); }
    for (const r of s.robots) { let b = bots.get(r.id); if (!b && !(hidPup && r.id === 'pup') && !waiting.has(r.id)) { b = make(r, spot(8, 3)); b.cd = 1.5 + 1.7 * (bots.size - 1) + (r.id === 'titan' ? 8 : 0); const p = homePt(b); b.x = p.x; b.y = p.y; put(b); } if (b) { b.el.classList.toggle('gold', !!r.g); b.el.dataset.lv = r.lv || 1; } }
  }
  const waiting = new Set(); // built, but still in its entrance
  setInterval(tick, 200);

  // ---- picking a robot up: a tap says hello, a drop beside a machine gives it that machine
  const near = (px, py) => { const g = layer.getBoundingClientRect(), z = g.width / layer.offsetWidth || 1, X = (px - g.left) / z, Y = (py - g.top) / z; let best = null, bd = W() * 0.62; for (const b of bots.values()) { const d = Math.hypot(b.x - X, b.y - W() * 0.4 - Y); if (d < bd) { bd = d; best = b; } } return best && { b: best, X, Y }; };
  let held = null;
  function grab(e, i) {
    const c = get.state().cells[i]; if (c) return false; // a part always wins over a robot standing by it
    const q = near(e.clientX, e.clientY); if (!q || q.b.busy) return false;
    held = { b: q.b, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false }; q.b.held = true; q.b.seq++; return true;
  }
  addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.id) return; if (!held.moved && Math.hypot(e.clientX - held.x0, e.clientY - held.y0) < 7) return;
    if (!held.moved) { held.moved = true; held.b.el.classList.remove('nap', 'work', 'walk'); held.b.el.classList.add('held'); sfx('servo'); buzz('tap'); mark(held.b, true); }
    const g = layer.getBoundingClientRect(), z = g.width / layer.offsetWidth || 1; held.b.x = (e.clientX - g.left) / z; held.b.y = (e.clientY - g.top) / z + W() * 0.75; put(held.b); held.b.el.style.zIndex = 9999;
  });
  const drop = e => {
    if (!held || (e && e.pointerId !== held.id)) return; const { b, moved } = held; held = null; b.held = false; b.el.classList.remove('held'); mark(b, false); b.idle = now();
    if (!moved) { hello(b); return; }
    b.y -= W() * 0.4; put(b); hop(b, 0.2); const i = cellUnder(b), c = i >= 0 ? get.state().cells[i] : null, line = c?.k === 'gen' ? C.GENS[c.g] : c?.k === 'mach' ? 'toy' : null;
    if (line) { b.home = null; x.station(b.id, line); return; }
    b.home = i >= 0 && !c ? i : null; b.stay = now() + 9000; if (b.home != null) { const p = at(b.home); b.x = p.x; b.y = p.y; put(b); } sfx('click');
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  function mark(b, on) { get.state().cells.forEach((c, i) => { if (c?.k === 'gen' || c?.k === 'mach') cells[i].classList.toggle('post', on && (get.state().built.includes('robot') ? C.jobOpen(get.state(), c.k === 'mach' ? 'toy' : C.GENS[c.g]) : b.id === 'pup' && c.k === 'gen')); }); }
  function hello(b) { b.el.classList.remove('nap'); hop(b, 0.4); x.hello(b.id, b); }

  return {
    grab, layer, bots, tick,
    hidden: i => hidden.has(i),
    // the player moved or made something: it is left alone for a while
    keep(i, sec) { hold.set(i, now() + sec * 1000); },
    holdFor(id) { waiting.add(id); },
    // a robot steps off the Workbench (or wakes up) at a cell
    enter(id, i, cd = 2.5) { waiting.delete(id); const r = rob(id); if (!r) return null; bots.get(id)?.el.remove(); const b = make(r, at(i)); b.cd = cd; hop(b, 0.8, 520); return b; },
    pt(id) { const b = bots.get(id); if (!b) return null; const r = b.el.getBoundingClientRect(), a = x.rect(); return { x: r.left - a.left, y: r.top - a.top - W() * 0.6, w: W() }; },
    cheer(h = 0.3) { for (const b of bots.values()) if (!b.busy && !b.held && !b.el.classList.contains('nap')) setTimeout(() => hop(b, h), Math.random() * 220); },
    nudge(id, sec = 0.3) { const b = bots.get(id); if (b) b.cd = Math.min(b.cd, sec); },
    chase(id, pt) { const b = bots.get(id); return b && !b.busy ? (b.busy = true, walk(b, pt, { fast: 1.5 }).finally(() => { b.busy = false; b.idle = now(); })) : null; }, spot, at
  };
}
