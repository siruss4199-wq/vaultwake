// A stand-in for the Playgama platform SDK (https://playgama.com/platform-sdk/v1.js, window.PLAYGAMA_SDK) for
// tests/v5-playgama-real-bridge-ads-browser.cjs: the REAL Bridge 2.4.4 then runs its real Playgama adapter (ad state
// mapping, pause/audio aggregation, its built-in failure popup). It is NOT the real platform SDK; it only replays
// event sequences, so the tests show how the game reacts to them, not what Playgama actually sends.
//
// An ad is a timeline of steps, each [ms after showRewarded/showInterstitial, action]:
//   'layer:on' / 'layer:off'   the ad layer: a full-screen element over the game that takes the player's taps. When the
//                              game runs in an iframe (the QA-tool-like host page of the test) the layer is drawn by the
//                              parent page (postMessage), as on Playgama's own pages; otherwise inside the game's page,
//                              as an SDK-injected overlay would be.
//   'open' 'rewarded' 'close' 'empty' 'error' 'error:<reason>'   an ad state for this ad's kind
//   'other:<state>'            the same state for the OTHER ad kind (e.g. an interstitial `error` during a rewarded ad)
//   'hidden:<ms>'              the page reports itself hidden for <ms> (visibilitychange), then visible again
// localStorage.__pgsdkScript (JSON, {rewarded:[steps], interstitial:[steps]}) sets the timelines; otherwise
// localStorage.__pgsdkMode picks a preset (the 2026-11-29 cases):
//   ok        open → (rewarded) → close
//   cancel    open → close (no rewarded)
//   error     error (no fill), no layer
//   late      the ad layer is up at once, `open` comes 1.2 s later, then (rewarded) → close
//   noopen    no `open` at all: (rewarded) → close after the ad
// In the presets the layer is up from 150 ms to the `close`. Unknown calls answer harmlessly (a Proxy).
//
// Players and saves (2026-11-30, the optional sign-in): userService.getUser() answers the guest 'guest-1' or, once
// signed in (localStorage.__pgsdkAuthed = '1'), the account 'acct-1' ("Test Player"); cloudSaveApi keeps each one's
// save apart (__pgsdkSave for the guest, __pgsdkAccountSave for the account), as the platform does.
// localStorage.__pgsdkAuth sets authorizeUser(): 'success' (default), 'cancel', 'error', 'stuck' (never answers) or
// 'unsupported' (platformService says sign-in is not supported).
(()=>{
 const now=()=>Math.round(performance.now());
 const log=window.__pgsdk={calls:[],layer:false,mode:()=>localStorage.getItem('__pgsdkMode')||'ok'};
 const authMode=()=>localStorage.getItem('__pgsdkAuth')||'success',authed=()=>localStorage.getItem('__pgsdkAuthed')==='1';
 const saveKey=()=>authed()?'__pgsdkAccountSave':'__pgsdkSave';
 const store=()=>JSON.parse(localStorage.getItem(saveKey())||'{}');
 let subscriber=null;
 const emit=(kind,state,extra)=>{log.calls.push([now(),kind,state]);subscriber?.(kind,state,extra);};
 const inFrame=window.parent!==window;
 function layer(on){
  log.layer=on;log.calls.push([now(),'layer',on?'on':'off']);
  if(inFrame){parent.postMessage({pgsdkLayer:on},'*');return;}
  let el=document.getElementById('__pgsdkLayer');
  if(on&&!el){el=document.createElement('div');el.id='__pgsdkLayer';el.textContent='AD';
   el.style.cssText='position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.85);color:#fff;font:32px sans-serif;display:grid;place-items:center';
   document.body.appendChild(el);}
  if(!on&&el)el.remove();
 }
 function hidden(ms){
  const set=v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>v?'hidden':'visible'});
   log.calls.push([now(),'page',v?'hidden':'visible']);document.dispatchEvent(new Event('visibilitychange'));};
  set(true);setTimeout(()=>{delete document.hidden;delete document.visibilityState;set(false);delete document.hidden;delete document.visibilityState;},ms);
 }
 const PRESET={
  ok:k=>[[150,'layer:on'],[150,'open'],[1650,...(k==='rewarded'?['rewarded']:[])],[1650,'close'],[1650,'layer:off']],
  cancel:()=>[[150,'layer:on'],[150,'open'],[1650,'close'],[1650,'layer:off']],
  error:()=>[[150,'error:no_fill']],
  late:k=>[[150,'layer:on'],[1350,'open'],[2850,...(k==='rewarded'?['rewarded']:[])],[2850,'close'],[2850,'layer:off']],
  noopen:k=>[[150,'layer:on'],[1650,...(k==='rewarded'?['rewarded']:[])],[1650,'close'],[1650,'layer:off']]
 };
 function steps(kind){
  const script=JSON.parse(localStorage.getItem('__pgsdkScript')||'null');
  if(script?.[kind])return script[kind];
  return (PRESET[log.mode()]??PRESET.ok)(kind).flatMap(([t,...a])=>a.map(x=>[t,x]));
 }
 function run(kind){
  log.adShownAt=now();const other=kind==='rewarded'?'interstitial':'rewarded';
  for(const [t,a] of steps(kind))setTimeout(()=>{
   if(a==='layer:on'||a==='layer:off')layer(a==='layer:on');
   else if(a.startsWith('hidden:'))hidden(+a.slice(7));
   else if(a.startsWith('other:'))emit(other,a.slice(6));
   else if(a.startsWith('error:'))emit(kind,'error',{reason:a.slice(6)});
   else emit(kind,a);
  },t);
 }
 const anything=()=>new Proxy(function(){},{get:(t,k)=>k==='then'?undefined:anything(),apply:()=>Promise.resolve(undefined)});
 const services={
  advService:{subscribeToAdStateChanges(cb){subscriber=cb;},showRewarded(){log.calls.push([now(),'call','showRewarded']);run('rewarded');},
   showInterstitial(){log.calls.push([now(),'call','showInterstitial']);run('interstitial');},configureAdFrequency:()=>Promise.resolve(true),
   checkAdBlock:()=>Promise.resolve(false),showAdvancedBanners:()=>Promise.resolve(),hideAdvancedBanners(){}},
  platformService:{isReady:Promise.resolve(),getLanguage:()=>'en',getAdditionalParams:()=>({}),getPayload:()=>null,getSafeArea:()=>null,
   getIsPlayerAuthorizationSupported:()=>authMode()!=='unsupported',getIsCloudSaveSupported:()=>true},
  userService:{
   getUser:()=>Promise.resolve(authed()?{id:'acct-1',isAuthorized:true,name:'Test Player',photos:[]}:{id:'guest-1',isAuthorized:false}),
   authorizeUser(){const m=authMode();log.calls.push([now(),'user','authorize:'+m]);
    if(m==='success'){localStorage.setItem('__pgsdkAuthed','1');return Promise.resolve();}
    if(m==='stuck')return new Promise(()=>{});
    return Promise.reject(new Error(m==='cancel'?'cancelled by the player':'network error'));}
  },
  cloudSaveApi:{getState:()=>Promise.resolve(store()),
   setItems:v=>{log.calls.push([now(),'cloud',saveKey()+' '+Object.keys(v).length]);localStorage.setItem(saveKey(),JSON.stringify(v));return Promise.resolve();}},
  gameService:{gameReady(){log.calls.push([now(),'game','ready']);},sendMessage(){}}
 };
 window.PLAYGAMA_SDK=new Proxy(services,{get:(t,k)=>k in t?t[k]:anything()});
})();
