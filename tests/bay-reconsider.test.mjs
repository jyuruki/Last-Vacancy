import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {entryMove,entryPose,clearDepth,EntryStep} from '../src/bay/field-entry.js';
import {inFrame,localToWorld} from '../src/bay/space.js';
import {wrap} from '../src/bay/math.js';

const empty=()=>({spawn:new Vector3(3,2,-7),spawnYaw:0,groundY:()=>2,canMove:()=>true});
const door=p=>({...p,width:2.146,dir:wrap(p.yaw+Math.PI)});
test('all rotated arrival frames preserve the original first step, then allow a retreat',()=>{
  for(const yaw of [0,Math.PI,.248,-1.285,2.515]){
    const n=empty();n.spawnYaw=-yaw;
    const p=entryPose(n),d=door(p);
    assert.ok(Math.abs(wrap(p.yaw-yaw))<1e-6);
    const x=.12*Math.sin(yaw),z=-.12*Math.cos(yaw);
    const q=entryMove(n,d,p,x,z);
    assert.ok(Math.abs(inFrame(d,q).z-.12)<1e-6);
    const r=entryMove(n,d,q,-1.2*x,-1.2*z);
    assert.ok(inFrame(d,r).z<0);
  }
});
test('blocked or unsupported approaches turn to the closest available lane without shifting spawn',()=>{
  for(const voidFloor of [true,false]){
    const n=empty(),blocked=(x,z)=>z< -7.55&&Math.abs(x-3)<.22;
    if(voidFloor)n.groundY=(x,z)=>blocked(x,z)?-Infinity:2;else n.canMove=(x,z)=>!blocked(x,z);
    const p=entryPose(n);assert.equal(n.spawn.distanceTo(p),0);
    assert.ok(Math.abs(p.yaw)>.2&&Math.abs(p.yaw)<.7);
    const q=entryMove(n,door(p),p,Math.sin(p.yaw)*.59,-Math.cos(p.yaw)*.59);
    assert.ok(!blocked(q.x,q.z));
  }
});
test('an occupied spawn can shift nearby on its own floor and never through a wall',()=>{
  const n=empty();
  n.canMove=(x,z)=>Math.hypot(x-3,z+7)>.19;
  assert.ok(n.spawn.distanceTo(entryPose(n))<=.37);
  n.raycastDistance=()=>.12;
  assert.equal(entryPose(n),undefined);
});
test('sliding along the jamb cannot clear a departure, even at high lateral velocity',()=>{
  const n=empty(),p=entryPose(n),d=door(p),q=entryMove(n,d,p,2,-.28);
  assert.ok(Math.abs(inFrame(d,q).x)<.77);
  const g={p:q},desk={commit(w){this.target=w;}},w={native:n};
  const activity=new EntryStep(g,desk,w,{});activity.door=d;
  activity.tick();assert.equal(desk.target,undefined);
  g.p=localToWorld(d,0,0,clearDepth+.004);
  g.panel={};activity.tick();assert.equal(desk.target,undefined);
  g.panel=null;activity.tick();assert.equal(desk.target,w);
});
