import test from 'node:test';
import assert from 'node:assert/strict';
import {start,advance,encode,decode,KEY,pushTape,replay,silent} from '../src/bay/pixel/core.js';
import {lineup,byKey} from '../src/bay/pixel/lineup.js';
import {Audience} from '../src/bay/pixel/audience.js';

const wire=r=>JSON.parse(JSON.stringify(r));
const touch=t=>encode({
  x:Math.sin(t*.127),y:Math.cos(t*.078),
  hit:t%55===0?KEY.main:t%41===0?KEY.second:0,
  held:t%55<12?KEY.main:0,up:t%55===12?KEY.main:0,
  points:t%35===5?[[1,0,262,310]]:t%35===6?[[3,0,262,307]]:[]
});
test('all sixteen spectator displays agree with their cabinet at every rendered simulation step',()=>{
  for(const spec of lineup){
    const sim=start(spec,458),frames=new Map();
    for(let k=0;k<140&&!sim.end;k++)advance(spec,sim,silent);
    const host=wire(sim),a=new Audience(spec,host);
    assert.notEqual(a.display,host);
    let drawn=0;
    for(let k=0;k<64&&!sim.end;k++){
      const packet={from:sim.t,runs:[]};
      for(let j=0;j<6&&!sim.end;j++){
        const cmd=touch(sim.t);pushTape(packet.runs,cmd);
        advance(spec,sim,decode(cmd));frames.set(sim.t,JSON.stringify(sim));
      }
      assert.ok(replay(spec,host,packet));
      a.accept(host,packet);
      for(let j=0;j<6;j++){
        const prev=a.display.t;a.tick(host);
        assert.ok(a.display.t<=host.t&&a.display.t-prev<=1);
        if(a.display.t!==prev){
          drawn++;assert.equal(JSON.stringify(a.display),frames.get(a.display.t),spec.id+' frame '+a.display.t);
        }
      }
      assert.ok(host.t-a.display.t<=6);
    }
    assert.ok(drawn>30,spec.id);
    assert.equal(JSON.stringify(sim),JSON.stringify(host),spec.id);
    if(sim.end){
      for(let i=0;i<15;i++)a.tick(host);
      assert.deepEqual(a.display.end,host.end);
    }
  }
});
test('a late spectator never advances into unknown input and replaces missing or interrupted streams',()=>{
  const spec=byKey.claw,host=start(spec,200),a=new Audience(spec,host);
  const deliver=(n,skip)=>{
    const packet={from:host.t,runs:[[n,encode(silent)]]};assert.ok(replay(spec,host,packet));
    if(!skip)a.accept(host,packet);
  };
  deliver(6);for(let i=0;i<60;i++)a.tick(host);assert.equal(a.display.t,0);
  deliver(6);a.tick(host);assert.equal(a.display.t,1);
  for(let i=0;i<120;i++)a.tick(host);assert.equal(a.display.t,12);
  deliver(6,true);deliver(6);assert.deepEqual(a.display,host);
  deliver(48);assert.deepEqual(a.display,host);assert.equal(a.queue.length,0);
  const next=wire(host);next.t+=60;a.tick(next);
  assert.deepEqual(a.display,next);assert.notEqual(a.display,next);
});
test('the last short packet plays through to the same score without producing another award',()=>{
  const game=byKey.lock,r=start(game,13),a=new Audience(game,r);
  let count=0;
  while(!r.end&&r.t<2500){
    const batch={from:r.t,runs:[]};
    for(let j=0;j<6&&!r.end;j++){
      const input=encode({hit:KEY.main});pushTape(batch.runs,input);advance(game,r,decode(input));
    }
    a.accept(r,batch);
    for(let i=0;i<6;i++)a.tick(r,{play:()=>count++});
  }
  for(let i=0;i<60;i++)a.tick(r);
  assert.ok(count>0);assert.ok(r.end);assert.deepEqual(a.display,r);
  assert.equal(a.queue.length,0);assert.equal(a.display.score,r.score);
});
