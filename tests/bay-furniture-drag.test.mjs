import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {pickFootprint,dropPoint,projectWall} from '../src/bay/furniture-drag.js';
import {itemRect} from '../src/bay/plan.js';

function rig(w,h){
  const camera=new T.PerspectiveCamera(70,w/h,.03,90);
  camera.position.set(.6,1.63,3.1);camera.lookAt(0,.9,0);camera.updateMatrixWorld(true);
  const screen=(x,y,z)=>{
    const p=new T.Vector3(x,y,z).project(camera);
    return {x:(p.x+1)*w/2,y:(1-p.y)*h/2};
  };
  const floorPoint=(x,y,level)=>{
    const dir=new T.Vector3(2*x/w-1,1-2*y/h,.5).unproject(camera).sub(camera.position).normalize();
    if(dir.y>=-.016)return null;
    return camera.position.clone().addScaledVector(dir,(level-camera.position.y)/dir.y);
  };
  return {floorPoint,camera,screen};
}
test('grabbing any visible height preserves the footprint and follows screen displacement in both orientations',()=>{
  for(const [w,h] of [[568,320],[844,390],[390,844],[1024,768]]){
    const g=rig(w,h);
    for(const kind of ['cabinet','chair','succulent','table','tank','lamp','carton']){
      const y=kind==='succulent'?.83:.04;
      const b=itemRect({x:0,y,z:0,kind,rot:0});
      for(const fraction of [.09,.5,.96]){
        const finger=g.screen(b.w*.29,y+b.h*fraction,b.d*.46);
        const grab=pickFootprint(g.camera,finger,b,w,h);
        assert.ok(grab);
        const here=dropPoint(g,finger,grab,y);
        assert.ok(Math.hypot(here.x,here.z)<.00001);
        const start=g.screen(0,y,0),end=g.screen(.817,y,.418);
        const next=dropPoint(g,{x:finger.x+end.x-start.x,y:finger.y+end.y-start.y},grab,y);
        assert.ok(Math.hypot(next.x-.817,next.z-.418)<.00001);
      }
      assert.equal(pickFootprint(g.camera,{x:0,y:0},b,w,h),null);
    }
  }
});
test('a picture slides in its chosen wall plane on both wall axes',()=>{
  const g=rig(844,390);
  for(const angle of [0,Math.PI,Math.PI/2,-Math.PI/2]){
    const p=new T.Vector3(.19,1.34,.38),finger=g.screen(p.x,p.y,p.z);
    const next=projectWall(g.camera,finger,{x:p.x,z:p.z,rot:angle},844,390);
    assert.ok(p.distanceTo(next)<.00001);
  }
});
