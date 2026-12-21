// v0.26 clarity in a real browser. Default is variant b (P1 systems + visible links); variant d (?cx=d): the building site is a tile on the board, parts are dragged onto it,
// no sealed crates, no truck before the Toy Workshop, and P1 stays playable with ?cx=0 in its own save.
// Usage: PF_BASE=http://127.0.0.1:8080 node tests/pf26-browser.cjs
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080';
const PATH = process.env.PF_PATH || '/v5/index.html';

async function center(p, i) { const r = await p.locator(`.cell[data-i="${i}"]`).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }

async function run(browser, name, opts, mode) {
  const ctx = await browser.newContext(opts); const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  // default: variant b
  await p.goto(`${BASE}${PATH}?debug&seed=7&nointro&reset`); await p.waitForSelector('.cell .pc'); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => document.documentElement.dataset.cx), 'b', `${name}: default variant b`);
  assert.equal(await p.locator('.cell.lot').count(), 0, `${name}: b keeps the street site`);
  assert.equal(await p.locator('.bubble').count(), 1, `${name}: b opens with a truck, like P1`);
  assert.ok(await p.locator('#goal .unl img').count() >= 1, `${name}: b shows what the building unlocks`);
  // variant d
  await p.goto(`${BASE}${PATH}?debug&cx=d&seed=7&nointro&reset`); await p.waitForSelector('.cell .pc');
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => document.documentElement.dataset.cx), 'd', `${name}: variant d`);
  assert.equal(await p.locator('.cell').count(), 63);
  const box = await p.locator('#grid').boundingBox(), vp = p.viewportSize();
  assert.ok(box.x >= 0 && box.x + box.width <= vp.width + 1 && box.y + box.height <= vp.height + 1, `${name}: board on screen`);
  assert.equal(await p.locator('.cell.lot').count(), 1, `${name}: one building-site tile`);
  assert.equal(await p.locator('.cell.box').count(), 0, `${name}: no sealed crates`);
  assert.equal(await p.locator('.bubble').count(), 0, `${name}: no truck yet`);
  assert.ok(!(await p.locator('.site').isVisible().catch(() => false)), `${name}: street pin hidden`);
  const lotBox = await p.locator('.cell.lot').boundingBox();
  assert.ok(lotBox.y >= 0 && lotBox.y + lotBox.height <= vp.height, `${name}: site tile visible`);
  // put the parts the first building needs on the board, then drag each onto the site with the real pointer
  const plan = await p.evaluate(() => {
    const s = __pf5.state, C = __pf5.C, needs = C.nextProject(s).needs, cells = s.cells.slice(), at = [];
    for (const [c, t] of needs) { const i = cells.findIndex((x, k) => !x && k > 14); cells[i] = { k: 'item', c, t }; at.push(i); }
    __pf5.set({ cells }); return { at, lot: C.lotAt(__pf5.state) };
  });
  for (const a of plan.at) {
    const A = await center(p, a), B = await center(p, plan.lot);
    if (mode === 'drag') {
      await p.mouse.move(A.x, A.y); await p.mouse.down();
      for (let k = 1; k <= 8; k++) await p.mouse.move(A.x + (B.x - A.x) * k / 8, A.y + (B.y - A.y) * k / 8);
      await p.mouse.up();
    } else { await p.locator(`.cell[data-i="${a}"]`).tap(); await p.locator(`.cell[data-i="${plan.lot}"]`).tap(); }
    await p.waitForTimeout(250);
  }
  await p.waitForTimeout(400);
  // the last part finishes the building (or a tap on the ready tile does)
  if (!(await p.evaluate(() => __pf5.state.built.includes('toyshop')))) { await p.locator('.cell.lot').click(); await p.waitForTimeout(900); }
  const st = await p.evaluate(() => ({ built: __pf5.state.built.slice(), orders: __pf5.state.orders.length, lot: __pf5.C.lotAt(__pf5.state) }));
  assert.ok(st.built.includes('toyshop'), `${name}: the Toy Workshop is built from parts dropped on the site`);
  assert.ok(st.orders >= 1, `${name}: trucks arrive with the Toy Workshop`);
  assert.ok(st.lot >= 0, `${name}: the site tile moves on to the next building`);
  // P1 is still there, in its own save
  await p.goto(`${BASE}${PATH}?debug&cx=0&seed=7&nointro&reset`); await p.waitForSelector('.cell .pc'); await p.waitForTimeout(400);
  assert.equal(await p.locator('.cell.lot').count(), 0, `${name}: P1 has no site tile`);
  assert.equal(await p.locator('.bubble').count(), 1, `${name}: P1 opens with a truck`);
  await p.goto(`${BASE}${PATH}?debug&cx=d&nointro`); await p.waitForSelector('.cell .pc'); await p.waitForTimeout(400);
  assert.ok(await p.evaluate(() => __pf5.state.built.includes('toyshop')), `${name}: variant d save kept apart from P1`);
  assert.deepEqual(errors, [], `${name}: no page errors`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await run(browser, 'iPhone 13', devices['iPhone 13'], 'tap'); console.log('ok iPhone 13');
    await run(browser, '320x568', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }, 'tap'); console.log('ok 320x568');
    await run(browser, 'desktop 1280x720', { viewport: { width: 1280, height: 720 } }, 'drag'); console.log('ok desktop 1280x720');
    await run(browser, 'CG 907x510', { viewport: { width: 907, height: 510 } }, 'drag'); console.log('ok 907x510');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
