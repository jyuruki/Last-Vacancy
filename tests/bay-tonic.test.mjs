import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {takeTonic,sipPhase,sipDuration,poseTonic} from '../src/bay/tonic.js';
import {publicHands} from '../src/bay/crew-weapons.js';
import {handsBusy} from '../src/bay/weapon-hands.js';
import {dispose} from '../src/bay/kit.js';
import {fight} from './support/bay-combat.mjs';

test('a perk is a public hand pose that yields immediately to firing, aim, slashing or reload',t=>{
  for(const action of ['fire','aim','knife','reload']){
    const {m,gun,command,tick}=fight(t);
    gun.mag-=1;const before=gun.mag;
    takeTonic(m,'Jug');tick(1.348);
    assert.ok(sipPhase(m)>.29);
    assert.equal(handsBusy(m),false);
    assert.deepEqual(publicHands(m),[0,-1,7,1+sipDuration,'Jug']);
    command(action,{ads:action==='aim'});
    assert.equal(sipPhase(m),0);
    assert.notEqual(publicHands(m)?.[2],7);
    if(action==='fire')assert.equal(gun.mag,before-1);
    if(action==='knife')assert.ok(m.swing>m.time);
    if(action==='reload')assert.ok(m.reloadUntil>m.time);
  }
});
test('no drinking while aiming, handling a grenade, down or in transit',()=>{
  const m={time:3,health:100,aim:true};
  takeTonic(m,'Revive');assert.equal(sipPhase(m,3.3),0);
  m.aim=false;takeTonic(m,'Revive');
  assert.ok(sipPhase(m,3.21)>0);
  assert.equal(sipPhase({...m,transit:{riding:true}},3.21),0);
  assert.equal(sipPhase({...m,readyFrag:true},3.21),0);
  assert.equal(sipPhase({...m,aidUntil:4},3.21),0);
  assert.equal(sipPhase({...m,health:0},3.21),0);
  assert.equal(sipPhase(m,4.2),0);
});
test('crew grip follows the rim to the moving face and puts the bottle away after each use',()=>{
  const rig=new Group(),head=new Group(),root=new Group(),hand=new Group();
  rig.add(head,root);root.add(hand);
  const kit={root,left:{root:hand,index:new Group()}};
  let last;
  for(const key of ['Jug','DoubleTap','Speed','Revive']){
    for(const duck of [0,1])for(const pitch of [-.56,0,.55]){
      const eye=duck?1.049:1.51;
      head.position.set(0,1.59-.38*duck,0);head.rotation.set(-pitch,.25,0);
      root.position.set(-.147,eye-.261,.52);root.rotation.set(pitch,Math.PI,.012,'YXZ');
      poseTonic(kit,key,.63,{eye,head});
      const lips=head.localToWorld(new Vector3(0,-.088,.164));
      const rim=kit.bottle.localToWorld(new Vector3(0,.146,0));
      assert.ok(lips.distanceTo(rim)<1e-5);
      assert.equal(kit.bottle.visible,true);
      assert.equal(kit.bottle.parent,hand);assert.equal(kit.tonic,key);
      if(last)assert.equal(last.parent,null);
    }
    last=kit.bottle;
    poseTonic(kit,key,0,{eye:1.51,head});
    assert.equal(last.visible,false);
  }
  dispose(rig);
});
