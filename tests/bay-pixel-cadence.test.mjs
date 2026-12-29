import assert from 'node:assert/strict';
import test from 'node:test';
import {enqueue,sampleFrame} from '../src/bay/pixel/points.js';
import {advance,start,decode,pushTape,replay} from '../src/bay/pixel/core.js';
import {syncChart} from './support/pixel-drive.mjs';
import {crossfade} from '../src/bay/pixel/crossfade.js';
import {charts} from '../src/bay/pixel/charts.js';

test('thirty and 120 Hz motion, frame drops and six-tick replay agree on every slide and tail',()=>{
  for(const [i,chart] of charts.entries()){
    const player=start(crossfade,671,[i]),viewer=structuredClone(player),input={points:[]},ops=['','down','move','up','cancel'];
    let packet={from:0,runs:[]},j=0;
    while(!player.end){
      const n=[1,2,2,4,1,2,13,3,16,1,9][j++%11];
      for(let k=0;k<n;k++){
        const points=syncChart({t:player.t+k,opt:[i]}).points;
        for(const [op,id,x,y,at] of points){
          if(op===2)enqueue(input.points,'move',id,x-3,y,at+k/.06-6);
          enqueue(input.points,ops[op],id,x,y,at+k/.06);
        }
      }
      for(let k=0;k<n&&!player.end;k++){
        const cmd=sampleFrame(input,true);
        advance(crossfade,player,decode(cmd));pushTape(packet.runs,cmd);
        if(player.t-packet.from===6||player.end){
          assert.ok(replay(crossfade,viewer,packet));
          packet={from:player.t,runs:[]};
        }
      }
    }
    assert.equal(player.perfect,chart.notes.length,chart.name);
    assert.equal(player.score,1000000);
    assert.deepEqual(viewer,player);
    assert.equal(input.points.length,0);
  }
});

test('the 16-point packet cap defers surplus fingers without losing releases or cancels',()=>{
  const q={points:[]},active=new Set();
  for(let i=0;i<10;i++)enqueue(q.points,'down',i,5,260);
  for(let i=0;i<10;i++)enqueue(q.points,'move',i,6,286);
  for(let i=0;i<10;i++)enqueue(q.points,i%2?'up':'cancel',i,6,286);
  for(const n of [16,14]){
    const a=decode(sampleFrame(q));
    assert.equal(a.points.length,n);
    for(const [op,id] of a.points){
      if(op===1)active.add(id);
      if(op===2)assert.ok(active.has(id));
      if(op>2)assert.ok(active.delete(id));
    }
  }
  assert.equal(active.size,0);assert.equal(q.points.length,0);
});
test('keyboard lanes and touch do not claim the same finger on a hybrid screen',()=>{
  const slots=new Set();
  const player={queuePoint:(_phase,id)=>slots.add(id)};
  for(let i=0;i<6;i++)crossfade.keyboard(player,'lane-'+i,'down',73);
  assert.equal(slots.size,6);
  for(const id of slots)assert.ok(id>=crossfade.touchSlots&&id<10);
});
