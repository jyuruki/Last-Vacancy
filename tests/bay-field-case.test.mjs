import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {fieldCase,openCase,revealCase} from '../src/bay/field-case.js';
import {Site} from '../src/bay/trip-site.js';
import {dispose} from '../src/bay/kit.js';

function setup(t,part='copper'){
 const old=globalThis.document;
 const ctx={fillRect(){},createRadialGradient(){return {addColorStop(){}};}};
 globalThis.document={createElement:()=>({getContext:()=>ctx})};
 const root=new Group(),i={id:'cache/3',type:'case',part,pos:new Vector3(),approach:new Vector3(0,0,1.53),usePosition:new Vector3(0,.52,0)};
 i.model=fieldCase(root,i);
 t.after(()=>{dispose(root);globalThis.document=old;});
 return i;
}

test('the latch moves before the lid and two samples of each material rise only once',t=>{
 for(const part of ['steel','copper','quartz','cloth','glass']){
   const i=setup(t,part);
   openCase(i,true);
   const ref=i.reveal,geom=ref.goods.children[0].geometry;
   let freed=0;geom.addEventListener('dispose',()=>freed++);
   revealCase(i,.08);assert.equal(Math.abs(ref.lid.rotation.x),0);assert.ok(ref.pin.rotation.x<-.65);
   assert.equal(ref.goods.visible,false);
   revealCase(i,.48);assert.ok(ref.lid.rotation.x<-1.9);assert.ok(ref.goods.position.y>.55);
   openCase(i,true);assert.equal(i.reveal,ref);
   revealCase(i,.72);assert.equal(i.reveal,null);assert.equal(freed,1);
   assert.ok(i.model.children.length<=2);
   openCase(i,true);assert.equal(i.reveal,null);
 }
});
test('a late arrival sees an open container without replaying the find',t=>{
 const i=setup(t);openCase(i,false);assert.equal(i.opened,true);
 assert.ok(!i.reveal);assert.ok(i.model.children.length<=2);
 openCase(i,true);assert.ok(!i.reveal);
});

test('a simultaneous use cannot pay twice and does not give a spurious distance warning',t=>{
 const i=setup(t,'quartz');
 const actor=(id,x,health=100)=>({id,position:new Vector3(x,0,1.28),health,yaw:0,pitch:-.53,t:{cash:0,xp:0,parts:{},plans:[],plan:{venue:'Motel'}}});
 const finder=actor('a',0),near=actor('b',.5),edge=actor('c',18.5),far=actor('d',18.51),down=actor('e',1,0);
 const all=[finder,near,edge,far,down],events=[],messages=[];
 const run={local:finder,signal:e=>events.push(e),fx:{burst(){}},members:new Map(all.map(a=>[a.id,a])),message:s=>messages.push(s)};
 const site=Object.assign(Object.create(Site.prototype),{run,byId:new Map([[i.id,i]]),n:{rooms:[{opened:true}],raycastDistance:(a,b,d)=>d}});
 i.roomId=0;
 assert.match(site.prompt(i,finder),/Quartz.+2.+\+\$14/);
 for(const who of [finder,near,finder])assert.equal(site.activate(who,{id:i.id}).ok,true);
 assert.ok(i.done&&i.reveal);assert.equal(events.length,1);
 for(const a of [finder,near,edge]){
   assert.deepEqual(a.t.parts,{quartz:2,tissue:1});assert.equal(a.t.cash,14);assert.equal(a.t.cases,1);
 }
 for(const a of [far,down]){
   assert.equal(a.t.cash,0);assert.equal(site.activate(a,{id:i.id}).ok,false);
 }
 assert.equal(messages.length,3);
});
