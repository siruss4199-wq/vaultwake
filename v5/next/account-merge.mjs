// Signing in on Playgama with a camp on both sides (2026-11-30, Extended QA: "No sign-in option found"). When a
// guest signs in, the Bridge switches to the account's storage (playgama-boot.js). This module plans, from the
// guest's camp (this session's memory) and what the account already holds, exactly which keys to write to the
// account. It writes nothing itself and never plans to overwrite a camp:
//  - the account holds no camp at all: the guest's camp, settings and kept camps are copied in ('copy');
//  - the account holds the same camp, or this session has none: the account's camp is played ('same', 'account');
//  - two different camps: the player chooses ('conflict'). Whichever is played, the other is kept aside under a
//    free kept-camp key (saves.mjs freeKey: never a key that holds anything), so Menu → Kept camps brings it back.
// Kept camps on either side are never overwritten: the guest's are added under free keys unless the account
// already keeps the same camp. Energy receipts (high-water marks that stop an ad reward being paid twice) are
// merged, never lowered. The kept-camp index lists every time-named kept key of both.
import {SAVE_KEY} from './game.mjs';
import {freeKey,isKeptKey,readSave,campLabel} from './saves.mjs';

export const KEYS={save:SAVE_KEY,receipts:SAVE_KEY+'-energy-receipts',story:SAVE_KEY+'-story',index:SAVE_KEY+'-keys',
 settings:['vaultwake-sound','vaultwake-haptics']};
const FIXED_KEPT=new Set(['damaged','backup','kept'].flatMap(k=>[`${SAVE_KEY}-${k}`,...Array.from({length:8},(_,i)=>`${SAVE_KEY}-${k}-${i+2}`)]));
const parse=v=>{try{return JSON.parse(v);}catch{return null;}};

// Receipts: the union of both, each mark at its highest (energy-receipts.mjs keeps them only moving forwards).
export function mergeReceipts(a,b){
 const ra=parse(a),rb=parse(b);if(!ra?.camps)return rb?.camps?b:a??b??null;if(!rb?.camps)return a;
 const camps={...ra.camps};
 for(const [id,x] of Object.entries(rb.camps)){const y=camps[id];camps[id]=y?{stages:Math.max(y.stages|0,x.stages|0),order:!!(y.order||x.order),stage:!!(y.stage||x.stage)}:x;}
 const da=ra.daily??{day:-1,bought:{}},db=rb.daily??{day:-1,bought:{}};
 let daily;if(da.day!==db.day)daily=da.day>db.day?da:db;else{const bought={...da.bought};for(const [k,n] of Object.entries(db.bought??{}))bought[k]=Math.max(n,bought[k]||0);daily={day:da.day,bought};}
 return JSON.stringify({...ra,...rb,camps,daily});
}
const describe=(raw,now)=>{if(!raw)return null;const r=readSave(raw,now);return {status:r.status,label:r.status==='ok'?campLabel(r.state):'A camp this build cannot read',lastAt:r.state?.lastAt??null};};

// The keys to write when the player goes on with `play` ('guest' or 'account'), the other camp kept aside.
function writesFor(play,guest,account,now){
 const W={},get=k=>k in W?W[k]:account[k]??null;
 const values=()=>new Set(Object.keys({...account,...W}).filter(isKeptKey).map(get).filter(Boolean));
 const g=guest[KEYS.save]??null,a=account[KEYS.save]??null;
 const keepAside=raw=>{if(!raw||values().has(raw))return;W[freeKey('kept',get,now)]=raw;};
 // the camp not played is kept aside first (before the main key changes)
 if(play==='guest'&&g&&g!==a){if(a)keepAside(a);W[KEYS.save]=g;}
 if(play==='account'&&g&&g!==a)keepAside(g);
 // the guest's kept camps, by kind, under free keys of the account (never over one)
 for(const [k,raw] of Object.entries(guest)){if(!isKeptKey(k)||!raw||values().has(raw)||raw===get(KEYS.save))continue;
  const kind=/-(damaged|backup|kept)(-\d+)?$/.exec(k)[1];W[freeKey(kind,get,now)]=raw;}
 const rec=mergeReceipts(account[KEYS.receipts]??null,guest[KEYS.receipts]??null);if(rec&&rec!==(account[KEYS.receipts]??null))W[KEYS.receipts]=rec;
 if(guest[KEYS.story]&&!account[KEYS.story])W[KEYS.story]=guest[KEYS.story];
 // settings follow the camp the player goes on with (the guest's only where the account has none)
 for(const k of KEYS.settings){const v=play==='guest'?guest[k]??account[k]:account[k]??guest[k];if(v!=null&&v!==(account[k]??null))W[k]=v;}
 // the index lists every kept key named by the time (the fixed ones are always read)
 const idx=new Set(parse(account[KEYS.index])??[]);for(const k of Object.keys(W))if(isKeptKey(k)&&!FIXED_KEPT.has(k))idx.add(k);
 const list=JSON.stringify([...idx]);if(idx.size&&list!==(account[KEYS.index]??'[]'))W[KEYS.index]=list;
 return W;
}

// What to do after the player id changed. guest: this session's keys (memory); account: what the Bridge now reads.
export function planAccount(guest,account,now=Date.now()){
 const g=guest[KEYS.save]??null,a=account[KEYS.save]??null;
 const accountEmpty=!a&&!Object.keys(account).some(isKeptKey);
 if(!g)return {kind:'account',writes:writesFor('account',guest,account,now),reload:true};
 if(accountEmpty)return {kind:'copy',writes:writesFor('guest',guest,account,now),reload:false};
 if(a===g)return {kind:'same',writes:writesFor('account',guest,account,now),reload:false};
 if(!a)return {kind:'copy',writes:writesFor('guest',guest,account,now),reload:false};
 return {kind:'conflict',guest:describe(g,now),account:describe(a,now),
  choices:{guest:{writes:writesFor('guest',guest,account,now),reload:false},account:{writes:writesFor('account',guest,account,now),reload:true}}};
}
// After writing: every planned key reads back as written, and every other key the account held is unchanged.
export function verifyWrites(before,writes,after){
 const bad=[];
 for(const [k,v] of Object.entries(writes))if((after[k]??null)!==v)bad.push(k);
 for(const [k,v] of Object.entries(before))if(!(k in writes)&&(after[k]??null)!==v)bad.push(k);
 return bad;
}
