import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BoxGeometry,Mesh,MeshBasicMaterial,Group,Scene,PerspectiveCamera,Texture,WebGLRenderTarget} from 'three';
import {entryTextures,reserveCast} from '../src/bay/field-ready.js';
import {authoredTemplate} from '../src/bestiary.js';

function badge(parent,width,height,z,map){
  if(!map){map=new Texture({width,height});map.needsUpdate=true;}
  const plate=new Mesh(new BoxGeometry(),new MeshBasicMaterial({map}));
  parent.add(plate);plate.position.z=z;
  return plate;
}
test('Room uploads walk the doorway frustum, reuse shared images and respect a hard pixel budget',()=>{
  const camera=new PerspectiveCamera(61,1.98,.032,300),scene=new Scene(),gun=new Group();
  camera.updateMatrixWorld();
  const finish=badge(gun,12,20,0),door=badge(scene,20,30,-10);
  badge(scene,0,0,-5,door.material.map);
  badge(scene,1000,1000,-12);badge(scene,5,32,-1);
  const missing=badge(scene,4,3,-2);missing.material.map.image.complete=false;
  const broken=badge(scene,1,1,-2);broken.material.map.version=0;
  badge(scene,60,10,5);badge(scene,0,0,-7,new WebGLRenderTarget(6,10).texture);
  const hidden=new Group();hidden.visible=false;scene.add(hidden);badge(hidden,6,8,-10);
  const all=[...entryTextures(scene,camera,gun,1000)];
  assert.deepEqual(all.slice(0,2),[finish.material.map,door.material.map]);
  assert.equal(all.length,3);assert.equal(all[2].image.width,5);
  const large=[...entryTextures(scene,camera,null)];
  assert.equal(large.length,3);
  assert.equal(large[1].image.width,1000);
});
test('Cancelling a previous preview cannot drop the current resident pack while switching venues or entering a drill',async t=>{
  const original=globalThis.fetch;
  globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)));
  t.after(()=>{globalThis.fetch=original;});
  const old=reserveCast('Ferry'),drill=reserveCast('Practice'),current=reserveCast('Motel');
  await Promise.all([old.ready,current.ready,drill.ready]);
  const body=authoredTemplate('normal',4,{venue:'Motel'});
  assert.ok(body);
  let disposed=0;
  body.geometry.addEventListener('dispose',()=>disposed++);
  old.release();old.release();drill.release();
  assert.equal(disposed,0);
  assert.equal(authoredTemplate('normal',4,{venue:'Motel'}),body);
  current.release();current.release();
  assert.equal(disposed,1);
  assert.equal(authoredTemplate('normal',4,{venue:'Motel'}),null);
});
