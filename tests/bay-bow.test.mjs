import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {knightPose} from '../src/bay/bell-arms.js';
import {bowShape} from '../src/bay/bell-bow.js';
import {dispose} from '../src/bay/kit.js';

function pose(t,slot=3,design=0){
  const rig={rig:new Group()};
  t.after(()=>dispose(rig.rig));
  const load={items:[]};
  if(slot===3)load.items[slot]={design:'bow-'+design,tier:design};
  const take=(h={},pitch=0)=>knightPose(rig,{slot,...h},.72,{pitch},load);
  take();
  return {take,k:rig.armsKit,rig:rig.rig};
}

test('all bows flex without changing the shot direction or stretching the string',t=>{
  for(let design=0;design<4;design++){
    const {k,take,rig}=pose(t,3,design);
    for(const pitch of [-1.08,-.47,0,.48,.966])for(const draw of [0,.33,.67,1]){
      const q=take({drawing:true,draw},pitch);
      const right=new Vector3(...q.hands[0]),left=new Vector3(...q.hands[1]);
      assert.equal(k.arrow.visible,true);
      assert.ok(right.distanceTo(k.arrow.position)<.0001);
      assert.ok(left.distanceTo(k.u.position)<.0001);
      assert.ok(right.distanceTo(new Vector3(-.268,1.349,0))<.74);
      assert.ok(left.distanceTo(new Vector3(.268,1.349,0))<.74);
      const direction=new Vector3(0,0,1).applyQuaternion(k.arrow.quaternion).applyQuaternion(rig.quaternion);
      assert.ok(direction.distanceTo(new Vector3(0,Math.sin(pitch),Math.cos(pitch)))<.0001);
      assert.ok(Math.abs(k.strings.reduce((a,b)=>a+b.scale.y,0)-1.506)<.005);
      const shape=bowShape(draw);
      for(const s of k.strings)assert.ok(s.visible);
      for(const b of k.u.children)assert.equal(b.morphTargetInfluences[0],shape.strain);
      const tip=new Vector3(0,shape.y,shape.z).applyQuaternion(k.u.quaternion).add(left);
      assert.ok(k.strings[1].position.distanceTo(right.clone().lerp(tip,.5))<.0001);
    }
  }
});

test('the hand starts recovery at the last partial draw and the string springs back first',t=>{
  const {k,take}=pose(t);
  const draw=take({drawing:true,draw:.44});
  const at=take({action:'shot',progress:0});
  assert.deepEqual(draw.hands[0],at.hands[0]);
  assert.equal(k.arrow.visible,false);
  take({action:'shot',progress:.157});
  assert.equal(k.u.children[0].morphTargetInfluences[0],0);
});

test('shield and strings reappear after flask, ritual, recovery and revival animations',t=>{
  for(const slot of [0,3]){
    const {take,k}=pose(t,slot);
    const props=slot?[...k.strings,k.arrow]:[k.v];
    for(const action of ['flask','take','turn','aid','strike','down']){
      take({action,progress:.42,down:action==='down'});
      assert.ok(props.every(m=>!m.visible));
      take({guard:true,drawing:true,draw:.6});
      assert.ok(props.every(m=>m.visible));
    }
  }
});
