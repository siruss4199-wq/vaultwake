// v0.25 audit (model only, no UI, no robot lines): Warehouse -> Rocket time, current Rocket needs vs six level-5 parts. node tools/pf25-rocket-split.mjs
import * as C from '../v5/core.mjs';
import { simulate } from './pf5-pacing.mjs';
const variants = { current: [['toy', 7], ['power', 6]], split: [['toy', 5], ['toy', 5], ['toy', 5], ['power', 5], ['gear', 5], ['crate', 5]] };
for (const [k, needs] of Object.entries(variants)) {
  C.PROJECTS[5].needs = needs; const out = [];
  for (const seed of [12345, 7, 21, 4, 77]) { const r = simulate({ minutes: 45, seed }); out.push([r.builds.warehouse, r.builds.rocket].map(x => x ?? '-').join('→')); }
  console.log(k, out.join('  '));
}
