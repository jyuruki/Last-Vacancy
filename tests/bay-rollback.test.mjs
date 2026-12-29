import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,Household,recordCash} from '../src/bay/save.js';
import {newKitchen} from '../src/bay/pizza-kitchen.js';

function profile(){
  const h=new Household('.test-undo'),p=h.data=blank();
  const k=p.jobs=newKitchen(),pad=k.pads[1],bag=p.parcels,parcel={id:'chair-2',kind:'home',sku:'chair'};
  bag.push(parcel);return {h,p,k,pad,bag,parcel};
}
test('a rejected payment restores original object identities, contents, deleted properties and arrays',async()=>{
  for(const throwing of [false,true]){
    const {h,p,k,pad,bag,parcel}=profile();
    const before=structuredClone(p),apply=q=>{
      recordCash(q,20,'Reward');q.extra={f:1};q.parcels.reverse();q.parcels.length=0;
      delete q.stats;parcel.sku='table';q.jobs.pads[1].x=1;q.jobs.pads.reverse();q.jobs=null;
      if(throwing)throw Error('cancel');return false;
    };
    if(throwing)await assert.rejects(h.reward('reject',apply),/cancel/);
    else assert.equal(await h.reward('reject',apply),false);
    assert.equal(h.data,p);assert.equal(k,p.jobs);assert.equal(k.pads[1],pad);
    assert.equal(bag,p.parcels);assert.equal(parcel,bag[0]);
    assert.deepEqual(h.data,before);assert.equal(h.rev,0);
  }
});
test('the live kitchen still saves after a rejection, and one retry pays just once across two opens',async t=>{
  const original=globalThis.localStorage,store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  t.after(()=>{if(original===undefined)delete globalThis.localStorage;else globalThis.localStorage=original;});
  const {h,p,k,bag}=profile();await h.save();
  assert.equal(await h.reward('guest',q=>{q.stats.pies++;return false;}),false);
  k.online=true;k.t=51.5;bag[0].sku='fern';await h.save();
  const h2=await new Household('.test-undo').open();
  assert.equal(h2.data.id,p.id);assert.equal(h2.data.jobs.online,true);
  assert.equal(h2.data.jobs.t,51.5);assert.equal(h2.data.parcels[0].sku,'fern');
  assert.equal(h2.data.stats.pies,0);assert.equal(h2.data.receipts.guest,undefined);
  assert.ok(await h2.reward('guest',q=>recordCash(q,27,'Table service')));
  const h3=await new Household('.test-undo').open();
  assert.ok(await h3.reward('guest',()=>assert.fail('Second payout')));
  assert.equal(h3.data.cash,122);
});