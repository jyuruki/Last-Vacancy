import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { loadCatalog, loadLibraryModel } from '../src/model-library.js';
import { validateBinaryModel } from '../src/binary-model.js';
import { installRangeExhibit } from '../src/range-exhibit.js';

const path = file => new URL('../public/assets/library/'+file,import.meta.url);

test('all 2,330 indexed models preserve the original PC v39 GLB bytes in complete independent package members',()=>{
  const source=JSON.parse(readFileSync(new URL('../scripts/library-source-provenance.json',import.meta.url)));
  const catalogBytes=readFileSync(path('catalog.json'));
  const catalog=JSON.parse(catalogBytes);
  assert.equal(source.commit,'d46861c557ef88723b915b6ad84b325d40f01f7f');
  assert.equal(createHash('sha256').update(catalogBytes).digest('hex'),source.runtimeCatalogSHA256,'original labels, dimensions, rigs and index');
  assert.equal(Object.keys(catalog).length,79);
  assert.equal(Object.values(catalog).flat().length,2330);
  assert.equal(catalog.Wonder.length,12);
  const found=new Set(),packNames=new Set();
  for(const [group,rows] of Object.entries(catalog)){
    const packs=new Map(),ends=new Map();
    for(const [name,,number,offset,length] of rows){
      const original=group+'/'+name+'.glb';
      assert.ok(!found.has(original),'duplicate '+original);found.add(original);
      const packName=group+'-'+number+'.pack';packNames.add(packName);
      if(!packs.has(number))packs.set(number,readFileSync(path(packName)));
      const pack=packs.get(number);
      assert.equal(offset,ends.get(number)||0,'contiguous independent members in '+packName);
      assert.ok(Number.isSafeInteger(length)&&length>=18,original);
      assert.ok(offset+length<=pack.length,group+'/'+name);
      ends.set(number,offset+length);
      const glb=gunzipSync(pack.subarray(offset,offset+length));
      assert.ok(glb.length<=4*1024*1024,'loader size budget '+original);
      validateBinaryModel(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength));
      const blob=createHash('sha1').update('blob '+glb.length+'\0').update(glb).digest('hex');
      assert.equal(blob,source.models[original],'exact PC source bytes '+original);
    }
    for(const [number,pack] of packs)assert.equal(ends.get(number),pack.length,'no unused package bytes');
  }
  assert.deepEqual([...found].sort(),Object.keys(source.models).sort(),'complete pinned model inventory');
  assert.deepEqual([...packNames].sort(),readdirSync(path('')).filter(name=>name.endsWith('.pack')).sort(),'no abandoned packages');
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
