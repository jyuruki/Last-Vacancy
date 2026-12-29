import * as T from 'three';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stations,habitat,SEA,shoal,rollCatch} from '../src/bay/fish-data.js';
import {schools,feeding,shoalFish,gullPath} from '../src/bay/feeding.js';
import {SeaLife} from '../src/bay/sea-life.js';
import {newLine,aimLine,drawCast,releaseCast,twitch,stepLine} from '../src/bay/angling.js';
import {fishWater,launch} from '../src/bay/boating.js';
import {dist,bearing} from '../src/bay/math.js';

test('all shore clues can be fished with the cane and change the actual catch distribution',()=>{
  const b=launch(),kinds=new Set();
  for(const q of schools.filter(s=>s.place)){
    const spot=stations.find(v=>v.name===q.place);
    let target=0,ordinary=0;
    for(let k=0;k<52;k++){
      const s=newLine('line'+k,'sam',spot.id,'cane',spot);
      drawCast(s);aimLine(s,bearing(spot,q));
      const seconds=(dist(q,spot)/21-.135)/.846,dt=1/30;
      for(let t=0;t<seconds;t+=dt)stepLine(s,dt,{},b);
      assert.ok(releaseCast(s,seconds,0,b));
      while(s.phase==='air')stepLine(s,dt,{},b);
      assert.equal(feeding(s.lure),q);
      for(let i=0;i<220&&s.phase!=='bite';i++){
        if(i===9&&q.f.presentation===2||i===65&&q.f.presentation===3)twitch(s);
        stepLine(s,dt,{reel:i<34&&q.f.presentation===1},b);
      }
      assert.equal(s.phase,'bite');assert.equal(feeding(s.lure),q);
      assert.equal(s.fish.kind,rollCatch(s.id+'-1',q.f.habitat,q.f.presentation,6).kind);
      target+=s.fish.kind===q.f.key;
      ordinary+=rollCatch(s.id+'-1',q.f.habitat,q.f.presentation).kind===q.f.key;
    }
    assert.ok(target>=ordinary&&target>=32&&target<52,q.f.key+' '+target+' / '+ordinary);
    kinds.add(q.f.key);
  }
  assert.equal(kinds.size,shoal.length);
});
test('school circuits stay over water in the correct habitat and gulls dive within the open-water rings',()=>{
  for(const q of schools){
    let low=20,high=0;
    for(let i=0;i<240;i++){
      const t=i*.051;
      for(let j=0;j<6;j++){
        const p=shoalFish(q,t,j);
        assert.ok(fishWater(p,.25));assert.equal(habitat(p),q.f.habitat);
      }
      if(q.f.habitat===2){
        const v=gullPath(q,t);low=Math.min(low,v.y);high=Math.max(high,v.y);
        if(v.y<SEA+.35)assert.ok(dist(v,q)<q.r);
      }
    }
    if(q.f.habitat===2)assert.ok(low<SEA+.18&&high>4);
  }
});
test('out-of-range flocks, ripples and fish drop to zero and the same five instance pools return',()=>{
  const w={dynamic:new T.Group(),cleanup:[]},life=new SeaLife(w),boat=launch();
  const refs=life.layers.map(a=>a.instanceMatrix);
  for(const s of schools)for(let k=0;k<10;k++){
    life.tick(k*.97,s,boat);
    assert.ok(life.school.count>0&&life.ripples.count>0);
    assert.equal(life.wing.count,life.body.count*2);
    life.layers.forEach((m,i)=>{
      assert.ok(m.count<=m.instanceMatrix.count&&m.instanceMatrix===refs[i]);
      assert.ok(m.instanceMatrix.array.every(Number.isFinite));
    });
  }
  life.tick(25,{x:-78,z:-48},boat);
  assert.ok(life.layers.every(m=>!m.count&&!m.visible));
  assert.equal(w.dynamic.children.length,5);w.cleanup.forEach(fn=>fn());
});
