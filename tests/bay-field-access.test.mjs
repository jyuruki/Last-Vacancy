import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './support/bay-site.mjs';
import {fieldFinds,floorRoute,surveySegment,finishPlan} from '../src/bay/field-access.js';
import {prepareFinds} from '../src/bay/trip-site.js';

function verify(n,route){
 assert.ok(route);
 for(let k=1;k<route.length;k++){
   const a=route[k-1],b=route[k],steps=Math.ceil(a.distanceTo(b)/.107);
   let floor=a.y;
   for(let i=0;i<=steps;i++){
     const p=a.clone().lerp(b,i/steps);p.y=n.groundY(p.x,p.z,floor,.45);
     assert.ok(Number.isFinite(p.y)&&Math.abs(p.y-floor)<.45);
     assert.ok(n.canMove(p.x,p.z,p.y,.32,1.76),p.toArray().join('/'));
     floor=p.y;
   }
 }
}

test('a case in a closed ring of scenery moves into the same room, with a walkable approach and a usable latch',t=>{
 const seed='283376158',{n,site,local:m,open}=fixture(t,'Motel',true,seed);
 const before=fieldFinds(n,seed);
 const c=before[3],q=before[9];
 assert.equal(c.part,'copper');assert.equal(c.roomId,22);assert.equal(q.part,'quartz');assert.equal(q.roomId,18);
 const sealed=c.pos.clone().set(72.994764717,0,-62.26047451);
 assert.equal(n.physics._blocked(sealed.x,sealed.z,sealed.y,.44,1.78),false);
 assert.equal(floorRoute(n,c.roomId,sealed),undefined);
 open();
 assert.deepEqual(fieldFinds(n,seed),before);
 site.things=[...n.interactables,...before.filter(i=>i.type==='case')];
 for(const item of [c,q]){
   const path=floorRoute(n,item.roomId,item.pos);
   verify(n,path);
   m.position.copy(item.approach);
   const to=item.usePosition.clone().sub(m.position);to.y-=1.54;
   m.yaw=-Math.atan2(to.x,-to.z);m.pitch=Math.atan2(to.y,Math.hypot(to.x,to.z));
   assert.equal(site.find().id,item.id);
 }
});

test('the mall route avoids a lip that a long collision stride skipped',t=>{
 const seed='283376160',{n,open}=fixture(t,'Mall',true,seed);
 const a=n.spawn.clone().set(-32.99,8.1,-52.23),b=n.spawn.clone().set(-51.08,8.1,-43.66);
 assert.equal(finishPlan(surveySegment(n,a,b)),false);
 const sites=fieldFinds(n,seed);
 assert.ok(sites.length>=10);open();
 verify(n,floorRoute(n,sites[2].roomId,sites[2].pos));
});

test('changing the planning board discards unfinished searches without committing a partial list',async t=>{
 const seed='283376158',{n}=fixture(t,'Motel',true,seed);
 const w={native:n},controller=new AbortController(),raf=globalThis.requestAnimationFrame;
 t.after(()=>{globalThis.requestAnimationFrame=raf;});
 globalThis.requestAnimationFrame=cb=>setImmediate(cb);
 controller.abort();
 await assert.rejects(prepareFinds(w,seed,controller.signal),{name:'AbortError'});
 assert.equal(w.finds,undefined);
 await prepareFinds(w,seed,new AbortController().signal);
 assert.deepEqual(w.finds.spots,fieldFinds(n,seed));
 assert.ok(w.finds.kits.length);
});
