import assert from 'node:assert/strict';
import test from 'node:test';
import {wrap} from '../src/bay/math.js';
import {blank,pack,unpack} from '../src/bay/save.js';
import {play} from './support/pixel-run.mjs';
import {start,advance,silent,encode,decode,replay,pushTape} from '../src/bay/pixel/core.js';
import {lineup,redeem,bankResult,high} from '../src/bay/pixel/lineup.js';
import {claw,bearAt,pickBear} from '../src/bay/pixel/claw.js';
import {bank} from '../src/bay/pixel/bank.js';
import {drop,binAt,railX} from '../src/bay/pixel/drop.js';
import {lock} from '../src/bay/pixel/lock.js';

const grab=r=>{
  if(r.phase!=='aim')return {held:1};
  const o=r.plush.find(o=>!o.gone&&o.kind===4)||r.plush.find(o=>!o.gone);
  if(r.to>122)return {hit:1,held:1};
  if(!r.to){const p=bearAt(o.x,o.z);return {points:[[1,0,p.x,p.y]]};}
};
test('all three prize rows map back to their own bear through the playfield projection',()=>{
  for(let seed=0;seed<50;seed++){
    const r=start(claw,seed);
    for(const bear of r.plush){
      const at=bearAt(bear.x,bear.z),direct=pickBear(at.x,at.y);
      assert.ok(claw.directPoint(at));
      assert.ok(Math.hypot(direct.x-bear.x,direct.z-bear.z)<1e-9);
      const tap=decode(encode({points:[[1,0,at.x,at.y]]}));
      advance(claw,r,tap);
      assert.ok(Math.hypot(r.target.x-bear.x,r.target.z-bear.z)<1.1);
    }
  }
});
test('Two-axis trolley, pendulum, grip, gold bonus and chute agree on player and host',()=>{
  for(const mode of [0,1]){
    const {state:r,outcome:q}=play(claw,grab,{opt:[mode]});
    assert.equal(r.total,4+mode);assert.equal(r.gold,3);
    assert.equal(q.score,(r.total+r.gold)*500);assert.ok(q.tickets>=28);
    const rushed=play(claw,r=>({x:1,y:-.35,hit:r.phase==='aim'&&r.to===27?1:0}),{opt:[mode]});
    assert.ok(rushed.state.total<r.total);
  }
});
test('Bank Shot has distinct rim, board, clean and missed trajectories and releases once',()=>{
  const goals=new Set();
  for(let k=1;k<=77;k++){
    const r=start(bank,121);
    advance(bank,r,{...silent,hit:1,held:1});
    for(let i=1;i<k;i++)advance(bank,r,{...silent,held:1});
    advance(bank,r,{...silent,up:1});assert.equal(r.shots,6);assert.ok(r.ball);
    while(r.ball)advance(bank,r);
    goals.add(r.score);
  }
  assert.deepEqual([...goals].sort((a,b)=>a-b),[0,210,265,320]);
  const r=start(bank,122);advance(bank,r,{...silent,hit:1,held:1});advance(bank,r,{...silent,cancel:1});
  assert.equal(r.shots,7);assert.equal(r.loading,false);
  const game=play(bank,r=>r.ball?null:!r.loading?{held:1,hit:1}:r.power<.361?{held:1}:{up:1});
  assert.equal(game.state.shots,0);assert.ok(game.state.makes>0);
});
test('Crosswind has a solvable lead. Near-centre landings build longer chains than blind drops',()=>{
  for(const hard of [0,1]){
    const dropAt=r=>{
      if(r.next||r.fruit)return;
      const x=railX(r)+30*Math.cos(r.t*.018+r.osc)+r.wind*800;
      return {hit:+(Math.abs(binAt(r,r.t+40).x-x)<10)};
    };
    const good=play(drop,dropAt,{seed:13,opt:[hard]});
    const random=play(drop,()=>({hit:1}),{seed:13,opt:[hard]});
    assert.ok(good.state.taken>=8);assert.ok(good.outcome.score>random.outcome.score);
    assert.equal(good.outcome.won,true);assert.ok(good.outcome.tickets>20);
  }
});
test('A twenty-pin lock is beatable on both settings. It reverses and a late tap costs a chance',()=>{
  for(const hard of [0,1]){
    let turns=0;
    const game=play(lock,r=>{
      if(r.life===1&&r.flip)turns++;
      return {hit:+(Math.abs(wrap(r.mark-r.dial-r.dir*r.speed))<r.span*.26)};
    },{opt:[hard]});
    assert.ok(turns>0);assert.equal(game.state.hits,20);assert.equal(game.state.tries,3);
    const bad=play(lock,()=>({hit:1}));
    assert.equal(bad.state.tries,0);assert.equal(bad.outcome.won,false);assert.equal(bad.outcome.tickets,0);
  }
});
test('Every installed cabinet runs a bounded unattended game and no idle ticket farm',()=>{
  assert.equal(new Set(lineup.map(x=>x.id)).size,lineup.length);
  assert.equal(new Set(lineup.map(x=>x.number)).size,lineup.length);
  for(const spec of lineup){
    const plain=play(spec,()=>null,{compare:false,until:spec.maxTicks||36000});
    assert.ok(plain.state.end,spec.id);assert.equal(plain.outcome.tickets,0,spec.id);
  }
});
test('Untrusted tapes obey sequential frame, speed, input, and payload limits',()=>{
  const cmd=encode(silent),r=start(claw,1),runs=[];
  for(let i=0;i<6;i++)pushTape(runs,cmd);
  assert.deepEqual(runs,[[6,cmd]]);
  for(const a of [null,{},[[]],[[0,cmd]],[[2,[0,0,0,1,0,0]]],[[49,cmd]],[[1,[128,0,0,0,0,0]]],
    [[1,[91,91,0,0,0,0]]],[[1,[0,0,1,1,1,1,[[1,0,901,610,0]]]]],[[1,[0,0,0,0,0,0,[[4,0,23,1,99999]]]]]]){
    assert.equal(replay(claw,r,{from:0,runs:a}),false);
  }
  assert.equal(r.t,0);
  assert.equal(replay(claw,r,{from:0,runs},5),false);assert.equal(replay(claw,r,{from:0,runs},6),true);
  assert.equal(replay(claw,r,{from:0,runs},6),false);assert.equal(r.t,6);
  const v=decode(encode({x:1,y:-1,held:12,points:[[1,0,123.47,47.8,65]]}));
  assert.ok(Math.abs(Math.hypot(v.x,v.y)-1)<.012);assert.deepEqual(v.points,[[1,0,123,48,65]]);
});
test('Practice records persist. Redeeming a physical prize reserves its shelf and checks the ticket balance',()=>{
  const p=blank();
  const practice=play(claw,grab,{practice:true}).outcome;
  assert.equal(practice.tickets,0);bankResult(p,practice);
  assert.equal(p.tickets,0);assert.equal(p.arcade.plays,0);assert.equal(high(p,claw,[0]),3500);
  assert.ok(redeem(p,'shell','s1'));assert.equal(p.home.storage.length,3);
  const live=play(claw,grab).outcome;bankResult(p,live);assert.equal(p.tickets,28);assert.equal(p.arcade.plays,1);
  const pile=p.home.storage;
  p.home.storage=Array.from({length:48},(_,i)=>({kind:'chair',id:'a'+i}));
  assert.match(redeem(p,'bear','toy'),/shelf/);assert.equal(p.tickets,28);
  p.home.storage=pile;
  assert.equal(redeem(p,'bear','toy'),'');const saved=unpack(pack(p,8));
  assert.equal(saved.tickets,4);assert.equal(saved.home.storage.at(-1).kind,'bear');
  assert.equal(saved.arcade.bests['claw-0'],3500);assert.equal(saved.cash,95);
  assert.ok(redeem(saved,'unknown','u'));
});
