// UI overlap check, run in the game page (tests/v5-playgama-square-ui-browser.cjs). window.__uiOverlap() looks at the
// layer the player is using (the topmost open dialog, else the screen behind) and reports, for every visible
// control (button, link, [role=button], input, board cell) and every visible text block:
//  - covered: the control's centre is not the control (something else is on top of it);
//  - clipped: a control cut off by the window, or by a parent that hides overflow and does not scroll, so part of it
//    cannot be seen or reached (a control inside a scrolling area may be out of view: it can be scrolled to);
//  - overlap: two controls, or a control and a text block (where its text is), that intersect by more than 3 px both
//    ways, where neither contains the other;
//  - tiny: a control smaller than 24×24 px (Playgama's guide asks for about 44 px; 24 is the hard floor here).
// Each finding names both elements by a short CSS path, so a test can say what collides with what.
(()=>{
 const name=el=>{if(!el||el===document.body)return 'body';const p=[];for(let e=el;e&&e!==document.body&&p.length<3;e=e.parentElement){
  let s=e.tagName.toLowerCase();if(e.id)s+='#'+e.id;else if(e.classList.length)s+='.'+[...e.classList].slice(0,2).join('.');if(e.dataset?.index)s+=`[data-index="${e.dataset.index}"]`;p.unshift(s);if(e.id)break;}return p.join(' > ');};
 const visible=el=>{if(!el.isConnected||el.closest('[hidden],[inert]')&&!el.closest('dialog[open]'))return false;
  for(let e=el;e;e=e.parentElement){const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity<0.05)return false;}
  const r=el.getBoundingClientRect();return r.width>1&&r.height>1;};
 const scroller=el=>{for(let e=el.parentElement;e&&e!==document.documentElement;e=e.parentElement){const cs=getComputedStyle(e);
  if(/(auto|scroll)/.test(cs.overflowY+cs.overflowX)&&(e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1))return e;}return null;};
 const clipper=el=>{for(let e=el.parentElement;e&&e!==document.documentElement;e=e.parentElement){const cs=getComputedStyle(e);if(/(hidden|clip)/.test(cs.overflowX+cs.overflowY))return e;}return null;};
 window.__uiOverlap=({minSize=24,slack=3}={})=>{
  const W=innerWidth,H=innerHeight,dialogs=[...document.querySelectorAll('dialog[open]')];
  // the dialog on top: the one whose own centre hits itself (dialogs stack in the order they were opened, not in
  // the page's order)
  const onTop=d=>{const r=d.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+Math.min(r.height/2,40));return hit&&d.contains(hit);};
  const layer=dialogs.filter(onTop).at(-1)??dialogs.at(-1)??document.body;
  const CONTROL='button,a[href],[role="button"],input,select,textarea,#board [data-index]';
  const controls=[...layer.querySelectorAll(CONTROL)].filter(visible).filter(el=>!el.closest('[aria-hidden="true"]')||el.matches('#board [data-index]'));
  const texts=[...layer.querySelectorAll('h1,h2,h3,p,small,label,.homeChapter,.homeStatus')].filter(visible).filter(el=>el.textContent.trim()&&!controls.some(c=>c.contains(el)||el.contains(c)));
  const out=[];
  for(const el of controls){
   const r=el.getBoundingClientRect(),sc=scroller(el);
   if(r.width<minSize||r.height<minSize)out.push({kind:'tiny',a:name(el),size:[Math.round(r.width),Math.round(r.height)]});
   // cut off by the window (not inside something that scrolls)
   if(!sc&&(r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1))out.push({kind:'clipped',a:name(el),by:'window',rect:[r.left,r.top,r.right,r.bottom].map(Math.round)});
   const cl=clipper(el);if(cl&&cl!==sc&&!cl.contains(sc??document.body)){const c=cl.getBoundingClientRect();
    if(r.left<c.left-1||r.top<c.top-1||r.right>c.right+1||r.bottom>c.bottom+1)out.push({kind:'clipped',a:name(el),by:name(cl)});}
   // covered: the centre, where it is inside the window, is the control
   const x=r.left+r.width/2,y=r.top+r.height/2;
   if(x>0&&y>0&&x<W&&y<H&&(!sc||(()=>{const s=sc.getBoundingClientRect();return x>s.left&&x<s.right&&y>s.top&&y<s.bottom;})())){
    const hit=document.elementFromPoint(x,y);if(hit&&hit!==el&&!el.contains(hit)&&!hit.contains(el)&&!(hit.closest(CONTROL)===el))out.push({kind:'covered',a:name(el),by:name(hit)});}
  }
  // a text block is where its letters are (not its whole box: a title's box may run under a close button its text
  // never reaches)
  const textRect=el=>{const g=document.createRange();g.selectNodeContents(el);const r=g.getBoundingClientRect();return r.width>0?r:el.getBoundingClientRect();};
  // what can be seen of a rectangle: cut by the element itself and every ancestor that hides overflow, and the window
  const seen=(el,r)=>{let L=Math.max(r.left,0),T=Math.max(r.top,0),R=Math.min(r.right,W),B=Math.min(r.bottom,H);
   for(let e=el;e&&e!==document.documentElement;e=e.parentElement){const cs=getComputedStyle(e);if(cs.overflowX!=='visible'||cs.overflowY!=='visible'){const c=e.getBoundingClientRect();
    L=Math.max(L,c.left);T=Math.max(T,c.top);R=Math.min(R,c.right);B=Math.min(B,c.bottom);}}
   return R-L>0&&B-T>0?{left:L,top:T,right:R,bottom:B}:null;};
  const boxes=[...controls.map(el=>({el,c:true,r:seen(el,el.getBoundingClientRect())})),...texts.map(el=>({el,c:false,r:seen(el,textRect(el))}))].filter(b=>b.r);
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
   const A=boxes[i],B=boxes[j];if(!A.c&&!B.c)continue;if(A.el.contains(B.el)||B.el.contains(A.el))continue;
   if(A.el.matches('#board [data-index]')&&B.el.matches('#board [data-index]'))continue;
   const w=Math.min(A.r.right,B.r.right)-Math.max(A.r.left,B.r.left),h=Math.min(A.r.bottom,B.r.bottom)-Math.max(A.r.top,B.r.top);
   if(w>slack&&h>slack)out.push({kind:'overlap',a:name(A.el),b:name(B.el),px:[Math.round(w),Math.round(h)]});
  }
  return {layer:name(layer),controls:controls.length,texts:texts.length,findings:out};
 };
})();
