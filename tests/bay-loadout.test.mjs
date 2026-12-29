import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {WEAPONS} from '../src/data.js';
import {sourceMesh} from '../scripts/bay-armory.mjs';
import {blank} from '../src/bay/save.js';
import {rigWeapon,railDepth} from '../src/bay/weapon-parts.js';
import {gunArt} from '../src/bay/weapon-shapes.js';
import {currentKit,recallKit,equipSlot,readKit} from '../src/bay/kit-state.js';
import {dispose} from '../src/bay/kit.js';

test('Either weapon can be moved to the other hand without losing or duplicating a slot',()=>{
  const p=blank();p.guns.push('Carbine','SMG');
  assert.equal(equipSlot(p,1,'Pistol'),false);
  assert.equal(equipSlot(p,0,null),false);
  assert.equal(equipSlot(p,2,'Carbine'),false);
  assert.equal(equipSlot(p,1,'Relay'),false);
  assert.ok(equipSlot(p,1,'SMG'));assert.ok(equipSlot(p,0,'SMG'));
  assert.deepEqual(p.loadout,['SMG','Pistol']);
  assert.ok(equipSlot(p,1,'Carbine'));assert.ok(equipSlot(p,1,null));
  assert.deepEqual(p.loadout,['SMG']);
});
test('A preset stores only selected sights and never restores other optics, tuning or supplies',()=>{
  const p=blank();p.guns.push('SMG','Relay');p.lenses.push('Reflex','Magnified');
  p.sights={SMG:'Reflex',Relay:'Magnified'};p.loadout=['Pistol','SMG'];p.power='Cold front';
  const saved=currentKit(p);
  assert.deepEqual(saved,{guns:['Pistol','SMG'],power:'Cold front',sights:{Pistol:'Iron',SMG:'Reflex'}});
  p.sights.SMG='Magnified';p.tuning.SMG=3;p.supply.aid=7;p.sights.Relay='Reflex';
  p.power='Overdrive';p.loadout.reverse();
  const old={...saved,sights:{...saved.sights,Relay:'Magnified'}};
  for(const file of [old,saved]){
    assert.ok(recallKit(p,file));assert.deepEqual(currentKit(p),saved);
    assert.equal(p.sights.Relay,'Reflex');assert.equal(p.tuning.SMG,3);assert.equal(p.supply.aid,7);
  }
  p.loadout.reverse();assert.equal(saved.guns[0],'Pistol');
});
test('A missing or obsolete entry cannot grant a gun or lens',()=>{
  const p=blank(),before=structuredClone(p);
  for(const bad of [null,'kit',{guns:'abc'},{guns:['constructor','Blade','Other']}]){
    assert.equal(recallKit(p,bad),false);
  }
  assert.deepEqual(p,before);
  const saved={guns:['Pistol','SMG','Pistol'],power:'anything',sights:{Pistol:'Holographic'}};
  assert.deepEqual(readKit(p,saved),currentKit(p));
});
test('Optic supports reach the upper surface at the actual mounting point in both models',()=>{
  for(const {id} of WEAPONS){
    const detailed=new T.Group();
    for(const {positions,indices,name} of sourceMesh(id,true)){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(positions,3));
      geo.setIndex(new T.BufferAttribute(indices,1));
      const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.name=name;detailed.add(mesh);
    }
    for(const model of [detailed,gunArt(id,'Iron',true)]){
      rigWeapon(model,id,'Reflex');model.updateWorldMatrix(true,true);
      const b=new T.Box3();
      model.traverse(o=>{
        if(!o.geometry)return;
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        b.union(o.geometry.boundingBox);
      });
      const ray=new T.Raycaster(new T.Vector3(0,.51,id==='Pistol'?-.04:-.1),new T.Vector3(0,-1,0));
      const hit=ray.intersectObject(model,true)[0];
      assert.ok(hit&&b.max.y+.002-railDepth(id)<hit.point.y,id);
      dispose(model);
    }
  }
});
