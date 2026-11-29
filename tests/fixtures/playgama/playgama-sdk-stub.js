// A stand-in for the Playgama platform SDK (https://playgama.com/platform-sdk/v1.js, window.PLAYGAMA_SDK) for
// tests/v5-playgama-real-bridge-ads-browser.cjs: the REAL Bridge 2.4.4 then runs its real Playgama adapter (ad state
// mapping, pause/audio aggregation, its built-in failure popup). Ads follow localStorage.__pgsdkMode:
//   ok        open → (rewarded) → close
//   cancel    open → close (no rewarded)
//   error     error (no fill)
//   late      the ad layer is up at once, `open` comes 1.2 s later, then (rewarded) → close
//   noopen    no `open` at all: (rewarded) → close after the ad
// Unknown calls answer harmlessly (a Proxy), so the stand-in does not need every SDK method.
(()=>{
 const log=window.__pgsdk={calls:[],mode:()=>localStorage.getItem('__pgsdkMode')||'ok'};
 const save=JSON.parse(localStorage.getItem('__pgsdkSave')||'{}');
 let subscriber=null;
 const emit=(kind,state,extra)=>{log.calls.push([Math.round(performance.now()),kind,state]);subscriber?.(kind,state,extra);};
 const run=kind=>{const mode=log.mode(),ms=+(localStorage.getItem('__pgsdkAdMs')||1500);
  log.adShownAt=Math.round(performance.now());
  setTimeout(()=>{
   if(mode==='error'){emit(kind,'error',{reason:'no_fill'});return;}
   const finish=()=>setTimeout(()=>{if(kind==='rewarded'&&mode!=='cancel')emit(kind,'rewarded');emit(kind,'close');},ms);
   if(mode==='noopen'){finish();return;}
   if(mode==='late')setTimeout(()=>{emit(kind,'open');finish();},1200);else{emit(kind,'open');finish();}
  },150);};
 const anything=()=>new Proxy(function(){},{get:(t,k)=>k==='then'?undefined:anything(),apply:()=>Promise.resolve(undefined)});
 const services={
  advService:{subscribeToAdStateChanges(cb){subscriber=cb;},showRewarded(){log.calls.push([Math.round(performance.now()),'call','showRewarded']);run('rewarded');},
   showInterstitial(){log.calls.push([Math.round(performance.now()),'call','showInterstitial']);run('interstitial');},configureAdFrequency:()=>Promise.resolve(true),
   checkAdBlock:()=>Promise.resolve(false),showAdvancedBanners:()=>Promise.resolve(),hideAdvancedBanners(){}},
  platformService:{isReady:Promise.resolve(),getLanguage:()=>'en',getAdditionalParams:()=>({}),getPayload:()=>null,getSafeArea:()=>null},
  cloudSaveApi:{getState:()=>Promise.resolve({...save}),setItems:v=>{Object.assign(save,v);localStorage.setItem('__pgsdkSave',JSON.stringify(save));return Promise.resolve();}},
  gameService:{gameReady(){log.calls.push([Math.round(performance.now()),'game','ready']);},sendMessage(){}}
 };
 window.PLAYGAMA_SDK=new Proxy(services,{get:(t,k)=>k in t?t[k]:anything()});
})();
