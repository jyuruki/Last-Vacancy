import test from 'node:test';
import assert from 'node:assert/strict';
import { SURVIVOR,verticalFieldOfView,advanceReload,refillNativeAmmo } from '../src/player-native.js';

test('camera conversion preserves the native horizontal framing on wide and portrait displays',()=>{
  for(const aspect of [16/9,19.5/9,9/19.5]){
    const vertical=verticalFieldOfView(86,aspect);
    const horizontal=2*Math.atan(Math.tan(vertical*Math.PI/360)*aspect)*180/Math.PI;
    assert.ok(Math.abs(horizontal-86)<1e-9);
  }
});
test('reload seats ammunition at 76 percent and never transfers it twice',()=>{
  const gun={mag:2,reserve:10},state={reloadStart:10,reloadUntil:12,magazineSeated:false};
  advanceReload(state,11.50,gun,12);assert.deepEqual(gun,{mag:2,reserve:10});
  advanceReload(state,11.53,gun,12);assert.deepEqual(gun,{mag:12,reserve:0});
  advanceReload(state,11.9,gun,12);assert.deepEqual(gun,{mag:12,reserve:0});
  assert.equal(advanceReload(state,12,gun,12),true);assert.equal(state.reloadUntil,0);
});
test('cancelled reload does not grant unseated ammunition',()=>{
  const gun={mag:0,reserve:96},state={reloadStart:10,reloadUntil:0,magazineSeated:false};
  advanceReload(state,12,gun,12);assert.deepEqual(gun,{mag:0,reserve:96});
});
test('max ammo uses eight pistol magazines and never reduces an existing reserve',()=>{
  const guns=[{id:'Pistol',mag:0,reserve:10},{id:'Carbine',mag:2,reserve:500},null];
  refillNativeAmmo(guns,g=>({magazine:g.id==='Pistol'?12:30}));
  assert.deepEqual(guns.slice(0,2),[{id:'Pistol',mag:12,reserve:96},{id:'Carbine',mag:30,reserve:500}]);
});
test('Reserves stacks raise each full-ammo floor for stock and packed weapons',()=>{
  const guns=[{id:'Pistol',mag:0,reserve:0},{id:'Carbine',mag:0,reserve:0}];
  refillNativeAmmo(guns,g=>({magazine:g.id==='Pistol'?12:60}),2);
  assert.deepEqual(guns,[{id:'Pistol',mag:12,reserve:116},{id:'Carbine',mag:60,reserve:320}]);
  guns[0].reserve=600;
  refillNativeAmmo(guns,g=>({magazine:g.id==='Pistol'?12:60}),3);
  assert.equal(guns[0].reserve,600);assert.equal(guns[1].reserve,330);
});
test('source jump apex and capsule clearances remain in native scale',()=>{
  assert.ok(Math.abs(SURVIVOR.jump**2/(2*SURVIVOR.gravity)-.6612)<.001);
  assert.equal(SURVIVOR.height/2+.66,SURVIVOR.eye);
  assert.equal(SURVIVOR.crouchHeight/2+.39,SURVIVOR.crouchEye);
});
