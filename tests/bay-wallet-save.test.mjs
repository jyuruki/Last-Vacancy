import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,migrate,pack,recover,recordCash} from '../src/bay/save.js';

const make=()=>{
  const p=blank();p.receipts['pier/one']=7;p.outbox['pier/two/m']={to:'m',body:{kind:'pizza',cash:18,recipe:'chef'}};
  p.stats.pies=1;p.stats.recipes=['chef'];p.stats.longest=6.35;
  p.parcels=[{id:'pack',kind:'home',sku:'chair',name:'Reading chair',price:20}];
  recordCash(p,16,'Counter');return p;
};
test('pending pay, receipts, purchases and a fractional shot distance round-trip together',()=>{
  const p=make(),q=migrate(p);
  for(const k of ['receipts','outbox','stats','parcels','cash','ledger'])assert.deepEqual(q[k],p[k]);
  assert.deepEqual(migrate(q),q);
});
test('invalid wallet fields fall back before the household can spend or replay rewards',()=>{
  const initial=make(),old=pack(initial,7);
  for(const damage of [
    p=>p.cash=2.25,p=>p.earned=-1,p=>p.xp='2',p=>p.stats=null,p=>p.stats.longest='6',p=>p.stats.recipes=null,
    p=>p.stats.recipes.push({}),p=>p.stats.distance=-1,p=>p.ledger.push(null),p=>p.reports=null,
    p=>p.parcels.push(p.parcels[0]),p=>p.parcels[0].id='',p=>p.parcels=[null],p=>p.finds=[],
    p=>p.receipts['pier/one']=0,p=>p.outbox=null,p=>p.outbox['pier/two/m'].to='',
    p=>p.outbox['pier/two/m'].body=null
  ]){
    const broken=structuredClone(initial);damage(broken);
    const newer=pack(broken,8);
    const result=recover([old,newer]);
    assert.ok(result.recovered,damage.toString());assert.equal(result.rev,7);
    assert.deepEqual(result.data.outbox,initial.outbox);assert.deepEqual(result.data.receipts,initial.receipts);
    assert.equal(recover([newer]).blocked,true);
  }
});
test('a schema 1 wallet and schema 2 receipt lists retain their value',()=>{
  const p=make();p.schema=1;p.wallet=p.cash;delete p.cash;delete p.stats;delete p.outbox;
  assert.equal(migrate(p).cash,111);p.schema=2;p.cash=p.wallet;p.receipts=['pier/one'];
  assert.deepEqual(migrate(p).receipts,{'pier/one':1});
});
test('cash updates that would exceed the integer range cannot damage balances or the ledger',()=>{
  const p=make();p.earned=Number.MAX_SAFE_INTEGER;
  const before=structuredClone(p);
  assert.equal(recordCash(p,1,'Gift'),false);assert.deepEqual(p,before);
  assert.equal(recordCash(p,Number.MAX_SAFE_INTEGER,'Gift'),false);assert.deepEqual(p,before);
});