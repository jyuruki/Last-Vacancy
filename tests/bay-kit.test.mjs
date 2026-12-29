import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Group} from 'three';
import {NativeQuest} from '../src/quests.js';
import {fixture,prepareMetro} from './support/bay-site.mjs';
import {fieldKits,markLockers,connectLocker,sockets,loanKey,writeLockers,readLockers} from '../src/bay/field-lockers.js';
import {mountKits,animateKits} from '../src/bay/field-kits.js';
import {direction,nextSignals,tuningHint,trackedHint} from '../src/bay/dispatch.js';
import {blank} from '../src/bay/save.js';
import {freshPlan,reserveTrip,creditTrip} from '../src/bay/survival-data.js';
import {setupMember,loan} from '../src/bay/trip-fight.js';
import {tripResult} from '../src/bay/settlement.js';
import {dispose} from '../src/bay/kit.js';

function member(){
  const s=blank();s.guns.push('SMG');s.loadout.push('SMG');s.supply.ammo.pistol=67;
  return {s,m:setupMember('one',reserveTrip(s,freshPlan()),{x:0,y:0,z:0,yaw:0,pitch:0},null,1.3)};
}
test('a retired exchange becomes a free circuit, shared connections and one private loan per trip',()=>{
  const i={id:'test',panelKind:10,type:'market',label:'Exchange',cost:1650,stock:11};
  markLockers({interactables:[i]},'444012');
  assert.equal(i.type,'locker');assert.equal(i.cost,0);
  assert.equal(loanKey(i),'Hijacker');
  const state={},site={run:{message(){},signal(){}},lockers:[i],equip:{state:()=>state}};
  const {m,s}=member(),b=member().m;
  const old=structuredClone(m.t.guns);
  const connect=(lead,socket=sockets(i).indexOf(lead),who=m)=>connectLocker(site,i,who,{lead,socket});
  assert.equal(connect(0,(sockets(i).indexOf(0)+1)%3).ok,false);
  for(const bad of [null,undefined,'1',1.5,3,-1,47])assert.equal(connect(bad).ok,false);
  assert.equal(i.wires,0);
  assert.ok(connect(1).ok);assert.ok(connect(0,undefined,b).ok);
  assert.equal(i.wires,3);
  assert.equal(connectLocker(site,i,m,{borrow:true}).ok,false);
  const guest={lockers:[{...i,wires:0}]};readLockers(guest,JSON.parse(JSON.stringify(writeLockers(site))));
  assert.equal(guest.lockers[0].wires,3);
  connect(1);connect(2);
  assert.equal(i.wires,7);assert.ok(state.active);
  assert.deepEqual(m.t.guns,old);
  const take=who=>connectLocker(site,i,who,{borrow:true}).ok;
  m.grenading=1;assert.equal(take(m),false);m.grenading=0;
  assert.equal(take(m),true);assert.equal(b.t.guns.length,2);
  const ammo=m.t.guns[2].free;
  assert.equal(take(m),false);assert.equal(m.t.guns[2].free,ammo);
  assert.equal(take(b),true);
  loan(m,'Fracture');
  assert.deepEqual(m.t.guns.slice(0,2),old);assert.equal(m.t.guns.length,3);
  assert.equal(m.t.guns[2].id,'Fracture');
  const outcome=tripResult(m.t);
  assert.deepEqual(outcome.found,['Hijacker','Fracture']);assert.equal(outcome.borrowed,undefined);
  creditTrip(s,outcome);
  assert.deepEqual(s.guns,['Pistol','SMG']);assert.equal(s.supply.ammo.pistol,67);assert.equal(s.cash,95);
});

import {makeSpots} from '../src/bay/trip-site.js';

