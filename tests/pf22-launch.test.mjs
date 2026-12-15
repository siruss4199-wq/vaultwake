// v0.22 launch regressions: the platform adapter, safe storage and the funnel, against the problems
// Vaultwake hit live on CrazyGames (docs/PF22_LAUNCH.md). Node only, with a stand-in SDK.
import test from 'node:test';
import assert from 'node:assert/strict';
import { store, storageOk } from '../v5/store.mjs';
import * as PF from '../v5/platform.mjs';

const tick = ms => new Promise(r => setTimeout(r, ms));
// a stand-in for CrazyGames SDK v3: game/data getters throw until init (as the real one does)
function fakeSDK({ initMs = 30, env = 'crazygames', initFails = false, dataOff = false } = {}) {
  const calls = [], saved = new Map(); let up = false;
  const game = { gameplayStart: () => calls.push('start'), gameplayStop: () => calls.push('stop'), happytime: () => calls.push('happy'), loadingStart: () => calls.push('loadingStart'), loadingStop: () => calls.push('loadingStop'), settings: { muteAudio: false }, addSettingsChangeListener: f => { game._l = f; } };
  const data = { getItem: k => { if (dataOff) throw { code: 'dataModuleDisabled' }; return saved.get(k) ?? null; }, setItem: (k, v) => { if (dataOff) throw { code: 'dataModuleDisabled' }; calls.push('set'); saved.set(k, v); } };
  const sdk = {
    init: () => new Promise((res, rej) => setTimeout(() => (initFails ? rej(new Error('boom')) : (up = true, res())), initMs)),
    get environment() { return up ? env : 'uninitialized'; },
    get game() { if (!up) throw { code: 'sdkNotInitialized' }; return game; },
    get data() { if (!up) throw { code: 'sdkNotInitialized' }; return data; }
  };
  return { sdk, calls, saved, game };
}
const install = f => { PF.resetPlatform(); globalThis.CrazyGames = f ? { SDK: f.sdk } : undefined; };

test('no SDK: every call is a quiet no-op', async () => {
  install(null);
  assert.equal(await PF.initPlatform(), false);
  await PF.setPlaying(true); await PF.happytime(); PF.dataSet('k', 'v'); await PF.flush();
  assert.equal(await PF.dataGet('k'), null);
  assert.equal(PF.platformInfo.starts, 0);
});

test('gameplayStart is sent once, after a slow init, even when asked twice at once (Vaultwake: sent twice)', async () => {
  const f = fakeSDK({ initMs: 60 }); install(f);
  PF.initPlatform();
  PF.setPlaying(true); PF.setPlaying(true); // board ready + a resume in the same moment
  assert.deepEqual(f.calls, [], 'nothing before init (the SDK getters throw until then)');
  await PF.setPlaying(true);
  assert.deepEqual(f.calls.filter(c => c === 'start'), ['start']);
  await PF.setPlaying(false); await PF.setPlaying(false); await PF.setPlaying(true);
  assert.deepEqual(f.calls, ['start', 'stop', 'start']);
});

test('a slow init is not remembered as a failure (Vaultwake cached a 4 s timeout for the whole visit)', async () => {
  const f = fakeSDK({ initMs: 120 }); install(f);
  const first = PF.initPlatform();
  await tick(20);
  assert.equal(PF.platformInfo.ready, false);
  assert.equal(await first, true);
  assert.equal(PF.platformInfo.ready, true);
  assert.equal(PF.initPlatform(), first, 'one init promise for the visit');
});

test('init failure or a disabled environment: no SDK calls, no throw', async () => {
  let f = fakeSDK({ initFails: true }); install(f);
  assert.equal(await PF.initPlatform(), false); await PF.setPlaying(true); assert.deepEqual(f.calls, []);
  f = fakeSDK({ env: 'disabled' }); install(f);
  assert.equal(await PF.initPlatform(), false); await PF.setPlaying(true); await PF.happytime(); assert.deepEqual(f.calls, []);
});

