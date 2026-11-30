// Vaultwake Merge on Playgama: the game fills the window at every size, a square one included (2026-11-30, Playgama
// Extended QA: "The background does not cover the full 1:1 viewport"; Game Requirements 1.6.1, 1.6.2, 1.6.3, 1.6.8).
// The built ZIP (dist/playgama at PG_ORIGIN) with the real Bridge 2.4.4 (?platform_id=playgama, a stand-in platform
// SDK) in the size matrix of Playgama's Responsive layout guide (square, phone portrait and landscape, tablet,
// desktop, extremes), fresh at each size and after resizing a running game. For each of Home, the board, the coast
// screen and the shop it checks, from the screenshot and the page:
//  - no empty bar: no band along any edge that is flat and dark (a plain page or frame showing through), and the
//    page's own background never shows (every edge point is covered by the game's backdrop, Home or a dialog);
//  - no browser page scroll; the board inside the window and square (the art is not stretched);
//  - the screenshots are kept in test-artifacts/v5/playgama/viewport/<engine>/ for review.
// Usage: PG_ORIGIN=http://127.0.0.1:8090 ENGINE=chromium|webkit|firefox node tests/v5-playgama-viewport-browser.cjs
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const pw=require('playwright');
const ORIGIN=process.env.PG_ORIGIN||'http://127.0.0.1:8090',ENGINE=process.env.ENGINE||'chromium',OUT=path.join('test-artifacts','v5','playgama','viewport',process.env.SHOT_TAG||ENGINE);
const SDK=fs.readFileSync(path.join(__dirname,'fixtures','playgama','playgama-sdk-stub.js'),'utf8');
const camp=()=>{const c=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','coast','coast-ch1-pre-secondary.json'),'utf8'));c.daily={day:9e6,count:1};return c;};
const SIZES=(process.env.SIZES||'640x640,1080x1080,360x360,360x640,390x844,430x932,844x390,915x412,768x1024,1024x768,800x450,1280x720,1366x768,1920x1080,412x962,962x412').split(',').map(s=>s.split('x').map(Number));
const delay=ms=>new Promise(r=>setTimeout(r,ms));const results=[];fs.mkdirSync(OUT,{recursive:true});let browser;
async function run(id,fn){try{await fn();results.push({id,ok:true});console.log(`ok ${ENGINE} ${id}`);}catch(e){results.push({id,ok:false,error:e.message});console.log(`FAIL ${ENGINE} ${id}\n  ${e.message.split('\n').slice(0,6).join('\n  ')}`);}}
// A dark, flat band along an edge: 8 px deep, at least 60 % of that edge long, mean brightness under 70, almost no
// variation (what a black or plain bar looks like; the game's backdrop and art are never like that).
async function bars(page,file,{art=false}={}){
 const buf=await page.screenshot({path:file});
 return page.evaluate(async ([b64,art])=>{
  const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);
  const W=img.width,H=img.height,dpr=W/innerWidth,d=Math.round(8*dpr),out=[];
  const band=(x,y,w,h)=>{const p=g.getImageData(x,y,w,h).data;let n=0,s=0,s2=0;for(let i=0;i<p.length;i+=16){const v=(p[i]+p[i+1]+p[i+2])/3;n++;s+=v;s2+=v*v;}const m=s/n;return {mean:m,sd:Math.sqrt(Math.max(0,s2/n-m*m))};};
  // slide along each edge in thirds; a bar is flat and dark over at least 2 of 3 segments
  const edges={left:k=>band(0,Math.floor(k*H/3),d,Math.floor(H/3)),right:k=>band(W-d,Math.floor(k*H/3),d,Math.floor(H/3)),top:k=>band(Math.floor(k*W/3),0,Math.floor(W/3),d),bottom:k=>band(Math.floor(k*W/3),H-d,Math.floor(W/3),d)};
  for(const [e,f] of Object.entries(edges)){const seg=[0,1,2].map(f),flat=seg.filter(s=>s.mean<70&&s.sd<6);if(flat.length>=2)out.push(`${e}: ${seg.map(s=>s.mean.toFixed(0)+'±'+s.sd.toFixed(1)).join(' ')}`);
   // where the coast's backdrop picture should show (the board's sides), it does: never a flat colour of any brightness
   if(art&&(e==='left'||e==='right')&&seg.filter(s=>s.sd<4).length>=2)out.push(`${e}: flat, no backdrop picture ${seg.map(s=>s.mean.toFixed(0)+'±'+s.sd.toFixed(1)).join(' ')}`);}
  return out;
 },[buf.toString('base64'),art]);
}
// what covers the window: the game's backdrop, Home or the story, visible and over the whole window (never the bare
// page). Measured from the layout, as these layers take no pointer events.
const bare=page=>page.evaluate(()=>{const W=innerWidth,H=innerHeight;
 const covers=el=>{if(!el)return false;const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity<.05||el.hidden)return false;
  const r=el.getBoundingClientRect();return r.left<=1&&r.top<=1&&r.right>=W-1&&r.bottom>=H-1&&(cs.backgroundImage!=='none'||el.id!=='backdrop');};
 return ['#backdrop','#home','#story'].some(q=>covers(document.querySelector(q)))?[]:['no full-window backdrop, Home or story layer'];});
