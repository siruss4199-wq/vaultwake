// v0.14 opening check in the real UI (iPhone 13 viewport, touch taps, real animations).
// Two scripted personas, NOT human players:
//   follower: does what the hint line points at, about one action every 0.9 s
//   wanderer: taps around: random producers and parts, merges any pair it sees,
//             taps trucks and the pin at random, follows the hint only 1 time in 4
// Reports wall-clock seconds to the frame, the Toy Workshop, the first toy and the first robot.
// PF_BASE=http://127.0.0.1:8080 NODE_PATH=... node tools/pf5-opening-ui.cjs [seconds]
const { chromium, devices } = require('playwright');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080';
const LIMIT = +(process.argv[2] || 240);

async function run(browser, persona, seed) {
  const ctx = await browser.newContext(devices['iPhone 13']); const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(`${BASE}/v5/index.html?debug&reset&seed=${seed}`); await p.waitForSelector('.cell .pc');
  const t0 = Date.now(), sec = () => +((Date.now() - t0) / 1000).toFixed(1), marks = {}; let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const tap = async i => { try { await p.locator(`.cell[data-i="${i}"]`).tap({ timeout: 1500 }); } catch {} };
  let actions = 0, sales = 0;
  while (sec() < LIMIT && !marks.robot) {
    // a player closes whatever card is open
    await p.evaluate(() => document.querySelectorAll('.disc, .bookSheet, .bpSheet, .robotCard').forEach(d => d.dispatchEvent(new Event('pointerdown'))));
    const st = await p.evaluate(() => { const s = __pf5.state, C = __pf5.C; const pairs = []; for (let i = 0; i < 63; i++) for (let j = i + 1; j < 63; j++) if (C.canMerge(s.cells[i], s.cells[j])) pairs.push([i, j]);
      return { a: C.nextAction(s), framed: s.framed || s.built.length > 0, built: s.built.length, toys: s.stats.toys, robots: s.robots.length, delivered: s.stats.delivered, pairs, cells: s.cells.map(x => x?.k || null), slots: s.orders.map(o => o.slot) }; });
    if (st.framed && !marks.frame) marks.frame = sec();
    if (st.built && !marks.workshop) marks.workshop = sec();
    if (st.toys && !marks.toy) marks.toy = sec();
    if (st.robots) { marks.robot = sec(); break; }
    sales = st.delivered;
    let a = st.a;
    if (persona === 'wanderer' && rnd() > 0.25) {
      const k = rnd(), filled = st.cells.map((x, i) => (x ? i : -1)).filter(i => i >= 0);
      if (k < 0.3) a = { k: 'make', at: filled[Math.floor(rnd() * filled.length)] };                 // taps something
      else if (k < 0.6 && st.pairs.length) a = { k: 'merge', pair: st.pairs[Math.floor(rnd() * st.pairs.length)] }; // any merge, wanted or not
      else if (k < 0.75) a = { k: 'sell', slot: st.slots[Math.floor(rnd() * st.slots.length)] };     // pokes a truck
      else if (k < 0.85) a = { k: 'build' };                                                          // pokes the pin
      else a = { k: 'make', at: filled[Math.floor(rnd() * filled.length)] };
    }
    if (!a) { await p.waitForTimeout(500); continue; }
    actions++;
    if (a.k === 'build') { try { await p.locator('.site').tap({ timeout: 1500, force: true }); } catch {} }
    else if (a.k === 'sell') { try { await p.locator(`.bubble[data-slot="${a.slot}"]`).tap({ timeout: 1500, force: true }); } catch {} }
    else if (a.pair) { await tap(a.pair[0]); await tap(a.pair[1]); }
    else if (a.from !== undefined) { await tap(a.from); await tap(a.at); }
    else if (a.at !== undefined) await tap(a.at);
    await p.waitForTimeout(persona === 'wanderer' ? 700 : 600);
  }
  await ctx.close();
  return { persona, seed, ...marks, actions, sales, errors: errors.length ? errors.slice(0, 2) : 0 };
}
(async () => {
  const browser = await chromium.launch(); const rows = [];
  try { for (const [persona, seed] of [['follower', 7], ['follower', 21], ['wanderer', 3], ['wanderer', 11], ['wanderer', 29]]) rows.push(await run(browser, persona, seed)); }
  finally { await browser.close(); }
  console.table(rows);
})();
