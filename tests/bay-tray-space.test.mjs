import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {traySpace,carryTray,trayRadius} from '../src/bay/tray-space.js';
import {obstructed} from '../src/bay/hinge.js';
import {Kitchen,newKitchen} from '../src/bay/pizza-kitchen.js';
import {dist} from '../src/bay/math.js';

function make(t){
 const w=new Space({},'demo');t.after(()=>w.free());return w;
}
test('Walking a pan or box into a thin wall tucks the elbows. Turning or backing away frees the grip',t=>{
 const w=make(t);w.solid(0,1.38,0,18,2.76,.05);
 for(const boxed of [true,false])for(const hz of [30,60,120])for(const angle of [0,-.41,.76]){
   const a={x:0,y:0,z:3,yaw:angle};
   for(let i=0;i<hz;i++){
     const {x,z}=a;
     w.move(a,Math.sin(angle)*5.91/hz,-Math.cos(angle)*5.91/hz);
     carryTray(w,a,boxed,x,z,1/hz);
     const tip=traySpace(w,a,boxed);
     assert.ok(tip.z>=tip.r+.024,'crossed a door at '+JSON.stringify([boxed,hz,angle,a,tip]));
   }
   const tucked=traySpace(w,a,boxed);
   assert.ok(a.z<1.53&&dist(tucked,a)<.56);
   for(let i=0;i<hz*.4;i++){
     const {x,z}=a;w.move(a,0,4/hz);carryTray(w,a,boxed,x,z,1/hz);
   }
   const free=traySpace(w,a,boxed);assert.ok(Math.abs(dist(a,free)-.625)<.0001);
 }
});
test('The diagonal of a closed box needs more room. An abrupt turn cannot settle through a partition',t=>{
 const w=make(t);w.solid(0,1.38,0,6,2.76,.05);
 assert.ok(trayRadius(.785,true)>trayRadius(0,true)+.18);
 const a={x:0,y:0,z:.323,yaw:0};
 for(let i=0;i<30;i++)carryTray(w,a,false,a.x,a.z,1/60);
 const tray=traySpace(w,a,false);assert.ok(tray.z>tray.r+.023);
});
test('A low counter lifts the food without moving the feet, including when starting a toss',t=>{
 const w=make(t);w.solid(0,.55,0,4,1.1,1);
 const a={x:0,y:0,z:1.155,yaw:0,pitch:0},k=new Kitchen(newKitchen());k.world=w;
 for(const boxed of [false,true]){
   const grip=traySpace(w,a,boxed);
   assert.ok(grip.top>1.159);assert.equal(grip.dx,0);assert.equal(grip.dz,0);
   const o={form:boxed?'boxed':'raw'};k.toss(o,a,0);
   assert.equal(o.drop.z,grip.z);assert.ok(o.drop.y>1.159);
 }
});
test('A door stays off the pan before it approaches either the local or a visiting cook',()=>{
 const g={s:{id:'a'},pizza:{state:{orders:[]}}};
 const d={x:0,y:0,z:0,t:1,dir:0,width:1.5,height:2.6,sign:1,open:false};
 const w={id:'town',moving:[],g};
 for(const id of ['a','b']){
   const a={x:0,y:0,z:1.072,yaw:0,id};
   g.p=id==='a'?a:{id:'a',x:12,z:12};
   g.pizza.state.orders=[];
   assert.equal(obstructed(w,d,.39,[a]),false);
   g.pizza.state.orders.push({id:'p',owner:id,stage:'held',form:'baked'});
   assert.equal(obstructed(w,d,.39,[a]),true);
 }
});
