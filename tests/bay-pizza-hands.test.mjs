import test from 'node:test';
import assert from 'node:assert/strict';
import {Prep,Fold} from '../src/bay/pizza-work.js';
import {cookPose} from '../src/bay/pizza-scene.js';
import {drawerSlot,doughSlots,standAt,baseRadius} from '../src/bay/pizza-plan.js';
import {Kitchen,newKitchen} from '../src/bay/pizza-kitchen.js';
import {emptyPie} from '../src/bay/pizza-food.js';
import {workCursor,doughPose,lidEdge,tabAngle} from '../src/bay/pizza-hands.js';

function board(){
 const s=newKitchen(),k=new Kitchen(s),a={space:'town',id:'one',name:'One',...standAt('prep',1)};
 const call=d=>k.interact(a,d);
 const accepted=call({type:'accept',source:'table'}).data;
 const use=(type,details={})=>call({type,id:accepted.id,...details});
 use('station');use('drawer');
 return {s,k,a,use,order:s.orders[0]};
}
test('Any of the three touched balls leaves the drawer and rises to the hands',()=>{
 for(let slot=0;slot<3;slot++){
   const {order,use}=board();
   assert.equal(drawerSlot(doughSlots[slot]),slot);
   assert.equal(use('ball',{slot:4}).ok,false);
   assert.equal(use('ball',{slot}).data.slot,slot);
   assert.equal(doughPose(order,0).x,doughSlots[slot]);
   assert.ok(doughPose(order,0).y<0);
   const held=doughPose(order,.3);assert.ok(held.y>.21&&held.z<.67);
   assert.equal(use('place').ok,true);assert.ok(order.pie.placed&&!order.drawer&&!order.wanted);
 }
});
test('A bin-to-base swipe predicts the correct layer before a host acknowledges tool changes',()=>{
 const {s,k,a,use,order}=board();
 use('ball');use('place');order.pie.shape.fill(.948);
 const stale=structuredClone(s),requests=[];
 const g={elapsed:1,s:a,sound:{vibrate(){},play(){}},tell(message){assert.fail(message);}};
 const game={g,state:stale,request:(payload,ok,no)=>requests.push(()=>{const r=k.interact(a,payload);if(r.ok)ok(r.data);else no(r.reason);})};
 const prep=g.activity=new Prep(game,structuredClone(order));
 prep.tick(.016);
 for(const [tool,index] of [['sauce',0],['cheese',1],['pep',2]]){
   prep.choose(tool);
   assert.equal(prep.order.tool,tool);
   for(const n of [[-.431,-.79],[-.431,.79],[.431,.79],[.431,-.79]])prep.stroke({n});
   prep.flush(true);
   assert.equal(prep.order.pie.layers[index],4095);
   assert.equal(order.pie.layers[index],0);
 }
 assert.equal(requests.length,6);assert.equal(prep.pending,6);
 for(const respond of requests){
   respond();prep.tick(.016);
   assert.equal(prep.order.tool,'pep');
   assert.deepEqual(prep.order.pie.layers.slice(0,3),[4095,4095,4095]);
 }
 assert.equal(prep.pending,0);
 assert.deepEqual(prep.order.pie,order.pie);
 game.state=structuredClone(s);prep.tick(.016);
 assert.deepEqual(prep.order.pie,order.pie);
 assert.equal(order.touchUntil,0);
});
test('Joined hands keep the ladle on the cook’s right and never cross on a wide brush stroke',()=>{
 for(const tool of ['sauce','pep','ball','stretch'])for(let i=-15;i<=15;i++){
   const o={stage:'board',tool,cursor:[i/8,i/9],touchUntil:1};
   const {hands}=cookPose(o,.93);
   assert.ok(hands[0][0]<hands[1][0]);
   assert.ok(hands.every(h=>h.every(Number.isFinite)));
   const c=workCursor(o);assert.ok(Math.hypot(c.x,c.z)<baseRadius+.067);
 }
});
test('A cancelled carton gesture returns the open lid without awarding a folded box',()=>{
 const g={elapsed:2,floorPoint:()=>({x:33.356}),s:{id:'a'}};
 const data={id:'one',box:0,stage:'fold',flaps:3,pie:emptyPie()};
 const fold=new Fold({g,request:()=>assert.fail('cancelled fold sent')},data);
 const old=[globalThis.innerHeight,globalThis.innerWidth];
 try{
   globalThis.innerHeight=375;globalThis.innerWidth=812;
   const pt={x:400,y:69,y0:69};fold.pointer('down',pt);
   pt.y+=96;fold.pointer('move',pt);assert.ok(fold.fold>.8);
   fold.pointer('cancel',pt);assert.equal(fold.fold,0);
   assert.ok(lidEdge(.328).y>1.04);assert.ok(lidEdge(1).z>.43);
   for(let t=0;t<=1;t+=.05)assert.equal(tabAngle(-1,t),-tabAngle(1,t));
 }finally{[globalThis.innerHeight,globalThis.innerWidth]=old;}
});
