// Vaultwake Merge on Playgama: the platform pause (2026-11-30, Playgama Extended QA: "The game continues running when a
// system overlay is opened"). The built ZIP (dist/playgama at PG_ORIGIN) runs in an iframe of a QA-tool-like host page
// (tests/fixtures/playgama/qa-host.html) with ?platform_id=qa_tool: the REAL Bridge 2.4.4 and its real QA-tool adapter,
// which receive the platform's pause and audio state, storage and ads from the host by postMessage, as from the QA
// tool. The host is a stand-in for the QA tool, replaying the messages the adapter handles.
// Checked (the game frame sampled every 100 ms: music, effects engine, muted, paused class, running animations on the
// game's screen, the energy clock):
//  P1 a system overlay while playing (pause_state true): gameplay holds — a tap on a generator makes nothing and spends
//     no energy, a merge drag does nothing, the game's animations stop, the energy clock line stops, music and effects
//     are silent; on resume all of it goes on (the same tap and drag work, animations and clock move, sound back).
//  P2 a drag in progress when the pause comes: dropped back to its cell, no merge, no ghost left; after resume the
//     board is as before and the same drag merges.
//  P3 a platform pause during a rewarded ad, and its resume while the ad layer is still up: silent throughout (the ad
//     hold), the reward exactly once, sound only once the player is back in the game.
//  P4 pause and resume in rapid succession (20 changes in 0.4 s): ends resumed, nothing stuck, no errors, no extra
//     saves or moves.
//  P5 the page hidden (tab switch) and back: paused while hidden, resumed after.
//  P6 the player's Sound setting off: stays off through a pause and resume. P7 the platform's audio off: the game stays
//     silent after a resume until the platform turns audio on.
// Usage: PG_ORIGIN=http://127.0.0.1:8090 ENGINE=chromium|webkit|firefox node tests/v5-playgama-pause-browser.cjs
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const pw=require('playwright');
const ORIGIN=process.env.PG_ORIGIN||'http://127.0.0.1:8090',ENGINE=process.env.ENGINE||'chromium',ONLY=process.env.ONLY?.split(',');
const HOST=fs.readFileSync(path.join(__dirname,'fixtures','playgama','qa-host.html'),'utf8');
const OUT=path.join('test-artifacts','v5','playgama');
const KEY='vaultwake-v5-coast';
const camp=()=>{const c=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','coast','coast-ch1-pre-secondary.json'),'utf8'));c.daily={day:9e6,count:1};c.energy=30;c.energyAt=Date.now();return c;};
const delay=ms=>new Promise(r=>setTimeout(r,ms));const results=[];let browser;
async function open({soundOff=false}={}){
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:ENGINE==='chromium'});const page=await ctx.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await ctx.route(ORIGIN+'/__qa-host.html*',r=>r.fulfill({contentType:'text/html',body:HOST}));
 await ctx.route(u=>!u.href.startsWith(ORIGIN),r=>r.abort());
 await page.goto(ORIGIN+'/playgama-bridge-config.json');
 await page.evaluate(([k,c,off])=>{localStorage.clear();const s={[k]:JSON.stringify(c)};if(off)s['vaultwake-sound']='off';localStorage.setItem('__qaStore',JSON.stringify(s));},[KEY,camp(),soundOff]);
 await page.goto(ORIGIN+'/__qa-host.html');await delay(300);
 const game=page.frames().find(f=>f.url().includes('/index.html'));assert.ok(game,'the game frame');
 await game.waitForSelector('#homePlay:not([hidden])',{timeout:30000});
 await tap(page,game.locator('#homePlay'));await delay(2500);
 for(const d of ['#beat','#daily'])if(await game.locator(d+'[open]').count())await game.locator(d+' .close, #beatNext').first().click().catch(()=>{});
 assert.equal(await game.evaluate(()=>bridge.platform.id),'qa_tool','the real QA-tool adapter');
 await game.evaluate(async()=>{const {sfx}=await import('/next/sfx.mjs');const {platform}=await import('/next/platform.mjs');window.__s=[];
  const roots='body > main.game, body > #home, body > #story, body > #backdrop, body > dialog[id]';
  window.__anims=()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.target?.closest?.(roots)).length;
  setInterval(()=>{const st=sfx.state;window.__s.push([Math.round(performance.now()),st.playing,st.wanted,st.engine,platform.muted(),document.documentElement.classList.contains('gamePaused'),window.__anims(),document.querySelector('#energyTimer')?.textContent??'']);},100);});
 await delay(800);
 return {ctx,page,game,errors};
}
async function tap(page,loc){const b=await loc.boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);}
async function tapGame(page,game){const b=await game.locator('header .hudSpacer').boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y);}
const camp_=game=>game.evaluate(k=>JSON.parse(window.VWKV.getItem(k)),KEY);
const now=game=>game.evaluate(()=>Math.round(performance.now()));
const samples=game=>game.evaluate(()=>window.__s);
const last=async game=>(await samples(game)).at(-1);
const host=(page,f,...a)=>page.evaluate(([f,a])=>window.host[f](...a),[f,a]);
// a mouse drag from one board cell to another (the board's own pointer handlers)
async function drag(page,game,a,b,{pauseMid}={}){
 const A=await game.locator(`#board [data-index="${a}"]`).boundingBox(),Bx=await game.locator(`#board [data-index="${b}"]`).boundingBox();
 await page.mouse.move(A.x+A.width/2,A.y+A.height/2);await page.mouse.down();
 for(let k=1;k<=8;k++){await page.mouse.move(A.x+A.width/2+(Bx.x-A.x)*k/8,A.y+A.height/2+(Bx.y-A.y)*k/8);await delay(20);if(k===4&&pauseMid)await pauseMid();}
 await page.mouse.up();await delay(400);
}
async function run(id,name,fn){
 if(ONLY&&!ONLY.includes(id))return;
 try{await fn();results.push({id,ok:true});console.log(`ok ${ENGINE} ${id}: ${name}`);}
 catch(e){results.push({id,ok:false,error:e.message});console.log(`FAIL ${ENGINE} ${id}: ${name}\n  ${e.message.split('\n').slice(0,8).join('\n  ')}`);}
}
const silent=x=>!x[1]&&!x[2]&&x[4]&&x[3]!=='running';
function checkPausedWindow(s,from,to,tag){
 const w=s.filter(x=>x[0]>=from&&x[0]<=to);assert.ok(w.length>=5,tag+': samples '+w.length);
 const notPaused=w.filter(x=>!x[5]),loud=w.filter(x=>!silent(x)),moving=w.filter(x=>x[6]>0),clock=new Set(w.map(x=>x[7]));
 assert.deepEqual(notPaused,[],tag+': not paused '+JSON.stringify(notPaused[0]));
 assert.deepEqual(loud,[],tag+': sound while paused '+JSON.stringify(loud[0]));
 assert.deepEqual(moving,[],tag+': animations running while paused '+JSON.stringify(moving[0]));
 assert.equal(clock.size,1,tag+': the energy clock moved while paused '+[...clock].join(' | '));
}
async function checkResumed(game,tag,{music=true}={}){
 await delay(1600);const s=await samples(game),x=s.at(-1),w=s.slice(-12);
 assert.equal(x[5],false,tag+': still paused');assert.equal(x[4],false,tag+': still muted');assert.equal(x[2],music,tag+': music wanted = '+music);
 if(music&&ENGINE==='chromium')assert.equal(x[1],true,tag+': music playing');
 if(music&&ENGINE!=='firefox')assert.equal(x[3],'running',tag+': effects engine running');
 assert.ok(new Set(w.map(y=>y[7])).size>1,tag+': the energy clock moves again');
}

