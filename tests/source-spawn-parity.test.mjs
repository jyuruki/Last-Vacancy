import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EnemyDirector, MUTATIONS, sourceMutationStages } from '../src/enemies.js';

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