test('circuit, relay and tuning clues advance with the actual live objectives',()=>{
  for(const family of [0,1,2]){
    const q=new NativeQuest(187,'Motel');q.family=family;q.tune=2;
    assert.deepEqual(nextSignals(q,false),[0]);
    q.interact(0);
    assert.deepEqual(nextSignals(q,false),family?[1]:[1,2]);
    q.interact(1);q.interact(2);
    if(family===0){
      assert.deepEqual(nextSignals(q,false),['power']);
      assert.deepEqual(nextSignals(q,true),[0]);
      assert.equal(q.interact(0,{power:false}).complete,false);
    }else if(family===1){
      assert.deepEqual(nextSignals(q,false),[2]);
      assert.equal(q.recordKill({sameRoom:false,distance:0}),false);
      for(let j=0;j<4;j++)assert.ok(q.recordKill({sameRoom:true,distance:8.5}));
      assert.match(tuningHint({quest:q}),/4/);
    }else{
      assert.deepEqual(nextSignals(q,false),[2]);
      assert.match(tuningHint({quest:q}),/channel 2/);
      q.interact(2);
      assert.deepEqual(nextSignals(q,false),[0]);
    }
    assert.equal(q.interact(family===1?2:0,{power:true}).complete,true);
    assert.deepEqual(nextSignals(q,true),[]);
  }
});
test('manual tracking is relative to player yaw, distinguishes heights and clears a completed task',()=>{
  const {m}=member(),i={id:'station',type:'locker',label:'Test circuit',pos:new Vector3(0,7,-10)};
  const r={tracked:i,local:m};
  assert.equal(direction(m,i),'Ahead · 10 m · Above');
  m.yaw=-Math.PI/2;assert.match(trackedHint(r),/Left/);
  i.pos.y=-5;assert.match(direction(m,i),/Below/);
  m.t.borrowed=[i.id];assert.equal(trackedHint(r),'');assert.equal(r.tracked,null);
});
test('reachable test case, seal and dispatch across seven real sites, both before and after the gates open',async t=>{
  await prepareMetro();
  for(const venue of ['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero']){
    const disposeSite=[];
    const {n,open,run,local:m,site}=fixture({after:f=>disposeSite.push(f)},venue);
    try{
      const seed='6789123';
      run.plan={venue,seed};run.world=n;
      const ctx={fillRect(){},createRadialGradient(){return {addColorStop(){}};}};
      globalThis.document={createElement:()=>({getContext:()=>ctx})};
      site.root=new Group();
      const spots=makeSpots(run);
      const kits=fieldKits(n,seed,spots);
      assert.ok(kits.some(i=>i.type==='locker'));
      open();
      const again=fieldKits(n,seed,spots);
      assert.deepEqual(kits.map(i=>[i.id,i.pos]),again.map(i=>[i.id,i.pos]));
      site.kits=kits;site.things.push(...kits);
      assert.equal(site.things.filter(i=>i.type==='quest').length,3);
      assert.ok(site.things.some(i=>i.type==='curse'));
      mountKits(site);
      for(const i of kits){
        m.position.copy(i.approach);
        const ray=i.usePosition.clone().sub(m.position);ray.y-=1.54;
        m.yaw=-Math.atan2(ray.x,-ray.z);m.pitch=Math.atan2(ray.y,Math.hypot(ray.x,ray.z));
        assert.ok(n.canMove(m.position.x,m.position.z,m.position.y,.32,1.76));
        assert.equal(site.find()?.id,i.id,venue+' '+i.id);
        assert.ok(i.pos.distanceTo(n.spawn)>9.9);
        assert.ok(n.canMove(i.pos.x,i.pos.z,i.pos.y,.3,1.76));
        if(i.type==='locker'){
          i.wires=7;animateKits(site,.5,2,m.position);
          assert.ok(i.gun.visible&&i.lid.rotation.x< -1);
          m.t.borrowed=[i.id];
          animateKits(site,.5,2,m.position);
          assert.equal(i.gun.visible,false);
        }
      }
    }finally{delete globalThis.document;dispose(site.root);disposeSite.forEach(f=>f());}
  }
});

import {loadLayout} from '../src/bay/trip.js';
test('a transient WebAssembly failure retries once with the same seed and honors cancellation',async()=>{
  const plan=freshPlan('Motel',false,'6789123'),calls=[];
  const abort=new AbortController(),fault=new WebAssembly.RuntimeError('null function');
  const progress=[];
  const value=await loadLayout(plan,abort.signal,v=>progress.push(v),async o=>{
    calls.push(structuredClone(o));if(calls.length===1)throw fault;return 'built';
  });
  assert.equal(value,'built');assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);assert.equal(progress.length,1);
  for(const [cancel,error,expected] of [[false,fault,2],[false,new Error('offline'),1],[true,fault,1]]){
    let attempts=0;
    await assert.rejects(loadLayout(plan,abort.signal,()=>{},async()=>{
      attempts++;if(cancel)abort.abort();throw error;
    }),error);
    assert.equal(attempts,expected);
  }
});
