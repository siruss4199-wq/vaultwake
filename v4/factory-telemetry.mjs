// Local-only playtest telemetry. Nothing is sent anywhere; the owner can export
// the JSON from Settings. Active time = page visible AND an input within 60 s.
// Production running alone never counts as active play.
const MAX_EVENTS = 500;
const IDLE_MS = 60000;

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
    input() { lastInput = performance.now(); data.inputs++; },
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
    export() { return JSON.stringify(data, null, 1); },
    reset() { data.events = []; data.firsts = {}; data.activeMs = 0; data.focusedMs = 0; }
  };
}
