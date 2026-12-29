import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,migrate,pack,unpack,recover,Household} from '../src/bay/save.js';
import {receiveCatch,chooseCatch,rollCatch,stockFish} from '../src/bay/fish-data.js';
import {storedTanks,decisionKey,unpackFish} from '../src/bay/fish-collection.js';
import {Saltglass} from '../src/bay/fishing.js';
import {Party} from '../src/bay/net.js';

const fish=id=>rollCatch(id,0,0,9000);
const tank=(...fish)=>({size:1,theme:0,fish});
const glass=(id,...fish)=>({id,kind:'tank',aquarium:tank(...fish)});

test('invalid landings never increment the journal and a valid landing is detached from the host',()=>{
  const p=blank(),q=structuredClone(p),f=fish('given');
  for(const bad of [{id:null},{id:''},{id:'a/b'},{id:'x'.repeat(175)},{kind:'constructor'},{kind:['silver']},
    {price:2.5},{price:2000},{price:-1},{length:NaN},{length:120},{length:'7'},{grams:0},{grams:undefined},
    {grams:-53},{mark:65536},{mark:'2'}]){
    assert.equal(receiveCatch(p,{fish:{...f,...bad}}),false);
  }
  assert.deepEqual(p,q);
  const host={...f,run:{cash:140}};assert.equal(receiveCatch(p,{fish:host}),true);
  host.price=9999;assert.deepEqual(p.fish.landing,f);
  assert.ok(chooseCatch(p,f.id,'sell'));assert.equal(p.cash,q.cash+f.price);
  assert.equal(receiveCatch(p,{fish:f}),true);assert.equal(p.fish.landing,null);
});

test('a host retry, a direct receipt and a queued guest delivery each refer to one fish across reloads',async()=>{
  const store=new Household('-fish-ledger');
  store.data=blank();
  store.save=async function(){this.durable=++this.rev;return true;};
  const game={store,get s(){return store.data;}};
  const net=game.net=new Party(game);new Saltglass(game);
  const send=(f,guest,other={})=>net.redeem('landing/'+f.id+(guest?'/'+game.s.id:''),{record:true,kind:'landing',fish:f,...other});
  const [a,b,c]=['a','b','c'].map(fish);
  assert.equal(await send(a,true,{cash:7}),false);
  assert.equal(await net.redeem('landing/a/somebody',{record:true,kind:'landing',fish:a}),false);
  assert.equal(await net.redeem('landing/b',{record:true,kind:'landing',fish:a}),false);
  assert.equal(game.s.stats.fish,undefined);
  assert.ok((await Promise.all([send(a,false),send(a,true),send(b,true),send(b,false),send(c,true)])).every(Boolean));
  const again=()=>{store.data=unpack(pack(store.data,store.rev));};
  again();
  assert.equal(game.s.stats.fish,3);assert.equal(game.s.fish.landing.id,a.id);assert.deepEqual(game.s.fish.pending,[b,c]);
  for(const [f,choice] of [[a,'sell'],[b,'release'],[c,'keep']]){
    const route=decisionKey(f.id);
    assert.ok(await store.reward(route,p=>chooseCatch(p,f.id,choice)));
    assert.equal(game.s.receipts[route],store.durable);
    assert.ok(await store.reward(route,()=>assert.fail('decision repeated')));
    again();assert.ok(await send(f,false));assert.ok(await send(f,true));again();
  }
  const page=game.s.fish.book[a.kind];
  assert.deepEqual([page.count,page.keep,page.release,page.sell],[3,1,1,1]);
  assert.equal(game.s.fish.landing,null);assert.equal(game.s.cash,95+a.price);assert.equal(game.s.xp,9);
  assert.deepEqual(game.s.fish.kept,[c]);
});

