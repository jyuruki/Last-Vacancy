import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';
import {SURVIVOR} from '../src/player-native.js';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const movement = main.slice(main.indexOf('function tick(dt){'), main.indexOf(' game.lift?.update(game.time);')) + '\n}';
const jump = main.slice(main.indexOf('function jump(){'), main.indexOf('function inspectWeapon(){'));

function simulator(chaseSpeed) {
  const idle = {x:0,y:0,dx:0,dy:0,crouch:false,sprint:false,aim:false,fire:false};
  const game = {time:0,health:100,record:{},machines:{update(){}},chaseScale:chaseSpeed/1.3,
    position:new THREE.Vector3(),velocity:new THREE.Vector3(),yaw:0,pitch:0,vertical:0,
    grounded:true,aimBlend:0,slowUntil:0,knifeUntil:0,reloadUntil:0,buffs:{}};
  const input = {active:true,poll:()=>({...idle})};
  const scope = vm.createContext({THREE,SURVIVOR,game,input,profile:{data:{settings:{sensitivity:1,autoFire:false}}},
    world:{groundY:()=>0,canMove:()=>true,bounds:new THREE.Box3(new THREE.Vector3(-100,-100,-100),new THREE.Vector3(100,100,100))},
    vr:{active:false},document:{hidden:false},active:()=>true,updatePlayerCamera(){},clamp:THREE.MathUtils.clamp});
  vm.runInContext(movement+'\n'+jump,scope);
  return {game,idle,tick:scope.tick,jump:scope.jump};
}

test('chase speed changes flight time while preserving native jump height and acceleration time', () => {
  const peaks = [], flights = [];
  for (const chaseSpeed of [.5,1.3,2]) {
    const f=simulator(chaseSpeed),scale=chaseSpeed/1.3;
    f.idle.y=1;f.tick(.01);
    assert.ok(Math.abs(f.game.velocity.length()-SURVIVOR.acceleration*scale*.01)<1e-9);
    f.idle.y=0;f.tick(.005);
    assert.ok(Math.abs(f.game.velocity.length()-(SURVIVOR.acceleration*.01-SURVIVOR.braking*.005)*scale)<1e-9);
    f.game.velocity.set(0,0,0);f.jump();
    let peak=0,flight=0;
    while(!f.game.grounded&&flight<3){f.tick(.001);flight+=.001;peak=Math.max(peak,f.game.position.y);}
    assert.ok(f.game.grounded);
    peaks.push(peak);flights.push(flight*scale);
  }
  assert.ok(Math.max(...peaks)-Math.min(...peaks)<.003,'changing pace cannot grant higher jumps');
  assert.ok(Math.max(...flights)-Math.min(...flights)<.003,'flight time follows the chosen pace');
  assert.ok(Math.abs(peaks[1]-SURVIVOR.jump**2/(2*SURVIVOR.gravity))<.003);
});

test('Fleet boosts ordinary movement without changing the source crouch speed', () => {
  const f=simulator(1.3);
  f.game.buffs.Fleet=10;f.idle.y=1;f.idle.crouch=true;
  for(let i=0;i<100;i++)f.tick(.01);
  assert.ok(Math.abs(f.game.velocity.length()-SURVIVOR.crouch)<1e-9);
  f.idle.crouch=false;
  for(let i=0;i<100;i++)f.tick(.01);
  assert.ok(Math.abs(f.game.velocity.length()-SURVIVOR.walk*1.55)<1e-9);
});
