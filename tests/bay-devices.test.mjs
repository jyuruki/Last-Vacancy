import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,face,packet} from './support/bay-site.mjs';

function approach(f,kind='device'){
  const items=f.site.things.filter(i=>i.type===kind);
  assert.ok(items.length>0);
  for(const i of items){
    const {x,y,z}=face(i,f.local).position;
    assert.ok(f.n.canMove(x,z,y,.32));
    assert.equal(f.site.find()?.id,i.id);
  }
  face(items[0],f.local);return items[0];
}
test('all seven extension handsets can be targeted, ring a different wing and share a 25-second reset',t=>{
  const a=fixture(t,'Motel'),b=fixture(t,'Motel',false);
  a.open();const phone=approach(a),m=a.local;
  assert.equal(a.site.things.filter(i=>i.type==='device').length,7);
  assert.ok(phone.usePosition.clone().sub(phone.stationPosition).dot(phone.forward)>.22);
  const tap=()=>a.site.activate(m,{id:phone.id});
  assert.ok(tap().ok);
  const lure=a.n.phoneLure;
  assert.equal(lure.until,m.time+9);
  assert.ok(lure.position.distanceTo(m.position)>9);
  b.site.read(packet(a.site));
  const ringing=site=>[...site.equip.states].filter(([,s])=>s.active).map(([i])=>i.id);
  assert.deepEqual(ringing(b.site),ringing(a.site));assert.equal(ringing(a.site).length,1);
  assert.notEqual(ringing(a.site)[0],phone.id);
  m.time=11;a.site.equip.update(1/60,m.time,m);tap();
  assert.equal(a.n.phoneLure,null);assert.match(a.site.prompt(phone,m),/resetting/);
  m.time=27;tap();assert.ok(a.n.phoneLure);
  m.position.addScaledVector(phone.forward,6);assert.equal(tap().ok,false);
});
test('shop shutter reacts to an arriving teammate, reopens, then blocks traversal and can be raised again',t=>{
  const a=fixture(t,'Mall'),b=fixture(t,'Mall',false);
  a.open();const gate=approach(a),m=a.local,p=gate.stationPosition;
  const state=a.site.equip.state(gate),tap=()=>a.site.activate(m,{id:gate.id});
  assert.ok(tap().ok);assert.ok(state.active);
  const guestSignature={position:p.clone()};
  b.site.read(packet(a.site));const guest=b.site.equip.state(b.site.byId.get(gate.id));
  b.site.equip.update(1/60,2.5,guestSignature);
  assert.ok(guest.active);
  a.run.members.set('guest',guestSignature);
  a.site.equip.update(1/60,2.5,m);
  assert.ok(!state.active&&state.setting>0);
  b.site.read(packet(a.site));b.site.equip.update(1/60,2.58,guestSignature);
  assert.ok(!guest.active&&guest.gate.height>0);
  a.run.members.delete('guest');m.time=4;a.site.equip.update(1/60,4,m);
  assert.equal(state.gate.collider.enabled,false);
  tap();a.site.equip.update(1/60,5.2,m);
  assert.ok(state.gate.height>2.1);assert.equal(a.n.canMove(p.x,p.z,p.y,.31),false);
  m.time=5.2;assert.equal(a.site.find()?.id,gate.id);
  tap();a.site.equip.update(1/60,6.4,m);assert.ok(a.n.canMove(p.x,p.z,p.y,.31));
});
test('a washdown moves a walker along its lane while letting the boss hold its ground',t=>{
  const a=fixture(t,'Ferry');a.open();
  const pump=approach(a),m=a.local,s=a.site.equip.state(pump);
  const spot=pump.stationPosition.clone().addScaledVector(pump.forward,1.91);
  const unit=type=>({type,alive:true,position:spot.clone()});
  const walker=unit('normal'),boss=unit('boss');
  m.director={enemies:[walker,boss],stun(e){e.stunUntil=3;}};
  const tap=()=>a.site.activate(m,{id:pump.id});
  tap();assert.ok(s.active);
  for(let i=0;i<15;i++)a.site.equip.update(1/60,2+i/60,m);
  assert.ok(walker.position.distanceTo(spot)>1);assert.equal(boss.position.distanceTo(spot),0);
  assert.equal(walker.stunUntil,3);
  m.time=4.7;a.site.equip.update(1/60,m.time,m);
  tap();assert.ok(!s.active);
  m.time=19;tap();assert.ok(s.active);
});
test('one brass charge protects exactly one scheduled change and a late view reconstructs the same mirror links',t=>{
  const a=fixture(t,'Inbetween'),b=fixture(t,'Inbetween',false);
  a.open();const anchor=approach(a,'anchor');
  const links=n=>n.interactables.filter(i=>i.type==='transit').map(i=>i.destination.id);
  const start=links(a.n);assert.equal(start.length,8);
  assert.ok(a.site.activate(a.local,{id:anchor.id}).ok);
  b.site.read(packet(a.site));assert.ok(b.n.anchored);
  for(const w of [1,2,3,3,4,5])assert.equal(a.n.shiftMirrors(w),false);
  assert.equal(a.n.anchored,false);assert.deepEqual(links(a.n),start);
  assert.equal(a.n.shiftMirrors(6),true);assert.notDeepEqual(links(a.n),start);
  b.site.read(packet(a.site));assert.equal(b.n.anchored,false);assert.deepEqual(links(b.n),links(a.n));
});
