import test from 'node:test';
import assert from 'node:assert/strict';
import {FrameCadence,frameLimit,stepTime} from '../src/bay/cadence.js';

const displays=[60,72,75,80,90,100,120,144,165,240];
for(const cap of [30,45,60])test('A '+cap+' fps cap keeps its average on ten refresh rates without repeating simulation frames',()=>{
  for(const hz of displays)for(const jitter of [0,1.56]){
    const pace=new FrameCadence();
    let frames=0,ticks=0,elapsed=0,previous=-1;
    for(let i=0;i<hz*15;i++){
      const stamp=i*1000/hz+Math.sin(i*.68)*jitter;
      const ms=pace.sample(stamp,cap);
      if(!ms)continue;
      if(previous>=0)assert.equal(ms,stamp-previous);
      frames++;elapsed+=ms;previous=stamp;
      const n=pace.steps(ms/1000);
      assert.ok(n>0&&n<=3,hz+' Hz simulated '+n+' ticks');
      if(cap===60)assert.equal(n,1);
      ticks+=n;
      assert.ok(Math.abs(elapsed-ticks*stepTime*1000)<16.67);
    }
    assert.equal(frames,cap*15,hz+' Hz with jitter '+jitter);
    assert.ok(Math.abs(ticks-900)<=2);
  }
});
test('The limiter follows a changing refresh rate and a low power toggle without accumulated waits',()=>{
  assert.equal(frameLimit({power:true,fps:60}),30);
  assert.equal(frameLimit({fps:45}),45);
  assert.equal(frameLimit({fps:30}),30);
  assert.equal(frameLimit({fps:-50}),60);
  const pace=new FrameCadence();
  let time=10;
  for(const [hz,cap] of [[120,60],[60,45],[90,45],[90,30],[120,60],[60,30]]){
    let frames=0;
    for(let i=0;i<5*hz;i++){
      time+=1000/hz;
      if(pace.sample(time,cap))frames++;
    }
    assert.ok(Math.abs(frames-5*cap)<=1,hz+' Hz accepted '+frames);
  }
});
test('Late display callbacks do not trigger a burst and a fresh resume only advances one tick',()=>{
  const pace=new FrameCadence();
  assert.equal(pace.steps(pace.sample(0,60)/1000),1);
  assert.equal(pace.sample(0,60),0);
  assert.equal(pace.sample(6,60),0);
  assert.equal(pace.steps(pace.sample(1283,60)/1000),5);
  assert.equal(pace.sample(1285,60),0);
  assert.ok(pace.sample(1299,60)>0);
  pace.reset();
  assert.equal(pace.steps(pace.sample(3600000,30)/1000),1);
  assert.equal(pace.sample(3600016,30),0);
  assert.equal(pace.steps(pace.sample(3600033,30)/1000),2);
});
test('A slower device keeps time while dropping draws at irregular intervals',()=>{
  const pace=new FrameCadence();
  let seconds=0,frames=0;
  for(let i=0;i<1000;i++){
    const ms=pace.sample(41*i+Math.sin(i)*8,60);
    const n=pace.steps(ms/1000);
    assert.ok(n>=1&&n<5);seconds+=ms/1000;frames+=n;
  }
  assert.ok(Math.abs(seconds-frames*stepTime)<stepTime);
});
