// 1.0 in a real browser. PF_BASE=http://127.0.0.1:8080 node tests/pf100-browser.cjs [group,...]
// Groups run side by side, each in its own page, so the whole file takes well under a minute.
const { chromium, devices } = require('playwright');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080', PATH = process.env.PF_PATH || '/v5/index.html', KEY = 'pocket-foundry-1', SHOT = process.env.PF_SHOT;
let pass = 0, fail = 0; const ok = (g, c, m) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${g}: ${m}`); };
(async () => {
  const C = await import('../v5/core.mjs'), b = await chromium.launch();
  const part = (c, t) => ({ k: 'item', c, t });
  // a factory at a chosen point, made by the real rules
  function factory(built, patch = {}) {
    let s = C.createState({ seed: 7, cx: 'r' });
    for (const id of built) for (let g = 0; g < 9 && !s.built.includes(id); g++) {
      s.cells = s.cells.map(x => (x?.k === 'item' || x?.k === 'box' || x?.k === 'gift' ? null : x));
      C.contract(s).filter(n => !n.done).forEach(n => { s.cells[s.cells.findIndex(x => !x)] = part(n.c, n.t); });
      s = C.build(s).state;
    }
    s.cells = s.cells.map(x => (x?.k === 'item' || x?.k === 'box' || x?.k === 'gift' ? null : x));
    s.tut.off = true; s.tut.intro = 1; Object.assign(s, patch); return s;
  }
  const put = (s, ...parts) => { for (const [c, t] of parts) s.cells[s.cells.findIndex(x => !x)] = part(c, t); return s; };
  const ALL = ['toyshop', 'power', 'robot', 'machine', 'warehouse', 'rocket'];
  async function open(g, { state, old, dev, q = '' } = {}) {
    const ctx = await b.newContext(dev || devices['iPhone 13']), pg = await ctx.newPage(); pg.errs = [];
    pg.on('pageerror', e => pg.errs.push(e.message)); pg.on('response', r => r.status() >= 400 && pg.errs.push(r.status() + ' ' + r.url()));
    if (state) state.clock = Date.now();
    await pg.addInitScript(([k, s, o]) => { if (sessionStorage.getItem('x')) return; sessionStorage.setItem('x', 1); if (s) localStorage.setItem(k, s); for (const [a, v] of Object.entries(o || {})) localStorage.setItem(a, v); }, [KEY, state && JSON.stringify(state), old]);
    await pg.goto(`${BASE}${PATH}?debug&nosdk${q}`, { waitUntil: 'load' }); await pg.waitForFunction(() => window.__pf5 && !document.getElementById('boot'), null, { timeout: 20000 }); await pg.waitForTimeout(500);
    pg.s = () => pg.evaluate(() => window.__pf5.state); pg.until = (f, a, ms = 12000) => pg.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
    pg.shot = async n => { if (SHOT) await pg.screenshot({ path: `${SHOT}/${g}-${n}.png` }); };
    return pg;
  }
  const T = {
    async first(g) {
      const p = await open(g); const s = await p.s();
      ok(g, s.cx === 'r' && await p.locator('#boot').count() === 0 && !await p.locator('.disc, .bookSheet').count(), 'a new visit starts on the board, with no intro screen');
      ok(g, await p.locator('#settings').isVisible() && !await p.locator('#mute').isVisible(), 'one settings button instead of three');
      const i = s.cells.findIndex(x => x?.k === 'gen'), n0 = s.cells.filter(Boolean).length;
      for (let k = 0; k < 5; k++) { await p.locator(`.cell[data-i="${i}"]`).click(); await p.waitForTimeout(120); }
      const s1 = await p.s(); ok(g, s1.coins === s.coins && s1.cells.filter(Boolean).length > n0 + 6, 'machines are free and do not run dry');
      await p.reload(); await p.waitForTimeout(900); ok(g, (await p.s()).stats.taps === s1.stats.taps, 'reload keeps the game'); return p;
    },
    async building(g) {
      const p = await open(g, { state: factory(['toyshop', 'power'], { coins: 700 }) });
      ok(g, await p.locator('.boostChip.one.on').isVisible(), 'the chip lights up when coins can buy an upgrade');
      const at = await p.evaluate(() => { const r = document.querySelector('.layer[data-layer="bld-toyshop"]').getBoundingClientRect(); return [r.left + r.width * 0.33, r.top + r.height * 0.33]; });
      await p.evaluate(() => window.__pf5.peek(true, 9000)); await p.waitForTimeout(600);
      const q = await p.evaluate(async () => { const { BOXES } = await import(new URL('factory-boxes.mjs', location.href)); const b = BOXES['bld-toyshop'], r = document.getElementById('stage').getBoundingClientRect(); return [r.left + r.width * (b[0] + b[2]) / 200, r.top + r.height * (b[1] * 0.4 + b[3] * 0.6) / 100]; }).catch(() => at);
      await p.mouse.click(Math.min(380, Math.max(8, q[0])), q[1]);
      ok(g, await p.until(() => !!document.querySelector('.bookSheet.bld')), 'tapping a building opens its card'); await p.shot('card');
      await p.click('.bld .buy'); ok(g, await p.until(() => window.__pf5.state.up.toyshop === 2 && !!document.querySelector('[data-layer="bld-toyshop-2"]') && !document.querySelector('[data-layer="bld-toyshop"]')), 'the building looks different at level 2');
      await p.waitForTimeout(500); await p.shot('raised'); await p.waitForTimeout(3600);
      ok(g, (await p.s()).coins === 610, 'and costs what the card said');
      await p.evaluate(() => window.__pf5.raise('toyshop')); ok(g, await p.locator('.bld .nx').count() === 2, 'level 3 offers two ways'); await p.click('.bld .buy[data-a="b"]');
      ok(g, await p.until(() => !!document.querySelector('[data-layer="bld-toyshop-3b"]')), 'the chosen one stands on the street'); await p.waitForTimeout(3800);
      await p.evaluate(() => window.__pf5.raise('power')); await p.click('.bld .buy'); ok(g, (await p.s()).up.power === undefined && await p.locator('.toast.show').isVisible(), 'too few coins: it says how many are missing'); return p;
    },
    async build(g) {
      const s = factory(['toyshop']); const n = C.contract(s); put(s, ...n.map(x => [x.c, x.t])); const p = await open(g, { state: s });
      const from = s.cells.findIndex(x => x?.k === 'item'), a = await p.locator(`.cell[data-i="${from}"]`).boundingBox(), z = await p.locator('#goal').boundingBox();
      await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(z.x + 60, z.y + 20, { steps: 8 }); await p.mouse.up();
      ok(g, await p.until(() => window.__pf5.state.site?.done.filter(Boolean).length === 1), 'a part dropped on the goal bar goes into the building');
      await p.waitForTimeout(4200); await p.locator('#goal .go').click(); ok(g, await p.until(() => window.__pf5.state.built.includes('power'), null, 9000), 'Finish puts in the rest'); return p;
    },
    async factory(g) {
      const s = factory(['toyshop', 'power', 'robot'], { coins: 400, store: { gear3: 2, crate2: 1 }, robots: [{ id: 'pup', g: 0, job: 'gear', lv: 1 }], bp: 1 }); const p = await open(g, { state: s });
      await p.click('#factory'); ok(g, await p.locator('.factorySheet.one .fr').count() === 1 && await p.locator('.shelf button').count() === 2, 'robots, their jobs and Storage on one sheet'); await p.shot('sheet');
      await p.click('.fr .buy'); ok(g, (await p.s()).robots[0].lv === 2 && (await p.s()).coins === 330, 'a robot gets better for coins');
      await p.selectOption('.fr select', 'crate'); ok(g, (await p.s()).robots[0].job === 'crate', 'its job can be changed');
      await p.click('.shelf button >> nth=0'); ok(g, await p.until(() => Object.values(window.__pf5.state.store).reduce((a, b) => a + b, 0) === 2), 'a stored part comes out onto the bench');
      await p.click('.factorySheet .x'); await p.evaluate(() => window.__pf5.tick(40)); ok(g, await p.until(() => window.__pf5.state.stats.lineUnits > 0), 'robots make parts'); await p.waitForTimeout(700);
      const m = await p.locator('.making').boundingBox().catch(() => null), w = p.viewportSize().width; ok(g, !m || (m.x >= 0 && m.x + m.width <= w), 'the "making" bubble stays on screen'); return p;
    },
    async district(g) {
      const s = factory(ALL, { coins: 500 }); const p = await open(g, { state: s });
      ok(g, /Freight/.test(await p.locator('#goal .gname').innerText()), 'after the Rocket the goal bar gives a district job'); await p.click('#goal .gname');
      ok(g, await p.locator('.dist .job').count() === 3 && await p.locator('.dist .mk').count() === 1, 'the district sheet: three jobs and a landmark'); await p.shot('sheet');
      await p.click('.dist [data-j="1"]'); ok(g, (await p.s()).dist.cur === 1 && /Catalogue/.test(await p.locator('#goal .gname').innerText()), 'another job can be picked');
      await p.evaluate(() => { const g = window.__pf5, s = structuredClone(g.state); g.C.contract(s).forEach(n => { s.cells[s.cells.findIndex(x => !x)] = { k: 'item', c: n.c, t: n.t }; }); g.set({ cells: s.cells }); });
      await p.locator('#goal .go').click(); ok(g, await p.until(() => window.__pf5.state.dist.jobs[1].ok && /done!/.test(document.querySelector('.banner b')?.textContent || '')), 'a finished job is celebrated and paid'); await p.shot('done'); return p;
    },
    async freight(g) {
      const s = factory(ALL, { coins: 100 }); put(s, ['crate', 5], ['crate', 4]); const p = await open(g, { state: s });
      ok(g, /Load/.test(await p.locator('#goal .go').innerText()), 'the train offers to load'); await p.click('#goal .go'); ok(g, await p.until(() => window.__pf5.state.dist.jobs[0].got === 24), 'parts count by weight'); return p;
    },
    async landmark(g) {
      const s = factory(ALL, { coins: 5000 }); s.dist.jobs.forEach(j => { j.ok = true; j.got = j.need; }); s.dist.cur = -1; put(s, ...C.contract(s).map(n => [n.c, n.t])); const p = await open(g, { state: s });
      ok(g, /Clock Tower/.test(await p.locator('#goal .gname').innerText()), 'then the landmark'); await p.locator('#goal .go').click(); ok(g, await p.until(() => /Build/.test(document.querySelector('#goal .go')?.textContent || '')), 'parts in: it asks for its coins');
      ok(g, await p.locator('.layer.rising[data-layer="mark-clock"]').count() === 1, 'and already rises on the street'); await p.locator('#goal .go').click();
      ok(g, await p.until(() => window.__pf5.state.dist.marks[0] === 'clock' && /Clock/.test(document.querySelector('.banner b')?.textContent || '')), 'the landmark opens'); await p.shot('open');
      ok(g, await p.until(() => !document.querySelector('.app.peek') && /Launch/.test(document.querySelector('#goal .gname')?.textContent || '')), 'and the next chapter begins'); await p.waitForTimeout(500); await p.shot('after'); return p;
    },
    async tips(g) {
      for (const d of [150, 900, 2200]) { // whenever it happens, switching tips off ends the guided step too
        const p = await open(g); await p.waitForTimeout(d); await p.click('#settings'); await p.click('[data-tips="off"]'); await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.bookSheet').forEach(n => n.remove())); await p.waitForTimeout(2300);
        ok(g, await p.locator('.coach.show').count() === 0, `tips off after ${d} ms: no card comes back`); if (d === 2200) return p; await p.context().close();
      }
    },
    async save(g) {
      const o = C.createState({ seed: 5, cx: 'b' }); o.coins = 321; o.stats.taps = 9; const p = await open(g, { old: { 'pocket-foundry-v9-cxb': JSON.stringify(o) } });
      ok(g, (await p.s()).cx === 'r' && (await p.s()).coins === 321, 'a v0.26 factory moves to 1.0'); ok(g, await p.evaluate(() => !!localStorage.getItem('pocket-foundry-v9-cxb')), 'the old save is left alone');
      await p.click('#settings'); await p.shot('settings'); await p.click('[data-s="off"]'); await p.reload(); await p.waitForTimeout(800); await p.click('#settings'); ok(g, await p.locator('[data-s="off"].on').count() === 1, 'sound choice is kept');
      await p.click('[data-a="restart"]'); await p.click('.confirm [data-k="no"]'); ok(g, (await p.s()).coins === 321, 'Start over asks first'); await p.click('#settings'); await p.click('[data-a="restart"]'); await Promise.all([p.waitForNavigation(), p.click('.confirm [data-k="yes"]')]); await p.waitForTimeout(900);
      ok(g, (await p.s()).coins === 15, 'then a fresh factory, without the old save coming back'); await p.addInitScript(k => { if (!sessionStorage.getItem('y')) { sessionStorage.setItem('y', 1); localStorage.setItem(k, '{broken'); } }, KEY); await p.reload(); await p.waitForTimeout(1000); ok(g, (await p.s().catch(() => ({}))).cx === 'r', 'a damaged save still starts'); return p;
    },
    async away(g) {
      const s = factory(['toyshop', 'power', 'robot'], { robots: [{ id: 'pup', g: 0, job: 'gear', lv: 1 }], bp: 1 }); const p = await open(g, { state: s });
      await p.evaluate(() => window.__pf5.away(3 * 3600)); ok(g, await p.until(() => !!document.querySelector('.disc.away')), 'back after 3 hours: what the robots made'); await p.shot('card'); await p.locator('.disc.away').click(); ok(g, await p.locator('.disc').count() === 0, 'one tap to go on'); return p;
    },
    async layout(g) {
      const s = factory(ALL, { coins: 9000, up: { toyshop: 3, power: 3, robot: 3, machine: 3, warehouse: 3, rocket: 3 }, spec: { toyshop: 'a', power: 'b', robot: 'b', machine: 'a', warehouse: 'b', rocket: 'b' } }); s.dist.marks = ['clock', 'wheel', 'turbine', 'airship', 'dome', 'monument']; s.dist.seasons = 1; let p;
      for (const [w, h] of [[320, 568], [360, 640], [390, 844], [768, 1024], [907, 510], [1280, 720], [1920, 1080]]) {
        if (p) await p.context().close(); p = await open(g, { state: structuredClone(s), dev: { viewport: { width: w, height: h } } });
        const bad = await p.evaluate(() => { const W = innerWidth, H = innerHeight, out = []; for (const q of ['#goal', '#coinPill', '.boostChip', '#grid', '#settings', '#factory', '#book', '#bin']) { const r = document.querySelector(q)?.getBoundingClientRect(); if (!r || r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push(q); } const c = document.querySelector('.boostChip').getBoundingClientRect(), l = document.getElementById('lvl').getBoundingClientRect(); if (l.width && c.left < l.right) out.push('chip over level'); if (document.documentElement.scrollWidth > W) out.push('scrolls'); return out; });
        ok(g, !bad.length, `${w}x${h} everything in view ${bad.join(' ')}`); await p.shot(`${w}x${h}`);
        for (const v of ['plan', 'factory', 'settings', 'book']) { await p.evaluate(v => window.__pf5[v](), v); const r = await p.locator('.bookSheet .sheet').boundingBox(); if (!(r && r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h)) ok(g, false, `${w}x${h} ${v} sheet fits`); await p.evaluate(() => document.querySelectorAll('.bookSheet').forEach(n => n.remove())); }
      } return p;
    }
  };
  const want = process.argv[2] ? process.argv[2].split(',') : Object.keys(T), q = [...want];
  await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) { const g = q.shift(); try { const p = await T[g](g); ok(g, !p.errs.length, 'no errors ' + p.errs.slice(0, 2).join(' | ')); await p.context().close(); } catch (e) { ok(g, false, 'threw ' + e.message.split('\n')[0]); } } }));
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
