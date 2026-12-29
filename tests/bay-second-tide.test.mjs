import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bays,estateDisplay} from '../src/bay/second-tide.js';
import {craft,craftReason,daily} from '../src/bay/economy.js';
import {blank} from '../src/bay/save.js';
import {product} from '../src/bay/catalogue.js';
import {offset} from '../src/bay/math.js';

test('the four physical finds face the aisle, fit the plinths and match the daily repair list',()=>{
  const s=blank(),offered=new Set();
  assert.equal(bays.length,4);
  for(let d=1;d<=100;d++){
    const items=daily(s,d);
    assert.equal(new Set(items.map(r=>r.home)).size,4);
    for(const [i,b] of bays.entries()){
      const r=items[i],stock=estateDisplay(r,false),spec=product[r.home];
      assert.equal(stock.item,r.home);assert.ok(stock.tag.includes('$'+r.cost));
      assert.ok(spec.w<=3.12&&spec.d<=2.06&&spec.h+stock.stand<2.5);
      assert.ok(Math.abs(offset(b,b.yaw,0,2.32).x)<1.7);
      offered.add(stock.item);
      assert.equal(estateDisplay(r,true).item,null);
    }
  }
  assert.equal(offered.size,8);
});
test('a repair is personal, collected once and cannot be made from a stale price after midnight',()=>{
  const s=blank(),a=daily(s,1).find(r=>r.home==='cabinet'),g=structuredClone(s);
  s.parts.steel=2;s.parts.copper=3;
  assert.equal(craftReason(s,a,1),'');
  const before=structuredClone(s);
  assert.match(craft(s,a,2),/changed/);assert.deepEqual(s,before);
  assert.equal(craft(s,a,1),'');assert.equal(s.home.storage.at(-1).kind,'cabinet');
  const paid=structuredClone(s);
  assert.equal(craft(s,a,1),'Sold');assert.deepEqual(s,paid);
  assert.equal(s.cash,17);assert.equal(s.parts.steel+s.parts.copper,0);
  assert.match(craftReason(g,a,1),/Missing/);
});
