// Playgama sign-in: reconciling the guest's camp with the account's (v5/next/account-merge.mjs). The plan writes
// nothing over a camp: the camp not played is kept aside under a free key, kept camps are never overwritten,
// energy receipts only move forwards.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {planAccount,verifyWrites,mergeReceipts,KEYS} from '../v5/next/account-merge.mjs';
import {isKeptKey,readSave} from '../v5/next/saves.mjs';
import {fresh} from '../v5/next/game.mjs';

const NOW=Date.UTC(2026,10,30,12);
const campA=JSON.parse(fs.readFileSync(new URL('./fixtures/coast/coast-ch1-pre-secondary.json',import.meta.url),'utf8'));
const camp=(coins)=>JSON.stringify({...campA,coins,lastAt:NOW-coins});
const G=camp(111),A=camp(222),K1=camp(333),K2=camp(444);
const receipts=(id,stages,day,ad)=>JSON.stringify({camps:{[id]:{stages,order:false,stage:false}},daily:{day,bought:{adEnergy:ad}}});
// the invariant every plan keeps
function safe(plan,guest,account){
 for(const w of plan.choices?Object.values(plan.choices):[plan]){
  for(const [k,v] of Object.entries(w.writes)){
   if(isKeptKey(k))assert.equal(account[k]??null,null,`a kept camp would be overwritten: ${k}`);
   if(k===KEYS.save&&account[k]&&account[k]!==v)assert.ok(Object.values(w.writes).includes(account[k]),'the account camp is replaced without being kept aside');
  }
  // nothing either side held is lost: every camp of both is somewhere in the account after the writes
  const after={...account,...w.writes},held=new Set(Object.entries(after).filter(([k])=>k===KEYS.save||isKeptKey(k)).map(([,v])=>v));
  for(const [k,v] of Object.entries({...guest,...account}))if((k===KEYS.save||isKeptKey(k))&&v)assert.ok(held.has(v),`camp at ${k} lost`);
 }
}

