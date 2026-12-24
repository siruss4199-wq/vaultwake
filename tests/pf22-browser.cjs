// v0.22 launch regressions in a real browser, against the built web and CrazyGames packages.
//   node scripts/build-web.mjs site && node scripts/build-web.mjs dist/crazygames --cg
//   (serve the repo root on PF_BASE, default http://127.0.0.1:8080)  node tests/pf22-browser.cjs
// Each check is a problem Vaultwake had on CrazyGames, or one the v0.21 entry audit found.
const { chromium, devices } = require('playwright');
const assert = require('assert/strict');
const fs = require('fs'), path = require('path');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080';
const WEB = process.env.PF_WEB || '/site/index.html', CG = process.env.PF_CG || '/dist/crazygames/index.html';
const root = path.resolve(__dirname, '..');
const cells = p => p.evaluate(() => document.querySelectorAll('#grid .cell').length);
// a stand-in for sdk.crazygames.com/crazygames-sdk-v3.js: the same shape, every call recorded
const FAKE_SDK = `(function(){var up=false,calls=window.__sdkCalls=[],data={},L=[];var game={gameplayStart:function(){calls.push('start')},gameplayStop:function(){calls.push('stop')},happytime:function(){calls.push('happy')},loadingStart:function(){calls.push('loadingStart')},loadingStop:function(){calls.push('loadingStop')},settings:{muteAudio:/muteAudio/.test(location.search)},addSettingsChangeListener:function(f){L.push(f)}};
window.CrazyGames={SDK:{init:function(){return new Promise(function(r){setTimeout(function(){up=true;r()},+(new URLSearchParams(location.search).get('sdkMs')||1500))})},get environment(){return up?'crazygames':'uninitialized'},get game(){if(!up)throw {code:'sdkNotInitialized'};return game},get data(){if(!up)throw {code:'sdkNotInitialized'};return {getItem:function(k){return k in data?data[k]:(window.__sdkSeed&&window.__sdkSeed[k])||null},setItem:function(k,v){calls.push('set');data[k]=v}}}}};})();`;

