import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {loadNativeRuntime,generateNativeWorld} from '../src/native-runtime.js';
import {NativeWorld} from '../src/native-world.js';

const fixtures=JSON.parse(fs.readFileSync(new URL('./fixtures/native-reference.json',import.meta.url))).snapshots;

test('all seven rendered native worlds retain source walls, meshes, facilities and clear opening positions',async t=>{
 // The same headset browsers that lack Object.hasOwn can lack Array.at.
 const at=Array.prototype.at;
 t.after(()=>{Array.prototype.at=at;});
 Array.prototype.at=undefined;
 await loadNativeRuntime(fs.readFileSync(new URL('../public/assets/native/motel-world.wasm',import.meta.url)));
 for(const spec of fixtures){
  const data=generateNativeWorld(spec),scene=new THREE.Scene(),world=new NativeWorld(scene,{...spec,nativeData:data});
  assert.equal(world.geometryOrigin,'original-cpp');assert.equal(world.rooms.length,data.rooms.length);
  assert.equal(world.renderedNativeShapes,data.shapes.filter(s=>s[0]<3&&s[13]!==false&&s[5]>0&&s[6]>0&&s[7]>0).length,`${spec.venue}: every visible source primitive reaches the renderer`);
  assert.equal(world._nativeMeshes.length,data.meshes.length);
  for(const [index,raw] of data.meshes.entries()){
   const mesh=world._nativeMeshes[index];assert.equal(mesh.geometry.attributes.position.array,raw.positionArray,'drawing shares collision positions');assert.equal(mesh.geometry.index.array,raw.indexArray,'drawing shares collision indices');
   const point=new THREE.Vector3().fromArray(raw.positionArray).applyMatrix4(mesh.matrix);const origin=world.rooms[raw.room]?.center||new THREE.Vector3();
   assert.ok(point.distanceTo(new THREE.Vector3(raw.positionArray[0]/100,raw.positionArray[2]/100,raw.positionArray[1]/100).sub(origin))<1e-4,'the reflected object transform preserves the source vertex position');
  }
  assert.ok(Number.isFinite(world.groundY(world.spawn.x,world.spawn.z,world.spawn.y)),`${spec.venue}: opening floor exists`);
  assert.equal(world.canMove(world.spawn.x,world.spawn.z,world.spawn.y),true,`${spec.venue}: source opening capsule is clear with station colliders present`);
  assert.equal(world._stationArt.length,data.stations.filter(s=>s.art).length,`${spec.venue}: all captured base stations are rendered`);
  for(const item of world.interactables.filter(i=>i.nativeArt))assert.ok(item.model.parent,'source station model is attached');
  if(spec.venue==='Motel'){
   const walls=data.shapes.filter(s=>s[0]===0&&s[13]!==false&&s[7]>=220&&Math.min(s[5],s[6])<=40&&Math.max(s[5],s[6])>=160);
   assert.ok(walls.length>500,'the original Motel contains hundreds of full-height wall segments');
  }
  if(spec.venue==='Nature'){
   assert.equal(world.interactables.filter(i=>i.type==='zipline').length,data.ziplines.length*2);
   for(const room of world.rooms)room.opened=true;world._refreshClosures();
   for(const closure of data.trailClosures)for(const index of closure.meshes){assert.equal(data.meshes[index].enabled,false);assert.equal(world._nativeMeshes[index].visible,false);}
  }
  world.dispose();assert.equal(scene.children.length,0,'disposing releases the world scene');
 }
});
