// Vaultwake Merge on Playgama: sound during ads with the REAL Bridge 2.4.4.
//  2026-11-29 (Playgama QA of 5087987-audio): the music went on under the rewarded ad.
//  2026-11-30 (Playgama QA of bd2e78b-admute): the music stopped at the start of the rewarded ad, then came back
//  while the ad layer was still on screen, and the game already said "The ad was interrupted: no reward" under it.
// The built ZIP (dist/playgama at PG_ORIGIN) runs with ?platform_id=playgama, so the Bridge uses its real Playgama
// adapter (ad state mapping, pause/audio aggregation); only the platform's own SDK (playgama.com/platform-sdk/v1.js)
// is a stand-in, tests/fixtures/playgama/playgama-sdk-stub.js, which replays ad event sequences and draws an ad layer
// (a full-screen element that takes the player's taps). It is not the real platform: these tests show how the game
// reacts to each sequence, including ones that end early while the layer is still up; they do not show which
// sequence Playgama sends (the game's own trace, window.vwAdTrace(), records that on the real platform).
//
// Two hosts:
//  - page:  the game is the page (an SDK-injected layer lies inside it);
//  - frame: a QA-tool-like page holds the game in an iframe and draws the ad layer itself, over the iframe.
// For every case the game's sound and its status line are sampled every 100 ms. Checked:
//  - silent from the player's tap on a rewarded offer for as long as the ad layer is up, whatever ad states arrive
//    (an early `closed` or `failed`, an interstitial state, the page hidden for a moment): music paused, the
//    sound-effect engine suspended, platform.muted() true;
//  - no result line ("interrupted", "unavailable", "received") while the layer is up;
//  - still silent after the layer goes until the player is back in the game (a tap on the game): an ad state alone
//    never brings the sound back, as the game cannot see whether the layer is gone;
//  - after that tap (within 1.5 s): platform.muted() false, music wanted again (and playing in Chromium), the
//    effects engine as it was before the ad (running in Chromium and WebKit);
//  - the reward exactly when the Bridge reported `rewarded`, nothing otherwise; the player's Sound setting kept;
//  - interstitials: silent while open and after, until the player is back; a failed one changes nothing.
// Usage: PG_ORIGIN=http://127.0.0.1:8090 ENGINE=chromium|webkit|firefox node tests/v5-playgama-real-bridge-ads-browser.cjs
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const pw=require('playwright');
const ORIGIN=process.env.PG_ORIGIN||'http://127.0.0.1:8090',ENGINE=process.env.ENGINE||'chromium';
const SDK=fs.readFileSync(path.join(__dirname,'fixtures','playgama','playgama-sdk-stub.js'),'utf8');
const OUT=path.join('test-artifacts','v5','playgama');
const HOST=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#123}iframe{border:0;width:100%;height:100%;display:block}
#layer{position:fixed;inset:0;z-index:9;display:none;place-items:center;background:rgba(0,0,0,.85);color:#fff;font:32px sans-serif}</style>
<iframe id="game" src="/index.html?platform_id=playgama" allow="autoplay; fullscreen"></iframe><div id="layer">AD</div>
<script>addEventListener('message',e=>{if(e.data&&'pgsdkLayer' in e.data)document.getElementById('layer').style.display=e.data.pgsdkLayer?'grid':'none';});</script>`;
const camp=()=>{const c=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','coast','coast-ch1-pre-secondary.json'),'utf8'));c.daily={day:9e6,count:1};c.energy=1;c.energyAt=Date.now();return c;};
const delay=ms=>new Promise(r=>setTimeout(r,ms));const results=[],traces=[];let browser;
const RESULT=/interrupted|unavailable|received/i;

async function open({mode='ok',script=null,host='page',soundOff=false}){
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:ENGINE==='chromium'});const page=await ctx.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await ctx.route('https://playgama.com/platform-sdk/v1.js',r=>r.fulfill({contentType:'text/javascript',body:SDK}));
 await ctx.route(ORIGIN+'/__qa-host.html',r=>r.fulfill({contentType:'text/html',body:HOST}));
 await ctx.route(u=>!u.href.startsWith(ORIGIN)&&!u.href.startsWith('https://playgama.com/platform-sdk/v1.js'),r=>r.abort());
 await page.goto(ORIGIN+'/playgama-bridge-config.json');
 await page.evaluate(([c,m,s,off])=>{localStorage.clear();localStorage.setItem('__pgsdkMode',m);if(s)localStorage.setItem('__pgsdkScript',JSON.stringify(s));
  const save={'vaultwake-v5-coast':JSON.stringify(c)};if(off)save['vaultwake-sound']='off';localStorage.setItem('__pgsdkSave',JSON.stringify(save));},[camp(),mode,script,soundOff]);
 let game=page;
 if(host==='frame'){await page.goto(ORIGIN+'/__qa-host.html');await delay(300);game=page.frames().find(f=>f.url().includes('/index.html'));assert.ok(game,'the game iframe');}
 else await page.goto(ORIGIN+'/index.html?platform_id=playgama');
 await game.waitForSelector('#homePlay:not([hidden])',{timeout:30000});
 await tap(page,game.locator('#homePlay'));await delay(2500);
 for(const d of ['#beat','#daily'])if(await game.locator(d+'[open]').count())await game.locator(d+' .close, #beatNext').first().click().catch(()=>{});
 assert.equal(await game.evaluate(()=>bridge.platform.id),'playgama','the real Playgama adapter');
 // the sampler: [ms, music playing, music wanted, engine state, muted, status line, ad layer up]
 await game.evaluate(async()=>{const {sfx}=await import('/next/sfx.mjs');const {platform}=await import('/next/platform.mjs');window.__s=[];
  setInterval(()=>{const st=sfx.state;window.__s.push([Math.round(performance.now()),st.playing,st.wanted,st.engine,platform.muted(),document.querySelector('#message')?.textContent??'',!!window.__pgsdk.layer]);},100);});
 await delay(700);
 return {ctx,page,game,errors};
}
async function tap(page,loc){const b=await loc.boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);}
// The player back in the game: a tap on the empty middle of the header (no action of its own).
async function tapGame(page,game){const b=await game.locator('header .hudSpacer').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y);}
const now=game=>game.evaluate(()=>Math.round(performance.now()));
const samples=game=>game.evaluate(()=>({s:window.__s,calls:window.__pgsdk.calls}));
const energy=game=>game.evaluate(()=>JSON.parse(window.VWKV.getItem('vaultwake-v5-coast')).energy);
async function run(id,name,fn){
 try{await fn();results.push({id,ok:true});console.log(`ok ${ENGINE} ${id}: ${name}`);}
 catch(e){results.push({id,ok:false,error:e.message});console.log(`FAIL ${ENGINE} ${id}: ${name}\n  ${e.message.split('\n').slice(0,8).join('\n  ')}`);}
}
const between=(d,from,to)=>d.s.filter(x=>x[0]>=from&&x[0]<=to);
const loud=x=>x[1]||x[2]||!x[4]||x[3]==='running';
// The ad's whole life on screen and after it, up to the player's tap: silent, and no result line under the layer.
function checkSilent(d,from,to,tag){const w=between(d,from,to);assert.ok(w.length>=3,tag+': samples '+w.length);
 const t=x=>x[0]-from+150,under=w.filter(x=>x[6]&&loud(x)),said=w.filter(x=>x[6]&&RESULT.test(x[5])),after=w.filter(x=>!x[6]&&loud(x));
 const msg=[under.length&&`sound with the ad layer up: ${under.length} samples from ${t(under[0])} ms after the tap ${JSON.stringify(under[0])}`,
  said.length&&`result line under the ad layer from ${t(said[0])} ms: "${said[0][5]}"`,
  after.length&&`sound back before the player's tap (layer gone): from ${t(after[0])} ms ${JSON.stringify(after[0])}`].filter(Boolean);
 assert.deepEqual(msg,[],tag);}