(async()=>{browser=await pw[ENGINE].launch();console.log(`engine ${browser.browserType().name()} ${browser.version()}`);
 await run('P1','a system overlay while playing: gameplay, input, animations, clock and sound hold; all go on after',async()=>{
  const {ctx,page,game,errors}=await open();
  const before=await last(game);if(ENGINE==='chromium')assert.ok(before[1],'music playing before');assert.ok(before[6]>0,'some animation running before the pause');
  const c0=await camp_(game);
  await host(page,'pause',true);const from=(await now(game))+150;await delay(500);
  // a generator tap and a merge drag while paused: nothing happens
  await tap(page,game.locator('#board [data-index="10"]'));await delay(400);
  await drag(page,game,9,32);
  await delay(1800);const to=await now(game);
  const c1=await camp_(game);assert.equal(c1.energy,c0.energy,'energy spent while paused');assert.equal(c1.moves,c0.moves,'a move while paused');assert.deepEqual(c1.board,c0.board,'the board changed while paused');
  checkPausedWindow(await samples(game),from,to,'P1');
  assert.equal(await game.evaluate(()=>bridge.platform.isPaused),true);
  await host(page,'pause',false);await checkResumed(game,'P1');
  assert.ok((await last(game))[6]>0,'animations running again');
  // the same tap and drag now work
  await tap(page,game.locator('#board [data-index="10"]'));await delay(600);
  const c2=await camp_(game);assert.ok(c2.energy<c0.energy,'a generator tap spends energy after resume');
  await drag(page,game,9,32);const c3=await camp_(game);assert.ok(c3.moves>c2.moves,'the merge drag works after resume');
  assert.deepEqual(errors,[]);await ctx.close();});

 await run('P2','a drag in progress when the pause comes: dropped back, no merge; the same drag works after',async()=>{
  const {ctx,page,game,errors}=await open();const c0=await camp_(game);
  await drag(page,game,9,32,{pauseMid:()=>host(page,'pause',true)});
  const c1=await camp_(game);assert.deepEqual(c1.board,c0.board,'merged during the pause');assert.equal(c1.moves,c0.moves);
  assert.equal(await game.locator('#board .dragging, .dragGhost').count(),0,'a drag left behind');
  await host(page,'pause',false);await delay(400);
  assert.deepEqual((await camp_(game)).board,c0.board,'the board after resume');
  await drag(page,game,9,32);assert.ok((await camp_(game)).moves>c0.moves,'the drag works after resume');
  assert.deepEqual(errors,[]);await ctx.close();});

 await run('P3','platform pause during a rewarded ad, resumed while the ad is still up: silent, reward once, sound when the player is back',async()=>{
  const {ctx,page,game,errors}=await open();const e0=(await camp_(game)).energy;
  await page.evaluate(()=>{window.host.adSteps.rewarded=[[100,'start'],[150,'layer:on'],[200,'open'],[500,'pause:on'],[1500,'pause:off'],[3000,'rewarded'],[3100,'close'],[3600,'layer:off']];});
  const btn=game.locator('#adEnergyButton:not([hidden])');
  // energy 30 hides the offer: open the shop and use its ad row instead
  if(!(await btn.count())){await tap(page,game.locator('#shopButton'));await delay(600);}
  const offer=(await btn.count())?btn:game.locator('#shop [data-ad="adEnergy"]');
  const at=await now(game);await tap(page,offer);await delay(4200);
  let s=await samples(game);const w=s.filter(x=>x[0]>=at+150);
  const loud=w.filter(x=>!silent(x));assert.deepEqual(loud,[],'sound during the ad or before the player was back '+JSON.stringify(loud[0]));
  await tapGame(page,game);await delay(1600);s=await samples(game);const x=s.at(-1);
  assert.equal(x[4],false,'muted after the player came back');if(ENGINE==='chromium')assert.equal(x[1],true,'music after');
  const e1=(await camp_(game)).energy;assert.equal(e1,e0+25,`energy ${e0} → ${e1} (+25 once)`);
  await delay(1500);assert.equal((await camp_(game)).energy,e1,'no second reward');
  assert.deepEqual(errors,[]);await ctx.close();});

 await run('P4','pause and resume in rapid succession: ends resumed, nothing stuck or doubled',async()=>{
  const {ctx,page,game,errors}=await open();const c0=await camp_(game),w0=await page.evaluate(()=>window.host.msgs.filter(m=>m[2]==='set_data_to_storage').length);
  await page.evaluate(()=>{for(let i=0;i<20;i++)setTimeout(()=>window.host.pause(i%2===0),i*20);});await delay(900);
  await checkResumed(game,'P4');const c1=await camp_(game);assert.equal(c1.moves,c0.moves);assert.deepEqual(c1.board,c0.board);
  const w1=await page.evaluate(()=>window.host.msgs.filter(m=>m[2]==='set_data_to_storage').length);
  assert.ok(w1-w0<=40,'storage writes from the pauses: '+(w1-w0));
  await tap(page,game.locator('#board [data-index="10"]'));await delay(600);assert.ok((await camp_(game)).energy<c0.energy,'input works after');
  assert.deepEqual(errors,[]);await ctx.close();});

 await run('P5','the page hidden (tab switch) and back: paused while hidden, resumed after',async()=>{
  const {ctx,page,game,errors}=await open();
  await game.evaluate(()=>{const set=v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>v?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'));};
   window.__hide=set;set(true);});
  const from=(await now(game))+150;await delay(1800);const to=await now(game);
  const s=await samples(game);const w=s.filter(x=>x[0]>=from&&x[0]<=to);
  assert.ok(w.every(x=>x[5]),'paused while hidden');assert.ok(w.every(x=>!x[1]&&!x[2]),'music off while hidden');
  await game.evaluate(()=>{window.__hide(false);delete document.hidden;delete document.visibilityState;});
  await checkResumed(game,'P5');assert.deepEqual(errors,[]);await ctx.close();});

 await run('P6','the player\'s Sound setting off stays off through a pause and resume',async()=>{
  const {ctx,page,game,errors}=await open({soundOff:true});
  await host(page,'pause',true);await delay(800);await host(page,'pause',false);
  await checkResumed(game,'P6',{music:false});const s=await samples(game);assert.ok(s.every(x=>!x[1]),'music never played');
  assert.equal(await game.locator('#soundButton').innerText(),'Sound off');assert.deepEqual(errors,[]);await ctx.close();});

 await run('P7','the platform\'s audio off: silent after a resume until the platform turns audio on',async()=>{
  const {ctx,page,game,errors}=await open();
  await host(page,'audio',false);await host(page,'pause',true);await delay(600);await host(page,'pause',false);await delay(1500);
  let x=await last(game);assert.equal(x[5],false,'resumed');assert.equal(x[4],true,'still muted: the platform audio is off');assert.equal(x[1],false,'no music');
  await host(page,'audio',true);await checkResumed(game,'P7');assert.deepEqual(errors,[]);await ctx.close();});

 await browser.close();
 const bad=results.filter(r=>!r.ok);console.log(`${ENGINE}: ${results.length-bad.length}/${results.length} passed`);
 fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,`pause-${ENGINE}.json`),JSON.stringify(results,null,1));
 process.exit(bad.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
