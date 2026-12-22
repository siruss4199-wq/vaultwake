// Pocket Foundry v0.18: one guide.
//
// Four things used to tell the player what to do, each on its own: the lesson cards
// (coach.mjs), the guided task (task.mjs), the idle hint (the pointing hand) and the
// goal chip. They could disagree: a playtest showed "spend 20 coins to refill a
// machine" while the Toy Workshop was ready to finish and two trucks were ready.
//
// Now every instruction comes from decide(), in this order:
//   1. a task the player chose themselves (Guide me): it is what they asked for;
//   2. a building that can be finished (or a part delivered) right now;
//   3. a part that fits the robot on the Workbench right now;
//   4. one of the first walk-throughs (first building, first robot, first truck);
//   5. a lesson, but only one that agrees with the plan: a lesson that spends coins
//      or makes parts is shown only when the plan's own next step is that action;
//      a lesson that sells is shown only for a truck that takes no part the plan needs;
//      a lesson that uses up a part is shown only when the plan does not need that part;
//   6. otherwise the plan's next step, as a quiet hint (no card).
// A lesson held back is not lost: it is not marked learned, and comes back when it
// agrees with the plan again (or is learned silently when the player does it anyway).
// Only one primary instruction exists at a time; everything else stays quiet.
// Pure functions only: the UI (game.mjs) draws what this module decides.
import * as C from './core.mjs';
import * as K from './coach.mjs';
import * as T from './task.mjs';

// the main objective: the next building, else the robot on the Workbench
// (the building first; the robot when the building can only wait or pay for a refill and the robot has free work)
const WAITS = ['locked', 'stuck', 'golden', 'done'];
export function planKey(s) {
  const sk = T.siteKey(s), bk = T.benchKey(s);
  if (!sk || !bk) return sk || bk;
  const a = T.nextStep(s, sk).k; if (!WAITS.includes(a) && a !== 'refill') return sk;
  const b = T.nextStep(s, bk).k;
  if (!WAITS.includes(b) && b !== 'refill') return bk;
  return WAITS.includes(a) && !WAITS.includes(b) ? bk : sk;
}
export function planStep(s) { const k = planKey(s); return k ? T.nextStep(s, k) : null; }

// parts on the board the plan (building, robot) is counting on
const planUses = (s, i) => { const x = s.cells[i]; if (x?.k !== 'item') return false; const f = T.forWhat(s, x); return !!f && f.o.kind !== 'order'; };

// Does this lesson agree with the plan right now? (lesson card c from K.card / K.pick)
export function agrees(s, c, plan = planStep(s)) {
  if (!c) return false;
  const f = c.focus || {}, pk = plan?.k;
  switch (c.id) {
    // spending coins, making parts: only the move the plan itself would make next
    case 'refill': return pk === 'refill' && plan.at === f.at;
    case 'make': return pk === 'make' && plan.at === f.at;
    case 'fuel': return pk === 'fuel' && plan.at === f.at;
    // a free batch: when the plan asks for it, or when nothing else can be done
    case 'rescue': return pk === 'rescue' || !plan || ['locked', 'stuck'].includes(pk);
    // selling: only parts nothing in the plan needs
    case 'truck': case 'bot-pup': return !!C.spareOrder(s) && (c.id === 'bot-pup' || f.slot === C.spareOrder(s).slot);
    // a part dropped on a machine or into the press is used up: not one the plan needs
    case 'upgrade': return f.from >= 0 && !planUses(s, f.from);
    case 'press': return pk === 'press' || (f.from >= 0 && !planUses(s, f.from));
    case 'merge': return f.from >= 0 && !T.overMerge(s, f.from, f.at);
    default: return true;
  }
}

// What the player should do now: exactly one answer.
//   ctx.task: the guided task, { key, explicit } (explicit: the player asked for it)
//   ctx.ui, ctx.hold: passed to the lesson picker (snoozed lessons, swap button)
// Returns { by, key?, step?, lesson? }:
//   by 'task'   - guide the task ctx.task (or a new one: key) step by step
//   by 'build'  - the building can take parts now: key is its task
//   by 'bench'  - a part fits the Workbench now: key is its task
//   by 'first'  - start a first walk-through (key, id)
//   by 'lesson' - show this lesson card
//   by 'hint'   - nothing to announce: the plan's next step, for a quiet hint
//   by 'none'   - nothing to suggest (the player explores)
export function decide(s, ctx = {}) {
  const tk = ctx.task;
  if (tk?.explicit && T.objective(s, tk.key)) return { by: 'task', key: tk.key, step: T.nextStep(s, tk.key) };
  const sk = T.siteKey(s);
  if (sk && C.siteReady(s)) return { by: 'build', key: sk, step: T.nextStep(s, sk) };
  const bk = T.benchKey(s);
  if (bk) { const st = T.nextStep(s, bk); if (st.k === 'bench' || st.k === 'benchStore') return { by: 'bench', key: bk, step: st }; }
  // a walk-through already running carries on (it ends itself when ignored)
  if (tk && T.objective(s, tk.key)) return { by: 'task', key: tk.key, step: T.nextStep(s, tk.key) };
  const f = T.firstTask(s); if (f) return { by: 'first', key: f.key, id: f.id };
  const plan = planStep(s);
  const lesson = pickLesson(s, ctx, plan);
  if (lesson) return { by: 'lesson', lesson };
  // 1.0: a spare part that would teach a machine something for good
  if (C.v1(s) && plan?.k !== 'site' && plan?.k !== 'bench') { const m = C.investMove(s); if (m) return { by: 'hint', step: { k: 'upgrade', from: m.from, at: m.at, c: s.cells[m.from].c, t: s.cells[m.from].t } }; }
  if (plan && !['locked', 'stuck', 'golden', 'done'].includes(plan.k)) return { by: 'hint', key: planKey(s), step: plan };
  // the plan has nothing to do by hand (lines are making it, or it waits on a golden
  // part): a spare truck is a fine thing to do meanwhile
  const sp = C.spareOrder(s); if (sp) return { by: 'hint', key: T.orderKey(s, sp.slot), step: T.nextStep(s, T.orderKey(s, sp.slot)) };
  return { by: 'none' };
}
// the first lesson that applies and agrees with the plan (K.pick, held back one by one)
export function pickLesson(s, ctx = {}, plan = planStep(s)) {
  const hold = { ...(ctx.hold || {}) };
  for (let n = 0; n < K.LESSONS.length; n++) {
    const c = K.pick(s, ctx.ui || {}, hold);
    if (!c) return null;
    if (agrees(s, c, plan)) return c;
    hold[c.id] = 1;
  }
  return null;
}
