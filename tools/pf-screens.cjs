// Screenshots of the overlays (factory, collection, help, task) on a fixed save.
// node tools/pf-screens.cjs <pageUrl(with ?debug)> <outDir> [state]
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const [,, url, out, st = '4-machines'] = process.argv; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const save = fs.readFileSync(path.join(__dirname, 'states', st + '.json'), 'utf8');
  for (const [name, js] of [['factory', "document.getElementById('factory').click()"], ['book', '__pf5.book()'], ['help', '__pf5.help()'], ['task', '__pf5.openTask()']]) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
    await ctx.addInitScript(s => { localStorage.clear(); localStorage.setItem('pocket-foundry-v9', s); localStorage.setItem('pf6-prefs', '{"sound":"off"}'); }, save);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(url); await p.waitForTimeout(2500); try { await p.evaluate(js); } catch (e) { errs.push(String(e)); }
    await p.waitForTimeout(1200); await p.screenshot({ path: path.join(out, name + '.png') }); if (errs.length) console.log(name, errs.join(' | ')); await ctx.close();
  }
  await b.close();
})();
