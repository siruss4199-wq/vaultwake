// v0.18 browser check: one guide on screen, the owner's playtest screenshot, inspect vs deliver.
//   PF_BASE=http://127.0.0.1:8080 node tests/pf18-browser.cjs [shotDir]
// (PF_PATH=/ for the deployed site, where the game is at the root)
const { chromium, devices } = require('playwright');
const assert = require('assert');
const path = require('path');
const SC = require('./fixtures/pf18-scenarios.cjs');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080', OUT = process.argv[2] || '';

async function run(b, TAG, dev) {
  const ctx = await b.newContext({ ...dev, deviceScaleFactor: 2 }); const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  const url = `${BASE}${process.env.PF_PATH || '/v5/index.html'}?debug&cx=0&nointro`;
  const shot = async n => { await p.waitForTimeout(300); if (OUT) await p.screenshot({ path: path.join(OUT, `v18-${TAG}-${n}.png`) }); };
  const loadScenario = async name => {
    await p.goto(url + '&reset'); await p.waitForSelector('.cell .pc');
    await p.evaluate(src => { const s = eval('(' + src + ')')(); s.clock = Date.now(); localStorage.setItem(__pf5.C.SAVE_KEY, JSON.stringify(s)); Storage.prototype.setItem = () => {}; }, SC[name].toString());
    await p.goto(url); await p.waitForSelector('.cell .pc');
    await p.evaluate(() => { delete Storage.prototype.setItem; }); // saving works again from here on
  };
  // what asks for the player's attention right now
  const screen = () => p.evaluate(() => {
    const c = document.querySelector('.coach.show:not(.away)');
    const r = c?.getBoundingClientRect(), a = document.querySelector('#app').getBoundingClientRect();
    return {
      card: c ? (c.querySelector('.txt b')?.textContent || '') : '', mode: c ? [...c.classList].find(k => k.startsWith('m-')) : null, area: c ? r.width * r.height / (a.width * a.height) : 0,
      all: c?.innerText || '', hands: document.querySelectorAll('.hand').length,
      offTarget: [...document.querySelectorAll('.cell.hint')].filter(e => !e.classList.contains('tsrc') && !e.classList.contains('tdst')).length,
      fillWant: document.querySelectorAll('.cell.gen.fillWant').length,
      go: document.querySelector('#goal .go')?.textContent || '', sheet: !!document.querySelector('.taskSheet')
    };
  });
  // the playtest screenshot: Workshop ready to finish, two trucks ready, an empty Toolbox, coins for its refill
  await loadScenario('playtest');
  await p.waitForSelector('.coach.show.m-task', { timeout: 8000 }); await p.waitForTimeout(1500);
  let m = await screen();
  assert.match(m.card, /Tap the pin or Finish/, `${TAG}: the guide asks to finish the building (${m.card})`); assert.match(await p.locator('#goal .gname').textContent(), /Toy Workshop/, `${TAG}: the bar beside it names the building`); // v0.21: the step uses the button's word; the bar names the building
  assert.doesNotMatch(m.all, /refill/i, `${TAG}: no refill instruction while the building can be finished`);
  assert.equal(m.fillWant, 0, `${TAG}: the empty machine's price is not lit up`);
  assert.ok(m.hands <= 1 && m.offTarget === 0, `${TAG}: one instruction: one hand, no other hint`);
  assert.equal(m.go, 'Finish', `${TAG}: the top bar has its own Finish button`);
  assert.ok(m.area < 0.14, `${TAG}: the guide card covers ${(m.area * 100).toFixed(1)}% of the screen`);
  assert.match(await p.locator('.cell.gen .lvMark').first().textContent(), /^Lv\d$/, 'machine levels read as levels');
  await shot('01-playtest-finish');
  // the guide stays on it: still no refill a few seconds later
  await p.waitForTimeout(4000); m = await screen(); assert.doesNotMatch(m.all, /refill/i);
  // inspect: tapping the chip (not its button) shows the building's parts and builds nothing
  await p.locator('#goal > img').click({ force: true }); await p.waitForSelector('.taskSheet');
  assert.equal(await p.evaluate(() => __pf5.state.built.length), 0, `${TAG}: looking is not delivering`);
  assert.match(await p.locator('.taskSheet .kind').textContent(), /BUILDING/);
  await shot('02-inspect-sheet');
  await p.locator('.taskSheet').dispatchEvent('pointerdown'); await p.waitForTimeout(300);
  // inspect a truck that is not ready: its sheet opens, nothing is sold, no error
  await p.evaluate(() => { const s = structuredClone(__pf5.state); s.orders[1] = { ...s.orders[1], id: 7, needs: [{ c: 'toy', t: 2 }] }; __pf5.set(s); });
  await p.waitForTimeout(300);
  const coins0 = await p.evaluate(() => __pf5.state.coins);
  await p.locator('.bubble[data-slot="van"]').click({ force: true }); await p.waitForSelector('.taskSheet', { timeout: 3000 });
  assert.match(await p.locator('.taskSheet .kind').textContent(), /TRUCK ORDER/);
  assert.equal(await p.evaluate(() => __pf5.state.coins), coins0);
  await p.locator('.taskSheet').dispatchEvent('pointerdown'); await p.waitForTimeout(300);
  // deliver: the chip's button finishes the Workshop
  await p.locator('#goal .go').click({ force: true });
  await p.waitForFunction(() => __pf5.state.built.includes('toyshop'), null, { timeout: 10000 });
  for (let k = 0; k < 4; k++) { await p.waitForTimeout(800); const d = await p.$('.disc'); if (d) await d.dispatchEvent('pointerdown').catch(() => {}); }
  // after it: a free step exists (the Sawmill still has pairs), so the empty Toolbox is still not pushed
  for (let k = 0; k < 6; k++) { await p.waitForTimeout(1000); m = await screen(); assert.doesNotMatch(m.all, /refill/i, `${TAG}: no refill while free work is left (${m.all})`); }
  await shot('03-after-workshop');
  // deliver from the sheet: a ready part's Deliver button delivers it (Guide me only guides)
  await p.evaluate(() => { const s = structuredClone(__pf5.state); const i = s.cells.findIndex((y, k) => !y && k > 8); s.cells[i] = { k: 'item', c: 'gear', t: 3 }; __pf5.set(s); });
  const sup0 = await p.evaluate(() => __pf5.state.stats.supplied || 0);
  await p.locator('#goal > img').click({ force: true }); await p.waitForSelector('.taskSheet .tdo');
  await shot('04-sheet-deliver');
  await p.locator('.taskSheet .tdo').first().click();
  await p.waitForFunction(n => (__pf5.state.stats.supplied || 0) > n, sup0, { timeout: 8000 });
  // the Robot Line ready while the robot also wants parts and a truck is ready: the building first
  await loadScenario('robotLine');
  await p.waitForSelector('.coach.show.m-task', { timeout: 8000 }); await p.waitForTimeout(1200);
  m = await screen(); assert.match(m.card, /Tap the pin or Finish/, `${TAG}: ${m.card}`); assert.match(await p.locator('#goal .gname').textContent(), /Robot Line/); assert.ok(m.offTarget === 0);
  await shot('05-robot-line-first');
  // the player picks the truck order themselves: their choice is guided, not overridden
  await p.locator('.bubble[data-slot="truck"]').evaluate(b => b.querySelector('.need') && 0);
  await p.evaluate(() => { const s = structuredClone(__pf5.state); s.orders[0] = { ...s.orders[0], id: 8, needs: [{ c: 'gear', t: 2 }] }; __pf5.set(s); });
  await p.waitForTimeout(300);
  await p.locator('.bubble[data-slot="truck"]').click({ force: true }); await p.waitForSelector('.taskSheet .tgo');
  await p.locator('.taskSheet .tgo').click();
  await p.waitForFunction(() => /TRUCK/.test(document.querySelector('.coach.show.m-task .thead')?.textContent || ''), null, { timeout: 6000 });
  await p.waitForTimeout(3000);
  assert.match(await p.locator('.coach.show.m-task .thead').textContent(), /TRUCK/, `${TAG}: the chosen truck task stays (the ready building waits on the chip)`);
  assert.equal(await p.locator('#goal .go').textContent(), 'Finish');
  await shot('06-chosen-task');
  assert.deepEqual(errors, []);
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  try {
    await run(b, 'ip13', devices['iPhone 13']); console.log('ok iPhone 13');
    await run(b, 'se', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }); console.log('ok 320x568');
    await run(b, 'desk', { viewport: { width: 1280, height: 800 } }); console.log('ok desktop mouse');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
