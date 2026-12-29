import test from 'node:test';
import assert from 'node:assert/strict';
import {Household,pack,blank,recordCash} from '../src/bay/save.js';

function mock(t){
  const before=globalThis.localStorage,items=new Map();
  globalThis.localStorage={setItem:(k,v)=>items.set(k,v),getItem:k=>items.get(k)??null,removeItem:k=>items.delete(k)};
  t.after(()=>{if(before)globalThis.localStorage=before;else delete globalThis.localStorage;});
  return items;
}

test('a stale tab cannot rotate past a newer receipt through repeats, manual saves or retries',async t=>{
  const kv=mock(t),make=()=>new Household('-two-tabs').open();
  const leader=await make(),other=await make();
  assert.ok(await leader.reward('award',p=>recordCash(p,72,'earned')));
  const durable=[...kv.entries()],prior=other.rev;
  other.data.cash=8;
  for(let i=0;i<9;i++)assert.equal(await other.save(),false);
  assert.equal(other.rev,prior);assert.ok(other.stale);assert.match(other.issue,/tab/);
  assert.equal(await other.reward('guest',p=>recordCash(p,82,'join')),false);
  assert.equal(await other.reward('guest',p=>recordCash(p,82,'join')),false);
  assert.deepEqual([...kv.entries()],durable);
  const next=await make();
  assert.equal(next.data.cash,167);assert.equal(Object.hasOwn(next.data.receipts,'award'),true);
  assert.ok(await next.reward('award',p=>recordCash(p,72,'earned')));assert.equal(next.data.cash,167);
});

test('new progress in the opposite slot blocks the writer even when the destination slot is vacant',async t=>{
  const kv=mock(t),h=await new Household('-other-slot').open();
  const newer=pack({...h.data,cash:612},h.rev+2);
  kv.set(h.key+'.'+(newer.rev%2),JSON.stringify(newer));
  assert.equal(await h.save(),false);
  assert.equal((await new Household('-other-slot').open()).data.cash,612);
});

test('a future household is preserved even when an old tab was left playing',async t=>{
  const kv=mock(t),h=await new Household('-future').open();
  const newer=pack({...h.data,schema:96},h.rev+1),key=h.key+'.'+(newer.rev%2);
  kv.set(key,JSON.stringify(newer));
  assert.equal(await h.save(),false);assert.deepEqual(JSON.parse(kv.get(key)),newer);
  assert.ok((await new Household('-future').open()).blocked);
});

test('invalid stored JSON is treated as damaged data, never as an empty first launch',async t=>{
  const kv=mock(t),key='briar-bay.mobile-damage';
  kv.set(key+'.0','{"rev":13');kv.set(key+'.1','null');
  const h=await new Household('-damage').open();
  assert.ok(h.blocked);assert.equal(h.data,null);assert.equal(kv.get(key+'.0'),'{"rev":13');
  const previous=blank();previous.cash=141;
  kv.set(key+'.1',JSON.stringify(pack(previous,9)));
  const healthy=await new Household('-damage').open();
  assert.equal(healthy.data.cash,141);assert.ok(healthy.recovered);
  assert.ok(await healthy.save());assert.equal((await new Household('-damage').open()).data.cash,141);
});

test('rapid saves from one writer can finish without waiting between them',async t=>{
  mock(t);const h=await new Household('-quick').open(),wait=[];
  for(let i=0;i<94;i++){h.data.cash+=1;wait.push(h.save());}
  assert.ok((await Promise.all(wait)).every(Boolean));assert.equal(h.durable,h.rev);
  assert.equal((await new Household('-quick').open()).data.cash,189);
});

test('an IndexedDB collision rolls back our fallback burst without replacing a third writer',async t=>{
  for(const concurrent of [false,true]){
    const kv=mock(t),h=await new Household('-mixed').open();
    const other=pack({...h.data,cash:430},h.rev+1),live=pack({...h.data,cash:671},h.rev+8);
    const slot=h.key+'.1';
    const before=[...kv.entries()];
    let writes=0;
    h.db={transaction(){
      const tx={objectStore:()=>({getAll:()=>{
        const req={result:[other]};
        queueMicrotask(()=>{
          if(concurrent)kv.set(slot,JSON.stringify(live));
          req.onsuccess();tx.oncomplete();
        });
        return req;
      },put:()=>writes++})};
      return tx;
    }};
    const pending=Array.from({length:6},()=>h.save());
    assert.deepEqual(await Promise.all(pending),Array(6).fill(false));
    assert.equal(writes,0);assert.ok(h.stale);assert.equal(h.staged.length,0);
    if(!concurrent)assert.deepEqual([...kv.entries()],before);
    else assert.deepEqual([...kv.entries()],[[slot,JSON.stringify(live)]]);
  }
});