(async () => {
  const b = await chromium.launch(); let n = 0; const ok = m => { n++; console.log('ok', n, m); };
  const fresh = async (dev = devices['iPhone 13'], init) => { const ctx = await b.newContext(dev); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); if (init) await p.addInitScript(init); return { ctx, p, errs }; };

  // 1. static package checks: relative paths, size, file count, no dev files (CrazyGames technical requirements)
  for (const dir of ['site', 'dist/crazygames']) {
    const html = fs.readFileSync(path.join(root, dir, 'index.html'), 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(u => !u.startsWith('https://sdk.crazygames.com/'));
    assert.ok(refs.every(u => !/^(\/|https?:)/.test(u)), `${dir}: relative paths only: ${refs.filter(u => /^(\/|https?:)/.test(u))}`);
    const files = []; const walk = d => fs.readdirSync(d).forEach(f => { const q = path.join(d, f); fs.statSync(q).isDirectory() ? walk(q) : files.push(q); }); walk(path.join(root, dir));
    const bytes = files.reduce((s, f) => s + fs.statSync(f).size, 0);
    assert.ok(files.length < 300 && bytes < 5e6, `${dir}: ${files.length} files, ${bytes} bytes`);
    assert.ok(!files.some(f => /\.(mjs|map|md|py|cjs)$|concepts/.test(f)), `${dir}: no dev files`);
  }
  assert.match(fs.readFileSync(path.join(root, 'dist/crazygames/index.html'), 'utf8'), /sdk\.crazygames\.com\/crazygames-sdk-v3\.js/);
  ok('packages: relative paths, small, no dev files; the CrazyGames build loads SDK v3');

  // 2. storage refused (Safari blocked cookies, sandboxed frames): v0.21 showed a blank screen
  { const { ctx, p, errs } = await fresh(undefined, () => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('insecure', 'SecurityError'); } }));
    await p.goto(BASE + WEB); await p.waitForFunction(() => document.querySelectorAll('#grid .cell').length === 63, null, { timeout: 15000 });
    await p.locator('#grid .cell.gen').first().click(); await p.waitForTimeout(700);
    assert.ok(await p.evaluate(() => document.querySelectorAll('#grid .cell.item').length) > 0); assert.deepEqual(errs, []);
    await ctx.close(); ok('storage refused: the game starts and plays'); }

  // 3. the game code fails to load: a message and Try again, never a blank or frozen screen
  { const { ctx, p } = await fresh(); await p.route(/game\.js/, r => r.abort());
    await p.goto(BASE + WEB); await p.waitForSelector('#boot.fail button', { state: 'visible', timeout: 5000 });
    assert.match(await p.locator('#boot').innerText(), /couldn.t start/i);
    await p.unroute(/game\.js/); await p.locator('#boot button').click();
    await p.waitForFunction(() => document.querySelectorAll('#grid .cell').length === 63, null, { timeout: 15000 });
    await ctx.close(); ok('code fails to load: Try again shows, and works'); }

  // 4. a slow network: the loading screen paints first, then the board; the loader goes
  { const { ctx, p } = await fresh(); const cdp = await ctx.newCDPSession(p);
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await p.goto(BASE + WEB, { waitUntil: 'commit' }); await p.waitForSelector('#boot', { state: 'visible', timeout: 3000 });
    await p.waitForFunction(() => document.querySelectorAll('#grid .cell').length === 63 && !document.getElementById('boot'), null, { timeout: 20000 });
    await ctx.close(); ok('slow network: loading screen, then the board, then the loader is gone'); }

  // 5. the CrazyGames lifecycle with a stand-in SDK that is slow to init (Vaultwake: late and double gameplayStart)
  { const { ctx, p, errs } = await fresh(); await p.route('https://sdk.crazygames.com/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE_SDK }));
    await p.goto(BASE + CG + '?sdkMs=2500');
    await p.waitForFunction(() => document.querySelectorAll('#grid .cell').length === 63, null, { timeout: 15000 });
    assert.deepEqual(await p.evaluate(() => window.__sdkCalls.slice()), [], 'the board does not wait for the SDK, and nothing calls it before init');
    await p.waitForFunction(() => window.__sdkCalls.includes('start'), null, { timeout: 8000 });
    await p.locator('#grid .cell.gen').first().click(); await p.waitForTimeout(2500);
    let calls = await p.evaluate(() => window.__sdkCalls.slice());
    assert.equal(calls.filter(c => c === 'start').length, 1, 'gameplayStart once: ' + calls);
    assert.ok(calls.includes('set'), 'progress saved to the Data module');
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForTimeout(300);
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForTimeout(300);
    calls = await p.evaluate(() => window.__sdkCalls.filter(c => c !== 'set'));
    assert.deepEqual(calls, ['start', 'stop', 'start'], 'pause and resume with the tab: ' + calls);
    assert.deepEqual(errs, []);
    await ctx.close(); ok('CrazyGames: board before SDK, gameplayStart once after init, Data module saves, stop/start with the tab'); }

  // 6. a save in the Data module (another device) is adopted when the SDK answers
  { const { ctx, p } = await fresh(); await p.route('https://sdk.crazygames.com/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE_SDK }));
    // make a real save on one page, then hand it to a fresh browser through the stand-in Data module
    await p.goto(BASE + WEB + '?debug&cx=0&reset&seed=5'); await p.waitForFunction(() => window.__pf5);
    const raw = await p.evaluate(() => { __pf5.set({ level: 4, xp: 3 }); return localStorage.getItem('pocket-foundry-v9'); });
    const ctx2 = await b.newContext(devices['iPhone 13']); const q = await ctx2.newPage();
    await q.route('https://sdk.crazygames.com/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE_SDK }));
    await q.addInitScript(s => { window.__sdkSeed = { 'pocket-foundry-v9': s }; }, raw);
    await q.goto(BASE + CG + '?debug&cx=0&sdkMs=800'); await q.waitForFunction(() => window.__pf5 && __pf5.state.level === 4, null, { timeout: 8000 });
    await ctx2.close(); await ctx.close(); ok('a Data module save from another device is restored'); }

  // 7. the site's mute wins over the game's sound setting
  { const { ctx, p } = await fresh(); await p.route('https://sdk.crazygames.com/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE_SDK }));
    await p.goto(BASE + CG + '?debug&muteAudio=1&sdkMs=200'); await p.waitForFunction(() => window.__pf5?.platform?.muted === true, null, { timeout: 8000 });
    await ctx.close(); ok('CrazyGames muteAudio is respected'); }

  // 8. CrazyGames desktop embeds: readable parts (v0.21: 24 px cells at 907 x 510, 17 px at 800 x 450)
  for (const [w, h, min] of [[907, 510, 40], [800, 450, 34], [1216, 684, 50], [390, 844, 38], [320, 568, 34]]) {
    const { ctx, p, errs } = await fresh({ viewport: { width: w, height: h } });
    await p.goto(BASE + WEB + '?reset'); await p.waitForFunction(() => document.querySelectorAll('#grid .cell').length === 63);
    await p.waitForTimeout(300);
    const m = await p.evaluate(() => { const c = document.querySelector('#grid .cell').getBoundingClientRect(), g = document.getElementById('grid').getBoundingClientRect(); return { cell: c.width, inside: g.top >= 0 && g.bottom <= innerHeight + 1 && g.right <= innerWidth + 1, sel: getComputedStyle(document.body).userSelect || getComputedStyle(document.body).webkitUserSelect }; });
    assert.ok(m.cell >= min && m.inside, `${w}x${h}: cell ${m.cell}px (min ${min}), board inside: ${m.inside}`); assert.equal(m.sel, 'none'); assert.deepEqual(errs, []);
    await ctx.close();
  }
  ok('every CrazyGames frame size: cells readable, board on screen, no text selection');

  // 9. the first minute has no blocking card: scripted play (core.nextAction) for 60 s on a phone.
  //    The first-robot card (earned, ~50 s in at a brisk pace, closes by itself in 3.4 s) is the one allowed.
  { const { ctx, p, errs } = await fresh(); await p.goto(BASE + WEB + '?debug&reset&seed=21');
    await p.waitForFunction(() => window.__pf5);
    await p.evaluate(() => { window.__blocks = []; new MutationObserver(() => { for (const d of document.querySelectorAll('.disc:not(.robotCard), .choice')) if (!d.__seen) { d.__seen = 1; window.__blocks.push(d.className); } }).observe(document.body, { childList: true, subtree: true }); });
    const t0 = Date.now(); let merges = 0;
    const center = async i => { const r = await p.locator(`.cell[data-i="${i}"]`).boundingBox(); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    while (Date.now() - t0 < 60000) {
      if (await p.$('.pickBot .pick')) { await p.click('.pickBot .pick'); await p.waitForTimeout(500); } // 1.1: the choice of the next robot is asked for, not in the way of a move
      const a = await p.evaluate(() => __pf5.C.nextAction(__pf5.state));
      if (a?.k === 'merge') { const [x, y] = [await center(a.pair[0]), await center(a.pair[1])]; if (x && y) { await p.mouse.move(x.x, x.y); await p.mouse.down(); await p.mouse.move(y.x, y.y, { steps: 8 }); await p.mouse.up(); merges++; } }
      else if (['bench', 'press', 'invest'].includes(a?.k)) { const [x, y] = [await center(a.from), await center(a.at)]; if (x && y) { await p.mouse.move(x.x, x.y); await p.mouse.down(); await p.mouse.move(y.x, y.y, { steps: 8 }); await p.mouse.up(); } }
      else if (['make', 'open', 'refill', 'rescue'].includes(a?.k)) { const c = await center(a.at); if (c) await p.mouse.click(c.x, c.y); }
      else if (a?.k === 'build') { const g = await p.locator('#goal .go').boundingBox().catch(() => null); if (g) await p.mouse.click(g.x + g.width / 2, g.y + g.height / 2); else await p.evaluate(() => __pf5.build()); }
      else if (a?.k === 'sell') { const r = await p.locator(`.bubble[data-slot="${a.slot}"]`).first().boundingBox().catch(() => null); if (r) await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); }
      await p.waitForTimeout(900);
    }
    const blocks = await p.evaluate(() => window.__blocks);
    assert.ok(merges >= 5, 'merges in the first minute: ' + merges);
    assert.deepEqual(blocks, [], 'blocking cards in the first minute: ' + blocks);
    const f = await p.evaluate(() => __pf5.funnel.record);
    assert.ok(f.t.ready != null && f.t.firstInput != null && f.t.firstMerge != null && f.t.firstBuild != null, 'funnel steps: ' + JSON.stringify(f.t));
    assert.ok(f.ms.includes(30), 'active 30 s reached: ' + f.act); assert.deepEqual(errs, []);
    await ctx.close(); ok(`first minute: ${merges} merges, no blocking card, funnel recorded ${Object.keys(f.t).join(', ')}`); }

  await b.close(); console.log(`pf22 browser: ${n} checks passed`);
})().catch(e => { console.error(e); process.exit(1); });
