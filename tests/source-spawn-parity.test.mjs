import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EnemyDirector, MUTATIONS, sourceMutationStages, nativeCitySpawnCandidates } from '../src/enemies.js';

const v = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);

test('PC v39 mutation stage choices restart the source seed for each stage', () => {
  // MotelPopulation.cpp / StrainIndex(Seed,Stage) starts a fresh stream at
  // every stage, discards Stage draws and selects from the remaining pool.
  assert.deepEqual(sourceMutationStages(0), ['Armored','Adaptive','Berserker','Resilient']);
  assert.deepEqual(sourceMutationStages(1), ['Adrenal','Pack hunter','Volatile','Armored']);
  assert.deepEqual(sourceMutationStages(7), ['Berserker','Volatile','Adrenal','Armored']);
  assert.deepEqual(sourceMutationStages(1234), ['Resilient','Adrenal','Pack hunter','Berserker']);
  for (let seed=0;seed<256;seed++) {
    const stages=sourceMutationStages(seed);
    assert.equal(stages.length,4);
    assert.ok(stages.every(strain=>MUTATIONS.includes(strain)));
    assert.deepEqual(stages,sourceMutationStages(seed));
  }
});

test('native maps spawn from authored candidates, never fabricated room corners', t => {
  const room={id:0,opened:true,center:v(0,0,0),w:30,d:30};
  const world={
    venue:'Motel',seed:7,nativeData:{entrances:[{room:0}]},rooms:[room],
    spawnPoints:[v(0,0,10)],roomAt:()=>room,
    canMove:(x,z,y)=>Math.abs(x)<15&&Math.abs(z)<15&&Math.abs(y)<.1,
    path:(from,to)=>[to.clone()],
  };
  const director=new EnemyDirector(new THREE.Scene(),world);
  t.after(()=>director.dispose());
  const player={position:v(),forward:v(0,0,-1),health:100,maxHealth:100};
  assert.deepEqual(director._spawnPoint(player).toArray(),[0,0,10]);
  world.spawnPoints=[];
  assert.equal(director._spawnPoint(player),null,'an empty source-candidate list must queue the spawn, not invent a floor entry');
});

test('pre-native replay maps retain legacy room-edge spawn fallback', t => {
  const room={id:0,opened:true,center:v(0,0,0),w:30,d:30};
  const world={venue:'Motel',seed:7,rooms:[room],spawnPoints:[],
    roomAt:()=>room,canMove:()=>true,path:(from,to)=>[to.clone()]};
  const director=new EnemyDirector(new THREE.Scene(),world);
  t.after(()=>director.dispose());
  const player={position:v(),forward:v(0,0,-1),health:100,maxHealth:100};
  assert.ok(director._spawnPoint(player));
});

test('native Terminal Zero city uses a surface collision annulus rather than room edge spawn pads', () => {
  const room={id:24,opened:true,metroKind:'street',center:v(0,15,0),w:100,d:100};
  const world={venue:'TerminalZero',nativeData:{worldVersion:5},rooms:[room],
    roomAt:()=>room,groundY:()=>15,canMove:(x,z)=>Math.abs(x)<35&&Math.abs(z)<35};
  const player={position:v(0,15,0),forward:v(1,0,0),health:100,maxHealth:100};
  const points=nativeCitySpawnCandidates(world,player,1);
  assert.ok(points.length>=20);
  for(const p of points){
    const distance=Math.hypot(p.x,p.z);
    assert.ok(distance>=17.9&&distance<=36.1, 'source city ground spawning annulus');
    assert.equal(p.y,15);
    assert.ok(Math.abs(p.x)<35&&Math.abs(p.z)<35, 'reject blocked capsule candidates');
  }
  const shop={...room,id:25,metroKind:'shop',center:v(0,18,0)};
  world.roomAt=()=>shop;world.groundY=()=>18;
  const upper=nativeCitySpawnCandidates(world,{...player,position:v(0,18,0)},1);
  assert.ok(upper.length>=20);
  assert.ok(upper.every(p=>Math.hypot(p.x,p.z)>=6.9&&Math.hypot(p.x,p.z)<=18.1&&p.y===18));
  assert.deepEqual(nativeCitySpawnCandidates({...world,nativeData:{worldVersion:4}},player),[]);
});
