// Toy Factory browser checks. Needs a static server at the repo root (PF_BASE).
// Usage: PF_BASE=http://127.0.0.1:8080 node tests/pf5-browser.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const { chromium, devices } = require('playwright');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080';
const OUT = 'test-artifacts'; fs.mkdirSync(OUT, { recursive: true });
const S = p => p.evaluate(() => __pf5.state);
async function center(p, i) { const r = await p.locator(`.cell[data-i="${i}"]`).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }

async function play(browser, name, opts, mode, url) {
  const ctx = await browser.newContext(opts); const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(url); await p.waitForSelector('.cell .pc');
  // layout: board and world fully on screen, 63 cells, no horizontal overflow
  const box = await p.locator('#grid').boundingBox(), vp = p.viewportSize();
  assert.ok(box.x >= 0 && box.x + box.width <= vp.width + 1 && box.y + box.height <= vp.height + 1, `${name}: board on screen`);
  assert.equal(await p.locator('.cell').count(), 63);
  const cellW = (await p.locator('.cell').first().boundingBox()).width;
  assert.ok(cellW >= 34, `${name}: cells big enough to touch (${cellW})`);
  if (mode === 'drag') {
    const a = await center(p, 5), b = await center(p, 12);
    await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let k = 1; k <= 8; k++) await p.mouse.move(a.x + (b.x - a.x) * k / 8, a.y + (b.y - a.y) * k / 8);
    assert.equal(await p.locator('.cell[data-i="12"].can').count(), 1, 'merge target highlighted while dragging');
    await p.mouse.up();
  } else {
    await p.locator('.cell[data-i="5"]').tap(); await p.locator('.cell[data-i="12"]').tap();
  }
  await p.waitForFunction(() => __pf5.state.cells[12]?.t === 2);
  let s = await S(p);
  assert.deepEqual(s.cells[12], { k: 'item', c: 'gear', t: 2 }, 'two Hex Nuts made a Bolt');
  assert.equal(s.cells[11].k, 'item', 'mystery box beside the merge opened');
  await p.waitForSelector('.disc'); await p.locator('.disc').dispatchEvent('pointerdown');
  await p.waitForFunction(() => document.querySelector('.bubble[data-slot=truck]')?.classList.contains('ready'));
  const c0 = (await S(p)).coins;
  await p.locator('.bubble[data-slot=truck]').click({ force: true });
  await p.waitForFunction(c => __pf5.state.coins === c + 6 && document.getElementById('coins').textContent === String(c + 6), c0, { timeout: 5000 });
  await p.waitForFunction(() => document.querySelector('.bubble[data-slot=truck]'), null, { timeout: 5000 }); // a new truck arrives
  // a producer tap places a matching pair (the v0.7 default)
  const before = (await S(p)).stats;
  if (mode === 'drag') await p.locator('.cell[data-i="23"]').click(); else await p.locator('.cell[data-i="23"]').tap();
  await p.waitForFunction(n => __pf5.state.stats.taps === n + 1, before.taps);
  assert.equal((await S(p)).stats.spawns, before.spawns + 2, 'one tap, two parts');
  // the factory: build sign in view, the Toy Workshop builds and drops the press on the board
  const sign = await p.locator('.site').boundingBox();
  assert.ok(sign && sign.y >= 0 && sign.x >= 0 && sign.x + sign.width <= vp.width + 1, `${name}: build sign on screen`);
  for (const b of await p.locator('.bubble').all()) { const r = await b.boundingBox(); assert.ok(r.y >= 0 && r.x >= -1 && r.x + r.width <= vp.width + 1, `${name}: order bubble on screen`); }
  // two steps: START raises the frame (and a crew gift lands), FINISH completes it
  await p.evaluate(() => __pf5.set({ coins: 60 }));
  await p.waitForSelector('.site.ready');
  assert.equal((await p.locator('.site .go').textContent()).trim(), 'START');
  await p.locator('.site').click({ force: true });
  await p.waitForFunction(() => __pf5.state.framed && document.querySelector('.layer[data-layer="frame-toyshop"]'));
  await p.waitForFunction(() => document.querySelector('.site.ready .go')?.textContent === 'FINISH', null, { timeout: 8000 });
  assert.ok((await S(p)).cells.some(x => x?.k === 'gift'), 'the crew left a gift');
  await p.locator('.site').click({ force: true });
  await p.waitForFunction(() => __pf5.state.built.includes('toyshop') && document.querySelector('.layer[data-layer="bld-toyshop"]') && !document.querySelector('.layer[data-layer="frame-toyshop"]'));
  await p.waitForFunction(() => document.querySelector('.cell.mach .pc'), null, { timeout: 8000 });
  // feed the press with a metal part and a wood part (tap-tap or drag) -> a toy appears
  const st = await S(p); const press = st.cells.findIndex(x => x?.k === 'mach');
  const g = st.cells.findIndex(x => x?.k === 'item' && x.c === 'gear'), c = st.cells.findIndex(x => x?.k === 'item' && x.c === 'crate');
  for (const from of [g, c]) {
    if (mode === 'drag') { const a = await center(p, from), b = await center(p, press); await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let k = 1; k <= 6; k++) await p.mouse.move(a.x + (b.x - a.x) * k / 6, a.y + (b.y - a.y) * k / 6); await p.mouse.up(); }
    else { await p.locator(`.cell[data-i="${from}"]`).tap(); await p.locator(`.cell[data-i="${press}"]`).tap(); }
    await p.waitForTimeout(150);
  }
  await p.waitForFunction(() => __pf5.state.stats.toys === 1, null, { timeout: 5000 });
  assert.ok((await S(p)).cells.some(x => x?.k === 'item' && x.c === 'toy'), 'a toy came out of the press');
  await p.evaluate(() => document.querySelectorAll('.disc').forEach(d => d.dispatchEvent(new Event('pointerdown'))));
  // collection book opens and closes
  await p.locator('#book').click(); await p.waitForSelector('.bookSheet'); assert.ok(await p.locator('.bookSheet .row').count() === 4);
  await p.waitForTimeout(450); // let the sheet's pop-in finish
  const sheet = await p.locator('.bookSheet .sheet').boundingBox(), lastCell = await p.locator('.bookSheet .row i').last().boundingBox();
  assert.ok(lastCell.x + lastCell.width <= sheet.x + sheet.width + 1, `${name}: collection fits its sheet`);
  if (url.includes('playtest')) {
    // the observer's export: the JSON holds a readable summary and the spawn experiment
    const data = await p.evaluate(() => __pf5.telemetry());
    assert.equal(data.summary.reached.spawnMode, 'pair'); assert.ok(data.summary.counts.tap >= 1 && data.summary.counts.merge >= 1);
    assert.equal(await p.locator('.bookSheet .pt button').count(), 5, 'export + producer experiment buttons');
  }
  await p.locator('.bookSheet').dispatchEvent('pointerdown'); assert.equal(await p.locator('.bookSheet').count(), 0);
  await p.waitForTimeout(400);
  const snap = JSON.stringify((await S(p)).cells);
  await p.goto(url.replace('&reset', '')); await p.waitForSelector('.cell .pc');
  assert.equal(JSON.stringify((await S(p)).cells), snap, 'board survives reload');
  assert.equal(await p.locator('.layer[data-layer="bld-toyshop"]').count(), 1, 'the building is still there after reload');
  await p.screenshot({ path: `${OUT}/pf5-${name}.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    const url = `${BASE}/v5/index.html?debug&seed=7&reset`;
    await play(browser, 'iphone13-touch', devices['iPhone 13'], 'tap', url.replace('debug', 'debug&playtest')); console.log('ok iPhone 13 touch (tap-tap merge, playtest export)');
    await play(browser, 'se320-touch', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }, 'tap', url); console.log('ok 320x568 touch');
    await play(browser, 'desktop-mouse', { viewport: { width: 1280, height: 800 } }, 'drag', url); console.log('ok desktop mouse drag');
    const file = resolve('dist/Pocket_Foundry_ToyFactory.html');
    if (fs.existsSync(file)) { await play(browser, 'offline', { ...devices['Pixel 7'], offline: true }, 'tap', pathToFileURL(file).href + '?debug&seed=7&reset'); console.log('ok offline single file'); }
    else console.log('offline build missing, skipped');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
