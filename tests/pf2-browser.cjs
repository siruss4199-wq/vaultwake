// Pocket Foundry 2.0 browser checks. Needs a static server: python3 -m http.server 8080
// Usage: node tests/pf2-browser.cjs   (PF_BASE overrides the base URL)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080';
const URL = `${BASE}/v4/machine.html?debug=1`;
const OUT = 'test-artifacts';
const KEY = 'pocket-foundry-v2';
fs.mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: 'phone-320x568', width: 320, height: 568, mobile: true },
  { name: 'phone-360x640', width: 360, height: 640, mobile: true },
  { name: 'phone-390x844', width: 390, height: 844, mobile: true },
  { name: 'phone-430x932', width: 430, height: 932, mobile: true },
  { name: 'desktop-768x900', width: 768, height: 900, mobile: false },
  { name: 'desktop-1280x720', width: 1280, height: 720, mobile: false }
];

const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
const cell = (page, i) => page.locator(`.pf-cell[data-cell="${i}"]`);
async function tapOrClick(page, loc, mobile) { if (mobile) await loc.tap(); else await loc.click(); }

async function assertLayout(page, vp, label) {
  const r = await page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight;
    const out = [];
    for (const sel of ['.pf-top', '.pf-line', '.pf-product', '.pf-goal', '.pf-board', '.pf-info', '.pf-stock', '.pf-dock', '#goalBtn']) {
      const el = document.querySelector(sel);
      if (!el || el.hidden || getComputedStyle(el).display === 'none') continue;
      const b = el.getBoundingClientRect();
      if (b.width === 0) continue;
      if (b.left < -1 || b.right > vw + 1 || b.top < -1 || b.bottom > vh + 1) out.push(`${sel} ${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.right)},${Math.round(b.bottom)}`);
    }
    for (const el of document.querySelectorAll('.pf-product button, .pf-product span, .pf-top > *')) { const b = el.getBoundingClientRect(); if (b.width && (b.right > vw + 1 || b.left < -1)) out.push('clipped ' + el.className); }
    for (const el of document.querySelectorAll('.pf-stock button, .pf-dock button')) {
      const b = el.getBoundingClientRect();
      if (!b.width) continue;
      if (b.right > vw + 1 || b.bottom > vh + 1) out.push('button clipped ' + el.textContent.trim());
      if (b.height < 43.5) out.push('small target ' + el.textContent.trim() + ' ' + b.height);
    }
    const cellSize = document.querySelector('.pf-cell')?.getBoundingClientRect().width ?? 0;
    return { out, cellSize, hOverflow: document.documentElement.scrollWidth > vw };
  });
  assert.deepEqual(r.out, [], `${vp.name} ${label}: clipped elements`);
  assert.equal(r.hOverflow, false, `${vp.name}: horizontal overflow`);
  return r.cellSize;
}

