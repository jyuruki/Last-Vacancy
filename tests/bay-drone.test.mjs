import test from 'node:test';
import assert from 'node:assert/strict';
import {newKitchen,Kitchen,saveKitchen} from '../src/bay/pizza-kitchen.js';
import {kitchen as K,patronSpot} from '../src/bay/pizza-plan.js';
import {flightCommand,droneAt,startDelivery,cleanStick,flightStep,alignFlight,speed} from '../src/bay/drone-flight.js';
import {dist,range} from '../src/bay/math.js';
import {airways} from './support/bay-airways.mjs';

function dispatch(){
 const s=newKitchen(),k=new Kitchen(s),p=s.pads[0],q=s.pads[1];
 const a={...K.pads[0],id:'A',space:'town'},b={...a,id:'B'};
 for(const f of [p,q]){
   const o={id:'pie-'+f.index,stage:'cargo',kind:'online',form:'boxed',home:f.index,pad:f.index,effort:{}};
   s.orders.push(o);startDelivery(f,o);
 }
 const cmd=(f,type,fields)=>flightCommand(f,type,fields);
 const send=(m,u=a)=>k.interact(u,m).ok;
 const tick=(n=1,players=[a,b])=>{for(let j=0;j<n;j++)k.tick(1/60,players);};
 tick();
 return {a,b,cmd,send,tick,s,p,q};
}
test('All 19 porches from each pad at 30 and 60 Hz include a mid-route hover, handover and empty return',()=>{
 const result=airways();assert.deepEqual(result.failed,[]);assert.equal(result.count,114);assert.equal(result.bumps,0);
});
test('A turn belongs to one pilot, one pad and one order even when the same pilot resumes',()=>{
 const {b,cmd,send,tick,s,p,q}=dispatch(),pilot=cmd(p,'pilot');
 assert.ok(send(pilot));assert.ok(!send(pilot,b));assert.ok(!send(cmd(q,'pilot')));
 tick(100);
 const stale=['fly','pause','deliver','recall'].map(type=>cmd(p,type,{x:.721,seq:122}));
 assert.ok(!send({type:'fly',seq:255,x:1}));
 assert.ok(!send(cmd(p,'fly',{seq:1.2})));assert.ok(!send(cmd(p,'fly',{seq:Number.MAX_VALUE})));
 assert.ok(send(cmd(p,'fly',{seq:2,y:1})));assert.ok(!send(cmd(p,'fly',{seq:2,y:-1})));
 tick(9);assert.ok(speed(p)>0);
 assert.ok(send(cmd(p,'pause')));assert.equal(p.state,'hover');
 assert.ok(!send(pilot));assert.ok(send(cmd(q,'pilot')));
 for(const m of stale)assert.ok(!send(m),m.type);
 assert.ok(send(cmd(q,'pause')));assert.ok(send(cmd(p,'pilot')));
 const target=patronSpot(p.home);Object.assign(p,{x:target.x,z:target.z,y:1.7,state:'fly'});
 for(const m of stale)assert.ok(!send(m),m.type);
 assert.ok(send(cmd(p,'fly',{seq:1})));assert.equal(p.seq,1);
 const o=s.orders.shift();assert.ok(!send(cmd(p,'deliver')));assert.equal(p.state,'fly');s.orders.unshift(o);
 assert.ok(send(cmd(p,'deliver')));assert.ok(!send(cmd(p,'deliver')));
 assert.equal(q.state,'hover');
});
test('Sleep, absence, silent links and a reload release the craft with cargo and preserve physical position',()=>{
 for(const mode of ['absent','away','interior','stale','load']){
   const {a,cmd,send,tick,s,p}=dispatch();assert.ok(send(cmd(p,'pilot')));tick(98);
   assert.ok(send(cmd(p,'fly',{seq:11,rise:1,x:.5})));tick(18);
   if(mode==='stale')tick(226);
   if(mode==='interior')a.space='foyer';
   if(mode==='away')a.away=true;
   if(mode==='load')saveKitchen(s);
   const spot={...p};tick(65,mode==='absent'?[]:[a]);
   assert.equal(p.state,'hover',mode);assert.equal(p.pilot,'');assert.equal(range(p,spot),0);
   assert.equal(speed(p),0);assert.equal(p.order,'pie-0');
 }
});
test('The guest camera follows live inputs without chasing old host poses during a 300 ms flight delay',()=>{
 const p={...droneAt(0),state:'fly',x:28,y:22,z:-15,home:11};
 const history=[],snaps=[];
 for(let i=1;i<143;i++){
   const input=cleanStick({seq:i,x:.6,y:1,boost:i<70,brake:i>78,yaw:i*.008});
   history.push(input);flightStep(p,input,1/60);
   const snap={...p,seq:i,stamp:i/60};
   snaps.push(snap);
   if(i>18&&i%4===0){
     const original={...p};
     alignFlight(p,snaps[i-19],history,(i-17)/60);
     assert.ok(dist(original,p)<1e-6,'input '+i);
   }
 }
 assert.equal(speed(p),0);
});
test('Loaded recalls slip out from under overhangs before climbing, without colliding or skipping across the street',async()=>{
 const {coverRecalls}=await import('./support/bay-air-safety.mjs');
 const res=coverRecalls();assert.ok(res.checked>=40);assert.deepEqual(res.failed,[]);
});
test('Flying up into an awning or down onto the lantern stops early. Lateral bounds shed speed and let the pilot turn back.',async()=>{
 const {flyMove}=await import('../src/bay/drone-flight.js');
 const {flightSight,crown,belly,flightBounds}=await import('../src/bay/airspace.js');
 const p={...droneAt(1),x:-39,y:1.61,z:8.22,vy:9.52,state:'fly'};
 assert.ok(flyMove(p,null,.42));assert.equal(p.vy,0);assert.ok(p.y+crown<=2.374);
 assert.ok(flightSight(null,p,{...p,y:4.3})<.2);
 Object.assign(p,{x:117,y:17,z:-47,vy:-9.52});
 assert.ok(flyMove(p,null,.389));assert.ok(p.y-belly>=14.619);
 Object.assign(p,{x:129,y:17,z:36,vx:20});
 assert.ok(flyMove(p,null,.16));assert.equal(p.x,flightBounds.x[1]);assert.equal(speed(p),0);
 assert.match(p.edge,/Edge/);flightStep(p,cleanStick({x:-1,yaw:0}),1/60);assert.ok(p.x<flightBounds.x[1]);
});
test('A new loft, extension and garage each provide cover to the flight camera',async()=>{
 const {flightSight}=await import('../src/bay/airspace.js');
 const testRoof=(x,z,plan)=>flightSight({homePlan:plan},{x,y:11,z},{x,y:1,z});
 const normal={rooms:[]},expanded={upper:true,rooms:[{x:-10,z:1,w:6,d:6,id:'workshop'}]};
 assert.ok(testRoof(0,0,normal)>testRoof(0,0,expanded)+.247);
 assert.ok(testRoof(12,0,normal)<.8);
 assert.equal(testRoof(-10,1,normal),1);
 assert.ok(testRoof(-10,1,expanded)<.9);
});