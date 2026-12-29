import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {Fleet} from '../src/bay/motors.js';
import {Ownership} from '../src/bay/net.js';
import {car,models,seatPos,canPark} from '../src/bay/driving.js';
import {boardingRoom,doorBodies} from '../src/bay/door-space.js';
import {ridePose} from '../src/bay/car-art.js';
import {range,offset} from '../src/bay/math.js';

function street(type='pippin'){
  const w=new Space({},'test'),c=car('local',type,{x:0,z:0,yaw:0}),m=models[type];
  const people=[];
  const f=Object.assign(Object.create(Fleet.prototype),{cars:[c],world:w,race:{racer:()=>false},g:{net:{roster:()=>people}}});
  c.driver='driver';c.steps={};
  return {w,c,m,f,people};
}

for(const type of ['breaker','pippin'])for(const side of [-1,1]){
 test(type+' '+side+' • clear pavement beyond blocked arc allows exit through an empty opposite seat',()=>{
   const {w,c,m,f}=street(type);
   const driver=side===-1;
   const actor={id:driver?'driver':'friend'};
   c.rider='friend';
   const post=w.solid(side*(m.width/2+1.094),.55,.028,.121,1.11,.121);
   assert.equal(w.safe(offset(c,0,side*(m.width/2+1.59),-1.1),.346),true);
   assert.equal(boardingRoom(w,c,m,side,[]),false);
   assert.equal(f.dismount(actor).ok,false);
   assert.deepEqual(c.steps,{});
   c[driver?'rider':'driver']='';
   const result=f.dismount(actor);
   assert.ok(result.ok&&result.data.cross);
   assert.equal(result.data.side,-side);
   const step=c.steps[-side];
   assert.equal(step.out,true);
   const start=ridePose(c,step.index,step),other=ridePose(c,step.index,{...step,t:1});
   assert.ok(range(start.pos,seatPos(c,step.index))<1e-5);
   assert.ok(range(other.pos,seatPos(c,1-step.index))<1e-5);
   for(let t=1.38;t>.49;t-=.01){
     const pose=ridePose(c,step.index,{...step,t});
     for(const [i,h] of pose.hands.entries()){
       assert.ok(Math.hypot(h[0]-(i?.236:-.236),h[1]-1.349+.35*pose.sitFraction,h[2])<.763,'reach at '+t);
     }
   }
   // An unobstructed exit uses the nearest door.
   post.disabled=true;
   c.steps={};
   assert.equal(f.dismount(actor).data.side,side);
 });
 test(type+' '+side+' • swinging door catches pedestrians and traffic, then releases all temporary shapes',()=>{
   const {w,c,m}=street(type),b=[];
   const p={x:side*(m.width/2+.966),y:.02,z:.012};
   assert.ok(boardingRoom(w,c,m,side,[]));
   assert.equal(boardingRoom(w,c,m,side,[p]),false);
   c.steps[side]={side,t:.51};
   doorBodies(w,c,m,b);
   assert.equal(b.length,5);
   const mid={x:b[3].x,y:.02,z:b[3].z};
   assert.equal(w.safe(mid,.15),false);
   const passer=car('pass','finch',{x:mid.x+.341*side,z:mid.z,yaw:0});
   assert.equal(canPark(passer,passer,{cars:[c],world:w}),false);
   for(let i=0;i<25;i++){
     c.steps[-side]={side:-side,t:.28};
     doorBodies(w,c,m,b);
     assert.equal(w.moving.length,10);
     delete c.steps[-side];
     doorBodies(w,c,m,b);
     assert.equal(w.moving.length,5);
   }
   c.steps={};doorBodies(w,c,m,b);
   assert.equal(w.moving.length,0);
   assert.ok(w.safe(mid,.15));
   assert.ok(canPark(passer,passer,{cars:[c],world:w}));
 });
}
test('Finch has no door arc and can dismount to either side',()=>{
  const {c,f,w}=street('finch');
  w.solid(-.67,.52,0,.28,1,3);
  const q=f.dismount({id:'driver'});
  assert.equal(q.ok,true);assert.equal(q.data.side,1);assert.equal(q.data.cross,false);
  const b=[];
  doorBodies(w,c,models.finch,b);
  assert.deepEqual(b,[]);
});

function reserve(){
 const net={handlers:new Map(),handle(k,f){this.handlers.set(k,f);},channel(k,f){this.channelApi=f;},
   grant(){},on(){},actors:new Map(),ownership:new Ownership(),roster(){return [...this.actors.values()]}};
 const g={s:{id:'organiser',garage:{keys:{}}},net,elapsed:1,world:{id:'foyer'}};
 const f=new Fleet(g);f.world=new Space({},'test');
 const c=f.byId('loan3');
 const actor={id:'pat',space:'town',...offset(c,c.yaw,-1.846,-.25)};
 net.actors.set(actor.id,actor);
 const ok=f.mount(actor,{car:c.id,side:-1,ticket:31});
 assert.ok(ok.ok);
 return {net,c,actor,f,g};
}
test('late cancellation cannot release a confirmed guest or a different boarding request',()=>{
 const {net,c,actor,f}=reserve();
 const decline=net.handlers.get('wheelDecline');
 assert.equal(decline(actor,{car:c.id,ticket:30}).ok,false);
 assert.equal(decline(actor,{car:'other',ticket:31}).ok,false);
 assert.equal(f.reserve.size,1);
 net.channelApi.anchor(actor,{held:'ride'},null);
 assert.equal(f.reserve.size,0);
 assert.equal(decline(actor,{car:c.id,ticket:31}).ok,false);
 assert.equal(c.driver,actor.id);
 net.channelApi.leave(actor.id,'away');
 assert.equal(net.ownership.slots.size,0);assert.equal(c.driver,'');
});
test('an unanswered seat frees itself when the guest never reaches the cabin',()=>{
 const {net,c,f,g}=reserve();
 g.elapsed+=5;net.people=()=>[];
 f.tick(1/60);
 assert.equal(net.ownership.slots.size,0);assert.equal(c.driver,'');
 assert.equal(f.reserve.size,0);assert.deepEqual(c.steps,{});
});
