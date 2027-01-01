// Usage: node tools/art3d/render.cjs [filter]  (needs a static server on :8090 at the repo root
// and `npm i --no-save three@0.170.0`). Writes raw PNGs to tools/art3d/out/.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.ART_BASE || 'http://127.0.0.1:8090';
const OUT = 'tools/art3d/out'; fs.mkdirSync(OUT, { recursive: true });
const filter = process.argv[2] ? new RegExp(process.argv[2]) : null;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  p.on('pageerror', e => { console.error('PAGE', e.message); process.exitCode = 1; });
  await p.goto(`${BASE}/tools/art3d/render.html`); await p.waitForFunction(() => window.ready, null, { timeout: 30000 });
  const L = await p.evaluate(() => jobs.list());
  const jobs = [];
  for (const [c, n] of Object.entries(L.chains)) for (let t = 0; t < n; t++) jobs.push([`${c}${t + 1}`, `jobs.item('${c}',${t})`]);
  for (const g of L.gens) jobs.push([`gen-${g}`, `jobs.gen('${g}')`]);
  for (const m of L.machs) jobs.push([`mach-${m}`, `jobs.mach('${m}')`]);
  for (const r of L.bots || []) jobs.push([`bot-${r}`, `jobs.bot('${r}')`]);
  for (const w of L.world) jobs.push([`world-${w}`, `jobs.world('${w}')`]);
  for (let t = 0; t < 7; t++) jobs.push([`etoy${t + 1}`, `jobs.etoy(${t})`]); jobs.push(['strap', 'jobs.strap()']);
  for (const [name, code] of jobs) {
    if (filter && !filter.test(name)) continue;
    const t0 = Date.now();
    const d = await p.evaluate(code);
    fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from(d.split(',')[1], 'base64'));
    console.log(name, Date.now() - t0, 'ms');
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
