// Entry-experience audit (v0.22): how fast a cold visitor gets a playable board, and what happens
// when things go wrong. Every run is a fresh browser context (no cache, no save).
//   node tools/pf-entry.cjs <url> [out.json] [runs=3]
// Profiles: desktop (no throttle), 4g (mid phone: 40 ms RTT, 9 Mbit/s, CPU x4), slow4g (low-end phone:
// 150 ms RTT, 1.6 Mbit/s, CPU x6). Fault cases: storage throws, an asset 404s, the game module fails,
// iframe embeds at CrazyGames sizes, background/resume.
// "ready" = 63 board cells in the DOM and every board picture decoded (what a player can actually see).
const { chromium, devices } = require('playwright');
const fs = require('fs');
const url = process.argv[2] || 'http://127.0.0.1:8080/v5/index.html';
const out = process.argv[3];
const RUNS = +(process.argv[4] || 3);
const PROFILES = {
  desktop: { dev: { viewport: { width: 1280, height: 720 } }, net: null, cpu: 1 },
  '4g': { dev: devices['iPhone 13'], net: { latency: 40, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 }, cpu: 4 },
  slow4g: { dev: devices['iPhone 13'], net: { latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }, cpu: 6 }
};
// runs in the page before any game code: notes when the board can be seen and every slow input
const PROBE = () => {
  const m = (window.__probe = { errors: [], events: [] });
  addEventListener('error', e => m.errors.push(String(e.message || e.target?.src || e.target?.href || 'error')), true);
  addEventListener('unhandledrejection', e => m.errors.push('rejection: ' + String(e.reason?.message || e.reason)));
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) m.events.push({ name: e.name, dur: Math.round(e.duration), start: Math.round(e.startTime), delay: Math.round(e.processingStart - e.startTime) }); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); } catch { }
  const look = () => {
    const cells = document.querySelectorAll('#grid .cell');
    if (!m.dom && cells.length >= 63) m.dom = Math.round(performance.now());
    if (m.dom && !m.ready) {
      const imgs = [...document.querySelectorAll('#grid img')].filter(i => i.getAttribute('src'));
      if (imgs.length && imgs.every(i => i.complete && i.naturalWidth > 0)) m.ready = Math.round(performance.now());
    }
    if (!m.ready) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
async function open(browser, prof, opts = {}) {
  const ctx = await browser.newContext({ ...prof.dev, ...(opts.ctx || {}) });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (prof.net) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...prof.net });
  if (prof.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: prof.cpu });
  const net = { bytes: 0, reqs: 0, list: [] };
  cdp.on('Network.loadingFinished', e => { net.bytes += e.encodedDataLength; net.reqs++; });
  cdp.on('Network.responseReceived', e => net.list.push(e.response.url.replace(/^.*\//, '').slice(0, 40)));
  await page.addInitScript(PROBE);
  if (opts.init) await page.addInitScript(opts.init);
  if (opts.route) await page.route(opts.route.match, opts.route.fn);
  return { ctx, page, cdp, net };
}
const probe = page => page.evaluate(() => ({ ...window.__probe, fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0), marks: performance.getEntriesByType('mark').filter(m => m.name.startsWith('pf:')).map(m => [m.name, Math.round(m.startTime)]) }));
async function waitReady(page, ms) { try { await page.waitForFunction(() => window.__probe?.ready, null, { timeout: ms, polling: 100 }); return true; } catch { return false; } }
// what a player would see: is there any text or board at all, and is there a way out
const screenState = page => page.evaluate(() => ({ cells: document.querySelectorAll('#grid .cell').length, text: document.body.innerText.trim().slice(0, 160).replace(/\s+/g, ' '), retry: !!document.querySelector('#boot.fail button, #boot.slow button') }));

async function cold(browser, name, prof) {
  const { ctx, page, net } = await open(browser, prof);
  const t = Date.now();
  await page.goto(url, { waitUntil: 'commit' });
  const ok = await waitReady(page, 60000);
  const p = await probe(page); const bytesAtReady = net.bytes, reqsAtReady = net.reqs;
  // first input: tap a producer, the way a new player does
  let tapMs = null;
  if (ok) {
    await page.waitForTimeout(400);
    const gen = page.locator('#grid .cell.gen').first();
    const before = await page.evaluate(() => document.querySelectorAll('#grid .cell.item').length);
    const t0 = Date.now(); await gen.click({ timeout: 5000 }).catch(() => { });
    try { await page.waitForFunction(n => document.querySelectorAll('#grid .cell.item').length > n, before, { timeout: 5000, polling: 'raf' }); tapMs = Date.now() - t0; } catch { tapMs = -1; }
    await page.waitForTimeout(600);
  }
  const q = await probe(page);
  await page.waitForTimeout(1500); // late requests (audio, street art) for the total
  await ctx.close();
  return { name, ok, wall: Date.now() - t, fcp: p.fcp, dom: p.dom, ready: p.ready, kbAtReady: Math.round(bytesAtReady / 1024), reqsAtReady, kbTotal: Math.round(net.bytes / 1024), reqsTotal: net.reqs, tapToItemMs: tapMs, slowInputs: q.events.filter(e => e.dur >= 100).length, worstInputMs: Math.max(0, ...q.events.map(e => e.dur)), errors: q.errors, marks: q.marks };
}
const med = a => { const s = [...a].filter(x => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

async function faults(browser) {
  const prof = PROFILES.desktop, res = {};
  // 1. storage that throws (Safari with blocked cookies, some sandboxed iframes)
  { const { ctx, page } = await open(browser, prof, { init: () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); } });
    await page.goto(url); const ok = await waitReady(page, 15000); const s = await screenState(page); const p = await probe(page); res.storageThrows = { ok, ...s, errors: p.errors.slice(0, 3) }; await ctx.close(); }
  // 2. storage full (writes throw, reads work)
  { const { ctx, page } = await open(browser, prof, { init: () => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; } });
    await page.goto(url); const ok = await waitReady(page, 15000); let tap = false;
    if (ok) { const n = await page.evaluate(() => document.querySelectorAll('#grid .cell.item').length); await page.locator('#grid .cell.gen').first().click().catch(() => { }); await page.waitForTimeout(800); tap = (await page.evaluate(() => document.querySelectorAll('#grid .cell.item').length)) > n; }
    const p = await probe(page); res.storageFull = { ok, tapWorks: tap, errors: p.errors.slice(0, 3) }; await ctx.close(); }
  // 3. a board picture fails to load
  { const { ctx, page } = await open(browser, prof, { route: { match: /gear1\.webp/, fn: r => r.abort() } });
    await page.goto(url); await page.waitForTimeout(4000); const s = await screenState(page); res.artMissing = { ...s }; await ctx.close(); }
  // 4. the game module fails (a CDN hiccup, an old browser): never a blank screen
  { const { ctx, page } = await open(browser, prof, { route: { match: /(core\.mjs|game\.js)/, fn: r => r.abort() } });
    await page.goto(url); await page.waitForTimeout(9000); const s = await screenState(page); res.moduleFails = { ...s }; await page.screenshot({ path: (out || '/tmp/pf-entry').replace(/\.json$/, '') + '-modulefail.png' }); await ctx.close(); }
  // 5. background and resume: the clock must not run away, the board must still answer
  { const { ctx, page } = await open(browser, prof); await page.goto(url); await waitReady(page, 15000);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
    const n = await page.evaluate(() => document.querySelectorAll('#grid .cell.item').length); await page.locator('#grid .cell.gen').first().click().catch(() => { }); await page.waitForTimeout(800);
    const p = await probe(page); res.resume = { tapWorks: (await page.evaluate(() => document.querySelectorAll('#grid .cell.item').length)) > n, errors: p.errors.slice(0, 3) }; await ctx.close(); }
  // 6. embedded in an iframe at CrazyGames sizes (desktop 907x510, mobile 800x450 landscape, a portrait phone frame)
  res.iframe = {};
  for (const [w, h] of [[907, 510], [800, 450], [1216, 684], [360, 640]]) {
    const ctx = await browser.newContext({ viewport: { width: w + 40, height: h + 40 } }); const page = await ctx.newPage();
    await page.setContent(`<body style="margin:20px;background:#222"><iframe id=f src="${url}" style="width:${w}px;height:${h}px;border:0" allow="autoplay"></iframe></body>`);
    const fr = await (await page.waitForSelector('#f')).contentFrame();
    let ok = false; try { await fr.waitForFunction(() => document.querySelectorAll('#grid .cell').length >= 63, null, { timeout: 15000 }); ok = true; } catch { }
    await page.waitForTimeout(800);
    const m = ok ? await fr.evaluate(() => { const c = document.querySelector('#grid .cell').getBoundingClientRect(), g = document.getElementById('grid').getBoundingClientRect(), app = document.getElementById('app').getBoundingClientRect(); return { cell: Math.round(c.width), gridBottom: Math.round(g.bottom), appH: Math.round(app.height), appW: Math.round(app.width), fits: g.bottom <= innerHeight + 1 && g.top >= 0, userSelect: getComputedStyle(document.body).userSelect || getComputedStyle(document.body).webkitUserSelect }; }) : null;
    let tap = false;
    if (ok) { const n = await fr.evaluate(() => document.querySelectorAll('#grid .cell.item').length); await fr.locator('#grid .cell.gen').first().click().catch(() => { }); await page.waitForTimeout(800); tap = (await fr.evaluate(() => document.querySelectorAll('#grid .cell.item').length)) > n; }
    if (out) await page.screenshot({ path: out.replace(/\.json$/, '') + `-iframe-${w}x${h}.png` });
    res.iframe[`${w}x${h}`] = { ok, tapWorks: tap, ...m }; await ctx.close();
  }
  return res;
}

(async () => {
  const browser = await chromium.launch();
  const report = { url, at: new Date().toISOString(), profiles: {} };
  const only = process.env.PF_PROFILES ? process.env.PF_PROFILES.split(',') : Object.keys(PROFILES);
  for (const name of only) {
    const runs = [];
    for (let k = 0; k < RUNS; k++) runs.push(await cold(browser, name, PROFILES[name]));
    const keys = ['fcp', 'dom', 'ready', 'kbAtReady', 'reqsAtReady', 'kbTotal', 'reqsTotal', 'tapToItemMs', 'worstInputMs'];
    report.profiles[name] = { median: Object.fromEntries(keys.map(k => [k, med(runs.map(r => r[k]))])), runs };
    console.log(name, JSON.stringify(report.profiles[name].median), runs.some(r => r.errors.length) ? 'ERRORS ' + JSON.stringify(runs.flatMap(r => r.errors).slice(0, 3)) : '');
  }
  if (!process.env.PF_NOFAULTS) { report.faults = await faults(browser); console.log(JSON.stringify(report.faults, null, 1)); }
  if (out) fs.writeFileSync(out, JSON.stringify(report, null, 1));
  await browser.close();
})();
