import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {BellArena,packetHero} from '../src/bay/bell-fight.js';
import {strikeBody} from '../src/bay/bell-reach.js';
import {ensureKnight,makeLoadout} from '../src/bay/bell-data.js';
import {createEnemy,insideAttack,regionAttack,runEnemy} from '../src/bay/bell-foes.js';
import {blank} from '../src/bay/save.js';
import {dist} from '../src/bay/math.js';

function testHall(slot=0,hz=60,range=slot?2.6:3.34){
 const w=new Space({},'bell'),book=ensureKnight(blank().bell);book.cityCleared.watch=true;book.weapon=slot;
 const z=new BellArena(w,book,{effect(){},hint(){},save(){}});
 const p={x:0,y:0,z:0,yaw:0,id:'us',space:'bell'},h=z.visit(p,makeLoadout(book));
 const e=createEnemy({x:0,y:0,z:0,kind:'captain'},'watch');e.z=-range-e.r;
 z.foes.set(e.id,e);
 h.opportunity=slot?'counter':'riposte';h.grace=1;h.answer=e.id;h.invincible=0;
 const press=()=>assert.equal(z.command(p,{type:'press'}).ok,true);
 const tick=()=>z.tick(1/hz,[p]);
 const impact=()=>{while(h.action&&!h.struck)tick();};
 const finish=()=>{while(h.action)tick();};
 return {w,z,p,h,e,press,tick,impact,finish};
}
test('the last reach of both counters comes from the step and the body shown in packets',()=>{
 for(const slot of [0,2])for(const hz of [30,60,120]){
  const {press,p,h,e,impact,finish}=testHall(slot,hz);
  press();assert.ok(h.advance);impact();assert.ok(h.struck);
  assert.ok(h.p.z<(slot?-.56:-1.19));
  assert.ok(dist(h.p,e)-e.r<(slot?2.009:2.118));
  assert.deepEqual(strikeBody(p,packetHero(h)),{x:h.p.x,y:h.p.y,z:h.p.z});
  assert.ok(e.hp<e.max);finish();assert.equal(p.z,0);
  assert.equal(h.p.z,0);assert.equal(packetHero(h).plant,undefined);
 }
});
test('a low parapet or a closed gate takes away the extra reach, with no second push during recovery',()=>{
 for(const height of [.79,3]){
  const {press,w,h,e,tick}=testHall();
  w.solid(0,height/2,-.91,3,height,.08);press();
  let last=0,back=false;
  while(h.action){
   tick();const d=-h.p.z;
   if(d<last-.0001)back=true;
   if(back)assert.ok(d<=last+.0001);
   assert.ok(d<.625);last=d;
  }
  assert.equal(e.hp,e.max);assert.equal(h.p.z,0);
 }
});
test('stepping back late escapes a committed riposte without giving it additional reach',()=>{
 const {press,h,e,tick,impact}=testHall();
 press();tick();const d=h.advance.length;
 e.z-=.782;impact();assert.equal(h.advance.length,d);assert.equal(e.hp,e.max);
});
test('a knight lunging toward a distant captain is exposed at the new position',()=>{
 const {press,p,h,z,impact}=testHall();
 const other=createEnemy({x:0,y:0,z:-3.32,kind:'warden'},'watch',2);
 const a=regionAttack(other,'cut',h);
 assert.equal(insideAttack(a,p),false);
 press();impact();assert.equal(insideAttack(a,h.p),true);
 other.attack=a;other.alert=true;a.t=a.wind;
 runEnemy(z,other,{key:'watch',enemies:[other]},1/60,[h]);
 assert.ok(h.hp<h.stats.hp);
});
test('a target at close quarters needs no lunge and a missing target cannot drag the player forward',()=>{
 const {press,z,e,h,finish}=testHall(0,60,1.516);
 press();assert.equal(h.advance,undefined);finish();assert.ok(e.hp<e.max);
 z.foes.clear();h.opportunity='riposte';press();assert.equal(h.advance,undefined);finish();
 assert.equal(h.p.z,0);
});

test('the riposte answers the actual attacker when another knight gets closer',()=>{
 const {z,e,h,press,impact}=testHall(0,60,1.59);
 const near=createEnemy({x:0,y:0,z:-1.19,kind:'warden'},'watch',3);
 z.foes.set(near.id,near);press();impact();
 assert.ok(e.hp<e.max);assert.equal(near.hp,near.max);assert.equal(h.reply,e.id);
});
