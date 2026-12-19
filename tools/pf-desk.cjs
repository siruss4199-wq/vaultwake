// v0.23: one build at fixed game states x landscape frame sizes, for comparing desktop layouts.
// node tools/pf-desk.cjs <pageUrl> <outDir> [query e.g. dl=b] ; env PF_SIZES="907x510,..." PF_ONLY=1-,3-
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const STATES = { '1-opening': 'beginning', '3-workshop': 'construction', '4-machines': 'robots', '6-late': 'late' };
(async () => {
  const [,, url, out, q = ''] = process.argv; fs.mkdirSync(out, { recursive: true });
  const sizes = (process.env.PF_SIZES || '800x450,907x510,1280x720,1920x1080').split(',').map(s => s.split('x').map(Number));
  const only = process.env.PF_ONLY ? process.env.PF_ONLY.split(',') : null;
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const report = [];
  for (const f of Object.keys(STATES)) {
    if (only && !only.some(o => f.startsWith(o))) continue;
    const save = fs.readFileSync(path.join(__dirname, 'states', f + '.json'), 'utf8');
    for (const [w, h] of sizes) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.PF_DSF || 1) });
      await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('pocket-foundry-v9', s); localStorage.setItem('pf6-prefs', JSON.stringify({ sound: 'off' })); sessionStorage.setItem('seeded', 1); } }, save);
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(url + '?debug' + (q ? '&' + q : '')); await p.waitForTimeout(3200);
      const m = await p.evaluate(() => {
        const r = e => { const x = document.querySelector(e)?.getBoundingClientRect(); return x && x.width ? { x: Math.round(x.x), y: Math.round(x.y), w: Math.round(x.width), h: Math.round(x.height) } : null; };
        const cell = r('#grid .cell'), vw = innerWidth, vh = innerHeight, board = r('#grid'), world = r('#world');
        return { cell: cell?.w, board, world, boardShare: board ? +(board.w * board.h / (vw * vh)).toFixed(2) : 0, worldShare: world ? +(Math.min(world.w, vw) * Math.min(world.h, vh) / (vw * vh)).toFixed(2) : 0, overflowX: document.documentElement.scrollWidth > vw + 1, overflowY: document.documentElement.scrollHeight > vh + 1 };
      });
      const name = `${f}_${w}x${h}.png`; await p.screenshot({ path: path.join(out, name) });
      report.push({ state: f, size: `${w}x${h}`, ...m, errors: errs }); await ctx.close();
    }
  }
  fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify(report, null, 1));
  for (const r of report) console.log(r.state, r.size, 'cell', r.cell, 'board', r.boardShare, 'world', r.worldShare, r.overflowX || r.overflowY ? 'OVERFLOW' : '', r.errors.join('|'));
  await b.close();
})();
