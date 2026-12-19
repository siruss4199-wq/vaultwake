// Conversion funnel (v0.22): where a visit stops, measured inside the game.
// Privacy: no ids, no cookies, nothing sent anywhere. Each visit is one small record kept in this
// browser (the last 30), readable with PFFunnel.export() or the playtest export.
// It cannot see visits that never load the game (a closed tab during the portal's own loading, a
// blocked script): only the portal's analytics count those. Its "active play" is the game's own
// measure (visible tab, input in the last 60 s), not CrazyGames' "conversion to 1-minute play".
// Every entry point is wrapped: telemetry may fail, the game may not.
import { store } from './store.mjs';
const KEY = 'pf-funnel', KEEP = 30, IDLE_MS = 60000;
export const MILESTONES = [30, 60, 180, 300, 600, 1200]; // seconds of active play
const safe = f => (...a) => { try { return f(...a); } catch { return undefined; } };

export function createFunnel({ version = '?', platform = 'web', returning = false, now = () => performance.now(), sink = null, progress = null, layout = '' } = {}) {
  const t0 = globalThis.__pfT0 ?? 0; // set by the first inline script in index.html
  const rec = { v: 1, ver: version, plat: platform, ret: returning ? 1 : 0, at: new Date().toISOString().slice(0, 13), w: innerWidth, h: innerHeight, lay: layout, input: matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'mouse', t: {}, act: 0, ms: [], hid: 0, err: [], end: null };
  let all = store.json(KEY, []); if (!Array.isArray(all)) all = [];
  all.push(rec); if (all.length > KEEP) all = all.slice(-KEEP);
  let lastInput = -Infinity, lastTick = now(), activeMs = 0, dirty = true;
  const ms = () => Math.round(now() - t0);
  const persist = () => { if (!dirty) return; dirty = false; store.set(KEY, JSON.stringify(all)); };
  const emit = (name, extra) => { dirty = true; if (sink) try { sink(name, extra); } catch { /* never the game's problem */ } };
  const api = {
    // a step of the visit, the first time it happens (ms since the page started loading)
    mark: safe((name, extra) => { if (rec.t[name] != null) return; rec.t[name] = ms(); emit(name, { ms: rec.t[name], ...extra }); if (name === 'ready' || name.startsWith('first')) persist(); }),
    input: safe(() => { lastInput = now(); if (rec.t.firstInput == null) api.mark('firstInput'); }),
    // call once a second: counts active play and the milestones it passes
    tick: safe(() => {
      const t = now(), dt = Math.min(5000, t - lastTick); lastTick = t;
      if (document.hidden || t - lastInput > IDLE_MS) return;
      activeMs += dt; rec.act = Math.round(activeMs / 1000);
      for (const m of MILESTONES) if (rec.act >= m && !rec.ms.includes(m)) { rec.ms.push(m); if (progress) try { (rec.p ||= {})[m] = progress(); } catch { /* */ } emit('active' + m); persist(); }
    }),
    hidden: safe(() => { rec.hid++; dirty = true; persist(); }),
    error: safe((msg, where = 'run') => { if (rec.err.length >= 5) return; rec.err.push({ where, at: ms(), msg: String(msg || 'error').replace(/https?:\/\/\S+/g, '<url>').slice(0, 120) }); emit('error', { where }); persist(); }),
    // how the visit ended, how far it got, and how long the player had been idle when it did (lost interest vs. finished a session)
    end: safe(how => { rec.end = how; rec.endAt = ms(); rec.idleEndS = Number.isFinite(lastInput) ? Math.round((now() - lastInput) / 1000) : null; if (progress) try { rec.pEnd = progress(); } catch { /* */ } dirty = true; persist(); }),
    save: safe(persist),
    get record() { return rec; },
    export: safe(() => JSON.stringify(all, null, 1)),
    // the visits in this browser as a funnel: how many reached each step
    summary: safe(() => {
      const n = all.length, has = k => all.filter(r => r.t[k] != null).length, act = m => all.filter(r => r.ms.includes(m)).length;
      const med = k => { const v = all.map(r => r.t[k]).filter(x => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
      return { visits: n, reached: Object.fromEntries(['ready', 'firstInput', 'firstMerge', 'firstMake', 'firstDeliver', 'firstBuild', 'firstRobot'].map(k => [k, has(k)])), active: Object.fromEntries(MILESTONES.map(m => [m + 's', act(m)])), medianMs: Object.fromEntries(['ready', 'firstInput', 'firstMerge', 'firstBuild'].map(k => [k, med(k)])), withErrors: all.filter(r => r.err.length).length };
    })
  };
  return api;
}
