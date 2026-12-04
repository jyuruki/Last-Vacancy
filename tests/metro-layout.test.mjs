import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {makeMetroPlan} from '../src/metro-plan.js';
import {upgradeMetroCapture} from '../src/metro-layout.js';
import {NativeWorld} from '../src/native-world.js';
import {NativeCollision,nativePosition} from '../src/native-collision.js';
import {loadNativeRuntime,generateNativeWorld} from '../src/native-runtime.js';

const seedOptions=seed=>({venue:'TerminalZero',requestedSeed:String(seed),nativeSeed:seed,size:(seed>>>22)&3,stations:[]});
function walk(physics,points,label) {
  assert.ok(points.length>=2,label+' has a route');
  let previous=points[0].y;
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i],steps=Math.max(1,Math.ceil(a.distanceTo(b)/.23));
    for(let j=0;j<=steps;j++) {
      const p=a.clone().lerp(b,j/steps),floor=physics.groundY(p.x,p.z,previous);
      assert.ok(Number.isFinite(floor)&&Math.abs(floor-p.y)<.47,label+' continuous floor');
      assert.ok(physics.canMove(p.x,p.z,floor,.32),label+' clear capsule');
      previous=floor;
    }
  }
}
function collision(seed,version=3) {
  const data=upgradeMetroCapture(seedOptions(seed),version);
  const rooms=data.rooms.map(r=>({...r,center:nativePosition(r.center),opened:true}));
  const world={rooms,doors:data.passages.map(()=>({opened:true})),colliders:[]};
  return {data,world,physics:new NativeCollision(data,world)};
}
test('0.38 station names, decor and network shape agree with authored PC reference visits',()=>{
  const medium=makeMetroPlan(seedOptions(994057541)),small=makeMetroPlan(seedOptions(989863237));
  assert.equal(medium.stations.length,8);
  assert.equal(medium.lines.length,3);
  assert.equal(medium.stations.find(s=>s.name==='Sakuragawa').theme,3);
  assert.equal(medium.stations.find(s=>s.name==='Yunomori').theme,5);
  assert.ok(small.stations.some(s=>s.name==='Hanazono'));
  for(const seed of [989863237,994057541,0x3b800321,0x3bffffff]) {
    const plan=makeMetroPlan(seedOptions(seed));
    assert.equal(new Set(plan.stations.map(s=>s.name)).size,plan.stations.length);
    assert.equal(plan.stations.reduce((n,s)=>n+s.halls.length+s.platforms.length,0),plan.target);
    assert.ok(plan.lines.some(l=>l.bridges.length));
    for(const line of plan.lines)for(let i=1;i<line.stops.length;i++) {
      const a=line.stops[i-1],b=line.stops[i],axis=line.axis==='x'?'z':'x',distance=b[line.axis]-a[line.axis];
      assert.equal(a[axis],b[axis]);assert.equal(a.y,b.y);
      assert.ok(distance>=464.99&&distance<=795.01);
      assert.ok(a.halfAlong>56.48);
    }
  }
});
test('the PC station stairs, return platform, street and store loft have resident routes and continuous walkable surfaces',()=>{
  const {data,world,physics}=collision(994057541),s=data.metroPlan.stations[0],p=s.platforms[0];
  const center=id=>world.rooms[id].center;
  const deck=v=>new THREE.Vector3(p.x-(p.axis==='z'?v:0),p.y,p.z+(p.axis==='x'?v:0));
  const tests=[
    ['A1',center(s.hallRoom),center(s.exit.roomId)],
    ['platform',center(s.hallRoom),deck(6)],['underpass',deck(6),deck(-6)],
    ['between stations',center(s.plazaRoom),center(data.metroPlan.stations[1].plazaRoom)],
    ['shop loft',center(s.plazaRoom),center(s.shops[0].floors[1]).clone().add(new THREE.Vector3(0,0,4))]
  ];
  for(const [label,a,b] of tests) {
    const path=physics.path(a,b);
    assert.ok(path.length>0,label+' resident path');
    walk(physics,[a,...path],label);
  }
  const department=data.metroPlan.stations.flatMap(s=>s.shops).find(s=>s.trade==='Department store');
  assert.ok(department.floors.length>=3&&department.floors.length<=5);
  assert.equal(physics.roomAt(center(department.floors[2])).id,department.floors[2]);
});
test('every generated passage has collision support on all four map sizes',()=>{
  for(const seed of [989863237,994057541,0x3b800321,0x3bffffff]) {
    const {physics}=collision(seed);
    for(const passage of physics.passages)walk(physics,passage.path,seed+' passage '+passage.id);
  }
});
test('v39 store stairs and side exits keep full capsule clearance on all four map sizes',()=>{
  for(const seed of [989863237,994057541,0x3b800321,0x3bffffff]) {
    const {data,world,physics}=collision(seed,4);
    for(const passage of physics.passages)walk(physics,passage.path,'v39 '+seed+' passage '+passage.id);
    for(const station of data.metroPlan.stations)for(const shop of station.shops){
      assert.ok(Number.isInteger(shop.sideRoom),'shop has an independent side exit');
      const start=world.rooms[station.plazaRoom].center;
      const top=world.rooms[shop.floors[shop.floors.length-1]].center.clone().add(new THREE.Vector3(0,0,4));
      const path=physics.path(start,top);
      assert.ok(path.length,shop.name+' reachable upper floor');
      walk(physics,[start,...path],shop.name+' upper floor');
    }
  }
});
test('rendered Terminal Zero uses native facilities with accessible mounts while v2 stays replayable',async()=>{
  const seed=989863237,spec={venue:'TerminalZero',size:0,seed,facilitySeed:54};
  await loadNativeRuntime(fs.readFileSync(new URL('../public/assets/native/motel-world.wasm',import.meta.url)));
  const legacy=generateNativeWorld(spec),oldRooms=legacy.rooms,newData=upgradeMetroCapture(legacy);
  assert.equal(legacy.rooms,oldRooms);assert.equal(legacy.metroPlan,undefined);
  assert.equal(upgradeMetroCapture(newData),newData);
  const other={...legacy,venue:'Ferry'};assert.equal(upgradeMetroCapture(other),other);
  const expected=legacy.stations.filter(s=>s.kind!==1&&!(s.kind===8&&/Transit|Train|RapidService/.test(s.item)));
  assert.deepEqual(newData.stations.map(s=>s.id),expected.map(s=>s.id));
  const world=new NativeWorld(new THREE.Scene(),{...spec,nativeData:newData});
  try {
    assert.equal(world.layout.version,3);
    assert.equal(world.metroPlan.seed,seed);
    assert.ok(world.canMove(world.spawn.x,world.spawn.z,world.spawn.y));
    for(const station of newData.stations) {
      const p=nativePosition(station.approach);
      assert.ok(world.canMove(p.x,p.z,p.y-1),station.id+' clear use point');
    }
    assert.ok(world.spawnPoints.length>=newData.metroPlan.stations.length);
  } finally {world.dispose();}
});
