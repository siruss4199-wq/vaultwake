// Records a scripted play session at human pace (a script, not a person).
// Moves are chosen by core.nextAction (the same advice the game shows) and performed
// with real pointer input on the visible page, so animations and sounds play.
//
//   PF_BASE=http://127.0.0.1:8080 PF_PATH=/v5/index.html [PF_Q=dl=v22] node tools/pf-record.cjs <outDir> [seconds=90] [seed=21] [device=iphone|desktop|WxH]
// Writes outDir/play.webm plus outDir/t<sec>.png every 15 s.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080', PATH = process.env.PF_PATH || '/v5/index.html';
const OUT = process.argv[2] || 'rec', SECS = +process.argv[3] || 90, SEED = +process.argv[4] || 21, DEV = process.argv[5] || 'iphone';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch();
  // v0.23: landscape frames as WxH (e.g. 907x510, CrazyGames' most common desktop embed)
  const dev = DEV === 'desktop' ? { viewport: { width: 1280, height: 800 } } : /^\d+x\d+$/.test(DEV) ? { viewport: { width: +DEV.split('x')[0], height: +DEV.split('x')[1] } } : { ...devices['iPhone 13'], hasTouch: false };
  const VIDEO = !process.env.PF_NOVIDEO;
  const ctx = await b.newContext({ ...dev, ...(VIDEO ? { recordVideo: { dir: OUT, size: dev.viewport } } : {}) });
  const p = await ctx.newPage();
  // v0.22: every overlay, card, banner, toast and tip that appears, with its time (the interruption log)
  await p.addInitScript(() => {
    const L = (window.__ui = []), t0 = performance.now(), seen = new WeakSet();
    const SEL = '.disc, .choice, .sheet, .bookSheet, .lvlUp, .banner, .toast.show, .coach.show, .coach.on, .tease';
    const note = el => { if (seen.has(el)) return; seen.add(el); L.push({ t: +((performance.now() - t0) / 1000).toFixed(1), cls: String(el.className).slice(0, 60), text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 90), blocks: getComputedStyle(el).pointerEvents !== 'none' && /disc|choice|sheet|bookSheet/.test(el.className) }); };
    const start = () => new MutationObserver(() => { for (const el of document.querySelectorAll(SEL)) note(el); for (const el of document.querySelectorAll('.toast:not(.show), .coach:not(.show):not(.on)')) seen.delete(el); }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    if (document.documentElement) start(); else addEventListener('DOMContentLoaded', start);
    // v0.23 readability sampler, once a second: is the objective on screen, is the next-step tip on screen
    // and not covering the objective's parts, and how far is the tip from the part(s) it points at
    const U = (window.__ux = []), R = e => e && e.getBoundingClientRect(), vis = r => r && r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    setInterval(() => {
      const goal = document.getElementById('goal'), gr = goal && !goal.hidden ? R(goal) : null, coach = document.querySelector('.coach.show:not(.away)'), cr = coach ? R(coach) : null;
      const needs = goal ? R(goal.querySelector('.needs')) : null;
      const covered = !!(cr && needs && needs.width && cr.left < needs.right && cr.right > needs.left && cr.top < needs.bottom && cr.bottom > needs.top);
      let dist = null; if (cr) for (const t of document.querySelectorAll('#grid .tsrc, #grid .tdst')) { const r = R(t), d = Math.hypot(r.left + r.width / 2 - (cr.left + cr.width / 2), r.top + r.height / 2 - (cr.top + cr.height / 2)); if (dist == null || d < dist) dist = Math.round(d); }
      const cell = R(document.querySelector('#grid .cell'));
      U.push({ t: +((performance.now() - t0) / 1000).toFixed(0), goal: vis(gr) ? 1 : 0, tip: vis(cr) ? 1 : 0, covered: covered ? 1 : 0, dist, cell: cell ? Math.round(cell.width) : 0, text: coach ? (coach.querySelector('.txt b')?.textContent || '').slice(0, 50) : '' });
    }, 1000);
  });
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  // PF_STATE=save.json (v0.25): start from a saved game (mid-game recordings) instead of a fresh one
  if (process.env.PF_STATE) await p.addInitScript(([st, KEY]) => { if (!sessionStorage.getItem('pfState')) { localStorage.setItem(KEY, st); sessionStorage.setItem('pfState', '1'); } }, [fs.readFileSync(process.env.PF_STATE, 'utf8'), process.env.PF_KEY || 'pocket-foundry-v9']); // PF_KEY: save key (v0.26 variants: pocket-foundry-v9-cxd)
  await p.goto(`${BASE}${PATH}?debug${process.env.PF_STATE ? '' : '&reset'}&seed=${SEED}${process.env.PF_Q ? '&' + process.env.PF_Q : ''}`); // PF_Q: extra query, e.g. dl=v22
  await p.waitForTimeout(1500);
  const t0 = Date.now(), T = () => (Date.now() - t0) / 1000;
  let shot = 0, moves = 0;
  const center = async sel => { const r = await p.locator(sel).first().boundingBox().catch(() => null); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const cell = i => center(`.cell[data-i="${i}"]`);
  const drag = async (a, z) => { if (!a || !z) return; await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let k = 1; k <= 12; k++) { await p.mouse.move(a.x + (z.x - a.x) * k / 12, a.y + (z.y - a.y) * k / 12); await p.waitForTimeout(16); } await p.mouse.up(); };
  const click = async q => { if (!q) return; await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); };
  const snaps = [], acts = {}, probe = [], probeSeen = new Set(); let lastSnap = -30;
  while (T() < SECS) {
    // v0.24: where the run is every 30 s (level, buildings, coins, board fill, orders, what the moves were)
    if (T() - lastSnap >= 30) { lastSnap = T(); snaps.push({ t: Math.round(T()), ...(await p.evaluate(() => { const s = __pf5.state; return { level: s.level, built: s.built.length, coins: s.coins, filled: s.cells.filter(Boolean).length, items: s.cells.filter(x => x && x.k === 'item').length, orders: s.orders.length, merges: s.stats?.merges || 0, taps: s.stats?.taps || 0, delivered: s.stats?.delivered || 0 }; })), acts: { ...acts } }); }
    if (T() >= shot * (+process.env.PF_SHOT || 15)) { await p.screenshot({ path: path.join(OUT, `t${String(shot * (+process.env.PF_SHOT || 15)).padStart(4, '0')}.png`) }); shot++; }
    // dismiss overlays (intro, discovery cards, rewards) the way a player taps through them
    // 1.1: the choice of robot, a repair tray (solved by search, played with real taps), a passing mouse
    if (await p.$('.pickBot .pick')) { await p.waitForTimeout(2600); acts.pickBot = (acts.pickBot || 0) + 1; const q = await p.$$('.pickBot .pick'); await q[SEED % 2]?.click().catch(() => {}); await p.waitForTimeout(900); continue; }
    if (await p.$('.casePlay:not(.won)')) {
      await p.waitForTimeout(1500); acts.repair = (acts.repair || 0) + 1;
      const way = await p.evaluate(async () => { const M = await import('./cases.mjs'), s = __pf5.state, cell = s.cells.find(x => x?.k === 'case'), q = M.caseOf(__pf5.C.jobCase(s) >= 0 && !cell ? __pf5.C.jobCase(s) : cell ? cell.n : __pf5.C.jobCase(s));
        const go = (cs, left, way) => { if (M.solved(cs, q.goal)) return way; if (!left) return null; for (let a = 0; a < cs.length; a++) if (cs[a] && cs[a] !== '#') for (let z = 0; z < cs.length; z++) { const r = a !== z && M.move(cs, a, z), w = r && go(r.cells, left - 1, [...way, [a, z]]); if (w) return w; } return null; };
        return go(q.cells, q.moves, []); });
      for (const [a, z] of way || []) { await click(await center(`.pc0[data-i="${a}"]`)); await p.waitForTimeout(450); await click(await center(`.pc0[data-i="${z}"]`)); await p.waitForTimeout(1300); }
      await p.waitForTimeout(1500); if (await p.$('.casePlay')) await p.keyboard.press('Escape'); continue;
    }
    if (await p.$('.mouse') && Math.random() < 0.5) { const q = await center('.mouse'); if (q && q.x > 20) { acts.mouse = (acts.mouse || 0) + 1; await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(900); continue; } }
    const cs = await p.evaluate(() => __pf5.state.cells.findIndex(x => x?.k === 'case')); if (cs >= 0 && T() - (acts.lastCase || -99) > 45) { acts.lastCase = T(); await click(await cell(cs)); await p.waitForTimeout(900); continue; }
    const ov = await p.$('.disc, .bookSheet');
    // v0.24: an open sheet (Factory, help, tasks) is closed the way a player does (outside tap / Esc), not by pressing its first button
    if (ov && await ov.evaluate(e => e.classList.contains('bookSheet'))) { acts.closeSheet = (acts.closeSheet || 0) + 1; await p.keyboard.press('Escape'); await p.waitForTimeout(700); if (await p.$('.bookSheet')) await p.evaluate(() => document.querySelector('.bookSheet')?.remove()); continue; }
    const pick = await p.$('.choice button');
    if (pick && !ov) { await p.waitForTimeout(900); acts.choice = (acts.choice || 0) + 1; await pick.click().catch(() => {}); await p.waitForTimeout(700); continue; }
    if (ov) { const go = await ov.$('button.go, button'); if (go) await go.click().catch(() => {}); else await ov.dispatchEvent('pointerdown').catch(() => {}); await p.waitForTimeout(700); continue; }
    // 1.0: spend coins the way the game offers it: the lit chip, then the card's button (or the robot's in the Factory)
    if (await p.$('.boostChip.one.on') && T() - (acts.lastBuy || -99) > 14) {
      acts.lastBuy = T(); await click(await center('.boostChip.one')); await p.waitForTimeout(1500);
      const buy = await p.$('.bookSheet .buy:not(.poor)'); if (buy) { acts.buy = (acts.buy || 0) + 1; await buy.click().catch(() => {}); await p.waitForTimeout(700); }
      if (await p.$('.bookSheet.factorySheet')) { const x = await p.$('.bookSheet .x'); if (x) await x.click().catch(() => {}); }
      await p.waitForTimeout(3200); continue;
    }
    if (await p.$('#goal.dist .go')) { acts.load = (acts.load || 0) + 1; await click(await center('#goal .go')); await p.waitForTimeout(2600); continue; }
    const a = await p.evaluate(() => { const s = __pf5.state, C = __pf5.C; return C.nextAction(s); });
    // PF_TIPPROBE=1 (v0.24): on each new guided step, stand still 6.5 s like a reader would, then record whether
    // the step's parts glow on screen and whether the moving hand appears and lands on one of those parts
    if (process.env.PF_TIPPROBE) {
      const c = await p.evaluate(() => __pf5.coach());
      const key = c && c.focus && ['lesson', 'task'].includes(c.mode) && c.kind !== 'info' ? c.id + ':' + c.focus.from + ',' + c.focus.at : null;
      if (key && !probeSeen.has(key)) {
        probeSeen.add(key); await p.waitForTimeout(6500);
        probe.push(await p.evaluate(k => {
          const R = e => e.getBoundingClientRect(), on = r => r.width > 2 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
          const glow = [...document.querySelectorAll('#grid .tsrc, #grid .tdst')].filter(e => on(R(e)));
          const hand = document.querySelector('#fx .hand, .hand'), hr = hand && R(hand);
          const near = hr && glow.some(e => { const r = R(e); return Math.hypot(hr.left + hr.width / 2 - (r.left + r.width / 2), hr.top + hr.height / 2 - (r.top + r.height / 2)) < r.width * 1.6; });
          const coach = document.querySelector('.coach.show:not(.away)'), cr = coach && R(coach);
          return { key: k, t: Math.round(performance.now() / 1000), glow: glow.length, hand: hand ? 1 : 0, handOnPart: near ? 1 : 0, tipShown: cr && on(cr) ? 1 : 0, text: coach ? (coach.querySelector('.txt b')?.textContent || '').slice(0, 50) : '' };
        }, key));
        continue;
      }
    }
    // 1.1: a player who sees a chain takes it (parts next to each other that run on)
    const ch = await p.evaluate(() => { const s = __pf5.state, C = __pf5.C; if (!s.en?.includes('c')) return null; let b = null, n = 1; s.cells.forEach((q, i) => { if (q?.k === 'item') s.cells.forEach((w, k) => { if (k !== i && C.canMerge(q, w)) { const m = C.chainLen(s, i, k).n; if (m > n) { n = m; b = [i, k]; } } }); }); return b; });
    if (ch) { acts.chain = (acts.chain || 0) + 1; await drag(await cell(ch[0]), await cell(ch[1])); moves++; await p.waitForTimeout(1500 + Math.random() * 500); continue; }
    if (!a) { acts.none = (acts.none || 0) + 1; await p.waitForTimeout(900); continue; }
    acts[a.k] = (acts[a.k] || 0) + 1;
    // 1.1: like a player who looks, drop a pair where it runs on
    if (a.k === 'merge') a.pair = await p.evaluate(([x, y]) => { const s = __pf5.state, C = __pf5.C; if (!s.en?.includes('c')) return [x, y]; const f = s.cells[x]; let b = [x, y], n = 0; s.cells.forEach((q, i) => { if (q?.k === 'item' && q.c === f.c && q.t === f.t) s.cells.forEach((w, k) => { if (k !== i && C.canMerge(q, w)) { const m = C.chainLen(s, i, k).n; if (m > n) { n = m; b = [i, k]; } } }); }); return b; }, a.pair);
    if (a.k === 'merge') await drag(await cell(a.pair[0]), await cell(a.pair[1]));
    else if (a.k === 'press' || a.k === 'bench' || a.k === 'invest') await drag(await cell(a.from), await cell(a.at));
    else if (a.k === 'make' || a.k === 'open' || a.k === 'refill' || a.k === 'rescue') await click(await cell(a.at));
    else if (a.k === 'build') { const g = await center('#goal .go'); if (g) await click(g); else await p.evaluate(() => __pf5.build()); }
    else if (a.k === 'sell') { const q = await center(`.bubble[data-slot="${a.slot}"]`); if (q) await click(q); }
    else { await p.waitForTimeout(500); }
    moves++;
    await p.waitForTimeout(950 + Math.random() * 500);
  }
  const st = await p.evaluate(() => ({ built: __pf5.state.built, coins: __pf5.state.coins }));
  const ui = await p.evaluate(() => window.__ui || []), ux = await p.evaluate(() => window.__ux || []);
  const tel = await p.evaluate(() => __pf5.telemetry().summary).catch(() => null);
  fs.writeFileSync(path.join(OUT, 'ui-log.json'), JSON.stringify({ ui, tel, ux, snaps, acts, probe }, null, 1));
  const v = p.video(); await ctx.close();
  if (v) fs.renameSync(await v.path(), path.join(OUT, 'play.webm'));
  console.log(JSON.stringify({ moves, secs: SECS, ...st, errors }));
  await b.close();
})();
