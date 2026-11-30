// Vaultwake Merge's Playgama adapter (2026-11-24, release/playgama). The same surface as platform-cg.mjs (the
// CrazyGames adapter), over the Playgama Bridge SDK (window.bridge), which v5/next/playgama-boot.js has already
// initialised before the game module runs. Without the Bridge every call is a quiet no-op and ads stay off.
//
// Required steps it covers (Bridge SDK docs, API → Required steps):
//  - game_ready is sent once, when the first playable screen is up (the loading screen gone): loadingStop().
//  - audio and pause: platform.isAudioEnabled is read at start and the game's sounds stay silent while it is
//    false; AUDIO_STATE_CHANGED and PAUSE_STATE_CHANGED (tab switches, minimising, every full-screen ad) mute
//    the game and pause it (no sound, no gift or reminder opening by itself) until they clear.
//  - interstitials only at natural pauses the app chooses; the Bridge decides whether one is actually shown
//    (its own first delay and minimum interval). No timers or counters of the game's own.
//  - rewarded ads only when isRewardedSupported, started by a button; the reward only after the `rewarded`
//    state, never on `closed` alone.
//
// The sound of the game around ads (2026-11-30, Playgama QA of bd2e78b-admute: the music stopped as the rewarded ad
// started, then came back while the ad was still on screen, and "The ad was interrupted" showed under it). An ad
// state that ends an ad (`closed`, `failed`) can arrive while the platform's ad layer is still on screen: early, out
// of order, for the other ad kind, or as the page flickers hidden. The game cannot see the ad layer (on Playgama it
// is drawn by the host page, over the game's frame), so:
//  - each ad kind has its own hold on the game's sound (no shared flag: an interstitial state never touches a
//    rewarded ad's hold, and the reverse);
//  - a hold starts at the player's tap on a rewarded offer, and at `loading`, `opened` or `rewarded` of its kind;
//  - an ad state never ends a hold by itself. A hold ends when the player is back in the game: their first tap on
//    the game's own screen after the ad (it cannot reach the game while an ad layer covers it), unless the Bridge
//    still reports that kind `opened` or `rewarded`, or `loading` (for up to 20 s: a late ad still pays its
//    reward). The exceptions: the Bridge refusing the ad while it is being asked for (its own delays, not
//    supported) or starting none (another ad in progress), when nothing was put on screen;
//  - the Bridge's own pause and audio states (AUDIO_STATE_CHANGED, PAUSE_STATE_CHANGED) are always obeyed as well;
//  - settling the reward is separate from the sound: the reward is given only when the Bridge reported `rewarded`
//    (the official rule), and the result is settled when the ad's hold ends (the player back), so no result shows
//    under an ad (at once if the page goes hidden after `rewarded`, so a watched ad's reward is never lost).
//    Settling never ends a hold;
//  - window.vwAdTrace() returns a timestamped trace of every Bridge ad, pause and audio state, the page's
//    visibility and focus, the holds, the ad requests and their results, and the music and effects engine (also
//    logged to the console as "[VW ad]"), so the real platform's sequence can be read in the QA tool.
import {planAccount,verifyWrites} from './account-merge.mjs';
const B=()=>globalThis.bridge??null;
const ok=()=>!!globalThis.VWBridge?.ok&&!!B();
const E=name=>B()?.EVENT_NAME?.[name]??name.toLowerCase();
let gameReady=false,playing=false,paused=false,audioOn=true,subscribed=false,adInFlight=false;
const muteListeners=new Set(),pauseListeners=new Set();
const call=f=>{try{return f(B());}catch{return undefined;}};

// ---- trace ----
const TRACE=[],T0=typeof performance!=='undefined'?performance.now():0;
const ms=()=>Math.round((typeof performance!=='undefined'?performance.now():0)-T0);
function trace(what,detail=''){
 const row=[ms(),what,String(detail)];TRACE.push(row);if(TRACE.length>400)TRACE.splice(0,TRACE.length-400);
 try{console.info(`[VW ad] +${row[0]}ms ${what} ${row[2]}`);}catch{}
}
if(typeof window!=='undefined')window.vwAdTrace=()=>TRACE.map(([t,w,d])=>`${String(t).padStart(7)} ms  ${w.padEnd(14)} ${d}`).join('\n');