test('a kept catch can move into glass and out again without creating another sale',()=>{
  const p=blank(),[a,b]=['keeper','arriving'].map(fish);
  p.home.items.push(glass('shown'));p.home.storage.push(glass('waiting',b));
  receiveCatch(p,{fish:a});chooseCatch(p,a.id,'keep');
  assert.ok(stockFish(p,'shown',a.id,true));assert.equal(stockFish(p,'shown',a.id,true),false);
  delete p.receipts[decisionKey(a.id)]; // a file from before decision receipts
  for(const f of [a,b]){
    assert.ok(receiveCatch(p,{fish:f}));assert.equal(chooseCatch(p,f.id,'sell'),false);
  }
  assert.equal(p.fish.landing,null);assert.equal(p.cash,95);
  assert.ok(stockFish(p,'shown',a.id,false));assert.equal(stockFish(p,'shown',a.id,false),false);
  assert.equal(p.stats.fish,1);
});
test('both a reboxed cabinet and a cabinet awaiting a free shelf keep their stock accessible',()=>{
  const p=blank(),h=p.home,[a,b,c,d]=['j1','j2','j3','j4'].map(fish);
  h.storage.push(glass('reboxed',a));h.setAside=[glass('waiting',b)];
  h.items.push({...glass('down',c),kind:'carton',contents:'tank'},glass('live',d));
  const restored=migrate(p);
  assert.equal(storedTanks(restored.home).length,3);assert.equal(unpackFish(restored,'live',d.id),false);
  for(const o of storedTanks(restored.home)){
    const f=o.aquarium.fish[0];
    assert.equal(unpackFish(restored,o.id,f.id),true);assert.equal(unpackFish(restored,o.id,f.id),false);
    assert.equal(o.aquarium.fish.length,0);
  }
  assert.deepEqual(storedTanks(restored.home),[]);assert.deepEqual(migrate(restored).fish.kept,[a,b,c]);
  assert.equal(p.home.setAside[0].aquarium.fish.length,1);
});
test('restore keeps a legacy aquarium attached to its own cabinet and returns stranded fish to the collection',()=>{
  const p=blank(),h=p.home,[a,b,c,d]=['small','same','new','sold'].map(fish),big=rollCatch('long',2,3,9000);
  h.tank=tank(a,b,big);h.items.push({id:'original',kind:'tank'},glass('other',a));
  p.fish.kept=[a];p.fish.landing=a;p.fish.pending=[d,c,c];p.receipts[decisionKey(d.id)]=1;
  const q=migrate(p);
  assert.deepEqual(q.home.items[0].aquarium.fish,[a,b]);assert.deepEqual(q.home.items[1].aquarium.fish,[]);
  assert.deepEqual(q.fish.kept,[big]);assert.deepEqual(q.fish.landing,c);assert.deepEqual(q.fish.pending,[]);
  assert.deepEqual(migrate(q),q);
  h.items=[];assert.deepEqual(migrate(p).fish.kept,[a,b,big]);
});
test('conflicting identities or invalid measurements make recovery prefer the previous valid bank',()=>{
  const p=blank(),a=fish('real');receiveCatch(p,{fish:a});const good=pack(p,8);
  for(const change of [p=>{p.fish.landing.grams=null;},p=>{p.fish.book[a.kind].length='bad';},
    p=>{p.fish.pending=[{...a,price:94}];},p=>{p.home.items.push({id:'x',kind:'tank',aquarium:{...tank(),size:12}});},
    p=>{p.fish.kept=false;},p=>{p.fish={...p.fish,gear:null};}]){
    const q=structuredClone(p);change(q);
    const repaired=recover([good,pack(q,9)]);
    assert.equal(repaired.recovered,true);assert.deepEqual(repaired.data,p);
  }
});

import {Angler} from '../src/bay/angler.js';
test('the last touch on Reel cannot scoop as the net prompt replaces it',()=>{
  let scoops=0;
  const g={s:blank(),input:{keys:new Set()}};
  const a=new Angler({g,localLine:{phase:'reach'},localSeat:-1,boat:{},helping:()=>false,access:{},scoop(){scoops++;}});
  a.act('main','down');a.act('main','up');assert.equal(scoops,0);
  a.act('net','down');a.act('net','up');assert.equal(scoops,1);
  g.input.keys.add('KeyF');a.act('main','down');assert.equal(scoops,2);
});
