import test from 'node:test';
import assert from 'node:assert/strict';
import {court,hoops} from '../src/bay/court-physics.js';
import {Court,newCourt,points} from '../src/bay/court-game.js';
import {startShot,shoot} from '../src/bay/court-skill.js';
import {ShotFlight,missNote} from '../src/bay/court-flight.js';
import {bearing} from '../src/bay/math.js';

function setup(angle=0,off=0,i=0,d=5,x=0){
 const h=hoops[i],a={x:h.x+x,z:h.z+d*h.dir,y:court.y,id:'a',name:'Tester',space:'town'};
 a.yaw=bearing(a,h)+angle;
 const reviews=[],fx=[],s=newCourt(),c=new Court(s,{review:(id,info)=>reviews.push({id,info}),fx:e=>fx.push(e)});
 const act=startShot(a,0,true),v=shoot(a,act,act.point+act.window*off);
 c.release(a,v);
 const tick=(t=4,dt=1/60)=>{for(let j=0;j<Math.round(t/dt);j++)c.tick(dt,[a]);};
 return {reviews,fx,s,c,tick,a,v};
}
test('The same real impacts read correctly at both ends of the court at 30, 60 and 120 Hz',()=>{
 for(const dt of [1/30,1/60,1/120])for(const i of [0,1]){
   for(const [angle,t,expected,made=false] of [
     [-.09,0,'Wide left'],[-.048,0,'Left rim'],[0,-1.5,'Front rim'],[0,0,'Swish',true],
     [0,1.5,'Back rim'],[0,3,'Banked in',true],[.048,0,'Right rim'],[.09,0,'Wide right']
   ]){
     const {s,tick,reviews,fx}=setup(angle,t,i);
     tick(4,dt);
     assert.equal(reviews.length,1);const {id,info:r}=reviews[0];
     assert.equal(id,'a');assert.equal(r.result,expected);assert.equal(r.made,made);
     assert.equal(r.goal,i);assert.equal(r.band,59);assert.equal(r.delay,Math.round(.0594*t*1000));
     assert.equal(r.angle,Math.round(angle*1800/Math.PI));
     assert.ok(r.trail.length>40&&r.trail.length<=208);
     assert.equal(Math.max(...r.trail.filter((_,j)=>j%4===2)),r.high);
     for(let k=4;k<r.trail.length;k+=4)assert.ok(r.trail[k]>=r.trail[k-4]);
     assert.equal(fx.find(e=>e.type===(made?'make':'miss')).result,expected);
     assert.equal(s.board[i].attempts,1);assert.equal(points(s.board[i]),made?2:0);
   }
 }
});
test('Actual trajectory is private to the shooter. A pending return waits for the outcome exactly once',()=>{
 const {s,tick,c,reviews,a}=setup(-.048,0,1,5,2);
 const incoming=c.interact(a,{type:'call'});
 assert.equal(incoming.data.wait,true);
 tick(.81);assert.equal(reviews.length,0);assert.ok(c.flight.info.trail.length>4);
 assert.ok(!JSON.stringify(s).includes('trail'));tick(5);
 assert.equal(c.flight,null);assert.equal(s.owner,'a');assert.equal(reviews.length,1);
 const {info}=reviews[0];assert.equal(info.contact.kind,'rim');assert.equal(info.result,'Left rim');
 assert.ok(info.contact.point[2]<0);
 assert.ok(!JSON.stringify(s).includes('trail'));
});
test('A jump catch closes an airborne shot once without waiting for the floor. A tipped shot may still count',()=>{
 for(const tipped of [false,true]){
   const {s,tick,c,reviews,a,fx}=setup();
   tick(.32);
   if(tipped)c.flight.see(s.ball,s.t,'block');
   else c.own({...a,id:'guard'});
   tick(3);
   assert.equal(reviews.length,1);assert.equal(reviews[0].id,'a');
   assert.equal(reviews[0].info.result,tipped?'Tipped in':'Caught');
   assert.equal(fx.filter(e=>e.type==='miss').length,tipped?0:1);
   assert.equal(points(s.board[0]),tipped?2:0);
 }
});
test('Samples remain bounded through repeated collisions and soft rim grazes stay silent',()=>{
 const {s,c,fx,v}=setup();
 const f=new ShotFlight(s.shot,v,0);
 for(let i=0;i<800;i++)f.see({...s.ball,y:4},i/60,'rim');
 f.see({...s.ball,y:court.y+court.ball},14,'floor');
 assert.equal(f.info.trail.length,208);assert.equal(f.info.trail.at(-4),14000);
 c.onHit({kind:'rim',...s.ball,quiet:true});
 assert.equal(fx.filter(e=>e.type==='rim').length,0);
 assert.equal(c.flight.info.contact.kind,'rim');
 assert.equal(missNote('Front rim','Early'),'Front rim · Early');
 assert.equal(missNote('Wide left','Pure'),'Wide left');
});
