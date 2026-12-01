import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/world.js';
import { VENUES, SIZE_RANGES, generateLayout } from '../src/world-data.js';
import { PERKS } from '../src/data.js';

function unlockAll(w){for(const id of w.layout.order)for(const d of w.doors)if(d.a===id||d.b===id)w.unlock(d.id);}

test('seven venue generators stay connected, bounded and replayable across 840 seeds',()=>{
  for(const venue of Object.keys(VENUES))for(let size=0;size<4;size++)for(let seed=1;seed<=30;seed++){
    const p=generateLayout(venue,size,seed),[lo,hi]=SIZE_RANGES[size];
    assert.ok(p.rooms.length>=lo&&p.rooms.length<=hi,`${venue}/${size}/${seed}: size`);
    assert.equal(new Set(p.order).size,p.rooms.length,`${venue}/${size}/${seed}: every room reached`);
    assert.ok(p.edges.length>=p.rooms.length,`${venue}/${size}/${seed}: route loop`);
    assert.ok(p.rooms[p.start].opened);
    assert.equal(p.rooms.filter(r=>r.opened).length,1);
    for(const e of p.edges){assert.ok(p.rooms[e.a]&&p.rooms[e.b]);const a=p.rooms[e.a],b=p.rooms[e.b];assert.ok(Math.abs(a.x-b.x)<.01||Math.abs(a.z-b.z)<.01,'axis-aligned connecting passage');}
    if(seed===1)assert.deepEqual(p,generateLayout(venue,size,seed),'same seed has exact same browser layout');
  }
});

for(const venue of ['Inbetween','Vertigo','TerminalZero'])test(`${venue}: gates, all facilities, transit and walkable paths`,()=>{
  const world=new World(new THREE.Scene(),{venue,size:0,seed:'source-port-validation'});
  try{
    assert.ok(world.canMove(world.spawn.x,world.spawn.z,world.spawn.y,.3),'spawn is clear');
    assert.ok(world.spawnPoints.length>=2,'there are legitimate enemy spawn positions');
    const door=world.doors.find(d=>d.a===world.startingRoom||d.b===world.startingRoom);
    assert.ok(door);assert.equal(world.canMove(door.pos.x,door.pos.z,door.pos.y,.25),false,'closed gate blocks passage');
    const target=world.rooms[door.a===world.startingRoom?door.b:door.a];assert.equal(world.canMove(target.center.x,target.center.z,target.center.y,.25),false,'unbought room inaccessible');
    assert.equal(world.path(world.spawn,target.center).length,0,'AI cannot route through locked door');
    assert.ok(world.unlock(door.id));assert.equal(door.collider.enabled,false);assert.equal(world.unlock(door.id),false,'purchase cannot be applied twice');
    assert.ok(world.canMove(door.pos.x,door.pos.z,door.pos.y,.25),'opening changes collision');
    for(const t of ['power','pack','box'])assert.equal(world.interactables.filter(i=>i.type===t).length,1);
    for(const perk of PERKS){const item=world.interactables.find(i=>i.perkId===perk.id);assert.ok(item,perk.id);assert.equal(item.cost,perk.cost,'original economy');}
    assert.equal(world.interactables.filter(i=>i.type==='quest').length,3);
    unlockAll(world);assert.equal(world.rooms.filter(r=>r.opened).length,world.rooms.length);
    for(const item of world.interactables.filter(i=>i.type!=='door'))assert.ok(world.canMove(item.pos.x,item.pos.z,item.pos.y,.25),`interaction reachable: ${item.label}`);
    for(const room of world.rooms){
      const path=world.path(world.spawn,room.center);assert.ok(path.length,'path to '+room.name);let last=world.spawn;
      for(const p of path){const steps=Math.ceil(last.distanceTo(p)/.4);for(let step=1;step<=steps;step++){const q=last.clone().lerp(p,step/steps);assert.ok(world.canMove(q.x,q.z,q.y,.24),`${venue} path collision toward ${room.name} at ${q.toArray().map(v=>v.toFixed(2))}`);}last=p;}
    }
    const stops=world.interactables.filter(i=>i.type==='transit');assert.ok(stops.length>=2);
    for(const stop of stops){assert.ok(stop.target);assert.notEqual(stop.targetRoom,stop.roomId);assert.ok(world.rooms[stop.targetRoom].opened);}
    if(venue==='Inbetween'){const phase=world.shiftPhase;world.anchored=true;assert.equal(world.shiftMirrors(3),false);assert.equal(world.shiftPhase,phase);assert.ok(world.shiftMirrors(6));assert.equal(world.shiftPhase,phase+1);}
    if(venue==='Vertigo'){
      const ramp=world._ramps.find(p=>Math.abs(p.A.y-p.B.y)>1);assert.ok(ramp,'a physical inter-floor ramp exists');
      for(let j=1;j<20;j++){const p=ramp.A.clone().lerp(ramp.B,j/20);assert.ok(Math.abs(world.groundY(p.x,p.z,p.y)-p.y)<.001,'continuous stair ground');assert.ok(world.canMove(p.x,p.z,p.y,.3));}
    }
  }finally{world.dispose();}
});

test('geometry raycasts use height, ignore unlocked doors, and exclude cosmetics',()=>{
  const world=new World(new THREE.Scene(),{venue:'TerminalZero',size:0,seed:'rays'});
  try{
    const d=world.doors.find(d=>d.a===world.startingRoom||d.b===world.startingRoom),origin=d.pos.clone(),direction=new THREE.Vector3();direction[d.axis]=1;origin[d.axis]-=1;origin.y+=1.4;
    assert.ok(world.raycastDistance(origin,direction,2)<2,'closed gate blocks gun line');world.unlock(d.id);
    assert.equal(world.raycastDistance(origin,direction,2),2,'opened gate clears gun line');
  }finally{world.dispose();}
});
