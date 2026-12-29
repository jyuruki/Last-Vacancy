import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,pack,unpack,Household} from '../src/bay/save.js';
import {addParts,refillMaterials,reserves} from '../src/bay/salvage.js';
import {reserveTrip,settleTrip,freshPlan} from '../src/bay/survival-data.js';
import {arms,priceLine,cartPrice,buy,craft,recipes} from '../src/bay/economy.js';
import {counterRows} from '../src/bay/supply-order.js';

test('A trip reports the extra amount it stored, with one receipt even at the cap',async()=>{
  const p=blank(),store={data:p,tail:Promise.resolve(),rev:5,durable:5,
    async save(){this.durable=++this.rev;return true;},reward:Household.prototype.reward};
  const t=reserveTrip(p,freshPlan('Motel',true,'salvage'),'cellar');
  assert.deepEqual(addParts(p,{copper:110,tissue:92}),{copper:11});
  t.parts={copper:24,tissue:46,core:1};
  assert.ok(await settleTrip(store,t,'Back'));
  const {stored,space}=reserves(p);
  assert.deepEqual(stored,{copper:35,tissue:39});assert.equal(space,0);
  assert.equal(p.lv.salvage.length,2);
  assert.deepEqual(p.reports[0].overflow,{copper:24,tissue:39});
  assert.deepEqual(p.reports[0].parts,t.parts);
  assert.equal(p.parts.core,1);assert.equal(p.parts.tissue,99);
  const saved=unpack(pack(p,7));
  // A durable receipt acknowledges the retry without applying the reward.
  assert.ok(await settleTrip(store,t,'Again'));
  assert.deepEqual(unpack(pack(p,8)),saved);
});
test('Older separate batches refill only available space, including partial boxes after crafting',()=>{
  const p=blank();
  p.lv.salvage=[{kind:'copper',amount:3},{kind:'tissue',amount:22},{kind:'copper',amount:32}];
  Object.assign(p.parts,{copper:99,tissue:96});
  assert.equal(craft(p,recipes.find(r=>r.out?.bars)),'');
  const snap=unpack(pack(p,1));
  assert.deepEqual(reserves(snap),{stored:{copper:35,tissue:22},fit:{copper:4,tissue:3},space:7});
  assert.deepEqual(refillMaterials(snap),{copper:4,tissue:3});
  assert.equal(snap.parts.copper,99);assert.equal(snap.parts.tissue,99);
  assert.deepEqual(reserves(snap).stored,{tissue:19,copper:31});
  assert.deepEqual(refillMaterials(snap),{});
  assert.deepEqual(unpack(pack(snap,2)),snap);
});
test('A full shelf keeps a core available to reclaim after an exotic purchase',()=>{
  const p=blank();p.cash=3324;p.xp=6408;
  const comet=arms.find(a=>a.sku==='Plasma'),blade=arms.find(a=>a.sku==='Blade');
  assert.match(priceLine(p,comet),/\$980 \+ 1 core · Need 1 more core/);
  assert.equal(cartPrice([comet,blade]),'$2,055 + 2 cores');
  assert.equal(counterRows([comet])[0].cores,1);
  const before=structuredClone(p);
  assert.ok(buy(p,[comet],true));assert.deepEqual(p,before);
  addParts(p,{core:100});assert.equal(p.parts.core,99);
  assert.equal(buy(p,[comet],true),'');
  assert.equal(p.cash,2344);assert.equal(p.parts.core,98);
  assert.deepEqual(refillMaterials(p),{core:1});assert.equal(p.parts.core,99);
  assert.equal(p.lv.salvage.length,0);
});
