import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {VRRig} from '../src/vr-rig.js';

const up = new THREE.Vector3(0,1,0);
const pose = (x,y,z,yaw=0) => ({transform:{
  position:new THREE.Vector3(x,y,z), orientation:new THREE.Quaternion().setFromAxisAngle(up,yaw)
}});
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6, `${a} != ${b}`);

function fixture() {
  const callbacks = [];
  const rig = new VRRig({scene:new THREE.Scene(),renderer:{},onAction:(...args)=>callbacks.push(args),onPause:()=>callbacks.push(['interrupted'])});
  const session = {inputSources:[],visibilityState:'visible'};
  const camera = new THREE.PerspectiveCamera();
  const game = {position:new THREE.Vector3(8,2,-6),yaw:0,health:100,grounded:true};
  const f = {
    view:pose(.9,1.67,-.45), session, rig, callbacks, camera, game,
    world:{groundY:()=>2,canMove:()=>true},
    frame(playing=true) {
      rig.updateFrame({getViewerPose:()=>f.view,getPose:space=>space.pose}, {game,world:f.world,playing});
      rig.syncPlayer(game,camera);
    },
    add(hand) {
      const source = {handedness:hand,targetRaySpace:{pose:pose(hand==='right'?1.15:.7,1.31,-.8)},
        gamepad:{axes:[0,0,0,0],buttons:Array.from({length:6},()=>({pressed:false}))}};
      session.inputSources.push(source);
      return source;
    }
  };
  rig.active = true;
  rig.reference = {};
  rig.session = session;
  rig.place(game.position, game.yaw);
  return f;
}

test('physical head is centered at spawn; snap turns pivot about its current position',()=>{
  const f=fixture(), r=f.add('right');
  f.frame();
  near(f.camera.position.x,8); near(f.camera.position.y,3.67); near(f.camera.position.z,-6);
  const origin = new THREE.Vector3(), direction = new THREE.Vector3();
  assert.ok(f.rig.aim(origin,direction));
  near(origin.x,8.25); near(origin.z,-6.35);
  r.gamepad.axes[2]=1;
  f.frame();
  near(f.game.yaw,-Math.PI/6); near(f.camera.position.x,8); near(f.camera.position.z,-6);
  f.frame(); near(f.game.yaw,-Math.PI/6);
  r.gamepad.axes[2]=0; f.frame(); r.gamepad.axes[2]=1; f.frame();
  near(f.game.yaw,-Math.PI/3);
  assert.equal(f.rig.pointerRay('left'),null);
  assert.equal(f.rig.gunMount.visible,true);
  assert.equal(f.rig.offhandMount.visible,false);
});

test('two independent tracked rays, primary fallback, transit arrival orientation',()=>{
  const f=fixture(), l=f.add('left'), r=f.add('right');
  r.targetRaySpace.pose=pose(.9,1,-.5,Math.PI/2);
  f.frame();
  near(f.rig.pointerRay().direction.x,-1);
  near(f.rig.pointerRay('left').direction.z,-1);
  assert.equal(f.rig.offhandMount.visible,true);
  f.game.yaw=Math.PI; f.game.position.set(-2,4,3);
  f.rig.syncPlayer(f.game,f.camera);
  near(Math.abs(f.game.yaw),Math.PI); near(f.camera.position.y,5.67);
  near(f.rig.pointerRay().direction.x,1);
  f.session.inputSources=[l]; f.frame();
  assert.equal(f.rig.pointerRay('right'),null);
  near(f.rig.pointerRay().direction.z,1);
});

test('room movement sweeps the capsule and never lets head or capsule walk through walls',()=>{
  const f=fixture();
  f.world.canMove=x=>x<=8.25;
  f.frame();
  f.view=pose(1.55,1.67,-.25); f.frame();
  assert.ok(f.game.position.x>8 && f.game.position.x<=8.25);
  near(f.game.position.x,f.camera.position.x); near(f.game.position.z,-5.8);
  const x=f.game.position.x;
  f.view=pose(12,1.67,-.25); f.frame(); // tracking origin jumps
  near(f.game.position.x,x); near(f.camera.position.x,x);
  f.view=pose(11.9,1.1,-.25); f.frame();
  near(f.game.position.x,x-.1);
  assert.equal(f.rig.poll().crouch,true); near(f.camera.position.y,3.1);
});

