// Before/after captures at equivalent progression states (a script, not a person).
// Plays a build with core.nextAction and real pointer input (like tools/pf-record.cjs) and saves
// a screenshot the moment the game reaches each state:
//   00-open      the first screen, as a new player sees it (before any tap)
//   01-merge     just after the first merge
//   02-frame     the first building's frame is up (first parts delivered)
//   03-built     the Toy Workshop stands
//   04-second    the second building stands
//   05-5min      five minutes of play
//
//   node tools/pf-compare.cjs <base url of the game page> <outDir> [seed=7] [device=iphone|desktop]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const [, , URL0, OUT, SEED = '7', DEV = 'iphone'] = process.argv;
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const dev = DEV === 'desktop' ? { viewport: { width: 1280, height: 800 } } : { ...devices['iPhone 13'], hasTouch: false };
  const ctx = await b.newContext({ ...dev, deviceScaleFactor: 2 }); const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(`${URL0}?debug&reset&seed=${SEED}`); await p.waitForTimeout(2500);
  const shot = async name => { await p.screenshot({ path: path.join(OUT, name + '.png') }); console.log('shot', name, ((Date.now() - t0) / 1000).toFixed(1) + 's'); };
  const t0 = Date.now(), T = () => (Date.now() - t0) / 1000;
  await shot('00-open');
  const center = async sel => { const r = await p.locator(sel).first().boundingBox().catch(() => null); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const cell = i => center(`.cell[data-i="${i}"]`);
  const drag = async (a, z) => { if (!a || !z) return; await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let k = 1; k <= 12; k++) { await p.mouse.move(a.x + (z.x - a.x) * k / 12, a.y + (z.y - a.y) * k / 12); await p.waitForTimeout(16); } await p.mouse.up(); };
  const click = async q => { if (!q) return; await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); };
  const done = new Set(); const S = () => p.evaluate(() => ({ m: __pf5.state.stats.merges, f: __pf5.state.framed, b: __pf5.state.built.length }));
  while (T() < 330 && done.size < 6) {
    const s = await S();
    if (s.m >= 1 && !done.has(1)) { done.add(1); await p.waitForTimeout(450); await shot('01-merge'); }
    if ((s.f || s.b >= 1) && !done.has(2)) { done.add(2); await p.waitForTimeout(2200); await shot('02-frame'); }
    if (s.b >= 1 && !done.has(3)) { done.add(3); await p.waitForTimeout(3000); await shot('03-built'); }
    if (s.b >= 2 && !done.has(4)) { done.add(4); await p.waitForTimeout(3000); await shot('04-second'); }
    if (T() >= 300 && !done.has(5)) { done.add(5); done.add(6); await shot('05-5min'); }
    const ov = await p.$('.disc, .bookSheet');
    if (ov) { const go = await ov.$('button.go, button'); if (go) await go.click().catch(() => {}); else await ov.dispatchEvent('pointerdown').catch(() => {}); await p.waitForTimeout(600); continue; }
    const a = await p.evaluate(() => __pf5.C.nextAction(__pf5.state));
    if (!a) { await p.waitForTimeout(800); continue; }
    if (a.k === 'merge') await drag(await cell(a.pair[0]), await cell(a.pair[1]));
    else if (a.k === 'press' || a.k === 'bench') await drag(await cell(a.from), await cell(a.at));
    else if (a.k === 'make' || a.k === 'open' || a.k === 'refill' || a.k === 'rescue') await click(await cell(a.at));
    else if (a.k === 'build') { const g = await center('#goal .go'); if (g) await click(g); else await p.evaluate(() => __pf5.build()); }
    else if (a.k === 'sell') { const q = await center(`.bubble[data-slot="${a.slot}"]`); if (q) await click(q); }
    else await p.waitForTimeout(400);
    await p.waitForTimeout(900 + Math.random() * 400);
  }
  console.log(JSON.stringify({ errors }));
  await b.close();
})();
