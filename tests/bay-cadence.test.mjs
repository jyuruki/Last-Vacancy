import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPON_BY_ID} from '../src/data.js';
import {setupMember,combatCommand,combatTick,shotInterval} from '../src/bay/trip-fight.js';

function setup(key='SMG'){
  const gun={id:key,mag:50,paid:50,free:0,tune:0,capacity:50};
  const director={enemies:[],raycast:()=>[]},shots=[],aims=[];
  const m=setupMember('guest',{guns:[gun],slot:0,stock:{},cards:{},spent:{ammo:{}}},{x:0,y:0,z:0,pitch:0,yaw:0},director,1.3);
  const run={g:{net:{host:true}},director,started:true,random:()=>0,fx:{beam(){}},local:{id:'host'},
    signal:e=>{if(e.kind==='shoot')shots.push(m.time);},
    world:{raycastDistance:(o,v)=>{aims.push(v.clone());return 20;}}};
  const tick=time=>{m.time=run.time=time;combatTick(run,m);};
  const fire=(yaw=0,ads=false)=>{m.yaw=yaw;combatCommand(run,m,'fire',{ads});};
  tick(1);fire();
  return {m,run,gun,fire,tick,shots,aims,period:shotInterval(m,WEAPON_BY_ID[key])};
}
test('late assistance never spends a second shot on an ally converted before the cooldown ends',()=>{
  const {m,run,gun,tick,shots,period}=setup();
  tick(1.041);combatCommand(run,m,'fire',{auto:true});
  assert.equal(m.queuedShot.auto,true);
  run.director.raycast=()=>[{enemy:{convertedUntil:10}}];
  tick(1+period+.002);assert.equal(m.queuedShot,null);
  combatCommand(run,m,'fire',{auto:true});
  assert.equal(gun.mag,49);assert.deepEqual(shots,[1]);
});

test('one early packet keeps the original aim and spends exactly one round at its due time',()=>{
  const {m,gun,fire,tick,shots,aims,period}=setup();
  tick(1.037);fire(-Math.PI/2,true);fire(2);fire(0);
  assert.deepEqual(shots,[1]);assert.equal(gun.mag,49);
  m.yaw=-.6;m.aim=false;
  tick(1+period-.001);assert.deepEqual(shots,[1]);
  tick(1+period+.007);assert.equal(shots.length,2);assert.equal(gun.mag,48);
  assert.ok(aims[1].x>.999);assert.equal(m.yaw,-.6);assert.equal(m.aim,false);
  assert.equal(m.t.spent.ammo.pistol,2);
  tick(2);assert.equal(gun.mag,48);
});
test('the host does not allow catch-up bursts even under a flood of guest trigger packets',()=>{
  for(const key of ['Pistol','SMG','MachinePistol','Carbine','Marksman']){
    const {m,fire,tick,shots,period}=setup(key);
    for(let step=1;step<=120;step++){
      tick(1+step/60);for(let i=0;i<5;i++)fire();
      assert.ok(shots.length<=1+Math.floor((step/60+.00001)/period),key+' at '+step);
    }
    assert.equal(shots.length,Math.floor(2/period)+1);assert.equal(m.sequence,shots.length);
  }
});
test('switching, reloading, slashing, riding or losing contact never carries a shot into another action',()=>{
  for(const change of [
    m=>{m.knife=true;},m=>{m.reloadUntil=2;},m=>{m.swing=2;},m=>{m.transit={riding:true};},
    m=>{m.t.guns[0]={...m.t.guns[0]};},m=>{m.grenading=2;},m=>{m.aidUntil=2;},m=>{m.nextShot+=.2;}
  ]){
    const {m,gun,shots,fire,tick}=setup();
    tick(1.049);fire();assert.ok(m.queuedShot);
    change(m);tick(1.115);assert.equal(m.queuedShot,null);
    assert.deepEqual(shots,[1]);assert.equal(gun.mag,49);
  }
  const {m,fire,tick,shots}=setup();tick(1.042);fire();tick(1.4);
  assert.equal(m.queuedShot,null);assert.deepEqual(shots,[1]);
});
test('slow weapons cannot bank a very early second trigger or borrow a future magazine',()=>{
  const {m,gun,tick,fire}=setup('Marksman');
  tick(1.13);fire();assert.ok(!m.queuedShot);
  gun.mag=0;tick(1.8);fire();assert.ok(!m.queuedShot);
});

test('queued phone angles use the current host muzzle position without replacing the current pose',()=>{
  for(const local of [true,false]){
    const {m,run,gun,tick,shots,aims}=setup('Pistol');
    if(local)run.local=m;
    tick(local?1.18:1.126);
    m.yaw=.625;m.pitch=.32;m.aim=false;
    combatCommand(run,m,'fire',{ads:true,tap:['Pistol',Math.PI/2,0]});
    assert.equal(m.aim,false);assert.equal(m.yaw,.625);assert.equal(m.pitch,.32);
    tick(1.21);assert.equal(shots.length,2);assert.equal(gun.mag,48);
    assert.ok(aims[1].x>.999);assert.equal(m.aim,false);
    assert.equal(m.t.spent.ammo.pistol,2);
  }
});

test('stale or invalid buffered directions cannot spend an unrelated weapon or originate a shot',()=>{
  const {m,run,tick,shots}=setup('SMG');
  tick(1.25);
  for(const tap of [['SMG',Infinity,0],['SMG','1',0],['SMG',0,NaN],['SMG',0,-2],
    ['SMG',4,0],['SMG'],{},['Pistol',0,0],['SMG',0,0,1]]){
    assert.ok(combatCommand(run,m,'fire',{tap})?.reason);
  }
  assert.deepEqual(shots,[1]);
});