test('an empty account takes the guest camp, settings, story, receipts and kept camps',()=>{
 const guest={[KEYS.save]:G,[KEYS.receipts]:receipts('g',2,10,1),[KEYS.story]:'seen','vaultwake-sound':'off',[KEYS.save+'-kept']:K1};
 const p=planAccount(guest,{},NOW);
 assert.equal(p.kind,'copy');assert.equal(p.reload,false);
 assert.equal(p.writes[KEYS.save],G);assert.equal(p.writes[KEYS.save+'-kept'],K1);assert.equal(p.writes['vaultwake-sound'],'off');
 assert.equal(p.writes[KEYS.story],'seen');assert.equal(p.writes[KEYS.receipts],guest[KEYS.receipts]);safe(p,guest,{});
});
test('a guest without a camp plays the account camp (no camp written)',()=>{
 const account={[KEYS.save]:A,'vaultwake-sound':'on'},p=planAccount({'vaultwake-sound':'off','vaultwake-haptics':'off'},account,NOW);
 assert.equal(p.kind,'account');assert.equal(p.reload,true);assert.equal(p.writes[KEYS.save],undefined);
 assert.equal(p.writes['vaultwake-sound'],undefined,'the account keeps its own setting');
 assert.equal(p.writes['vaultwake-haptics'],'off','a setting the account does not have comes from the guest');safe(p,{},account);
});
test('the same camp on both sides: nothing over it; a new guest kept camp is added under a free key',()=>{
 const account={[KEYS.save]:G,[KEYS.save+'-kept']:K2},guest={[KEYS.save]:G,[KEYS.save+'-kept']:K1};
 const p=planAccount(guest,account,NOW);assert.equal(p.kind,'same');
 assert.equal(p.writes[KEYS.save],undefined);assert.equal(p.writes[KEYS.save+'-kept-2'],K1,'the guest kept camp goes to the next free key');safe(p,guest,account);
});
test('two different camps: a choice; either way the other camp is kept aside, nothing overwritten',()=>{
 const account={[KEYS.save]:A,[KEYS.save+'-kept']:K2,[KEYS.receipts]:receipts('a',1,12,2)},guest={[KEYS.save]:G,[KEYS.save+'-kept']:K1,[KEYS.receipts]:receipts('g',3,11,3)};
 const p=planAccount(guest,account,NOW);assert.equal(p.kind,'conflict');
 assert.match(p.guest.label,/stages built|Coast Camp/);assert.match(p.account.label,/stages built|Coast Camp/);
 const g=p.choices.guest.writes,a=p.choices.account.writes;
 assert.equal(g[KEYS.save],G);assert.ok(Object.entries(g).some(([k,v])=>isKeptKey(k)&&v===A),'account camp kept aside');
 assert.equal(a[KEYS.save],undefined);assert.ok(Object.entries(a).some(([k,v])=>isKeptKey(k)&&v===G),'guest camp kept aside');
 assert.equal(p.choices.account.reload,true);assert.equal(p.choices.guest.reload,false);
 const r=JSON.parse(g[KEYS.receipts]);assert.deepEqual(Object.keys(r.camps).sort(),['a','g']);assert.equal(r.daily.day,12,'the later day wins');
 safe(p,guest,account);
});
test('every fixed kept slot taken: a time-named key, listed in the index',()=>{
 const account={[KEYS.save]:A};for(const k of ['kept',...Array.from({length:8},(_,i)=>'kept-'+(i+2))])account[`${KEYS.save}-${k}`]=camp(1000+k.length+Math.random());
 const p=planAccount({[KEYS.save]:G},account,NOW),w=p.choices.account.writes;
 const key=Object.keys(w).find(k=>isKeptKey(k));assert.match(key,new RegExp(`^${KEYS.save}-kept-\\d{10,}$`));
 assert.ok(JSON.parse(w[KEYS.index]).includes(key),'the index lists it');safe(p,{[KEYS.save]:G},account);
});
test('a kept camp both sides hold is not duplicated',()=>{
 const account={[KEYS.save]:A,[KEYS.save+'-kept']:K1},guest={[KEYS.save]:A,[KEYS.save+'-kept-3']:K1};
 const p=planAccount(guest,account,NOW);assert.equal(p.kind,'same');assert.deepEqual(Object.keys(p.writes).filter(isKeptKey),[]);
});
test('receipts only move forwards',()=>{
 const m=JSON.parse(mergeReceipts(receipts('x',1,5,1),JSON.stringify({camps:{x:{stages:3,order:true,stage:false},y:{stages:1}},daily:{day:5,bought:{adEnergy:2}}})));
 assert.deepEqual(m.camps.x,{stages:3,order:true,stage:false});assert.ok(m.camps.y);assert.equal(m.daily.bought.adEnergy,2);
 assert.equal(mergeReceipts(null,receipts('x',1,5,1)),receipts('x',1,5,1));
});
test('verifyWrites: a write not read back, or another key changed, is reported',()=>{
 const before={a:'1',b:'2'};assert.deepEqual(verifyWrites(before,{c:'3'},{a:'1',b:'2',c:'3'}),[]);
 assert.deepEqual(verifyWrites(before,{c:'3'},{a:'1',b:'9',c:'3'}),['b']);assert.deepEqual(verifyWrites(before,{c:'3'},{a:'1',b:'2'}),['c']);
});
test('the plans hold for camps the build cannot read too (kept, never dropped)',()=>{
 const bad='{"version":999,"board":[]}',account={[KEYS.save]:bad},guest={[KEYS.save]:G};
 const p=planAccount(guest,account,NOW);assert.equal(p.kind,'conflict');assert.notEqual(readSave(bad,NOW).status,'ok');safe(p,guest,account);
 assert.ok(fresh(NOW));
});
