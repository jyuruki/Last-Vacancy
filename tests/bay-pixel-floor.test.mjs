import test from 'node:test';
import assert from 'node:assert/strict';
import {play} from './support/pixel-run.mjs';
import {steerCircuit} from './support/pixel-drive.mjs';
import {pierCircuit} from '../src/bay/pixel/circuit.js';
import {advance,start,decode,encode} from '../src/bay/pixel/core.js';

test('Both Pier courses accept a two-lap Pro win with steering, pickups, inventory and charged exits',()=>{
  for(const opt of [[0,0],[0,1],[1,0],[1,1]]){
    const {state:r,outcome}=play(pierCircuit,steerCircuit,{opt});
    assert.equal(r.lap,2);assert.equal(r.rank,1);assert.equal(outcome.won,true);
    assert.ok(r.items>0&&r.picks>3);assert.ok(r.drifts>=10);
    assert.ok(r.first>0&&r.first<r.clock);assert.ok(outcome.tickets>30);
    const idle=play(pierCircuit,()=>null,{opt,compare:false});
    assert.equal(idle.outcome.tickets,0);
    assert.equal(idle.outcome.score,0);
  }
});
test('Cancelling a slide drops the charge. Letting go boosts. A separate brake bleeds speed',()=>{
  const r=start(pierCircuit,1),tick=(r,a)=>advance(pierCircuit,r,decode(encode(a)));
  while(r.charge<.37&&!r.end)tick(r,{x:r.d>=58?.44:0,held:1});
  assert.ok(!r.end);
  const release=structuredClone(r),brake=structuredClone(r);
  tick(release,{up:1});tick(r,{cancel:1});
  assert.ok(release.boost>34);assert.equal(r.boost,0);assert.equal(r.charge,0);
  for(let i=0;i<27;i++){tick(release,{});tick(brake,{held:2});}
  assert.ok(release.v>40);assert.ok(brake.v<26);
});

import {spar} from './support/pixel-drive.mjs';
import {thirdBell} from '../src/bay/pixel/third.js';

test('All four Third Bell fighters can win two rounds against Champion AI with counters, chains and meter',()=>{
  const rounds=new Set();
  for(let i=0;i<4;i++){
    const {state:r,outcome}=play(thirdBell,spar,{opt:[i,1],seed:733});
    assert.ok(r.hits>=10&&r.counters>=2&&r.specials>=2&&r.combos>=2);
    assert.equal(r.points[0],2);assert.equal(r.round,r.points[0]+r.points[1]);
    assert.equal(outcome.won,true);assert.ok(outcome.tickets>22);
    rounds.add(r.round);
  }
  assert.deepEqual([...rounds].sort(),[2,3]);
});
test('An early jump clears the fast jab. A late block returns it. A heavy cracks a tired defence',()=>{
  const ready=()=>{
    const r=start(thirdBell,1);r.ready=0;r.decision=50;
    Object.assign(r.p[0],{x:0});Object.assign(r.p[1],{x:105,attack:1,frame:4,hero:0});
    return r;
  };
  const tick=(r,u={})=>advance(thirdBell,r,decode(encode(u)));
  const jump=ready(),block=ready(),crack=ready(),stand=ready();
  tick(stand);assert.ok(stand.p[0].hp<100);
  jump.p[1].frame=0;jump.p[1].attack=2;tick(jump,{hit:64});
  for(let i=0;i<22;i++)tick(jump);
  assert.ok(jump.p[0].y>70);assert.equal(jump.p[0].hp,100);
  tick(block,{held:4});assert.equal(block.counters,1);assert.ok(block.p[1].stun>12);
  Object.assign(crack.p[0],{wall:30,guard:15});Object.assign(crack.p[1],{attack:2,frame:15});
  tick(crack,{held:4});assert.ok(crack.p[0].crack>0);assert.ok(crack.p[0].stun>18);
});

import {evade} from './support/pixel-drive.mjs';
import {little} from '../src/bay/pixel/little.js';
import {route,seek,gap,trace,strike,cell,square} from '../src/bay/pixel/arena.js';

