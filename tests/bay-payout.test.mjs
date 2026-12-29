import test from 'node:test';
import assert from 'node:assert/strict';
import {Party} from '../src/bay/net.js';
import {blank,recordCash,Household,pack,unpack} from '../src/bay/save.js';
import {pizzaGrant} from '../src/bay/pizza-kitchen.js';

const body={kind:'pizza',name:'Order 101',cash:21,xp:8,recipe:'odd',stars:3};
function room(){
  const packets=[],sent=[],store=new Household('.test-payments'),p=store.data=blank();
  const g={s:p,store,save:()=>store.save(),reward:(key,cash,why,xp,parts,apply)=>
    store.reward(key,p=>{apply(p);p.xp+=xp;return recordCash(p,cash,why);})};
  store.available=true;
  store.save=async()=>{
    store.rev++;
    if(!store.available)return false;
    packets.push(pack(p,store.rev));store.durable=store.rev;return true;
  };
  const n=g.net=new Party(g);n.active=true;
  for(const id of ['red','green','blue'])n.members.set(id,{id});
  n.grant('pizza',pizzaGrant);
  n.send=m=>{if(m.type==='receipt')sent.push(m);};
  const retry=()=>{n.lastGrant=-10000;n.tick(.1);};
  n.sendFrame=()=>{};
  return {n,p,store,sent,packets,retry};
}
test('every snapshot after shared service covers the owner and all three other contributors',async()=>{
  const {n,p,sent,packets}=room(),ids=['red',p.id,'blue','green','red'];
  n.members.delete('red');
  assert.ok(await n.payTogether(ids,'pier/shared',body));
  assert.equal(sent.length,2);
  assert.ok(packets.length);
  for(const raw of packets){
    const state=unpack(raw);
    assert.equal(state.cash,116);assert.equal(state.stats.pies,1);
    assert.ok(state.receipts['pier/shared']);
    assert.deepEqual(Object.values(state.outbox).map(v=>v.to).sort(),['blue','green','red']);
  }
  n.receive({type:'ack',key:'pier/shared/blue',from:'blue'});
  assert.equal(Object.keys(p.outbox).length,2);
  assert.ok(await n.payTogether(ids,'pier/shared',body));assert.equal(p.stats.pies,1);assert.equal(p.cash,116);
});
test('automatic retries cannot dispatch an unpaid guest order ahead of a successful save',async()=>{
  const {n,store,retry,sent,p}=room();store.available=false;
  assert.equal(await n.payTogether(['blue','green'],'pier/pending',body),false);retry();
  assert.deepEqual(sent,[]);assert.equal(Object.keys(p.outbox).length,2);
  assert.equal(await n.deliver('red','late',{kind:'trip'}),false);retry();assert.deepEqual(sent,[]);
  store.available=true;await store.save();retry();assert.equal(sent.length,3);
  assert.deepEqual(sent.map(m=>m.to).sort(),['blue','green','red']);
  for(const r of sent)n.receive({type:'ack',key:r.key,from:r.to});
  retry();assert.equal(sent.length,3);
});
test('invalid recipient sets cannot leave a partial promise in the visitor queue',async()=>{
  const {n,p,packets,sent}=room();
  for(const players of [['blue',''],['blue','red','constructor'],['red','c'.repeat(248)]]){
    assert.equal(await n.payTogether(players,'pier/x',body),false);
  }
  assert.equal(packets.length+sent.length,0);assert.deepEqual(p.outbox,{});
});