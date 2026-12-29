import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {seatTarget,sitDown,Seats} from '../src/bay/seating.js';
import {Ownership} from '../src/bay/net.js';

function setup(){
  const w=new Space({},'town'),g={world:w,s:{id:'host'},travel:{spaces:new Map([['town',w]])},
    p:{x:0,z:1.6,y:.04},people:()=>[],tell(){},sound:{play(){},stop(){}}};
  const net=g.net={g,ownership:new Ownership(),session:'start',announce(){}};
  const book=net.seats=new Seats(net);
  for(const x of [0,.93])seatTarget(g,w,'chair'+x,x,.61,0,'Sit',[x,.04,0,0]);
  w.focus('clock',0,1.6,.1,'Watch',()=>{});
  const a={id:'visitor',space:'town',...g.p},b={...a,id:'two'};
  return {book,w,a,b,g,net};
}
test('one body can reserve one real, visible seat on its own floor',()=>{
  const {book,w,a,b}=setup();
  assert.ok(book.take(a,'seat:clock'));assert.ok(book.take(a,'seat:unknown'));
  assert.ok(book.take({...a,y:3.26},'seat:chair0'));
  assert.ok(book.take({...a,z:3.83},'seat:chair0'));
  const screen=w.solid(0,1.3,.7,1.21,2.6,.19);
  assert.ok(book.take(a,'seat:chair0'));screen.disabled=true;
  assert.equal(book.take(a,'seat:chair0',100),'');
  assert.ok(book.take(b,'seat:chair0'));
  assert.ok(book.take(a,'seat:chair0.93'));
  book.free(b.id,'seat:chair0');book.free(a.id,'seat:chair0.93');
  assert.equal(book.byPlayer.size,1);
  book.tick(4700);assert.equal(book.byPlayer.size,0);
  assert.equal(book.take(b,'seat:chair0'),'');
});
test('claimed poses anchor to the real cushion and stepping off releases it even if a reply was lost',()=>{
  const {book,a,b}=setup();
  assert.equal(book.take(a,'seat:chair0',100),'');
  const denied={...a,seat:'chair0'};
  assert.equal(book.anchor(b,denied),false);assert.equal(denied.seat,'');
  const next={...a,seat:'chair0',x:40,z:31,y:4.2};
  assert.equal(book.anchor(a,next),true);
  assert.deepEqual([next.x,next.z,next.y],[0,0,.04]);
  book.tick(15000);assert.equal(book.byPlayer.size,1);
  assert.ok(book.anchor(next,{...a,seat:''}));assert.equal(book.byPlayer.size,0);
  assert.equal(book.take(b,'seat:chair0'),'');
});
test('an approval that arrives after movement, a remodel or a cancellation cannot teleport the player',()=>{
  for(const cancel of ['walk','remodel','suspend','panel','world']){
    const {g,net,w}=setup();
    let respond,released=0;
    Object.assign(net,{active:true,guest:true,shared:{},request:(_k,_d,ok)=>{respond=ok;},release:()=>released++});
    sitDown(g,'chair0');assert.ok(respond);
    if(cancel==='walk')g.p.x=7;
    if(cancel==='remodel')w.objects.get('chair0').seat={x:.93,y:.04,z:0,yaw:0};
    if(cancel==='suspend')net.sleeping=true;
    if(cancel==='panel')g.panel={};
    if(cancel==='world')g.world=new Space({},'motel');
    respond();assert.ok(!g.seated&&!g.sittingDown);assert.equal(released,1);assert.equal(g.p.z,1.6);
  }
});

import {blank} from '../src/bay/save.js';
import {houseOccupants,stepOff} from '../src/bay/seating.js';
import {validateLayout} from '../src/bay/plan.js';
import {design,settlePlan,revision} from '../src/bay/construction.js';

function chairRoom(){
  const p=blank(),h=p.home;
  const chair={kind:'chair',x:-4,y:.04,z:3.5,rot:0,id:'M'};
  h.items=[chair];p.cash=500;
  const home={x:-4,z:2,y:.04},anchor={x:-4,y:.04,z:3.5,yaw:Math.PI};
  const g={people:()=>[],net:{seats:{byPlayer:new Map([['visitor',{home,anchor,name:'item:M',space:'town'}]])}}};
  return {p,h,chair,home,anchor,g};
}
test('a pending guest keeps a movable seat at its approved position before the seated pose arrives',()=>{
  const {h,chair,g}=chairRoom(),people=houseOccupants(g);
  assert.equal(validateLayout(h,people),'');
  for(const items of [[],[{...chair,x:-3.2}],[{...chair,rot:Math.PI}]]){
    assert.match(validateLayout({...h,items},people,h),/seat is in use/);
  }
});
test('a tiny pocket cannot enclose a visitor or teleport them through a new wall on standing',()=>{
  const {h,p,chair,g,anchor,home}=chairRoom(),people=houseOccupants(g);
  const walls=Array.from({length:4},(_,i)=>({id:'stud-'+i,kind:'wall',x:chair.x+(i%2===1?(i<2?.83:-.83):0),
    z:chair.z+(i%2===0?(i<2?.83:-.83):0),y:0,len:1.66,offset:0,vertical:i%2===1}));
  const draft={...design(h),walls},check=settlePlan(p,revision(h),draft,people);
  assert.match(check.error,/stand up/);assert.equal(p.cash,500);assert.deepEqual(p.home.walls,[]);
  const w=new Space({},'town');
  w.solid(anchor.x,.54,anchor.z,.92,1,.92,{owner:'item:M'});
  const occupied={key:'item:M',home,yaw:Math.PI};
  assert.deepEqual(stepOff(w,anchor,occupied),home);
  for(const v of walls)w.solid(v.x,1.3,v.z,v.vertical?.15:v.len,2.6,v.vertical?v.len:.15);
  assert.equal(stepOff(w,anchor,occupied),undefined);
});
