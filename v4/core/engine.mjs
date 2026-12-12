import {createRequest,dispatchCombo,dispatchBonus} from './requests.mjs';
import {CELL_COUNT,CHAINS,MAX_TIER,MILESTONES,PRODUCERS,PRODUCER_MAX_LEVEL,SIZE,STORAGE_UPGRADES,itemDef,producerForChain,producerDrop} from './catalog.mjs';
import {cloneState} from './state.mjs';

const result=(state,events=[],ok=true,reason=null)=>({state,events,ok,reason});
export const isOpen=(s,i)=>Number.isInteger(i)&&i>=0&&i<CELL_COUNT&&s.cells[i].terrain==='open';
export const openEmptyIndices=s=>s.cells.flatMap((c,i)=>c.terrain==='open'&&!c.content?[i]:[]);
export const producerIndices=s=>s.cells.flatMap((c,i)=>c.terrain==='open'&&c.content?.type==='producer'?[i]:[]);
export const currentMilestone=s=>MILESTONES[s.milestoneIndex]??null;
export const chapterProgress=s=>Math.round((s.completedMilestones.length/MILESTONES.length)*100);

export function mergeablePair(s){
 const seen=new Map();
 for(let i=0;i<s.cells.length;i++){
  const c=s.cells[i],x=c.content;
  if(c.terrain!=='open'||x?.type!=='item'||x.tier>=MAX_TIER)continue;
  const k=x.chain+':'+x.tier;
  if(seen.has(k))return [seen.get(k),i];
  seen.set(k,i);
 }
 return null;
}
export function unlockedChains(s){
 const chains=[];
 for(const p of Object.values(PRODUCERS))if((s.producerLevels[p.id]??0)>0)chains.push(...p.chains);
 return chains;
}
function discoverInPlace(s,item,events){
 const key=item.chain+':'+item.tier;
 if(!s.discovered[key]){
  const coins=4+item.tier*2;
  s.discovered[key]=true;
  s.coins+=coins;
  events.push({type:'discovered',key,item:structuredClone(item),coins});
 }
}
function makeOrder(s,slot){return createRequest(s,slot,unlockedChains(s));}
export function fillOrdersInPlace(s){
 while(s.activeOrders.length<4){
  const used=new Set(s.activeOrders.map(o=>o.slot));
  const slot=[0,1,2,3].find(v=>!used.has(v))??0;
  s.activeOrders.push(makeOrder(s,slot));
 }
 return s;
}
export function initializePlayableState(s){const n=cloneState(s);fillOrdersInPlace(n);return n;}

