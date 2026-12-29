import test from 'node:test';
import assert from 'node:assert/strict';
import {Space,localToWorld} from '../src/bay/space.js';
import {carryDoor} from '../src/bay/carry-door.js';
import {beginGrasp,graspPoint,reachPose} from '../src/bay/latch.js';
import {heldCarton,gripCarton} from '../src/bay/cartons.js';
import {homeDoors} from '../src/bay/plan.js';
import {furniturePose} from '../src/bay/moving-home.js';

function make(spec){
  const w=new Space({p:{},sound:{play(){}}},'town');
  const d=w.door(spec.id,spec.x,.04,spec.z,spec.dir,{width:spec.w});
  w.houseLayer={doorList:[d]};return {w,d};
}
test('furnishing from both sides of house doors gives the handle priority only when the route is blocked',()=>{
  for(const spec of homeDoors)for(const side of [-1,1]){
    const {w,d}=make(spec);
    const p={...localToWorld(d,.11,0,side*1.71),yaw:d.dir+(side<0?Math.PI:0),pitch:-.2};
    const next={...localToWorld(d,0,0,-side*1.08),kind:'chair'};
    const m={id:'place',source:{id:'chair'},next};
    assert.equal(carryDoor(w,p,m)?.id,spec.id);
    assert.equal(furniturePose({...m,door:d}),undefined);
    assert.equal(carryDoor(w,p,{...m,next:localToWorld(d,0,0,side*.6)}),undefined);
    for(const state of [{drag:{}},{grip:{}}])assert.equal(carryDoor(w,p,{...m,...state}),undefined);
    assert.equal(carryDoor(w,{...p,yaw:p.yaw+1.57},m),undefined);
    assert.equal(carryDoor(w,{...p,y:p.y+3.22},m),undefined);
    const obstacle=localToWorld(d,0,1.29,side*.733);
    const block=w.solid(obstacle.x,obstacle.y,obstacle.z,.55,1.1,.55);
    assert.equal(carryDoor(w,p,m),undefined);block.disabled=true;
    d.portal='foyer';assert.equal(carryDoor(w,p,m),undefined);
    d.portal=null;d.open=true;d.t=.2;
    assert.equal(carryDoor(w,p,m),d);d.t=1;
    assert.equal(carryDoor(w,p,m),undefined);w.free();
  }
});
test('the free hand contacts the lever as the other arm braces a carton, with no drift on redraw',()=>{
  for(const side of [1,-1]){
    const {w,d}=make(homeDoors[2]),box=heldCarton(w.dynamic);
    const p={...localToWorld(d,.345,0,side*.485),yaw:d.dir+(side<0?Math.PI:0),pitch:-.1};
    const hands=gripCarton(box,p,1),start=box.position.clone(),q=beginGrasp(d,p,0);
    const pose=reachPose(q,p,1,.106,false,box),at=box.position.clone();
    assert.ok(Math.abs(at.x)>.16);
    assert.deepEqual(reachPose(q,p,1,.106,false,box),pose);
    assert.ok(at.equals(box.position));
    const grip=graspPoint(d,q.side,.106),[x,y,z]=pose.hands[q.arm],c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    assert.ok(Math.hypot(grip.x-p.x+x*c-z*s,grip.y-p.y-y,grip.z-p.z+x*s+z*c)<.001);
    const support=pose.hands[1-q.arm];
    assert.ok(Math.abs(support[0]-at.x)<.09&&Math.abs(support[1]-at.y)<.05);
    const end=reachPose(q,p,1,.396,false,box);
    assert.ok(box.position.distanceTo(start)<.001);
    for(const [i,hand] of hands.entries())assert.ok(hand.every((v,j)=>Math.abs(end.hands[i][j]-v)<.001));
    w.free();
  }
});