import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {Kitchen,newKitchen} from '../src/bay/pizza-kitchen.js';
import {receiveZone,passClear,pickupClear} from '../src/bay/tray-reach.js';

function stage(t){
 const s=newKitchen(),w=new Space({},'demo'),events=[],k=new Kitchen(s,{fx:e=>events.push(e)});
 t.after(()=>w.free());
 const a={x:34.78,y:.064,z:25.72,yaw:Math.PI,pitch:-.074,id:'A',space:'town'};
 const b={...a,id:'B',yaw:0,z:30.22},c={...b,id:'C'};
 const o={id:'order',form:'baked',stage:'held',number:101,owner:a.id,offer:'',since:0,effort:{},board:-1};s.orders.push(o);
 const advance=n=>{for(let j=0;j<n;j++)k.tick(1/60,[a,b,c],w);};
 advance(2);
 const act=(who,type='take',params={})=>k.interact(who,{id:o.id,type,...params});
 const toss=()=>{assert.equal(act(a,'throw',{power:.61}).ok,true);advance(3);};
 return {o,a,b,c,act,toss,k,w,advance,events};
}

test('a catch takes effect only when the pan arrives, even with two people reaching',t=>{
 const {o,b,c,act,toss,k,w,advance,events}=stage(t);
 toss();assert.equal(receiveZone(w,b,o.drop),'near');
 for(const mate of [b,c])assert.equal(act(mate).data.reaching,true);
 advance(6);assert.equal(o.stage,'throw');assert.equal(o.owner,'');assert.equal(k.reaching.size,2);
 assert.ok(o.drop.z<b.z-1.328);
 advance(20);assert.equal(o.stage,'held');assert.equal(o.owner,b.id);assert.equal(o.drop,null);
 assert.equal(k.reaching.size,0);assert.equal(events.filter(e=>e.kind==='lift').length,1);
 assert.equal(act(c).ok,false);
});

test('a sidestep, shut door, occupied hands, departure or disconnect cancels an early grab without moving the item',t=>{
 for(const why of ['step','door','hands','away','leave','seat','change']){
   const {o,b,act,toss,k,w,advance}=stage(t);toss();
   assert.equal(act(b).data.reaching,true);
   if(why==='step')b.x+=2;
   if(why==='door')w.solid(34.78,1.4,28.4,8,2.8,.04);
   if(why==='hands')b.held='court';
   if(why==='away')b.away=true;
   if(why==='leave')k.release(b.id);
   if(why==='seat')b.seat='table';
   if(why==='change')o.drop={...o.drop};
   advance(145);
   assert.equal(o.owner,'',why);assert.equal(o.stage,'set',why);assert.equal(k.reaching.size,0);
   if(why==='door'){
     assert.ok(o.drop.z<28.4);assert.equal(act(b).ok,false);
   }
 }
});

test('catching a tray needs an approaching path, an empty hand and the current throw',t=>{
 const {o,b,act,toss,w,advance}=stage(t);toss();
 assert.equal(act(b,'take',{flight:o.since-1}).ok,false);
 b.yaw=Math.PI;assert.equal(act(b).ok,false);
 b.yaw=0;b.x+=1.89;assert.equal(act(b).ok,false);b.x-=1.89;
 b.seat='table';assert.equal(act(b).ok,false);b.seat='';
 advance(22);assert.equal(receiveZone(w,b,o.drop),'touch');assert.equal(act(b).ok,true);
 assert.equal(o.owner,b.id);
});

test('pass, acceptance and lifting a resting order all recheck the wall at hand height',t=>{
 const {o,a,b,act,w,advance}=stage(t);b.z=a.z+1.76;
 const door=w.solid(a.x,1.38,a.z+.91,8,2.76,.051);
 assert.equal(passClear(w,a,b),false);assert.equal(act(a,'offer',{player:b.id}).ok,false);
 door.disabled=true;
 assert.equal(act(a,'offer',{player:b.id}).ok,true);door.disabled=false;
 assert.equal(act(b).ok,false);assert.equal(o.owner,a.id);assert.equal(o.stage,'held');
 o.owner='';o.stage='set';o.drop={x:a.x,z:a.z+.14,y:.115};advance(1);
 assert.equal(pickupClear(w,b,o.drop),false);assert.equal(act(b).ok,false);
 door.disabled=true;assert.equal(act(b).ok,true);assert.equal(o.owner,b.id);
});

test('a low serving counter permits a handoff and an unobstructed lift from its top',t=>{
 const {o,a,b,act,w}=stage(t);b.z=a.z+2;
 w.solid(a.x,.508,a.z+1,3,1.018,1.102);
 assert.equal(passClear(w,a,b),true);assert.equal(act(a,'offer',{player:b.id}).ok,true);
 assert.equal(act(b).ok,true);assert.equal(o.owner,b.id);
 assert.equal(pickupClear(w,a,{x:a.x,y:1.077,z:a.z+1}),true);
});
