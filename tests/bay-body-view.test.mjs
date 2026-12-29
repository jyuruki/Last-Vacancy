import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,PerspectiveCamera,Raycaster} from 'three';
import {downward,walkingEye,followHead} from '../src/bay/body-view.js';
import {Person} from '../src/bay/people.js';
import {Space} from '../src/bay/space.js';
import {shadowCanvas} from './support/bay-portrait.mjs';

test('walking gaze stays inside the same collision radius in every direction and follows a sprint',()=>{
  for(let i=0;i<36;i++)for(const pitch of [-1.382,-1.06,-.84,-.3,0,.45,1.22]){
    const p={x:1.24,y:.04,z:-3.31,yaw:i*Math.PI/18,pitch,eye:1.59};
    const target=walkingEye(p),pos={...p,y:p.y+1.19};
    followHead(pos,target,downward(pitch));
    assert.ok(Math.hypot(target.x-p.x,target.z-p.z)<=.27001);
    assert.ok(Math.abs(target.y-pos.y)<=.06201);
    if(pitch< -1.35)assert.ok(Math.hypot(target.x-pos.x,target.z-pos.z)<.016);
  }
});

test('looking down shows the same sleeves and feet without a collar across the reticle in every build',t=>{
  shadowCanvas(t);
  const cam=new PerspectiveCamera(70,844/390,.032,200),ray=new Raycaster();
  for(let build=0;build<3;build++)for(const outer of ['','jacket','storm','over','hoodie']){
    const rig=new Person(null,{build},{outer,wrist:'watch',shoes:'boots'});
    for(const walk of [0,1])for(const pitch of [-1.382,-1.02,-.789,-.21]){
      const p={pitch,walk,x:0,z:0,y:.04,yaw:1.62};
      rig.place(p);rig.animate({...p,phase:1.37,free:true,first:true});
      rig.root.updateMatrixWorld(true);walkingEye(p,cam.position);
      cam.rotation.set(pitch,-p.yaw,0,'YXZ');cam.updateMatrixWorld(true);
      assert.ok(rig.arms.every(o=>o.hand.visible&&o.top.visible&&o.low.visible));
      assert.ok(!rig.head.visible&&!rig.neck.visible);
      ray.setFromCamera({x:0,y:0},cam);
      assert.equal(ray.intersectObject(rig.torso).length,0);
      if(pitch< -1.36&&walk===0)for(const l of rig.legs){
        const foot=l.foot.localToWorld(new Vector3(0,.13,.159)).project(cam);
        assert.ok(foot.y<0&&foot.y>-.9);
        ray.setFromCamera(foot,cam);
        assert.equal(ray.intersectObject(rig.torso).length,0);
        assert.equal(ray.intersectObject(l.thigh).length,0);
      }
    }
    rig.free();
  }
});

test('wrist bands stay round and on the lower arm through varied grips, waves and seats',t=>{
  shadowCanvas(t);
  for(const wrist of ['cord','watch'])for(let build=0;build<3;build++){
    const rig=new Person(null,{build},{wrist,outer:'storm'});
    const arm=rig.arms[1];
    for(const frame of [{seat:true,resting:true},{free:true,pitch:-1.36,walk:1,phase:-1.27},
      {wave:.7},{hands:[null,[.17,1.14,.42]],handTilt:[null,-.72]},{hands:[null,[.42,1.42,.58]]}]){
      rig.animate(frame);rig.root.updateMatrixWorld(true);
      const center=arm.wrist.getWorldPosition(new Vector3());
      const joint=arm.hand.getWorldPosition(new Vector3());
      const elbow=new Vector3(0,.5,0).applyMatrix4(arm.low.matrixWorld);
      const axis=elbow.sub(joint).normalize();
      assert.ok(joint.addScaledVector(axis,.067).distanceTo(center)<1e-6);
      const size=arm.wrist.getWorldScale(new Vector3());
      assert.ok(Math.abs(size.x-size.z)<1e-6&&Math.abs(size.y-1)<1e-6);
      assert.ok(.059*size.x>arm.low.scale.x);
    }
    rig.free();
  }
});

test('the precise edge of a nearby object uses the same sightline as the walking camera',()=>{
  const p={x:1,y:0,z:2,eye:1.59,pitch:-1.3,yaw:0},g={p};
  const w=new Space(g,'foyer');
  const eye=walkingEye(p),dz=.92*Math.cos(p.pitch);
  const spot=w.focus('tile',1,eye.y+.92*Math.sin(p.pitch),eye.z-dz,'Take',()=>{},
    {r:1.9,size:.023,hitbox:{x:1,y:eye.y+.92*Math.sin(p.pitch),z:eye.z-dz,w:.075,h:.075,d:.075}});
  w.focus('shelf',1,.73,1.8,'Inspect',()=>{},{size:.85,r:1.9,bias:-.27});
  assert.equal(w.target(p),spot);w.free();
});
