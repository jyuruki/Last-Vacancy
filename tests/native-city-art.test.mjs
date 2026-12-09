import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { nativeCityTier, NativeCityArt } from '../src/native-city-art.js';

test('city detail follows native activation and retirement distances',()=>{
  const block={bounds:[[0,0],[1000,1000]]};
  const at=distance=>new THREE.Vector3(10+distance,15,5);
  assert.equal(nativeCityTier(block,at(61),0,true),2);
  assert.equal(nativeCityTier(block,at(70),2,true),2);
  assert.equal(nativeCityTier(block,at(81),2,true),1);
  assert.equal(nativeCityTier(block,at(145),0,true),1);
  assert.equal(nativeCityTier(block,at(160),1,true),1);
  assert.equal(nativeCityTier(block,at(175),1,true),0);
  assert.equal(nativeCityTier(block,at(0),2,false),0);
});

test('city streamer schedules one source block at a time and aborts on disposal',async()=>{
  const calls=[];
  const world={nativeData:{nativeSeed:989863237,facilitySeed:54,size:0,city:{blocks:[{id:0,bounds:[[0,0],[1000,1000]]},{id:1,bounds:[[1000,0],[2000,1000]]}],exits:[]}},_nativeMeshes:[],libraryArt:{removeChunk(){}},rooms:[]};
  const art=new NativeCityArt(world,{generate:async(options,id,{signal,tier})=>{
    calls.push({id,tier,signal});await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('Cancelled','AbortError'))));
  }});
  art.update(new THREE.Vector3(1,15,1),0);art.update(new THREE.Vector3(1,15,1),1);
  assert.equal(calls.length,1);assert.equal(calls[0].id,0);assert.equal(calls[0].tier,2);
  art.dispose();assert.equal(calls[0].signal.aborted,true);
  await new Promise(resolve=>setImmediate(resolve));assert.equal(art.pending,null);
});

test('city detail retirement restores the permanent source skyline',()=>{
  const far=new THREE.Mesh();far.name='PC39/City/0/Distant';
  const removed=[];
  const world={nativeData:{nativeSeed:989863237,size:0,city:{blocks:[{id:0,bounds:[[0,0],[1000,1000]]}],exits:[]}},_nativeMeshes:[far],libraryArt:{removeChunk:id=>removed.push(id)},rooms:[],_geometries:new Set(),materials:new Map()};
  const art=new NativeCityArt(world,{generate:()=>{throw new Error('Unexpected capture');}});
  const state=art.blocks[0];state.tier=2;state.group=new THREE.Group();state.owned=[];far.visible=false;
  art.update(new THREE.Vector3(1000,15,1000),0);
  assert.equal(state.tier,0);assert.equal(far.visible,true);assert.deepEqual(removed,[0]);
  art.dispose();
});
