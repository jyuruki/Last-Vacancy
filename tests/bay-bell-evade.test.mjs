import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {evadeDistance,evadeTime,evadeRest,evadeStep,evadeStyle,evadeCover,GuestEvade,keepEvade} from '../src/bay/bell-evade.js';
import {packetHero,BellArena} from '../src/bay/bell-fight.js';
import {makeLoadout,ensureKnight} from '../src/bay/bell-data.js';
import {Knight} from '../src/bay/bell-mode.js';
import {blank} from '../src/bay/save.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
const foot=()=>({x:0,y:0,z:0,vx:.41,vz:2.33,phase:0});
test('backsteps, diagonal steps and extended steps cover the same distance at every tick rate',()=>{
 const w=new Space({},'bell');
 for(const flight of [false,true])for(const yaw of [0,Math.PI/4,-Math.PI/2,Math.PI]){
  const d=evadeDistance(evadeTime,flight);
  assert.ok(d>3.1&&d<4.1);assert.equal(d,evadeDistance(100,flight));
  for(const hz of [24,30,60,90,120]){
   const p=foot();
   for(let t=0;t<evadeRest;t+=1/hz)evadeStep(w,p,yaw,flight,t,1/hz);
   near(p.x,d*Math.sin(yaw));near(p.z,-d*Math.cos(yaw));near(p.phase,16.74*evadeTime);
   assert.equal(p.vx,0);assert.equal(p.vz,0);
  }
 }
});
test('a long frame does not carry either type of evade through a thin wall',()=>{
 const w=new Space({},'bell');
 w.solid(0,1,-1.6,4,2,.08);
 for(const flight of [true,false]){
  const p=foot();evadeStep(w,p,0,flight,0,.7);
  assert.ok(p.z>-1.56&&p.z<-1.1);
 }
});
function setup(){
 const w=new Space({},'bell'),book=ensureKnight(blank().bell);book.cityCleared.watch=true;
 const z=new BellArena(w,book,{effect(){},hint(){},save(){}});
 const p={...foot(),id:'knight',space:'bell',yaw:0,z:5},h=z.visit(p,makeLoadout(book));
 const act=(yaw=0)=>z.command(p,{type:'evade',yaw});
 const run=t=>{for(let i=0;i<Math.round(t*120);i++)z.tick(1/120,[p]);};
 return {z,w,p,h,act,run};
}
test('the meter distinguishes the protected part of a dodge, recovery, and missing stamina',()=>{
 for(const veil of [false,true]){
  const {h,act,run}=setup();
  h.stats.signature.veil=veil;
  const view=()=>evadeStyle(packetHero(h)),hp=h.stamina;
  assert.equal(view(),'');assert.equal(act().ok,true);near(h.stamina,hp-h.stats.roll);
  assert.equal(view(),'evading');near(h.dash,evadeRest);
  run(evadeCover(veil)-.021);assert.equal(view(),'evading');
  run(.033);assert.equal(view(),'recovering');assert.equal(act().ok,false);
  run(.15);assert.equal(h.action,'');assert.equal(view(),'recovering');
  run(.25);assert.equal(view(),'');
  h.stamina=h.stats.roll-.1;assert.equal(view(),'spent');assert.equal(act().ok,false);
  assert.equal(h.dash,0);
 }
});
test('committed attacks lock the step only while they cannot be cancelled',()=>{
 const {z,p,h,act,run}=setup();
 z.command(p,{type:'press'});assert.equal(evadeStyle(packetHero(h)),'spent');
 assert.equal(act().ok,false);run(.383);assert.equal(evadeStyle(packetHero(h)),'');
 assert.equal(act().ok,true);assert.equal(h.action,'evade');
});

test('a delayed step and a repeated host snapshot cannot add to travel at either end',()=>{
 for(const delay of [0,4,9,24,41]){
  const {z,p,h,act,w}=setup(),q={...p},yaw=Math.PI/2;
  z.io.remote=id=>id===p.id;
  const client=new GuestEvade(q,packetHero(h),yaw),answer=act(yaw);assert.equal(answer.ok,true);
  let seen=packetHero(h);
  for(let n=0;n<60;n++){
   if(n===delay)client.accept(answer.data);
   if(n>=delay&&n%8===0)seen=packetHero(h);
   const local=client.display(seen);if(n<29)assert.equal(local.action,'evade');
   client.step(w,q,1/60);z.tick(1/60,[p]);
   if(n%4===0){
    const next={...q,yaw:1.36,x:q.x+.19};
    if(keepEvade(h,p,next,client.pin?1:undefined)){
     near(next.x,p.x);near(next.yaw,1.36);Object.assign(p,next);
    }else assert.ok(n>=29);
   }
   near(q.x,p.x);near(q.z,p.z);
  }
  near(q.x,evadeDistance(evadeTime));near(p.x,q.x);assert.equal(client.pin,false);
 }
});

test('the host keeps the real wall position during a guest step, releasing it when the guest stops or leaves',()=>{
 const {z,p,h,act,w}=setup();z.io.remote=()=>true;
 w.solid(1.8,1,p.z,.07,2,5);act(Math.PI/2);
 for(let i=0;i<29;i++){
  const next={...p,x:7};
  assert.equal(keepEvade(h,p,next,1),true);
  Object.assign(p,next);z.tick(1/60,[p]);
 }
 assert.ok(p.x>1.3&&p.x<1.765);
 assert.equal(keepEvade(h,p,{space:'foyer'},1),false);
 z.tick(1/60,[p]);assert.equal(keepEvade(h,p,{...p}),false);
 assert.equal(keepEvade(h,{...p,away:true},{...p},1),false);
});
test('a refused forecast unwinds position but preserves the new aim and a second tap never stacks',()=>{
 const {p,h,w}=setup(),messages=[],sent=[];
 const g={p,w,net:{guest:true,shared:true},tell:t=>messages.push(t)};
 const b={me:()=>packetHero(h),order:(type,data,ok,no)=>sent.push({type,data,ok,no})};
 const a=g.activity=Object.assign(Object.create(Knight.prototype),{g,b,w});
 a.requestEvade(.32);a.move(.112);assert.ok(p.x>.12);assert.ok(a.hero.slip);
 p.yaw=2;a.requestEvade(.42);assert.equal(sent.length,1);
 sent[0].no('Recover stamina');
 assert.equal(a.evade,null);assert.deepEqual(messages,['Recover stamina']);
 near(p.x,0);near(p.z,5);near(p.yaw,2);near(p.phase,0);near(p.vz,0);
 assert.equal(a.move(.017),false);
});

test('one old guest snapshot cannot restart a completed step',()=>{
 const {p,h,w,act}=setup(),g={p,w,net:{guest:true,shared:true}};
 let confirm;
 const b={me:()=>packetHero(h),order:(type,data,ok)=>{confirm=()=>ok(act(data.yaw).data);}};
 const a=g.activity=Object.assign(Object.create(Knight.prototype),{g,b,w});
 a.requestEvade(Math.PI);confirm();
 for(let i=0;i<111;i++)a.move(1/60);
 near(p.z,5+evadeDistance(1));assert.equal(h.action,'evade');
 assert.equal(a.move(.016),false);assert.equal(a.hero.action,'');
 h.action='';a.move(.016);assert.equal(a.evade,null);
});
