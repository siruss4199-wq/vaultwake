// Progress at 5/15/30/60/90 minutes from the simulator's JSON (bots, not people).
// node tools/pf100-report.mjs <dir with casual.json builder.json orders.json automation.json>
import fs from 'fs';
const dir = process.argv[2], q = (a, p) => { a = [...a].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))]; };
const T = [5, 15, 30, 60, 90], out = {};
for (const st of ['casual', 'builder', 'orders', 'automation']) {
  const R = JSON.parse(fs.readFileSync(`${dir}/${st}.json`)).runs;
  console.log(`\n**${st}** (${R.length} seeds)\n\n| minute | buildings | robots | building levels | jobs | landmarks | seasons | all steps so far |\n|---|---|---|---|---|---|---|---|`);
  for (const t of T) {
    const c = f => q(R.map(r => r.milestones.filter(m => m.t <= t && f(m)).length), 0.5), L = m => m.label || '';
    console.log(`| ${t} | ${c(m => m.kind === 'building')} | ${c(m => m.kind === 'robot')} | ${c(m => /^(toyshop|power|robot|machine|warehouse|rocket)[23]/.test(L(m)))} | ${c(m => m.kind === 'job')} | ${c(m => m.kind === 'landmark')} | ${c(m => m.kind === 'season')} | ${c(() => true)} |`);
  }
  const gap = R.map(r => { let p = 0, g = 0; for (const m of [...r.milestones].sort((a, b) => a.t - b.t)) { g = Math.max(g, m.t - p); p = m.t; } return g; });
  console.log(`\nLongest wait between steps: median ${q(gap, 0.5).toFixed(1)} min, worst run ${q(gap, 1).toFixed(1)} min. Stuck: ${R.reduce((a, r) => a + r.stuck, 0)}. Rocket: ${q(R.map(r => r.rocket), 0).toFixed(1)}–${q(R.map(r => r.rocket), 1).toFixed(1)} min (median ${q(R.map(r => r.rocket), 0.5).toFixed(1)}).`);
  out[st] = [...new Set(R.flatMap(r => r.milestones.map(m => m.kind)))];
}
console.error(JSON.stringify(out));
