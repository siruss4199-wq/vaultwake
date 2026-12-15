// Safe browser storage (v0.22). The game must start even when the browser refuses storage:
// Safari with blocked cookies, some privacy modes and sandboxed iframes throw on the first touch of
// window.localStorage, which in v0.21 stopped the whole game module (a permanent blank screen).
// Every call here answers; when storage is refused or full the value lives in memory for this visit.
const mem = new Map(), memOnly = new Set();
let ls = null;
try { ls = globalThis.localStorage; const k = '__pf_probe'; ls.setItem(k, '1'); ls.removeItem(k); } catch { ls = null; }
export const storageOk = !!ls;
export const store = {
  get(k) {
    if (memOnly.has(k) || !ls) return mem.has(k) ? mem.get(k) : null;
    try { return ls.getItem(k); } catch { return mem.has(k) ? mem.get(k) : null; }
  },
  // true when the browser kept it (false: only this visit has it)
  set(k, v) {
    v = String(v); mem.set(k, v);
    if (!ls) { memOnly.add(k); return false; }
    try { ls.setItem(k, v); memOnly.delete(k); return true; } catch { memOnly.add(k); return false; }
  },
  remove(k) { mem.delete(k); memOnly.delete(k); try { ls?.removeItem(k); } catch { /* refused */ } },
  keys() {
    const out = new Set(mem.keys());
    try { if (ls) for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k) out.add(k); } } catch { /* refused */ }
    return [...out];
  },
  json(k, fallback) { try { return JSON.parse(this.get(k) ?? 'null') ?? fallback; } catch { return fallback; } }
};
