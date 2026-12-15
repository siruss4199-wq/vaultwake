// The task HUD in seven live situations, for comparing layouts at equal states.
// node tools/pf-hud.cjs <pageUrl (no query)> <outDir> [query e.g. hud=a] [device iphone|small]
const { chromium, devices } = require('playwright'); const fs = require('fs'), path = require('path');
const S = f => JSON.parse(fs.readFileSync(path.join(__dirname, 'states', f + '.json'), 'utf8'));
const on = s => { s.tut = { ...s.tut, off: false }; return s; };
const put = (s, xs) => { for (const x of xs) { const k = s.cells.findIndex((y, i) => !y && i > 6); s.cells[k] = { k: 'item', ...x }; } return s; };
const SC = [
  ['1-tutorial', null, null],
  ['2-deliver', () => put(on(S('3-workshop')), [{ c: 'gear', t: 3 }]), null],
  ['3-finish', () => put(on(S('3-workshop')), [{ c: 'toy', t: 3 }, { c: 'gear', t: 3 }, { c: 'crate', t: 3 }]), null],
  ['4-robot', () => on(S('4-machines')), "__pf5.startTask('bench:' + __pf5.state.bp)"],
  ['5-truck', () => on(S('4-machines')), "__pf5.startTask('order:' + __pf5.state.orders[0].id)"],
  ['6-recipe', () => on(S('4-machines')), "__pf5.startTask('order:' + __pf5.state.orders[0].id); setTimeout(() => document.querySelector('.coach .chainBtn')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), 900)"],
  ['7-quiet', () => S('5-midgame'), null]
];
(async () => {
  const [,, url, out, q = '', dev = 'iphone'] = process.argv; fs.mkdirSync(out, { recursive: true });
  const opt = dev === 'small' ? { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { ...devices['iPhone 13'], deviceScaleFactor: 2 };
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [name, make, js] of SC) {
    const ctx = await b.newContext(opt);
    const save = make ? JSON.stringify(make()) : null;
    await ctx.addInitScript(s => { if (sessionStorage.getItem('seeded')) return; localStorage.clear(); if (s) localStorage.setItem('pocket-foundry-v9', s); localStorage.setItem('pf6-prefs', '{"sound":"off"}'); sessionStorage.setItem('seeded', 1); }, save);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`${url}?debug&${save ? '' : 'reset&seed=7&'}${q}`); await p.waitForTimeout(3000);
    if (js) { await p.evaluate(js); await p.waitForTimeout(2200); }
    await p.screenshot({ path: path.join(out, name + '.png') }); if (errs.length) console.log(name, errs.join(' | ')); await ctx.close();
  }
  await b.close();
})();
