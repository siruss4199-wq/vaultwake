// Vaultwake Merge on Playgama: sound during ads with the REAL Bridge 2.4.4 (2026-11-29, Playgama QA of 5087987-audio:
// the background music went on under the rewarded ad). The built ZIP (dist/playgama at PG_ORIGIN) runs with
// ?platform_id=playgama, so the Bridge uses its real Playgama adapter (ad states, pause/audio aggregation); only the
// platform's own SDK (playgama.com/platform-sdk/v1.js) is a stand-in, tests/fixtures/playgama/playgama-sdk-stub.js.
// For each case the game's sound is sampled every 100 ms. Checked:
//  - silent from the player's tap on a rewarded offer (before any ad state) and for as long as the ad is up:
//    music paused, the sound-effect engine suspended, platform.muted() true;
//  - back after the ad (within 1.5 s): music wanted again (and playing in Chromium), the engine as it was before
//    the ad (running in Chromium and WebKit);
//  - the reward only for a finished ad; nothing for one closed early or failed;
//  - the player's Sound setting: off before an ad stays off after it;
//  - interstitials: silent while open, back after; a failed one changes nothing.
// Usage: PG_ORIGIN=http://127.0.0.1:8090 ENGINE=chromium|webkit|firefox node tests/v5-playgama-real-bridge-ads-browser.cjs
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const pw=require('playwright');
const ORIGIN=process.env.PG_ORIGIN||'http://127.0.0.1:8090',ENGINE=process.env.ENGINE||'chromium';
const SDK=fs.readFileSync(path.join(__dirname,'fixtures','playgama','playgama-sdk-stub.js'),'utf8');
const camp=()=>{const c=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','coast','coast-ch1-pre-secondary.json'),'utf8'));c.daily={day:9e6,count:1};c.energy=1;c.energyAt=Date.now();return c;};
const delay=ms=>new Promise(r=>setTimeout(r,ms));const results=[];let browser;
async function open(mode,{soundOff=false}={}){
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:ENGINE==='chromium'});const page=await ctx.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await ctx.route('https://playgama.com/platform-sdk/v1.js',r=>r.fulfill({contentType:'text/javascript',body:SDK}));
 await ctx.route(u=>!u.href.startsWith(ORIGIN)&&!u.href.startsWith('https://playgama.com/platform-sdk/v1.js'),r=>r.abort());
 await page.goto(ORIGIN+'/playgama-bridge-config.json');
 await page.evaluate(([c,m,off])=>{localStorage.clear();localStorage.setItem('__pgsdkMode',m);const save={'vaultwake-v5-coast':JSON.stringify(c)};if(off)save['vaultwake-sound']='off';localStorage.setItem('__pgsdkSave',JSON.stringify(save));},[camp(),mode,soundOff]);
 await page.goto(ORIGIN+'/index.html?platform_id=playgama');
 await page.waitForSelector('#homePlay:not([hidden])',{timeout:30000});
 const b=await page.locator('#homePlay').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);await delay(2500);
 for(const d of ['#beat','#daily'])if(await page.locator(d+'[open]').count())await page.locator(d+' .close, #beatNext').first().click().catch(()=>{});
 assert.equal(await page.evaluate(()=>bridge.platform.id),'playgama','the real Playgama adapter');
 // the sampler: [ms, music playing, music wanted, engine state, muted]
 await page.evaluate(async()=>{const {sfx}=await import('/next/sfx.mjs');const {platform}=await import('/next/platform.mjs');window.__s=[];
  setInterval(()=>{const st=sfx.state;window.__s.push([Math.round(performance.now()),st.playing,st.wanted,st.engine,platform.muted()]);},100);});
 await delay(700);
 return {ctx,page,errors};
}
const samples=page=>page.evaluate(()=>({s:window.__s,calls:window.__pgsdk.calls,shown:window.__pgsdk.adShownAt}));
const energy=page=>page.evaluate(()=>JSON.parse(window.VWKV.getItem('vaultwake-v5-coast')).energy);
async function run(id,name,fn){try{await fn();results.push({id,ok:true});console.log(`ok ${ENGINE} ${id}: ${name}`);}catch(e){results.push({id,ok:false,error:e.message});console.log(`FAIL ${ENGINE} ${id}: ${name}\n  ${e.message.split('\n').slice(0,6).join('\n  ')}`);}}
function window_(d,from,to){return d.s.filter(x=>x[0]>=from&&x[0]<=to);}
function checkSilent(d,from,to,tag){const w=window_(d,from,to);assert.ok(w.length>=3,tag+': samples '+w.length);
 const loud=w.filter(x=>x[1]||x[2]||!x[4]||x[3]==='running');assert.deepEqual(loud,[],tag+': sound during the ad '+JSON.stringify(loud.slice(0,3)));}
