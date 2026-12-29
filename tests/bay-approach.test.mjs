import test from 'node:test';
import assert from 'node:assert/strict';
import {approach,droneAt,dropReady,stopRun,flightStep,cleanStick} from '../src/bay/drone-flight.js';
import {residences} from '../src/bay/geography.js';
import {patronSpot} from '../src/bay/pizza-plan.js';

test('Runout sums each physics tick through rest including diagonal and boosted flight',()=>{
 for(const hz of [30,60,120])for(const v of [0,.37,1.91,3.68,10.488,14,20.513])for(const a of [0,.534,1.79,-.907]){
   const p={...droneAt(0),x:0,y:21,z:0,state:'fly',vx:v*Math.cos(a),vz:v*Math.sin(a)};
   const u=cleanStick({brake:true,boost:true,x:1,y:1,rise:-1,yaw:-a,pitch:-.1});
   for(let t=0;t<hz;t++)flightStep(p,u,1/hz);
   assert.ok(Math.abs(Math.hypot(p.x,p.z)-stopRun(v,1/hz))<1e-9);
   assert.equal(Math.hypot(p.vx,p.vz),0);
 }
});
test('A fast approach signals earlier than a slow one and ignores flybys, departures and hover',()=>{
 const goal=patronSpot(0),p={...droneAt(0),...goal,x:goal.x-10,y:17,state:'fly',vx:20.513};
 assert.equal(approach(p,goal),'brake');
 p.vx=10.488;assert.equal(approach(p,goal),'');
 p.x+=6;assert.equal(approach(p,goal),'brake');
 p.z+=goal.front*2.47;assert.equal(approach(p,goal),'down');
 p.z=goal.z;p.vx=-20.513;assert.equal(approach(p,goal),'down');
 p.vx=20.513;p.state='hover';assert.equal(approach(p,goal),'');
});
test('All customers show the correction that is actually blocking handover',()=>{
 for(const home of residences.keys()){
   const goal=patronSpot(home),p={...droneAt(0),...goal,state:'fly'};
   for(const [y,offset,vy,expect] of [[.9,1,0,'up'],[3.96,1,0,'down'],[3,1,4,'brake'],[3,1,-4,'brake'],
     [1.1,-1,0,'street'],[2.25,2.5,0,'near'],[2.25,1,0,'ready'],[3.95,-.96,3.67,'ready']]){
     Object.assign(p,{y,z:goal.z+goal.front*offset,vy});
     assert.equal(approach(p,goal),expect);assert.equal(dropReady(p),expect==='ready');
   }
 }
});
