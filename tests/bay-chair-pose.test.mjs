import test from 'node:test';
import assert from 'node:assert/strict';
import {sitMotion,riseMotion,cushionPose,remoteCushion,localCushion} from '../src/bay/chair-pose.js';
import {dist,wrap} from '../src/bay/math.js';

const anchor={x:4.18,z:.169,y:.04,yaw:Math.PI,pitch:-.087};
const start={x:4.2,z:.884,y:.04,yaw:0,pitch:-.936};
const close=(a,b)=>assert.ok(Math.abs(a-b)<.000001,[a,b]);
test('the committed seat is fixed while the approach, turn and knee bend finish at all frame rates',()=>{
  for(const rate of [20,30,60,120]){
    const move=sitMotion(start,anchor,0);
    const player={...anchor,seat:'couch'};
    let last=0,yaw=0;
    for(let tick=0;tick<=rate;tick++){
      const pose=cushionPose(anchor,player,move,tick/rate);
      assert.ok(pose.sitFraction>=last&&pose.sitFraction<=1);
      assert.ok(Math.abs(wrap(pose.yaw-yaw))<.71);
      if(!tick){close(dist(start,pose.pos),0);close(pose.eye,1.59);}
      if(tick===rate){close(dist(pose.pos,anchor),0);close(pose.eye,1.244);close(pose.sitFraction,1);}
      yaw=pose.yaw;last=pose.sitFraction;
    }
    assert.deepEqual(player,{...anchor,seat:'couch'});
  }
});
test('looking at the lap follows the head with the camera and does not rotate the hips',()=>{
  const viewer={...anchor,pitch:-1.382,yaw:anchor.yaw-.921};
  const g={p:viewer,seated:{anchor},elapsed:1};
  const pose=localCushion(g);
  close(pose.yaw,anchor.yaw);close(pose.headYaw,.921);close(pose.lookYaw,viewer.yaw);
  assert.ok(pose.forward>.117&&pose.forward<.158);
  assert.ok(pose.showHands&&pose.resting);
});
test('interrupting a sit begins the rise at the current position with no snap and ends in free movement',()=>{
  for(const time of [.06,.21,.404,1]){
    const now=cushionPose(anchor,anchor,sitMotion(start,anchor,0),time);
    const move=riseMotion(now,time);
    const g={p:{...start,yaw:1.1},rising:move,elapsed:time};
    const first=localCushion(g);
    close(dist(first.pos,now.pos),0);close(first.sitFraction,now.sitFraction);close(first.eye,now.eye);
    g.elapsed=1.5+time;assert.equal(localCushion(g),undefined);assert.equal(g.rising,null);
  }
});
test('new observers see an occupied chair immediately and follow a head turn and a stand without moving the chair',()=>{
  const w={objects:new Map([['couch',{seat:anchor}]])},r={arrived:true,loc:start};
  const a={...anchor,seat:'couch',yaw:anchor.yaw+.905};
  const pose=remoteCushion(r,a,w,11);
  close(pose.sitFraction,1);close(pose.headYaw,-.905);close(pose.yaw,anchor.yaw);
  r.arrived=false;
  a.yaw=anchor.yaw-2.7;
  const turn=remoteCushion(r,a,w,11.08);
  assert.deepEqual(turn.pos,pose.pos);close(turn.headYaw,1.24);
  const stand=remoteCushion(r,start,w,11.22);
  close(stand.sitFraction,1);assert.equal(remoteCushion(r,start,w,11.82),undefined);
});
