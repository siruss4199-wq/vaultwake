// Random play against the 1.0 rules: whatever a player does, the state stays valid, saves and loads the same,
// coins never go negative, and there is always a move. node tests/pf100-stress.mjs [seeds=60] [steps=4000]
import assert from 'node:assert/strict';
import * as C from '../v5/core.mjs';
const N = +process.argv[2] || 60, STEPS = +process.argv[3] || 4000; let ops = 0, none = 0;
for (let seed = 1; seed <= N; seed++) {
  let r = seed * 7919; const R = n => { r = (r * 1103515245 + 12345) & 0x7fffffff; return Math.floor(r / 0x7fffffff * n) % n; };
  let s = C.createState({ seed, cx: 'r' }), quiet = 0;
  const take = x => { if (x?.ok) { s = x.state; ops++; } };
  for (let i = 0; i < STEPS; i++) {
    const w = R(100), id = C.PROJECTS[R(6)].id, a = R(63), b = R(63);
    if (w < 45) { // a sensible move, as the guide would show it
      const n = C.nextAction(s); if (!n) quiet++; else { quiet = 0;
        if (n.k === 'merge') take(C.drop(s, n.pair[0], n.pair[1])); else if (n.from !== undefined && n.at !== undefined) take(C.drop(s, n.from, n.at));
        else if (n.k === 'sell') take(C.deliver(s, n.order ?? n.id ?? s.orders.find(o => o.slot === n.slot)?.id)); else if (n.k === 'build') take(C.build(s)); else if (n.at !== undefined) take(n.k === "open" || n.k === "rescue" ? C.open(s, n.at) : C.spawn(s, n.at)); }
    } else if (w < 60) take(C.drop(s, a, b)); else if (w < 66) take(s.cells[a]?.k === "gen" ? C.spawn(s, a) : C.open(s, a)); else if (w < 69) take(C.recycle(s, a)); else if (w < 72) take(R(2) ? C.stash(s, a) : C.takeOut(s, Object.keys(s.store)[0]));
    else if (w < 76) take(C.upgradeBuilding(s, id, ['a', 'b', null, 'zz'][R(4)])); else if (w < 78) take(C.changeSpec(s, id)); else if (w < 82) take(C.upgradeRobot(s, C.BLUEPRINTS[R(6)].id));
    else if (w < 85) take(C.pickJob(s, R(5) - 1)); else if (w < 88) take(C.deliverLot(s, a)); else if (w < 90) take(C.loadFreight(s, [a, b])); else if (w < 92) take(C.setJob?.(s, C.BLUEPRINTS[R(6)].id, [null, ...C.JOBS][R(6)]));
    else take(C.tick(s, [1, 5, 30, 600][R(4)], R(9) === 0));
    assert.ok(s.coins >= 0 && Number.isFinite(s.coins), `coins ${s.coins}`); assert.equal(s.cells.length, 63);
    if (i % 400 === 399) { const v = C.validate(JSON.stringify(s)); assert.ok(v, `seed ${seed} step ${i}: save rejected`); assert.equal(v.coins, s.coins); assert.deepEqual(v.built, s.built); assert.deepEqual(v.up, s.up); assert.deepEqual(v.dist, s.dist); s = v; }
    if (quiet > 200) { none++; break; }
  }
}
console.log(`${N} seeds, ${ops} accepted moves, ${none} without a move`); process.exitCode = none ? 1 : 0;
