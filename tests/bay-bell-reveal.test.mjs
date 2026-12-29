import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Vector3} from 'three';
import {blank} from '../src/bay/save.js';
import {designs,forge,findId,rollFind,ensureKnight,awardBell} from '../src/bay/bell-data.js';
import {prizeModel,revealChest} from '../src/bay/bell-reveal.js';
import {dispose} from '../src/bay/kit.js';

test('a prize is finite, centred and smaller than the box for each design',()=>{
 for(const d of designs){
  const item=forge(d.key,2,'prize');
  const o=prizeModel(item);
  assert.equal(o.name,'Found '+d.name);
  const bounds=new Box3().setFromObject(o.children[0]);
  const size=bounds.getSize(new Vector3());
  assert.ok(bounds.getCenter(new Vector3()).length()<.001,d.key);
  assert.ok(size.length()>.5&&Math.max(size.x,size.y,size.z)<1.23,d.key);
  dispose(o);
 }
});

test('a delayed private grant reveals only the received item, then releases its meshes',()=>{
 const s=blank();ensureKnight(s.bell);
 const p={x:0,y:0,z:1.031,yaw:0,pitch:-.417};
 const g={p,s,third:true,camera:{position:{x:1.01,y:2.23,z:4.31}}};
 const w=g.world={g,routeId:'private-12',id:'route:quay',dynamic:new Group()};
 const o={type:'cache',room:'room',x:0,y:0,z:0};
 const run=revealChest(w,o,'#ddbbaa',s.id);
 const key=w.routeId+'/'+o.room,other=rollFind(key,'visitor',2);
 assert.ok(run(.417));assert.equal(w.dynamic.children.length,0);
 const item=rollFind(key,s.id,2);assert.equal(item.id,findId(key,s.id));
 assert.notEqual(item.id,other.id);
 s.bell.items.push(other);
 assert.ok(run(.328));assert.equal(w.dynamic.children.length,0);
 assert.ok(awardBell(s,{item,heroXP:27}));
 assert.ok(run(.112));assert.equal(w.dynamic.children.length,0);
 s.receipts['bell/'+key]=7;
 assert.ok(run(.554));const model=w.dynamic.children[0];
 assert.equal(model.name,'Found '+designs.find(d=>d.key===item.design).name);
 assert.ok(model.position.y>1.9);
 const saved=JSON.stringify(s.bell);
 assert.ok(run(.609));
 assert.equal(run(.7),null);
 assert.equal(w.dynamic.children.length,0);assert.equal(JSON.stringify(s.bell),saved);
 const missing=revealChest(w,{...o,room:'elsewhere'},'#fff',s.id);
 for(let t=0;t<40;t++)missing(.1);
 assert.equal(missing(.3),null);assert.equal(w.dynamic.children.length,0);
});

test('first-person keys stay low and are removed immediately on travel',()=>{
 const s=blank(),g={s,p:{x:0,y:0,z:1.031,pitch:-.521,yaw:0},third:false};
 const w=g.world={g,id:'bell',dynamic:new Group()};
 const run=revealChest(w,{type:'market',x:0,y:0,z:0},'#ffc358',s.id);
 assert.ok(run(.51));
 const model=w.dynamic.children[0];
 assert.ok(model.position.y<1.59&&model.position.y>1);
 g.world={};
 assert.equal(run(.01),null);assert.equal(w.dynamic.children.length,0);
});