async function flow(browser, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.mobile, isMobile: vp.mobile });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForSelector('.pf-cell');
  assert.equal(await page.locator('.pf-cell').count(), 16, 'starts with 4x4 workbench');
  assert.equal(await page.locator('img').count(), 0, 'no image dependencies');
  const c0 = await assertLayout(page, vp, 'initial');
  assert.ok(c0 >= 44, `${vp.name}: 4x4 cells >= 44px (got ${c0})`);
  assert.equal(await page.locator('.pf-cell.hint').count(), 2, 'first pair highlighted');
  await page.screenshot({ path: `${OUT}/pf2-${vp.name}-0-start.png` });

  // First merge: tap-tap on touch, drag with the mouse on desktop.
  if (vp.mobile) { await cell(page, 14).tap(); await cell(page, 15).tap(); }
  else {
    const a = await cell(page, 14).boundingBox(), b = await cell(page, 15).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 }); await page.mouse.up();
  }
  let s = await saved(page);
  assert.equal(s.counters.merges, 1);
  assert.equal(s.board.cells[15].tier, 1);
  assert.ok(await page.locator('#goalBtn.ready').isVisible(), 'Build & Install highlighted');

  // Build & install the Press; the line starts for real.
  await tapOrClick(page, page.locator('#goalBtn'), vp.mobile);
  s = await saved(page);
  assert.equal(s.lines[0].slots.press, 1);
  await page.waitForFunction(() => document.querySelector('.pf-station[data-stage=press] .pf-cap em').textContent === 'Lv 1');
  await page.waitForFunction(() => document.querySelector('.pf-station[data-stage=press]').dataset.status === 'running', null, { timeout: 8000 });
  await page.screenshot({ path: `${OUT}/pf2-${vp.name}-1-press.png` });

  // Fast-forward the deterministic simulation (debug hook) to the first sales.
  await page.evaluate(() => __pf.advance(30000));
  s = await saved(page);
  assert.ok(s.counters.crates >= 4, 'crates sold');
  assert.equal(s.coins, s.counters.crates * 5);

  // Make parts for Assembler Lv2 (Gear + Bolt) via stock taps and merges.
  const stockBtn = fam => page.locator(`.pf-stockBtn[data-fam="${fam}"]`);
  await tapOrClick(page, stockBtn('leaf'), vp.mobile);
  await tapOrClick(page, stockBtn('wood'), vp.mobile);
  await mergeAll(page, vp, 0);
  s = await saved(page);
  const before = s.coins, earnedBefore = s.counters.earned;
  // Tapping a machine makes it the player's goal and opens its card.
  await tapOrClick(page, page.locator('.pf-station[data-stage=assembler]'), vp.mobile);
  await page.locator('[data-build="0:assembler"]').waitFor();
  assert.deepEqual((await saved(page)).target, { line: 0, stage: 'assembler' }, 'tapped machine becomes the goal');
  assert.equal(await page.locator('#drawerBody').getByText(/Bottleneck|Best product/).count(), 0, 'no solved recommendation shown');
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${OUT}/pf2-${vp.name}-2-build-drawer.png` });
  await tapOrClick(page, page.locator('[data-build="0:assembler"]'), vp.mobile);
  s = await saved(page);
  assert.equal(s.lines[0].slots.assembler, 2, 'assembler upgraded');
  assert.equal(s.target, null, 'goal cleared after building it');
  await page.waitForFunction(() => /G\/min/.test(document.getElementById('toast').textContent), null, { timeout: 3000 });
  assert.equal(s.coins, before - 35 + (s.counters.earned - earnedBefore), 'charged exactly 35 G');
  assert.equal(s.gates.precision, true);
  await page.keyboard.press('Escape');

  // Recipe switch to Precision and back.
  await page.locator('#product').waitFor();
  await tapOrClick(page, page.locator('#product [data-recipe=precision]'), vp.mobile);
  assert.equal((await saved(page)).lines[0].recipeId, 'precision');
  await page.evaluate(() => __pf.advance(20000));
  assert.ok((await saved(page)).counters.precision > 0, 'precision crates sold');
  await tapOrClick(page, page.locator('#product [data-recipe=standard]'), vp.mobile);
  await assertLayout(page, vp, 'mid-game');
  await page.screenshot({ path: `${OUT}/pf2-${vp.name}-3-precision.png` });

  // Reload mid-job: job progress and buffers come back exactly.
  await page.evaluate(() => __pf.advance(1300));
  const pre = await saved(page);
  await page.reload();
  await page.waitForSelector('.pf-cell');
  const post = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  assert.deepEqual(post.lines[0].slots, pre.lines[0].slots);
  assert.ok(post.lines[0].clock >= pre.lines[0].clock, 'no time lost');
  assert.ok(post.lines[0].clock - pre.lines[0].clock < 5544 * 40, 'no offline catch-up');
  assert.equal(post.coins >= pre.coins, true);

  // Hidden page: simulation pauses, no jump on return.
  const c1 = await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); return __pf.state.lines[0].clock; });
  await page.waitForTimeout(1200);
  const c2 = await page.evaluate(() => __pf.state.lines[0].clock);
  assert.equal(c2, c1, 'paused while hidden');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  // wait for the first real tick instead of a fixed delay, so a slow runner cannot flake
  await page.waitForFunction(c => __pf.state.lines[0].clock > c, c2, { timeout: 8000 });
  const c3 = await page.evaluate(() => __pf.state.lines[0].clock);
  assert.ok(c3 > c2 && c3 - c2 < 5544 * 15, 'resumed without a time jump');

  // Settings: mute and reduced motion persist.
  await tapOrClick(page, page.locator('[data-drawer=settings]'), vp.mobile);
  await tapOrClick(page, page.locator('[data-toggle=sound]'), vp.mobile);
  await tapOrClick(page, page.locator('[data-toggle=reducedMotion]'), vp.mobile);
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).settings.reducedMotion === true, KEY);
  s = await saved(page);
  assert.equal(s.settings.muted, true);
  assert.equal(s.settings.reducedMotion, true);
  assert.ok(await page.evaluate(() => document.body.classList.contains('reduced')));
  await page.screenshot({ path: `${OUT}/pf2-${vp.name}-4-settings.png` });
  await tapOrClick(page, page.locator('#drawerClose'), vp.mobile);

  assert.deepEqual(errors, [], `${vp.name}: page errors`);
  await ctx.close();
}

// Merge every available identical pair (lowest tier first) until none remain.
async function mergeAll(page, vp) {
  for (let n = 0; n < 20; n++) {
    const pair = await page.evaluate(() => {
      const cells = __pf.state.board.cells;
      const seen = {};
      for (const el of document.querySelectorAll('.pf-cell')) {
        const i = +el.dataset.cell, c = cells[i];
        if (!c || c.tier >= 1) continue;
        const k = c.fam + c.tier;
        if (k in seen) return [seen[k], i];
        seen[k] = i;
      }
      return null;
    });
    if (!pair) return;
    await tapOrClick(page, cell(page, pair[0]), vp.mobile);
    await tapOrClick(page, cell(page, pair[1]), vp.mobile);
  }
}

async function fullBoardAndLateGame(browser) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Seed a late-game save before the app loads: 6x6 workbench, full board, export bay, commission.
  const E = await import('../v4/core/factory-engine.mjs');
  const n = E.createFactoryState();
  n.board.size = 6;
  n.gates = { ...n.gates, firstCrate: true, precision: true, workshop: true, exportBay: true };
  n.families = ['leaf', 'wood', 'water', 'crystal'];
  n.lines[0].slots = { press: 3, assembler: 3, packer: 3 };
  n.lines[0].installedAt = 0;
  n.counters.crates = 60; n.coins = 500;
  let id = n.nextId;
  n.board.cells = n.board.cells.map((_, i) => ({ id: id++, fam: n.families[i % 4], tier: 4 - (i % 3) }));
  n.nextId = id;
  n.commission = { card: 0, need: [['leaf', 2], ['wood', 1], ['leaf', 1]], reward: 29 };
  assert.ok(E.validateState(structuredClone(n)), 'seeded save valid');
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(n)]);
  await page.goto(URL);
  await page.waitForSelector('.pf-cell');
  assert.equal(await page.locator('.pf-cell').count(), 36);
  const size = await assertLayout(page, { name: '320x568 late' }, '6x6');
  assert.ok(size >= 40, `6x6 cells >= 40px at 320x568 (got ${size})`);
  await page.screenshot({ path: `${OUT}/pf2-320x568-6x6-full.png` });
  // Stock refuses on a full board, scrap recovers a slot.
  await page.locator('.pf-stockBtn[data-fam=leaf]').tap();
  assert.equal((await saved(page)).board.cells.filter(Boolean).length, 36);
  await cell(page, 0).tap();
  await page.locator('#scrapBtn').tap();
  await page.locator('#scrapBtn').tap();
  assert.equal((await saved(page)).board.cells[0], null, 'scrap frees a cell');
  await page.locator('.pf-stockBtn[data-fam=leaf]').tap();
  assert.equal((await saved(page)).board.cells[0]?.tier, 0, 'stock fills freed cell');
  await page.screenshot({ path: `${OUT}/pf2-320x568-6x6-recovered.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
}

