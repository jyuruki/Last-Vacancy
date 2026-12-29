import test from 'node:test';
import assert from 'node:assert/strict';
import {newTransfer,transferAt,trayPose} from '../src/bay/pizza-transfer.js';
import {kitchen as K,rackSpot,ovenPosition} from '../src/bay/pizza-plan.js';
import {dist,range} from '../src/bay/math.js';

const actor={id:'A',x:31.43,z:33.56,y:.064,yaw:-Math.PI/2};
const start={x:30.805,y:1.088,z:33.56,stage:'held',owner:'A',yaw:actor.yaw,seen:10,scale:1};
const held={stage:'held',owner:'A'};
test('Every depth and height of the Ready shelf brings the correct pan out without crossing the one beside it',()=>{
 for(const staffOpen of [false,true])for(let slot=0;slot<10;slot++){
   const source={...rackSpot(slot),stage:'rack',rack:slot,owner:'',seen:10,scale:1};
   const motion=newTransfer(source,held,10,staffOpen);
   const other=rackSpot(slot^1);
   let last=source;
   for(let i=0;i<200;i++){
     const tip=transferAt(motion,10+motion.duration*i/200,start);
     assert.ok(range(last,tip)<.08);
     assert.ok(dist(other,tip)>.932,'pans collided '+[slot,i,staffOpen]);
     if(tip.x<30.5)assert.ok(Math.abs(tip.y-source.y)<.061);
     assert.ok(tip.actor>=0&&tip.actor<=1);
     last=tip;
   }
   assert.ok(range(last,start)<.002);
   assert.equal(transferAt(motion,10+motion.duration+.001,start),undefined);
 }
});
test('Load follows the current lift and conveyor, including second and third pans waiting above the rollers',()=>{
 for(const delay of [0,5,9,16]){
   const origin={...start,x:30.236,z:K.load.z+.284,y:1.034,scale:.826};
   const order={stage:'oven',since:10,start:10+delay},motion=newTransfer(origin,order,10);
   for(const hz of [30,60,120]){
     let prev=origin;
     for(let f=0;f/hz<motion.duration;f++){
       const t=10+f/hz,target={...ovenPosition(order,t),scale:1};
       const q=transferAt(motion,t,target);
       assert.ok(range(q,prev)<.218);assert.ok(q.y>1.002);
       if(q.x<29.53)assert.ok(Math.abs(q.z-target.z)<.017);
       prev=q;
     }
     assert.ok(range(prev,ovenPosition(order,10+motion.duration))<.066);
   }
 }
});
test('A handoff involves both players, cannot replay after leaving the area and takes the shortest turn',()=>{
 const v=newTransfer({...start,yaw:3.11},{stage:'held',owner:'B'},10);
 assert.equal(v.pass,'A');assert.equal(v.actor,'B');
 assert.ok(transferAt(v,10.13,{...start,yaw:-3.11}).yaw>3.1);
 assert.equal(newTransfer(start,held,10),undefined);
 assert.equal(newTransfer(start,{stage:'rack'},10),undefined);
 assert.equal(newTransfer(start,{stage:'take'},12),undefined);
 assert.equal(transferAt(v,10.07,{...start,x:49}),undefined);
});
test('Wrist targets are bounded in the cook’s frame even across the counter. Cargo comes in under the skid',()=>{
 for(let a=-3;a<=3;a+=.25)for(const y of [.21,1.02,1.81])for(const weight of [0,.3,.9,1]){
   const {hands}=trayPose({...actor,yaw:a},{...start,x:29.2,y},weight);
   assert.ok(hands[0][0]<0&&hands[1][0]>0);
   for(const [i,[x,h,z]] of hands.entries())assert.ok(Math.hypot(x-(i?.233:-.233),h-1.349,z)<.677);
 }
 const m=newTransfer({...start,x:39.3,z:36.267,y:1.014},{stage:'cargo'},10);
 const target={...K.pads[0],y:K.pads[0].y-.154,scale:.673};
 for(let j=0;j<80;j++){
   const q=transferAt(m,10+m.duration*j/80,target);
   if(dist(q,target)<.39){assert.ok(q.y<target.y+.026);assert.equal(q.scale,.673);}
 }
});