export function countItems(s,chain,tier){
 let n=0;
 for(const c of s.cells)if(c.terrain==='open'&&c.content?.type==='item'&&c.content.chain===chain&&c.content.tier===tier)n++;
 for(const x of s.storage)if(x?.type==='item'&&x.chain===chain&&x.tier===tier)n++;
 return n;
}
export function requirementProgress(s,requirements){
 return requirements.map(r=>{
  const [chain,tier,count]=Array.isArray(r)?r:[r.chain,r.tier,r.count];
  return {chain,tier,count,current:countItems(s,chain,tier)};
 });
}
export function producerPreview(s,id,count=3){
 const p=PRODUCERS[id],tap=s.producerTapCounts[id]??0,level=s.producerLevels[id]??0;
 if(!p||level<=0)return [];
 const out=[];
 for(let i=0;i<count;i++)out.push(producerDrop(s,id,tap+i));
 return out;
}
export function orderReady(s,order){
 const totals=new Map();
 for(const r of order.requirements){const key=r.chain+':'+r.tier;totals.set(key,(totals.get(key)??0)+r.count);}
 return [...totals].every(([key,count])=>{const [chain,tier]=key.split(':');return countItems(s,chain,Number(tier))>=count;});
}
export function milestoneReady(s,m=currentMilestone(s)){
 return !!m&&s.coins>=m.coinCost&&s.forestLight>=m.lightRequired&&m.requirements.every(([chain,tier,count])=>countItems(s,chain,tier)>=count);
}
function consumeOneInPlace(s,chain,tier){
 const board=s.cells.findIndex(c=>c.terrain==='open'&&c.content?.type==='item'&&c.content.chain===chain&&c.content.tier===tier);
 if(board>=0){s.cells[board].content=null;return true;}
 const slot=s.storage.findIndex(x=>x?.type==='item'&&x.chain===chain&&x.tier===tier);
 if(slot>=0){s.storage[slot]=null;return true;}
 return false;
}
function consumeRequirementsInPlace(s,requirements){
 for(const r of requirements){
  const [chain,tier,count]=Array.isArray(r)?r:[r.chain,r.tier,r.count];
  for(let i=0;i<count;i++)if(!consumeOneInPlace(s,chain,tier))return false;
 }
 return true;
}
function giftSource(s){
 const available=Object.values(PRODUCERS).filter(p=>(s.producerLevels[p.id]??0)>0);
 if(!available.length)return null;
 const serial=s.giftSerial??0,p=available[serial%available.length],level=s.producerLevels[p.id]??1;
 const [chain,baseTier]=p.cycle[(serial+(s.ordersCompleted??0))%p.cycle.length];
 s.giftSerial=serial+1;
 return {type:'item',chain,tier:Math.min(MAX_TIER,baseTier+Math.floor((level-1)/2))};
}
function frontierEmptyIndices(s){
 return openEmptyIndices(s).sort((a,b)=>{
  const ae=edgeDepth(a),be=edgeDepth(b);
  if(ae!==be)return ae-be;
  const ar=Math.floor(a/SIZE),ac=a%SIZE,br=Math.floor(b/SIZE),bc=b%SIZE;
  const ad=Math.abs(ar-3.5)+Math.abs(ac-3.5),bd=Math.abs(br-3.5)+Math.abs(bc-3.5);
  return bd-ad||a-b;
 });
}
function spawnForestGiftsInPlace(s,count,events,source='forest'){
 for(let n=0;n<count;n++){
  const index=frontierEmptyIndices(s)[0];if(!Number.isInteger(index))break;
  const item=giftSource(s);if(!item)break;
  s.cells[index].content=item;
  events.push({type:'bonus_spawned',source,index,item:structuredClone(item)});
 }
}
export function reviveSparseBoard(s,targetFree=8){
 const n=cloneState(s);
 n.mergeCount??=0;n.giftSerial??=0;
 if(n.densitySeeded!==true){
  const free=openEmptyIndices(n).length;
  if(free>10)spawnForestGiftsInPlace(n,Math.max(0,free-targetFree),[],'returning');
  n.densitySeeded=true;
 }
 return n;
}
export function move(s,from,to){
 if(!isOpen(s,from)||!isOpen(s,to)||from===to)return result(s,[],false,'Choose two different open cells.');
 if(!s.cells[from].content||s.cells[to].content)return result(s,[],false,'Move an item into an empty cell.');
 const n=cloneState(s);n.cells[to].content=n.cells[from].content;n.cells[from].content=null;
 return result(n,[{type:'moved',from,to}]);
}
export function merge(s,from,to){
 if(!isOpen(s,from)||!Number.isInteger(to)||to<0||to>=CELL_COUNT||from===to)return result(s,[],false,'Drag onto a matching item.');
 const a=s.cells[from].content,b=s.cells[to].content;
 if(s.cells[to].terrain==='cobweb'){
  if(a?.type!=='item'||b?.type!=='item'||a.chain!==b.chain||a.tier!==b.tier)return result(s,[],false,'Craft the matching item to clear these vines.');
  const n=cloneState(s);n.cells[from].content=null;n.cells[to].terrain='open';n.moves++;n.coins+=8+b.tier*4;
  const events=[{type:'cobweb_cleared',from,to}];
  spawnForestGiftsInPlace(n,2,events,'vines');
  return result(n,events);
 }
 if(!isOpen(s,to))return result(s,[],false,'That forest cell is still locked.');
 if(a?.type!=='item'||b?.type!=='item'||a.chain!==b.chain||a.tier!==b.tier||a.tier>=MAX_TIER)return result(s,[],false,'Only identical items merge.');
 const n=cloneState(s);n.cells[from].content=null;n.cells[to].content={type:'item',chain:b.chain,tier:b.tier+1};n.moves++;n.mergeCount=(n.mergeCount??0)+1;n.energy=Math.min(n.maxEnergy,n.energy+1);
 const events=[{type:'merged',from,to,item:structuredClone(n.cells[to].content)}];discoverInPlace(n,n.cells[to].content,events);
 if(n.mergeCount%5===0){
  n.forestLight+=2;
  events.push({type:'wisp_burst',index:to,light:2});
  spawnForestGiftsInPlace(n,1,events,'rush');
 }
 return result(n,events);
}
export function tapProducer(s,index,automatic=false,rawChain=null){
 if(!isOpen(s,index)||s.cells[index].content?.type!=='producer')return result(s,[],false,'Tap an unlocked producer.');
 const id=s.cells[index].content.producerId,p=PRODUCERS[id],level=s.producerLevels[id]??0;
 if(level<=0)return result(s,[],false,'Producer is locked.');
 const empty=openEmptyIndices(s);if(!empty.length)return result(s,[],false,'Board is full — merge or store items.');
 const n=cloneState(s),tap=n.producerTapCounts[id]??0;
 if(rawChain!==null&&!p.chains.includes(rawChain))return result(s,[],false,'Unsupported raw material.');
 const {chain,tier,special}=rawChain!==null?{chain:rawChain,tier:0,special:false}:automatic?automaticDrop(s,id,tap):producerDrop(s,id,tap);
 n.producerTapCounts[id]=tap+1;
 const target=empty[0];n.cells[target].content={type:'item',chain,tier};n.energy=n.maxEnergy;
 const events=[{type:'produced',producerId:id,producerIndex:index,index:target,energySpent:0,special,item:structuredClone(n.cells[target].content)}];discoverInPlace(n,n.cells[target].content,events);
 return result(n,events);
}
function edgeDepth(i){
 const r=Math.floor(i/SIZE),c=i%SIZE;
 return Math.min(r,c,SIZE-1-r,SIZE-1-c);
}
function touchesRevealed(s,i){
 const r=Math.floor(i/SIZE),c=i%SIZE;
 for(const [dr,dc] of [[-1,0],[1,0],[0,-1],[0,1]]){
  const rr=r+dr,cc=c+dc;
  if(rr<0||rr>=SIZE||cc<0||cc>=SIZE)continue;
  if(s.cells[rr*SIZE+cc].terrain!=='locked')return true;
 }
 return false;
}
function lockedByExpansion(s){
 return s.cells.flatMap((c,i)=>c.terrain==='locked'?[i]:[]).sort((a,b)=>{
  const af=touchesRevealed(s,a)?0:1,bf=touchesRevealed(s,b)?0:1;
  if(af!==bf)return af-bf;
  const ae=edgeDepth(a),be=edgeDepth(b);
  if(ae!==be)return ae-be;
  const ar=Math.floor(a/SIZE),ac=a%SIZE,br=Math.floor(b/SIZE),bc=b%SIZE;
  return (Math.abs(ar-3.5)+Math.abs(ac-3.5))-(Math.abs(br-3.5)+Math.abs(bc-3.5))||a-b;
 });
}
export function nextFrontierIndices(s,count=3){return lockedByExpansion(s).slice(0,count);}
export function frontierName(s){
 const explored=s.cells.filter(c=>c.terrain!=='locked').length;
 if(explored<34)return 'Loading Bay';
 if(explored<42)return 'Machine Hall';
 if(explored<50)return 'Assembly Wing';
 if(explored<58)return 'Export Dock';
 return 'Mega Factory';
}
function unlockBoardCellsInPlace(s,count,events,source='milestone'){
 for(const i of nextFrontierIndices(s,count)){
  s.cells[i].terrain='open';s.unlockedCells++;
  events.push({type:'cell_unlocked',index:i,source});
 }
}
export function completeOrder(s,orderId,now=Date.now()){
 const order=s.activeOrders.find(o=>o.id===orderId);if(!order)return result(s,[],false,'Order not found.');
 if(!orderReady(s,order))return result(s,[],false,'Order items are not ready.');
 const bonus=dispatchBonus(s,order),combo=dispatchCombo(s,order);
 const n=cloneState(s),events=[{type:'order_completed',orderId,bonus,combo,coins:order.rewardCoins+bonus,light:order.rewardLight,energy:order.rewardEnergy}];
 consumeRequirementsInPlace(n,order.requirements);
 n.coins+=order.rewardCoins+bonus;n.forestLight+=order.rewardLight;n.energy=Math.min(n.maxEnergy,n.energy+order.rewardEnergy);n.ordersCompleted++;n.dispatchCombo=combo;n.lastDispatchSlot=order.slot;n.bestDispatchCombo=Math.max(n.bestDispatchCombo??0,combo);
 if(n.ordersCompleted<=4)unlockBoardCellsInPlace(n,2,events,'order');
 spawnForestGiftsInPlace(n,Math.min(3,1+order.requirements.length),events,'order');
 if(n.ordersCompleted%3===0){
  const parcelCoins=18+Math.min(42,n.ordersCompleted*2),parcelLight=2,parcelEnergy=6;
  n.coins+=parcelCoins;n.forestLight+=parcelLight;n.energy=Math.min(n.maxEnergy,n.energy+parcelEnergy);
  spawnForestGiftsInPlace(n,2,events,'parcel');
  events.push({type:'forest_parcel',coins:parcelCoins,light:parcelLight,energy:parcelEnergy,streak:n.ordersCompleted});
 }
 n.activeOrders=n.activeOrders.filter(o=>o.id!==orderId);fillOrdersInPlace(n);
 return result(n,events);
}
function unlockProducerInPlace(s,id,events){
 if(!id||s.producerLevels[id]>0)return;
 s.producerLevels[id]=1;
 const slot=openEmptyIndices(s)[0];
 if(Number.isInteger(slot)){s.cells[slot].content={type:'producer',producerId:id};events.push({type:'producer_unlocked',producerId:id,index:slot});}
}
export function completeMilestone(s){
 const m=currentMilestone(s);if(!m)return result(s,[],false,'Factory expansion is complete.');
 if(!milestoneReady(s,m))return result(s,[],false,'Milestone requirements are not ready.');
 const n=cloneState(s),events=[];consumeRequirementsInPlace(n,m.requirements);n.coins-=m.coinCost;n.completedMilestones.push(m.id);n.milestoneIndex++;
 unlockBoardCellsInPlace(n,3+(n.milestoneIndex%3===0?1:0),events,'milestone');unlockProducerInPlace(n,m.unlock,events);
 spawnForestGiftsInPlace(n,3,events,'milestone');
 events.unshift({type:'milestone_completed',milestoneId:m.id,progress:chapterProgress(n)});
 fillOrdersInPlace(n);return result(n,events);
}
export function storeItem(s,index){
 const item=s.cells[index]?.content;if(!isOpen(s,index)||item?.type!=='item')return result(s,[],false,'Select a merge item.');
 const slot=s.storage.findIndex(x=>x===null);if(slot<0)return result(s,[],false,'Storage is full.');
 const n=cloneState(s);n.storage[slot]=structuredClone(item);n.cells[index].content=null;return result(n,[{type:'stored',slot,index}]);
}
export function retrieveItem(s,slot){
 const item=s.storage[slot];if(!item)return result(s,[],false,'Storage slot is empty.');
 const index=openEmptyIndices(s)[0];if(!Number.isInteger(index))return result(s,[],false,'No empty board cell.');
 const n=cloneState(s);n.cells[index].content=n.storage[slot];n.storage[slot]=null;return result(n,[{type:'retrieved',slot,index}]);
}
export function upgradeStorage(s){
 const nextSlots=STORAGE_UPGRADES[s.storageLevel+1];if(!nextSlots)return result(s,[],false,'Storage is maxed.');
 const cost=160*Math.pow(2,s.storageLevel);if(s.coins<cost)return result(s,[],false,'Not enough Coins.');
 const n=cloneState(s);n.coins-=cost;n.storageLevel++;while(n.storage.length<nextSlots)n.storage.push(null);return result(n,[{type:'storage_upgraded',slots:nextSlots}]);
}
export function producerUpgradeCost(s,id){
 const level=s.producerLevels[id]??0;
 if(!PRODUCERS[id]||level<=0||level>=PRODUCER_MAX_LEVEL)return null;
 return {coins:220*level,light:12*level};
}
export function upgradeProducer(s,id){
 const p=PRODUCERS[id],level=s.producerLevels[id]??0;if(!p||level<=0)return result(s,[],false,'Producer is locked.');
 if(level>=PRODUCER_MAX_LEVEL)return result(s,[],false,'Producer is max level.');
 const cost=producerUpgradeCost(s,id);if(s.coins<cost.coins||s.forestLight<cost.light)return result(s,[],false,'Not enough upgrade resources.');
 const n=cloneState(s);n.coins-=cost.coins;n.forestLight-=cost.light;n.producerLevels[id]=level+1;return result(n,[{type:'producer_upgraded',producerId:id,level:level+1}]);
}
export function bestProducerIndexForChain(s,chain){
 const p=producerForChain(chain);if(!p)return -1;
 return s.cells.findIndex(c=>c.terrain==='open'&&c.content?.type==='producer'&&c.content.producerId===p.id);
}
export function validateState(s){
 const errors=[];
 if(!Array.isArray(s.cells)||s.cells.length!==CELL_COUNT)errors.push('board');
 if(s.energy<0||s.energy>s.maxEnergy)errors.push('energy');
 if(s.coins<0||s.forestLight<0)errors.push('currency');
 if(s.activeOrders.length!==4)errors.push('orders');
 if(s.milestoneIndex<0||s.milestoneIndex>MILESTONES.length)errors.push('milestone');
 for(let i=0;i<s.cells.length;i++){
  const c=s.cells[i];if(!['open','locked','cobweb'].includes(c.terrain))errors.push('terrain:'+i);
  if(c.content?.type==='item'&&!CHAINS[c.content.chain]?.items[c.content.tier])errors.push('item:'+i);
  if(c.content?.type==='producer'&&!PRODUCERS[c.content.producerId])errors.push('producer:'+i);
 }
 for(const o of s.activeOrders)for(const r of o.requirements)if(!unlockedChains(s).includes(r.chain))errors.push('locked-order-chain');
 return errors;
}


