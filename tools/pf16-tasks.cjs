// v0.16 task-completion check (a script, not a person).
//
// A scripted "player" on an iPhone 13 screen that decides only from what is visible:
// the task sheet (opened by tapping the top bar, a truck ticket or the Workbench: each
// part's name, its status, its chain of pictures with the ×n counts and the GOAL tag,
// the Toy Press recipe), the part pictures on the board, the build pin, the trucks and
// the Workbench. It never reads the game state to decide (only to log milestones).
//
//   guided : does what the task card highlights during the tutorial's first three tasks
//            (first building, first robot, first truck), then plays on from the sheet
//   read   : skips the tutorial at the intro (no cards, no highlights); reads the sheet and plans itself
//
// Usage: PF_BASE=http://127.0.0.1:8080 NODE_PATH=... node tools/pf16-tasks.cjs <guided|read> <seed> <maxMoves> [shotDir]
const { chromium, devices } = require('playwright');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080';
const MODE = process.argv[2] || 'read', SEED = +process.argv[3] || 21, MAX = +process.argv[4] || 400, SHOTS = process.argv[5] || null;
const parse = k => { const m = /^(gear|crate|toy|power)(\d)$/.exec(k || ''); return m ? { c: m[1], t: +m[2] } : null; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(`${BASE}/v5/index.html?debug&reset&seed=${SEED}`); await p.waitForSelector('.disc.intro');
  // read mode skips the tutorial at the intro: only the task sheet and the board are left to go by
  if (MODE === 'read') await p.locator('.disc.intro .skipTut').dispatchEvent('pointerdown'); else await p.locator('.disc.intro').dispatchEvent('pointerdown');
  await p.waitForTimeout(900);
  const log = [], miles = {}, acts = {}, cards = new Set();
  let moves = 0, guidedMoves = 0, ownMoves = 0, fails = 0, sheetReads = 0, shotN = 0, stall = 0;
  const shot = async name => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/task-${String(++shotN).padStart(2, '0')}-${name}.png` }); };
  // what a player can see right now
  const snap = () => p.evaluate(() => {
    const key = img => { const m = img?.getAttribute('src')?.match(/([\w-]+)\.webp/); return m ? m[1] : null; };
    const R = e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; };
    const coach = document.querySelector('.coach.show:not(.away)');
    return {
      cells: [...document.querySelectorAll('.cell')].map(d => ({ i: +d.dataset.i, cls: ' ' + d.className + ' ', key: key(d.querySelector('.pc')), hop: d.querySelector('.hop')?.textContent || '', slots: [...d.querySelectorAll('.slots i')].map(i => ({ on: i.classList.contains('on'), key: key(i.querySelector('img')) })), ...R(d) })),
      goal: document.getElementById('goal') && !document.getElementById('goal').hidden && { text: document.querySelector('#goal b')?.textContent || '', ...R(document.getElementById('goal')) },
      site: document.querySelector('.site') && { ready: document.querySelector('.site').classList.contains('ready'), ...R(document.querySelector('.site')) },
      bubbles: [...document.querySelectorAll('.bubble')].map(x => ({ slot: x.dataset.slot, ready: x.classList.contains('ready'), needs: [...x.querySelectorAll('.need img')].map(key), ...R(x) })),
      coins: +document.getElementById('coins').textContent,
      card: coach && { mode: [...coach.classList].find(c => c.startsWith('m-')), text: coach.querySelector('.txt b')?.textContent || '', head: coach.querySelector('.thead small')?.textContent || '' },
      src: document.querySelector('.cell.tsrc')?.dataset.i, dst: document.querySelector('.cell.tdst')?.dataset.i, pin: !!document.querySelector('.site.tdst'), truck: document.querySelector('.bubble.tdst')?.dataset.slot, bin: R(document.getElementById('bin')),
      overlay: document.querySelector('.choice') ? 'choice' : document.querySelector('.taskSheet') ? 'task' : document.querySelector('.bookSheet') ? 'sheet' : document.querySelector('.disc') ? 'disc' : null
    };
  });
  // the task sheet, as pictures and words
  const readSheet = () => p.evaluate(() => {
    const key = img => { const m = img?.getAttribute('src')?.match(/([\w-]+)\.webp/); return m ? m[1] : null; };
    const line = l => [...l.querySelectorAll('.tn')].map(n => ({ key: key(n.querySelector('img')), n: +(n.querySelector('u')?.textContent.slice(1) || 0), tag: n.querySelector('s')?.textContent || '', press: n.classList.contains('press'), gen: n.classList.contains('gen'), lock: n.classList.contains('lock') }));
    const sh = document.querySelector('.taskSheet'); if (!sh) return null;
    return { title: sh.querySelector('header b')?.textContent, rows: [...sh.querySelectorAll('.trow')].map(r => ({ name: r.querySelector('.ttop b')?.textContent, status: r.querySelector('.tst')?.textContent, lines: [...r.querySelectorAll('.tline')].map(line), locked: !!r.querySelector('.tlock') })) };
  });
  const closeSheet = () => p.evaluate(() => document.querySelectorAll('.bookSheet').forEach(d => d.dispatchEvent(new Event('pointerdown'))));
  const tap = async pt => { await p.touchscreen.tap(pt.x, pt.y); };
  const pair = async (s, a, c) => { await tap(s.cells[a]); await p.waitForTimeout(80); await tap(s.cells[c]); };
  const drag = async (a, z) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let k = 1; k <= 8; k++) await p.mouse.move(a.x + (z.x - a.x) * k / 8, a.y + (z.y - a.y) * k / 8); await p.mouse.up(); };
  const act = async (name, fn) => { acts[name] = (acts[name] || 0) + 1; moves++; await fn(); await p.waitForTimeout(650); };
  const busy = () => p.evaluate(() => !!document.querySelector('.disc, .choice'));
  let plan = null, planAge = 99, target = 'site';
  const milestones = async () => {
    const st = await p.evaluate(() => ({ built: __pf5.state.built.slice(), robots: __pf5.state.robots.map(r => r.id), delivered: __pf5.state.stats.delivered, framed: __pf5.state.framed }));
    for (const id of st.built) if (!miles[id]) { miles[id] = moves; log.push(`BUILT ${id} at move ${moves}`); await shot('built-' + id); }
    if (st.robots.length && !miles.firstRobot) { miles.firstRobot = moves; log.push(`FIRST ROBOT ${st.robots[0]} at move ${moves}`); await shot('robot'); }
    if (st.delivered && !miles.firstSale) { miles.firstSale = moves; log.push(`FIRST SALE at move ${moves}`); await shot('sale'); }
    return st;
  };
  const guidedPhase = () => MODE === 'guided' && !(miles.toyshop && miles.firstRobot && miles.firstSale);
  while (moves < MAX) {
    const st = await milestones(); if (st.built.length >= 6) break;
    let s = await snap();
    if (s.card) { const id = (s.card.mode || '') + ':' + (s.card.head || s.card.text); if (!cards.has(id)) { cards.add(id); log.push(`move ${moves} card ${s.card.mode} | ${s.card.head} | ${s.card.text}`); if (cards.size <= 14) await shot(s.card.mode + '-' + cards.size); } }
    if (s.overlay && s.overlay !== 'task') { if (s.overlay === 'choice') await p.locator('.choice button').first().click(); else await closeSheet(); await p.evaluate(() => document.querySelectorAll('.disc').forEach(d => d.dispatchEvent(new Event('pointerdown')))); await p.waitForTimeout(300); continue; }
    if (s.overlay === 'task') { await closeSheet(); await p.waitForTimeout(200); continue; }
    // 1) guided: do what the task card highlights
    if (guidedPhase() && s.card?.mode === 'm-task') {
      let did = true;
      if (s.pin && s.site) await act('guided', () => tap(s.site));
      else if (s.truck) { const bb = s.bubbles.find(x => x.slot === s.truck); await act('guided', () => tap(bb)); }
      else if (s.src !== undefined && s.dst !== undefined) await act('guided', () => pair(s, +s.src, +s.dst));
      else if (s.dst !== undefined) await act('guided', () => tap(s.cells[+s.dst]));
      else if (s.src !== undefined && /bin/.test(s.card.text)) await act('guided', () => drag(s.cells[+s.src], s.bin));
      else did = false;
      if (did) { guidedMoves++; continue; }
    }
    if (guidedPhase() && s.card && s.card.mode !== 'm-task') { await p.waitForTimeout(500); if (s.card.mode === 'm-ok' || s.card.mode === 'm-note' || s.card.mode === 'm-help') continue; }
    // 2) on its own: read the sheet of the job (building first; the Workbench when its parts are on the way; trucks for coins)
    const board = s.cells, keyAt = k => board.filter(c => c.key === k).map(c => c.i);
    const pressCell = board.find(c => /mach-press/.test(c.key || '')), benchCell = board.find(c => c.key === 'mach-bench');
    if (planAge >= 5 || !plan) {
      // which job: the building, unless every part it still needs is locked; then the robot
      const open = async () => { if (target === 'site' && s.goal) await tap(s.goal); else if (target === 'bench' && benchCell) await tap(benchCell); else return false; await p.waitForTimeout(450); return true; };
      if (target === 'site' && s.site?.ready) { await act('deliver', () => tap(s.site)); planAge = 99; continue; }
      if (target === 'site' && s.goal && /Deliver|Finish/.test(s.goal.text)) { await act('deliver', () => tap(s.goal)); planAge = 99; continue; }
      if (!(await open())) { target = 'site'; if (!(await open())) { await p.waitForTimeout(400); continue; } }
      plan = await readSheet(); sheetReads++; await closeSheet(); await p.waitForTimeout(250); planAge = 0;
      if (!plan) continue;
      if (sheetReads <= 2) log.push(`sheet ${plan.title}: ${plan.rows.map(r => `${r.name} [${r.status}] ${r.lines.map(l => l.map(n => n.key + (n.n ? 'x' + n.n : '') + (n.tag ? '!' + n.tag : '')).join(' ')).join(' / ')}`).join(' ; ')}`);
      s = await snap();
    }
    planAge++;
    const rows = plan.rows.filter(r => !/✓/.test(r.status));
    if (!rows.length) { planAge = 99; target = target === 'site' ? 'bench' : 'site'; continue; }
    let did = false;
    // a part at its goal level is ready: deliver it
    for (const r of rows) {
      const goalKey = r.lines[0].find(n => n.tag === 'GOAL')?.key, have = goalKey ? keyAt(goalKey) : [];
      if (!have.length) continue;
      if (target === 'site' && s.site) { await act('deliver', () => tap(s.site)); did = true; planAge = 99; break; }
      if (target === 'bench' && benchCell) { await act('bench', () => pair(s, have[0], benchCell.i)); did = true; planAge = 99; break; }
    }
    if (did) { ownMoves++; continue; }
    // otherwise work on the first part that can be made: merge the highest pair below the goal, press, or tap the producer
    const work = async line => {
      const nodes = line.filter(n => !n.press && !n.gen), gen = line.find(n => n.gen), goalIdx = nodes.findIndex(n => n.tag);
      const below = nodes.slice(0, goalIdx < 0 ? nodes.length - 1 : goalIdx).reverse();
      for (const n of below) { const xs = keyAt(n.key); if (xs.length >= 2) { await act('merge', () => pair(s, xs[0], xs[1])); return true; } }
      if (gen && !gen.lock) {
        const g = board.find(c => c.key === gen.key) || board.find(c => (c.key || '').startsWith(gen.key.replace(/\d$/, '')) && / gen /.test(c.cls));
        if (g && board.some(c => !c.key)) { await act(/ empty /.test(g.cls) ? 'refill' : 'make', () => tap(g)); return true; }
      }
      return false;
    };
    for (const r of rows) {
      const first = r.lines[0], isPress = first.some(n => n.press);
      if (r.locked) continue;
      if (isPress) {
        const inputs = first.slice(0, first.findIndex(n => n.press)).filter(n => n.tag !== 'IN');
        for (const inp of inputs) { const xs = keyAt(inp.key); if (xs.length && pressCell) { await act('press', () => pair(s, xs[0], pressCell.i)); did = true; break; } }
        if (!did) for (const sub of r.lines.slice(1)) { const want = sub.find(n => n.tag); if (want && inputs.some(i => i.key === want.key) && await work(sub)) { did = true; break; } }
      } else did = await work(first);
      if (did) break;
    }
    // the board is full: a spare part to the bin (the smallest one no line needs)
    if (!did && !board.some(c => !c.key)) {
      const need = new Set(plan.rows.flatMap(r => r.lines.flat().map(n => n.key)));
      const spare = board.filter(c => / item /.test(c.cls) && !need.has(c.key)).sort((a, c) => (parse(a.key)?.t || 9) - (parse(c.key)?.t || 9))[0];
      if (spare) { await act('bin', () => drag(spare, s.bin)); did = true; }
    }
    // coins for refills: a ready truck whose parts the plan does not need
    if (!did) { const rb = s.bubbles.find(x => x.ready); if (rb) { await act('sell', () => tap(rb)); did = true; } }
    if (!did) { stall++; planAge = 99; if (target === 'site') target = 'bench'; else target = 'site'; if (stall > 30) { log.push(`STUCK at move ${moves}`); break; } await p.waitForTimeout(300); }
    else { stall = 0; ownMoves++; }
  }
  await milestones(); await shot('end');
  const out = { mode: MODE, seed: SEED, moves, guidedMoves, ownMoves, sheetReads, milestones: miles, acts, errors, final: await p.evaluate(() => ({ built: __pf5.state.built, robots: __pf5.state.robots.map(r => r.id), level: __pf5.state.level, coins: __pf5.state.coins })) };
  console.log(JSON.stringify(out, null, 1)); console.log(log.join('\n'));
  await b.close();
})();
