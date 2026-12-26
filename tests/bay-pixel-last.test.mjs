import test from 'node:test';
import assert from 'node:assert/strict';
import {play} from './support/pixel-run.mjs';
import {airman,buildHigh,lunarPilot} from './support/pixel-drive.mjs';
import {advance,decode,encode,silent,start} from '../src/bay/pixel/core.js';
import {airMail} from '../src/bay/pixel/mail.js';
import {skyStack} from '../src/bay/pixel/stack.js';
import {moonHopper,landingTest} from '../src/bay/pixel/moon.js';

test('Air Mail accounts for wind and lead on all ten roofs and boats plus the longer route',()=>{
  for(const hard of [0,1]){
    const opt=[hard];
    const {state:r,outcome}=play(airMail,airman,{opt});
    const calm=play(airMail,r=>airman(r,false),{opt});
    assert.equal(r.hits,r.route.length);assert.equal(r.perfect,r.hits);
    assert.equal(r.thrown,r.hits);assert.equal(r.hoops,r.hits);
    assert.ok(r.route.some(q=>q.sea&&q.done===2));
    assert.ok(outcome.won);assert.ok(outcome.score>calm.outcome.score);
    if(hard)assert.ok(!calm.outcome.won);
  }
});
test('A Sky Stack net requires three perfect floors and is consumed by exactly one miss',()=>{
  for(const opt of [[0],[1]]){
    const good=play(skyStack,buildHigh,{opt,seed:2});
    assert.ok(good.outcome.won);assert.equal(good.state.perfect,good.state.goal);
    const {state:r,outcome}=play(skyStack,v=>v.count===3&&v.phase==='swing'?{hit:1}:buildHigh(v),{opt,seed:2});
    assert.ok(outcome.won);assert.equal(r.perfect,r.goal-1);assert.equal(r.saves,1);
    assert.equal(r.nets,Math.floor(r.perfect/3)-1);
  }
  const bad=play(skyStack,()=>({hit:1}),{seed:2});assert.ok(!bad.outcome.won);assert.equal(bad.state.saves,0);
});
test('A narrow floor centred within the perfect band recovers its width before the miss check',()=>{
  const {state:r}=play(skyStack,v=>v.count===3&&v.phase==='swing'?{hit:1}:buildHigh(v),{seed:103});
  assert.equal(r.count,20);assert.equal(r.saves,0);assert.equal(r.perfect,19);
});
test('Moon Hopper accepts five smooth touchdowns in either gravity series. Unpowered craft run out of lives',()=>{
  for(const opt of [[0],[1]]){
    const {state:r,outcome}=play(moonHopper,lunarPilot,{opt});
    assert.equal(r.touches,5);assert.equal(r.perfect,5);assert.equal(r.lives,3);assert.ok(outcome.won);
    assert.ok(r.pulses>=5&&r.burn>65);
    const wreck=play(moonHopper,()=>null,{opt});assert.equal(wreck.state.lives,0);assert.equal(wreck.outcome.tickets,0);
  }
});
test('Both landing pads must reach the green area. Pulse thrust persists briefly after a tap',()=>{
  const r=start(moonHopper,46);
  const b={x:r.pad.x,y:r.pad.y-21,vx:3,vy:16,angle:0};
  assert.equal(landingTest(r,b),'');
  assert.match(landingTest(r,{...b,x:r.pad.left+12}),/feet/);
  assert.match(landingTest(r,{...b,vy:37}),/descent/);
  assert.match(landingTest(r,{...b,vx:24}),/drift/);
  assert.match(landingTest(r,{...b,angle:.29}),/Level/);
  advance(moonHopper,r,decode(encode({hit:1,up:1})));
  for(let i=0;i<4;i++)advance(moonHopper,r,silent);
  assert.ok(r.p.power>.92);
  for(let i=0;i<14;i++)advance(moonHopper,r,silent);
  assert.ok(r.p.power<.01);assert.equal(r.pulses,1);
});

import {brickBlitz,sweep,angleOff,paddleY} from '../src/bay/pixel/brick.js';
import {volley} from './support/pixel-drive.mjs';
import {lineup,byKey,publicKey} from '../src/bay/pixel/lineup.js';

test('Swept ball reflects on flat and rounded parts of a brick and ignores outward grazes',()=>{
  const b={x:0,y:0,w:62,h:24};
  const c=sweep(-72,-18,53,0,b);
  assert.ok(Math.abs(-72+53*c.f+31+Math.sqrt(45))<1e-8);
  assert.ok(Math.abs(c.ny+2/3)<1e-9&&c.nx<0);
  assert.equal(sweep(-72,-21,53,0,b),null);
  assert.equal(sweep(-40,0,-10,0,b),null);
  assert.deepEqual(sweep(-72,0,103,0,b),{f:32/103,nx:-1,ny:0});
  assert.deepEqual(sweep(15,-22,0,64,b),{f:1/64,nx:0,ny:-1});
  assert.ok(angleOff({dx:0},.7)>angleOff({dx:0},.1));
  assert.ok(angleOff({dx:-11},.63)<angleOff({dx:0},.63));
});
test('A paddle sliding across a falling ball catches the live corner. Drag cancellation releases aim',()=>{
  const r=start(brickBlitz,123);r.phase='rally';
  r.balls=[{x:579,y:paddleY-12,dx:-.3,dy:7}];
  advance(brickBlitz,r,decode(encode({points:[[1,2,321,453],[2,2,364,449]]})));
  assert.equal(r.returns,1);assert.ok(r.balls[0].dy<0&&r.balls[0].dx>2);
  assert.equal(r.charge,19);
  advance(brickBlitz,r,decode(encode({points:[[4,2,412,450]]})));
  assert.equal(r.pointer,null);assert.equal(r.aim,r.paddle);
});
test('Brick Blitz clears all six walls and counts reinforced blocks twice. Three lost balls end the game',()=>{
  for(const wall of [0,1,2])for(const speed of [0,1]){
    const {state:r,outcome}=play(brickBlitz,volley,{opt:[wall,speed]});
    assert.ok(outcome.won&&outcome.tickets>0);
    assert.equal(r.broken,r.count);assert.ok(r.wall.every(q=>!q.hp));
    assert.equal(r.impacts,r.count+r.wall.filter(q=>q.k==='2').length);
    assert.ok(r.returns>10&&r.caught>=1&&r.fired>=2);
  }
  const missed=play(brickBlitz,r=>({hit:+(r.phase==='serve')}));
  assert.equal(missed.state.lives,0);assert.equal(missed.state.launched,3);assert.equal(missed.outcome.won,false);
});
test('All sixteen cabinets have a distinct number, game id and deterministic preview',()=>{
  assert.equal(lineup.length,16);
  const ids=new Set();
  for(const [i,spec] of lineup.entries()){
    assert.equal(byKey[spec.id],spec);assert.equal(spec.number,i+1);
    const id=publicKey(spec);assert.ok(!ids.has(id));ids.add(id);
    const a=start(spec,865),b=start(spec,865);
    spec.attract?.(a);spec.attract?.(b);assert.deepEqual(a,b);
    assert.ok(spec.tips.length>=1);assert.ok(spec.keys(a).length||spec.id==='cross');
  }
});
