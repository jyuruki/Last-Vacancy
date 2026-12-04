import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { loadCatalog, loadLibraryModel } from '../src/model-library.js';
import { validateBinaryModel } from '../src/binary-model.js';
import { installRangeExhibit } from '../src/range-exhibit.js';

const path = file => new URL('../public/assets/library/'+file,import.meta.url);

test('every one of the 2,330 indexed models resolves to a complete independent GLB package member',()=>{
  const catalog=JSON.parse(readFileSync(path('catalog.json')));
  assert.equal(Object.keys(catalog).length,79);
  assert.equal(Object.values(catalog).flat().length,2330);
  assert.equal(catalog.Wonder.length,12);
  for(const [group,rows] of Object.entries(catalog)){
    const packs=new Map();
    for(const [name,,number,offset,length] of rows){
      if(!packs.has(number))packs.set(number,readFileSync(path(group+'-'+number+'.pack')));
      const pack=packs.get(number);
      assert.ok(offset+length<=pack.length,group+'/'+name);
      const glb=gunzipSync(pack.subarray(offset,offset+length));
      validateBinaryModel(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength));
    }
  }
});

test('gallery displays the same model from HTTP range or whole-pack responses, then releases its stand',async t=>{
  let partial=false,requests=0;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const name=String(url).split('/').pop();
    const data=readFileSync(path(name));
    if(name==='catalog.json')return new Response(data);
    requests++;
    const [,start,end]=options.headers.Range.match(/bytes=(\d+)-(\d+)/);
    if(!partial)return new Response(data);
    return new Response(data.subarray(+start,+end+1),{status:206,headers:{'Content-Range':'bytes '+start+'-'+end+'/'+data.length}});
  });
  const catalog=await loadCatalog(),model=catalog.Wonder[1];
  const scene=new THREE.Scene(),world={groundY:()=>0,canMove:()=>true,raycastDistance:(_p,_d,max)=>max};
  for(partial of [false,true]){
    const object=await loadLibraryModel(model);
    let triangles=0;object.traverse(node=>{if(node.isMesh)triangles+=(node.geometry.index?.count||node.geometry.attributes.position.count)/3;});
    assert.ok(triangles>100);
    const exhibit=installRangeExhibit(scene,world,{position:new THREE.Vector3(),yaw:0},object,model.label);
    assert.equal(scene.children[0].name,model.label);exhibit.dispose();
    assert.equal(scene.children.length,0);
  }
  assert.equal(requests,2);
});