// The effects engine must be back in the state it had before the ad. Chromium and WebKit run it (asserted); the
// CI container's Firefox has no audio output, where an AudioContext may never reach 'running' even before any ad
// (the state before is printed, so a Firefox engine that ran before and stayed suspended after still fails).
const engineBefore=(d,before)=>{const w=d.s.filter(x=>x[0]<before);return w.length?w.at(-1)[3]:null;};
function checkBack(d,after,tag,{music=true,before}={}){const w=d.s.filter(x=>x[0]>=after+1500);assert.ok(w.length,tag+': no samples after');const x=w[0];
 assert.equal(x[4],false,tag+': still muted after the ad');assert.equal(x[2],music,tag+': music wanted after = '+music);
 if(music&&ENGINE==='chromium')assert.equal(x[1],true,tag+': music playing again');
 if(music){const pre=engineBefore(d,before);if(ENGINE!=='firefox')assert.equal(pre,'running',tag+': effects engine running before the ad');
  console.log(`   ${tag}: effects engine ${pre} before the ad, ${x[3]} after`);
  assert.equal(x[3],pre,tag+': effects engine back to its state before the ad ('+pre+')');}}

(async()=>{browser=await pw[ENGINE].launch();console.log(`engine ${browser.browserType().name()} ${browser.version()}`);
 for(const [mode,name,reward] of [['ok','rewarded ad watched to the end',true],['cancel','rewarded ad closed early',false],['late','ad layer up before `open` (1.2 s late)',true],['noopen','ad without an `open` state',true],['error','rewarded ad fails (no fill)',false]])
  await run('R-'+mode,name+': silent from the tap, sound back after, reward '+(reward?'given':'withheld'),async()=>{
   const {ctx,page,errors}=await open(mode);
   const e0=await energy(page);let d=await samples(page);
   if(ENGINE==='chromium')assert.ok(d.s.at(-1)[1],'music playing before the ad');
   const btn=page.locator('#adEnergyButton:not([hidden])');await btn.waitFor({timeout:8000});const bb=await btn.boundingBox();
   const tapAt=await page.evaluate(()=>Math.round(performance.now()));await page.touchscreen.tap(bb.x+bb.width/2,bb.y+bb.height/2);
   await delay(mode==='late'?5500:4300);d=await samples(page);
   const close=d.calls.find(c=>c[1]==='rewarded'&&(c[2]==='close'||c[2]==='error'));assert.ok(close,'the ad ended: '+JSON.stringify(d.calls));
   if(mode!=='error')checkSilent(d,tapAt+150,close[0]-50,mode);
   checkBack(d,close[0],mode,{before:tapAt});
   const e1=await energy(page);assert.equal(e1,reward?e0+25:e0,`energy ${e0} → ${e1}`);
   assert.deepEqual(errors,[]);await ctx.close();});
 await run('R-soundoff','Sound off before the ad stays off after it',async()=>{
  const {ctx,page,errors}=await open('ok',{soundOff:true});
  const btn=page.locator('#adEnergyButton:not([hidden])');await btn.waitFor({timeout:8000});const bb=await btn.boundingBox();await page.touchscreen.tap(bb.x+bb.width/2,bb.y+bb.height/2);
  await delay(4300);const d=await samples(page);const close=d.calls.find(c=>c[1]==='rewarded'&&c[2]==='close');
  assert.deepEqual(d.s.filter(x=>x[1]),[],'music never plays with Sound off');checkBack(d,close[0],'soundoff',{music:false,before:0});
  assert.equal(await page.locator('#soundButton').innerText(),'Sound off');assert.deepEqual(errors,[]);await ctx.close();});
 for(const [mode,name] of [['ok','interstitial shown'],['error','interstitial fails']])
  await run('I-'+mode,name+': silent while open, sound back after',async()=>{
   const {ctx,page,errors}=await open(mode);
   const askAt=await page.evaluate(()=>Math.round(performance.now()));
   const r=await page.evaluate(async()=>(await import('/next/platform.mjs')).interstitial('stage_built'));
   await delay(3500);const d=await samples(page);
   const open_=d.calls.find(c=>c[1]==='interstitial'&&c[2]==='open'),end=d.calls.find(c=>c[1]==='interstitial'&&(c[2]==='close'||c[2]==='error'));
   assert.ok(end,'the interstitial ended');if(open_)checkSilent(d,open_[0]+120,end[0]-50,'interstitial');
   checkBack(d,end[0],'interstitial',{before:askAt});assert.equal(r,mode==='ok'?'shown':'skipped');assert.deepEqual(errors,[]);await ctx.close();});
 await browser.close();const bad=results.filter(r=>!r.ok);console.log(`${ENGINE}: ${results.length-bad.length}/${results.length} passed`);process.exit(bad.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
