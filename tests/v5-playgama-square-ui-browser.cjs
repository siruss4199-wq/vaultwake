// Vaultwake Merge on Playgama: no UI overlap in square windows (2026-11-30, Extended QA: "UI overlap on 1:1 viewport";
// Game Requirements 1.6.2, 1.6.4, 1.6.8). The built ZIP (dist/playgama at PG_ORIGIN) with the real Bridge 2.4.4 and a
// stand-in platform SDK, at 360×360, 640×640, 800×800 and 1080×1080 (and a phone, 390×844, as a control). In each of
// the states a player meets: Home, Home's settings (with the sign-in row), the board, a part selected, the order
// details, the menu, the shop, the book, How to play, the daily gift, the coast screen, a confirmation, and a new
// player's first board (the guide and the story caption) — tests/fixtures/playgama/ui-overlap.js checks the layer in
// use: no control covered by something else, cut off by the window or a non-scrolling parent, or overlapping another
// control or a text (where its text actually is); no control under 24 px. Also: no page scroll, the board inside the
// window and its cells square. Screenshots of every state: test-artifacts/v5/playgama/square-ui/<engine>/.
// Usage: PG_ORIGIN=http://127.0.0.1:8090 ENGINE=chromium|webkit|firefox node tests/v5-playgama-square-ui-browser.cjs
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const pw=require('playwright');
const ORIGIN=process.env.PG_ORIGIN||'http://127.0.0.1:8090',ENGINE=process.env.ENGINE||'chromium';
const OUT=path.join('test-artifacts','v5','playgama','square-ui',process.env.SHOT_TAG||ENGINE);fs.mkdirSync(OUT,{recursive:true});
const SDK=fs.readFileSync(path.join(__dirname,'fixtures','playgama','playgama-sdk-stub.js'),'utf8');
const UI=fs.readFileSync(path.join(__dirname,'fixtures','playgama','ui-overlap.js'),'utf8');
const SIZES=(process.env.SIZES||'360x360,640x640,800x800,1080x1080,390x844').split(',').map(s=>s.split('x').map(Number));
const camp=()=>{const c=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','coast','coast-ch1-pre-secondary.json'),'utf8'));c.daily={day:9e6,count:1};c.energy=30;c.energyAt=Date.now();return c;};
const delay=ms=>new Promise(r=>setTimeout(r,ms));const results=[];let browser;
async function run(id,fn){try{await fn();results.push({id,ok:true});console.log(`ok ${ENGINE} ${id}`);}catch(e){results.push({id,ok:false,error:e.message});console.log(`FAIL ${ENGINE} ${id}\n  ${e.message.split('\n').slice(0,10).join('\n  ')}`);}}
async function open(w,h,save=true){
 const ctx=await browser.newContext({viewport:{width:w,height:h}});const errors=[];
 await ctx.route('https://playgama.com/platform-sdk/v1.js',r=>r.fulfill({contentType:'text/javascript',body:SDK}));
 await ctx.route(u=>!u.href.startsWith(ORIGIN)&&!u.href.startsWith('https://playgama.com/platform-sdk/v1.js'),r=>r.abort());
 await ctx.addInitScript(UI);const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(ORIGIN+'/playgama-bridge-config.json');
 await page.evaluate(c=>{localStorage.clear();if(c)localStorage.setItem('__pgsdkSave',JSON.stringify({'vaultwake-v5-coast':JSON.stringify(c)}));},save?camp():null);
 await page.goto(ORIGIN+'/index.html?platform_id=playgama');return {ctx,page,errors};
}
// one state: the overlap check, the screenshot, no page scroll
async function check(page,w,h,tag,bad){
 await delay(450);const r=await page.evaluate(()=>window.__uiOverlap());
 await page.screenshot({path:path.join(OUT,`${w}x${h}-${tag}.png`)});
 const sc=await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}));
 if(sc.x>1||sc.y>1)bad.push(`${tag}: the page scrolls ${JSON.stringify(sc)}`);
 for(const f of r.findings)bad.push(`${tag}: ${f.kind} ${f.a}${f.b?' × '+f.b:''}${f.by?' by '+f.by:''}${f.px?' '+f.px.join('×')+' px':''}${f.size?' '+f.size.join('×')+' px':''}`);
 return r;
}
const closeAll=page=>page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
async function boardInWindow(page,w,h,tag,bad){const b=await page.evaluate(()=>{const r=document.querySelector('#board').getBoundingClientRect(),c=document.querySelector('#board [data-index="0"]').getBoundingClientRect();return {r:[r.left,r.top,r.right,r.bottom],cw:c.width,ch:c.height};});
 if(b.r[0]<-1||b.r[1]<-1||b.r[2]>w+1||b.r[3]>h+1)bad.push(`${tag}: the board leaves the window ${b.r.map(Math.round)}`);
 if(Math.abs(b.cw-b.ch)>1.5)bad.push(`${tag}: cells not square ${b.cw}×${b.ch}`);}

