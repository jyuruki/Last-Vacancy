import {test} from 'node:test';
import assert from 'node:assert/strict';
import {models,car,stepCar,cleanInput,stopInput,canPark,seatPos,park} from '../src/bay/driving.js';
import {courses,gridSlot,entrant,advance,crossing,lastValid,prize,saveTime,Trace,watchTime} from '../src/bay/rally.js';
import {coast,roadAt,townGround} from '../src/bay/geography.js';
import {wrap,dist,offset} from '../src/bay/math.js';
import {driver} from './support/bay-wheel.mjs';

for(const [name,course] of Object.entries(courses)){
  const sprint=name==='sprint';
  for(const branch of ['ridge','narrows'])for(const type of Object.keys(models)){
    test(type+' follows '+name+' via '+branch+' with bounded thumb input',()=>{
      const c=car('test',type,gridSlot(0,1)),e=entrant('id','Reed',c),drive=driver(name,branch);
      let bumps=0,maxStep=0;
      for(let i=0;i<13200&&!e.finish;i++){
        const a={...c};
        stepCar(c,cleanInput(drive(c)),1/60);
        maxStep=Math.max(maxStep,Math.abs(a.y-c.y));
        if(c.bump>.5)bumps++;
        advance(course,e,a,c,i/60,1/60);
      }
      assert.equal(e.n,sprint?46:102);assert.ok(e.finish>course[branch]/(models[type].top/3.6)*.97);
      assert.equal(e.branch,branch);assert.equal(e.splits.length,sprint?3:6);assert.equal(bumps,0);
      assert.ok(maxStep<.25,'no jump between roadbeds '+maxStep);
      assert.ok(!advance(course,e,c,c,300,.01));
    });
  }
}
test('a shared XZ crossing has two independent floors',()=>{
  const x=341,z=114;
  const top=townGround(x,z,26),under=townGround(x,z,2);
  assert.ok(top-under>23);
  assert.equal(roadAt({x,z,y:26}).seg.name,'ridge');assert.equal(roadAt({x,z,y:2}).seg.name,'narrows');
  for(const p of coast.ridge)assert.ok(Math.abs(roadAt(p).y-p.y)<.05);
});
test('swept crossing requires ordered direction, altitude, span, green, and plausible movement',()=>{
  const track=courses.sprint,e=entrant('a','a',car('a','pippin',gridSlot(1))),line=track.gates[0][0];
  const a=offset(line,line.yaw,0,-.1),b=offset(line,line.yaw,0,.2);
  assert.ok(Math.abs(crossing(line,a,b)-1/3)<.001);assert.equal(crossing(line,b,a),null);
  for(const [s,h] of [[8,0],[0,13]])assert.equal(crossing(line,offset(a,line.yaw,s,0,h),offset(b,line.yaw,s,0,h)),null);
  assert.ok(!advance(track,e,a,b,-.01,.016));assert.ok(!advance(track,e,e,track.gates.at(-1)[0],0,.016));
  assert.ok(!advance(track,e,offset(line,line.yaw,0,-5),b,0,.016));
  assert.ok(advance(track,e,a,b,0,.016));assert.ok(!advance(track,e,a,b,1,.016));
  assert.deepEqual(lastValid(track,e),line);
});
test('accelerate, brake, reverse, slide, contact, parallel seating and safe recovery',()=>{
  const gas=cleanInput({gas:1}),dt=1/60;
  for(const [type,spec] of Object.entries(models)){
    const c=car('self',type,{x:0,z:90,yaw:0});
    for(let i=0;i<366;i++)stepCar(c,gas,dt);
    assert.ok(Math.abs(c.v*3.6-spec.top)<.3);
    if(type!=='finch')assert.ok(dist(seatPos(c),seatPos(c,1))>.67);
    for(let i=0;i<24;i++)stepCar(c,{...gas,steer:1,slide:true},dt);
    assert.ok(Math.abs(c.slip)>1.5);
    for(let i=0;i<190;i++)stepCar(c,stopInput,dt);
    assert.ok(Math.abs(c.v)<.01);
    for(let i=0;i<48;i++)stepCar(c,{...gas,reverse:true},dt);
    assert.ok(c.v<0&&c.gear===-1);
    const obs=car('wall','breaker',{x:0,z:10,yaw:0});
    park(c,{x:0,z:38,yaw:0});const env={cars:[c,obs]};
    for(let i=0;i<320;i++)stepCar(c,gas,dt,env);
    assert.ok(Math.abs(c.z-10-(spec.length+models.breaker.length)*.5)<.023&&Math.abs(c.v)<.14);
    assert.equal(canPark(c,{x:0,z:10,yaw:0},env),false);assert.equal(canPark(c,{x:4,z:10,yaw:0},env),true);
  }
});
test('placement payments, PB split replacement and compact shortest-arc personal replay',()=>{
  assert.deepEqual([1,2,3,4].map(i=>prize(courses.sprint,i,4)),[44,38,34,28]);
  assert.equal(prize(courses.circuit,1,1),53);assert.equal(watchTime(119.999),'2:00.00');
  const p={garage:{bests:{},ghosts:{}}},record={type:'finch',course:'sprint',time:87,splits:[27,61,87],branch:'ridge'};
  assert.ok(saveTime(p,record));assert.ok(!saveTime(p,{...record,time:99}));assert.ok(saveTime(p,{...record,type:'breaker'}));
  const trace=new Trace();trace.add({x:108,y:0,z:-22,yaw:3.12},0);trace.add({x:109,y:1,z:-23,yaw:-3.12},.1);
  const copy=new Trace(trace.encode()),m=copy.at(.05);assert.ok(Math.abs(wrap(m.yaw-Math.PI))<.001);
  assert.ok(Math.abs(m.x-108.5)<.001);assert.equal(copy.n,2);
});

test('minimap selects the upper road, pathfinding under it retains the lower road',async()=>{
  const {mapHeight,paths}=await import('../src/bay/geography.js');
  const point={x:341,z:114};
  assert.ok(mapHeight(point.x,point.z)>23);
  assert.ok(paths.nearest({...point,y:2}).y<4);
  assert.ok(paths.nearest({...point,y:26}).y>23);
});
