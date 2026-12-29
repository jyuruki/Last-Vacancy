import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Euler} from 'three';
import {launch,aboard,rodOrigin} from '../src/bay/boating.js';
import {deckFrame,onDeck,seatTilt,handrails,helm,wheelHands,wheelTurn,deckLevel} from '../src/bay/boat-fit.js';
const up=new Vector3(0,1,0);
const close=(a,b)=>assert.ok(new Vector3().copy(a).distanceTo(b)<.00001);
test('steering palms remain on the rotating rim under full rudder, roll and pitch',()=>{
 const root=new Group(),wheel=new Group();root.add(wheel);wheel.position.copy(helm);
 for(let i=0;i<97;i++){
   const b={...launch(),x:202,z:137,yaw:i*.239,pitch:.108*Math.sin(i),roll:.136*Math.cos(i),steer:(i-48)/48};
   const frame=deckFrame(b,i);root.position.copy(frame);root.rotation.set(frame.pitch,-frame.yaw,frame.roll,'YXZ');
   wheel.rotation.z=wheelTurn(b.steer);
   const p=aboard(b,0,true,i),e=new Euler(...seatTilt(frame,p.yaw));
   for(const [j,v] of wheelHands(b.steer).entries()){
     const q=new Vector3(...v).applyEuler(e).applyAxisAngle(up,Math.PI-p.yaw).add(p);
     const f=wheel.worldToLocal(q);
     assert.ok(Math.abs(f.z)<.00001&&Math.abs(f.length()-helm.r)<.00001&&f.x*(j?-1:1)>0&&Math.abs(f.y-.043)<.00001);
   }
 }
});
test('crew seats, fishing origins and observed passenger feet share one moving deck',()=>{
 for(let i=0;i<45;i++){
   const b={...launch(),pitch:Math.sin(i)*.097,roll:Math.cos(i)*.136,yaw:i*.469};
   const frame=deckFrame(b,i),root=new Group();root.position.copy(frame);root.rotation.set(frame.pitch,-frame.yaw,frame.roll,'YXZ');
   for(const [seat,[x,z]] of handrails.entries()){
     const p=aboard(b,seat,false,i),o=rodOrigin(b,seat,i);
     close(p,root.localToWorld(new Vector3(x,deckLevel,-z)));close(p,o);
     for(const yaw of [p.yaw,o.yaw+.355]){
       const ankle=new Vector3(-.102,.171,.237);
       const q=ankle.clone().applyEuler(new Euler(...seatTilt(frame,yaw))).applyAxisAngle(up,Math.PI-yaw).add(p);
       const v=ankle.applyAxisAngle(up,Math.PI-yaw+b.yaw);
       close(q,onDeck(frame,x+v.x,deckLevel+v.y,-z+v.z));
     }
   }
 }
});
