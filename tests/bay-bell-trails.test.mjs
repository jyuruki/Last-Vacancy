import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Group} from 'three';
import {knightPose} from '../src/bay/bell-arms.js';
import {BladeTrails,trailPair} from '../src/bay/bell-trails.js';
import {haftExtension} from '../src/bay/bell-blades.js';
import {Space} from '../src/bay/space.js';
import {dispose} from '../src/bay/kit.js';

const hit={x:1.74,y:.88,z:4.22,yaw:1.186};
const moves=[[0,'attack',1],[0,'attack',2],[0,'attack',3],[0,'riposte',1],[2,'attack',1],[2,'attack',2],[2,'counter',1]];
test('the trail passes through the same points as the three-dimensional blade',t=>{
 const rig={rig:new Group()};t.after(()=>dispose(rig.rig));
 const a=new Vector3(),b=new Vector3();
 for(const [slot,action,swing] of moves)for(let k=0;k<=30;k++){
  const progress=k/30;
  const h={...hit,slot,action,swing,progress};
  knightPose(rig,h,0,hit);
  const tip=rig.armsKit.u.localToWorld(new Vector3(0,slot===2?.839+haftExtension:1.188,0));
  tip.applyAxisAngle(new Vector3(0,1,0),Math.PI-hit.yaw).add(hit);
  trailPair(h,progress,1,a,b);
  if(action==='riposte')a.lerp(b,.5);
  assert.ok(tip.distanceTo(a)<.0001,JSON.stringify({slot,action,swing,progress,tip,a}));
 }
});
test('the lunge trace leaves the start and ends at the extended tip',()=>{
 const h={x:0,y:0,z:-1.274,plant:{x:0,y:0,z:-1.274},yaw:0,action:'riposte',slot:0,swing:1};
 const a=new Vector3(),b=new Vector3();
 trailPair(h,0,1,a,b);assert.ok(a.z> -1.4);
 trailPair(h,.293,1,a,b);assert.ok(a.z< -3.34);
});
test('trails yield to stone and reuse four strips under sustained party activity',t=>{
 const w=new Space({},'bell'),root=new Group(),q=new BladeTrails(root,w);
 const event={x:0,y:0,z:0,yaw:0,action:'riposte',slot:0,swing:1};
 q.play(event);const main=q.pool[0],colors=main.color.array;
 assert.ok(colors.some((n,i)=>i%4===3&&n>0));
 w.solid(0,1,-.48,5,2,.15);
 for(let j=0;j<40;j++){q.play(event);q.draw(1/60);}
 assert.equal(root.children.length,4);
 assert.ok(colors.every((n,i)=>i%4!==3||n===0));
 q.draw(.413);q.draw(.017);assert.ok(q.pool.every(o=>!o.mesh.visible));
 let cleared=0;
 for(const s of q.pool)s.geometry.addEventListener('dispose',()=>cleared++);
 dispose(root);assert.equal(cleared,4);
});
