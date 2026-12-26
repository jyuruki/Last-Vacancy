import test from 'node:test';
import assert from 'node:assert/strict';
import {play} from './support/pixel-run.mjs';
import {paint,syncChart} from './support/pixel-drive.mjs';
import {advance,encode,decode,start,silent} from '../src/bay/pixel/core.js';
import {signal} from '../src/bay/pixel/signal.js';
import {charts,laneX,sideOf,ribbonX,tapLane} from '../src/bay/pixel/charts.js';
import {RhythmClock,bias,tapBias} from '../src/bay/pixel/metronome.js';
import {crossfade} from '../src/bay/pixel/crossfade.js';

test('All hits are earned in Signal Range. Accounting for drift and flight beats firing at the present position',()=>{
  for(const opt of [[0],[1]]){
    const {state:r,outcome}=play(signal,paint,{opt});
    const blind=play(signal,r=>paint(r,false,false),{opt});
    assert.equal(r.perfect,r.total);assert.ok(r.total>30);assert.equal(r.harm,0);
    assert.ok(r.reloads>=5&&outcome.won);assert.ok(outcome.score>blind.outcome.score);
    const crew=play(signal,r=>paint(r,true),{opt});
    assert.equal(crew.state.harm,3);assert.equal(crew.outcome.tickets,0);
    assert.ok(!crew.outcome.won&&crew.state.clock>0);
  }
});
test('Lift to fire works with quick taps. A cancelled scope or held trigger cannot fire by itself',()=>{
  const r=start(signal,42);
  const tick=u=>advance(signal,r,decode(encode(u)));
  tick({points:[[1,2,711,235]]});tick({points:[[2,2,512,419]]});
  assert.equal(r.aim.y,419);assert.equal(r.charge,2);
  tick({points:[[4,2,512,419]]});assert.equal(r.total,0);assert.equal(r.trigger,null);
  for(let i=0;i<60;i++)tick({held:1});
  assert.equal(r.total,0);tick({up:1});assert.equal(r.total,1);assert.equal(r.ammo,5);
  tick({hit:2});tick({points:[[1,3,340,180],[3,3,345,181]]});assert.equal(r.total,1);
});
test('Every Crossfade head, tail and ribbon fits two thumbs, with at least 200 ms per hand change',()=>{
  for(const q of charts){
    const last=[-1,-1],lanes=new Set();
    for(const n of q.notes){
      assert.equal(n.side,sideOf(n.lane));assert.ok(n.at-last[n.side]>200);
      last[n.side]=n.until;lanes.add(n.lane);
      if(n.dial){
        for(let t=n.at;t<n.until;t+=10){
          const x=ribbonX(n,t);
          assert.equal(x<480?0:1,n.side);assert.ok(x>=100&&x<=860);
          assert.ok(Math.abs(x-ribbonX(n,t+10))<7,'reachable thumb speed');
        }
      }else assert.equal(tapLane(laneX[n.lane],n.lane>3?460:387),n.lane);
    }
    assert.equal(lanes.size,8);
  }
});
test('A perfect input tape resolves every note. Fixed dials and short holds lose the correct notes',()=>{
  for(const [i,chart] of charts.entries()){
    const opt=[i],perfect=play(crossfade,syncChart,{opt});
    assert.equal(perfect.outcome.score,1000000);assert.equal(perfect.state.max,chart.notes.length);
    assert.equal(perfect.state.perfect,chart.notes.length);
    const late=play(crossfade,r=>syncChart(r,65),{opt});
    assert.equal(late.outcome.score,810000);
    const freeze=play(crossfade,r=>syncChart(r,0,false),{opt});
    assert.equal(freeze.state.slides,0);assert.equal(freeze.state.miss,perfect.state.slides);
    const drop=play(crossfade,r=>syncChart(r,0,true,false),{opt});
    assert.equal(drop.state.miss,perfect.state.slides+perfect.state.holds);
  }
});
test('Trimming tap bias rejects outliers, clips extremes, and stays in the audio clock through an interruption',()=>{
  assert.equal(tapBias([80,78,222,72,79,15,76,79]),79);assert.equal(bias(-244),-150);assert.equal(bias(NaN),0);
  const r=start(crossfade,1),ctx={state:'running',currentTime:7.577};
  const clock=new RhythmClock({g:{opt:{calibration:59},sound:{ctx,volume:()=>0}},r});
  assert.equal(clock.due(r),0);
  const run=()=>{
    let ticks=clock.due(r);
    while(ticks-->0)advance(crossfade,r,silent);
  };
  ctx.currentTime+=.171;run();
  for(let i=0;i<90;i++){
    ctx.currentTime+=[.008,.033,.008,.016,.05,.022,.056][i%7];run();
    assert.ok(Math.abs(clock.now()-r.t/.06)<17);
  }
  const at=r.t;clock.pause();ctx.currentTime+=50;clock.resume();run();
  assert.equal(r.t,at);ctx.currentTime+=.145;run();assert.ok(r.t>=at+3&&r.t<=at+5);
  ctx.currentTime+=4;run();assert.ok(r.t<=at+5);
  clock.dispose();
});