// Tools: drag a merged part onto a machine (mouse) or select it and tap the machine (touch).
async function tools(browser, mobile) {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const E = await import('../v4/core/factory-engine.mjs');
  const n = E.createFactoryState();
  n.board.size = 5; Object.assign(n.gates, { firstCrate: true, precision: true, workshop: true, tools: true });
  n.lines[0].slots = { press: 2, assembler: 2, packer: 2 }; n.lines[0].installedAt = 0; n.counters.crates = 20;
  n.board.cells = n.board.cells.map(() => null);
  n.board.cells[7] = { id: n.nextId++, fam: 'leaf', tier: 2 };
  n.board.cells[8] = { id: n.nextId++, fam: 'wood', tier: 0 };
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(n)]);
  await page.goto(URL);
  await page.waitForSelector('.pf-cell');
  const station = page.locator('.pf-station[data-stage=assembler]');
  if (mobile) { await cell(page, 7).tap(); await station.tap(); }
  else {
    const a = await cell(page, 7).boundingBox(), b = await station.boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 }); await page.mouse.up();
  }
  let s = await saved(page);
  assert.deepEqual(s.lines[0].tools.assembler, { fam: 'leaf', tier: 2 }, 'tool fitted');
  assert.equal(s.board.cells[7], null, 'part left the bench');
  await page.waitForFunction(() => /\+20%/.test(document.querySelector('.pf-station[data-stage=assembler] .pf-tool').textContent));
  assert.ok(await page.locator('.pf-station[data-stage=assembler] .pf-tool').isVisible(), 'tool badge shown');
  assert.match(await page.locator('.pf-station[data-stage=assembler] .pf-tool').textContent(), /\+20%/);
  // a raw part is refused with an explanation; the machine card opens instead
  if (mobile) { await cell(page, 8).tap(); await station.tap(); assert.equal((await saved(page)).lines[0].tools.assembler.tier, 2); await page.keyboard.press('Escape'); }
  // removable from the machine card
  await page.locator('.pf-station[data-stage=packer]').click();
  await page.locator('[data-untool="0:assembler"]').click();
  s = await saved(page);
  assert.equal(s.lines[0].tools.assembler, null, 'tool removed');
  assert.equal(s.board.cells.filter(c => c && c.fam === 'leaf' && c.tier === 2).length, 1, 'tool returned to the bench');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: `${OUT}/pf2-tools-${mobile ? 'touch' : 'mouse'}.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
}

// Line B: unlock, build the Frame Press, switch tabs, make kits from Line A goods.
async function lineB(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const E = await import('../v4/core/factory-engine.mjs');
  const n = E.createFactoryState();
  n.board.size = 6; n.families = ['leaf', 'wood', 'water', 'crystal'];
  Object.assign(n.gates, { firstCrate: true, precision: true, workshop: true, tools: true, exportBay: true });
  n.lines[0].slots = { press: 3, assembler: 3, packer: 2 }; n.lines[0].installedAt = 0;
  n.counters.crates = 95; n.counters.precision = 3; n.coins = 900; n.counters.earned = 900;
  n.board.cells = n.board.cells.map(() => null);
  n.board.cells[7] = { id: n.nextId++, fam: 'leaf', tier: 1 };
  n.board.cells[8] = { id: n.nextId++, fam: 'wood', tier: 1 };
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(n)]);
  await page.goto(URL);
  await page.waitForSelector('.pf-cell');
  assert.equal(await page.locator('#goalKicker').textContent(), 'EXPANSION');
  await page.locator('#goalBtn').tap();
  let s = await saved(page);
  assert.equal(s.lines.length, 2, 'second line bought');
  await page.waitForFunction(() => !!document.querySelector('#product [data-line="1"]'));
  assert.equal(await page.evaluate(() => __pf.viewLine), 1, 'view moves to the new line');
  assert.match(await page.locator('#goalTitle').textContent(), /Frame Press/);
  await page.locator('#goalBtn').tap();
  s = await saved(page);
  assert.equal(s.lines[1].slots.press, 1, 'Frame Press built');
  assert.equal(await page.locator('.pf-station[data-stage=assembler] .pf-cap span').textContent(), 'Kit Bench');
  await page.locator('#product [data-recipe=kit]').tap();
  assert.equal((await saved(page)).lines[1].recipeId, 'kit');
  await page.evaluate(() => __pf.advance(60000));
  s = await saved(page);
  assert.ok(s.counters.kit > 0, 'kits shipped');
  assert.match(await page.locator('#feed').getAttribute('aria-label'), /from Line A: \d\/6/);
  assert.ok(await page.locator('#feed.in:not(.cut)').isVisible(), 'chute shown on Line B');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/pf2-line-b.png` });
  await assertLayout(page, { name: '390 line B' }, 'line B');
  // Line A on Precision starves the Kit Bench, and the UI says why.
  await page.locator('#product [data-line="0"]').tap();
  assert.match(await page.locator('#product [data-recipe=precision] small').textContent(), /stops kits/, 'Precision warns before it is picked');
  assert.ok(await page.locator('#feed.out').isVisible(), 'outgoing chute shown on Line A');
  await page.locator('#product [data-recipe=precision]').tap();
  await page.waitForFunction(() => document.querySelector('#feed')?.classList.contains('cut'));
  await page.evaluate(() => __pf.advance(120000)); // drain the 6-good intake queue first
  await page.locator('#product [data-line="1"]').tap();
  await page.waitForFunction(() => /Line A on Precision/.test(document.querySelector('#feed').textContent));
  assert.match(await page.locator('.pf-station[data-stage=assembler] .pf-status span').textContent(), /Needs A goods/);
  await page.screenshot({ path: `${OUT}/pf2-line-b-starved.png` });
  await page.locator('[data-drawer=build]').tap();
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${OUT}/pf2-line-b-build.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
}

