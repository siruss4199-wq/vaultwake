// Local-only playtest telemetry for the Toy Factory. Nothing leaves the device:
// the observer exports the JSON by hand (Collection book, with ?playtest).
// Routine actions are counted, not logged one by one; notable moments are logged
// with their time, so the export shows the rhythm of a session.
import { store } from './store.mjs';
const MAX_EVENTS = 1500;
const IDLE_MS = 60000;      // no input for a minute: not active play
const GAP_MS = 20000;       // a no-input stretch this long is a "gap" (waiting or confused)
const QUIET_MS = 90000;     // active play this long without a celebration is a "quiet" stretch

const med = a => { const v = a.filter(x => x != null).sort((x, y) => x - y); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
export function createTelemetry(key, version, meta = {}) {
  let d = null;
  d = store.json(key, null);
  if (!d || d.v !== 2 || !Array.isArray(d.events)) d = { v: 2, sessions: 0, events: [], firsts: {}, counts: {}, activeMs: 0, inputs: 0, gaps: 0, maxGapMs: 0, quiet: 0, maxQuietMs: 0, sessionLog: [] };
  // v0.24: order lifecycle (ages in active seconds) and guided steps (tip shown -> the player acts on its part)
  d.orders ||= { seen: 0, done: 0, swapped: 0, auto: 0, doneAge: [], swapAge: [] };
  d.tips ||= [];
  d.sessions++;
  const sid = d.sessions, t0 = performance.now();
  let lastInput = -Infinity, lastMoment = performance.now(), sessionActive = 0;
  d.sessionLog.push({ sid, version, ...meta, started: new Date().toISOString().slice(0, 16), activeMs: 0, w: innerWidth, h: innerHeight, touch: matchMedia('(pointer: coarse)').matches });
  if (d.sessionLog.length > 60) d.sessionLog.shift();
  const now = () => Math.round(performance.now() - t0);
  const activeS = () => Math.round(d.activeMs / 1000);
  function log(type, extra = {}) {
    d.events.push({ sid, t: now(), a: activeS(), type, ...extra });
    if (d.events.length > MAX_EVENTS) d.events.splice(0, d.events.length - MAX_EVENTS);
  }
  return {
    log,
    count(type, n = 1) { d.counts[type] = (d.counts[type] || 0) + n; },
    first(type, extra) { if (d.firsts[type]) return; d.firsts[type] = { sid, activeS: activeS() }; log('first_' + type, extra); },
    // a celebration happened: discovery, gift, frame, building, special, golden find, big merge, level
    moment(type, extra) {
      const t = performance.now(), q = t - lastMoment; lastMoment = t;
      if (q > QUIET_MS && t - lastInput < IDLE_MS) { d.quiet++; log('quiet', { ms: Math.round(q) }); }
      d.maxQuietMs = Math.max(d.maxQuietMs, Math.round(q));
      log(type, extra);
    },
    input() {
      const t = performance.now();
      if (Number.isFinite(lastInput) && !document.hidden) { const gap = t - lastInput; if (gap > GAP_MS) { d.gaps++; log('gap', { ms: Math.round(gap) }); } d.maxGapMs = Math.max(d.maxGapMs, Math.round(gap)); }
      lastInput = t; d.inputs++;
    },
    // an order: seen (a truck arrived), done (delivered), swap (the player sent it away), auto (replaced: nothing could fill it)
    order(kind, age = 0) {
      const o = d.orders; if (kind in o) o[kind]++;
      if (kind === 'done') o.doneAge.push(age); if (kind === 'swap' || kind === 'auto') o.swapAge.push(age);
      for (const k of ['doneAge', 'swapAge']) if (o[k].length > 200) o[k].shift();
    },
    // a guided step: how long from the tip appearing to a press on one of its parts, presses elsewhere meanwhile
    tip(r) { d.tips.push({ sid, ...r }); if (d.tips.length > 400) d.tips.shift(); },
    tick(dt, visible) {
      if (!visible) { lastMoment += dt; return; } // time away does not count as quiet
      if (performance.now() - lastInput < IDLE_MS) { d.activeMs += dt; sessionActive += dt; } else lastMoment += dt;
    },
    save() { d.sessionLog[d.sessionLog.length - 1].activeMs = Math.round(sessionActive); store.set(key, JSON.stringify(d)); },
    // the readable part of the export; `state` adds where the player got to
    summary(state) {
      const at = id => d.firsts[id] ? d.firsts[id].activeS : null, c = d.counts, min = Math.max(0.1, d.activeMs / 60000);
      return {
        activeMin: +(d.activeMs / 60000).toFixed(1), sessions: d.sessions,
        reached: state && { level: state.level, built: state.built, framed: state.framed, coins: state.coins, discovered: Object.keys(state.seen).length, golden: Object.keys(state.gold || {}).length, spawnMode: state.spawnMode, exp: state.exp, robots: (state.robots || []).map(r => r.id + (r.g ? '*' : '')), focus: state.focus },
        firstsActiveS: Object.fromEntries(Object.entries(d.firsts).map(([k]) => [k, at(k)])),
        perMinute: { taps: +((c.tap || 0) / min).toFixed(1), manualMerges: +((c.merge || 0) / min).toFixed(1), deliveries: +((c.deliver || 0) / min).toFixed(1), slots: +((c.slot || 0) / min).toFixed(1) },
        counts: c, inputs: d.inputs,
        gapsOver20s: d.gaps, longestGapS: Math.round(d.maxGapMs / 1000),
        quietOver90s: d.quiet, longestQuietS: Math.round(d.maxQuietMs / 1000),
        orders: { arrived: d.orders.seen, delivered: d.orders.done, sentAway: d.orders.swapped, replacedUnfillable: d.orders.auto,
          medianAgeDeliveredS: med(d.orders.doneAge), medianAgeSentAwayS: med(d.orders.swapAge), openNow: this.openOrders ? this.openOrders() : null },
        tips: (() => { const t = d.tips, hit = t.filter(x => x.hit); return { shown: t.length, actedOn: hit.length, dropped: t.length - hit.length,
          medianMsToAct: med(hit.map(x => x.ms)), withOffTargetPress: hit.filter(x => x.miss > 0).length, offTargetPresses: t.reduce((n, x) => n + x.miss, 0) }; })()
      };
    },
    export(state) { return JSON.stringify({ summary: this.summary(state), ...d }, null, 1); },
    reset() { store.remove(key); }
  };
}