import {arrange} from './support/pixel-drive.mjs';
import {bloom,blooms,landing,rows,cols} from '../src/bay/pixel/bloom.js';
test('Glasshouse and Hot house both have a thirty-two pair rose and a three-step chain',()=>{
  for(const difficulty of [0,1]){
    const {state:r,outcome}=play(bloom,arrange(),{opt:[difficulty],seed:1});
    assert.equal(r.turn,32);assert.ok(outcome.won);assert.ok(r.level>=5&&r.best>=3);
    assert.ok(r.board.every(n=>Number.isInteger(n)&&n>=0&&n<=7));assert.ok(r.merged>15);
  }
});
test('Bloom Lab has one reserve swap, gravity across ledges, wall kicks and no diagonal or row-wrap joins',()=>{
  const r=start(bloom,82),tick=(u={})=>advance(bloom,r,decode(encode(u)));
  const first=r.pair.slice(),next=r.feed[0].slice();tick({hit:4});tick({hit:4});
  assert.deepEqual(r.pair,next);assert.deepEqual(r.reserve,first);assert.equal(r.stows,1);
  const b=r.board;b[66]=2;
  assert.deepEqual(landing(r),[59,67]);
  tick({hit:1});for(let i=0;i<22;i++)tick();
  assert.equal(r.turn,1);assert.equal(r.held,false);
  tick({hit:4});assert.equal(r.stows,2);assert.deepEqual(r.pair,first);
  tick({points:[[1,0,520,276],[2,0,186,276],[3,0,183,277]]});
  assert.equal(r.x,0);tick({hit:2});tick({hit:2});assert.equal(r.rot,2);assert.equal(r.x,1);
  b.fill(0);b[0]=b[8]=b[16]=3;b[6]=b[7]=b[13]=2;
  assert.deepEqual(blooms(b),[]);
  b[14]=2;assert.deepEqual(blooms(b),[]);
  b[15]=2;assert.equal(blooms(b,[15])[0].anchor,15);
  assert.equal(b.length,rows*cols);
});

import {captain} from './support/pixel-drive.mjs';
import {tug,playTurn,sightline,options as tugOptions,port} from '../src/bay/pixel/tug.js';
test('Tug Tactics holds six tides with all beacon health on both settings and mirrored maps',()=>{
  for(const opt of [[0],[1]])for(const seed of [1,137915]){
    const {state:r,outcome}=play(tug,captain,{opt,seed});
    assert.equal(outcome.won,true);assert.equal(r.cleared,6);assert.equal(r.max,r.hp);
    assert.ok(r.redirect>=8&&r.sunk>=12&&r.moves>=3&&r.pushes>=9&&r.waits>0);
    assert.equal(r.totalTurns,r.moves+r.pushes+r.waits);
  }
  const wait=play(tug,()=>({hit:2}));
  assert.equal(wait.state.hp,0);assert.ok(!wait.outcome.won);
});
test('Preview shifts the origin of the shot without changing the cannon bearing or the real board',()=>{
  const r=start(tug,1),b=r.board,before=structuredClone(b);
  assert.equal(sightline(b,b.ships[0]).hit,'beacon');
  assert.ok(!tugOptions(b).includes(31));assert.equal(playTurn(b,31),null);
  const v=playTurn(b,49);assert.equal(v.shove.to,50);assert.equal(v.crossfire,1);
  assert.equal(v.volley[0].aim,b.ships[0].aim);
  const [x,y]=port(49);const command=decode(encode({points:[[1,4,x,y],[3,4,x,y]]}));
  advance(tug,r,command);assert.deepEqual(r.look,v);assert.deepEqual(b,before);
  advance(tug,r,command);assert.equal(r.phase,'salvo');assert.equal(r.totalTurns,0);
  for(let i=0;i<62;i++)advance(tug,r,silent);
  assert.equal(r.totalTurns,1);assert.equal(r.redirect,1);assert.equal(r.sunk,1);assert.equal(r.hp,r.max);
});
test('Simultaneous salvos can sink each other. A stationary tug braces against the first shot only',()=>{
  const b={rocks:[],hp:7,tug:20,hull:3,ships:[{id:0,n:10,aim:0,hp:1},{id:1,n:16,aim:2,hp:1}]};
  let v=playTurn(b,20);assert.equal(v.crossfire,2);assert.equal(v.after.ships.length,0);
  b.ships[0].n=19;b.ships[1].n=24;
  v=playTurn(b,20);assert.equal(v.blocked,1);assert.equal(v.after.hull,2);
});
