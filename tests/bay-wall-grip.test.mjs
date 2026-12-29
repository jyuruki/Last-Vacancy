import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dragWall,gripHeight,gripWall} from '../src/bay/wall-grip.js';
import {dist} from '../src/bay/math.js';
const panel={x:-1.15,z:3,y:0,vertical:true,len:6,kind:'door',id:'custom',offset:.5};
const start={x:-3.52,z:3.8,phase:.33,pitch:-.14,yaw:1.5,walk:1};
const snap=p=>({x:Math.round(p.x*4)/4,z:Math.round(p.z*4)/4});

test('grabbing a measured panel preserves its off-grid anchor, door offset and owner until moved',()=>{
  const grip=gripWall(panel,start);
  const result=dragWall(grip,start,snap);
  assert.deepEqual(result,panel);
  const k=dragWall(grip,{...start,x:start.x+.62,z:start.z-.48},snap);
  assert.deepEqual(k,{...panel,x:-.5,z:2.5});
  assert.deepEqual(grip.original,panel);assert.notEqual(grip.original,panel);
  assert.deepEqual(dragWall(grip,start,snap),panel);
});

test('aim changes remain anchored across a wrap, pitch controls reach and sample cadence does not affect the drop',()=>{
  const p={...start,yaw:3.11},hold=gripWall(panel,p),q={...p,yaw:-3.12,pitch:-.63};
  const snapOff=v=>v;
  const close=dragWall(hold,q,snapOff);
  assert.ok(dist(q,close)<dist(q,panel));
  assert.ok(dist(dragWall(hold,{...p,yaw:q.yaw},snapOff),panel)<.16);
  for(const hz of [20,30,60,90]){
    let now;
    for(let i=0;i<=hz;i++)now=dragWall(hold,{...p,yaw:p.yaw+(q.yaw-p.yaw)*i/hz,pitch:p.pitch+(q.pitch-p.pitch)*i/hz},snap);
    assert.deepEqual(now,dragWall(hold,q,snap));
  }
  assert.ok(gripHeight(q)[1]<gripHeight(p)[1]);
});
