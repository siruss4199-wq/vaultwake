// Playtest report: one row per exported session file (the "Save file" button in the Collection book with
// ?playtest). Reads only what a real player produced; it never fills in anything that is missing.
//   node tools/pf-playtest-report.mjs exports/*.json > report.md
import fs from 'fs';
const files = process.argv.slice(2);
if (!files.length) { console.error('usage: node tools/pf-playtest-report.mjs <export.json> ...'); process.exit(1); }
const f1 = x => x == null ? '–' : x;
const mmss = s => s == null ? '–' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const rows = [];
for (const f of files) {
  let d; try { d = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.error('skip', f, e.message); continue; }
  const s = d.summary || {}, fun = (d.funnel || []).at(-1) || {}, sess = (d.sessionLog || []).at(-1) || {}, fi = s.firstsActiveS || {};
  const p = fun.p || {}, at = m => p[m] ? `L${p[m].lv} B${p[m].b}` : '–';
  rows.push({
    file: d.facilitator?.player || f.split('/').pop(), frame: d.facilitator?.frame && d.facilitator.frame !== 'full' ? d.facilitator.frame : `${sess.w || fun.w}×${sess.h || fun.h}`, layout: sess.layout || fun.lay || '?', input: fun.input || (sess.touch ? 'touch' : 'mouse'),
    active: mmss(Math.round((s.activeMin || 0) * 60)), merge: mmss(fi.merge), deliver: mmss(fi.deliver), build: mmss(fi.build_toyshop),
    at3: at(180), at10: at(600), at20: at(1200), end: s.reached ? `L${s.reached.level} B${s.reached.built?.length}` : '–',
    gaps: f1(s.gapsOver20s), maxGap: f1(s.longestGapS), quiet: f1(s.quietOver90s),
    tips: s.tips ? `${s.tips.actedOn}/${s.tips.shown}` : '–', tipMs: s.tips?.medianMsToAct != null ? (s.tips.medianMsToAct / 1000).toFixed(1) + ' s' : '–',
    offTarget: s.tips ? `${s.tips.withOffTargetPress}` : '–',
    orders: s.orders ? `${s.orders.delivered}/${s.orders.arrived}` : '–', away: s.orders ? s.orders.sentAway + s.orders.replacedUnfillable : '–',
    left: fun.end ? `${fun.end}${fun.idleEndS != null ? ` (idle ${fun.idleEndS}s)` : ''}` : '–'
  });
}
const cols = [['file', 'Session'], ['frame', 'Frame'], ['layout', 'Layout'], ['input', 'Input'], ['active', 'Active'], ['merge', '1st merge'], ['deliver', '1st truck'], ['build', '1st building'],
  ['at3', '@3 min'], ['at10', '@10 min'], ['at20', '@20 min'], ['end', 'End'], ['gaps', 'Gaps >20s'], ['maxGap', 'Longest gap s'], ['quiet', 'Quiet >90s'],
  ['tips', 'Tips acted/shown'], ['tipMs', 'Tip→act median'], ['offTarget', 'Tips with off-target press'], ['orders', 'Trucks delivered/arrived'], ['away', 'Trucks sent away'], ['left', 'How it ended']];
console.log('# Pocket Foundry playtest report\n');
console.log(`${rows.length} exported session(s). Times are active play (m:ss). L = level, B = buildings. Only what the exports contain; nothing is estimated.\n`);
console.log('| ' + cols.map(c => c[1]).join(' | ') + ' |'); console.log('|' + cols.map(() => '---').join('|') + '|');
for (const r of rows) console.log('| ' + cols.map(c => r[c[0]]).join(' | ') + ' |');