const engineBefore=(d,before)=>{const w=d.s.filter(x=>x[0]<before);return w.length?w.at(-1)[3]:null;};
// After the player's tap: sound back as before the ad (the player's Sound setting kept).
function checkBack(d,tapAt,before,tag,{music=true}={}){
 const w=d.s.filter(x=>x[0]>=tapAt+1500);assert.ok(w.length,tag+': no samples after the tap');const x=w[0];
 assert.equal(x[4],false,tag+': still muted after the player came back');assert.equal(x[2],music,tag+': music wanted after = '+music);
 if(music&&ENGINE==='chromium')assert.equal(x[1],true,tag+': music playing again');
 if(music){const pre=engineBefore(d,before);if(ENGINE!=='firefox')assert.equal(pre,'running',tag+': effects engine running before the ad');
  assert.equal(x[3],pre,tag+': effects engine back to its state before the ad ('+pre+')');}
 return x;}
async function trace(game,id){const t=await game.evaluate(()=>window.vwAdTrace?.()??'(no trace in this build)');traces.push(`### ${ENGINE} ${id}\n${t}\n`);}
// One rewarded ad: tap the offer, wait for the ad layer to go (and the last ad state), check the silence, tap the
// game, check the sound, the result line and the reward.
async function rewardedCase(id,name,opts,{reward,result,music=true}){
 await run(id,name,async()=>{
  const {ctx,page,game,errors}=await open(opts);
  const e0=await energy(game);let d=await samples(game);
  if(ENGINE==='chromium'&&music)assert.ok(d.s.at(-1)[1],'music playing before the ad');
  const btn=game.locator('#adEnergyButton:not([hidden])');await btn.waitFor({timeout:8000});
  const tapAt=await now(game);await tap(page,btn);
  // until the layer is gone and the ad's last state is in
  for(let i=0;i<120;i++){await delay(100);d=await samples(game);const last=d.calls.at(-1);
   if(!d.s.at(-1)[6]&&d.calls.some(c=>c[1]==='call')&&(await now(game))-(last?.[0]??0)>1200)break;}
  await delay(800);const before=await now(game);
  d=await samples(game);checkSilent(d,tapAt+150,before,id);
  const backAt=await now(game);await tapGame(page,game);await delay(1900);d=await samples(game);
  const x=checkBack(d,backAt,tapAt,id,{music});
  if(result)assert.match(x[5],result,id+': result line');
  const e1=await energy(game);assert.equal(e1,reward?e0+25:e0,`${id}: energy ${e0} → ${e1}`);
  assert.deepEqual(errors,[]);await trace(game,id);await ctx.close();});
}

