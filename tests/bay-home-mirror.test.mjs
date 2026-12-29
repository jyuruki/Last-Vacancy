import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,PerspectiveCamera,Scene,Mesh,BoxGeometry,MeshBasicMaterial} from 'three';
import {mirrorCamera,reflect,homeMirror} from '../src/bay/home-mirror.js';
import {shadowCanvas} from './support/bay-portrait.mjs';
import {Person} from '../src/bay/people.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
const a={x:-4.47,y:1.22,z:-.235,width:1.014,height:2.041};

test('mirror pixels agree with reflected rays at the edges, above and below the eyes, and off center',()=>{
  const view=new PerspectiveCamera();
  for(const x of [-5.6,-4.47,-4.02])for(const y of [1.24,1.63,2.14])for(const z of [-.426,-1.45,-3.21]){
    const eye=new Vector3(x,y,z);
    assert.equal(mirrorCamera(view,a,eye),true);
    const depth=a.z-z;
    for(const u of [-1,0,.3,1])for(const v of [-1,-.4,0,1]){
      const glass=new Vector3(a.x+u*a.width*.5,a.y+v*a.height*.5,a.z);
      const direction=glass.clone().sub(eye);direction.z*=-1;
      const q=glass.clone().addScaledVector(direction,1.2/depth).project(view);
      close(q.x,u);close(q.y,v);assert.ok(q.z>-1&&q.z<1);
      assert.ok(glass.project(view).z< -1,'backing clipped');
    }
  }
  assert.equal(mirrorCamera(view,a,new Vector3(-4,1.3,2)),false);
});

function scene(t){
  shadowCanvas(t);
  const world={scene:new Scene(),cleanup:[],sight:()=>1};
  const m=world.mirror=new Mesh(new BoxGeometry(),new MeshBasicMaterial({color:0xbbd7d9}));
  m.position.set(a.x,a.y,a.z+.008);m.scale.set(a.width,a.height,.016);m.rotation.y=Math.PI;world.scene.add(m);
  const avatar=new Person(world.scene,{build:2},{outer:'over',wrist:'watch'});
  avatar.animate({first:true});
  const camera=new PerspectiveCamera(70,2,.032,130);
  const stats={calls:0},name={visible:true};
  camera.position.set(-4.47,1.63,-2);camera.rotation.y=Math.PI;camera.updateMatrixWorld(true);
  const base={name:'outer target'};
  let target=base;
  const renderer={
    shadowMap:{needsUpdate:true},getRenderTarget:()=>target,setRenderTarget:v=>{target=v;},
    render(s,c){
      assert.equal(s,world.scene);assert.equal(target,world.mirrorTarget);
      assert.equal(renderer.shadowMap.needsUpdate,false);
      assert.equal(name.visible,false);assert.equal(m.visible,false);assert.ok(c.near>1);
      assert.ok(avatar.head.visible&&avatar.neck.visible);
      assert.ok(avatar.arms.every(b=>b.hand.visible&&b.top.visible&&b.low.visible));
      stats.calls++;
    }
  };
  const g={avatar,renderer,camera,net:{rigs:new Map([['2',{name}]])},elapsed:1,viewWidth:800,viewHeight:400,opt:{power:false}};
  const update=()=>homeMirror(g,world,camera);
  const restored=()=>{
    assert.ok(name.visible&&m.visible&&renderer.shadowMap.needsUpdate);
    assert.ok(!avatar.head.visible&&!avatar.neck.visible);
    assert.ok(avatar.arms.every(b=>!b.hand.visible&&!b.top.visible&&!b.low.visible));
    assert.equal(base,target);
  };
  return {g,world,camera,update,restored,stats};
}

test('first-person reflections restore the body, names, target and pending shadows even after interruption',t=>{
  const {g,world,update,restored,stats}=scene(t);
  update();restored();assert.equal(stats.calls,1);
  assert.equal(world.mirror.material.map.repeat.x,-1);
  assert.equal(world.mirror.material.map.offset.x,1);
  g.renderer.render=()=>{throw Error('context interrupted');};
  assert.throws(()=>reflect(g,world,world.reflection),/interrupted/);restored();
  world.cleanup.forEach(f=>f());g.avatar.free();
});

