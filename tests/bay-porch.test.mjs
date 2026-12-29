import test from 'node:test';
import assert from 'node:assert/strict';
import {homeDoors} from '../src/bay/plan.js';
import {porch,clearPorch} from '../src/bay/porch.js';
import {Space} from '../src/bay/space.js';
import {dist} from '../src/bay/math.js';

test('Three new visitors fit on the path and never trap the front door, opening or closing',()=>{
 const g={p:{x:0,y:.04,z:3.2},net:{},sound:{play(){}}};
 const w=g.world=new Space(g,'town'),plan=homeDoors.find(q=>q.id==='front');
 const d=w.door(plan.id,plan.x,.04,plan.z,plan.dir,{width:plan.w,height:plan.h});
 const people=[];
 g.people=()=>people;
 for(const occupied of [null,0,1,2])for(const sign of [1,-1]){
   people.length=0;
   if(occupied!=null)people.push({...porch(occupied),space:'town'});
   for(let i=0;i<3;i++){
     const slot=clearPorch(people),next=porch(slot);
     assert.ok(people.every(o=>dist(o,next)>.84));
     assert.ok(Math.abs(next.x)<2.2&&next.z<8.8&&next.z>8.11);
     people.push({...next,space:'town'});
   }
   for(const open of [true,false]){
     d.set(open,sign,true);
     for(let i=0;i<=75;i++){d.tick(1/120);assert.equal(d.stalled,false);}
     assert.equal(d.t,Number(open));
   }
 }
});
test('The first spot is reusable when its visitor travels, sleeps or goes upstairs',()=>{
 const center={space:'town',...porch()};
 assert.equal(clearPorch([center]),1);
 for(const extra of [{space:'bell'},{away:true},{y:3.26},{x:-4.1}])
   assert.equal(clearPorch([{...center,...extra}]),0);
 for(const invalid of [-1,5,NaN,'1',{}])assert.deepEqual(porch(invalid),porch());
});
