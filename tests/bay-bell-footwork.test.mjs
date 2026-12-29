import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from 'three';
import {Person} from '../src/bay/people.js';
import {knightPose} from '../src/bay/bell-arms.js';
import {leadFoot,evadeDistance,evadeTime} from '../src/bay/bell-evade.js';
import {shadowCanvas} from './support/bay-portrait.mjs';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
function stage(t){
 shadowCanvas(t);
 const rig=new Person(null,{},{},"bell");t.after(()=>rig.free());
 function pose(yaw,facing,progress,flight=false,slot=0,faceAtStart=facing){
  const distance=evadeDistance(progress*evadeTime,flight);
  const p={x:Math.sin(yaw)*distance,y:.47,z:-Math.cos(yaw)*distance,yaw:facing,walk:.512};
  const h={action:'evade',slot,progress,dodgeYaw:yaw,lead:leadFoot(yaw,faceAtStart),flight};
  const state=knightPose(rig,h,progress,p);rig.place(p);rig.animate({phase:progress*7.14,...state});
  rig.root.updateMatrixWorld(true);
  return rig.legs.map(({s,foot,shin,thigh},i)=>({
   s,shin:shin.scale.y,thigh:thigh.scale.y,pos:foot.getWorldPosition(new Vector3()),
   up:new Vector3(0,1,0).applyQuaternion(foot.getWorldQuaternion(new Quaternion())),lift:state.plants[i].lift
  }));
 }
 return {pose,rig};
}
test('the push-off and landing soles stay on their stones along eight axes for both types of boots',t=>{
 const {pose}=stage(t);
 for(const flight of [true,false])for(let k=0;k<8;k++){
  const f=1.361,yaw=f+Math.PI*k/4,first=leadFoot(yaw,f)>0?1:0;
  const push=pose(yaw,f,0,flight)[1-first],land=pose(yaw,f,1,flight)[first];
  for(let j=0;j<=60;j++){
   const at=j/60,feet=pose(yaw,f,at,flight);
   for(const foot of feet){
    close(foot.pos.y,.479+foot.lift);close(foot.up.y,1);
    close(foot.shin,.399);close(foot.thigh,.399);
   }
   if(at<.5&&!feet[1-first].lift)close(feet[1-first].pos.distanceTo(push.pos),0);
   if(at>.5&&!feet[first].lift)close(feet[first].pos.distanceTo(land.pos),0);
  }
 }
});
test('turning the camera during a sidestep does not switch the lead leg or cross the boots',t=>{
 const {pose}=stage(t);
 for(let slot=0;slot<4;slot++)for(let j=0;j<=50;j++){
  const at=j/50;
  const [a,b]=pose(Math.PI/2,at*2.2,at,false,slot,0);
  assert.ok(a.pos.distanceTo(b.pos)>.23);
  if(at>.84)close(a.pos.y,.479);
 }
});
