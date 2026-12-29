import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPON_BY_ID} from '../src/data.js';
import {makeRound,plateInput,plateState,plateExpired} from '../src/bay/plate-round.js';

function round(space='town',gun='Pistol'){
  const a={id:'june',name:'June',x:space==='town'?-41:4,y:.053,z:0,space};
  const c=makeRound(a,gun,'r1',0);
  Object.assign(a,c.line);
  const to=i=>c.centers[i].center.clone().sub(c.ray.origin).normalize().toArray();
  const act=(t,i,more={},now=t)=>plateInput(c,a,{ticket:'r1',turn:c.turn,t,act:'fire',dir:to(i),...more},now);
  return {c,a,to,act};
}
for(const space of ['town','motel'])test('the host reconstructs twelve different '+space+' plates, even when watching from another world',()=>{
  const {c,act}=round(space);
  assert.equal(plateState(c,0).elapsed,null);
  assert.ok(act(.1,8,{dir:[0,1,0]}));
  assert.equal(plateState(c,1).elapsed,null);
  assert.equal(c.miss,1);
  assert.ok(act(4,0));assert.ok(act(5,0));assert.equal(c.hits,1);assert.equal(c.first,4);
  assert.equal(c.miss,3);
  assert.ok(act(6,1,{act:'reload'}));assert.ok(!act(6.1,2));
  for(let i=1;i<12;i++)assert.ok(act(8+i,i));
  const finish=plateState(c,24);
  assert.equal(finish.elapsed,15);assert.equal(finish.mask,4095);assert.equal(finish.inner,4095);
  assert.equal(finish.hits,12);assert.ok(c.clear);
  assert.equal(act(20,0),false);
  assert.ok(act(21,0,{act:'again'}));assert.equal(c.turn,2);
  assert.equal(act(22,1,{turn:1}),false);
  assert.ok(act(1,0,{},23));assert.equal(c.hits,1);
});

test('the host rejects a claimed score, a wrong seat, an invalid direction and firing without ammunition',()=>{
  const {c,a,act}=round();
  assert.equal(makeRound({...a,x:0},'Pistol','r',0),null);
  for(const invalid of [{seat:'car'},{away:true},{space:'foyer'},{held:'chair'}]){
    assert.equal(makeRound({...a,...invalid},'Pistol','r',0),null);
  }
  assert.equal(makeRound(a,'constructor','r',0),null);
  for(const extra of [{ticket:'mine'},{dir:null},{dir:[20,20,20]},{dir:[1,0,NaN]},{follow:true},{act:'pay'},{act:'again'}]){
    assert.equal(act(.05,1,extra),false);
  }
  assert.equal(act(20,1,{},1),false);
  assert.equal(act(NaN,0),false);
  const shot={act:'fire',t:.2,dir:[0,0,-1],turn:1,ticket:'r1'};
  for(const invalid of [{id:'other'},{x:0},{space:'motel'},{away:true},{y:4},{seat:'chair'}]){
    assert.equal(plateInput(c,{...a,...invalid},shot,.2),false);
  }
  assert.ok(act(.2,0,{hits:12,mask:4095}));assert.equal(c.hits,1);assert.ok(!c.clear);
  assert.equal(act(.21,1),false);
  for(let i=1;i<12;i++)assert.ok(act(i,0));
  assert.equal(c.mag,0);assert.equal(act(12,1),false);
  assert.ok(act(12,2,{act:'reload'}));
  assert.ok(act(12+WEAPON_BY_ID.Pistol.reload,1));
  assert.equal(c.mag,11);assert.equal(c.hits,2);
});

test('server and simulation both bound an attempt, and abandoned lanes expire',()=>{
  const {c,act}=round();
  assert.ok(plateExpired(c,83));
  assert.ok(act(6,1));assert.ok(act(35.95,2));
  assert.equal(act(36.4,3),false);
  assert.equal(plateExpired(c,35),false);assert.equal(plateExpired(c,62),true);
  assert.ok(act(39,0,{act:'again'}));assert.equal(c.mag,12);
  assert.ok(act(.1,0,{},40));assert.equal(act(2,1,{},72),false);
});

test('burst cadence includes both follow-ups and the full trigger cooldown',()=>{
  const {c,act}=round('town','Burst');
  assert.ok(act(0,1));assert.equal(act(.045,2,{follow:true}),false);
  assert.ok(act(.083,2,{follow:true}));assert.ok(act(.166,3,{follow:true}));
  assert.equal(act(.194,4,{follow:true}),false);
  assert.equal(act(.194,4),false);
  assert.ok(act(1,4));assert.equal(c.hits,4);
});