(async()=>{browser=await pw[ENGINE].launch();console.log(`engine ${browser.browserType().name()} ${browser.version()}`);
 const GOT=/\+25 energy received/,SKIP=/interrupted/,NONE=/unavailable/;
 // 2026-11-29 presets (the layer up from 150 ms to the close)
 await rewardedCase('R-ok','rewarded ad watched to the end: reward given',{mode:'ok'},{reward:true,result:GOT});
 await rewardedCase('R-cancel','rewarded ad closed early: reward withheld',{mode:'cancel'},{reward:false,result:SKIP});
 await rewardedCase('R-late','ad layer up before `open` (1.2 s late): reward given',{mode:'late'},{reward:true,result:GOT});
 await rewardedCase('R-noopen','ad without an `open` state: reward given',{mode:'noopen'},{reward:true,result:GOT});
 await rewardedCase('R-error','rewarded ad fails (no fill): reward withheld',{mode:'error'},{reward:false,result:NONE});
 await rewardedCase('R-soundoff','Sound off before the ad stays off after it',{mode:'ok',soundOff:true},{reward:true,result:GOT,music:false});
 // 2026-11-30: the QA report: early `closed`/`failed` while the ad layer stays on screen, in a QA-tool-like host
 const R=steps=>({rewarded:steps});
 await rewardedCase('QA-early-close','`closed` (no `open`) 0.3 s in, layer up 4.5 s: silent, no result under it',
  {host:'frame',script:R([[150,'layer:on'],[450,'close'],[4500,'layer:off']])},{reward:false,result:SKIP});
 await rewardedCase('QA-early-close-in-page','the same with the layer inside the game page',
  {host:'page',script:R([[150,'layer:on'],[450,'close'],[4500,'layer:off']])},{reward:false,result:SKIP});
 await rewardedCase('QA-open-early-close','`open` then `closed` 0.5 s later, layer up 4.5 s',
  {host:'frame',script:R([[150,'layer:on'],[200,'open'],[700,'close'],[4500,'layer:off']])},{reward:false,result:SKIP});
 await rewardedCase('QA-early-fail-then-ad','`failed` 0.3 s in, then the ad: open, rewarded, close',
  {host:'frame',script:R([[150,'layer:on'],[450,'error:no_fill'],[1500,'open'],[3500,'rewarded'],[3800,'close'],[3800,'layer:off']])},{reward:true,result:GOT});
 await rewardedCase('QA-early-fail-no-ad','`failed` 0.3 s in, layer up 3 s, no ad',
  {host:'frame',script:R([[150,'layer:on'],[450,'error:no_fill'],[3000,'layer:off']])},{reward:false,result:NONE});
 await rewardedCase('QA-interstitial-crosstalk','interstitial `failed`, `opened`, `closed` while the rewarded ad loads and plays',
  {host:'frame',script:R([[150,'layer:on'],[300,'other:error'],[600,'other:open'],[900,'other:close'],[1500,'open'],[2200,'other:error'],[3500,'rewarded'],[3800,'close'],[3800,'layer:off']])},{reward:true,result:GOT});
 await rewardedCase('QA-hidden-blip','the page hidden for 0.3 s as the ad starts; then open, rewarded, close',
  {host:'frame',script:R([[150,'layer:on'],[160,'hidden:300'],[600,'open'],[3000,'rewarded'],[3300,'close'],[3300,'layer:off']])},{reward:true,result:GOT});
 // interstitials
 for(const [mode,name,want] of [['ok','interstitial shown','shown'],['error','interstitial fails','skipped']])
  await run('I-'+mode,name+': silent while up and until the player is back',async()=>{
   const {ctx,page,game,errors}=await open({mode});
   const askAt=await now(game);
   const r=await game.evaluate(async()=>(await import('/next/platform.mjs')).interstitial('stage_built'));
   await delay(2500);const before=await now(game);let d=await samples(game);
   checkSilent(d,askAt+120,before,'interstitial');
   const backAt=await now(game);await tapGame(page,game);await delay(1900);d=await samples(game);
   checkBack(d,backAt,askAt,'interstitial');assert.equal(r,want);assert.deepEqual(errors,[]);await trace(game,'I-'+mode);await ctx.close();});
 await browser.close();
 fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,`ad-trace-${ENGINE}.txt`),traces.join('\n'));
 const bad=results.filter(r=>!r.ok);console.log(`${ENGINE}: ${results.length-bad.length}/${results.length} passed`);process.exit(bad.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