// A 0.2 save (schema 1) loads with its progress.
async function v1Migration(browser) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const raw = fs.readFileSync('tests/fixtures/pf2-v1-save.json', 'utf8');
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, raw]);
  await page.goto(URL);
  await page.waitForSelector('.pf-cell');
  assert.equal(await page.locator('.pf-cell').count(), 25, '5x5 kept');
  assert.equal(await page.locator('#coins').textContent(), String(JSON.parse(raw).coins));
  assert.equal(await page.evaluate(() => document.getElementById('toast').textContent.includes('unreadable')), false, 'not treated as corrupt');
  await page.evaluate(() => __pf.advance(2000));
  assert.equal((await saved(page)).schemaVersion, 2, 'saved as v2');
  assert.deepEqual(errors, []);
  await ctx.close();
}

async function corruptSave(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(k => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, '{"schemaVersion":1,"coins":-3'); localStorage.setItem('pocket-foundry-v1', '{"legacy":true}'); sessionStorage.setItem('seeded', '1'); } }, KEY);
  await page.goto(URL);
  await page.waitForSelector('.pf-cell');
  assert.equal(await page.locator('.pf-cell').count(), 16, 'fresh state after corrupt save');
  assert.ok(await page.evaluate(k => localStorage.getItem(k + '-corrupt-backup') !== null, KEY), 'corrupt save backed up');
  assert.equal(await page.evaluate(() => localStorage.getItem('pocket-foundry-v1')), '{"legacy":true}', 'v1 save untouched');
  assert.deepEqual(errors, []);
  await ctx.close();
}

