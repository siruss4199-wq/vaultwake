// Toy Factory slice browser checks. Needs a static server at the repo root (PF_BASE).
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
  await p.locator('.bubble[data-slot=truck]').click({ force: true });
  await p.waitForFunction(() => __pf5.state.coins === 6 && document.getElementById('coins').textContent === '6', null, { timeout: 5000 });
  await p.waitForFunction(() => document.querySelector('.bubble[data-slot=truck]'), null, { timeout: 5000 }); // a new truck arrives
  // generator tap places a part; reload keeps the board
  const before = (await S(p)).stats.spawns;
  if (mode === 'drag') await p.locator('.cell[data-i="23"]').click(); else await p.locator('.cell[data-i="23"]').tap();
  await p.waitForFunction(n => __pf5.state.stats.spawns === n + 1, before);
  const snap = JSON.stringify((await S(p)).cells);
  await p.goto(url.replace('&reset', '')); await p.waitForSelector('.cell .pc');
  assert.equal(JSON.stringify((await S(p)).cells), snap, 'board survives reload');
  await p.screenshot({ path: `${OUT}/pf5-${name}.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    const url = `${BASE}/v5/index.html?debug&reset`;
    await play(browser, 'iphone13-touch', devices['iPhone 13'], 'tap', url); console.log('ok iPhone 13 touch (tap-tap merge)');
    await play(browser, 'se320-touch', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }, 'tap', url); console.log('ok 320x568 touch');
    await play(browser, 'desktop-mouse', { viewport: { width: 1280, height: 800 } }, 'drag', url); console.log('ok desktop mouse drag');
    const file = resolve('dist/Pocket_Foundry_ToyFactory.html');
    if (fs.existsSync(file)) { await play(browser, 'offline', { ...devices['Pixel 7'], offline: true }, 'tap', pathToFileURL(file).href + '?debug&reset'); console.log('ok offline single file'); }
    else console.log('offline build missing, skipped');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
