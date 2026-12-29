import test from 'node:test';
import assert from 'node:assert/strict';
import {Input} from '../src/bay/input.js';
import {Carry} from '../src/bay/pizza-work.js';
import {Kitchen,newKitchen} from '../src/bay/pizza-kitchen.js';
import {Space} from '../src/bay/space.js';
import {firstImpact,releaseTray,tossPower,trayStep} from '../src/bay/tray-flight.js';

const actor={id:'cook',x:32,y:.064,z:36,space:'town',yaw:0,pitch:0};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);
const scene=t=>{const w=new Space({},'demo');t.after(()=>w.free());return w;};

test('pan and box guides agree with the kitchen on bare ground, a table, a thin wall and a shelf',t=>{
 for(const surface of ['ground','table','edge','overhead']){
   const w=scene(t);
   if(surface==='edge')w.solid(32,1.5,33.7,6,3,.05);
   if(surface==='overhead')w.solid(32,1.573,33.7,6,.1,5);
   if(surface==='table')w.solid(32,.962,32.1,4,.14,5.5);
   for(const boxed of [false,true]){
     const p={...actor},o={stage:'held',form:boxed?'boxed':'baked',owner:p.id},effects=[];
     const k=new Kitchen(newKitchen(),{fx:e=>effects.push(e)});k.world=w;
     const power=.556,guide=firstImpact(w,p,boxed,power);
     assert.deepEqual(p,actor);assert.ok(guide.points.length<=34);
     assert.equal(guide.end.kind,['ground','table'].includes(surface)?'land':surface);
     if(surface==='table')near(guide.end.y,1.086);
     k.toss(o,p,power);
     assert.deepEqual(o.drop,releaseTray(w,p,boxed,power));assert.equal(o.owner,'');
     let struck=false;
     for(let i=0;i<300&&o.stage==='throw';i++){
       k.s.t+=1/60;k.settle(o,1/60);
       if(!struck&&effects.length){
         struck=true;const hit=effects[0];assert.equal(hit.kind,'pat');
         for(const c of ['x','y','z'])near(hit[c],guide.end[c]);
         if(surface==='edge')assert.ok(o.drop.vz>0);
         if(surface==='overhead')assert.ok(o.drop.vy<0);
       }
     }
     assert.ok(struck);assert.equal(o.stage,'set');assert.equal(o.drop.spin,0);
   }
 }
});

test('the short arc handles high and low pitches, a stationary set and a full strength bounce',t=>{
 const w=scene(t);w.solid(32,3,31.5,16,6,.033);
 for(const pitch of [-2,-.36,0,.68,1.25])for(const boxed of [true,false])for(const power of [0,.28,.65,1]){
   const p={...actor,pitch},preview=firstImpact(w,p,boxed,power),d=releaseTray(w,p,boxed,power);
   let hit;
   for(let i=0;i<300;i++){
     const stopped=trayStep(w,d,boxed,1/60,(kind,{x,y,z})=>{hit??={kind,x,y,z};});
     assert.ok(d.z>=31.5);
     if(stopped)break;
   }
   assert.ok(hit);assert.deepEqual(preview.end,hit);
   assert.ok(preview.points.length+15<=52);
   assert.equal(d.spin,0);
 }
});

function setup(t){
 const saved={document:globalThis.document,height:globalThis.innerHeight};
 globalThis.document={pointerLockElement:null};globalThis.innerHeight=400;
 t.after(()=>{globalThis.document=saved.document;globalThis.innerHeight=saved.height;});
 const g={p:{...actor},opt:{sense:1},sound:{vibrate(){}}},sent=[];
 const c=g.activity=new Carry({g,request:r=>sent.push({...r,yaw:g.p.yaw,pitch:g.p.pitch})},{id:'pie'});
 g.action=(...args)=>c.act(...args);
 const input=g.input=Object.assign(Object.create(Input.prototype),{
   g,held:new Map(),pointers:new Map(),turnX:.072,turnY:0
 });
 input.pointers.set(5,{type:'button',action:'main',aim:true,x0:600,y0:240,x:600,y:240,max:0});
 input.press('main',5,301);
 const lift=(cancel=false)=>input.up({pointerId:5,clientX:575,clientY:218,timeStamp:711,pointerType:'touch',preventDefault(){}},cancel);
 return {c,input,sent,lift};
}
test('a toss uses the final thumb position between ticks once and the actual hold duration',t=>{
 const {input,sent,lift}=setup(t);lift();lift();
 assert.equal(sent.length,1);const r=sent[0];assert.equal(r.type,'throw');
 near(r.power,tossPower(.41));near(r.yaw,.072-25*2.35/400);near(r.pitch,22*2.35/400);
 assert.deepEqual(input.takeLook(),{dx:0,dy:0});assert.equal(tossPower(95),1);
});
for(const cancel of ['button','interruption'])test('cancelling a toss by '+cancel+' retains the pie and leaves Set available',t=>{
 const {c,input,sent,lift}=setup(t);
 if(cancel==='button'){input.press('drop',6,389);input.release('drop',6,403,false);}
 lift(cancel==='interruption');assert.equal(c.charged,null);assert.deepEqual(sent,[]);
 input.press('drop',8,905);assert.equal(sent.length,1);assert.equal(sent[0].type,'set');
});
