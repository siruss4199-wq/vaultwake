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
  // v0.10 first session: one producer with a small batch, one truck, one instruction; the rest is hidden until it matters
  const G = await p.evaluate(() => __pf5.C.START_GEN), goal = () => p.locator('#goal b').textContent();
  const tapCell = async i => { if (mode === 'drag') await p.locator(`.cell[data-i="${i}"]`).click(); else await p.locator(`.cell[data-i="${i}"]`).tap(); };
  const pips = () => p.locator(`.cell[data-i="${G}"] .hop i.on`).count();
  const mergeOrDrop = async (a, b, check) => {
    await p.waitForTimeout(700); await p.waitForFunction(() => !document.querySelector('.disc'), null, { timeout: 5000 }); // a discovery card (a golden find) covers the board for a moment
    if (mode === 'drag') {
      const A = await center(p, a), B = await center(p, b);
      await p.mouse.move(A.x, A.y); await p.mouse.down();
      for (let k = 1; k <= 8; k++) await p.mouse.move(A.x + (B.x - A.x) * k / 8, A.y + (B.y - A.y) * k / 8);
      if (check) assert.equal(await p.locator(`.cell[data-i="${b}"].can`).count(), 1, `${check} highlighted while dragging`);
      await p.mouse.up();
    } else { await p.locator(`.cell[data-i="${a}"]`).tap(); await p.locator(`.cell[data-i="${b}"]`).tap(); }
  };
  // v0.13: the first screen says what the game is for: a rocket factory, six buildings
  await p.waitForSelector('.disc.intro'); assert.match(await p.locator('.disc.intro').textContent(), /rocket factory/i);
  assert.equal(await p.locator('.disc.intro .tiers i').count(), 6);
  await p.locator('.disc.intro').dispatchEvent('pointerdown'); assert.equal(await p.locator('.disc.intro').count(), 0);
  assert.equal(await goal(), 'Tap the Toolbox'); assert.equal(await p.locator('.bubble').count(), 1, 'one truck');
  for (const id of ['lvl', 'bin', 'book', 'mascot']) assert.equal(await p.evaluate(k => getComputedStyle(document.getElementById(k)).visibility, id), 'hidden', `${name}: ${id} hidden at first`);
  assert.equal(await pips(), 3, 'a batch of three pairs'); assert.ok(await p.evaluate(g => { const src = document.querySelector(`.cell[data-i="${g}"] .upg img`).getAttribute('src'); return src === globalThis.PF_ASSETS?.gear2 || /gear2\.webp$/.test(src); }, G), 'the Toolbox shows the Bolt it wants');
  await tapCell(G);
  await p.waitForFunction(() => __pf5.state.stats.taps === 1 && document.querySelectorAll('.cell.item .pc').length === 2);
  let s = await S(p); assert.equal(s.stats.spawns, 2, 'one tap, two parts'); assert.equal(s.coins, 0, 'taps are free'); assert.equal(await pips(), 2);
  await p.waitForFunction(() => document.querySelector('#goal b').textContent === 'Drag one onto its twin');
  let [m1, m2] = await p.evaluate(() => __pf5.C.hintPair(__pf5.state));
  await mergeOrDrop(m1, m2, 'merge target');
  await p.waitForFunction(m => __pf5.state.cells[m]?.t === 2, m2);
  { const b = (await S(p)).cells[m2]; assert.ok(b.k === 'item' && b.c === 'gear' && b.t === 2, 'two Hex Nuts made a Bolt'); }
  // the first Bolt goes back into the Toolbox: it becomes the Tool Cart (new art)
  await p.waitForFunction(() => document.querySelector('#goal b').textContent === 'Drop the Bolt on the Toolbox');
  await p.waitForSelector(`.cell[data-i="${G}"] .upg.ready`);
  await mergeOrDrop(m2, G, 'the Toolbox');
  await p.waitForFunction(g => __pf5.state.cells[g].lv === 2 && __pf5.state.cells[g].n === 6, G);
  await p.waitForFunction(() => /Tool Cart/.test(document.getElementById('toast').textContent), null, { timeout: 4000 });
  assert.equal(await pips(), 6, 'six pairs now'); assert.equal(await p.locator(`.cell[data-i="${G}"] .lvMark`).textContent(), '2'); assert.match(await p.locator(`.cell[data-i="${G}"] .pc`).getAttribute('src'), /gen-toolbox2|data:image/);
  // another Bolt, and this one is sold
  await p.waitForFunction(() => /Tap the Toolbox/.test(document.querySelector('#goal b').textContent));
  await tapCell(G); await p.waitForFunction(() => __pf5.C.hintPair(__pf5.state));
  [m1, m2] = await p.evaluate(() => __pf5.C.hintPair(__pf5.state)); await mergeOrDrop(m1, m2);
  await p.waitForFunction(() => document.querySelector('#goal b').textContent === 'Sell it: tap the truck' && document.querySelector('.bubble[data-slot=truck]')?.classList.contains('ready'));
  s = await S(p); const c0 = s.coins, pay = s.orders.find(o => o.slot === 'truck').reward; assert.equal(pay, 12, 'the first Bolt sells for 12');
  await p.locator('.bubble[data-slot=truck]').click({ force: true });
  await p.waitForFunction(([c, n]) => __pf5.state.coins === c + n && document.getElementById('coins').textContent === String(c + n), [c0, pay], { timeout: 5000 });
  await p.waitForFunction(() => document.querySelector('.bubble[data-slot=truck]'), null, { timeout: 5000 }); // a new truck arrives
  for (const id of ['lvl', 'bin']) assert.equal(await p.evaluate(k => getComputedStyle(document.getElementById(k)).visibility, id), 'visible', `${name}: ${id} shows after the first sale`);
  const keep = await p.evaluate(() => JSON.stringify(__pf5.state));
  const setGen = patch => p.evaluate(([g, patch]) => { const s = structuredClone(__pf5.state); Object.assign(s.cells[g], patch.gen); if (patch.clear) s.cells = s.cells.map(x => (x?.k === 'gen' ? x : null)); if (patch.items) patch.items.forEach((x, k) => { s.cells[k] = x; }); s.coins = patch.coins; __pf5.set(s); }, [G, patch]);
  // v0.13: too few coins is never a wall: the refill is a small free batch even with merges left on the board
  await setGen({ gen: { n: 0 }, coins: 3, items: [{ k: 'item', c: 'gear', t: 1 }, { k: 'item', c: 'gear', t: 1 }] });
  await p.waitForSelector(`.cell[data-i="${G}"].free`); assert.match(await p.locator(`.cell[data-i="${G}"] .hop`).textContent(), /Free refill/);
  assert.equal(await p.locator('.cell.poor').count(), 0);
  await tapCell(G); await p.waitForFunction(g => __pf5.state.cells[g].n === 2 && __pf5.state.coins === 3, G);
  await p.waitForFunction(() => /NEVER STUCK/.test(document.getElementById('toast').textContent), null, { timeout: 3000 });
  // a paid refill: one tap, the whole batch
  await setGen({ gen: { n: 0 }, coins: 30 }); await p.waitForSelector(`.cell[data-i="${G}"].empty`); assert.match(await p.locator(`.cell[data-i="${G}"] .hop`).textContent(), /20/);
  await tapCell(G); await p.waitForFunction(g => __pf5.state.cells[g].n === 6 && __pf5.state.coins === 10, G);
  await p.evaluate(k => { const s = JSON.parse(k); __pf5.set(s); }, keep); await p.waitForTimeout(300);
  // the factory: build sign in view, the Toy Workshop builds and drops the press on the board
  const sign = await p.locator('.site').boundingBox();
  assert.ok(sign && sign.y >= 0 && sign.x >= 0 && sign.x + sign.width <= vp.width + 1, `${name}: build sign on screen`);
  for (const b of await p.locator('.bubble').all()) { const r = await b.boundingBox(); assert.ok(r.y >= 0 && r.x >= -1 && r.x + r.width <= vp.width + 1, `${name}: order bubble on screen`); }
  // v0.13: the building is a contract for parts; the goal chip lists them, coins do nothing for it
  await p.waitForFunction(() => document.querySelectorAll('#goal .need').length === 2, null, { timeout: 4000 });
  await p.evaluate(() => __pf5.set({ coins: 999 })); await p.waitForTimeout(200); assert.equal(await p.locator('.site.ready').count(), 0, 'coins do not raise buildings');
  await p.locator('#goal').click(); await p.waitForSelector('.planSheet'); assert.equal(await p.locator('.planSheet .prow').count(), 6); assert.equal(await p.locator('.planSheet .prow.cur').count(), 1);
  await p.locator('.planSheet').dispatchEvent('pointerdown');
  const putItem = x => p.evaluate(x => { const s = structuredClone(__pf5.state); s.cells[s.cells.findIndex((y, k) => !y && k > 20)] = x; s.coins = 0; __pf5.set(s); }, x);
  // the first part (Twin Gears) raises the frame: the Sawmill and the van arrive
  await putItem({ k: 'item', c: 'gear', t: 3 }); await p.waitForSelector('.site.ready');
  assert.equal((await p.locator('.site .go').textContent()).trim(), 'START');
  await p.locator('.site').click({ force: true });
  await p.waitForFunction(() => __pf5.state.framed && document.querySelector('.layer[data-layer="frame-toyshop"]'));
  assert.ok((await S(p)).cells.some(x => x?.k === 'gen' && x.g === 'lumber'), 'the frame brought the Sawmill'); await p.waitForFunction(() => document.querySelectorAll('.bubble').length === 2, null, { timeout: 5000 });
  await p.waitForFunction(() => document.querySelectorAll('#goal .need.done').length === 1, null, { timeout: 6000 });
  // the last part (a Plank Bundle) finishes it: the press and the robot Workbench land
  await putItem({ k: 'item', c: 'crate', t: 2 });
  await p.waitForFunction(() => document.querySelector('.site.ready .go')?.textContent === 'FINISH', null, { timeout: 8000 });
  await p.locator('.site').click({ force: true });
  await p.waitForFunction(() => __pf5.state.built.includes('toyshop') && document.querySelector('.layer[data-layer="bld-toyshop"]') && !document.querySelector('.layer[data-layer="frame-toyshop"]'));
  await p.waitForFunction(() => document.querySelector('.cell.mach .pc') && document.querySelector('.cell.bench'), null, { timeout: 8000 });
  await p.waitForSelector('.bpSheet', { timeout: 5000 }); await p.locator('.bpSheet').dispatchEvent('pointerdown');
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
  // v0.13: the Workbench came with the workshop; a Brass Gear and a Spinning Top assemble the Clockwork Pup, who walks onto the island
  await p.evaluate(() => { let s = structuredClone(__pf5.state);
    s.cells = s.cells.map(x => (x?.k === 'gift' || (x?.k === 'item' && x.c === 'toy') ? null : x)); s.coins = 0; const put = x => { const i = s.cells.findIndex((y, k) => !y && k > 20); s.cells[i] = x; };
    put({ k: 'item', c: 'gear', t: 3 }); put({ k: 'item', c: 'toy', t: 2 }); __pf5.set(s); });
  await p.waitForFunction(() => document.querySelector('.cell.bench .slots i') && document.querySelectorAll('.cell.bwant').length === 2, null, { timeout: 5000 });
  for (const want of [['gear', 3], ['toy', 2]]) {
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
  await p.waitForSelector('.say'); assert.match(await p.locator('.say').first().textContent(), /run a machine/i);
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
