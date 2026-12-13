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
  // v0.9.4 first session: one producer, one truck, one instruction; the rest is hidden until it matters
  const G = await p.evaluate(() => __pf5.C.START_GEN), goal = () => p.locator('#goal b').textContent();
  assert.equal(await goal(), 'Tap the Toolbox'); assert.equal(await p.locator('.bubble').count(), 1, 'one truck');
  for (const id of ['lvl', 'bin', 'book', 'mascot']) assert.equal(await p.evaluate(k => getComputedStyle(document.getElementById(k)).visibility, id), 'hidden', `${name}: ${id} hidden at first`);
  assert.equal((await p.locator(`.cell[data-i="${G}"] .price`).textContent()).trim(), '6', 'the price shows before the tap');
  if (mode === 'drag') await p.locator(`.cell[data-i="${G}"]`).click(); else await p.locator(`.cell[data-i="${G}"]`).tap();
  await p.waitForFunction(() => __pf5.state.stats.taps === 1 && document.querySelectorAll('.cell.item .pc').length === 2);
  let s = await S(p); assert.equal(s.stats.spawns, 2, 'one tap, two parts'); assert.equal(s.coins, 14, 'the pair cost 6');
  await p.waitForFunction(() => document.querySelector('#goal b').textContent === 'Drag one onto its twin');
  const [m1, m2] = await p.evaluate(() => __pf5.C.hintPair(__pf5.state));
  if (mode === 'drag') {
    const a = await center(p, m1), b = await center(p, m2);
    await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let k = 1; k <= 8; k++) await p.mouse.move(a.x + (b.x - a.x) * k / 8, a.y + (b.y - a.y) * k / 8);
    assert.equal(await p.locator(`.cell[data-i="${m2}"].can`).count(), 1, 'merge target highlighted while dragging');
    await p.mouse.up();
  } else {
    await p.locator(`.cell[data-i="${m1}"]`).tap(); await p.locator(`.cell[data-i="${m2}"]`).tap();
  }
  await p.waitForFunction(m => __pf5.state.cells[m]?.t === 2, m2);
  s = await S(p); assert.deepEqual(s.cells[m2], { k: 'item', c: 'gear', t: 2, v: 6 }, 'two Hex Nuts made a Bolt that cost 6');
  await p.waitForFunction(() => document.querySelector('#goal b').textContent === 'Sell it: tap the truck' && document.querySelector('.bubble[data-slot=truck]')?.classList.contains('ready'));
  const c0 = s.coins, pay = s.orders.find(o => o.slot === 'truck').reward;
  assert.equal(pay, 12, 'the first Bolt sells for 12');
  await p.locator('.bubble[data-slot=truck]').click({ force: true });
  await p.waitForSelector('.plus.receipt'); assert.match(await p.locator('.plus.receipt').textContent(), /\+6 profit/);
  await p.waitForFunction(([c, n]) => __pf5.state.coins === c + n && document.getElementById('coins').textContent === String(c + n), [c0, pay], { timeout: 5000 });
  await p.waitForFunction(() => document.querySelector('.bubble[data-slot=truck]'), null, { timeout: 5000 }); // a new truck arrives
  for (const id of ['lvl', 'bin']) assert.equal(await p.evaluate(k => getComputedStyle(document.getElementById(k)).visibility, id), 'visible', `${name}: ${id} shows after the first sale`);
  // too few coins: the producer greys out and says why; nothing is spent
  const keep = await p.evaluate(() => JSON.stringify(__pf5.state));
  await p.evaluate(() => { const s = __pf5.state; __pf5.set({ coins: 3, cells: s.cells.map((x, i) => (i < 2 ? { k: 'item', c: 'crate', t: 1 } : x)) }); }); await p.waitForSelector(`.cell[data-i="${G}"].poor`);
  if (mode === 'drag') await p.locator(`.cell[data-i="${G}"]`).click(); else await p.locator(`.cell[data-i="${G}"]`).tap();
  await p.waitForFunction(() => /MORE COIN/.test(document.getElementById('toast').textContent)); assert.equal((await S(p)).coins, 3);
  // stuck and broke with nothing to sell: the producer offers supplier credit, repaid from deliveries
  await p.evaluate(() => { const s = __pf5.state; __pf5.set({ coins: 2, cells: s.cells.map(x => (x?.k === 'gen' ? x : null)) }); });
  await p.waitForSelector(`.cell[data-i="${G}"].credit`); assert.equal((await p.locator(`.cell[data-i="${G}"] .price`).textContent()).trim(), 'Credit');
  if (mode === 'drag') await p.locator(`.cell[data-i="${G}"]`).click(); else await p.locator(`.cell[data-i="${G}"]`).tap();
  await p.waitForFunction(() => __pf5.state.debt > 0 && !document.getElementById('tab').hidden && /CREDIT/.test(document.getElementById('toast').textContent));
  // upgrades appear with the Power Station: a badge, a card with the price, one button
  await p.evaluate(() => __pf5.set({ coins: 150 })); await p.waitForTimeout(300); assert.equal(await p.locator(`.cell[data-i="${G}"] .upg`).count(), 0, 'no upgrades in the first minutes');
  await p.evaluate(() => __pf5.set({ coins: 150, built: ['toyshop', 'power'] })); await p.waitForSelector(`.cell[data-i="${G}"] .upg`);
  const u = await p.locator(`.cell[data-i="${G}"] .upg`).boundingBox(); if (mode === 'drag') await p.mouse.click(u.x + u.width / 2, u.y + u.height / 2); else await p.touchscreen.tap(u.x + u.width / 2, u.y + u.height / 2);
  await p.waitForSelector('.upSheet .buy'); assert.match(await p.locator('.upSheet .buy').textContent(), /100/);
  await p.locator('.upSheet .buy').dispatchEvent('pointerdown');
  await p.waitForFunction(g => __pf5.state.cells[g].lv === 2 && __pf5.state.coins === 50, G);
  await p.evaluate(k => { const s = JSON.parse(k); __pf5.set(s); }, keep); await p.waitForTimeout(300);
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
  assert.ok((await S(p)).cells.some(x => x?.k === 'gen' && x.g === 'lumber'), 'the frame brought the Sawmill'); assert.equal(await p.locator('.bubble').count(), 2, 'and the van');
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
  // v0.8 Workbench: Power + Robot Line are up; two parts on the bench assemble the Clockwork Pup, who walks onto the island
  await p.evaluate(() => { const C = __pf5.C; let s = __pf5.state; s = { ...s, coins: 1e6 }; for (let k = 0; k < 4; k++) s = C.build(s).state;
    s.cells = s.cells.map(x => (x?.k === 'gift' ? null : x)); s.coins = 0; const put = x => { const i = s.cells.findIndex((y, k) => !y && k > 20); s.cells[i] = x; };
    put({ k: 'item', c: 'gear', t: 4 }); put({ k: 'item', c: 'toy', t: 3 }); __pf5.set(s); });
  await p.waitForFunction(() => document.querySelector('.cell.bench .slots i') && document.querySelectorAll('.cell.bwant').length === 2, null, { timeout: 5000 });
  for (const want of [['gear', 4], ['toy', 3]]) {
    const st2 = await S(p), bi = st2.cells.findIndex(x => x?.k === 'bench'), from = st2.cells.findIndex(x => x?.k === 'item' && x.c === want[0] && x.t === want[1]);
    if (mode === 'drag') { const a = await center(p, from), b = await center(p, bi); await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let k = 1; k <= 6; k++) await p.mouse.move(a.x + (b.x - a.x) * k / 6, a.y + (b.y - a.y) * k / 6); await p.mouse.up(); }
    else { await p.locator(`.cell[data-i="${from}"]`).tap(); await p.locator(`.cell[data-i="${bi}"]`).tap(); }
    await p.waitForTimeout(500);
  }
  await p.waitForFunction(() => __pf5.state.robots.length === 1 && document.querySelector('.robotCard'), null, { timeout: 5000 });
  const card = await p.locator('.robotCard .card').boundingBox(); assert.ok(card.x >= 0 && card.x + card.width <= vp.width + 1 && card.y >= 0, `${name}: robot card on screen`);
  await p.locator('.robotCard').dispatchEvent('pointerdown');
  // v0.9.2: the Clockwork Pup hops down to the bench (the bottom bar) and answers a tap with its own line
  await p.waitForFunction(() => document.querySelector('#mascot.alive') && !document.querySelector('.bot.ghost'), null, { timeout: 8000 });
  await p.waitForTimeout(1500);
  await p.locator('#mascot').dispatchEvent('click');
  await p.waitForSelector('.say'); assert.match(await p.locator('.say').first().textContent(), /fetch/i);
  const sayBox = await p.locator('.say').first().boundingBox(); assert.ok(sayBox.x >= 0 && sayBox.x + sayBox.width <= vp.width + 1, `${name}: robot speech on screen`);
  const botBox = await p.locator('#mascot').boundingBox(); assert.ok(botBox.width >= 30 && botBox.y + botBox.height <= vp.height + 1, `${name}: Pup big enough to tap and on screen (${botBox.width})`);
  await p.evaluate(() => __pf5.peek(false)); await p.waitForTimeout(450);
  assert.ok(!(await p.evaluate(() => document.querySelector('#app').classList.contains('peek'))));
  // the blueprint card opens on a tap of the Workbench and closes again
  const bench = (await S(p)).cells.findIndex(x => x?.k === 'bench');
  if (mode === 'drag') await p.locator(`.cell[data-i="${bench}"]`).click(); else await p.locator(`.cell[data-i="${bench}"]`).tap();
  await p.waitForSelector('.bpSheet'); assert.match(await p.locator('.bpSheet header b').textContent(), /Sorter Bot/);
  await p.locator('.bpSheet').dispatchEvent('pointerdown');
  // order bubbles never sit on each other (narrow phones included)
  await p.waitForTimeout(1500);
  const bs = []; for (const b of await p.locator('.bubble').all()) bs.push(await b.boundingBox());
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const A = bs[i], B = bs[j]; assert.ok(A.x + A.width <= B.x + 2 || B.x + B.width <= A.x + 2 || A.y + A.height <= B.y + 2 || B.y + B.height <= A.y + 2, `${name}: bubbles ${i} and ${j} overlap`); }
  const pill = await p.locator('#coinPill').boundingBox(), lv = await p.locator('#lvl').boundingBox(), sg = await p.locator('.site').boundingBox();
  for (const h of [pill, lv]) assert.ok(sg.x + sg.width <= h.x || h.x + h.width <= sg.x || sg.y >= h.y + h.height - 1, `${name}: build sign clear of the HUD`);
  // collection book opens and closes (robots row + four part lines)
  await p.locator('#book').click(); await p.waitForSelector('.bookSheet'); assert.ok(await p.locator('.bookSheet .row:not(.bots)').count() === 4); assert.ok(await p.locator('.bookSheet .row.bots i:not(.q):not(.lbl)').count() === 1);
  await p.waitForTimeout(450); // let the sheet's pop-in finish
  const sheet = await p.locator('.bookSheet .sheet').boundingBox(), lastCell = await p.locator('.bookSheet .row i').last().boundingBox();
  assert.ok(lastCell.x + lastCell.width <= sheet.x + sheet.width + 1, `${name}: collection fits its sheet`);
  if (url.includes('playtest')) {
    // the observer's export: the JSON holds a readable summary and the spawn experiment
    const data = await p.evaluate(() => __pf5.telemetry());
    assert.equal(data.summary.reached.spawnMode, 'pair'); assert.ok(data.summary.counts.tap >= 1 && data.summary.counts.merge >= 1);
    assert.equal(await p.locator('.bookSheet .pt button').count(), 2, 'export buttons only: one economy, no experiment switches'); assert.equal(data.summary.reached.exp, 'assembly'); assert.deepEqual(data.summary.reached.robots, ['pup']);
  }
  await p.locator('.bookSheet').dispatchEvent('pointerdown'); assert.equal(await p.locator('.bookSheet').count(), 0);
  await p.waitForTimeout(400);
  const snap = JSON.stringify((await S(p)).cells);
  await p.goto(url.replace('&reset', '')); await p.waitForSelector('.cell .pc');
  assert.equal(JSON.stringify((await S(p)).cells), snap, 'board survives reload');
  assert.equal(await p.locator('.layer[data-layer="bld-toyshop"]').count(), 1, 'the building is still there after reload');
  assert.equal(await p.locator('#mascot.alive').count(), 1, 'the Pup is still at the bench after reload');
  // v0.9: a slow truck offers a free swap (two taps), the new order is quicker and nothing is lost
  await p.evaluate(() => __pf5.set({ stats: { ...__pf5.state.stats, delivered: 3 } }));
  await p.waitForSelector('.bubble.canSwap .swapBtn', { timeout: 8000 });
  const pre = await S(p), slot = await p.locator('.bubble.canSwap').first().getAttribute('data-slot');
  const sw = p.locator(`.bubble[data-slot="${slot}"] .swapBtn`);
  await sw.dispatchEvent('click'); assert.ok(await p.locator(`.bubble[data-slot="${slot}"].armed`).count() === 1, 'first tap arms the swap'); assert.equal((await S(p)).stats.swapped, pre.stats.swapped);
  await sw.dispatchEvent('click'); await p.waitForTimeout(300);
  const after = await S(p); assert.equal(after.stats.swapped, pre.stats.swapped + 1); assert.equal(after.coins, pre.coins, 'swapping is free');
  assert.notEqual(after.orders.find(o => o.slot === slot).id, pre.orders.find(o => o.slot === slot).id);
  // v0.9: the sound button cycles music + sounds -> sounds only -> off -> back
  const labels = []; for (let k = 0; k < 3; k++) { await p.locator('#mute').click(); labels.push(await p.locator('#mute').getAttribute('aria-label')); }
  assert.deepEqual(labels, ['Sounds only', 'Sound off', 'Music and sounds']);
  // v0.9: tap the island to peek; tap again to close
  await p.locator('#world').click({ position: { x: 8, y: 60 } }); await p.waitForTimeout(450);
  assert.ok(await p.evaluate(() => document.querySelector('#app').classList.contains('peek')), `${name}: island peek opens`);
  const stg = await p.locator('#stage').boundingBox(); assert.ok(stg.width > (await p.locator('#app').boundingBox()).width * 1.1, `${name}: the island zooms in`);
  await p.locator('#world').click({ position: { x: 8, y: 60 } }); await p.waitForTimeout(450);
  assert.ok(!(await p.evaluate(() => document.querySelector('#app').classList.contains('peek'))));
  await p.screenshot({ path: `${OUT}/pf5-${name}.png` });
  // v0.9: a v0.8 save (old key, no firstBot) keeps playing with its board
  const v8 = await p.evaluate(() => { const s = JSON.parse(JSON.stringify(__pf5.state)); delete s.firstBot; delete s.stats.swapped; localStorage.setItem('pocket-foundry-v8', JSON.stringify(s)); localStorage.removeItem(__pf5.C.SAVE_KEY); Storage.prototype.setItem = () => {}; /* the leaving page must not save over it */ return JSON.stringify(s.cells); });
  await p.goto(url.replace('&reset', '')); await p.waitForSelector('.cell .pc');
  assert.equal(JSON.stringify((await S(p)).cells), v8, 'a v0.8 save loads'); assert.equal((await S(p)).firstBot, 'late');
  assert.deepEqual(errors, []);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    const url = `${BASE}/v5/index.html?debug&swapAfter=2&seed=7&reset`;
    await play(browser, 'iphone13-touch', devices['iPhone 13'], 'tap', url.replace('debug', 'debug&playtest')); console.log('ok iPhone 13 touch (tap-tap merge, playtest export)');
    await play(browser, 'se320-touch', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }, 'tap', url); console.log('ok 320x568 touch');
    await play(browser, 'desktop-mouse', { viewport: { width: 1280, height: 800 } }, 'drag', url); console.log('ok desktop mouse drag');
    const file = resolve('dist/Pocket_Foundry_ToyFactory.html');
    if (fs.existsSync(file)) { await play(browser, 'offline', { ...devices['Pixel 7'], offline: true }, 'tap', pathToFileURL(file).href + '?debug&swapAfter=2&seed=7&reset'); console.log('ok offline single file'); }
    else console.log('offline build missing, skipped');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
