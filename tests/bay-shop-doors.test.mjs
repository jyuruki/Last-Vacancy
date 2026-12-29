import assert from 'node:assert/strict';
import test from 'node:test';
import {stepResident} from '../src/bay/street-life.js';
import {Space} from '../src/bay/space.js';

// Pixel Tide is just 1.45 m from the pavement centre line. One of
// the two residents on that block heads directly to this shop step.
test('The Regent exit clears 512 pedestrian approaches and the sidewalk remains passable in both directions',()=>{
 const p={x:-83.974,z:5.926,y:0,space:'town'};
 const g={p,people:()=>[p],net:{},sound:{play(){}}};
 const w=g.world=new Space(g,'town');
 const d=w.door('arcadeEntry',-84,.045,7.5,0,{width:2.16,height:2.707,auto:4,name:'Open · Pixel Tide Arcade'});
 for(const sign of [-1,1])w.solid(-84+sign*7,1.1,7.5,11.84,2.2,.19);
 const safe=(q,door)=>w.safe(q,.257,1.72,door);
 for(const sign of [-1,1])for(let x=-88;x<-80;x+=.0625)for(const target of [0,1]){
   d.t=0;d.open=d.moving=d.stalled=false;d.sync();
   const o={x,z:8.95,y:.089,loop:[{x:-84,z:8.95},{x:-84+sign*7,z:8.95},{x:-84+sign*14,z:8.95}],
     target,vx:0,vz:0,wait:0,speed:1.123,active:true,walk:0,wave:0,phase:0,yaw:0,neighbor:true};
   w.walkers=[o];d.set(true,-1,true);
   const step=()=>stepResident(o,.05,[o,p],safe,w.doors);
   for(let i=0;i<94&&d.t<1;i++){d.tick(1/60);if(i%3===0)step();}
   assert.equal(d.t,1,'door stall at '+x);
   for(let i=0;i<320;i++)step();
   assert.ok((o.x+84)*sign>3.96,'blocked pavement at '+x);
 }
 assert.equal(d.focus.title(),'Close Pixel Tide Arcade');
 w.free();
});
