import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {WEAPONS} from '../src/data.js';
import {gunArt} from '../src/bay/weapon-shapes.js';
import {rigWeapon,reloadKind} from '../src/bay/weapon-parts.js';
import {dispose} from '../src/bay/kit.js';
import {sourceMesh} from '../scripts/bay-armory.mjs';
import {lowModels} from '../src/bay/armory-models.js';

test('All 24 low-detail models align to the supplied muzzle and grips without fetching a texture',()=>{
  assert.equal(Object.keys(lowModels).length,24);
  let all=0;
  for(const {id} of WEAPONS){
    const full=new T.Box3();
    for(const {positions} of sourceMesh(id))full.union(new T.Box3().setFromArray(positions));
    const sight=id==='Marksman'?'Magnified':'Iron';
    const gun=gunArt(id,sight,true);
    const box=new T.Box3().setFromObject(gun,true);
    assert.ok(box.min.distanceTo(full.min)<.006&&box.max.distanceTo(full.max)<.006,id);
    assert.ok(Math.abs(gun.userData.barrel+full.min.z)<.0012,id);
    const rig=rigWeapon(gun,id,sight);
    if(reloadKind(id)==='magazine')assert.ok(rig.magazine,id);
    if(reloadKind(id)!=='magazine'||id==='Pistol')assert.ok(rig.action,id);
    let count=0;
    gun.traverse(o=>{
      if(!o.isMesh)return;
      const {index,attributes:a}=o.geometry;
      assert.equal(o.material.map,null);
      assert.ok(index.array.every(i=>i<a.position.count));
      assert.ok(a.normal.array.every(Number.isFinite));
      assert.equal(a.color.count,a.position.count);
      if(o.name==='Mobile body')assert.ok(new Set(a.color.array).size>15,id);
      count+=index.count/3;
    });
    assert.ok(count>600&&count<1220,id);
    all+=count;
    const sample=gunArt(id,sight,false);
    assert.equal(sample.children.length,1);
    assert.equal(sample.children[0].geometry.index.count/3,count);
    dispose(gun);dispose(sample);
  }
  assert.ok(all<25000);
});
test('Clones share only factory geometry, keeping rig motion and earned paint private',()=>{
  const a=gunArt('Pistol','Iron',true),b=gunArt('Pistol','Iron',true),c=gunArt('Pistol','Iron',true,'Outbreak');
  const s=a.userData.magazine,t=b.userData.magazine;
  assert.equal(s.geometry,t.geometry);assert.notEqual(s,t);
  assert.notEqual(a.children[0].geometry,c.children[0].geometry);
  assert.notDeepEqual(s.geometry.attributes.color.array,c.userData.magazine.geometry.attributes.color.array);
  s.position.y=-.3;assert.equal(t.position.y,0);
  let freed=0;s.geometry.addEventListener('dispose',()=>freed++);
  c.userData.magazine.geometry.addEventListener('dispose',()=>freed++);
  dispose(a);dispose(b);assert.equal(freed,0);dispose(c);assert.equal(freed,1);
});
test('Lookout uses its built-in scope only for the magnified sight',()=>{
  const a=gunArt('Marksman','Iron',true),b=gunArt('Marksman','Magnified',true);
  assert.ok(new T.Box3().setFromObject(a).max.y+.01<new T.Box3().setFromObject(b).max.y);
  assert.equal(b.children.length,2);assert.equal(a.children.length,2);
  dispose(a);dispose(b);
});