test('actions use edges, switch to menus cleanly, and prevent held-trigger spillover',()=>{
  const f=fixture(), l=f.add('left'), r=f.add('right');
  f.frame();
  r.gamepad.buttons[0].pressed=true;
  f.rig.handleSelectStart({inputSource:r});
  f.frame(); f.frame();
  assert.deepEqual(f.callbacks,[['trigger']]); assert.ok(f.rig.poll().fire);
  l.gamepad.buttons[5].pressed=true; f.frame();
  assert.deepEqual(f.callbacks.at(-1),['pause']);
  f.frame(false); f.frame(false);
  assert.equal(f.rig.poll().fire,false); assert.equal(f.callbacks.length,2);
  r.gamepad.buttons[0].pressed=false; f.rig.handleSelectEnd({inputSource:r}); f.frame(false);
  r.gamepad.buttons[0].pressed=true; f.frame(false);
  assert.deepEqual(f.callbacks.at(-1),['select','right']);
  f.frame(); assert.equal(f.rig.poll().fire,false);
  r.gamepad.buttons[0].pressed=false; f.frame();
  r.gamepad.buttons[4].pressed=true; f.frame(); assert.deepEqual(f.callbacks.at(-1),['interact']);
});

test('tracking interruptions drop actions and demand an explicit resume',()=>{
  const f=fixture(), r=f.add('right');
  f.frame(); f.view=null; f.frame(); f.frame();
  assert.equal(f.rig.tracked,false); assert.equal(f.rig.pointerRay(),null);
  assert.deepEqual(f.callbacks,[['interrupted']]);
  r.gamepad.buttons[0].pressed=true; f.view=pose(.6,1.67,-.4); f.frame(false);
  assert.ok(f.rig.tracked); assert.deepEqual(f.callbacks,[['interrupted'],['recenterMenu']]);
  assert.equal(f.rig.poll().fire,false);
  f.session.visibilityState='visible-blurred'; f.rig.handleVisibility();
  assert.equal(f.rig.tracked,false); assert.deepEqual(f.callbacks.at(-1),['interrupted']);
});

test('left controller alone can point, select, bring a lost menu back and page it',()=>{
  const f=fixture(), left=f.add('left');
  f.frame(false); assert.equal(f.rig.pointerRay(),f.rig.pointerRay('left'));
  left.gamepad.buttons[0].pressed=true; f.frame(false);
  assert.deepEqual(f.callbacks.at(-1),['select','left']);
  left.gamepad.buttons[0].pressed=false; left.gamepad.buttons[3].pressed=true; f.frame(false);
  assert.deepEqual(f.callbacks.at(-1),['recenterMenu']);
  left.gamepad.buttons[3].pressed=false; left.gamepad.axes[3]=1; f.frame(false);
  assert.deepEqual(f.callbacks.at(-1),['menuDown']);
  const previousPosition=f.rig.head.position.clone();
  f.rig.handleReset(); f.view=pose(1.4,1.67,.5,.8); f.frame(false);
  near(f.rig.head.position.distanceTo(previousPosition),0);
  assert.deepEqual(f.callbacks.at(-1),['recenterMenu']);
});

test('visible torch and gun stay inside the near wall while raw pointing remains tracked',()=>{
  const f=fixture(); f.add('left');f.add('right');
  f.world.raycastDistance=()=>.22;
  f.frame();
  assert.ok(f.rig.offhandMount.getObjectByName('Handheld service flashlight'));
  near(f.rig.offhandMount.position.distanceTo(f.rig.head.position),.145);
  near(f.rig.gunMount.position.distanceTo(f.rig.head.position),.145);
  assert.ok(f.rig.pointerRay('right').origin.distanceTo(f.rig.head.position)>.3);
});
