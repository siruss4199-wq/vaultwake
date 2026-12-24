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
  // v0.19: no opening card: the factory is working from the first second (the goal lives under ? > The goal)
  await p.waitForTimeout(600); assert.equal(await p.locator('.disc.intro').count(), 0, `${name}: no opening card`);
  // v0.20: the full 7 x 9 board is playable from the first second
  assert.equal(await p.locator('.cell').count(), 63); assert.equal(await p.locator('.cell:visible').count(), 63, `${name}: all 63 cells in play`);
  // v0.14 opening: both producers, a handcrafted set of parts and sealed crates; the first job is a building
  assert.equal(await p.locator('.bubble').count(), 1, 'one truck');
  // v0.16: the tutorial walks the first building through from the start: the task card shows the
  // job, the chain of the part (producer, each level with how many are on the board, the goal) and the step
  await p.waitForSelector('.coach.show.m-task', { timeout: 4000 });
  { const t = await p.locator('.coach').innerText(); assert.match(t, /Merge two Planks/); assert.match(t, /level higher/i); assert.match(await p.locator('.coach').textContent(), /BUILD\s*Toy Workshop 0\/2/); /* v0.19: one line in the guide strip; the job name is in the card's label (the strip under it names the building) */ }
  assert.equal(await p.locator('.coach .tline .tn').count(), 3, 'Sawmill, Plank, Plank Bundle');
  assert.equal(await p.locator('.coach .tline .tn.goal s').textContent(), 'GOAL'); assert.equal(await p.locator('.coach .tline .tn.now u').textContent(), '×2', 'two Planks on the board');
  const [m1, m2] = await p.evaluate(() => { const st = __pf5.T.nextStep(__pf5.state, __pf5.T.siteKey(__pf5.state)); return [st.from, st.at]; });
  assert.equal(await p.locator(`.cell[data-i="${m1}"].tsrc`).count() + await p.locator(`.cell[data-i="${m2}"].tdst`).count(), 2, 'source and destination highlighted');
  { const c = await p.locator('.coach').boundingBox(); for (const i of [m1, m2]) { const r = await p.locator(`.cell[data-i="${i}"]`).boundingBox(); assert.ok(r.y >= c.y + c.height || r.y + r.height <= c.y, `${name}: the card does not cover the parts it teaches`); } }
  { const c = await p.locator('.coach').boundingBox(), g = await p.locator('#grid').boundingBox(); assert.ok(c.y >= g.y + g.height - 2 || c.x + c.width <= g.x + 2 || c.x >= g.x + g.width - 2, `${name}: the card sits under or beside the bench (v0.23 desktop), never on it`); }
  // contextual help: the first tap on a sealed crate says what it is (the lesson comes back after)
  { const box = (await S(p)).cells.findIndex(x => x?.k === 'box'); await tapCell(box); await p.waitForSelector('.coach.show.m-help[data-id="h-box"]'); assert.match(await p.locator('.coach').innerText(), /Merge right next to it/); }
  for (const id of ['lvl', 'bin', 'book', 'mascot']) assert.equal(await p.evaluate(k => getComputedStyle(document.getElementById(k)).visibility, id), 'hidden', `${name}: ${id} hidden at first`);
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.site')).visibility), 'visible', `${name}: the build pin is in view from the first second`);
  { const s0 = await S(p); assert.equal(s0.cells.filter(x => x?.k === 'gen').length, 2); assert.equal(s0.cells.filter(x => x?.k === 'box').length, 3); assert.ok(s0.coins > 0); }
  assert.equal(await pips(), 3, 'a batch of three pairs');
  // before the first merge, the top bar opens the task sheet: each part, its chain, delivered / ready / to make, Guide me
  await p.locator('#goal').click({ force: true }); await p.waitForSelector('.taskSheet');
  assert.equal(await p.locator('.taskSheet .trow').count(), 2);
  assert.deepEqual(await p.locator('.taskSheet .tst').allTextContents(), ['To make', 'To make']);
  assert.equal(await p.locator('.taskSheet .trow').nth(1).locator('.tn').count(), 4, 'Toolbox, Hex Nut, Bolt, Brass Gear');
  { const sh = await p.locator('.taskSheet .sheet').boundingBox(); assert.ok(sh.y >= 0 && sh.y + sh.height <= vp.height + 1, `${name}: task sheet fits the screen`); }
  await p.locator('.taskSheet').dispatchEvent('pointerdown'); await p.waitForFunction(() => !document.querySelector('.taskSheet'));
  await mergeOrDrop(m1, m2, 'merge target');
  await p.waitForFunction(m => __pf5.state.cells[m]?.c === 'crate' && __pf5.state.cells[m]?.t === 2, m2);
  await p.waitForSelector('.site.ready'); assert.equal(await p.locator('.cell.swant').count(), 1, 'the Plank Bundle wears the site badge');
  // the step is done: the card goes on to the delivery, with the pin as the destination
  await p.waitForFunction(() => /Tap the pin/.test(document.querySelector('.coach.show.m-task')?.textContent || ''), null, { timeout: 14000 });
  assert.equal(await p.locator('.site.tdst').count(), 1, 'the pin is the destination');
  assert.ok((await S(p)).stats.reveals >= 1, 'the merge opened a sealed crate beside it');
  for (const id of ['lvl', 'bin']) assert.equal(await p.evaluate(k => getComputedStyle(document.getElementById(k)).visibility, id), 'visible', `${name}: ${id} shows after the first merge`);
  const keep = await p.evaluate(() => JSON.stringify(__pf5.state));
  const setGen = patch => p.evaluate(([g, patch]) => { const s = structuredClone(__pf5.state); Object.assign(s.cells[g], patch.gen); if (patch.clear) s.cells = s.cells.map(x => (x?.k === 'gen' ? x : null)); if (patch.items) patch.items.forEach((x, k) => { s.cells[k] = x; }); s.coins = patch.coins; __pf5.set(s); }, [G, patch]);
  // v0.13: too few coins is never a wall: the refill is a small free batch even with merges left on the board
  await setGen({ gen: { n: 0 }, coins: 3, items: [{ k: 'item', c: 'gear', t: 1 }, { k: 'item', c: 'gear', t: 1 }] });
  await p.waitForSelector(`.cell[data-i="${G}"].free`); assert.match(await p.locator(`.cell[data-i="${G}"] .hop`).textContent(), /Free refill/);
  assert.equal(await p.locator('.cell.poor').count(), 0);
  await tapCell(G); await p.waitForFunction(g => __pf5.state.cells[g].n === 2 && __pf5.state.coins === 3, G);
  // a paid refill: one tap, the whole batch
  await setGen({ gen: { n: 0 }, coins: 30 }); await p.waitForSelector(`.cell[data-i="${G}"].empty`); assert.match(await p.locator(`.cell[data-i="${G}"] .hop`).textContent(), /12/);
  await tapCell(G); await p.waitForFunction(g => __pf5.state.cells[g].n === 3 && __pf5.state.coins === 18, G);
  await p.evaluate(k => { const s = JSON.parse(k); __pf5.set(s); }, keep); await p.waitForTimeout(1200); // the camera glide (0.9 s) settles
  // the factory: build sign in view, the Toy Workshop builds and drops the press on the board
  const sign = await p.locator('.site').boundingBox();
  assert.ok(sign && sign.y >= 0 && sign.x >= 0 && sign.x + sign.width <= vp.width + 1, `${name}: build sign on screen ${JSON.stringify(sign)}`);
  for (const b of await p.locator('.bubble').all()) { const r = await b.boundingBox(); assert.ok(r.y >= 0 && r.x >= -1 && r.x + r.width <= vp.width + 1, `${name}: order bubble on screen`); }
  // v0.14: the first part (the Plank Bundle) raises the frame within the opening; the van arrives
  const putItem = x => p.evaluate(x => { const s = structuredClone(__pf5.state); s.cells[s.cells.findIndex((y, k) => !y && k > 20)] = x; __pf5.set(s); }, x);
  assert.equal((await p.locator('.site .go').textContent()).trim(), 'START');
  await p.evaluate(() => document.querySelectorAll('.disc').forEach(d => d.dispatchEvent(new Event('pointerdown')))); await p.waitForTimeout(300);
  { const r = await p.locator('.site').boundingBox(), hit = await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.site'), [r.x + r.width / 2, r.y + r.height / 2]); assert.ok(hit, `${name}: nothing covers the build pin`); }
  await p.locator('.site').click({ force: true });
  await p.waitForFunction(() => __pf5.state.framed && document.querySelector('.layer[data-layer="frame-toyshop"]'));
  await p.waitForFunction(() => document.querySelectorAll('.bubble').length === 2, null, { timeout: 5000 });
  // the part went in: a confirmation, then the task goes on to the second part
  await p.waitForFunction(() => /TOY WORKSHOP 1\/2/i.test(document.querySelector('.coach.show.m-task')?.textContent || ''), null, { timeout: 12000 });
  assert.equal(await p.locator('.site.ready').count(), 0, 'coins do not raise buildings');
  // the last part (Twin Gears) finishes it: the press and the robot Workbench land
  await putItem({ k: 'item', c: 'gear', t: 3 });
  await p.waitForFunction(() => document.querySelector('.site.ready .go')?.textContent === 'FINISH', null, { timeout: 8000 });
  await p.locator('.site').click({ force: true });
  await p.waitForFunction(() => __pf5.state.built.includes('toyshop') && document.querySelector('.layer[data-layer="bld-toyshop"]') && !document.querySelector('.layer[data-layer="frame-toyshop"]'));
  await p.waitForFunction(() => document.querySelector('.cell.mach .pc') && document.querySelector('.cell.bench'), null, { timeout: 8000 });
  // v0.16: then the first robot is walked through (no pop-up; the Workbench's parts and their chains on the card)
  for (const gi of (await S(p)).cells.map((x, k) => (x?.k === 'gift' ? k : -1)).filter(k => k >= 0)) { await p.evaluate(() => document.querySelectorAll('.disc').forEach(d => d.dispatchEvent(new Event('pointerdown')))); await tapCell(gi); await p.waitForTimeout(400); }
  await p.waitForFunction(() => /ROBOT\s*Clockwork Pup/.test(document.querySelector('.coach.show.m-task')?.textContent || ''), null, { timeout: 12000 }); assert.equal(await p.locator('.bpSheet, .taskSheet').count(), 0);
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
  await p.waitForFunction(() => document.querySelector('.cell.bench .slots i') && document.querySelectorAll('.cell.bwant, .cell.swant').length === 2, null, { timeout: 5000 }); /* v0.18: one badge per part, the building first */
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
  await p.waitForSelector('.taskSheet'); assert.match(await p.locator('.taskSheet header b').textContent(), /Sorter Bot/);
  assert.ok(await p.locator('.taskSheet .tlock').count() >= 1, 'a power part: unlocks with the Power Station');
  await p.locator('.taskSheet').dispatchEvent('pointerdown');
  // order bubbles never sit on each other (narrow phones included)
  await p.waitForTimeout(1500);
  const bs = []; for (const b of await p.locator('.bubble').all()) bs.push(await b.boundingBox());
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const A = bs[i], B = bs[j]; assert.ok(A.x + A.width <= B.x + 2 || B.x + B.width <= A.x + 2 || A.y + A.height <= B.y + 2 || B.y + B.height <= A.y + 2, `${name}: bubbles ${i} and ${j} overlap`); }
  const pill = await p.locator('#coinPill').boundingBox(), lv = await p.locator('#lvl').boundingBox(), sg = await p.locator('.site').boundingBox();
  for (const h of [pill, lv]) assert.ok(sg.x + sg.width <= h.x || h.x + h.width <= sg.x || sg.y >= h.y + h.height - 1, `${name}: build sign clear of the HUD`);
  // the goal chip lists the next building's parts; a tap opens its task sheet (the Toy Press recipe), and the Rocket Plan from there
  await p.waitForFunction(() => document.querySelectorAll('#goal .need').length === 3, null, { timeout: 6000 });
  await p.evaluate(() => document.querySelectorAll('.disc').forEach(d => d.dispatchEvent(new Event('pointerdown'))));
  await p.locator('#goal').click(); await p.waitForSelector('.taskSheet'); assert.match(await p.locator('.taskSheet').innerText(), /Level 3 metal \+ level 3 wood/);
  assert.equal(await p.locator('.taskSheet .trow').first().locator('.tn.press').count(), 1, 'the toy row shows the press recipe');
  await p.locator('.taskSheet .tsPlan').dispatchEvent('pointerdown'); await p.waitForSelector('.planSheet'); assert.equal(await p.locator('.planSheet .prow').count(), 6); assert.equal(await p.locator('.planSheet .prow.built').count(), 1);
  await p.locator('.planSheet').dispatchEvent('pointerdown');
  // v0.16: merging away a part the building needs, for one nothing needs, asks first (drop again to merge anyway)
  const ordersBefore = await p.evaluate(() => structuredClone(__pf5.state.orders));
  const gp = await p.evaluate(() => { const s = structuredClone(__pf5.state); s.cells = s.cells.map(x => (x?.k === 'item' && x.c === 'toy' ? null : x)); const e = s.cells.map((x, i) => (x ? -1 : i)).filter(i => i > 20); s.cells[e[0]] = { k: 'item', c: 'toy', t: 3 }; s.cells[e[1]] = { k: 'item', c: 'toy', t: 3 }; s.orders = s.orders.map(o => ({ ...o, needs: [{ c: 'gear', t: 2 }] })); __pf5.set(s); return __pf5.T.overMerge(__pf5.state, e[0], e[1]) ? [e[0], e[1]] : null; });
  assert.ok(gp, 'two Rubber Ducks; the Power Station needs one');
  await mergeOrDrop(gp[0], gp[1]); await p.waitForTimeout(400);
  assert.match(await p.locator('#toast').textContent(), /KEEP IT: THE POWER STATION NEEDS IT/); assert.equal((await S(p)).cells.filter(x => x?.c === 'toy' && x.t === 3).length, 2, 'not merged');
  await mergeOrDrop(gp[0], gp[1]); await p.waitForFunction(() => __pf5.state.cells.some(x => x?.c === 'toy' && x.t === 4), null, { timeout: 4000 });
  await p.evaluate(o => __pf5.set({ orders: o }), ordersBefore);
  // collection book opens and closes (robots row + four part lines)
  await p.locator('#book').click(); await p.waitForSelector('.bookSheet'); assert.ok(await p.locator('.bookSheet .row:not(.bots)').count() === 4); assert.ok(await p.locator('.bookSheet .row.bots i:not(.q):not(.lbl)').count() === 1);
  await p.waitForTimeout(1100); // let the sheet's pop-in finish
  const sheet = await p.locator('.bookSheet .sheet').boundingBox(), lastCell = await p.locator('.bookSheet .row i').last().boundingBox();
  assert.ok(lastCell.x + lastCell.width <= sheet.x + sheet.width + 1, `${name}: collection fits its sheet`);
  if (url.includes('playtest')) {
    // the observer's export: the JSON holds a readable summary and the spawn experiment
    const data = await p.evaluate(() => __pf5.telemetry());
    assert.equal(data.summary.reached.spawnMode, 'pair'); assert.ok(data.summary.counts.merge >= 1 && data.summary.counts.supplied >= 1, JSON.stringify(data.summary.counts));
    assert.equal(await p.locator('.bookSheet .pt button').count(), 2, 'export buttons only: one economy, no experiment switches'); assert.equal(data.summary.reached.exp, 'assembly'); assert.deepEqual(data.summary.reached.robots, ['pup']);
  }
  await p.locator('.bookSheet').dispatchEvent('pointerdown'); assert.equal(await p.locator('.bookSheet').count(), 0);
  await p.waitForTimeout(400);
  // v0.15 the illustrated guide: every mechanic, locked ones as silhouettes, "Show me" replays, tips switch
  await p.locator('#help').click(); await p.waitForSelector('.helpSheet');
  assert.equal(await p.locator('.helpSheet .hrow').count(), 14); assert.ok(await p.locator('.helpSheet .hrow.locked').count() >= 2, 'power and the advanced factory are still locked');
  assert.ok(await p.locator('.helpSheet .hrow.learnt').count() >= 3);
  await p.waitForTimeout(1100); // let the sheet's pop-in finish
  { const sh = await p.locator('.helpSheet .sheet').boundingBox(); assert.ok(sh.y >= 0 && sh.y + sh.height <= vp.height + 1, `${name}: guide fits the screen`); }
  await p.locator('.helpSheet .hrow button[data-r="merge"]').click(); await p.waitForSelector('.coach.show[data-id="merge"]'); assert.equal(await p.locator('.helpSheet').count(), 0);
  await p.locator('.coach .cskip').click(); await p.waitForFunction(() => !document.querySelector('.coach.show'));
  await p.locator('#help').click(); await p.locator('.helpSheet button[data-a="tips"]').click();
  assert.equal((await S(p)).tut.off, true); assert.equal(await p.locator('.helpSheet button[data-a="tips"]').textContent(), 'Off');
  await p.locator('.helpSheet button[data-a="tips"]').click(); assert.equal((await S(p)).tut.off, false);
  await p.locator('.helpSheet').click({ position: { x: 5, y: 5 } }); await p.waitForFunction(() => !document.querySelector('.helpSheet'));
  const snap = JSON.stringify((await S(p)).cells);
  await p.goto(url.replace('&reset', '')); await p.waitForSelector('.cell .pc');
  assert.equal(JSON.stringify((await S(p)).cells), snap, 'board survives reload');
  assert.equal(await p.locator('.layer[data-layer="bld-toyshop"]').count(), 1, 'the building is still there after reload');
  assert.equal(await p.locator('#mascot.alive').count(), 1, 'the Pup is still at the bench after reload');
  // v0.9: a slow truck offers a free swap (two taps), the new order is quicker and nothing is lost
  await p.evaluate(() => __pf5.set({ stats: { ...__pf5.state.stats, delivered: 3 } }));
  // v0.16 left parts on the board from the guard check: make sure no truck is already ready to sell
  await p.evaluate(() => { const s = __pf5.state; __pf5.set({ cells: s.cells.map(x => (x?.k === 'item' && s.orders.some(o => o.needs.some(n => n.c === x.c && n.t === x.t)) ? null : x)) }); });
  await p.waitForSelector('.bubble.canSwap .swapBtn', { timeout: 8000 }).catch(async e => { console.log('SWAPDIAG', await p.evaluate(() => JSON.stringify({ orders: __pf5.state.orders, disc: [...document.querySelectorAll('.disc')].map(d => d.className), bubbles: [...document.querySelectorAll('.bubble')].map(b => b.className + ':' + b.dataset.slot) }))); throw e; });
  const pre = await S(p), slot = await p.locator('.bubble.canSwap').first().getAttribute('data-slot');
  const sw = p.locator(`.bubble[data-slot="${slot}"] .swapBtn`);
  await sw.dispatchEvent('click'); assert.ok(await p.locator(`.bubble[data-slot="${slot}"].armed`).count() === 1, 'first tap arms the swap'); assert.equal((await S(p)).stats.swapped, pre.stats.swapped);
  await sw.dispatchEvent('click'); await p.waitForTimeout(300);
  const after = await S(p); assert.equal(after.stats.swapped, pre.stats.swapped + 1); assert.equal(after.coins, pre.coins, 'swapping is free');
  assert.notEqual(after.orders.find(o => o.slot === slot).id, pre.orders.find(o => o.slot === slot).id);
  // v0.9: the sound button cycles music + sounds -> sounds only -> off -> back
  const labels = []; for (let k = 0; k < 3; k++) { await p.locator('#mute').click(); labels.push(await p.locator('#mute').getAttribute('aria-label')); }
  assert.deepEqual(labels, ['Sounds only', 'Sound off', 'Music and sounds']);
  // v0.22: a wide frame shows the street beside the board, already big: no peek there
  const wide = await p.evaluate(() => document.querySelector('#app').classList.contains('wide'));
  if (wide) { const w = await p.locator('#world').boundingBox(), g = await p.locator('#grid').boundingBox(); assert.ok(g.x >= w.x + w.width - 1, `${name}: the board sits beside the street`); }
  else {
  // v0.9: tap the island to peek; tap again to close
  await p.locator('#world').click({ position: { x: 8, y: 60 } }); await p.waitForTimeout(450);
  assert.ok(await p.evaluate(() => document.querySelector('#app').classList.contains('peek')), `${name}: island peek opens`);
  const stg = await p.locator('#stage').boundingBox(); assert.ok(stg.width > (await p.locator('#app').boundingBox()).width * 1.1, `${name}: the island zooms in`);
  await p.locator('#world').click({ position: { x: 8, y: 60 } }); await p.waitForTimeout(450);
  assert.ok(!(await p.evaluate(() => document.querySelector('#app').classList.contains('peek'))));
  }
  await p.screenshot({ path: `${OUT}/pf5-${name}.png` });
  // v0.9: a v0.8 save (old key, no firstBot) keeps playing with its board
  const v8 = await p.evaluate(() => { const s = JSON.parse(JSON.stringify(__pf5.state)); delete s.firstBot; delete s.stats.swapped; localStorage.setItem('pocket-foundry-v8', JSON.stringify(s)); localStorage.removeItem(__pf5.C.SAVE_KEY); Storage.prototype.setItem = () => {}; /* the leaving page must not save over it */ return JSON.stringify(s.cells); });
  await p.goto(url.replace('&reset', '')); await p.waitForSelector('.cell .pc');
  assert.equal(JSON.stringify((await S(p)).cells), v8, 'a v0.8 save loads'); assert.equal((await S(p)).firstBot, 'late');
  assert.ok((await S(p)).tut.done.build, 'an older save is not taught what it already did');
  assert.deepEqual(errors, []);
  await ctx.close();
  // v0.15: a new factory resets every tutorial, the Rocket Plan intro included; experienced players can skip
  const ctx2 = await browser.newContext(opts); const q = await ctx2.newPage(); q.on('pageerror', e => errors.push(e.message));
  // v0.19: no opening card; tutorial tips are switched off in the ? guide
  await q.goto(url); await q.waitForSelector('.cell .pc');
  await q.locator('#help').click(); await q.locator('button[data-a="tips"]').click(); await q.locator('.helpSheet').dispatchEvent('pointerdown'); await q.waitForTimeout(2500);
  assert.equal((await S(q)).tut.off, true); assert.equal(await q.locator('.coach.show').count(), 0, 'no tutorial after "I know how to play"');
  // v0.18: the top bar always shows the next building's parts (one guide; the quiet hint shows the move)
  assert.equal(await q.locator('#goal .need').count(), 2, 'the top bar still says what is next: the Toy Workshop parts');
  const [q1, q2] = await q.evaluate(() => __pf5.C.nextAction(__pf5.state).pair); await q.locator(`.cell[data-i="${q1}"]`).click(); await q.locator(`.cell[data-i="${q2}"]`).click();
  await q.waitForFunction(() => __pf5.state.stats.merges >= 1); await q.waitForTimeout(500);
  // v0.22: an in-game question (a browser confirm() can be blocked in a portal iframe); Keep playing first
  await q.locator('#restart').click(); await q.locator('.choice.confirm button[data-k="no"]').click(); assert.equal((await S(q)).stats.merges >= 1, true, 'Keep playing keeps the board');
  await q.locator('#restart').click(); await q.locator('.choice.confirm button[data-k="yes"]').click();
  await q.waitForFunction(() => window.__pf5?.state.stats.merges === 0, null, { timeout: 8000 }); await q.waitForSelector('.cell .pc');
  const fresh = await S(q); assert.deepEqual(fresh.tut.done, {}); assert.equal(fresh.tut.off, false); assert.equal(fresh.stats.merges, 0, 'a new board');
  await q.waitForSelector('.coach.show.m-task', { timeout: 4000 });
  assert.deepEqual(errors, []);
  await ctx2.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    const url = `${BASE}/v5/index.html?debug&cx=0&swapAfter=2&seed=7&reset`;
    // four independent contexts, side by side
    const file = resolve('dist/Pocket_Foundry_ToyFactory.html');
    const run = (label, ...a) => play(browser, ...a).then(() => console.log('ok ' + label));
    const res = await Promise.allSettled([
      run('iPhone 13 touch (tap-tap merge, playtest export)', 'iphone13-touch', devices['iPhone 13'], 'tap', url.replace('debug', 'debug&playtest')),
      run('320x568 touch', 'se320-touch', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }, 'tap', url),
      run('desktop mouse drag', 'desktop-mouse', { viewport: { width: 1280, height: 800 } }, 'drag', url),
      fs.existsSync(file) ? run('offline single file', 'offline', { ...devices['Pixel 7'], offline: true }, 'tap', pathToFileURL(file).href + '?debug&cx=0&swapAfter=2&seed=7&reset') : console.log('offline build missing, skipped')
    ]);
    const bad = res.filter(r => r.status === 'rejected'); bad.forEach(r => console.error(r.reason)); if (bad.length) process.exitCode = 1;
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
