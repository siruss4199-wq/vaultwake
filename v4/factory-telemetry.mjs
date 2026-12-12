// Local-only playtest telemetry. Nothing is sent anywhere; the owner can export
// the JSON from Settings. Active time = page visible AND an input within 60 s.
// Production running alone never counts as active play.
const MAX_EVENTS = 500;
const IDLE_MS = 60000;
const GAP_MS = 20000; // a no-input stretch longer than this is logged as a gap

export function createTelemetry(key, version) {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(key) || 'null'); } catch { data = null; }
  if (!data || typeof data !== 'object' || !Array.isArray(data.events)) data = { v: 1, sessions: 0, events: [], firsts: {}, activeMs: 0, focusedMs: 0, inputs: 0, invalidTaps: 0, sessionLog: [] };
  data.sessions++;
  const sid = data.sessions;
  const t0 = performance.now();
  let lastInput = -Infinity;
  let sessionActive = 0;
  data.sessionLog.push({ sid, version, started: new Date().toISOString().slice(0, 16), activeMs: 0, w: innerWidth, h: innerHeight, touch: matchMedia('(pointer: coarse)').matches });
  if (data.sessionLog.length > 60) data.sessionLog.shift();
  const now = () => Math.round(performance.now() - t0);

  function log(type, extra = {}) {
    data.events.push({ sid, t: now(), type, ...extra });
    if (data.events.length > MAX_EVENTS) data.events.splice(0, data.events.length - MAX_EVENTS);
  }
  function first(type, extra) {
    if (data.firsts[type]) return;
    data.firsts[type] = { sid, t: now(), activeMs: Math.round(data.activeMs) };
    log('first_' + type, extra);
  }
  return {
    log, first,
    input() {
      const t = performance.now();
      // Gaps between inputs while the page is open: long ones mark waiting or confusion.
      if (Number.isFinite(lastInput) && !document.hidden) {
        const gap = t - lastInput;
        if (gap > GAP_MS) { data.gaps = (data.gaps || 0) + 1; log('gap', { ms: Math.round(gap) }); }
        data.maxGapMs = Math.max(data.maxGapMs || 0, Math.round(gap));
      }
      lastInput = t; data.inputs++;
    },
    invalid() { data.invalidTaps++; },
    tick(dt, visible) {
      if (!visible) return;
      data.focusedMs += dt;
      if (performance.now() - lastInput < IDLE_MS) { data.activeMs += dt; sessionActive += dt; }
    },
    save() {
      data.sessionLog[data.sessionLog.length - 1].activeMs = Math.round(sessionActive);
      try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* quota: telemetry is optional */ }
    },
    // A short readable summary for the playtest observer (also in the export).
    summary() {
      const ev = data.events, count = t => ev.filter(e => e.type === t).length;
      const chains = ev.filter(e => e.type === 'chain');
      const at = id => data.firsts[id] ? Math.round(data.firsts[id].activeMs / 1000) + ' s' : '—';
      return {
        activeMin: +(data.activeMs / 60000).toFixed(1), sessions: data.sessions, inputs: data.inputs, invalidTaps: data.invalidTaps,
        firstMerge: at('merge'), firstInstall: at('install'), firstSale: at('sale'), firstUpgrade: at('upgrade'), firstTool: at('tool'), firstChain: at('chain'), firstLineB: at('lineB'),
        chains: chains.length, longestChain: chains.reduce((m, e) => Math.max(m, e.length || 0), 0), undos: count('undo'),
        gapsOver20s: data.gaps || 0, longestGapS: Math.round((data.maxGapMs || 0) / 1000)
      };
    },
    export() { return JSON.stringify({ summary: this.summary(), ...data }, null, 1); },
    reset() { data.events = []; data.firsts = {}; data.activeMs = 0; data.focusedMs = 0; data.gaps = 0; data.maxGapMs = 0; }
  };
}
