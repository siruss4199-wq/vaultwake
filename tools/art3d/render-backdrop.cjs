// Usage: node tools/art3d/render-backdrop.cjs  (static server on :8090 at the repo root, three in node_modules)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); p.on('pageerror', e => { console.error('PAGE', e.message); process.exitCode = 1; });
  await p.goto((process.env.ART_BASE || 'http://127.0.0.1:8090') + '/tools/art3d/backdrop.html'); await p.waitForFunction(() => window.ready, null, { timeout: 30000 });
  const d = await p.evaluate(() => window.render()); fs.mkdirSync('tools/art3d/out', { recursive: true });
  fs.writeFileSync('tools/art3d/out/world-bench.png', Buffer.from(d.split(',')[1], 'base64')); console.log('ok'); await b.close();
})();
