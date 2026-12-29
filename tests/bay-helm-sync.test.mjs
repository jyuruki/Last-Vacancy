import {test} from 'node:test';
import assert from 'node:assert/strict';
import {launch,stepBoat,fitsBoat,moor} from '../src/bay/boating.js';
import {HelmLog,readHelm,atHelm,changeHelm,blendBoat} from '../src/bay/helm-sync.js';
import {dist} from '../src/bay/math.js';
const start=()=>{
  const b=launch();changeHelm(b,'rae',false);
  return {b,log:new HelmLog()};
};
test('short throttle and rudder pulses survive between snapshots and consume one host step each',()=>{
  const {b,log}=start();
  const input=[{x:0,y:0},{x:-1,y:1},{x:.3,y:-1},{x:0,y:0}];
  for(const u of input)log.add(b,u);
  const packet=log.packet(),frame=readHelm(b,null,packet,0);
  for(const [i,u] of input.entries()){
    const next=atHelm(b,frame,i/60);
    assert.ok(Math.abs(next.x-u.x)<.001);assert.equal(next.y,u.y);assert.equal(b.ack,i+1);
  }
  assert.equal(readHelm(b,frame,packet,.07),undefined);
});
test('duplicate, invalid, expired and previous-pilot inputs cannot power Puffin',()=>{
  const {b,log}=start();
  log.add(b,{x:-1,y:1});const packet=log.packet(),frame=readHelm(b,null,packet,1);
  for(const data of [{seq:0},{helm:[]},{helm:[0,1,2]},{helm:[513,-1]},{helm:[1,1,1,1]},{helm:[null,2]},{helm:['5',0]},{seq:4.1}]){
    assert.ok(!readHelm(b,null,{...packet,...data},1));
  }
  assert.equal(atHelm(b,frame,1.1).y,1);assert.equal(atHelm(b,frame,1.4).y,0);
  for(const op of [()=>changeHelm(b,'rae',true),()=>changeHelm(b,'rae',false),()=>changeHelm(b,'eli',false),()=>moor(b)]){
    op();assert.ok(!readHelm(b,null,packet,1));assert.equal(atHelm(b,frame,1.17).y,0);
    assert.equal(b.ack,0);
  }
});
for(const lag of [2,9,17])test('guest motion at '+Math.round(lag*1000/60)+' ms per direction settles on the verified hull',()=>{
  const {b,log}=start(),c=structuredClone(b),queue=[],frames=[];
  let current;
  for(let i=0;i<861;i++){
    const u={x:i>=233&&i<298?.683:i>=335&&i<397?-.723:0,y:i<322?1:0};
    const input=log.add(c,u);stepBoat(c,input,1/60);
    if(i%4===3)queue.push({t:i+lag,packet:log.packet()});
    if(queue[0]?.t===i)current=readHelm(b,current,queue.shift().packet,i/60);
    stepBoat(b,atHelm(b,current,i/60),1/60);
    if(i%4===3)frames.push({t:i+lag,b:structuredClone(b)});
    if(frames[0]?.t===i)log.correct(c,frames.shift().b);
    assert.ok(fitsBoat(c)&&fitsBoat(b));
  }
  assert.ok(log.items.length<=51);assert.equal(c.v,0);
  assert.ok(dist(b,c)<.01&&Math.abs(b.yaw-c.yaw)<.001);
});
test('interpolation across a corner never places the passenger in a pier',()=>{
 const b={...launch(),x:138.8,z:42.014},q={...launch(),x:143,z:38.7,yaw:Math.PI};
 assert.ok(fitsBoat(b)&&fitsBoat(q));blendBoat(b,q,.49);assert.ok(fitsBoat(b));
});