// Automation is optional and only runs while the player is in the active game.
// Preserve three empty cells for manual decisions; no offline accumulation.
export function automationLevel(s){return s.ordersCompleted>=20?3:s.ordersCompleted>=10?2:s.ordersCompleted>=3?1:0;}
export function automationInterval(s){const i=producerIndices(s),id=s.cells[i[(s.autoCursor??0)%i.length]]?.content?.producerId;const mode=s.productionModes?.[id]??'speed';return [Infinity,4500,3000,1800][automationLevel(s)]*(mode==='quality'?2:mode==='speed'?0.8:1);}
export function setAutomation(s,enabled){if(!automationLevel(s))return result(s,[],false,'Deliver 3 orders to unlock automatic crafting.');const n=cloneState(s);n.autoEnabled=!!enabled;return result(n);}
export function autoProduce(s){if(!s.autoEnabled||!automationLevel(s)||openEmptyIndices(s).length<=3)return result(s,[],false,'Automation paused.');const indices=producerIndices(s);if(!indices.length)return result(s,[],false,'No producers.');const cursor=s.autoCursor??0;const r=tapProducer(s,indices[cursor%indices.length],true);if(r.ok){r.state.autoCursor=cursor+1;r.state.autoProduced=(s.autoProduced??0)+1;}return r;}

