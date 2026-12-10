import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialState,serialize,restore} from '../v4/core/state.mjs';
import {initializePlayableState,tapProducer,completeOrder} from '../v4/core/engine.mjs';
import {dispatchCombo,dispatchBonus} from '../v4/core/requests.mjs';
test('alternate clients cap at five and repeat resets',()=>{const s=createInitialState();const o={slot:1,rewardCoins:100};assert.equal(dispatchCombo(s,o),1);s.dispatchCombo=4;s.lastDispatchSlot=0;assert.equal(dispatchBonus(s,o),40);s.dispatchCombo=5;assert.equal(dispatchCombo(s,o),5);s.lastDispatchSlot=1;assert.equal(dispatchBonus(s,o),0);assert.equal(restore(serialize(s)).dispatchCombo,5);});
test('zero legacy energy does not block production',()=>{const s=initializePlayableState(createInitialState());s.energy=0;s.cells[18].content=null;const r=tapProducer(s,27);assert.equal(r.ok,true);assert.equal(r.state.energy,r.state.maxEnergy);});
test('delivery awards actual combo bonus and persists slot',()=>{const s=initializePlayableState(createInitialState());const o=s.activeOrders[0];o.requirements=[{chain:'leaf',tier:1,count:1}];s.dispatchCombo=2;s.lastDispatchSlot=1;const r=completeOrder(s,o.id);assert.equal(r.ok,true);assert.equal(r.events[0].coins,o.rewardCoins+Math.round(o.rewardCoins*.2));assert.equal(r.state.dispatchCombo,3);assert.equal(r.state.lastDispatchSlot,o.slot);});