async function realTimeFirstCrate(browser) {
  // No debug fast-forward: the first crate must be sold in real time within ~10 s of install.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/v4/machine.html`);
  await page.waitForSelector('.pf-cell');
  const t0 = Date.now();
  await cell(page, 14).tap(); await cell(page, 15).tap();
  await page.locator('#goalBtn').tap();
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) || '{}').coins >= 5 || document.getElementById('coins').textContent === '5', KEY, { timeout: 15000 });
  const secs = (Date.now() - t0) / 1000;
  assert.ok(secs < 13, `first crate after ${secs}s`);
  console.log(`real-time: merge + install + first sale in ${secs.toFixed(1)}s`);
  await ctx.close();
}

async function standalone(browser) {
  const file = resolve('dist/Pocket_Foundry_Machine.html');
  if (!fs.existsSync(file)) { console.log('standalone build missing, skipped'); return; }
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, offline: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(pathToFileURL(file).href);
  await page.waitForSelector('.pf-cell');
  await cell(page, 14).tap(); await cell(page, 15).tap();
  await page.locator('#goalBtn').tap();
  assert.equal((await saved(page)).lines[0].slots.press, 1, 'standalone install works offline');
  await page.screenshot({ path: `${OUT}/pf2-standalone.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
}

// v0.4 merge feel: a chain merge, its preview badge, and the short undo window.
async function chainAndUndo(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const E = await import('../v4/core/factory-engine.mjs');
  const n = E.createFactoryState();
  n.board.size = 5; Object.assign(n.gates, { firstCrate: true, precision: true, workshop: true, tools: true });
  n.lines[0].slots = { press: 1, assembler: 1, packer: 1 }; n.lines[0].installedAt = 0;
  n.board.cells = n.board.cells.map(() => null);
  n.board.cells[7] = { id: n.nextId++, fam: 'leaf', tier: 0 };
  n.board.cells[8] = { id: n.nextId++, fam: 'leaf', tier: 0 };
  n.board.cells[9] = { id: n.nextId++, fam: 'leaf', tier: 1 };
  n.board.cells[14] = { id: n.nextId++, fam: 'leaf', tier: 2 };
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(n)]);
  await page.goto(URL);
  await page.waitForSelector('.pf-cell');
  await cell(page, 7).tap();
  assert.equal(await cell(page, 8).getAttribute('data-chain'), '×3', 'chain preview on the target');
  await cell(page, 8).tap();
  let s = await saved(page);
  assert.equal(s.board.cells[8].tier, 3, 'two blanks + Gear + pair fuse into a Gearbox');
  assert.equal(s.board.cells[9], null); assert.equal(s.board.cells[14], null);
  await page.locator('#undoBtn').waitFor();
  await page.screenshot({ path: `${OUT}/pf2-chain-undo.png` });
  await page.locator('#undoBtn').tap();
  s = await saved(page);
  assert.deepEqual(s.board.cells.map(c => c && c.tier), n.board.cells.map(c => c && c.tier), 'undo restores the bench');
  assert.equal(await page.locator('#undoBtn').count(), 0, 'undo is single use');
  assert.deepEqual(errors, []);
  await ctx.close();
}

// v0.4 pacing: tool sockets open on the third build; met milestones become a choice.
async function toolsGateAndChoice(browser) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const E = await import('../v4/core/factory-engine.mjs');
  const n = E.createFactoryState();
  n.board.size = 5; Object.assign(n.gates, { firstCrate: true, precision: true, workshop: true });
  n.lines[0].slots = { press: 3, assembler: 3, packer: 1 }; n.lines[0].installedAt = 0;
  n.counters.builds = 2; n.counters.crates = 60; n.counters.precision = 2;
  n.coins = 2000; n.counters.earned = 2000;
  n.board.cells = n.board.cells.map(() => null);
  n.board.cells[7] = { id: n.nextId++, fam: 'leaf', tier: 1 };
  n.board.cells[8] = { id: n.nextId++, fam: 'wood', tier: 2 };
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(n)]);
  await page.goto(URL);
  await page.waitForSelector('.pf-cell');
  assert.equal(await page.evaluate(() => __pf.state.gates.tools), false);
  // both Export bay and Second line are met: the goal asks the player to choose
  assert.match(await page.locator('#goalTitle').textContent(), /Choose/);
  await page.locator('#goalBtn').tap();
  await page.locator('[data-stage-card="expansions"]').waitFor();
  await page.screenshot({ path: `${OUT}/pf2-expansion-choice.png` });
  await page.keyboard.press('Escape');
  // third build opens the tool sockets
  assert.equal((await page.evaluate(() => __pf.run('build', 0, 'packer'))).ok, true, 'third build');
  await page.waitForFunction(() => __pf.state.gates.tools === true && /Tool sockets/.test(document.getElementById('toast').textContent));
  assert.ok(await page.locator('.pf-station.beckon').count() > 0, 'machines invite a tool');
  assert.deepEqual(errors, []);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const vp of VIEWPORTS) { await flow(browser, vp); console.log('ok', vp.name); }
    await fullBoardAndLateGame(browser); console.log('ok full board + 6x6');
    await tools(browser, false); console.log('ok tools (mouse drag)');
    await tools(browser, true); console.log('ok tools (touch)');
    await chainAndUndo(browser); console.log('ok chain merge + undo');
    await toolsGateAndChoice(browser); console.log('ok tool gate + expansion choice');
    await lineB(browser); console.log('ok line B');
    await v1Migration(browser); console.log('ok v1 save migration');
    await corruptSave(browser); console.log('ok corrupt save');
    await realTimeFirstCrate(browser); console.log('ok real-time first crate');
    await standalone(browser); console.log('ok standalone offline');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