export const PRODUCTION_MODES=['speed','quality','focusA','focusB'];
export function setProductionMode(s,id,mode){if(!PRODUCERS[id]||!(s.producerLevels[id]>0)||!automationLevel(s)||!PRODUCTION_MODES.includes(mode))return result(s,[],false,'Unlock automatic production first.');const n=cloneState(s);n.productionModes={...n.productionModes,[id]:mode};return result(n);}
export function automaticDrop(s,id,tap=s.producerTapCounts[id]??0){const d=producerDrop(s,id,tap),mode=s.productionModes?.[id]??'speed';if(mode==='quality')return {...d,tier:Math.min(MAX_TIER,d.tier+1)};if(mode==='focusA'||mode==='focusB')return {...d,chain:PRODUCERS[id].chains[mode==='focusA'?0:1]};return d;}
export function automaticPreview(s,id,count=3){return Array.from({length:count},(_,i)=>automaticDrop(s,id,(s.producerTapCounts[id]??0)+i));}

// Raw stock remains available at every machine level; upgrades cannot strand low-tier orders.
export function requestRawPart(s,id,chain){const i=producerIndices(s).find(i=>s.cells[i].content.producerId===id);if(i===undefined)return result(s,[],false,'Machine not installed.');return tapProducer(s,i,false,chain);}
// A full board can always recover without a currency cost or reward exploit.
export function scrapPart(s,i){if(!isOpen(s,i)||s.cells[i].content?.type!=='item'||openEmptyIndices(s).length>0)return result(s,[],false,'Scrap is available for items on a full board.');const n=cloneState(s);n.cells[i].content=null;return result(n,[{type:'scrapped',index:i}]);}
