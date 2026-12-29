import {test} from 'node:test';
import assert from 'node:assert/strict';
import {car,models,stepCar,loaners} from '../src/bay/driving.js';
import {courses,entrant,targets} from '../src/bay/rally.js';
import {coast} from '../src/bay/geography.js';
import {bendAdvice,ghostOpacity,junctionSigns,paceNote,highStreet,markerPose} from '../src/bay/race-guidance.js';
import {driver} from './support/bay-wheel.mjs';

for(const type of Object.keys(models)){
  test(type+' • circuit advice precedes braking and the last right clears the parked loaners',()=>{
    const c=car('homebound',type,{x:-21,z:96,yaw:0}),m=models[type];
    const e=entrant('a','A',c);e.n=93;
    c.v=m.top/3.6;
    for(let i=0;i<165;i++){
      c.z=60-i*.25;
      const note=paceNote(courses.circuit,e,c);
      if(note.includes('km/h'))break;
    }
    const turn=highStreet(c);
    assert.ok(turn&&turn.distance>=Math.max(15,(c.v**2-turn.target**2)/(2*m.brake)+c.v*.58));
    assert.ok(paceNote(courses.circuit,e,c).includes('Right'));
    const drive=driver('circuit','ridge');
    const env={cars:loaners.map(([t,x,z,yaw],i)=>car('loan'+i,t,{x,z,yaw}))};
    // Follow the whole measured road to the junction. Never snap onto
    // the ideal line once the run has begun.
    const runner=car('courier',type,{x:111,z:15,yaw:Math.PI/2});
    let min=Infinity;
    for(let j=0;j<16500;j++){
      stepCar(runner,drive(runner),1/60,env);
      assert.equal(runner.bump,0);
      if(runner.x>=-21&&runner.x<21&&runner.z<20)min=Math.min(min,runner.z);
      if(j>1500&&runner.x>108&&runner.x<120&&runner.z<19)break;
    }
    assert.ok(min>13.3&&min<15.4);
    assert.ok(runner.x>108&&runner.x<120&&runner.z<19);
  });
}
test('ghost stays visible ahead and fades when it would mask the player, camera or cockpit',()=>{
  const c={x:1,y:1,z:4},eye={x:1,y:4,z:10};
  const line=(x,z)=>ghostOpacity(c,{x,y:1,z},eye);
  assert.ok(line(1,-4)>.34&&line(6,8)>.34);
  assert.equal(line(1,4),0);assert.equal(line(1,8),0);assert.equal(line(1,10.5),0);
  assert.equal(ghostOpacity(c,{...c,z:4.4},c),0);
});
test('direction and fork advice, missed gate warning and matching road bank',()=>{
  const track=courses.circuit,gate=track.gates[track.split][0],e={n:track.split};
  const c={...gate,v:12,type:'breaker'};
  assert.match(paceNote(track,e,c),/Narrows.*Ridge/);
  assert.equal(paceNote(track,e,{...c,v:-.7}),'Wrong way');
  assert.match(paceNote(track,e,{...c,z:c.z-62}),/Recover/);
  const poses=track.gates.flat().map(markerPose);
  assert.ok(poses.some(p=>Math.abs(p.pitch)>.055));assert.ok(poses.some(p=>Math.abs(p.roll)>.028));
});

for(const course of Object.values(courses))for(const branch of ['ridge','narrows']){
  test(course.name+' • '+branch+' corner advice tracks the current branch, grip and braking distance',()=>{
    const found=new Set(),speeds=[];
    for(let n=course.split+3;n<course.join;n++){
      const e={n,branch},gate=targets(course,e)[0];
      for(let gap=15;gap>=0;gap-=.25){
        const c={...gate,type:'breaker',x:gate.x-gap*gate.dx,z:gate.z-gap*gate.dz,v:21};
        const note=paceNote(course,e,c),bend=bendAdvice(gate,c);
        assert.equal(paceNote(course,e,{...c,type:'finch',v:9.58}),'');
        if(!bend)continue;
        assert.ok(note.includes(bend.right?'Right':'Left'));
        assert.ok(note.startsWith('Brake')&&note.includes(bend.speed+' km/h'));
        assert.equal(paceNote(course,e,{...c,v:bend.speed/3.6}),note.slice('Brake · '.length));
        assert.equal(paceNote(course,e,{...c,v:-.9}),'Wrong way');
        const at=Math.round(gate.metres-gap+bend.remaining);
        if(found.has(at))continue;
        const braking=(c.v*c.v-(bend.speed/3.6)**2)/(2*models.breaker.brake);
        assert.ok(bend.remaining>braking+c.v*.58,'leave time to react before '+at);
        found.add(at);speeds.push(bend.speed);
      }
    }
    assert.ok(found.size>=5);
    assert.equal(Math.min(...speeds),branch==='narrows'?45:50);
  });
}

test('permanent sign directions match the two roads from either side of the island',()=>{
  const signs=junctionSigns();assert.equal(signs.length,2);
  for(const [i,s] of signs.entries()){
    const side=p=>(p.x-s.x)*Math.cos(s.yaw)+(p.z-s.z)*Math.sin(s.yaw);
    const front=p=>(p.x-s.x)*Math.sin(s.yaw)-(p.z-s.z)*Math.cos(s.yaw);
    const fork=i?coast.end[0]:coast.start.at(-1);
    assert.ok(Math.abs(side(fork))<.01&&front(fork)>18&&front(fork)<24);
    const k=i?-6:5;
    assert.ok(side(coast.narrows.at(k))<0);
    assert.ok(side(coast.ridge.at(k))>0);
  }
});
