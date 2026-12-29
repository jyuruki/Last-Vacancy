import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Box3,Group} from 'three';
import {knightPose} from '../src/bay/bell-arms.js';
import {attackTiming,haftExtension} from '../src/bay/bell-blades.js';
import {dispose} from '../src/bay/kit.js';

const moves=[[0,'attack',1],[0,'attack',2],[0,'attack',3],[0,'riposte',1],[2,'attack',1],[2,'attack',2],[2,'counter',1]];
const hero={x:0,y:0,z:0,yaw:0,pitch:0};
for(const [slot,action,swing] of moves)test((slot?'axe':'sword')+' '+action+' '+swing+' reaches the target at the damage tick and clears the floor',t=>{
 const rig={rig:new Group()};t.after(()=>dispose(rig.rig));
 const [duration,contact]=attackTiming(slot,action,swing);
 for(let design=0;design<4;design++){
  const load={items:[]};load.items[slot]={design:(slot?'axe-':'sword-')+design,tier:design};
  const pose=progress=>knightPose(rig,{slot,action,swing,progress},0,hero,load);
  for(const hz of [30,60,120]){
   const tick=Math.ceil(duration*contact*hz);
   pose(tick/(duration*hz));
   const tip=rig.armsKit.u.localToWorld(new Vector3(0,slot?.82+haftExtension:design===1?1.265:1.188,0));
   assert.ok(tip.z>1.85&&Math.abs(tip.x)<.305&&tip.y>.788&&tip.y<1.34,JSON.stringify([hz,tip]));
  }
  for(let j=0;j<=71;j++){
   const state=pose(j/71),item=rig.armsKit.u;
   rig.rig.updateMatrixWorld(true);
   const bounds=new Box3().setFromObject(item,true);
   assert.ok(bounds.min.y>.018,design+' at '+j+' '+bounds.min.y);
   for(let i=0;i<2;i++){
    const palm=new Vector3(...state.hands[i]);
    const shoulder=new Vector3(i?.245:-.245,1.349-state.duck*.38,0);
    assert.ok(palm.distanceTo(shoulder)<.728);
    if(!i||slot===2){
     palm.sub(item.position).applyQuaternion(item.quaternion.clone().invert());
     assert.ok(Math.hypot(palm.x,palm.z)<.0001);
     if(i)assert.ok(palm.y>.24&&palm.y<.46);
    }
   }
  }
 }
});