// ---- the holds ----
const KINDS=['rewarded','interstitial'],LIVE=new Set(['loading','opened','rewarded']),ON_SCREEN=new Set(['opened','rewarded']);
const hold={rewarded:null,interstitial:null};          // null, or {since, why}
const bridgeState={rewarded:null,interstitial:null};   // the last state the Bridge reported for each kind
const holdEnded={rewarded:new Set(),interstitial:new Set()};
let asking=null;                                       // the kind whose show call is running right now
let lastMuted=null,notifyQueued=false;
const anyHold=()=>!!(hold.rewarded||hold.interstitial);
function notify(){
 if(notifyQueued)return;notifyQueued=true;
 // after the current task's states have all arrived, so a refusal (loading then failed at once) is no blip
 queueMicrotask(()=>{notifyQueued=false;const m=platform.muted();if(m===lastMuted)return;lastMuted=m;trace('muted',m);
  for(const f of muteListeners){try{f(m);}catch{}}});
}
function startHold(kind,why){
 if(hold[kind]){hold[kind].since=ms();return;}
 hold[kind]={since:ms(),why};trace('hold',`${kind} on (${why})`);
 document.documentElement.classList.toggle('pgAd',true);notify();
}
function endHold(kind,why){
 if(!hold[kind])return;hold[kind]=null;trace('hold',`${kind} off (${why})`);
 document.documentElement.classList.toggle('pgAd',anyHold());notify();
 for(const f of [...holdEnded[kind]]){try{f(why);}catch{}}
}
function onAdState(kind,st){
 bridgeState[kind]=st;trace(kind,st+(asking===kind?' (while asking)':''));
 if(LIVE.has(st))startHold(kind,st);
 // The Bridge refused while being asked (its delays, not supported): nothing was shown.
 else if(st==='failed'&&asking===kind)endHold(kind,'refused by the Bridge');
 else if(hold[kind])trace('hold',`${kind} kept: ${st} does not end it; waiting for the player`);
}
// The player back in the game: a real tap on the game's own screen (its page sections and dialogs, fixed before any
// ad, so nothing an ad lays into the page counts), not on anything laid over it.
let gameRoots=[];
const GAME_ROOTS='body > main.game, body > #home, body > #story, body > #backdrop, body > dialog[id]';
function onGame(target){
 if(!(target instanceof Node))return false;
 if(target===document.body||target===document.documentElement)return true;
 return gameRoots.some(el=>el.contains(target));
}
function playerBack(e){
 if(!e.isTrusted||!anyHold()||!onGame(e.target))return;
 for(const kind of KINDS){const h=hold[kind],st=bridgeState[kind];if(!h)continue;
  // The Bridge says the ad is on screen, or still coming (a late ad still pays its reward): not over.
  if(ON_SCREEN.has(st)||st==='loading'&&ms()-h.since<20000){trace('tap',`${kind} kept: the Bridge reports ${st}`);continue;}
  if(ms()-h.since<250)continue;   // the tap that asked for the ad, or a state a moment ago
  endHold(kind,'the player is back in the game');}
}
function subscribe(){
 if(subscribed||!ok())return;subscribed=true;
 audioOn=call(b=>b.platform.isAudioEnabled)!==false;
 paused=call(b=>b.platform.isPaused)===true;
 for(const kind of KINDS){const st=call(b=>b.advertisement[kind+'State']);if(st){bridgeState[kind]=st;if(LIVE.has(st))startHold(kind,'already '+st+' at start');}}
 trace('start',`audio ${audioOn?'on':'off'}, paused ${paused}, rewarded ${bridgeState.rewarded}, interstitial ${bridgeState.interstitial}`);
 call(b=>b.platform.on(E('AUDIO_STATE_CHANGED'),v=>{audioOn=!!v;trace('bridge audio',audioOn?'on':'off');notify();}));
 call(b=>b.platform.on(E('PAUSE_STATE_CHANGED'),v=>{const was=paused;paused=!!v;trace('bridge pause',paused);document.documentElement.classList.toggle('pgPaused',paused);notify();
  // the game holds still while the platform pauses it (app.mjs: input, animations, timers), not only silent
  if(was!==paused)for(const f of pauseListeners){try{f(paused);}catch{}}}));
 // Every ad, wherever it was asked for, by its own lifecycle (Bridge docs: Rewarded and Interstitial state).
 call(b=>b.advertisement.on(E('REWARDED_STATE_CHANGED'),st=>onAdState('rewarded',st)));
 call(b=>b.advertisement.on(E('INTERSTITIAL_STATE_CHANGED'),st=>onAdState('interstitial',st)));
 document.documentElement.classList.toggle('pgPaused',paused);
 gameRoots=[...document.querySelectorAll(GAME_ROOTS)];
 addEventListener('pointerdown',playerBack,true);
 document.addEventListener('visibilitychange',()=>trace('page',document.hidden?'hidden':'visible'));
 addEventListener('blur',()=>trace('page','blur'));addEventListener('focus',()=>trace('page','focus'));
 addEventListener('pagehide',()=>trace('page','pagehide'));
 lastMuted=platform.muted();
 // a changed player id outside the game's own sign-in: reconcile too
 try{globalThis.VWKV?.onIdentityChange?.(()=>{if(!signingIn)reconcile('player changed').then(()=>tellAccount());});}catch{}
}
export const onPlaygama=true;
export const SAVE_INIT_TIMEOUT=25000;
export const onCrazyGamesHost=()=>false;
export function initPlatform(){subscribe();return Promise.resolve(ok());}
export const platform={
 available:async()=>ok(),
 async loadingStart(){},
 // The first playable screen is up: Playgama hides its own loading screen and starts its analytics.
 async loadingStop(){if(ok()&&!gameReady){gameReady=true;call(b=>b.platform.sendMessage('game_ready'));}},
 setPlaying(v){playing=!!v;return Promise.resolve();},
 async happytime(){if(ok())call(b=>b.platform.sendMessage('player_got_achievement'));},
 muted:()=>ok()&&(!audioOn||paused||anyHold()),
 onMuteChange(fn){muteListeners.add(fn);},
 // fn(paused) whenever the platform pauses or resumes the game (Bridge PAUSE_STATE_CHANGED)
 onPauseChange(fn){pauseListeners.add(fn);},
 // the game's own sound, for the trace (music playing or paused, the effects engine's state)
 trace:(what,detail)=>{if(ok())trace(what,detail);},
 get playing(){return playing;},
 get paused(){return ok()&&paused;},
 get adActive(){return ok()&&anyHold();},
 get gameReadySent(){return gameReady;}
};
// ---- optional Playgama sign-in (2026-11-30, Extended QA: "No sign-in option found") ----
// Game Requirements 1.2.1-1.2.3: never required, never asked for at launch, and a failed or stuck sign-in never keeps
// the player out. Offered in the menu only where the Bridge supports it and the player is not signed in; started
// only by the player's tap (bridge.player.authorize()). The Bridge keeps each player's saves apart, so:
//  - before it, every pending write is sent for the guest, then pushing stops (playgama-boot.js suspend);
//  - cancelled, failed or timed out with the same player: pushing resumes, nothing changed;
//  - signed in as another player id: the account's storage is read and the camps reconciled (account-merge.mjs):
//    an empty account takes the guest's camp, the same camp goes on, two different camps are the player's choice,
//    and whichever is not played is kept aside (Kept camps). Every write is read back before pushing resumes; if
//    the check fails, nothing more is written this session and the menu says so.
// The same reconciliation runs if the player id changes any other way (the store notices before its next push).
// a stuck sign-in gives up after 2 minutes (tests may set window.VW_AUTH_TIMEOUT)
const authTimeout=()=>Number(globalThis.VW_AUTH_TIMEOUT)||120000;
const accountListeners=new Set();let signingIn=false,pending=null,unsaved=false;
const kvOf=()=>{const kv=globalThis.VWKV;return kv?.kind==='bridge'&&!kv.held&&typeof kv.suspend==='function'?kv:null;};
const idNow=()=>call(b=>b.player.id)??null;
const tellAccount=()=>{const i=account.info();for(const f of accountListeners){try{f(i);}catch{}}};
const withTimeout=(p,ms)=>Promise.race([Promise.resolve(p),new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),ms))]);
async function applyPlan(choice,before,kind){
 const kv=kvOf();
 try{
  await kv.writeStore(choice.writes);const back=await kv.readStore(),bad=verifyWrites(before,choice.writes,back);
  if(bad.length){unsaved=true;trace('account',`${kind}: the account did not read back as written (${bad.join(', ')}); saving stays paused`);return {result:'signed-in',plan:kind,verified:false};}
  trace('account',`${kind}: ${Object.keys(choice.writes).length} keys written and read back`);
  if(choice.reload)return {result:'signed-in',plan:kind,verified:true,reload:true};
  kv.adopt(back,pending?.guest??null);kv.resume();unsaved=false;
  return {result:'signed-in',plan:kind,verified:true};
 }catch(e){unsaved=true;trace('account',`${kind}: writing failed (${e?.message??e}); saving stays paused`);return {result:'signed-in',plan:kind,verified:false};}
}
async function reconcile(reason){
 const kv=kvOf();if(!kv)return {result:'signed-in',plan:'no-save'};
 if(kv.identity===idNow()&&!pending){kv.resume();return {result:'signed-in',plan:'same-player'};}
 kv.suspend();
 let stored;try{stored=await kv.readStore();}catch(e){unsaved=true;trace('account',`${reason}: the account's save could not be read`);return {result:'signed-in',plan:'unread',verified:false};}
 const guest=kv.snapshot(),plan=planAccount(guest,stored);trace('account',`${reason}: ${plan.kind}`);
 if(plan.kind==='conflict'){pending={plan,guest,stored};tellAccount();return {result:'signed-in',plan:'conflict',guest:plan.guest,account:plan.account};}
 pending={guest};const r=await applyPlan(plan,stored,plan.kind);pending=null;return r;
}
export const account={
 // what the menu shows: supported (a sign-in can be offered), authorized, guest, name; busy; conflict; unsaved
 info(){
  if(!ok())return {supported:false,authorized:false,guest:true,name:null,busy:false,conflict:null,unsaved:false};
  return {supported:call(b=>b.player.isAuthorizationSupported)===true,authorized:call(b=>b.player.isAuthorized)===true,
   guest:call(b=>b.player.isGuest)!==false,name:call(b=>b.player.name)??null,busy:signingIn,
   conflict:pending?.plan?{guest:pending.plan.guest,account:pending.plan.account}:null,unsaved};
 },
 onChange(fn){accountListeners.add(fn);},
 // the player's tap on Sign in. Resolves {result: 'signed-in'|'cancelled'|'error'|'timeout'|'unsupported'|'busy', ...}
 async signIn(){
  const i=account.info();if(!i.supported)return {result:'unsupported'};if(i.authorized&&!pending)return {result:'signed-in',plan:'already'};
  if(signingIn)return {result:'busy'};signingIn=true;tellAccount();trace('account','sign-in asked');
  const kv=kvOf();
  try{
   if(kv){await kv.flush();kv.suspend();}
   let error=null;try{await withTimeout(B().player.authorize(),authTimeout());}catch(e){error=e;}
   const authorized=call(b=>b.player.isAuthorized)===true;trace('account',`authorize: ${authorized?'signed in':'not signed in'}${error?' ('+(error?.message??error)+')':''}`);
   if(!authorized&&(!kv||kv.identity===idNow())){if(kv&&!pending)kv.resume();
    const msg=String(error?.message??error??'');return {result:msg==='timeout'?'timeout':/cancel|close|abort|denied|reject/i.test(msg)?'cancelled':'error',error:msg};}
   return await reconcile('sign-in');
  }finally{signingIn=false;tellAccount();}
 },
 // the player's choice in a conflict: 'guest' (this device's camp) or 'account' (the account's camp)
 async resolve(which){
  if(!pending?.plan||!['guest','account'].includes(which))return {result:'none'};
  const r=await applyPlan(pending.plan.choices[which],pending.stored,which);pending=null;tellAccount();return r;
 }
};
platform.account=account;
const localTest=()=>['localhost','127.0.0.1','[::1]'].includes(globalThis.location?.hostname);
// Rule 8 of the required steps: a rewarded offer is not shown at all where the platform has none.
export const rewardedSupported=()=>ok()&&call(b=>b.advertisement.isRewardedSupported)===true;
export async function adsAvailable({allowStandIn=false}={}){
 if(!B())return !!(allowStandIn&&localTest());
 return rewardedSupported();
}
// A rewarded ad. Settled once the ad is over for the player (its hold ended: they are back in the game), so no result
// shows under an ad: 'finished' (give the reward) when the Bridge reported `rewarded` (the official rule), 'skipped'
// when an ad was opened or closed without it, 'error' when none was; at once 'finished' if the page goes hidden
// after `rewarded` (the reward is never lost); 'unavailable' when none can be asked for. onStart (the ad opened)
// and onEnd (settled) run once each and do not change the sound: the hold does. On Playgama a hidden page (the
// signal) does not cancel the reward: the platform's own lifecycle decides, and it reports `rewarded` only for a
// watched ad.
export async function rewardedAd({onStart=()=>{},onEnd=()=>{},standIn,allowStandIn=false,signal,placement='reward'}={}){
 if(adInFlight||hold.rewarded)return 'unavailable';
 if(!B())return allowStandIn&&localTest()&&typeof standIn==='function'?await standIn():'unavailable';
 if(!rewardedSupported())return 'unavailable';
 adInFlight=true;
 // Silent from the tap: the platform's ad layer may show before any state arrives.
 startHold('rewarded','the player asked for an ad');trace('rewardedAd','asked: '+placement);
 try{
  return await new Promise(resolve=>{
   const seen=new Set();let done=false;
   const noted=()=>trace('rewardedAd','page signal (hidden or closing): the ad goes on');
   const settle=r=>{if(done)return;done=true;holdEnded.rewarded.delete(over);signal?.removeEventListener?.('abort',noted);call(b=>b.advertisement.off(E('REWARDED_STATE_CHANGED'),onState));
    trace('rewardedAd','settled: '+r);try{onEnd();}finally{resolve(r);}};
   const onState=st=>{seen.add(st);
    if(st==='opened'&&!seen.has('started')){seen.add('started');try{onStart();}catch{}}};
   const over=()=>{document.removeEventListener('visibilitychange',away);settle(seen.has('rewarded')?'finished':seen.has('opened')||seen.has('closed')?'skipped':'error');};
   // A watched ad's reward is never lost: if the page goes hidden after `rewarded`, it is settled at once.
   const away=()=>{if(document.hidden&&seen.has('rewarded')){document.removeEventListener('visibilitychange',away);settle('finished');}};
   document.addEventListener('visibilitychange',away);
   holdEnded.rewarded.add(over);
   call(b=>b.advertisement.on(E('REWARDED_STATE_CHANGED'),onState));
   signal?.addEventListener?.('abort',noted,{once:true});
   asking='rewarded';
   try{B().advertisement.showRewarded(placement);}catch(e){trace('rewardedAd','showRewarded threw: '+(e?.message??e));}
   finally{asking=null;}
   // Nothing started because an interstitial is in progress (the Bridge then shows no rewarded ad and reports
   // nothing): nothing of ours is on screen. Otherwise the hold stays until the ad's states or the player's return,
   // even if no state has arrived yet.
   const st=call(b=>b.advertisement.rewardedState),other=call(b=>b.advertisement.interstitialState);
   if(!done&&hold.rewarded&&!LIVE.has(st)&&!seen.size&&LIVE.has(other))endHold('rewarded',`no ad started (an interstitial is ${other})`);
  });
 }finally{adInFlight=false;}
}
// An interstitial at a natural pause. Resolves 'shown' after it closed, 'skipped' when the Bridge did not show
// one (too early, or none available), 'unavailable' without the Bridge or support. Never throws. The sound is not
// its business: the interstitial's own hold covers it (see above).
export function interstitial(placement='break'){
 if(!ok()||call(b=>b.advertisement.isInterstitialSupported)!==true||adInFlight||hold.rewarded||hold.interstitial)return Promise.resolve('unavailable');
 trace('interstitial','asked: '+placement);
 return new Promise(resolve=>{
  let done=false,opened=false;
  const end=r=>{if(done)return;done=true;clearTimeout(idle);call(b=>b.advertisement.off(E('INTERSTITIAL_STATE_CHANGED'),onState));trace('interstitial','settled: '+r);resolve(r);};
  const onState=st=>{if(st==='loading'||st==='opened'){clearTimeout(idle);if(st==='opened')opened=true;}
   else if(st==='closed')end(opened?'shown':'skipped');else if(st==='failed')end('skipped');};
  // The Bridge says nothing when another ad is in progress.
  const idle=setTimeout(()=>end('skipped'),2500);
  call(b=>b.advertisement.on(E('INTERSTITIAL_STATE_CHANGED'),onState));
  asking='interstitial';
  try{B().advertisement.showInterstitial(placement);}catch{end('skipped');}
  finally{asking=null;}
 });
}
export function resetPlatform(){gameReady=false;playing=false;paused=false;audioOn=true;subscribed=false;adInFlight=false;
 for(const k of KINDS){hold[k]=null;bridgeState[k]=null;holdEnded[k].clear();}signingIn=false;pending=null;unsaved=false;accountListeners.clear();asking=null;lastMuted=null;gameRoots=[];muteListeners.clear();pauseListeners.clear();}
