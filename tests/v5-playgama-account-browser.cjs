// Vaultwake Merge on Playgama: the optional sign-in (2026-11-30, Extended QA: "No sign-in option found"). The built ZIP
// (dist/playgama at PG_ORIGIN) with the REAL Bridge 2.4.4 and its real Playgama adapter (?platform_id=playgama); the
// platform SDK is a stand-in (tests/fixtures/playgama/playgama-sdk-stub.js) with a guest and an account whose cloud
// saves are kept apart, as the platform keeps them. Q cases use the Bridge's QA-tool adapter (qa-host.html).
// Checked:
//  S1 unsupported host: no Sign in anywhere; S2 supported guest: Sign in in the menu from the board and from Home's
//     settings, never shown by itself at launch;
//  S3 sign-in, empty account: the guest camp is copied to the account (read back), the guest's own save untouched,
//     "Signed in as Test Player", play and saving go on, a reload continues the same camp from the account;
//  S4 cancelled, S5 failed, S6 stuck (times out): a notice, still a guest, nothing written to an account, the camp
//     keeps saving to the guest as before, play goes on;
//  S7/S8 an account with a different camp: the player chooses; the account's camp (reload) or this device's; the
//     other camp is kept aside in the account (Kept camps), nothing overwritten, the guest's save untouched;
//  S9 already signed in at launch: no Sign in, "Signed in as";
//  Q1/Q2 the QA tool's adapter: sign-in supported and succeeding / failing.
// Usage: PG_ORIGIN=http://127.0.0.1:8090 ENGINE=chromium|webkit|firefox node tests/v5-playgama-account-browser.cjs
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const pw=require('playwright');
const ORIGIN=process.env.PG_ORIGIN||'http://127.0.0.1:8090',ENGINE=process.env.ENGINE||'chromium',ONLY=process.env.ONLY?.split(',');
const SDK=fs.readFileSync(path.join(__dirname,'fixtures','playgama','playgama-sdk-stub.js'),'utf8');
const HOST=fs.readFileSync(path.join(__dirname,'fixtures','playgama','qa-host.html'),'utf8');
const OUT=path.join('test-artifacts','v5','playgama','account',ENGINE);fs.mkdirSync(OUT,{recursive:true});
const KEY='vaultwake-v5-coast';
const base=()=>JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','coast','coast-ch1-pre-secondary.json'),'utf8'));
const camp=coins=>{const c=base();c.daily={day:9e6,count:1};c.coins=coins;c.energy=30;c.energyAt=Date.now();return c;};
const delay=ms=>new Promise(r=>setTimeout(r,ms));const results=[];let browser;
async function run(id,name,fn){if(ONLY&&!ONLY.includes(id))return;
 try{await fn();results.push({id,ok:true});console.log(`ok ${ENGINE} ${id}: ${name}`);}
 catch(e){results.push({id,ok:false,error:e.message});console.log(`FAIL ${ENGINE} ${id}: ${name}\n  ${e.message.split('\n').slice(0,8).join('\n  ')}`);}}
// guest/account: the platform's two cloud saves; auth: the stand-in's authorizeUser mode; authed: signed in at launch
async function open({guest={[KEY]:camp(320)},account={},auth='success',authed=false,timeout=null}={}){
 const ctx=await browser.newContext({viewport:{width:390,height:844}});const page=await ctx.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await ctx.route('https://playgama.com/platform-sdk/v1.js',r=>r.fulfill({contentType:'text/javascript',body:SDK}));
 await ctx.route(u=>!u.href.startsWith(ORIGIN)&&!u.href.startsWith('https://playgama.com/platform-sdk/v1.js'),r=>r.abort());
 await page.goto(ORIGIN+'/playgama-bridge-config.json');
 const ser=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==='string'?v:JSON.stringify(v)]));
 await page.evaluate(([g,a,m,au])=>{localStorage.clear();localStorage.setItem('__pgsdkSave',JSON.stringify(g));localStorage.setItem('__pgsdkAccountSave',JSON.stringify(a));localStorage.setItem('__pgsdkAuth',m);if(au)localStorage.setItem('__pgsdkAuthed','1');},[ser(guest),ser(account),auth,authed]);
 if(timeout)await page.addInitScript(t=>{window.VW_AUTH_TIMEOUT=t;},timeout);
 await page.goto(ORIGIN+'/index.html?platform_id=playgama');
 await page.waitForSelector('#homePlay:not([hidden])',{timeout:30000});
 return {ctx,page,errors};
}
const stores=page=>page.evaluate(()=>({guest:JSON.parse(localStorage.getItem('__pgsdkSave')||'{}'),account:JSON.parse(localStorage.getItem('__pgsdkAccountSave')||'{}')}));
const coinsOf=raw=>raw?JSON.parse(raw).coins:null;
async function toBoard(page){await page.click('#homePlay');await delay(2500);for(const d of ['#beat','#daily'])if(await page.locator(d+'[open]').count())await page.locator(d+' .close, #beatNext').first().click().catch(()=>{});}
async function openMenu(page,from='board'){if(await page.locator('#menu[open]').count()){await delay(200);return;}if(from==='home')await page.click('#homeSettings');else await page.click('#menuButton');await page.waitForSelector('#menu[open]');await delay(200);}
const closeMenu=page=>page.evaluate(()=>document.querySelector('#menu')?.close());
const signInButton=page=>page.locator('#menu [data-account="signin"]');
async function confirmText(page){await page.waitForSelector('#confirmBox[open]',{timeout:10000});return (await page.locator('#confirmBox').innerText()).replace(/\s+/g,' ');}
const okConfirm=page=>page.click('#confirmBox [data-yes]');
// a move that saves: a generator tap (cell 10 of the fixture)
async function move(page){await closeMenu(page);await page.click('#board [data-index="10"]');await delay(400);await page.evaluate(()=>window.VWKV.flush());await delay(600);}

