// Vaultwake Merge on Playgama (2026-11-24, release/playgama). A plain script, the second in the page's
// <head> right after playgama-bridge.js. Playgama's required steps (Bridge SDK docs, "API → Required steps"):
// the Bridge is initialised BEFORE the game loads its styles, scripts and pictures, and progress is read with
// one storage.get([...]) call and restored before the game shows anything. Only then does this script add the
// game's styles, the loading screen (boot.js) and the game module (app.mjs), in that order.
//
// Progress, settings and the story flag all go through the Bridge's Storage module (rule 3.2.1: no
// localStorage of the game's own). window.VWKV is a small synchronous key-value store over it:
//  - every key the game uses is read at start, in one call, into memory;
//  - writes land in memory at once and reach bridge.storage.set() batched (all changed keys in one call),
//    at most every 2 s, and at once when the page is hidden or closed, or the platform pauses the game. The
//    Bridge then saves where the platform keeps data (its cloud storage, or the browser) and flushes on its own.
// When the Bridge cannot be used at all (its script failed to load, or initialize() failed or never answered)
// the game still starts: it then keeps progress in this browser's localStorage, the same way the standalone
// page always has. When the Bridge is up but its storage cannot be read, nothing is written over what the
// platform may hold: the session is playable and the menu says progress is not being saved.
//
// Identity (2026-11-30, optional Playgama sign-in): the Bridge keeps each player's saves apart. When the player id
// changes (a guest signs in), it reads and writes the account's storage from then on and drops writes still queued
// for the previous id. So the store remembers whose save it read; before any push it checks the Bridge's player id
// is still that one. If it changed, by the game's Sign in or any other way, pushes stop at once (nothing of the
// guest's camp is written over the account's) and the app reconciles (platform-pg.mjs, account-merge.mjs).
(()=>{
 const SAVE='vaultwake-v5-coast',KINDS=['damaged','backup','kept'];
 const INDEX=SAVE+'-keys';
 // Every key the game reads (game.mjs SAVE_KEY, save-store.mjs RECEIPTS_KEY and INDEX_KEY, story-intro.mjs
 // STORY_KEY, saves.mjs kept-camp names, feedback.mjs and haptics.mjs settings).
 const KEYS=[SAVE,SAVE+'-energy-receipts',SAVE+'-story',INDEX,'vaultwake-sound','vaultwake-haptics',
  ...KINDS.flatMap(k=>[`${SAVE}-${k}`,...Array.from({length:8},(_,i)=>`${SAVE}-${k}-${i+2}`)])];
 const KEPT=new RegExp(`^${SAVE}-(damaged|backup|kept)(-\\d+)?$`);
 const INIT_TIMEOUT=10000,PUSH_EVERY=2000;
 const state=window.VWBridge={ok:false,reason:null,platform:null,language:null,initMs:null,storage:null,readFailed:false,writes:0,pushes:0,pushErrors:0,lastSaved:null};
 const t0=performance.now();
 const timeout=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),ms))]);

 // The store the game uses on Playgama. get/set/keys are synchronous (the game's save rules rely on reading
 // back what it wrote); pushes to the Bridge are batched.
 function bridgeKV(bridge,initial,{hold=false}={}){
  const mem=new Map(Object.entries(initial)),dirty=new Set();let timer=null,chain=Promise.resolve();
  // suspended: writes stay in memory, nothing reaches the Bridge (a sign-in, or a changed identity, in progress)
  let suspended=false,identity=playerId(bridge);const identityListeners=new Set();
  const identityChanged=()=>{const now=playerId(bridge);if(now===identity)return false;
   if(!suspended){suspended=true;console.warn('[Vaultwake save] the player id changed; saving paused until the camps are reconciled');for(const f of identityListeners){try{f(now);}catch{}}}
   return true;};
  const index=new Set();try{for(const k of JSON.parse(mem.get(INDEX)??'[]'))if(KEPT.test(k))index.add(k);}catch{}
  const push=()=>{
   clearTimeout(timer);timer=null;
   if(hold||suspended||!dirty.size)return chain;
   if(identityChanged())return chain;
   const keys=[...dirty];dirty.clear();const values=keys.map(k=>mem.get(k));
   state.pushes++;
   chain=chain.then(()=>bridge.storage.set(keys,values)).then(()=>{state.lastSaved=Date.now();},e=>{
    state.pushErrors++;for(const k of keys)if(!dirty.has(k))dirty.add(k);console.warn('[Vaultwake save] Bridge storage.set failed',e);
    timer??=setTimeout(push,PUSH_EVERY*3);
   });
   return chain;
  };
  const schedule=()=>{if(!hold&&!suspended)timer??=setTimeout(push,PUSH_EVERY);};
  const readAll=async()=>{const data=await read(bridge,KEYS);
   try{const extra=JSON.parse(data[INDEX]??'[]').filter(k=>KEPT.test(k)&&!(k in data));if(extra.length)Object.assign(data,await read(bridge,extra));}catch{}
   for(const k of Object.keys(data))if(data[k]===null||data[k]==='')delete data[k];return data;};
  const kv={
   kind:'bridge',
   getItem:k=>mem.has(k)?mem.get(k):null,
   setItem(k,v){
    v=String(v);if(mem.get(k)===v)return;
    mem.set(k,v);dirty.add(k);state.writes++;
    // A kept camp under a time-based name is found again through the index (the Bridge cannot list keys).
    if(KEPT.test(k)&&!index.has(k)&&!KEYS.includes(k)){index.add(k);mem.set(INDEX,JSON.stringify([...index]));dirty.add(INDEX);}
    schedule();
   },
   removeItem(k){if(!mem.has(k))return;mem.delete(k);if(!hold&&!suspended&&!identityChanged())chain=chain.then(()=>bridge.storage.delete([k])).catch(()=>{});},
   keys:()=>[...mem.keys()].filter(k=>mem.get(k)!==null),
   // Everything pending, sent now and flushed by the Bridge (before a reload, when hidden or paused).
   flush:()=>push().then(()=>hold||suspended?undefined:bridge.storage.flush?.()).catch(()=>{}),
   get held(){return hold;},
   // ---- identity and sign-in (platform-pg.mjs account) ----
   get suspended(){return suspended;},
   get identity(){return identity;},
   onIdentityChange(fn){identityListeners.add(fn);},
   // stop pushing (memory still takes writes); every change waits for resume()
   suspend(){suspended=true;clearTimeout(timer);timer=null;},
   // push again, for the player id now in use (after the camps were reconciled, or nothing changed)
   resume(){identity=playerId(bridge);suspended=false;if(dirty.size)schedule();},
   // every non-empty value in memory, and every value the Bridge holds for the current player id
   snapshot:()=>Object.fromEntries([...mem].filter(([,v])=>v!==null&&v!=='')),
   readStore:readAll,
   // write exactly these keys for the current player id, wait until the Bridge has sent them, and take them
   // into memory (not as changes); only while suspended
   async writeStore(entries){
    const keys=Object.keys(entries);if(!keys.length)return;
    await chain.catch(()=>{});
    await bridge.storage.set(keys,keys.map(k=>entries[k]));await bridge.storage.flush?.();
    for(const k of keys){mem.set(k,entries[k]);dirty.delete(k);}
   },
   // take a stored save as this session's memory (nothing pushed); a key the game changed since `since` (the
   // snapshot the reconciliation started from) keeps its newer value and is pushed on resume
   adopt(data,since=null){
    const newer=since?[...mem].filter(([k,v])=>(since[k]??null)!==v):[];
    mem.clear();dirty.clear();for(const [k,v] of Object.entries(data))mem.set(k,v);
    for(const [k,v] of newer){mem.set(k,v);dirty.add(k);}
   }
  };
  addEventListener('pagehide',()=>{kv.flush();});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')kv.flush();});
  try{bridge.platform.on(bridge.EVENT_NAME.PAUSE_STATE_CHANGED,p=>{if(p)kv.flush();});}catch{}
  return kv;
 }
 function playerId(bridge){try{return bridge.player?.id??null;}catch{return null;}}
 async function read(bridge,keys){const v=await timeout(bridge.storage.get(keys,false),8000);return Object.fromEntries(keys.map((k,i)=>[k,v?.[i]??null]));}
 // No Bridge: this browser's storage, as on the standalone page.
 function localKV(){
  const ls=(()=>{try{return window.localStorage;}catch{return null;}})();
  return {kind:'local',
   getItem:k=>{try{return ls?.getItem(k)??null;}catch{return null;}},
   setItem:(k,v)=>{try{ls?.setItem(k,String(v));state.writes++;state.lastSaved=Date.now();}catch{}},
   removeItem:k=>{try{ls?.removeItem(k);}catch{}},
   keys:()=>{try{return Array.from({length:ls.length},(_,i)=>ls.key(i)).filter(Boolean);}catch{return [];}},
   flush:()=>Promise.resolve(),held:false};
 }

 async function start(){
  const bridge=window.bridge;
  if(!bridge?.initialize){state.reason='Bridge SDK not loaded';return localKV();}
  try{await timeout(bridge.initialize(),INIT_TIMEOUT);}catch(e){state.reason='initialize failed: '+(e?.message??e);return localKV();}
  state.ok=true;state.initMs=Math.round(performance.now()-t0);
  try{state.platform=bridge.platform.id;state.language=bridge.platform.language;}catch{}
  // Rule 3.4.2: the language comes from the Bridge. The game is in English only, the default and fallback.
  document.documentElement.lang='en';
  let data=null;
  for(let n=0;n<2&&!data;n++){try{data=await read(bridge,KEYS);}catch(e){state.reason='storage.get failed: '+(e?.message??e);await new Promise(r=>setTimeout(r,800));}}
  if(!data){state.readFailed=true;return bridgeKV(bridge,{},{hold:true});}
  // Kept camps under time-based names, listed in the index (rare: more than nine of a kind).
  try{const extra=JSON.parse(data[INDEX]??'[]').filter(k=>KEPT.test(k)&&!(k in data));if(extra.length)Object.assign(data,await read(bridge,extra));}catch{}
  for(const k of Object.keys(data))if(data[k]===null||data[k]==='')delete data[k];
  state.storage='bridge';
  return bridgeKV(bridge,data);
 }

 // The game's files, in the page's order once the Bridge is ready: styles first (the loading screen needs
 // them), then boot.js (the loading screen), then the game module.
 const list=name=>(document.querySelector(`meta[name="${name}"]`)?.content||'').split(' ').filter(Boolean);
 function load(){
  const styles=list('pg-styles').map(href=>new Promise(done=>{const l=document.createElement('link');l.rel='stylesheet';l.href=href;l.onload=l.onerror=done;document.head.append(l);}));
  Promise.all(styles).then(()=>{
   document.documentElement.classList.remove('pgWait');
   const [boot,app]=list('pg-scripts');
   const s=document.createElement('script');s.src=boot;
   s.onload=s.onerror=()=>{const m=document.createElement('script');m.type='module';m.src=app;document.body.append(m);};
   document.body.append(s);
  });
 }
 window.VWKVReady=start().catch(e=>{state.reason='start failed: '+(e?.message??e);return localKV();}).then(kv=>{
  window.VWKV=kv;state.storage??=kv.kind;console.info('[Vaultwake] Playgama Bridge',state);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',load,{once:true});else load();
  return kv;
 });
})();
