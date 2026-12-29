import test from 'node:test';
import assert from 'node:assert/strict';
import {rackTag,traceTag,tagTarget} from '../src/bay/pizza-rail.js';
import {Space} from '../src/bay/space.js';
import {kitchen as K,transferTime} from '../src/bay/pizza-plan.js';
import {bearing,dist} from '../src/bay/math.js';

test('Aiming at each shelf number selects its own order from more than one approach',t=>{
 const w=new Space({},'demo');t.after(()=>w.free());
 const orders=Array.from({length:9},(_,i)=>({id:'tray'+i,number:101+i,stage:'rack',rack:i,recipe:'odd'}));
 const seen=[],game={state:{orders,t:40},take:id=>seen.push(id)};
 const tags=orders.map(o=>tagTarget(w,game,o));
 w.solid(29.109,1.12,33.493,2.078,2.141,1.014,{owner:'ready0'});
 w.focus('ready0',K.ready.x,1.295,K.ready.z,'Ready shelf',()=>{},{r:2.98,size:.876,bias:-.147});
 for(const z of [33.1,33.6,34.21]){
   const p={x:31.489,z,y:.064};
   let last;
   for(const tag of tags){
     p.yaw=bearing(p,tag);p.pitch=Math.atan2(tag.y-1.654,dist(p,tag));
     const obj=w.target(p,last);
     assert.equal(obj.id,tag.id);obj.use();last=obj;
   }
 }
 assert.deepEqual(seen,[0,1,2].flatMap(()=>orders.map(o=>o.id)));
});
test('A stale label cannot claim a replacement, pan in transit or another cook’s order',t=>{
 const w=new Space({},'demo');t.after(()=>w.free());
 const o={id:'one',number:101,stage:'rack',rack:7,recipe:'pepperoni',fromOven:true,since:1};
 const seen=[],game={state:{orders:[o],t:1},take:id=>seen.push(id)};
 const tag=tagTarget(w,game,o);
 tag.use();assert.ok(tag.hidden());
 game.state.t=1+transferTime;
 assert.ok(!tag.hidden());game.held=true;tag.use();
 game.held=false;o.stage='held';tag.use();
 o.stage='rack';o.rack=2;tag.use();
 game.state.orders=[{...o,id:'two',rack:7}];tag.use();
 assert.deepEqual(seen,[]);assert.ok(tag.hidden());
});
test('Ticket faces are disjoint. Looking past, away or from far back does not grab a tray',()=>{
 for(let i=0;i<10;i++){
   const tag=rackTag(i),p={...tag,x:31.338};
   assert.equal(traceTag(tag,p,-1,0,0).o,tag);
   assert.equal(traceTag(tag,p,1,0,0),undefined);
   assert.equal(traceTag(tag,{...p,x:27},1,0,0),undefined);
   assert.equal(traceTag(tag,{...p,x:32.17},-1,0,0),undefined);
   assert.equal(traceTag(tag,{...p,y:tag.y+.091},-1,0,0),undefined);
   for(let j=0;j<10;j++)if(i!==j){
     const other=rackTag(j);
     assert.ok(Math.abs(other.y-tag.y)>tag.height+.01||Math.abs(other.z-tag.z)>tag.width+.02);
   }
 }
});