(async()=>{browser=await pw[ENGINE].launch();console.log(`engine ${browser.browserType().name()} ${browser.version()}`);
 await run('S1','unsupported host: no Sign in anywhere',async()=>{
  const {ctx,page,errors}=await open({auth:'unsupported'});
  await openMenu(page,'home');assert.equal(await page.locator('#accountBox').count(),0,'Sign in on Home settings');await closeMenu(page);
  await toBoard(page);await openMenu(page);assert.equal(await page.locator('#accountBox').count(),0,'Sign in in the menu');
  assert.deepEqual(errors,[]);await ctx.close();});

 await run('S2','supported guest: Sign in in the menu from Home and the board; nothing at launch',async()=>{
  const {ctx,page,errors}=await open();
  assert.equal(await page.locator('#confirmBox[open]').count(),0,'a prompt at launch');
  await openMenu(page,'home');assert.equal(await signInButton(page).count(),1,'Sign in from Home settings');await page.screenshot({path:path.join(OUT,'S2-home-menu.png')});await closeMenu(page);
  await toBoard(page);await openMenu(page);assert.equal(await signInButton(page).count(),1,'Sign in from the board menu');
  assert.match(await page.locator('#accountBox').innerText(),/Optional/);await page.screenshot({path:path.join(OUT,'S2-board-menu.png')});
  assert.deepEqual(errors,[]);await ctx.close();});

 await run('S3','sign-in with an empty account: the camp is copied and read back, play and saving go on, reload continues it',async()=>{
  const {ctx,page,errors}=await open({guest:{[KEY]:camp(320),'vaultwake-sound':'off'}});
  await toBoard(page);const g0=(await stores(page)).guest;
  await openMenu(page);await signInButton(page).click();
  const t=await confirmText(page);assert.match(t,/Signed in as Test Player/);assert.match(t,/saved with your Playgama account/);await okConfirm(page);
  let s=await stores(page);assert.equal(coinsOf(s.account[KEY]),320,'the account has the camp');assert.equal(s.account['vaultwake-sound'],'off');
  assert.deepEqual(s.guest,g0,'the guest save is untouched');
  await openMenu(page);assert.match(await page.locator('#accountBox').innerText(),/Signed in as Test Player/);assert.equal(await signInButton(page).count(),0);
  await page.screenshot({path:path.join(OUT,'S3-signed-in.png')});
  await move(page);s=await stores(page);assert.notEqual(s.account[KEY],undefined);assert.ok(JSON.parse(s.account[KEY]).moves>JSON.parse(g0[KEY]).moves,'the move saved to the account');
  assert.deepEqual(s.guest,g0,'nothing more to the guest');
  await page.reload();await page.waitForSelector('#homePlay:not([hidden])',{timeout:30000});await toBoard(page);
  const after=await page.evaluate(k=>JSON.parse(window.VWKV.getItem(k)),KEY),saved=JSON.parse(s.account[KEY]);
  assert.equal(after.coins,saved.coins,'reload continues the account camp (coins)');assert.ok(after.moves>=saved.moves,`reload continues the account camp (moves ${saved.moves} → ${after.moves})`);
  assert.deepEqual(errors,[]);await ctx.close();});

 for(const [id,auth,name,re,timeout] of [['S4','cancel','cancelled',/Sign-in cancelled/],['S5','error','fails',/did not finish/],['S6','stuck','is stuck (times out)',/did not finish/,3000]])
  await run(id,`sign-in ${name}: a notice, still a guest, nothing to an account, saving goes on`,async()=>{
   const {ctx,page,errors}=await open({auth,timeout});await toBoard(page);
   await openMenu(page);await signInButton(page).click();
   if(auth==='stuck'){await delay(800);await closeMenu(page);await page.click('#board [data-index="10"]');}  // playable meanwhile
   const t=await confirmText(page);assert.match(t,re);await okConfirm(page);
   await openMenu(page);assert.equal(await signInButton(page).count(),1,'Sign in offered again');
   await move(page);const s=await stores(page);assert.deepEqual(s.account,{},'nothing written to an account');
   assert.ok(JSON.parse(s.guest[KEY]).moves>base().moves,'the camp keeps saving to the guest');
   assert.deepEqual(errors,[]);await ctx.close();});

 const conflict=async(id,choice)=>run(id,`account with another camp, the player picks ${choice==='guest'?'this device\'s':'the account\'s'} camp; the other is kept aside`,async()=>{
  const {ctx,page,errors}=await open({guest:{[KEY]:camp(320)},account:{[KEY]:camp(777),[KEY+'-kept']:camp(999)}});
  await toBoard(page);const before=await stores(page);
  await openMenu(page);await signInButton(page).click();
  const t=await confirmText(page);assert.match(t,/Which camp do you want to play/);assert.match(t,/kept aside/);await page.screenshot({path:path.join(OUT,id+'-choice.png')});
  await page.click(choice==='guest'?'#confirmBox [data-yes]':'#confirmBox [data-no]');
  if(choice==='account'){const t2=await confirmText(page);assert.match(t2,/Loading your account's camp/);const nav=page.waitForNavigation({timeout:15000});await okConfirm(page);await nav;
   await page.waitForSelector('#homePlay:not([hidden])',{timeout:30000});await toBoard(page);}
  else{const t2=await confirmText(page);assert.match(t2,/this device's camp/);await okConfirm(page);}
  const s=await stores(page),acc=s.account,kept=Object.entries(acc).filter(([k])=>/-kept(-\d+)?$/.test(k)).map(([,v])=>coinsOf(v)).sort();
  assert.deepEqual(s.guest,before.guest,'the guest save is untouched');
  assert.equal(coinsOf(acc[KEY+'-kept']),999,'the account\'s kept camp is not overwritten');
  if(choice==='guest'){assert.equal(coinsOf(acc[KEY]),320,'this device\'s camp is played');assert.deepEqual(kept,[777,999],'the account camp kept aside');}
  else{assert.equal(coinsOf(acc[KEY]),777,'the account camp is played');assert.deepEqual(kept,[320,999],'this device\'s camp kept aside');
   assert.equal(await page.evaluate(k=>JSON.parse(window.VWKV.getItem(k)).coins,KEY),777,'the game shows the account camp');}
  await closeMenu(page);await openMenu(page);assert.match(await page.locator('#accountBox').innerText(),/Signed in as Test Player/);
  const keptBtn=page.locator('#keptButton:not([hidden])');assert.equal(await keptBtn.count(),1,'Kept camps in the menu');
  assert.deepEqual(errors,[]);await ctx.close();});
 await conflict('S7','account');await conflict('S8','guest');

 await run('S9','already signed in at launch: no Sign in, the account state shown',async()=>{
  const {ctx,page,errors}=await open({authed:true,account:{[KEY]:camp(555)},guest:{}});await toBoard(page);
  await openMenu(page);assert.equal(await signInButton(page).count(),0);assert.match(await page.locator('#accountBox').innerText(),/Signed in as Test Player/);
  assert.equal(await page.evaluate(k=>JSON.parse(window.VWKV.getItem(k)).coins,KEY),555);assert.deepEqual(errors,[]);await ctx.close();});

 for(const [id,auth] of [['Q1','success'],['Q2','fail']])
  await run(id,`the QA tool's adapter: sign-in ${auth==='success'?'succeeds':'fails'}`,async()=>{
   const ctx=await browser.newContext({viewport:{width:390,height:844}});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await ctx.route(ORIGIN+'/__qa-host.html*',r=>r.fulfill({contentType:'text/html',body:HOST}));
   await page.goto(ORIGIN+'/playgama-bridge-config.json');
   await page.evaluate(([k,c])=>{localStorage.clear();localStorage.setItem('__qaStore',JSON.stringify({[k]:JSON.stringify(c)}));},[KEY,camp(320)]);
   await page.goto(ORIGIN+`/__qa-host.html?features=isInterstitialSupported,isRewardedSupported,isPlayerAuthorizationSupported&auth=${auth}`);await delay(300);
   const game=page.frames().find(f=>f.url().includes('/index.html'));await game.waitForSelector('#homePlay:not([hidden])',{timeout:30000});
   await game.click('#homePlay');await delay(2500);for(const d of ['#beat','#daily'])if(await game.locator(d+'[open]').count())await game.locator(d+' .close, #beatNext').first().click().catch(()=>{});
   await game.click('#menuButton');await game.waitForSelector('#menu [data-account="signin"]');await game.click('#menu [data-account="signin"]');
   await game.waitForSelector('#confirmBox[open]',{timeout:10000});const t=(await game.locator('#confirmBox').innerText()).replace(/\s+/g,' ');
   assert.match(t,auth==='success'?/Signed in as QA Player/:/did not finish|cancelled/);await game.click('#confirmBox [data-yes]');
   assert.equal(JSON.parse(await page.evaluate(k=>window.host.store[k],KEY)).coins,320,'the camp is still there');
   assert.deepEqual(errors,[]);await ctx.close();});

 await browser.close();const bad=results.filter(r=>!r.ok);console.log(`${ENGINE}: ${results.length-bad.length}/${results.length} passed`);process.exit(bad.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
