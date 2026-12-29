import test from 'node:test';
import assert from 'node:assert/strict';
import {Space,localToWorld} from '../src/bay/space.js';
import {graspPoint,beginGrasp,pressAngle,reachPose} from '../src/bay/latch.js';
import {Person} from '../src/bay/people.js';

function make(dir=0){
  const w=new Space({p:{x:0,y:0,z:0},sound:{play(){}}},'foyer');
  const d=w.door('sample',2.11,.04,-1.14,dir,{width:1.7});
  return {w,d};
}
test('both palms can press and release the actual batched handle with an angled frame and no extra draw call',t=>{
  const prior=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
  t.after(()=>{if(prior)globalThis.document=prior;else delete globalThis.document;});
  for(const dir of [0,.627,-Math.PI*.5,Math.PI])for(const side of [-1,1]){
    const {w,d}=make(dir);
    const rig=new Person(w.dynamic);
    const p={...localToWorld(d,.372,0,side*.43),yaw:dir+(side>0?0:Math.PI)};
    rig.place(p);
    const q=beginGrasp(d,p,0);
    assert.equal(q.side,side);assert.equal(q.arm,side===1?0:1);
    assert.equal(d.leaf.children.length,1);
    const mesh=d.leaf.children[0],attr=mesh.geometry.attributes.position;
    const before=attr.array.slice();
    d.set(true,side);
    for(let i=0;i<6;i++)d.tick(1/60);
    const t=.1,pose=reachPose(q,p,rig.width,t);
    d.press(pressAngle(t));d.leaf.updateWorldMatrix(true,true);
    const j=attr.count-(side===1?24:48),centre=mesh.position.clone().set(0,0,0);
    for(let i=0;i<24;i++)centre.add(centre.clone().fromBufferAttribute(attr,i+j));
    centre.divideScalar(24).applyMatrix4(mesh.matrixWorld);
    rig.animate({t,...pose});
    const hand=rig.arms[q.arm].hand,actual=hand.getWorldPosition(hand.position.clone());
    assert.ok(actual.distanceTo(centre)<.000001);
    assert.notDeepEqual(attr.array,before);d.press(pressAngle(.28));
    assert.deepEqual(attr.array,before);
    assert.equal(reachPose(q,p,rig.width,.4),undefined);
    rig.free();w.free();
  }
});
test('the distant gesture never teleports the player or stretches the arm',()=>{
  const {d,w}=make();
  const p={...localToWorld(d,0,0,2.65),yaw:0},old={...p};
  const q=beginGrasp(d,p,128);
  for(let i=0;i<23;i++){
    const pose=reachPose(q,p,1,128+i/60);
    const [x,y,z]=pose.hands[q.arm];
    assert.ok(Math.hypot(x+.236,y-1.349,z)<.586);assert.deepEqual(p,old);
  }
  p.yaw=Math.PI;
  assert.equal(reachPose(q,p,1,128.1).hands,undefined);
  w.free();
});
test('a push plate and side bar each take precedence from the nearest side',()=>{
  const {d,w}=make();
  d.pulls=[[null,1.428,.135],[.224,1.314,.118]];
  for(const [x,index] of [[0,0],[.7,1]]){
    const p={...localToWorld(d,x,0,.48),yaw:0};
    const q=beginGrasp(d,p,0);
    assert.equal(q.index,index);
    assert.equal(graspPoint(d,q.side,.1,index).y,d.y+d.pulls[index][1]);
  }
  w.free();
});

test('a manual lever stays within reach through contact before its leaf starts swinging',()=>{
  for(const side of [-1,1])for(const rate of [30,60,90,120]){
    const {d,w}=make(.54);
    const p={...localToWorld(d,.371,0,.477*side),yaw:d.dir+(side>0?0:Math.PI),pitch:-.8};
    const q=beginGrasp(d,p,0);
    d.set(true,side,true,true);
    let contact=0;
    for(let i=1;i<rate*.23;i++){
      const age=i/rate;
      d.tick(1/rate);
      if(age<.086)assert.equal(d.t,0);
      if(age>=.08&&age<.16){
        const grip=graspPoint(d,q.side,age),pose=reachPose(q,p,1,age);
        const [x,y,z]=pose.hands[q.arm],c=Math.cos(p.yaw),s=Math.sin(p.yaw);
        const dist=Math.hypot(p.x-x*c+z*s-grip.x,p.y+y-grip.y,p.z-x*s-z*c-grip.z);
        if(dist<.002)contact++;
      }
    }
    assert.ok(contact>=2);assert.ok(d.t>0);
    w.free();
  }
});
