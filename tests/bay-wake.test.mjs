import {Group} from 'three';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {launch,moor,stepBoat} from '../src/bay/boating.js';
import {Wake} from '../src/bay/wake.js';

for(const hz of [30,60])test('a turn leaves a single bounded foam batch in world space at '+hz+' Hz',()=>{
  const parent=new Group(),w=new Wake(parent),b={...launch(),anchor:false,pilot:'r'};
  const buf=w.foam.geometry.attributes.position;
  let sample;
  for(let i=0;i<4*hz;i++){
    stepBoat(b,{y:1,x:i>=3*hz?.6:0},1/hz);w.render(b,i/hz,b);
    if(i===3*hz)sample={...w.traces[(w.index+47)%48]};
    if(i%10===0){
      assert.ok(w.n<=buf.count);assert.equal(w.geo.attributes.position,buf);
    }
  }
  assert.equal(parent.children.length,1);assert.ok(w.foam.visible);
  assert.ok(w.traces.some(q=>q.at===sample.at&&q.x===sample.x&&q.z===sample.z&&q.cos===sample.cos));
  assert.ok(w.pos.every(Number.isFinite)&&w.color.every(Number.isFinite));
  b.v=0;w.render(b,4.52,b);assert.ok(w.foam.visible);
  w.render(b,6.36,b);assert.equal(w.foam.visible,false);
});
test('reverse displaces water forwards and a recall or a distant boat clears the trail',()=>{
  const w=new Wake(new Group()),b={...launch(),v:-3.4};
  w.render(b,.1,b);assert.equal(w.traces[0].dir,-1);
  assert.ok(w.foam.visible);
  moor(b);w.render(b,.2,b);assert.ok(!w.foam.visible);
  b.v=5;w.render(b,.3,b);assert.ok(w.foam.visible);
  w.render(b,.4,{x:0,z:0});assert.equal(w.num,0);assert.ok(!w.foam.visible);
});
