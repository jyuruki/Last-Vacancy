import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,pack,unpack,migrate,recover} from '../src/bay/save.js';
import {garageRecord,inCarton,freeShelves,PRODUCTS} from '../src/bay/catalogue.js';
import {knownItem} from '../src/bay/inventory.js';
import {arms,supplyItems,itemFor,stow} from '../src/bay/economy.js';
import {rollCatch} from '../src/bay/fish-data.js';
import {collectRepairs} from '../src/bay/construction.js';

test('every retail item and home reward has the same destination at checkout and on reload',()=>{
  for(const item of [...arms,...supplyItems,...PRODUCTS.map(p=>itemFor(p.id))]){
    assert.ok(knownItem(item),item.sku);
    const p=blank();
    p.parcels.push({id:'new',kind:item.kind,sku:item.sku,name:item.name,price:item.price});
    const q=migrate(p);assert.ok(stow(q,q.parcels[0]),item.sku);
    assert.deepEqual(migrate(q).parcels,[]);
  }
  assert.ok(!knownItem({kind:'home',sku:'carton'}));
  assert.ok(!knownItem({kind:'ammo',sku:'constructor'}));
});
test('full legacy shelves respect paid parcels, preserving reboxed fish and the existing queue',()=>{
  const p=blank(),h=p.home;h.storage=Array.from({length:47},(_,i)=>({id:'gift'+i,kind:'fern'}));
  const a=rollCatch('a',0,0,9000);
  h.storage.push({id:'fishbox',kind:'tank',aquarium:{fish:[a],theme:0,size:1}});
  h.setAside=[{id:'waiting',kind:'desk'}];
  p.parcels=[{id:'bought',kind:'home',sku:'sofa',price:250}];
  const saved=pack(p,12),q=unpack(saved);
  assert.equal(q.home.storage.length,47);assert.equal(freeShelves(q),0);
  assert.deepEqual(q.home.setAside.map(o=>o.id),['fishbox','waiting']);
  assert.equal(q.home.setAside[0].aquarium.fish[0].id,a.id);
  assert.deepEqual(migrate(q),q);
  assert.ok(stow(q,q.parcels[0]));assert.equal(q.home.storage.at(-1).id,'bought');
  q.home.storage.shift();assert.equal(collectRepairs(q.home),1);
  const next=unpack(pack(q,13));
  assert.equal(next.home.storage.at(-1).aquarium.fish[0].id,a.id);
  assert.equal(next.home.setAside[0].id,'waiting');
  assert.equal(next.cash,p.cash);
});
test('invalid or duplicated items and unknown parcel destinations select a valid older bank',()=>{
  const p=blank();p.home.items=[inCarton({id:'floor',kind:'sofa'})];
  const safe=pack(p,3);
  for(const damage of [
    q=>q.home.storage.push(garageRecord(q.home.items[0])),q=>q.home.items[0].contents='carton',
    q=>q.home.items[0].contents='missing',q=>q.home.storage[0].kind='unknown',
    q=>q.home.setAside=[{id:'other',kind:'carton'}],q=>q.home.additions.push('missing'),
    q=>q.parcels.push({id:'floor',kind:'home',sku:'chair'}),q=>q.parcels.push({id:'bad',kind:'home',sku:'fiction'}),
    q=>q.parcels=Array.from({length:13},(_,i)=>({id:'b'+i,kind:'home',sku:'table'}))
  ]){
    const q=structuredClone(p);damage(q);
    const result=recover([safe,pack(q,4)]);
    assert.ok(result.recovered,damage.toString());assert.equal(result.rev,3);
  }
});