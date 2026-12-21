// v0.22: the CrazyGames build against the REAL CrazyGames HTML5 SDK v3 (sdk.crazygames.com), which runs
// in its "local" environment on 127.0.0.1 (docs.crazygames.com/sdk/intro). This is as close to the
// portal as this container gets; the Preview tool (crazygames.com/preview, after an upload to the
// owner's Developer Portal) is the next step and is the owner's (docs/PF22_CG_QA.md).
//   node scripts/build-web.mjs dist/crazygames --cg ; serve the repo root on PF_BASE ; node tests/pf22-realsdk.cjs
// Skips (exit 0) when the SDK host cannot be reached.
const { chromium, devices } = require('playwright');
const assert = require('assert/strict');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080', U = BASE + (process.env.PF_CG || '/dist/crazygames/index.html') + '?debug&cx=0';
const KEY = 'pocket-foundry-v9';

(async () => {
  try { const r = await fetch('https://sdk.crazygames.com/crazygames-sdk-v3.js', { method: 'HEAD' }); if (!r.ok) throw 0; } catch { console.log('skip: sdk.crazygames.com not reachable'); return; }
  const b = await chromium.launch(); let n = 0; const ok = m => console.log('ok', ++n, m);
  const ctx = await b.newContext(devices['iPhone 13']); const p = await ctx.newPage();
  const problems = []; p.on('pageerror', e => problems.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && /sdk/i.test(m.text()))) problems.push(m.type() + ': ' + m.text().replace(/%c|background[^;]*;|color:[^;]*;|border-radius[^;]*;|padding[^;]*;/g, '').slice(0, 200)); });
  const up = () => p.waitForFunction(() => window.PFPlatform?.ready && window.__pf5, null, { timeout: 30000 });
  const info = () => p.evaluate(() => JSON.parse(JSON.stringify(window.PFPlatform)));
  const dataSave = () => p.evaluate(k => { try { return window.CrazyGames.SDK.data.getItem(k); } catch (e) { return 'ERR ' + (e.code || e.message); } }, KEY);

  // 1. a new guest: the board does not wait for the SDK; init, one gameplayStart, the Data module takes the save
  await p.goto(U + '&reset&seed=11'); await p.waitForFunction(() => document.querySelectorAll('#grid .cell').length === 63); await up();
  await p.locator('#grid .cell.gen').first().click(); await p.waitForTimeout(2600);
  let i = await info();
  assert.equal(i.environment, 'local'); assert.equal(i.starts, 1, 'gameplayStart once'); assert.equal(i.data, 'ok'); assert.deepEqual(i.dataErrors, []);
  const saved = await dataSave(); assert.ok(saved && JSON.parse(saved).stats.taps >= 1, 'the Data module holds the save');
  ok(`real SDK ${await p.evaluate(() => window.CrazyGames.SDK.version || '')}: init ${i.initMs} ms, gameplayStart once, Data module save`);

  // 2. reload: the same factory comes back
  const taps = await p.evaluate(() => __pf5.state.stats.taps);
  await p.goto(U); await up(); await p.waitForTimeout(1500);
  assert.equal(await p.evaluate(() => __pf5.state.stats.taps), taps); ok('reload keeps progress');

  // 3. the browser copy is gone but the Data module has it, with only a little progress (same level): restored
  await p.evaluate(() => { __pf5.set({ stats: { ...__pf5.state.stats, merges: 3, taps: 7 } }); });
  await p.waitForTimeout(2600); assert.equal(JSON.parse(await dataSave()).stats.taps, 7);
  await p.evaluate(k => localStorage.removeItem(k), KEY);
  await p.goto(U); await up(); await p.waitForTimeout(2000);
  assert.equal(await p.evaluate(() => __pf5.state.stats.taps), 7, 'the Data module save wins over a fresh board');
  assert.equal(JSON.parse(await dataSave()).stats.taps, 7, 'and was not overwritten by the fresh board');
  ok('browser copy lost: the Data module save is restored, not overwritten');

  // 4. Start over: the new factory stays new after a reload (the old save in the Data module is not brought back)
  await p.locator('#restart').click(); await p.locator('.choice.confirm button[data-k="yes"]').click();
  await p.waitForFunction(() => window.__pf5 && __pf5.state.stats.taps === 0, null, { timeout: 15000 }); await up(); await p.waitForTimeout(2600);
  await p.goto(U); await up(); await p.waitForTimeout(2000);
  assert.equal(await p.evaluate(() => __pf5.state.stats.taps), 0, 'Start over is kept');
  ok('Start over is not undone by the Data module');

  // 5. tab hidden and back: gameplayStop then gameplayStart
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(400); i = await info();
  assert.ok(i.stops >= 1 && i.starts === i.stops + 1, `stop/start balanced: ${i.starts}/${i.stops}`); ok('pause and resume with the tab');
  await ctx.close();

  // 6. muteAudio from the site (locally forced with ?muteAudio=true)
  const c2 = await b.newContext(devices['iPhone 13']); const q = await c2.newPage();
  await q.goto(U + '&muteAudio=true'); await q.waitForFunction(() => window.PFPlatform?.ready, null, { timeout: 30000 }); await q.waitForTimeout(500);
  assert.equal(await q.evaluate(() => window.PFPlatform.muted), true); await c2.close(); ok('muteAudio respected');

  assert.deepEqual(problems, [], 'no page errors or SDK warnings');
  await b.close(); console.log(`pf22 real SDK: ${n} checks passed`);
})().catch(e => { console.error(e); process.exit(1); });
