import assert from 'node:assert/strict';
import {start,advance,result,silent,pushTape,encode,decode,replay} from '../../src/bay/pixel/core.js';

export function play(spec,decide,{seed=87,opt=[],practice=false,until=36000,compare=true}={}){
  const r=start(spec,seed,opt,practice),copy=structuredClone(r);
  let runs=[],from=0,packets=0;
  while(!r.end&&r.t<until){
    const action=decide(r)||silent;
    const cmd=encode(action);
    advance(spec,r,decode(cmd));pushTape(runs,cmd);
    if(r.t-from>=6||r.end||r.t===until){
      const wire=JSON.parse(JSON.stringify({runs,from}));
      if(compare)assert.equal(replay(spec,copy,wire),true);
      from=r.t;runs=[];packets++;
    }
  }
  if(compare){
    // Fold out negative zero and omitted undefined fields, as in a room setup.
    const written=data=>JSON.parse(JSON.stringify(data));
    assert.deepEqual(written(copy),written(r));
  }
  return {state:r,outcome:result(spec,r),packets};
}
