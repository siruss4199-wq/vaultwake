// 1.1 in a real browser, with real pointer input: the opening, the crew, the choice, chains, repairs, an old save.
//   PF_BASE=http://127.0.0.1:8080 node tests/pf110-browser.cjs
const { chromium, firefox, webkit } = require('playwright'); const assert = require('assert'), fs = require('fs'), path = require('path');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080', engine = { chromium, firefox, webkit }[process.env.PF_ENGINE || 'chromium'];
const SIZES = { phone: { width: 390, height: 844 }, small: { width: 360, height: 640 }, desktop: { width: 1280, height: 720 } };
let n = 0; const ok = m => { n++; console.log('ok', m); };
(async () => {
  const b = await engine.launch(); const errs = [];
  const open = async (size, q = '', save = null) => { const c = await b.newContext({ viewport: SIZES[size] }), p = await c.newPage(); p.on('pageerror', e => errs.push(size + ': ' + e.message)); if (save) await p.addInitScript(s => { if (!sessionStorage.x) { localStorage.setItem('pocket-foundry-1', s); sessionStorage.x = 1; } }, save); await p.goto(`${BASE}/v5/index.html?debug&nosdk&seed=5${q}`); await p.waitForFunction(() => window.__pf5?.state); await p.waitForTimeout(900); return p; };
  const mid = async (p, i) => { const r = await p.locator(`.cell[data-i="${i}"]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const drag = async (p, a, z, hold) => { const [x, y] = await mid(p, a), [u, v] = await mid(p, z); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + u) / 2, (y + v) / 2, { steps: 4 }); await p.mouse.move(u, v, { steps: 4 }); if (hold) await hold(); await p.mouse.up(); };
  const st = (p, f) => p.evaluate(f);
  await Promise.all(Object.keys(SIZES).map(async size => {
    const p = await open(size);
    const first = await st(p, () => ({ dawn: document.querySelector('.app').classList.contains('dawn'), bots: document.querySelectorAll('.cbot').length, card: document.querySelectorAll('.coach.show, .disc, .choice, .bookSheet').length, goal: document.querySelector('#goal .gname').textContent, over: document.documentElement.scrollWidth > innerWidth }));
    assert.deepEqual(first, { dawn: true, bots: 0, card: 0, goal: 'Wake the Clockwork Pup', over: false }); ok(`${size}: asleep, no cards, one goal`);
    await drag(p, 29, 31); await p.waitForFunction(() => __pf5.state.cells.some(x => x?.c === 'gear' && x.t === 3 && x.k === 'item'), null, { timeout: 4000 }); await p.waitForTimeout(700);
    const at = await st(p, () => [__pf5.state.cells.findIndex(x => x?.t === 3 && x.k === 'item'), __pf5.state.cells.findIndex(x => x?.k === 'bench')]); await drag(p, ...at);
    await p.waitForTimeout(150); assert.equal(await p.locator('.cbot').count(), 0, 'no second Pup before it wakes');
    await p.waitForFunction(() => document.querySelectorAll('.cbot').length === 1 && !document.querySelector('.app').classList.contains('dawn'), null, { timeout: 6000 }); ok(`${size}: the Pup wakes and the light comes up`);
    await p.waitForFunction(() => __pf5.state.cells.some(x => x?.g === 'lumber'), null, { timeout: 15000 }); ok(`${size}: the Pup digs out the Sawmill by itself`);
    assert.ok(await st(p, () => __pf5.state.orders.length > 0)); await p.context().close();
  }));
  const late = fs.readFileSync(path.join(__dirname, 'fixtures/v1-late.json'), 'utf8'), old = JSON.parse(late);
  await Promise.all([(async () => {
    const p = await open('phone', '', late); const s = await st(p, () => ({ en: __pf5.state.en, coins: __pf5.state.coins, bots: document.querySelectorAll('.cbot').length, robots: __pf5.state.robots.length, lv: __pf5.state.level }));
    assert.equal(s.en, 'abc'); assert.ok(s.coins >= old.coins); assert.equal(s.lv >= old.level, true); assert.equal(s.robots, old.robots.length); assert.equal(s.bots, old.robots.length); ok('a 1.0 save opens in 1.1 with its robots on the bench');
    const did = await st(p, () => __pf5.state.robots.reduce((n, r) => n + (r.did || 0), 0)); await p.waitForFunction(d => __pf5.state.robots.reduce((n, r) => n + (r.did || 0), 0) >= d + 3, did, { timeout: 30000 }); ok('the crew really works');
    const pick = await st(p, () => { const s = __pf5.state, i = s.cells.findIndex(x => x?.k === 'item'), e = s.cells.findIndex(x => !x); return [i, e]; });
    if (await st(p, i => 0, 0) === 0) await drag(p, ...pick, async () => { const a = await st(p, () => JSON.stringify(__pf5.state.robots.map(r => r.did || 0))); await p.waitForTimeout(2500); assert.equal(await st(p, () => JSON.stringify(__pf5.state.robots.map(r => r.did || 0))), a); }); ok('the bench holds still while a part is in hand');
    await p.context().close();
  })(), (async () => {
    const s = structuredClone(old); s.en = 'abc'; s.q1 = 1; s.botQ = ['pup', 'sorter', 'crane', 'courier', 'lucky', 'titan']; s.dist.jobs = [{ k: 'fix', got: 0, ok: false, need: 3, base: 0 }, { k: 'chain', got: 0, ok: false, need: 7 }, { k: 'spill', got: 0, ok: false, need: 60 }]; s.dist.cur = 0; s.dist.twist = 'gold'; s.cells = s.cells.map(x => (x?.k === 'item' ? null : x));
    const p = await open('desktop', '', JSON.stringify(s)); await p.click('#goal .go'); await p.waitForSelector('.casePlay');
    const way = await st(p, async () => { const M = await import('./cases.mjs'), q = M.caseOf(0), go = (cs, left, w) => { if (M.solved(cs, q.goal)) return w; if (!left) return null; for (let a = 0; a < cs.length; a++) for (let z = 0; z < cs.length; z++) { const r = a !== z && cs[a] && M.move(cs, a, z), o = r && go(r.cells, left - 1, [...w, [a, z]]); if (o) return o; } return null; }; return go(q.cells, q.moves, []); });
    for (const [a, z] of way) { await p.click(`.pc0[data-i="${a}"]`); await p.click(`.pc0[data-i="${z}"]`); await p.waitForTimeout(900); }
    await p.waitForFunction(() => __pf5.state.dist.jobs[0].got === 1, null, { timeout: 5000 }); ok('a repair is solved by hand and counts'); await p.waitForTimeout(900); await p.keyboard.press('Escape');
    await p.evaluate(() => { document.querySelectorAll('.bookSheet').forEach(n => n.remove()); __pf5.plan?.(); }); await p.waitForSelector('.bookSheet [data-j="1"]'); await p.click('.bookSheet [data-j="1"]'); await p.waitForFunction(() => __pf5.C.bestChain(__pf5.state), null, { timeout: 8000 }); await p.waitForTimeout(1800);
    const ch = await st(p, () => __pf5.C.bestChain(__pf5.state)); assert.ok(ch.n >= 3, 'a run of three or more'); let shown = ''; await drag(p, ...ch.pair, async () => { shown = await p.getAttribute(`.cell[data-i="${ch.pair[1]}"]`, 'data-chain'); }); assert.equal(shown, '×' + ch.n); await p.waitForFunction(() => __pf5.state.dist.jobs[1].got >= 1, null, { timeout: 5000 }); ok(`Domino Day lays out a run (${shown}) and the preview is true`); await p.context().close();
  })(), (async () => {
    const p = await open('phone', '&en=0&reset'); assert.equal(await st(p, () => __pf5.state.en || ''), ''); assert.equal(await p.locator('.cbot, .cell.asleep').count(), 0); ok('plain 1.0 still opens with en=0'); await p.context().close();
  })()]);
  assert.deepEqual(errs, []); ok('no page errors'); await b.close(); console.log(`pf110 browser: ${n} checks passed`);
})().catch(e => { console.error((e.stack || e.message).slice(0, 900)); process.exit(1); });