test('Data module: saves coalesce, the latest wins, a disabled module answers null without throwing', async () => {
  let f = fakeSDK(); install(f);
  await PF.dataGet('save'); // the game reads first; writing opens after
  PF.dataSet('save', 'a'); PF.dataSet('save', 'b'); PF.dataSet('save', 'c');
  await PF.flush();
  assert.equal(f.saved.get('save'), 'c'); assert.equal(f.calls.filter(c => c === 'set').length, 1);
  assert.equal(await PF.dataGet('save'), 'c');
  f = fakeSDK({ dataOff: true }); install(f);
  assert.equal(await PF.dataGet('save'), null); assert.equal(PF.platformInfo.data, 'off');
  PF.dataSet('save', 'x'); await PF.flush(); // no throw, nothing written
  assert.equal(f.saved.size, 0);
});

test('nothing is written to the Data module before its save is read, nor after the game holds writes', async () => {
  let f = fakeSDK(); install(f); f.saved.set('save', 'real progress');
  PF.dataSet('save', 'fresh board'); await PF.flush();
  assert.equal(f.saved.get('save'), 'real progress', 'a write before the first read waits');
  assert.equal(await PF.dataGet('save'), 'real progress');
  await tick(10); await PF.flush();
  assert.equal(f.saved.get('save'), 'fresh board', 'after the read, the pending write goes (the game decided)');
  f = fakeSDK(); install(f); f.saved.set('save', 'keep');
  await PF.dataGet('save'); PF.holdWrites(); PF.dataSet('save', 'x'); await PF.flush();
  assert.equal(f.saved.get('save'), 'keep');
});

test('the site mute wins and follows changes', async () => {
  const f = fakeSDK(); f.game.settings.muteAudio = true; install(f);
  const seen = []; PF.onMute(m => seen.push(m));
  await PF.initPlatform();
  assert.deepEqual(seen, [true]);
  f.game._l({ muteAudio: false }); assert.deepEqual(seen, [true, false]);
});

test('safe storage answers without a browser store (memory for the visit)', () => {
  assert.equal(storageOk, false); // node has no localStorage
  assert.equal(store.set('k', 1), false);
  assert.equal(store.get('k'), '1');
  assert.deepEqual(store.json('missing', []), []);
  store.set('j', '{bad'); assert.deepEqual(store.json('j', { ok: 1 }), { ok: 1 });
  store.remove('k'); assert.equal(store.get('k'), null);
});

test('funnel: marks once, counts only active visible play, never throws', async () => {
  let t = 0;
  Object.assign(globalThis, { innerWidth: 390, innerHeight: 844, matchMedia: () => ({ matches: true }), document: { hidden: false } });
  const { createFunnel, MILESTONES } = await import('../v5/funnel.mjs');
  const sunk = [];
  const f = createFunnel({ version: 't', now: () => t, sink: n => { sunk.push(n); throw Error('sink bug'); } });
  f.mark('ready'); t = 100; f.mark('ready');
  assert.equal(f.record.t.ready, 0);
  f.input(); // first input
  for (let k = 0; k < 40; k++) { t += 1000; f.tick(); }
  assert.ok(f.record.ms.includes(30) && !f.record.ms.includes(60));
  globalThis.document.hidden = true; for (let k = 0; k < 40; k++) { t += 1000; f.tick(); } globalThis.document.hidden = false;
  assert.ok(!f.record.ms.includes(60), 'hidden time is not play');
  t += 120000; f.tick(); assert.ok(!f.record.ms.includes(60), 'idle time is not play');
  f.error('x at https://example.com/a.js?u=1'); assert.match(f.record.err[0].msg, /<url>/);
  assert.ok(sunk.includes('ready') && sunk.includes('active30'));
  assert.deepEqual(MILESTONES, [30, 60, 180, 300, 600, 1200]);
  assert.equal(f.summary().reached.ready, 1);
});
