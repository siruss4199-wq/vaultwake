// v0.17 browser checks: the factory on a phone, a small phone and a desktop mouse.
// The stage card, the Factory sheet (jobs, levels, speed, Storage), the Workbench filled
// from Storage, the time-away card, a rocket launch and its upgrade pick, stashing a part.
//   PF_BASE=http://127.0.0.1:8080 node tests/pf17-browser.cjs [shotDir]
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080', OUT = process.argv[2] || '';
const SETUPS = [['iPhone 13', 'ip13', devices['iPhone 13']], ['320x568', 'se', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['desktop mouse', 'desk', { viewport: { width: 1280, height: 800 } }]];
async function run([name, TAG, dev]) {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...dev, deviceScaleFactor: 2 }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  const shot = async n => { await p.waitForTimeout(450); if (OUT) await p.screenshot({ path: require("path").join(OUT, `v17-${TAG}-${n}.png`) }); };
  const url = `${BASE}${process.env.PF_PATH || "/v5/index.html"}?debug&cx=0&seed=7&nointro`;
  await p.goto(url + '&reset'); await p.waitForSelector('.cell .pc');
  // 1. the Robot Line is one part away: deliver it, see the stage card
  await p.evaluate(() => {
    const s = structuredClone(__pf5.state); s.tut.intro = 1; s.tut.off = true;
    s.built = ['toyshop', 'power']; s.powered = true; s.cells[30] = { k: 'mach', m: 'press', load: { gear: 0, crate: 0 } }; s.cells[38] = { k: 'gen', g: 'charger', lv: 1, n: 3 };
    s.cells[40] = { k: 'bench', load: [null, null, null] }; s.bp = 1; s.robots = [{ id: 'pup', g: 0, job: null }]; s.coins = 260;
    s.site = { id: 'robot', done: [true, true, true, false] }; s.framed = true; s.cells[50] = { k: 'item', c: 'crate', t: 4 };
    __pf5.set(s);
  });
  await p.goto(url); await p.waitForSelector('.cell .pc'); await p.waitForTimeout(600);
  await p.evaluate(() => __pf5.build()); await p.waitForSelector('.disc.stage', { timeout: 15000 });
  await shot('01-stage-card');
  await p.locator('.disc.stage button').dispatchEvent('pointerdown'); await p.waitForSelector('.factorySheet');
  await shot('02-factory-sheet');
  // 2. the Pup was put on a line when the Robot Line opened; move it to the wood line
  const pupJob = await p.evaluate(() => __pf5.state.robots[0].job);
  await p.locator('.frob select[data-r="pup"]').selectOption('crate'); await p.waitForTimeout(300);
  const after = await p.evaluate(() => __pf5.state.robots[0].job);
  await p.locator('.fline[data-c="crate"] button[data-a="plus"]').click();
  const plusOff = await p.locator('.fline[data-c="crate"] button[data-a="plus"]').isDisabled();
  await p.evaluate(() => __pf5.tick(200)); await p.waitForTimeout(500);
  await shot('03-line-working');
  const st1 = await p.evaluate(() => ({ store: __pf5.state.store, crate: __pf5.state.lines.crate }));
  await p.locator('.factorySheet footer').dispatchEvent('pointerdown');
  // 3. Storage holds what the Sorter Bot needs: tapping the Workbench fits it
  await p.evaluate(() => { const s = __pf5.state; __pf5.set({ store: { ...s.store, gear5: 1, power4: 1 } }); });
  const bi = await p.evaluate(() => __pf5.C.bench(__pf5.state));
  await p.evaluate(i => __pf5.tap(i), bi); await p.waitForTimeout(1600);
  const benchLoad = await p.evaluate(i => __pf5.state.cells[i].load, bi);
  await shot('04-bench-from-storage');
  // 4. away for two hours
  await p.evaluate(() => __pf5.away(7200)); await p.waitForSelector('.disc.away', { timeout: 5000 }).catch(() => {});
  const awayCard = await p.locator('.disc.away').count();
  await shot('05-away');
  await p.locator('.disc.away').dispatchEvent('pointerdown').catch(() => {});
  // 5. after the Rocket: launch 1 from Storage, pick an upgrade
  await p.evaluate(() => {
    const s = structuredClone(__pf5.state); s.built = ['toyshop', 'power', 'robot', 'machine', 'warehouse', 'rocket']; s.site = null; s.framed = false;
    const pr = __pf5.C.launchProject(s); s.store = {}; for (const [c, t] of pr.needs) s.store[c + t] = (s.store[c + t] || 0) + 1;
    s.robots = [{ id: 'pup', g: 0, job: 'gear' }, { id: 'sorter', g: 1, job: 'crate' }, { id: 'crane', g: 0, job: 'ship' }]; __pf5.set(s);
  });
  await p.goto(url); await p.waitForSelector('.cell .pc'); await p.waitForTimeout(800);
  await shot('06-launch-ready');
  await p.locator('#goal .go').click({ force: true }); await p.waitForSelector('.choice.perks', { timeout: 15000 });
  await shot('07-upgrade-pick');
  await p.locator('.choice.perks button').first().click(); await p.waitForTimeout(500);
  const post = await p.evaluate(() => ({ launches: __pf5.state.launches, perks: __pf5.state.perks, next: __pf5.C.nextProject(__pf5.state).name, coins: __pf5.state.coins }));
  await p.locator('#goal').click({ force: true }); await p.waitForSelector('.taskSheet'); await shot('08-launch-2-task');
  await p.evaluate(() => document.querySelector('.taskSheet')?.dispatchEvent(new Event('pointerdown')));
  await p.locator('#factory').click({ force: true }); await p.waitForSelector('.factorySheet'); await shot('09-factory-industrial');
  assert.equal(plusOff, true, 'level 3 is the most before the Machine Shop');
  assert.ok(['gear', 'crate', 'power', 'toy'].includes(pupJob), 'the Pup went to a line when the Robot Line opened');
  assert.equal(after, 'crate', 'the job menu moves a robot');
  assert.ok(st1.store.crate3 >= 1 && st1.crate.target === 3, 'the wood line made Crates into Storage');
  assert.ok(benchLoad[0] && benchLoad[2] && !benchLoad[1], 'the Workbench took the stored parts it needs');
  assert.equal(awayCard, 1, 'the time-away card');
  assert.equal(post.launches, 1); assert.equal(Object.values(post.perks).reduce((a, c) => a + c, 0), 1); assert.equal(post.next, 'Rocket Launch 2');
  // the sheet fits the screen and scrolls inside itself
  const sh = await p.locator('.factorySheet .sheet').boundingBox(), vp = p.viewportSize();
  assert.ok(sh.y >= 0 && sh.y + sh.height <= vp.height + 1, `${name}: the Factory sheet fits`);
  await p.locator('.factorySheet footer').dispatchEvent('pointerdown');
  // a spare part dragged onto the Factory button goes into Storage
  const spare = await p.evaluate(() => { const s = structuredClone(__pf5.state); const i = s.cells.findIndex((x, k) => !x && k > 14); s.cells[i] = { k: 'item', c: 'power', t: 2 }; s.store = {}; __pf5.set(s); return i; });
  await p.waitForTimeout(300);
  const from = await p.locator(`.cell[data-i="${spare}"]`).boundingBox(), to = await p.locator('#factory').boundingBox();
  await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await p.mouse.down();
  for (let k = 1; k <= 12; k++) await p.mouse.move(from.x + (to.x - from.x) * k / 12 + 20, from.y + (to.y - from.y) * k / 12 + 20);
  await p.mouse.up(); await p.waitForTimeout(600);
  const stash = await p.evaluate(i => ({ cell: __pf5.state.cells[i], store: __pf5.state.store }), spare);
  if (TAG === 'desk') { assert.equal(stash.cell, null, 'dragged off the board'); assert.equal(stash.store.power2, 1, 'into Storage'); }
  assert.deepEqual(errs, [], `${name}: no page errors`);
  await b.close(); console.log('ok', name);
}
(async () => { for (const s of SETUPS) await run(s); })().catch(e => { console.error(e.message.split('\n').slice(0, 4).join('\n')); process.exit(1); });