const pageScroll=page=>page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}));
async function check(page,tag,w,h,{bareOk=false}={}){
 await delay(600);const file=path.join(OUT,`${w}x${h}-${tag}.png`);
 // the board's sides show the backdrop picture when the window is wider than the column
 const art=/board/.test(tag)&&await page.evaluate(()=>{const m=document.querySelector('main.game').getBoundingClientRect();return m.left>24&&innerWidth-m.right>24;});
 const b=await bars(page,file,{art});assert.deepEqual(b,[],`${w}x${h} ${tag}: empty bar (${path.basename(file)})`);
 if(!bareOk){const p=await bare(page);assert.deepEqual(p,[],`${w}x${h} ${tag}: the bare page shows at ${p.join(' ')}`);}
 const s=await pageScroll(page);assert.ok(s.x<=1&&s.y<=1,`${w}x${h} ${tag}: the page scrolls ${JSON.stringify(s)}`);
}
async function open(w,h,save=true){
 const ctx=await browser.newContext({viewport:{width:w,height:h}});const errors=[];
 await ctx.route('https://playgama.com/platform-sdk/v1.js',r=>r.fulfill({contentType:'text/javascript',body:SDK}));
 await ctx.route(u=>!u.href.startsWith(ORIGIN)&&!u.href.startsWith('https://playgama.com/platform-sdk/v1.js'),r=>r.abort());
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(ORIGIN+'/playgama-bridge-config.json');
 await page.evaluate(c=>{localStorage.clear();if(c)localStorage.setItem('__pgsdkSave',JSON.stringify({'vaultwake-v5-coast':JSON.stringify(c)}));},save?camp():null);
 await page.goto(ORIGIN+'/index.html?platform_id=playgama');
 return {ctx,page,errors};
}
async function toBoard(page){await page.waitForSelector('#homePlay:not([hidden])',{timeout:30000});await page.click('#homePlay');await delay(2500);
 for(const d of ['#beat','#daily'])if(await page.locator(d+'[open]').count())await page.locator(d+' .close, #beatNext').first().click().catch(()=>{});}
async function boardShape(page,tag,w,h){const r=await page.evaluate(()=>{const b=document.querySelector('#board').getBoundingClientRect(),c=document.querySelector('#board [data-index="0"]').getBoundingClientRect();return {b:[b.left,b.top,b.right,b.bottom],cw:c.width,ch:c.height};});
 assert.ok(r.b[0]>=-1&&r.b[2]<=w+1,`${w}x${h} ${tag}: the board leaves the window sideways ${r.b}`);assert.ok(Math.abs(r.cw-r.ch)<1.5,`${w}x${h} ${tag}: cells not square ${r.cw}x${r.ch}`);}

(async()=>{browser=await pw[ENGINE].launch();console.log(`engine ${browser.browserType().name()} ${browser.version()}`);
 for(const [w,h] of SIZES)await run(`${w}x${h}`,async()=>{
  const {ctx,page,errors}=await open(w,h);
  await page.waitForSelector('#homePlay:not([hidden])',{timeout:30000});await check(page,'home',w,h);
  await toBoard(page);await check(page,'board',w,h);await boardShape(page,'board',w,h);
  await page.click('#mapButton');await delay(1200);await check(page,'coast',w,h);
  await page.evaluate(()=>document.querySelector('#coastMap')?.close());await delay(300);
  await page.click('#shopButton');await delay(600);await check(page,'shop',w,h);
  assert.deepEqual(errors,[]);await ctx.close();});
 // a new player (straight to the first board) in a square window
 await run('new-640x640',async()=>{const {ctx,page,errors}=await open(640,640,false);await page.waitForSelector('#board .tile',{timeout:30000});await delay(1500);await check(page,'new',640,640);assert.deepEqual(errors,[]);await ctx.close();});
 // a running game resized through the presets (the QA tool switches sizes in place)
 await run('resize',async()=>{const {ctx,page,errors}=await open(390,844);await toBoard(page);
  for(const [w,h] of [[640,640],[1280,720],[390,844],[1080,1080],[844,390],[600,600]]){await page.setViewportSize({width:w,height:h});await delay(500);await check(page,'resized-board',w,h);await boardShape(page,'resized-board',w,h);}
  assert.deepEqual(errors,[]);await ctx.close();});
 await browser.close();const bad=results.filter(r=>!r.ok);console.log(`${ENGINE}: ${results.length-bad.length}/${results.length} passed`);process.exit(bad.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
