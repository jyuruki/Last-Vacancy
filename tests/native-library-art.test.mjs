import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NativeLibraryArt, prepareNativeLibrary, nativeLibraryKey, nativeLibraryPlacement } from '../src/native-library-art.js';
import { nativeMuralRegion, nativeMaterialName, nativeCitySurfaceMaterial } from '../src/native-surface-material.js';

function raw(name,position,room=0){return {path:`/Game/Library/Seating/SM_${name}.SM_${name}`,position,rotation:[0,90,0],scale:[2,2,2],nativeBounds:[[-50,-25,0],[50,25,100]],room};}
function model(name,onDispose){const root=new THREE.Group();root.name=name;root.add(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial()));root.userData.dispose=onDispose;return root;}

test('captured library identities and transforms preserve the exact selected model and ground anchor',()=>{
  const data=raw('Chair',[1000,2000,300]);
  assert.equal(nativeLibraryKey(data.path),'Seating/Chair');
  assert.equal(nativeLibraryKey('/Game/Motel/Service/ServiceSedan.ServiceSedan'),null);
  const placed=nativeLibraryPlacement(data);
  assert.ok(placed.box.min.distanceTo(new THREE.Vector3(9.5,3,19))<1e-6);
  assert.ok(placed.box.max.distanceTo(new THREE.Vector3(10.5,5,21))<1e-6);
  assert.ok(new THREE.Vector3(0,0,0).applyMatrix4(placed.matrix).distanceTo(new THREE.Vector3(10,3,20))<1e-6);
});

test('spawn furnishings preload once, render captured instances, and dispose their assets',async()=>{
  const loaded=[],disposed=[];
  const data={startingRoom:0,spawn:{feet:[0,0,0]},externalMeshes:[raw('Chair',[0,0,0]),raw('Chair',[200,0,0]),raw('Table',[90000,0,0],1)]};
  const catalog={Seating:[{name:'Chair'},{name:'Table'}]};
  const options={catalogLoader:async()=>catalog,loadModel:async row=>{loaded.push(row.name);return model(row.name,()=>disposed.push(row.name));}};
  await prepareNativeLibrary(data,options);
  assert.deepEqual(loaded,['Chair']);
  const world={nativeData:data,group:new THREE.Group(),rooms:[{group:{visible:true}},{group:{visible:false}}]};
  const art=new NativeLibraryArt(world,options);art.update(new THREE.Vector3(),0);
  assert.equal(art.stats.visible,2);
  const batch=world.group.children.find(o=>o.isInstancedMesh);assert.equal(batch.count,2);
  const matrix=new THREE.Matrix4();batch.getMatrixAt(1,matrix);assert.equal(matrix.elements[12],2);
  art.dispose();assert.deepEqual(disposed,['Chair']);assert.equal(world.group.children.length,0);
});

test('missing original model metadata rejects startup rather than silently changing props',async()=>{
  const data={startingRoom:0,spawn:{feet:[0,0,0]},externalMeshes:[raw('Missing',[0,0,0])]};
  await assert.rejects(prepareNativeLibrary(data,{catalogLoader:async()=>({Seating:[]})}),/original Terminal Zero prop is missing/);
});

test('mural regions follow the exact integer source importer crop',()=>{
  const x=[[2,885],[889,1772]],y=[[2,294],[298,589],[593,885]];
  for(let theme=0;theme<6;theme++){
    const bounds=nativeMuralRegion(`T_MetroMural${theme}`);
    const pixel=bounds.map((n,i)=>Math.round(n*(i%2?887:1774)));
    assert.deepEqual(pixel,[x[theme%2][0],y[Math.floor(theme/2)][0],x[theme%2][1],y[Math.floor(theme/2)][1]]);
  }
  assert.equal(nativeMuralRegion('MetroMurals'),null);
  assert.equal(nativeMaterialName('/Game/Motel/Atlas/M_CityStreet.M_CityStreet'),'M_CityStreet');
});

test('city source surface keeps the grain range, emissive fill and vertex colours',()=>{
  const material=nativeCitySurfaceMaterial(null);
  assert.equal(material.vertexColors,true);assert.equal(material.roughness,.86);
  const shader={fragmentShader:'#include <map_fragment>\n#include <emissivemap_fragment>'};
  material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/mix\(0\.85, 1\.15, nativeGrain\)/);
  assert.match(shader.fragmentShader,/diffuseColor.rgb \* 0.86/);
  material.dispose();
});
