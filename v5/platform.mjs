// Platform adapter (v0.22). The only file that talks to a portal SDK; the game calls these few
// functions and never waits for them. Without an SDK (the preview, the offline build, tests) every
// call is a quiet no-op and saves stay in this browser.
//
// CrazyGames HTML5 SDK v3 (docs.crazygames.com/sdk, read 2026-12-15). The CrazyGames build
// (scripts/build-web.mjs --cg) adds <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js">.
// Lessons carried over from Vaultwake's live launch (docs/PF22_LAUNCH.md):
// - init is started once and the promise kept. A slow init is never remembered as a failure
//   (Vaultwake cached a 4 s timeout as "no SDK" and saved to the wrong place for the whole visit).
// - nothing reads SDK.game / SDK.data before init has finished: those getters throw until then
//   (Vaultwake's likeliest live crash) and on domains where the SDK is disabled.
// - gameplayStart is sent when the board is playable, not after a menu tap, and only on a change:
//   calls are queued so two in the same moment cannot both send it (Vaultwake sent it twice).
// - the game never waits for the SDK to show the board; a save found in the CrazyGames Data module
//   is adopted when it arrives (game.mjs adoptRemote).
// - a login does not stop saving; a refused write is noted and the browser copy is kept.
// - no ads: Basic Launch disables them, and nothing here asks for one.
const sdk = () => { try { return globalThis.CrazyGames?.SDK ?? null; } catch { return null; } };
const info = (globalThis.PFPlatform = { sdk: false, environment: null, initMs: null, ready: false, gameplay: null, starts: 0, stops: 0, happy: 0, data: null, dataErrors: [], muted: false, log: [] });
const note = (what, extra) => { if (info.log.length < 60) info.log.push({ t: Math.round(performance.now()), what, ...extra }); };
let ready = null, playing = false, want = false, queue = Promise.resolve(), loading = false;
const call = f => { try { f(sdk()); return true; } catch (e) { note('sdkError', { code: String(e?.code || e?.message || e).slice(0, 60) }); return false; } };

// Resolves true once the SDK is initialised on CrazyGames (or its local test mode); false without an
// SDK, on a domain where it is disabled, or when init fails. Never times out by itself.
export function initPlatform() {
  if (ready) return ready;
  const s = sdk();
  if (!s?.init) { ready = Promise.resolve(false); return ready; }
  info.sdk = true; const t0 = performance.now();
  ready = Promise.resolve().then(() => s.init()).then(() => {
    info.initMs = Math.round(performance.now() - t0);
    try { info.environment = String(s.environment); } catch { info.environment = 'error'; }
    info.ready = info.environment === 'crazygames' || info.environment === 'local';
    note('init', { env: info.environment, ms: info.initMs });
    if (info.ready) watchMute();
    return info.ready;
  }, e => { info.initMs = Math.round(performance.now() - t0); note('initFailed', { code: String(e?.code || e?.message || e).slice(0, 60) }); return false; });
  return ready;
}
const on = () => initPlatform();

// Gameplay is on while the board is playable and the tab is visible. Only changes are sent.
export function setPlaying(v) {
  want = !!v;
  queue = queue.then(async () => {
    if (want === playing || !(await on())) return;
    playing = want;
    if (call(s => (playing ? s.game.gameplayStart() : s.game.gameplayStop()))) { info.gameplay = playing; playing ? info.starts++ : info.stops++; note(playing ? 'gameplayStart' : 'gameplayStop'); }
  });
  return queue;
}
// loading start/stop: only if the SDK is ready while the game is still loading (it usually is not)
export async function loadingStart() { if (await on() && !loading && !info.gameplay) { loading = true; call(s => s.game.loadingStart()); } }
export async function loadingStop() { if (loading && await on()) { loading = false; call(s => s.game.loadingStop()); } }
// the site's celebration, for rare moments only (a building opens, a robot is built)
export async function happytime() { if (await on() && call(s => s.game.happytime())) info.happy++; }

// muteAudio from the site wins over the game's own sound setting
let muteFns = [];
export function onMute(fn) { muteFns.push(fn); if (info.muted) fn(true); }
function watchMute() {
  const apply = m => { info.muted = !!m; for (const f of muteFns) try { f(info.muted); } catch { /* the game's handler */ } };
  try { apply(sdk().game.settings?.muteAudio); sdk().game.addSettingsChangeListener?.(x => apply(x?.muteAudio)); } catch { /* no settings */ }
}

// Progress in the CrazyGames Data module (guest: the SDK's own storage; logged in: the account).
// Reads answer null when the module is off (submission without Progress Save: dataModuleDisabled).
// The first read opens writing: nothing is written to the Data module before its save has been read
// (a fresh board saved in the first seconds must never replace the player's real save).
let readDone = false, held = false;
export async function dataGet(key) {
  if (!(await on())) return null;
  try { const v = sdk().data.getItem(key); info.data = 'ok'; return v ?? null; } catch (e) { info.data = 'off'; info.dataErrors.push({ what: 'get', code: String(e?.code || e?.message || e).slice(0, 60) }); return null; }
  finally { readDone = true; if (pend && !held) setTimeout(flush, 0); }
}
// the game could not adopt the Data module's save right now: write nothing there for this visit
export function holdWrites() { held = true; note('holdWrites'); }
// Writes are coalesced (the SDK posts a message per call); the latest value always wins.
let pend = null, pendT = 0;
export function dataSet(key, value) {
  if (!sdk()) return;
  pend = [key, value];
  if (!pendT) pendT = setTimeout(flush, 1500);
}
export async function flush() {
  clearTimeout(pendT); pendT = 0;
  if (!pend || !(await on()) || info.data === 'off' || !readDone || held) return;
  const [k, v] = pend; pend = null;
  try { sdk().data.setItem(k, v); info.data = 'ok'; info.lastSave = Date.now(); } catch (e) { info.dataErrors.length < 20 && info.dataErrors.push({ what: 'set', code: String(e?.code || e?.message || e).slice(0, 60) }); }
}
export const platformInfo = info;
// for tests: forget everything
export function resetPlatform() { readDone = false; held = false; ready = null; playing = false; want = false; queue = Promise.resolve(); loading = false; pend = null; clearTimeout(pendT); pendT = 0; muteFns = []; Object.assign(info, { sdk: false, environment: null, initMs: null, ready: false, gameplay: null, starts: 0, stops: 0, happy: 0, data: null, dataErrors: [], muted: false, log: [] }); }
