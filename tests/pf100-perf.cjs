// Loading and frame time of the CrazyGames build. node tests/pf100-perf.cjs [late-state.json]
const { chromium } = require('playwright'), fs = require('fs'); const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080';
(async () => {
  const b = await chromium.launch();
  for (const [name, down, cpu] of [['cable, desktop CPU', 5e6, 1], ['fast 4G (9 Mbit/s), CPU 4x slower', 9e6 / 8, 4], ['slow 4G (1.6 Mbit/s), CPU 6x slower', 1.6e6 / 8, 6]]) {
    const p = await (await b.newContext({ viewport: { width: 907, height: 510 } })).newPage(), c = await p.context().newCDPSession(p); let bytes = 0, files = 0;
    await c.send('Network.enable'); c.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; files++; });
    await c.send('Network.emulateNetworkConditions', { offline: false, latency: down > 4e6 ? 10 : 80, downloadThroughput: down, uploadThroughput: down }); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    const t0 = Date.now(); await p.goto(`${BASE}/dist/crazygames/index.html?debug&nosdk`, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__pf5 && !document.getElementById('boot') && document.querySelector('.cell .pc'), null, { timeout: 90000 });
    console.log(`${name}: playable after ${((Date.now() - t0) / 1000).toFixed(1)} s, ${(bytes / 1024).toFixed(0)} KB in ${files} files`); await p.context().close();
  }
  if (process.argv[2]) for (const cpu of [1, 4]) {
    const p = await (await b.newContext({ viewport: { width: 907, height: 510 } })).newPage(), c = await p.context().newCDPSession(p);
    await p.addInitScript(s => localStorage.setItem('pocket-foundry-1', s), fs.readFileSync(process.argv[2], 'utf8')); await p.goto(`${BASE}/dist/crazygames/index.html?debug&nosdk`); await p.waitForTimeout(3000); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    const f = await p.evaluate(() => new Promise(r => { const d = []; let l = performance.now(), t0 = l; const go = t => { d.push(t - l); l = t; t - t0 > 8000 ? r(d.slice(2)) : requestAnimationFrame(go); }; requestAnimationFrame(go); })); f.sort((x, y) => x - y);
    const m = await p.evaluate(() => [Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576), document.querySelectorAll('*').length]);
    console.log(`full district, CPU ${cpu}x slower: frame median ${f[f.length >> 1].toFixed(1)} ms, 95th ${f[Math.floor(f.length * 0.95)].toFixed(1)} ms, worst ${f[f.length - 1].toFixed(0)} ms; JS heap ${m[0]} MB, ${m[1]} elements`); await p.context().close();
  }
  await b.close();
})();
