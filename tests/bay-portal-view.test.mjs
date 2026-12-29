import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Space,localToWorld,transformFrame} from '../src/bay/space.js';
import {hinges,receiveHinges} from '../src/bay/hinge.js';
import {viewSide,drawPassage,previewCamera} from '../src/bay/portal-view.js';

function scene(){
  const people=[],g={elapsed:1,sound:{play(){}},people:()=>people};
  const w=g.world=new Space(g,'foyer'),dest=new Space(g,'bell');
  g.travel={spaces:new Map([['foyer',w]])};
  const exit={x:-2.182,y:.074,z:8.236,dir:.564};
  const d=w.door('arch',1,0,-4,-.414,{width:1.824,height:2.58,portal:'bell',exit});
  d.set(true);d.ready=true;d.dest=dest;d.target={};
  const back=dest.door('door',exit.x,exit.y,exit.z,exit.dir+Math.PI,{portal:'foyer'});
  const cam=new T.PerspectiveCamera(68,2.05,.032,100);
  g.p={...localToWorld(d,.26,0,1.52),yaw:d.dir-.199};
  cam.position.set(g.p.x,1.61,g.p.z);cam.rotation.set(.032,-g.p.yaw,0,'YXZ');cam.updateMatrixWorld(true);
  const r=g.renderer={target:null,clippingPlanes:[],setRenderTarget(t){this.target=t;},getRenderTarget(){return this.target;},clear(){}};
  return {g,w,d,dest,back,cam,r,people};
}
test('a pending or rear-facing passage presents a closed, solid panel with no exposed moving geometry',()=>{
  const {g,w,d,dest,cam,people}=scene();
  assert.equal(viewSide(d,cam.position),true);
  assert.ok(d.back.visible&&!d.leaf.visible&&!d.sill.visible);
  Object.assign(g.p,localToWorld(d,.22,0,-1.1));people.push(g.p);
  for(let i=0;i<42;i++)d.tick(1/60);
  d.rendered=true;
  assert.equal(d.t,1);assert.equal(d.wall.disabled,false);assert.equal(viewSide(d,g.p),false);
  assert.ok(!d.leaf.visible&&d.back.visible&&!d.sill.visible);
  assert.equal(w.safe(localToWorld(d,.24,0,-.71)),true);
  Object.assign(g.p,localToWorld(d,0,0,.421));d.tick(1/60);assert.equal(d.wall.disabled,true);
  assert.equal(viewSide(d,cam.position),true);
  assert.ok(!d.leaf.visible&&!d.back.visible&&d.sill.visible);
  g.activity={noPortal:true};d.tick(1/60);assert.equal(d.wall.disabled,false);
  w.free();dest.free();
});
test('a swinging leaf projects into both cameras at the same pixel at every angle with its handle still attached',()=>{
  const {g,w,d,dest,cam,back,r}=scene();
  const view=previewCamera(d,cam);
  assert.ok(view.position.distanceTo(transformFrame(d,d.exit,cam.position))<1e-7);
  r.render=(scene,camera)=>{
    assert.equal(scene,dest.scene);assert.equal(camera,view);assert.equal(r.target,d.target);
    assert.equal(back.root.visible,false);
    assert.equal(d.far.frame.parent,scene);
    for(const point of [[.662,1.03,.139],[-.91,1.271,0],[.5,2.46,0]]){
      const here=d.leaf.localToWorld(new T.Vector3(...point)).project(cam);
      const there=d.far.pin.children[0].localToWorld(new T.Vector3(...point)).project(view);
      assert.ok(Math.abs(here.x-there.x)<1e-8&&Math.abs(here.y-there.y)<1e-8);
    }
  };
  for(let i=0;i<33;i++){
    d.tick(1/60);drawPassage(g,d,view);
    assert.equal(back.root.visible,true);assert.equal(d.far.frame.parent,null);
    assert.equal(r.clippingPlanes.length,0);assert.equal(r.target,null);
  }
  r.render=()=>{throw Error('interrupted');};
  assert.throws(()=>drawPassage(g,d,view),/interrupted/);
  assert.equal(back.root.visible,true);assert.equal(r.target,null);
  assert.equal(r.clippingPlanes.length,0);assert.equal(d.far.frame.parent,null);
  w.free();dest.free();
});
test('remote closing hides the preview cleanly for an observer arriving partway through',()=>{
  const host=scene(),guest=scene();
  host.d.t=1;host.d.set(false);guest.g.net={guest:true};
  const sync=()=>receiveHinges(guest.g,hinges(host.g.travel.spaces),true);
  for(let i=0;i<12;i++)host.d.tick(1/60);
  sync();assert.ok(guest.d.preview);assert.ok(Math.abs(guest.d.t-host.d.t)<.001);
  guest.d.rendered=true;guest.d.wall.disabled=true;viewSide(guest.d,guest.cam.position);
  for(let i=0;i<30;i++)host.d.tick(1/60);
  sync();assert.equal(guest.d.wall.disabled,false);assert.ok(!guest.d.preview&&!guest.d.back.visible&&!guest.d.sill.visible&&guest.d.leaf.visible);
  for(const q of [host,guest]){q.w.free();q.dest.free();}
});
