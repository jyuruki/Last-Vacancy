import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {place,paths} from '../src/bay/geography.js';
import {meeting,routeTick,samePin,updateRoute} from '../src/bay/wayfinding.js';

function setup(){
  const world={id:'town',dynamic:new Group(),interiors:[place.tide,place.arcade]};
  const a={name:'Wren',id:'seed3',x:14,y:0,z:8.95,space:'town'};
  const g={world,p:{x:0,y:0,z:8.95},net:{actors:new Map([[a.id,a]])}};
  const pin=meeting(world,a);
  updateRoute(g,pin);
  return {a,g,world,pin};
}

test('a friend keeps one route identity and arrow batch while walking across town',()=>{
  const {a,g,pin}=setup(),first=g.guidance;
  assert.equal(first.goal.x,14);
  a.x=16;routeTick(g,.25);assert.equal(g.guidance,first);
  a.x=29;routeTick(g,.25);assert.equal(g.guidance.goal.x,29);
  assert.notEqual(g.guidance,first);
  assert.equal(g.guidance.arrows,first.arrows);
  assert.equal(g.world.dynamic.children.length,1);
  assert.ok(samePin(pin,g.guidance.target));
  assert.ok(!samePin(pin,{...pin,friend:'other'}));
  assert.ok(!samePin(pin,{...pin,friend:undefined}));
  assert.ok(!samePin(null,null));
  assert.ok(samePin({id:'static'},{id:'static'}));
  g.p.x=28;routeTick(g,.25);assert.equal(g.guidance,null);
  assert.equal(g.world.dynamic.children.length,0);
});

test('steps go to the arcade door, for both floors, and stop when the viewer enters',()=>{
  const {a,g}=setup();
  Object.assign(a,{x:place.arcade.x,z:place.arcade.z,y:4.17});
  routeTick(g,.25);
  assert.equal(g.guidance.goal,place.arcade.enter);
  assert.equal(g.guidance.target.job,'Arcade · Upstairs');
  const before=g.guidance;
  a.y=0;routeTick(g,.25);assert.equal(g.guidance,before);
  assert.equal(g.guidance.target.job,'Pixel Tide Arcade');
  Object.assign(g.p,{x:place.arcade.x+4.4,z:a.z});
  routeTick(g,.25);assert.equal(g.guidance,null);
});

test('a contact at sea uses a reachable point on the public walk network',()=>{
  const {a,g}=setup();
  Object.assign(a,{x:175,z:106});
  routeTick(g,.25);
  const goal=g.guidance.goal;
  assert.ok(goal.x<125&&goal.z>50);
  assert.ok(paths.nearest(goal).d<.001);
  assert.ok(g.guidance.dots.length>13);
});

for(const why of ['other world','sleep','leave'])test('stop tracking on '+why,()=>{
  const {g,a,world}=setup();
  if(why==='other world')a.space='foyer';
  if(why==='sleep')a.away=true;
  if(why==='leave')g.net.actors.delete(a.id);
  routeTick(g,.25);
  assert.equal(g.guidance,null);
  assert.equal(meeting(world,g.net.actors.get(a.id)),null);
});