(async()=>{browser=await pw[ENGINE].launch();console.log(`engine ${browser.browserType().name()} ${browser.version()}`);
 for(const [w,h] of SIZES)await run(`${w}x${h}`,async()=>{
  const bad=[];const {ctx,page,errors}=await open(w,h);
  await page.waitForSelector('#homePlay:not([hidden])',{timeout:30000});await check(page,w,h,'home',bad);
  await page.click('#homeSettings');await page.waitForSelector('#menu[open]');await check(page,w,h,'home-settings',bad);await closeAll(page);
  await page.click('#homePlay');await delay(2500);for(const d of ['#beat','#daily'])if(await page.locator(d+'[open]').count())await page.locator(d+' .close, #beatNext').first().click().catch(()=>{});
  await check(page,w,h,'board',bad);await boardInWindow(page,w,h,'board',bad);
  await page.click('#board [data-index="9"]');await check(page,w,h,'part-selected',bad);
  if(await page.locator('#orderDetails:not([hidden])').count()){await page.click('#orderDetails');await check(page,w,h,'order-details',bad);await page.click('#orderDetails').catch(()=>{});await delay(300);}
  await page.click('#menuButton');await page.waitForSelector('#menu[open]');await check(page,w,h,'menu',bad);
  await page.click('#newGame');await page.waitForSelector('#confirmBox[open]');await check(page,w,h,'confirm',bad);await closeAll(page);
  await page.click('#shopButton');await page.waitForSelector('#shop[open]');await check(page,w,h,'shop',bad);await closeAll(page);
  await page.click('#bookButton');await page.waitForSelector('#book[open]');await check(page,w,h,'book',bad);await closeAll(page);
  const help=page.locator('button:visible').filter({hasText:/^How to play$/}).first();if(await help.count()){await help.click();await delay(400);await check(page,w,h,'how-to-play',bad);await closeAll(page);}
  if(await page.locator('#dailyButton:not([hidden])').count()){await page.click('#dailyButton').catch(()=>{});await delay(400);if(await page.locator('#daily[open]').count()){await check(page,w,h,'daily-gift',bad);await closeAll(page);}}
  await page.click('#mapButton');await page.waitForSelector('#coastMap[open]');await delay(900);await check(page,w,h,'coast',bad);await closeAll(page);
  assert.deepEqual(errors,[],'page errors');await ctx.close();
  // a new player: the guide and the story caption
  {const {ctx,page,errors}=await open(w,h,false);await page.waitForSelector('#board .tile',{timeout:30000});await delay(2500);
   await check(page,w,h,'first-board',bad);await boardInWindow(page,w,h,'first-board',bad);assert.deepEqual(errors,[],'page errors (new player)');await ctx.close();}
  assert.deepEqual(bad,[],`${w}x${h}`);
 });
 await browser.close();const fail=results.filter(r=>!r.ok);console.log(`${ENGINE}: ${results.length-fail.length}/${results.length} passed`);process.exit(fail.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
