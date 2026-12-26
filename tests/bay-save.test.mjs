import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,migrate,pack,unpack,recover,Household,addParts,recordCash,level} from '../src/bay/save.js';
import {clock,segmentBox,hitCircleBox} from '../src/bay/math.js';

test('Personal household, 36 minute clock, legacy read is non-destructive',()=>{
  const old={version:1,xp:405,items:[],venueBests:{Ferry:5},settings:{venue:'Vertigo'}};
  const before=JSON.stringify(old),p=blank(old);
  assert.deepEqual([clock(p.time),clock(p.time+2160),p.cash,p.home.storage.length,p.guns[0],level(p),p.lv.best.Ferry],['08:00','08:00',95,3,'Pistol',1,4]);
  assert.equal(JSON.stringify(old),before);
  assert.equal(recordCash(p,-96,'x'),false);
  addParts(p,{copper:102});assert.equal(p.parts.copper,99);assert.equal(p.lv.salvage[0].amount,3);
});
test('Corrupt newest bank, two broken banks and a future version are distinct',()=>{
  const one=pack(blank(),1),two=pack(blank(),2);
  two.body=two.body.slice(0,-1);
  assert.equal(recover([two,one]).data.id,unpack(one).id);
  assert.equal(recover([two,one]).recovered,true);
  assert.equal(recover([two]).blocked,true);
  assert.equal(recover([one,pack({...blank(),schema:50},6)]).blocked,true);
  const p=blank();p.schema=1;p.wallet=154;delete p.cash;delete p.bell;
  assert.equal(migrate(p).cash,154);assert.deepEqual(migrate(p).bell.items,[]);
});
test('Storage failure keeps session and receipts. Retry is durable without a second payout',async t=>{
  const original=globalThis.localStorage;
  let full=true;const kv=new Map();
  globalThis.localStorage={setItem(k,v){if(full)throw Error('quota');kv.set(k,v);},getItem(k){return kv.get(k)??null;}};
  t.after(()=>{globalThis.localStorage=original;});
  const h=await new Household('-test').open();
  assert.ok(h.issue);
  assert.equal(await h.reward('same',p=>recordCash(p,21,'pizza')),false);
  assert.equal(h.data.cash,116);full=false;
  assert.ok(await h.reward('same',p=>recordCash(p,21,'pizza')));
  assert.equal(h.data.cash,116);
  const next=await new Household('-test').open();
  assert.ok(await next.reward('same',p=>recordCash(p,21,'pizza')));assert.equal(next.data.cash,116);
  const oldCopy=await new Household('-test').open();
  assert.ok(await next.reward('other',p=>recordCash(p,10,'pizza')));
  oldCopy.data.cash=8;
  assert.equal(await oldCopy.save(),false);
});
test('Sweeps can see over a counter but not through it',()=>{
  const b={x:0,y:.5,z:0,w:2,h:1,d:.3};
  assert.equal(segmentBox({x:0,y:1.6,z:2},{x:0,y:1.2,z:-2},b),Infinity);
  assert.ok(segmentBox({x:0,y:1,z:2},{x:0,y:.2,z:-2},b)<.5);
  const p={x:0,z:.24};
  hitCircleBox(p,.32,b);assert.ok(p.z>.46);
});
