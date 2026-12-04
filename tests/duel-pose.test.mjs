import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { prepareBestiary, clearBestiary } from '../src/bestiary.js';
import { DUEL_ATTACKS } from '../src/boss-duels.js';
import { poseDuel, restoreDuelPose } from '../src/duel-pose.js';
import { widowRoute, widowCenter, fallenDive } from '../src/duel-travel.js';
import { createZombie } from '../src/models.js';
import { ProvingHall } from '../src/proving-hall.js';

const poseOf=rig=>rig.mesh.skeleton.bones.flatMap(b=>[...b.position.toArray(),...b.quaternion.toArray(),...b.scale.toArray()]);

test('all sixteen casts pose the shipped skeleton, reset cleanly after interruption and produce distinct opening and alternate gestures',async t=>{
  const fetchBefore=globalThis.fetch;
  globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)));
  t.after(()=>{globalThis.fetch=fetchBefore;clearBestiary();});
  await prepareBestiary('Motel');
  for(let id=1;id<=8;id++){
    const rig=createZombie('boss',id,{bossId:id,venue:'Motel'});assert.equal(rig.authored,true);
    const e={rig}, idle=poseOf(rig),poses=[];
    try{
      for(const kind of [id,id+8]){
        e.bossAction={kind};const time=DUEL_ATTACKS[kind].windup;
        poseDuel(e,time);const sampled=poseOf(rig);assert.ok(sampled.every(Number.isFinite));assert.notDeepEqual(sampled,idle);
        poses.push(sampled);restoreDuelPose(e);assert.deepEqual(poseOf(rig),idle);
        poseDuel(e,time);assert.deepEqual(poseOf(rig),sampled);restoreDuelPose(e);
      }
      assert.notDeepEqual(poses[0],poses[1]);
    }finally{rig.group.userData.dispose();}
  }
});

test('survival Widow validates a real wall and roof, then chooses a facade or a floor pounce as support disappears',()=>{
  const hall=new ProvingHall(new THREE.Scene(),{venue:'Ferry',seed:12}), ray=hall.raycastDistance.bind(hall);
  const action={from:hall.bossSpawn,to:hall.spawn,forward:hall.spawn.clone().sub(hall.bossSpawn).normalize()};
  const e={practice:false,scale:1.86};
  try{
    const interior=widowRoute(hall,e,action);
    assert.equal(interior.mode,3);assert.ok(interior.top.y>interior.base.y+1.5);assert.ok(interior.perch.distanceTo(interior.top)>.8);
    assert.ok(widowCenter(interior,4.1).distanceTo(interior.landing)<1e-6);
    hall.raycastDistance=(o,d,max,...rest)=>d.y>.9?max:ray(o,d,max,...rest);
    assert.equal(widowRoute(hall,e,action).mode,2);
    hall.raycastDistance=(_o,_d,max)=>max;
    const ground=widowRoute(hall,e,action);assert.equal(ground.mode,1);assert.ok(widowCenter(ground,3.8).y>ground.landing.y+.3);
    const dive={...action,from:action.from.clone(),to:action.to.clone()};assert.equal(fallenDive(hall,e,dive),3.6);
    hall.canMove=()=>false;assert.equal(fallenDive(hall,e,dive),0);assert.ok(Math.abs(dive.to.distanceTo(dive.from)-.02)<1e-9);
  }finally{hall.dispose();}
});
