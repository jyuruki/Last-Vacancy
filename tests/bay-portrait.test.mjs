import test from 'node:test';
import assert from 'node:assert/strict';
import {Person,facePreset,faces,haircuts} from '../src/bay/people.js';
import {publicLook} from '../src/bay/net.js';
import {shadowCanvas} from './support/bay-portrait.mjs';

function matches(rig,other){
  const a=rig.head.children,b=other.head.children;
  assert.equal(a.length,b.length);
  for(let i=0;i<a.length;i++){
    const src=a[i].geometry,dst=b[i].geometry;
    assert.deepEqual(src.index.array,dst.index.array);assert.deepEqual(src.attributes.color.array,dst.attributes.color.array);
    for(const key of ['position','normal']){
      const x=src.attributes[key].array,y=dst.attributes[key].array;
      assert.equal(x.length,y.length);
      for(let n=0;n<x.length;n++)assert.ok(Math.abs(x[n]-y[n])<1e-5);
    }
  }
}
test('the six starting faces match an independently built visitor after live edit and reset',t=>{
  shadowCanvas(t);
  for(const [preset] of faces.entries()){
    const start={...facePreset(preset),build:preset%3};
    const rig=new Person(null,start,{face:preset%2?'round':''},'town',{editableFace:true});
    const geometry=rig.head.children[0].geometry;
    const original=geometry.attributes.position.array.slice();
    for(const updates of [{jaw:.78,brow:1.4,nose:1.3},{jaw:1.22,brow:.6,nose:.7},start]){
      for(const k of ['jaw','brow','nose'])assert.ok(rig.adjustFace(k,updates[k]));
      assert.equal(geometry,rig.head.children[0].geometry);
      if(updates!==start)assert.notDeepEqual(geometry.attributes.position.array,original);
      const clean=publicLook(rig.body,rig.clothes);
      const guest=new Person(null,clean.body,clean.clothes);
      matches(rig,guest);guest.free();
    }
    assert.equal(rig.adjustFace('hair',8),false);
    assert.equal(rig.adjustFace('jaw',NaN),false);
    rig.free();
  }
});
test('a stream of jaw and bridge changes keeps triangles, geometry, hands and clothes intact',t=>{
  shadowCanvas(t);
  for(const [hair] of haircuts.entries()){
    const rig=new Person(null,{hair,beard:2},{outer:'hoodie',wrist:'watch'},'town',{editableFace:true});
    const head=rig.head.children[0].geometry;
    const positions=head.attributes.position.array;
    const shirt=rig.torso.children[0].geometry;
    const fingers=rig.arms[1].hand.children[0].geometry;
    for(let i=0;i<96;i++){
      rig.adjustFace('jaw',.78+.02*(i%23));
      rig.adjustFace('nose',.7+.025*(i%25));
      rig.adjustFace('brow',.6+.05*(i%17));
    }
    assert.equal(rig.head.children.length,1);
    assert.equal(positions,rig.head.children[0].geometry.attributes.position.array);
    assert.equal(shirt,rig.torso.children[0].geometry);assert.equal(fingers,rig.arms[1].hand.children[0].geometry);
    assert.ok(head.attributes.position.updateRanges.length<=6);
    assert.ok(positions.every(Number.isFinite));assert.ok(head.attributes.normal.array.every(Number.isFinite));
    rig.free();
  }
});
