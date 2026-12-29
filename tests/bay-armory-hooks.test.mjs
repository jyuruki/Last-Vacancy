import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {profile} from '../scripts/bay-armory.mjs';
import {profiles} from '../src/bay/hook-profiles.js';
import {ghostWall,hookPoint,mountHook} from '../src/bay/armory-hooks.js';
import {arms} from '../src/bay/economy.js';
import {gunArt} from '../src/bay/weapon-shapes.js';

test('Each armory hook is traced from a different mobile model including openings',()=>{
  assert.equal(arms.length,24);
  assert.equal(new Set(Object.values(profiles).map(p=>JSON.stringify(p))).size,arms.length);
  for(const {sku} of arms)assert.deepEqual(profiles[sku],profile(sku),sku);
});
test('All ghost silhouettes and state changes share one indexed draw',()=>{
  const wall=new T.Group(),g=ghostWall(wall),geo=g.mesh.geometry;
  assert.equal(wall.children.length,1);
  assert.equal(g.cells.length,arms.length);
  const {position:p,color:c}=geo.attributes;
  assert.ok(geo.index.count/3<9500&&geo.index.array.every(i=>i<p.count));
  assert.ok(p.array.every(Number.isFinite));
  for(const [i,{start,edge,end}] of g.cells.entries()){
    assert.ok(start<edge&&edge<end);
    const {x,y}=hookPoint(i);
    for(let j=start;j<end;j++){
      assert.ok(Math.abs(p.getX(j)-x)<.565);
      assert.ok(Math.abs(p.getY(j)-y-.021)<.235);
    }
    g.update(i,false,true,false);
    assert.ok(c.getX(edge)>c.getZ(edge)&&c.getW(edge)>.8&&c.getW(start)<.1);
    g.update(i,false,false,true);
    assert.ok(c.getX(edge)<c.getZ(edge)&&c.getW(edge)===1&&c.getW(start)>.4);
    const v=c.version;
    g.update(i,false,false,true);assert.equal(c.version,v);
  }
  assert.ok(g.mesh.visible);
  for(const [i,{start,end}] of g.cells.entries()){
    g.update(i,true,false,true);
    for(let j=start;j<end;j++)assert.equal(c.getW(j),0);
  }
  assert.equal(g.mesh.visible,false);
  g.update(3,false,true,false);assert.ok(g.mesh.visible);
});
test('Loose guns with every sight fit the hangers with clearance for names, wall and aisle',()=>{
  for(const {sku} of arms)for(const sight of ['Iron','Reflex','Holographic','Magnified']){
    const gun=mountHook(gunArt(sku,sight,false));
    const b=new T.Box3().setFromObject(gun,true);
    const size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
    assert.ok(size.x<=1.081&&size.y<=.423&&size.z<=.229,sku+' '+sight+' '+size.toArray());
    assert.ok(center.distanceTo(new T.Vector3(0,.021,0))<.00001);
  }
});