test('Little Vacancy clears the Manager with balanced cash and 73 or 79 host-verified kills',()=>{
  for(const opt of [[0,0],[1,1],[1,0]]){
    const {state:r,outcome}=play(little,evade,{opt,seed:10071});
    assert.equal(r.cleared,6);assert.equal(r.kills,opt[1]?79:73);
    assert.ok(r.purchases>5&&r.spent>600&&r.reloads>6&&r.p.power>1);
    assert.ok(r.t<60*230);assert.ok(outcome.won);assert.ok(outcome.tickets>50);
  }
});
test('Every motel gate can reach either opposite corner at boss width. Shots stop at the first wall',()=>{
  for(const opt of [[0],[1]]){
    const r=start(little,222,opt);
    for(const n of [1,7,13,45,74,106,112,118]){
      const a={...square(n),radius:19};
      const b=n<60?cell(14,7):cell(0,0);
      const tree=route(r,b);assert.equal(tree.filter(x=>x<0).length,r.field.walls.length);
      for(let i=0;i<1200&&gap(a,b)>14;i++)seek(r,a,b,1.067);
      assert.ok(gap(a,b)<14,n+' '+JSON.stringify(a));
    }
    const obj=r.field.walls[0],a={x:obj.x-70,y:obj.y},b={x:obj.x+70,y:obj.y};
    assert.ok(trace(r,a,b)<strike(a,b,b,18));assert.equal(strike(a,b,{x:obj.x,y:obj.y+30},14),2);
  }
});
test('Manual aim, reloading and dash can overlap. Shop ignores cancelled and unaffordable touches',()=>{
  const r=start(little,6),tick=(a={})=>advance(little,r,decode(encode(a)));
  tick({points:[[1,9,388,202]]});assert.equal(r.manual,1);assert.equal(r.shot,1);assert.equal(r.p.rounds,9);
  tick({hit:6,x:1,points:[[4,9,388,202]]});assert.ok(r.p.dash&&r.p.reloading);assert.equal(r.pointer,null);
  for(let i=0;i<84;i++)tick();
  assert.equal(r.p.rounds,10);assert.equal(r.p.dash,0);assert.equal(r.reloads,1);
  r.phase='shop';r.cash=118;
  tick({points:[[1,4,170,327],[4,4,170,327]]});assert.equal(r.cash,118);
  tick({points:[[1,4,380,327],[3,4,380,327]]});assert.equal(r.cash,118);
  tick({points:[[1,4,170,327],[3,4,170,327]]});assert.equal(r.cash,4);assert.equal(r.p.gun,1);
});

import {descend} from './support/pixel-drive.mjs';
import {lantern,exits} from '../src/bay/pixel/deep.js';

test('Three Lantern relic builds light every chapel, loot each optional tomb and defeat four sanctums',()=>{
  for(let relic=0;relic<3;relic++){
    const {state:r,outcome}=play(lantern,descend,{opt:[relic,1],seed:2});
    assert.equal(r.keys,4);assert.equal(r.tombs,4);assert.equal(r.solved,4);assert.equal(r.kills,64);
    assert.ok(r.rolls>=2&&r.casts>8);assert.equal(new Set(r.boons).size,3);
    assert.equal(outcome.won,true);assert.ok(outcome.tickets>=75);
    assert.ok(r.t<180*60);
  }
});
test('The Sanctum stays sealed until the key is physically collected. Re-entering an empty room gives no more score',()=>{
  const r=start(lantern,41),tick=(a={})=>advance(lantern,r,decode(encode(a)));
  while(!r.end&&r.foes.length)tick(descend(r));
  assert.ok(!r.end);let north=exits(r).find(q=>q.dy<0);assert.ok(north.locked);
  Object.assign(r.p,{x:north.x,y:north.y});tick();assert.equal(r.room,0);
  while(!r.end&&!r.chest)tick(descend(r));
  assert.equal(r.room,1);assert.equal(r.keys,0);assert.equal(exits(r).length,0);
  while(!r.end&&r.room!==0)tick(descend(r));
  assert.equal(r.keys,1);assert.equal(r.key,true);
  north=exits(r).find(q=>q.dy<0);assert.ok(!north.locked);
  const score=r.score;
  for(let i=0;i<2;i++){
    const door=exits(r).find(q=>q.dest===(1-i));r.clock=44;
    Object.assign(r.p,{x:door.x,y:door.y});tick();
    assert.equal(r.room,1-i);assert.equal(r.foes.length,0);assert.equal(r.chest,null);assert.equal(r.score,score);
  }
});
test('A gift is not spent on a touch cancellation. Releasing inside one card descends once',()=>{
  const r=start(lantern,877),tick=(a={})=>advance(lantern,r,decode(encode(a)));
  while(!r.end&&r.phase!=='reward')tick(descend(r));
  assert.ok(!r.end);for(let i=0;i<18;i++)tick();
  const option=r.options[1];
  tick({points:[[1,8,482,267],[4,8,482,267]]});assert.equal(r.boons.length,0);
  tick({points:[[1,8,482,267],[3,8,138,267]]});assert.equal(r.boons.length,0);
  tick({points:[[1,8,482,267],[3,8,482,267],[3,8,482,267]]});assert.deepEqual(r.boons,[option]);
  assert.equal(r.floor,2);assert.equal(r.phase,'roam');
});
