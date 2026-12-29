import assert from 'node:assert/strict';
import {test} from 'node:test';
import {offset} from '../src/bay/math.js';
import * as T from 'three';
import {car,models,seatPos,handlePos} from '../src/bay/driving.js';
import {carArt,ridePose} from '../src/bay/car-art.js';
const vec=p=>new T.Vector3(p.x,p.y,p.z);
function make(type){
 const c=car('fit',type,{x:2,z:6,yaw:-2.15});
 Object.assign(c,{y:3.83,pitch:.081,roll:-.054,delta:-7.452,lean:type==='finch'?.31:.026,lift:.017});
 return c;
}
const palm=(p,i)=>new T.Vector3(...p.hands[i]).applyEuler(new T.Euler(...p.vehicleTilt)).applyAxisAngle(new T.Vector3(0,1,0),Math.PI-p.yaw).add(vec(p.pos));

const matches=(p,q)=>assert.ok(p.distanceTo(q)<1e-7,[p.toArray(),q.toArray()].join(' versus '));
for(const [type,m] of Object.entries(models)){
 test(type+' • grips in world space follow suspension, banking and the entire steering range',()=>{
   const c=make(type),art=carArt(new T.Group(),c,true,true);
   for(let j=-16;j<=16;j++){
     c.steer=j/16;c.yaw=j*.36;c.roll=j*.004;c.lean=j*(type==='finch'?.028:.003);
     art.apply(c);
     const p=ridePose(c,0,null,true,1.341);
     assert.equal(p.walk,0);assert.equal(p.first,true);assert.equal(p.seat,true);
     matches(vec(seatPos(c)),art.shell.localToWorld(new T.Vector3(-m.hip,m.lift,-m.ahead)));
     for(const i of [0,1]){
       const sign=i?-1:1;
       const target=art.bar?art.bar.localToWorld(new T.Vector3(.296*sign,0,0)):
         art.wheel.localToWorld(new T.Vector3(sign*Math.sqrt(.182**2-.046**2),.046,0));
       matches(palm(p,i),target);
     }
   }
   if(!art.bar){
     c.shift=.0655;
     const changed=ridePose(c,0);
     matches(palm(changed,0),art.shell.localToWorld(new T.Vector3(0,m.lift+.566,.048)));
     matches(palm(changed,1),palm(ridePose({...c,shift:0},0),1));
   }
   art.free();
 });
 if(m.seats===2)test(type+' • outside latch and inside pull stay attached to either moving door',()=>{
   const c=make(type),art=carArt(new T.Group(),c,true,true);
   for(const index of [0,1]){
     const side=index?1:-1,pos=offset(c,c.yaw,side*1.54,-.812);
     art.apply(c);
     matches(vec(handlePos(c,side)),art.doors[index].localToWorld(new T.Vector3(side*.061,type==='pippin'?.916:.792,1.073)));
     for(const t of [.17,.215,.244,.747,.828,.931]){
       const step={t,pos,side,index};
       art.apply(c,{[side]:step});
       const p=ridePose(c,index,step),grip=t>.5?[-side*.153,.733,.301]:[side*.061,type==='pippin'?.916:.792,1.073];
       matches(palm(p,1-index),art.doors[index].localToWorld(new T.Vector3(...grip)));
     }
   }
   art.free();
 });
 test(type+' • no long arm during either mount, dismount or steering',()=>{
   const c=make(type);Object.assign(c,{delta:0,lift:0,lean:0});
   for(const side of [-1,1])for(const turn of [-1,1])for(const f of [-2,0,2])for(const dx of [.35,1.6,2.2]){
     c.steer=turn;
     const pos=offset(c,c.yaw,side*(m.width/2+dx),m.ahead+f,0);
     if(vec(pos).distanceTo(vec(handlePos(c,side)))>2.9)continue;
     for(let j=0;j<=120;j++){
       const t=j/120,p=ridePose(c,m.seats===1||side<0?0:1,{side,t,pos});
       for(let n=0;n<2;n++){
         const shoulder=new T.Vector3(n?.236:-.236,1.349-.35*p.sitFraction-p.kneeDip-.473*(1-Math.cos(p.bendForward)),.473*Math.sin(p.bendForward));
         const d=new T.Vector3(...p.hands[n]).distanceTo(shoulder);
         assert.ok(d<.75,'reach '+d+' at '+t);
       }
     }
   }
 });
}
