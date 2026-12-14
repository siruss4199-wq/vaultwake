// v0.18 on-screen guidance audit (a script, not a person).
//
// Loads saves from a whole-game run (tools/pf18-audit.mjs ... states.json) into the real
// game on a phone screen, waits like a player would (5 s), then records what the screen
// asks for: the guide card (its kind and text), its targets, the pointing hand, the
// cells ringed for a hint, the goal chip, any toast, and how much of the screen the card
// covers. It flags:
//   twoAsks   - more than one thing asks for the player's attention (card + a hint elsewhere)
//   handOff   - the hand points somewhere the card does not
//   covers    - the card sits over its own target
//   readyIgnored - the building can be finished but the card asks for something else
// Usage: PF_BASE=... NODE_PATH=... node tools/pf18-ui-audit.cjs states.json shotDir [every=3]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080';
const [, , FILE, OUT, EVERY = '3'] = process.argv;
const all = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const pick = all.filter((x, i) => i % +EVERY === 0);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  const url = `${BASE}/v5/index.html?debug&nointro`;
  await p.goto(url + '&reset'); await p.waitForSelector('.cell .pc');
  const rows = [];
  for (const [n, x] of pick.entries()) {
    const st = x.state; st.tut.intro = 1; st.clock = Date.now();
    await p.evaluate(s => { localStorage.setItem(__pf5.C.SAVE_KEY, JSON.stringify(s)); Storage.prototype.setItem = () => {}; /* the leaving page must not save over it */ }, st);
    await p.goto(url); await p.waitForSelector('.cell .pc');
    // dismiss whatever greets a returning player (away card, stage card), like a player would
    for (let k = 0; k < 4; k++) { await p.waitForTimeout(700); const d = await p.$('.disc'); if (!d) break; await d.dispatchEvent('pointerdown').catch(() => {}); }
    await p.waitForTimeout(5200);
    const m = await p.evaluate(() => {
      const R = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
      const app = R(document.querySelector('#app'));
      const coach = document.querySelector('.coach.show:not(.away)');
      const hand = document.querySelector('.hand');
      const tg = [...document.querySelectorAll('.tsrc, .tdst')].map(R);
      const hints = [...document.querySelectorAll('.cell.hint')].map(R);
      const inside = (pt, r) => pt.x >= r.x - 6 && pt.x <= r.x + r.w + 6 && pt.y >= r.y - 6 && pt.y <= r.y + r.h + 6;
      const hr = hand && hand.getBoundingClientRect();
      const hpt = hr && { x: hr.x + 10, y: hr.y };
      const cr = coach && R(coach);
      const over = (a, c) => a.x < c.x + c.w && a.x + a.w > c.x && a.y < c.y + c.h && a.y + a.h > c.y;
      return {
        card: coach ? { mode: [...coach.classList].find(c => c.startsWith('m-')), text: coach.querySelector('.txt b')?.textContent || '', head: coach.querySelector('.thead small, .txt small')?.textContent || '', area: +((cr.w * cr.h) / (app.w * app.h) * 100).toFixed(1), h: Math.round(cr.h) } : null,
        targets: tg.length, hints: hints.length, hand: !!hand,
        handOff: !!(hand && !coach && tg.length && !tg.some(r => inside(hpt, r))),
        twoAsks: !!(coach && hints.length && !hints.every(h => tg.some(t => Math.abs(t.x - h.x) < 2 && Math.abs(t.y - h.y) < 2))),
        covers: !!(cr && tg.some(t => over(t, cr))),
        goal: document.querySelector('#goal:not([hidden]) b')?.textContent || '',
        toast: document.querySelector('.toast')?.textContent || ''
      };
    });
    const ready = await p.evaluate(() => __pf5.C.siteReady(__pf5.state));
    const flags = [m.twoAsks && 'twoAsks', m.handOff && 'handOff', m.covers && 'covers', ready && m.card && !/pin|Finish|deliver/i.test(m.card.text) && m.card.mode !== 'm-ok' && 'readyIgnored'].filter(Boolean);
    const shot = `ui-${String(n).padStart(2, '0')}-s${x.seed}-${x.t}m.png`;
    if (OUT) await p.screenshot({ path: path.join(OUT, shot) });
    rows.push({ n, seed: x.seed, t: x.t, built: x.built, launches: x.launches, ready, ...m, flags, shot });
    console.error(n, x.seed, x.t + 'm', 'b' + x.built, m.card ? `${m.card.mode} "${m.card.text}" ${m.card.area}%` : '(no card)', m.hand ? 'hand' : '', m.hints ? 'hints' + m.hints : '', flags.join(','));
  }
  const sum = rows.reduce((o, r) => { for (const f of r.flags) o[f] = (o[f] || 0) + 1; return o; }, {});
  console.log(JSON.stringify({ states: rows.length, flags: sum, errors, cardArea: rows.filter(r => r.card).map(r => r.card.area), rows }, null, 1));
  await b.close();
})();
