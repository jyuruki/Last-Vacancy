import test from 'node:test';
import assert from 'node:assert/strict';
import {meetCrew,meetingPoint} from '../src/bay/field-arrival.js';
import {FieldTravel} from '../src/bay/field-travel.js';
import {Trip} from '../src/bay/trip.js';
import {v3} from '../src/bay/kit.js';
import {dist} from '../src/bay/math.js';

function party(){
  const ally={id:'leader',position:v3(),forward:v3(0,0,-1),health:90,yaw:0};
  const w={ground:()=>0,safe:()=>true,sight:()=>1};
  const director={alive:[],fields:[]},world={spawn:v3(-220,0,131)};
  const travel={rides:new Map(),released:new Map()};
  const run={time:10,director,w,world,site:{travel},members:new Map([[ally.id,ally]])};
  return {ally,w,director,travel,run,join:()=>meetCrew(run,[ally],'guest')};
}
test('late arrival avoids a firing lane, an infected pool, a marked approach and the nearest attacker',()=>{
  const {ally,join,director:d}=party();
  const p=join();assert.ok(p.z>-.8);
  d.fields=[{kind:'infected',radius:1.48,position:p}];
  const q=join();assert.ok(dist(q,p)>1.9);
  d.spawnWarning={position:q};
  const r=join();assert.ok(dist(r,p)>1.9&&dist(r,q)>2.45);
  d.alive=[{position:r,type:'boss'}];
  const s=join();
  assert.ok(dist(s,r)>2.3&&dist(s,q)>2.45&&dist(s,p)>1.9);
  assert.ok(dist(s,ally.position)<=3.49);
  d.spawnWarning=null;d.alive=[];d.fields[0].position={...p,y:4};
  assert.deepEqual(join(),p);
  d.fields[0]={kind:'cryo',position:p,radius:3};assert.deepEqual(join(),p);
});
test('a clear eye ray cannot carry a guest across a low barrier or a gap in the floor',()=>{
  for(const rail of [true,false]){
    const {w,director,join}=party();
    const edge=(x,z)=>x>.19&&x<.55;
    if(rail)w.safe=q=>!edge(q.x,q.z);
    else w.ground=(x,z)=>edge(x,z)?-4:0;
    director.alive=[{type:'walker',position:v3(-1,0,0)}];
    const p=join();assert.ok(p.x<=.19);assert.ok(dist(p,v3())<3.5);
  }
});
test('cable, lift, blocked mirror and carriage joins use their respective safe meeting points',()=>{
  const {ally,travel,join}=party(),at=v3(40,7,-20);
  ally.transit={riding:true};ally.position.set(28,8,48);
  const ride={route:[v3(),at]};
  travel.rides.set(ally.id,{ticket:{kind:'zipline'},ride});
  assert.equal(meetingPoint(travel,ally),at);
  travel.lift={target:()=>at};
  travel.rides.set(ally.id,{ticket:{kind:'lift'},ride:{}});
  assert.equal(meetingPoint(travel,ally),at);
  travel.n={rooms:[]};
  travel.rides.set(ally.id,{ticket:{kind:'mirror',at:at.toArray()},ride:{destination:{roomId:1,stationPosition:v3(),forward:v3(0,0,-1)}}});
  assert.deepEqual(meetingPoint(travel,ally),at);
  travel.rides.clear();ally.coach=9;travel.rail={arrive:(mate,id)=>({rail:[mate.coach,id]})};
  assert.deepEqual(join(),{rail:[9,'guest']});
});
test('the host holds a new landing against late position packets, then releases it on the first matching step',()=>{
  const {run,travel}=party(),actor={},m={id:'visitor',position:v3(128,1,390),health:92,velocity:v3(2,4,2)};
  run.g={net:{actor:()=>actor}};run.members.set(m.id,m);travel.run=run;
  const at=Trip.prototype.arrival.call(run,m);
  assert.ok(m.invulnUntil>14);assert.equal(m.velocity.length(),0);
  const old={space:'survival',x:128,y:1,z:390};
  const apply=next=>FieldTravel.prototype.anchor.call(travel,{id:m.id},next);
  assert.equal(apply(old),true);assert.equal(dist(at,old),0);
  assert.equal(apply({...old,x:at.x+.1}),true);assert.equal(travel.released.size,0);
  assert.equal(apply(old),false);
});
