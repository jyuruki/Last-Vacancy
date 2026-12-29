import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {Travel} from '../src/bay/journey.js';
import {Space} from '../src/bay/space.js';

function room(id='foyer'){
  return {id,portals:[],freed:0,free(){this.freed++;}};
}
function setup(){
  const p={x:0,y:0,z:2};
  const g={p,camera:new PerspectiveCamera(66,2,.03,80),viewWidth:700,viewHeight:350,
    net:{guest:true},opt:{power:true},elapsed:0,buildWorld:room};
  g.camera.position.set(0,1.51,2);g.camera.updateMatrixWorld(true);
  const t=g.travel=new Travel(g);
  g.prepareDoor=d=>t.prepare(d);
  const w=new Space(g,'foyer');t.spaces.set(w.id,w);
  const d=w.door('red',0,0,0,0,{portal:'motel',exit:{x:0,y:0,z:6.816,dir:0}});
  return {p,g,w,t,d};
}

test('simultaneous portal requests share a build and a synchronous failure is retryable',async()=>{
  let count=0;
  const t=new Travel({buildWorld(id){if(++count===1)throw Error('Fail once');return room(id);}});
  await assert.rejects(t.space('town'),/Fail once/);
  assert.equal(t.loading.size,0);
  const [a,b]=await Promise.all([t.space('town'),t.space('town')]);
  assert.equal(a,b);assert.equal(count,2);assert.equal(t.spaces.get('town'),b);
  t.clear();assert.equal(a.freed,1);
});

test('drop cancels a queued room before it runs and clear silences a pending failure',async()=>{
  let count=0;
  const gate=Promise.withResolvers();
  const t=new Travel({buildWorld(){count++;return gate.promise;}});
  const a=t.space('town');t.drop('town');
  assert.equal(await a,null);assert.equal(count,0);
  const b=t.space('town');await Promise.resolve();t.clear();gate.reject(new Error('Too late'));
  assert.equal(await b,null);assert.equal(count,1);assert.equal(t.loading.size,0);
});

for(const first of [true,false])test('replacing an unfinished room, '+(first?'old':'new')+' build returns first',async()=>{
  const a=Promise.withResolvers(),b=Promise.withResolvers(),old=room('town'),next=room('town');
  let n=0;
  const t=new Travel({buildWorld(){return n++?b.promise:a.promise;}});
  const stale=t.space('town');await Promise.resolve();t.drop('town');
  const fresh=t.space('town');await Promise.resolve();
  if(!first){b.resolve(next);assert.equal(await fresh,next);}
  a.resolve(old);assert.equal(await stale,null);assert.equal(old.freed,1);
  if(first){assert.equal(t.loading.size,1);b.resolve(next);assert.equal(await fresh,next);}
  assert.equal(t.spaces.get('town'),next);assert.equal(next.freed,0);
  t.clear();assert.equal(next.freed,1);
});

test('discarding a doorway while its view loads leaves no late destination on the old frame',async()=>{
  const {t,g,w,d}=setup(),gate=Promise.withResolvers();
  g.buildWorld=()=>gate.promise;g.world=w;
  d.preview=true;const pending=t.prepare(d);await Promise.resolve();t.drop('foyer');
  gate.resolve(room('motel'));await pending;
  assert.equal(d.ready,false);assert.equal(d.dest,null);assert.equal(d.pending,false);
  assert.equal(t.targets.size,0);t.clear();
});

test('a far-away guest loads no preview until near or looking into the open door',async()=>{
  const {g,w,t,d}=setup();
  g.world=room('town');d.set(true,1,true);
  assert.equal(d.preview,true);assert.equal(t.loading.size,0);
  g.world=w;g.camera.position.z=12;g.camera.rotation.y=Math.PI;g.camera.updateMatrixWorld(true);
  t.render();assert.equal(t.loading.size,0);
  g.camera.rotation.y=0;g.camera.updateMatrixWorld(true);t.render();
  assert.equal(t.loading.size,1);await t.space('motel');
  assert.equal(d.ready,true);assert.equal(d.dest.id,'motel');assert.equal(t.targets.size,0);
  t.drop('motel');assert.equal(d.preview,false);assert.equal(d.wall.disabled,false);
  t.clear();
});

test('unused targets and shaders release once, context restore resets fresh views too',async()=>{
  const {t,g,w,d}=setup();g.world=w;
  d.preview=true;await t.prepare(d);
  const initial=d.sill.material;t.screen(d);
  const target=d.target;let frames=0,shaders=0;
  target.addEventListener('dispose',()=>frames++);
  d.sill.material.addEventListener('dispose',()=>shaders++);
  Object.assign(d,{rendered:true,seen:{},lastRender:1});
  g.elapsed=2;t.trim();assert.equal(t.targets.size,1);
  g.elapsed=3;t.trim();t.release(d);
  assert.equal(d.rendered,false);assert.equal(d.sill.material,initial);assert.equal(d.sill.visible,false);
  assert.equal(frames,1);assert.equal(shaders,1);assert.equal(d.ready,true);
  t.screen(d);assert.notEqual(target,d.target);assert.equal(t.targets.size,1);
  t.resetScreens();assert.equal(t.targets.size,0);assert.equal(d.back.visible,true);
  t.screen(d);t.clear();assert.equal(t.targets.size,0);
});
