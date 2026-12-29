import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {blank} from '../src/bay/save.js';
import {honors,chooseHonor,hallState,sharedHonors} from '../src/bay/honors.js';
import {trophyModel} from '../src/bay/trophies.js';
import {bake,dispose} from '../src/bay/kit.js';

test('a shelf is stable in boss order and shared only with the addition',()=>{
 const s=blank();s.lv.trophies=[honors[7].name,honors[3].name];
 assert.equal(sharedHonors(s),undefined);
 s.home.additions.push('trophy');
 assert.deepEqual(sharedHonors(s),{mask:136,star:-1});
 const g={s,net:{guest:false},writes:0,setup:0,save(){this.writes++},homeChanged(){this.setup++}};
 assert.equal(chooseHonor(g,0),false);assert.equal(chooseHonor(g,3),true);assert.equal(g.writes,1);
 const guest={s:blank(),net:{guest:true,shared:{honors:sharedHonors(s)}}};
 assert.deepEqual(hallState(guest),{mask:136,star:3});
 assert.equal(chooseHonor(guest,7),false);assert.deepEqual(guest.s.lv.trophies,[]);
 guest.s.lv.trophies=[honors[4].name];guest.net.shared={};
 assert.deepEqual(hallState(guest),{mask:0,star:-1});
 guest.net.shared={honors:{mask:1,star:3}};
 assert.equal(hallState(guest).star,-1);
 assert.equal(chooseHonor(g,3),true);assert.equal(g.setup,2);
 assert.equal(hallState(g).star,-1);
});
test('all 8 miniatures fit the 55.2 cm plinth spacing, with every practice tip present',()=>{
 const counts=new Set();
 for(const [i,b] of honors.entries()){
  assert.equal(b.moves.length,3);assert.ok(b.hints.every(Boolean));
  const art=bake(trophyModel(null,i,true,true)),bounds=new Box3().setFromObject(art);
  assert.ok(bounds.max.x<.263&&bounds.min.x>-.263,b.name);
  assert.ok(bounds.max.y<.605&&bounds.min.y>-.01,b.name);
  assert.ok(bounds.max.z<.356&&bounds.min.z>-.356,b.name);
  counts.add(art.children.reduce((n,m)=>n+m.geometry.attributes.position.count,0));
  assert.ok(art.children.length<=2);dispose(art);
 }
 assert.equal(counts.size,8);
});
