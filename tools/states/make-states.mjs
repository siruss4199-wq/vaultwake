// Six saved games at fixed progression states, made by the pacing bot playing the real rules
// (seed 7). The board prototypes and before/after captures load these, so every look is judged
// on exactly the same boards. node tools/states/make-states.mjs -> tools/states/*.json
import { writeFileSync } from 'node:fs';
import { simulate } from '../pf5-pacing.mjs';
const want = {
  '1-opening': (s, t) => t === 0,
  '2-early': (s, t) => t >= 12 && !s.built.length && s.cells.filter(Boolean).length >= 11,
  '3-workshop': (s) => s.built.length === 1,
  '4-machines': (s) => s.built.length >= 3,
  '5-midgame': (s, t) => t >= 14 * 60 && s.cells.filter(Boolean).length >= 34,
  '6-late': (s, t) => t >= 32 * 60
};
const got = {};
const clean = s => { const c = JSON.parse(JSON.stringify(s)); c.tut = { ...c.tut, done: { ...c.tut.done }, off: true, intro: 1 }; return c; };
simulate({ minutes: 34, seed: 7, watch: (s, t) => { for (const [k, f] of Object.entries(want)) if (!got[k] && f(s, t)) got[k] = { t: Math.round(t), s: clean(s) }; } });
import * as C from '../../v5/core.mjs';
got['1-opening'] ||= { t: 0, s: clean({ ...C.createState({ seed: 7 }) }) };
got['1-opening'].s.tut = C.newTut(); // the true first screen: tutorial on
for (const [k, v] of Object.entries(got)) { writeFileSync(`tools/states/${k}.json`, JSON.stringify(v.s)); console.log(k, 'at', (v.t / 60).toFixed(1), 'min', 'items', v.s.cells.filter(Boolean).length, 'built', v.s.built.join(',')); }
