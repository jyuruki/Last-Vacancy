import test from 'node:test';
import assert from 'node:assert/strict';
import {createEnemy,runEnemy,regionAttack,rushReach} from '../src/bay/bell-foes.js';
import {guardCue} from '../src/bay/bell-guard.js';
import {Space} from '../src/bay/space.js';

function stage(kind,key,d,hz=60){
 const w=new Space({},'test'),g={key:'hall',where:{x:0,z:0,w:32,d:32}};
 const e=createEnemy({x:0,y:0,z:0,kind},g.key);
 e.alert=true;e.yaw=0;g.enemies=[e];
 const records=[],party=[];
 const join=(id,d,x=0)=>{
  const h={id,p:{x,y:0,z:-d,yaw:Math.PI},slot:0,stamina:33};
  party.push(h);return h;
 };
 const h=join('target',d),a=e.attack=regionAttack(e,key,h,g.where);
 const zone={w,heroes:new Map([[h.id,h]]),groupAt:()=>g.key,states:{},time:1,fx(){},hurt(hero){
  records.push({id:hero.id,t:a.t,travel:-e.z});
  if(hero.parry)e.attack=null;
 }};
 const step=()=>runEnemy(zone,e,g,1/hz,party);
 const to=(t=2)=>{while(e.attack&&a.t<t)step();};
 return {e,a,h,w,join,to,records,cue:()=>guardCue(w,h.p,h,[e])};
}
for(const [kind,key,d] of [['captain','charge',5.9],['executioner','crush',8.2],['hound','lunge',3]]){
 test(key+' cannot hurt a knight at the far end of the lane until it gets there',()=>{
  for(const hz of [30,60,120]){
   const {e,a,to,records,cue}=stage(kind,key,d,hz);
   const when=a.wind+(d-rushReach(a)-.224)*a.live/(a.r*.826);
   to(when-.317);assert.equal(cue(),false);
   to(when-.117);assert.equal(cue(),true);assert.equal(records.length,0);
   to(a.wind+.012);assert.equal(records.length,0);
   to();assert.equal(records.length,1);
   assert.ok(records[0].t>=when-1e-6&&records[0].t<=when+1/hz+.00001);
   assert.ok(Math.abs(-e.z-a.r*.826)<.0001);assert.equal(cue(),false);
  }
 });
}
test('a sidestep as the captain launches and a late entry behind him are both safe',()=>{
 const {a,to,h,records,join}=stage('captain','charge',5);
 const late=join('late',1.1,3);
 to(a.wind+.067);h.p.x=2;
 to(a.wind+.194);late.p.x=0;
 to();assert.deepEqual(records,[]);
});
test('a pillar physically halts the rush, and a slowing effect shortens the distance',()=>{
 const first=stage('executioner','crush',7);
 first.w.solid(0,1.5,-3,2,3,.5);first.to();
 assert.ok(first.a.t<first.a.wind+first.a.live-.2&&first.e.z>-2);
 assert.deepEqual(first.records,[]);
 const second=stage('executioner','crush',7);
 second.e.slow=3;second.to(second.a.wind+.321);assert.equal(second.cue(),false);
 second.to();assert.deepEqual(second.records,[]);
 assert.ok(Math.abs(-second.e.z-second.a.r*.826*.512)<.0001);
});
test('a front-rank parry stops the rush before the next knight even within one tick',()=>{
 const {join,records,to}=stage('captain','charge',4,30);
 join('friend',3.99).parry=true;
 to();assert.deepEqual(records.map(r=>r.id),['friend']);
});
test('every knight crossed can be struck just once, in order',()=>{
 const {join,records,to}=stage('executioner','crush',7,30);
 join('near',1.3);join('middle',3.5);join('outside',4,-2.2);
 to();assert.deepEqual(records.map(r=>r.id),['near','middle','target']);
});
test('a lancer still thrusts without rushing',()=>{
 const {e,a,to,records}=stage('lancer','lance',4.2);
 to(a.wind);assert.equal(records.length,1);to();
 assert.equal(e.z,0);assert.equal(records.length,1);
});
