import test from 'node:test';
import assert from 'node:assert/strict';
import {FrameQuality,renderSize,useShadows} from '../src/bay/quality.js';
import {FrameCadence} from '../src/bay/cadence.js';

test('Stable panels stay at a single resolution even at a fractional cap or with rare shader hitches',()=>{
  for(const cap of [30,45,60])for(const hz of [60,90,120,144]){
    const state=new FrameQuality(),pace=new FrameCadence(),stats={};
    for(let i=0;i<hz*18;i++){
      const t=i*1000/hz+Math.sin(i*.68)*1.56;
      const ms=pace.sample(t,cap);
      if(ms)assert.ok(!state.observe(i%(hz*5)===0?139:ms,cap,true,stats));
    }
    assert.equal(state.scale,1);assert.ok(stats.p95>0&&stats.p95<1000/cap+1000/hz+3.12);
  }
});
test('Sustained slow frames back off quickly and a single fast window cannot raise detail again',()=>{
  const q=new FrameQuality(),stats={};
  const drive=(count,ms,enabled=true,cap=60)=>{
    const changes=[];
    for(let i=0;i<count;i++)if(q.observe(ms,cap,enabled,stats))changes.push(q.scale);
    return changes;
  };
  assert.deepEqual(drive(42,42),[.766,.59]);
  assert.equal(stats.p95,42);
  assert.equal(stats.fps,24);
  assert.deepEqual(drive(70,16.666),[]);
  assert.deepEqual(drive(610,16.666,false),[]);
  assert.equal(q.scale,.59);
  assert.deepEqual(drive(1050,1000/60),[.678,.766,.881,1]);
  assert.deepEqual(drive(220,1000/30,true,30),[]);
  assert.equal(stats.fps,30);
});
test('A menu, interruption or graphics change cannot carry an old window into the next one',()=>{
  const q=new FrameQuality(),stats={};
  for(let i=0;i<18;i++)q.observe(44,60,true,stats);
  q.reset();
  for(let i=0;i<110;i++)q.observe(i===35?750:1000/60,60,true,stats);
  assert.equal(stats.fps,60);assert.equal(q.scale,1);
  assert.equal(useShadows({},.766,true),true);
  assert.equal(useShadows({},.766,false),false);
  assert.equal(useShadows({render:'high'},.59,false),true);
  assert.equal(useShadows({render:'low'},1,true),false);
  assert.equal(useShadows({power:true},1,true),false);
});
test('Power saving never raises the pixel count and backing dimensions keep a valid budget',()=>{
  for(const [w,h] of [[1,1],[844,390],[390,844],[1920,1080],[3840,2160]]){
    for(const dpr of [1,1.3,2,3])for(const mode of ['low','high','adaptive'])for(const scale of [1,.59]){
      const count=power=>{
        const r=renderSize(w,h,dpr,{render:mode,power},scale);
        assert.ok(r.width>=1&&r.height>=1);
        const pixels=r.width*r.height;
        assert.ok(pixels<=(power?420000:mode==='high'?2140000:1280000));
        return pixels;
      };
      assert.ok(count(true)<=count(false));
    }
  }
});
