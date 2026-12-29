import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,migrate} from '../src/bay/save.js';
import {craft,craftReason} from '../src/bay/economy.js';
import {place} from '../src/bay/geography.js';
import {benches,workshops} from '../src/bay/bench-plan.js';
import {dist} from '../src/bay/math.js';

test('Front aisle, right work surface and both operator footprints stay inside each shop',()=>{
 for(const id of workshops){
   const b=benches[id],l=place[b.shop];
   assert.equal(b.recipe.shop,b.shop);
   assert.ok(b.u-b.width*.5>1.4&&b.u+b.width*.5<l.w/2-.75);
   assert.ok(b.v+2.8<l.d/2-.41);
   assert.ok(dist(b.stand,b.point)>.5&&dist(b.stand,b.point)<.7);
   assert.ok((b.stand.z-b.z)*l.front>1);
   assert.equal(b.stand.x,b.x);
 }
});
test('Bench recipes match counter rules and produce one real Beacon with no cash loss',()=>{
 const s=blank(),before=s.cash,count=s.home.storage.length;
 const {press:{recipe:press},jig:{recipe:jig}}=benches;
 assert.match(craftReason(s,press),/Missing 4 Copper/);
 Object.assign(s.parts,{copper:4,quartz:2});
 assert.match(craftReason(s,jig),/Missing 2 Copper/);
 assert.equal(craft(s,press),'');assert.equal(s.parts.bars,2);assert.equal(s.parts.copper,0);
 assert.match(craft(s,press),/Missing/);assert.equal(s.parts.bars,2);
 assert.equal(craft(s,jig),'');assert.match(craft(s,jig),/Missing/);
 const again=migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(again.cash,before);assert.equal(again.parts.quartz+again.parts.bars,0);
 assert.equal(again.home.storage.length,count+1);
 assert.equal(again.home.storage.filter(x=>x.kind==='beacon').length,1);
});
