import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CastGesture} from '../src/bay/cast-gesture.js';

function swipe(samples,distance=61,duration=118,size=375){
  const g=new CastGesture();
  for(let i=1;i<=samples;i++)g.record(300,0,300-distance*i/samples,duration*i/samples,size);
  return g;
}
test('one pointerup carries the same power as high frequency finger motion',()=>{
  const reference=swipe(1).power(118);
  assert.ok(reference>.52&&reference<.95);
  for(const count of [2,4,8,16,32,60,120,240]){
    assert.equal(swipe(count).power(118),reference);
    assert.equal(swipe(count,96,74).power(74),1);
    assert.equal(swipe(count,112,790).power(790),0);
  }
});
test('flick uses gesture scale, forward direction and recent time, not camera sensitivity',()=>{
  const v=swipe(12,54,113,318).power(113);
  assert.ok(Math.abs(swipe(4,72,113,424).power(113)-v)<.04);
  assert.equal(swipe(4,-85,78).power(78),0);
  assert.equal(swipe(4,5,13).power(13),0);
  const g=swipe(6,100,110);
  assert.equal(g.power(147),1);assert.ok(g.power(208)<.65);assert.equal(g.power(309),0);
  g.clear();assert.equal(g.power(111),0);
});
test('a pull followed by a forward flick can load the same cast',()=>{
  const g=new CastGesture();
  g.record(295,1,332,65,340);
  g.record(295,1,239,145,340);
  assert.equal(g.power(145),1);
  g.record(295,1,345,132,340);
  assert.equal(g.power(145),1);
});
