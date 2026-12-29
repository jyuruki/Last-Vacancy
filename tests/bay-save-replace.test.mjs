import test from 'node:test';
import assert from 'node:assert/strict';
import {Household,pack,unpack,blank} from '../src/bay/save.js';

function local(t){
  const prior=globalThis.localStorage,items=new Map();
  const storage=globalThis.localStorage={
    full:false,getItem:k=>items.get(k)??null,
    setItem(k,v){if(this.full)throw Error('Quota');items.set(k,v);}
  };
  t.after(()=>{if(prior)globalThis.localStorage=prior;else delete globalThis.localStorage;});
  return {items,storage};
}
test('reset and restore keep both the household object and its save copies when all writes fail',async t=>{
  const {items,storage}=local(t),h=await new Household('-replace').open();
  const s=h.data;s.cash=172;await h.save();
  const before=[...items.entries()];s.cash++;storage.full=true;
  assert.equal(await h.reset(),false);assert.equal(h.data,s);assert.equal(s.cash,173);
  assert.equal(await h.restore(JSON.stringify(pack(blank(),23))),false);
  assert.equal(h.data,s);assert.equal(h.replacing,false);assert.equal(h.rev,2);
  assert.deepEqual([...items.entries()],before);
  storage.full=false;assert.ok(await h.save());
  assert.equal((await new Household('-replace').open()).data.cash,173);
});

test('import rebases durable receipt numbers and recovery uses the imported backup on either bank',async t=>{
  const {items}=local(t),h=await new Household('-move').open();
  const other=blank();other.cash=360;other.receipts.prize=789;
  h.settings.sense=1.74;h.options();
  const oldSettings=h.settings;
  assert.ok(await h.restore(JSON.stringify(pack(other,840))));
  assert.equal(h.settings,oldSettings);assert.equal(h.durable,h.rev);
  assert.equal(h.rev,3);assert.equal(h.data.id,other.id);assert.equal(h.data.receipts.prize,2);
  assert.ok(await h.reward('prize',()=>{throw Error('already paid');}));
  assert.equal(h.rev,3);
  for(const i of [0,1]){
    const saved=unpack(JSON.parse(items.get(h.key+'.'+i)));
    assert.equal(saved.id,other.id);assert.equal(saved.cash,360);
  }
  items.set(h.key+'.1','{');
  const backup=await new Household('-move').open();
  assert.equal(backup.settings.sense,1.74);assert.equal(backup.data.id,other.id);assert.equal(backup.data.cash,360);
  assert.ok(await backup.reset());assert.equal(backup.data.id,other.id);assert.equal(backup.data.cash,95);
  for(const i of [0,1])assert.equal(unpack(JSON.parse(items.get(h.key+'.'+i))).cash,95);
});

test('a stale tab and concurrent replace attempts cannot install a different household',async t=>{
  local(t);
  const create=()=>new Household('-order').open(),first=await create(),second=await create();
  first.data.cash=411;await first.save();
  const ref=second.data,file=JSON.stringify(pack(blank(),4));
  assert.equal(await second.restore(file),false);assert.equal(second.data,ref);
  assert.ok(second.stale);assert.equal(await second.reset(),false);
  assert.equal((await create()).data.cash,411);
  const reset=first.reset();const restore=first.restore(file);
  assert.equal(await restore,false);assert.equal(await reset,true);
  assert.equal((await create()).data.cash,95);
});

test('recovery remains locked after an invalid file or failure, then opens when a valid backup commits',async t=>{
  const {items,storage}=local(t);items.set('briar-bay.mobile-both.0','not JSON');
  const h=await new Household('-both').open();assert.ok(h.blocked);
  await assert.rejects(h.restore('{}'));assert.equal(h.data,null);
  assert.equal(await h.reset(),false);
  const file=JSON.stringify(pack(blank(),6));
  storage.full=true;assert.equal(await h.restore(file),false);assert.ok(h.blocked);assert.equal(h.data,null);
  storage.full=false;assert.ok(await h.restore(file));assert.equal(h.blocked,false);
  assert.equal(h.durable,2);
});
