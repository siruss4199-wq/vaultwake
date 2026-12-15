// Screenshots of one build at the six fixed comparison states (tools/states/*.json, made by
// make-states.mjs). node tools/pf-states.cjs <pageUrl> <outDir> [device] [prefix]
// device: iphone (iPhone 13, DSF 2) | small (320x568) | desktop (1280x800)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const [,, url, out, dev = 'iphone', prefix = ''] = process.argv;
  fs.mkdirSync(out, { recursive: true });
  const ctxOpt = dev === 'small' ? { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : dev === 'desktop' ? { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } : { ...devices['iPhone 13'], deviceScaleFactor: 2 };
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const dir = path.join(__dirname, 'states');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json') && (!process.env.PF_ONLY || f.startsWith(process.env.PF_ONLY))).sort()) {
    const save = fs.readFileSync(path.join(dir, f), 'utf8');
    const ctx = await b.newContext(ctxOpt);
    await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('pocket-foundry-v9', s); localStorage.setItem('pf6-prefs', JSON.stringify({ sound: 'off' })); sessionStorage.setItem('seeded', 1); } }, save);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(url); if (process.env.PF_CSS) await p.addStyleTag({ content: process.env.PF_CSS }); await p.waitForTimeout(3500);
    await p.screenshot({ path: path.join(out, prefix + f.replace('.json', '.png')) });
    if (errs.length) console.log(f, errs.join(' | '));
    await ctx.close();
  }
  await b.close(); console.log('done', out);
})();