test('offscreen, obscured and distant glass consumes no render pass and returns its texture',t=>{
  const {g,world,update,camera,stats}=scene(t);
  world.sight=()=>.4;update();assert.equal(stats.calls,0);
  world.sight=()=>1;g.elapsed=1.3;update();assert.equal(stats.calls,1);
  let disposed=0;world.mirrorTarget.addEventListener('dispose',()=>disposed++);
  g.elapsed+=.004;update();assert.equal(stats.calls,1);
  camera.rotation.y=0;camera.updateMatrixWorld(true);g.elapsed+=4;update();
  assert.equal(stats.calls,1);assert.equal(disposed,1);assert.equal(world.mirror.material.map,null);
  camera.rotation.y=Math.PI;camera.position.z=-8;camera.updateMatrixWorld(true);update();
  assert.equal(stats.calls,1);
  g.opt.power=true;camera.position.z=-1.95;camera.updateMatrixWorld(true);update();
  assert.equal(stats.calls,2);assert.equal(world.mirrorTarget.width,168);
  world.cleanup.forEach(f=>f());assert.equal(world.mirrorTarget,null);assert.equal(disposed,1);
  g.avatar.free();
});

test('the side-facing fitting room reflects the full body from the aisle without including the backing',()=>{
  const panel={x:-49.887,z:1.4,y:1.447,nx:1,nz:0,width:2.166,height:2.508};
  const view=new PerspectiveCamera();
  for(const x of [-49.48,-48.34,-46])for(const z of [.45,1.4,2.28]){
    const eye=new Vector3(x,1.58,z);
    assert.equal(mirrorCamera(view,panel,eye),true);
    const depth=x-panel.x;
    for(const u of [-1,-.4,0,1])for(const v of [-1,0,.7,1]){
      const pane=new Vector3(panel.x,panel.y+v*panel.height*.5,panel.z+u*panel.width*.5);
      const ray=pane.clone().sub(eye);ray.x*=-1;
      const projected=pane.clone().addScaledVector(ray,1.36/depth).project(view);
      close(projected.x,u);close(projected.y,v);assert.ok(projected.z>-1&&projected.z<1);
      assert.ok(pane.project(view).z< -1);
    }
  }
  assert.equal(mirrorCamera(view,panel,new Vector3(-50,1,1.4)),false);
});

test('the fitting room and bedroom never hold two reflection buffers',t=>{
  const {g,world,update,camera}=scene(t);
  update();
  const bedroom=world.mirrorTarget,m=world.mirror;
  const fit=new Mesh(m.geometry,new MeshBasicMaterial({color:0x9dbbc6}));
  fit.position.set(-49.895,1.447,1.4);fit.rotation.y=Math.PI/2;fit.scale.set(2.166,2.508,.016);
  world.scene.add(fit);world.fittingMirror={x:-49.887,z:1.4,pane:fit};
  let dropped=0,visits=0;
  bedroom.addEventListener('dispose',()=>dropped++);
  g.renderer.render=()=>{
    const pane=world.reflection.sill;
    assert.ok(!pane.visible);assert.equal(pane.material.map,world.mirrorTarget.texture);visits++;
  };
  world.sight=(eye,p,r,id)=>id==='fit'?1:0;
  camera.position.set(-48.32,1.59,1.39);camera.rotation.y=Math.PI/2;camera.updateMatrixWorld(true);
  update();
  assert.equal(dropped,1);assert.equal(visits,1);assert.equal(m.material.map,null);assert.ok(m.visible&&fit.visible);
  assert.equal(world.reflection.owner,'fit');
  assert.ok(world.mirrorTarget.width>320);
  assert.ok(world.mirrorTarget.width*world.mirrorTarget.height<=320*640);
  world.mirrorTarget.addEventListener('dispose',()=>dropped++);
  g.elapsed+=.05;g.opt.power=true;
  camera.position.set(-4.47,1.63,-2);camera.rotation.y=Math.PI;camera.updateMatrixWorld(true);
  world.sight=(eye,p,r,id)=>id==='mirror'?1:0;
  update();
  assert.equal(dropped,2);assert.equal(visits,2);assert.equal(fit.material.map,null);
  assert.equal(world.mirrorTarget.width,168);assert.equal(world.reflection.owner,'mirror');
  world.cleanup.forEach(f=>f());g.avatar.free();
});
