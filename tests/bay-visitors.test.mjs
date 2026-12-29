import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Group} from 'three';
import {spaceTags} from '../src/bay/visitor-tag.js';
import {crewPlace,place,district} from '../src/bay/geography.js';
import {porch} from '../src/bay/porch.js';

test('Radio locations distinguish the porch, floors, garage and shop interiors',()=>{
 for(let n=0;n<5;n++)assert.equal(crewPlace(porch(n)),'Front porch');
 assert.equal(crewPlace({x:1,z:4,y:0}),'Home');
 assert.equal(crewPlace({x:-3,z:2,y:3.26}),'Home · Upstairs');
 assert.equal(crewPlace({x:11,z:2,y:.05}),'Garage');
 assert.equal(crewPlace(place.arcade),'Pixel Tide Arcade');
 assert.equal(crewPlace({...place.arcade,y:3.482}),'Arcade · Upstairs');
 for(const id of ['tide','pizza','foundry','court','lamp','west','second','fish','cafe'])
   assert.equal(crewPlace(place[id]),place[id].name);
 assert.equal(crewPlace({x:0,z:8.95}),district({x:0,z:8.95}));
});
test('Shared names in a line stagger only where captions overlap, leaving hidden names alone',()=>{
 const camera=new PerspectiveCamera(70,2,.03,80);camera.position.y=1.59;camera.updateMatrixWorld(true);
 const mk=(x,z)=>{
   const root=new Group(),name=new Group();
   root.position.set(x,0,z);root.add(name);name.position.y=2.062;name.userData.width=.836;
   return {root,name};
 };
 const near=mk(0,-4),b=mk(.01,-4.2),c=mk(1.08,-4.2),hidden=mk(.01,-4);
 hidden.name.visible=false;
 spaceTags(camera,new Set([b,c,near,hidden]));
 assert.equal(near.name.position.y,2.062);
 assert.ok(b.name.position.y>2.3);
 assert.equal(c.name.position.y,2.062);assert.equal(hidden.name.position.y,2.062);
});
